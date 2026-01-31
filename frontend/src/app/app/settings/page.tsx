import styles from "../placeholder.module.css";

export default function SettingsPage() {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Settings</h1>
      <p className={styles.sub}>
        Placeholder page for Phase 1. Account settings and privacy controls will live here.
      </p>
      <div className={styles.card}>
        Planned:
        <ul className={styles.list}>
          <li>Delete account / delete practice data</li>
          <li>Opt-in toggles for post-session cloud features</li>
          <li>Session retention controls</li>
        </ul>
      </div>
    </div>
  );
}

