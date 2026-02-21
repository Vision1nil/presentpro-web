"use client";

import { useWaitlistModal } from "./WaitlistProvider";
import type { PlanCode } from "@/lib/types/billing";

type WaitlistPlanCode = Exclude<PlanCode, "none">;

export interface WaitlistOpenButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  source?: string;
  selectedPlanCode?: WaitlistPlanCode;
}

export function WaitlistOpenButton({
  source,
  selectedPlanCode,
  onClick,
  type,
  ...props
}: WaitlistOpenButtonProps) {
  const { openWaitlist } = useWaitlistModal();

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented) {
      return;
    }
    openWaitlist({ source, selectedPlanCode });
  };

  return (
    <button
      type={type ?? "button"}
      onClick={handleClick}
      {...props}
    />
  );
}
