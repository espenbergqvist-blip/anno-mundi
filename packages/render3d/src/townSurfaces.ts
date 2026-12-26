/**
 * Photographed building surfaces for the towns (Phase 14a): lime plaster, clay roof tiles, reed
 * thatch, stone, weathered planks, mud plaster, slate and brick (CC0, Poly Haven; fetched by
 * `npm run fetch-town-textures`). A town keeps its culture's colours; the photograph adds only
 * the grain of its surface (its brightness relative to its own average, like the ground
 * textures), projected from the three axes so no shape needs texture coordinates.
 *
 * Which surface a part shows comes from its colour: palette slots and the named colours are
 * registered in `SURFACE` (geometry.ts), and `part()` stores the layer per vertex.
 */
import * as THREE from 'three';
import { SURFACE, type RGB } from './geometry.ts';
import { SEASON_GLSL, seasonW } from './seasons.ts';
import t0 from '../assets/town/0_plaster.jpg?url';
import t1 from '../assets/town/1_tiles.jpg?url';
import t2 from '../assets/town/2_thatch.jpg?url';
import t3 from '../assets/town/3_stone.jpg?url';
import t4 from '../assets/town/4_planks.jpg?url';
import t5 from '../assets/town/5_mud.jpg?url';
import t6 from '../assets/town/6_slate.jpg?url';
import t7 from '../assets/town/7_brick.jpg?url';

const URLS = [t0, t1, t2, t3, t4, t5, t6, t7];
const SIZE = 512;
export const LAYERS = URLS.length;

/** Surface numbers (layer + 1; 0 is none). */
export const S = {
  none: 0,
  plaster: 1,
  tiles: 2,
  thatch: 3,
  stone: 4,
  planks: 5,
  mud: 6,
  slate: 7,
  brick: 8,
  /** Growing things (fields, garden trees): no photograph; they turn with the seasons. */
  field: -1,
  /** Bare hills and rocks: no photograph and no rows of tiles. */
  land: -2,
} as const;
/** Roofing surfaces: shown only on sloping faces (a wall painted a roof's colour stays plain). */
const ROOFING = [S.tiles, S.thatch, S.slate];
/** How many photograph repeats per model unit, per layer (bigger: finer grain). */
const FREQ = [90, 105, 80, 95, 110, 75, 105, 130];

function hsv(c: RGB): { h: number; s: number; v: number } {
  const [r, g, b] = c.map((x) => (c[0] > 1 || c[1] > 1 || c[2] > 1 ? x / 255 : x)) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: max ? d / max : 0, v: max };
}

/** The surface of a palette slot's colour. Exported for tests. */
export function surfaceFor(
  slot: 'wall' | 'roof' | 'stone' | 'wood' | 'dome' | 'other',
  c: RGB,
): number {
  const known = SURFACE.get(c);
  if (known !== undefined) return known;
  const { h, s, v } = hsv(c);
  switch (slot) {
    case 'wall':
      if (v < 0.42 && h < 50) return S.planks;
      if (s > 0.3 && h < 45) return S.mud;
      return S.plaster;
    case 'roof':
      if (s < 0.16 || (h >= 180 && h < 270 && s < 0.35)) return S.slate; // grey and blue-grey
      if (h >= 70 && h < 170) return v > 0.45 ? S.tiles : S.none; // glazed green tiles; turf
      if (h < 28 && s > 0.35) return S.tiles;
      if (h < 60) return S.thatch;
      return S.tiles;
    case 'stone':
      return h < 28 && s > 0.35 ? S.brick : S.stone;
    case 'wood':
      return S.planks;
    default:
      return S.none;
  }
}

/** Registers a named colour's surface (its own array, wherever it is used directly). */
export function named(c: RGB, surface: number): RGB {
  SURFACE.set(c, surface);
  return c;
}

/** A copy of a palette slot's colour carrying that slot's surface. */
export function slot(kind: Parameters<typeof surfaceFor>[0], c: RGB): RGB {
  const copy = [c[0], c[1], c[2]] as const;
  SURFACE.set(copy, surfaceFor(kind, c));
  return copy;
}

/** The land's snow and seasons, shared by `linkTownSeasons` (Phase 18c). */
const seasons: Record<string, { value: unknown }> = {
  uSnow: { value: null },
  uSnowNorth: { value: -1 },
  uSnowSouth: { value: -1 },
  uEquatorRow: { value: 0 },
  uCols: { value: 1 },
  uRows: { value: 1 },
  uNoise: { value: null },
  uFog: { value: null },
  uFogOn: { value: 0 },
  uSeasonW: seasonW,
  uWeatherTime: { value: 0 },
  uFxTime: { value: 0 },
  uWeatherShow: { value: 0 },
};

/**
 * Shares the terrain's snow and seasons with the towns (its uniform objects, so everything blends
 * together): snow lies on roofs and fields where it lies on the ground, and fields turn with the
 * year. Call before the first town is drawn.
 */
export function linkTownSeasons(t: Readonly<Record<string, unknown>>): void {
  for (const k of Object.keys(seasons))
    if (/^u(Snow|Fog)/.test(k) || ['uEquatorRow', 'uCols', 'uRows', 'uNoise'].includes(k))
      seasons[k] = t[k] as { value: unknown };
}

const uniforms = {
  uTown: { value: null as THREE.DataArrayTexture | null },
  uTownMean: { value: Array.from({ length: LAYERS }, () => 0.5) },
  uTownOn: { value: 0 },
};

let wanted = true;
let loading: Promise<void> | null = null;

/**
 * Shows or hides the photographed surfaces (off on Low graphics). The first time they are
 * wanted, the eight photographs (about 1.2 MB) are downloaded; on Low they are never fetched.
 */
export function setTownSurfaces(on: boolean): Promise<void> {
  wanted = on;
  uniforms.uTownOn.value = on && uniforms.uTown.value ? 1 : 0;
  if (on && !loading)
    loading = loadTownSurfaces().catch((e: unknown) => {
      loading = null;
      throw e;
    });
  return loading ?? Promise.resolve();
}

/** Loads the eight photographs into one texture array; the towns show them once loaded. */
async function loadTownSurfaces(): Promise<void> {
  if (uniforms.uTown.value) return;
  const layer = SIZE * SIZE * 4;
  const data = new Uint8Array(layer * LAYERS);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  for (let i = 0; i < LAYERS; i++) {
    const res = await fetch(URLS[i]!);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${URLS[i]}`);
    const bmp = await createImageBitmap(await res.blob());
    ctx.drawImage(bmp, 0, 0, SIZE, SIZE);
    bmp.close();
    const px = ctx.getImageData(0, 0, SIZE, SIZE).data;
    data.set(px, i * layer);
    // The layer's mean brightness (linear), so the grain is relative to it.
    let sum = 0;
    for (let k = 0; k < px.length; k += 16)
      sum += (0.3 * px[k]! + 0.55 * px[k + 1]! + 0.15 * px[k + 2]!) ** 2.2 / 255 ** 2.2;
    uniforms.uTownMean.value[i] = sum / (px.length / 16);
  }
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  uniforms.uTown.value = t;
  uniforms.uTownOn.value = wanted ? 1 : 0;
}

/**
 * Adds the photographed surfaces to a town material (after its own onBeforeCompile, which must
 * declare `vWP` and `vWN`, the world position and normal; `scale` is the towns' model scale).
 */
export function withTownSurfaces(m: THREE.MeshStandardMaterial, scale: number): void {
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    Object.assign(s.uniforms, uniforms, seasons);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float surf;
varying float vSurf;
varying float vSnowed;
varying float vVeil;
uniform sampler2D uSnow, uNoise, uFog;
uniform float uSnowNorth, uSnowSouth, uEquatorRow, uCols, uRows, uFogOn;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SEASON_GLSL}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vSurf = surf;
{
  vec3 tw = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vSnowed = seasonalSnow(vec2(mod(tw.x, uCols), tw.z), tw.xz);
  // Fog of war, as on the land: fields fade with it, buildings a little less.
  float vis = texture(uFog, vec2(mod(tw.x, uCols), tw.z) / vec2(uCols, uRows)).r;
  vVeil = uFogOn > 0.0 ? (1.0 - smoothstep(0.45, 0.95, vis)) * (surf < -0.5 ? 1.0 : 0.6) : 0.0;
  if (surf < -0.5 && surf > -1.5) vColor.rgb = seasonGrade(vColor.rgb, 72.0 - tw.z / 4.0, 1.0, 0.0, 0.5);
}`,
      );
    s.fragmentShader = s.fragmentShader
      // (Bare hills have no rows of tiles.)
      .replace('float roof = ', 'float roof = step(-1.5, vSurf) * ')
      .replace(
        '#include <common>',
        `#include <common>
uniform highp sampler2DArray uTown;
uniform float uTownMean[${LAYERS}];
uniform float uTownOn;
varying float vSurf;
varying float vSnowed;
varying float vVeil;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
if (uTownOn > 0.5 && vSurf > 0.5) {
  int layer = int(vSurf + 0.5) - 1;
  float freq = 1.0;
  ${FREQ.map((f, i) => `if (layer == ${i}) freq = ${f.toFixed(1)};`).join(' ')}
  bool roofing = ${ROOFING.map((r) => `layer == ${r - 1}`).join(' || ')};
  float upness = abs(vWN.y);
  float roofFace = smoothstep(0.2, 0.35, upness) * (1.0 - smoothstep(0.96, 0.995, upness));
  float apply = roofing ? roofFace : 1.0;
  // Fade with distance: the grain shows close in and never shimmers far away.
  float near = 1.0 - smoothstep(0.004, 0.016, length(fwidth(vWP)));
  apply *= near;
  if (apply > 0.0) {
    vec3 p = vWP / ${scale.toFixed(3)} * freq;
    vec3 wts = pow(abs(vWN), vec3(4.0));
    wts /= (wts.x + wts.y + wts.z + 1e-5);
    // Roofs: courses run across the slope (the y axis on walls, the downhill axis on roofs).
    vec3 cx = texture(uTown, vec3(p.zy, float(layer))).rgb;
    vec3 cy = texture(uTown, vec3(p.xz, float(layer))).rgb;
    vec3 cz = texture(uTown, vec3(p.xy, float(layer))).rgb;
    vec3 tex = cx * wts.x + cy * wts.y + cz * wts.z;
    float lum = dot(tex, vec3(0.3, 0.55, 0.15));
    float rel = pow(clamp(lum / max(uTownMean[layer], 0.02), 0.3, 2.0), 1.5);
    // Mostly the grain, a little of the photograph's own hue.
    vec3 hue = tex / max(lum, 0.02);
    vec3 detail = rel * mix(vec3(1.0), hue, 0.16);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * detail, apply);
    // Fired clay weathers to a softer, browner red than its painted colour.
    if (layer == 1) diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, mix(1.0, 0.78, apply));
  }
}
if (vSnowed > 0.0) {
  // Snow lies on roofs, wall tops and fields; walls and trodden streets show through.
  float lie = vSnowed * smoothstep(0.35, 0.75, vWN.y) * (vWN.y > 0.985 && vSurf > -0.5 ? 0.55 : 0.8);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), lie);
}
if (vVeil > 0.0) {
  float grey = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
  vec3 veiled = mix(diffuseColor.rgb, vec3(grey), 0.6) * vec3(0.67, 0.69, 0.76) + vec3(0.02, 0.025, 0.035);
  diffuseColor.rgb = mix(diffuseColor.rgb, veiled, vVeil);
}`,
      );
  };
  const key = m.customProgramCacheKey.bind(m);
  m.customProgramCacheKey = () => `${key()}|town-surfaces`;
}
