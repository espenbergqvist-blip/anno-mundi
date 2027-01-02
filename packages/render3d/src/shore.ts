/**
 * The drawn shoreline and the rivers' nearness on the graphics card (Phase 18a): one texture that
 * the land and the sea both read at every pixel, so the coast is a smooth, natural line at every
 * zoom however coarse the ground's mesh is, and the two always agree on where it runs.
 */
import * as THREE from 'three';
import {
  KINDS,
  SHORE_BLOCK,
  SHORE_CELL,
  SHORE_PAD,
  SHORE_PER,
  SHORE_REACH,
  SHORE_SIDE,
} from './shoreData.ts';
import { AMP_MAX, BEND, COAST_PER, MOUNT_SIZE, MOUNT_TILES, type Landform } from './landform.ts';

export interface LandTextures {
  /**
   * R: shoreline (0.5 the shore, 1 land, 0 sea); G: nearness to a river, COAST_PER samples a tile.
   * Below the map, in the same texture (so that it costs no slot of its own), lie
   * - a band of tables of one sample for 2 × 2 tiles: where each block of the finer shoreline is
   *   (low and high byte), then the kinds of coast (shoreData.ts), two at a time;
   * - the blocks of the finer shoreline, two (R and G) in each place.
   */
  uCoast: { value: THREE.DataTexture };
  /** Mountain tile: slope east–west and north–south, height, ravine. */
  uMount: { value: THREE.DataTexture };
  /** The real ridges and valleys, for the light (fineRelief.ts). */
  uFine: { value: THREE.DataTexture };
}

/** Slopes of the mountain tile up to this many (per unit of detail height) fit in a byte. */
const SLOPE_MAX = 4;

/**
 * `fine`: from `startFineAtlas`; without it the shader finds no ridges anywhere. `finer`: with the
 * finer shoreline, which makes the texture much bigger (without it the coast is COAST_PER fine).
 */
export function makeLandTextures(
  l: Landform,
  raw: Uint8Array | undefined,
  fine?: THREE.DataTexture,
  finer = true,
): LandTextures {
  const shore = finer ? l.shore : undefined;
  const width = l.cols * COAST_PER;
  const table = l.rows * COAST_PER;
  const across = Math.floor(width / SHORE_CELL);
  const blocks = shore ? shore.data.length / SHORE_CELL / SHORE_CELL : 0;
  const bands = Math.ceil(blocks / 2 / across);
  const first = table + l.rows / SHORE_BLOCK;
  const bytes = new Uint8Array(width * (shore ? first + bands * SHORE_CELL : table) * 2);
  if (shore) {
    const { index, kinds, data } = shore;
    const nx = l.cols / SHORE_BLOCK;
    for (let z = 0, i = 0; z < l.rows / SHORE_BLOCK; z++)
      for (let x = 0; x < nx; x++, i++) {
        const at = ((table + z) * width + x) * 2;
        bytes[at] = index[i]! & 255;
        bytes[at + 1] = index[i]! >> 8;
        for (let k = 0; k < KINDS; k++)
          bytes[at + (1 + (k >> 1)) * nx * 2 + (k & 1)] = kinds[k * index.length + i]!;
      }
    for (let b = 0, from = 0; b < blocks; b++) {
      const x = ((b >> 1) % across) * SHORE_CELL;
      const y = first + Math.floor((b >> 1) / across) * SHORE_CELL;
      for (let j = 0; j < SHORE_CELL; j++) {
        let at = ((y + j) * width + x) * 2 + (b & 1);
        for (let i = 0; i < SHORE_CELL; i++, at += 2) bytes[at] = data[from++]!;
      }
    }
  }
  const coast = new THREE.DataTexture(bytes, width, bytes.length / width / 2, THREE.RGFormat);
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

const f1 = (n: number) => n.toFixed(1);
/**
 * GLSL: `coastRiver(p)` gives the shoreline (x: above 0 land, below 0 sea; the distance from it in
 * SHORE_REACH tiles) and the nearness to a river (y) at a world point. `coastKind(p, KIND)` gives
 * two of the kinds of coast there (shoreData.ts), 0–1. Needs `vnoise`, `uCols` and `uRows`.
 */
export const SHORE_GLSL = /* glsl */ `
uniform sampler2D uCoast;
/** The smooth curve (cubic spline) through the samples round texel position q, in four fetches. */
vec2 coastCurve(vec2 q, vec2 size) {
#ifdef PLAIN
  return textureLod(uCoast, q / size, 0.0).rg;
#else
  vec2 g = q - 0.5;
  vec2 f = fract(g);
  g -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - f) * (1.0 - f) * (1.0 - f) / 6.0;
  vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0;
  vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3;
  vec2 pa = (g + w1 / a - 0.5) / size, pb = (g + w3 / b + 1.5) / size;
  return (textureLod(uCoast, pa, 0.0).rg * a.x + textureLod(uCoast, vec2(pb.x, pa.y), 0.0).rg * b.x) * a.y
       + (textureLod(uCoast, vec2(pa.x, pb.y), 0.0).rg * a.x + textureLod(uCoast, pb, 0.0).rg * b.x) * b.y;
#endif
}
#define KIND_ROCK_SAND 1
#define KIND_MUD_TONE 2
#define KIND_OPEN_REEF 3
#define KIND_SILT_ICE 4
vec2 coastKind(vec2 p, int which) {
  ivec2 is = textureSize(uCoast, 0);
  if (float(is.y) < uRows * ${f1(COAST_PER)} + 1.0) return vec2(0.0, which == 1 ? 0.5 : which == 2 ? 0.7 : 0.0);
  vec2 n = vec2(uCols, uRows) / ${f1(SHORE_BLOCK)};
  vec2 q = clamp(vec2(mod(p.x, uCols), p.y) / ${f1(SHORE_BLOCK)}, vec2(0.5), n - 0.5);
  q += vec2(float(which) * n.x, uRows * ${f1(COAST_PER)});
  return textureLod(uCoast, q / vec2(is), 0.0).rg;
}
vec2 coastRiver(vec2 p, float px) {
  ivec2 is = textureSize(uCoast, 0);
  vec2 size = vec2(is);
  vec2 q = p * ${f1(COAST_PER)};
  vec2 cr = textureLod(uCoast, q / size, px > 0.2 ? log2(px * ${f1(COAST_PER)}) + smoothstep(0.2, 0.26, px) : 0.0).rg;
  // (Speed: inland and out at sea, away from rivers, nothing changes from sample to sample.)
  if (px > 0.2 || (abs(cr.x - 0.5) > 0.46 && cr.y < 0.004)) return vec2((cr.x * 255.0 - 128.0) / 127.0, cr.y);
  float s = (cr.x * 255.0 - 128.0) / 127.0;
  if (cr.y > 0.004) {
    cr = coastCurve(q, size);
    s = (cr.x * 255.0 - 128.0) / 127.0;
  }
  float first = uRows * ${f1(COAST_PER)};
  if (abs(s) < 0.9 && size.y > first + 1.0) {
    // The finer line, where a shore runs.
    vec2 t = vec2(mod(p.x, uCols), p.y);
    ivec2 b = ivec2(t / ${f1(SHORE_BLOCK)});
    vec2 e = texelFetch(uCoast, ivec2(b.x, int(first) + b.y), 0).rg * 255.0 + 0.5;
    int k = int(e.r) + 256 * int(e.g) - 1;
    if (k >= 0) {
      int across = is.x / ${SHORE_CELL};
      int c = k / 2;
      vec2 o = vec2(float((c % across) * ${SHORE_CELL}), first + uRows / ${f1(SHORE_BLOCK)} + float((c / across) * ${SHORE_CELL}));
      vec2 l = o + t * ${f1(SHORE_PER)} - vec2(b) * ${f1(SHORE_SIDE)} + ${f1(SHORE_PAD)};
      vec2 v = px < 0.05 ? coastCurve(l, size) : textureLod(uCoast, l / size, 0.0).rg;
      float fine = ((k % 2 == 0 ? v.r : v.g) * 255.0 - 128.0) / 127.0;
      s = mix(fine, s, smoothstep(0.13, 0.2, px));
    }
  }
  // Rocks, notches and points smaller than the samples, only in the strip where the shore can run.
#ifndef LITE
  if (abs(s) < 0.25 && px < 0.06) {
    float n = vnoise(p * 13.0) * 0.5 + vnoise(p * 31.0 + 9.0) * 0.32 + vnoise(p * 74.0 + 4.0) * 0.18 - 0.5;
    s += n * 0.16 * (1.0 - smoothstep(0.03, 0.06, px)) * (1.0 - smoothstep(0.1, 0.25, abs(s)));
  }
#endif
  return vec2(s, cr.y);
}
`;

/**
 * GLSL for the ground (terrain.ts): `strand` draws what lies along the water by the kind of coast:
 * rock at the foot of cliffs, beaches of the right width and colour with a dune line behind, mud
 * and marsh, mangroves. `beach` tells how much of it is sand (for the photographed sand). `n`: the
 * ground's own noise, `slope`: 0 level, 1 steep. Goes after SHORE_GLSL.
 */
export const STRAND_GLSL = /* glsl */ `
vec3 strandTone(float t) {
  vec3 c = mix(vec3(0.115, 0.105, 0.095), vec3(0.265, 0.235, 0.20), smoothstep(0.0, 0.32, t));
  c = mix(c, vec3(0.36, 0.325, 0.255), smoothstep(0.32, 0.5, t));
  c = mix(c, vec3(0.50, 0.42, 0.265), smoothstep(0.5, 0.64, t));
  c = mix(c, vec3(0.66, 0.53, 0.325), smoothstep(0.64, 0.82, t));
  return mix(c, vec3(0.76, 0.70, 0.52), smoothstep(0.82, 1.0, t));
}
vec3 strand(vec3 ground, float S, vec2 tc, vec2 xz, float n, float slope, out float beach) {
  beach = 0.0;
  if (S > 0.85) return ground;
  float in_ = max(S, 0.0) * ${SHORE_REACH.toFixed(2)};
#ifdef PLAIN
  // (Without a graphics chip: a plain strand of its own colour, sand or stone.)
  beach = (1.0 - smoothstep(0.05, 0.11, in_)) * (1.0 - smoothstep(0.6, 0.9, slope));
  return mix(ground, strandTone(coastKind(tc, KIND_MUD_TONE).y) * (0.88 + 0.24 * n), beach * 0.7);
#else
  vec2 rs = coastKind(tc, KIND_ROCK_SAND), mt = coastKind(tc, KIND_MUD_TONE);
  float a = vnoise(xz * 1.7 + 51.0), b = vnoise(xz * 6.1 + 13.0), c = vnoise(xz * 19.0);
  vec3 col = ground;
  // Mud and marsh: wet flats, then tussocks, in patches; mangrove where the strand is dark.
  if (mt.x > 0.02) {
    float wide = 0.10 + 0.34 * a;
    float wet = 1.0 - smoothstep(wide * 0.55, wide, in_ + (b - 0.5) * 0.16);
    vec3 marsh = mix(vec3(0.20, 0.215, 0.085), vec3(0.245, 0.205, 0.12), smoothstep(0.35, 0.65, b + 0.25 - in_ / wide * 0.5));
    vec3 trees = vec3(0.05, 0.088, 0.034) * (0.65 + 0.8 * c);
    col = mix(col, mix(trees, marsh, smoothstep(0.3, 0.5, mt.y)) * (0.85 + 0.3 * c), wet * mt.x * 0.9);
  }
  // Sand: broad on open coasts, in pockets between the rocks.
  float pocket = mix(1.0, smoothstep(0.42, 0.62, a * 0.6 + b * 0.4), smoothstep(0.15, 0.6, rs.x));
  // (Nowhere one even ring: a beach narrows, ends at a point of land and begins again in the next bay.)
  pocket *= 0.12 + 0.88 * smoothstep(0.42, 0.62, vnoise(xz * 1.9 + 33.0) * 0.75 + b * 0.25);
  float width = (rs.y * 0.2 + 0.05 * rs.x) * (0.45 + 1.1 * a) * pocket * (1.0 - 0.6 * mt.x);
  beach = (1.0 - smoothstep(width * 0.65, width + 0.004, in_ + (b - 0.5) * 0.035)) * smoothstep(0.004, 0.02, width) * (1.0 - smoothstep(0.6, 0.9, slope));
  vec3 sand = strandTone(mt.y) * (0.88 + 0.24 * n);
  col = mix(col, sand, beach * 0.88);
  // The dune line behind it: dry grass.
  float dune_ = smoothstep(width * 0.7, width, in_) * (1.0 - smoothstep(width * 1.2, width * 1.9 + 0.01, in_)) * step(0.03, width) * (1.0 - rs.x);
  col = mix(col, mix(sand, ground, 0.55), dune_ * 0.6 * smoothstep(0.35, 0.6, b));
  // Rock at the water: a broken band, higher where the land is steep; white where it is chalk.
  float band = (0.025 + 0.085 * b + 0.05 * slope) * smoothstep(0.1, 0.8, rs.x);
  float rock = (1.0 - smoothstep(band * 0.6, band, in_ + (c - 0.5) * 0.03)) * smoothstep(0.1, 0.5, rs.x) * (1.0 - beach);
  vec3 stone = mix(vec3(0.20, 0.185, 0.165), vec3(0.34, 0.315, 0.275), smoothstep(0.3, 0.75, c)) * mix(0.62, 1.0, smoothstep(0.0, 0.3, mt.y));
  stone = mix(stone, vec3(0.74, 0.72, 0.63), smoothstep(0.9, 0.98, mt.y) * smoothstep(0.7, 0.9, rs.x));
  col = mix(col, stone, rock * 0.9);
  // Dark and wet where the waves have just been, uneven.
  return col * (1.0 - 0.32 * (1.0 - smoothstep(0.0, 0.03 + 0.03 * b, in_)));
#endif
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
