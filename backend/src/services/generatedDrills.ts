import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import {
  DecaScenarioOutputSchema,
  InterviewScenarioOutputSchema,
  type GenerateAIScenarioResponse,
} from './aiScenarioGeneration.js';

const GeneratedDrillTypeSchema = z.enum(['interview', 'deca']);

export const GeneratedDrillPayloadSchema = z.union([
  InterviewScenarioOutputSchema,
  DecaScenarioOutputSchema,
]);

export const GeneratedDrillSummarySchema = z.object({
  id: z.string().uuid(),
  type: GeneratedDrillTypeSchema,
  title: z.string().min(1).max(160),
  cluster: z.string().min(1).max(80),
  eventCode: z.string().min(1).max(10).nullable(),
  eventName: z.string().min(1).max(120).nullable(),
  mode: z.enum(['prep-time', 'real-time']).nullable(),
  questionCount: z.number().int().min(0).max(7).nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
  lastOpenedAt: z.string().nullable(),
});

export const GeneratedDrillRecordSchema = GeneratedDrillSummarySchema.extend({
  payload: GeneratedDrillPayloadSchema,
});

const GENERATED_DRILL_SELECT = `
  id,
  type,
  title,
  cluster,
  event_code,
  event_name,
  scenario_mode,
  question_count,
  created_at,
  updated_at,
  last_opened_at
`;

const GeneratedDrillListQuerySchema = z.object({
  limit: z.number().int().min(1).max(50),
  offset: z.number().int().min(0),
});

export type GeneratedDrillSummary = z.infer<typeof GeneratedDrillSummarySchema>;
export type GeneratedDrillRecord = z.infer<typeof GeneratedDrillRecordSchema>;

interface GeneratedDrillRow {
  id: string;
  type: 'interview' | 'deca';
  title: string;
  cluster: string;
  event_code: string | null;
  event_name: string | null;
  scenario_mode: 'prep-time' | 'real-time' | null;
  question_count: number | null;
  created_at: string;
  updated_at: string;
  last_opened_at: string | null;
  payload?: unknown;
}

function requireSupabase() {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }
  return supabase;
}

function mapSummaryRow(row: GeneratedDrillRow): GeneratedDrillSummary {
  return GeneratedDrillSummarySchema.parse({
    id: row.id,
    type: row.type,
    title: row.title,
    cluster: row.cluster,
    eventCode: row.event_code,
    eventName: row.event_name,
    mode: row.scenario_mode,
    questionCount: row.question_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastOpenedAt: row.last_opened_at,
  });
}

function buildInsertRow(userId: string, scenario: GenerateAIScenarioResponse) {
  if (scenario.type === 'interview') {
    return {
      user_id: userId,
      type: scenario.type,
      title: scenario.title,
      cluster: scenario.cluster,
      event_code: null,
      event_name: null,
      scenario_mode: scenario.mode,
      question_count: scenario.questionCount,
      payload: scenario,
    };
  }

  return {
    user_id: userId,
    type: scenario.type,
    title: scenario.title,
    cluster: scenario.cluster,
    event_code: scenario.eventCode,
    event_name: scenario.eventName,
    scenario_mode: null,
    question_count: null,
    payload: scenario,
  };
}

export async function createGeneratedDrill(params: {
  userId: string;
  scenario: GenerateAIScenarioResponse;
}): Promise<{ id: string }> {
  const supabase = requireSupabase();
  const payload = GeneratedDrillPayloadSchema.parse(params.scenario);

  const { data, error } = await supabase
    .from('generated_drills')
    .insert(buildInsertRow(params.userId, payload))
    .select('id')
    .single();

  if (error || !data?.id) {
    throw new Error('Failed to save generated drill');
  }

  return { id: data.id as string };
}

export async function listGeneratedDrills(params: {
  userId: string;
  limit: number;
  offset: number;
}): Promise<{ drills: GeneratedDrillSummary[]; total: number; limit: number; offset: number }> {
  const validated = GeneratedDrillListQuerySchema.parse({
    limit: params.limit,
    offset: params.offset,
  });
  const supabase = requireSupabase();

  const { data, error, count } = await supabase
    .from('generated_drills')
    .select(GENERATED_DRILL_SELECT, { count: 'exact' })
    .eq('user_id', params.userId)
    .order('created_at', { ascending: false })
    .range(validated.offset, validated.offset + validated.limit - 1);

  if (error) {
    throw new Error('Failed to list generated drills');
  }

  return {
    drills: (data ?? []).map((row) => mapSummaryRow(row as GeneratedDrillRow)),
    total: count ?? 0,
    limit: validated.limit,
    offset: validated.offset,
  };
}

export async function getGeneratedDrill(params: {
  userId: string;
  generatedDrillId: string;
}): Promise<GeneratedDrillRecord | null> {
  const supabase = requireSupabase();

  const { data, error } = await supabase
    .from('generated_drills')
    .select(`${GENERATED_DRILL_SELECT}, payload`)
    .eq('id', params.generatedDrillId)
    .eq('user_id', params.userId)
    .maybeSingle();

  if (error) {
    throw new Error('Failed to fetch generated drill');
  }

  if (!data) {
    return null;
  }

  const row = data as GeneratedDrillRow;
  return GeneratedDrillRecordSchema.parse({
    ...mapSummaryRow(row),
    payload: row.payload,
  });
}

export async function touchGeneratedDrillLastOpened(params: {
  userId: string;
  generatedDrillId: string;
}): Promise<boolean> {
  const supabase = requireSupabase();

  const { data, error } = await supabase
    .from('generated_drills')
    .update({ last_opened_at: new Date().toISOString() })
    .eq('id', params.generatedDrillId)
    .eq('user_id', params.userId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error('Failed to update generated drill');
  }

  return Boolean(data?.id);
}
