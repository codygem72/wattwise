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
export const SHATTER_WAVE_SPREAD_MS = 240;
export const SHATTER_CLEANUP_BUFFER_MS = 120;

export interface Point2D {
  x: number;
  y: number;
}

export interface ShardBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export interface GlassShard {
  id: string;
  points: Point2D[];
  bounds: ShardBounds;
  clipPath: string;
  svgPoints: string;
  localOrigin: Point2D;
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

function computeVisibleCentroid(
  points: readonly Point2D[],
  vw: number,
  vh: number,
): Point2D {
  let sx = 0;
  let sy = 0;
  for (const pt of points) {
    sx += clamp(pt.x, 0, vw);
    sy += clamp(pt.y, 0, vh);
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
 * Generates 36 sharp, irregular spiderweb polygons (dense crater shards near
 * the click origin transitioning to sweeping outer shards) with tight per-shard
 * bounding boxes for 60fps GPU compositing.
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

  const rays = 8;
  const maxDist =
    Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) + 160;
  const minDim = Math.min(width, height);

  // Asymmetric ray angles so every wedge feels organically fractured
  const angles: number[] = [];
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const jitter = (rand() - 0.5) * step * 0.5;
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

    const r1 = Math.max(34, minDim * (0.075 + rand() * 0.05));
    const r2 = Math.max(r1 + 48, minDim * (0.19 + rand() * 0.1));
    const r3 = Math.max(r2 + 80, minDim * (0.39 + rand() * 0.18));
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
    const centroid = computeVisibleCentroid(pts, width, height);
    const dx = centroid.x - ox;
    const dy = centroid.y - oy;
    const dist = Math.hypot(dx, dy) || 1;

    // Tight bounding box clamped to viewport with 2px pad so each shard uses minimal GPU memory
    let rawMinX = Infinity;
    let rawMinY = Infinity;
    let rawMaxX = -Infinity;
    let rawMaxY = -Infinity;
    for (const p of pts) {
      if (p.x < rawMinX) rawMinX = p.x;
      if (p.y < rawMinY) rawMinY = p.y;
      if (p.x > rawMaxX) rawMaxX = p.x;
      if (p.y > rawMaxY) rawMaxY = p.y;
    }

    const minX = clamp(Math.floor(rawMinX) - 2, 0, width - 8);
    const minY = clamp(Math.floor(rawMinY) - 2, 0, height - 8);
    const maxX = clamp(Math.ceil(rawMaxX) + 2, minX + 8, width);
    const maxY = clamp(Math.ceil(rawMaxY) + 2, minY + 8, height);
    const boxW = Math.max(8, maxX - minX);
    const boxH = Math.max(8, maxY - minY);

    const clipPoints = pts
      .map((p) => `${round1(p.x - minX)}px ${round1(p.y - minY)}px`)
      .join(", ");
    const svgPoints = pts
      .map((p) => `${round1(p.x - minX)},${round1(p.y - minY)}`)
      .join(" ");

    shards.push({
      id: `shard-${shards.length}`,
      points: pts,
      bounds: { minX, minY, width: boxW, height: boxH },
      clipPath: `polygon(${clipPoints})`,
      svgPoints,
      localOrigin: {
        x: round1(clamp(centroid.x - minX, 0, boxW)),
        y: round1(clamp(centroid.y - minY, 0, boxH)),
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

    // Ring 0: 8 tight crater triangles right around the click origin
    pushShard([originPt, p1a, p1b], 0);

    // Ring 1: split 2 opposite quads diagonally into triangles -> 10 shards
    if (i === 0 || i === 4) {
      if (rand() > 0.5) {
        pushShard([p1a, p2a, p2b], 1);
        pushShard([p1a, p2b, p1b], 1);
        cracks.push({
          id: `crack-d1-${i}`,
          d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
          delayMs: 65 + Math.round(rand() * 40),
          durationMs: 130,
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
          delayMs: 65 + Math.round(rand() * 40),
          durationMs: 130,
          strokeWidth: 1.1,
          opacity: 0.8,
          length: polylineLength([p2a, p1b]),
        });
      }
    } else {
      pushShard([p1a, p2a, p2b, p1b], 1);
    }

    // Ring 2: split 2 offset quads diagonally into triangles -> 10 shards
    if (i === 2 || i === 6) {
      pushShard([p2a, p3a, p3b], 2);
      pushShard([p2a, p3b, p2b], 2);
      cracks.push({
        id: `crack-d2-${i}`,
        d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p3b.x)} ${round1(p3b.y)}`,
        delayMs: 95 + Math.round(rand() * 50),
        durationMs: 140,
        strokeWidth: 1.05,
        opacity: 0.76,
        length: polylineLength([p2a, p3b]),
      });
    } else {
      pushShard([p2a, p3a, p3b, p2b], 2);
    }

    // Ring 3: 8 outer edge shards (8 + 10 + 10 + 8 = 36 sharp shards total!)
    pushShard([p3a, p4a, p4b, p3b], 3);

    // Primary radial spiderweb spine radiating directly from exact impact origin
    const rayPts = [originPt, p1a, p2a, p3a, p4a];
    cracks.push({
      id: `crack-ray-${i}`,
      d: `M ${round1(ox)} ${round1(oy)} L ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p3a.x)} ${round1(p3a.y)} L ${round1(p4a.x)} ${round1(p4a.y)}`,
      delayMs: Math.round(rand() * 25),
      durationMs: 170 + Math.round(rand() * 45),
      strokeWidth: 1.45 + rand() * 0.4,
      opacity: 0.94,
      length: polylineLength(rayPts),
    });

    // Concentric spiderweb stress rings around click point
    cracks.push({
      id: `crack-r1-${i}`,
      d: `M ${round1(p1a.x)} ${round1(p1a.y)} L ${round1(p1b.x)} ${round1(p1b.y)}`,
      delayMs: 40 + Math.round(rand() * 40),
      durationMs: 115,
      strokeWidth: 1.35,
      opacity: 0.92,
      length: polylineLength([p1a, p1b]),
    });
    cracks.push({
      id: `crack-r2-${i}`,
      d: `M ${round1(p2a.x)} ${round1(p2a.y)} L ${round1(p2b.x)} ${round1(p2b.y)}`,
      delayMs: 70 + Math.round(rand() * 45),
      durationMs: 130,
      strokeWidth: 1.2,
      opacity: 0.84,
      length: polylineLength([p2a, p2b]),
    });
    cracks.push({
      id: `crack-r3-${i}`,
      d: `M ${round1(p3a.x)} ${round1(p3a.y)} L ${round1(p3b.x)} ${round1(p3b.y)}`,
      delayMs: 105 + Math.round(rand() * 50),
      durationMs: 140,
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
  const toRemove: Element[] = [];
  const elements = node.querySelectorAll<HTMLElement>("*");
  for (const el of elements) {
    if (el.id) {
      el.removeAttribute("id");
    }
    if (
      el.classList.contains("sr-only") ||
      el.classList.contains("pill-nav__measure") ||
      el.classList.contains("pill-nav__face-alt")
    ) {
      toRemove.push(el);
      continue;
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
  for (const rem of toRemove) {
    rem.remove();
  }
}

function stampBlockRects(sourceEl: HTMLElement, clonedEl: HTMLElement): void {
  const rect = sourceEl.getBoundingClientRect();
  clonedEl.dataset.sRect = `${Math.round(rect.left)},${Math.round(rect.top)},${Math.round(rect.right)},${Math.round(rect.bottom)}`;

  // Stamp child blocks up to 3 levels inside grid/flex columns so shards can drop untouched cards
  const walk = (src: Element, dst: Element, depth: number) => {
    if (depth > 3) return;
    const srcChildren = src.children;
    const dstChildren = dst.children;
    const count = Math.min(srcChildren.length, dstChildren.length);
    for (let i = 0; i < count; i++) {
      const sChild = srcChildren[i];
      const dChild = dstChildren[i];
      if (!(sChild instanceof HTMLElement) || !(dChild instanceof HTMLElement)) {
        continue;
      }
      const r = sChild.getBoundingClientRect();
      if (r.width >= 48 && r.height >= 36) {
        dChild.dataset.sRect = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`;
      }
      walk(sChild, dChild, depth + 1);
    }
  };
  walk(sourceEl, clonedEl, 0);
}

/**
 * Strips DOM subtrees outside a shard's tight bounding box while preserving fixed
 * box dimensions so siblings never shift and each shard stays tiny in memory.
 */
function pruneCloneForBounds(rootClone: HTMLElement, bounds: ShardBounds): HTMLElement {
  const maxX = bounds.minX + bounds.width;
  const maxY = bounds.minY + bounds.height;
  const annotated = rootClone.querySelectorAll<HTMLElement>("[data-s-rect]");

  for (const block of annotated) {
    if (!rootClone.contains(block)) continue;
    const raw = block.dataset.sRect;
    if (!raw) continue;
    const parts = raw.split(",");
    if (parts.length !== 4) continue;
    const left = Number(parts[0]);
    const top = Number(parts[1]);
    const right = Number(parts[2]);
    const bottom = Number(parts[3]);

    if (
      right < bounds.minX - 4 ||
      left > maxX + 4 ||
      bottom < bounds.minY - 4 ||
      top > maxY + 4
    ) {
      block.style.width = `${Math.max(0, right - left)}px`;
      block.style.height = `${Math.max(0, bottom - top)}px`;
      block.style.flexShrink = "0";
      block.replaceChildren();
    }
  }

  return rootClone;
}

/**
 * Builds one lightweight frozen DOM snapshot of the currently visible viewport
 * with pre-measured block bounds for instant per-shard culling.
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
          stampBlockRects(child, clonedSticky);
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
        stampBlockRects(child, clonedChild);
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
  lastOpacity: number;
  lastGlare: number;
  done: boolean;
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
            ? 50 + Math.round(rand() * 30)
            : shard.ring === 2
              ? 125 + Math.round(rand() * 50)
              : 195 + Math.round(rand() * 55);

      return {
        tx: round1(shard.dirX * spreadImpulse + (rand() - 0.5) * 64),
        kickY: round1(
          shard.dirY * (32 + rand() * 40) - (22 + rand() * 30),
        ),
        fallDist: round1(vh * (0.85 + rand() * 0.52)),
        tz: round1(innerBoost * 150 + (rand() - 0.5) * 130),
        rx: round1((rand() - 0.5) * 1.8),
        ry: round1((rand() - 0.5) * 1.8),
        rz: round1((rand() - 0.5) * 1.1),
        spinDeg: round1((rand() > 0.5 ? 1 : -1) * (42 + rand() * 88)),
        waveDelayMs: ringWave,
        durationMs: SHATTER_FALL_DURATION_MS + Math.round((rand() - 0.5) * 160),
        glarePeakAt: 0.18 + rand() * 0.32,
        glarePeakIntensity: 0.45 + rand() * 0.45,
        lastOpacity: 1,
        lastGlare: 0.12,
        done: false,
      };
    });

    // Populate cropped shards in light batches of 6 across frames 1-6 so frame timing stays smooth
    const batchSize = 6;
    let populatedCount = 0;
    const populateNextBatch = () => {
      if (!shatter.snapshotTemplate) {
        populatedCount = shards.length;
        return;
      }
      if (populatedCount >= shards.length) return;
      const limit = Math.min(shards.length, populatedCount + batchSize);
      for (let i = populatedCount; i < limit; i++) {
        const shard = shards[i];
        const shardEl = shardRefs.current[i];
        const contentHost = shardEl?.firstElementChild as HTMLElement | null;
        if (contentHost && shard && contentHost.childElementCount === 0) {
          const croppedTree = pruneCloneForBounds(
            shatter.snapshotTemplate.cloneNode(true) as HTMLElement,
            shard.bounds,
          );
          contentHost.appendChild(croppedTree);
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

      // Cap delta at 25ms so React navigation work never skips frames
      const rawDt = Math.max(0, now - lastNow);
      lastNow = now;
      const dt = Math.min(rawDt, 25);
      elapsedMs += dt;

      // Defer destination transition inside startTransition so it runs concurrently
      // behind the solid cover once all cropped shards are built
      if (!navigated && populatedCount >= shards.length && elapsedMs >= 120) {
        navigated = true;
        React.startTransition(() => {
          onNavigate(shatter.href);
        });
      }

      // Phase 1 (~0.28s): Rapid spiderweb cracks spread outward + bright starburst flash
      if (elapsedMs <= fallStartTime + 220) {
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
          const fp = clamp(elapsedMs / 180, 0, 1);
          const fe = easeOutCubic(fp);
          flashRef.current.style.opacity = `${round1(0.95 * (1 - fp * fp))}`;
          flashRef.current.style.transform = `scale(${round1(0.25 + fe * 1.9)})`;
        }

        if (crackSvgRef.current && elapsedMs >= fallStartTime) {
          const fadeP = clamp((elapsedMs - fallStartTime) / 210, 0, 1);
          crackSvgRef.current.style.opacity = `${round1(1 - fadeP)}`;
          if (fadeP >= 1) {
            crackSvgRef.current.style.display = "none";
          }
        }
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
          const phys = shardPhysics[i];
          const shardEl = shardRefs.current[i];
          if (!shardEl || !phys || phys.done) continue;

          const localElapsed = fallElapsed - phys.waveDelayMs;
          if (localElapsed <= 0) {
            continue;
          }

          const p = clamp(localElapsed / phys.durationMs, 0, 1);
          if (p >= 1) {
            phys.done = true;
            shardEl.style.display = "none";
            continue;
          }

          const grav = p * p;
          const lin = easeOutCubic(p);

          const x = round1(phys.tx * lin);
          const y = round1(phys.kickY * lin + phys.fallDist * grav);
          const z = round1(phys.tz * lin);
          const deg = round1(phys.spinDeg * p);
          const opacity = p < 0.72 ? 1 : round1(1 - (p - 0.72) / 0.28);

          shardEl.style.transform = `perspective(1050px) translate3d(${x}px, ${y}px, ${z}px) rotate3d(${phys.rx}, ${phys.ry}, ${phys.rz}, ${deg}deg)`;
          if (opacity !== phys.lastOpacity) {
            phys.lastOpacity = opacity;
            shardEl.style.opacity = `${opacity}`;
          }

          const sheenEl = sheenRefs.current[i];
          if (sheenEl) {
            const distFromPeak = Math.abs(p - phys.glarePeakAt);
            const glintBand = Math.max(0, 1 - distFromPeak / 0.24);
            const glare = round1(
              (0.12 + phys.glarePeakIntensity * glintBand * glintBand) *
                opacity,
            );
            if (glare !== phys.lastGlare) {
              phys.lastGlare = glare;
              sheenEl.style.opacity = `${glare}`;
            }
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

      {/* Tight-cropped spiderweb glass shards */}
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
            className="pointer-events-none fixed overflow-hidden"
            style={{
              left: `${shard.bounds.minX}px`,
              top: `${shard.bounds.minY}px`,
              width: `${shard.bounds.width}px`,
              height: `${shard.bounds.height}px`,
              clipPath: shard.clipPath,
              WebkitClipPath: shard.clipPath,
              transformOrigin: `${shard.localOrigin.x}px ${shard.localOrigin.y}px`,
              contain: "layout style paint",
              willChange: "transform, opacity",
            }}
          >
            {/* Pruned frozen view shifted cleanly into tight bounding box */}
            <div
              className="pointer-events-none absolute top-0 left-0"
              style={{
                width: `${viewport.width}px`,
                height: `${viewport.height}px`,
                transform: `translate3d(${-shard.bounds.minX}px, ${-shard.bounds.minY}px, 0)`,
              }}
            />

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

            {/* Cut-glass bevel edge highlight scoped tightly to shard box */}
            <svg
              viewBox={`0 0 ${shard.bounds.width} ${shard.bounds.height}`}
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <polygon
                points={shard.svgPoints}
                fill="none"
                stroke={edgeHighlight}
                strokeWidth="3"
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
              stroke={
                shatter.isLightMode
                  ? "rgba(255, 255, 255, 0.98)"
                  : "rgba(255, 255, 255, 0.95)"
              }
              strokeWidth={crack.strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={crack.length}
              strokeDashoffset={crack.length}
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
