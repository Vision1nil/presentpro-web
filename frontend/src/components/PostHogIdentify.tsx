"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

interface PostHogIdentifyProps {
  userId?: string | null;
  email?: string | null;
  firstName?: string | null;
  analyticsEnabled: boolean;
}

/**
 * Client component that identifies the user in PostHog.
 * Should be rendered in authenticated layouts to associate events with users.
 */
export function PostHogIdentify({ userId, email, firstName, analyticsEnabled }: PostHogIdentifyProps) {
  useEffect(() => {
    if (!analyticsEnabled) {
      posthog.opt_out_capturing();
      return;
    }

    posthog.opt_in_capturing();
    if (!userId) {
      return;
    }

    // Identify user in PostHog
    posthog.identify(userId, {
      email: email ?? undefined,
      first_name: firstName ?? undefined,
    });
  }, [userId, email, firstName, analyticsEnabled]);

  // This component doesn't render anything
  return null;
}
