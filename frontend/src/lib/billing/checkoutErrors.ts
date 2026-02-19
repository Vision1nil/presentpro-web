export function getCheckoutErrorMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : "";
  const message = raw.trim();
  const normalized = message.toLowerCase();

  if (normalized.includes("already on this plan")) {
    return "You are already on this plan.";
  }
  if (normalized.includes("downgrades are not allowed")) {
    return "That change is not available from your current plan.";
  }
  if (normalized.includes("annual to monthly")) {
    return "Switching from annual to monthly on the same plan is not available.";
  }
  if (normalized.includes("lifetime plan is no longer available")) {
    return "Lifetime plan is currently unavailable.";
  }
  if (message.length > 0) {
    return message;
  }

  return "Failed to start checkout. Please try again.";
}
