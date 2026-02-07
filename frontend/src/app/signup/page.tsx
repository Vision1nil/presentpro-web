import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Input, Label } from "@/components/ui/Input";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "../auth.module.css";
import { signup } from "./actions";

export default async function SignupPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const envCheck = validateSupabaseClientEnv();
  if (envCheck.ok) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (user) redirect("/app");
  }

  const resolvedParams = await searchParams;
  const error = typeof resolvedParams.error === "string" ? resolvedParams.error : "";

  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/login" variant="secondary" size="sm">
            Sign in
          </ButtonLink>
        }
      />
      <main className="pp-container">
        <div className={styles.wrap}>
          <section className={styles.panel} aria-label="Create account">
            <div className={styles.header}>
              <h1 className={styles.title}>Create your account</h1>
              <p className={styles.subtitle}>
                Get a clean dashboard and start building practice consistency.
              </p>
              {!envCheck.ok ? (
                <div className={styles.bannerError}>{envCheck.reason}</div>
              ) : null}
              {error ? <div className={styles.bannerError}>{error}</div> : null}
            </div>
            <div className={styles.body}>
              <form className={styles.form} action={signup}>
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
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                  />
                </div>
                <div className={styles.actions}>
                  <Button type="submit" size="lg">
                    Create account
                  </Button>
                  <Link href="/login" style={{ fontWeight: 650 }}>
                    Already have an account? Sign in →
                  </Link>
                </div>
              </form>
              <div className={styles.note}>
                You’ll control any future uploads. Phase 2 cloud transcription/LLM will
                be opt-in and post-session.
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
