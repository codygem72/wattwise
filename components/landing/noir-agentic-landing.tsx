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
    cursorColor: "#CDF22B",
    cursorLabel: "Bills Agent",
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
    cursorColor: "#38BDF8",
    cursorLabel: "Charts Agent",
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
    cursorColor: "#F59E0B",
    cursorLabel: "Anomaly Agent",
    desktopOnlyCursor: true,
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
    cursorColor: "#A855F7",
    cursorLabel: "Forecast Agent",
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
    cursorColor: "#EC4899",
    cursorLabel: "Voice Agent",
    desktopOnlyCursor: true,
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
    cursorColor: "#22C55E",
    cursorLabel: "PDF & API Agent",
    desktopOnlyCursor: true,
  },
] as const;

interface BuildCursorSpec {
  label: string;
  color: string;
  desktopOnly?: boolean;
  startX?: number;
  startY?: number;
  endX?: number;
  endY?: number;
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

interface BuildController {
  heroProgress: number;
  reducedMotion: boolean;
  allBuilt: boolean;
  subscribe: (id: string, getEl: () => HTMLElement | null, isHero?: boolean, heroDelay?: number) => () => void;
  getProgress: (id: string) => number;
}

/**
 * Central high-water scroll/build registry:
 * - Below-the-fold parts start building when their bottom enters the screen
 *   and reach 100% when they cross 60% up from the bottom of the screen.
 * - Initial hero parts animate smoothly on first load (not waiting for bottom scroll).
 * - Last-screen bottom guard completes elements when the document cannot scroll further.
 * - Strictly monotonic latch: once a part reaches 100%, it stays built forever and
 *   its cursor disappears permanently (and all cursors disappear once website = 100%).
 */
function useAgentBuildController(reducedMotion: boolean): BuildController {
  const partsRef = React.useRef<
    Map<
      string,
      {
        getEl: () => HTMLElement | null;
        isHero: boolean;
        heroDelay: number;
        maxP: number;
      }
    >
  >(new Map());

  const [progressSnapshot, setProgressSnapshot] = React.useState<
    Record<string, number>
  >({});
  const [heroClock, setHeroClock] = React.useState(reducedMotion ? 1 : 0);
  const completedWebsiteRef = React.useRef(reducedMotion);
  const [allCompletedState, setAllCompletedState] =
    React.useState(reducedMotion);

  // Smooth initial Hero assembly on page load (~1.75s)
  React.useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;
    let raf = 0;
    const start = performance.now();
    const duration = 1750;

    const tick = (now: number) => {
      const t = clamp01((now - start) / duration);
      setHeroClock(t);
      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [reducedMotion]);

  // Recalculate individual element scroll progress in a single RAF pass
  const recomputeAll = React.useCallback(() => {
    if (reducedMotion || typeof window === "undefined") return;

    const vh = window.innerHeight || 800;
    const docHeight = document.documentElement?.scrollHeight || vh;
    const scrollY = window.scrollY || 0;
    const remainingScroll = Math.max(0, docHeight - (scrollY + vh));

    let changed = false;
    const nextSnapshot: Record<string, number> = {};

    partsRef.current.forEach((entry, id) => {
      if (entry.maxP >= 1) {
        nextSnapshot[id] = 1;
        return;
      }

      let raw = 0;
      if (entry.isHero) {
        raw = clamp01((heroClock - entry.heroDelay) / 0.55);
      } else {
        const el = entry.getEl();
        if (el) {
          const rect = el.getBoundingClientRect();
          // Trigger as bottom enters screen (y = vh) -> complete at 60% from bottom (y = 0.40 * vh)
          const triggerY = rect.top + Math.min(rect.height * 0.25, 44);
          const scrollP = clamp01((vh - triggerY) / (vh * 0.6));

          // Last slide / bottom of page exception when website can't scroll any more
          const bottomBoost =
            remainingScroll <= 120 && rect.top < vh * 0.98
              ? clamp01(1 - remainingScroll / 120)
              : 0;

          raw = Math.max(scrollP, bottomBoost);
          if (remainingScroll <= 4 && rect.top < vh) {
            raw = 1;
          }
        }
      }

      const latched = raw >= 0.985 ? 1 : Math.max(entry.maxP, raw);
      if (latched !== entry.maxP) {
        entry.maxP = latched;
        changed = true;
      }
      nextSnapshot[id] = entry.maxP;
    });

    if (changed) {
      setProgressSnapshot(nextSnapshot);
      const vals = Object.values(nextSnapshot);
      if (
        !completedWebsiteRef.current &&
        vals.length >= partsRef.current.size &&
        partsRef.current.size > 0 &&
        vals.every((v) => v >= 1)
      ) {
        completedWebsiteRef.current = true;
        setAllCompletedState(true);
      }
    }
  }, [heroClock, reducedMotion]);

  React.useEffect(() => {
    if (reducedMotion || typeof window === "undefined") return;

    let rafId = 0;
    const schedule = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        recomputeAll();
      });
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [recomputeAll, reducedMotion]);

  const subscribe = React.useCallback(
    (
      id: string,
      getEl: () => HTMLElement | null,
      isHero = false,
      heroDelay = 0,
    ) => {
      const existing = partsRef.current.get(id);
      const initialMax =
        reducedMotion || completedWebsiteRef.current ? 1 : (existing?.maxP ?? 0);
      partsRef.current.set(id, {
        getEl,
        isHero,
        heroDelay,
        maxP: initialMax,
      });
      return () => {
        partsRef.current.delete(id);
      };
    },
    [reducedMotion],
  );

  const getProgress = React.useCallback(
    (id: string) => {
      if (reducedMotion || allCompletedState) return 1;
      return progressSnapshot[id] ?? 0;
    },
    [allCompletedState, progressSnapshot, reducedMotion],
  );

  const allBuilt = reducedMotion || allCompletedState;

  return React.useMemo(
    () => ({
      heroProgress: heroClock,
      reducedMotion,
      allBuilt,
      subscribe,
      getProgress,
    }),
    [heroClock, reducedMotion, allBuilt, subscribe, getProgress],
  );
}

function AgentBuildable({
  id,
  controller,
  sizeLabel,
  cursor,
  isHero = false,
  heroDelay = 0,
  className,
  style,
  children,
}: {
  id: string;
  controller: BuildController;
  sizeLabel: string;
  cursor: BuildCursorSpec;
  isHero?: boolean;
  heroDelay?: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    return controller.subscribe(id, () => ref.current, isHero, heroDelay);
  }, [controller, heroDelay, id, isHero]);

  const p = controller.getProgress(id);
  const isComplete = controller.allBuilt || p >= 1;
  const frameOpacity = isComplete ? 0 : clamp01(1 - (p - 0.65) / 0.3);
  const moveP = easeOutCubic(p);

  const curX = lerp(cursor.startX ?? 88, cursor.endX ?? 12, moveP);
  const curY =
    lerp(cursor.startY ?? 90, cursor.endY ?? 14, moveP) +
    Math.sin(moveP * Math.PI) * -6;

  return (
    <div
      ref={ref}
      style={{
        opacity: isComplete ? 1 : lerp(0.2, 1, moveP),
        transform: isComplete
          ? undefined
          : `translate3d(0, ${lerp(14, 0, moveP).toFixed(1)}px, 0) scale(${lerp(0.975, 1, moveP).toFixed(3)})`,
        ...style,
      }}
      className={cn("relative will-change-transform", className)}
    >
      {children}

      {/* Figma Selection Wireframe Outline */}
      {!isComplete && frameOpacity > 0.02 ? (
        <div
          aria-hidden="true"
          style={{ opacity: frameOpacity }}
          className="pointer-events-none absolute -inset-1 z-10 border border-[#2563EB]"
        >
          <span className="absolute -left-1 -top-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -right-1 -top-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -bottom-1 -left-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -bottom-1 -right-1 h-2 w-2 border border-[#2563EB] bg-white" />
          <span className="absolute -bottom-4 left-1/2 -translate-x-1/2 rounded bg-[#2563EB] px-1.5 py-0.5 font-mono text-[9px] font-semibold leading-none text-white whitespace-nowrap">
            {sizeLabel}
          </span>
        </div>
      ) : null}

      {/* Individual Part Cursor: active ONLY while this specific part is building */}
      {!isComplete && p > 0.01 ? (
        <div
          aria-hidden="true"
          style={{
            left: `${curX}%`,
            top: `${curY}%`,
            opacity: p > 0.86 ? clamp01((1 - p) / 0.14) : 1,
            transform: "translate(-3px, -3px)",
          }}
          className={cn(
            "pointer-events-none absolute z-20 will-change-transform",
            cursor.desktopOnly ? "hidden md:block" : "block",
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
                fill={cursor.color}
                stroke="#08090B"
                strokeWidth="1.25"
                strokeLinejoin="round"
              />
            </svg>
            <span
              style={{ backgroundColor: cursor.color }}
              className="mt-2 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold leading-none text-[#08090B] shadow-sm whitespace-nowrap"
            >
              {cursor.label}
            </span>
          </div>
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

  const controller = useAgentBuildController(reducedMotion);

  const [activeLayerId, setActiveLayerId] = React.useState<string>("L1");
  const [matrixFilter, setMatrixFilter] = React.useState<
    "All" | "Core Analytics" | "AI & Automation"
  >("All");
  const [copiedUrl, setCopiedUrl] = React.useState(false);

  // Prevent reload hash-jump flicker (#matrix -> #about) and keep URL clean
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash) {
      window.history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
      window.scrollTo({ top: 0, behavior: "auto" });
    }
  }, []);

  const smoothScrollRafRef = React.useRef<number>(0);

  // Cancel in-flight smooth scroll if user interrupts manually
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const cancelNavScroll = () => {
      if (smoothScrollRafRef.current) {
        window.cancelAnimationFrame(smoothScrollRafRef.current);
        smoothScrollRafRef.current = 0;
      }
    };
    window.addEventListener("wheel", cancelNavScroll, { passive: true });
    window.addEventListener("touchstart", cancelNavScroll, { passive: true });
    return () => {
      cancelNavScroll();
      window.removeEventListener("wheel", cancelNavScroll);
      window.removeEventListener("touchstart", cancelNavScroll);
    };
  }, []);

  const handleSmoothNav = (sectionId: string) => {
    if (typeof document === "undefined" || typeof window === "undefined") return;
    const target = document.getElementById(sectionId);
    if (!target) return;

    const targetTop = Math.max(
      0,
      target.getBoundingClientRect().top + window.scrollY - 96,
    );

    if (reducedMotion || typeof window.requestAnimationFrame !== "function") {
      window.scrollTo({ top: targetTop, behavior: "auto" });
      return;
    }

    if (smoothScrollRafRef.current) {
      window.cancelAnimationFrame(smoothScrollRafRef.current);
      smoothScrollRafRef.current = 0;
    }

    const startY = window.scrollY || 0;
    const distance = targetTop - startY;
    if (Math.abs(distance) < 4) return;

    const duration = 680;
    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = clamp01(elapsed / duration);
      // Cubic slow-in, slow-out easing for silky navbar travel
      const eased =
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo(0, startY + distance * eased);
      if (t < 1) {
        smoothScrollRafRef.current = window.requestAnimationFrame(step);
      } else {
        smoothScrollRafRef.current = 0;
      }
    };

    smoothScrollRafRef.current = window.requestAnimationFrame(step);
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

  const fullPitch =
    "Tracking 24/7 verified electricity bills, deterministic anomaly baselines, and tariff cost simulations from first principles — zero guesswork, total clarity.";
  const pitchP = controller.getProgress("hero-pitch");
  const typedPitchChars = Math.floor(
    lerp(42, fullPitch.length, easeOutCubic(pitchP)),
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
        <AgentBuildable
          id="nav-capsule"
          controller={controller}
          isHero
          heroDelay={0}
          sizeLabel="547 × 61"
          cursor={{
            label: "Nav Agent",
            color: "#CDF22B",
            startX: 12,
            startY: 85,
            endX: 88,
            endY: 20,
          }}
        >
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
              <button
                type="button"
                onClick={() => handleSmoothNav("about")}
                className="transition-colors hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                About
              </button>
              <button
                type="button"
                onClick={() => handleSmoothNav("engine")}
                className="transition-colors hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                Engine
              </button>
              <button
                type="button"
                onClick={() => handleSmoothNav("matrix")}
                className="transition-colors hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                Matrix
              </button>
              <button
                type="button"
                onClick={() => handleSmoothNav("access")}
                className="transition-colors hover:text-[var(--ww-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
              >
                Access
              </button>
            </div>

            <div className="flex items-center gap-2">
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
        </AgentBuildable>
      </header>

      <main className="mx-auto max-w-6xl space-y-24 px-4 pb-20 pt-10 sm:px-6 lg:px-8">
        {/* SECTION 1: HERO 3-COLUMN GRID (Initial auto-build on load, never stuck waiting for bottom scroll) */}
        <section id="about" className="scroll-mt-24 space-y-8">
          <div className="grid items-start gap-8 lg:grid-cols-12">
            {/* Left Column: Script + Display Logo + Pill + Pitch + CTAs */}
            <div className="space-y-5 lg:col-span-5">
              <AgentBuildable
                id="hero-title"
                controller={controller}
                isHero
                heroDelay={0.05}
                sizeLabel="216 × 103"
                cursor={{
                  label: "Logo Agent",
                  color: "#EF4444",
                  startX: 85,
                  startY: 85,
                  endX: 16,
                  endY: 16,
                }}
              >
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
              </AgentBuildable>

              <AgentBuildable
                id="hero-pill"
                controller={controller}
                isHero
                heroDelay={0.14}
                sizeLabel="364 × 35"
                cursor={{
                  label: "Badge Agent",
                  color: "#38BDF8",
                  startX: 90,
                  startY: 70,
                  endX: 18,
                  endY: 18,
                  desktopOnly: true,
                }}
              >
                <div className="inline-flex items-center gap-2 rounded border border-[var(--border)] bg-[var(--ww-surface)] px-3 py-1.5 font-mono text-[11px] uppercase tracking-widest text-[var(--ww-text-muted)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#CDF22B] ring-1 ring-[#08090B]/30" />
                  <span>ENERGY ARCHITECT &amp; ANOMALY ENGINE</span>
                </div>
              </AgentBuildable>

              <AgentBuildable
                id="hero-pitch"
                controller={controller}
                isHero
                heroDelay={0.22}
                sizeLabel="410 × 68"
                cursor={{
                  label: "Type Agent",
                  color: "#A855F7",
                  startX: 8,
                  startY: 20,
                  endX: 86,
                  endY: 75,
                }}
              >
                <p className="min-h-[4.25rem] max-w-md text-sm leading-relaxed text-[var(--ww-text-muted)]">
                  {fullPitch.slice(0, typedPitchChars)}
                  {!controller.allBuilt && typedPitchChars < fullPitch.length ? (
                    <span
                      aria-hidden="true"
                      className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[#2563EB] align-middle"
                    />
                  ) : null}
                </p>
              </AgentBuildable>

              <AgentBuildable
                id="hero-ctas"
                controller={controller}
                isHero
                heroDelay={0.30}
                sizeLabel="340 × 44"
                cursor={{
                  label: "CTA Agent",
                  color: "#22C55E",
                  startX: 72,
                  startY: 92,
                  endX: 28,
                  endY: 24,
                  desktopOnly: true,
                }}
              >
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
                  <button
                    type="button"
                    onClick={() => handleSmoothNav("engine")}
                    className="inline-flex h-10 items-center rounded border border-[var(--border)] bg-[var(--ww-surface)] px-5 font-mono text-xs font-semibold uppercase tracking-wider text-[var(--ww-text)] transition-colors hover:bg-[var(--ww-surface-hover)]"
                  >
                    EXPLORE ARCHITECTURE
                  </button>
                </div>
              </AgentBuildable>

              <AgentBuildable
                id="hero-stats"
                controller={controller}
                isHero
                heroDelay={0.38}
                sizeLabel="380 × 58"
                cursor={{
                  label: "KPI Agent",
                  color: "#F59E0B",
                  startX: 10,
                  startY: 90,
                  endX: 84,
                  endY: 20,
                  desktopOnly: true,
                }}
              >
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
              </AgentBuildable>
            </div>

            {/* Center Column: Offset Neon-Lime & Midnight Op-Art Telemetry Card */}
            <div className="lg:col-span-3">
              <AgentBuildable
                id="hero-artwork"
                controller={controller}
                isHero
                heroDelay={0.18}
                sizeLabel="280 × 360"
                className="mx-auto max-w-[300px]"
                cursor={{
                  label: "Artwork Agent",
                  color: "#EC4899",
                  startX: 85,
                  startY: 12,
                  endX: 25,
                  endY: 64,
                }}
              >
                <div className="relative pb-4 pr-3">
                  <div
                    aria-hidden="true"
                    className="absolute bottom-4 right-0 left-3 top-3 rounded-sm bg-[#CDF22B]"
                  />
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

                  <div className="relative z-10 -mt-3 ml-2 inline-flex items-center gap-1.5 border border-[#CDF22B]/50 bg-[#08090B] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F3]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#CDF22B]" />
                    <span>VERIFIED TELEMETRY ACTIVE</span>
                  </div>
                </div>
              </AgentBuildable>
            </div>

            {/* Right Column: 3 Individual Blueprint Cards + Tech Stack Chips */}
            <div className="space-y-3 lg:col-span-4">
              {[
                {
                  id: "hero-card-1",
                  delay: 0.12,
                  color: "#38BDF8",
                  label: "Ingestion Agent",
                  num: "01.",
                  badge: "INGESTION",
                  title: "Verified Bill Ledger",
                  desc: "Hybrid PDF/image extraction and manual billing entry gated by human review.",
                },
                {
                  id: "hero-card-2",
                  delay: 0.24,
                  color: "#CDF22B",
                  label: "Baseline Agent",
                  num: "02.",
                  badge: "ANALYTICS",
                  title: "Normalized Baseline",
                  desc: "Deterministic daily kWh trends and explicit multi-currency cost summaries.",
                  desktopOnly: true,
                },
                {
                  id: "hero-card-3",
                  delay: 0.36,
                  color: "#F59E0B",
                  label: "Forecast Agent",
                  num: "03.",
                  badge: "FORECAST",
                  title: "Sub-Second Tariff Sim",
                  desc: "Progressive slab estimation and multi-day projection confidence bands.",
                  desktopOnly: true,
                },
              ].map((item) => (
                <AgentBuildable
                  key={item.id}
                  id={item.id}
                  controller={controller}
                  isHero
                  heroDelay={item.delay}
                  sizeLabel="380 × 106"
                  cursor={{
                    label: item.label,
                    color: item.color,
                    desktopOnly: item.desktopOnly,
                    startX: 12,
                    startY: 85,
                    endX: 84,
                    endY: 18,
                  }}
                >
                  <div className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface)] p-4 shadow-sm transition-colors hover:border-[#08090B]/40">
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
                </AgentBuildable>
              ))}

              <AgentBuildable
                id="hero-stack"
                controller={controller}
                isHero
                heroDelay={0.42}
                sizeLabel="380 × 62"
                cursor={{
                  label: "Stack Agent",
                  color: "#A855F7",
                  startX: 82,
                  startY: 80,
                  endX: 18,
                  endY: 20,
                  desktopOnly: true,
                }}
              >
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
              </AgentBuildable>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[var(--border)] pt-3 font-mono text-[11px] uppercase tracking-widest text-[var(--ww-text-muted)]">
            <span>{"// 01.00 SEC_OVERVIEW"}</span>
            <span>INDEX [01 / 05]</span>
          </div>
        </section>

        {/* SECTION 2: PHILOSOPHY (INDIVIDUAL SCROLL-DRIVEN BUILD: BOTTOM -> 60% FROM BOTTOM) */}
        <section className="space-y-4">
          <AgentBuildable
            id="phil-heading"
            controller={controller}
            sizeLabel="320 × 64"
            cursor={{
              label: "Heading Agent",
              color: "#EF4444",
              startX: 8,
              startY: 80,
              endX: 80,
              endY: 16,
            }}
          >
            <div className="space-y-1">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[var(--ww-accent)]">
                SYSTEM PHILOSOPHY
              </p>
              <h2 className="text-3xl font-bold tracking-tight text-[var(--ww-text)]">
                Built for Clarity &amp; Truth
              </h2>
            </div>
          </AgentBuildable>

          <div className="grid gap-8 rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-6 shadow-sm sm:p-8 lg:grid-cols-12">
            <div className="space-y-4 text-sm leading-relaxed text-[var(--ww-text-muted)] lg:col-span-7">
              <AgentBuildable
                id="phil-prose"
                controller={controller}
                sizeLabel="560 × 120"
                cursor={{
                  label: "Copy Agent",
                  color: "#CDF22B",
                  startX: 12,
                  startY: 88,
                  endX: 86,
                  endY: 22,
                }}
              >
                <div className="space-y-4">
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
                </div>
              </AgentBuildable>

              <AgentBuildable
                id="phil-quote"
                controller={controller}
                sizeLabel="540 × 58"
                cursor={{
                  label: "Callout Agent",
                  color: "#38BDF8",
                  startX: 82,
                  startY: 85,
                  endX: 14,
                  endY: 25,
                  desktopOnly: true,
                }}
              >
                <blockquote className="border-l-2 border-[#08090B] bg-[var(--ww-lime)]/20 py-2 pl-4 pr-3 text-sm italic text-[var(--ww-text)]">
                  &ldquo;AI assists extraction and conversation — never guesses a
                  single kilowatt-hour or tampers with financial totals.&rdquo;
                </blockquote>
              </AgentBuildable>
            </div>

            <div className="space-y-4 lg:col-span-5">
              {[
                {
                  id: "phil-ax-1",
                  color: "#22C55E",
                  label: "Axiom 01 Agent",
                  idx: "01",
                  title: "Verified-Only Analytics",
                  desc: "Needs-review bills remain isolated until you confirm provider dates, units, and totals.",
                },
                {
                  id: "phil-ax-2",
                  color: "#A855F7",
                  label: "Axiom 02 Agent",
                  idx: "02",
                  title: "Deterministic Explanations",
                  desc: "Anomalies surface exact baseline windows, percentage deltas, and source period evidence.",
                  desktopOnly: true,
                },
                {
                  id: "phil-ax-3",
                  color: "#F59E0B",
                  label: "Axiom 03 Agent",
                  idx: "03",
                  title: "Zero Server Key Exposure",
                  desc: "Groq credentials and service keys remain strictly server-side behind per-user RLS.",
                  desktopOnly: true,
                },
              ].map((axiom) => (
                <AgentBuildable
                  key={axiom.id}
                  id={axiom.id}
                  controller={controller}
                  sizeLabel="380 × 54"
                  cursor={{
                    label: axiom.label,
                    color: axiom.color,
                    desktopOnly: axiom.desktopOnly,
                    startX: 86,
                    startY: 80,
                    endX: 16,
                    endY: 18,
                  }}
                >
                  <div className="flex items-start gap-3">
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
                </AgentBuildable>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 3: INTERACTIVE 6-LAYER ENGINE INSPECTOR */}
        <section id="engine" className="scroll-mt-24 space-y-5">
          <AgentBuildable
            id="eng-header"
            controller={controller}
            sizeLabel="620 × 104"
            cursor={{
              label: "Header Agent",
              color: "#CDF22B",
              startX: 8,
              startY: 85,
              endX: 72,
              endY: 22,
            }}
          >
            <div className="space-y-4">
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
            </div>
          </AgentBuildable>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { id: "eng-stat-1", metric: "6", label: "Engine Layers", color: "#38BDF8", cursorLabel: "Metric 01" },
              { id: "eng-stat-2", metric: "48", label: "Verified Test Suites", color: "#CDF22B", cursorLabel: "Metric 02" },
              { id: "eng-stat-3", metric: "30d / 90d", label: "Forecast Horizons", color: "#F59E0B", cursorLabel: "Metric 03", desktopOnly: true },
              { id: "eng-stat-4", metric: "Multi-LLM", label: "Text + Vision Routing", color: "#EC4899", cursorLabel: "Metric 04", desktopOnly: true },
            ].map((stat, idx) => (
              <AgentBuildable
                key={stat.id}
                id={stat.id}
                controller={controller}
                sizeLabel="236 × 94"
                cursor={{
                  label: stat.cursorLabel,
                  color: stat.color,
                  desktopOnly: stat.desktopOnly,
                  startX: 14,
                  startY: 85,
                  endX: 82,
                  endY: 18,
                }}
              >
                <div className="rounded-lg border border-[var(--border)] bg-[var(--ww-surface)] p-5 text-center shadow-sm">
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
              </AgentBuildable>
            ))}
          </div>

          <AgentBuildable
            id="eng-tabs"
            controller={controller}
            sizeLabel="1024 × 192"
            cursor={{
              label: "Tabs & Panel Agent",
              color: "#A855F7",
              startX: 10,
              startY: 78,
              endX: 86,
              endY: 22,
            }}
          >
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
          </AgentBuildable>
        </section>

        {/* SECTION 4: CAPABILITY MATRIX GRID (INDIVIDUAL CARDS BUILT BY INDIVIDUAL CURSORS) */}
        <section id="matrix" className="scroll-mt-24 space-y-5">
          <AgentBuildable
            id="mat-header"
            controller={controller}
            sizeLabel="540 × 84"
            cursor={{
              label: "Matrix Agent",
              color: "#38BDF8",
              startX: 12,
              startY: 82,
              endX: 78,
              endY: 18,
            }}
          >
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
          </AgentBuildable>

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

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMatrix.map((mod) => {
              const href = isAuthenticated ? mod.hrefAuth : mod.hrefGuest;
              return (
                <AgentBuildable
                  key={mod.id}
                  id={`mat-${mod.id}`}
                  controller={controller}
                  sizeLabel="326 × 188"
                  cursor={{
                    label: mod.cursorLabel,
                    color: mod.cursorColor,
                    desktopOnly: "desktopOnlyCursor" in mod ? mod.desktopOnlyCursor : false,
                    startX: 16,
                    startY: 85,
                    endX: 84,
                    endY: 16,
                  }}
                >
                  <Link
                    href={href}
                    className="group flex h-full flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--ww-surface)] p-5 shadow-sm transition-colors hover:border-[#08090B]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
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
                </AgentBuildable>
              );
            })}
          </div>
        </section>

        {/* SECTION 5: DIRECT ACCESS CTA CARD (LAST-SCREEN COMPLETION HANDLED) */}
        <section id="access" className="scroll-mt-24">
          <div className="mx-auto max-w-3xl rounded-2xl border border-[var(--border)] bg-[var(--ww-surface)] px-6 py-12 text-center shadow-sm sm:px-10">
            <AgentBuildable
              id="acc-headline"
              controller={controller}
              sizeLabel="480 × 112"
              cursor={{
                label: "Headline Agent",
                color: "#F59E0B",
                startX: 14,
                startY: 80,
                endX: 84,
                endY: 16,
              }}
            >
              <div>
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
              </div>
            </AgentBuildable>

            <AgentBuildable
              id="acc-cta"
              controller={controller}
              sizeLabel="440 × 52"
              className="mx-auto mt-7 inline-block"
              cursor={{
                label: "Launch Agent",
                color: "#CDF22B",
                startX: 84,
                startY: 82,
                endX: 16,
                endY: 22,
              }}
            >
              <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--ww-bg)] p-2">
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
            </AgentBuildable>

            <AgentBuildable
              id="acc-footer"
              controller={controller}
              sizeLabel="520 × 84"
              cursor={{
                label: "Footer Agent",
                color: "#38BDF8",
                startX: 12,
                startY: 80,
                endX: 86,
                endY: 24,
                desktopOnly: true,
              }}
            >
              <div>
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
            </AgentBuildable>
          </div>
        </section>
      </main>
    </div>
  );
}
