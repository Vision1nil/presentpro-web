import 'dotenv/config';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { Server } from 'node:http';
import { env } from './env.js';
import { healthRouter, v1Router } from './routes/index.js';
import { errorHandler, defaultLimiter } from './middleware/index.js';
import { cleanupExpiredVideos } from './jobs/cleanupExpiredVideos.js';
import { cleanupTranscriptCheckpoints } from './jobs/cleanupTranscriptCheckpoints.js';

const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
const CLEANUP_INITIAL_DELAY_MS = 60 * 1000;
const FORCED_SHUTDOWN_TIMEOUT_MS = 10_000;

type ShutdownSignal = 'SIGTERM' | 'SIGINT' | 'unhandledRejection' | 'uncaughtException';
type ShutdownHandler = (signal: ShutdownSignal, error?: unknown) => Promise<void> | void;

type LifecycleProcess = Pick<NodeJS.Process, 'on' | 'off' | 'pid'>;

type TimerFns = {
  setTimeoutFn?: (handler: () => void, delay: number) => NodeJS.Timeout;
  setIntervalFn?: (handler: () => void, delay: number) => NodeJS.Timeout;
  clearTimeoutFn?: (timer: NodeJS.Timeout) => void;
  clearIntervalFn?: (timer: NodeJS.Timeout) => void;
};

type GracefulShutdownOptions = {
  server: Pick<Server, 'close'>;
  stopBackgroundJobs: () => void;
  exit?: (code: number) => void;
  setTimeoutFn?: (handler: () => void, delay: number) => NodeJS.Timeout;
  clearTimeoutFn?: (timer: NodeJS.Timeout) => void;
};

export const app = express();

// Trust first proxy (Render, Railway, etc.) so req.ip uses X-Forwarded-For
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

const devOrigins = ['http://localhost:3000', 'http://127.0.0.1:3000'];
const prodDefaultOrigins = [
  'https://presentpro.app',
  'https://www.presentpro.app',
  'https://presentpro.coach',
  'https://www.presentpro.coach',
];
const envConfiguredOrigins = (process.env.FRONTEND_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const allowedOrigins =
  process.env.NODE_ENV === 'production'
    ? Array.from(new Set([...prodDefaultOrigins, ...envConfiguredOrigins]))
    : devOrigins;

// CORS configuration - restrict to known origins
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser and same-origin requests without an Origin header.
      if (!origin) {
        callback(null, true);
        return;
      }

      if (allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error(`Not allowed by CORS: ${origin}`));
    },
    credentials: true,
  })
);

// Compress text-based responses (e.g. transcripts, JSON payloads)
app.use(compression());

// Raw body middleware for Stripe webhooks (must be before express.json())
app.use('/v1/billing/webhook', express.raw({ type: 'application/json' }));
app.use(express.json({ limit: '10mb' }));

// Apply default rate limiting to all routes
app.use(defaultLimiter);

// Mount routers
app.use('/health', healthRouter);
app.use('/v1', v1Router);

// Error handler must be last
app.use(errorHandler);

/**
 * Runs all cleanup jobs in parallel
 */
async function runAllCleanupJobs(): Promise<void> {
  await Promise.all([
    cleanupExpiredVideos().catch((error) => {
      console.error('[Lifecycle] Video cleanup job failed:', error);
    }),
    cleanupTranscriptCheckpoints().catch((error) => {
      console.error('[Lifecycle] Transcript cleanup job failed:', error);
    }),
  ]);
}

export function startCleanupScheduler(
  cleanupJob: () => Promise<void> | void = runAllCleanupJobs,
  timers: TimerFns = {}
): () => void {
  const setTimeoutFn = timers.setTimeoutFn ?? setTimeout;
  const setIntervalFn = timers.setIntervalFn ?? setInterval;
  const clearTimeoutFn = timers.clearTimeoutFn ?? clearTimeout;
  const clearIntervalFn = timers.clearIntervalFn ?? clearInterval;

  let cleanupInterval: NodeJS.Timeout | undefined;

  const runCleanup = () => {
    Promise.resolve(cleanupJob()).catch((error) => {
      console.error('[Lifecycle] Cleanup job failed:', error);
    });
  };

  const cleanupTimeout = setTimeoutFn(() => {
    runCleanup();
    cleanupInterval = setIntervalFn(runCleanup, CLEANUP_INTERVAL_MS);
  }, CLEANUP_INITIAL_DELAY_MS);

  return () => {
    clearTimeoutFn(cleanupTimeout);
    if (cleanupInterval) {
      clearIntervalFn(cleanupInterval);
    }
  };
}

export function createGracefulShutdown({
  server,
  stopBackgroundJobs,
  exit = (code: number) => process.exit(code),
  setTimeoutFn = setTimeout,
  clearTimeoutFn = clearTimeout,
}: GracefulShutdownOptions): ShutdownHandler {
  let shuttingDown = false;
  let exited = false;

  const safeExit = (code: number) => {
    if (exited) {
      return;
    }
    exited = true;
    exit(code);
  };

  return async (signal: ShutdownSignal, error?: unknown) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    const cleanExit = signal === 'SIGTERM' || signal === 'SIGINT';
    const exitCode = cleanExit ? 0 : 1;

    console.warn(`[Lifecycle] Shutdown initiated by ${signal}`);
    if (error) {
      console.error('[Lifecycle] Shutdown reason:', error);
    }

    stopBackgroundJobs();

    await new Promise<void>((resolve) => {
      const forcedShutdownTimer = setTimeoutFn(() => {
        console.error('[Lifecycle] Forced shutdown due to timeout');
        safeExit(1);
        resolve();
      }, FORCED_SHUTDOWN_TIMEOUT_MS);
      forcedShutdownTimer.unref?.();

      server.close((closeError?: Error) => {
        clearTimeoutFn(forcedShutdownTimer);
        if (closeError) {
          console.error('[Lifecycle] Error while closing server:', closeError);
          safeExit(1);
          resolve();
          return;
        }

        resolve();
      });
    });

    safeExit(exitCode);
  };
}

export function registerGlobalProcessHandlers(
  shutdown: ShutdownHandler,
  processRef: LifecycleProcess = process
): () => void {
  const sigtermHandler = () => {
    void shutdown('SIGTERM');
  };

  const sigintHandler = () => {
    void shutdown('SIGINT');
  };

  const unhandledRejectionHandler = (reason: unknown) => {
    console.error('[Process] Unhandled promise rejection:', reason);
    void shutdown('unhandledRejection', reason);
  };

  const uncaughtExceptionHandler = (error: Error) => {
    console.error('[Process] Uncaught exception:', error);
    void shutdown('uncaughtException', error);
  };

  processRef.on('SIGTERM', sigtermHandler);
  processRef.on('SIGINT', sigintHandler);
  processRef.on('unhandledRejection', unhandledRejectionHandler);
  processRef.on('uncaughtException', uncaughtExceptionHandler);

  return () => {
    processRef.off('SIGTERM', sigtermHandler);
    processRef.off('SIGINT', sigintHandler);
    processRef.off('unhandledRejection', unhandledRejectionHandler);
    processRef.off('uncaughtException', uncaughtExceptionHandler);
  };
}

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const port = env().PORT;
  const server = app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`presentpro-web-backend listening on http://localhost:${port}`);
  });

  const stopBackgroundJobs = startCleanupScheduler();
  const shutdown = createGracefulShutdown({ server, stopBackgroundJobs });
  registerGlobalProcessHandlers(shutdown);
}
