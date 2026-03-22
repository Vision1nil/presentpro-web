"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export type GoogleOAuthFlow = "login" | "demo" | "signup";
const OAUTH_INTENT_COOKIE = "presentpro_oauth_intent_v1";

interface GoogleOAuthButtonProps {
  flow: GoogleOAuthFlow;
  nextPath: string;
  returnPath?: string;
  label?: string;
  disabled?: boolean;
  fullWidth?: boolean;
  beforeStart?: () => string | null;
  onError?: (message: string) => void;
}

function normalizePath(rawPath: string, fallbackPath: string): string {
  const raw = rawPath.trim();
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallbackPath;
  }

  try {
    const parsed = new URL(raw, window.location.origin);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallbackPath;
  }
}

function defaultReturnPath(flow: GoogleOAuthFlow): string {
  if (flow === "demo") {
    return "/demo/auth";
  }
  if (flow === "signup") {
    return "/start-signup";
  }
  return "/login";
}

function getCanonicalOAuthOrigin(): string {
  const { protocol, hostname, port, origin } = window.location;
  if (hostname !== "127.0.0.1" && hostname !== "localhost") {
    return origin;
  }

  const normalizedPort = port ? `:${port}` : "";
  return `${protocol}//localhost${normalizedPort}`;
}

function persistOAuthIntent(flow: GoogleOAuthFlow, nextPath: string, returnPath: string): void {
  const payload = encodeURIComponent(
    JSON.stringify({
      flow,
      next: nextPath,
      returnTo: returnPath,
      savedAt: Date.now(),
    }),
  );
  const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${OAUTH_INTENT_COOKIE}=${payload}; Path=/; Max-Age=600; SameSite=Lax${secureFlag}`;
}

export function GoogleOAuthButton({
  flow,
  nextPath,
  returnPath,
  label = "Continue with Google",
  disabled = false,
  fullWidth = true,
  beforeStart,
  onError,
}: GoogleOAuthButtonProps) {
  const [isPending, setIsPending] = useState(false);

  const handleClick = async () => {
    onError?.("");
    const preflightError = beforeStart?.();
    if (preflightError) {
      onError?.(preflightError);
      return;
    }
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      onError?.("Supabase is not configured. Check your environment variables.");
      return;
    }

    const safeNextPath = normalizePath(
      nextPath,
      flow === "demo" ? "/demo/review" : flow === "signup" ? "/pricing" : "/demo"
    );
    const currentPath = `${window.location.pathname}${window.location.search}`;
    const safeReturnPath = normalizePath(returnPath ?? currentPath, defaultReturnPath(flow));

    const redirectParams = new URLSearchParams();
    redirectParams.set("flow", flow);
    redirectParams.set("next", safeNextPath);
    redirectParams.set("returnTo", safeReturnPath);
    persistOAuthIntent(flow, safeNextPath, safeReturnPath);

    setIsPending(true);
    const redirectTo = `${getCanonicalOAuthOrigin()}/auth/callback?${redirectParams.toString()}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo,
      },
    });

    if (error) {
      setIsPending(false);
      onError?.("Google sign-in could not be started. Please try again.");
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      disabled={disabled || isPending}
      onClick={() => {
        void handleClick();
      }}
      className={cn(
        "border-[var(--pp-border)] bg-white text-[var(--pp-text)] hover:bg-[var(--pp-surface)] hover:text-[var(--pp-text)]",
        fullWidth ? "w-full justify-center gap-3" : "gap-3"
      )}
    >
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
        <path
          d="M21.805 10.023h-9.623v3.955h5.52c-.238 1.272-.954 2.35-2.03 3.07v2.55h3.285c1.922-1.77 3.03-4.378 3.03-7.491 0-.694-.062-1.36-.182-2.084Z"
          fill="#4285F4"
        />
        <path
          d="M12.182 22c2.754 0 5.066-.912 6.754-2.472l-3.285-2.55c-.912.612-2.078.972-3.469.972-2.666 0-4.924-1.8-5.732-4.224H3.054v2.632A10.193 10.193 0 0 0 12.182 22Z"
          fill="#34A853"
        />
        <path
          d="M6.45 13.726a6.13 6.13 0 0 1-.32-1.944c0-.676.116-1.332.32-1.944V7.206H3.054A10.193 10.193 0 0 0 2 11.782c0 1.644.394 3.2 1.054 4.576l3.396-2.632Z"
          fill="#FBBC05"
        />
        <path
          d="M12.182 5.614c1.498 0 2.844.516 3.906 1.53l2.928-2.928C17.244 2.566 14.932 1.6 12.182 1.6A10.193 10.193 0 0 0 3.054 7.206l3.396 2.632c.808-2.424 3.066-4.224 5.732-4.224Z"
          fill="#EA4335"
        />
      </svg>
      {isPending ? "Connecting..." : label}
    </Button>
  );
}
