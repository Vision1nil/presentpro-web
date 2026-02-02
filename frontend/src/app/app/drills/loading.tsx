import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import styles from "./drills.module.css";
import loadingStyles from "./loading.module.css";

export default function DrillsLoading() {
  return (
    <div className={styles.container}>
      {/* Back Link */}
      <Skeleton height="14px" width="140px" style={{ marginBottom: "24px" }} />

      {/* Header */}
      <header className={styles.header}>
        <Skeleton height="32px" width="80px" borderRadius="999px" style={{ marginBottom: "16px" }} />
        <Skeleton height="36px" width="280px" style={{ marginBottom: "12px" }} />
        <Skeleton height="15px" width="360px" />
      </header>

      {/* Drill Cards Grid */}
      <div className={styles.grid}>
        {[1, 2, 3].map((i) => (
          <div key={i} className={styles.cardWrapper}>
            <div className={loadingStyles.card}>
              {/* Icon Area */}
              <div className={loadingStyles.iconArea}>
                <Skeleton height="100%" width="100%" borderRadius="14px" />
              </div>

              {/* Card Content */}
              <div className={loadingStyles.cardContent}>
                <Skeleton height="18px" width="65%" style={{ marginBottom: "4px" }} />
                <Skeleton height="14px" width="90%" style={{ marginBottom: "8px" }} />
                <Skeleton height="24px" width="100px" borderRadius="999px" />
              </div>

              {/* Arrow */}
              <Skeleton height="24px" width="24px" borderRadius="4px" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
