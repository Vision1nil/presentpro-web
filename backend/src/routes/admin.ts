import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { defaultLimiter, readLimiter } from '../middleware/rateLimit.js';
import { requirePlatformAdmin } from '../middleware/platformAdmin.js';
import { createSupabaseAdminClient } from '../supabase.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { DECA_EVENT_METADATA, type DecaEvent } from '../config/decaRoleplaySeeds.js';
import {
  ADMIN_DECA_GENERATION_MODELS,
  createDecaCatalogBatch,
  deleteAllDecaCatalogScenarios,
  enqueueDecaCatalogBatchGeneration,
  getDecaCatalogBatch,
  getDecaCatalogSummary,
  type DecaGenerationModelKey,
} from '../services/decaCatalogGeneration.js';

export const adminRouter = Router();

const ImportUserRowSchema = z.object({
  first_name: z.string().min(1),
  last_name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  date_of_birth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const ImportUsersRequestSchema = z.object({
  organization: z.string().min(1),
  rows: z.array(ImportUserRowSchema).min(1),
  plan: z.enum(['base_monthly', 'premium_monthly']).optional(),
  durationMonths: z.number().int().min(1).max(120).optional(),
});

const UsageSummaryQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  organization: z.string().min(1).optional(),
});

const SupportedDecaEventCodes = Object.keys(DECA_EVENT_METADATA) as [DecaEvent, ...DecaEvent[]];
const AdminDecaGenerationModelKeys = ADMIN_DECA_GENERATION_MODELS.map(
  (model) => model.key
) as [DecaGenerationModelKey, ...DecaGenerationModelKey[]];

const StartDecaCatalogBatchSchema = z.object({
  eventCodes: z.array(z.enum(SupportedDecaEventCodes)).min(1).max(20).superRefine((eventCodes, ctx) => {
    const uniqueCodes = new Set(eventCodes);
    if (uniqueCodes.size !== eventCodes.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Duplicate event codes are not allowed',
      });
    }
  }),
  countPerEvent: z.number().int().min(1).max(50),
  modelKey: z.enum(AdminDecaGenerationModelKeys),
});

const DecaCatalogBatchParamsSchema = z.object({
  batchId: z.string().uuid(),
});

const USAGE_SUMMARY_PAGE_SIZE = 1000;
const ORG_USER_ID_FILTER_CHUNK_SIZE = 200;

interface OrgUserRow {
  id: string;
}

interface UsageSummarySessionRow {
  user_id: string;
  duration_seconds: number | null;
  created_at: string;
}

interface UsageCostEventRow {
  user_id: string;
  source: string;
  estimated_cost_usd: number | string | null;
}

type ImportPlanCode = 'base_monthly' | 'premium_monthly';

function getAccessLevelForImportPlan(plan: ImportPlanCode): 'base' | 'premium' {
  return plan === 'premium_monthly' ? 'premium' : 'base';
}

function calculateEntitlementPeriod(durationMonths?: number): {
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
} {
  if (!durationMonths) {
    return {
      currentPeriodStart: null,
      currentPeriodEnd: null,
    };
  }

  const start = new Date();
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + durationMonths);

  return {
    currentPeriodStart: start.toISOString(),
    currentPeriodEnd: end.toISOString(),
  };
}

async function findAuthUserByEmail(
  supabase: NonNullable<ReturnType<typeof createSupabaseAdminClient>>,
  email: string
): Promise<{ id: string; email?: string | null } | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const { data, error } = await supabase.rpc('get_auth_user_by_email', {
    p_email: normalizedEmail,
  });

  if (error) {
    throw error;
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.id) {
    return null;
  }

  return {
    id: row.id,
    email: row.email ?? null,
  };
}

function parseIsoDateStart(date: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  // Reject calendar rollovers (e.g. 2026-02-31 -> 2026-03-03).
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return parsed;
}

async function fetchAllRows<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
): Promise<T[]> {
  const rows: T[] = [];
  let from = 0;

  while (true) {
    const to = from + USAGE_SUMMARY_PAGE_SIZE - 1;
    const { data, error } = await fetchPage(from, to);
    if (error) {
      throw error;
    }

    if (!data || data.length === 0) {
      break;
    }

    rows.push(...data);

    if (data.length < USAGE_SUMMARY_PAGE_SIZE) {
      break;
    }

    from += USAGE_SUMMARY_PAGE_SIZE;
  }

  return rows;
}

function chunkArray<T>(values: T[], chunkSize: number): T[][] {
  if (values.length === 0 || chunkSize <= 0) {
    return [];
  }

  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += chunkSize) {
    chunks.push(values.slice(index, index + chunkSize));
  }

  return chunks;
}

async function fetchRowsByUserIdChunks<T>(
  orgUserIds: string[] | null,
  fetchRowsForUserIds: (userIds: string[] | null) => Promise<T[]>
): Promise<T[]> {
  if (!orgUserIds) {
    return fetchRowsForUserIds(null);
  }

  const userIdChunks = chunkArray(orgUserIds, ORG_USER_ID_FILTER_CHUNK_SIZE);
  const rows: T[] = [];

  for (const userIdChunk of userIdChunks) {
    const chunkRows = await fetchRowsForUserIds(userIdChunk);
    rows.push(...chunkRows);
  }

  return rows;
}

export async function importUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  const parsed = ImportUsersRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { organization, rows } = parsed.data;
  const plan = parsed.data.plan ?? 'base_monthly';
  const accessLevel = getAccessLevelForImportPlan(plan);
  const entitlementPeriod = calculateEntitlementPeriod(parsed.data.durationMonths);
  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    res.status(500).json({ error: 'Internal server error' });
    return;
  }

  const results: Array<{ status: string; email: string; user_id?: string; error?: string }> = [];
  let created = 0;
  let failed = 0;

  for (const row of rows) {
    let createdUserId: string | null = null;
    const legalAcceptedAt = new Date().toISOString();

    const rollbackCreatedUser = async () => {
      if (!createdUserId) {
        return;
      }

      const { error: deleteError } = await supabase.auth.admin.deleteUser(createdUserId);
      if (deleteError) {
        console.error('[ImportUsers] Failed to roll back auth user for', row.email, deleteError);
      }
    };

    try {
      const existing = await findAuthUserByEmail(supabase, row.email);
      if (existing) {
        results.push({ status: 'failed', email: row.email, error: 'duplicate_email' });
        failed++;
        continue;
      }

      const { data: authData, error: createError } = await supabase.auth.admin.createUser({
        email: row.email,
        password: row.password,
        email_confirm: true,
        user_metadata: {
          first_name: row.first_name,
          last_name: row.last_name,
          date_of_birth: row.date_of_birth,
          accepted_legal: true,
          terms_privacy_accepted_at: legalAcceptedAt,
        },
      });

      if (createError || !authData?.user) {
        results.push({ status: 'failed', email: row.email, error: createError?.message || 'create_user_failed' });
        failed++;
        continue;
      }

      createdUserId = authData.user.id;

      const { error: profileError } = await supabase.from('profiles').upsert({
        id: createdUserId,
        first_name: row.first_name,
        last_name: row.last_name,
        date_of_birth: row.date_of_birth,
        organization: organization,
        role: 'user',
      });

      if (profileError) {
        console.error('[ImportUsers] Failed to upsert profile for', row.email, profileError);
        await rollbackCreatedUser();
        results.push({ status: 'failed', email: row.email, error: 'profile_upsert_failed' });
        failed++;
        continue;
      }

      const { error: entitlementError } = await supabase.from('billing_entitlements').upsert({
        user_id: createdUserId,
        plan_code: plan,
        access_level: accessLevel,
        billing_status: 'active',
        interval: 'month',
        current_period_start: entitlementPeriod.currentPeriodStart,
        current_period_end: entitlementPeriod.currentPeriodEnd,
      });

      if (entitlementError) {
        console.error('[ImportUsers] Failed to upsert billing_entitlements for', row.email, entitlementError);
        await rollbackCreatedUser();
        results.push({ status: 'failed', email: row.email, error: 'entitlement_upsert_failed' });
        failed++;
        continue;
      }

      results.push({ status: 'created', email: row.email, user_id: createdUserId });
      created++;
    } catch (err) {
      await rollbackCreatedUser();
      results.push({ status: 'failed', email: row.email, error: 'create_user_failed' });
      failed++;
    }
  }

  res.json({
    processed: rows.length,
    created,
    failed,
    results,
  });
}

adminRouter.post('/deca-catalog/batches', authMiddleware, requirePlatformAdmin, defaultLimiter, async (req, res, next) => {
  try {
    const parsed = StartDecaCatalogBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const batch = await createDecaCatalogBatch({
      createdByUserId: userId,
      selectedEventCodes: parsed.data.eventCodes,
      countPerEvent: parsed.data.countPerEvent,
      modelKey: parsed.data.modelKey,
    });

    res.status(202).json({
      batchId: batch.batchId,
      status: 'queued',
    });

    void Promise.resolve(enqueueDecaCatalogBatchGeneration({ batchId: batch.batchId })).catch((error) => {
      console.error('[AdminDecaCatalog] Failed to start batch execution:', error);
    });
  } catch (error) {
    console.error('[AdminDecaCatalog] Error starting batch:', error);
    next(error);
  }
});

adminRouter.get('/deca-catalog/summary', authMiddleware, requirePlatformAdmin, readLimiter, async (_req, res, next) => {
  try {
    const summary = await getDecaCatalogSummary();
    res.json(summary);
  } catch (error) {
    console.error('[AdminDecaCatalog] Error loading summary:', error);
    next(error);
  }
});

adminRouter.delete('/deca-catalog/scenarios', authMiddleware, requirePlatformAdmin, defaultLimiter, async (_req, res, next) => {
  try {
    const result = await deleteAllDecaCatalogScenarios();
    res.json(result);
  } catch (error) {
    console.error('[AdminDecaCatalog] Error deleting catalog scenarios:', error);
    next(error);
  }
});

adminRouter.get('/deca-catalog/batches/:batchId', authMiddleware, requirePlatformAdmin, readLimiter, async (req, res, next) => {
  try {
    const parsed = DecaCatalogBatchParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const batch = await getDecaCatalogBatch({
      batchId: parsed.data.batchId,
    });

    if (!batch) {
      res.status(404).json({ error: 'Batch not found' });
      return;
    }

    res.json(batch);
  } catch (error) {
    console.error('[AdminDecaCatalog] Error loading batch progress:', error);
    next(error);
  }
});

adminRouter.post('/import-users', authMiddleware, requirePlatformAdmin, importUsersHandler);

adminRouter.get('/usage-summary', authMiddleware, requirePlatformAdmin, async (req, res, next) => {
  try {
    const parsedQuery = UsageSummaryQuerySchema.safeParse(req.query);
    if (!parsedQuery.success) {
      res.status(400).json({ error: 'from and to query params are required in YYYY-MM-DD format' });
      return;
    }

    const { from, to, organization } = parsedQuery.data;
    const fromDate = parseIsoDateStart(from);
    const toDate = parseIsoDateStart(to);

    if (!fromDate || !toDate || fromDate.getTime() > toDate.getTime()) {
      res.status(400).json({ error: 'Invalid date range' });
      return;
    }

    const fromInclusiveIso = fromDate.toISOString();
    const toExclusiveIso = new Date(toDate.getTime() + 86400000).toISOString();

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    let orgUserIds: string[] | null = null;
    if (organization) {
      const orgUsers = await fetchAllRows<OrgUserRow>((from, to) =>
        supabase
          .from('profiles')
          .select('id')
          .eq('organization', organization)
          .order('id', { ascending: true })
          .range(from, to)
      );

      if (!orgUsers || orgUsers.length === 0) {
        res.json({
          from,
          to,
          organization,
          totals: {
            total_session_minutes: 0,
            assemblyai_estimated_usd: 0,
            gemini_estimated_usd: 0,
            openai_estimated_usd: 0,
            storage_charge_usd: 0,
            total_estimated_usd: 0,
          },
          users: [],
        });
        return;
      }

      orgUserIds = orgUsers.map(u => u.id);
    }

    const sessions = await fetchRowsByUserIdChunks<UsageSummarySessionRow>(orgUserIds, async userIds =>
      fetchAllRows<UsageSummarySessionRow>((from, to) => {
        let sessionsQuery = supabase
          .from('practice_sessions')
          .select('user_id, duration_seconds, created_at')
          .gte('created_at', fromInclusiveIso)
          .lt('created_at', toExclusiveIso);

        if (userIds) {
          sessionsQuery = sessionsQuery.in('user_id', userIds);
        }

        return sessionsQuery
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to);
      })
    );

    const totalSessionMinutes = sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60;

    const costEvents = await fetchRowsByUserIdChunks<UsageCostEventRow>(orgUserIds, async userIds =>
      fetchAllRows<UsageCostEventRow>((from, to) => {
        let costQuery = supabase
          .from('usage_cost_events')
          .select('user_id, source, estimated_cost_usd')
          .gte('occurred_at', fromInclusiveIso)
          .lt('occurred_at', toExclusiveIso);

        if (userIds) {
          costQuery = costQuery.in('user_id', userIds);
        }

        return costQuery
          .order('occurred_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to);
      })
    );

    let assemblyaiCost = 0;
    let geminiCost = 0;
    let openaiCost = 0;

    if (costEvents) {
      for (const event of costEvents) {
        if (event.source.startsWith('assemblyai')) {
          assemblyaiCost += Number(event.estimated_cost_usd);
        } else if (event.source.startsWith('gemini')) {
          geminiCost += Number(event.estimated_cost_usd);
        } else if (event.source.startsWith('openai')) {
          openaiCost += Number(event.estimated_cost_usd);
        }
      }
    }

    const storageCharge = (totalSessionMinutes / 500) * 0.40;
    const totalCost = assemblyaiCost + geminiCost + openaiCost + storageCharge;

    const userMap = new Map<string, { userId: string; minutes: number; assemblyai: number; gemini: number; openai: number }>();
    
    for (const session of sessions) {
      const existing = userMap.get(session.user_id) || { userId: session.user_id, minutes: 0, assemblyai: 0, gemini: 0, openai: 0 };
      existing.minutes += (session.duration_seconds || 0) / 60;
      userMap.set(session.user_id, existing);
    }

    for (const event of costEvents) {
      const existing = userMap.get(event.user_id) || { userId: event.user_id, minutes: 0, assemblyai: 0, gemini: 0, openai: 0 };
      if (event.source.startsWith('assemblyai')) {
        existing.assemblyai += Number(event.estimated_cost_usd);
      } else if (event.source.startsWith('gemini')) {
        existing.gemini += Number(event.estimated_cost_usd);
      } else if (event.source.startsWith('openai')) {
        existing.openai += Number(event.estimated_cost_usd);
      }
      userMap.set(event.user_id, existing);
    }

    res.json({
      from,
      to,
      organization: organization || null,
      totals: {
        total_session_minutes: Math.round(totalSessionMinutes * 100) / 100,
        assemblyai_estimated_usd: Math.round(assemblyaiCost * 1000000) / 1000000,
        gemini_estimated_usd: Math.round(geminiCost * 1000000) / 1000000,
        openai_estimated_usd: Math.round(openaiCost * 1000000) / 1000000,
        storage_charge_usd: Math.round(storageCharge * 1000000) / 1000000,
        total_estimated_usd: Math.round(totalCost * 1000000) / 1000000,
      },
      users: Array.from(userMap.values()),
    });
  } catch (error) {
    console.error('[AdminUsageSummary] Error:', error);
    next(error);
  }
});
