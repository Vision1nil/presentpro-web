import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './env.js';
import { healthRouter, v1Router } from './routes/index.js';
import { errorHandler, defaultLimiter } from './middleware/index.js';
import { cleanupExpiredVideos } from './jobs/cleanupExpiredVideos.js';

export const app = express();

// Security headers
app.use(helmet());

// CORS configuration - restrict to known origins
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? ['https://presentpro.app', 'https://www.presentpro.app']
    : ['http://localhost:3000'],
  credentials: true
}));

app.use(express.json({ limit: '10mb' }));

// Apply default rate limiting to all routes
app.use(defaultLimiter);

// Mount routers
app.use('/health', healthRouter);
app.use('/v1', v1Router);

// Error handler must be last
app.use(errorHandler);

// Only start server if not in test environment
if (process.env.NODE_ENV !== 'test') {
  const port = env().PORT;
  app.listen(port, () => {
    // eslint-disable-next-line no-console
    console.log(`presentpro-web-backend listening on http://localhost:${port}`);
  });

  // Run cleanup daily at 3 AM
  const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

  // Initial run after 1 minute, then every 24 hours
  setTimeout(() => {
    cleanupExpiredVideos();
    setInterval(cleanupExpiredVideos, CLEANUP_INTERVAL);
  }, 60 * 1000);
}
