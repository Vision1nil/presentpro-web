import { Skeleton } from "@/components/ui/skeleton";
import styles from "./app.module.css";

export default function AppLoading() {
  return (
    <div className={styles.main}>
      <div className="pp-container" style={{ display: "grid", gap: "16px" }}>
        <Skeleton height="30px" width="220px" />
        <div
          style={{
            display: "grid",
            gap: "12px",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          }}
        >
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              style={{
                border: "1px solid var(--pp-border)",
                borderRadius: "var(--pp-radius)",
                background: "var(--pp-surface)",
                padding: "16px",
                display: "grid",
                gap: "10px",
              }}
            >
              <Skeleton height="14px" width="50%" />
              <Skeleton height="12px" width="85%" />
              <Skeleton height="12px" width="65%" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
