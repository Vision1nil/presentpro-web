import { ButtonLink } from "@/components/ui/button-link";
import { HeroWelcome } from "@/components/dashboard/hero-welcome";
import { RecentSessions, type RecentSession } from "@/components/dashboard/recent-sessions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ActivityChart } from "@/components/dashboard/activity-chart";
import { PracticeGoal } from "@/components/dashboard/practice-goal";
import { SkewActionCards } from "@/components/dashboard/skew-action-cards";
import { formatDuration } from "@/lib/format";
import { serverGetActivityInsights, serverGetInsights, serverGetProfile, serverGetRecentSessions } from "@/lib/services/serverApi";
import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "../dashboard.module.css";

export const dynamic = "force-dynamic";

type PracticeInsights = {
  total_sessions: number;
  total_seconds: number;
  last_practiced_at: string | null;
  total_words: number;
  total_filler_words: number;
};

type ActivityBucket = {
  date: string;
  sessions: number;
};

function normalizeInsights(data: {
  totalSessions: number;
  totalSeconds: number;
  lastPracticedAt: string | null;
  totalWords: number;
  totalFillerWords: number;
}): PracticeInsights {
  const obj = (data ?? {}) as Partial<{
    totalSessions: number;
    totalSeconds: number;
    lastPracticedAt: string | null;
    totalWords: number;
    totalFillerWords: number;
  }>;
  return {
    total_sessions: Number(obj.totalSessions ?? 0),
    total_seconds: Number(obj.totalSeconds ?? 0),
    last_practiced_at:
      typeof obj.lastPracticedAt === "string" ? obj.lastPracticedAt : null,
    total_words: Number(obj.totalWords ?? 0),
    total_filler_words: Number(obj.totalFillerWords ?? 0),
  };
}

function mapActivityData(activity: ActivityBucket[]) {
  // Get today's date in local timezone
  const now = new Date();
  const todayKey = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString().slice(0, 10);

  return activity.map((item) => {
    // Parse the date as local midnight, then format using local timezone
    const date = new Date(`${item.date}T00:00:00`);
    const day =
      item.date === todayKey
        ? "Today"
        : date.toLocaleDateString("en-US", {
            weekday: "short",
          });

    return {
      day,
      value: item.sessions,
      fullDate: date.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
      }),
    };
  });
}




export default async function DashboardPage() {
  // Get user's timezone offset in minutes (positive for behind UTC, negative for ahead)
  const timezoneOffset = new Date().getTimezoneOffset();

  let insightsData;
  let profileResponse;
  let recentSessionsResponse;
  let activityResponse;

  try {
    [insightsData, profileResponse, recentSessionsResponse, activityResponse] = await Promise.all([
      serverGetInsights(),
      serverGetProfile(),
      serverGetRecentSessions(10),
      serverGetActivityInsights(7, timezoneOffset),
    ]);
  } catch (error) {
    if (error instanceof Error && error.message.includes("Active subscription required")) {
      redirect("/app/profile");
    }
    if (error instanceof Error && (error.message.includes("Unauthorized") || error.message.includes("Invalid token"))) {
      redirect("/login?next=/app");
    }

    throw error;
  }

  const insights = normalizeInsights(insightsData);
  const hasSessions = insights.total_sessions > 0;
  const averageWpm =
    insights.total_seconds > 0 && insights.total_words > 0
      ? Math.round((insights.total_words / insights.total_seconds) * 60)
      : null;

  const recentSessions: RecentSession[] = recentSessionsResponse.sessions || [];
  const activityData = mapActivityData(activityResponse.activity ?? []);
  const weeklyCount = activityResponse.weeklySessions ?? 0;
  const streakDays = activityResponse.streakDays ?? 0;
  const firstName =
    profileResponse.profile.first_name?.trim() ||
    profileResponse.profile.full_name?.trim().split(/\s+/)[0] ||
    null;

  return (
    <div className={styles.page}>
      <HeroWelcome
        firstName={firstName}
        totalSessions={insights.total_sessions}
      />

      {/* Action Cards */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Practice</h2>
        <SkewActionCards />
      </section>

      {/* Stats and Activity */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Insights</h2>
        
        <div className={styles.insightsGrid}>
          {/* Activity Chart Card */}
          <div className={styles.chartCard}>
            <div className={styles.cardHeader}>
              <h3 className={styles.cardTitle}>Activity</h3>
              <span className={styles.cardSubtitle}>Last 7 days</span>
            </div>
            <ActivityChart data={activityData} maxValue={Math.max(...activityData.map(d => d.value), 3)} />
          </div>

          {/* Practice Goal Card */}
          <PracticeGoal 
            current={weeklyCount} 
            target={10} 
            weekLabel="This week" 
            streakDays={streakDays}
          />
        </div>

        {/* Stats Row */}
        <div className={styles.statsGrid}>
          <StatCard
            label="Total Sessions"
            value={insights.total_sessions}
            highlight={insights.total_sessions > 0}
          />
          <StatCard
            label="Practice Time"
            value={formatDuration(insights.total_seconds)}
            animate={false}
          />
          <StatCard
            label="Avg WPM"
            value={averageWpm ?? "—"}
            animate={typeof averageWpm === "number"}
          />
          <StatCard
            label="Total Words"
            value={insights.total_words.toLocaleString()}
            animate={false}
          />
        </div>
      </section>

      {/* Recent Sessions */}
      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>Recent Sessions</h2>
          <Link href="/app/history" prefetch={false} className={styles.viewAll}>
            View all
          </Link>
        </div>
        
        {!hasSessions ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No sessions yet</p>
            <p className={styles.emptyText}>Your first practice session is waiting. Start with Custom Practice or try a Drill.</p>
            <ButtonLink href="/app/custom-practice" prefetch={false} className={styles.emptyCta}>
              Start Custom Practice
            </ButtonLink>
          </div>
        ) : (
          <RecentSessions sessions={recentSessions.slice(0, 5)} />
        )}
      </section>
    </div>
  );
}
