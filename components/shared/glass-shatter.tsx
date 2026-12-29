"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";

/**
 * Set this flag to `false` to disable the glass shatter page transition globally.
 */
export const ENABLE_GLASS_SHATTER_TRANSITION = true;

export const SHATTER_CRACK_DURATION_MS = 280;
export const SHATTER_FALL_DURATION_MS = 1200;
export const SHATTER_WAVE_SPREAD_MS = 260;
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
  ring: 0 | 1 | 2 | 3;
  /** Radial unit vector away from impact origin */
  dirX: number;
  dirY: number;
  /** Normalized radial distance (0 = impact center, 1 = outer corners) */
  distRatio: number;
}

export interface CrackPath {
  id: string;
  d: string;
  delayMs: number;
  durationMs: number;
  strokeWidth: number;
  opacity: number;
  length: number;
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

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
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

function polylineLength(points: readonly Point2D[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(
      points[i].x - points[i - 1].x,
      points[i].y - points[i - 1].y,
    );
  }
  return Math.max(16, Math.round(len));
}

/**
 * Generates ~40-44 sharp, irregular spiderweb polygons (dense crater shards near
 * the click origin transitioning to sweeping outer shards) plus matching radial
 * and concentric spiderweb fracture crack paths.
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

  const rays = 10;
  const maxDist =
    Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) + 160;
  const minDim = Math.min(width, height);

  // Asymmetric ray angles so every wedge feels organically fractured
  const angles: number[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const jitter = (rand() - 0.5) * step * 0.52;
    angles.push(i * step + jitter);
  }
  angles.sort((a, b) => a - b);

  // 4 irregular concentric fracture rings: tiny button crater -> dense mid -> sweeping outer
  const ring1: Point2D[] = [];
  const ring2: Point2D[] = [];
  const ring3: Point2D[] = [];
  const ring4: Point2D[] = [];

  for (let i = 0; i < rays; i++) {
    const angle = angles[i];
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);

    const r1 = Math.max(32, minDim * (0.065 + rand() * 0.045));
    const r2 = Math.max(r1 + 42, minDim * (0.16 + rand() * 0.095));
    const r3 = Math.max(r2 + 75, minDim * (0.35 + rand() * 0.17));
    const r4 = maxDist * (0.98 + rand() * 0.14);

    ring1.push({ x: ox + cos * r1, y: oy + sin * r1 });
    ring2.push({ x: ox + cos * r2, y: oy + sin * r2 });
    ring3.push({ x: ox + cos * r3, y: oy + sin * r3 });
    ring4.push({ x: ox + cos * r4, y: oy + sin * r4 });
  }

  const originPt: Point2D = { x: ox, y: oy };
  const shards: GlassShard[] = [];
  const cracks: CrackPath[] = [];

  const pushShard = (pts: Point2D[], ring: 0 | 1 | 2 | 3) => {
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
    const p4a = ring4[i];
    const p4b = ring4[next];

    // Ring 0: 10 tight crater triangles right around the click origin
    pushShard([originPt, p1a, p1b], 0);

    // Ring 1: dense inner-mid shards (split 2 quads -> 12 shards)
    if (i === 0 || i === 5) {
      if (rand() > 0.5) {
        pushShard([p1a, p2a, p2b], 1);
        pushShard([p1a, p2b, p1b], 1);
        cracks.push({
          id: `crack-d1-${i}`,
          d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
          delayMs: 70 + Math.round(rand() * 45),
          durationMs: 135,
          strokeWidth: 1.1,
          opacity: 0.8,
          length: polylineLength([p1a, p2b]),
        });
      } else {
        pushShard([p1a, p2a, p1b], 1);
        pushShard([p2a, p2b, p1b], 1);
        cracks.push({
          id: `crack-d1-${i}`,
          d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
          delayMs: 70 + Math.round(rand() * 45),
          durationMs: 135,
          strokeWidth: 1.1,
          opacity: 0.8,
          length: polylineLength([p2a, p1b]),
        });
      }
    } else {
      pushShard([p1a, p2a, p2b, p1b], 1);
    }

    // Ring 2: mid-outer shards (split 2 quads -> 12 shards; 44 shards total)
    if (i === 2 || i === 7) {
      pushShard([p2a, p3a, p3b], 2);
      pushShard([p2a, p3b, p2b], 2);
      cracks.push({
        id: `crack-d2-${i}`,
        d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p3b.x)} ${round1(p3b.y)}`,
        delayMs: 105 + Math.round(rand() * 55),
        durationMs: 145,
        strokeWidth: 1.05,
        opacity: 0.76,
        length: polylineLength([p2a, p3b]),
      });
    } else {
      pushShard([p2a, p3a, p3b, p2b], 2);
    }

    // Ring 3: 10 sweeping outer viewport shards (~44 shards total cleanly inside 30-45!)
    pushShard([p3a, p4a, p4b, p3b], 3);

    // Primary radial spiderweb spine radiating directly from exact impact origin
    const rayPts = [originPt, p1a, p2a, p3a, p4a];
    cracks.push({
      id: `crack-ray-${i}`,
      d: `M ${round1(ox)} ${round1(oy)} L ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p3a.x)} ${round1(p3a.y)} L ${round1(p4a.x)} ${round1(p4a.y)}`,
      delayMs: Math.round(rand() * 25),
      durationMs: 175 + Math.round(rand() * 45),
      strokeWidth: 1.45 + rand() * 0.45,
      opacity: 0.94,
      length: polylineLength(rayPts),
    });

    // Concentric spiderweb stress rings around click point
    cracks.push({
      id: `crack-r1-${i}`,
      d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
      delayMs: 45 + Math.round(rand() * 45),
      durationMs: 120,
      strokeWidth: 1.35,
      opacity: 0.92,
      length: polylineLength([p1a, p1b]),
    });
    cracks.push({
      id: `crack-r2-${i}`,
      d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
      delayMs: 75 + Math.round(rand() * 50),
      durationMs: 135,
      strokeWidth: 1.2,
      opacity: 0.84,
      length: polylineLength([p2a, p2b]),
    });
    cracks.push({
      id: `crack-r3-${i}`,
      d: `M ${round1(p3a.x)} ${round1(p3a.y)} L ${round1(p3b.x)} ${round1(p3b.y)}`,
      delayMs: 110 + Math.round(rand() * 55),
      durationMs: 145,
      strokeWidth: 1.05,
      opacity: 0.72,
      length: polylineLength([p3a, p3b]),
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
    el.style.backdropFilter = "none";
    el.style.setProperty("-webkit-backdrop-filter", "none");
    el.style.willChange = "auto";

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
        // Ignore unavailable or tainted canvas buffers
      }
    }
  }
}

/**
 * Builds one lightweight frozen DOM snapshot of the currently visible viewport
 * so shards can render quickly without cloning offscreen sections or blurs.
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

  const pruneChildren = (
    sourceParent: HTMLElement,
    targetParent: HTMLElement,
    depth: number,
  ) => {
    for (const child of Array.from(sourceParent.children)) {
      if (!(child instanceof HTMLElement)) continue;
      if (child.tagName === "SCRIPT" || child.tagName === "STYLE") continue;

      const computed = getComputedStyle(child);
      if (computed.display === "none" || computed.visibility === "hidden") {
        continue;
      }

      const rect = child.getBoundingClientRect();
      if (computed.position === "sticky" || computed.position === "fixed") {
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

interface ShardPhysics {
  tx: number;
  kickY: number;
  fallDist: number;
  tz: number;
  rx: number;
  ry: number;
  rz: number;
  spinDeg: number;
  waveDelayMs: number;
  durationMs: number;
  glarePeakAt: number;
  glarePeakIntensity: number;
}

interface ActiveShatterState {
  id: number;
  href: string;
  isLightMode: boolean;
  geometry: ShatterGeometry;
  snapshotTemplate: HTMLElement | null;
}

function GlassShatterOverlay({
  shatter,
  onNavigate,
  onComplete,
}: {
  shatter: ActiveShatterState;
  onNavigate: (href: string) => void;
  onComplete: (id: number) => void;
}) {
  const crackGroupRef = React.useRef<SVGGElement | null>(null);
  const flashRef = React.useRef<SVGCircleElement | null>(null);
  const crackSvgRef = React.useRef<SVGSVGElement | null>(null);
  const solidCoverRef = React.useRef<HTMLDivElement | null>(null);
  const shardLayerRef = React.useRef<HTMLDivElement | null>(null);
  const shardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const sheenRefs = React.useRef<(HTMLDivElement | null)[]>([]);

  React.useLayoutEffect(() => {
    const { shards, cracks, viewport } = shatter.geometry;
    const rand = createPrng(shatter.id);
    const { height: vh } = viewport;

    // Frame 0 intact frozen snapshot so cracks punch in instantaneously (<5ms)
    if (
      solidCoverRef.current &&
      shatter.snapshotTemplate &&
      solidCoverRef.current.childElementCount === 0
    ) {
      solidCoverRef.current.appendChild(shatter.snapshotTemplate.cloneNode(true));
    }

    // Ring-based outward fracture wave + vigorous 3D tumble & specular mirror glint
    const shardPhysics: ShardPhysics[] = shards.map((shard) => {
      const innerBoost = 1 - shard.distRatio * 0.48;
      const spreadImpulse = innerBoost * (95 + rand() * 145);
      const ringWave =
        shard.ring === 0
          ? 0
          : shard.ring === 1
            ? 55 + Math.round(rand() * 35)
            : shard.ring === 2
              ? 135 + Math.round(rand() * 55)
              : 215 + Math.round(rand() * 65);

      return {
        tx: round1(shard.dirX * spreadImpulse + (rand() - 0.5) * 68),
        kickY: round1(
          shard.dirY * (34 + rand() * 44) - (24 + rand() * 34),
        ),
        fallDist: round1(vh * (0.85 + rand() * 0.52)),
        tz: round1(innerBoost * 155 + (rand() - 0.5) * 140),
        rx: round1((rand() - 0.5) * 1.8),
        ry: round1((rand() - 0.5) * 1.8),
        rz: round1((rand() - 0.5) * 1.1),
        spinDeg: round1((rand() > 0.5 ? 1 : -1) * (42 + rand() * 88)),
        waveDelayMs: ringWave,
        durationMs: SHATTER_FALL_DURATION_MS + Math.round((rand() - 0.5) * 180),
        glarePeakAt: 0.18 + rand() * 0.32,
        glarePeakIntensity: 0.45 + rand() * 0.45,
      };
    });

    const batchSize = 11;
    let populatedCount = 0;
    const populateNextBatch = () => {
      if (!shatter.snapshotTemplate) {
        populatedCount = shards.length;
        return;
      }
      if (populatedCount >= shards.length) return;
      const limit = Math.min(shards.length, populatedCount + batchSize);
      for (let i = populatedCount; i < limit; i++) {
        const shardEl = shardRefs.current[i];
        const contentHost = shardEl?.firstElementChild as HTMLElement | null;
        if (contentHost && contentHost.childElementCount === 0) {
          contentHost.appendChild(shatter.snapshotTemplate.cloneNode(true));
        }
      }
      populatedCount = limit;
    };

    const crackPaths = Array.from(
      crackGroupRef.current?.querySelectorAll("path") ?? [],
    );

    let rafId = 0;
    let lastNow: number | null = null;
    let elapsedMs = 0;
    let navigated = false;
    let shardsRevealed = false;

    const fallStartTime = SHATTER_CRACK_DURATION_MS - 30;
    const totalEndTime =
      SHATTER_CRACK_DURATION_MS +
      SHATTER_WAVE_SPREAD_MS +
      SHATTER_FALL_DURATION_MS +
      SHATTER_CLEANUP_BUFFER_MS;

    const step = (now: number) => {
      if (lastNow === null) {
        lastNow = now;
        populateNextBatch();
        rafId = window.requestAnimationFrame(step);
        return;
      }

      populateNextBatch();

      // Clamped delta preserves every crack and crater-wave frame across route commits
      const rawDt = Math.max(0, now - lastNow);
      lastNow = now;
      const dt = Math.min(rawDt, 34);
      elapsedMs += dt;

      // Trigger destination route silently behind solid cover before center hole opens
      if (!navigated && populatedCount >= shards.length && elapsedMs >= 110) {
        navigated = true;
        onNavigate(shatter.href);
      }

      // Phase 1 (~0.28s): Rapid spiderweb cracks spread outward + bright starburst flash
      crackPaths.forEach((path, idx) => {
        const meta = cracks[idx];
        if (!meta) return;
        const p = clamp(
          (elapsedMs - meta.delayMs) / Math.max(1, meta.durationMs),
          0,
          1,
        );
        path.style.strokeDashoffset = `${round1(meta.length * (1 - easeOutCubic(p)))}`;
      });

      if (flashRef.current) {
        const fp = clamp(elapsedMs / 190, 0, 1);
        const fe = easeOutCubic(fp);
        flashRef.current.style.opacity = `${round1(0.95 * (1 - fp * fp))}`;
        flashRef.current.style.transform = `scale(${round1(0.25 + fe * 1.9)})`;
      }

      // Fade global crack overlay out as each shard's own crack-edge rim takes over
      if (crackSvgRef.current && elapsedMs >= fallStartTime) {
        const fadeP = clamp((elapsedMs - fallStartTime) / 220, 0, 1);
        crackSvgRef.current.style.opacity = `${round1(1 - fadeP)}`;
      }

      // Phase 2 (~1.2s+wave): Crater opens at center and expands ring-by-ring outward
      if (elapsedMs >= fallStartTime) {
        if (!shardsRevealed) {
          shardsRevealed = true;
          if (shardLayerRef.current) {
            shardLayerRef.current.style.opacity = "1";
          }
          if (solidCoverRef.current) {
            solidCoverRef.current.style.display = "none";
          }
        }

        const fallElapsed = elapsedMs - fallStartTime;
        for (let i = 0; i < shards.length; i++) {
          const shardEl = shardRefs.current[i];
          const phys = shardPhysics[i];
          if (!shardEl || !phys) continue;

          const localElapsed = fallElapsed - phys.waveDelayMs;
          if (localElapsed <= 0) {
            // Outer rings remain locked firmly while inner ring craters outward
            continue;
          }

          const p = clamp(localElapsed / phys.durationMs, 0, 1);
          const grav = p * p;
          const lin = easeOutCubic(p);

          const x = round1(phys.tx * lin);
          const y = round1(phys.kickY * lin + phys.fallDist * grav);
          const z = round1(phys.tz * lin);
          const deg = round1(phys.spinDeg * p);
          const opacity = p < 0.72 ? 1 : round1(1 - (p - 0.72) / 0.28);

          shardEl.style.transform = `perspective(1050px) translate3d(${x}px, ${y}px, ${z}px) rotate3d(${phys.rx}, ${phys.ry}, ${phys.rz}, ${deg}deg)`;
          shardEl.style.opacity = `${opacity}`;

          // Mirror catch-light sweep peaks as the shard pitches obliquely through light
          const sheenEl = sheenRefs.current[i];
          if (sheenEl) {
            const distFromPeak = Math.abs(p - phys.glarePeakAt);
            const glintBand = Math.max(0, 1 - distFromPeak / 0.24);
            const glare =
              0.12 + phys.glarePeakIntensity * glintBand * glintBand;
            sheenEl.style.opacity = `${round1(glare * opacity)}`;
          }
        }
      }

      if (elapsedMs < totalEndTime) {
        rafId = window.requestAnimationFrame(step);
      } else {
        onComplete(shatter.id);
      }
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [shatter, onNavigate, onComplete]);

  const { shards, cracks, origin, viewport } = shatter.geometry;
  const edgeHighlight = shatter.isLightMode
    ? "rgba(8, 9, 11, 0.58)"
    : "rgba(255, 255, 255, 0.9)";
  const edgeInnerFrost = shatter.isLightMode
    ? "rgba(255, 255, 255, 0.85)"
    : "rgba(215, 228, 255, 0.34)";

  return (
    <div
      data-testid="glass-shatter-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden select-none"
    >
      {/* Intact frozen viewport shown cleanly during 0.28s fracture build-up */}
      <div
        ref={solidCoverRef}
        className="pointer-events-none fixed inset-0 z-[2]"
      />

      {/* Pre-warmed 4-ring spiderweb glass shards */}
      <div
        ref={shardLayerRef}
        className="pointer-events-none fixed inset-0 z-[1]"
        style={{ opacity: 0.001 }}
      >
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
            }}
          >
            {/* Pruned frozen view layer */}
            <div className="pointer-events-none h-full w-full" />

            {/* Mirror specular glare plane that flashes silver-white as shard tilts in 3D */}
            <div
              ref={(el) => {
                sheenRefs.current[index] = el;
              }}
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: 0.12,
                background:
                  "linear-gradient(128deg, rgba(255,255,255,0.82) 0%, rgba(255,255,255,0.18) 38%, rgba(255,255,255,0.04) 64%, rgba(255,255,255,0.52) 100%)",
              }}
            />

            {/* Cut-glass 3D bevel edge highlight */}
            <svg
              viewBox={`0 0 ${viewport.width} ${viewport.height}`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points={shard.svgPoints}
                fill="none"
                stroke={edgeInnerFrost}
                strokeWidth="5.5"
                strokeLinejoin="round"
              />
              <polygon
                points={shard.svgPoints}
                fill="none"
                stroke={edgeHighlight}
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ))}
      </div>

      {/* Phase 1 thin white spiderweb cracks radiating from exact click/tap origin */}
      <svg
        ref={crackSvgRef}
        data-testid="glass-crack-svg"
        viewBox={`0 0 ${viewport.width} ${viewport.height}`}
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 z-[3] h-full w-full"
      >
        <circle
          ref={flashRef}
          cx={origin.x}
          cy={origin.y}
          r={28}
          fill={
            shatter.isLightMode
              ? "rgba(8, 9, 11, 0.28)"
              : "rgba(255, 255, 255, 0.94)"
          }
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
              stroke="rgba(255, 255, 255, 0.96)"
              strokeWidth={crack.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={crack.length}
              strokeDashoffset={crack.length}
              style={{
                opacity: crack.opacity,
                filter: shatter.isLightMode
                  ? "drop-shadow(0 0 1.5px rgba(8, 9, 11, 0.72))"
                  : "drop-shadow(0 0 2px rgba(255, 255, 255, 0.55))",
              }}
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
  const isShatteringRef = React.useRef(false);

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

  const handleNavigate = React.useCallback(
    (href: string) => {
      router.push(href);
    },
    [router],
  );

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

      if (resolvedX === 0 && resolvedY === 0 && sourceEl) {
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
      const isLightMode =
        typeof document !== "undefined" &&
        document.documentElement.dataset.theme !== "dark" &&
        !document.documentElement.classList.contains("dark");

      isShatteringRef.current = true;
      onStart?.();
      setActiveShatter({
        id,
        href,
        isLightMode,
        geometry,
        snapshotTemplate,
      });

      return true;
    },
    [enabled],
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
              onNavigate={handleNavigate}
              onComplete={handleComplete}
            />,
            document.body,
          )
        : null}
    </GlassShatterContext.Provider>
  );
}
