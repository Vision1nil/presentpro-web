"use client";

import { Input, Label, FieldError } from "@/components/ui/Input";
import type { UserProfile } from "@/lib/types/profile";
import { useState, useRef, useEffect } from "react";
import { updateProfile } from "./actions";
import posthog from "posthog-js";
import styles from "./profile.module.css";

interface ProfileFormProps {
  profile: UserProfile;
}

type FormState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved" }
  | { status: "error"; message: string };

export function ProfileForm({ profile }: ProfileFormProps) {
  const [formState, setFormState] = useState<FormState>({ status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);
  const successTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Clean up timeout on unmount
  useEffect(() => {
    return () => {
      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current);
      }
    };
  }, []);

  async function handleSubmit(formData: FormData) {
    // Clear any existing success timeout
    if (successTimeoutRef.current) {
      clearTimeout(successTimeoutRef.current);
    }

    // Optimistically show saving state (fast feedback)
    setFormState({ status: "saving" });

    try {
      const result = await updateProfile(formData);

      if (result.error) {
        setFormState({ status: "error", message: result.error });
      } else {
        // Show success state
        setFormState({ status: "saved" });

        // Track profile updated event
        posthog.capture("profile_updated", {
          has_first_name: !!formData.get("first_name"),
          has_last_name: !!formData.get("last_name"),
          has_date_of_birth: !!formData.get("date_of_birth"),
        });

        // Auto-hide success message after 3 seconds
        successTimeoutRef.current = setTimeout(() => {
          setFormState({ status: "idle" });
        }, 3000);
      }
    } catch (err) {
      posthog.captureException(err);
      setFormState({ status: "error", message: "Failed to save profile. Please try again." });
    }
  }

  return (
    <form ref={formRef} action={handleSubmit} className={styles.form}>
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

      {formState.status === "error" && <FieldError>{formState.message}</FieldError>}
      {formState.status === "saved" && <p className={styles.success}>Profile updated successfully</p>}

      <button
        type="submit"
        className={styles.saveBtn}
        disabled={formState.status === "saving"}
      >
        {formState.status === "saving" ? "Saving..." : "Save Changes"}
      </button>
    </form>
  );
}
