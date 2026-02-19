import { createSupabaseAdminClient } from '../supabase.js';

export interface RecordUsageCostEventInput {
  userId: string;
  source: string;
  estimatedCostUsd: number;
  model?: string;
  inputTokens?: number;
  outputTokens?: number;
  audioInputTokens?: number;
  meta?: Record<string, unknown>;
}

export async function recordUsageCostEvent(input: RecordUsageCostEventInput): Promise<void> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('organization')
    .eq('id', input.userId)
    .maybeSingle();

  const { error } = await supabase.from('usage_cost_events').insert({
    user_id: input.userId,
    organization: profile?.organization ?? null,
    source: input.source,
    model: input.model ?? null,
    input_tokens: input.inputTokens ?? 0,
    output_tokens: input.outputTokens ?? 0,
    audio_input_tokens: input.audioInputTokens ?? 0,
    estimated_cost_usd: input.estimatedCostUsd,
    meta: input.meta ?? {},
  });

  if (error) {
    throw new Error(`Failed to record usage cost event: ${error.message}`);
  }
}
