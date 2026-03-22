/**
 * Detects Supabase password-recovery sessions via the access token's `amr` claim.
 * Recovery flows (verifyOtp/exchangeCodeForSession with type recovery) issue a JWT whose
 * authentication method references include `recovery` until the session is refreshed.
 */
export function decodeJwtPayload(accessToken: string): Record<string, unknown> | null {
  try {
    const parts = accessToken.split(".");
    if (parts.length < 2) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function sessionHasRecoveryAuthentication(accessToken: string): boolean {
  const payload = decodeJwtPayload(accessToken);
  if (!payload) return false;
  const amr = payload.amr;
  if (!Array.isArray(amr)) return false;
  return amr.some((entry) => {
    if (entry === "recovery") return true;
    if (typeof entry === "object" && entry !== null && "method" in entry) {
      return (entry as { method: string }).method === "recovery";
    }
    return false;
  });
}
