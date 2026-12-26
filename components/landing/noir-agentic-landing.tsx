"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme/theme-provider";
import { cn } from "@/lib/utils";

export interface NoirAgenticLandingProps {
  isAuthenticated: boolean;
  userEmail?: string | null;
}

const TOTAL_LAYERS = 64;

const ENGINE_LAYERS = [
  {
    id: "L1",
    tab: "L1: OCR & PDF",
    code: "LAYER 01 // DOCUMENT INGESTION",
    title: "Deterministic PDF Text & Vision Fallback Extraction",
    description:
      "Extracts raw billing period dates, kWh units, currency, and totals locally via unpdf before falling back to vision parsing—keeping storage private inside your account bucket.",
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

interface SwarmCursorSpec {
  id: string;
  color: string;
  baseX: number;
  baseY: number;
  dx: number;
  dy: number;
  showUntilLayer: number;
  desktopOnly?: boolean;
}

const SWARM_CURSORS: SwarmCursorSpec[] = [
  { id: "c1", color: "#EF233C", baseX: 8, baseY: 20, dx: 18, dy: 8, showUntilLayer: 58 },
  { id: "c2", color: "#38BDF8", baseX: 29, baseY: 16, dx: 14, dy: 12, showUntilLayer: 60 },
  { id: "c3", color: "#A855F7", baseX: 49, baseY: 36, dx: -10, dy: 16, showUntilLayer: 62 },
  { id: "c4", color: "#22C55E", baseX: 74, baseY: 24, dx: 12, dy: 14, showUntilLayer: 62 },
  { id: "c5", color: "#F59E0B", baseX: 86, baseY: 42, dx: -14, dy: 10, showUntilLayer: 63, desktopOnly: true },
  { id: "c6", color: "#EC4899", baseX: 24, baseY: 54, dx: 16, dy: -8, showUntilLayer: 61, desktopOnly: true },
  { id: "c7", color: "#3B82F6", baseX: 62, baseY: 58, dx: 12, dy: -12, showUntilLayer: 63, desktopOnly: true },
  { id: "c8", color: "#10B981", baseX: 44, baseY: 72, dx: -12, dy: 9, showUntilLayer: 64, desktopOnly: true },
  { id: "c9", color: "#EF233C", baseX: 78, baseY: 74, dx: -16, dy: -6, showUntilLayer: 64, desktopOnly: true },
  { id: "c10", color: "#F59E0B", baseX: 14, baseY: 78, dx: 11, dy: -10, showUntilLayer: 59 },
  { id: "c11", color: "#A855F7", baseX: 55, baseY: 14, dx: 10, dy: 14, showUntilLayer: 56, desktopOnly: true },
  { id: "c12", color: "#38BDF8", baseX: 91, baseY: 64, dx: -14, dy: -8, showUntilLayer: 64, desktopOnly: true },
];

const AGENT_AVATARS = [
  { letter: "R", bg: "#22C55E" },
  { letter: "G", bg: "#3B82F6" },
  { letter: "F", bg: "#F59E0B" },
  { letter: "S", bg: "#EF233C" },
  { letter: "H", bg: "#A855F7" },
] as const;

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

function FigmaWireframeBox({
  active,
  sizeLabel,
  className,
  children,
}: {
  active: boolean;
  sizeLabel: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("relative", className)}>
      {children}
      {active ? (
        <div
          aria-hidden="true"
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

export function NoirAgenticLanding({
  isAuthenticated,
  userEmail,
}: NoirAgenticLandingProps) {
  const reducedMotion = React.useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot,
  );

  const [layersBuilt, setLayersBuilt] = React.useState(
    reducedMotion ? TOTAL_LAYERS : 0,
  );
  const [speedMultiplier, setSpeedMultiplier] = React.useState<1 | 2>(1);
  const [soundEnabled, setSoundEnabled] = React.useState(false);
  const [hudDismissed, setHudDismissed] = React.useState(false);
  const [activeLayerId, setActiveLayerId] = React.useState<string>("L1");
  const [matrixFilter, setMatrixFilter] = React.useState<
    "All" | "Core Analytics" | "AI & Automation"
  >("All");
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  const effectiveLayers = reducedMotion ? TOTAL_LAYERS : layersBuilt;
  const isComplete = effectiveLayers >= TOTAL_LAYERS;
  const progressFraction = effectiveLayers / TOTAL_LAYERS;

  const playSoftTick = React.useCallback(() => {
    if (!soundEnabled || typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 520;
      gain.gain.setValueAtTime(0.02, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 120);
    } catch {
      // Audio playback blocked or unavailable
    }
  }, [soundEnabled]);

  React.useEffect(() => {
    if (reducedMotion || effectiveLayers >= TOTAL_LAYERS) return;

    const intervalMs = speedMultiplier === 2 ? 42 : 76;
    const id = window.setInterval(() => {
      setLayersBuilt((prev) => {
        if (prev >= TOTAL_LAYERS) return TOTAL_LAYERS;
        const step = prev < 20 ? 1 : 2;
        const next = Math.min(TOTAL_LAYERS, prev + step);
        if (next % 6 === 0) playSoftTick();
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(id);
  }, [reducedMotion, effectiveLayers, speedMultiplier, playSoftTick]);

  const handleGoLive = () => {
    setLayersBuilt(TOTAL_LAYERS);
  };

  const handleReplay = () => {
    setLayersBuilt(0);
  };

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

  const stageNavReady = effectiveLayers >= 8;
  const stageHeroLeftReady = effectiveLayers >= 18;
  const stageHeroArtworkReady = effectiveLayers >= 30;
  const stageHeroCardsReady = effectiveLayers >= 42;
  const stageSectionsReady = effectiveLayers >= 54;

  const fullPitch =
    "Tracking 24/7 verified electricity bills, deterministic anomaly baselines, and tariff cost simulations from first principles — zero guesswork, total clarity.";
  const typedPitchCount = stageHeroLeftReady
    ? fullPitch.length
    : Math.floor((effectiveLayers / 18) * fullPitch.length);

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[var(--background)] text-[var(--foreground)] selection:bg-[#EF233C] selection:text-white">
      {/* Background Blueprint Faint Outlined Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-10 flex justify-center overflow-hidden select-none"
      >
        <span
          className="text-[clamp(4.5rem,17vw,14rem)] font-black uppercase leading-none tracking-tighter opacity-75"
          style={{
            color: "transparent",
            WebkitTextStroke: "1.25px rgba(239, 35, 60, 0.24)",
          }}
        >
          WATTWISE
        </span>
      </div>

      {/* Multi-Agent Cursor Swarm Overlay (non-blocking) */}
      {!reducedMotion && !isComplete ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
        >
          {SWARM_CURSORS.map((cursor, index) => {
            if (effectiveLayers >= cursor.showUntilLayer) return null;
            const wave = Math.sin(progressFraction * Math.PI * 3 + index);
            const leftPct = Math.max(
              3,
              Math.min(95, cursor.baseX + cursor.dx * wave),
            );
            const topPct = Math.max(
              6,
              Math.min(88, cursor.baseY + cursor.dy * Math.cos(progressFraction * Math.PI * 2 + index)),
            );
            return (
              <div
                key={cursor.id}
                className={cn(
                  "absolute transition-all duration-150 ease-out",
                  cursor.desktopOnly ? "hidden md:block" : "block",
                )}
                style={{
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                }}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 18 18"
                  fill="none"
                  className="drop-shadow-[0_2px_6px_rgba(0,0,0,0.65)]"
                >
                  <path
                    d="M2.5 2L14.5 7.4L9.2 9.5L7.1 14.8L2.5 2Z"
                    fill={cursor.color}
                    stroke="#050506"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            );
          })}
        </div>
      ) : null}

      {/* Floating Capsule Top Navigation */}
      <header className="sticky top-4 z-40 mx-auto max-w-4xl px-4">
        <FigmaWireframeBox active={!stageNavReady} sizeLabel="547 × 61">
          <nav
            aria-label="Primary landing navigation"
            className={cn(
              "flex items-center justify-between gap-3 rounded-full border border-[var(--border)] bg-[var(--ww-surface)]/92 px-3 py-1.5 shadow-[0_14px_40px_rgba(0,0,0,0.45)] backdrop-blur-md transition-opacity duration-300",
              stageNavReady ? "opacity-100" : "opacity-85",
            )}
          >
            <Link
              href={isAuthenticated ? "/dashboard" : "/"}
              className="flex items-center gap-2.5 rounded-full pl-0.5 pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EF233C] text-xs font-black text-white shadow-[0_2px_10px_rgba(239,35,60,0.45)]">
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
              <span className="hidden items-center gap-1.5 text-[11px] font-medium text-[var(--ww-text-muted)] sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C]" />
                {isAuthenticated ? "Signed in" : "Live"}
              </span>
              <Link
                href={isAuthenticated ? "/dashboard" : "/login"}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 font-mono text-[11px] font-semibold tracking-wide text-[var(--ww-text)] underline decoration-[#EF233C] underline-offset-4 transition-colors hover:border-[#EF233C]/60"
              >
                <span>{isAuthenticated ? "DASHBOARD" : "DISPATCH"}</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
              <ThemeToggle />
            </div>
          </nav>
        </FigmaWireframeBox>
      </header>

      <main className="mx-auto max-w-6xl space-y-20 px-4 pb-28 pt-10 sm:px-6 lg:px-8">
        {/* SECTION 1: HERO 3-COLUMN NOIR GRID */}
        <section id="about" className="space-y-8">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            {/* Left Column: Handwritten Script + Crimson Display Block + Pitch + CTAs */}
            <div className="space-y-5 lg:col-span-5">
              <FigmaWireframeBox active={!stageHeroLeftReady} sizeLabel="139 × 55">
                <div className="space-y-1.5">
                  <p className="font-script text-3xl text-[var(--ww-text)] sm:text-4xl">
                    Power, decoded.
                  </p>
                  <div className="inline-block bg-[#EF233C] px-4 py-1.5 shadow-[0_6px_24px_rgba(239,35,60,0.35)]">
                    <h1 className="text-4xl font-black uppercase tracking-tight text-white sm:text-5xl">
                      WATTWISE.
                    </h1>
                  </div>
                </div>
              </FigmaWireframeBox>

              <FigmaWireframeBox active={!stageHeroLeftReady} sizeLabel="364 × 35">
                <div className="inline-flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--ww-surface)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-[var(--ww-text-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C]" />
                  <span>ENERGY ARCHITECT &amp; ANOMALY ENGINE</span>
                </div>
              </FigmaWireframeBox>

              <p className="min-h-[4.25rem] max-w-md text-sm leading-relaxed text-[var(--ww-text-muted)]">
                {fullPitch.slice(0, typedPitchCount)}
                {typedPitchCount < fullPitch.length ? (
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#2563EB] align-middle"
                  />
                ) : null}
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={isAuthenticated ? "/dashboard" : "/login"}
                  className="inline-flex h-10 items-center gap-2 rounded border border-[#EF233C]/40 bg-[#EF233C] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-white shadow-[0_4px_20px_rgba(239,35,60,0.35)] transition-colors hover:bg-[#DC2626] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <span>
                    {isAuthenticated ? "OPEN WORKSPACE" : "INITIATE ACCESS"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
                <a
                  href="#engine"
                  className="inline-flex h-10 items-center rounded border border-[var(--border)] bg-[var(--ww-surface)] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ww-text)] transition-colors hover:border-[#EF233C]/60 hover:bg-[var(--ww-surface-elevated)]"
                >
                  EXPLORE ARCHITECTURE
                </a>
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-[var(--border)] pt-5">
                <div>
                  <p className="text-xl font-bold tabular-nums text-[#EF233C]">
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

            {/* Center Column: Iconic Offset Crimson-Framed Op-Art Telemetry Card */}
            <div className="lg:col-span-3">
              <FigmaWireframeBox
                active={!stageHeroArtworkReady}
                sizeLabel="280 × 360"
                className="mx-auto max-w-[300px]"
              >
                <div className="relative pb-4 pr-3">
                  {/* Offset Crimson Backing Block */}
                  <div
                    aria-hidden="true"
                    className="absolute bottom-4 right-0 left-3 top-3 rounded-sm bg-[#EF233C]"
                  />
                  {/* Duotone Noir Op-Art Telemetry Frame */}
                  <div className="relative overflow-hidden rounded-sm border border-[var(--border)] bg-[#090A0D] p-5 text-white shadow-2xl">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#8A8F98]">
                      <span>GRID TELEMETRY</span>
                      <span className="text-[#EF233C]">24/7</span>
                    </div>

                    <div className="my-5 flex items-center justify-center">
                      <svg
                        viewBox="0 0 180 180"
                        className="h-44 w-44"
                        role="img"
                        aria-label="WattWise energy telemetry illustration"
                      >
                        <defs>
                          <radialGradient id="noirGlow" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#EF233C" stopOpacity="0.45" />
                            <stop offset="70%" stopColor="#EF233C" stopOpacity="0.1" />
                            <stop offset="100%" stopColor="#090A0D" stopOpacity="0" />
                          </radialGradient>
                        </defs>
                        <circle cx="90" cy="90" r="82" fill="url(#noirGlow)" />
                        <circle
                          cx="90"
                          cy="90"
                          r="74"
                          fill="none"
                          stroke="#EF233C"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r="54"
                          fill="none"
                          stroke="#F5F5F7"
                          strokeOpacity="0.22"
                          strokeWidth="1"
                        />
                        <circle
                          cx="90"
                          cy="90"
                          r="34"
                          fill="none"
                          stroke="#EF233C"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M98 44 L66 96 H89 L81 136 L114 84 H91 L98 44 Z"
                          fill="#F5F5F7"
                          stroke="#EF233C"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 font-mono text-[10px]">
                      <div>
                        <span className="text-[#8A8F98]">DAILY AVG</span>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-white">
                          13.7 kWh
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[#8A8F98]">ANOMALIES</span>
                        <p className="mt-0.5 text-sm font-bold tabular-nums text-[#EF233C]">
                          0 OPEN
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Overlapping Bottom Status Tag */}
                  <div className="relative z-10 -mt-3 ml-2 inline-flex items-center gap-1.5 border border-[#EF233C]/40 bg-[#050506] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C]" />
                    <span>VERIFIED TELEMETRY ACTIVE</span>
                  </div>
                </div>
              </FigmaWireframeBox>
            </div>

            {/* Right Column: 3 Numbered Blueprint Cards + Tech Stack Chips */}
            <div className="space-y-3 lg:col-span-4">
              <FigmaWireframeBox active={!stageHeroCardsReady} sizeLabel="446 × 149">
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
                  ].map((item) => (
                    <div
                      key={item.num}
                      className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface)] p-4 transition-colors hover:border-[#EF233C]/50"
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
                  ))}
                </div>
              </FigmaWireframeBox>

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

        {/* SECTION 2: PHILOSOPHY & DETERMINISTIC PRINCIPLES */}
        <section className="space-y-4">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EF233C]">
            SYSTEM PHILOSOPHY
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[var(--ww-text)]">
            Built for Clarity &amp; Truth
          </h2>

          <FigmaWireframeBox active={!stageSectionsReady} sizeLabel="1024 × 240">
            <div className="grid gap-8 rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6 sm:p-8 lg:grid-cols-12">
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
                <blockquote className="border-l-2 border-[#EF233C] pl-4 text-sm italic text-[var(--ww-text)]">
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
                ].map((axiom) => (
                  <div key={axiom.idx} className="flex items-start gap-3">
                    <span className="mt-0.5 font-mono text-xs font-bold text-[#EF233C]">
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
                ))}
              </div>
            </div>
          </FigmaWireframeBox>
        </section>

        {/* SECTION 3: INTERACTIVE 6-LAYER ENGINE INSPECTOR */}
        <section id="engine" className="space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#EF233C]/35 bg-[#EF233C]/10 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#EF233C]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#EF233C]" />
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

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { metric: "6", label: "Engine Layers" },
              { metric: "48", label: "Verified Test Suites" },
              { metric: "30d / 90d", label: "Forecast Horizons" },
              { metric: "Multi-LLM", label: "Text + Vision Routing" },
            ].map((stat, i) => (
              <div
                key={stat.label}
                className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface)] p-5 text-center"
              >
                <p
                  className={cn(
                    "text-2xl font-bold tabular-nums",
                    i < 3 ? "text-[#EF233C]" : "text-[var(--ww-text)]",
                  )}
                >
                  {stat.metric}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[var(--ww-text-muted)]">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-3 pt-2">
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
                        ? "border-[#EF233C] bg-[#EF233C] font-semibold text-white"
                        : "border-[var(--border)] bg-[var(--ww-surface)] text-[var(--ww-text-muted)] hover:border-[#EF233C]/50 hover:text-[var(--ww-text)]",
                    )}
                  >
                    {layer.tab}
                  </button>
                );
              })}
            </div>

            <div
              role="tabpanel"
              className="rounded-xl border border-[#EF233C]/30 bg-[var(--ww-surface)] p-6"
            >
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#EF233C]">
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
        </section>

        {/* SECTION 4: CAPABILITY MATRIX GRID */}
        <section id="matrix" className="space-y-5">
          <div className="space-y-2">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EF233C]">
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
                        ? "border-[#EF233C] bg-[#EF233C] text-white"
                        : "border-[var(--border)] bg-[var(--ww-surface)] text-[var(--ww-text-muted)] hover:text-[var(--ww-text)]",
                    )}
                  >
                    {label}
                  </button>
                );
              },
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMatrix.map((mod) => {
              const href = isAuthenticated ? mod.hrefAuth : mod.hrefGuest;
              return (
                <Link
                  key={mod.id}
                  href={href}
                  className="group flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-5 transition-colors hover:border-[#EF233C]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                      <span className="rounded border border-[#EF233C]/40 bg-[#EF233C]/10 px-2 py-0.5 text-[10px] font-medium text-[#EF233C]">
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
        </section>

        {/* SECTION 5: DIRECT ACCESS CTA CARD */}
        <section id="access">
          <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--border)] bg-[var(--ww-surface)] px-6 py-12 text-center sm:px-10">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#EF233C]">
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
                  <Check className="h-3.5 w-3.5 text-[#22C55E]" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copiedUrl ? "Copied URL" : "Copy Live URL"}</span>
              </button>
              <Link
                href={isAuthenticated ? "/dashboard" : "/login"}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#EF233C] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626]"
              >
                <span>
                  {isAuthenticated ? "Open Dashboard" : "Sign in to Workspace"}
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {[
                { label: "Bills & OCR", href: isAuthenticated ? "/bills" : "/login?redirectTo=%2Fbills" },
                { label: "Tariff Estimator", href: isAuthenticated ? "/tariffs" : "/login?redirectTo=%2Ftariffs" },
                { label: "AI Assistant", href: isAuthenticated ? "/assistant" : "/login?redirectTo=%2Fassistant" },
              ].map((quick) => (
                <Link
                  key={quick.label}
                  href={quick.href}
                  className="rounded-md border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-3 py-1.5 font-mono text-xs text-[var(--ww-text-muted)] transition-colors hover:border-[#EF233C]/50 hover:text-[var(--ww-text)]"
                >
                  {quick.label}
                </Link>
              ))}
            </div>

            <p className="mt-8 border-t border-[var(--border)] pt-6 font-mono text-[11px] text-[var(--ww-text-muted)]">
              &copy; {new Date().getFullYear()} WattWise. Designed with Noir &amp;
              Crimson Op-Art. Built from first principles.
            </p>
          </div>
        </section>
      </main>

      {/* FLOATING BOTTOM AGENTIC BUILD HUD PILL */}
      {!hudDismissed ? (
        <div className="fixed bottom-4 left-1/2 z-40 w-max max-w-[94vw] -translate-x-1/2">
          <div className="flex flex-wrap items-center gap-2 rounded-full border border-[#262932] bg-[#0B0C0F]/95 px-3 py-1.5 text-xs text-[#F5F5F7] shadow-[0_12px_36px_rgba(0,0,0,0.65)] backdrop-blur-md">
            <div className="flex -space-x-1.5" aria-hidden="true">
              {AGENT_AVATARS.map((a) => (
                <span
                  key={a.letter}
                  className="flex h-5 w-5 items-center justify-center rounded-full border border-[#0B0C0F] text-[9px] font-bold text-white"
                  style={{ backgroundColor: a.bg }}
                >
                  {a.letter}
                </span>
              ))}
            </div>

            <span className="font-mono text-[11px] tabular-nums text-[#D1D5DB]">
              {isComplete ? (
                <>
                  Rebuilt by <strong className="text-white">12</strong> agents ·{" "}
                  <span className="text-[#EF233C]">64 / 64</span>
                </>
              ) : (
                <>
                  <strong className="text-white">12</strong> agents{" "}
                  <span className="text-white">{effectiveLayers}</span> /{" "}
                  {TOTAL_LAYERS} layers
                </>
              )}
            </span>

            <div className="hidden h-1 w-14 overflow-hidden rounded-full bg-[#1E2028] sm:block">
              <div
                className="h-full bg-[#2563EB] transition-all duration-100"
                style={{ width: `${Math.round(progressFraction * 100)}%` }}
              />
            </div>

            {!reducedMotion ? (
              <button
                type="button"
                onClick={() => setSpeedMultiplier((prev) => (prev === 1 ? 2 : 1))}
                className="rounded-full border border-[#262932] bg-[#12141A] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#D1D5DB] hover:text-white"
              >
                {speedMultiplier}x
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
              className="inline-flex items-center gap-1 rounded-full bg-[#2563EB] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#1D4ED8]"
            >
              {soundEnabled ? (
                <Volume2 className="h-3 w-3" aria-hidden="true" />
              ) : (
                <VolumeX className="h-3 w-3" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {soundEnabled ? "Audio On" : "Tap for sound"}
              </span>
            </button>

            {isComplete ? (
              <button
                type="button"
                onClick={handleReplay}
                className="inline-flex items-center gap-1 rounded-full border border-[#262932] bg-[#12141A] px-2.5 py-0.5 text-[11px] font-semibold text-[#F5F5F7] hover:border-[#EF233C]/60"
              >
                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                <span>Replay</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoLive}
                className="inline-flex items-center gap-1 rounded-full bg-[#EF233C] px-2.5 py-0.5 text-[11px] font-semibold text-white hover:bg-[#DC2626]"
              >
                <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                <span>Go live</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setHudDismissed(true)}
              aria-label="Close build status bar"
              className="ml-0.5 rounded-full px-1.5 py-0.5 text-[#8A8F98] hover:text-white"
            >
              &times;
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
