import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import styles from "./history.module.css";
import loadingStyles from "./loading.module.css";

export function HistorySkeleton() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <Skeleton height="1.75rem" width="220px" style={{ marginBottom: "0.5rem" }} />
        <Skeleton height="0.9375rem" width="380px" />
      </header>

      <div className={styles.toolbar}>
        <div className={styles.searchWrapper}>
          <div className={loadingStyles.searchInput}>
            <Skeleton height="100%" width="100%" borderRadius="var(--pp-radius-sm)" />
          </div>
        </div>
        <div className={styles.filterTabs}>
          {["All", "DECA", "Interview", "Presentation", "Speaking"].map((_, i) => (
            <Skeleton
              key={i}
              height="36px"
              width={i === 0 ? "50px" : i === 3 ? "95px" : "75px"}
              borderRadius="999px"
            />
          ))}
        </div>
      </div>

      <div className={styles.resultsInfo}>
        <Skeleton height="0.8125rem" width="140px" />
      </div>

      <div className={styles.list}>
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={loadingStyles.card}>
            <div className={loadingStyles.cardHeader}>
              <Skeleton height="1rem" width="55%" />
              <Skeleton height="22px" width="80px" borderRadius="999px" />
            </div>
            <div className={loadingStyles.cardMeta}>
              <Skeleton height="0.8125rem" width="70px" />
              <Skeleton height="0.8125rem" width="50px" />
              <Skeleton height="0.8125rem" width="90px" />
              <Skeleton height="0.8125rem" width="75px" />
            </div>
            <div className={loadingStyles.cardSnippet}>
              <SkeletonText lines={2} lastLineWidth="85%" />
            </div>
            <div className={loadingStyles.cardFooter}>
              <Skeleton height="0.75rem" width="110px" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
