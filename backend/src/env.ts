import { z } from "zod";

const booleanEnvSchema = z.preprocess((value) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string') return value;

  const normalized = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;

  return value;
}, z.boolean());

const schema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z.string().optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SECRET_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  // Phase 2: Gemini API (transcription + coach notes)
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_TRANSCRIBE_MODEL: z.string().optional(),
  GEMINI_COACH_MODEL: z.string().optional(),
  ASSEMBLY_AI_API_KEY: z.string().optional(),
  ASSEMBLY_AI_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(2500),
  ASSEMBLY_AI_POLL_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),
  TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: booleanEnvSchema.default(true),
});

export type Env = z.infer<typeof schema>;

export function env(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join("; ");
    throw new Error(message);
  }
  return parsed.data;
}
