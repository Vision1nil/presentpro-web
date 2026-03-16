export const PENDING_DEMO_EMAIL_STORAGE_KEY = "presentpro_demo_pending_email_v1";

const MAX_AGE_MS = 60 * 60 * 1000; // 1 hour

export type PendingDemoEmailState = {
  email: string;
  nextPath: string;
  savedAt: number;
};

export function maskEmail(email: string): string {
  if (!email || !email.includes("@")) return "";
  const [local, domain] = email.split("@");
  if (!local || !domain) return "";
  return `${local[0]}***@${domain}`;
}

export function parsePendingDemoEmailState(raw: string | null): PendingDemoEmailState | null {
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.email !== "string" ||
      typeof parsed.nextPath !== "string" ||
      typeof parsed.savedAt !== "number"
    ) {
      return null;
    }

    if (Date.now() - parsed.savedAt > MAX_AGE_MS) {
      return null;
    }

    return {
      email: parsed.email,
      nextPath: parsed.nextPath,
      savedAt: parsed.savedAt,
    };
  } catch {
    return null;
  }
}

export function savePendingDemoEmailState(state: Omit<PendingDemoEmailState, "savedAt">): void {
  if (typeof window === "undefined") return;
  const toStore: PendingDemoEmailState = { ...state, savedAt: Date.now() };
  window.localStorage.setItem(PENDING_DEMO_EMAIL_STORAGE_KEY, JSON.stringify(toStore));
}

export function readPendingDemoEmailState(): PendingDemoEmailState | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(PENDING_DEMO_EMAIL_STORAGE_KEY);
  return parsePendingDemoEmailState(raw);
}

export function clearPendingDemoEmailState(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PENDING_DEMO_EMAIL_STORAGE_KEY);
}
