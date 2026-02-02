import { Skeleton } from "@/components/ui/skeleton";
import styles from "./profile.module.css";
import loadingStyles from "./loading.module.css";

export default function ProfileLoading() {
  return (
    <div className={styles.wrap}>
      {/* Title */}
      <Skeleton height="40px" width="140px" />

      {/* Your Information Section */}
      <section className={styles.section}>
        <Skeleton height="22px" width="160px" style={{ marginBottom: "16px" }} />
        <div className={styles.card}>
          <div className={loadingStyles.form}>
            {/* Email Field (disabled) */}
            <div className={loadingStyles.field}>
              <Skeleton height="14px" width="50px" style={{ marginBottom: "4px" }} />
              <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
            </div>

            {/* Name Row */}
            <div className={loadingStyles.row}>
              <div className={loadingStyles.field}>
                <Skeleton height="14px" width="70px" style={{ marginBottom: "4px" }} />
                <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
              </div>
              <div className={loadingStyles.field}>
                <Skeleton height="14px" width="65px" style={{ marginBottom: "4px" }} />
                <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
              </div>
            </div>

            {/* Date of Birth Field */}
            <div className={loadingStyles.field}>
              <Skeleton height="14px" width="85px" style={{ marginBottom: "4px" }} />
              <Skeleton height="42px" width="200px" borderRadius="var(--pp-radius-sm)" />
              <Skeleton height="12px" width="240px" style={{ marginTop: "4px" }} />
            </div>

            {/* Save Button */}
            <Skeleton
              height="42px"
              width="120px"
              borderRadius="14px"
              style={{ marginTop: "4px" }}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
