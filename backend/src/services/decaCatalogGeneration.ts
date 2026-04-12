import { createSupabaseAdminClient } from '../supabase.js';
import { generateAIScenario } from './aiScenarioGeneration.js';
import {
  getDecaEventMetadata,
  listDecaSeedsByEvent,
  listSupportedDecaSeedEvents,
  type DecaEvent,
  type DecaRoleplaySeed,
} from '../config/decaRoleplaySeeds.js';

export const ADMIN_DECA_GENERATION_MODELS = [
  { key: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { key: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
  { key: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash-Lite Preview' },
  { key: 'gpt-5.4-mini', label: 'GPT-5.4 Mini' },
  { key: 'gpt-5.4-nano', label: 'GPT-5.4 Nano' },
] as const;

export type DecaGenerationModelKey = typeof ADMIN_DECA_GENERATION_MODELS[number]['key'];

export type DecaCatalogBatchStatus = 'queued' | 'running' | 'completed' | 'completed_partial' | 'failed';
export type DecaCatalogBatchEventStatus = 'queued' | 'running' | 'published' | 'published_partial' | 'failed';

export interface DecaCatalogBatchRunResult {
  batchId: string;
  status: DecaCatalogBatchStatus;
  totalRequested: number;
  totalSucceeded: number;
  totalFailed: number;
  events: Array<{
    batchEventId: string;
    eventCode: DecaEvent;
    eventName: string;
    cluster: string;
    requestedCount: number;
    succeededCount: number;
    failedCount: number;
    status: DecaCatalogBatchEventStatus;
  }>;
}

export interface DecaCatalogBatchRecord {
  batchId: string;
  createdByUserId: string;
  modelKey: DecaGenerationModelKey;
  requestedCountPerEvent: number;
  selectedEventCodes: DecaEvent[];
  status: DecaCatalogBatchStatus;
  totalRequested: number;
  totalSucceeded: number;
  totalFailed: number;
  startedAt: string | null;
  finishedAt: string | null;
  lastHeartbeatAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DecaCatalogBatchEventRecord {
  batchEventId: string;
  batchId: string;
  eventCode: DecaEvent;
  eventName: string;
  cluster: string;
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  status: DecaCatalogBatchEventStatus;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DecaCatalogProgressResponse extends DecaCatalogBatchRecord {
  events: DecaCatalogBatchEventRecord[];
}

export interface DecaCatalogSummaryEvent {
  eventCode: DecaEvent;
  eventName: string;
  cluster: string;
  seedCount: number;
  publishedCount: number;
}

export interface DecaCatalogSummaryResponse {
  supportedEvents: DecaCatalogSummaryEvent[];
  totals: {
    published: number;
    supportedEvents: number;
    emptyEvents: number;
  };
}

interface DecaCatalogStore {
  createBatch(input: {
    createdByUserId: string;
    modelKey: DecaGenerationModelKey;
    requestedCountPerEvent: number;
    selectedEventCodes: DecaEvent[];
    status: DecaCatalogBatchStatus;
    totalRequested: number;
    totalSucceeded: number;
    totalFailed: number;
    createdAt: string;
    updatedAt: string;
  }): Promise<{ id: string }>;
  deleteBatch?(batchId: string): Promise<void>;
  getBatch?(batchId: string): Promise<DecaCatalogBatchRecord | null>;
  listBatchEvents?(batchId: string): Promise<DecaCatalogBatchEventRecord[]>;
  updateBatch(batchId: string, input: Partial<{
    status: DecaCatalogBatchStatus;
    totalRequested: number;
    totalSucceeded: number;
    totalFailed: number;
    startedAt: string | null;
    finishedAt: string | null;
    lastHeartbeatAt: string | null;
    updatedAt: string;
  }>): Promise<void>;
  createBatchEvent(input: {
    batchId: string;
    eventCode: DecaEvent;
    eventName: string;
    cluster: string;
    requestedCount: number;
    succeededCount: number;
    failedCount: number;
    status: DecaCatalogBatchEventStatus;
    createdAt: string;
    updatedAt: string;
  }): Promise<{ id: string }>;
  updateBatchEvent(batchEventId: string, input: Partial<{
    status: DecaCatalogBatchEventStatus;
    requestedCount: number;
    succeededCount: number;
    failedCount: number;
    startedAt: string | null;
    finishedAt: string | null;
    lastHeartbeatAt: string | null;
    updatedAt: string;
  }>): Promise<void>;
  createCatalogScenario(input: {
    batchId: string;
    batchEventId: string;
    eventCode: DecaEvent;
    eventName: string;
    cluster: string;
    sourceTopic: string | null;
    sourceSeedTitle: string | null;
    sourceSeedPdfUrl: string | null;
    title: string;
    payload: unknown;
    modelKey: DecaGenerationModelKey;
    isPublished: boolean;
    publishedAt: string | null;
    createdAt: string;
    updatedAt: string;
  }): Promise<{ id: string }>;
  deleteAllCatalogScenarios?(): Promise<{ deletedCount: number }>;
  publishBatchEventScenarios(batchEventId: string, publishedAt: string): Promise<void>;
  listPublishedCatalogEventCodes?(): Promise<Array<{ eventCode: DecaEvent }>>;
}

interface DecaCatalogGenerationDependencies {
  store?: DecaCatalogStore;
  now?: () => Date;
  generateScenario?: typeof generateAIScenario;
}

interface DecaCatalogScenarioInput {
  batchId: string;
  batchEventId: string;
  eventCode: DecaEvent;
  eventName: string;
  cluster: string;
  seed: DecaRoleplaySeed;
  modelKey: DecaGenerationModelKey;
  userId: string;
  generateScenario: typeof generateAIScenario;
}

interface BatchRow {
  id: string;
  created_by_user_id: string;
  model_key: DecaGenerationModelKey;
  requested_count_per_event: number;
  selected_event_codes: DecaEvent[];
  status: DecaCatalogBatchStatus;
  total_requested: number;
  total_succeeded: number;
  total_failed: number;
  started_at: string | null;
  finished_at: string | null;
  last_heartbeat_at: string | null;
  created_at: string;
  updated_at: string;
}

interface BatchEventRow {
  id: string;
  batch_id: string;
  event_code: DecaEvent;
  event_name: string;
  cluster: string;
  requested_count: number;
  succeeded_count: number;
  failed_count: number;
  status: DecaCatalogBatchEventStatus;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
  updated_at: string;
}

interface PublishedCatalogEventRow {
  event_code: DecaEvent;
}

function requireDefaultStore(): DecaCatalogStore {
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  return {
    async createBatch(input) {
      const { data, error } = await supabase
        .from('generated_deca_catalog_batches')
        .insert({
          created_by_user_id: input.createdByUserId,
          model_key: input.modelKey,
          requested_count_per_event: input.requestedCountPerEvent,
          selected_event_codes: input.selectedEventCodes,
          status: input.status,
          total_requested: input.totalRequested,
          total_succeeded: input.totalSucceeded,
          total_failed: input.totalFailed,
          created_at: input.createdAt,
          updated_at: input.updatedAt,
        })
        .select('id')
        .single();

      if (error || !data?.id) {
        throw new Error('Failed to create DECA catalog batch');
      }

      return { id: data.id as string };
    },
    async deleteBatch(batchId) {
      const { error } = await supabase
        .from('generated_deca_catalog_batches')
        .delete()
        .eq('id', batchId);

      if (error) {
        throw new Error('Failed to delete DECA catalog batch');
      }
    },
    async getBatch(batchId) {
      const { data, error } = await supabase
        .from('generated_deca_catalog_batches')
        .select('id, created_by_user_id, model_key, requested_count_per_event, selected_event_codes, status, total_requested, total_succeeded, total_failed, started_at, finished_at, last_heartbeat_at, created_at, updated_at')
        .eq('id', batchId)
        .maybeSingle();

      if (error) {
        throw new Error('Failed to load DECA catalog batch');
      }

      if (!data) {
        return null;
      }

      const row = data as BatchRow;
      return {
        batchId: row.id,
        createdByUserId: row.created_by_user_id,
        modelKey: row.model_key,
        requestedCountPerEvent: row.requested_count_per_event,
        selectedEventCodes: row.selected_event_codes,
        status: row.status,
        totalRequested: row.total_requested,
        totalSucceeded: row.total_succeeded,
        totalFailed: row.total_failed,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        lastHeartbeatAt: row.last_heartbeat_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      };
    },
    async listBatchEvents(batchId) {
      const { data, error } = await supabase
        .from('generated_deca_catalog_batch_events')
        .select('id, batch_id, event_code, event_name, cluster, requested_count, succeeded_count, failed_count, status, started_at, finished_at, created_at, updated_at')
        .eq('batch_id', batchId)
        .order('created_at', { ascending: true });

      if (error) {
        throw new Error('Failed to load DECA catalog batch events');
      }

      return ((data ?? []) as BatchEventRow[]).map((row) => ({
        batchEventId: row.id,
        batchId: row.batch_id,
        eventCode: row.event_code,
        eventName: row.event_name,
        cluster: row.cluster,
        requestedCount: row.requested_count,
        succeededCount: row.succeeded_count,
        failedCount: row.failed_count,
        status: row.status,
        startedAt: row.started_at,
        finishedAt: row.finished_at,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      }));
    },
    async updateBatch(batchId, input) {
      const { error } = await supabase
        .from('generated_deca_catalog_batches')
        .update({
          ...(input.status ? { status: input.status } : {}),
          ...(input.totalRequested !== undefined ? { total_requested: input.totalRequested } : {}),
          ...(input.totalSucceeded !== undefined ? { total_succeeded: input.totalSucceeded } : {}),
          ...(input.totalFailed !== undefined ? { total_failed: input.totalFailed } : {}),
          ...(input.startedAt !== undefined ? { started_at: input.startedAt } : {}),
          ...(input.finishedAt !== undefined ? { finished_at: input.finishedAt } : {}),
          ...(input.lastHeartbeatAt !== undefined ? { last_heartbeat_at: input.lastHeartbeatAt } : {}),
          ...(input.updatedAt ? { updated_at: input.updatedAt } : {}),
        })
        .eq('id', batchId);

      if (error) {
        throw new Error('Failed to update DECA catalog batch');
      }
    },
    async createBatchEvent(input) {
      const { data, error } = await supabase
        .from('generated_deca_catalog_batch_events')
        .insert({
          batch_id: input.batchId,
          event_code: input.eventCode,
          event_name: input.eventName,
          cluster: input.cluster,
          requested_count: input.requestedCount,
          succeeded_count: input.succeededCount,
          failed_count: input.failedCount,
          status: input.status,
          created_at: input.createdAt,
          updated_at: input.updatedAt,
        })
        .select('id')
        .single();

      if (error || !data?.id) {
        throw new Error('Failed to create DECA catalog batch event');
      }

      return { id: data.id as string };
    },
    async updateBatchEvent(batchEventId, input) {
      const { error } = await supabase
        .from('generated_deca_catalog_batch_events')
        .update({
          ...(input.status ? { status: input.status } : {}),
          ...(input.requestedCount !== undefined ? { requested_count: input.requestedCount } : {}),
          ...(input.succeededCount !== undefined ? { succeeded_count: input.succeededCount } : {}),
          ...(input.failedCount !== undefined ? { failed_count: input.failedCount } : {}),
          ...(input.startedAt !== undefined ? { started_at: input.startedAt } : {}),
          ...(input.finishedAt !== undefined ? { finished_at: input.finishedAt } : {}),
          ...(input.lastHeartbeatAt !== undefined ? { last_heartbeat_at: input.lastHeartbeatAt } : {}),
          ...(input.updatedAt ? { updated_at: input.updatedAt } : {}),
        })
        .eq('id', batchEventId);

      if (error) {
        throw new Error('Failed to update DECA catalog batch event');
      }
    },
    async createCatalogScenario(input) {
      const { data, error } = await supabase
        .from('generated_deca_catalog')
        .insert({
          batch_id: input.batchId,
          batch_event_id: input.batchEventId,
          event_code: input.eventCode,
          event_name: input.eventName,
          cluster: input.cluster,
          source_topic: input.sourceTopic,
          source_seed_title: input.sourceSeedTitle,
          source_seed_pdf_url: input.sourceSeedPdfUrl,
          title: input.title,
          payload: input.payload,
          model_key: input.modelKey,
          is_published: input.isPublished,
          published_at: input.publishedAt,
          created_at: input.createdAt,
          updated_at: input.updatedAt,
        })
        .select('id')
        .single();

      if (error || !data?.id) {
        throw new Error('Failed to create DECA catalog scenario');
      }

      return { id: data.id as string };
    },
    async deleteAllCatalogScenarios() {
      const { data, error } = await supabase
        .from('generated_deca_catalog')
        .delete()
        .not('id', 'is', null)
        .select('id');

      if (error) {
        throw new Error('Failed to delete DECA catalog scenarios');
      }

      return {
        deletedCount: data?.length ?? 0,
      };
    },
    async publishBatchEventScenarios(batchEventId, publishedAt) {
      const { error } = await supabase
        .from('generated_deca_catalog')
        .update({
          is_published: true,
          published_at: publishedAt,
          updated_at: publishedAt,
        })
        .eq('batch_event_id', batchEventId)
        .eq('is_published', false);

      if (error) {
        throw new Error('Failed to publish DECA catalog scenarios');
      }
    },
    async listPublishedCatalogEventCodes() {
      const { data, error } = await supabase
        .from('generated_deca_catalog')
        .select('event_code')
        .eq('is_published', true);

      if (error) {
        throw new Error('Failed to load DECA catalog summary');
      }

      return ((data ?? []) as PublishedCatalogEventRow[]).map((row) => ({ eventCode: row.event_code }));
    },
  };
}

function getBatchReader(store: DecaCatalogStore): NonNullable<DecaCatalogStore['getBatch']> {
  return store.getBatch ?? requireDefaultStore().getBatch!;
}

function getBatchEventsReader(store: DecaCatalogStore): NonNullable<DecaCatalogStore['listBatchEvents']> {
  return store.listBatchEvents ?? requireDefaultStore().listBatchEvents!;
}

function getPublishedCatalogEventCodesReader(
  store: DecaCatalogStore
): NonNullable<DecaCatalogStore['listPublishedCatalogEventCodes']> {
  return store.listPublishedCatalogEventCodes ?? requireDefaultStore().listPublishedCatalogEventCodes!;
}

function getDeleteAllCatalogScenariosWriter(
  store: DecaCatalogStore
): NonNullable<DecaCatalogStore['deleteAllCatalogScenarios']> {
  return store.deleteAllCatalogScenarios ?? requireDefaultStore().deleteAllCatalogScenarios!;
}

function mapBatchRecord(row: DecaCatalogBatchRecord): DecaCatalogBatchRecord {
  return row;
}

function mapBatchEventRecord(row: DecaCatalogBatchEventRecord): DecaCatalogBatchEventRecord {
  return row;
}

export async function createDecaCatalogBatch(params: {
  createdByUserId: string;
  selectedEventCodes: DecaEvent[];
  countPerEvent: number;
  modelKey: DecaGenerationModelKey;
}, dependencies: DecaCatalogGenerationDependencies = {}): Promise<{ batchId: string }> {
  if (params.selectedEventCodes.length === 0) {
    throw new Error('At least one DECA event code is required');
  }

  if (params.countPerEvent <= 0) {
    throw new Error('requestedCountPerEvent must be greater than zero');
  }

  const now = dependencies.now ?? (() => new Date());
  const store = dependencies.store ?? requireDefaultStore();
  const timestamp = now().toISOString();

  const batch = await store.createBatch({
    createdByUserId: params.createdByUserId,
    modelKey: params.modelKey,
    requestedCountPerEvent: params.countPerEvent,
    selectedEventCodes: params.selectedEventCodes,
    status: 'queued',
    totalRequested: 0,
    totalSucceeded: 0,
    totalFailed: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  });

  try {
    for (const eventCode of params.selectedEventCodes) {
      const eventMetadata = getDecaEventMetadata(eventCode);
      await store.createBatchEvent({
        batchId: batch.id,
        eventCode,
        eventName: eventMetadata.eventName,
        cluster: eventMetadata.cluster,
        requestedCount: params.countPerEvent,
        succeededCount: 0,
        failedCount: 0,
        status: 'queued',
        createdAt: timestamp,
        updatedAt: timestamp,
      });
    }
  } catch (error) {
    try {
      if (store.deleteBatch) {
        await store.deleteBatch(batch.id);
      }
    } catch (rollbackError) {
      console.error('[DecaCatalogGeneration] Failed to roll back batch after creation error:', rollbackError);
    }

    throw error;
  }

  return { batchId: batch.id };
}

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function sortByDeterministicScore<T>(values: T[], seed: string, getKey: (value: T) => string): T[] {
  return [...values].sort((left, right) => {
    const leftScore = stableHash(`${seed}:${getKey(left)}`);
    const rightScore = stableHash(`${seed}:${getKey(right)}`);
    return leftScore - rightScore || getKey(left).localeCompare(getKey(right));
  });
}

function selectTopicAwareSeeds(params: {
  eventCode: DecaEvent;
  requestedCount: number;
  modelKey: DecaGenerationModelKey;
  batchId: string;
}): DecaRoleplaySeed[] {
  const seeds = listDecaSeedsByEvent(params.eventCode);
  if (seeds.length === 0) {
    throw new Error(`No DECA seeds available for ${params.eventCode}`);
  }

  const topicBuckets = new Map<string, DecaRoleplaySeed[]>();
  for (const seed of seeds) {
    const topic = seed.topic.trim();
    const bucket = topicBuckets.get(topic) ?? [];
    bucket.push(seed);
    topicBuckets.set(topic, bucket);
  }

  const topics = Array.from(topicBuckets.keys()).sort((left, right) => left.localeCompare(right));
  const orderedBuckets = new Map<string, DecaRoleplaySeed[]>();
  for (const topic of topics) {
    const bucket = topicBuckets.get(topic) ?? [];
    orderedBuckets.set(topic, sortByDeterministicScore(bucket, `${params.batchId}:${params.eventCode}:${params.modelKey}:${topic}`, (seed) => seed.id));
  }

  const pointers = new Map<string, number>(topics.map((topic) => [topic, 0]));
  const selectedSeeds: DecaRoleplaySeed[] = [];

  for (let index = 0; index < params.requestedCount; index += 1) {
    const topic = topics[index % topics.length];
    const bucket = orderedBuckets.get(topic) ?? [];
    const pointer = pointers.get(topic) ?? 0;
    selectedSeeds.push(bucket[pointer % bucket.length]);
    pointers.set(topic, pointer + 1);
  }

  return selectedSeeds;
}

async function generateCatalogScenario(params: DecaCatalogScenarioInput): Promise<unknown> {
  const eventMetadata = getDecaEventMetadata(params.eventCode);
  return params.generateScenario({
    userId: params.userId,
    request: {
      type: 'deca',
      cluster: eventMetadata.cluster,
      eventCode: params.eventCode,
      eventName: params.eventName,
      selectedExamples: [
        {
          title: params.seed.title,
          topic: params.seed.topic,
          description: params.seed.description,
          pdfUrl: params.seed.pdfUrl,
        },
      ],
      requestedPerformanceIndicators: [],
    },
    modelOverride: params.modelKey,
  });
}

async function runDecaCatalogGenerationBatchFromLoadedBatch(params: {
  batch: DecaCatalogBatchRecord;
  events: DecaCatalogBatchEventRecord[];
}, dependencies: DecaCatalogGenerationDependencies = {}): Promise<DecaCatalogBatchRunResult> {
  const now = dependencies.now ?? (() => new Date());
  const store = dependencies.store ?? requireDefaultStore();
  const generateScenario = dependencies.generateScenario ?? generateAIScenario;
  const batch = mapBatchRecord(params.batch);
  const selectedEventCodes = batch.selectedEventCodes;
  const eventByCode = new Map(params.events.map((event) => [event.eventCode, mapBatchEventRecord(event)]));
  const eventSummaries: DecaCatalogBatchRunResult['events'] = [];
  let totalSucceeded = 0;
  let totalFailed = 0;
  let totalRequested = 0;

  await store.updateBatch(batch.batchId, {
    status: 'running',
    startedAt: batch.startedAt ?? now().toISOString(),
    lastHeartbeatAt: now().toISOString(),
    updatedAt: now().toISOString(),
  });

  for (const eventCode of selectedEventCodes) {
    const eventMetadata = getDecaEventMetadata(eventCode);
    const batchEvent = eventByCode.get(eventCode);
    if (!batchEvent) {
      throw new Error(`Missing batch event for ${eventCode}`);
    }

    await store.updateBatchEvent(batchEvent.batchEventId, {
      status: 'running',
      startedAt: batchEvent.startedAt ?? now().toISOString(),
      lastHeartbeatAt: now().toISOString(),
      updatedAt: now().toISOString(),
    });

    const selectedSeeds = selectTopicAwareSeeds({
      eventCode,
      requestedCount: batch.requestedCountPerEvent,
      modelKey: batch.modelKey,
      batchId: batch.batchId,
    });

    let succeededCount = 0;
    let failedCount = 0;

    for (const seed of selectedSeeds) {
      const attemptStartedAt = now().toISOString();
      try {
        const scenario = await generateCatalogScenario({
          batchId: batch.batchId,
          batchEventId: batchEvent.batchEventId,
          eventCode,
          eventName: eventMetadata.eventName,
          cluster: eventMetadata.cluster,
          seed,
          modelKey: batch.modelKey,
          userId: batch.createdByUserId,
          generateScenario,
        });

        await store.createCatalogScenario({
          batchId: batch.batchId,
          batchEventId: batchEvent.batchEventId,
          eventCode,
          eventName: eventMetadata.eventName,
          cluster: eventMetadata.cluster,
          sourceTopic: seed.topic,
          sourceSeedTitle: seed.title,
          sourceSeedPdfUrl: seed.pdfUrl,
          title: (scenario as { title?: string }).title ?? seed.title,
          payload: scenario,
          modelKey: batch.modelKey,
          isPublished: false,
          publishedAt: null,
          createdAt: attemptStartedAt,
          updatedAt: attemptStartedAt,
        });

        succeededCount += 1;
        totalSucceeded += 1;
      } catch {
        failedCount += 1;
        totalFailed += 1;
      }

      totalRequested += 1;
      const heartbeatAt = now().toISOString();
      await store.updateBatchEvent(batchEvent.batchEventId, {
        succeededCount,
        failedCount,
        lastHeartbeatAt: heartbeatAt,
        updatedAt: heartbeatAt,
      });
      await store.updateBatch(batch.batchId, {
        totalRequested,
        totalSucceeded,
        totalFailed,
        lastHeartbeatAt: heartbeatAt,
        updatedAt: heartbeatAt,
      });
    }

    const finishedAt = now().toISOString();
    const eventStatus: DecaCatalogBatchEventStatus = succeededCount > 0
      ? (failedCount > 0 ? 'published_partial' : 'published')
      : 'failed';

    if (succeededCount > 0) {
      await store.publishBatchEventScenarios(batchEvent.batchEventId, finishedAt);
    }

    await store.updateBatchEvent(batchEvent.batchEventId, {
      status: eventStatus,
      succeededCount,
      failedCount,
      finishedAt,
      lastHeartbeatAt: finishedAt,
      updatedAt: finishedAt,
    });

    eventSummaries.push({
      batchEventId: batchEvent.batchEventId,
      eventCode,
      eventName: eventMetadata.eventName,
      cluster: eventMetadata.cluster,
      requestedCount: batch.requestedCountPerEvent,
      succeededCount,
      failedCount,
      status: eventStatus,
    });
  }

  const finishedAt = now().toISOString();
  const batchStatus: DecaCatalogBatchStatus = totalSucceeded === 0
    ? 'failed'
    : totalFailed > 0
      ? 'completed_partial'
      : 'completed';

  await store.updateBatch(batch.batchId, {
    status: batchStatus,
    totalRequested,
    totalSucceeded,
    totalFailed,
    finishedAt,
    lastHeartbeatAt: finishedAt,
    updatedAt: finishedAt,
  });

  return {
    batchId: batch.batchId,
    status: batchStatus,
    totalRequested,
    totalSucceeded,
    totalFailed,
    events: eventSummaries,
  };
}

async function markBatchExecutionFailed(params: {
  batchId: string;
  store: DecaCatalogStore;
  now: () => Date;
}): Promise<void> {
  const timestamp = params.now().toISOString();

  try {
    const currentEvents = await getBatchEventsReader(params.store)(params.batchId);
    for (const event of currentEvents) {
      if (event.status !== 'queued' && event.status !== 'running') {
        continue;
      }

      await params.store.updateBatchEvent(event.batchEventId, {
        status: 'failed',
        finishedAt: timestamp,
        lastHeartbeatAt: timestamp,
        updatedAt: timestamp,
      });
    }
  } catch (error) {
    console.error('[DecaCatalogGeneration] Failed to mark batch events as failed:', error);
  }

  try {
    await params.store.updateBatch(params.batchId, {
      status: 'failed',
      finishedAt: timestamp,
      lastHeartbeatAt: timestamp,
      updatedAt: timestamp,
    });
  } catch (error) {
    console.error('[DecaCatalogGeneration] Failed to mark batch as failed:', error);
  }
}

export async function enqueueDecaCatalogBatchGeneration(params: {
  batchId: string;
}, dependencies: DecaCatalogGenerationDependencies = {}): Promise<DecaCatalogBatchRunResult> {
  const now = dependencies.now ?? (() => new Date());
  const store = dependencies.store ?? requireDefaultStore();
  const batchReader = getBatchReader(store);
  const eventsReader = getBatchEventsReader(store);
  const batch = await batchReader(params.batchId);
  if (!batch) {
    throw new Error('DECA catalog batch not found');
  }

  const events = await eventsReader(params.batchId);
  try {
    return await runDecaCatalogGenerationBatchFromLoadedBatch({
      batch,
      events,
    }, dependencies);
  } catch (error) {
    await markBatchExecutionFailed({
      batchId: params.batchId,
      store,
      now,
    });
    throw error;
  }
}

export async function getDecaCatalogBatch(params: {
  batchId: string;
}, dependencies: DecaCatalogGenerationDependencies = {}): Promise<DecaCatalogProgressResponse | null> {
  const store = dependencies.store ?? requireDefaultStore();
  const batchReader = getBatchReader(store);
  const eventsReader = getBatchEventsReader(store);
  const batch = await batchReader(params.batchId);
  if (!batch) {
    return null;
  }

  const events = await eventsReader(params.batchId);
  return {
    ...batch,
    events,
  };
}

export async function getDecaCatalogSummary(
  dependencies: DecaCatalogGenerationDependencies = {}
): Promise<DecaCatalogSummaryResponse> {
  const store = dependencies.store ?? requireDefaultStore();
  const supportedEvents = listSupportedDecaSeedEvents();
  const publishedRows = await getPublishedCatalogEventCodesReader(store)();
  const publishedCountByEvent = new Map<DecaEvent, number>();

  for (const row of publishedRows) {
    publishedCountByEvent.set(row.eventCode, (publishedCountByEvent.get(row.eventCode) ?? 0) + 1);
  }

  const enrichedSupportedEvents = supportedEvents.map((event) => ({
    eventCode: event.eventCode as DecaEvent,
    eventName: event.eventName,
    cluster: event.cluster,
    seedCount: event.seedCount,
    publishedCount: publishedCountByEvent.get(event.eventCode as DecaEvent) ?? 0,
  })) as DecaCatalogSummaryEvent[];

  return {
    supportedEvents: enrichedSupportedEvents,
    totals: {
      published: enrichedSupportedEvents.reduce((sum, event) => sum + event.publishedCount, 0),
      supportedEvents: enrichedSupportedEvents.length,
      emptyEvents: enrichedSupportedEvents.filter((event) => event.publishedCount === 0).length,
    },
  };
}

export async function deleteAllDecaCatalogScenarios(
  dependencies: DecaCatalogGenerationDependencies = {}
): Promise<{ deletedCount: number }> {
  const store = dependencies.store ?? requireDefaultStore();
  return getDeleteAllCatalogScenariosWriter(store)();
}

export async function runDecaCatalogGenerationBatch(params: {
  createdByUserId: string;
  selectedEventCodes: DecaEvent[];
  requestedCountPerEvent: number;
  modelKey: DecaGenerationModelKey;
}, dependencies: DecaCatalogGenerationDependencies = {}): Promise<DecaCatalogBatchRunResult> {
  if (params.selectedEventCodes.length === 0) {
    throw new Error('At least one DECA event code is required');
  }

  if (params.requestedCountPerEvent <= 0) {
    throw new Error('requestedCountPerEvent must be greater than zero');
  }

  const now = dependencies.now ?? (() => new Date());
  const store = dependencies.store ?? requireDefaultStore();
  const startedAt = now().toISOString();

  const batch = await store.createBatch({
    createdByUserId: params.createdByUserId,
    modelKey: params.modelKey,
    requestedCountPerEvent: params.requestedCountPerEvent,
    selectedEventCodes: params.selectedEventCodes,
    status: 'queued',
    totalRequested: 0,
    totalSucceeded: 0,
    totalFailed: 0,
    createdAt: startedAt,
    updatedAt: startedAt,
  });

  await store.updateBatch(batch.id, {
    status: 'running',
    startedAt,
    lastHeartbeatAt: startedAt,
    updatedAt: startedAt,
  });

  const eventSummaries: DecaCatalogBatchRunResult['events'] = [];
  let totalSucceeded = 0;
  let totalFailed = 0;
  let totalRequested = 0;

  for (const eventCode of params.selectedEventCodes) {
    const eventMetadata = getDecaEventMetadata(eventCode);
    const batchEventStartedAt = now().toISOString();
    const batchEvent = await store.createBatchEvent({
      batchId: batch.id,
      eventCode,
      eventName: eventMetadata.eventName,
      cluster: eventMetadata.cluster,
      requestedCount: params.requestedCountPerEvent,
      succeededCount: 0,
      failedCount: 0,
      status: 'queued',
      createdAt: batchEventStartedAt,
      updatedAt: batchEventStartedAt,
    });

    await store.updateBatchEvent(batchEvent.id, {
      status: 'running',
      startedAt: batchEventStartedAt,
      lastHeartbeatAt: batchEventStartedAt,
      updatedAt: batchEventStartedAt,
    });

    const selectedSeeds = selectTopicAwareSeeds({
      eventCode,
      requestedCount: params.requestedCountPerEvent,
      modelKey: params.modelKey,
      batchId: batch.id,
    });

    let succeededCount = 0;
    let failedCount = 0;

    for (const seed of selectedSeeds) {
      const attemptStartedAt = now().toISOString();
      try {
        const scenario = await generateCatalogScenario({
          batchId: batch.id,
          batchEventId: batchEvent.id,
          eventCode,
          eventName: eventMetadata.eventName,
          cluster: eventMetadata.cluster,
          seed,
          modelKey: params.modelKey,
          userId: params.createdByUserId,
          generateScenario: dependencies.generateScenario ?? generateAIScenario,
        });

        await store.createCatalogScenario({
          batchId: batch.id,
          batchEventId: batchEvent.id,
          eventCode,
          eventName: eventMetadata.eventName,
          cluster: eventMetadata.cluster,
          sourceTopic: seed.topic,
          sourceSeedTitle: seed.title,
          sourceSeedPdfUrl: seed.pdfUrl,
          title: (scenario as { title?: string }).title ?? seed.title,
          payload: scenario,
          modelKey: params.modelKey,
          isPublished: false,
          publishedAt: null,
          createdAt: attemptStartedAt,
          updatedAt: attemptStartedAt,
        });

        succeededCount += 1;
        totalSucceeded += 1;
      } catch {
        failedCount += 1;
        totalFailed += 1;
      }

      totalRequested += 1;
      const heartbeatAt = now().toISOString();
      await store.updateBatchEvent(batchEvent.id, {
        succeededCount,
        failedCount,
        lastHeartbeatAt: heartbeatAt,
        updatedAt: heartbeatAt,
      });
      await store.updateBatch(batch.id, {
        totalRequested,
        totalSucceeded,
        totalFailed,
        lastHeartbeatAt: heartbeatAt,
        updatedAt: heartbeatAt,
      });
    }

    const finishedAt = now().toISOString();
    const eventStatus: DecaCatalogBatchEventStatus = succeededCount > 0
      ? (failedCount > 0 ? 'published_partial' : 'published')
      : 'failed';

    if (succeededCount > 0) {
      await store.publishBatchEventScenarios(batchEvent.id, finishedAt);
    }

    await store.updateBatchEvent(batchEvent.id, {
      status: eventStatus,
      succeededCount,
      failedCount,
      finishedAt,
      lastHeartbeatAt: finishedAt,
      updatedAt: finishedAt,
    });

    eventSummaries.push({
      batchEventId: batchEvent.id,
      eventCode,
      eventName: eventMetadata.eventName,
      cluster: eventMetadata.cluster,
      requestedCount: params.requestedCountPerEvent,
      succeededCount,
      failedCount,
      status: eventStatus,
    });
  }

  const finishedAt = now().toISOString();
  const batchStatus: DecaCatalogBatchStatus = totalSucceeded === 0
    ? 'failed'
    : totalFailed > 0
      ? 'completed_partial'
      : 'completed';

  await store.updateBatch(batch.id, {
    status: batchStatus,
    totalRequested,
    totalSucceeded,
    totalFailed,
    finishedAt,
    lastHeartbeatAt: finishedAt,
    updatedAt: finishedAt,
  });

  return {
    batchId: batch.id,
    status: batchStatus,
    totalRequested,
    totalSucceeded,
    totalFailed,
    events: eventSummaries,
  };
}
