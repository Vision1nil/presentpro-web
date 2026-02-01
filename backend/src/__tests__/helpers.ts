import express, { type Application, type Router } from 'express';
import { jest } from '@jest/globals';

/**
 * Creates a minimal Express app for testing a router
 */
export function createTestApp(router: Router, mountPath: string = '/'): Application {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use(mountPath, router);
  return app;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MockFn = jest.Mock<any>;

/**
 * Creates mock Supabase client with chainable methods
 */
export function createMockSupabaseClient() {
  const mockFrom: MockFn = jest.fn();
  const mockSelect: MockFn = jest.fn();
  const mockEq: MockFn = jest.fn();
  const mockOrder: MockFn = jest.fn();
  const mockRange: MockFn = jest.fn();
  const mockGte: MockFn = jest.fn();
  const mockLte: MockFn = jest.fn();
  const mockInsert: MockFn = jest.fn();
  const mockSingle: MockFn = jest.fn();

  return {
    client: { from: mockFrom },
    mocks: {
      from: mockFrom,
      select: mockSelect,
      eq: mockEq,
      order: mockOrder,
      range: mockRange,
      gte: mockGte,
      lte: mockLte,
      insert: mockInsert,
      single: mockSingle,
    },
    // Helper to setup common chain patterns
    setupSelectChain: (resolvedValue: unknown) => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue(resolvedValue);
    },
    setupInsertChain: (resolvedValue: unknown) => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue(resolvedValue);
    },
  };
}

/**
 * Creates mock auth middleware that injects test user
 */
export function createMockAuthMiddleware(userId: string = 'test-user-id') {
  return jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: userId };
    next();
  });
}

/**
 * Creates mock Gemini API response
 */
export function createMockGeminiResponse(text: string) {
  return {
    response: {
      text: () => text,
    },
  };
}

/**
 * Creates mock multer file object
 */
export function createMockFile(
  buffer: Buffer,
  mimetype: string,
  originalname: string = 'test-file'
): Express.Multer.File {
  return {
    buffer,
    mimetype,
    originalname,
    fieldname: 'file',
    encoding: '7bit',
    size: buffer.length,
    destination: '',
    filename: '',
    path: '',
    stream: null as any,
  };
}
