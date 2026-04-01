import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { createPageMetadata } from "@/lib/seo/metadata";
import { DemoWizardClient } from "./DemoWizardClient";
import styles from "./demo.module.css";

export const metadata = createPageMetadata({
  title: "Try PresentPro for Free",
  description:
    "Try PresentPro for completely free. No payment or credit card required. Test interview and DECA roleplay practice with AI coaching.",
  path: "/demo",
});

export default function DemoPage() {
  return (
    <div className={`pp-grid-bg ${styles.page}`}>
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
        right={
          <ButtonLink href="/demo/auth" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />

      <main className="pp-container">
        <div className={styles.shell}>
          <section className={styles.hero} aria-label="Demo entry">
            <div className={`${styles.panel} ${styles.copyPanel}`}>
              <p className={styles.eyebrow}>Try PresentPro</p>
              <h1 className={styles.title}>Configure your demo before you sign up.</h1>
              <p className={styles.subtitle}>
                Choose DECA or interview first, then create a free account only when you click
                <strong> Start Demo</strong>.
              </p>

              <DemoWizardClient />
            </div>

            <aside className={`${styles.panel} ${styles.asidePanel}`} aria-label="What you can try">
              <div className={styles.statCard}>
                <span className={styles.statLabel}>DECA Demo</span>
                <span className={styles.statValue}>10 minutes prep</span>
                <p className={styles.statMeta}>
                  Work through a built-in scenario for your selected event, then test out the feedback flow with a short speaking round.
                </p>
              </div>

              <div className={styles.statCard}>
                <span className={styles.statLabel}>Interview Demo</span>
                <span className={styles.statValue}>3 questions</span>
                <p className={styles.statMeta}>
                  Choose prep time or real time, answer a shortened 3-question set, and see how the coaching feels.
                </p>
              </div>

              <div className={styles.statCard}>
                <span className={styles.statLabel}>Coach Chat</span>
                <span className={styles.statValue}>2 follow-ups</span>
                <p className={styles.statMeta}>
                  Ask two follow-up questions after your notes are ready, then upgrade when you want the full practice flow.
                </p>
              </div>

              <div className={styles.asideActions}>
                <ButtonLink
                  href="/demo/auth"
                  size="lg"
                  prefetch={false}
                  className={styles.demoSignInButton}
                >
                  Sign In
                </ButtonLink>
                <ButtonLink
                  href="/pricing"
                  size="lg"
                  variant="secondary"
                  className={styles.secondary}
                  prefetch={false}
                >
                  View Plans
                </ButtonLink>
              </div>
            </aside>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
