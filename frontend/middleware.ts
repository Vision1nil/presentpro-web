import { createServerClient } from "@supabase/ssr";
import type { SetAllCookies } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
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

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pp-pathname", pathname);

  let response = NextResponse.next({
    request: { headers: requestHeaders }
  });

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
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      }
    }
  });

  const {
    data: { user }
  } = await supabase.auth.getUser();

  const isApp = pathname.startsWith("/app");
  const isAuth = pathname === "/login" || pathname === "/signup";
  const isPricing = pathname === "/pricing";

  if (!user && isApp) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && isAuth) {
    return NextResponse.redirect(new URL("/app", request.url));
  }

  if (user && isPricing) {
    return NextResponse.redirect(new URL("/app/profile", request.url));
  }

  // Billing paywall check for all /app/* routes
  if (isApp && user) {
    // Check billing entitlement using the billing invariant predicate
    const { data: entitlement } = await supabase
      .from('billing_entitlements')
      .select('access_level, billing_status, current_period_end, lifetime_granted_at')
      .eq('user_id', user.id)
      .single();

    const isActive = 
      (entitlement?.access_level === 'lifetime' && entitlement?.lifetime_granted_at) ||
      (['base', 'premium'].includes(entitlement?.access_level || '') &&
       ['active', 'trialing'].includes(entitlement?.billing_status || '') &&
       (!entitlement?.current_period_end || new Date(entitlement.current_period_end) > new Date()));

    if (!isActive && pathname !== '/app/profile') {
      return NextResponse.redirect(new URL('/app/profile', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/app/:path*", "/login", "/signup", "/pricing"]
};
