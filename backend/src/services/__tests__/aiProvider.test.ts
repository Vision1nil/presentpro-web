import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGetGeminiClient = jest.fn() as any;
const mockGetOpenAIClient = jest.fn() as any;

jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
}));

jest.unstable_mockModule('../../openai.js', () => ({
  getOpenAIClient: mockGetOpenAIClient,
}));

const { AIFallbackUnavailableError, generateText } = await import('../aiProvider.js');

describe('aiProvider.generateText', () => {
  const mockGeminiGenerateContent = jest.fn() as any;
  const mockOpenAIChatCreate = jest.fn() as any;

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGeminiGenerateContent,
      },
    });
    mockGetOpenAIClient.mockReturnValue({
      chat: {
        completions: {
          create: mockOpenAIChatCreate,
        },
      },
    });
  });

  it('returns Gemini output when Gemini succeeds', async () => {
    mockGeminiGenerateContent.mockResolvedValue({
      text: 'gemini result',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });

    const result = await generateText({
      task: 'session-label',
      geminiModel: 'gemini-2.0-flash',
      openaiModel: 'gpt-5-mini',
      contents: 'hello world',
    });

    expect(result).toEqual({
      provider: 'gemini',
      model: 'gemini-2.0-flash',
      text: 'gemini result',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });
    expect(mockOpenAIChatCreate).not.toHaveBeenCalled();
  });

  it('uses OpenAI when Gemini is unavailable', async () => {
    mockGetGeminiClient.mockReturnValue(null);
    mockOpenAIChatCreate.mockResolvedValue({
      usage: { prompt_tokens: 7, completion_tokens: 3 },
      choices: [{ message: { content: 'openai result' } }],
    });

    const result = await generateText({
      task: 'session-label',
      geminiModel: 'gemini-2.0-flash',
      openaiModel: 'gpt-5-mini',
      contents: 'hello world',
    });

    expect(result).toEqual({
      provider: 'openai',
      model: 'gpt-5-mini',
      text: 'openai result',
      usageMetadata: { prompt_tokens: 7, completion_tokens: 3 },
    });
  });

  it('falls back to OpenAI when Gemini throws', async () => {
    mockGeminiGenerateContent.mockRejectedValue(new Error('Gemini outage'));
    mockOpenAIChatCreate.mockResolvedValue({
      usage: { prompt_tokens: 11, completion_tokens: 4 },
      choices: [{ message: { content: 'recovered via openai' } }],
    });

    const result = await generateText({
      task: 'session-label',
      geminiModel: 'gemini-2.0-flash',
      openaiModel: 'gpt-5-mini',
      contents: 'hello world',
    });

    expect(result.provider).toBe('openai');
    expect(result.text).toBe('recovered via openai');
  });

  it('preserves the PDF data URL prefix for OpenAI file inputs', async () => {
    mockGetGeminiClient.mockReturnValue(null);
    mockOpenAIChatCreate.mockResolvedValue({
      usage: { prompt_tokens: 11, completion_tokens: 4 },
      choices: [{ message: { content: 'recovered via openai' } }],
    });

    await generateText({
      task: 'pdf-text-extract',
      geminiModel: 'gemini-2.0-flash',
      openaiModel: 'gpt-5-mini',
      contents: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: 'JVBERi0xLjQK',
          },
        },
        {
          text: 'Extract this PDF.',
        },
      ] as any,
    });

    expect(mockOpenAIChatCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'file',
                file: {
                  filename: 'input.pdf',
                  file_data: 'data:application/pdf;base64,JVBERi0xLjQK',
                },
              },
              {
                type: 'text',
                text: 'Extract this PDF.',
              },
            ],
          },
        ],
      })
    );
  });

  it('uses a JSON schema response format when array JSON is requested from OpenAI', async () => {
    mockGetGeminiClient.mockReturnValue(null);
    mockOpenAIChatCreate.mockResolvedValue({
      usage: { prompt_tokens: 9, completion_tokens: 3 },
      choices: [{ message: { content: '["one","two"]' } }],
    });

    await generateText({
      task: 'coach-chat-suggestions',
      geminiModel: 'gemini-2.5-flash-lite',
      openaiModel: 'gpt-5-mini',
      contents: 'Return a JSON array.',
      config: {
        responseMimeType: 'application/json',
        responseJsonShape: 'array',
      },
    });

    expect(mockOpenAIChatCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        response_format: {
          type: 'json_schema',
          json_schema: expect.objectContaining({
            schema: expect.objectContaining({
              type: 'array',
            }),
          }),
        },
      })
    );
  });

  it('retries Gemini without thinking before using OpenAI when thinking is unsupported', async () => {
    mockGeminiGenerateContent
      .mockRejectedValueOnce(new Error('Thinking is not supported by this model'))
      .mockResolvedValueOnce({
        text: 'gemini recovered without thinking',
        usageMetadata: { promptTokenCount: 12, candidatesTokenCount: 4 },
      });

    const result = await generateText({
      task: 'improvements-chat',
      geminiModel: 'gemini-3-flash-preview',
      openaiModel: 'gpt-5-mini',
      contents: 'hello world',
      config: {
        thinkingBudget: 512,
      },
    });

    expect(result.provider).toBe('gemini');
    expect(result.text).toBe('gemini recovered without thinking');
    expect(mockGeminiGenerateContent).toHaveBeenCalledTimes(2);
    expect(mockOpenAIChatCreate).not.toHaveBeenCalled();
    expect(mockGeminiGenerateContent.mock.calls[1][0].config).toEqual({});
  });

  it('throws typed unavailable error when no provider is configured', async () => {
    mockGetGeminiClient.mockReturnValue(null);
    mockGetOpenAIClient.mockReturnValue(null);

    await expect(() =>
      generateText({
        task: 'session-label',
        geminiModel: 'gemini-2.0-flash',
        openaiModel: 'gpt-5-mini',
        contents: 'hello world',
      })
    ).rejects.toBeInstanceOf(AIFallbackUnavailableError);
  });

  it('rethrows the real OpenAI error when Gemini is unavailable', async () => {
    mockGetGeminiClient.mockReturnValue(null);
    mockOpenAIChatCreate.mockRejectedValue(new Error('OpenAI 429'));

    await expect(() =>
      generateText({
        task: 'session-label',
        geminiModel: 'gemini-2.0-flash',
        openaiModel: 'gpt-5-mini',
        contents: 'hello world',
      })
    ).rejects.toThrow('OpenAI 429');
  });
});
