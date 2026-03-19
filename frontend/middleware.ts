import { createServerClient } from "@supabase/ssr";
import type { SetAllCookies } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { hasActiveEntitlement } from "./src/lib/billing/entitlement";
import { sessionHasRecoveryAuthentication } from "./src/lib/auth/recoverySession";
import { validateSupabaseClientEnv } from "./src/lib/supabase/config";

function supabasePublicKey() {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
    process.env.SUPABASE_ANON_KEY ??
    ""
  );
}

function resolveDemoRedirectPath(status: string | null | undefined, expiresAt?: string | null): string {
  if (expiresAt) {
    const expiresAtMs = Date.parse(expiresAt);
    if (!Number.isNaN(expiresAtMs) && expiresAtMs <= Date.now() && status && status !== "eligible") {
      return "/demo/results";
    }
  }

  if (status === "in_progress") {
    return "/demo/session";
  }
  if (status === "completed" || status === "expired") {
    return "/demo/results";
  }
  return "/demo";
}

function normalizeRequestedPath(rawValue: string | null): string {
  const raw = typeof rawValue === "string" ? rawValue.trim() : "";
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) {
    return "";
  }

  try {
    const parsed = new URL(raw, "http://localhost");
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return "";
  }
}

function isSafeDemoPath(path: string): boolean {
  try {
    const parsed = new URL(path, "http://localhost");
    return parsed.pathname === "/demo" || parsed.pathname.startsWith("/demo/");
  } catch {
    return false;
  }
}

function isSafeAppPath(path: string): boolean {
  try {
    const parsed = new URL(path, "http://localhost");
    return parsed.pathname === "/app" || parsed.pathname.startsWith("/app/");
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname === "/app/admin" || pathname.startsWith("/app/admin/");
  const isDemoRoot = pathname === "/demo";
  const isDemoAuth = pathname === "/demo/auth";
  const isProtectedDemoRoute = pathname === "/demo/session" || pathname === "/demo/results" || pathname === "/demo/pricing";
  const isDemoRoute = isDemoRoot || isDemoAuth || pathname.startsWith("/demo/");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pp-pathname", pathname);

  let response = NextResponse.next({
    request: { headers: requestHeaders }
  });

  const redirectWithCookies = (target: URL) => {
    const redirectResponse = NextResponse.redirect(target);
    for (const cookie of response.cookies.getAll()) {
      redirectResponse.cookies.set(cookie);
    }
    return redirectResponse;
  };

  const v = validateSupabaseClientEnv();
  if (!v.ok) return response;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? "";
  const key = supabasePublicKey();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Parameters<SetAllCookies>[0]) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request: { headers: requestHeaders }
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      }
    }
  });

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (user && pathname === "/reset-password") {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const token = session?.access_token;
    if (!token || !sessionHasRecoveryAuthentication(token)) {
      const billingForReset = await supabase
        .from("billing_entitlements")
        .select("access_level, billing_status, current_period_end, lifetime_granted_at")
        .eq("user_id", user.id)
        .maybeSingle();
      const paid = hasActiveEntitlement(billingForReset.data);
      const dest = paid ? "/app/profile" : "/demo";
      return redirectWithCookies(new URL(dest, request.url));
    }
  }

  const isApp = pathname.startsWith("/app");
  const isAuth = pathname === "/login" || pathname === "/signup";
  const isPricing = pathname === "/pricing";
  const hasLoggedOutQuery = request.nextUrl.searchParams.get("logged_out") === "1";
  const skipAuthRedirect = hasLoggedOutQuery;
  const authRequestedPath = normalizeRequestedPath(request.nextUrl.searchParams.get("next"));

  if (!user && isApp) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return redirectWithCookies(loginUrl);
  }

  if (!user && isProtectedDemoRoute) {
    const demoAuthUrl = new URL("/demo/auth", request.url);
    demoAuthUrl.searchParams.set("next", pathname);
    return redirectWithCookies(demoAuthUrl);
  }

  // Email verification gating
  const isEmailVerified = Boolean(
    user?.email_confirmed_at || user?.confirmed_at
  );
  const authFlowOrigin =
    user && typeof user.user_metadata?.auth_flow_origin === "string"
      ? user.user_metadata.auth_flow_origin
      : user?.user_metadata?.demo_signup
        ? "demo"
        : null;

  const isVerificationSafeRoute =
    pathname === "/verify-email" ||
    pathname === "/demo/check-email" ||
    pathname === "/demo/auth" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/login" ||
    pathname === "/signup" ||
    pathname === "/pricing" ||
    pathname === "/terms" ||
    pathname === "/privacy" ||
    pathname === "/contact" ||
    pathname.startsWith("/auth/");

  if (user && !isEmailVerified && !isVerificationSafeRoute) {
    // Unverified user trying to access protected routes
    if (isApp) {
      return redirectWithCookies(new URL("/verify-email", request.url));
    }
    if (isProtectedDemoRoute || pathname === "/demo") {
      const verificationPath = authFlowOrigin === "paid_signup" ? "/verify-email" : "/demo/check-email";
      return redirectWithCookies(new URL(verificationPath, request.url));
    }
  }

  let billingState:
    | { isActive: boolean; accessLevel: string }
    | null = null;
  let profileRole: string | null = null;
  let profileDemoStatus: string | null = null;
  let profileDemoExpiresAt: string | null = null;
  let requiresProfileCompletion = false;

  if (user) {
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, demo_status, demo_expires_at, first_name, last_name, date_of_birth')
      .eq('id', user.id)
      .maybeSingle();

    profileRole = !profileError ? profile?.role ?? null : null;
    profileDemoStatus = !profileError ? profile?.demo_status ?? null : null;
    profileDemoExpiresAt = !profileError ? profile?.demo_expires_at ?? null : null;

    const { data: entitlement } = await supabase
      .from('billing_entitlements')
      .select('access_level, billing_status, current_period_end, lifetime_granted_at')
      .eq('user_id', user.id)
      .single();

    billingState = {
      isActive: hasActiveEntitlement(entitlement),
      accessLevel: entitlement?.access_level ?? 'none',
    };
    requiresProfileCompletion = Boolean(
      billingState.isActive &&
      (!profile?.first_name || !profile?.last_name || !profile?.date_of_birth)
    );
  }

  if (user && isAuth && !skipAuthRedirect) {
    if (billingState?.isActive) {
      return redirectWithCookies(
        new URL(isSafeAppPath(authRequestedPath) ? authRequestedPath : "/app", request.url)
      );
    }

    if (isSafeDemoPath(authRequestedPath)) {
      return redirectWithCookies(new URL(authRequestedPath, request.url));
    }

    // Demo users who land on /login after email confirmation should continue to demo
    if (authFlowOrigin === "demo") {
      return redirectWithCookies(new URL("/demo/check-email?verified=1", request.url));
    }

    // Unpaid users default to demo (not pricing) when no specific destination
    return redirectWithCookies(new URL("/demo", request.url));
  }

  if (user && isPricing && billingState?.isActive) {
    return redirectWithCookies(new URL("/app/profile", request.url));
  }

  if (user && isDemoRoute) {
    if (billingState?.isActive) {
      return redirectWithCookies(new URL("/app", request.url));
    }

    if (isDemoRoot) {
      const demoRedirectPath = resolveDemoRedirectPath(profileDemoStatus, profileDemoExpiresAt);
      if (demoRedirectPath !== "/demo") {
        return redirectWithCookies(new URL(demoRedirectPath, request.url));
      }
    }
  }

  if (user && billingState?.isActive && requiresProfileCompletion) {
    const isProfileCompletionSafeRoute =
      pathname === '/app' ||
      pathname === '/app/profile' ||
      pathname === '/app/billing';

    if (isApp && !isProfileCompletionSafeRoute) {
      return redirectWithCookies(new URL('/app', request.url));
    }
  }

  // Billing paywall check for all /app/* routes (except platform admins)
  if (isApp && user) {
    const isPlatformAdmin = profileRole === 'platform_admin';

    // Platform admin check for /app/admin
    if (isAdminRoute && !isPlatformAdmin) {
      return redirectWithCookies(new URL('/app', request.url));
    }

    // Skip billing check for platform admins
    if (isPlatformAdmin) {
      return response;
    }

    // Check billing entitlement for regular users
    const isActive = billingState?.isActive ?? false;

    if (!isActive) {
      return redirectWithCookies(new URL("/pricing", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/app/:path*", "/login", "/signup", "/pricing", "/demo/:path*", "/demo", "/verify-email", "/forgot-password", "/reset-password"]
};
