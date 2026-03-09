import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { WaitlistButtonLink } from "@/components/waitlist/WaitlistButtonLink";
import { Suspense } from "react";
import styles from "../auth.module.css";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
        right={
          <WaitlistButtonLink size="sm" source="login_topbar">
            Waitlist
          </WaitlistButtonLink>
        }
      />
      <main className="pp-container">
        <div className={`${styles.wrap} ${styles.wrapWithGrid}`}>
          <div className={styles.gridBackdrop} aria-hidden>
            <AnimatedGridPattern
              numSquares={30}
              maxOpacity={0.08}
              duration={3}
              repeatDelay={1}
              className={styles.gridPattern}
            />
            <div className={styles.gridGlow} />
          </div>

          <section className={`${styles.panel} ${styles.panelLayer}`} aria-label="Sign in">
            <div className={styles.header}>
              <h1 className={styles.title}>Welcome back</h1>
              <p className={styles.subtitle}>
                Sign in to practice!
              </p>
            </div>
            <div className={styles.body}>
              <Suspense fallback={<div className={styles.note}>Loading sign in...</div>}>
                <LoginForm />
              </Suspense>
            </div>
          </section>
        </div>
      </main>
      <Footer className={styles.footerOffset} />
    </div>
  );
}
