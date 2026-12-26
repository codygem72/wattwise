"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { Clock, Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export type WattWiseTheme = "light" | "dark";
export type WattWiseThemePreference = "auto" | WattWiseTheme;

export const THEME_STORAGE_KEY = "wattwise-theme";
export const THEME_PREFERENCE_STORAGE_KEY = "wattwise-theme-mode";
export const DAYLIGHT_START_HOUR = 6;
export const DAYLIGHT_END_HOUR = 18;

/**
 * Resolves theme from local wall-clock time:
 * - 06:00 through 17:59 -> Soft Ivory light theme
 * - 18:00 through 05:59 -> Midnight Black dark theme
 */
export function getTimeBasedTheme(date: Date = new Date()): WattWiseTheme {
  const hour = date.getHours();
  return hour >= DAYLIGHT_START_HOUR && hour < DAYLIGHT_END_HOUR
    ? "light"
    : "dark";
}

export function getMsUntilNextThemeBoundary(date: Date = new Date()): number {
  const next = new Date(date.getTime());
  const hour = date.getHours();
  if (hour < DAYLIGHT_START_HOUR) {
    next.setHours(DAYLIGHT_START_HOUR, 0, 0, 50);
  } else if (hour < DAYLIGHT_END_HOUR) {
    next.setHours(DAYLIGHT_END_HOUR, 0, 0, 50);
  } else {
    next.setDate(next.getDate() + 1);
    next.setHours(DAYLIGHT_START_HOUR, 0, 0, 50);
  }
  return Math.max(1000, next.getTime() - date.getTime());
}

interface ThemeContextValue {
  theme: WattWiseTheme;
  themePreference: WattWiseThemePreference;
  setTheme: (
    preference: WattWiseThemePreference,
    originEl?: HTMLElement | null,
  ) => void;
  toggleTheme: (originEl?: HTMLElement | null) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(
  theme: WattWiseTheme,
  preference: WattWiseThemePreference = "auto",
) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.themeMode = preference;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
}

function writeThemeCookies(
  theme: WattWiseTheme,
  preference: WattWiseThemePreference,
) {
  if (typeof document === "undefined") return;
  document.cookie = `${THEME_STORAGE_KEY}=${theme}; path=/; max-age=31536000; samesite=lax`;
  document.cookie = `${THEME_PREFERENCE_STORAGE_KEY}=${preference}; path=/; max-age=31536000; samesite=lax`;
}

function readThemePreference(): WattWiseThemePreference {
  if (typeof window === "undefined") return "auto";
  try {
    const stored = window.localStorage.getItem(THEME_PREFERENCE_STORAGE_KEY);
    if (stored === "auto" || stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // Ignore storage access errors
  }
  const fromDom = document.documentElement.dataset.themeMode;
  if (fromDom === "auto" || fromDom === "light" || fromDom === "dark") {
    return fromDom;
  }
  return "auto";
}

function resolveThemeFromPreference(
  preference: WattWiseThemePreference,
  now: Date = new Date(),
): WattWiseTheme {
  if (preference === "light" || preference === "dark") return preference;
  return getTimeBasedTheme(now);
}

function readInitialTheme(): WattWiseTheme {
  if (typeof window === "undefined") return "light";
  const pref = readThemePreference();
  return resolveThemeFromPreference(pref);
}

function readAppliedTheme(): WattWiseTheme {
  if (typeof document !== "undefined") {
    const domTheme = document.documentElement.dataset.theme;
    if (domTheme === "light" || domTheme === "dark") {
      return domTheme;
    }
  }
  return readInitialTheme();
}

const themeListeners = new Set<() => void>();

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      themeListeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === THEME_STORAGE_KEY ||
      event.key === THEME_PREFERENCE_STORAGE_KEY
    ) {
      applyThemeToDocument(readInitialTheme(), readThemePreference());
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function commitTheme(
  nextTheme: WattWiseTheme,
  nextPreference: WattWiseThemePreference,
) {
  applyThemeToDocument(nextTheme, nextPreference);
  writeThemeCookies(nextTheme, nextPreference);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    window.localStorage.setItem(THEME_PREFERENCE_STORAGE_KEY, nextPreference);
  } catch {
    // Ignore storage access errors
  }
  themeListeners.forEach((listener) => listener());
}

const SPLATTER_MASK_SVG = [
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">',
  '<g fill="#000">',
  // Solid core ensuring 100% viewport fill at full expansion
  '<circle cx="100" cy="100" r="52"/>',
  // Scalloped paint-splatter perimeter lobes
  '<circle cx="100" cy="46" r="15"/><circle cx="122" cy="49" r="13"/>',
  '<circle cx="141" cy="60" r="16"/><circle cx="152" cy="79" r="13"/>',
  '<circle cx="155" cy="101" r="15"/><circle cx="150" cy="123" r="14"/>',
  '<circle cx="138" cy="142" r="15"/><circle cx="119" cy="152" r="13"/>',
  '<circle cx="98" cy="155" r="16"/><circle cx="76" cy="150" r="14"/>',
  '<circle cx="58" cy="138" r="15"/><circle cx="48" cy="118" r="14"/>',
  '<circle cx="45" cy="96" r="15"/><circle cx="51" cy="75" r="13"/>',
  '<circle cx="64" cy="57" r="16"/><circle cx="82" cy="48" r="13"/>',
  // Secondary medium splatter blobs
  '<circle cx="108" cy="31" r="7.5"/><circle cx="154" cy="48" r="8"/>',
  '<circle cx="171" cy="92" r="7"/><circle cx="158" cy="144" r="8.5"/>',
  '<circle cx="116" cy="171" r="7.5"/><circle cx="64" cy="166" r="8"/>',
  '<circle cx="32" cy="126" r="7.5"/><circle cx="34" cy="70" r="8"/>',
  '<circle cx="68" cy="35" r="7"/>',
  // Outer flying droplets ahead of the splash wave
  '<circle cx="94" cy="15" r="4"/><circle cx="134" cy="21" r="4.5"/>',
  '<circle cx="176" cy="36" r="3.5"/><circle cx="187" cy="72" r="4.5"/>',
  '<circle cx="184" cy="122" r="4"/><circle cx="171" cy="165" r="5"/>',
  '<circle cx="135" cy="186" r="4"/><circle cx="86" cy="185" r="4.5"/>',
  '<circle cx="43" cy="176" r="3.8"/><circle cx="17" cy="145" r="4.5"/>',
  '<circle cx="14" cy="98" r="4"/><circle cx="20" cy="46" r="4.8"/>',
  '<circle cx="52" cy="18" r="3.8"/>',
  '</g></svg>',
].join("");

const SPLATTER_MASK_DATA_URL = `url("data:image/svg+xml;utf8,${encodeURIComponent(SPLATTER_MASK_SVG)}")`;

function getInkOrigin(originEl?: HTMLElement | null): {
  x: number;
  y: number;
  radius: number;
} {
  if (typeof window === "undefined") {
    return { x: 0, y: 0, radius: 0 };
  }
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;

  let x = vw / 2;
  let y = vh / 2;
  if (originEl) {
    const rect = originEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      x = rect.left + rect.width / 2;
      y = rect.top + rect.height / 2;
    }
  }

  const radius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
  return { x, y, radius };
}

function triggerSplashDroplets(
  x: number,
  y: number,
  nextTheme: WattWiseTheme,
) {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  if (typeof HTMLElement.prototype.animate !== "function") return;

  const overlay = document.createElement("div");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText =
    "position:fixed;inset:0;pointer-events:none;z-index:2147483647;overflow:hidden;";

  const primaryColor = nextTheme === "dark" ? "#08090B" : "#FAF8F3";
  const accentColor = "#CDF22B";

  // Central neon-lime splash ring
  const ring = document.createElement("span");
  ring.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:28px;height:28px;margin-left:-14px;margin-top:-14px;border-radius:9999px;border:3px solid ${accentColor};box-shadow:0 0 24px ${accentColor};`;
  overlay.appendChild(ring);

  ring.animate(
    [
      { transform: "scale(0.4)", opacity: 0.95 },
      { transform: "scale(14)", opacity: 0.45, offset: 0.45 },
      { transform: "scale(32)", opacity: 0 },
    ],
    {
      duration: 920,
      easing: "cubic-bezier(0.22, 0.86, 0.34, 1)",
      fill: "forwards",
    },
  );

  // Flying splash droplets radiating from the toggle
  const dropletCount = 12;
  for (let i = 0; i < dropletCount; i += 1) {
    const angle = (i / dropletCount) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.1);
    const dist = 85 + (i % 3) * 58;
    const size = 6 + (i % 4) * 3;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;

    const drop = document.createElement("span");
    drop.style.cssText = `position:fixed;left:${x}px;top:${y}px;width:${size}px;height:${size}px;margin-left:${-size / 2}px;margin-top:${-size / 2}px;border-radius:9999px;background:${i % 2 === 0 ? accentColor : primaryColor};`;
    overlay.appendChild(drop);

    drop.animate(
      [
        { transform: "translate(0px, 0px) scale(0.5)", opacity: 0.95 },
        {
          transform: `translate(${(dx * 0.68).toFixed(1)}px, ${(dy * 0.68).toFixed(1)}px) scale(1.25)`,
          opacity: 0.85,
          offset: 0.42,
        },
        {
          transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.1)`,
          opacity: 0,
        },
      ],
      {
        duration: 860 + (i % 3) * 70,
        easing: "cubic-bezier(0.22, 0.86, 0.34, 1)",
        fill: "forwards",
      },
    );
  }

  document.body.appendChild(overlay);
  window.setTimeout(() => {
    overlay.remove();
  }, 1050);
}

let activeViewTransition: {
  ready: Promise<void>;
  skipTransition?: () => void;
} | null = null;
let activeWipeAnimation: Animation | null = null;
let transitionSeq = 0;
let pendingTheme: WattWiseTheme | null = null;
let pendingFallbackTimer = 0;

function transitionThemeWithInkWipe(
  nextTheme: WattWiseTheme,
  nextPreference: WattWiseThemePreference,
  originEl?: HTMLElement | null,
) {
  if (typeof document === "undefined") {
    commitTheme(nextTheme, nextPreference);
    return;
  }

  const current = pendingTheme ?? readAppliedTheme();
  if (
    current === nextTheme &&
    pendingTheme === null &&
    readThemePreference() === nextPreference
  ) {
    commitTheme(nextTheme, nextPreference);
    return;
  }
  pendingTheme = nextTheme;
  if (pendingFallbackTimer) {
    window.clearTimeout(pendingFallbackTimer);
    pendingFallbackTimer = 0;
  }

  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => {
      ready: Promise<void>;
      skipTransition?: () => void;
    };
  };

  if (prefersReduced) {
    pendingTheme = null;
    commitTheme(nextTheme, nextPreference);
    return;
  }

  const { x, y, radius } = getInkOrigin(originEl);

  if (!doc.startViewTransition) {
    triggerSplashDroplets(x, y, nextTheme);
    pendingTheme = null;
    commitTheme(nextTheme, nextPreference);
    return;
  }

  const seq = ++transitionSeq;
  try {
    activeWipeAnimation?.cancel();
    activeWipeAnimation = null;
    activeViewTransition?.skipTransition?.();
    activeViewTransition = null;
  } catch {
    // Ignore errors when cancelling prior transition
  }

  // Failsafe: if browser skips/aborts callback during rapid clicking, still apply theme
  pendingFallbackTimer = window.setTimeout(() => {
    if (seq === transitionSeq && pendingTheme === nextTheme) {
      pendingTheme = null;
      commitTheme(nextTheme, nextPreference);
    }
  }, 90);

  try {
    const apply = () => {
      if (pendingFallbackTimer) {
        window.clearTimeout(pendingFallbackTimer);
        pendingFallbackTimer = 0;
      }
      pendingTheme = null;
      try {
        flushSync(() => {
          commitTheme(nextTheme, nextPreference);
        });
      } catch {
        commitTheme(nextTheme, nextPreference);
      }
    };

    const transition = doc.startViewTransition(apply);
    activeViewTransition = transition;

    // Core radius in SVG viewBox is 52/200 = 0.26 of mask size -> scale 4.1x covers all corners
    const startSize = 24;
    const endSize = Math.ceil(radius * 4.1);
    const startX = (x - startSize / 2).toFixed(1);
    const startY = (y - startSize / 2).toFixed(1);
    const endX = (x - endSize / 2).toFixed(1);
    const endY = (y - endSize / 2).toFixed(1);

    void transition.ready
      .then(() => {
        if (seq !== transitionSeq) return;
        activeWipeAnimation = document.documentElement.animate(
          [
            {
              maskImage: SPLATTER_MASK_DATA_URL,
              maskSize: `${startSize}px ${startSize}px`,
              maskPosition: `${startX}px ${startY}px`,
            },
            {
              maskImage: SPLATTER_MASK_DATA_URL,
              maskSize: `${endSize}px ${endSize}px`,
              maskPosition: `${endX}px ${endY}px`,
            },
          ],
          {
            duration: 780,
            easing: "cubic-bezier(0.22, 0.86, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        if (seq === transitionSeq && pendingTheme === nextTheme) {
          pendingTheme = null;
          commitTheme(nextTheme, nextPreference);
        }
      })
      .finally(() => {
        if (activeViewTransition === transition) {
          activeViewTransition = null;
        }
      });
  } catch {
    pendingTheme = null;
    commitTheme(nextTheme, nextPreference);
  }
}

export function ThemeProvider({
  children,
  initialTheme = "light",
  initialPreference = "auto",
}: {
  children: React.ReactNode;
  initialTheme?: WattWiseTheme;
  initialPreference?: WattWiseThemePreference;
}) {
  const getThemeServerSnapshot = React.useCallback(
    () => initialTheme,
    [initialTheme],
  );
  const getPrefServerSnapshot = React.useCallback(
    () => initialPreference,
    [initialPreference],
  );
  const theme = React.useSyncExternalStore(
    subscribeTheme,
    readInitialTheme,
    getThemeServerSnapshot,
  );
  const themePreference = React.useSyncExternalStore(
    subscribeTheme,
    readThemePreference,
    getPrefServerSnapshot,
  );

  React.useEffect(() => {
    applyThemeToDocument(theme, themePreference);
    writeThemeCookies(theme, themePreference);
  }, [theme, themePreference]);

  // Automatically switch at 06:00 AM / 06:00 PM boundaries and on tab focus when in "auto" mode
  React.useEffect(() => {
    if (themePreference !== "auto" || typeof window === "undefined") return;

    let timer = 0;
    const syncToClock = () => {
      const expected = getTimeBasedTheme(new Date());
      if (expected !== readAppliedTheme()) {
        transitionThemeWithInkWipe(expected, "auto");
      }
      window.clearTimeout(timer);
      timer = window.setTimeout(
        syncToClock,
        getMsUntilNextThemeBoundary(new Date()),
      );
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") {
        syncToClock();
      }
    };

    timer = window.setTimeout(
      syncToClock,
      getMsUntilNextThemeBoundary(new Date()),
    );
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [themePreference]);

  const setTheme = React.useCallback(
    (
      nextPreference: WattWiseThemePreference,
      originEl?: HTMLElement | null,
    ) => {
      const nextTheme = resolveThemeFromPreference(nextPreference);
      transitionThemeWithInkWipe(nextTheme, nextPreference, originEl);
    },
    [],
  );

  const toggleTheme = React.useCallback((originEl?: HTMLElement | null) => {
    const current = pendingTheme ?? readInitialTheme();
    const nextTheme: WattWiseTheme = current === "light" ? "dark" : "light";
    transitionThemeWithInkWipe(nextTheme, nextTheme, originEl);
  }, []);

  const value = React.useMemo(
    () => ({ theme, themePreference, setTheme, toggleTheme }),
    [theme, themePreference, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (ctx) return ctx;
  return {
    theme: "light",
    themePreference: "auto",
    setTheme: (next) =>
      applyThemeToDocument(resolveThemeFromPreference(next), next),
    toggleTheme: () => {
      if (typeof document === "undefined") return;
      const current =
        document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      const next: WattWiseTheme = current === "light" ? "dark" : "light";
      applyThemeToDocument(next, next);
    },
  };
}

export function ThemeToggle({
  className,
}: {
  className?: string;
}) {
  const { theme, themePreference, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  const modeHint = themePreference === "auto" ? " · Auto by time" : "";

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e.currentTarget)}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={
        isDark
          ? `Switch to light theme (Soft Ivory${modeHint})`
          : `Switch to dark theme (Midnight Black${modeHint})`
      }
      className={cn(
        "relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border border-[var(--border)] bg-[var(--ww-surface-elevated)] p-0.5 transition-colors duration-200 hover:bg-[var(--ww-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        className,
      )}
    >
      <span
        className={cn(
          "flex h-6 w-6 items-center justify-center rounded-full shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]",
          isDark
            ? "translate-x-6 bg-[#CDF22B] text-[#08090B]"
            : "translate-x-0 bg-[#FFFFFF] text-[#08090B]",
        )}
      >
        {isDark ? (
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}

export function ThemeSelector() {
  const { theme, themePreference, setTheme } = useTheme();

  const options: Array<{
    id: WattWiseThemePreference;
    label: string;
    description: string;
    swatches: [string, string, string];
    isAuto?: boolean;
  }> = [
    {
      id: "auto",
      label: "Auto · Time of day",
      description: `Soft Ivory (6 AM – 6 PM) and Midnight Black (6 PM – 6 AM). Currently ${theme === "dark" ? "Dark" : "Light"}.`,
      swatches: ["#FAF8F3", "#CDF22B", "#08090B"],
      isAuto: true,
    },
    {
      id: "light",
      label: "Light · Soft Ivory",
      description: "Soft ivory canvas (#FAF8F3), midnight black ink, neon lime green.",
      swatches: ["#FAF8F3", "#08090B", "#CDF22B"],
    },
    {
      id: "dark",
      label: "Dark · Midnight Black",
      description: "Midnight black canvas (#08090B), soft ivory ink, neon lime green.",
      swatches: ["#08090B", "#FAF8F3", "#CDF22B"],
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      className="grid gap-3 sm:grid-cols-3"
    >
      {options.map((opt) => {
        const selected = themePreference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={(e) => setTheme(opt.id, e.currentTarget)}
            className={cn(
              "flex flex-col items-start gap-2.5 rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
              selected
                ? "border-[var(--ww-text)] bg-[var(--ww-surface-elevated)] shadow-sm"
                : "border-[var(--border)] bg-[var(--ww-surface)] hover:bg-[var(--ww-surface-hover)]",
            )}
          >
            <div className="flex w-full items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ww-text)]">
                {opt.isAuto ? (
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : null}
                <span>{opt.label}</span>
              </span>
              <span className="flex items-center gap-1" aria-hidden="true">
                {opt.swatches.map((hex) => (
                  <span
                    key={hex}
                    className="h-3.5 w-3.5 rounded-full border border-black/20"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </span>
            </div>
            <p className="text-xs text-[var(--ww-text-muted)]">
              {opt.description}
            </p>
            <span
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                selected
                  ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                  : "bg-[var(--ww-bg)] text-[var(--ww-text-muted)]",
              )}
            >
              {selected ? "Active" : "Select"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
