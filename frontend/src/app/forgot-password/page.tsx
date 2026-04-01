import { Suspense } from "react";
import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { AnimatedGridPattern } from "@/components/ui/animated-grid-pattern";
import { ButtonLink } from "@/components/ui/button-link";
import { noIndexMetadata } from "@/lib/seo/metadata";
import { ForgotPasswordClient } from "./ForgotPasswordClient";
import sharedStyles from "../auth.module.css";
import styles from "./forgot-password.module.css";

export const metadata = noIndexMetadata;

export default function ForgotPasswordPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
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
            className={`${sharedStyles.panel} ${sharedStyles.panelLayer} ${styles.shell}`}
            aria-label="Reset your password"
          >
            <div className={`${sharedStyles.header} ${styles.header}`}>
              <p className={styles.eyebrow}>Account recovery</p>
              <h1 className={`${sharedStyles.title} ${styles.title}`}>Reset your password</h1>
            </div>
            <div className={sharedStyles.body}>
              <Suspense fallback={<p>Loading...</p>}>
                <ForgotPasswordClient />
              </Suspense>
            </div>
          </section>
        </div>
      </main>
      <Footer className={sharedStyles.footerOffset} />
    </div>
  );
}
