import OpenAI from 'openai';
import { env } from './env.js';

let openaiClient: OpenAI | null = null;

export function getOpenAIClient(): OpenAI | null {
  if (!openaiClient) {
    const apiKey = env().OPENAI_API_KEY;
    if (!apiKey) {
      return null;
    }
    openaiClient = new OpenAI({ apiKey });
  }

  return openaiClient;
}
