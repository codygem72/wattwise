import type { CapturedViewportTexture } from "@/components/shared/glass-shatter-capture";
import type {
  ShatterConfig,
  ShatterFragment,
  SpiderwebFracture,
} from "@/components/shared/glass-shatter-geometry";

const VERTEX_SHADER_SOURCE = `
  attribute vec3 a_pos;
  attribute vec3 a_normal;
  attribute vec2 a_uv;
  attribute float a_face;

  uniform mat4 u_proj;
  uniform mat4 u_model;

  varying vec2 v_uv;
  varying vec3 v_normal;
  varying vec3 v_worldPos;
  varying float v_face;

  void main() {
    vec4 worldPos = u_model * vec4(a_pos, 1.0);
    v_worldPos = worldPos.xyz;
    v_normal = normalize(mat3(u_model) * a_normal);
    v_uv = a_uv;
    v_face = a_face;
    gl_Position = u_proj * worldPos;
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;

  uniform sampler2D u_tex;
  uniform vec3 u_cameraPos;
  uniform float u_alpha;
  uniform float u_reflectionStrength;

  varying vec2 v_uv;
  varying vec3 v_normal;
  varying vec3 v_worldPos;
  varying float v_face;

  void main() {
    vec4 tex = texture2D(u_tex, v_uv);
    vec3 N = normalize(v_normal);
    vec3 V = normalize(u_cameraPos - v_worldPos);

    vec3 L1 = normalize(vec3(0.36, 0.68, 0.72));
    vec3 L2 = normalize(vec3(-0.55, -0.25, 0.76));

    float nDotL1 = max(dot(N, L1), 0.0);
    float nDotL2 = max(dot(N, L2), 0.0);

    vec3 H1 = normalize(L1 + V);
    vec3 H2 = normalize(L2 + V);
    float specKey = pow(max(dot(N, H1), 0.0), 38.0);
    float specRim = pow(max(dot(N, H2), 0.0), 22.0);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

    float glint = (specKey * 0.92 + specRim * 0.42 + fresnel * 0.48) * u_reflectionStrength;
    vec3 specularColor = vec3(0.95, 0.97, 1.0);

    vec3 outColor;
    float outAlpha = u_alpha;

    if (v_face < 0.5) {
      // Front face: preserves original webpage colors crisply with restrained studio lighting
      vec3 baseFront = tex.rgb * (0.93 + 0.09 * nDotL1 + 0.04 * nDotL2);
      outColor = mix(baseFront, specularColor, clamp(glint * 0.85, 0.0, 0.9));
    } else if (v_face < 1.5) {
      // Reverse face: subtly darkened & silver-cooled reflective backside
      vec3 baseBack = tex.rgb * 0.45 + vec3(0.07, 0.085, 0.105);
      outColor = mix(baseBack, specularColor, clamp(glint * 0.95, 0.0, 0.92));
    } else {
      // Extruded thickness side faces: cool translucent silver-gray glass edges
      vec3 sideTint = vec3(0.56, 0.62, 0.70) + vec3(0.28, 0.31, 0.36) * nDotL1;
      outColor = mix(sideTint, specularColor, clamp(specKey * 0.75 + fresnel * 0.7, 0.0, 0.95));
      outAlpha = u_alpha * 0.92;
    }

    gl_FragColor = vec4(outColor, outAlpha);
  }
`;

interface FragmentDrawSlice {
  startVertex: number;
  vertexCount: number;
  fragment: ShatterFragment;
}

export interface ShatterRendererHandle {
  mode: "webgl" | "canvas2d";
  renderFrame: (elapsedMs: number) => boolean;
  dispose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function easeOutCubic(t: number): number {
  const inv = 1 - clamp(t, 0, 1);
  return 1 - inv * inv * inv;
}

function buildPerspectiveMatrix(
  out: Float32Array,
  fovRad: number,
  aspect: number,
  near: number,
  far: number,
): void {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
}

function writeModelMatrix(
  out: Float32Array,
  tx: number,
  ty: number,
  tz: number,
  rx: number,
  ry: number,
  rz: number,
): void {
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);

  // Rz * Ry * Rx in column-major order
  out[0] = cy * cz;
  out[1] = cy * sz;
  out[2] = -sy;
  out[3] = 0;

  out[4] = sx * sy * cz - cx * sz;
  out[5] = sx * sy * sz + cx * cz;
  out[6] = sx * cy;
  out[7] = 0;

  out[8] = cx * sy * cz + sx * sz;
  out[9] = cx * sy * sz - sx * cz;
  out[10] = cx * cy;
  out[11] = 0;

  out[12] = tx;
  out[13] = ty;
  out[14] = tz;
  out[15] = 1;
}

/**
 * Analytic frame-rate-independent fragment transform & fade computation.
 * Uses momentum + parabolic gravity + rotational damping + size-biased lifetime.
 */
function evaluateFragmentState(
  frag: ShatterFragment,
  elapsedMs: number,
  config: ShatterConfig,
  camZ: number,
  vh: number,
  vw: number,
): {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  alpha: number;
} {
  const [x0, y0, z0] = frag.initialPosition;
  if (elapsedMs <= frag.releaseTimeMs) {
    return {
      visible: true,
      x: x0,
      y: y0,
      z: z0,
      rx: 0,
      ry: 0,
      rz: 0,
      alpha: 1,
    };
  }

  const localMs = elapsedMs - frag.releaseTimeMs;
  if (localMs >= frag.lifetimeMs) {
    return {
      visible: false,
      x: x0,
      y: y0,
      z: z0,
      rx: 0,
      ry: 0,
      rz: 0,
      alpha: 0,
    };
  }

  const t = localMs / 1000;
  // Subtle lateral air drag slows horizontal burst slightly while gravity dominates fall
  const drag = 1 - Math.min(0.32, t * 0.22);
  const x = x0 + frag.velocity[0] * t * drag;
  const y = y0 + frag.velocity[1] * t - 0.5 * config.gravity * t * t;
  // Forward depth approach toward camera (+Z capped safely before near-clipping camera plane)
  const rawZ = z0 + frag.velocity[2] * t * (1 - Math.min(0.35, t * 0.24));
  const z = Math.min(camZ * 0.62, rawZ);

  const dampFactor = (1 - Math.exp(-frag.angularDamping * 1.6 * t)) / (frag.angularDamping * 1.6 || 1);
  const rotTime = dampFactor * 0.65 + t * 0.35;
  const rx = frag.angularVelocity[0] * rotTime;
  const ry = frag.angularVelocity[1] * rotTime;
  const rz = frag.angularVelocity[2] * rotTime;

  const lifeProgress = localMs / frag.lifetimeMs;
  const alpha =
    lifeProgress < 0.74 ? 1 : clamp(1 - (lifeProgress - 0.74) / 0.26, 0, 1);

  // Offscreen frustum cull once shard falls cleanly below viewport
  if (y < -vh * 0.95 || Math.abs(x) > vw * 1.35) {
    return {
      visible: false,
      x,
      y,
      z,
      rx,
      ry,
      rz,
      alpha: 0,
    };
  }

  return {
    visible: alpha > 0.01,
    x,
    y,
    z,
    rx,
    ry,
    rz,
    alpha,
  };
}

/**
 * Draws progressive spiderweb cracks on the companion 2D `<canvas>` over Phases 1-3,
 * hiding cracks inside any crater zones whose surrounding shards have already detached.
 */
function renderCrackOverlay(
  ctx: CanvasRenderingContext2D | null,
  fracture: SpiderwebFracture,
  elapsedMs: number,
  config: ShatterConfig,
  isLightTheme: boolean,
  clearFirst = true,
): void {
  if (!ctx) return;
  const { width, height } = fracture.viewport;
  if (clearFirst) {
    ctx.clearRect(0, 0, width, height);
  }

  // Once all fragments are cleanly released and faded past crack hold window, skip crack drawing
  const maxCrackLife = config.breakupDelay + config.releaseWindow + 120;
  if (elapsedMs >= maxCrackLife) return;

  const crackProgress = clamp(
    elapsedMs / Math.max(40, config.crackDuration),
    0,
    1,
  );
  const spreadRadius = easeOutCubic(crackProgress);

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Phase 1 crisp micro-impact center flash/starburst (0-80ms -> settles cleanly)
  if (elapsedMs < 240) {
    const impactFade = 1 - clamp(elapsedMs / 240, 0, 1);
    const r = 10 + easeOutCubic(clamp(elapsedMs / 90, 0, 1)) * 18;
    const grad = ctx.createRadialGradient(
      fracture.origin.x,
      fracture.origin.y,
      0,
      fracture.origin.x,
      fracture.origin.y,
      r,
    );
    grad.addColorStop(
      0,
      isLightTheme
        ? `rgba(255, 255, 255, ${0.85 * impactFade})`
        : `rgba(248, 250, 252, ${0.9 * impactFade})`,
    );
    grad.addColorStop(
      0.45,
      isLightTheme
        ? `rgba(100, 116, 139, ${0.35 * impactFade})`
        : `rgba(203, 213, 225, ${0.35 * impactFade})`,
    );
    grad.addColorStop(1, "transparent");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(fracture.origin.x, fracture.origin.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Render cracks radiating outward up to `spreadRadius`, retiring smoothly as local shards detach
  for (const seg of fracture.cracks) {
    const minR = Math.min(seg.startDistRatio, seg.endDistRatio);
    const maxR = Math.max(seg.startDistRatio, seg.endDistRatio);
    if (spreadRadius <= minR) continue;

    let releaseFade = 1;
    if (elapsedMs >= seg.releaseTimeMs) {
      releaseFade = 1 - clamp((elapsedMs - seg.releaseTimeMs) / 70, 0, 1);
      if (releaseFade <= 0.02) continue;
    }

    const segT = clamp(
      (spreadRadius - minR) / Math.max(0.02, maxR - minR),
      0,
      1,
    );
    const ex = seg.x1 + (seg.x2 - seg.x1) * segT;
    const ey = seg.y1 + (seg.y2 - seg.y1) * segT;
    const alpha = seg.opacity * releaseFade;

    // Subtle adjacent dark depth shadow on primary cracks for physical glass thickness feel
    if (seg.hasDepthShadow) {
      ctx.strokeStyle = isLightTheme
        ? `rgba(15, 23, 42, ${alpha * 0.22})`
        : `rgba(2, 4, 8, ${alpha * 0.55})`;
      ctx.lineWidth = seg.width + 0.9;
      ctx.beginPath();
      ctx.moveTo(seg.x1 + 0.9, seg.y1 + 0.9);
      ctx.lineTo(ex + 0.9, ey + 0.9);
      ctx.stroke();
    }

    ctx.strokeStyle = isLightTheme
      ? `rgba(71, 85, 105, ${alpha * 0.72})`
      : `rgba(226, 234, 244, ${alpha * 0.88})`;
    ctx.lineWidth = seg.width;
    ctx.beginPath();
    ctx.moveTo(seg.x1, seg.y1);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    if (isLightTheme) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.58})`;
      ctx.lineWidth = Math.max(0.4, seg.width * 0.55);
      ctx.beginPath();
      ctx.moveTo(seg.x1 - 0.5, seg.y1 - 0.5);
      ctx.lineTo(ex - 0.5, ey - 0.5);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  src: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function buildExtrudedGeometryBuffer(
  fracture: SpiderwebFracture,
  thicknessPx: number,
): {
  bufferData: Float32Array;
  slices: FragmentDrawSlice[];
} {
  const halfT = clamp(thicknessPx, 0.8, 4.0) * 0.5;
  const floatsPerVertex = 9; // pos(3) + normal(3) + uv(2) + faceType(1)

  // Count total vertices upfront so we allocate ONE Float32Array cleanly
  let totalVertices = 0;
  for (const frag of fracture.fragments) {
    const n = frag.vertices.length;
    const triCount = n - 2;
    totalVertices += triCount * 3 * 2 + n * 6;
  }

  const data = new Float32Array(totalVertices * floatsPerVertex);
  const slices: FragmentDrawSlice[] = [];
  let cursor = 0;

  const pushVertex = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    faceType: number,
  ) => {
    const base = cursor * floatsPerVertex;
    data[base] = x;
    data[base + 1] = y;
    data[base + 2] = z;
    data[base + 3] = nx;
    data[base + 4] = ny;
    data[base + 5] = nz;
    data[base + 6] = u;
    data[base + 7] = v;
    data[base + 8] = faceType;
    cursor++;
  };

  for (const frag of fracture.fragments) {
    const startVertex = cursor;
    const n = frag.vertices.length;
    const cx = frag.centroid.x;
    const cy = frag.centroid.y;

    const lx = (i: number) => frag.vertices[i].x - cx;
    const ly = (i: number) => cy - frag.vertices[i].y;

    // 1. Front face (+Z, textured outgoing page, CCW in Y-up)
    for (let i = 1; i < n - 1; i++) {
      const indices = [0, i, i + 1];
      for (const idx of indices) {
        pushVertex(
          lx(idx),
          ly(idx),
          halfT,
          0,
          0,
          1,
          frag.uvs[idx].x,
          frag.uvs[idx].y,
          0,
        );
      }
    }

    // 2. Back face (-Z, subtly darkened reflective reverse surface, reversed winding)
    for (let i = 1; i < n - 1; i++) {
      const indices = [0, i + 1, i];
      for (const idx of indices) {
        pushVertex(
          lx(idx),
          ly(idx),
          -halfT,
          0,
          0,
          -1,
          frag.uvs[idx].x,
          frag.uvs[idx].y,
          1,
        );
      }
    }

    // 3. Extruded thickness side faces around perimeter
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = lx(i);
      const y1 = ly(i);
      const x2 = lx(j);
      const y2 = ly(j);
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const enx = dy / len;
      const eny = -dx / len;
      const u1 = frag.uvs[i].x;
      const v1 = frag.uvs[i].y;
      const u2 = frag.uvs[j].x;
      const v2 = frag.uvs[j].y;

      // Tri 1: p_front -> p_back -> q_front
      pushVertex(x1, y1, halfT, enx, eny, 0, u1, v1, 2);
      pushVertex(x1, y1, -halfT, enx, eny, 0, u1, v1, 2);
      pushVertex(x2, y2, halfT, enx, eny, 0, u2, v2, 2);

      // Tri 2: q_front -> p_back -> q_back
      pushVertex(x2, y2, halfT, enx, eny, 0, u2, v2, 2);
      pushVertex(x1, y1, -halfT, enx, eny, 0, u1, v1, 2);
      pushVertex(x2, y2, -halfT, enx, eny, 0, u2, v2, 2);
    }

    slices.push({
      startVertex,
      vertexCount: cursor - startVertex,
      fragment: frag,
    });
  }

  return { bufferData: data, slices };
}

function createCanvas2DFallbackRenderer(
  webglCanvas: HTMLCanvasElement,
  crackCanvas: HTMLCanvasElement,
  captured: CapturedViewportTexture,
  fracture: SpiderwebFracture,
  config: ShatterConfig,
): ShatterRendererHandle {
  // Reuse crackCanvas (full-viewport 2D canvas) as combined fallback surface
  webglCanvas.style.display = "none";
  const ctx = crackCanvas.getContext("2d");
  const vw = fracture.viewport.width;
  const vh = fracture.viewport.height;
  const dpr = captured.dpr;

  crackCanvas.width = Math.max(1, Math.round(vw * dpr));
  crackCanvas.height = Math.max(1, Math.round(vh * dpr));

  const fovRad = (42 * Math.PI) / 180;
  const camZ = (vh * 0.5) / Math.tan(fovRad * 0.5);

  return {
    mode: "canvas2d",
    renderFrame(elapsedMs: number): boolean {
      if (!ctx) return elapsedMs < config.duration;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      let anyVisible = false;
      for (const frag of fracture.fragments) {
        const state = evaluateFragmentState(
          frag,
          elapsedMs,
          config,
          camZ,
          vh,
          vw,
        );
        if (!state.visible) continue;
        anyVisible = true;

        const scale = camZ / Math.max(60, camZ - state.z);
        const screenX = vw * 0.5 + state.x;
        const screenY = vh * 0.5 - state.y;

        ctx.save();
        ctx.globalAlpha = state.alpha;
        ctx.translate(screenX, screenY);
        ctx.scale(
          scale * Math.max(0.28, Math.cos(state.ry)),
          scale * Math.max(0.28, Math.cos(state.rx)),
        );
        ctx.rotate(-state.rz);

        ctx.beginPath();
        for (let i = 0; i < frag.vertices.length; i++) {
          const lx = frag.vertices[i].x - frag.centroid.x;
          const ly = frag.vertices[i].y - frag.centroid.y;
          if (i === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        ctx.closePath();

        ctx.save();
        ctx.clip();
        try {
          ctx.drawImage(
            captured.canvas,
            -frag.centroid.x,
            -frag.centroid.y,
            vw,
            vh,
          );
        } catch {
          ctx.fillStyle = captured.isLightTheme ? "#faf8f3" : "#08090b";
          ctx.fill();
        }

        // Subtle studio highlight when angled
        const tiltAmount = Math.min(
          1,
          (Math.abs(Math.sin(state.rx)) + Math.abs(Math.sin(state.ry))) * 0.55,
        );
        if (tiltAmount > 0.08) {
          ctx.fillStyle = `rgba(255, 255, 255, ${tiltAmount * 0.35 * config.reflectionStrength})`;
          ctx.fill();
        }
        ctx.restore();

        ctx.strokeStyle = captured.isLightTheme
          ? "rgba(148, 163, 184, 0.72)"
          : "rgba(226, 232, 240, 0.58)";
        ctx.lineWidth = Math.max(1, config.edgeThickness * 0.55);
        ctx.stroke();
        ctx.restore();
      }

      renderCrackOverlay(
        ctx,
        fracture,
        elapsedMs,
        config,
        captured.isLightTheme,
        false,
      );
      ctx.restore();
      return anyVisible;
    },
    dispose() {
      if (ctx) {
        ctx.clearRect(0, 0, crackCanvas.width, crackCanvas.height);
      }
    },
  };
}

/**
 * Creates a WebGL 3D extruded-glass prism renderer (with silver crack overlay)
 * and automatically falls back to a 2D clipped-polygon renderer if WebGL is unavailable.
 */
export function createGlassShatterRenderer(
  webglCanvas: HTMLCanvasElement,
  crackCanvas: HTMLCanvasElement,
  captured: CapturedViewportTexture,
  fracture: SpiderwebFracture,
  config: ShatterConfig,
): ShatterRendererHandle {
  const vw = fracture.viewport.width;
  const vh = fracture.viewport.height;
  const dpr = captured.dpr;

  crackCanvas.width = Math.max(1, Math.round(vw * dpr));
  crackCanvas.height = Math.max(1, Math.round(vh * dpr));
  const crackCtx = crackCanvas.getContext("2d");

  let gl: WebGLRenderingContext | null = null;
  try {
    gl = webglCanvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    gl = null;
  }

  if (!gl) {
    return createCanvas2DFallbackRenderer(
      webglCanvas,
      crackCanvas,
      captured,
      fracture,
      config,
    );
  }

  webglCanvas.width = Math.max(1, Math.round(vw * dpr));
  webglCanvas.height = Math.max(1, Math.round(vh * dpr));

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  const program = vs && fs ? gl.createProgram() : null;

  if (!vs || !fs || !program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    if (program) gl.deleteProgram(program);
    return createCanvas2DFallbackRenderer(
      webglCanvas,
      crackCanvas,
      captured,
      fracture,
      config,
    );
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.deleteProgram(program);
    return createCanvas2DFallbackRenderer(
      webglCanvas,
      crackCanvas,
      captured,
      fracture,
      config,
    );
  }

  gl.useProgram(program);

  // Upload webpage capture once as a crisp non-power-of-two texture
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    captured.canvas,
  );

  // Pack all extruded 3D shard meshes into ONE GPU VBO
  const { bufferData, slices } = buildExtrudedGeometryBuffer(
    fracture,
    config.edgeThickness,
  );
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, bufferData, gl.STATIC_DRAW);

  const stride = 9 * 4;
  const aPos = gl.getAttribLocation(program, "a_pos");
  const aNormal = gl.getAttribLocation(program, "a_normal");
  const aUv = gl.getAttribLocation(program, "a_uv");
  const aFace = gl.getAttribLocation(program, "a_face");

  if (aPos >= 0) {
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
  }
  if (aNormal >= 0) {
    gl.enableVertexAttribArray(aNormal);
    gl.vertexAttribPointer(aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
  }
  if (aUv >= 0) {
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, stride, 6 * 4);
  }
  if (aFace >= 0) {
    gl.enableVertexAttribArray(aFace);
    gl.vertexAttribPointer(aFace, 1, gl.FLOAT, false, stride, 8 * 4);
  }

  const uProj = gl.getUniformLocation(program, "u_proj");
  const uModel = gl.getUniformLocation(program, "u_model");
  const uCameraPos = gl.getUniformLocation(program, "u_cameraPos");
  const uAlpha = gl.getUniformLocation(program, "u_alpha");
  const uReflection = gl.getUniformLocation(program, "u_reflectionStrength");
  const uTex = gl.getUniformLocation(program, "u_tex");

  const fovRad = (42 * Math.PI) / 180;
  const aspect = vw / Math.max(1, vh);
  const camZ = (vh * 0.5) / Math.tan(fovRad * 0.5);

  const projMatrix = new Float32Array(16);
  const modelMatrix = new Float32Array(16);
  buildPerspectiveMatrix(projMatrix, fovRad, aspect, 10, camZ * 4.5);

  gl.viewport(0, 0, webglCanvas.width, webglCanvas.height);
  gl.uniformMatrix4fv(uProj, false, projMatrix);
  gl.uniform3f(uCameraPos, 0, 0, 0);
  gl.uniform1f(uReflection, config.reflectionStrength);
  gl.uniform1i(uTex, 0);

  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.cullFace(gl.BACK);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  let disposed = false;

  return {
    mode: "webgl",
    renderFrame(elapsedMs: number): boolean {
      if (disposed || !gl) return false;

      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      let anyVisible = false;

      for (const slice of slices) {
        const state = evaluateFragmentState(
          slice.fragment,
          elapsedMs,
          config,
          camZ,
          vh,
          vw,
        );
        if (!state.visible) continue;
        anyVisible = true;

        // Translate camera-relative depth so rest position `z = 0` matches `camZ` distance
        writeModelMatrix(
          modelMatrix,
          state.x,
          state.y,
          state.z - camZ,
          state.rx,
          state.ry,
          state.rz,
        );

        gl.uniformMatrix4fv(uModel, false, modelMatrix);
        gl.uniform1f(uAlpha, state.alpha);
        gl.drawArrays(gl.TRIANGLES, slice.startVertex, slice.vertexCount);
      }

      if (crackCtx) {
        crackCtx.save();
        crackCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderCrackOverlay(
          crackCtx,
          fracture,
          elapsedMs,
          config,
          captured.isLightTheme,
          true,
        );
        crackCtx.restore();
      }

      return anyVisible;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (gl) {
        if (vbo) gl.deleteBuffer(vbo);
        if (texture) gl.deleteTexture(texture);
        gl.deleteProgram(program);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
      }
      if (crackCtx) {
        crackCtx.clearRect(0, 0, crackCanvas.width, crackCanvas.height);
      }
    },
  };
}
