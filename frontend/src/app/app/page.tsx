import { ButtonLink } from "@/components/ui/button-link";
import { HeroWelcome } from "@/components/dashboard/hero-welcome";
import { RecentSessions, type RecentSession } from "@/components/dashboard/recent-sessions";
import { StatCard } from "@/components/dashboard/stat-card";
import { ActivityChart } from "@/components/dashboard/activity-chart";
import { PracticeGoal } from "@/components/dashboard/practice-goal";
import { formatDuration } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverGetInsights, serverGetProfile, serverGetRecentSessions } from "@/lib/services/serverApi";
import Link from "next/link";
import { redirect } from "next/navigation";
import styles from "./dashboard.module.css";

export const dynamic = "force-dynamic";

type PracticeInsights = {
  total_sessions: number;
  total_seconds: number;
  last_practiced_at: string | null;
  total_words: number;
  total_filler_words: number;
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

function calculateStreak(sessions: RecentSession[]): number {
  if (sessions.length === 0) return 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  let checkDate = new Date(today);

  const sessionDates = new Set(
    sessions.map((s) => {
      const d = new Date(s.created_at);
      d.setHours(0, 0, 0, 0);
      return d.getTime();
    })
  );

  // Check if practiced today or yesterday to start streak
  if (!sessionDates.has(today.getTime())) {
    checkDate.setDate(checkDate.getDate() - 1);
    if (!sessionDates.has(checkDate.getTime())) {
      return 0;
    }
  }

  // Count consecutive days
  while (sessionDates.has(checkDate.getTime())) {
    streak++;
    checkDate.setDate(checkDate.getDate() - 1);
  }

  return streak;
}

// Generate last 7 days of activity data
function generateActivityData(sessions: RecentSession[]) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const data = [];
  const today = new Date();
  
  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    date.setHours(0, 0, 0, 0);
    
    const dayName = i === 0 ? "Today" : days[date.getDay()];
    const count = sessions.filter(s => {
      const sDate = new Date(s.created_at);
      sDate.setHours(0, 0, 0, 0);
      return sDate.getTime() === date.getTime();
    }).length;
    
    data.push({ day: dayName, value: count });
  }
  
  return data;
}

// Count sessions in current week
function getWeeklySessionCount(sessions: RecentSession[]): number {
  const today = new Date();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());
  weekStart.setHours(0, 0, 0, 0);
  
  return sessions.filter(s => {
    const sDate = new Date(s.created_at);
    return sDate >= weekStart;
  }).length;
}

const topActionCards = [
  {
    id: "custom-practice",
    title: "Custom Practice",
    description: "Practice with your own prompts and scenarios.",
    mark: "CP",
    href: "/app/custom-practice",
    primary: true,
  },
  {
    id: "drills",
    title: "Drills",
    description: "Structured scenarios for DECA and interviews.",
    mark: "DR",
    href: "/app/drills",
    primary: false,
  },
  {
    id: "improvements",
    title: "Improvements",
    description: "AI-powered feedback and coaching insights.",
    mark: "IM",
    href: "/app/improvements",
    primary: false,
  },
];

const bottomActionCards = [
  {
    id: "history",
    title: "History",
    description: "Review past sessions and track progress.",
    mark: "HI",
    href: "/app/history",
    primary: false,
  },
  {
    id: "profile",
    title: "Profile",
    description: "Manage settings and view coach notes.",
    mark: "PR",
    href: "/app/profile",
    primary: false,
  },
];

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [insightsData, profileResponse, recentSessionsResponse] = await Promise.all([
    serverGetInsights(),
    serverGetProfile(),
    serverGetRecentSessions(10),
  ]);

  const insights = normalizeInsights(insightsData);
  const hasSessions = insights.total_sessions > 0;
  const averageWpm =
    insights.total_seconds > 0 && insights.total_words > 0
      ? Math.round((insights.total_words / insights.total_seconds) * 60)
      : null;

  const recentSessions: RecentSession[] = recentSessionsResponse.sessions || [];
  const streakDays = calculateStreak(recentSessions);
  const activityData = generateActivityData(recentSessions);
  const weeklyCount = getWeeklySessionCount(recentSessions);

  return (
    <div className={styles.page}>
      <HeroWelcome
        userName={profileResponse.profile.full_name || null}
        streakDays={streakDays}
        totalSessions={insights.total_sessions}
      />

      {/* Action Cards */}
      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Practice</h2>
        <div className={styles.actionGrid}>
          {[...topActionCards, ...bottomActionCards].map((card) => (
            <Link
              key={card.id}
              href={card.href}
              className={`${styles.actionCard} ${card.primary ? styles.actionCardPrimary : ""}`}
            >
              <div className={`${styles.actionMark} ${card.primary ? styles.actionMarkPrimary : ""}`}>
                {card.mark}
              </div>
              <div className={styles.actionContent}>
                <h3 className={styles.actionTitle}>{card.title}</h3>
                <p className={styles.actionDesc}>{card.description}</p>
              </div>
            </Link>
          ))}
        </div>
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
          <Link href="/app/history" className={styles.viewAll}>
            View all
          </Link>
        </div>
        
        {!hasSessions ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>No sessions yet</p>
            <p className={styles.emptyText}>Your first practice session is waiting. Start with Custom Practice or try a Drill.</p>
            <ButtonLink href="/app/custom-practice" className={styles.emptyCta}>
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
