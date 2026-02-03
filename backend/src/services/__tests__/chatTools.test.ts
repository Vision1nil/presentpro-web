import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock supabase
const mockSingle = jest.fn() as MockFn;
const mockEq2 = jest.fn(() => ({ single: mockSingle })) as MockFn;
const mockEq1 = jest.fn(() => ({ eq: mockEq2 })) as MockFn;
const mockSelect = jest.fn(() => ({ eq: mockEq1 })) as MockFn;
const mockFrom = jest.fn(() => ({ select: mockSelect })) as MockFn;

jest.unstable_mockModule('../../supabase.js', () => ({
  getSupabaseAdminClient: jest.fn(() => ({
    from: mockFrom,
  })),
}));

const { executeToolCall, CHAT_TOOL_DEFINITIONS } = await import('../chatTools.js');

describe('chatTools', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSingle.mockResolvedValue({ data: null, error: null });
  });

  describe('CHAT_TOOL_DEFINITIONS', () => {
    it('should define get_full_transcript tool', () => {
      const tool = CHAT_TOOL_DEFINITIONS.find(t => t.name === 'get_full_transcript');
      expect(tool).toBeDefined();
      expect(tool?.parameters?.required).toEqual([]);
    });

    it('should define search_transcript tool with query parameter', () => {
      const tool = CHAT_TOOL_DEFINITIONS.find(t => t.name === 'search_transcript');
      expect(tool).toBeDefined();
      expect(tool?.parameters?.required).toContain('query');
    });

    it('should define get_domain_knowledge tool with topic parameter', () => {
      const tool = CHAT_TOOL_DEFINITIONS.find(t => t.name === 'get_domain_knowledge');
      expect(tool).toBeDefined();
      expect(tool?.parameters?.required).toContain('topic');
    });
  });

  describe('executeToolCall', () => {
    it('should handle unknown tool gracefully', async () => {
      const result = await executeToolCall(
        { name: 'unknown_tool' as any },
        'session-id',
        'user-id',
        'deca'
      );
      expect(result.content).toBe('Unknown tool');
    });

    it('should return "Transcript not available" when transcript is null', async () => {
      const result = await executeToolCall(
        { name: 'get_full_transcript' },
        'session-id',
        'user-id',
        'deca'
      );
      expect(result.content).toBe('Transcript not available.');
    });

    it('should return transcript when available', async () => {
      mockSingle.mockResolvedValue({ data: { transcript: 'Hello world' }, error: null });

      const result = await executeToolCall(
        { name: 'get_full_transcript' },
        'session-id',
        'user-id',
        'deca'
      );
      expect(result.content).toBe('Hello world');
    });

    it('should search transcript and find matches', async () => {
      mockSingle.mockResolvedValue({
        data: { transcript: 'Hello world. This is a test. Another sentence here.' },
        error: null,
      });

      const result = await executeToolCall(
        { name: 'search_transcript', parameters: { query: 'test' } },
        'session-id',
        'user-id',
        'deca'
      );
      expect(result.content).toContain('Found');
      expect(result.content).toContain('test');
    });

    it('should return no matches when search query not found', async () => {
      mockSingle.mockResolvedValue({
        data: { transcript: 'Hello world.' },
        error: null,
      });

      const result = await executeToolCall(
        { name: 'search_transcript', parameters: { query: 'nonexistent' } },
        'session-id',
        'user-id',
        'deca'
      );
      expect(result.content).toContain('No matches found');
    });

    it('should return domain knowledge for valid topic', async () => {
      const result = await executeToolCall(
        { name: 'get_domain_knowledge', parameters: { topic: 'STAR method' } },
        'session-id',
        'user-id',
        'jobInterviewPrep'
      );
      expect(result.name).toBe('get_domain_knowledge');
      expect(result.content).toBeTruthy();
    });
  });
});
