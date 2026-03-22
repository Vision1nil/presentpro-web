"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Label, FieldError } from "@/components/ui/Input";
import { changePassword } from "./actions";
import styles from "./profile.module.css";

interface AccountSecurityCardProps {
  email: string | null;
  canChangePassword: boolean;
}

export function AccountSecurityCard({ email, canChangePassword }: AccountSecurityCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <>
      <div className={styles.securityCard}>
        <div className={styles.securityItem}>
          <div className={styles.securityInfo}>
            <p className={styles.securityLabel}>Password</p>
            <p className={styles.securityValue}>••••••••</p>
            {!canChangePassword && (
              <p className={styles.preferenceHint}>
                Google-authenticated accounts need password changes in Google account settings.
              </p>
            )}
          </div>
          {canChangePassword && (
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(true)}>
              Change
            </Button>
          )}
        </div>
      </div>

      {isModalOpen && canChangePassword && (
        <PasswordChangeModal 
          onClose={() => setIsModalOpen(false)} 
          email={email}
        />
      )}
    </>
  );
}

function PasswordChangeModal({ 
  onClose, 
  email 
}: { 
  onClose: () => void; 
  email: string | null;
}) {
  const [formState, setFormState] = useState<
    | { status: "idle" }
    | { status: "submitting" }
    | { status: "success" }
    | { status: "error"; message: string }
  >({ status: "idle" });

  async function handleSubmit(formData: FormData) {
    setFormState({ status: "submitting" });

    const currentPassword = String(formData.get("current_password") ?? "");
    const newPassword = String(formData.get("new_password") ?? "");
    const confirmPassword = String(formData.get("confirm_password") ?? "");

    if (newPassword !== confirmPassword) {
      setFormState({ status: "error", message: "New passwords do not match" });
      return;
    }

    // Client-side validation (must match server-side in actions.ts)
    if (newPassword.length < 8) {
      setFormState({ status: "error", message: "Password must be at least 8 characters" });
      return;
    }
    if (!/[0-9]/.test(newPassword)) {
      setFormState({ status: "error", message: "Password must contain at least one number" });
      return;
    }
    if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(newPassword)) {
      setFormState({ status: "error", message: "Password must contain at least one special character" });
      return;
    }

    try {
      const result = await changePassword(currentPassword, newPassword);
      if (result.error) {
        setFormState({ status: "error", message: result.error });
      } else {
        setFormState({ status: "success" });
        // Close modal after 2 seconds on success
        setTimeout(() => {
          onClose();
        }, 2000);
      }
    } catch {
      setFormState({ status: "error", message: "Failed to change password. Please try again." });
    }
  }

  // Close on overlay click
  function handleOverlayClick(e: React.MouseEvent) {
    if (e.target === e.currentTarget) {
      onClose();
    }
  }

  return (
    <div className={styles.modalOverlay} onClick={handleOverlayClick}>
      <div className={styles.modal}>
        {formState.status === "success" ? (
          <>
            <h3 className={styles.modalTitle}>Success</h3>
            <p className={styles.modalDescription}>
              Your password has been updated successfully.
            </p>
            <div className={styles.modalActions}>
              <button className={styles.confirmBtn} onClick={onClose}>
                Done
              </button>
            </div>
          </>
        ) : (
          <form action={handleSubmit}>
            <h3 className={styles.modalTitle}>Change Password</h3>
            <p className={styles.modalDescription}>
              {email ? `Updating password for ${email}` : "Enter your current and new password."}
            </p>

            <div className={styles.form} style={{ marginBottom: "20px" }}>
              <div className={styles.field}>
                <Label htmlFor="current_password">Current Password</Label>
                <Input
                  id="current_password"
                  name="current_password"
                  type="password"
                  required
                  autoFocus
                />
              </div>

              <div className={styles.field}>
                <Label htmlFor="new_password">New Password</Label>
                <Input
                  id="new_password"
                  name="new_password"
                  type="password"
                  required
                  minLength={8}
                />
              </div>

              <div className={styles.field}>
                <Label htmlFor="confirm_password">Confirm New Password</Label>
                <Input
                  id="confirm_password"
                  name="confirm_password"
                  type="password"
                  required
                  minLength={8}
                />
              </div>
            </div>

            {formState.status === "error" && (
              <FieldError>{formState.message}</FieldError>
            )}

            <div className={styles.modalActions}>
              <button 
                type="button" 
                className={styles.cancelBtn} 
                onClick={onClose}
                disabled={formState.status === "submitting"}
              >
                Cancel
              </button>
              <button 
                type="submit" 
                className={styles.confirmBtn}
                disabled={formState.status === "submitting"}
              >
                {formState.status === "submitting" ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
