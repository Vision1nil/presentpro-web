"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { updatePassword } from "./actions";
import styles from "./reset-password.module.css";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_HINT = "Password must include uppercase, lowercase, and a number.";

export function ResetPasswordClient() {
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "expired_link"
      ? "This reset link has expired. Please request a new one."
      : null,
  );

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError(PASSWORD_HINT);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await updatePassword(password, confirmPassword);
        if (result?.error) {
          setError(result.error);
        }
      } catch (err) {
        if (isNextRedirectError(err)) throw err;
        setError("Unable to update password. Please try again.");
      }
    });
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <p className={styles.description}>
        Choose a new password for your account.
      </p>

      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.row}>
        <Label htmlFor="reset-password">New password</Label>
        <PasswordInput
          id="reset-password"
          name="password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          required
        />
        <p className={styles.muted}>{PASSWORD_HINT}</p>
      </div>

      <div className={styles.row}>
        <Label htmlFor="reset-confirm-password">Confirm password</Label>
        <PasswordInput
          id="reset-confirm-password"
          name="confirmPassword"
          autoComplete="new-password"
          placeholder="Re-enter password"
          required
        />
      </div>

      <div className={styles.actions}>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? "Updating..." : "Update password"}
        </Button>
        <Link href="/login" className={styles.link}>
          Back to sign in
        </Link>
      </div>
    </form>
  );
}
