/**
 * Photographed building surfaces for the towns (Phase 14a): lime plaster, clay roof tiles, reed
 * thatch, stone, weathered planks, mud plaster, slate and brick (CC0, Poly Haven; fetched by
 * `npm run fetch-town-textures`). A town keeps its culture's colours; the photograph adds only
 * the grain of its surface (its brightness relative to its own average, like the ground
 * textures), projected from the three axes so no shape needs texture coordinates.
 *
 * Which surface a part shows comes from its colour (surfaces.ts); `part()` stores the layer per
 * vertex.
 */
import * as THREE from 'three';
import { SEASON_GLSL, seasonW } from './seasons.ts';
import { S } from './surfaces.ts';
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

/** Roofing surfaces: shown only on sloping faces (a wall painted a roof's colour stays plain). */
const ROOFING = [S.tiles, S.thatch, S.slate];
/** How many photograph repeats per model unit, per layer (bigger: finer grain). */
const FREQ = [90, 105, 80, 95, 110, 75, 105, 130];

/** The land's snow and seasons, shared by `linkTownSeasons` (Phase 18c). */
const seasons: Record<string, { value: unknown }> = {
  uSnow: { value: null },
  uSnowNorth: { value: -1 },
  uSnowSouth: { value: -1 },
  uEquatorRow: { value: 0 },
  uCols: { value: 1 },
  uRows: { value: 1 },
  uNoise: { value: null },
  uRelief: { value: null },
  uRegion: { value: null },
  uPalette: { value: null },
  uPolitical: { value: 0 },
  uPoliticalLit: { value: 0 },
  uPoliticalCover: { value: 0.55 },
  uGroundA: { value: null },
  uGroundMean: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0.5, 0.5, 0.5)) },
  uGroundOn: { value: 0 },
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
    if (/^u(Snow|Fog|Ground|Relief|Region|Palette$|Political|Equator|Cols|Rows|Noise)/.test(k))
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

/** What reading the land's noise and seasons needs, in either half of the shader. */
const LAND_GLSL = `
uniform sampler2D uSnow, uNoise, uFog;
uniform float uSnowNorth, uSnowSouth, uEquatorRow, uCols, uRows, uFogOn;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SEASON_GLSL}`;

/**
 * The ground under a wonder, drawn as terrain.ts draws the open land there (the same noise at the same
 * places), so that no edge shows between them.
 */
const GROUND_GLSL = /* glsl */ `
if (vSurf < -2.5) {
  vec2 q = vWP.xz;
  vec3 c = diffuseColor.rgb;
  float px = length(fwidth(q));
  float fine = 1.0 - smoothstep(0.02, 0.06, px);
  float mid = 1.0 - smoothstep(0.08, 0.25, px);
  float n = vnoise(q * 2.3) * 0.6 + 0.3 * mix(0.5, vnoise(q * 9.0), mid) + 0.1 * mix(0.5, vnoise(q * 31.0), fine);
  c *= 0.86 + 0.28 * n;
  float dry = smoothstep(-0.01, 0.06, c.r - c.g) * smoothstep(0.02, 0.12, c.r - c.b) * smoothstep(0.25, 0.45, c.r + c.g);
  float vale = smoothstep(0.42, 0.55, c.b / max(0.001, c.r)) * (1.0 - dry);
  c = mix(c, vec3(0.17, 0.2, 0.085) * (0.75 + 0.5 * n), vale * 0.6);
  float green = smoothstep(0.0, 0.06, c.g - c.r) * (1.0 - dry);
  float meadow = vnoise(q * 4.0) * 0.5 + vnoise(q * 8.12 + 17.0) * 0.3 + vnoise(q * 16.04 + 41.0) * 0.2;
  c = mix(c, c * vec3(1.1, 1.08, 0.92), green * smoothstep(0.55, 0.8, meadow) * 0.6);
  c = mix(c, c * vec3(0.82, 0.92, 0.86), green * (1.0 - smoothstep(0.2, 0.45, meadow)) * 0.5);
  float patchy = vnoise(q * 0.9 + 5.0) * 0.65 + vnoise(q * 1.9 + 21.0) * 0.35;
  c *= mix(vec3(1.0), mix(vec3(0.8, 0.93, 0.76), vec3(1.1, 1.04, 0.88), smoothstep(0.3, 0.7, patchy)), green * mid * 0.6);
  float tuft = vnoise(q * 38.0) * 0.6 + vnoise(q * 83.0 + 5.0) * 0.4;
  float soil = smoothstep(0.62, 0.78, vnoise(q * 9.0 + 3.0) * 0.6 + vnoise(q * 19.0) * 0.4) * (1.0 - dry * 0.5);
  c = mix(c, c * mix(vec3(0.74, 0.86, 0.68), vec3(1.16, 1.1, 0.84), tuft), green * fine * 0.9);
  c = mix(c, vec3(0.36, 0.29, 0.2) * (0.8 + 0.4 * tuft), soil * fine * 0.45 * (green + dry * 0.4));
  // (The floor of woods and jungle is dark, as if under crowns.)
  float woods = smoothstep(0.1, 0.075, dot(vColor.rgb, vec3(0.3, 0.59, 0.11))) * step(0.0, vColor.g - vColor.r);
  float crowns = smoothstep(0.35, 0.75, vnoise(q * 7.0) * 0.6 + vnoise(q * 16.1 + 7.0) * 0.4);
  c = mix(c, c * mix(vec3(0.55, 0.62, 0.55), vec3(1.25, 1.22, 1.05), crowns), woods * mid);
  c *= mix(1.0, texture(uRelief, vec2(q.x / uCols, q.y / uRows)).b, 0.85);
  if (uGroundOn > 0.0 && mid > 0.01) {
    float k = dry > 0.5 ? 5.0 : green > 0.3 ? 0.0 : 1.0;
    vec3 a = mix(texture(uGroundA, vec3(q * 1.1, k)).rgb, texture(uGroundA, vec3(mat2(0.8, -0.6, 0.6, 0.8) * q * 0.31 + 0.37, k)).rgb, 0.45);
    vec3 ratio = a / max(uGroundMean[int(k)], vec3(0.02));
    c *= mix(vec3(1.0), clamp(mix(vec3(dot(ratio, vec3(0.3, 0.59, 0.11))), ratio, 0.55), vec3(0.35), vec3(1.9)), mid);
  }
  c = seasonGrade(c, 72.0 - vWP.z / 4.0, green, 0.0, 0.5);
  if (uPolitical > 0.0) {
    vec2 rg = texelFetch(uRegion, ivec2(int(mod(q.x, uCols)), int(q.y)), 0).rg;
    vec4 owner = texelFetch(uPalette, ivec2(int(rg.r * 255.0 + 0.5) + int(rg.g * 255.0 + 0.5) * 256, 0), 0);
    c = mix(c, owner.rgb, owner.a * uPoliticalCover * uPolitical);
  }
  if (uPoliticalLit > 0.5) {
    vec2 rg = texelFetch(uRegion, ivec2(int(mod(q.x, uCols)), int(q.y)), 0).rg;
    vec2 gb = texelFetch(uPalette, ivec2(int(rg.r * 255.0 + 0.5) + int(rg.g * 255.0 + 0.5) * 256, 1), 0).gb;
    float realm = floor(gb.x * 255.0 + 0.5) + floor(gb.y * 255.0 + 0.5) * 256.0;
    // (As the land round it, see terrain.ts.)
    if (abs(realm - uPoliticalLit) < 0.5)
      c = mix(c, c * 1.3 + vec3(0.035, 0.032, 0.022), smoothstep(0.008, 0.025, px) * mix(0.55, 0.75, uPolitical));
  }
  diffuseColor.rgb = c;
}`;

/**
 * Adds the photographed surfaces to a town material (after its own onBeforeCompile, which must
 * declare `vWP` and `vWN`, the world position and normal; `scale` is the towns' model scale;
 * `wonder`: for a town with a wonder, whose ground is drawn here too).
 */
export function withTownSurfaces(
  m: THREE.MeshStandardMaterial,
  scale: number,
  wonder = false,
): void {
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
varying float vVeil;${LAND_GLSL}`,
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
varying float vVeil;
${
  wonder
    ? `uniform sampler2D uRelief, uRegion, uPalette;
uniform float uPolitical, uPoliticalLit, uPoliticalCover;
uniform highp sampler2DArray uGroundA;
uniform vec3 uGroundMean[8];
uniform float uGroundOn;${LAND_GLSL}`
    : ''
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
${wonder ? GROUND_GLSL : ''}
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
  float lie = vSurf < -2.5 ? vSnowed : vSnowed * smoothstep(0.35, 0.75, vWN.y) * (vWN.y > 0.985 && vSurf > -0.5 ? 0.55 : 0.8);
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
  m.customProgramCacheKey = () => `${key()}|town-surfaces${wonder ? '|wonder' : ''}`;
}
