import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email?: string;
  };
}

export interface HealthResponse {
  status: 'ok' | 'degraded';
  version: string;
  timestamp: string;
  services: {
    database: 'up' | 'down' | 'unconfigured';
    gemini: 'up' | 'down' | 'unconfigured';
    openai: 'up' | 'down' | 'unconfigured';
    assemblyai: 'up' | 'down' | 'unconfigured';
  };
}

export interface CreateSessionRequest {
  mode: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  speechStats?: {
    wordCount: number;
    fillerWordCount: number;
    avgWpm: number;
  };
}
