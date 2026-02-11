import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock the cleanup jobs
const mockCleanupExpiredVideos: MockFn = jest.fn();
const mockCleanupTranscriptCheckpoints: MockFn = jest.fn();

jest.unstable_mockModule('../jobs/cleanupExpiredVideos.js', () => ({
  cleanupExpiredVideos: mockCleanupExpiredVideos,
}));

jest.unstable_mockModule('../jobs/cleanupTranscriptCheckpoints.js', () => ({
  cleanupTranscriptCheckpoints: mockCleanupTranscriptCheckpoints,
}));

// Dynamic imports after mock setup
const {
  createGracefulShutdown,
  registerGlobalProcessHandlers,
  startCleanupScheduler,
} = await import('../index.js');

type ProcessHandler = (...args: any[]) => void;

describe('Server lifecycle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCleanupExpiredVideos.mockResolvedValue(undefined as never);
    mockCleanupTranscriptCheckpoints.mockResolvedValue(0 as never);
  });

  it('registers global handlers for shutdown and process-level failures', () => {
    const on = jest.fn<(event: string, handler: ProcessHandler) => void>();
    const off = jest.fn<(event: string, handler: ProcessHandler) => void>();
    const shutdown = jest.fn<(signal: string, error?: unknown) => Promise<void>>();
    const processRef = { on, off } as unknown as NodeJS.Process;

    const dispose = registerGlobalProcessHandlers(shutdown, processRef);

    const eventNames = on.mock.calls.map(([event]) => event);
    expect(eventNames).toEqual(
      expect.arrayContaining(['SIGTERM', 'SIGINT', 'unhandledRejection', 'uncaughtException'])
    );

    const unhandledRejectionHandler = on.mock.calls.find(([event]) => event === 'unhandledRejection')?.[1];
    const uncaughtExceptionHandler = on.mock.calls.find(([event]) => event === 'uncaughtException')?.[1];

    unhandledRejectionHandler?.('boom');
    uncaughtExceptionHandler?.(new Error('crash'));

    expect(shutdown).toHaveBeenCalledWith('unhandledRejection', 'boom');
    expect(shutdown).toHaveBeenCalledWith('uncaughtException', expect.any(Error));

    dispose();

    const removedEvents = off.mock.calls.map(([event]) => event);
    expect(removedEvents).toEqual(
      expect.arrayContaining(['SIGTERM', 'SIGINT', 'unhandledRejection', 'uncaughtException'])
    );
  });

  it('creates a graceful shutdown handler that closes server and exits cleanly', async () => {
    const close = jest.fn((cb: (error?: Error) => void) => cb());
    const stopBackgroundJobs = jest.fn();
    const exit = jest.fn();
    const setTimeoutFn = jest.fn(() => ({ unref: jest.fn() } as unknown as NodeJS.Timeout));
    const clearTimeoutFn = jest.fn();

    const shutdown = createGracefulShutdown({
      server: { close } as unknown as Parameters<typeof createGracefulShutdown>[0]['server'],
      stopBackgroundJobs,
      exit,
      setTimeoutFn,
      clearTimeoutFn,
    });

    await shutdown('SIGTERM');

    expect(stopBackgroundJobs).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledWith(0);
  });

  it('uses non-zero exit code for fatal process errors', async () => {
    const close = jest.fn((cb: (error?: Error) => void) => cb());
    const stopBackgroundJobs = jest.fn();
    const exit = jest.fn();

    const shutdown = createGracefulShutdown({
      server: { close } as unknown as Parameters<typeof createGracefulShutdown>[0]['server'],
      stopBackgroundJobs,
      exit,
    });

    await shutdown('uncaughtException', new Error('unexpected'));

    expect(exit).toHaveBeenCalledWith(1);
  });

  it('schedules cleanup job and can stop timers', () => {
    const cleanupJob = jest.fn<() => void>();
    const setTimeoutFn = jest.fn<(handler: () => void, delay: number) => NodeJS.Timeout>();
    const setIntervalFn = jest.fn<(handler: () => void, delay: number) => NodeJS.Timeout>();
    const clearTimeoutFn = jest.fn<(timer: NodeJS.Timeout) => void>();
    const clearIntervalFn = jest.fn<(timer: NodeJS.Timeout) => void>();

    const timeoutToken = { id: 'timeout' } as unknown as NodeJS.Timeout;
    const intervalToken = { id: 'interval' } as unknown as NodeJS.Timeout;
    let timeoutHandler: (() => void) | undefined;

    setTimeoutFn.mockImplementation((handler) => {
      timeoutHandler = handler;
      return timeoutToken;
    });
    setIntervalFn.mockReturnValue(intervalToken);

    const stop = startCleanupScheduler(cleanupJob, {
      setTimeoutFn,
      setIntervalFn,
      clearTimeoutFn,
      clearIntervalFn,
    });

    expect(setTimeoutFn).toHaveBeenCalledWith(expect.any(Function), 60_000);

    timeoutHandler?.();

    expect(cleanupJob).toHaveBeenCalledTimes(1);
    expect(setIntervalFn).toHaveBeenCalledWith(expect.any(Function), 86_400_000);

    stop();

    expect(clearTimeoutFn).toHaveBeenCalledWith(timeoutToken);
    expect(clearIntervalFn).toHaveBeenCalledWith(intervalToken);
  });

  it('runs both cleanup jobs in scheduler cycle', async () => {
    const setTimeoutFn = jest.fn<(handler: () => void, delay: number) => NodeJS.Timeout>();
    const setIntervalFn = jest.fn<(handler: () => void, delay: number) => NodeJS.Timeout>();

    let timeoutHandler: (() => void) | undefined;
    setTimeoutFn.mockImplementation((handler) => {
      timeoutHandler = handler;
      return { id: 'timeout' } as unknown as NodeJS.Timeout;
    });
    setIntervalFn.mockReturnValue({ id: 'interval' } as unknown as NodeJS.Timeout);

    // Use the default cleanup job (runAllCleanupJobs)
    startCleanupScheduler(undefined as never, {
      setTimeoutFn,
      setIntervalFn,
      clearTimeoutFn: jest.fn(),
      clearIntervalFn: jest.fn(),
    });

    // Trigger the timeout callback
    timeoutHandler?.();

    // Wait for promises to resolve
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(mockCleanupExpiredVideos).toHaveBeenCalledTimes(1);
    expect(mockCleanupTranscriptCheckpoints).toHaveBeenCalledTimes(1);
  });
});
