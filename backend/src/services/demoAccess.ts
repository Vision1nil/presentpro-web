import type { SupabaseClient } from '@supabase/supabase-js';

export const DEMO_RETENTION_DAYS = 90;
export const DEMO_CHAT_MESSAGES_PER_SESSION = 4;

export type DemoStatus = 'eligible' | 'in_progress' | 'completed' | 'expired';

export type DemoProfileState = {
  status: DemoStatus;
  sessionId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  expiresAt: string | null;
};

function toNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

export function normalizeDemoStatus(value: unknown): DemoStatus {
  if (value === 'in_progress' || value === 'completed' || value === 'expired') {
    return value;
  }
  return 'eligible';
}

export function resolveDemoStatus(
  value: unknown,
  expiresAt: string | null,
  now = new Date()
): DemoStatus {
  const normalized = normalizeDemoStatus(value);
  if (!expiresAt) {
    return normalized;
  }

  const expiresAtMs = Date.parse(expiresAt);
  if (Number.isNaN(expiresAtMs)) {
    return normalized;
  }

  if (expiresAtMs <= now.getTime() && normalized !== 'eligible') {
    return 'expired';
  }

  return normalized;
}

export function buildDemoRetentionExpiryIso(now = new Date()): string {
  return new Date(now.getTime() + DEMO_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

export function isDemoStatusTerminal(status: DemoStatus): boolean {
  return status === 'completed' || status === 'expired';
}

export function isDemoMountedRoute(baseUrl: string | undefined, routeSegment: string): boolean {
  return typeof baseUrl === 'string' && baseUrl.includes(routeSegment);
}

export async function getDemoProfileState(
  supabase: SupabaseClient,
  userId: string
): Promise<DemoProfileState> {
  const { data, error } = await supabase
    .from('profiles')
    .select('demo_status, demo_session_id, demo_started_at, demo_completed_at, demo_expires_at')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return {
      status: 'eligible',
      sessionId: null,
      startedAt: null,
      completedAt: null,
      expiresAt: null,
    };
  }

  return {
    status: resolveDemoStatus(
      (data as Record<string, unknown>).demo_status,
      toNullableString((data as Record<string, unknown>).demo_expires_at)
    ),
    sessionId: toNullableString((data as Record<string, unknown>).demo_session_id),
    startedAt: toNullableString((data as Record<string, unknown>).demo_started_at),
    completedAt: toNullableString((data as Record<string, unknown>).demo_completed_at),
    expiresAt: toNullableString((data as Record<string, unknown>).demo_expires_at),
  };
}
