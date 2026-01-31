import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import styles from "../legal.module.css";

export default function TermsPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar />
      <main className="pp-container">
        <div className={styles.wrap}>
          <h1 className={styles.title}>Terms</h1>
          <p className={styles.subtitle}>
            This is a Phase 1 scaffold for PresentPro Web. No real-time coaching,
            transcription, or LLM features are implemented yet.
          </p>

          <div className={styles.card}>
            <h2 className={styles.h3}>Service status</h2>
            <p className={styles.p}>
              The software is provided “as-is” for development and evaluation. Do not
              rely on it for time-sensitive or safety-critical use.
            </p>
          </div>

          <div className={styles.card}>
            <h2 className={styles.h3}>User content</h2>
            <p className={styles.p}>
              If future versions include optional cloud features, you’ll be asked to opt
              in before anything is uploaded.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

