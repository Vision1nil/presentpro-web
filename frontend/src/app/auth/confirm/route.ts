import { NextRequest, NextResponse } from "next/server";
import { getPostConfirmationDestination } from "@/lib/auth/authEmailRedirects";
import { isValidAuthFlowOrigin } from "@/lib/auth/authFlowMetadata";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAppBaseUrl } from "@/lib/utils/serverHelpers";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const code = request.nextUrl.searchParams.get("code");
  const token = request.nextUrl.searchParams.get("token");
  const type = request.nextUrl.searchParams.get("type");
  const errorCode = request.nextUrl.searchParams.get("error_code");
  const fromVerifyBridge = request.nextUrl.searchParams.get("from_verify_bridge") === "1";

  if (errorCode) {
    if (type === "signup" || type === "email") {
      return NextResponse.redirect(new URL("/verify-email?error=confirmation_failed", request.url));
    }
    return NextResponse.redirect(new URL("/forgot-password?error=expired_link", request.url));
  }

  // Supabase can redirect back to /auth/confirm without query params after a successful
  // verify step in some email templates/providers. Treat this as a post-confirmation landing.
  if (!tokenHash && !code && !token && !type) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user) {
      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      const authFlowOrigin =
        metadata.auth_flow_origin ??
        (metadata.demo_signup ? "demo" : undefined);

      if (isValidAuthFlowOrigin(authFlowOrigin)) {
        const destination = getPostConfirmationDestination(authFlowOrigin);
        return NextResponse.redirect(new URL(destination, request.url));
      }

      if (user.recovery_sent_at) {
        return NextResponse.redirect(new URL("/reset-password", request.url));
      }
    }

    return NextResponse.redirect(new URL("/login?success=email_confirmed", request.url));
  }

  if (!type && !code) {
    const target = new URL("/login?error=invalid_link", request.url);
    return NextResponse.redirect(target);
  }

  if (!tokenHash && !code && token) {
    if (!type) {
      return NextResponse.redirect(new URL("/login?error=invalid_link", request.url));
    }

    if (fromVerifyBridge) {
      const fallback = type === "recovery" ? "/forgot-password?error=expired_link" : "/verify-email?error=confirmation_failed";
      return NextResponse.redirect(new URL(fallback, request.url));
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
    if (!supabaseUrl) {
      const fallback = type === "recovery" ? "/forgot-password?error=expired_link" : "/verify-email?error=confirmation_failed";
      return NextResponse.redirect(new URL(fallback, request.url));
    }

    const appRedirect = new URL("/auth/confirm", getAppBaseUrl());
    appRedirect.searchParams.set("type", type);
    appRedirect.searchParams.set("from_verify_bridge", "1");

    const verifyUrl = new URL("/auth/v1/verify", supabaseUrl);
    verifyUrl.searchParams.set("token", token);
    verifyUrl.searchParams.set("type", type);
    verifyUrl.searchParams.set("redirect_to", appRedirect.toString());
    return NextResponse.redirect(verifyUrl);
  }

  if (!tokenHash && !code) {
    const target = new URL("/login?error=invalid_link", request.url);
    return NextResponse.redirect(target);
  }

  const supabase = await createSupabaseServerClient();
  const confirmationFailureTarget = new URL("/verify-email?error=confirmation_failed", request.url);

  if (code && !type) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error("[AuthConfirm] Code exchange failed:", error.message);
      return NextResponse.redirect(new URL("/forgot-password?error=expired_link", request.url));
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(new URL("/forgot-password?error=expired_link", request.url));
    }

    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const authFlowOrigin =
      metadata.auth_flow_origin ??
      (metadata.demo_signup ? "demo" : undefined);

    if (isValidAuthFlowOrigin(authFlowOrigin)) {
      const destination = getPostConfirmationDestination(authFlowOrigin);
      return NextResponse.redirect(new URL(destination, request.url));
    }

    // No flow metadata usually means password recovery links.
    return NextResponse.redirect(new URL("/reset-password", request.url));
  }

  if (type === "recovery") {
    const { error } = tokenHash
      ? await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: "recovery",
        })
      : await supabase.auth.exchangeCodeForSession(code!);

    if (error) {
      console.error("[AuthConfirm] Recovery verification failed:", error.message);
      const target = new URL("/forgot-password?error=expired_link", request.url);
      return NextResponse.redirect(target);
    }

    return NextResponse.redirect(new URL("/reset-password", request.url));
  }

  if (type === "signup" || type === "email") {
    const { error } = tokenHash
      ? await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: type === "signup" ? "signup" : "email",
        })
      : await supabase.auth.exchangeCodeForSession(code!);

    if (error) {
      console.error("[AuthConfirm] Signup verification failed:", error.message);
      return NextResponse.redirect(confirmationFailureTarget);
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.redirect(confirmationFailureTarget);
    }

    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const authFlowOrigin =
      metadata.auth_flow_origin ??
      (metadata.demo_signup ? "demo" : undefined);

    if (isValidAuthFlowOrigin(authFlowOrigin)) {
      const destination = getPostConfirmationDestination(authFlowOrigin);
      return NextResponse.redirect(new URL(destination, request.url));
    }

    // Fallback: unknown origin
    return NextResponse.redirect(new URL("/login?success=email_confirmed", request.url));
  }

  // Unknown type
  const target = new URL("/login?error=invalid_link", request.url);
  return NextResponse.redirect(target);
}
