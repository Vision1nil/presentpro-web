import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Input, Label } from "@/components/ui/Input";
import { LOGOUT_MARKER_COOKIE } from "@/lib/auth/logoutState";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import Link from "next/link";
import { cookies } from "next/headers";
import styles from "../auth.module.css";
import { login } from "./actions";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const envCheck = validateSupabaseClientEnv();
  const cookieStore = await cookies();

  const resolvedParams = await searchParams;
  const error = typeof resolvedParams.error === "string" ? resolvedParams.error : "";
  const successQuery =
    typeof resolvedParams.success === "string" ? resolvedParams.success : "";
  const loggedOutQuery = resolvedParams.logged_out === "1";
  const loggedOutCookie = cookieStore.get(LOGOUT_MARKER_COOKIE)?.value === "1";
  const success =
    successQuery ||
    (loggedOutQuery || loggedOutCookie ? "You've been signed out." : "");
  const planRequired = resolvedParams.planRequired === "1";
  const next = typeof resolvedParams.next === "string" ? resolvedParams.next : "/app";

  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/pricing" variant="secondary" size="sm">
            Start checkout
          </ButtonLink>
        }
      />
      <main className="pp-container">
        <div className={styles.wrap}>
          <section className={styles.panel} aria-label="Sign in">
            <div className={styles.header}>
              <h1 className={styles.title}>Welcome back</h1>
              <p className={styles.subtitle}>
                Sign in to view your dashboard and practice insights.
              </p>
              {!envCheck.ok ? (
                <div className={styles.bannerError}>{envCheck.reason}</div>
              ) : null}
              {error ? <div className={styles.bannerError}>{error}</div> : null}
              {success ? (
                <div className={styles.bannerSuccess}>{success}</div>
              ) : null}
              {planRequired ? (
                <div className={styles.bannerPlanRequired}>
                  <p>No active plan found. Set up a plan before signing in.</p>
                  <Link href="/pricing" className={styles.planRequiredLink}>
                    Open pricing
                  </Link>
                </div>
              ) : null}
            </div>
            <div className={styles.body}>
              <form className={styles.form} action={login}>
                <input type="hidden" name="next" value={next} />
                <div className={styles.row}>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@company.com"
                    required
                  />
                </div>
                <div className={styles.row}>
                  <Label htmlFor="password">Password</Label>
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••••"
                    required
                  />
                </div>
                <div className={styles.actions}>
                  <Button type="submit" size="lg">
                    Sign in
                  </Button>
                  <Link href="/pricing" style={{ fontWeight: 650 }}>
                    New here? Choose a plan →
                  </Link>
                </div>
              </form>
              <div className={styles.note}>
                Privacy-first note: real-time coaching stays on-device when we add it.
                Any cloud/LLM features will be opt-in and post-session.
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
