import { isValidAuthFlowOrigin } from "./authFlowMetadata";

export function getConfirmationRedirectUrl(baseUrl: string): string {
  return `${baseUrl}/auth/confirm`;
}

export function getRecoveryRedirectUrl(baseUrl: string): string {
  return `${baseUrl}/reset-password`;
}

export function getPostConfirmationDestination(authFlowOrigin: unknown): string {
  if (!isValidAuthFlowOrigin(authFlowOrigin)) {
    return "/login?error=confirmation_failed";
  }

  if (authFlowOrigin === "demo") {
    return "/demo/check-email?verified=1";
  }

  if (authFlowOrigin === "paid_signup") {
    return "/verify-email?verified=1";
  }

  return "/login?error=confirmation_failed";
}
