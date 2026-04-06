import type { DecaEvent } from './drills';

export const ADMIN_DECA_GENERATION_MODELS = [
  { key: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { key: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
  { key: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash-Lite Preview' },
  { key: 'gpt-5.4-mini', label: 'GPT-5.4 Mini' },
  { key: 'gpt-5.4-nano', label: 'GPT-5.4 Nano' },
] as const;

export type AdminDecaGenerationModelKey = typeof ADMIN_DECA_GENERATION_MODELS[number]['key'];

export type AdminDecaCatalogBatchStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'completed_partial'
  | 'failed';

export type AdminDecaCatalogBatchEventStatus =
  | 'queued'
  | 'running'
  | 'published'
  | 'published_partial'
  | 'failed';

export interface AdminDecaCatalogSummaryEvent {
  eventCode: DecaEvent;
  eventName: string;
  cluster: string;
  seedCount: number;
  publishedCount: number;
}

export interface AdminDecaCatalogSummaryResponse {
  supportedEvents: AdminDecaCatalogSummaryEvent[];
  totals: {
    published: number;
    supportedEvents: number;
    emptyEvents: number;
  };
}

export interface AdminDecaCatalogStartRequest {
  eventCodes: DecaEvent[];
  countPerEvent: number;
  modelKey: AdminDecaGenerationModelKey;
}

export interface AdminDecaCatalogStartResponse {
  batchId: string;
  status: 'queued';
}

export interface AdminDecaCatalogDeleteAllResponse {
  deletedCount: number;
}

export interface AdminDecaCatalogBatchEventProgress {
  batchEventId: string;
  batchId: string;
  eventCode: DecaEvent;
  eventName: string;
  cluster: string;
  requestedCount: number;
  succeededCount: number;
  failedCount: number;
  status: AdminDecaCatalogBatchEventStatus;
  startedAt: string | null;
  finishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminDecaCatalogBatchProgress {
  batchId: string;
  createdByUserId: string;
  modelKey: AdminDecaGenerationModelKey;
  requestedCountPerEvent: number;
  selectedEventCodes: DecaEvent[];
  status: AdminDecaCatalogBatchStatus;
  totalRequested: number;
  totalSucceeded: number;
  totalFailed: number;
  startedAt: string | null;
  finishedAt: string | null;
  lastHeartbeatAt: string | null;
  createdAt: string;
  updatedAt: string;
  events: AdminDecaCatalogBatchEventProgress[];
}

declare module '@/lib/services/api' {
  export function getAdminDecaCatalogSummary(): Promise<AdminDecaCatalogSummaryResponse>;
  export function startAdminDecaCatalogBatch(
    request: AdminDecaCatalogStartRequest
  ): Promise<AdminDecaCatalogStartResponse>;
  export function deleteAllAdminDecaCatalogScenarios(): Promise<AdminDecaCatalogDeleteAllResponse>;
  export function getAdminDecaCatalogBatch(batchId: string): Promise<AdminDecaCatalogBatchProgress>;
}
