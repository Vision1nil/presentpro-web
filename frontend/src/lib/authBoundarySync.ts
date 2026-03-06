export function shouldApplyBootstrapAuthSnapshot(params: {
  active: boolean;
  bootstrapVersion: number;
  currentVersion: number;
}): boolean {
  const { active, bootstrapVersion, currentVersion } = params;
  return active && bootstrapVersion === currentVersion;
}

export function resolveBootstrapAuthUserId(params: {
  bootstrapUserId: string | null;
  sessionUserId: string | null;
}): string | null {
  const { bootstrapUserId, sessionUserId } = params;

  if (bootstrapUserId !== null) {
    return bootstrapUserId;
  }

  return sessionUserId;
}
