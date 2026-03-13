"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/Input";
import { updateProfile } from "./profile/actions";
import styles from "./app.module.css";

interface ProfileCompletionModalProps {
  firstName: string | null;
  lastName: string | null;
  dateOfBirth: string | null;
}

export function ProfileCompletionModal({
  firstName,
  lastName,
  dateOfBirth,
}: ProfileCompletionModalProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (formData: FormData) => {
    setError(null);

    startTransition(async () => {
      const result = await updateProfile(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className={styles.profileCompletionOverlay} role="dialog" aria-modal="true" aria-label="Complete your profile">
      <div className={styles.profileCompletionModal}>
        <p className={styles.profileCompletionEyebrow}>Complete account setup</p>
        <h2 className={styles.profileCompletionTitle}>Before you can start, we need a few final details.</h2>
        <p className={styles.profileCompletionText}>
          Add your name and date of birth to unlock the paid practice flow.
        </p>

        <form action={handleSubmit} className={styles.profileCompletionForm}>
          <div className={styles.profileCompletionRow}>
            <div>
              <Label htmlFor="profile-completion-first-name">First Name</Label>
              <Input
                id="profile-completion-first-name"
                name="first_name"
                defaultValue={firstName ?? ""}
                placeholder="First name"
                required
              />
            </div>
            <div>
              <Label htmlFor="profile-completion-last-name">Last Name</Label>
              <Input
                id="profile-completion-last-name"
                name="last_name"
                defaultValue={lastName ?? ""}
                placeholder="Last name"
                required
              />
            </div>
          </div>

          <div>
            <Label htmlFor="profile-completion-dob">Date of Birth</Label>
            <Input
              id="profile-completion-dob"
              name="date_of_birth"
              type="date"
              defaultValue={dateOfBirth ?? ""}
              required
            />
          </div>

          {error ? <FieldError>{error}</FieldError> : null}

          <Button type="submit" size="lg" disabled={isPending}>
            {isPending ? "Saving..." : "Continue"}
          </Button>
        </form>
      </div>
    </div>
  );
}
