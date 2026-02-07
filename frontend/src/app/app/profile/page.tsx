import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverGetProfile } from "@/lib/services/serverApi";
import { redirect } from "next/navigation";
import type { UserProfile } from "@/lib/types/profile";
import { ProfileForm } from "./ProfileForm";
import styles from "./profile.module.css";

export default async function ProfilePage() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  let profile: UserProfile | null = null;
  try {
    const profileResponse = await serverGetProfile();
    profile = profileResponse.profile as UserProfile;
  } catch {
    profile = null;
  }

  const userProfile: UserProfile = profile ?? {
    id: user.id,
    email: user.email ?? null,
    first_name: null,
    last_name: null,
    date_of_birth: null,
    save_practice_videos: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>Profile</h1>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Your Information</h2>
        <div className={styles.card}>
          <ProfileForm profile={userProfile} />
        </div>
      </section>
    </div>
  );
}
