import { createSupabaseServerClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import type { UserProfile, CoachNote } from "@/lib/types/profile";
import { ProfileForm } from "./ProfileForm";
import { CoachNoteCard } from "./CoachNoteCard";
import styles from "./profile.module.css";

export default async function ProfilePage() {
  const supabase = createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Fetch profile
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  // Fetch coach notes with session info
  const { data: notes } = await supabase
    .from("llm_coach_notes")
    .select(`
      id,
      session_id,
      notes,
      created_at,
      practice_sessions (
        subject,
        title,
        duration_seconds
      )
    `)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(20);

  const userProfile: UserProfile = profile ?? {
    id: user.id,
    email: user.email ?? null,
    first_name: null,
    last_name: null,
    date_of_birth: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const coachNotes: CoachNote[] = (notes ?? []).map((n) => ({
    id: n.id,
    session_id: n.session_id,
    notes: n.notes,
    created_at: n.created_at,
    session_subject: (n.practice_sessions as { subject?: string } | null)?.subject ?? null,
    session_title: (n.practice_sessions as { title?: string } | null)?.title ?? null,
    session_duration: (n.practice_sessions as { duration_seconds?: number } | null)?.duration_seconds ?? null,
  }));

  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Profile</h1>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Your Information</h2>
        <div className={styles.card}>
          <ProfileForm profile={userProfile} />
        </div>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Coach Notes</h2>
        {coachNotes.length === 0 ? (
          <div className={styles.emptyState}>
            No coach notes yet. Complete a practice session with AI coaching enabled to get feedback.
          </div>
        ) : (
          <div className={styles.notesList}>
            {coachNotes.map((note) => (
              <CoachNoteCard key={note.id} note={note} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
