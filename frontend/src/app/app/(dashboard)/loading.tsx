import { Skeleton } from "@/components/ui/skeleton";
import styles from "../dashboard.module.css";
import loadingStyles from "../loading.module.css";

export default function DashboardLoading() {
  return (
    <div className={styles.page}>
      {/* Hero Welcome Skeleton */}
      <div className={loadingStyles.hero}>
        <div className={loadingStyles.greeting}>
          <Skeleton height="32px" width="220px" />
        </div>
        <Skeleton height="16px" width="340px" style={{ marginTop: "8px" }} />
      </div>

      {/* Practice Section */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Practice</h2>
        <div className="grid grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className={loadingStyles.tile} style={{ padding: "20px" }}>
              <Skeleton height="20px" width="50%" style={{ marginBottom: "8px" }} />
              <Skeleton height="14px" width="80%" style={{ marginBottom: "16px" }} />
              <Skeleton height="28px" width="80px" />
            </div>
          ))}
        </div>
      </section>

      {/* Insights Section */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Insights</h2>
        
        {/* Activity Chart + Practice Goal */}
        <div className={styles.insightsGrid}>
          {/* Activity Chart Card */}
          <div className={styles.chartCard}>
            <div className={styles.cardHeader}>
              <Skeleton height="18px" width="80px" />
              <Skeleton height="14px" width="80px" />
            </div>
            {/* Bar chart skeleton */}
            <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", height: "120px", gap: "8px" }}>
              {[40, 65, 30, 80, 50, 70, 45].map((height, i) => (
                <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" }}>
                  <Skeleton height={`${height}px`} width="100%" borderRadius="4px" />
                  <Skeleton height="12px" width="24px" />
                </div>
              ))}
            </div>
          </div>

          {/* Practice Goal Card */}
          <div className={loadingStyles.tile} style={{ padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px" }}>
              <Skeleton height="16px" width="80px" />
              <Skeleton height="20px" width="80px" borderRadius="9999px" />
            </div>
            <div style={{ marginBottom: "16px" }}>
              <Skeleton height="40px" width="60px" style={{ marginBottom: "4px" }} />
              <Skeleton height="14px" width="50px" />
            </div>
            <Skeleton height="8px" width="100%" borderRadius="4px" />
          </div>
        </div>

        {/* Stats Grid - 4 cards */}
        <div className={styles.statsGrid}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={loadingStyles.statCard}>
              <Skeleton height="12px" width="70%" style={{ marginBottom: "8px" }} />
              <Skeleton height="28px" width="50%" />
            </div>
          ))}
        </div>
      </section>

      {/* Recent Sessions Section */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Recent Sessions</h2>
          <Skeleton height="14px" width="50px" />
        </div>
        <div className={loadingStyles.sessionList}>
          {[1, 2, 3].map((i) => (
            <div key={i} className={loadingStyles.sessionItem}>
              <div className={loadingStyles.sessionMain}>
                <Skeleton height="14px" width="40%" />
                <Skeleton height="12px" width="60px" />
              </div>
              <div className={loadingStyles.sessionMeta}>
                <Skeleton height="12px" width="50px" />
                <Skeleton height="12px" width="50px" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
