"use client";

import { signOut } from "../actions";
import posthog from "posthog-js";
import styles from "./profile.module.css";

export function SignOutCard() {
  const handleSignOut = async (formData: FormData) => {
    // Reset PostHog to unlink future events from this user
    posthog.reset();
    // Then proceed with the server action
    await signOut();
  };

  return (
    <div className={styles.signOutCard}>
      <form action={handleSignOut} className={styles.signOutForm}>
        <button type="submit" className={styles.signOutBtn}>
          Sign Out
        </button>
      </form>
    </div>
  );
}
