import { ButtonLink } from "@/components/ui/button-link";
import { Card3D, Card3DContent, Card3DTitle, Card3DDescription } from "@/components/ui/card-3d";
import { CardSpotlight } from "@/components/ui/card-spotlight";
import { HeroWelcome } from "@/components/dashboard/hero-welcome";
import { RecentSessions, type RecentSession } from "@/components/dashboard/recent-sessions";
import { StatCard } from "@/components/dashboard/stat-card";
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

export default async function DashboardPage() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [insightsData, profileResponse, recentSessionsResponse] = await Promise.all([
    serverGetInsights(),
    serverGetProfile(),
    serverGetRecentSessions(5),
  ]);

  const insights = normalizeInsights(insightsData);
  const insightsError = null;
  const hasSessions = insights.total_sessions > 0;
  const averageWpm =
    insights.total_seconds > 0 && insights.total_words > 0
      ? Math.round((insights.total_words / insights.total_seconds) * 60)
      : null;

  const recentSessions: RecentSession[] = recentSessionsResponse.sessions || [];

  // Calculate streak (simplified: consecutive days with sessions)
  const streakDays = calculateStreak(recentSessions);

  return (
    <div>
      <HeroWelcome
        userName={profileResponse.profile.full_name || null}
        streakDays={streakDays}
        totalSessions={insights.total_sessions}
      />

      <div className={styles.grid}>
        {/* Actions Section */}
        <div className={styles.actionsSection}>
          <div className={styles.sectionTitle}>Start</div>
          <div className={styles.buttonGrid}>
            <Card3D containerClassName={styles.cardContainer}>
              <Link href="/app/self-practice" className={`${styles.tile} ${styles.primaryTile}`}>
                <Card3DContent>
                  <Card3DTitle>Self Practice</Card3DTitle>
                  <Card3DDescription>
                    Start a solo session with real-time feedback.
                  </Card3DDescription>
                </Card3DContent>
              </Link>
            </Card3D>

            <CardSpotlight className={styles.tile}>
              <Link href="/app/drills" className={styles.tileLink}>
                <div className={styles.tileTitle}>Drills</div>
                <div className={styles.tileDesc}>Quick guided warmups.</div>
              </Link>
            </CardSpotlight>

            <CardSpotlight className={styles.tile}>
              <Link href="/app/profile" className={styles.tileLink}>
                <div className={styles.tileTitle}>Profile</div>
                <div className={styles.tileDesc}>Your info + coach notes.</div>
              </Link>
            </CardSpotlight>

            <CardSpotlight className={styles.tile}>
              <Link href="/app/improvements" className={styles.tileLink}>
                <div className={styles.tileTitle}>Improvements</div>
                <div className={styles.tileDesc}>AI-powered insights.</div>
              </Link>
            </CardSpotlight>
          </div>
        </div>

        {/* Insights Section */}
        <div className={styles.insightsSection}>
          <div className={styles.sectionTitle}>Insights</div>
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
          </div>

          {insightsError ? (
            <div className={styles.empty}>
              <div style={{ fontWeight: 750 }}>
                Insights aren&apos;t available yet.
              </div>
              <div style={{ marginTop: 6 }}>
                Run the Supabase migrations, then refresh.
              </div>
            </div>
          ) : !hasSessions ? (
            <div className={styles.empty}>
              <div style={{ fontWeight: 750 }}>
                No sessions yet—your first one can be short.
              </div>
              <ButtonLink href="/app/self-practice" size="lg" className={styles.emptyCta}>
                Start Self Practice
              </ButtonLink>
            </div>
          ) : (
            <RecentSessions sessions={recentSessions} />
          )}
        </div>
      </div>
    </div>
  );
}
