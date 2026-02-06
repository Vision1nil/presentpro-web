import { GoogleGenAI } from '@google/genai';
import { env } from './env.js';

/**
 * Singleton Gemini client
 *
 * Reuses the same GoogleGenAI instance across all requests
 * to avoid the overhead of creating a new client for each API call.
 */
let geminiClient: GoogleGenAI | null = null;

/**
 * Returns a singleton GoogleGenAI client.
 * Creates the client on first call, reuses it thereafter.
 *
 * @returns GoogleGenAI instance or null if GEMINI_API_KEY is not configured
 */
export function getGeminiClient(): GoogleGenAI | null {
  if (!geminiClient) {
    const apiKey = env().GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }
    geminiClient = new GoogleGenAI({ apiKey });
  }
  return geminiClient;
}
