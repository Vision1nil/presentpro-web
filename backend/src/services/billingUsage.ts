import { getSupabaseAdminClient } from '../supabase.js';
import { getPlanByCode, PlanCode, PlanLimits } from './billingPlans.js';
import { DEMO_CHAT_MESSAGES_PER_SESSION } from './demoAccess.js';

/**
 * BILLING USAGE INVARIANTS (DO NOT VIOLATE)
 *
 * 1) Never enforce usage limits with read-then-write checks in app code.
 *    Use atomic DB RPCs (`try_reserve_monthly_usage`, `try_consume_feature_usage`).
 * 2) Monthly/session reservations must be released if downstream work fails.
 * 3) Feature usage consumption must be released if downstream work fails.
 * 4) Keep period boundaries deterministic in UTC for all counters.
 *
 * Rationale: prevents race conditions where concurrent requests can bypass limits.
 */

export interface MonthlyUsage {
  periodStart: string;
  minutesUsed: number;
  sessionsUsed: number;
  chatMessagesUsed: number;
  transcriptTokensUsed: number;
  storageBytesUsed: number;
}

export interface EntitlementStatus {
  isActive: boolean;
  accessLevel: string;
  planCode: PlanCode;
  interval: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface BillingStatus {
  entitlement: EntitlementStatus;
  limits: PlanLimits;
  usage: MonthlyUsage;
  premiumFeatures: {
    customPracticeOther: boolean;
    aiGeneratedScenarios: boolean;
  };
}

export interface AIScenarioWeeklyUsage {
  used: number;
  periodStart: string;
}

export const DEFAULT_CHAT_MESSAGES_PER_SESSION = 30;

export type FeatureUsageKey =
  | 'ai_scenario_generate'
  | 'improvement_analysis_refresh'
  | 'improvement_analysis_refresh_deca'
  | 'improvement_analysis_refresh_interview'
  | 'improvement_plan_create'
  | 'improvement_plan_create_deca'
  | 'improvement_plan_create_interview';
export type FeatureUsagePeriod = 'day' | 'week';
export interface MonthlyUsageReservation {
  reserved: boolean;
  periodStart: string;
}

export interface FeatureUsageConsumption {
  consumed: boolean;
  periodStart: string;
}

// Usage RPCs accept Postgres `integer` params, so the admin bypass must stay within int4 range.
const UNBOUNDED_USAGE_LIMIT = 2_147_483_647;

function getMonthlyPeriodStart(): string {
  const periodStart = new Date();
  periodStart.setDate(1);
  periodStart.setHours(0, 0, 0, 0);
  return periodStart.toISOString().split('T')[0];
}

function getFeaturePeriodStart(periodType: FeatureUsagePeriod): string {
  const now = new Date();
  // Use UTC buckets to keep period boundaries deterministic on the backend.
  const utcNow = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (periodType === 'day') {
    return utcNow.toISOString().split('T')[0];
  }

  // Week starts on Monday in UTC.
  const day = utcNow.getUTCDay(); // 0=Sunday, 1=Monday, ..., 6=Saturday
  const diffToMonday = day === 0 ? -6 : 1 - day;
  utcNow.setUTCDate(utcNow.getUTCDate() + diffToMonday);
  return utcNow.toISOString().split('T')[0];
}

function computeIsActive(
  accessLevel: string,
  billingStatus: string,
  currentPeriodEnd: string | null,
  lifetimeGrantedAt: string | null
): boolean {
  // Lifetime is active if granted
  if (accessLevel === 'lifetime' && lifetimeGrantedAt) {
    return true;
  }
  // Subscription is active if status is active/trialing and not expired
  if (['base', 'premium'].includes(accessLevel)) {
    const isValidStatus = ['active', 'trialing'].includes(billingStatus);
    const isNotExpired = !currentPeriodEnd || new Date(currentPeriodEnd) > new Date();
    return isValidStatus && isNotExpired;
  }
  return false;
}

function buildUnboundedUsageLimits(limits: PlanLimits): PlanLimits {
  return {
    ...limits,
    minutes: UNBOUNDED_USAGE_LIMIT,
    sessions: UNBOUNDED_USAGE_LIMIT,
    chatMessages: UNBOUNDED_USAGE_LIMIT,
    chatMessagesPerSession: UNBOUNDED_USAGE_LIMIT,
    chatMessagesMonthlyTotal: UNBOUNDED_USAGE_LIMIT,
    improvementPlansPerWeek: UNBOUNDED_USAGE_LIMIT,
    improvementAnalysisRefreshesPerDay: UNBOUNDED_USAGE_LIMIT,
    aiScenarioUnitsPerWeek: UNBOUNDED_USAGE_LIMIT,
  };
}

async function isPlatformAdmin(userId: string): Promise<boolean> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    console.warn('[BillingUsage] Failed to load profile role for usage override:', error);
    return false;
  }

  return data?.role === 'platform_admin';
}

export async function getBillingStatus(userId: string): Promise<BillingStatus> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  // Get entitlement
  const { data: entitlement } = await supabase
    .from('billing_entitlements')
    .select('*')
    .eq('user_id', userId)
    .single();

  const planCode: PlanCode = entitlement?.plan_code || 'none';
  const plan = getPlanByCode(planCode);

  // Get or create monthly usage record
  const periodStartStr = getMonthlyPeriodStart();

  let { data: usage } = await supabase
    .from('billing_usage_monthly')
    .select('*')
    .eq('user_id', userId)
    .eq('period_start', periodStartStr)
    .single();

  if (!usage) {
    // No usage record yet - return zeros
    usage = {
      user_id: userId,
      period_start: periodStartStr,
      minutes_used: 0,
      sessions_used: 0,
      chat_messages_used: 0,
      transcript_tokens_used: 0,
      storage_bytes_used: 0,
    };
  }

  const isActive = computeIsActive(
    entitlement?.access_level || 'none',
    entitlement?.billing_status || 'inactive',
    entitlement?.current_period_end,
    entitlement?.lifetime_granted_at
  );
  const usageLimits = await isPlatformAdmin(userId)
    ? buildUnboundedUsageLimits(plan.limits)
    : plan.limits;

  return {
    entitlement: {
      isActive,
      accessLevel: entitlement?.access_level || 'none',
      planCode,
      interval: entitlement?.interval || 'none',
      currentPeriodEnd: entitlement?.current_period_end || null,
      cancelAtPeriodEnd: entitlement?.cancel_at_period_end || false,
    },
    limits: usageLimits,
    usage: {
      periodStart: periodStartStr,
      minutesUsed: usage.minutes_used,
      sessionsUsed: usage.sessions_used,
      chatMessagesUsed: usage.chat_messages_used,
      transcriptTokensUsed: usage.transcript_tokens_used,
      storageBytesUsed: usage.storage_bytes_used,
    },
    premiumFeatures: {
      customPracticeOther: ['premium', 'lifetime'].includes(entitlement?.access_level || ''),
      aiGeneratedScenarios: ['premium', 'lifetime'].includes(entitlement?.access_level || ''),
    },
  };
}

export async function getChatMessagesPerSessionLimit(
  userId: string,
  fallback = DEFAULT_CHAT_MESSAGES_PER_SESSION,
  isDemoSession = false
): Promise<number> {
  if (isDemoSession) {
    return DEMO_CHAT_MESSAGES_PER_SESSION;
  }

  try {
    const billing = await getBillingStatus(userId);
    return billing.limits.chatMessagesPerSession ?? fallback;
  } catch (error) {
    console.warn('[BillingUsage] Falling back to default per-session chat limit:', error);
    return fallback;
  }
}

export async function getAIScenarioWeeklyUsage(userId: string): Promise<AIScenarioWeeklyUsage> {
  const periodStart = getFeaturePeriodStart('week');
  const used = await getFeatureUsageCount(userId, 'ai_scenario_generate', 'week');
  return {
    used,
    periodStart,
  };
}

export async function recordUsage(
  userId: string,
  metric: 'minutes' | 'sessions' | 'chatMessages' | 'transcriptTokens' | 'storageBytes',
  amount: number
): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const periodStartStr = getMonthlyPeriodStart();

  const columnMap = {
    minutes: 'minutes_used',
    sessions: 'sessions_used',
    chatMessages: 'chat_messages_used',
    transcriptTokens: 'transcript_tokens_used',
    storageBytes: 'storage_bytes_used',
  };

  // Use upsert with increment
  const { data: existing, error: selectError } = await supabase
    .from('billing_usage_monthly')
    .select(columnMap[metric])
    .eq('user_id', userId)
    .eq('period_start', periodStartStr)
    .single();

  if (selectError && selectError.code !== 'PGRST116') {
    throw selectError;
  }

  if (existing) {
    const existingValue = ((existing as unknown) as Record<string, number>)[columnMap[metric]] || 0;
    const { error: updateError } = await supabase
      .from('billing_usage_monthly')
      .update({
        [columnMap[metric]]: existingValue + amount,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('period_start', periodStartStr);
    if (updateError) {
      throw updateError;
    }
  } else {
    const { error: insertError } = await supabase
      .from('billing_usage_monthly')
      .insert({
        user_id: userId,
        period_start: periodStartStr,
        [columnMap[metric]]: amount,
      });
    if (insertError) {
      throw insertError;
    }
  }
}

export async function reserveMonthlyUsageWithinLimits(
  userId: string,
  minutesDelta: number,
  sessionsDelta: number,
  minutesLimit: number,
  sessionsLimit: number
): Promise<MonthlyUsageReservation> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const periodStart = getMonthlyPeriodStart();
  const { data, error } = await supabase.rpc('try_reserve_monthly_usage', {
    p_user_id: userId,
    p_minutes_delta: minutesDelta,
    p_sessions_delta: sessionsDelta,
    p_minutes_limit: minutesLimit,
    p_sessions_limit: sessionsLimit,
    p_period_start: periodStart,
  });

  if (error) {
    throw error;
  }

  return {
    reserved: Boolean(data),
    periodStart,
  };
}

export async function releaseMonthlyUsageReservation(
  userId: string,
  minutesDelta: number,
  sessionsDelta: number,
  periodStart?: string
): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const { error } = await supabase.rpc('release_monthly_usage_reservation', {
    p_user_id: userId,
    p_minutes_delta: minutesDelta,
    p_sessions_delta: sessionsDelta,
    p_period_start: periodStart ?? null,
  });

  if (error) {
    throw error;
  }
}

export async function getFeatureUsageCount(
  userId: string,
  featureKey: FeatureUsageKey,
  periodType: FeatureUsagePeriod
): Promise<number> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const periodStart = getFeaturePeriodStart(periodType);
  const { data, error } = await supabase
    .from('billing_feature_usage')
    .select('usage_count')
    .eq('user_id', userId)
    .eq('feature_key', featureKey)
    .eq('period_type', periodType)
    .eq('period_start', periodStart)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      return 0;
    }
    throw error;
  }

  return Number((data as { usage_count?: number } | null)?.usage_count || 0);
}

export async function incrementFeatureUsage(
  userId: string,
  featureKey: FeatureUsageKey,
  periodType: FeatureUsagePeriod,
  amount = 1
): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const periodStart = getFeaturePeriodStart(periodType);
  const { data: existing, error: selectError } = await supabase
    .from('billing_feature_usage')
    .select('usage_count')
    .eq('user_id', userId)
    .eq('feature_key', featureKey)
    .eq('period_type', periodType)
    .eq('period_start', periodStart)
    .single();

  if (selectError && selectError.code !== 'PGRST116') {
    throw selectError;
  }

  if (existing) {
    const usageCount = ((existing as { usage_count?: number }).usage_count || 0) + amount;
    const { error: updateError } = await supabase
      .from('billing_feature_usage')
      .update({
        usage_count: usageCount,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('feature_key', featureKey)
      .eq('period_type', periodType)
      .eq('period_start', periodStart);
    if (updateError) {
      throw updateError;
    }
    return;
  }

  const { error: insertError } = await supabase
    .from('billing_feature_usage')
    .insert({
      user_id: userId,
      feature_key: featureKey,
      period_type: periodType,
      period_start: periodStart,
      usage_count: amount,
    });
  if (insertError) {
    throw insertError;
  }
}

export async function consumeFeatureUsageWithinLimit(
  userId: string,
  featureKey: FeatureUsageKey,
  periodType: FeatureUsagePeriod,
  limit: number,
  amount = 1
): Promise<FeatureUsageConsumption> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const periodStart = getFeaturePeriodStart(periodType);
  const { data, error } = await supabase.rpc('try_consume_feature_usage', {
    p_user_id: userId,
    p_feature_key: featureKey,
    p_period_type: periodType,
    p_limit: limit,
    p_amount: amount,
    p_period_start: periodStart,
  });

  if (error) {
    throw error;
  }

  return {
    consumed: Boolean(data),
    periodStart,
  };
}

export async function releaseFeatureUsageConsumption(
  userId: string,
  featureKey: FeatureUsageKey,
  periodType: FeatureUsagePeriod,
  amount = 1,
  periodStart?: string
): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database unavailable');
  }

  const { error } = await supabase.rpc('release_feature_usage', {
    p_user_id: userId,
    p_feature_key: featureKey,
    p_period_type: periodType,
    p_amount: amount,
    p_period_start: periodStart ?? null,
  });

  if (error) {
    throw error;
  }
}
