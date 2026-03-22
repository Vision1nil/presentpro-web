"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/Input";
import { requestPasswordReset } from "./actions";
import styles from "./forgot-password.module.css";

export function ForgotPasswordClient() {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();

    if (!email || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }

    startTransition(async () => {
      const result = await requestPasswordReset(email);
      if (result.error) {
        setError(result.error);
        return;
      }
      setSubmitted(true);
    });
  };

  if (submitted) {
    return (
      <div className={styles.content}>
        <p className={styles.description}>
          If an account exists with that email, you&apos;ll receive a password
          reset link shortly. Check your inbox.
        </p>
        <div className={styles.actions}>
          <Link href="/login" className={styles.link}>
            Return to sign in
          </Link>
          <Link href="/demo/auth" className={styles.link}>
            Return to demo sign up
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <p className={styles.description}>
        Enter the email address associated with your account and we&apos;ll send
        you a link to reset your password.
      </p>

      {error ? <p className={styles.error}>{error}</p> : null}

      <div className={styles.row}>
        <Label htmlFor="forgot-email">Email</Label>
        <Input
          id="forgot-email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
        />
      </div>

      <div className={styles.actions}>
        <Button type="submit" size="lg" disabled={isPending}>
          {isPending ? "Sending..." : "Send reset link"}
        </Button>
        <Link href="/login" className={styles.link}>
          Back to sign in
        </Link>
      </div>
    </form>
  );
}
