/**
 * The drawn shoreline and the rivers' nearness on the graphics card (Phase 18a): one texture that
 * the land and the sea both read at every pixel, so the coast is a smooth, natural line at every
 * zoom however coarse the ground's mesh is, and the two always agree on where it runs.
 */
import * as THREE from 'three';
import { AMP_MAX, BEND, COAST_PER, MOUNT_SIZE, MOUNT_TILES, type Landform } from './landform.ts';

export interface LandTextures {
  /** R: shoreline (0.5 the shore, 1 land, 0 sea); G: nearness to a river. */
  uCoast: { value: THREE.DataTexture };
  /** Mountain tile: slope east–west and north–south, height, ravine. */
  uMount: { value: THREE.DataTexture };
  /** The real ridges and valleys, for the light (fineRelief.ts). */
  uFine: { value: THREE.DataTexture };
}

/** Slopes of the mountain tile up to this many (per unit of detail height) fit in a byte. */
const SLOPE_MAX = 4;

/** `fine`: from `fineAtlasSteps`; without it the shader finds no ridges anywhere. */
export function makeLandTextures(
  l: Landform,
  raw: Uint8Array | undefined,
  fine?: THREE.DataTexture,
): LandTextures {
  const coast = new THREE.DataTexture(
    new Uint8Array(l.coast.length * 2),
    l.cols * COAST_PER,
    l.rows * COAST_PER,
    THREE.RGFormat,
  );
  const N = MOUNT_SIZE;
  const M = N - 1;
  const d = new Uint8Array(N * N * 4);
  const h = (x: number, y: number) => l.mount[(y & M) * N + (x & M)]! / 255;
  const k = N / MOUNT_TILES / 2;
  const byte = (v: number) => Math.round(128 + Math.max(-1, Math.min(1, v / SLOPE_MAX)) * 127);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      d[i * 4] = byte((h(x + 1, y) - h(x - 1, y)) * k);
      d[i * 4 + 1] = byte((h(x, y + 1) - h(x, y - 1)) * k);
      d[i * 4 + 2] = l.mount[i]!;
      d[i * 4 + 3] = raw?.[N * N + i] ?? 0;
    }
  const mount = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  mount.wrapS = mount.wrapT = THREE.RepeatWrapping;
  coast.wrapS = THREE.RepeatWrapping;
  for (const t of [coast, mount]) {
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.unpackAlignment = 1;
    t.needsUpdate = true;
  }
  mount.anisotropy = 2;
  if (!fine) {
    fine = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat);
    fine.needsUpdate = true;
  }
  const out = { uCoast: { value: coast }, uMount: { value: mount }, uFine: { value: fine } };
  refreshLandTextures(out, l);
  return out;
}

/** Sends the shoreline and the rivers' valleys again (a river changed course). */
export function refreshLandTextures(t: LandTextures, l: Landform): void {
  const d = t.uCoast.value.image.data as Uint8Array;
  for (let i = 0; i < l.coast.length; i++) {
    d[i * 2] = l.coast[i]!;
    d[i * 2 + 1] = l.river[i]!;
  }
  t.uCoast.value.needsUpdate = true;
}

/**
 * GLSL: `coastRiver(p)` gives the shoreline (x: above 0 land, below 0 sea) and the nearness to a
 * river (y) at a world point. Needs `vnoise`, `uCols` and `uRows`.
 */
export const SHORE_GLSL = /* glsl */ `
uniform sampler2D uCoast;
vec2 coastRiver(vec2 p, float px) {
  vec2 size = vec2(uCols, uRows) * ${COAST_PER.toFixed(1)};
  vec2 cr = textureLod(uCoast, p / vec2(uCols, uRows), px > 0.2 ? log2(px * ${COAST_PER.toFixed(1)}) : 0.0).rg;
  // (Speed: inland and out at sea, away from rivers, nothing changes from sample to sample.)
  if (px <= 0.2 && (abs(cr.x - 0.5) < 0.42 || cr.y > 0.004)) {
    // A cubic spline through the samples (four filtered fetches): curves, no corners.
    vec2 g = p * ${COAST_PER.toFixed(1)} - 0.5;
    vec2 f = fract(g);
    g -= f;
    vec2 f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
    vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    vec2 w3 = f3 / 6.0;
    vec2 w2 = 1.0 - w0 - w1 - w3;
    vec2 a = w0 + w1, b = w2 + w3;
    vec2 pa = (g + w1 / a - 0.5) / size, pb = (g + w3 / b + 1.5) / size;
    cr = (textureLod(uCoast, vec2(pa.x, pa.y), 0.0).rg * a.x + textureLod(uCoast, vec2(pb.x, pa.y), 0.0).rg * b.x) * a.y
       + (textureLod(uCoast, vec2(pa.x, pb.y), 0.0).rg * a.x + textureLod(uCoast, vec2(pb.x, pb.y), 0.0).rg * b.x) * b.y;
  }
  float s = (cr.x * 255.0 - 128.0) / 127.0;
  // Small bays and points between the samples, only in the strip where the shore can run.
#ifndef LITE
  if (abs(s) < 0.6 && px < 0.12) {
    float n = vnoise(p * 5.3) * 0.5 + vnoise(p * 12.7 + 9.0) * 0.3 + vnoise(p * 31.0 + 4.0) * 0.2 - 0.5;
    s += n * 0.3 * (1.0 - smoothstep(0.05, 0.12, px)) * (1.0 - smoothstep(0.3, 0.6, abs(s)));
  }
#endif
  return vec2(s, cr.y);
}
`;

/** GLSL: the mountain detail at a point: slope (xy), height around its usual level, ravine. */
export const MOUNT_GLSL = /* glsl */ `
#define AMP_MAX ${AMP_MAX.toFixed(2)}
uniform sampler2D uMount;
vec4 mountDetail(vec2 p) {
  // Laid down bent, exactly as mountAt() does it (landform.ts); the slope is turned to match.
  vec3 f = vec3(${BEND.fx}, ${BEND.fz}, ${BEND.gz});
  vec2 q = p + vec2(${BEND.ax} * sin(p.y * f.x), ${BEND.az} * sin(p.x * f.y) + ${BEND.bz} * sin(p.x * f.z));
  float dx = ${BEND.ax} * f.x * cos(p.y * f.x);
  float dz = ${BEND.az} * f.y * cos(p.x * f.y) + ${BEND.bz} * f.z * cos(p.x * f.z);
  vec4 m = texture(uMount, q / ${MOUNT_TILES.toFixed(1)});
  vec2 g = (m.xy * 255.0 - 128.0) / 127.0 * ${SLOPE_MAX.toFixed(1)};
  return vec4(g.x + g.y * dz, g.y + g.x * dx, m.z - 0.3, m.w);
}
`;
