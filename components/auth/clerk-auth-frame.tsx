"use client";

import * as React from "react";
import Link from "next/link";
import {
  ClerkFailed,
  ClerkLoaded,
  ClerkLoading,
  SignIn,
  SignUp,
  useAuth,
} from "@clerk/nextjs";
import { AlertCircle, ArrowRight, Loader2, RefreshCw } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { sanitizeRedirectPath } from "@/lib/validation/auth";

export function ClerkLoadingPlaceholder() {
  const [slowLoad, setSlowLoad] = React.useState(false);

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setSlowLoad(true);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[340px] w-full flex-col justify-between gap-5 rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6 shadow-sm"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <Loader2
            className="h-4 w-4 animate-spin text-[var(--ww-accent)]"
            aria-hidden="true"
          />
          <p className="text-sm font-medium text-[var(--ww-text)]">
            Preparing secure sign-in...
          </p>
        </div>

        {/* Structured auth card skeleton so the screen never looks blank while Clerk UI mounts */}
        <div aria-hidden="true" className="space-y-3 pt-1">
          <div className="h-10 w-full animate-pulse rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)]" />
          <div className="flex items-center gap-3 py-1">
            <div className="h-px flex-1 bg-[var(--border)]" />
            <div className="h-2.5 w-6 rounded bg-[var(--ww-surface-elevated)]" />
            <div className="h-px flex-1 bg-[var(--border)]" />
          </div>
          <div className="space-y-1.5">
            <div className="h-3 w-24 rounded bg-[var(--ww-surface-elevated)]" />
            <div className="h-10 w-full animate-pulse rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)]" />
          </div>
          <div className="h-10 w-full animate-pulse rounded-lg bg-[#CDF22B]/30" />
        </div>
      </div>

      {slowLoad ? (
        <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5 text-center text-xs text-[var(--ww-text-muted)]">
          <p>
            Taking longer than expected. If Safari&apos;s Privacy / cross-site
            tracking shield is active, disable it for{" "}
            <code>wattwise-amber.vercel.app</code> (or allow{" "}
            <code>clerk.accounts.dev</code>), or open in Chrome.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 text-xs font-medium text-[var(--ww-text)] hover:bg-[var(--ww-surface-hover)]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reload page</span>
            </button>
            <Link
              href="/"
              className="inline-flex h-8 items-center rounded-md px-2.5 text-xs font-medium text-[var(--ww-text-muted)] hover:text-[var(--ww-text)]"
            >
              Back to home
            </Link>
          </div>
        </div>
      ) : (
        <p className="text-center text-xs text-[var(--ww-text-muted)]">
          Connecting to Clerk authentication service
        </p>
      )}
    </div>
  );
}

function ClerkLoadErrorCard() {
  return (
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
            <code>clerk.accounts.dev</code>. In Safari, disable content blockers
            / cross-site tracking prevention for this site, or open in Chrome
            and try again.
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--primary)] px-3 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--ww-lime-hover)]"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reload page</span>
        </button>
        <Link
          href="/"
          className="inline-flex h-8 items-center rounded-md border border-[var(--border)] px-3 text-xs font-medium text-[var(--ww-text)] hover:bg-[var(--ww-surface-hover)]"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}

/**
 * Unified Clerk fallback passed directly to <SignIn fallback={...} /> and <SignUp fallback={...} />
 * so the placeholder stays visible seamlessly AFTER clerk.browser.js loads while @clerk/ui mounts,
 * and swaps to the error banner if Clerk fails to initialize.
 */
function ClerkMountFallback() {
  return (
    <div className="w-full max-w-md">
      <ClerkFailed>
        <ClerkLoadErrorCard />
      </ClerkFailed>
      <ClerkLoading>
        <ClerkLoadingPlaceholder />
      </ClerkLoading>
      <ClerkLoaded>
        <ClerkLoadingPlaceholder />
      </ClerkLoaded>
    </div>
  );
}

function ClerkRedirectingCard({ href }: { href: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[240px] w-full max-w-md flex-col items-center justify-center gap-4 rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6 text-center shadow-sm"
    >
      <Loader2
        className="h-5 w-5 animate-spin text-[var(--ww-accent)]"
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[var(--ww-text)]">
          Session verified — opening dashboard
        </p>
        <p className="text-xs text-[var(--ww-text-muted)]">
          Redirecting you to your WattWise telemetry workspace...
        </p>
      </div>
      <Link
        href={href}
        className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--ww-lime-hover)]"
      >
        <span>Continue to Dashboard</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </Link>
    </div>
  );
}

/**
 * Outer container around Clerk <SignIn /> / <SignUp /> widgets.
 */
export function ClerkAuthFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex w-full max-w-md flex-col items-center">
      {children}
    </div>
  );
}

export function ClerkSignInClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isLoaded, isSignedIn } = useAuth();
  const redirectTo = sanitizeRedirectPath(
    searchParams.get("redirectTo") ?? undefined,
    "/dashboard",
  );

  React.useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace(redirectTo);
    }
  }, [isLoaded, isSignedIn, redirectTo, router]);

  if (isLoaded && isSignedIn) {
    return (
      <ClerkAuthFrame>
        <ClerkRedirectingCard href={redirectTo} />
      </ClerkAuthFrame>
    );
  }

  return (
    <ClerkAuthFrame>
      <SignIn
        routing="hash"
        signUpUrl="/signup"
        fallbackRedirectUrl={redirectTo}
        fallback={<ClerkMountFallback />}
      />
    </ClerkAuthFrame>
  );
}

export function ClerkSignUpClient() {
  const router = useRouter();
  const { isLoaded, isSignedIn } = useAuth();

  React.useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isSignedIn, router]);

  if (isLoaded && isSignedIn) {
    return (
      <ClerkAuthFrame>
        <ClerkRedirectingCard href="/dashboard" />
      </ClerkAuthFrame>
    );
  }

  return (
    <ClerkAuthFrame>
      <SignUp
        routing="hash"
        signInUrl="/login"
        fallbackRedirectUrl="/dashboard"
        fallback={<ClerkMountFallback />}
      />
    </ClerkAuthFrame>
  );
}
