export const PENDING_PAID_EMAIL_STORAGE_KEY = "presentpro_paid_pending_email_v1";

const MAX_AGE_MS = 60 * 60 * 1000; // 1 hour

export type PendingPaidEmailState = {
  email: string;
  savedAt: number;
};

export function savePendingPaidEmail(email: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    PENDING_PAID_EMAIL_STORAGE_KEY,
    JSON.stringify({ email, savedAt: Date.now() }),
  );
}

export function readPendingPaidEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_PAID_EMAIL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed.email !== "string" || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt > MAX_AGE_MS) return null;
    return parsed.email;
  } catch {
    return null;
  }
}

export function clearPendingPaidEmail(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PENDING_PAID_EMAIL_STORAGE_KEY);
}
