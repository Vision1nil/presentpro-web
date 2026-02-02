import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from './env.js';

/**
 * Singleton Gemini client
 *
 * Reuses the same GoogleGenerativeAI instance across all requests
 * to avoid the overhead of creating a new client for each API call.
 */
let geminiClient: GoogleGenerativeAI | null = null;

/**
 * Returns a singleton GoogleGenerativeAI client.
 * Creates the client on first call, reuses it thereafter.
 *
 * @returns GoogleGenerativeAI instance or null if GEMINI_API_KEY is not configured
 */
export function getGeminiClient(): GoogleGenerativeAI | null {
  if (!geminiClient) {
    const apiKey = env().GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }
    geminiClient = new GoogleGenerativeAI(apiKey);
  }
  return geminiClient;
}
