"use client";

import * as React from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export type WattWiseTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "wattwise-theme";

interface ThemeContextValue {
  theme: WattWiseTheme;
  setTheme: (
    theme: WattWiseTheme,
    originEl?: HTMLElement | null,
  ) => void;
  toggleTheme: (originEl?: HTMLElement | null) => void;
}

const ThemeContext = React.createContext<ThemeContextValue | null>(null);

function applyThemeToDocument(theme: WattWiseTheme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle("dark", theme === "dark");
  root.classList.toggle("light", theme === "light");
}

function writeThemeCookie(theme: WattWiseTheme) {
  if (typeof document === "undefined") return;
  document.cookie = `${THEME_STORAGE_KEY}=${theme}; path=/; max-age=31536000; samesite=lax`;
}

function readInitialTheme(): WattWiseTheme {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Ignore storage access errors
  }
  const fromDom = document.documentElement.dataset.theme;
  if (fromDom === "dark" || fromDom === "light") return fromDom;
  return "dark";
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
    if (event.key === THEME_STORAGE_KEY) {
      applyThemeToDocument(readInitialTheme());
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function commitTheme(nextTheme: WattWiseTheme) {
  applyThemeToDocument(nextTheme);
  writeThemeCookie(nextTheme);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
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

  const primaryColor = nextTheme === "dark" ? "#050506" : "#FAF8F3";
  const accentColor = "#EF233C";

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
  originEl?: HTMLElement | null,
) {
  if (typeof document === "undefined") {
    commitTheme(nextTheme);
    return;
  }

  const current = pendingTheme ?? readInitialTheme();
  if (current === nextTheme && pendingTheme === null) {
    commitTheme(nextTheme);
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
    commitTheme(nextTheme);
    return;
  }

  const { x, y, radius } = getInkOrigin(originEl);

  if (!doc.startViewTransition) {
    triggerSplashDroplets(x, y, nextTheme);
    pendingTheme = null;
    commitTheme(nextTheme);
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
      commitTheme(nextTheme);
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
          commitTheme(nextTheme);
        });
      } catch {
        commitTheme(nextTheme);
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
          commitTheme(nextTheme);
        }
      })
      .finally(() => {
        if (activeViewTransition === transition) {
          activeViewTransition = null;
        }
      });
  } catch {
    pendingTheme = null;
    commitTheme(nextTheme);
  }
}

export function ThemeProvider({
  children,
  initialTheme = "dark",
}: {
  children: React.ReactNode;
  initialTheme?: WattWiseTheme;
}) {
  const getServerSnapshot = React.useCallback(
    () => initialTheme,
    [initialTheme],
  );
  const theme = React.useSyncExternalStore(
    subscribeTheme,
    readInitialTheme,
    getServerSnapshot,
  );

  React.useEffect(() => {
    applyThemeToDocument(theme);
    writeThemeCookie(theme);
  }, [theme]);

  const setTheme = React.useCallback(
    (nextTheme: WattWiseTheme, originEl?: HTMLElement | null) => {
      transitionThemeWithInkWipe(nextTheme, originEl);
    },
    [],
  );

  const toggleTheme = React.useCallback((originEl?: HTMLElement | null) => {
    const current = pendingTheme ?? readInitialTheme();
    transitionThemeWithInkWipe(current === "light" ? "dark" : "light", originEl);
  }, []);

  const value = React.useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, setTheme, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = React.useContext(ThemeContext);
  if (ctx) return ctx;
  return {
    theme: "dark",
    setTheme: (next) => applyThemeToDocument(next),
    toggleTheme: () => {
      if (typeof document === "undefined") return;
      const current =
        document.documentElement.dataset.theme === "light" ? "light" : "dark";
      applyThemeToDocument(current === "light" ? "dark" : "light");
    },
  };
}

export function ThemeToggle({
  className,
}: {
  className?: string;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e.currentTarget)}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={
        isDark
          ? "Switch to light theme (Soft Ivory)"
          : "Switch to dark theme (Midnight Black)"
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
            ? "translate-x-6 bg-[#EF233C] text-white"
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
  const { theme, setTheme } = useTheme();

  const options: Array<{
    id: WattWiseTheme;
    label: string;
    description: string;
    swatches: [string, string, string];
  }> = [
    {
      id: "dark",
      label: "Dark · Noir & Crimson",
      description: "Obsidian noir canvas (#050506), crisp white ink, crimson accent (#EF233C).",
      swatches: ["#050506", "#EF233C", "#F5F5F7"],
    },
    {
      id: "light",
      label: "Light · Soft Ivory",
      description: "Soft ivory canvas (#FAF8F3), midnight black ink, crimson accent (#EF233C).",
      swatches: ["#FAF8F3", "#08090B", "#EF233C"],
    },
  ];

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      className="grid gap-3 sm:grid-cols-2"
    >
      {options.map((opt) => {
        const selected = theme === opt.id;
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
            <div className="flex w-full items-center justify-between">
              <span className="text-sm font-semibold text-[var(--ww-text)]">
                {opt.label}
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
