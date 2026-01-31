import styles from "../placeholder.module.css";

export default function HistoryPage() {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Practice History</h1>
      <p className={styles.sub}>
        Placeholder page for Phase 1. Later this will list sessions and insights over time.
      </p>
      <div className={styles.card}>
        Planned:
        <ul className={styles.list}>
          <li>Recent sessions list</li>
          <li>Streaks + weekly totals</li>
          <li>Export/delete controls</li>
        </ul>
      </div>
    </div>
  );
}

