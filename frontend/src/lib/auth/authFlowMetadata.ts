export const AUTH_FLOW_ORIGINS = Object.freeze(["demo", "paid_signup"] as const);

export type AuthFlowOrigin = (typeof AUTH_FLOW_ORIGINS)[number];

export function isValidAuthFlowOrigin(value: unknown): value is AuthFlowOrigin {
  return typeof value === "string" && (AUTH_FLOW_ORIGINS as readonly string[]).includes(value);
}
