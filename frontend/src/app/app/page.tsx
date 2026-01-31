import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { formatDuration } from "@/lib/format";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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

function normalizeInsights(data: unknown): PracticeInsights {
  const row = Array.isArray(data) ? data[0] : data;
  const obj = (row ?? {}) as Partial<PracticeInsights>;
  return {
    total_sessions: Number(obj.total_sessions ?? 0),
    total_seconds: Number(obj.total_seconds ?? 0),
    last_practiced_at:
      typeof obj.last_practiced_at === "string" ? obj.last_practiced_at : null,
    total_words: Number(obj.total_words ?? 0),
    total_filler_words: Number(obj.total_filler_words ?? 0),
  };
}

async function computeInsightsFallback(
  supabase: ReturnType<typeof createSupabaseServerClient>,
  userId: string
): Promise<{ insights: PracticeInsights; error: string | null }> {
  const { count, error: countError } = await supabase
    .from("practice_sessions")
    .select("*", { count: "exact", head: true })
    .eq("user_id", userId);

  if (countError) return { insights: normalizeInsights(null), error: countError.message };

  const totalSessions = count ?? 0;

  const { data: lastRow, error: lastError } = await supabase
    .from("practice_sessions")
    .select("created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1);

  if (lastError) return { insights: normalizeInsights(null), error: lastError.message };

  const lastPracticedAt =
    lastRow && lastRow.length > 0 ? (lastRow[0]?.created_at as string | null) : null;

  let totalSeconds = 0;
  let totalWords = 0;
  let totalFillerWords = 0;
  const pageSize = 1000;
  const hardCap = 20000;

  for (let from = 0; from <= hardCap; from += pageSize) {
    const { data, error } = await supabase
      .from("practice_sessions")
      .select("duration_seconds, word_count, filler_word_count")
      .eq("user_id", userId)
      .range(from, from + pageSize - 1);

    if (error) return { insights: normalizeInsights(null), error: error.message };
    if (!data || data.length === 0) break;

    totalSeconds += data.reduce(
      (sum, row) => sum + Number((row as { duration_seconds: number | null }).duration_seconds ?? 0),
      0
    );
    totalWords += data.reduce(
      (sum, row) => sum + Number((row as { word_count: number | null }).word_count ?? 0),
      0
    );
    totalFillerWords += data.reduce(
      (sum, row) => sum + Number((row as { filler_word_count: number | null }).filler_word_count ?? 0),
      0
    );

    if (data.length < pageSize) break;
  }

  return {
    insights: {
      total_sessions: totalSessions,
      total_seconds: totalSeconds,
      last_practiced_at: lastPracticedAt,
      total_words: totalWords,
      total_filler_words: totalFillerWords,
    },
    error: null
  };
}

export default async function DashboardPage() {
  const supabase = createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const rpc = await supabase.rpc("get_practice_insights");
  const fallback = rpc.error ? await computeInsightsFallback(supabase, user.id) : null;
  const insights = rpc.error ? fallback!.insights : normalizeInsights(rpc.data);
  const insightsError = rpc.error ? fallback!.error : null;
  const hasSessions = insights.total_sessions > 0;
  const averageWpm =
    insights.total_seconds > 0 && insights.total_words > 0
      ? Math.round((insights.total_words / insights.total_seconds) * 60)
      : null;

  return (
    <div>
      <div className={styles.header}>
        <h1 className={styles.title}>Dashboard</h1>
        <p className={styles.subtitle}>
          Keep practice simple. Track consistency now. Add real-time coaching later—on-device by default.
        </p>
      </div>

      <div className={styles.grid}>
        <Card className={styles.actionsCard}>
          <div className={styles.actionsTitle}>Start</div>
          <div className={styles.buttonGrid}>
            <Link
              href="/app/self-practice"
              className={`${styles.tile} ${styles.primaryTile}`}
            >
              <div className={styles.tileTitle}>Self Practice</div>
              <div className={styles.tileDesc}>
                Start a solo session (placeholder in Phase 1).
              </div>
            </Link>
            <Link href="/app/drills" className={styles.tile}>
              <div className={styles.tileTitle}>Drills</div>
              <div className={styles.tileDesc}>
                Quick guided warmups (placeholder).
              </div>
            </Link>
            <Link href="/app/history" className={styles.tile}>
              <div className={styles.tileTitle}>Practice History</div>
              <div className={styles.tileDesc}>
                See your recent sessions (placeholder).
              </div>
            </Link>
            <Link href="/app/settings" className={styles.tile}>
              <div className={styles.tileTitle}>Settings</div>
              <div className={styles.tileDesc}>
                Account + privacy controls (placeholder).
              </div>
            </Link>
          </div>
        </Card>

        <Card className={styles.insightsCard}>
          <div className={styles.insightsTitle}>Insights</div>
          <div className={styles.insightsGrid}>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>Total sessions</div>
              <div className={styles.metricValue}>{insights.total_sessions}</div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>Total practice time</div>
              <div className={styles.metricValue}>
                {formatDuration(insights.total_seconds)}
              </div>
            </div>
            <div className={styles.metric}>
              <div className={styles.metricLabel}>Avg WPM</div>
              <div className={styles.metricValue}>{averageWpm ?? "—"}</div>
            </div>
          </div>

          {insightsError ? (
            <div className={styles.empty}>
              <div style={{ fontWeight: 750 }}>
                Insights aren’t available yet.
              </div>
              <div style={{ marginTop: 6 }}>
                Run the Supabase migrations in <code>backend/supabase/migrations</code>, then refresh.
              </div>
              <div style={{ marginTop: 10, fontWeight: 700 }}>
                For practice stats, make sure these exist in your Supabase project:
                <ul style={{ marginTop: 8, paddingLeft: 18 }}>
                  <li>
                    <code>practice_sessions</code> table + RLS policies
                  </li>
                  <li>
                    <code>get_practice_insights()</code> RPC
                  </li>
                </ul>
              </div>
              <div style={{ marginTop: 8, color: "rgba(13,13,13,0.62)" }}>
                Error: {insightsError}
              </div>
            </div>
          ) : !hasSessions ? (
            <div className={styles.empty}>
              <div style={{ fontWeight: 750 }}>
                No sessions yet—your first one can be short.
              </div>
              <div style={{ marginTop: 6 }}>
                Start a Self Practice run and we’ll track totals here.
              </div>
              <div className={styles.emptyCta}>
                <ButtonLink href="/app/self-practice" size="lg">
                  Start Self Practice
                </ButtonLink>
              </div>
            </div>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
