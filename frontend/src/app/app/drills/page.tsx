import styles from "../placeholder.module.css";

export default function DrillsPage() {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Drills</h1>
      <p className={styles.sub}>
        Placeholder page for Phase 1. This will host quick warmups and structured drills.
      </p>
      <div className={styles.card}>
        Planned drill ideas:
        <ul className={styles.list}>
          <li>1-minute clarity warmup</li>
          <li>Pace calibration</li>
          <li>Pause practice</li>
        </ul>
      </div>
    </div>
  );
}

