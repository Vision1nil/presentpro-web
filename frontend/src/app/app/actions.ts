"use server";

import {
  isSupabaseAuthCookie,
} from "@/lib/auth/logoutState";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPostHogClient } from "@/lib/posthog-server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function signOut() {
  const supabase = await createSupabaseServerClient();

  // Get user ID before signing out for PostHog tracking
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id;
  let posthogAnalyticsEnabled = false;

  if (userId) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("posthog_analytics_enabled")
      .eq("id", userId)
      .maybeSingle();
    if (profileError) {
      console.warn("[PostHog] Failed to load analytics preference on sign out:", profileError);
      posthogAnalyticsEnabled = false;
    } else {
      posthogAnalyticsEnabled = profile?.posthog_analytics_enabled ?? true;
    }
  }

  await supabase.auth.signOut({ scope: "global" });

  const cookieStore = await cookies();
  for (const cookie of cookieStore.getAll()) {
    if (isSupabaseAuthCookie(cookie.name)) {
      cookieStore.set(cookie.name, "", { path: "/", maxAge: 0 });
    }
  }
  // Track sign out event with PostHog (server-side)
  if (userId && posthogAnalyticsEnabled) {
    try {
      const posthog = getPostHogClient();
      posthog.capture({
        distinctId: userId,
        event: "user_signed_out",
        properties: {
          source: "server",
        },
      });
    } catch (e) {
      // Non-blocking - don't fail sign out if analytics fails
      console.warn("[PostHog] Failed to track sign out:", e);
    }
  }

  redirect("/logout");
}
