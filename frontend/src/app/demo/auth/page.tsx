import { Suspense } from "react";
import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import { DemoAuthClient } from "./DemoAuthClient";
import styles from "./auth.module.css";

export default function DemoAuthPage() {
  return (
    <div className={`pp-grid-bg ${styles.page}`}>
      <Topbar
        links={[
          { href: "/terms", label: "Terms" },
          { href: "/pricing", label: "Pricing" },
          { href: "/contact", label: "Contact" },
        ]}
      />
      <main className="pp-container">
        <section className={styles.shell} aria-label="Demo auth">
          <div className={styles.header}>
            <p className={styles.eyebrow}>Demo access</p>
            <h1 className={styles.title}>Create your free demo account or sign in.</h1>
            <p className={styles.subtitle}>
              You only need authentication after selecting your demo setup.
              Paid accounts are routed directly to the full app.
            </p>
          </div>
          <Suspense fallback={<p className={styles.loading}>Loading demo auth...</p>}>
            <DemoAuthClient />
          </Suspense>
        </section>
      </main>
      <Footer />
    </div>
  );
}
