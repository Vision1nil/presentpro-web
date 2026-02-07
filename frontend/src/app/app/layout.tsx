import { ThemeToggle } from "@/components/ui/theme-toggle";
import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "./app.module.css";
import { signOut } from "./actions";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children
}: {
  children: React.ReactNode;
}) {
  const envCheck = validateSupabaseClientEnv();
  if (!envCheck.ok) {
    redirect(`/login?error=${encodeURIComponent(envCheck.reason)}`);
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const navLinks = [
    { href: "/app", label: "Dashboard" },
    { href: "/app/self-practice", label: "Self Practice" },
    { href: "/app/drills", label: "Drills" },
    { href: "/app/improvements", label: "Improvements" },
    { href: "/app/history", label: "History" },
    { href: "/app/profile", label: "Profile" }
  ];

  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className="pp-container">
          <div className={styles.topInner}>
            <Link href="/app" className={styles.brand} aria-label="Dashboard">
              <span className={styles.brandMark} aria-hidden />
              <span>PresentPro</span>
            </Link>

            <nav className={styles.nav} aria-label="App">
              {navLinks.map((link) => (
                <Link key={link.href} className={styles.navLink} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>

            <div className={styles.user}>
              <ThemeToggle />
              <div className={styles.email}>{user.email}</div>
              <form action={signOut}>
                <button type="submit" className={styles.signOutBtn}>
                  Sign out
                </button>
              </form>
            </div>

            <details className={styles.mobile}>
              <summary className={styles.mobileButton} aria-label="Open menu">
                Menu
              </summary>
              <div className={styles.mobilePanel} role="menu">
                <div className={styles.mobileLinks}>
                  {navLinks.map((link) => (
                    <Link key={link.href} className={styles.navLink} href={link.href}>
                      {link.label}
                    </Link>
                  ))}
                </div>
                <div className={styles.mobileUser}>
                  <div className={styles.email}>{user.email}</div>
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
    </div>
  );
}
