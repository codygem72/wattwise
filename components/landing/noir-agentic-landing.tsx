"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Copy } from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";

export interface NoirAgenticLandingProps {
  isAuthenticated: boolean;
  userEmail?: string | null;
}

const ENGINE_LAYERS = [
  {
    id: "L1",
    tab: "L1: OCR & PDF",
    code: "LAYER 01 // DOCUMENT INGESTION",
    title: "Deterministic PDF Text & Vision Fallback Extraction",
    description:
      "Extracts billing period dates, kWh units, currency, and totals locally via unpdf before falling back to vision parsing—keeping uploaded statements private inside your account bucket.",
    tag: "unpdf + Groq Vision",
  },
  {
    id: "L2",
    tab: "L2: Verification Gate",
    code: "LAYER 02 // MANDATORY REVIEW GATE",
    title: "Zero Unverified Numbers Enter Primary Analytics",
    description:
      "Uploaded or uncertain fields enter a needs_review queue with explicit missing-field highlights. Only human-confirmed verified bills feed kWh trends and forecasts.",
    tag: "Schema Guarded",
  },
  {
    id: "L3",
    tab: "L3: Normalization",
    code: "LAYER 03 // DAILY PERIOD NORMALIZATION",
    title: "Exact Period-Day Division Across Irregular Cycles",
    description:
      "Billing cycles vary from 27 to 34 days. WattWise computes kWh/day and billed-cost/day per explicit currency without guessing or blending currencies.",
    tag: "Exact kWh/day",
  },
  {
    id: "L4",
    tab: "L4: Anomaly Rules",
    code: "LAYER 04 // DETERMINISTIC ANOMALY ENGINE",
    title: "Explainable Spike, Baseline & Missing-Cycle Alerts",
    description:
      "Every flagged anomaly stores the exact baseline window, percentage deviation, severity tier, and user acknowledge/dismiss workflow—auditable to the source bill.",
    tag: "Rule Engine v1.0",
  },
  {
    id: "L5",
    tab: "L5: Tariff Engine",
    code: "LAYER 05 // CONFIGURABLE TARIFF SLABS",
    title: "Progressive & Flat Tier Simulation with Live Preview",
    description:
      "Configure custom tiered kWh brackets, fixed standing charges, and duties to project forward electricity costs across confidence bounds.",
    tag: "Tiered Calculator",
  },
  {
    id: "L6",
    tab: "L6: Grounded AI",
    code: "LAYER 06 // AUTHORIZED CONTEXT ASSISTANT",
    title: "Voice-Capable Assistant Bound Strictly to Your Ledger",
    description:
      "Answers natural-language questions using your verified analytics JSON context—citing exact billing periods and explicitly noting when data is insufficient.",
    tag: "Voice + Groq AI",
  },
] as const;

const MATRIX_MODULES = [
  {
    id: "#WW-01",
    category: "Core Analytics",
    badge: "Ingestion",
    title: "Verified Bill Tracking & Review Queue",
    description:
      "Manual entry, duplicate cycle warnings, and PDF/image extraction review so every meter reading and billing total is accurate before entering KPIs.",
    tags: ["Next.js", "Zod", "unpdf"],
    hrefAuth: "/bills",
    hrefGuest: "/login?redirectTo=%2Fbills",
  },
  {
    id: "#WW-02",
    category: "Core Analytics",
    badge: "Analytics",
    title: "Daily Normalized Consumption & Expense Trends",
    description:
      "Compare 3-month, 6-month, 12-month, and custom intervals with kWh/day vs Total kWh switching and currency-safe expense bar visualizations.",
    tags: ["Recharts", "RLS", "PostgreSQL"],
    hrefAuth: "/analytics",
    hrefGuest: "/login?redirectTo=%2Fanalytics",
  },
  {
    id: "#WW-03",
    category: "Core Analytics",
    badge: "Detection",
    title: "Deterministic Anomaly & Spike Diagnostics",
    description:
      "Detects sharp usage surges, rolling baseline shifts, and billing gaps with inspectable numerical evidence—never opaque black-box alerts.",
    tags: ["Deterministic Rules", "Audit Trail"],
    hrefAuth: "/anomalies",
    hrefGuest: "/login?redirectTo=%2Fanomalies",
  },
  {
    id: "#WW-04",
    category: "Core Analytics",
    badge: "Forecasting",
    title: "Weighted Demand Projection & Tariff Sim",
    description:
      "Projects next 30/60/90-day consumption bands paired against user-defined progressive or flat utility slab structures.",
    tags: ["Weighted Average", "Tariff Slabs"],
    hrefAuth: "/forecast",
    hrefGuest: "/login?redirectTo=%2Fforecast",
  },
  {
    id: "#WW-05",
    category: "AI & Automation",
    badge: "AI Assistant",
    title: "Grounded Conversational & Voice Analyst",
    description:
      "Ask voice or typed questions about consumption swings and cost drivers with spoken Web Speech playback and strict data grounding.",
    tags: ["Groq API", "Web Speech", "Voice UI"],
    hrefAuth: "/assistant",
    hrefGuest: "/login?redirectTo=%2Fassistant",
  },
  {
    id: "#WW-06",
    category: "AI & Automation",
    badge: "Reporting & API",
    title: "Exportable PDF Statements & Scoped API Keys",
    description:
      "Generate crisp downloadable monthly/annual PDF consumption reports and issue hashed Bearer tokens with granular scope permissions.",
    tags: ["OpenAPI", "SHA-256 Pepper", "PDF"],
    hrefAuth: "/reports",
    hrefGuest: "/login?redirectTo=%2Freports",
  },
] as const;

interface SectionCursor {
  id: string;
  color: string;
  label: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  desktopOnly?: boolean;
}

function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

function easeOutCubic(value: number): number {
  const x = clamp01(value);
  return 1 - Math.pow(1 - x, 3);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function subscribeReducedMotion(listener: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", listener);
  return () => mq.removeEventListener("change", listener);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

function FigmaSelectionFrame({
  progress,
  sizeLabel,
  className,
  children,
}: {
  progress: number;
  sizeLabel: string;
  className?: string;
  children: React.ReactNode;
}) {
  // Wireframe outline stays visible while progress < 0.92 and dissolves smoothly
  const frameOpacity = progress >= 0.95 ? 0 : clamp01(1 - (progress - 0.68) / 0.27);

  return (
    <div className={cn("relative", className)}>
      {children}
      {frameOpacity > 0.02 ? (
        <div
          aria-hidden="true"
          style={{ opacity: frameOpacity }}
          className="pointer-events-none absolute -inset-1 z-10 border border-[#2563EB]"
        >
          <span className="absolute -left-1 -top-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -right-1 -top-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -bottom-1 -left-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -bottom-1 -right-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 rounded bg-[#2563EB] px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none text-white whitespace-nowrap">
            {sizeLabel}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function SectionCursors({
  cursors,
  progress,
}: {
  cursors: SectionCursor[];
  progress: number;
}) {
  if (progress >= 0.98) return null;
  const visibility =
    progress < 0.12
      ? clamp01(progress / 0.12)
      : progress > 0.85
        ? clamp01((0.98 - progress) / 0.13)
        : 1;

  if (visibility <= 0.02) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden"
    >
      {cursors.map((c, idx) => {
        const moveP = easeOutCubic(progress);
        const arcOffset = Math.sin(moveP * Math.PI) * (idx % 2 === 0 ? -5 : 5);
        const x = lerp(c.fromX, c.toX, moveP);
        const y = lerp(c.fromY, c.toY, moveP) + arcOffset;

        return (
          <div
            key={c.id}
            style={{
              left: `${x}%`,
              top: `${y}%`,
              opacity: visibility,
              transform: "translate(-3px, -3px)",
            }}
            className={cn(
              "absolute will-change-transform",
              c.desktopOnly ? "hidden md:block" : "block",
            )}
          >
            <div className="flex items-start gap-1">
              <svg
                width="17"
                height="17"
                viewBox="0 0 18 18"
                fill="none"
                className="shrink-0 drop-shadow-sm"
              >
                <path
                  d="M2.5 2L14.5 7.4L9.2 9.5L7.1 14.8L2.5 2Z"
                  fill={c.color}
                  stroke="#08090B"
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                style={{ backgroundColor: c.color }}
                className="mt-2 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold leading-none text-[#08090B] shadow-sm whitespace-nowrap"
              >
                {c.label}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Computes scroll-scrubbed completion [0..1] for a page section as the user
 * scrolls forward and backward through it.
 */
function useSectionScrollProgress(
  ref: React.RefObject<HTMLElement | null>,
  options: { isHero?: boolean; reducedMotion: boolean },
): number {
  const { isHero = false, reducedMotion } = options;
  const [progress, setProgress] = React.useState(
    reducedMotion ? 1 : isHero ? 0.25 : 0,
  );

  React.useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;

    let rafId = 0;

    const compute = () => {
      rafId = 0;
      const el = ref.current;
      if (!el) return;

      if (isHero) {
        const y = window.scrollY || 0;
        // Hero begins partially sketched at y=0 and locks smoothly across first 260px of scroll
        setProgress(clamp01(0.25 + (y / 260) * 0.75));
        return;
      }

      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const startTop = vh * 0.92;
      const endTop = vh * 0.28;
      const span = Math.max(1, startTop - endTop);
      setProgress(clamp01((startTop - rect.top) / span));
    };

    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(compute);
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [ref, isHero, reducedMotion]);

  return reducedMotion ? 1 : progress;
}

export function NoirAgenticLanding({
  isAuthenticated,
  userEmail,
}: NoirAgenticLandingProps) {
  const reducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

  const heroRef = React.useRef<HTMLElement>(null);
  const philosophyRef = React.useRef<HTMLElement>(null);
  const engineRef = React.useRef<HTMLElement>(null);
  const matrixRef = React.useRef<HTMLElement>(null);
  const accessRef = React.useRef<HTMLElement>(null);

  const heroP = useSectionScrollProgress(heroRef, {
    isHero: true,
    reducedMotion,
  });
  const philosophyP = useSectionScrollProgress(philosophyRef, {
    reducedMotion,
  });
  const engineP = useSectionScrollProgress(engineRef, { reducedMotion });
  const matrixP = useSectionScrollProgress(matrixRef, { reducedMotion });
  const accessP = useSectionScrollProgress(accessRef, { reducedMotion });

  const overallProgress = reducedMotion
    ? 1
    : clamp01(
        (heroP + philosophyP + engineP + matrixP + accessP) / 5,
      );

  const [activeLayerId, setActiveLayerId] = React.useState<string>("L1");
  const [matrixFilter, setMatrixFilter] = React.useState<
    "All" | "Core Analytics" | "AI & Automation"
  >("All");
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const handleCopyEndpoint = async () => {
    try {
      await navigator.clipboard.writeText("https://wattwise-amber.vercel.app");
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setCopiedUrl(false);
    }
  };

  const selectedLayer =
    ENGINE_LAYERS.find((layer) => layer.id === activeLayerId) ?? ENGINE_LAYERS[0];

  const filteredMatrix =
    matrixFilter === "All"
      ? MATRIX_MODULES
      : MATRIX_MODULES.filter((item) => item.category === matrixFilter);

  const fullPitch =
    "Tracking 24/7 verified electricity bills, deterministic anomaly baselines, and tariff cost simulations from first principles — zero guesswork, total clarity.";
  const pitchVisibleChars = Math.floor(
    lerp(56, fullPitch.length, easeOutCubic(heroP)),
  );

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[var(--background)] text-[var(--foreground)] selection:bg-[#CDF22B] selection:text-[#08090B]">
      {/* Background Outlined Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-10 flex justify-center overflow-hidden select-none"
      >
        <span
          className="text-[clamp(4.5rem,17vw,14rem)] font-black uppercase leading-none tracking-tighter opacity-35"
          style={{
            color: "transparent",
            WebkitTextStroke: "1.25px var(--ww-border)",
          }}
        >
          WATTWISE
        </span>
      </div>

      {/* Floating Capsule Top Navigation */}
      <header className="sticky top-4 z-40 mx-auto max-w-4xl px-4">
        <FigmaSelectionFrame progress={heroP} sizeLabel="547 × 61">
          <nav
            aria-label="Primary landing navigation"
            className="flex items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--ww-surface)]/92 px-3 py-1.5 shadow-lg backdrop-blur-md"
          >
            <Link
              href={isAuthenticated ? "/dashboard" : "/"}
              className="flex items-center gap-2.5 rounded-full pl-0.5 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#08090B] text-xs font-black text-[#CDF22B] shadow-sm">
                WW
              </span>
              <span className="font-mono text-xs font-bold tracking-wider text-[var(--ww-text)]">
                WATTWISE.
              </span>
            </Link>

            <div className="hidden items-center gap-5 text-xs font-medium text-[var(--ww-text-muted)] md:flex">
              <a href="#about" className="transition-colors hover:text-[var(--ww-text)]">
                About
              </a>
              <a href="#engine" className="transition-colors hover:text-[var(--ww-text)]">
                Engine
              </a>
              <a href="#matrix" className="transition-colors hover:text-[var(--ww-text)]">
                Matrix
              </a>
              <a href="#access" className="transition-colors hover:text-[var(--ww-text)]">
                Access
              </a>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden items-center gap-1.5 font-mono text-[10px] font-medium tabular-nums text-[var(--ww-text-muted)] sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#CDF22B] ring-1 ring-[#08090B]/30" />
                {Math.round(overallProgress * 100)}% built
              </span>
              <Link
                href={isAuthenticated ? "/dashboard" : "/login"}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 font-mono text-[11px] font-semibold tracking-wide text-[var(--ww-text)] underline decoration-[#CDF22B] decoration-2 underline-offset-4 transition-colors hover:bg-[var(--ww-surface-hover)]"
              >
                <span>{isAuthenticated ? "DASHBOARD" : "DISPATCH"}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
              <ThemeToggle />
            </div>
          </nav>
        </FigmaSelectionFrame>
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-4 pb-20 pt-10 sm:px-6 lg:px-8">
        {/* SECTION 1: HERO 3-COLUMN GRID (SCROLLS 0.25 -> 1.0) */}
        <section ref={heroRef} id="about" className="relative space-y-8">
          {!reducedMotion ? (
            <SectionCursors
              progress={heroP}
              cursors={[
                {
                  id: "hero-layout",
                  color: "#CDF22B",
                  label: "Layout",
                  fromX: 6,
                  fromY: 8,
                  toX: 34,
                  toY: 16,
                },
                {
                  id: "hero-metrics",
                  color: "#38BDF8",
                  label: "Telemetry",
                  fromX: 48,
                  fromY: 62,
                  toX: 54,
                  toY: 22,
                },
                {
                  id: "hero-cards",
                  color: "#F59E0B",
                  label: "Blueprint",
                  fromX: 72,
                  fromY: 75,
                  toX: 88,
                  toY: 32,
                  desktopOnly: true,
                },
              ]}
            />
          ) : null}

          <div className="grid items-start gap-8 lg:grid-cols-12">
            {/* Left Column: Handwritten Script + Display Block + Pitch + CTAs */}
            <div className="space-y-5 lg:col-span-5">
              <FigmaSelectionFrame progress={heroP} sizeLabel="216 × 103">
                <div className="space-y-1.5">
                  <p className="font-script text-3xl text-[var(--ww-text)] sm:text-4xl">
                    Power, decoded.
                  </p>
                  <div className="inline-block rounded-sm bg-[#08090B] px-4 py-1.5 shadow-md">
                    <h1 className="text-4xl font-black uppercase tracking-tight text-[#CDF22B] sm:text-5xl">
                      WATTWISE.
                    </h1>
                  </div>
                </div>
              </FigmaSelectionFrame>

              <FigmaSelectionFrame progress={heroP} sizeLabel="364 × 35">
                <div className="inline-flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--ww-surface)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-[var(--ww-text-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#CDF22B] ring-1 ring-[#08090B]/30" />
                  <span>ENERGY ARCHITECT &amp; ANOMALY ENGINE</span>
                </div>
              </FigmaSelectionFrame>

              <p className="min-h-[4.25rem] max-w-md text-sm leading-relaxed text-[var(--ww-text-muted)]">
                {fullPitch.slice(0, pitchVisibleChars)}
                {pitchVisibleChars < fullPitch.length ? (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#2563EB] align-middle"
                  />
                ) : null}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={isAuthenticated ? "/dashboard" : "/login"}
                  className="inline-flex h-10 items-center gap-2 rounded border border-[#08090B]/15 bg-[var(--primary)] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--primary-foreground)] shadow-sm transition-colors hover:bg-[var(--ww-lime-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <span>
                    {isAuthenticated ? "OPEN WORKSPACE" : "INITIATE ACCESS"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <a
                  href="#engine"
                  className="inline-flex h-10 items-center rounded border border-[var(--border)] bg-[var(--ww-surface)] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ww-text)] transition-colors hover:bg-[var(--ww-surface-hover)]"
                >
                  EXPLORE ARCHITECTURE
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-[var(--border)] pt-5">
                <div>
                  <p className="text-xl font-bold tabular-nums text-[var(--ww-accent)]">
                    133+
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--ww-text-muted)]">
                    Verified Checks
                  </p>
                </div>
                <div>
                  <p className="text-xl font-bold tabular-nums text-[var(--ww-text)]">
                    6-Layer
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--ww-text-muted)]">
                    Energy Stack
                  </p>
                </div>
                <div>
                  <p className="text-xl font-bold tabular-nums text-[var(--ww-text)]">
                    100%
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] text-[var(--ww-text-muted)]">
                    RLS Isolated
                  </p>
                </div>
              </div>
            </div>

            {/* Center Column: Offset Neon-Lime & Midnight Op-Art Telemetry Card */}
            <div className="lg:col-span-3">
              <FigmaSelectionFrame
                progress={heroP}
                sizeLabel="280 × 360"
                className="mx-auto max-w-[300px]"
              >
                <div
                  style={{
                    transform: `translate3d(0, ${lerp(18, 0, easeOutCubic(heroP)).toFixed(1)}px, 0)`,
                  }}
                  className="relative pb-4 pr-3"
                >
                  {/* Offset Neon Lime Backing Block */}
                  <div
                    aria-hidden="true"
                    className="absolute bottom-4 right-0 left-3 top-3 rounded-sm bg-[#CDF22B]"
                  />
                  {/* Midnight Op-Art Telemetry Frame */}
                  <div className="relative overflow-hidden rounded-sm border border-[#08090B]/25 bg-[#08090B] p-5 text-[#FAF8F3] shadow-xl">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#A8A59E]">
                      <span>GRID TELEMETRY</span>
                      <span className="text-[#CDF22B]">24/7</span>
                    </div>

                    <div className="my-5 flex items-center justify-center">
                      <svg
                        viewBox="0 0 180 180"
                        className="h-44 w-44"
                        role="img"
                        aria-label="WattWise energy telemetry illustration"
                      >
                        <defs>
                          <radialGradient id="ivoryGridGlow" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#CDF22B" stopOpacity="0.35" />
                            <stop offset="70%" stopColor="#CDF22B" stopOpacity="0.08" />
                            <stop offset="100%" stopColor="#08090B" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <circle cx="90" cy="90" r="82" fill="url(#ivoryGridGlow)" />
                        <circle
                          cx="90"
                          cy="90"
                          r="74"
                          fill="none"
                          stroke="#CDF22B"
                          strokeOpacity="0.65"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r="54"
                          fill="none"
                          stroke="#FAF8F3"
                          strokeOpacity="0.22"
                          strokeWidth="1"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r="34"
                          fill="none"
                          stroke="#CDF22B"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M98 44 L66 96 H89 L81 136 L114 84 H91 L98 44 Z"
                          fill="#CDF22B"
                          stroke="#FAF8F3"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 font-mono text-[10px]">
                      <div>
                        <span className="text-[#A8A59E]">DAILY AVG</span>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#FAF8F3]">
                          13.7 kWh
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[#A8A59E]">ANOMALIES</span>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#CDF22B]">
                          0 OPEN
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Overlapping Bottom Status Tag */}
                  <div className="relative z-10 -mt-3 ml-2 inline-flex items-center gap-1.5 border border-[#CDF22B]/50 bg-[#08090B] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F3]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#CDF22B]" />
                    <span>VERIFIED TELEMETRY ACTIVE</span>
                  </div>
                </div>
              </FigmaSelectionFrame>
            </div>

            {/* Right Column: 3 Stacked Blueprint Cards + Tech Stack Chips */}
            <div className="space-y-3 lg:col-span-4">
              <FigmaSelectionFrame progress={heroP} sizeLabel="446 × 149">
                <div className="space-y-2.5">
                  {[
                    {
                      num: "01.",
                      badge: "INGESTION",
                      title: "Verified Bill Ledger",
                      desc: "Hybrid PDF/image extraction and manual billing entry gated by human review.",
                    },
                    {
                      num: "02.",
                      badge: "ANALYTICS",
                      title: "Normalized Baseline",
                      desc: "Deterministic daily kWh trends and explicit multi-currency cost summaries.",
                    },
                    {
                      num: "03.",
                      badge: "FORECAST",
                      title: "Sub-Second Tariff Sim",
                      desc: "Progressive slab estimation and multi-day projection confidence bands.",
                    },
                  ].map((item, idx) => {
                    const cardP = easeOutCubic((heroP - idx * 0.14) / 0.7);
                    return (
                      <div
                        key={item.num}
                        style={{
                          transform: `translate3d(${lerp(20, 0, cardP).toFixed(1)}px, 0, 0)`,
                        }}
                        className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface)] p-4 shadow-sm transition-colors hover:border-[#08090B]/40"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="text-[var(--ww-text-muted)]">
                            {item.num}
                          </span>
                          <span className="rounded border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--ww-text-muted)]">
                            {item.badge}
                          </span>
                        </div>
                        <h2 className="mt-1.5 text-sm font-semibold text-[var(--ww-text)]">
                          {item.title}
                        </h2>
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ww-text-muted)]">
                          {item.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </FigmaSelectionFrame>

              <div className="flex flex-wrap gap-1.5 pt-1">
                {[
                  "Next.js",
                  "TypeScript",
                  "Clerk Auth",
                  "Supabase RLS",
                  "Groq Vision",
                  "Recharts",
                  "unpdf",
                ].map((tech) => (
                  <span
                    key={tech}
                    className="rounded border border-[var(--border)] bg-[var(--ww-surface)] px-2.5 py-1 font-mono text-[11px] text-[var(--ww-text-muted)]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 font-mono text-[11px] uppercase tracking-widest text-[var(--ww-text-muted)]">
            <span>{"// 01.00 SEC_OVERVIEW"}</span>
            <span>INDEX [01 / 05]</span>
          </div>
        </section>

        {/* SECTION 2: PHILOSOPHY (SCROLL-DRIVEN BUILD) */}
        <section ref={philosophyRef} className="relative space-y-4">
          {!reducedMotion ? (
            <SectionCursors
              progress={philosophyP}
              cursors={[
                {
                  id: "phil-copy",
                  color: "#CDF22B",
                  label: "Narrative",
                  fromX: 8,
                  fromY: 28,
                  toX: 46,
                  toY: 54,
                },
                {
                  id: "phil-axioms",
                  color: "#A855F7",
                  label: "Axioms",
                  fromX: 58,
                  fromY: 20,
                  toX: 86,
                  toY: 72,
                  desktopOnly: true,
                },
              ]}
            />
          ) : null}

          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--ww-accent)]">
            SYSTEM PHILOSOPHY
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--ww-text)]">
            Built for Clarity &amp; Truth
          </h2>

          <FigmaSelectionFrame progress={philosophyP} sizeLabel="1024 × 240">
            <div
              style={{
                opacity: lerp(0.35, 1, easeOutCubic(philosophyP)),
                transform: `translate3d(0, ${lerp(24, 0, easeOutCubic(philosophyP)).toFixed(1)}px, 0)`,
              }}
              className="grid gap-8 rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6 shadow-sm sm:p-8 lg:grid-cols-12"
            >
              <div className="space-y-4 text-sm leading-relaxed text-[var(--ww-text-muted)] lg:col-span-7">
                <p>
                  WattWise approaches electricity billing like mission-critical
                  telemetry. Utility tariffs, meter periods, and anomaly thresholds
                  are computed strictly by deterministic TypeScript engines over{" "}
                  <strong className="font-semibold text-[var(--ww-text)]">
                    verified human-confirmed bills
                  </strong>
                  .
                </p>
                <p>
                  Every chart, forecast bound, and anomaly alert preserves explicit
                  currencies (no mixed-currency conversion guesses) and traceable
                  row-level ownership in Supabase PostgreSQL.
                </p>
                <blockquote className="border-l-2 border-[#08090B] bg-[var(--ww-lime)]/20 py-2 pl-4 pr-3 text-sm italic text-[var(--ww-text)]">
                  &ldquo;AI assists extraction and conversation — never guesses a
                  single kilowatt-hour or tampers with financial totals.&rdquo;
                </blockquote>
              </div>

              <div className="space-y-4 lg:col-span-5">
                {[
                  {
                    idx: "01",
                    title: "Verified-Only Analytics",
                    desc: "Needs-review bills remain isolated until you confirm provider dates, units, and totals.",
                  },
                  {
                    idx: "02",
                    title: "Deterministic Explanations",
                    desc: "Anomalies surface exact baseline windows, percentage deltas, and source period evidence.",
                  },
                  {
                    idx: "03",
                    title: "Zero Server Key Exposure",
                    desc: "Groq credentials and service keys remain strictly server-side behind per-user RLS.",
                  },
                ].map((axiom, idx) => {
                  const axP = easeOutCubic((philosophyP - idx * 0.14) / 0.65);
                  return (
                    <div
                      key={axiom.idx}
                      style={{
                        opacity: lerp(0.3, 1, axP),
                        transform: `translate3d(${lerp(18, 0, axP).toFixed(1)}px, 0, 0)`,
                      }}
                      className="flex items-start gap-3"
                    >
                      <span className="mt-0.5 font-mono text-xs font-bold text-[var(--ww-accent)]">
                        {axiom.idx}
                      </span>
                      <div>
                        <h3 className="text-sm font-semibold text-[var(--ww-text)]">
                          {axiom.title}
                        </h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--ww-text-muted)]">
                          {axiom.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </FigmaSelectionFrame>
        </section>

        {/* SECTION 3: INTERACTIVE 6-LAYER ENGINE INSPECTOR (SCROLL-DRIVEN BUILD) */}
        <section ref={engineRef} id="engine" className="relative space-y-5">
          {!reducedMotion ? (
            <SectionCursors
              progress={engineP}
              cursors={[
                {
                  id: "eng-stats",
                  color: "#38BDF8",
                  label: "KPI Grid",
                  fromX: 12,
                  fromY: 22,
                  toX: 84,
                  toY: 28,
                },
                {
                  id: "eng-tabs",
                  color: "#CDF22B",
                  label: "Stack Tabs",
                  fromX: 20,
                  fromY: 64,
                  toX: 68,
                  toY: 62,
                },
                {
                  id: "eng-panel",
                  color: "#EC4899",
                  label: "Inspector",
                  fromX: 74,
                  fromY: 85,
                  toX: 48,
                  toY: 82,
                  desktopOnly: true,
                },
              ]}
            />
          ) : null}

          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--primary)] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-[var(--primary-foreground)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#08090B]" />
            <span>CORE ECOSYSTEM</span>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl font-bold tracking-tight text-[var(--ww-text)]">
              WattWise — 6-Layer Energy Intelligence Stack
            </h2>
            <p className="max-w-3xl text-sm text-[var(--ww-text-muted)]">
              From local PDF text parsing to grounded voice conversation, every
              layer is independently tested, typed, and inspectable.
            </p>
          </div>

          <FigmaSelectionFrame progress={engineP} sizeLabel="1024 × 108">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { metric: "6", label: "Engine Layers" },
                { metric: "48", label: "Verified Test Suites" },
                { metric: "30d / 90d", label: "Forecast Horizons" },
                { metric: "Multi-LLM", label: "Text + Vision Routing" },
              ].map((stat, idx) => {
                const statP = easeOutCubic((engineP - idx * 0.1) / 0.6);
                return (
                  <div
                    key={stat.label}
                    style={{
                      opacity: lerp(0.3, 1, statP),
                      transform: `translate3d(0, ${lerp(18, 0, statP).toFixed(1)}px, 0)`,
                    }}
                    className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface)] p-5 text-center shadow-sm"
                  >
                    <p
                      className={cn(
                        "text-2xl font-bold tabular-nums",
                        idx < 3 ? "text-[var(--ww-accent)]" : "text-[var(--ww-text)]",
                      )}
                    >
                      {stat.metric}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[var(--ww-text-muted)]">
                      {stat.label}
                    </p>
                  </div>
                );
              })}
            </div>
          </FigmaSelectionFrame>

          <FigmaSelectionFrame progress={engineP} sizeLabel="1024 × 192">
            <div
              style={{
                opacity: lerp(0.35, 1, easeOutCubic(engineP)),
                transform: `translate3d(0, ${lerp(18, 0, easeOutCubic(engineP)).toFixed(1)}px, 0)`,
              }}
              className="space-y-3 pt-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--ww-text-muted)]">
                  6-LAYER ARCHITECTURAL STACK
                </span>
                <span className="font-mono text-[11px] text-[var(--ww-text-muted)]">
                  Click a layer to inspect implementation
                </span>
              </div>

              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Architecture layers">
                {ENGINE_LAYERS.map((layer) => {
                  const active = layer.id === selectedLayer.id;
                  return (
                    <button
                      key={layer.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveLayerId(layer.id)}
                      className={cn(
                        "rounded-md border px-3 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                        active
                          ? "border-[#08090B]/20 bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]"
                          : "border-[var(--border)] bg-[var(--ww-surface)] text-[var(--ww-text-muted)] hover:bg-[var(--ww-surface-hover)] hover:text-[var(--ww-text)]",
                      )}
                    >
                      {layer.tab}
                    </button>
                  );
                })}
              </div>

              <div
                role="tabpanel"
                className="rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6 shadow-sm"
              >
                <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--ww-accent)]">
                  {selectedLayer.code}
                </p>
                <h3 className="mt-2 text-lg font-semibold text-[var(--ww-text)]">
                  {selectedLayer.title}
                </h3>
                <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[var(--ww-text-muted)]">
                  {selectedLayer.description}
                </p>
                <span className="mt-4 inline-block rounded border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-2.5 py-1 font-mono text-[11px] text-[var(--ww-text-muted)]">
                  {selectedLayer.tag}
                </span>
              </div>
            </div>
          </FigmaSelectionFrame>
        </section>

        {/* SECTION 4: CAPABILITY MATRIX GRID (SCROLL-DRIVEN BUILD) */}
        <section ref={matrixRef} id="matrix" className="relative space-y-5">
          {!reducedMotion ? (
            <SectionCursors
              progress={matrixP}
              cursors={[
                {
                  id: "mat-grid-1",
                  color: "#22C55E",
                  label: "Module Grid",
                  fromX: 8,
                  fromY: 32,
                  toX: 48,
                  toY: 46,
                },
                {
                  id: "mat-grid-2",
                  color: "#F59E0B",
                  label: "Routes",
                  fromX: 64,
                  fromY: 22,
                  toX: 86,
                  toY: 72,
                  desktopOnly: true,
                },
              ]}
            />
          ) : null}

          <div className="space-y-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--ww-accent)]">
              TECHNICAL MATRIX
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-[var(--ww-text)]">
              Specialized Capabilities &amp; Modules
            </h2>
            <p className="max-w-2xl text-sm text-[var(--ww-text-muted)]">
              Every module maps directly to live routes inside your WattWise workspace.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(["All", "Core Analytics", "AI & Automation"] as const).map(
              (filterName) => {
                const active = matrixFilter === filterName;
                const label =
                  filterName === "All"
                    ? `All Modules (${MATRIX_MODULES.length})`
                    : filterName;
                return (
                  <button
                    key={filterName}
                    type="button"
                    onClick={() => setMatrixFilter(filterName)}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
                      active
                        ? "border-[#08090B]/20 bg-[var(--primary)] font-semibold text-[var(--primary-foreground)]"
                        : "border-[var(--border)] bg-[var(--ww-surface)] text-[var(--ww-text-muted)] hover:bg-[var(--ww-surface-hover)] hover:text-[var(--ww-text)]",
                    )}
                  >
                    {label}
                  </button>
                );
              },
            )}
          </div>

          <FigmaSelectionFrame progress={matrixP} sizeLabel="1024 × 380">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMatrix.map((mod, idx) => {
                const href = isAuthenticated ? mod.hrefAuth : mod.hrefGuest;
                const cardP = easeOutCubic((matrixP - idx * 0.08) / 0.6);
                return (
                  <Link
                    key={mod.id}
                    href={href}
                    style={{
                      opacity: lerp(0.32, 1, cardP),
                      transform: `translate3d(0, ${lerp(20, 0, cardP).toFixed(1)}px, 0) scale(${lerp(0.97, 1, cardP).toFixed(3)})`,
                    }}
                    className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-5 shadow-sm transition-colors hover:border-[#08090B]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="rounded border border-[var(--border)] bg-[var(--ww-lime)]/30 px-2 py-0.5 text-[10px] font-semibold text-[var(--ww-text)]">
                          {mod.badge}
                        </span>
                        <span className="flex items-center gap-1 text-[var(--ww-text-muted)]">
                          <span>{mod.id}</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                            aria-hidden="true"
                          />
                        </span>
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-[var(--ww-text)]">
                        {mod.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--ww-text-muted)]">
                        {mod.description}
                      </p>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {mod.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-2 py-0.5 font-mono text-[10px] text-[var(--ww-text-muted)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </Link>
                );
              })}
            </div>
          </FigmaSelectionFrame>
        </section>

        {/* SECTION 5: DIRECT ACCESS CTA CARD (SCROLL-DRIVEN BUILD) */}
        <section ref={accessRef} id="access" className="relative">
          {!reducedMotion ? (
            <SectionCursors
              progress={accessP}
              cursors={[
                {
                  id: "acc-cta",
                  color: "#CDF22B",
                  label: "Launch CTA",
                  fromX: 20,
                  fromY: 22,
                  toX: 54,
                  toY: 62,
                },
                {
                  id: "acc-links",
                  color: "#38BDF8",
                  label: "Dispatch",
                  fromX: 82,
                  fromY: 28,
                  toX: 72,
                  toY: 76,
                  desktopOnly: true,
                },
              ]}
            />
          ) : null}

          <FigmaSelectionFrame
            progress={accessP}
            sizeLabel="768 × 320"
            className="mx-auto max-w-3xl"
          >
            <div
              style={{
                opacity: lerp(0.35, 1, easeOutCubic(accessP)),
                transform: `translate3d(0, ${lerp(24, 0, easeOutCubic(accessP)).toFixed(1)}px, 0)`,
              }}
              className="rounded-2xl border border-[var(--border)] bg-[var(--ww-surface)] px-6 py-12 text-center shadow-sm sm:px-10"
            >
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--ww-accent)]">
                DIRECT ACCESS
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight text-[var(--ww-text)] sm:text-4xl">
                Let&apos;s Decode Every Kilowatt.
              </h2>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--ww-text-muted)]">
                {userEmail
                  ? `Signed in as ${userEmail}. Jump straight into your verified bills, analytics, and forecast workspace.`
                  : "Sign in with Google or email OTP to analyze utility bills, flag anomalies, and forecast monthly costs."}
              </p>

              <div className="mx-auto mt-7 inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--ww-bg)] p-2">
                <span className="px-3 font-mono text-xs text-[var(--ww-text)]">
                  wattwise.app
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyEndpoint()}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--ww-surface)] px-3 text-xs font-medium text-[var(--ww-text-muted)] hover:text-[var(--ww-text)]"
                >
                  {copiedUrl ? (
                    <Check className="h-3.5 w-3.5 text-[#16A34A]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copiedUrl ? "Copied URL" : "Copy Live URL"}</span>
                </button>
                <Link
                  href={isAuthenticated ? "/dashboard" : "/login"}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[var(--primary)] px-4 text-xs font-semibold text-[var(--primary-foreground)] transition-colors hover:bg-[var(--ww-lime-hover)]"
                >
                  <span>
                    {isAuthenticated ? "Open Dashboard" : "Sign in to Workspace"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                {[
                  {
                    label: "Bills & OCR",
                    href: isAuthenticated ? "/bills" : "/login?redirectTo=%2Fbills",
                  },
                  {
                    label: "Tariff Estimator",
                    href: isAuthenticated
                      ? "/tariffs"
                      : "/login?redirectTo=%2Ftariffs",
                  },
                  {
                    label: "AI Assistant",
                    href: isAuthenticated
                      ? "/assistant"
                      : "/login?redirectTo=%2Fassistant",
                  },
                ].map((quick) => (
                  <Link
                    key={quick.label}
                    href={quick.href}
                    className="rounded-md border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 py-1.5 font-mono text-xs text-[var(--ww-text-muted)] transition-colors hover:bg-[var(--ww-surface-hover)] hover:text-[var(--ww-text)]"
                  >
                    {quick.label}
                  </Link>
                ))}
              </div>

              <p className="mt-8 border-t border-[var(--border)] pt-6 font-mono text-[11px] text-[var(--ww-text-muted)]">
                &copy; {new Date().getFullYear()} WattWise. Soft Ivory &amp; Midnight
                Obsidian telemetry UI. Built from first principles.
              </p>
            </div>
          </FigmaSelectionFrame>
        </section>
      </main>
    </div>
  );
}
