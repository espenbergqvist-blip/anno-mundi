/**
 * 3D terrain (Phase 10): the world in chunks of CHUNK × CHUNK tiles, each a height-field mesh at
 * two levels of detail. The ground's colours come from the climate and the season (landCover.ts) and
 * are refined in the shader: moisture, height and aspect, the canopy of the woods, rock on steep
 * slopes, snow on high peaks and in winter, the political tint with borders, and the fog of war.
 */
import * as THREE from 'three';
import {
  atOnce,
  BEAST_CELL_H,
  BEAST_CELL_W,
  beastAtlas,
  unchartedGlsl,
  type MapInput,
} from '@anno/render';
import { heightAt, type HeightField } from './heights.ts';
import {
  AT_WALL,
  COVER_GLSL,
  METRES_MAX,
  TOWN_REACH,
  noiseBytes,
  type CoverTextures,
} from './landCover.ts';
import { FINE_GLSL, FINE_LIFT, fineThere } from './fineRelief.ts';
import { COAST_PER, landHeight } from './landform.ts';
import { MOUNT_GLSL, SHORE_GLSL, STRAND_GLSL, type LandTextures } from './shore.ts';
import { treeEye } from './treeImpostors.ts';
import { placeholderGround } from './groundTextures.ts';
import { ATLAS_LAND_GLSL, POLAR_GLSL } from './atlas.ts';
import { CLOUD_GLSL, CLOUD_HEIGHT, cloudShade, cloudTime, paperMix } from './clouds.ts';
import { fxTime, SEASON_GLSL, seasonW, weatherShow, weatherTime } from './seasons.ts';

export const CHUNK = 32;

export interface TerrainOverlays {
  /** Region index per tile (R = low byte, G = high byte), and its snow tier (B, 255 = never). */
  region: THREE.DataTexture;
  /** Owner colour per region index (alpha = tint strength), width = power of two ≥ regions. */
  palette: THREE.DataTexture;
  /** Visibility per tile (255 = in sight). */
  fog: THREE.DataTexture;
  /** Owner request (6 December 2026): what the realm knows, softened (`knownField`; filtered). */
  known: THREE.DataTexture;
  /** One drawing at most per grid cell over never-known ground (`beastGrid`). */
  beastGrid: THREE.DataTexture;
  /** The sheet of old-chart drawings (`beastAtlas`). */
  beastAtlas: THREE.Texture;
}

export function makeOverlays(map: MapInput): TerrainOverlays {
  const n = map.cols * map.rows;
  const reg = new Uint8Array(n * 4);
  let maxRegion = 0;
  for (let i = 0; i < n; i++) {
    const r = map.region[i]!;
    reg[i * 4] = r & 255;
    reg[i * 4 + 1] = r >> 8;
    reg[i * 4 + 2] = map.snowTier[i] === map.noSnow ? 255 : map.snowTier[i]!;
    reg[i * 4 + 3] = 255;
    if (r > maxRegion) maxRegion = r;
  }
  const region = new THREE.DataTexture(
    reg,
    map.cols,
    map.rows,
    THREE.RGBAFormat,
    THREE.UnsignedByteType,
  );
  region.magFilter = region.minFilter = THREE.NearestFilter;
  region.needsUpdate = true;
  let pw = 1;
  while (pw <= maxRegion) pw *= 2;
  // Row 0: owner colour per region (alpha 0 = unclaimed). Row 1 (Phase 12b): the realm pattern
  // number in red (colour-blind mode; 255 = none), and in green and blue the number of the realm that
  // holds the region (0 = none), so that a whole realm lights up by one uniform.
  const palette = new THREE.DataTexture(new Uint8Array(pw * 8), pw, 2, THREE.RGBAFormat);
  palette.magFilter = palette.minFilter = THREE.NearestFilter;
  palette.needsUpdate = true;
  const fogBytes = new Uint8Array(n).fill(255);
  const fog = new THREE.DataTexture(fogBytes, map.cols, map.rows, THREE.RedFormat);
  fog.magFilter = fog.minFilter = THREE.LinearFilter;
  fog.needsUpdate = true;
  const known = new THREE.DataTexture(
    new Uint8Array(n).fill(255),
    map.cols,
    map.rows,
    THREE.RedFormat,
  );
  known.magFilter = known.minFilter = THREE.LinearFilter;
  known.wrapS = THREE.RepeatWrapping;
  known.needsUpdate = true;
  const gx = Math.ceil(map.cols / BEAST_CELL_W);
  const gy = Math.ceil(map.rows / BEAST_CELL_H);
  const beastGrid = new THREE.DataTexture(new Uint8Array(gx * gy * 4), gx, gy, THREE.RGBAFormat);
  beastGrid.magFilter = beastGrid.minFilter = THREE.NearestFilter;
  beastGrid.needsUpdate = true;
  const atlas = new THREE.CanvasTexture(beastAtlas());
  atlas.flipY = false;
  atlas.premultiplyAlpha = false;
  atlas.colorSpace = THREE.NoColorSpace;
  atlas.minFilter = THREE.LinearMipmapLinearFilter;
  atlas.magFilter = THREE.LinearFilter;
  atlas.anisotropy = 4;
  return {
    region,
    palette,
    fog,
    known,
    beastGrid,
    beastAtlas: atlas,
  };
}

export interface TerrainUniforms {
  uCols: { value: number };
  uRows: { value: number };
  uEquatorRow: { value: number };
  uSnowNorth: { value: number };
  uSnowSouth: { value: number };
  uPolitical: { value: number };
  /** The realm the pointer is on, by its number in the palette's second row (0 = none). */
  uPoliticalLit: { value: number };
  /** How much the colours of the political, relations, faith or culture view cover the ground (0–1). */
  uPoliticalCover: { value: number };
  uFogOn: { value: number };
  uRegion: { value: THREE.Texture };
  uPalette: { value: THREE.Texture };
  uPaletteW: { value: number };
  uFog: { value: THREE.Texture };
  uKnown: { value: THREE.Texture };
  uBeastGrid: { value: THREE.Texture };
  uBeastAtlas: { value: THREE.Texture };
  uSnow: { value: THREE.Texture };
  /** What grows and lies where, and its colours by season (landCover.ts). */
  uCover: { value: THREE.Texture };
  uClime: { value: THREE.Texture };
  uNoise: { value: THREE.Texture };
  /** Relief shading (relief.ts): slopes, occlusion, prominence. */
  uRelief: { value: THREE.Texture };
  uCloudTime: { value: number };
  uCloudShade: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uPaper: { value: number };
  uGroundA: { value: THREE.Texture };
  uGroundN: { value: THREE.Texture };
  uGroundMean: { value: THREE.Vector3[] };
  uGroundOn: { value: number };
  /** Phase 12b: one period of the realm patterns, in tiles (set from the camera distance). */
  uPatternTiles: { value: number };
  /** Phase 14a: seasons and weather (seasons.ts). */
  uSeasonW: { value: THREE.Vector4 };
  uWeatherTime: { value: number };
  uFxTime: { value: number };
  uWeatherShow: { value: number };
  uCoast: { value: THREE.Texture };
  uMount: { value: THREE.Texture };
  uFine: { value: THREE.Texture };
}

let noiseTex: THREE.DataTexture | null = null;
/** A 256 × 256 tiling value-noise texture (fixed hash, so the ground looks the same every time). */
function noiseTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const N = 256;
  const d = noiseBytes();
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RedFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

/**
 * three.js looks the faint shine of rough stuff up in a small picture. The ground has sixteen pictures
 * of its own, all that a graphics chip must allow, so it uses the well-known short formula instead
 * (Karis, "Physically Based Shading on Mobile"); on ground this rough nobody can tell.
 */
function withoutTable(fragment: string): string {
  for (const name of ['lights_physical_pars_fragment', 'lights_fragment_begin'] as const)
    fragment = fragment.replace(
      `#include <${name}>`,
      THREE.ShaderChunk[name]
        .replace(
          'uniform sampler2D dfgLUT;',
          `vec2 shineOf(vec2 q) {
  vec4 r = q.x * vec4(-1.0, -0.0275, -0.572, 0.022) + vec4(1.0, 0.0425, 1.04, -0.04);
  return vec2(-1.04, 1.04) * (min(r.x * r.x, exp2(-9.28 * q.y)) * r.x + r.y) + r.zw;
}`,
        )
        .replace(/texture2D\(\s*dfgLUT,(.*?)\)\.rg;/g, 'shineOf($1);'),
    );
  return fragment;
}

export function makeTerrainMaterial(
  map: MapInput,
  o: TerrainOverlays,
  relief: THREE.Texture,
  land: LandTextures,
  cover: CoverTextures,
): {
  material: THREE.MeshStandardMaterial;
  uniforms: TerrainUniforms;
} {
  // The photographed materials load later (mapView3d swaps them in); until then, neutral ones.
  const ground = placeholderGround();
  const uniforms: TerrainUniforms = {
    uCols: { value: map.cols },
    uRows: { value: map.rows },
    uEquatorRow: { value: map.equatorRow },
    uSnowNorth: { value: -1 },
    uSnowSouth: { value: -1 },
    uPolitical: { value: 0 },
    uPoliticalLit: { value: 0 },
    uPoliticalCover: { value: 0.55 },
    uFogOn: { value: 0 },
    uRegion: { value: o.region },
    uPalette: { value: o.palette },
    uPaletteW: { value: o.palette.image.width },
    uFog: { value: o.fog },
    uKnown: { value: o.known },
    uBeastGrid: { value: o.beastGrid },
    uBeastAtlas: { value: o.beastAtlas },
    // (The same picture as uRegion: for the plants and the towns, which need the snow alone.)
    uSnow: { value: o.region },
    uNoise: { value: noiseTexture() },
    uRelief: { value: relief },
    uCloudTime: cloudTime,
    uCloudShade: cloudShade,
    uSunDir: { value: new THREE.Vector3(-0.55, 0.62, 0.48).normalize() },
    uPaper: paperMix,
    uGroundA: { value: ground.albedo },
    uGroundN: { value: ground.normal },
    uGroundMean: { value: ground.means },
    uGroundOn: { value: 0 },
    uPatternTiles: { value: 1 },
    uSeasonW: seasonW,
    uWeatherTime: weatherTime,
    uFxTime: fxTime,
    uWeatherShow: weatherShow,
    ...land,
    ...cover,
  };
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.93,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.uniforms['uEye'] = treeEye;
    shader.fragmentShader = withoutTable(shader.fragmentShader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <begin_vertex>', SETTLED)
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;${SETTLE_GLSL}`,
      )
      .replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWPos;
varying vec3 vWNormal;
uniform float uCols, uRows, uEquatorRow, uSnowNorth, uSnowSouth, uPolitical, uPoliticalLit, uPoliticalCover, uFogOn, uPaletteW;
uniform sampler2D uRegion, uPalette, uFog, uNoise, uRelief;
// (The snow lies in the same picture as the regions: one place on the graphics chip less.)
#define uSnow uRegion
// Relief at this point (set in the colour step, used for the light): world normal, occlusion,
// and true slope (0 flat … 1 cliff).
vec3 gReliefN = vec3(0.0, 1.0, 0.0);
float gAO = 1.0;
float gSlope = 0.0;
// The light that bright, dry ground throws back into its own shadows: warm, never soot.
vec3 gBounce = vec3(1.0);
float gLand = 0.0;
// How far this point belongs to the realm under the pointer, and lies on the rim of its land.
float gLit = 0.0;
float gRim = 0.0;
// Photographed ground materials (groundTextures.ts): layer weights gathered while colouring,
// applied at the end; their surface relief bends the light.
uniform sampler2DArray uGroundA, uGroundN;
uniform vec3 uGroundMean[8];
uniform float uGroundOn;
uniform float uPatternTiles;
float gW[8];
// Phase 12b: realm patterns for colour-blind mode, numbered as packages/app/src/colors.ts says.
// q is in pattern periods; the result is the mark's coverage (0–1), anti-aliased.
float patBand(float x, float aa) {
  return 1.0 - smoothstep(0.13 - aa, 0.13 + aa, abs(fract(x + 0.5) - 0.5));
}
float patDot(vec2 q, float r, float aa) {
  return 1.0 - smoothstep(r - aa, r + aa, length(fract(q) - 0.5));
}
float realmPattern(int p, vec2 q) {
  float aa = max(0.02, (abs(dFdx(q.x)) + abs(dFdy(q.x)) + abs(dFdx(q.y)) + abs(dFdy(q.y))) * 0.5);
  if (p == 0) return patBand(q.x + q.y, aa);
  if (p == 1) return patBand(q.x - q.y, aa);
  if (p == 2) return patBand(q.y, aa);
  if (p == 3) return patBand(q.x, aa);
  if (p == 4) return patDot(q, 0.17, aa);
  if (p == 5) return max(patBand(q.x, aa), patBand(q.y, aa));
  if (p == 6) return max(patBand(q.x + q.y, aa), patBand(q.x - q.y, aa));
  if (p == 7) return patDot(q * 0.5, 0.22, aa * 0.5);
  return 0.0;
}
vec2 gDetailN = vec2(0.0);
// (Not white: lit, flat and shaded snow have to stay three different tones.)
const vec3 SNOW = vec3(0.64, 0.68, 0.75);
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Value noise from a small tiling texture (one filtered fetch; mipmaps calm it far away).
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
// (The same at its finest, for places where only some picture points ask: there the chip cannot tell
// how fine to read, and draws dashes.)
float fineNoise(vec2 p) { return textureLod(uNoise, (p + 0.5) / 256.0, 0.0).r; }
float roundNoise0(vec2 p) {
  p = mat2(0.79, -0.61, 0.61, 0.79) * p;
  vec2 f = fract(p);
  return textureLod(uNoise, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 256.0, 0.0).r;
}
${SHORE_GLSL}
${STRAND_GLSL}
${MOUNT_GLSL}
${FINE_GLSL}
${unchartedGlsl(true)}
${POLAR_GLSL}
${ATLAS_LAND_GLSL}
uniform float uCloudTime, uCloudShade, uPaper;
uniform vec3 uSunDir;
${CLOUD_GLSL}
#if !defined(PLAIN) && !defined(LITE)
#define SNOW_BELT
#endif
${SEASON_GLSL}
#define METRES ${METRES_MAX.toFixed(1)}
${COVER_GLSL}
float gTerrainH = 0.0;
vec2 h22(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
// Gullies and ribs down a slope: across is the way along the contour, as long as they are deep.
// Gives their height (-1 in a gully, 1 on a rib) and its slope. (Waves laid out in cells, each along
// the slope there and blended into its neighbours, so that they fork and join as water cuts them.)
vec3 gullies(vec2 p, vec2 across) {
  vec2 ip = floor(p), fp = fract(p);
  vec3 sum = vec3(0.0);
  float all = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 o = vec2(float(i), float(j));
    vec2 q = fp - o - 0.15 - 0.7 * h22(ip + o);
    float w = exp(-dot(q, q) * 2.2);
    float t = dot(q, across) * 6.2831853;
    sum += w * vec3(cos(t), -sin(t) * 6.2831853 * across);
    all += w;
  }
  return sum / all;
}
// The worked land. Fields lie in groups (furlongs), each with a lie of its own, as the ground or the
// river gave it, with lanes between. id: the group's number, mid: its middle, lane: how far the lane is.
#define FURLONG 0.95
void furlong(vec2 p, out ivec2 id, out vec2 mid, out float lane) {
  p /= FURLONG;
  ivec2 b = ivec2(floor(p));
  float d1 = 9.0, d2 = 9.0;
  vec2 other = p;
  mid = p;
  id = b;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 c = b + ivec2(i, j);
    vec2 m = vec2(c) + 0.12 + 0.76 * bits2(c);
    float d = dot(p - m, p - m);
    if (d < d1) { d2 = d1; other = mid; d1 = d; mid = m; id = c; }
    else if (d < d2) { d2 = d; other = m; }
  }
  lane = (d2 - d1) / (2.0 * max(0.05, distance(mid, other))) * FURLONG;
  mid *= FURLONG;
}
// The woods from above, at every distance: crowns (or, further off, clumps of them) a few picture points
// wide, each size giving way to the next. x: how high the crowns stand here (0-1), y: how far this
// side of them is turned to the sun (about -1 to 1).
vec2 crownsAt(vec2 p, float eyePx) {
  p = mat2(0.8, -0.6, 0.6, 0.8) * p;
  float size = max(0.0, log2(eyePx * 3.3 * 10.0));
  float big = exp2(floor(size)), part = smoothstep(0.25, 0.75, fract(size));
  // (The sun stands in the west, turned as the place is.)
  const vec2 EAST = vec2(0.8, 0.6) * 0.34;
  vec2 q = p * 10.0 / big + floor(size) * 17.0;
  float a = vnoise(q - EAST), b = vnoise(q + EAST);
  vec2 c = vec2(a + b, b - a);
  if (part > 0.0) {
    q = p * 5.0 / big + floor(size) * 17.0 + 17.0;
    a = vnoise(q - EAST);
    b = vnoise(q + EAST);
    c = mix(c, vec2(a + b, b - a), part) * (1.0 + 0.8 * part * (1.0 - part)) - vec2(0.8 * part * (1.0 - part), 0.0);
  }
  return vec2(smoothstep(0.1, 0.9, c.x * 0.5), c.y);
}
float riverNear(vec2 p) { return textureLod(uCoast, p * ${COAST_PER.toFixed(1)} / vec2(textureSize(uCoast, 0)), 0.0).g; }
// The single field: a piece of the group cut in two again and again, as heirs do, so no two are alike.
// at: where in it (0-1), size: how large it is, seed: its own number.
void parcel(vec2 q, ivec2 id, float piece, int cuts, float longer, out vec2 at, out vec2 size, out float seed) {
  q += 40.0;
  ivec2 b = ivec2(floor(q / piece));
  vec2 lo = vec2(b) * piece;
  size = vec2(piece);
  ivec2 own = b * 7 + id * 13;
  seed = fract(bits(own, 3) + bits(own, 4) * 0.37);
  for (int k = 0; k < cuts; k++) {
    bool across = size.y * longer > size.x;
    float part = 0.36 + 0.28 * fract(seed * 91.7 + float(k) * 0.37);
    bool second;
    if (across) {
      second = q.y > lo.y + size.y * part;
      if (second) { lo.y += size.y * part; size.y *= 1.0 - part; } else size.y *= part;
    } else {
      second = q.x > lo.x + size.x * part;
      if (second) { lo.x += size.x * part; size.x *= 1.0 - part; } else size.x *= part;
    }
    seed = fract(seed * 57.31 + (second ? 0.317 : 0.771));
  }
  at = (q - lo) / size;
}
// A dune: the long side climbs with the wind, the short one falls steeply behind a sharp crest. Gives
// its height (0-1) and how that changes along x.
// (w: how wide the crest is drawn, so that it does not run in steps.)
vec2 duneWave(float x, float w) {
  float t = fract(x);
  float u = min(1.0, t / 0.72), v = min(1.0, (1.0 - t) / 0.28);
  float lee = smoothstep(0.72 - w, 0.72 + w, t);
  return mix(vec2(u * (0.35 + 0.65 * u), (0.35 + 1.3 * u) / 0.72), vec2(v * (0.6 + 0.4 * v), -(0.6 + 0.8 * v) / 0.28), lee);
}
// Chains of dunes: here small and close, there great and far apart, turning slowly with the wind from
// one end of a sand sea to the other, now high, now low, so that no field is the stamp of another.
// x: height, yz: slope.
vec3 duneField(vec2 p, float px) {
  const vec2 D1 = vec2(1.5, 0.5), D2 = vec2(0.68, -0.2), D3 = vec2(5.2, 2.6);
  float b = roundNoise(p * 1.15 + 40.0), m = roundNoise(p * 0.21 + 20.0) * 0.75 + b * 0.25;
  vec2 q = p + 3.4 * vec2(sin(p.y * 0.17 + 1.0) + 0.5 * sin(p.x * 0.13 + p.y * 0.06), sin(p.x * 0.15 + 2.0) + 0.5 * sin(p.y * 0.1 - p.x * 0.07)) + 1.3 * vec2(roundNoise(p * 0.37 + 3.0), roundNoise(p * 0.37 + 90.0));
  float tall = 0.25 + 0.75 * smoothstep(0.3, 0.62, roundNoise(p * 0.3 + 140.0));
  vec2 w1 = px < 0.085 ? duneWave(dot(q, D1) + b * 0.5, 0.008 + px * 1.5) : vec2(0.0);
  vec2 w2 = duneWave(dot(q, D2) + b * 0.35, 0.008 + px * 0.9);
  // (Where the one chain dies out the other begins.)
  float k1 = (0.06 + 0.94 * smoothstep(0.42, 0.58, m)) * tall * 0.8 * (1.0 - smoothstep(0.04, 0.085, px));
  float k2 = (0.06 + 0.94 * (1.0 - smoothstep(0.44, 0.62, m))) * tall * 1.25;
  vec3 h = w1.x * k1 > w2.x * k2 ? vec3(w1.x, w1.y * D1) * k1 : vec3(w2.x, w2.y * D2) * k2;
  float small = 1.0 - smoothstep(0.014, 0.04, px);
  if (small > 0.0) {
    vec2 w3 = duneWave(dot(q, D3) + b * 2.2, 0.03 + px * 5.0);
    h += vec3(w3.x, w3.y * D3) * 0.1 * small * (1.0 - 0.6 * h.x) * smoothstep(0.35, 0.6, roundNoise(p * 0.8 + 77.0));
  }
  return h;
}
// Single bunches of grass, sown at random. x: how much of the point they cover, y: lit (1) or in their
// own shade (-1).
vec2 tufts(vec2 q, float often, float px) {
  q = mat2(0.86, -0.51, 0.51, 0.86) * q - 0.5;
  ivec2 b = ivec2(floor(q));
  vec2 sum = vec2(0.0);
  for (int k = 0; k < 4; k++) {
    ivec2 c = b + ivec2(k & 1, k >> 1);
    float luck = bits(c, 41);
    if (luck > often) continue;
    vec2 d = q - vec2(c) - bits2(c) + 0.5;
    float r = 0.14 + 0.2 * fract(luck * 61.0);
    float on = 1.0 - smoothstep(r * 0.4, r + px * 0.5, length(d * vec2(1.0, 1.3)));
    if (on > sum.x) sum = vec2(on, on * clamp(-d.x / r, -1.0, 1.0));
  }
  return sum;
}
// The paths of herds and carts over the open steppe: wandering lines, never a ring.
float trackAt(vec2 p, float px) {
  float there = smoothstep(0.42, 0.52, vnoise(p * 0.23 + 201.0));
  if (there <= 0.0) return 0.0;
  vec2 w = p + 1.7 * vec2(vnoise(p * 0.29 + 33.0), vnoise(p * 0.29 + 91.0)) + 0.22 * vec2(vnoise(p * 1.4 + 33.0), vnoise(p * 1.4 + 91.0));
  float d = min(abs(fract(dot(w, vec2(0.42, 0.907)) / 4.3) - 0.5) * 4.3, abs(fract(dot(w, vec2(0.95, -0.31)) / 6.1) - 0.5) * 6.1);
  return there * (1.0 - smoothstep(0.006, 0.026 + px * 0.5, d)) * (0.55 + 0.45 * vnoise(p * 9.0));
}
// The rock's own shape on a slope: noise laid on from the side, so that nothing is drawn out down a
// steep face. q: the place in space, turn: which way the slope faces (0 east or west, 1 north or south).
// One side's rock: x the crags, y the beds of stone. at: along the face and up it.
vec2 rockSide(vec2 at, float px) {
  float bend = roundNoise(at * 1.7 + 5.0);
  // (Ridged: sharp edges with hollows between; longer than wide, down the slope.)
  vec2 q = at * vec2(5.6, 3.9) + vec2(bend * 1.7, bend * 1.1);
  float c1 = 1.0 - abs(roundNoise(q) * 2.0 - 1.0);
  // (The smaller blocks are as broad as high: drawn out like the great ribs they looked like wood.)
  vec2 q2 = vec2(q.x, q.y * 1.35) * 2.6 + c1 * 0.5;
  float c2 = 1.0 - abs(roundNoise(q2) * 2.0 - 1.0);
  float crag = c1 * c1 * 0.56 + mix(0.5, c2, 1.0 - smoothstep(0.02, 0.045, px)) * (0.25 + 0.35 * c1) - 0.42;
#ifndef LITE
  crag += (1.0 - abs(roundNoise(q2 * 2.3 + 3.0) * 2.0 - 1.0) - 0.55) * 0.3 * (1.0 - smoothstep(0.007, 0.02, px));
#endif
  // Beds of stone, tilted and bent, a hard one standing out over a soft one.
  float beds = mix(0.5, roundNoise(vec2(at.y * 24.0 + at.x * 5.0 + bend * 11.0, bend * 3.0)), 1.0 - smoothstep(0.01, 0.03, px));
  return vec2(crag, beds);
}
// The same, and how its height changes to the next point across and down the picture. (Asked for at the
// points beside it: the chip's own differences go by pairs of points, which drew stairs on the rock.)
vec2 rockFace(vec2 at, vec2 dx, vec2 dy, float px, vec2 deep, float part, inout vec2 bump) {
  vec2 r = rockSide(at, px);
  bump += part * vec2(dot(rockSide(at + dx, px) - r, deep), dot(rockSide(at + dy, px) - r, deep));
  return r * part;
}
vec2 gCragD;
float slope0() { return 1.0 - clamp(vWNormal.y, 0.0, 1.0); }
// The region a point is painted as: the tiles round it vote by nearness, so realms and provinces
// meet along slanting, rounded lines, never further than half a tile from the true edge. margin
// tells how clear the vote is (0 on a line).
int regionAt(vec2 tc);
// The number of the realm that holds a region (0: none, or nothing is known of it).
float realmNo(int region) {
  vec2 gb = texelFetch(uPalette, ivec2(region, 1), 0).gb;
  return floor(gb.x * 255.0 + 0.5) + floor(gb.y * 255.0 + 0.5) * 256.0;
}
int regionSmooth(vec2 tc, out float margin, out int other) {
  vec2 g = tc - 0.5;
  vec2 f = fract(g);
  vec2 b = floor(g) + 0.5;
  int r[4] = int[4](regionAt(b), regionAt(b + vec2(1.0, 0.0)), regionAt(b + vec2(0.0, 1.0)), regionAt(b + vec2(1.0)));
  float w[4] = float[4]((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
  float best = -1.0;
  int pick = 0;
  for (int i = 0; i < 4; i++) {
    float s = 0.0;
    for (int j = 0; j < 4; j++) if (r[j] == r[i]) s += w[j];
    // (Water has no region: it never paints the land beside it.)
    if (r[i] == 0) s *= 0.01;
    if (s > best) { best = s; pick = r[i]; }
  }
  float second = 0.0;
  other = pick;
  for (int i = 0; i < 4; i++) if (r[i] != pick && r[i] != 0) {
    float s = 0.0;
    for (int j = 0; j < 4; j++) if (r[j] == r[i]) s += w[j];
    if (s > second) { second = s; other = r[i]; }
  }
  margin = best - second;
  return pick;
}
int regionAt(vec2 tc) {
  ivec2 t = ivec2(int(mod(floor(tc.x), uCols)), int(clamp(floor(tc.y), 0.0, uRows - 1.0)));
  vec2 rg = texelFetch(uRegion, t, 0).rg;
  return int(rg.r * 255.0 + 0.5) + int(rg.g * 255.0 + 0.5) * 256;
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{
  // Relief shading: on land the light follows the relief texture (sharper than the mesh at every
  // zoom); the sea floor keeps the mesh's own normal.
  vec3 rn = normalize(mat3(viewMatrix) * normalize(gReliefN + vec3(gDetailN.x, 0.0, -gDetailN.y) * 0.6));
  normal = normalize(mix(normal, rn, gLand));
  // (Under the colours of realms and faiths the ranges are only hinted at: in full light and shade
  // one colour became three.)
  if (uPolitical > 0.0) normal = normalize(mix(normal, normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0)), 0.5 * uPolitical * gLand));
  // On the parchment atlas the relief is drawn in ink, not lit: the light falls evenly.
  if (uPaper > 0.0) normal = normalize(mix(normal, normalize(mat3(viewMatrix) * uSunDir), uPaper));
}
{
  // Bump the lighting normal with the fine relief (Mikkelsen's surface-gradient method).
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec2 dh = vec2(dFdx(gTerrainH), dFdy(gTerrainH)) + gCragD;
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  // (Where the light's normal lies almost along the ground's own, the bumps would tip over into black
  // rings: there they fade out.)
  float least = 0.35 * length(cross(sx, sy));
  normal = normalize(normal - (dh.x * r1 + dh.y * r2) * det / max(det * det + least * least, 1e-12));
}`,
      )
      // Valleys and the feet of slopes see less of the sky; the sun reaches them all the same.
      .replace(
        '#include <aomap_fragment>',
        'reflectedLight.indirectDiffuse *= mix(1.0, gAO, 0.95 * gLand * (1.0 - uPaper)) * mix(gBounce, vec3(1.0), uPaper);',
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
// The top of the map lies in mist (atlas.ts).
{
  float mistP = polarMist(vWPos.xz);
  if (mistP > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, polarTone(vWPos.xz), mistP);
}
// Never-known land is an old chart (owner request, 6 December 2026): parchment after the light,
// so neither the relief nor the coast shows, behind a smooth inked edge, with drawings on it (the
// sea draws the same, water.ts; render/src/uncharted.ts).
if (uFogOn > 0.0) {
  vec2 tcK = vec2(mod(vWPos.x, uCols), clamp(vWPos.z, 0.0, uRows - 0.001));
  float coverK;
  gl_FragColor.rgb = uncharted(gl_FragColor.rgb, tcK, coverK);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 tc = vec2(mod(vWPos.x, uCols), clamp(vWPos.z, 0.0, uRows - 0.001));
  vec2 uv = tc / vec2(uCols, uRows);
  for (int k = 0; k < 8; k++) gW[k] = 0.0;
  float px = length(fwidth(vWPos.xz));
  // Where this pixel lies: which side of the drawn shore, how near a river, how mountainous.
  vec2 cr = coastRiver(vec2(vWPos.x, tc.y), px);
  float S = cr.x;
  // (Where the drawn shore says sea, the water lies open even if the coarse ground stands proud.)
  if (S < -0.12) discard;
  float rv = cr.y;
  vec4 rel = texture(uRelief, vec2(vWPos.x / uCols, uv.y));
  float amp = rel.a * AMP_MAX;
  // (Mountains may stand right at the sea.)
  float steepShore = smoothstep(0.12, 0.55, amp);
  float open_ = smoothstep(0.1 * (1.0 - 0.85 * steepShore), 0.6 - 0.45 * steepShore, S) * (1.0 - smoothstep(0.05 + 0.67 * min(1.0, amp * 1.4), 0.75 + 0.2 * min(1.0, amp * 1.4), rv));
  amp *= open_;
  vec4 md = amp > 0.002 ? mountDetail(vWPos.xz) : vec4(0.0);
  // The real ridges and valleys (height fr.w above or below the smooth land).
  vec4 fr = fineRelief(vWPos.xz, px);
  vec2 smooth_ = (rel.rg * 255.0 - 128.0) / 31.75;
  vec2 rs = fineSlope(smooth_, fr.xy * open_, md.xy * amp * 2.3, px);
  // How far the drawn ground falls in a tile, and which way.
  vec2 fall = smooth_ / 2.6 + fr.xy * ${FINE_LIFT.toFixed(2)} * open_;
  float steep = length(fall);
  // Water has cut every real slope: ribs and gullies, running down it.
  float rib = 0.0;
#ifndef LITE
  float cut = smoothstep(0.25, 0.9, steep) * smoothstep(0.15, 0.5, amp) * (1.0 - smoothstep(0.03, 0.07, px));
  if (cut > 0.01) {
    vec2 across = vec2(-fall.y, fall.x) / steep * cut;
    vec3 g1 = gullies(vWPos.xz * 6.5, across);
    rib = g1.x * cut;
    rs += g1.yz * 0.17;
    float cut2 = cut * (1.0 - smoothstep(0.01, 0.025, px));
    if (cut2 > 0.01) {
      vec3 g2 = gullies(vWPos.xz * 15.0 + 7.0, normalize(across + g1.yz * vec2(0.03, -0.03)) * cut2);
      rib += g2.x * cut2 * 0.45;
      rs += g2.yz * 0.11;
    }
  }
#endif
  // What lies here (landCover.ts): wood, dryness, sand sea, real height; and where trees end and
  // snow never melts.
  vec4 cov = texture(uCover, vec2(vWPos.x / uCols, uv.y));
  // Dry country, close to middling far: dunes in the sand seas; on the plains between them low tables of
  // rock with a broken edge, and dry river beds; on the steppe gentle swells, and gullies.
  float near0 = 1.0 - smoothstep(0.07, 0.2, px);
  vec2 xz = vWPos.xz;
  float aridity = cov.g * (1.0 - smoothstep(0.22, 0.34, rv)) * smoothstep(0.1, 0.4, S);
  float desert = smoothstep(0.6, 0.85, aridity);
  float grassy = smoothstep(0.1, 0.24, cov.g) * (1.0 - smoothstep(0.55, 0.8, cov.g)) * smoothstep(0.1, 0.4, S);
  float townHere = max(0.0, 1.0 - cov.b * 2.0);
  float erg = 0.0, table = 0.0, scarp = 0.0, drain = 0.0, below = 0.0, track = 0.0, valley = 0.0;
  vec3 dune = vec3(0.0);
#ifndef PLAIN
  if (desert + grassy > 0.01 && near0 > 0.01) {
    // (Speed: each noise is asked only where its answer can show. Written out without these questions
    // the dry lands cost a seventh of every picture at distances 33 to 50.)
    float sandy = max(0.0, cov.b * 2.0 - 1.0);
    if (desert > 0.01) {
      // (From afar a sand sea runs out slowly, or it would lie there like a patch sewn on.)
      if (sandy > 0.03) erg = desert * smoothstep(0.42 - 0.06 * smoothstep(0.02, 0.06, px), 0.6 + 0.28 * smoothstep(0.02, 0.06, px), sandy + (roundNoise(xz * 0.5 + 3.0) - 0.5) * 0.5 + (roundNoise(xz * 1.9 + 8.0) - 0.5) * 0.16);
      if (erg > 0.02 && px < 0.15) {
        dune = duneField(xz, px) * erg * erg * (1.0 - smoothstep(0.3, 0.8, steep)) * (1.0 - smoothstep(0.075, 0.15, px));
        rs += dune.yz * 0.2 * (1.0 - 0.45 * smoothstep(0.012, 0.04, px));
      }
      // Between them tables of rock: a flat top, lighter and redder than the plain, and a wall all round
      // it, bright where it looks west and dark with its shadow on the plain in the east. So it is plain
      // to see that they stand high. (Only here and there, and gone where the walls would be thin lines;
      // in the cold deserts they would be scribbles in the snow.)
      float plain = desert * (1.0 - erg) * (1.0 - smoothstep(0.35, 0.8, steep)) * (1.0 - smoothstep(0.35, 0.6, townHere));
      if (plain > 0.01 && px < 0.06) plain *= smoothstep(0.47, 0.6, roundNoise(xz * 0.14 + 9.0) + 0.25 * smoothstep(300.0, 900.0, cov.a * METRES) * vnoise(xz * 0.3)) * (1.0 - smoothstep(0.035, 0.06, px)) * (1.0 - smoothstep(41.0, 46.0, abs(uEquatorRow - xz.y) * 0.25));
      if (plain > 0.01 && px < 0.06) {
        float e = max(0.02, px);
        #define RISE(q) (roundNoise0((q) * 0.47 + 130.0) * 0.87 + roundNoise0((q) * 1.7 + 60.0) * 0.13 + rough)
        #define TABLE(q) smoothstep(0.605, 0.650 + px * 0.8, RISE(q))
        float rough = 0.0, rise = RISE(xz), top_ = smoothstep(0.605, 0.650 + px * 0.8, rise);
        // (Only near a wall are the neighbours asked: on the flat, which is most of it, they say nothing.)
        if (rise > 0.48 && rise < 0.74 + px) {
          rough = (fineNoise(xz * 6.3 + 5.0) - 0.5) * 0.06 * (1.0 - smoothstep(0.025, 0.05, px)) + (fineNoise(xz * 15.0) - 0.5) * 0.028 * (1.0 - smoothstep(0.008, 0.02, px));
          top_ = TABLE(xz);
          vec2 drop = (vec2(TABLE(xz + vec2(e, 0.0)), TABLE(xz + vec2(0.0, e))) - top_) * 0.11 / e * plain;
          scarp = smoothstep(0.25, 0.8, length(drop));
          rs += drop * 1.5;
          below = clamp(TABLE(xz + vec2(-0.1 - px, 0.01)) - top_, 0.0, 1.0) * plain;
        }
        table = top_ * plain;
      }
      // From further up the long swells of the land, or the whole desert would be one sheet.
      float wide_ = desert * smoothstep(0.034, 0.07, px) * (1.0 - smoothstep(0.35, 0.8, steep)) * (1.0 - 0.6 * erg);
      if (wide_ > 0.01) {
        #define SWELLS(q) (roundNoise((q) * 0.15 + 44.0) * 1.5)
        rs += (vec2(SWELLS(xz + vec2(0.6, 0.0)), SWELLS(xz + vec2(0.0, 0.6))) - SWELLS(xz)) / 0.6 * (1.0 - 0.6 * smoothstep(0.07, 0.13, px)) * (0.35 + 0.65 * smoothstep(0.35, 0.6, roundNoise(xz * 0.06 + 70.0))) * wide_;
      }
    }
    // (The pale beds of the desert are hair lines from distance 50 on, and go there.)
    float streams = max(grassy, desert * (1.0 - smoothstep(0.032, 0.046, px))) * (1.0 - smoothstep(0.4, 0.9, steep)) * (1.0 - smoothstep(0.3, 0.7, townHere)) * (1.0 - erg);
    if (streams > 0.01) {
      float shown_ = streams / max(grassy, desert);
      drain = drainAt(xz, px, valley) * shown_;
      valley *= shown_;
    }
    if (grassy > 0.01 && px < 0.06) {
#ifndef LITE
      if (px < 0.022) track = trackAt(xz, px) * grassy * (1.0 - smoothstep(0.012, 0.022, px)) * (1.0 - smoothstep(0.4, 0.8, steep));
#endif
      float e = 0.12;
      #define SWELL(q) (roundNoise((q) * 0.8 + 77.0) + (px < 0.02 ? 0.3 * (1.0 - smoothstep(0.01, 0.02, px)) * roundNoise((q) * 2.1 + 12.0) : 0.0))
      float h0 = SWELL(xz);
      rs += (vec2(SWELL(xz + vec2(e, 0.0)), SWELL(xz + vec2(0.0, e))) - h0) / e * (0.17 + 0.15 * (1.0 - smoothstep(0.012, 0.03, px))) * grassy * (1.0 - smoothstep(0.02, 0.06, px));
    }
  }
#endif
  gReliefN = normalize(vec3(-rs.x, 1.0, -rs.y));
  gSlope = clamp(length(rs) / 2.6 / 1.6, 0.0, 1.0);
  gAO = rel.b * (1.0 - 0.45 * smoothstep(0.35, 1.0, md.w) * smoothstep(0.05, 0.5, amp)) * (1.0 + 0.22 * smoothstep(0.1, 0.5, md.z) * min(amp, 1.0)) * mix(1.0, fr.z, open_) * (1.0 + 0.22 * min(rib, 0.0));
  gLand = smoothstep(-0.03, 0.05, S);
  float metres = cov.a * METRES;
  float high = metres + fr.w * 3000.0;
  vec2 cuv0 = vec2(vWPos.x, tc.y) / vec2(uCols, uRows);
  float treeEnd = 4000.0, snowAt = 5000.0;
  if (high > 200.0) {
    treeEnd = textureLod(uClime, vec3(cuv0, 0.0), 0.0).a * METRES;
    snowAt = textureLod(uClime, vec3(cuv0, 1.0), 0.0).a * METRES;
  }
  float climb = (high - treeEnd) / max(300.0, snowAt - treeEnd);
  float mtn = smoothstep(0.3, 0.85, amp);
  // Crags: broken edges and hollows of the rock, in three sizes; from the side where it is steep.
  float crag = 0.0, strata = 0.5;
  gCragD = vec2(0.0);
  float face = smoothstep(0.55, 0.95, steep);
  float stonyD = desert * (1.0 - erg);
  face = max(face, stonyD * smoothstep(0.3, 0.6, steep));
  float walls = max(face * max(smoothstep(0.12, 0.4, amp), stonyD), 0.8 * mtn * smoothstep(0.0, 0.5, climb)) * (1.0 - smoothstep(0.05, 0.11, px));
#ifdef PLAIN
  walls = 0.0;
#else
  if (walls > 0.01) {
    float turn = smoothstep(0.45, 0.55, abs(fall.y) / max(abs(fall.x) + abs(fall.y), 0.001));
    // (On gentler slopes from above: from the side it would be drawn out into stripes there.)
    float lying = 1.0 - smoothstep(0.75, 1.05, steep);
    vec3 q = vec3(vWPos.x, vWPos.y + 0.3 * (vWPos.x + vWPos.z), vWPos.z);
    // (How much of the rock one picture point covers: seen along a wall, far more than of the map.)
    float ps = length(fwidth(vWPos));
    vec3 qx = dFdx(q), qy = dFdy(q);
    vec2 deep = vec2(0.075, 0.022 * face * (1.0 - lying));
    vec2 rock_ = vec2(0.0);
    // (Each side by itself, and only those that show.)
    if (lying < 0.99 && turn < 0.99) rock_ += rockFace(q.zy, qx.zy, qy.zy, ps, deep, (1.0 - turn) * (1.0 - lying), gCragD);
    if (lying < 0.99 && turn > 0.01) rock_ += rockFace(q.xy + 37.0, qx.xy, qy.xy, ps, deep, turn * (1.0 - lying), gCragD);
    if (lying > 0.01) rock_ += rockFace(vWPos.xz + 11.0, qx.xz, qy.xz, px, deep, lying, gCragD);
    gCragD *= walls;
    crag = rock_.x;
    strata = mix(0.5, rock_.y, face * (1.0 - lying));
    crag *= walls;
  }
#endif
  // Fine ground detail: soft patches and grain.
  // Detail fades out where it would be smaller than a pixel (no shimmer or stripes far away).
#ifdef LITE
  // The Low graphics level: the same land without its smallest detail.
  float fine = 0.0;
#else
  float fine = 1.0 - smoothstep(0.02, 0.06, px);
#endif
  float mid = 1.0 - smoothstep(0.08, 0.25, px);
  float n = vnoise(xz * 2.3) * 0.6 + 0.3 * mix(0.5, vnoise(xz * 9.0), mid) + 0.1 * (fine > 0.0 ? mix(0.5, vnoise(xz * 31.0), fine) : 0.5);
  float latN = (uEquatorRow - tc.y) / 4.0;
  // The ground's colour in this climate and season. (Read a little to one side, so that climates
  // meet along wandering lines.)
#ifdef PLAIN
  vec2 way = (vec2(vnoise(xz * 0.13 + 41.0), vnoise(xz * 0.13 + 7.0)) - 0.5) * 3.0;
#else
  vec2 way = (vec2(vnoise(xz * 0.55 + 3.0), vnoise(xz * 0.55 + 57.0)) + 0.5 * vec2(vnoise(xz * 1.7 + 19.0), vnoise(xz * 1.7 + 83.0)) - 0.75) * 1.3 + (vec2(vnoise(xz * 0.13 + 41.0), vnoise(xz * 0.13 + 7.0)) - 0.5) * 3.0;
#endif
  vec2 cuv = (vec2(vWPos.x, tc.y) + way) / vec2(uCols, uRows);
  vec3 open0 = climeAt(0, cuv, latN);
  // Along the rivers of dry lands the ground is watered: a green strip (Nile, Tigris, Indus).
  float watered = smoothstep(0.14, 0.62, rv + (n - 0.5) * 0.3) * smoothstep(0.3, 0.75, cov.g) * gLand;
  float dry = smoothstep(0.35, 0.8, cov.g) * (1.0 - watered);
  float lush = 1.0 - smoothstep(0.2, 0.6, cov.g * (1.0 - watered));
  // Water, slope and aspect: damp hollows and river plains are greener and darker, ridges and sunny
  // slopes drier and paler (the true compass: a north slope in Europe is moist wherever the light is).
  float pole = clamp(rs.y * sign(latN), -1.0, 1.0) * smoothstep(8.0, 25.0, abs(latN));
  float region = vnoise(xz * 0.065 + 13.0) * 0.6 + vnoise(xz * 0.16 + 29.0) * 0.4 - 0.5;
  float damp = 0.5 + 0.35 * smoothstep(0.05, 0.8, rv) + 0.9 * (1.0 - rel.b) + 0.16 * pole - 0.2 * gSlope - 0.12 * smoothstep(0.35, 0.8, md.z) * min(1.0, amp) + 0.55 * region + 0.3 * (vnoise(xz * 0.9 + 5.0) - 0.5);
  damp = clamp(damp, 0.0, 1.0);
  vec3 shift = damp < 0.5 ? mix(vec3(1.1, 1.02, 0.92), vec3(1.0), damp * 2.0) : mix(vec3(1.0), vec3(0.82, 0.93, 0.84), damp * 2.0 - 1.0);
  diffuseColor.rgb = open0 * mix(vec3(1.0), shift, 1.0 - 0.6 * dry) * (1.0 + 0.1 * region);
  // Higher: paler and browner where it is moist, greener where it is dry.
  diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(1.05, 0.97, 0.9), vec3(0.92, 1.0, 0.94), dry), smoothstep(400.0, 2200.0, metres) * 0.8);
  diffuseColor.rgb *= 0.9 + 0.2 * n;
  diffuseColor.rgb = openLand(diffuseColor.rgb, xz, cov.g * (1.0 - watered), px);
  float turned = 1.0 - smoothstep(0.1, 0.55, dot(gReliefN, uSunDir));
  gBounce = mix(vec3(1.0), mix(vec3(1.5, 1.35, 1.1), vec3(4.0, 2.7, 1.45), turned), desert) * mix(vec3(1.0), vec3(1.5, 1.35, 1.1), grassy * (0.4 + 0.6 * turned));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.128, 0.178, 0.05) * (0.75 + 0.5 * n), watered * 0.9);
  float green = lush;
  float flat0 = smoothstep(0.75, 0.92, vWNormal.y);
  // (Speed: each kind of detail is worked out only where it shows: close-in grass only close in,
  // dunes only on dry ground, gullies only on mountains.)
  float tuft = 0.5;
  // Close in: the ground's own texture. Tufts of grass in several greens, bare soil and worn
  // patches; only where it is larger than a pixel (no shimmer far away).
#ifndef PLAIN
  if (fine > 0.01) {
    tuft = vnoise(xz * 38.0) * 0.6 + vnoise(xz * 83.0 + 5.0) * 0.4;
    float soil = smoothstep(0.62, 0.78, vnoise(xz * 9.0 + 3.0) * 0.6 + vnoise(xz * 19.0) * 0.4) * (1.0 - dry * 0.5);
    vec3 grassVar = mix(vec3(0.82, 0.9, 0.76), vec3(1.12, 1.08, 0.9), tuft);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * grassVar, green * fine * 0.9);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.26, 0.21, 0.14) * (0.8 + 0.4 * tuft), soil * fine * 0.35 * (green + dry * 0.4));
  }
#endif
  // Lowland farmland: a faint patchwork of fields on flat moist plains, between the woods.
  // (No tree stands in the river or on the strand: forests.ts leaves the same places free.)
  // (From afar the clearings round the towns close: there they would be pale stains in the forest.)
  float town_ = max(0.0, 1.0 - cov.b * 2.0);
  float wooded = cov.r;
  float afar = smoothstep(0.028, 0.06, px) * (1.0 - smoothstep(0.45, 0.9, town_) * (1.0 - smoothstep(0.06, 0.12, px)));
  if (town_ > 0.0 && afar > 0.0) wooded = max(wooded, textureLod(uClime, vec3(cuv0, 6.0), 0.0).a * 0.94 * afar);
  vec2 crown = vec2(0.5, 0.0);
  float stillWood = wooded;
#ifdef PLAIN
  float distant = 0.0;
#else
  // (From where the last single trees go.)
  float distant = smoothstep(30.0, 62.0, length(vViewPosition));
  if (distant > 0.0) {
    // Towards steppe and savanna the wood thins out over several tiles.
    vec4 wide = textureLod(uCover, vec2(vWPos.x / uCols, uv.y), 3.4);
    stillWood = mix(wooded, mix(wooded, wide.r, 0.85), distant * smoothstep(0.02, 0.1, wide.g));
  }
#endif
  float woods = foothold(high - treeEnd, steep) * woodShare(xz, stillWood, cov.g, 1.0 - max(distant, 0.8 * smoothstep(0.012, 0.03, px)), distant) * smoothstep(0.07 - 0.1 * distant, 0.2 - 0.12 * distant, S) * (1.0 - smoothstep(-0.07, 0.01, rv - 0.9 - 0.07 * smoothstep(0.8, 0.95, cov.r)) * (1.0 - smoothstep(0.03, 0.065, px)));
#ifndef PLAIN
  float eyePx = vViewPosition.z * abs(dFdy(vViewPosition.y / vViewPosition.z));
  if (woods > 0.002) {
    crown = crownsAt(xz, eyePx);
    // (Its edge is made of trees: here one more, there one less.)
    float edge_ = smoothstep(-0.26, 0.26, smoothstep(0.15, 0.85, crown.x) + woods * 1.56 - 1.28);
    woods = mix(woods, mix(edge_, woods, 0.25), distant);
  }
#endif
  // The worked land: fields round every town, thinner and thinner away from it, and here and there a
  // hamlet's own on good soil. Their kind and their colours are those of the country and the season.
  float fromWall = ${TOWN_REACH.toFixed(1)} - town_ * ${(TOWN_REACH / AT_WALL).toFixed(3)};
  float farm = 0.0;
  float ridged = 0.0;
  float arable = (1.0 - smoothstep(0.35, 0.75, steep)) * (1.0 - smoothstep(-900.0, -100.0, high - treeEnd)) * smoothstep(0.12, 0.3, S) * gLand * (1.0 - woods) * (1.0 - smoothstep(0.86, 0.95, rv));
  // (Speed: most of the world has no field near by.)
#ifndef PLAIN
  if (arable > 0.02 && px < 0.2 && (town_ > 0.0 || watered > 0.0 || textureLod(uClime, vec3(cuv0, 7.0), 0.0).a > 0.02)) {
    ivec2 group;
    vec2 mid_;
    float lane;
    furlong(xz + (vec2(vnoise(xz * 2.6 + 9.0), vnoise(xz * 2.6 + 47.0)) - 0.5) * 0.09, group, mid_, lane);
    vec2 at_ = vec2(mid_.x / uCols, clamp(mid_.y, 0.0, uRows - 1.0) / uRows);
    // (Which way of farming: asked a few tiles aside, for each group elsewhere, so that two countries'
    // ways mingle where they meet.)
    vec2 aside = (vec2(bits(group, 5) + bits(group, 6), bits(group, 7) + bits(group, 8)) - 1.0) * 5.0;
    int kind = int(texelFetch(uClime, ivec3(ivec2(mod(mid_.x + aside.x, uCols), clamp(mid_.y + aside.y, 0.0, uRows - 1.0)), 5), 0).a * 4.25 + 0.5);
    float near = max(0.0, 1.0 - textureLod(uCover, at_, 0.0).b * 2.0);
    float till = textureLod(uClime, vec3(at_, 7.0), 0.0).a;
    if (watered > 0.5) kind = 4;
    else if (kind == 4 && dry < 0.5) kind = 2;
    // (By the desert rivers as far as the water is led; at a well only gardens close to the walls.)
    float share = kind == 4 ? max(watered, smoothstep(0.66, 0.86, near) * 0.8) : max(smoothstep(0.0, 0.75, near) * (0.25 + 0.75 * max(lush, smoothstep(0.3, 0.8, near))), till * 1.05 * (0.55 + 0.9 * vnoise(mid_ * 0.3 + 9.0)));
    share = share * 1.3 - 0.12 + (bits(group, 9) - 0.5) * 0.7 * (1.0 - 0.7 * watered) * smoothstep(0.0, 0.2, share);
    if (kind > 0 && share > 0.0) {
      // The lie of the fields: along the slope, or with their ends to the river; else the group's own.
      vec2 rg_ = texture(uRelief, at_).rg * 255.0 - 128.0;
      float r0 = riverNear(mid_);
      vec2 toRiver = r0 > 0.004 ? vec2(riverNear(mid_ + vec2(0.2, 0.0)), riverNear(mid_ + vec2(0.0, 0.2))) - r0 : vec2(0.0);
      // (Strips lie any way, each village its own. Rice basins and the square plots of the great plains
      // turn slowly from place to place: grids at every angle beside each other looked like broken paving.)
      float turn = kind == 1 ? (bits(group, 10) - 0.5) * 2.4 : (vnoise(mid_ * 0.11 + 63.0) - 0.5) * 2.2 + (bits(group, 10) - 0.5) * 0.34;
      turn += bits(group, 11) < 0.5 ? 0.0 : 1.5708;
      vec2 dir = vec2(cos(turn), sin(turn)) * 0.3;
      vec2 down = rg_ / 31.75;
      if (dot(down, dir) < 0.0) down = -down;
      vec2 bank = toRiver * 4.0;
      if (dot(bank, dir) < 0.0) bank = -bank;
      dir = normalize(dir + vec2(-down.y, down.x) * 1.5 + bank);
      vec2 q = vec2(dot(xz - mid_, dir), dot(xz - mid_, vec2(-dir.y, dir.x)));
      vec2 at, size;
      float seed;
      at = vec2(0.5);
      size = vec2(0.3);
      seed = 0.5;
      float grain_ = kind == 1 ? 0.15 : kind == 3 ? 0.08 : 0.12;
      float seen = 1.0 - smoothstep(0.28, 0.75, px / grain_);
      if (seen <= 0.0) {}
      else if (kind == 1) parcel(q, group, 0.62, 2, 1.5, at, size, seed);
      else if (kind == 3) parcel(q, group, 0.36, 4, 1.3, at, size, seed);
      else if (kind == 4) parcel(q, group, 0.5, 5, 2.2, at, size, seed);
      else parcel(q, group, 0.55, 4, 1.7, at, size, seed);
      float pick = fract(seed * 7.13), worth = fract(seed * 23.7 + 0.11);
      // (From afar the fields melt into the tone of their group.)
      farm = arable * mix(clamp(share, 0.0, 1.0), smoothstep(-0.05, 0.05, share - worth), seen);
      if (farm > 0.01) {
        vec4 sg = seasonHere(latN);
        // (Spring: young corn, pasture, fresh earth. Summer: ripe corn, green beans and hay, fallow.
        // Autumn: stubble, the first winter corn, ploughland. Winter: winter corn, dead grass, earth.)
        vec3 grain = sg.x * vec3(0.76, 1.05, 0.62) + sg.y * vec3(1.44, 1.20, 0.92) + sg.z * vec3(1.46, 1.25, 1.02) + sg.w * vec3(0.74, 1.00, 0.66);
        vec3 leafy = sg.x * vec3(1.04, 1.06, 0.84) + sg.y * vec3(0.66, 0.94, 0.58) + sg.z * vec3(0.70, 1.00, 0.62) + sg.w * vec3(1.06, 0.98, 0.84);
        vec3 tilled = sg.x * vec3(1.28, 0.84, 0.76) + sg.y * vec3(1.26, 0.92, 0.80) + sg.z * vec3(0.88, 0.64, 0.58) + sg.w * vec3(0.84, 0.68, 0.62);
        // Each group of fields is mostly under one crop, as the village sowed it: so the land is a
        // patchwork also from where the single field is too small to be seen.
        float rule = bits(group, 13);
        vec3 sown = mix(rule < 0.36 ? vec3(0.66, 0.20, 0.14) : rule < 0.7 ? vec3(0.16, 0.68, 0.16) : vec3(0.26, 0.24, 0.50), vec3(0.36, 0.36, 0.28), 0.12 + 0.88 * smoothstep(0.08, 0.18, px));
        vec3 soil = open0;
        float edge = min(min(at.x, 1.0 - at.x) * size.x, min(at.y, 1.0 - at.y) * size.y);
        float strip = 0.5;
        float line = 0.007;
        vec3 balk = vec3(0.76, 0.84, 0.72);
        float c = pick;
        vec3 crop, mean_;
        if (kind == 3) {
          // Rice: small basins with banks between, some under water with the sky in them, some green,
          // some ripe. (Near the equator all of it side by side, the whole year.)
          vec4 rice = mix(vec4(sg.x * 0.7 + sg.y * 0.2 + sg.z * 0.05 + sg.w * 0.12, sg.x * 0.3 + sg.y * 0.8 + sg.z * 0.2, sg.z * 0.75, sg.w * 0.88), vec4(0.2, 0.55, 0.17, 0.08), 1.0 - smoothstep(10.0, 18.0, abs(latN)));
          // (Water is mostly young rice with the sky between the plants: in flat grey-blue the basins
          // looked like paving, or mould.)
          float calm_ = smoothstep(0.03, 0.08, px);
          vec3 young = mix(vec3(0.122, 0.240, 0.042), vec3(0.136, 0.196, 0.062), calm_), water_ = mix(vec3(0.108, 0.206, 0.078), vec3(0.116, 0.176, 0.080), calm_), ripe = vec3(0.34, 0.285, 0.09), stubble = mix(open0, vec3(0.27, 0.22, 0.13), 0.5);
          rice.y += rice.x * 0.45;
          rice.x *= 0.55;
          crop = c < rice.x ? water_ * (0.85 + 0.3 * at.x) : c < rice.x + rice.y ? young * (0.8 + 0.5 * fract(c * 17.0)) : c < rice.x + rice.y + rice.z ? ripe : stubble;
          mean_ = (rice.x * mix(young, water_, 0.5) + rice.y * young * 1.05 + rice.z * ripe + rice.w * stubble) * mix(vec3(1.0), rule < 0.4 ? vec3(1.18, 1.08, 1.0) : vec3(0.88, 0.95, 0.92), 1.0 - smoothstep(0.08, 0.18, px));
          // (Here and there the sun glints in a basin.)
          if (c < rice.x && px < 0.03) crop += vec3(0.20, 0.25, 0.25) * (1.0 - sg.w) * smoothstep(0.56, 0.72, vnoise(xz * vec2(11.0, 23.0) + seed * 40.0)) * smoothstep(0.05, 0.3, min(min(at.x, 1.0 - at.x), min(at.y, 1.0 - at.y))) * (1.0 - smoothstep(0.015, 0.03, px));
          crop = mix(crop, mean_, 0.42 + 0.28 * sg.w);
          soil = vec3(1.0);
          balk = mix(vec3(0.13, 0.165, 0.06), open0 * 0.84, sg.w * smoothstep(10.0, 18.0, abs(latN))) / max(crop, vec3(0.05));
          line = 0.009;
        } else {
          if (kind == 1) {
            // Long strips side by side, one way in this field, the other way in the next.
            bool along = size.x > size.y;
            float s = (along ? at.y * size.y : at.x * size.x) / 0.029 + 0.3 * sin((along ? at.x : at.y) * 3.1);
            float shows = 1.0 - smoothstep(0.010, 0.02, px);
            strip = mix(0.5, fract(sin(floor(s) * 12.9 + seed * 78.0) * 43.7), shows);
            float furrow = abs(fract(s) - 0.5) * 2.0;
            ridged = (1.0 - furrow * furrow) * shows;
            line = 0.008;
          } else if (kind == 4) {
            soil = mix(open0, vec3(0.145, 0.195, 0.060), 0.55 + 0.35 * max(watered, near));
            grain = mix(grain, vec3(1.1, 1.05, 0.95), 0.5);
          }
          c = fract(pick + (strip - 0.5) * 0.6);
          crop = c < sown.x ? grain : c < sown.x + sown.y ? leafy : tilled;
          mean_ = grain * sown.x + leafy * sown.y + tilled * sown.z;
          // (Small square plots side by side in hard colours would be camouflage.)
          if (kind == 2) crop = mix(crop, mean_, 0.35);
          // Orchards near the towns of the temperate lands: in spring white and rose.
          if (kind < 3 && near > 0.25 && fract(seed * 3.71 + 0.2) < 0.16 * smoothstep(0.25, 0.6, near) && abs(latN) > 28.0) {
            vec2 tree = fract(q / 0.042) - 0.5;
            float stem = mix(0.2, 1.0 - smoothstep(0.2, 0.36, length(tree)), 1.0 - smoothstep(0.012, 0.024, px));
            vec3 bloom = sg.x * vec3(0.52, 0.36, 0.36) + sg.y * vec3(0.075, 0.120, 0.035) + sg.z * vec3(0.26, 0.17, 0.045) + sg.w * vec3(0.14, 0.11, 0.08);
            crop = mix(leafy, bloom / max(soil, vec3(0.03)), stem * 0.8);
          }
        }
        float tone = bits(group, 12);
        vec3 field = soil * mix(mean_, crop * (0.9 + 0.2 * strip), seen) * (0.94 + 0.12 * n) * mix(vec3(0.9, 0.95, 0.9), vec3(1.1, 1.05, 1.02), tone);
        // Balks, banks and ditches between the fields, darker and greener; wider along the lanes.
        float lines = (1.0 - smoothstep(line * 0.5, line + px * 0.7, edge)) * (1.0 - smoothstep(0.012, 0.035, px));
        float lanes = (1.0 - smoothstep(0.010, 0.024 + px * 0.8, lane)) * (1.0 - smoothstep(0.024, 0.055, px));
        field *= mix(vec3(1.0), balk, max(lines * seen, 0.0));
        // (In the moist lands hedges and rows of trees stand along them, with gaps.)
        float hedge = kind < 3 && lanes > 0.01 && abs(latN) > 28.0 ? lush * smoothstep(0.38, 0.52, vnoise(xz * 2.9 + 15.0)) * smoothstep(0.25, 0.6, vnoise(xz * 21.0)) : 0.0;
        field = mix(field, mix(open0 * vec3(0.84, 0.9, 0.78), open0 * vec3(0.36, 0.5, 0.34), hedge), lanes * mix(0.8, 0.9, hedge));
        diffuseColor.rgb = mix(diffuseColor.rgb, field, farm * 0.9);
      }
    }
  }
#endif
  gW[3] = farm * 0.8;
  // Trodden earth: at the foot of the walls and between the houses, with a ragged edge.
  float trod = 0.0;
  if (fromWall < 0.35 && town_ > 0.0) {
    trod = smoothstep(0.17, 0.0, fromWall + (vnoise(xz * 6.5 + 2.0) * 0.6 + vnoise(xz * 17.0) * 0.4 - 0.5) * 0.24) * gLand;
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.235, 0.18, 0.105), open0 * 0.92, dry) * (0.86 + 0.28 * n), trod * 0.72);
    farm *= 1.0 - trod;
  }
  // Gullies of the steppe, moist and green; the pale beds of the desert's dead rivers, with a few
  // green dots; tables of darker rock with their broken edges; and the dunes, pale on their backs.
#ifndef PLAIN
  if (drain + valley > 0.01) {
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * mix(vec3(0.66, 0.9, 0.58), vec3(0.76, 0.94, 0.72), n), max(drain, 0.75 * valley) * grassy * 0.95);
    vec3 bed = open0 * vec3(1.2, 1.2, 1.24) * (0.94 + 0.12 * n);
    diffuseColor.rgb = mix(diffuseColor.rgb, bed, drain * desert * 0.75);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.17, 0.08), drain * desert * (1.0 - smoothstep(0.008, 0.02, px)) * 0.5 * smoothstep(0.66, 0.76, vnoise(xz * 37.0 + 7.0)));
  }
  if (table > 0.003 || scarp > 0.01) {
    // (With a pale hard bed along the rim.)
    float bed_ = 0.84 + 0.32 * vnoise(xz * 9.0 + 2.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, open0 * vec3(1.03, 0.92, 0.81) * bed_, table * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, open0 * vec3(0.72, 0.60, 0.51) * bed_, scarp * 0.8);
    diffuseColor.rgb *= 1.0 + 0.25 * smoothstep(0.55, 0.85, table) * (1.0 - smoothstep(0.9, 1.0, table));
  }
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.52, 0.6), below);
#ifndef LITE
  if (track > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, open0 * vec3(1.32, 1.16, 0.98), track * 0.6);
  // Bunches of grass on the steppe and on the fells, lit from the side; on the fells heath and stones too.
  float fell = smoothstep(-0.7, -0.1, climb) * (1.0 - desert) * (1.0 - smoothstep(0.5, 0.9, steep)) * smoothstep(0.1, 0.3, S);
  float bunches = max(grassy, fell) * (1.0 - smoothstep(0.010, 0.024, px)) * (1.0 - woods) * (1.0 - farm);
  if (bunches > 0.01) {
    float thick = smoothstep(0.3, 0.62, vnoise(xz * 1.3 + 19.0) * 0.6 + vnoise(xz * 3.7 + 5.0) * 0.4);
    vec2 tu = tufts(xz * 15.0, thick * 0.9, px * 15.0) + tufts(xz.yx * 24.0 + 9.0, thick * 0.7, px * 24.0) * vec2(0.7);
    vec3 tuft_ = mix(diffuseColor.rgb * vec3(0.56, 0.70, 0.46), diffuseColor.rgb * vec3(0.78, 0.50, 0.48), fell * smoothstep(0.5, 0.66, vnoise(xz * 0.9 + 88.0)));
    diffuseColor.rgb = mix(diffuseColor.rgb, tuft_, min(1.0, tu.x) * 0.75 * bunches) * (1.0 + tu.y * 0.55 * bunches);
    float pebble = fell * smoothstep(0.74, 0.8, vnoise(xz * 23.0 + 50.0)) * smoothstep(0.45, 0.6, vnoise(xz * 2.1 + 70.0)) * bunches;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.26, 0.24), pebble * 0.8);
  }
#endif
  if (erg > 0.01) {
    float back = dune.x;
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.9, 0.87, 0.84), vec3(1.08, 1.08, 1.06), back), erg * near0);
    gW[5] = erg;
  }
#endif
  gW[6] = dry * (1.0 - erg) * (1.0 - 0.5 * table);
  // The woods from above: a carpet of crowns in the colour of their kind and season, light on top and
  // dark in the gaps. The single trees close in stand in it, in the same places and colours, so that
  // nothing changes its colour when they come and go.
  float canopy = 0.0;
  float shown = treesShown(length(vViewPosition));
  if (woods > 0.004) {
    vec3 leaf = climeAt(4, cuv, latN);
#ifdef PLAIN
    canopy = smoothstep(0.25, 0.75, mix(0.5, vnoise(xz * 7.0), 1.0 - smoothstep(0.03, 0.08, px)));
    leaf *= (0.69 + 0.38 * canopy) * (0.72 + 0.56 * vnoise(xz * 0.9 + 17.0)) * mix(vec3(1.0), shift, 0.5);
#else
    // (Turned against the map's own lines, or the small waves would show as stripes from afar.)
    vec2 turned = mat2(0.8, -0.6, 0.6, 0.8) * xz;
    canopy = crown.x;
    // Taller and lower stands, lighter and darker, in three sizes.
    float stand_ = mix(0.5, vnoise(turned * 1.7 + 31.0), 1.0 - smoothstep(0.05, 0.14, px)) * 0.5 + vnoise(turned * 0.45 + 3.0) * 0.5;
    float broad = vnoise(turned * 0.15 + 57.0) * 0.5 + stand_ * 0.5;
    // (In autumn green, gold and rust stand side by side; firs stay green.)
    float turns = seasonHere(latN).z * (1.0 - smoothstep(0.85, 1.15, leaf.g / max(leaf.r, 0.01)));
    if (turns > 0.0) {
      float hue = vnoise(turned * min(6.0, 0.16 / eyePx) + 77.0) * 0.55 + stand_ * 0.45;
      leaf *= mix(vec3(1.0), hue < 0.5 ? mix(vec3(0.46, 0.92, 0.9), vec3(0.98, 1.1, 0.9), smoothstep(0.34, 0.54, hue)) : mix(vec3(0.98, 1.1, 0.9), vec3(1.08, 0.78, 0.85), smoothstep(0.54, 0.7, hue)), turns);
    }
    float far_ = smoothstep(0.012, 0.035, px);
    leaf *= mix(0.69 + 0.38 * canopy, (0.62 + 0.72 * canopy) * (1.0 + 0.9 * crown.y) * 1.14, far_);
    leaf *= (0.8 + 0.4 * stand_) * mix(vec3(1.0), shift, 0.5);
    leaf *= mix(vec3(1.0), mix(vec3(0.74, 0.86, 1.0), vec3(1.3, 1.18, 0.96), smoothstep(0.25, 0.75, broad)) * mix(1.0, 0.88, turns), far_);
#endif
    diffuseColor.rgb = mix(diffuseColor.rgb, leaf, woods);
    canopy *= woods * mid;
  }
  vec3 base0 = diffuseColor.rgb;
  // What lies along the water, by the kind of coast (shore.ts).
  float shore;
  diffuseColor.rgb = strand(diffuseColor.rgb, S, tc, vWPos.xz, n, slope0(), shore);
  // Under the water: sand, then darker with depth.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.17), smoothstep(0.0, 0.5, -S));
  // Damp banks beside a river: the meadow's own green, darker.
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.92, 0.80), smoothstep(0.35, 0.85, rv + (n - 0.5) * 0.5) * (1.0 - smoothstep(0.1, 0.4, amp)) * gLand);
  float alt = smoothstep(0.6, 1.5, vWPos.y);
  // Relief for the light: bumps, crags and dune ridges.
#ifdef PLAIN
  float bumps = 0.0;
#else
  float bumps = mid > 0.01 ? (vnoise(xz * 6.0) * 0.5 + vnoise(xz * 12.18 + 17.0) * 0.3 + (px < 0.03 ? vnoise(xz * 24.06 + 41.0) : 0.5) * 0.2) * (0.6 + 0.8 * slope0()) * 0.014 : 0.0;
#endif
  if (fine > 0.01) bumps += (vnoise(vWPos.xz * 22.0) * 0.6 + vnoise(vWPos.xz * 45.0) * 0.4) * 0.004 * fine;
  gTerrainH = bumps * mid
#ifndef PLAIN
    + (mtn > 0.0 ? mtn * mid * (1.0 - walls) * (vnoise(vWPos.xz * 13.0) * 0.6 + vnoise(vWPos.xz * 29.0) * 0.4) * 0.022 : 0.0)
#endif
    + tuft * 0.0025 * fine
    + ridged * farm * 0.0022
    + canopy * 0.035;
  // Bare rock: on cliffs, and between the last turf and the snow; ribs first, gullies last.
  float ragged = mix(n - 0.5, crag * 0.9, walls) + rib * 0.3;
  float bare = smoothstep(0.98, 1.24, steep + ragged * 0.55 + 0.22 * clamp(climb + 0.4, 0.0, 1.0) + 0.66 * stonyD) * max(smoothstep(0.12, 0.4, amp), stonyD);
  float peaks = mtn * smoothstep(0.3, 0.85, climb + ragged * 0.7 + max((steep - 0.75) * 0.9, -0.1));
  bare = max(bare, peaks) * gLand;
  if (bare > 0.004) {
#ifdef PLAIN
    vec3 rock = vec3(0.16, 0.15, 0.135);
#else
    vec3 rock = vec3(textureLod(uClime, vec3(cuv0, 2.0), 0.0).a, textureLod(uClime, vec3(cuv0, 3.0), 0.0).a, textureLod(uClime, vec3(cuv0, 4.0), 0.0).a);
    rock = pow(rock, vec3(2.2)) * 0.48;
#endif
    // Loose stones, paler, where it is less steep and in the gullies; walls darker, in beds, with
    // light edges and deep cracks.
    float wall = smoothstep(0.72, 1.05, steep + ragged * 0.4);
    rock *= mix(1.16 * (0.82 + 0.36 * n), (0.86 + 0.62 * crag) * (0.74 + 0.5 * strata), wall);
    // (In the desert it wears the sand's own dust and a brown skin: no soot-black walls.)
    rock = mix(rock, open0 * vec3(0.66, 0.56, 0.48) * (0.6 + 0.65 * crag + 0.3 * strata), 0.7 * desert);
    diffuseColor.rgb = mix(diffuseColor.rgb, rock, bare);
  }
  gCragD *= 0.2 + 0.8 * bare; // (turf lies smooth over the stone)
  // Where snow can lie: on ledges, in gullies and on gentler slopes; the steep rock stands bare.
  float hold = 1.0 - smoothstep(-0.1 - px * 1.5, 0.1 + px * 1.5, steep - 1.02 + crag * 0.75 + rib * 0.34 - (strata - 0.5) * 0.3 * walls - pole * 0.16);
  // Snow that never melts: lower on the side away from the sun and in the gullies, thin on walls.
  float peak = mtn * smoothstep(-110.0, 150.0, high - snowAt + (n - 0.5) * 300.0 + pole * 260.0 - rib * 200.0 - crag * 300.0) * mix(0.1, 1.0, hold);
  gW[7] = peak * 1.5;
  gCragD *= 1.0 - 0.75 * peak; // (snow fills the cracks)
  diffuseColor.rgb = mix(diffuseColor.rgb, SNOW, peak);
  // Seasonal snow (the simulation's climate rule, by hemisphere; seasons.ts), blending in and out.
  float snowAmt = S > 0.0 ? seasonalSnow(tc, vWPos.xz, clamp(fr.w * 6.0 + rs.y * sign(latN) * 0.25 + woods * 0.5, -1.0, 1.0)) : 0.0;
#ifdef SNOW_BELT
  // Beside the snow the land is brown and dull: the grass is dead there.
  if (gBelt > 0.0 && S > 0.0) {
    float dead = smoothstep(0.0, 0.45, gBelt) * (1.0 - woods) * (1.0 - 0.6 * desert) * (1.0 - watered);
    float grey_ = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    diffuseColor.rgb = mix(diffuseColor.rgb, grey_ * vec3(1.34, 0.98, 0.58), dead * 0.62);
  }
#endif
  if (snowAmt > 0.0) {
    // (Deep snow lies smooth over the furrows.)
    gTerrainH -= ridged * farm * 0.0022 * smoothstep(0.3, 0.8, snowAmt);
    for (int k = 0; k < 7; k++) gW[k] *= 1.0 - 0.92 * snowAmt;
    gW[7] = max(gW[7], snowAmt * 1.5);
    // Snow lies thinner under woods (the dark canopy shows through) and on steep rock.
    // (Where the trees are drawn it lies white between them; from afar the crowns hide it.)
    // The winter wood from afar: dark firs and grey-brown bare crowns with the snow white between them.
    float dusted = 0.0;
    if (woods > 0.01) {
      // (Close in the snow lies white between the trees; further off fewer trees are drawn, and the
      // ground itself is the wood.)
      float near_ = shown * (1.0 - smoothstep(0.007, 0.022, px));
      vec2 tw = mat2(0.8, -0.6, 0.6, 0.8) * xz;
      // What stands here, by the winter colour of the country's woods: green or bare, or stands of both.
      vec3 kind_ = textureLod(uClime, vec3(cuv0, 7.0), 0.0).rgb;
      float stand_ = vnoise(tw * 0.8 + 11.0) * 0.5 + vnoise(tw * 0.3 + 71.0) * 0.5;
      float firs = smoothstep(0.66, 1.22, kind_.g / max(kind_.r, 0.01) + (stand_ - 0.5) * 0.9);
      float together = smoothstep(0.018, 0.045, px);
#ifdef PLAIN
      float tall = vnoise(tw * 2.1 + 3.0), sunny = 0.0;
#else
      float tall = crown.x, sunny = crown.y;
#endif
      vec3 wood_ = mix(mix(vec3(0.112, 0.080, 0.056), vec3(0.100, 0.088, 0.076), together), mix(vec3(0.023, 0.062, 0.050), vec3(0.038, 0.066, 0.058), together), firs) * (0.55 + 0.7 * tall) * (1.0 + 1.1 * sunny) * (0.75 + 0.5 * stand_);
      diffuseColor.rgb = mix(diffuseColor.rgb, wood_, woods * (1.0 - 0.45 * near_) * snowAmt);
      // (White shows in the gaps and, a little, on the sunny tops.)
      // (From afar they run together: a light powder on a dark wood, more here, less there.)
      float gaps = 1.0 - smoothstep(0.16 - 0.2 * together, 0.36 + 0.2 * together, tall - 0.06 * (1.0 - firs));
      float laden = mix(0.05, 0.12 + 0.14 * smoothstep(0.3, 0.8, 1.0 - stand_), together) + mix(0.6, 0.24 - 0.1 * smoothstep(0.045, 0.08, px), together) * gaps + mix(0.2, 0.1, together) * smoothstep(0.1, 0.4, sunny) * tall;
      dusted = mix(1.0 - laden, 0.52, near_) * woods;
    }
    float cover = 0.96 * mix(1.0, mix(0.22, 1.0, hold), smoothstep(0.1, 0.35, amp)) * (1.0 - dusted);
    // Ploughed ridges show through as thin lines, and round a town it is trodden to slush.
    cover *= 1.0 - farm * (0.08 + 0.07 * ridged) * (1.0 - 0.75 * smoothstep(0.6, 1.0, snowAmt)) - trod * 0.5;
    diffuseColor.rgb = mix(diffuseColor.rgb, SNOW, cover * snowAmt);
    gCragD *= 1.0 - 0.7 * cover * snowAmt;
#if !defined(PLAIN) && !defined(LITE)
    // Open snow: drifts laid by the wind, long ones and small hard ridges on them, the tips of the
    // steppe's grass, and the trodden ways.
    float blown = cover * snowAmt * (1.0 - smoothstep(0.35, 0.8, steep)) * (1.0 - 0.6 * farm) * (1.0 - smoothstep(0.014, 0.034, px));
    if (blown > 0.01) {
      // (Long in the wind, short across it.)
      const mat2 WIND = mat2(0.83, -0.557, 0.557, 0.83);
      vec2 sq = WIND * xz;
      #define DRIFT(q) (roundNoise((q) * vec2(0.85, 3.1) + 5.0) + 0.5 * roundNoise((q) * vec2(0.5, 1.4) + 75.0))
      #define CRUST(q) roundNoise((q) * vec2(2.6, 9.5) + 31.0)
      const float E = 0.05;
      vec2 lean_ = (vec2(DRIFT(sq + vec2(E, 0.0)), DRIFT(sq + vec2(0.0, E))) - DRIFT(sq)) / E * mix(0.036, 0.05, smoothstep(0.008, 0.02, px));
      float hard = smoothstep(0.4, 0.66, roundNoise(xz * 1.1 + 110.0)) * (1.0 - smoothstep(0.008, 0.018, px));
      if (hard > 0.01) lean_ += (vec2(CRUST(sq + vec2(E * 0.4, 0.0)), CRUST(sq + vec2(0.0, E * 0.4))) - CRUST(sq)) / E * 2.5 * 0.035 * hard;
      lean_ = transpose(WIND) * lean_ * blown;
      gReliefN = normalize(gReliefN - vec3(lean_.x, 0.0, lean_.y));
      float tipped = max(grassy, 0.5 * smoothstep(-0.7, -0.1, climb)) * (1.0 - smoothstep(0.009, 0.02, px)) * (1.0 - woods);
      if (tipped > 0.01) {
        vec2 tu = tufts(xz * 15.0, 0.55 * smoothstep(0.4, 0.66, vnoise(xz * 1.2 + 140.0)), px * 15.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.185, 0.105), tu.x * 0.34 * tipped * blown);
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, SNOW * vec3(0.66, 0.68, 0.74), track * 0.75 * blown);
    }
#endif
    gBounce = mix(gBounce, vec3(1.0 + 2.2 * scarp), snowAmt);
  }
  // Photographed ground materials, by the landscape: grass, dry grass, forest floor, fields, rock,
  // sand, stony ground and snow. Each adds its surface's detail (its brightness against its own
  // average, and some of its hue) to the map's colour; two samplings at different sizes and
  // angles hide the repeat. Gone where it would be smaller than a pixel.
#ifndef PLAIN
  if (uGroundOn > 0.0 && px < 0.031 && gLand > 0.01) {
    gW[0] = green * (1.0 - woods) * (1.0 - gW[3]);
    gW[1] = dry * (1.0 - gW[5] - gW[6] * 0.5) + (1.0 - green - dry) * 0.35 * (1.0 - woods);
    gW[2] = woods;
    gW[4] = max(bare * 1.4, mtn * 0.5 * (1.0 - woods)) * (1.0 - peak) * (1.0 - snowAmt);
    gW[5] = max(gW[5], shore * 1.2);
    float wsum = 0.0;
    vec3 detail = vec3(0.0);
    vec2 nsum = vec2(0.0);
    vec2 p1 = vWPos.xz * 1.1, p1x = dFdx(p1), p1y = dFdy(p1);
    vec2 p2 = mat2(0.8, -0.6, 0.6, 0.8) * vWPos.xz * 0.31 + 0.37;
    vec2 pSide = (abs(vWNormal.x) > abs(vWNormal.z) ? vWPos.zy : vWPos.xy) * vec2(1.1, 1.0);
    float sideways = smoothstep(0.8, 0.62, vWNormal.y);
    for (int k = 0; k < 8; k++) {
      float w = gW[k];
      if (w < 0.04) continue;
#ifdef LITE
      if (w < 0.25) continue;
      vec3 a = texture(uGroundA, vec3(p2, float(k))).rgb;
#else
      // (Further off the larger of the two alone.)
      vec3 a = texture(uGroundA, vec3(p2, float(k))).rgb;
      if (px < 0.014) a = mix(textureGrad(uGroundA, vec3(p1, float(k)), p1x, p1y).rgb, a, 0.45 + 0.55 * smoothstep(0.005, 0.014, px));
      // (Seen from above, a photograph would be drawn out into streaks down a steep slope: there it is
      // laid on from the side.)
      if (sideways > 0.01) {
        vec3 b = texture(uGroundA, vec3(pSide, float(k))).rgb;
        if (k == 4) b = mix(b, texture(uGroundA, vec3(pSide.yx * 2.3 + 0.3, 4.0)).rgb, 0.4);
        a = mix(a, b, sideways);
      }
#endif
      vec3 ratio = a / max(uGroundMean[k], vec3(0.02));
      float lr = dot(ratio, vec3(0.3, 0.59, 0.11));
      // Snow keeps only a little of its photograph (its dark marks would repeat).
      vec3 d = mix(vec3(lr), ratio, k == 7 ? 0.0 : 0.55);
      d = mix(vec3(1.0), d, k == 7 ? 0.35 : 1.0);
#ifdef LITE
      vec2 nm = vec2(0.0);
#else
      vec2 nm = (texture(uGroundN, vec3(p2, float(k))).xy * 2.0 - 1.0) * 0.4;
      if (px < 0.02) nm += (textureGrad(uGroundN, vec3(p1, float(k)), p1x, p1y).xy * 2.0 - 1.0) * 0.6 * (1.0 - smoothstep(0.012, 0.02, px));
      if (sideways > 0.01) nm *= 1.0 - sideways;
#endif
      detail += d * w;
      nsum += nm * w;
      wsum += w;
    }
    if (wsum > 0.0) {
      // (Gone before its repeat can show as stripes from afar.)
      float strength = mid * uGroundOn * gLand * (1.0 - smoothstep(0.013, 0.031, px));
      diffuseColor.rgb *= mix(vec3(1.0), clamp(detail / wsum, vec3(0.35), vec3(1.9)), strength);
      gDetailN = nsum / wsum * strength;
    }
  }
#endif
  // Towns lie in a pool of lighter ground where the land is dark (on meadows it would be a pale dot), so that the eye finds them from
  // afar: trodden, mown and open, and it fades out before its edge could be seen.
  // On snow and pale sand it is the other way round: there the trodden ground is darker than the land.
  if (townHere > 0.0 && uPaper < 1.0) {
    float out_ = smoothstep(0.012, 0.032, px) * (1.0 - smoothstep(0.085, 0.14, px)) * gLand;
    float pale = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
    float pool = smoothstep(0.12, ${AT_WALL.toFixed(3)}, townHere) * (1.0 - smoothstep(0.07, 0.15, pale));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.45 + vec3(0.035, 0.03, 0.012), pool * out_);
    if (fromWall < 0.75 + px * 3.0 && out_ > 0.0) {
      float ring_ = fromWall + (vnoise(xz * 1.9 + 23.0) - 0.5) * 0.5 + (n - 0.5) * 0.4;
      float round_ = 1.0 - smoothstep(0.1, 0.3 + px * 3.0, ring_);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.44, 0.365, 0.205), vec3(0.235, 0.18, 0.125), smoothstep(0.26, 0.38, pale)), round_ * 0.66 * out_);
      diffuseColor.rgb *= 1.0 - 0.5 * (1.0 - smoothstep(0.02, 0.13, fromWall)) * out_;
    }
  }
  // Weather (Phase 14a; seasons.ts; the seasons are in the ground's colours): weather fronts, river
  // mist in the cool seasons and heat haze over hot deserts in summer. All before the
  // political tint and the fog of war, which stay as they were.
#ifndef LITE
  if (gLand > 0.0 && uPaper < 1.0) {
    float wsh = uWeatherShow * (1.0 - uPaper) * (1.0 - 0.8 * uPolitical) * gLand;
    if (wsh > 0.0) {
      diffuseColor.rgb = mix(diffuseColor.rgb, underWeather(diffuseColor.rgb, weatherAt(vWPos.xz, latN, dry)), wsh);
      vec4 ws = seasonHere(latN);
      float aLat = abs(latN);
      // River mist: a faint low haze drifting along the rivers in autumn, winter and spring.
      float cool = (ws.z + ws.w + 0.5 * ws.x) * smoothstep(22.0, 34.0, aLat) * mid;
      if (cool > 0.01) {
        if (rv > 0.01) {
          float drift = vnoise(vWPos.xz * 0.9 + vec2(uFxTime * 0.05, uFxTime * 0.015)) * 0.6 + vnoise(vWPos.xz * 2.3 - uFxTime * 0.03) * 0.4;
          // (A breath over the water on low ground, and none over a town: a thick one looked like
          // snow or frost along every river.)
          float mist = smoothstep(0.45, 1.0, rv) * cool * smoothstep(0.4, 0.75, drift) * (1.0 - smoothstep(0.08, 0.16, vWPos.y)) * (1.0 - smoothstep(0.3, 0.7, town_)) * (1.0 - smoothstep(0.025, 0.045, px));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.70), mist * 0.16 * wsh);
        }
      }
      // Heat haze: hot deserts shimmer pale in the summer sun.
      float hot = dry * smoothstep(10.0, 18.0, aLat) * (1.0 - smoothstep(38.0, 46.0, aLat)) * (0.3 + 0.7 * ws.y) * (1.0 - alt) * mid;
      if (hot > 0.01) {
        float sh = vnoise(vWPos.xz * vec2(4.0, 7.0) + vec2(0.0, uFxTime * 0.6)) - vnoise(vWPos.xz * vec2(2.6, 4.4) + vec2(uFxTime * 0.25, 0.0));
        float haze = hot * (0.55 + 0.45 * sh);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.04 + vec3(0.05, 0.042, 0.03), clamp(haze, 0.0, 1.0) * 0.5 * wsh);
      }
    }
  }
#endif
  // The atlas, far out: the land as a hand-painted page (atlas.ts).
  if (uPaper > 0.0) {
    vec2 far_ = (textureLod(uRelief, vec2(vWPos.x / uCols, uv.y), 1.0).rg * 255.0 - 128.0) / 31.75;
    vec2 broad_ = (textureLod(uRelief, vec2(vWPos.x / uCols, uv.y), 3.0).rg * 255.0 - 128.0) / 31.75;
#ifndef PLAIN
    // (The swells of the deserts, which the relief has too flat to be seen.)
    if (desert > 0.01 && uPaper > 0.0) broad_ += vec2(SWELLS(xz + vec2(1.0, 0.0)) - SWELLS(xz - vec2(1.0, 0.0)), SWELLS(xz + vec2(0.0, 1.0)) - SWELLS(xz - vec2(0.0, 1.0))) * 0.028 * desert;
#endif
    vec3 wash = atlasLand(diffuseColor.rgb, vWPos.xz, far_, broad_, woods, max(peak, snowAmt), S, uSunDir);
    diffuseColor.rgb = mix(diffuseColor.rgb, wash, uPaper);
  }
  // Political tint and borders.
  if ((uPolitical > 0.0 || uPoliticalLit > 0.5) && S > 0.0) {
    float margin;
    int other;
    int r = regionSmooth(tc, margin, other);
    // (The realm under the pointer: brightened at the end, over the fog.)
    if (uPoliticalLit > 0.5 && abs(realmNo(r) - uPoliticalLit) < 0.5) {
      gLit = 1.0;
      float inside = other != r && abs(realmNo(other) - uPoliticalLit) > 0.5 ? margin : 1.0;
      gRim = 1.0 - min(smoothstep(px * 2.0, 0.12 + px * 5.0, inside), smoothstep(0.0, 0.1 + px * 1.5, S));
    }
    if (uPolitical > 0.0) {
    vec4 pc = texelFetch(uPalette, ivec2(r, 0), 0);
    // (On the parchment the realms are a watercolour wash.)
    diffuseColor.rgb = tinted(diffuseColor.rgb, pc, uPoliticalCover, uPolitical, uPaper);
    // Phase 12b: the realm's pattern (colour-blind mode), in a darker shade of its colour, or a
    // lighter one for dark colours.
    float pat = texelFetch(uPalette, ivec2(r, 1), 0).r * 255.0;
    if (pat < 254.5 && pc.a > 0.0) {
      float m = realmPattern(int(pat + 0.5), vWPos.xz / uPatternTiles);
      float luma = dot(pc.rgb, vec3(0.299, 0.587, 0.114));
      vec3 ink = luma < 0.35 ? mix(pc.rgb, vec3(1.0), 0.55) : pc.rgb * 0.35;
      diffuseColor.rgb = mix(diffuseColor.rgb, ink, m * 0.7 * uPolitical);
    }
    // (Realm frontiers are drawn as smooth ribbons, borders.ts; only provinces are lined here.)
    if (other != r) {
      vec4 po = texelFetch(uPalette, ivec2(other, 0), 0);
      if (!any(notEqual(pc.rgb, po.rgb)))
        diffuseColor.rgb *= 1.0 - 0.3 * uPolitical * (1.0 - smoothstep(0.05, 0.1 + px * 2.0, margin));
    }
    }
  }
  // Cloud shadows drift over the land (the cloud above this point, along the sun's ray).
  if (uCloudShade * (1.0 - uPaper) > 0.0) {
    vec2 cp = vWPos.xz + uSunDir.xz / max(0.2, uSunDir.y) * (${CLOUD_HEIGHT.toFixed(2)} - vWPos.y);
    diffuseColor.rgb *= 1.0 - 0.32 * cloudCover(cp) * uCloudShade * (1.0 - uPaper);
  }
  // Fog of war: what the realm cannot see is muted, cooler and a little darker, like land seen
  // through haze; the relief and the land's own colours still show.
  if (uFogOn > 0.0) {
    // The fog texture: 1 in sight, about 0.4 known but out of sight, 0 never known (Phase 17c-3).
    float vis = texture(uFog, uv).r;
    float g = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    float mist = 0.9 + 0.2 * vnoise(vWPos.xz * 0.35 + 7.0);
    vec3 veiled = mix(diffuseColor.rgb, vec3(g), 0.6 - 0.35 * uPolitical) * vec3(0.74, 0.77, 0.84) * mist + vec3(0.025, 0.03, 0.045);
    // On the parchment: unseen lands are simply older, darker paper.
    veiled = mix(veiled, mix(diffuseColor.rgb, vec3(g), 0.5 - 0.3 * uPolitical) * vec3(0.8, 0.74, 0.64), uPaper);
    diffuseColor.rgb = mix(veiled, diffuseColor.rgb, smoothstep(0.45, 0.95, vis));
  }
  // The realm under the pointer: a little brighter, with a light rim inside its frontier. (Close to
  // a town it fades out: there the land of one realm fills the whole view.)
  if (gLit > 0.0) {
    float far = smoothstep(0.008, 0.025, px);
    float lift = gLit * far * mix(0.55, 0.75, uPolitical);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.3 + vec3(0.035, 0.032, 0.022), lift);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.93, 0.7), gRim * far * mix(0.4, 0.55, uPolitical));
  }
}`,
      );
  };
  return { material, uniforms };
}

/**
 * From this far off the finest mesh begins to settle into the shape of the next one, and has it by the
 * second distance, where the two change places: corner by corner, so that a range never changes all at
 * once. (`aFar`: the height of the coarser mesh at a corner, and 1; other meshes have neither.)
 */
export const SETTLE: readonly [number, number] = [15, 34];
const SETTLE_GLSL = /* glsl */ `
uniform vec3 uEye;
attribute vec2 aFar;
`;
const SETTLED = /* glsl */ `
#include <begin_vertex>
if (aFar.y > 0.5) transformed.y = mix(transformed.y, aFar.x, smoothstep(${SETTLE[0].toFixed(1)}, ${SETTLE[1].toFixed(1)}, distance((modelMatrix * vec4(transformed, 1.0)).xyz, uEye)));
`;
/** The ground in the shadow picture: the same shape as in the map's own. */
export function groundDepth(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (shader) => {
    shader.uniforms['uEye'] = treeEye;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>${SETTLE_GLSL}`)
      .replace('#include <begin_vertex>', SETTLED);
  };
  m.customProgramCacheKey = () => 'ground-depth';
  return m;
}

/** Samples per corner of the mesh close in, in the mountains: a corner on each of the real relief. */
export const CLOSE = 0.25;
/** The same of the next coarser mesh. */
export const NEAR_STEP = 0.5;
/** How far the curtain at a chunk's rim hangs down. */
const SKIRT = 0.6;
/** Whether a chunk is mountainous enough to be worth that. */
export function ruggedChunk(f: HeightField, cx: number, cy: number): boolean {
  const fine = f.form?.fine;
  if (!fine) return false;
  let n = 0;
  for (let j = 2; j < CHUNK; j += 4)
    for (let i = 2; i < CHUNK; i += 4)
      if (cy * CHUNK + j < fine.rows && fineThere(fine, cx * CHUNK + i, cy * CHUNK + j)) n++;
  return n >= 6;
}

/** The triangles of a mesh of nx by nz corners with its skirts, and the corners round its rim. */
const nets = new Map<string, { index: THREE.BufferAttribute; ring: Uint32Array }>();
function netOf(nx: number, nz: number): { index: THREE.BufferAttribute; ring: Uint32Array } {
  const key = `${nx} ${nz}`;
  const was = nets.get(key);
  if (was) return was;
  const rim: number[] = [];
  for (let i = 0; i < nx; i++) rim.push(i);
  for (let j = 1; j < nz; j++) rim.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0; i--) rim.push((nz - 1) * nx + i);
  for (let j = nz - 2; j >= 0; j--) rim.push(j * nx);
  const ring = Uint32Array.from(rim);
  const base = nx * nz;
  const n = ((nx - 1) * (nz - 1) * 2 + ring.length * 4) * 3;
  const idx = base + ring.length > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  let at = 0;
  const face = (a: number, b: number, c: number) => {
    idx[at++] = a;
    idx[at++] = b;
    idx[at++] = c;
  };
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      face(a, a + nx, a + 1);
      face(a + 1, a + nx, a + nx + 1);
    }
  for (let r = 0; r < ring.length; r++) {
    const a = ring[r]!;
    const b = ring[(r + 1) % ring.length]!;
    const a2 = base + r;
    const b2 = base + ((r + 1) % ring.length);
    face(a, a2, b);
    face(b, a2, b2);
    face(a, b, a2);
    face(b, b2, a2);
  }
  const net = { index: new THREE.BufferAttribute(idx, 1), ring };
  nets.set(key, net);
  return net;
}

/**
 * Builds one chunk's geometry at a level of detail (step = samples per vertex; below 1 the
 * heights between samples follow smooth curves, so coasts and ridges are rounded, not angular), in
 * steps between which the map can draw a picture.
 */
export function* chunkSteps(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  step: number,
): Generator<void, THREE.BufferGeometry> {
  const per = f.per;
  // (Close in every corner lies on a sample of the real relief: an eighth of a sample back, and one
  // row more than the chunk needs, so that no gap is left to the next.)
  const close = step === CLOSE;
  const sx0 = cx * CHUNK * per - (close ? 0.125 : 0);
  const sy0 = cy * CHUNK * per - (close ? 0.125 : 0);
  const span = Math.min(CHUNK, map.rows - cy * CHUNK) * per;
  const nx = Math.round((CHUNK * per) / step) + (close ? 2 : 1);
  const nz = Math.round(span / step) + (close ? 2 : 1);
  // The far level leaves the ridges to the light: its vertices are too few to follow them.
  const at = (fx: number, fy: number): number =>
    f.form
      ? landHeight(f.form, (fx + 0.5) / per, (fy + 0.5) / per, step < 2)
      : heightAt(f, (fx + 0.5) / per, (fy + 0.5) / per);
  // Heights on a grid one vertex wider on every side, so the normals can be taken from the grid
  // itself (one smooth height per vertex instead of five).
  const gx = nx + 2;
  const gz = nz + 2;
  const grid = new Float32Array(gx * gz);
  for (let j = 0; j < gz; j++) {
    const fy = Math.min(f.h - 1, Math.max(close ? -1 : 0, sy0 + (j - 1) * step));
    for (let i = 0; i < gx; i++) grid[j * gx + i] = at(sx0 + (i - 1) * step, fy);
    if (j % 16 === 15) yield;
  }
  const { index, ring } = netOf(nx, nz);
  const base = nx * nz;
  const P = new Float32Array((base + ring.length) * 3);
  const N = new Float32Array((base + ring.length) * 3);
  const run = 2 * step;
  for (let j = 0; j < nz; j++) {
    const fy = Math.min(f.h - 1, sy0 + j * step);
    for (let i = 0; i < nx; i++) {
      const g = (j + 1) * gx + i + 1;
      const k = (j * nx + i) * 3;
      P[k] = (sx0 + i * step + 0.5) / per;
      P[k + 1] = grid[g]!;
      P[k + 2] = (fy + 0.5) / per;
      // Normals from the height grid (central differences), so neighbouring chunks match exactly.
      const dx = ((grid[g + 1]! - grid[g - 1]!) / run) * per;
      const dz = ((grid[g + gx]! - grid[g - gx]!) / run) * per;
      const len = Math.hypot(dx, 1, dz);
      N[k] = -dx / len;
      N[k + 1] = 1 / len;
      N[k + 2] = -dz / len;
    }
  }
  // The next coarser mesh at each corner (its triangles as netOf lays them), to settle into.
  let far: Float32Array | null = null;
  if (close) {
    const S = NEAR_STEP;
    const fx0 = cx * CHUNK * per - S;
    const fz0 = cy * CHUNK * per - S;
    const w = Math.round((CHUNK * per) / S) + 4;
    const h = Math.round(span / S) + 4;
    const low = new Float32Array(w * h);
    for (let j = 0; j < h; j++) {
      const fy = Math.min(f.h - 1, Math.max(0, fz0 + j * S));
      for (let i = 0; i < w; i++) low[j * w + i] = at(fx0 + i * S, fy);
      if (j % 16 === 15) yield;
    }
    far = new Float32Array((base + ring.length) * 2);
    for (let j = 0; j < nz; j++)
      for (let i = 0; i < nx; i++) {
        const u = (sx0 + i * step - fx0) / S;
        const v = (Math.min(f.h - 1, sy0 + j * step) - fz0) / S;
        const [a, b] = [Math.floor(u), Math.floor(v)];
        const [s, t] = [u - a, v - b];
        const g = (p: number, q: number) => low[(b + q) * w + a + p]!;
        const k = (j * nx + i) * 2;
        far[k] =
          s + t < 1
            ? g(0, 0) * (1 - s - t) + g(1, 0) * s + g(0, 1) * t
            : g(1, 1) * (s + t - 1) + g(1, 0) * (1 - t) + g(0, 1) * (1 - s);
        far[k + 1] = 1;
      }
  }
  // Skirts: a curtain hanging under each edge hides cracks between chunks of different detail.
  ring.forEach((v, r) => {
    const k = (base + r) * 3;
    P[k] = P[v * 3]!;
    P[k + 1] = P[v * 3 + 1]! - SKIRT;
    if (far) {
      far[(base + r) * 2] = far[v * 2]! - SKIRT;
      far[(base + r) * 2 + 1] = 1;
    }
    P[k + 2] = P[v * 3 + 2]!;
    N.set(N.subarray(v * 3, v * 3 + 3), k);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (far) g.setAttribute('aFar', new THREE.BufferAttribute(far, 2));
  // (The triangles are the same for every chunk, and lie on the graphics chip once.)
  g.setIndex(index);
  g.computeBoundingSphere();
  return g;
}

/** The same in one piece. */
export const buildChunkGeometry = (...a: Parameters<typeof chunkSteps>): THREE.BufferGeometry =>
  atOnce(chunkSteps(...a));
