import { DECA_EVENT_METADATA, type DecaEvent } from '../config/decaRoleplaySeeds.js';
import { listDecaSeedsByEvent } from '../config/decaRoleplaySeeds.js';
import type { DecaCluster } from '../prompts/types.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { DecaGenerationResponseSchema } from './aiScenarioGeneration.js';

export interface PublicDecaCatalogScenario {
  id: string;
  title: string;
  topic: string;
  summary: string;
  createdAt: string;
  batchId: string;
}

export interface PublicDecaCatalogResponse {
  eventCode: DecaEvent;
  eventName: string;
  cluster: DecaCluster;
  total: number;
  scenarios: PublicDecaCatalogScenario[];
}

export interface PublicDecaCatalogSummaryResponse {
  total: number;
}

export interface PublicDecaCatalogTopicsResponse {
  eventCode: DecaEvent;
  topics: string[];
}

interface PublicDecaCatalogRow {
  id: string;
  batch_id: string;
  title: string;
  source_topic: string | null;
  payload: unknown;
  created_at: string;
  is_published: boolean;
}

interface PublicDecaCatalogScenarioRow {
  id: string;
  payload: unknown;
  is_published: boolean;
}

function normalizeSearchQuery(searchQuery?: string): string {
  return searchQuery?.trim().toLowerCase() ?? '';
}

function extractScenarioSummary(payload: unknown, fallbackTitle: string): string {
  const parsedPayload = DecaGenerationResponseSchema.safeParse(payload);
  if (parsedPayload.success) {
    return parsedPayload.data.summary;
  }

  if (
    payload &&
    typeof payload === 'object' &&
    'summary' in payload &&
    typeof payload.summary === 'string' &&
    payload.summary.trim().length > 0
  ) {
    return payload.summary.trim();
  }

  return fallbackTitle.trim();
}

function extractScenarioTitle(payload: unknown, fallbackTitle: string): string {
  const parsedPayload = DecaGenerationResponseSchema.safeParse(payload);
  if (parsedPayload.success) {
    return parsedPayload.data.title;
  }

  return fallbackTitle.trim();
}

function matchesSearch(row: PublicDecaCatalogRow, searchQuery: string): boolean {
  if (!searchQuery) {
    return true;
  }

  const title = row.title.toLowerCase();
  const topic = (row.source_topic ?? '').toLowerCase();
  const summary = extractScenarioSummary(row.payload, row.title).toLowerCase();
  return title.includes(searchQuery) || topic.includes(searchQuery) || summary.includes(searchQuery);
}

export async function listPublicDecaCatalogEntries(params: {
  eventCode: DecaEvent;
  searchQuery?: string;
}): Promise<PublicDecaCatalogResponse> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const event = DECA_EVENT_METADATA[params.eventCode];
  if (!event) {
    throw new Error('Unsupported DECA event code');
  }

  const { data, error } = await supabase
    .from('generated_deca_catalog')
    .select('id, batch_id, title, source_topic, payload, created_at, is_published')
    .eq('event_code', params.eventCode)
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error('Failed to load public DECA catalog');
  }

  const searchQuery = normalizeSearchQuery(params.searchQuery);
  const scenarios = ((data ?? []) as PublicDecaCatalogRow[])
    .filter((row) => row.is_published)
    .filter((row) => matchesSearch(row, searchQuery))
    .map((row) => ({
      id: row.id,
      title: extractScenarioTitle(row.payload, row.title),
      topic: row.source_topic ?? '',
      summary: extractScenarioSummary(row.payload, row.title),
      createdAt: row.created_at,
      batchId: row.batch_id,
    }));

  return {
    eventCode: params.eventCode,
    eventName: event.eventName,
    cluster: event.cluster,
    total: scenarios.length,
    scenarios,
  };
}

export async function getPublicDecaCatalogScenario(params: {
  catalogScenarioId: string;
}) {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const { data, error } = await supabase
    .from('generated_deca_catalog')
    .select('id, payload, is_published')
    .eq('id', params.catalogScenarioId)
    .eq('is_published', true)
    .maybeSingle();

  if (error) {
    throw new Error('Failed to load DECA catalog scenario');
  }

  if (!data) {
    throw new Error('DECA catalog scenario not found');
  }

  const row = data as PublicDecaCatalogScenarioRow;
  if (!row.is_published) {
    throw new Error('DECA catalog scenario not found');
  }

  return DecaGenerationResponseSchema.parse(row.payload);
}

export async function getPublicDecaCatalogSummary(): Promise<PublicDecaCatalogSummaryResponse> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const { count, error } = await supabase
    .from('generated_deca_catalog')
    .select('*', { count: 'exact', head: true })
    .eq('is_published', true);

  if (error) {
    throw new Error('Failed to load public DECA catalog summary');
  }

  return {
    total: count ?? 0,
  };
}

export function getPublicDecaCatalogTopics(params: {
  eventCode: DecaEvent;
}): PublicDecaCatalogTopicsResponse {
  const topics = Array.from(
    new Set(
      listDecaSeedsByEvent(params.eventCode)
        .map((seed) => seed.topic.trim())
        .filter(Boolean)
    )
  ).sort((left, right) => left.localeCompare(right));

  return {
    eventCode: params.eventCode,
    topics,
  };
}
