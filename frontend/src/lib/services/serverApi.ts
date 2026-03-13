import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { DemoStateResponse } from "./api";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";
const REQUEST_TIMEOUT_MS = 30_000;

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const signal = init.signal;

  const abortFromCaller = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener("abort", abortFromCaller, { once: true });
    }
  }

  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await globalThis.fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError" && !signal?.aborted) {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    if (signal) {
      signal.removeEventListener("abort", abortFromCaller);
    }
  }
}

async function getServerAuthHeaders(): Promise<Record<string, string>> {
  const supabase = await createSupabaseServerClient();
  let session = (await supabase.auth.getSession()).data.session;
  const isMissingOrExpired =
    !session?.access_token ||
    !session.expires_at ||
    session.expires_at <= Math.floor(Date.now() / 1000);

  if (isMissingOrExpired) {
    session = (await supabase.auth.refreshSession()).data.session ?? session;
  }

  if (!session?.access_token) {
    session = (await supabase.auth.refreshSession()).data.session ?? session;
  }

  if (!session?.access_token) {
    return {};
  }

  return {
    Authorization: `Bearer ${session.access_token}`,
  };
}

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const authHeaders = await getServerAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      ...authHeaders,
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Request failed" }));
    throw new Error(error.error || `Request failed: ${response.status}`);
  }

  return response.json();
}

export async function serverGetProfile() {
  return fetchJson<{
    profile: {
      id: string;
      email: string | null;
      first_name: string | null;
      last_name: string | null;
      date_of_birth: string | null;
      save_practice_videos: boolean;
      posthog_analytics_enabled: boolean;
      demo_status?: "eligible" | "in_progress" | "completed" | "expired";
      demo_session_id?: string | null;
      demo_started_at?: string | null;
      demo_completed_at?: string | null;
      demo_expires_at?: string | null;
      requires_profile_completion?: boolean;
      full_name?: string | null;
      created_at: string;
      updated_at: string;
    };
  }>("/v1/profile");
}

export async function serverPatchProfile(payload: {
  first_name?: string | null;
  last_name?: string | null;
  date_of_birth?: string | null;
  save_practice_videos?: boolean;
  posthog_analytics_enabled?: boolean;
}) {
  await fetchJson<{ success: true }>("/v1/profile", {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
}

export async function serverDeleteCoachNote(noteId: string) {
  await fetchJson<{ success: true }>(`/v1/coach-history/note/${noteId}`, {
    method: "DELETE",
  });
}

export async function serverGetInsights() {
  return fetchJson<{
    totalSessions: number;
    totalSeconds: number;
    lastPracticedAt: string | null;
    totalWords: number;
    totalFillerWords: number;
  }>("/v1/insights");
}

export async function serverGetRecentSessions(limit = 5) {
  return fetchJson<{
    sessions: Array<{
      id: string;
      created_at: string;
      duration_seconds: number;
      word_count: number | null;
      title: string | null;
      mode: string;
    }>;
    total: number;
    limit: number;
    offset: number;
  }>(`/v1/sessions?limit=${limit}&offset=0`);
}

export async function serverGetActivityInsights(days = 7, timezoneOffset?: number) {
  const offsetParam = timezoneOffset !== undefined ? `&timezoneOffset=${timezoneOffset}` : '';
  return fetchJson<{
    activity: Array<{
      date: string;
      sessions: number;
    }>;
    weeklySessions: number;
    streakDays: number;
    days: number;
    timezoneOffset: number;
  }>(`/v1/insights/activity?days=${days}${offsetParam}`);
}

// ============================================================================
// Billing API (Server-side)
// ============================================================================

import type { BillingStatusResponse, CheckoutSessionResponse, PortalSessionResponse, PlanCode } from '../types/billing.js';

/**
 * Get user's billing status including entitlement, limits, and usage
 */
export async function serverGetBillingStatus(): Promise<BillingStatusResponse> {
  return fetchJson<BillingStatusResponse>('/v1/billing/status');
}

/**
 * Create a Stripe checkout session for subscription
 */
export async function serverCreateCheckoutSession(planCode: PlanCode): Promise<CheckoutSessionResponse> {
  return fetchJson<CheckoutSessionResponse>('/v1/billing/checkout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ planCode }),
  });
}

/**
 * Create a Stripe customer portal session for managing subscription
 */
export async function serverCreateBillingPortalSession(): Promise<PortalSessionResponse> {
  return fetchJson<PortalSessionResponse>('/v1/billing/portal', {
    method: 'POST',
  });
}

export async function serverGetDemoState(): Promise<DemoStateResponse> {
  return fetchJson<DemoStateResponse>('/v1/demo/state');
}
