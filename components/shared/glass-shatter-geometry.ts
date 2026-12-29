export interface Point2D {
  x: number;
  y: number;
}

export type ShatterPreset = "cinematic" | "fast";

export type MobileQuality = "auto" | "low" | "medium" | "high";

export interface ShatterConfig {
  /** Preset baseline ('cinematic' ~2100ms, 'fast' ~1100ms) */
  preset: ShatterPreset;
  /** Total shatter duration in ms (including cracks + release + fall) */
  duration: number;
  /** Duration over which spiderweb cracks expand across the glass (ms) */
  crackDuration: number;
  /** Delay after click before the center fragments start detaching (ms) */
  breakupDelay: number;
  /** Outward wave window over which outer fragments release (ms) */
  releaseWindow: number;
  /** Target fragment budget on desktop */
  fragmentCount: number;
  /** Controls variation between tiny central splinters and large outer pieces (0..1) */
  sizeDistribution: number;
  /** Density multiplier for small splinters concentrated near impact (0.4..2.0) */
  centerDensity: number;
  /** Base number of primary radial cracks from impact */
  radialCrackCount: number;
  /** Density of secondary hairline branch fractures (0..1) */
  branchingAmount: number;
  /** Outward lateral impulse multiplier (intensity) */
  shatterStrength: number;
  /** Forward Z impulse toward the camera */
  forwardVelocity: number;
  /** Downward acceleration in px/s^2 */
  gravity: number;
  /** 3D angular velocity multiplier */
  rotationIntensity: number;
  /** Physical glass thickness in screen px (1..3) */
  edgeThickness: number;
  /** Directional specular glint & Fresnel intensity (0..1.5) */
  reflectionStrength: number;
  /** Deterministic PRNG seed; defaults to random per click */
  seed?: number;
  /** Quality policy on narrow viewports / touch devices */
  mobileQuality: MobileQuality;
}

export const SHATTER_PRESETS: Record<ShatterPreset, Partial<ShatterConfig>> = {
  cinematic: {
    preset: "cinematic",
    duration: 2100,
    crackDuration: 185,
    breakupDelay: 210,
    releaseWindow: 360,
    fragmentCount: 230,
    gravity: 1750,
    forwardVelocity: 340,
    shatterStrength: 1.0,
    rotationIntensity: 1.0,
  },
  fast: {
    preset: "fast",
    duration: 1150,
    crackDuration: 130,
    breakupDelay: 140,
    releaseWindow: 210,
    fragmentCount: 165,
    gravity: 2800,
    forwardVelocity: 400,
    shatterStrength: 1.15,
    rotationIntensity: 1.1,
  },
};

export const DEFAULT_SHATTER_CONFIG: ShatterConfig = {
  preset: "cinematic",
  duration: 2100,
  crackDuration: 185,
  breakupDelay: 210,
  releaseWindow: 360,
  fragmentCount: 230,
  sizeDistribution: 0.8,
  centerDensity: 1.0,
  radialCrackCount: 20,
  branchingAmount: 0.65,
  shatterStrength: 1.0,
  forwardVelocity: 340,
  gravity: 1750,
  rotationIntensity: 1.0,
  edgeThickness: 2.2,
  reflectionStrength: 0.72,
  mobileQuality: "auto",
};

export function resolveShatterConfig(
  overrides?: Partial<ShatterConfig>,
  vw = 1280,
): ShatterConfig {
  const presetName = overrides?.preset ?? DEFAULT_SHATTER_CONFIG.preset;
  const presetValues = SHATTER_PRESETS[presetName] ?? SHATTER_PRESETS.cinematic;
  const merged: ShatterConfig = {
    ...DEFAULT_SHATTER_CONFIG,
    ...presetValues,
    ...overrides,
  };

  // Scale fragment budget cleanly for tablet/mobile viewports without breaking config explicitly passed
  if (!overrides?.fragmentCount) {
    const quality = merged.mobileQuality;
    if (quality === "low" || (quality === "auto" && vw < 640)) {
      merged.fragmentCount = Math.round(merged.fragmentCount * 0.42);
    } else if (quality === "medium" || (quality === "auto" && vw < 1024)) {
      merged.fragmentCount = Math.round(merged.fragmentCount * 0.65);
    }
  }
  if (!overrides?.radialCrackCount) {
    if (vw < 640) {
      merged.radialCrackCount = Math.max(10, Math.round(merged.radialCrackCount * 0.6));
    } else if (vw < 1024) {
      merged.radialCrackCount = Math.max(14, Math.round(merged.radialCrackCount * 0.8));
    }
  }

  return merged;
}

export interface ShatterFragment {
  id: number;
  /** Viewport-clipped polygon vertices in CCW screen-pixel order (Y down) */
  vertices: Point2D[];
  /** UV texture coordinates normalized to [0..1] (V flipped to top-down=1..0 or standard, handled cleanly by renderer) */
  uvs: Point2D[];
  /** Screen-space polygon centroid */
  centroid: Point2D;
  /** Initial 3D world center at Z = 0 */
  initialPosition: [number, number, number];
  /** Screen-space pixel area */
  area: number;
  /** Relative normalized mass factor (larger pieces = heavier) */
  mass: number;
  /** Normalized radial distance from impact origin (0 = impact, 1 = corners) */
  distRatio: number;
  /** Band index (0 = tiny crater splinters, up to 5 = outer shards) */
  band: number;
  /** Linear velocity in world units/sec [vx, vy, vz] */
  velocity: [number, number, number];
  /** Multi-axis angular velocity in rad/sec [wx, wy, wz] */
  angularVelocity: [number, number, number];
  /** Rotational damping factor */
  angularDamping: number;
  /** Time from transition start (ms) when shard detaches */
  releaseTimeMs: number;
  /** Active fall lifetime after release (ms) */
  lifetimeMs: number;
  /** Directional unit normal away from impact */
  dirX: number;
  dirY: number;
}

export interface CrackSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Distance-normalized start/end for progressive reveal */
  startDistRatio: number;
  endDistRatio: number;
  /** Base crack line thickness in CSS px */
  width: number;
  /** Luminance / alpha weight */
  opacity: number;
  /** True for structural fragment edges, false for dead-end secondary hairlines */
  isStructural: boolean;
  /** Highest ring/band this crack relies on for hiding after shards detach */
  releaseTimeMs: number;
  /** Subtle paired dark depth edge for bright primary cracks */
  hasDepthShadow: boolean;
}

export interface SpiderwebFracture {
  fragments: ShatterFragment[];
  cracks: CrackSegment[];
  origin: Point2D;
  viewport: { width: number; height: number };
  seed: number;
  maxDist: number;
  centralSplinterCount: number;
}

export function createPrng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function computeAreaAndCentroid(pts: readonly Point2D[]): {
  area: number;
  centroid: Point2D;
} {
  let doubleArea = 0;
  let cx = 0;
  let cy = 0;
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    const cross = a.x * b.y - b.x * a.y;
    doubleArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  const area = Math.abs(doubleArea) * 0.5;
  if (Math.abs(doubleArea) < 1e-4) {
    let sx = 0;
    let sy = 0;
    for (const p of pts) {
      sx += p.x;
      sy += p.y;
    }
    return {
      area: 0,
      centroid: { x: sx / n, y: sy / n },
    };
  }
  return {
    area,
    centroid: {
      x: cx / (3 * doubleArea),
      y: cy / (3 * doubleArea),
    },
  };
}

function ensureScreenCcw(pts: Point2D[]): Point2D[] {
  // In screen coordinates (Y down), positive shoelace sum means counter-clockwise on visual Y-up
  // Wait: let's compute in Y-up directly: (b.x - a.x) * (-b.y - (-a.y))...
  // Simpler: signed area in Y-up (lx = p.x, ly = -p.y): positive means CCW facing +Z camera.
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    sum += a.x * -b.y - b.x * -a.y;
  }
  if (sum < 0) {
    return [...pts].reverse();
  }
  return pts;
}

/**
 * Exact Sutherland-Hodgman polygon clipper constraining any polygon to `[0, vw] x [0, vh]`.
 */
export function clipPolygonToViewport(
  polygon: readonly Point2D[],
  vw: number,
  vh: number,
): Point2D[] {
  type EdgePlane = {
    inside: (p: Point2D) => boolean;
    intersect: (a: Point2D, b: Point2D) => Point2D;
  };

  const planes: EdgePlane[] = [
    {
      inside: (p) => p.x >= 0,
      intersect: (a, b) => {
        const t = (0 - a.x) / (b.x - a.x || 1e-6);
        return { x: 0, y: a.y + t * (b.y - a.y) };
      },
    },
    {
      inside: (p) => p.x <= vw,
      intersect: (a, b) => {
        const t = (vw - a.x) / (b.x - a.x || 1e-6);
        return { x: vw, y: a.y + t * (b.y - a.y) };
      },
    },
    {
      inside: (p) => p.y >= 0,
      intersect: (a, b) => {
        const t = (0 - a.y) / (b.y - a.y || 1e-6);
        return { x: a.x + t * (b.x - a.x), y: 0 };
      },
    },
    {
      inside: (p) => p.y <= vh,
      intersect: (a, b) => {
        const t = (vh - a.y) / (b.y - a.y || 1e-6);
        return { x: a.x + t * (b.x - a.x), y: vh };
      },
    },
  ];

  let output = [...polygon];
  for (const plane of planes) {
    if (output.length === 0) break;
    const input = output;
    output = [];
    let s = input[input.length - 1];
    for (const e of input) {
      if (plane.inside(e)) {
        if (!plane.inside(s)) {
          output.push(plane.intersect(s, e));
        }
        output.push(e);
      } else if (plane.inside(s)) {
        output.push(plane.intersect(s, e));
      }
      s = e;
    }
  }

  // Deduplicate near-identical consecutive vertices
  const deduped: Point2D[] = [];
  for (const pt of output) {
    const prev = deduped[deduped.length - 1];
    if (
      !prev ||
      Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.25
    ) {
      deduped.push(pt);
    }
  }
  if (deduped.length > 1) {
    const first = deduped[0];
    const last = deduped[deduped.length - 1];
    if (Math.hypot(first.x - last.x, first.y - last.y) <= 0.25) {
      deduped.pop();
    }
  }
  return deduped;
}

function lerpPoint(a: Point2D, b: Point2D, t: number): Point2D {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

/**
 * Generates a watertight, radially biased spiderweb fracture pattern spanning
 * `[0, vw] x [0, vh]` with dense central splinters, varied elongated/angular
 * facets, secondary dead-end cracks, and 3D physical motion attributes.
 */
export function generateSpiderwebFracture(
  vw: number,
  vh: number,
  originX: number,
  originY: number,
  config: ShatterConfig,
): SpiderwebFracture {
  const width = Math.max(240, vw);
  const height = Math.max(240, vh);
  const ox = clamp(originX, 2, width - 2);
  const oy = clamp(originY, 2, height - 2);
  const seed = config.seed ?? Math.floor(Math.random() * 1_000_000_000) + 1;
  const rand = createPrng(seed);

  const rays = clamp(Math.round(config.radialCrackCount), 10, 32);
  const maxDist =
    Math.hypot(Math.max(ox, width - ox), Math.max(oy, height - oy)) + 80;
  const minDim = Math.min(width, height);

  // Determine how aggressively polygons split to meet fragment budget
  const baseBands = 6;
  const desiredSplits = clamp(config.fragmentCount / (rays * baseBands), 0.75, 2.4);
  const centerDensity = clamp(config.centerDensity, 0.4, 2.0);

  // Asymmetric wedge angles (mix of narrow elongated splinters & wider wedges)
  const rawWeights: number[] = [];
  let weightSum = 0;
  for (let i = 0; i < rays; i++) {
    const narrowSplinter = i % 4 === 1 ? 0.42 + rand() * 0.28 : 0.8 + rand() * 0.7;
    rawWeights.push(narrowSplinter);
    weightSum += narrowSplinter;
  }

  const angles: number[] = [];
  let accAngle = rand() * Math.PI * 2;
  for (let i = 0; i < rays; i++) {
    angles.push(accAngle);
    accAngle += (rawWeights[i] / weightSum) * Math.PI * 2;
  }

  // Non-uniform radial band progression: dense near impact, larger farther out
  const bandFactors = [
    0.045 / Math.sqrt(centerDensity),
    0.115 / Math.sqrt(centerDensity),
    0.22,
    0.39,
    0.66,
    1.18,
  ];

  // Vertex grid ring[band][ray]
  const rings: Point2D[][] = Array.from({ length: baseBands }, () => []);
  for (let b = 0; b < baseBands; b++) {
    for (let i = 0; i < rays; i++) {
      const ang = angles[i] + (rand() - 0.5) * 0.045;
      const baseR =
        b < baseBands - 1
          ? Math.max(16 * (b + 1), minDim * bandFactors[b] * (0.76 + rand() * 0.52))
          : maxDist * (1.04 + rand() * 0.12);
      const prevR =
        b > 0
          ? Math.hypot(rings[b - 1][i].x - ox, rings[b - 1][i].y - oy) + 14
          : 14;
      const r = Math.max(baseR, prevR);
      rings[b].push({
        x: ox + Math.cos(ang) * r,
        y: oy + Math.sin(ang) * r,
      });
    }
  }

  const originPt: Point2D = { x: ox, y: oy };
  const rawPolygons: Array<{ pts: Point2D[]; band: number }> = [];
  const cracks: CrackSegment[] = [];

  const pushSubdividedCell = (pts: Point2D[], band: number) => {
    // Near impact or on wide wedges, recursively split into asymmetric triangles,
    // quads, and elongated sharp splinters while keeping zero gaps.
    const splitChance =
      band === 0
        ? clamp(0.45 * centerDensity * (desiredSplits * 0.8), 0.15, 0.88)
        : band === 1
          ? clamp(0.88 * centerDensity * (desiredSplits * 0.72), 0.35, 0.96)
          : band === 2
            ? clamp(0.68 * desiredSplits * 0.72, 0.25, 0.92)
            : band === 3
              ? clamp(0.52 * desiredSplits * 0.65, 0.15, 0.8)
              : clamp(0.32 * desiredSplits * 0.6, 0.08, 0.6);

    if (pts.length === 3) {
      if (rand() < splitChance) {
        // Split triangle along one edge into 2 sharper elongated splinters
        const edgeChoice = Math.floor(rand() * 3);
        const a = pts[edgeChoice];
        const b = pts[(edgeChoice + 1) % 3];
        const c = pts[(edgeChoice + 2) % 3];
        const splitT = 0.28 + rand() * 0.44;
        const m = lerpPoint(b, c, splitT);
        rawPolygons.push({ pts: [a, b, m], band });
        rawPolygons.push({ pts: [a, m, c], band });
        cracks.push({
          x1: a.x,
          y1: a.y,
          x2: m.x,
          y2: m.y,
          startDistRatio: clamp(Math.hypot(a.x - ox, a.y - oy) / maxDist, 0, 1),
          endDistRatio: clamp(Math.hypot(m.x - ox, m.y - oy) / maxDist, 0, 1),
          width: clamp(1.3 - band * 0.14, 0.55, 1.45),
          opacity: clamp(0.9 - band * 0.08, 0.42, 0.92),
          isStructural: true,
          releaseTimeMs: 0,
          hasDepthShadow: rand() > 0.45,
        });
        return;
      }
      rawPolygons.push({ pts, band });
      return;
    }

    // 4-vertex quad
    if (rand() < splitChance) {
      const mode = rand();
      const [p0, p1, p2, p3] = pts;
      if (mode < 0.58) {
        // Diagonal split -> 2 distinct triangles (varying between diagonal directions)
        const diagA = rand() > 0.5;
        const tri1 = diagA ? [p0, p1, p2] : [p0, p1, p3];
        const tri2 = diagA ? [p0, p2, p3] : [p1, p2, p3];
        const ca = diagA ? p0 : p1;
        const cb = diagA ? p2 : p3;
        cracks.push({
          x1: ca.x,
          y1: ca.y,
          x2: cb.x,
          y2: cb.y,
          startDistRatio: clamp(Math.hypot(ca.x - ox, ca.y - oy) / maxDist, 0, 1),
          endDistRatio: clamp(Math.hypot(cb.x - ox, cb.y - oy) / maxDist, 0, 1),
          width: clamp(1.25 - band * 0.13, 0.5, 1.4),
          opacity: clamp(0.88 - band * 0.08, 0.4, 0.9),
          isStructural: true,
          releaseTimeMs: 0,
          hasDepthShadow: rand() > 0.45,
        });

        // On band 1 & 2, occasionally further bisect a triangle into thin sharp splinters
        if (band <= 2 && rand() < splitChance * 0.52) {
          pushSubdividedCell(tri1, band);
        } else {
          rawPolygons.push({ pts: tri1, band });
        }
        if (band <= 2 && rand() < splitChance * 0.44) {
          pushSubdividedCell(tri2, band);
        } else {
          rawPolygons.push({ pts: tri2, band });
        }
        return;
      } else {
        // Asymmetric chord split (radial sliver + skewed quad or 2 skewed quads)
        const t1 = 0.25 + rand() * 0.5;
        const t2 = 0.25 + rand() * 0.5;
        const m1 = lerpPoint(p0, p3, t1);
        const m2 = lerpPoint(p1, p2, t2);
        cracks.push({
          x1: m1.x,
          y1: m1.y,
          x2: m2.x,
          y2: m2.y,
          startDistRatio: clamp(Math.hypot(m1.x - ox, m1.y - oy) / maxDist, 0, 1),
          endDistRatio: clamp(Math.hypot(m2.x - ox, m2.y - oy) / maxDist, 0, 1),
          width: clamp(1.2 - band * 0.12, 0.5, 1.35),
          opacity: clamp(0.84 - band * 0.08, 0.4, 0.88),
          isStructural: true,
          releaseTimeMs: 0,
          hasDepthShadow: rand() > 0.5,
        });
        rawPolygons.push({ pts: [p0, p1, m2, m1], band });
        rawPolygons.push({ pts: [m1, m2, p2, p3], band });
        return;
      }
    }

    rawPolygons.push({ pts, band });
  };

  for (let i = 0; i < rays; i++) {
    const next = (i + 1) % rays;
    const p0a = rings[0][i];
    const p0b = rings[0][next];

    pushSubdividedCell([originPt, p0a, p0b], 0);

    // Emit radial spine segments with subtle depth-tapered thickness
    let prevPt = originPt;
    for (let b = 0; b < baseBands; b++) {
      const curPt = rings[b][i];
      const nextPt = rings[b][next];
      const rStart = clamp(Math.hypot(prevPt.x - ox, prevPt.y - oy) / maxDist, 0, 1);
      const rEnd = clamp(Math.hypot(curPt.x - ox, curPt.y - oy) / maxDist, 0, 1);

      cracks.push({
        x1: prevPt.x,
        y1: prevPt.y,
        x2: curPt.x,
        y2: curPt.y,
        startDistRatio: rStart,
        endDistRatio: rEnd,
        width: clamp(1.65 - b * 0.18, 0.5, 1.7),
        opacity: clamp(0.95 - b * 0.09, 0.4, 0.96),
        isStructural: true,
        releaseTimeMs: 0,
        hasDepthShadow: b <= 3 && rand() > 0.35,
      });

      // Concentric ring edge connecting adjacent radial spines
      if (b < baseBands - 1) {
        const ringR1 = clamp(Math.hypot(curPt.x - ox, curPt.y - oy) / maxDist, 0, 1);
        const ringR2 = clamp(Math.hypot(nextPt.x - ox, nextPt.y - oy) / maxDist, 0, 1);
        cracks.push({
          x1: curPt.x,
          y1: curPt.y,
          x2: nextPt.x,
          y2: nextPt.y,
          startDistRatio: ringR1,
          endDistRatio: ringR2,
          width: clamp(1.4 - b * 0.17, 0.48, 1.45),
          opacity: clamp(0.9 - b * 0.1, 0.36, 0.92),
          isStructural: true,
          releaseTimeMs: 0,
          hasDepthShadow: b <= 2 && rand() > 0.45,
        });
      }

      if (b > 0) {
        pushSubdividedCell(
          [rings[b - 1][i], rings[b][i], rings[b][next], rings[b - 1][next]],
          b,
        );
      }

      prevPt = curPt;
    }
  }

  // Build watertight clipped ShatterFragments with physically based motion
  const fragments: ShatterFragment[] = [];
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const typicalCellArea = (width * height) / Math.max(40, rawPolygons.length);
  let centralSplinterCount = 0;

  for (const raw of rawPolygons) {
    const clipped = clipPolygonToViewport(raw.pts, width, height);
    if (clipped.length < 3) continue;

    const ccw = ensureScreenCcw(clipped);
    const { area, centroid } = computeAreaAndCentroid(ccw);
    if (area < 3) continue;

    const dx = centroid.x - ox;
    const dy = centroid.y - oy;
    const dist = Math.hypot(dx, dy) || 1;
    const distRatio = clamp(dist / maxDist, 0, 1);
    const dirX = dx / dist;
    const dirY = dy / dist;

    if (raw.band <= 1 || area < typicalCellArea * 0.32) {
      centralSplinterCount++;
    }

    const mass = clamp(Math.sqrt(area / typicalCellArea), 0.35, 2.6);

    // Stronger impulse near impact; outer large shards release later with steadier drift
    const nearBoost = Math.pow(1 - distRatio * 0.65, 1.35);
    const lateralAngleJitter = (rand() - 0.5) * 0.42;
    const cosJ = Math.cos(lateralAngleJitter);
    const sinJ = Math.sin(lateralAngleJitter);
    const jDirX = dirX * cosJ - dirY * sinJ;
    const jDirY = dirX * sinJ + dirY * cosJ;

    const baseLateralSpeed =
      (95 + rand() * 195) * nearBoost * config.shatterStrength / Math.pow(mass, 0.25);
    const vx = jDirX * baseLateralSpeed + (rand() - 0.5) * 55;
    // Slight upward kick near impact + initial radial spread (Y-up world space: +vy is UP!)
    const vy = -jDirY * baseLateralSpeed + (25 + rand() * 75) * nearBoost;
    // Positive depth velocity (+Z moves shard forward toward the camera!)
    const vz =
      (0.55 + rand() * 0.7) *
      config.forwardVelocity *
      (0.45 + nearBoost * 0.85) /
      Math.pow(mass, 0.3);

    // Independent multi-axis tumble (smaller splinters spin briskly, big pieces slower)
    const spinBase =
      (1.4 + rand() * 3.4) * config.rotationIntensity / Math.pow(mass, 0.45);
    const wx = (rand() > 0.5 ? 1 : -1) * spinBase * (0.45 + rand() * 0.85);
    const wy = (rand() > 0.5 ? 1 : -1) * spinBase * (0.45 + rand() * 0.85);
    const wz = (rand() > 0.5 ? 1 : -1) * spinBase * (0.25 + rand() * 0.65);

    // Distance-staggered release: center opens first (Phase 3), outer wave follows (Phase 4)
    const waveOffset =
      Math.pow(distRatio, 0.82) * config.releaseWindow + rand() * 55;
    const releaseTimeMs = config.breakupDelay + waveOffset;

    // Larger pieces remain visible slightly longer while smaller fast splinters clear earlier
    const remainingBudget = Math.max(
      550,
      config.duration - config.breakupDelay,
    );
    const lifetimeMs = clamp(
      remainingBudget * (0.62 + mass * 0.16 + rand() * 0.18),
      480,
      config.duration * 0.92,
    );

    const uvs: Point2D[] = ccw.map((p) => ({
      x: clamp(p.x / width, 0, 1),
      y: clamp(1 - p.y / height, 0, 1),
    }));

    fragments.push({
      id: fragments.length,
      vertices: ccw,
      uvs,
      centroid,
      initialPosition: [centroid.x - halfW, halfH - centroid.y, 0],
      area,
      mass,
      distRatio,
      band: raw.band,
      velocity: [vx, vy, vz],
      angularVelocity: [wx, wy, wz],
      angularDamping: 0.25 + rand() * 0.25,
      releaseTimeMs,
      lifetimeMs,
      dirX,
      dirY,
    });
  }

  // Secondary non-structural hairline cracks branching into fragments
  const branchTotal = Math.round(rays * 3.5 * clamp(config.branchingAmount, 0, 1));
  for (let b = 0; b < branchTotal; b++) {
    const srcFrag = fragments[Math.floor(rand() * Math.min(fragments.length, Math.max(12, Math.floor(fragments.length * 0.72))))];
    if (!srcFrag || srcFrag.vertices.length < 3) continue;
    const edgePt = srcFrag.vertices[Math.floor(rand() * srcFrag.vertices.length)];
    const targetPt = lerpPoint(edgePt, srcFrag.centroid, 0.35 + rand() * 0.45);
    const r1 = clamp(Math.hypot(edgePt.x - ox, edgePt.y - oy) / maxDist, 0, 1);
    const r2 = clamp(Math.hypot(targetPt.x - ox, targetPt.y - oy) / maxDist, 0, 1);

    cracks.push({
      x1: edgePt.x,
      y1: edgePt.y,
      x2: targetPt.x,
      y2: targetPt.y,
      startDistRatio: r1,
      endDistRatio: r2,
      width: clamp(0.95 - r1 * 0.45, 0.4, 1.05),
      opacity: clamp(0.76 - r1 * 0.32, 0.3, 0.8),
      isStructural: false,
      releaseTimeMs: srcFrag.releaseTimeMs,
      hasDepthShadow: false,
    });
  }

  // Assign release times to structural cracks so cracks vanish inside holes that already opened
  for (const crack of cracks) {
    if (crack.isStructural) {
      const avgDist = (crack.startDistRatio + crack.endDistRatio) * 0.5;
      crack.releaseTimeMs =
        config.breakupDelay + Math.pow(avgDist, 0.82) * config.releaseWindow;
    }
  }

  return {
    fragments,
    cracks,
    origin: originPt,
    viewport: { width, height },
    seed,
    maxDist,
    centralSplinterCount,
  };
}
