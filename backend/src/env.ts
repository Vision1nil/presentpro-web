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
  OPENAI_API_KEY: z.string().optional(),
  ASSEMBLY_AI_API_KEY: z.string().optional(),
  ASSEMBLY_AI_POLL_INTERVAL_MS: z.coerce.number().int().positive().default(2500),
  ASSEMBLY_AI_POLL_TIMEOUT_MS: z.coerce.number().int().positive().default(120000),
  TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: booleanEnvSchema.default(true),
  // Streaming transcription (live sessions)
  ASSEMBLY_AI_STREAM_TOKEN_TTL_SECONDS: z.coerce.number().int().positive().default(60),
  ASSEMBLY_AI_STREAM_MAX_SESSION_SECONDS: z.coerce.number().int().positive().default(1500),
  // Billing: Stripe integration
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_BASE_MONTHLY: z.string().optional(),
  STRIPE_PRICE_BASE_ANNUAL: z.string().optional(),
  STRIPE_PRICE_PREMIUM_MONTHLY: z.string().optional(),
  STRIPE_PRICE_PREMIUM_ANNUAL: z.string().optional(),
  STRIPE_PRICE_LIFETIME: z.string().optional(),
  STRIPE_LIFETIME_MAX_PURCHASES: z.coerce.number().int().positive().default(100),
  APP_BASE_URL: z.string().url().optional(),
  // Encryption key for temporary signup password storage (base64-encoded 32 bytes)
  BILLING_SIGNUP_ENCRYPTION_KEY: z.string().optional(),
});

export type Env = z.infer<typeof schema>;

let cachedEnv: Env | null = null;

function parseEnv(): Env {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const message = parsed.error.issues.map((i) => i.message).join("; ");
    throw new Error(message);
  }

  // Billing: Validate that all required Stripe env vars are present when Stripe is enabled
  if (parsed.data.STRIPE_SECRET_KEY) {
    const required = [
      parsed.data.STRIPE_WEBHOOK_SECRET,
      parsed.data.STRIPE_PRICE_BASE_MONTHLY,
      parsed.data.STRIPE_PRICE_BASE_ANNUAL,
      parsed.data.STRIPE_PRICE_PREMIUM_MONTHLY,
      parsed.data.STRIPE_PRICE_PREMIUM_ANNUAL,
      parsed.data.STRIPE_PRICE_LIFETIME,
      parsed.data.APP_BASE_URL,
      parsed.data.BILLING_SIGNUP_ENCRYPTION_KEY,
    ];
    if (required.some((v) => !v)) {
      throw new Error('Stripe is enabled but required billing env vars are missing');
    }
  }

  return parsed.data;
}

export function env(): Env {
  if (!cachedEnv) {
    cachedEnv = parseEnv();
  }
  return cachedEnv;
}
