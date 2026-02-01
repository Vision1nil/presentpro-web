import { z } from "zod";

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
  // OCR.space API for PDF text extraction
  OCR_API_KEY: z.string().optional(),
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
