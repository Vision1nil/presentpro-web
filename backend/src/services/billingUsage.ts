import { getSupabaseAdminClient } from '../supabase.js';
import { getPlanByCode, PlanCode } from './billingPlans.js';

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
  limits: { minutes: number; sessions: number; chatMessages: number };
  usage: MonthlyUsage;
  premiumFeatures: {
    customPracticeOther: boolean;
    aiGeneratedScenarios: boolean;
  };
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
  const periodStart = new Date();
  periodStart.setDate(1);
  periodStart.setHours(0, 0, 0, 0);
  const periodStartStr = periodStart.toISOString().split('T')[0];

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

  const periodStart = new Date();
  periodStart.setDate(1);
  periodStart.setHours(0, 0, 0, 0);
  const periodStartStr = periodStart.toISOString().split('T')[0];

  const columnMap = {
    minutes: 'minutes_used',
    sessions: 'sessions_used',
    chatMessages: 'chat_messages_used',
    transcriptTokens: 'transcript_tokens_used',
    storageBytes: 'storage_bytes_used',
  };

  // Use upsert with increment
  const { data: existing } = await supabase
    .from('billing_usage_monthly')
    .select(columnMap[metric])
    .eq('user_id', userId)
    .eq('period_start', periodStartStr)
    .single();

  if (existing) {
    const existingValue = ((existing as unknown) as Record<string, number>)[columnMap[metric]] || 0;
    await supabase
      .from('billing_usage_monthly')
      .update({
        [columnMap[metric]]: existingValue + amount,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('period_start', periodStartStr);
  } else {
    await supabase
      .from('billing_usage_monthly')
      .insert({
        user_id: userId,
        period_start: periodStartStr,
        [columnMap[metric]]: amount,
      });
  }
}
