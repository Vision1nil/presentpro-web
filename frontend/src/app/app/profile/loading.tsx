import { Skeleton } from "@/components/ui/skeleton";
import styles from "./profile.module.css";

export default function ProfileLoading() {
  return (
    <div className={styles.page}>
      {/* Page Header */}
      <div className={styles.header}>
        <Skeleton height="36px" width="120px" />
      </div>

      {/* Two Column Layout */}
      <div className={styles.layout}>
        {/* Left Column */}
        <div className={styles.mainColumn}>
          {/* Personal Information */}
          <section className={styles.section}>
            <Skeleton height="12px" width="140px" />
            <div className={styles.card}>
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                {/* Email Field */}
                <div>
                  <Skeleton height="13px" width="50px" style={{ marginBottom: "6px" }} />
                  <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
                  <Skeleton height="12px" width="120px" style={{ marginTop: "4px" }} />
                </div>

                {/* Name Row */}
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div>
                    <Skeleton height="13px" width="70px" style={{ marginBottom: "6px" }} />
                    <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
                  </div>
                  <div>
                    <Skeleton height="13px" width="65px" style={{ marginBottom: "6px" }} />
                    <Skeleton height="42px" width="100%" borderRadius="var(--pp-radius-sm)" />
                  </div>
                </div>

                {/* Date of Birth */}
                <div>
                  <Skeleton height="13px" width="85px" style={{ marginBottom: "6px" }} />
                  <Skeleton height="42px" width="200px" borderRadius="var(--pp-radius-sm)" />
                </div>

                {/* Save Button */}
                <Skeleton height="38px" width="120px" borderRadius="var(--pp-radius)" />
              </div>
            </div>
          </section>

          {/* Account Security */}
          <section className={styles.section}>
            <Skeleton height="12px" width="120px" />
            <div className={styles.securityCard}>
              <div className={styles.securityItem}>
                <div>
                  <Skeleton height="14px" width="70px" style={{ marginBottom: "2px" }} />
                  <Skeleton height="13px" width="60px" />
                </div>
                <Skeleton height="32px" width="80px" borderRadius="var(--pp-radius)" />
              </div>
            </div>
          </section>
        </div>

        {/* Right Column */}
        <div className={styles.sidebarColumn}>
          {/* Preferences */}
          <section className={styles.section}>
            <Skeleton height="12px" width="90px" />
            <div className={styles.preferencesCard}>
              <div className={styles.preferenceItem}>
                <div style={{ flex: 1 }}>
                  <Skeleton height="14px" width="140px" style={{ marginBottom: "4px" }} />
                  <Skeleton height="13px" width="100%" />
                </div>
                <Skeleton height="24px" width="44px" borderRadius="9999px" />
              </div>
            </div>
          </section>

          {/* Sign Out */}
          <section className={styles.section}>
            <Skeleton height="12px" width="50px" />
            <div className={styles.signOutCard}>
              <Skeleton height="38px" width="100%" borderRadius="var(--pp-radius)" />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
