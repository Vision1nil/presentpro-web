import styles from "./skeleton.module.css";

interface SkeletonProps {
  className?: string;
  width?: string;
  height?: string;
  borderRadius?: string;
  style?: React.CSSProperties;
}

export function Skeleton({ className, width, height, borderRadius, style }: SkeletonProps) {
  return (
    <div
      className={`${styles.skeleton} ${className || ""}`}
      style={{ width, height, borderRadius, ...style }}
    />
  );
}

interface SkeletonTextProps {
  lines?: number;
  className?: string;
  lastLineWidth?: string;
}

export function SkeletonText({ lines = 1, className, lastLineWidth = "70%" }: SkeletonTextProps) {
  return (
    <div className={`${styles.textContainer} ${className || ""}`}>
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton
          key={i}
          height="1em"
          width={i === lines - 1 && lines > 1 ? lastLineWidth : "100%"}
          style={{ marginBottom: i < lines - 1 ? "0.5em" : 0 }}
        />
      ))}
    </div>
  );
}

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={`${styles.card} ${className || ""}`}>
      <Skeleton height="1.25em" width="60%" style={{ marginBottom: "0.75em" }} />
      <SkeletonText lines={2} />
    </div>
  );
}
