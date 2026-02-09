import { createSupabaseServerClient } from "@/lib/supabase/server";
import { serverGetProfile } from "@/lib/services/serverApi";
import { redirect } from "next/navigation";
import type { UserProfile } from "@/lib/types/profile";
import { ProfileForm } from "./ProfileForm";
import { PreferencesCard } from "./PreferencesCard";
import { AccountSecurityCard } from "./AccountSecurityCard";
import { SignOutCard } from "./SignOutCard";
import { BillingCard } from "./BillingCard";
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
    <div className={styles.page}>
      {/* Page Header */}
      <div className={styles.header}>
        <h1 className={styles.title}>Profile</h1>
      </div>

      {/* Two Column Layout */}
      <div className={styles.layout}>
        {/* Left Column - Main Content */}
        <div className={styles.mainColumn}>
          {/* Personal Information */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Personal Information</h2>
            <div className={styles.card}>
              <ProfileForm profile={userProfile} />
            </div>
          </section>

          {/* Account Security */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Account Security</h2>
            <AccountSecurityCard email={userProfile.email} />
          </section>
        </div>

        {/* Right Column - Sidebar */}
        <div className={styles.sidebarColumn}>
          {/* Preferences */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Preferences</h2>
            <PreferencesCard 
              savePracticeVideos={userProfile.save_practice_videos ?? true} 
            />
          </section>

          {/* Billing */}
          <section className={`${styles.section} ${styles.billingSection}`}>
            <h2 className={styles.sectionTitle}>Subscription</h2>
            <BillingCard />
          </section>

          {/* Sign Out */}
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Session</h2>
            <SignOutCard />
          </section>
        </div>
      </div>
    </div>
  );
}
