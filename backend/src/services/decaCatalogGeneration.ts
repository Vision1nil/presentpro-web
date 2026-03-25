import { createSupabaseAdminClient } from '../supabase.js';
import { generateAIScenario } from './aiScenarioGeneration.js';
import {
  getDecaEventMetadata,
  listDecaSeedsByEvent,
  type DecaEvent,
  type DecaRoleplaySeed,
} from '../config/decaRoleplaySeeds.js';

export const ADMIN_DECA_GENERATION_MODELS = [
  { key: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { key: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
  { key: 'gpt-5.4-mini', label: 'GPT-5.4 Mini' },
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
  publishBatchEventScenarios(batchEventId: string, publishedAt: string): Promise<void>;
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
  };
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
  const generateScenario = dependencies.generateScenario ?? generateAIScenario;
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
          generateScenario,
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
