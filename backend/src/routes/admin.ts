import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { requirePlatformAdmin } from '../middleware/platformAdmin.js';
import { createSupabaseAdminClient } from '../supabase.js';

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
});

const UsageSummaryQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  organization: z.string().min(1).optional(),
});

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

export async function importUsersHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  const parsed = ImportUsersRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }

  const { organization, rows } = parsed.data;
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
      const { data: existingUser } = await supabase.auth.admin.listUsers();
      const existing = existingUser?.users.find(u => u.email === row.email);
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
        plan_code: 'base_monthly',
        access_level: 'base',
        billing_status: 'active',
        interval: 'month',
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

    let sessionsQuery = supabase
      .from('practice_sessions')
      .select('user_id, duration_seconds, created_at')
      .gte('created_at', fromInclusiveIso)
      .lt('created_at', toExclusiveIso);

    if (organization) {
      const { data: orgUsers, error: orgUsersError } = await supabase
        .from('profiles')
        .select('id')
        .eq('organization', organization);

      if (orgUsersError) {
        throw orgUsersError;
      }
      
      if (orgUsers && orgUsers.length > 0) {
        sessionsQuery = sessionsQuery.in('user_id', orgUsers.map(u => u.id));
      } else {
        res.json({
          from,
          to,
          organization,
          totals: {
            total_session_minutes: 0,
            assemblyai_estimated_usd: 0,
            gemini_estimated_usd: 0,
            storage_charge_usd: 0,
            total_estimated_usd: 0,
          },
          users: [],
        });
        return;
      }
    }

    const { data: sessions, error: sessionsError } = await sessionsQuery;
    if (sessionsError) {
      throw sessionsError;
    }
    const totalSessionMinutes = sessions ? sessions.reduce((sum, s) => sum + (s.duration_seconds || 0), 0) / 60 : 0;

    let costQuery = supabase
      .from('usage_cost_events')
      .select('user_id, source, estimated_cost_usd')
      .gte('occurred_at', fromInclusiveIso)
      .lt('occurred_at', toExclusiveIso);

    if (organization) {
      costQuery = costQuery.eq('organization', organization);
    }

    const { data: costEvents, error: costEventsError } = await costQuery;
    if (costEventsError) {
      throw costEventsError;
    }

    let assemblyaiCost = 0;
    let geminiCost = 0;

    if (costEvents) {
      for (const event of costEvents) {
        if (event.source.startsWith('assemblyai')) {
          assemblyaiCost += Number(event.estimated_cost_usd);
        } else if (event.source.startsWith('gemini')) {
          geminiCost += Number(event.estimated_cost_usd);
        }
      }
    }

    const storageCharge = (totalSessionMinutes / 500) * 0.40;
    const totalCost = assemblyaiCost + geminiCost + storageCharge;

    const userMap = new Map<string, { userId: string; minutes: number; assemblyai: number; gemini: number }>();
    
    if (sessions) {
      for (const session of sessions) {
        const existing = userMap.get(session.user_id) || { userId: session.user_id, minutes: 0, assemblyai: 0, gemini: 0 };
        existing.minutes += (session.duration_seconds || 0) / 60;
        userMap.set(session.user_id, existing);
      }
    }

    if (costEvents) {
      for (const event of costEvents) {
        const existing = userMap.get(event.user_id) || { userId: event.user_id, minutes: 0, assemblyai: 0, gemini: 0 };
        if (event.source.startsWith('assemblyai')) {
          existing.assemblyai += Number(event.estimated_cost_usd);
        } else if (event.source.startsWith('gemini')) {
          existing.gemini += Number(event.estimated_cost_usd);
        }
        userMap.set(event.user_id, existing);
      }
    }

    res.json({
      from,
      to,
      organization: organization || null,
      totals: {
        total_session_minutes: Math.round(totalSessionMinutes * 100) / 100,
        assemblyai_estimated_usd: Math.round(assemblyaiCost * 1000000) / 1000000,
        gemini_estimated_usd: Math.round(geminiCost * 1000000) / 1000000,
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
