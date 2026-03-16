import { NextRequest, NextResponse } from "next/server";
import { getPostConfirmationDestination } from "@/lib/auth/authEmailRedirects";
import { isValidAuthFlowOrigin } from "@/lib/auth/authFlowMetadata";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const tokenHash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");

  if (!tokenHash || !type) {
    const target = new URL("/login?error=invalid_link", request.url);
    return NextResponse.redirect(target);
  }

  const supabase = await createSupabaseServerClient();

  if (type === "recovery") {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });

    if (error) {
      console.error("[AuthConfirm] Recovery verification failed:", error.message);
      const target = new URL("/forgot-password?error=expired_link", request.url);
      return NextResponse.redirect(target);
    }

    return NextResponse.redirect(new URL("/reset-password", request.url));
  }

  if (type === "signup" || type === "email") {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: type === "signup" ? "signup" : "email",
    });

    if (error) {
      console.error("[AuthConfirm] Signup verification failed:", error.message);
      const target = new URL("/login?error=confirmation_failed", request.url);
      return NextResponse.redirect(target);
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const target = new URL("/login?error=confirmation_failed", request.url);
      return NextResponse.redirect(target);
    }

    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const authFlowOrigin = metadata.auth_flow_origin;

    if (isValidAuthFlowOrigin(authFlowOrigin)) {
      const destination = getPostConfirmationDestination(authFlowOrigin);
      return NextResponse.redirect(new URL(destination, request.url));
    }

    // Fallback: unknown origin, check if paid
    return NextResponse.redirect(new URL("/login?success=email_confirmed", request.url));
  }

  // Unknown type
  const target = new URL("/login?error=invalid_link", request.url);
  return NextResponse.redirect(target);
}
