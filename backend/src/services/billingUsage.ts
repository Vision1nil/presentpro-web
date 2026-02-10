import { getSupabaseAdminClient } from '../supabase.js';
import { getPlanByCode, PlanCode, PlanLimits } from './billingPlans.js';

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

export type FeatureUsageKey = 'improvement_analysis_refresh' | 'improvement_plan_create';
export type FeatureUsagePeriod = 'day' | 'week';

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

  return {
    entitlement: {
      isActive,
      accessLevel: entitlement?.access_level || 'none',
      planCode,
      interval: entitlement?.interval || 'none',
      currentPeriodEnd: entitlement?.current_period_end || null,
      cancelAtPeriodEnd: entitlement?.cancel_at_period_end || false,
    },
    limits: plan.limits,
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
