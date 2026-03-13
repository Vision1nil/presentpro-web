import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { serverGetBillingStatus, serverGetProfile } from "@/lib/services/serverApi";
import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { UserCircle } from "lucide-react";
import styles from "./app.module.css";
import { signOut } from "./actions";
import { PostHogIdentify } from "@/components/PostHogIdentify";
import { ProfileCompletionModal } from "./ProfileCompletionModal";

export const dynamic = "force-dynamic";

function isAuthError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return message.includes("unauthorized") || message.includes("invalid token");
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

export default async function AppLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) {
    redirect(`/login?error=${encodeURIComponent(envCheck.reason)}`);
  }

  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pp-pathname");

  // Defense-in-depth: never render /app shell for unpaid users
  try {
    const billing = await serverGetBillingStatus();
    if (!billing.entitlement.isActive) {
      const profileResponse = await serverGetProfile();
      redirect(resolveDemoRedirectPath(
        profileResponse.profile?.demo_status,
        profileResponse.profile?.demo_expires_at
      ));
    }
  } catch (error) {
    if (isAuthError(error)) {
      redirect("/login?next=/app");
    }
    // Avoid redirect loops when billing API is transiently unavailable.
    // Middleware already enforces auth/paywall checks.
  }

  const navLinks = [
    { href: "/app", label: "Dashboard" },
    { href: "/app/custom-practice", label: "Custom Practice" },
    { href: "/app/drills", label: "Drills" },
    { href: "/app/improvements", label: "Improvements" },
    { href: "/app/history", label: "History" }
  ];

  // Fetch profile to get first name
  let firstName: string | null = null;
  let lastName: string | null = null;
  let dateOfBirth: string | null = null;
  let requiresProfileCompletion = false;
  let userId: string | null = null;
  let userEmail: string | null = null;
  let posthogAnalyticsEnabled = false;
  try {
    const profileResponse = await serverGetProfile();
    userId = profileResponse.profile?.id ?? null;
    userEmail = profileResponse.profile?.email ?? null;
    posthogAnalyticsEnabled = profileResponse.profile?.posthog_analytics_enabled ?? true;
    lastName = profileResponse.profile?.last_name ?? null;
    dateOfBirth = profileResponse.profile?.date_of_birth ?? null;
    requiresProfileCompletion = profileResponse.profile?.requires_profile_completion ?? false;
    firstName =
      profileResponse.profile?.first_name?.trim() ||
      profileResponse.profile?.full_name?.trim().split(/\s+/)[0] ||
      null;
  } catch (error) {
    if (isAuthError(error)) {
      redirect("/login?next=/app");
    }
    firstName = null;
    lastName = null;
    dateOfBirth = null;
    requiresProfileCompletion = false;
    posthogAnalyticsEnabled = false;
  }

  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className="pp-container">
          <div className={styles.topInner}>
            <Link href="/app" prefetch={false} className={styles.brand} aria-label="Dashboard">
              <div className={styles.logoWrapper}>
                <Image
                  src="/logo.webp"
                  alt=""
                  fill
                  sizes="40px"
                  className={styles.logoImage}
                  priority
                />
              </div>
              <span>PresentPro</span>
            </Link>

            <nav className={styles.nav} aria-label="App">
              {navLinks.map((link) => (
                <Link key={link.href} prefetch={false} className={styles.navLink} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>

            <Link href="/app/profile" prefetch={false} className={styles.userLink}>
              <UserCircle size={20} />
              <span>{firstName || "Profile"}</span>
            </Link>

            <details className={styles.mobile}>
              <summary className={styles.mobileButton} aria-label="Open menu">
                Menu
              </summary>
              <div className={styles.mobilePanel} role="menu">
                <div className={styles.mobileLinks}>
                  {navLinks.map((link) => (
                    <Link key={link.href} prefetch={false} className={styles.navLink} href={link.href}>
                      {link.label}
                    </Link>
                  ))}
                </div>
                <div className={styles.mobileUser}>
                  <Link href="/app/profile" prefetch={false} className={styles.navLink}>
                    Profile{firstName ? ` (${firstName})` : ""}
                  </Link>
                  <form action={signOut} style={{ marginTop: 8 }}>
                    <button type="submit" className={styles.signOutBtn} style={{ width: "100%" }}>
                      Sign out
                    </button>
                  </form>
                </div>
              </div>
            </details>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <div className="pp-container">{children}</div>
      </main>

      {requiresProfileCompletion && (
        <ProfileCompletionModal
          firstName={firstName}
          lastName={lastName}
          dateOfBirth={dateOfBirth}
        />
      )}

      {/* PostHog user identification for authenticated users */}
      <PostHogIdentify
        userId={userId}
        email={userEmail}
        firstName={firstName}
        analyticsEnabled={posthogAnalyticsEnabled}
      />
    </div>
  );
}
