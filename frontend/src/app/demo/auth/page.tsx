import { Suspense } from "react";
import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { ButtonLink } from "@/components/ui/button-link";
import { noIndexMetadata } from "@/lib/seo/metadata";
import { DemoAuthClient } from "./DemoAuthClient";
import sharedStyles from "../../auth.module.css";
import styles from "./auth.module.css";

export const metadata = noIndexMetadata;

export default function DemoAuthPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
        right={
          <ButtonLink href="/login?next=/demo/review" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />
      <main className="pp-container">
        <div className={`${sharedStyles.wrap} ${sharedStyles.wrapWithGrid}`}>
          <div className={sharedStyles.gridBackdrop} aria-hidden>
            <AnimatedGridPattern
              numSquares={30}
              maxOpacity={0.08}
              duration={3}
              repeatDelay={1}
              className={sharedStyles.gridPattern}
            />
            <div className={sharedStyles.gridGlow} />
          </div>

          <section
            className={`${sharedStyles.panel} ${sharedStyles.panelLayer} ${styles.authShell}`}
            aria-label="Demo auth"
          >
            <div className={`${sharedStyles.header} ${styles.header}`}>
              <p className={styles.eyebrow}>Demo access</p>
              <h1 className={`${sharedStyles.title} ${styles.title}`}>Try PresentPro for free</h1>
            </div>
            <div className={sharedStyles.body}>
              <Suspense fallback={<p className={styles.loading}>Loading demo auth...</p>}>
                <DemoAuthClient />
              </Suspense>
            </div>
          </section>
        </div>
      </main>
      <Footer className={sharedStyles.footerOffset} />
    </div>
  );
}
