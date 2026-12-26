import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { TextDecode } from "@/components/ui/motion";
import { getCurrentUser } from "@/lib/auth/session";
import { Activity, FileSpreadsheet, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

const FOUNDATION_CARDS = [
  {
    title: "Verified Bill Tracking",
    description:
      "Manual entry and hybrid document extraction with mandatory user review before bills enter analytics.",
    icon: FileSpreadsheet,
  },
  {
    title: "Explainable Analytics",
    description:
      "Deterministic period-normalized kWh tracking, anomaly detection with evidence, and transparent forecasts.",
    icon: Activity,
  },
  {
    title: "Privacy & Isolation",
    description:
      "User-scoped data ownership, private document storage, and server-side AI credentials.",
    icon: ShieldCheck,
  },
] as const;

export default async function HomePage() {
  const session = await getCurrentUser();

  return (
    <AppShell
      activeHref={session.user ? "/dashboard" : "/"}
      pageTitle="WattWise Workspace"
      pageSubtitle="Electricity bill analysis and consumption anomaly detection"
      userEmail={session.user?.email ?? null}
    >
      <div className="space-y-6">
        <section className="rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wider text-[var(--ww-accent)]">
                WattWise · Energy Analytics
              </p>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--ww-text)]">
                <TextDecode text="Electricity Bill Analysis & Consumption Anomaly Assistant" />
              </h2>
              <p className="max-w-2xl text-sm text-[var(--ww-text-muted)]">
                Sign in to manage verified electricity bills, review daily
                normalized consumption, inspect explainable anomalies, and
                configure account preferences.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-3">
              {session.user ? (
                <Link
                  href="/dashboard"
                  className="inline-flex h-10 items-center justify-center rounded-lg bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-foreground)] hover:bg-[var(--ww-lime-hover)]"
                >
                  Open dashboard
                </Link>
              ) : (
                <>
                  <Link
                    href="/login"
                    className="inline-flex h-10 items-center justify-center rounded-lg bg-[var(--primary)] px-4 text-sm font-medium text-[var(--primary-foreground)] hover:bg-[var(--ww-lime-hover)]"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-4 text-sm font-medium text-[var(--ww-text)] hover:bg-[var(--ww-surface-hover)]"
                  >
                    Create account
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        <section
          aria-label="Core architecture pillars"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {FOUNDATION_CARDS.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-5"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] text-[var(--ww-accent)]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="text-base font-semibold text-[var(--ww-text)]">
                  {card.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ww-text-muted)]">
                  {card.description}
                </p>
              </div>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}
