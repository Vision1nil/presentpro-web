function parseBooleanEnv(value: string | undefined, defaultValue: boolean): boolean {
  if (!value) {
    return defaultValue;
  }

  const normalizedValue = value.trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalizedValue)) {
    return true;
  }
  if (['0', 'false', 'no', 'off'].includes(normalizedValue)) {
    return false;
  }

  return defaultValue;
}

export function isSignupsAndBillingEnabled(): boolean {
  return parseBooleanEnv(process.env.NEXT_PUBLIC_SIGNUPS_AND_BILLING_ENABLED, false);
}
