export const LOGOUT_MARKER_COOKIE = "pp_logged_out";
export const LOGOUT_MARKER_MAX_AGE_SECONDS = 120;

export function isSupabaseAuthCookie(name: string): boolean {
  return /^sb-.*-auth-token(?:\.\d+)?$/.test(name);
}
