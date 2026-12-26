import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Inbox,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export function SkeletonBlock({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-lg bg-[var(--ww-surface-elevated)]",
        className,
      )}
    />
  );
}

export interface LoadingStateProps {
  label?: string;
  description?: string;
  rows?: number;
  className?: string;
}

export function LoadingState({
  label = "Loading data...",
  description,
  rows = 3,
  className,
}: LoadingStateProps) {
  return (
    <Card className={className} role="status" aria-busy="true">
      <CardContent className="space-y-4 p-6">
        <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--ww-text)]">
          <Loader2
            className="h-4 w-4 animate-spin text-[var(--ww-accent)]"
            aria-hidden="true"
          />
          <span>{label}</span>
        </div>
        {description ? (
          <p className="text-xs text-[var(--ww-text-muted)]">{description}</p>
        ) : null}
        <div className="space-y-2.5">
          {Array.from({ length: rows }).map((_, index) => (
            <SkeletonBlock
              key={index}
              className={index === rows - 1 ? "h-4 w-2/3" : "h-4 w-full"}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export interface EmptyStateProps {
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: EmptyStateProps) {
  return (
    <Card className={className}>
      <CardContent className="flex flex-col items-center justify-center px-6 py-12 text-center">
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--ww-surface-elevated)] text-[var(--ww-accent)]">
          {icon ?? <Inbox className="h-5 w-5" aria-hidden="true" />}
        </span>
        <h3 className="text-base font-semibold text-[var(--ww-text)]">
          {title}
        </h3>
        <p className="mt-1.5 max-w-md text-sm text-[var(--ww-text-muted)]">
          {description}
        </p>
        {action ? <div className="mt-5">{action}</div> : null}
      </CardContent>
    </Card>
  );
}

export interface ErrorStateProps {
  title?: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Unable to load this section",
  description,
  onRetry,
  retryLabel = "Try again",
  className,
}: ErrorStateProps) {
  return (
    <Card
      role="alert"
      className={cn("border-[var(--ww-critical)]/40", className)}
    >
      <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--ww-critical)]/40 bg-[var(--ww-critical)]/10 text-[#f87171]">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-[var(--ww-text)]">
              {title}
            </h3>
            <p className="text-sm text-[var(--ww-text-muted)]">{description}</p>
          </div>
        </div>
        {onRetry ? (
          <Button variant="outline" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            {retryLabel}
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

export interface SuccessBannerProps {
  title: string;
  description?: string;
  className?: string;
}

export function SuccessBanner({
  title,
  description,
  className,
}: SuccessBannerProps) {
  return (
    <div
      role="status"
      className={cn(
        "ww-stagger-item flex items-start gap-3 rounded-xl border border-[var(--ww-success)]/40 bg-[var(--ww-success)]/10 p-4 shadow-[inset_0_1px_0_rgba(34,197,94,0.12)]",
        className,
      )}
    >
      <CheckCircle2
        className="ww-peak-pop mt-0.5 h-4 w-4 shrink-0 text-[#4ade80]"
        aria-hidden="true"
      />
      <div className="space-y-0.5">
        <p className="text-sm font-medium text-[var(--ww-text)]">{title}</p>
        {description ? (
          <p className="text-xs text-[var(--ww-text-muted)]">{description}</p>
        ) : null}
      </div>
    </div>
  );
}
