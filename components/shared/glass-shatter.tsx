"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";

/**
 * Set this flag to `false` to disable the glass shatter page transition globally.
 */
export const ENABLE_GLASS_SHATTER_TRANSITION = true;

export const SHATTER_CRACK_DURATION_MS = 300;
export const SHATTER_FALL_DURATION_MS = 1200;
export const SHATTER_CLEANUP_BUFFER_MS = 120;

export interface Point2D {
  x: number;
  y: number;
}

export interface GlassShard {
  id: string;
  points: Point2D[];
  clipPath: string;
  svgPoints: string;
  centroid: Point2D;
  ring: 0 | 1 | 2;
  /** Radial unit vector away from impact origin */
  dirX: number;
  dirY: number;
  /** Distance from impact origin for subtle fracture-wave stagger */
  distRatio: number;
}

export interface CrackPath {
  id: string;
  d: string;
  delayMs: number;
  durationMs: number;
  strokeWidth: number;
  opacity: number;
}

export interface ShatterGeometry {
  shards: GlassShard[];
  cracks: CrackPath[];
  origin: Point2D;
  viewport: { width: number; height: number };
}

export interface TriggerShatterOptions {
  href: string;
  originX?: number;
  originY?: number;
  sourceEl?: HTMLElement | null;
  onStart?: () => void;
}

interface GlassShatterContextValue {
  enabled: boolean;
  triggerShatter: (options: TriggerShatterOptions) => boolean;
}

const GlassShatterContext =
  React.createContext<GlassShatterContextValue | null>(null);

export function useGlassShatter(): GlassShatterContextValue {
  const ctx = React.useContext(GlassShatterContext);
  if (ctx) return ctx;
  return {
    enabled: false,
    triggerShatter: () => false,
  };
}

function createPrng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function computeCentroid(points: readonly Point2D[]): Point2D {
  let sx = 0;
  let sy = 0;
  for (const pt of points) {
    sx += pt.x;
    sy += pt.y;
  }
  return {
    x: sx / points.length,
    y: sy / points.length,
  };
}

/**
 * Generates ~36-42 sharp, irregular triangular and polygonal glass shards
 * radiating outward from `(originX, originY)` plus matching fracture crack paths.
 */
export function generateGlassShards(
  vw: number,
  vh: number,
  originX: number,
  originY: number,
  seed = Date.now(),
): ShatterGeometry {
  const width = Math.max(320, vw);
  const height = Math.max(320, vh);
  const ox = clamp(originX, 8, width - 8);
  const oy = clamp(originY, 8, height - 8);
  const rand = createPrng(seed);

  const rays = 11;
  const maxDist =
    Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) + 140;
  const minDim = Math.min(width, height);

  // Jittered ray angles so wedges are asymmetric and organic
  const angles: number[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const jitter = (rand() - 0.5) * step * 0.48;
    angles.push(i * step + jitter);
  }
  angles.sort((a, b) => a - b);

  // Radial ring vertices along each ray with irregular radial depth
  const ring1: Point2D[] = [];
  const ring2: Point2D[] = [];
  const ring3: Point2D[] = [];

  for (let i = 0; i < rays; i++) {
    const angle = angles[i];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const r1 = minDim * (0.14 + rand() * 0.14);
    const r2 = Math.max(r1 + 55, minDim * (0.34 + rand() * 0.24));
    const r3 = maxDist * (0.95 + rand() * 0.15);

    ring1.push({ x: ox + cos * r1, y: oy + sin * r1 });
    ring2.push({ x: ox + cos * r2, y: oy + sin * r2 });
    ring3.push({ x: ox + cos * r3, y: oy + sin * r3 });
  }

  const originPt: Point2D = { x: ox, y: oy };
  const shards: GlassShard[] = [];
  const cracks: CrackPath[] = [];

  const pushShard = (pts: Point2D[], ring: 0 | 1 | 2) => {
    const centroid = computeCentroid(pts);
    const dx = centroid.x - ox;
    const dy = centroid.y - oy;
    const dist = Math.hypot(dx, dy) || 1;
    const clipPoints = pts
      .map((p) => `${round1(p.x)}px ${round1(p.y)}px`)
      .join(", ");
    const svgPoints = pts
      .map((p) => `${round1(p.x)},${round1(p.y)}`)
      .join(" ");

    shards.push({
      id: `shard-${shards.length}`,
      points: pts,
      clipPath: `polygon(${clipPoints})`,
      svgPoints,
      centroid: {
        x: clamp(centroid.x, 0, width),
        y: clamp(centroid.y, 0, height),
      },
      ring,
      dirX: dx / dist,
      dirY: dy / dist,
      distRatio: clamp(dist / maxDist, 0, 1),
    });
  };

  for (let i = 0; i < rays; i++) {
    const next = (i + 1) % rays;
    const p1a = ring1[i];
    const p1b = ring1[next];
    const p2a = ring2[i];
    const p2b = ring2[next];
    const p3a = ring3[i];
    const p3b = ring3[next];

    // Inner ring (11 sharp triangles meeting at click origin)
    pushShard([originPt, p1a, p1b], 0);

    // Middle ring: alternate/randomly split quads into sharp triangles (~17-19 shards)
    const splitMiddle = i % 3 !== 1 || rand() > 0.35;
    if (splitMiddle) {
      if (rand() > 0.5) {
        pushShard([p1a, p2a, p2b], 1);
        pushShard([p1a, p2b, p1b], 1);
        cracks.push({
          id: `crack-diag-${i}`,
          d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
          delayMs: 95 + Math.round(rand() * 80),
          durationMs: 170,
          strokeWidth: 1.05,
          opacity: 0.72,
        });
      } else {
        pushShard([p1a, p2a, p1b], 1);
        pushShard([p2a, p2b, p1b], 1);
        cracks.push({
          id: `crack-diag-${i}`,
          d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
          delayMs: 95 + Math.round(rand() * 80),
          durationMs: 170,
          strokeWidth: 1.05,
          opacity: 0.72,
        });
      }
    } else {
      pushShard([p1a, p2a, p2b, p1b], 1);
    }

    // Outer ring (11 large irregular shards extending past viewport bounds)
    pushShard([p2a, p3a, p3b, p2b], 2);

    // Primary radial fracture line spreading outward from exact click point
    const mid1 = {
      x: (ox + p1a.x) * 0.5 + (rand() - 0.5) * 4,
      y: (oy + p1a.y) * 0.5 + (rand() - 0.5) * 4,
    };
    const mid2 = {
      x: (p1a.x + p2a.x) * 0.5 + (rand() - 0.5) * 6,
      y: (p1a.y + p2a.y) * 0.5 + (rand() - 0.5) * 6,
    };
    cracks.push({
      id: `crack-ray-${i}`,
      d: `M ${round1(ox)} ${round1(oy)} L ${round1(mid1.x)} ${round1(mid1.y)} L ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(mid2.x)} ${round1(mid2.y)} L ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p3a.x)} ${round1(p3a.y)}`,
      delayMs: Math.round(rand() * 45),
      durationMs: 220 + Math.round(rand() * 55),
      strokeWidth: 1.35 + rand() * 0.55,
      opacity: 0.92,
    });

    // Cross stress rings connecting radial fractures
    cracks.push({
      id: `crack-ring1-${i}`,
      d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
      delayMs: 70 + Math.round(rand() * 65),
      durationMs: 165,
      strokeWidth: 1.15,
      opacity: 0.84,
    });
    cracks.push({
      id: `crack-ring2-${i}`,
      d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
      delayMs: 120 + Math.round(rand() * 75),
      durationMs: 175,
      strokeWidth: 1.0,
      opacity: 0.68,
    });
  }

  return {
    shards,
    cracks,
    origin: originPt,
    viewport: { width, height },
  };
}

function sanitizeCloneNode(node: HTMLElement): void {
  if (node.id) {
    node.removeAttribute("id");
  }
  const elements = node.querySelectorAll<HTMLElement>("*");
  for (const el of elements) {
    if (el.id) {
      el.removeAttribute("id");
    }
    el.style.animation = "none";
    el.style.transition = "none";
    // Freeze any live canvas/video elements as clean dark/glass frames
    if (el.tagName === "CANVAS") {
      try {
        const canvasEl = el as HTMLCanvasElement;
        const dataUrl = canvasEl.toDataURL("image/png");
        if (dataUrl && dataUrl !== "data:,") {
          const img = document.createElement("img");
          img.src = dataUrl;
          img.alt = "";
          img.className = el.className;
          img.style.cssText = el.style.cssText;
          el.replaceWith(img);
        }
      } catch {
        // Ignore tainted or WebGL buffers without preserveDrawingBuffer
      }
    }
  }
}

/**
 * Builds one lightweight frozen DOM snapshot of the currently visible viewport
 * so 38-42 shards can clone it rapidly without duplicating offscreen sections.
 */
function buildViewportSnapshotTemplate(
  vw: number,
  vh: number,
): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const stage = document.getElementById("wattwise-shatter-stage");
  if (!stage) return null;

  const wrapper = document.createElement("div");
  const bodyBg = getComputedStyle(document.body).backgroundColor || "#08090B";
  wrapper.style.position = "relative";
  wrapper.style.width = `${vw}px`;
  wrapper.style.height = `${vh}px`;
  wrapper.style.overflow = "hidden";
  wrapper.style.backgroundColor = bodyBg;
  wrapper.style.pointerEvents = "none";

  const scrollY = window.scrollY || window.pageYOffset || 0;
  const scrollX = window.scrollX || window.pageXOffset || 0;

  const flowLayer = document.createElement("div");
  flowLayer.style.position = "absolute";
  flowLayer.style.top = "0";
  flowLayer.style.left = "0";
  flowLayer.style.width = `${vw}px`;
  flowLayer.style.transform = `translate3d(${-scrollX}px, ${-scrollY}px, 0)`;

  const rootTarget = (stage.firstElementChild as HTMLElement | null) ?? stage;
  const clonedRoot = rootTarget.cloneNode(false) as HTMLElement;
  clonedRoot.removeAttribute("id");

  const pinnedNodes: Array<{
    clone: HTMLElement;
    rect: DOMRect;
  }> = [];

  const pruneChildren = (sourceParent: HTMLElement, targetParent: HTMLElement, depth: number) => {
    for (const child of Array.from(sourceParent.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.tagName === "SCRIPT" || child.tagName === "STYLE") continue;

      const computed = getComputedStyle(child);
      if (computed.display === "none" || computed.visibility === "hidden") {
        continue;
      }

      const rect = child.getBoundingClientRect();
      if (
        computed.position === "sticky" ||
        computed.position === "fixed"
      ) {
        if (rect.bottom >= -20 && rect.top <= vh + 20) {
          const clonedSticky = child.cloneNode(true) as HTMLElement;
          sanitizeCloneNode(clonedSticky);
          pinnedNodes.push({ clone: clonedSticky, rect });
        }
        const spacer = document.createElement("div");
        spacer.style.height = `${rect.height}px`;
        spacer.style.width = "100%";
        spacer.style.flexShrink = "0";
        targetParent.appendChild(spacer);
        continue;
      }

      const isVisibleInViewport = rect.bottom >= -80 && rect.top <= vh + 80;
      if (!isVisibleInViewport) {
        const spacer = document.createElement("div");
        spacer.style.height = `${rect.height}px`;
        spacer.style.width = "100%";
        spacer.style.flexShrink = "0";
        targetParent.appendChild(spacer);
        continue;
      }

      if (depth < 2 && child.tagName === "MAIN") {
        const shallowMain = child.cloneNode(false) as HTMLElement;
        shallowMain.removeAttribute("id");
        pruneChildren(child, shallowMain, depth + 1);
        targetParent.appendChild(shallowMain);
      } else {
        const clonedChild = child.cloneNode(true) as HTMLElement;
        sanitizeCloneNode(clonedChild);
        targetParent.appendChild(clonedChild);
      }
    }
  };

  pruneChildren(rootTarget, clonedRoot, 0);
  flowLayer.appendChild(clonedRoot);
  wrapper.appendChild(flowLayer);

  for (const { clone, rect } of pinnedNodes) {
    clone.style.position = "absolute";
    clone.style.top = `${rect.top}px`;
    clone.style.left = `${rect.left}px`;
    clone.style.width = `${rect.width}px`;
    clone.style.height = `${rect.height}px`;
    clone.style.margin = "0";
    clone.style.zIndex = "50";
    wrapper.appendChild(clone);
  }

  return wrapper;
}

interface ActiveShatterState {
  id: number;
  geometry: ShatterGeometry;
  snapshotTemplate: HTMLElement | null;
}

function GlassShatterOverlay({
  shatter,
  onComplete,
}: {
  shatter: ActiveShatterState;
  onComplete: (id: number) => void;
}) {
  const crackGroupRef = React.useRef<SVGGElement | null>(null);
  const flashRef = React.useRef<SVGCircleElement | null>(null);
  const crackSvgRef = React.useRef<SVGSVGElement | null>(null);
  const shardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const sheenRefs = React.useRef<(SVGPolygonElement | null)[]>([]);

  React.useLayoutEffect(() => {
    const runningAnimations: Animation[] = [];
    const { shards } = shatter.geometry;

    // 1. Animate crack paths radially outward from click/tap point (~0.3s)
    const crackPaths = crackGroupRef.current?.querySelectorAll("path") ?? [];
    crackPaths.forEach((path, index) => {
      const crackMeta = shatter.geometry.cracks[index];
      let len = 420;
      try {
        if (typeof path.getTotalLength === "function") {
          len = Math.max(40, path.getTotalLength());
        }
      } catch {
        len = 420;
      }
      path.style.strokeDasharray = `${len}`;
      path.style.strokeDashoffset = `${len}`;

      if (typeof path.animate === "function") {
        const anim = path.animate(
          [{ strokeDashoffset: len }, { strokeDashoffset: 0 }],
          {
            duration: crackMeta?.durationMs ?? 220,
            delay: crackMeta?.delayMs ?? 0,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "forwards",
          },
        );
        runningAnimations.push(anim);
      } else {
        path.style.strokeDashoffset = "0";
      }
    });

    if (flashRef.current && typeof flashRef.current.animate === "function") {
      runningAnimations.push(
        flashRef.current.animate(
          [
            { opacity: 0.9, transform: "scale(0.2)" },
            { opacity: 0, transform: "scale(1.6)" },
          ],
          {
            duration: 210,
            easing: "cubic-bezier(0.22, 1, 0.36, 1)",
            fill: "forwards",
          },
        ),
      );
    }

    if (crackSvgRef.current && typeof crackSvgRef.current.animate === "function") {
      runningAnimations.push(
        crackSvgRef.current.animate([{ opacity: 1 }, { opacity: 0 }], {
          delay: SHATTER_CRACK_DURATION_MS - 20,
          duration: 180,
          easing: "ease-out",
          fill: "forwards",
        }),
      );
    }

    // 2. Populate each shard with a fast clone of the pruned viewport template & animate fall (~1.2s)
    const rand = createPrng(shatter.id);
    const { height: vh } = shatter.geometry.viewport;

    shards.forEach((shard, index) => {
      const shardEl = shardRefs.current[index];
      if (!shardEl) return;

      const contentHost = shardEl.firstElementChild as HTMLElement | null;
      if (contentHost && shatter.snapshotTemplate && contentHost.childElementCount === 0) {
        contentHost.appendChild(shatter.snapshotTemplate.cloneNode(true));
      }

      const spreadImpulse = (1 - shard.distRatio * 0.45) * (55 + rand() * 85);
      const tx = round1(shard.dirX * spreadImpulse + (rand() - 0.5) * 44);
      const kickY = round1(shard.dirY * (24 + rand() * 32) - (14 + rand() * 24));
      const fallDist = round1(vh * (0.78 + rand() * 0.55));
      const tz = round1((1 - shard.distRatio) * 90 + (rand() - 0.5) * 110);

      const rx = round1((rand() - 0.5) * 1.4);
      const ry = round1((rand() - 0.5) * 1.4);
      const rz = round1((rand() - 0.5) * 0.9);
      const spinDeg = round1((rand() > 0.5 ? 1 : -1) * (18 + rand() * 44));

      const waveDelay =
        SHATTER_CRACK_DURATION_MS - 25 + Math.round(shard.distRatio * 75);
      const duration = SHATTER_FALL_DURATION_MS + Math.round((rand() - 0.5) * 160);

      if (typeof shardEl.animate === "function") {
        // Parabolic gravity curve using linear keyframe progression
        const anim = shardEl.animate(
          [
            {
              offset: 0,
              transform: `perspective(1100px) translate3d(0px, 0px, 0px) rotate3d(${rx}, ${ry}, ${rz}, 0deg)`,
              opacity: 1,
            },
            {
              offset: 0.24,
              transform: `perspective(1100px) translate3d(${round1(tx * 0.34)}px, ${round1(kickY + fallDist * 0.08)}px, ${round1(tz * 0.45)}px) rotate3d(${rx}, ${ry}, ${rz}, ${round1(spinDeg * 0.26)}deg)`,
              opacity: 1,
            },
            {
              offset: 0.65,
              transform: `perspective(1100px) translate3d(${round1(tx * 0.74)}px, ${round1(kickY + fallDist * 0.46)}px, ${round1(tz * 0.9)}px) rotate3d(${rx}, ${ry}, ${rz}, ${round1(spinDeg * 0.68)}deg)`,
              opacity: 0.82,
            },
            {
              offset: 1,
              transform: `perspective(1100px) translate3d(${tx}px, ${round1(kickY + fallDist)}px, ${round1(tz * 1.15)}px) rotate3d(${rx}, ${ry}, ${rz}, ${spinDeg}deg)`,
              opacity: 0,
            },
          ],
          {
            delay: waveDelay,
            duration,
            easing: "linear",
            fill: "forwards",
          },
        );
        runningAnimations.push(anim);
      }

      const sheenEl = sheenRefs.current[index];
      if (sheenEl && typeof sheenEl.animate === "function") {
        runningAnimations.push(
          sheenEl.animate(
            [
              { offset: 0, opacity: 0.16 },
              { offset: 0.25, opacity: 0.55 },
              { offset: 0.65, opacity: 0.35 },
              { offset: 1, opacity: 0 },
            ],
            {
              delay: waveDelay,
              duration,
              easing: "ease-out",
              fill: "forwards",
            },
          ),
        );
      }
    });

    const totalMs =
      SHATTER_CRACK_DURATION_MS +
      SHATTER_FALL_DURATION_MS +
      SHATTER_CLEANUP_BUFFER_MS +
      80;
    const timer = window.setTimeout(() => {
      onComplete(shatter.id);
    }, totalMs);

    return () => {
      window.clearTimeout(timer);
      for (const anim of runningAnimations) {
        anim.cancel();
      }
    };
  }, [shatter, onComplete]);

  const { shards, cracks, origin, viewport } = shatter.geometry;

  return (
    <div
      data-testid="glass-shatter-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden select-none"
      style={{ contain: "strict" }}
    >
      {/* Glass shards layer */}
      {shards.map((shard, index) => (
        <div
          key={shard.id}
          ref={(el) => {
            shardRefs.current[index] = el;
          }}
          data-testid="glass-shard"
          className="pointer-events-none fixed inset-0"
          style={{
            clipPath: shard.clipPath,
            WebkitClipPath: shard.clipPath,
            transformOrigin: `${shard.centroid.x}px ${shard.centroid.y}px`,
            willChange: "transform, opacity",
            contain: "layout style paint",
          }}
        >
          {/* Pruned frozen view layer */}
          <div className="pointer-events-none h-full w-full" />

          {/* Slight white glass edge highlight & subtle catch-light */}
          <svg
            viewBox={`0 0 ${viewport.width} ${viewport.height}`}
            preserveAspectRatio="none"
            className="pointer-events-none fixed inset-0 h-full w-full"
          >
            <defs>
              <linearGradient
                id={`glass-glint-${shatter.id}-${index}`}
                x1="0%"
                y1="0%"
                x2="100%"
                y2="100%"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.32" />
                <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.22" />
              </linearGradient>
            </defs>
            <polygon
              ref={(el) => {
                sheenRefs.current[index] = el;
              }}
              points={shard.svgPoints}
              fill={`url(#glass-glint-${shatter.id}-${index})`}
              stroke="rgba(255, 255, 255, 0.58)"
              strokeWidth="1.6"
              strokeLinejoin="round"
              style={{ opacity: 0.12 }}
            />
          </svg>
        </div>
      ))}

      {/* Phase 1 thin white crack lines radiating from exact click/tap point */}
      <svg
        ref={crackSvgRef}
        data-testid="glass-crack-svg"
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 h-full w-full"
      >
        <circle
          ref={flashRef}
          cx={origin.x}
          cy={origin.y}
          r={24}
          fill="rgba(255, 255, 255, 0.85)"
          style={{
            transformBox: "fill-box",
            transformOrigin: "center",
            opacity: 0,
          }}
        />
        <g ref={crackGroupRef}>
          {cracks.map((crack) => (
            <path
              key={crack.id}
              d={crack.d}
              fill="none"
              stroke="rgba(255, 255, 255, 0.94)"
              strokeWidth={crack.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ opacity: crack.opacity }}
            />
          ))}
        </g>
      </svg>
    </div>
  );
}

export function GlassShatterProvider({
  children,
  enabled = ENABLE_GLASS_SHATTER_TRANSITION,
}: {
  children: React.ReactNode;
  enabled?: boolean;
}) {
  const router = useRouter();
  const [activeShatter, setActiveShatter] =
    React.useState<ActiveShatterState | null>(null);
  const shatterIdRef = React.useRef(1);
  const navTimerRef = React.useRef<number | null>(null);
  const isShatteringRef = React.useRef(false);

  React.useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  // Dismiss any active shatter immediately on browser Back/Forward so history stays crisp
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePopState = () => {
      isShatteringRef.current = false;
      setActiveShatter(null);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const handleComplete = React.useCallback((id: number) => {
    setActiveShatter((prev) => {
      if (prev?.id === id) {
        isShatteringRef.current = false;
        return null;
      }
      return prev;
    });
  }, []);

  const triggerShatter = React.useCallback(
    ({ href, originX, originY, sourceEl, onStart }: TriggerShatterOptions) => {
      if (!enabled || typeof window === "undefined") {
        return false;
      }

      const prefersReducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (prefersReducedMotion || isShatteringRef.current) {
        return false;
      }

      const vw = window.innerWidth || 1280;
      const vh = window.innerHeight || 720;

      let resolvedX = typeof originX === "number" && originX > 0 ? originX : 0;
      let resolvedY = typeof originY === "number" && originY > 0 ? originY : 0;

      if ((resolvedX === 0 && resolvedY === 0) && sourceEl) {
        const rect = sourceEl.getBoundingClientRect();
        resolvedX = rect.left + rect.width / 2;
        resolvedY = rect.top + rect.height / 2;
      }
      if (resolvedX === 0 && resolvedY === 0) {
        resolvedX = vw / 2;
        resolvedY = vh / 2;
      }

      const id = ++shatterIdRef.current;
      const snapshotTemplate = buildViewportSnapshotTemplate(vw, vh);
      const geometry = generateGlassShards(vw, vh, resolvedX, resolvedY, id * 7919);

      isShatteringRef.current = true;
      onStart?.();
      setActiveShatter({
        id,
        geometry,
        snapshotTemplate,
      });

      // Push destination route one frame after mounting frozen snapshot so the next page
      // renders silently behind the cracking glass and is ready when shards fall at 0.3s.
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
      navTimerRef.current = window.setTimeout(() => {
        navTimerRef.current = null;
        router.push(href);
      }, 32);

      return true;
    },
    [enabled, router],
  );

  const contextValue = React.useMemo(
    () => ({ enabled, triggerShatter }),
    [enabled, triggerShatter],
  );

  return (
    <GlassShatterContext.Provider value={contextValue}>
      {children}
      {activeShatter && typeof document !== "undefined"
        ? createPortal(
            <GlassShatterOverlay
              key={activeShatter.id}
              shatter={activeShatter}
              onComplete={handleComplete}
            />,
            document.body,
          )
        : null}
    </GlassShatterContext.Provider>
  );
}
