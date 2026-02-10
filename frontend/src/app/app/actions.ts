"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPostHogClient } from "@/lib/posthog-server";
import { redirect } from "next/navigation";

export async function signOut() {
  const supabase = await createSupabaseServerClient();

  // Get user ID before signing out for PostHog tracking
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const userId = user?.id;

  await supabase.auth.signOut();

  // Track sign out event with PostHog (server-side)
  if (userId) {
    try {
      const posthog = getPostHogClient();
      posthog.capture({
        distinctId: userId,
        event: "user_signed_out",
        properties: {
          source: "server",
        },
      });
      await posthog.shutdown();
    } catch (e) {
      // Non-blocking - don't fail sign out if analytics fails
      console.warn("[PostHog] Failed to track sign out:", e);
    }
  }

  redirect("/login");
}

