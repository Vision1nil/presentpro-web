export function isNextRedirectError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const digest = (err as { digest?: unknown }).digest;
  if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) return true;
  const message = (err as { message?: unknown }).message;
  if (typeof message === "string" && message.includes("NEXT_REDIRECT")) return true;
  return false;
}

