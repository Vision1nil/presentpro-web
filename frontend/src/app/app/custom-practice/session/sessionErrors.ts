"use client";

export function getSessionErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message;
  }
  return fallback;
}

export function isPermissionErrorMessage(message: string | undefined): boolean {
  if (!message) return false;
  const permissionKeywords = ["permission", "denied", "allow", "blocked", "settings"];
  return permissionKeywords.some((keyword) => message.toLowerCase().includes(keyword));
}
