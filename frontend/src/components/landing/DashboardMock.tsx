import styles from "./DashboardMock.module.css";

export function DashboardMock() {
  return (
    <div className={styles.shell} aria-label="PresentPro dashboard preview">
      <div className={styles.top}>
        <div className={styles.brand}>
          <span className={styles.dot} aria-hidden />
          <span className={styles.name}>PresentPro</span>
        </div>
        <div className={styles.pill}>Insights</div>
      </div>

      <div className={styles.grid}>
        <div className={styles.card}>
          <div className={styles.kicker}>Total sessions</div>
          <div className={styles.value}>14</div>
          <div className={styles.mini}>+2 this week</div>
        </div>
        <div className={styles.card}>
          <div className={styles.kicker}>Total time</div>
          <div className={styles.value}>2h 18m</div>
          <div className={styles.mini}>Steady streak</div>
        </div>
      </div>

      <div className={styles.table}>
        <div className={styles.tableHeader}>Recent practice</div>
        <div className={styles.rows} aria-hidden>
          <div className={styles.row}>
            <div className={styles.rowLeft}>
              <span className={styles.bullet} />
              Custom Practice/Drill
            </div>
            <div className={styles.rowRight}>11m</div>
          </div>
          <div className={styles.row}>
            <div className={styles.rowLeft}>
              <span className={styles.bullet} />
              Custom Practice/Drill
            </div>
            <div className={styles.rowRight}>8m</div>
          </div>
          <div className={styles.row}>
            <div className={styles.rowLeft}>
              <span className={styles.bullet} />
              Custom Practice/Drill
            </div>
            <div className={styles.rowRight}>14m</div>
          </div>
        </div>
      </div>
    </div>
  );
}
