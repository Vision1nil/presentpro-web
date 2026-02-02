import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import styles from "./dashboard.module.css";
import loadingStyles from "./loading.module.css";

export default function DashboardLoading() {
  return (
    <div>
      {/* Hero Welcome Skeleton */}
      <div className={loadingStyles.hero}>
        <div className={loadingStyles.greeting}>
          <Skeleton height="32px" width="180px" />
          <Skeleton height="32px" width="140px" />
        </div>
        <Skeleton height="1em" width="320px" style={{ marginTop: "8px" }} />
      </div>

      <div className={styles.grid}>
        {/* Actions Section Skeleton */}
        <div className={styles.actionsSection}>
          <Skeleton height="12px" width="60px" style={{ marginBottom: "12px" }} />
          <div className={styles.buttonGrid}>
            {/* Primary Card */}
            <div className={`${loadingStyles.tile} ${styles.cardContainer}`}>
              <Skeleton height="1.1em" width="50%" style={{ marginBottom: "6px" }} />
              <Skeleton height="0.9em" width="80%" />
            </div>
            {/* Secondary Cards */}
            <div className={loadingStyles.tile}>
              <Skeleton height="1em" width="60%" style={{ marginBottom: "6px" }} />
              <Skeleton height="0.9em" width="75%" />
            </div>
            <div className={loadingStyles.tile}>
              <Skeleton height="1em" width="55%" style={{ marginBottom: "6px" }} />
              <Skeleton height="0.9em" width="70%" />
            </div>
          </div>
        </div>

        {/* Insights Section Skeleton */}
        <div className={styles.insightsSection}>
          <Skeleton height="12px" width="70px" style={{ marginBottom: "12px" }} />
          <div className={styles.statsGrid}>
            {/* Stat Cards */}
            {[1, 2, 3].map((i) => (
              <div key={i} className={loadingStyles.statCard}>
                <Skeleton height="12px" width="70%" style={{ marginBottom: "6px" }} />
                <Skeleton height="26px" width="50%" />
              </div>
            ))}
          </div>

          {/* Recent Sessions Skeleton */}
          <div className={loadingStyles.recentSessions}>
            <Skeleton height="12px" width="120px" style={{ marginBottom: "10px" }} />
            <div className={loadingStyles.sessionList}>
              {[1, 2, 3].map((i) => (
                <div key={i} className={loadingStyles.sessionItem}>
                  <div className={loadingStyles.sessionMain}>
                    <Skeleton height="14px" width="60%" />
                    <Skeleton height="12px" width="80px" />
                  </div>
                  <div className={loadingStyles.sessionMeta}>
                    <Skeleton height="12px" width="60px" />
                    <Skeleton height="12px" width="70px" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
