import type { PlanCode } from "@/lib/types/billing";

type PlanTier = "none" | "base" | "premium" | "lifetime";

function getPlanTier(planCode: PlanCode): PlanTier {
  if (planCode === "lifetime") return "lifetime";
  if (planCode.startsWith("premium")) return "premium";
  if (planCode.startsWith("base")) return "base";
  return "none";
}

function getPlanRank(planCode: PlanCode): number {
  const tier = getPlanTier(planCode);
  if (tier === "lifetime") return 3;
  if (tier === "premium") return 2;
  if (tier === "base") return 1;
  return 0;
}

function isAnnualPlan(planCode: PlanCode): boolean {
  return planCode === "base_annual" || planCode === "premium_annual";
}

function isMonthlyPlan(planCode: PlanCode): boolean {
  return planCode === "base_monthly" || planCode === "premium_monthly";
}

function isLifetimeToPremiumUpgrade(currentPlan: PlanCode, targetPlan: PlanCode): boolean {
  return currentPlan === "lifetime" && (targetPlan === "premium_monthly" || targetPlan === "premium_annual");
}

export function getDisabledReason(currentPlan: PlanCode, targetPlan: PlanCode): string | null {
  const betterPlanMessage = "You are already on a better plan";

  if (currentPlan === targetPlan) return "Current plan";
  if (currentPlan === "none") return null;
  if (isLifetimeToPremiumUpgrade(currentPlan, targetPlan)) return null;
  if (currentPlan === "lifetime" && targetPlan !== "lifetime") return betterPlanMessage;
  if (getPlanRank(targetPlan) < getPlanRank(currentPlan)) return betterPlanMessage;

  const sameTier = getPlanTier(currentPlan) === getPlanTier(targetPlan);
  if (sameTier && isAnnualPlan(currentPlan) && isMonthlyPlan(targetPlan)) {
    return betterPlanMessage;
  }

  return null;
}
