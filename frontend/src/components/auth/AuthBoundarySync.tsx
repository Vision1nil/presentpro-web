"use client";

import { useEffect, useRef } from "react";
import { clearClientUserState } from "@/lib/auth/clearClientUserState";
import {
  resolveBootstrapAuthUserId,
  shouldApplyBootstrapAuthSnapshot,
} from "@/lib/authBoundarySync";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const LAST_AUTH_USER_KEY = "presentpro_last_auth_user";

function readLastAuthUserId(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(LAST_AUTH_USER_KEY);
}

function writeLastAuthUserId(userId: string | null): void {
  if (typeof window === "undefined") return;

  if (userId) {
    window.localStorage.setItem(LAST_AUTH_USER_KEY, userId);
    return;
  }

  window.localStorage.removeItem(LAST_AUTH_USER_KEY);
}

export function AuthBoundarySync() {
  const lastUserIdRef = useRef<string | null>(null);
  const authVersionRef = useRef(0);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let active = true;

    const syncBoundary = async (nextUserId: string | null) => {
      const storedUserId = readLastAuthUserId();
      const previousUserId = lastUserIdRef.current ?? storedUserId;
      const shouldClear =
        nextUserId === null ||
        (previousUserId !== null && previousUserId !== nextUserId);

      if (shouldClear) {
        await clearClientUserState();
      }

      lastUserIdRef.current = nextUserId;
      writeLastAuthUserId(nextUserId);
    };

    const bootstrapVersion = authVersionRef.current;

    void supabase.auth.getUser().then(async ({ data }) => {
      let nextUserId = data.user?.id ?? null;

      if (
        !shouldApplyBootstrapAuthSnapshot({
          active,
          bootstrapVersion,
          currentVersion: authVersionRef.current,
        })
      ) {
        return;
      }

      if (nextUserId === null) {
        const { data: sessionData } = await supabase.auth.getSession();

        if (
          !shouldApplyBootstrapAuthSnapshot({
            active,
            bootstrapVersion,
            currentVersion: authVersionRef.current,
          })
        ) {
          return;
        }

        nextUserId = resolveBootstrapAuthUserId({
          bootstrapUserId: nextUserId,
          sessionUserId: sessionData.session?.user?.id ?? null,
        });
      }

      await syncBoundary(nextUserId);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      authVersionRef.current += 1;
      void syncBoundary(session?.user?.id ?? null);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  return null;
}
