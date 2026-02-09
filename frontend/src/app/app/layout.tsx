import { validateSupabaseClientEnv } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverGetBillingStatus, serverGetProfile } from "@/lib/services/serverApi";
import Link from "next/link";
import Image from "next/image";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { UserCircle } from "lucide-react";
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

  const requestHeaders = await headers();
  const pathname = requestHeaders.get("x-pp-pathname") ?? "";

  // Defense-in-depth: never render /app shell for unpaid users
  try {
    const billing = await serverGetBillingStatus();
    if (!billing.entitlement.isActive && pathname !== "/app/profile") {
      redirect("/app/profile");
    }
  } catch {
    if (pathname !== "/app/profile") {
      redirect("/app/profile");
    }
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
  try {
    const profileResponse = await serverGetProfile();
    firstName =
      profileResponse.profile?.first_name?.trim() ||
      profileResponse.profile?.full_name?.trim().split(/\s+/)[0] ||
      null;
  } catch {
    firstName = null;
  }

  return (
    <div className={styles.shell}>
      <header className={styles.top}>
        <div className="pp-container">
          <div className={styles.topInner}>
            <Link href="/app" className={styles.brand} aria-label="Dashboard">
              <div className={styles.logoWrapper}>
                <Image
                  src="/logo.png"
                  alt=""
                  fill
                  className={styles.logoImage}
                  priority
                />
              </div>
              <span>PresentPro</span>
            </Link>

            <nav className={styles.nav} aria-label="App">
              {navLinks.map((link) => (
                <Link key={link.href} className={styles.navLink} href={link.href}>
                  {link.label}
                </Link>
              ))}
            </nav>

            <Link href="/app/profile" className={styles.userLink}>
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
                    <Link key={link.href} className={styles.navLink} href={link.href}>
                      {link.label}
                    </Link>
                  ))}
                </div>
                <div className={styles.mobileUser}>
                  <Link href="/app/profile" className={styles.navLink}>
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
    </div>
  );
}
