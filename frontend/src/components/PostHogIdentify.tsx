"use client";

import { useEffect } from "react";
import posthog from "posthog-js";

interface PostHogIdentifyProps {
  userId?: string | null;
  email?: string | null;
  firstName?: string | null;
}

/**
 * Client component that identifies the user in PostHog.
 * Should be rendered in authenticated layouts to associate events with users.
 */
export function PostHogIdentify({ userId, email, firstName }: PostHogIdentifyProps) {
  useEffect(() => {
    if (!userId) {
      return;
    }

    // Identify user in PostHog
    posthog.identify(userId, {
      email: email ?? undefined,
      first_name: firstName ?? undefined,
    });
  }, [userId, email, firstName]);

  // This component doesn't render anything
  return null;
}
