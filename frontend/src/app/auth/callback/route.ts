import { NextRequest, NextResponse } from "next/server";
import { hasActiveEntitlement } from "@/lib/billing/entitlement";
import { resolvePostAuthPath } from "@/lib/auth/resolvePostAuthPath";
import { serverCreateCheckoutSession } from "@/lib/services/serverApi";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { PlanCode } from "@/lib/types/billing";

const validSignupPlanCodes = new Set<PlanCode>([
  "base_monthly",
  "base_annual",
  "premium_monthly",
  "premium_annual",
  "lifetime",
]);

function isAllowedNextPath(pathname: string): boolean {
  return pathname === "/pricing" || pathname.startsWith("/app") || pathname === "/demo" || pathname.startsWith("/demo/");
}

function isAllowedReturnPath(pathname: string): boolean {
  return pathname === "/login" || pathname === "/demo/auth" || pathname === "/start-signup" || pathname === "/pricing";
}

function normalizeSafePath(rawPath: string | null, fallbackPath: string, validator: (pathname: string) => boolean): string {
  const raw = typeof rawPath === "string" ? rawPath.trim() : "";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return fallbackPath;
  }

  try {
    const parsed = new URL(raw, "http://localhost");
    if (!validator(parsed.pathname)) {
      return fallbackPath;
    }
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return fallbackPath;
  }
}

function withError(path: string, message: string, request: NextRequest): NextResponse {
  const target = new URL(path, request.url);
  target.searchParams.set("error", message);
  return NextResponse.redirect(target);
}

function deriveNameMetadata(metadata: Record<string, unknown>): { firstName?: string; lastName?: string } {
  const firstName = typeof metadata.first_name === "string"
    ? metadata.first_name.trim()
    : typeof metadata.given_name === "string"
      ? metadata.given_name.trim()
      : "";
  const lastName = typeof metadata.last_name === "string"
    ? metadata.last_name.trim()
    : typeof metadata.family_name === "string"
      ? metadata.family_name.trim()
      : "";

  if (firstName || lastName) {
    return {
      firstName: firstName || undefined,
      lastName: lastName || undefined,
    };
  }

  const fullName = typeof metadata.full_name === "string"
    ? metadata.full_name.trim()
    : typeof metadata.name === "string"
      ? metadata.name.trim()
      : "";
  if (!fullName) {
    return {};
  }

  const parts = fullName.split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return {};
  }

  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" ") || undefined,
  };
}

function getSignupPlanCode(requestedNextPath: string): PlanCode | null {
  try {
    const parsed = new URL(requestedNextPath, "http://localhost");
    const plan = parsed.searchParams.get("plan");
    if (!plan || !validSignupPlanCodes.has(plan as PlanCode)) {
      return null;
    }
    return plan as PlanCode;
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const flow = request.nextUrl.searchParams.get("flow");
  const returnFallback = flow === "demo" ? "/demo/auth" : flow === "signup" ? "/start-signup" : "/login";
  const nextFallback = flow === "demo" ? "/demo" : flow === "signup" ? "/pricing" : "/demo";
  const returnPath = normalizeSafePath(
    request.nextUrl.searchParams.get("returnTo"),
    returnFallback,
    isAllowedReturnPath
  );
  const requestedNextPath = normalizeSafePath(
    request.nextUrl.searchParams.get("next"),
    nextFallback,
    isAllowedNextPath
  );
  const providerError = request.nextUrl.searchParams.get("error");
  const code = request.nextUrl.searchParams.get("code");

  if (providerError) {
    return withError(returnPath, "Google sign-in failed. Please try again.", request);
  }

  if (!code) {
    return withError(returnPath, "Google sign-in could not be completed. Please try again.", request);
  }

  const supabase = await createSupabaseServerClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return withError(returnPath, "Google sign-in could not be completed. Please try again.", request);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.id) {
    return withError(returnPath, "Google sign-in could not be completed. Please try again.", request);
  }

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
  const derivedNames = deriveNameMetadata(metadata);
  const { data: profile } = await supabase
    .from("profiles")
    .select("first_name, last_name")
    .eq("id", user.id)
    .maybeSingle();

  const nextProfileUpdate: Record<string, string> = {};
  if (!profile?.first_name && derivedNames.firstName) {
    nextProfileUpdate.first_name = derivedNames.firstName;
  }
  if (!profile?.last_name && derivedNames.lastName) {
    nextProfileUpdate.last_name = derivedNames.lastName;
  }
  if (Object.keys(nextProfileUpdate).length > 0) {
    await supabase.from("profiles").update(nextProfileUpdate).eq("id", user.id);
  }

  if (flow === "signup") {
    const planCode = getSignupPlanCode(requestedNextPath);
    if (!planCode) {
      return withError(returnPath, "Invalid plan selected. Please return to pricing and choose a plan.", request);
    }

    try {
      const { url } = await serverCreateCheckoutSession(planCode);
      return NextResponse.redirect(url);
    } catch (error) {
      const message =
        error instanceof Error && error.message
          ? error.message
          : "Unable to start checkout. Please try again.";
      return withError(returnPath, message, request);
    }
  }

  const { data: entitlement } = await supabase
    .from("billing_entitlements")
    .select("access_level, billing_status, current_period_end, lifetime_granted_at")
    .eq("user_id", user.id)
    .maybeSingle();

  const redirectPath = resolvePostAuthPath({
    isPaid: hasActiveEntitlement(entitlement),
    requestedPath: requestedNextPath,
  });

  return NextResponse.redirect(new URL(redirectPath, request.url));
}
