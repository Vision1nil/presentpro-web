"use client";

import { signOut } from "../actions";
import styles from "./profile.module.css";

export function SignOutCard() {
  return (
    <div className={styles.signOutCard}>
      <form action={signOut} className={styles.signOutForm}>
        <button type="submit" className={styles.signOutBtn}>
          Sign Out
        </button>
      </form>
    </div>
  );
}
