"use client";

import * as React from "react";
import type { VariantProps } from "class-variance-authority";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { WaitlistOpenButton, type WaitlistOpenButtonProps } from "./WaitlistOpenButton";

type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
type ButtonSize = VariantProps<typeof buttonVariants>["size"];

type WaitlistButtonLinkProps = Omit<WaitlistOpenButtonProps, "type"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
};

export function WaitlistButtonLink({
  variant,
  size,
  className,
  children,
  ...rest
}: WaitlistButtonLinkProps) {
  return (
    <WaitlistOpenButton
      className={cn(buttonVariants({ variant, size }), className)}
      {...rest}
    >
      {children}
    </WaitlistOpenButton>
  );
}
