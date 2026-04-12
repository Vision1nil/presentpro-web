import { env } from '../env.js';
import { getGeminiClient } from '../gemini.js';
import { getOpenAIClient } from '../openai.js';

export type AIProvider = 'gemini' | 'openai';

export interface AITextResult {
  provider: AIProvider;
  model: string;
  text: string;
  usageMetadata?: unknown;
}

export type AIContentPart =
  | { type: 'text'; text: string }
  | { type: 'inlineData'; mimeType: string; data: string; filename?: string }
  | { text: string }
  | { inlineData: { mimeType: string; data: string }; filename?: string };

export interface GenerateTextParams {
  task: string;
  geminiModel: string;
  openaiModel?: string;
  contents: string | AIContentPart[];
  config?: {
    systemInstruction?: string;
    maxOutputTokens?: number;
    responseMimeType?: 'application/json';
    responseJsonShape?: 'object' | 'array';
    thinkingBudget?: number;
    retryWithoutThinkingOnUnsupported?: boolean;
  };
}

export class AIFallbackUnavailableError extends Error {
  constructor(task: string) {
    super(`No AI provider configured for task: ${task}`);
    this.name = 'AIFallbackUnavailableError';
  }
}

function normalizeGeminiText(result: { text?: string; usageMetadata?: unknown }): AITextResult {
  return {
    provider: 'gemini',
    model: '',
    text: (result.text || '').trim(),
    usageMetadata: result.usageMetadata,
  };
}

function resolveOpenAIModel(model?: string): string | null {
  return model ?? 'gpt-5-mini';
}

function isGeminiThinkingUnsupportedError(error: unknown): boolean {
  const message =
    (error as { message?: string })?.message
    || (error as { error?: { message?: string } })?.error?.message
    || '';

  return message.toLowerCase().includes('thinking is not supported');
}

function normalizeGeminiPart(part: AIContentPart): Record<string, unknown> {
  if ('inlineData' in part) {
    return {
      inlineData: part.inlineData,
    };
  }

  if ('type' in part && part.type === 'inlineData') {
    return {
      inlineData: {
        mimeType: part.mimeType,
        data: part.data,
      },
    };
  }

  return {
    text: part.text,
  };
}

function normalizeGeminiContents(contents: string | AIContentPart[]): string | Array<Record<string, unknown>> {
  if (typeof contents === 'string') {
    return contents;
  }

  return contents.map((part) => normalizeGeminiPart(part));
}

function mapOpenAIContent(parts: AIContentPart[]): Array<Record<string, unknown>> {
  return parts.map((part) => {
    if (('type' in part && part.type === 'text') || (!('type' in part) && 'text' in part)) {
      return {
        type: 'text',
        text: part.text,
      };
    }

    const filename = 'filename' in part ? part.filename : undefined;
    const inlineData = 'inlineData' in part
      ? part.inlineData
      : { mimeType: part.mimeType, data: part.data };

    return {
      type: 'file',
      file: {
        filename: filename ?? inferFilename(inlineData.mimeType),
        file_data: `data:${inlineData.mimeType};base64,${inlineData.data}`,
      },
    };
  });
}

function inferFilename(mimeType: string): string {
  if (mimeType === 'application/pdf') {
    return 'input.pdf';
  }
  return 'input.bin';
}

function buildOpenAIResponseFormat(config?: GenerateTextParams['config']): Record<string, unknown> {
  if (config?.responseMimeType !== 'application/json') {
    return {};
  }

  if (config.responseJsonShape === 'array') {
    return {
      response_format: {
        type: 'json_schema',
        json_schema: {
          name: 'array_response',
          strict: true,
          schema: {
            type: 'array',
            items: {},
          },
        },
      },
    };
  }

  return {
    response_format: { type: 'json_object' as const },
  };
}

function extractOpenAIText(completion: { choices?: Array<{ message?: { content?: unknown } }>; usage?: unknown }): string {
  const content = completion.choices?.[0]?.message?.content;
  if (typeof content === 'string') {
    return content.trim();
  }

  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') {
          return part;
        }
        if (typeof part === 'object' && part && 'text' in part && typeof part.text === 'string') {
          return part.text;
        }
        return '';
      })
      .join('')
      .trim();
  }

  return '';
}

export function hasTextGenerationProvider(): boolean {
  return Boolean(getGeminiClient() || getOpenAIClient());
}

async function generateWithGemini(params: GenerateTextParams): Promise<AITextResult> {
  const genAI = getGeminiClient();
  if (!genAI) {
    throw new AIFallbackUnavailableError(params.task);
  }

  const buildGeminiConfig = (includeThinking: boolean) => ({
    ...(params.config?.systemInstruction ? { systemInstruction: params.config.systemInstruction } : {}),
    ...(params.config?.maxOutputTokens !== undefined ? { maxOutputTokens: params.config.maxOutputTokens } : {}),
    ...(params.config?.responseMimeType ? { responseMimeType: params.config.responseMimeType } : {}),
    ...(includeThinking && params.config?.thinkingBudget !== undefined
      ? {
          thinkingConfig: {
            thinkingBudget: params.config.thinkingBudget,
          },
        }
      : {}),
  });

  let result;
  try {
    result = await genAI.models.generateContent({
      model: params.geminiModel,
      contents: normalizeGeminiContents(params.contents) as any,
      config: buildGeminiConfig(true),
    });
  } catch (error) {
    const shouldRetryWithoutThinking =
      (params.config?.retryWithoutThinkingOnUnsupported ?? true)
      && params.config?.thinkingBudget !== undefined
      && isGeminiThinkingUnsupportedError(error);

    if (!shouldRetryWithoutThinking) {
      throw error;
    }

    result = await genAI.models.generateContent({
      model: params.geminiModel,
      contents: normalizeGeminiContents(params.contents) as any,
      config: buildGeminiConfig(false),
    });
  }

  return {
    ...normalizeGeminiText(result),
    model: params.geminiModel,
  };
}

async function generateWithOpenAI(params: GenerateTextParams): Promise<AITextResult> {
  const openai = getOpenAIClient();
  const openaiModel = resolveOpenAIModel(params.openaiModel);
  if (!openai || !openaiModel) {
    throw new AIFallbackUnavailableError(params.task);
  }

  const completion = await openai.chat.completions.create({
    model: openaiModel,
    messages: [
      ...(params.config?.systemInstruction
        ? [{ role: 'developer' as const, content: params.config.systemInstruction }]
        : []),
      ...(typeof params.contents === 'string'
        ? [{ role: 'user' as const, content: params.contents }]
        : [{ role: 'user' as const, content: mapOpenAIContent(params.contents) as any }]),
    ],
    ...(params.config?.maxOutputTokens !== undefined
      ? { max_completion_tokens: params.config.maxOutputTokens }
      : {}),
    ...buildOpenAIResponseFormat(params.config),
  });

  return {
    provider: 'openai',
    model: openaiModel,
    text: extractOpenAIText(completion as any),
    usageMetadata: completion.usage,
  };
}

export async function generateText(params: GenerateTextParams): Promise<AITextResult> {
  try {
    return await generateWithGemini(params);
  } catch (geminiError) {
    const geminiUnavailable = geminiError instanceof AIFallbackUnavailableError;
    try {
      return await generateWithOpenAI(params);
    } catch (openaiError) {
      if (geminiUnavailable) {
        throw openaiError;
      }
      throw geminiError;
    }
  }
}
