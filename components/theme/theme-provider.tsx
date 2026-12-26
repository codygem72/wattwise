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
  if (typeof window === "undefined") return "light";
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
  } catch {
    // Ignore storage access errors
  }
  const fromDom = document.documentElement.dataset.theme;
  if (fromDom === "dark" || fromDom === "light") return fromDom;
  return "light";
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

  try {
    const apply = () => {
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

    void transition.ready
      .then(() => {
        if (seq !== transitionSeq) return;
        triggerSplashDroplets(x, y, nextTheme);
        activeWipeAnimation = document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${radius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 620,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            pseudoElement: "::view-transition-new(root)",
          },
        );
      })
      .catch(() => {
        // Ignore cancelled transitions; theme was already committed cleanly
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
  initialTheme = "light",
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
    theme: "light",
    setTheme: (next) => applyThemeToDocument(next),
    toggleTheme: () => {
      if (typeof document === "undefined") return;
      const current =
        document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      applyThemeToDocument(current === "light" ? "dark" : "light");
    },
  };
}

export function ThemeToggle({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={(e) => toggleTheme(e.currentTarget)}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      title={isDark ? "Switch to light theme (Soft Ivory)" : "Switch to dark theme (Midnight Black)"}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--ww-surface-elevated)] px-2.5 text-xs font-medium text-[var(--ww-text)] transition-colors hover:bg-[var(--ww-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]",
        className,
      )}
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-[var(--ww-lime)]" aria-hidden="true" />
      ) : (
        <Moon className="h-3.5 w-3.5 text-[var(--ww-text)]" aria-hidden="true" />
      )}
      {!compact ? <span>{isDark ? "Light" : "Dark"}</span> : null}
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
