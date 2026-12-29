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
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return Math.max(16, Math.round(len));
}

/**
 * Generates ~33-38 sharp, irregular triangular and polygonal glass shards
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

  const rays = 10;
  const maxDist =
    Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) + 140;
  const minDim = Math.min(width, height);

  // Jittered ray angles so wedges are asymmetric and organic
  const angles: number[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const jitter = (rand() - 0.5) * step * 0.46;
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

    // Inner ring (10 sharp triangles meeting at click origin)
    pushShard([originPt, p1a, p1b], 0);

    // Middle ring: split ~60-70% of quads diagonally into sharp triangles (~16-17 shards)
    const splitMiddle = i % 3 !== 1 || rand() > 0.3;
    if (splitMiddle) {
      if (rand() > 0.5) {
        pushShard([p1a, p2a, p2b], 1);
        pushShard([p1a, p2b, p1b], 1);
        cracks.push({
          id: `crack-diag-${i}`,
          d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
          delayMs: 80 + Math.round(rand() * 75),
          durationMs: 170,
          strokeWidth: 1.15,
          opacity: 0.78,
          length: polylineLength([p1a, p2b]),
        });
      } else {
        pushShard([p1a, p2a, p1b], 1);
        pushShard([p2a, p2b, p1b], 1);
        cracks.push({
          id: `crack-diag-${i}`,
          d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
          delayMs: 80 + Math.round(rand() * 75),
          durationMs: 170,
          strokeWidth: 1.15,
          opacity: 0.78,
          length: polylineLength([p2a, p1b]),
        });
      }
    } else {
      pushShard([p1a, p2a, p2b, p1b], 1);
    }

    // Outer ring (10 large irregular edge polygons extending past viewport bounds)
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
    const rayPts = [originPt, mid1, p1a, mid2, p2a, p3a];
    cracks.push({
      id: `crack-ray-${i}`,
      d: `M ${round1(ox)} ${round1(oy)} L ${round1(mid1.x)} ${round1(mid1.y)} L ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(mid2.x)} ${round1(mid2.y)} L ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p3a.x)} ${round1(p3a.y)}`,
      delayMs: Math.round(rand() * 35),
      durationMs: 220 + Math.round(rand() * 55),
      strokeWidth: 1.5 + rand() * 0.6,
      opacity: 0.96,
      length: polylineLength(rayPts),
    });

    // Cross stress rings connecting radial fractures
    cracks.push({
      id: `crack-ring1-${i}`,
      d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
      delayMs: 65 + Math.round(rand() * 60),
      durationMs: 165,
      strokeWidth: 1.25,
      opacity: 0.88,
      length: polylineLength([p1a, p1b]),
    });
    cracks.push({
      id: `crack-ring2-${i}`,
      d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
      delayMs: 110 + Math.round(rand() * 70),
      durationMs: 175,
      strokeWidth: 1.1,
      opacity: 0.72,
      length: polylineLength([p2a, p2b]),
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
    // Strip heavy multi-layer backdrop blurs & filters so 34 GPU shards never stall Safari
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

    // Put frozen intact snapshot into the un-cracked cover immediately so frame 0 paints in <5ms
    if (
      solidCoverRef.current &&
      shatter.snapshotTemplate &&
      solidCoverRef.current.childElementCount === 0
    ) {
      solidCoverRef.current.appendChild(shatter.snapshotTemplate.cloneNode(true));
    }

    // Prepare deterministic 3D fall physics immediately; populate shard DOM clones
    // in small 12-shard batches across frames 1-3 so frame 0 cracks never stutter.
    const shardPhysics: ShardPhysics[] = shards.map((shard) => {
      const spreadImpulse = (1 - shard.distRatio * 0.42) * (65 + rand() * 95);
      return {
        tx: round1(shard.dirX * spreadImpulse + (rand() - 0.5) * 48),
        kickY: round1(shard.dirY * (26 + rand() * 34) - (18 + rand() * 26)),
        fallDist: round1(vh * (0.86 + rand() * 0.52)),
        tz: round1((1 - shard.distRatio) * 95 + (rand() - 0.5) * 110),
        rx: round1((rand() - 0.5) * 1.45),
        ry: round1((rand() - 0.5) * 1.45),
        rz: round1((rand() - 0.5) * 0.9),
        spinDeg: round1((rand() > 0.5 ? 1 : -1) * (20 + rand() * 44)),
        waveDelayMs: Math.round(shard.distRatio * 85),
        durationMs: SHATTER_FALL_DURATION_MS + Math.round((rand() - 0.5) * 150),
      };
    });

    const batchSize = 12;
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

    const crackStartOffset = 0;
    const fallStartTime = SHATTER_CRACK_DURATION_MS;
    const totalEndTime =
      SHATTER_CRACK_DURATION_MS +
      SHATTER_FALL_DURATION_MS +
      SHATTER_CLEANUP_BUFFER_MS;

    const step = (now: number) => {
      if (lastNow === null) {
        lastNow = now;
        populateNextBatch();
        rafId = window.requestAnimationFrame(step);
        return;
      }

      // Populate remaining shard clones incrementally during the crack spread frames
      populateNextBatch();

      // Clamp frame delta to <=34ms so Next.js route mounting or Safari layer upload
      // never skips or telescopes the 0.3s cracks or 1.2s falling shards.
      const rawDt = Math.max(0, now - lastNow);
      lastNow = now;
      const dt = Math.min(rawDt, 34);
      elapsedMs += dt;

      // Trigger destination route transition silently after shards have warmed up
      if (!navigated && populatedCount >= shards.length && elapsedMs >= 90) {
        navigated = true;
        onNavigate(shatter.href);
      }

      // Phase 1: Thin white cracks spread outward from exact click/tap origin (~0.3s)
      const crackT = elapsedMs - crackStartOffset;
      crackPaths.forEach((path, idx) => {
        const meta = cracks[idx];
        if (!meta) return;
        const p = clamp(
          (crackT - meta.delayMs) / Math.max(1, meta.durationMs),
          0,
          1,
        );
        const eased = easeOutCubic(p);
        path.style.strokeDashoffset = `${round1(meta.length * (1 - eased))}`;
      });

      if (flashRef.current) {
        const fp = clamp(crackT / 220, 0, 1);
        const fe = easeOutCubic(fp);
        flashRef.current.style.opacity = `${round1(0.88 * (1 - fp))}`;
        flashRef.current.style.transform = `scale(${round1(0.2 + fe * 1.45)})`;
      }

      // Fade crack lines softly once shards begin falling apart
      if (crackSvgRef.current && elapsedMs >= fallStartTime) {
        const fadeP = clamp((elapsedMs - fallStartTime) / 180, 0, 1);
        crackSvgRef.current.style.opacity = `${round1(1 - fadeP)}`;
      }

      // Phase 2: Reveal irregular clipped shards & step 3D gravity tumble (~1.2s)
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

          const p = clamp(
            (fallElapsed - phys.waveDelayMs) / phys.durationMs,
            0,
            1,
          );
          if (p <= 0) continue;

          // Parabolic gravity arc (initial radial impulse + accelerating downward g*p^2)
          const grav = p * p;
          const lin = easeOutCubic(p);
          const x = round1(phys.tx * lin);
          const y = round1(phys.kickY * lin + phys.fallDist * grav);
          const z = round1(phys.tz * p);
          const deg = round1(phys.spinDeg * p);
          const opacity =
            p < 0.7 ? 1 : round1(1 - (p - 0.7) / 0.3);

          shardEl.style.transform = `perspective(1050px) translate3d(${x}px, ${y}px, ${z}px) rotate3d(${phys.rx}, ${phys.ry}, ${phys.rz}, ${deg}deg)`;
          shardEl.style.opacity = `${opacity}`;

          const sheenEl = sheenRefs.current[i];
          if (sheenEl) {
            const glint =
              p < 0.35
                ? 0.14 + (p / 0.35) * 0.42
                : Math.max(0, 0.56 * (1 - (p - 0.35) / 0.65));
            sheenEl.style.opacity = `${round1(glint)}`;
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
  const edgeStrokeColor = shatter.isLightMode
    ? "rgba(8, 9, 11, 0.55)"
    : "rgba(255, 255, 255, 0.88)";

  return (
    <div
      data-testid="glass-shatter-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden select-none"
    >
      {/* Intact frozen viewport shown cleanly during 0.3s fracture build-up */}
      <div
        ref={solidCoverRef}
        className="pointer-events-none fixed inset-0 z-[2]"
      />

      {/* Shattered irregular glass shards (pre-warmed at 0.001 behind cover, revealed at 0.3s) */}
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

            {/* White diagonal specular catch-light */}
            <div
              ref={(el) => {
                sheenRefs.current[index] = el;
              }}
              className="pointer-events-none absolute inset-0"
              style={{
                opacity: 0.14,
                background:
                  "linear-gradient(135deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0.04) 48%, rgba(255,255,255,0.28) 100%)",
              }}
            />

            {/* Razor-sharp edge highlight */}
            <svg
              viewBox={`0 0 ${viewport.width} ${viewport.height}`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points={shard.svgPoints}
                fill="none"
                stroke={edgeStrokeColor}
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ))}
      </div>

      {/* Phase 1 thin white crack lines radiating from exact click/tap point */}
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
          r={24}
          fill={
            shatter.isLightMode
              ? "rgba(8, 9, 11, 0.25)"
              : "rgba(255, 255, 255, 0.88)"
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
              stroke={
                shatter.isLightMode
                  ? "rgba(255, 255, 255, 0.96)"
                  : "rgba(255, 255, 255, 0.95)"
              }
              strokeWidth={crack.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={crack.length}
              strokeDashoffset={crack.length}
              style={{
                opacity: crack.opacity,
                filter: shatter.isLightMode
                  ? "drop-shadow(0 0 1.5px rgba(8, 9, 11, 0.72))"
                  : "drop-shadow(0 0 2px rgba(255, 255, 255, 0.45))",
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
