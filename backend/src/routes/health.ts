import { Router } from 'express';
import { createSupabaseAdminClient } from '../supabase.js';
import { env } from '../env.js';
import type { HealthResponse } from '../types/api.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  const services: HealthResponse['services'] = {
    database: 'unconfigured',
    gemini: 'unconfigured',
    openai: 'unconfigured',
    assemblyai: 'unconfigured',
  };

  const supabase = createSupabaseAdminClient();
  if (supabase) {
    try {
      const { error } = await supabase.from('profiles').select('id').limit(1);
      services.database = error ? 'down' : 'up';
    } catch {
      services.database = 'down';
    }
  }

  try {
    const config = env();
    services.gemini = config.GEMINI_API_KEY ? 'up' : 'unconfigured';
    services.openai = config.OPENAI_API_KEY ? 'up' : 'unconfigured';
    services.assemblyai = config.ASSEMBLY_AI_API_KEY ? 'up' : 'unconfigured';
  } catch {
    services.gemini = 'unconfigured';
    services.openai = 'unconfigured';
    services.assemblyai = 'unconfigured';
  }

  const allUp = Object.values(services).every(s => s === 'up' || s === 'unconfigured');

  const response: HealthResponse = {
    status: allUp ? 'ok' : 'degraded',
    version: '0.1.0',
    timestamp: new Date().toISOString(),
    services,
  };

  res.json(response);
});
