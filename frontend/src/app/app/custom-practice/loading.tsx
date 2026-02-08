import { Skeleton } from "@/components/ui/skeleton";
import styles from "./custom-practice.module.css";

export default function CustomPracticeLoading() {
  return (
    <div className={styles.container}>
      {/* Header */}
      <header className={styles.header}>
        <Skeleton height="40px" width="320px" style={{ margin: "0 auto" }} />
        <Skeleton height="18px" width="280px" style={{ margin: "12px auto 0" }} />
      </header>

      {/* Category Cards */}
      <div className={styles.grid}>
        {[1, 2, 3].map((i) => (
          <div key={i} className={styles.cardWrapper} style={{ padding: "8px" }}>
            <div 
              className={styles.card}
              style={{ 
                cursor: "default",
                background: "var(--pp-surface)",
              }}
            >
              <div className={styles.cardContent} style={{ flex: 1 }}>
                <Skeleton height="22px" width="140px" style={{ marginBottom: "6px" }} />
                <Skeleton height="14px" width="100%" />
              </div>
              <Skeleton height="20px" width="20px" style={{ flexShrink: 0 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
