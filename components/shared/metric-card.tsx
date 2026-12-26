import * as React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  caption?: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

/**
 * Summary metric card using tabular numerals for kWh, currency, and counts.
 */
export function MetricCard({
  label,
  value,
  unit,
  caption,
  icon,
  badge,
  className,
}: MetricCardProps) {
  return (
    <Card className={cn("h-full", className)}>
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-wider text-[var(--ww-text-muted)]">
            {label}
          </p>
          {icon ? (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] text-[var(--ww-accent)]">
              {icon}
            </span>
          ) : null}
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="tabular-nums text-2xl font-semibold tracking-tight text-[var(--ww-text)] sm:text-3xl">
            {value}
          </span>
          {unit ? (
            <span className="text-xs font-medium text-[var(--ww-text-muted)]">
              {unit}
            </span>
          ) : null}
        </div>
        {caption || badge ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            {caption ? (
              <p className="text-xs text-[var(--ww-text-muted)]">{caption}</p>
            ) : (
              <span />
            )}
            {badge}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
