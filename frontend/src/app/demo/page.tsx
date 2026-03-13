import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { ButtonLink } from "@/components/ui/button-link";
import { DemoWizardClient } from "./DemoWizardClient";
import styles from "./demo.module.css";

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

            <aside className={`${styles.panel} ${styles.asidePanel}`} aria-label="Demo limits">
              <div className={styles.statCard}>
                <span className={styles.statLabel}>DECA Demo</span>
                <span className={styles.statValue}>10 min prep</span>
                <p className={styles.statMeta}>
                  Fixed scenario for your selected event, then a shortened 5 minute speaking cap.
                </p>
              </div>

              <div className={styles.statCard}>
                <span className={styles.statLabel}>Interview Demo</span>
                <span className={styles.statValue}>3 questions</span>
                <p className={styles.statMeta}>
                  Prep mode includes 9 prep minutes. Real-time mode starts immediately. Speaking is
                  capped at 5 minutes total.
                </p>
              </div>

              <div className={styles.statCard}>
                <span className={styles.statLabel}>Coach Chat Limit</span>
                <span className={styles.statValue}>2 user messages</span>
                <p className={styles.statMeta}>
                  You can follow up after notes are generated, then upgrade for the full experience.
                </p>
              </div>

              <div className={styles.asideActions}>
                <ButtonLink href="/demo/auth" size="lg" prefetch={false}>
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
