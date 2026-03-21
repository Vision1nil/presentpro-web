export const EXPIRED_CONFIRMATION_LINK_MESSAGE =
  "That confirmation link is invalid or expired. Please request a new one.";

const EMAIL_CONFIRMED_SUCCESS_MESSAGE =
  "Your email is confirmed now. Login to start!";
const PASSWORD_UPDATED_SUCCESS_MESSAGE =
  "Your password has been updated. Sign in with your new password.";

export type LoginFlashState = {
  error: string | null;
  success: string | null;
  defaultNextPath: "/demo" | "/demo/review";
  loggedOut: boolean;
};

function normalizeFragmentHash(hash: string): string {
  return hash.startsWith("#") ? hash.slice(1) : hash;
}

function resolveQueryErrorMessage(error: string | null): string | null {
  if (error === "invalid_link" || error === "confirmation_failed") {
    return EXPIRED_CONFIRMATION_LINK_MESSAGE;
  }

  return error;
}

function resolveHashErrorMessage(hashParams: URLSearchParams): string | null {
  const error = hashParams.get("error");
  const errorCode = hashParams.get("error_code");
  const errorDescription = hashParams.get("error_description")?.toLowerCase() ?? "";

  if (!error && !errorCode) {
    return null;
  }

  if (
    errorCode === "otp_expired" ||
    errorDescription.includes("invalid") ||
    errorDescription.includes("expired")
  ) {
    return EXPIRED_CONFIRMATION_LINK_MESSAGE;
  }

  return "This sign-in link could not be completed. Please request a new one.";
}

function resolveSuccessMessage(success: string | null): string | null {
  if (success === "email_confirmed") {
    return EMAIL_CONFIRMED_SUCCESS_MESSAGE;
  }

  if (success === "password_updated") {
    return PASSWORD_UPDATED_SUCCESS_MESSAGE;
  }

  return success;
}

export function resolveLoginFlashState(
  queryParams: URLSearchParams,
  hash = ""
): LoginFlashState {
  const hashParams = new URLSearchParams(normalizeFragmentHash(hash));
  const error = resolveHashErrorMessage(hashParams) ?? resolveQueryErrorMessage(queryParams.get("error"));
  const success = error ? null : resolveSuccessMessage(queryParams.get("success"));

  return {
    error,
    success,
    defaultNextPath: success === EMAIL_CONFIRMED_SUCCESS_MESSAGE ? "/demo/review" : "/demo",
    loggedOut: queryParams.get("logged_out") === "1",
  };
}
