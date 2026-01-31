"use client";

import { Input, Label, FieldError } from "@/components/ui/Input";
import type { UserProfile } from "@/lib/types/profile";
import { useState, useTransition } from "react";
import { updateProfile } from "./actions";
import styles from "./profile.module.css";

interface ProfileFormProps {
  profile: UserProfile;
}

export function ProfileForm({ profile }: ProfileFormProps) {
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<{ error?: string; success?: boolean } | null>(null);

  function handleSubmit(formData: FormData) {
    startTransition(async () => {
      const result = await updateProfile(formData);
      setState(result);
    });
  }

  return (
    <form action={handleSubmit} className={styles.form}>
      <div className={styles.field}>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          value={profile.email ?? ""}
          disabled
          className={styles.disabledInput}
        />
        <p className={styles.hint}>Email cannot be changed</p>
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <Label htmlFor="first_name">First Name</Label>
          <Input
            id="first_name"
            name="first_name"
            type="text"
            defaultValue={profile.first_name ?? ""}
            placeholder="Enter first name"
          />
        </div>

        <div className={styles.field}>
          <Label htmlFor="last_name">Last Name</Label>
          <Input
            id="last_name"
            name="last_name"
            type="text"
            defaultValue={profile.last_name ?? ""}
            placeholder="Enter last name"
          />
        </div>
      </div>

      <div className={styles.field}>
        <Label htmlFor="date_of_birth">Date of Birth</Label>
        <Input
          id="date_of_birth"
          name="date_of_birth"
          type="date"
          defaultValue={profile.date_of_birth ?? ""}
        />
      </div>

      {state?.error && <FieldError>{state.error}</FieldError>}
      {state?.success && <p className={styles.success}>Profile updated</p>}

      <button type="submit" className={styles.saveBtn} disabled={isPending}>
        {isPending ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
