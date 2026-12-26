import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium",
  {
    variants: {
      variant: {
        neutral:
          "border-[var(--border)] bg-[var(--ww-surface-elevated)] text-[var(--ww-text-muted)]",
        info:
          "border-[var(--ww-accent)]/40 bg-[var(--ww-accent)]/10 text-[var(--ww-accent)]",
        success:
          "border-[var(--ww-success)]/40 bg-[var(--ww-success)]/10 text-[#4ade80]",
        warning:
          "border-[var(--ww-warning)]/40 bg-[var(--ww-warning)]/10 text-[#fbbf24]",
        critical:
          "border-[var(--ww-critical)]/40 bg-[var(--ww-critical)]/10 text-[#f87171]",
      },
    },
    defaultVariants: {
      variant: "neutral",
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
