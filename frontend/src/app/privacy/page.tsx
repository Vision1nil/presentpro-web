import { Footer } from "@/components/site/Footer";
import { Topbar } from "@/components/site/Topbar";
import styles from "../legal.module.css";

export default function PrivacyPage() {
  return (
    <div className="pp-grid-bg">
      <Topbar />
      <main className="pp-container">
        <div className={styles.wrap}>
          <h1 className={styles.title}>Privacy</h1>
          <p className={styles.subtitle}>
            PresentPro is built to keep real-time coaching on-device when we add it.
            Any cloud transcription or LLM features will be opt-in and post-session.
          </p>

          <div className={styles.card}>
            <h2 className={styles.h3}>What we store (Phase 1)</h2>
            <p className={styles.p}>
              We store only basic account data and your practice session summaries
              (duration and timestamps). Row Level Security ensures you can only access
              your own rows.
            </p>
            <ul className={styles.list}>
              <li>Profile metadata (id, role)</li>
              <li>Practice sessions (duration_seconds, started_at/ended_at)</li>
            </ul>
          </div>

          <div className={styles.card}>
            <h2 className={styles.h3}>Future features (Phase 2)</h2>
            <p className={styles.p}>
              Vision + transcript processing is designed to run locally during a session.
              If you opt in to cloud transcription/LLM after a session, we’ll show you
              exactly what’s sent.
            </p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

