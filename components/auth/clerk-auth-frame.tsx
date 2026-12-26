"use client";

import * as React from "react";
import { ClerkFailed, ClerkLoading, SignIn, SignUp } from "@clerk/nextjs";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { sanitizeRedirectPath } from "@/lib/validation/auth";

export function ClerkLoadingPlaceholder() {
  const [slowLoad, setSlowLoad] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSlowLoad(true);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      className="flex min-h-[320px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-8 text-center shadow-sm"
    >
      <Loader2
        className="h-5 w-5 animate-spin text-[var(--ww-accent)]"
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="text-sm font-medium text-[var(--ww-text)]">
          Loading secure authentication...
        </p>
        <p className="text-xs text-[var(--ww-text-muted)]">
          Connecting to Clerk sign-in service
        </p>
      </div>
      {slowLoad ? (
        <div className="mt-2 space-y-2 border-t border-[var(--border)] pt-3 text-xs text-[var(--ww-text-muted)]">
          <p>
            Taking longer than expected. If Safari&apos;s Privacy / cross-site
            tracking shield is enabled, disable it for{" "}
            <code>wattwise-amber.vercel.app</code> or try Chrome.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 text-xs font-medium text-[var(--ww-text)] hover:bg-[var(--ww-surface-hover)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload page</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Renders loading and error UI around Clerk <SignIn /> / <SignUp /> widgets
 * so the auth page never appears blank if Clerk JS is slow or blocked by browser privacy tools.
 */
export function ClerkAuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full max-w-md flex-col items-center">
      <ClerkLoading>
        <ClerkLoadingPlaceholder />
      </ClerkLoading>

      <ClerkFailed>
        <div
          role="alert"
          className="w-full space-y-3 rounded-xl border border-[var(--ww-warning)]/40 bg-[var(--ww-surface)] p-6 text-left shadow-sm"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ww-warning)]"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[var(--ww-text)]">
                Unable to load Clerk sign-in widget
              </p>
              <p className="text-xs leading-relaxed text-[var(--ww-text-muted)]">
                Your browser or privacy shield blocked{" "}
                <code>clerk.accounts.dev</code>. In Safari, disable content
                blockers / cross-site tracking prevention for this site, or open
                in Chrome and try again.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--ww-lime-hover)]"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reload page</span>
          </button>
        </div>
      </ClerkFailed>

      {children}
    </div>
  );
}

export function ClerkSignInClient() {
  const searchParams = useSearchParams();
  const redirectTo = sanitizeRedirectPath(
    searchParams.get("redirectTo") ?? undefined,
    "/dashboard",
  );

  return (
    <ClerkAuthFrame>
      <SignIn
        routing="hash"
        signUpUrl="/signup"
        fallbackRedirectUrl={redirectTo}
      />
    </ClerkAuthFrame>
  );
}

export function ClerkSignUpClient() {
  return (
    <ClerkAuthFrame>
      <SignUp
        routing="hash"
        signInUrl="/login"
        fallbackRedirectUrl="/dashboard"
      />
    </ClerkAuthFrame>
  );
}
