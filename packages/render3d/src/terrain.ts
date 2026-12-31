/**
 * 3D terrain (Phase 10): the world in chunks of CHUNK × CHUNK tiles, each a height-field mesh at
 * two levels of detail. Colours come from the tile climate (vertex colours) and are refined in
 * the shader: fine detail, rock on steep slopes, snow on high peaks and in winter, the political
 * tint with borders, and the fog of war.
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
import { boxBlur, heightAt, type HeightField } from './heights.ts';
import { colorCache } from './groundColour.ts';
import { landHeight } from './landform.ts';
import { MOUNT_GLSL, SHORE_GLSL, type LandTextures } from './shore.ts';
import { placeholderGround } from './groundTextures.ts';
import { CLOUD_GLSL, CLOUD_HEIGHT, cloudShade, cloudTime, paperMix } from './clouds.ts';
import { fxTime, SEASON_GLSL, seasonW, weatherShow, weatherTime } from './seasons.ts';

export const CHUNK = 32;

/** Natural ground colours by terrain (original palette, Phase 10). */
const GROUND: Record<string, [number, number, number]> = {
  plains: [136, 148, 92],
  grassland: [98, 132, 72],
  steppe: [158, 154, 98],
  desert: [214, 190, 148],
  forest: [60, 90, 50],
  jungle: [42, 84, 44],
  hills: [128, 134, 88],
  mountains: [122, 118, 92],
  high_mountains: [134, 126, 108],
  marsh: [76, 100, 74],
  tundra: [140, 142, 126],
  ice: [236, 240, 246],
  deep_ocean: [40, 52, 64],
  shallow_sea: [96, 110, 104],
  coastal_water: [150, 150, 118],
  lake: [90, 104, 92],
};

export interface TerrainOverlays {
  /** Region index per tile (R = low byte, G = high byte). */
  region: THREE.DataTexture;
  /** Owner colour per region index (alpha = tint strength), width = power of two ≥ regions. */
  palette: THREE.DataTexture;
  /** Visibility per tile (255 = in sight). */
  fog: THREE.DataTexture;
  /** Snow tier per tile (255 = never). */
  snow: THREE.DataTexture;
  /** Owner request (6 December 2026): what the realm knows, softened (`knownField`; filtered). */
  known: THREE.DataTexture;
  /** One drawing at most per grid cell over never-known ground (`beastGrid`). */
  beastGrid: THREE.DataTexture;
  /** The sheet of old-chart drawings (`beastAtlas`). */
  beastAtlas: THREE.Texture;
}

export function makeOverlays(map: MapInput): TerrainOverlays {
  const n = map.cols * map.rows;
  const reg = new Uint8Array(n * 2);
  let maxRegion = 0;
  for (let i = 0; i < n; i++) {
    const r = map.region[i]!;
    reg[i * 2] = r & 255;
    reg[i * 2 + 1] = r >> 8;
    if (r > maxRegion) maxRegion = r;
  }
  const region = new THREE.DataTexture(
    reg,
    map.cols,
    map.rows,
    THREE.RGFormat,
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
  const snowBytes = new Uint8Array(n);
  for (let i = 0; i < n; i++)
    snowBytes[i] = map.snowTier[i] === map.noSnow ? 255 : map.snowTier[i]!;
  const snow = new THREE.DataTexture(snowBytes, map.cols, map.rows, THREE.RedFormat);
  snow.magFilter = snow.minFilter = THREE.NearestFilter;
  snow.needsUpdate = true;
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
    snow,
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
}

let noiseTex: THREE.DataTexture | null = null;
/** A 256 × 256 tiling value-noise texture (fixed hash, so the ground looks the same every time). */
function noiseTexture(): THREE.DataTexture {
  if (noiseTex) return noiseTex;
  const N = 256;
  const d = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    let h = Math.imul(i ^ 0x27d4eb2d, 0x85ebca6b);
    h ^= h >>> 15;
    h = Math.imul(h, 0xc2b2ae35);
    d[i] = (h ^ (h >>> 13)) & 255;
  }
  noiseTex = new THREE.DataTexture(d, N, N, THREE.RedFormat);
  noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
  noiseTex.magFilter = THREE.LinearFilter;
  noiseTex.minFilter = THREE.LinearMipmapLinearFilter;
  noiseTex.generateMipmaps = true;
  noiseTex.needsUpdate = true;
  return noiseTex;
}

export function makeTerrainMaterial(
  map: MapInput,
  o: TerrainOverlays,
  relief: THREE.Texture,
  land: LandTextures,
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
    uSnow: { value: o.snow },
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
  };
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.93,
    metalness: 0,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;',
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
uniform sampler2D uRegion, uPalette, uFog, uSnow, uNoise, uRelief;
// Relief at this point (set in the colour step, used for the light): world normal, occlusion,
// and true slope (0 flat … 1 cliff).
vec3 gReliefN = vec3(0.0, 1.0, 0.0);
float gAO = 1.0;
float gSlope = 0.0;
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
// Phase 12b: realm patterns for colour-blind mode, numbered as packages/render/src/patterns.ts.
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
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// Value noise from a small tiling texture (one filtered fetch; mipmaps calm it far away).
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SHORE_GLSL}
${MOUNT_GLSL}
${unchartedGlsl(true)}
uniform float uCloudTime, uCloudShade, uPaper;
uniform vec3 uSunDir;
${CLOUD_GLSL}
${SEASON_GLSL}
float fbm(vec2 p) {
  return vnoise(p) * 0.5 + vnoise(p * 2.03 + 17.0) * 0.3 + vnoise(p * 4.01 + 41.0) * 0.2;
}
// Dry, sandy ground (desert and dry steppe colours) from the base colour.
// (Red above green: yellow and brown ground. Olive grassland, where green leads, is not dry.)
float dryness(vec3 c) { return smoothstep(-0.01, 0.06, c.r - c.g) * smoothstep(0.02, 0.12, c.r - c.b) * smoothstep(0.25, 0.45, c.r + c.g); }
float gTerrainH = 0.0;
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
  // On the parchment atlas the relief is drawn in ink, not lit: the light falls evenly.
  if (uPaper > 0.0) normal = normalize(mix(normal, normalize(mat3(viewMatrix) * uSunDir), uPaper));
}
{
  // Bump the lighting normal with the fine relief (Mikkelsen's surface-gradient method).
  vec3 sx = dFdx(-vViewPosition);
  vec3 sy = dFdy(-vViewPosition);
  vec2 dh = vec2(dFdx(gTerrainH), dFdy(gTerrainH));
  vec3 r1 = cross(sy, normal);
  vec3 r2 = cross(normal, sx);
  float det = dot(sx, r1);
  vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
  normal = normalize(abs(det) * normal - grad);
}`,
      )
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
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
  vec4 md = mountDetail(vWPos.xz);
  float open_ = smoothstep(0.1, 0.6, S) * (1.0 - smoothstep(0.05 + 0.67 * min(1.0, amp * 1.4), 0.75 + 0.2 * min(1.0, amp * 1.4), rv));
  amp *= open_;
  vec2 rs = (rel.rg * 255.0 - 128.0) / 31.75 + md.xy * amp * 2.3;
  gReliefN = normalize(vec3(-rs.x, 1.0, -rs.y));
  gSlope = clamp(length(rs) / 2.6 / 1.6, 0.0, 1.0);
  gAO = rel.b * (1.0 - 0.45 * smoothstep(0.35, 1.0, md.w) * smoothstep(0.05, 0.5, amp)) * (1.0 + 0.22 * smoothstep(0.1, 0.5, md.z) * min(amp, 1.0));
  gLand = smoothstep(-0.03, 0.05, S);
  // Fine ground detail: soft patches and grain.
  // Detail fades out where it would be smaller than a pixel (no shimmer or stripes far away).
#ifdef LITE
  // The Low graphics level: the same land without its smallest detail.
  float fine = 0.0;
#else
  float fine = 1.0 - smoothstep(0.02, 0.06, px);
#endif
  float mid = 1.0 - smoothstep(0.08, 0.25, px);
  float n = vnoise(vWPos.xz * 2.3) * 0.6 + 0.3 * mix(0.5, vnoise(vWPos.xz * 9.0), mid) + 0.1 * (fine > 0.0 ? mix(0.5, vnoise(vWPos.xz * 31.0), fine) : 0.5);
  diffuseColor.rgb *= 0.86 + 0.28 * n;
  // Along the rivers of dry lands the ground is watered: a green strip (Nile, Tigris, Indus).
  float watered = smoothstep(0.1, 0.5, rv + (n - 0.5) * 0.35) * dryness(diffuseColor.rgb) * gLand;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.095, 0.16, 0.045) * (0.8 + 0.4 * n), watered * 0.85);
  // The floors of mountain valleys carry thin grass, not bare rock.
  float stony = smoothstep(0.42, 0.55, diffuseColor.b / max(0.001, diffuseColor.r));
  float vale = stony * (1.0 - smoothstep(0.12, 0.4, gSlope)) * (1.0 - dryness(diffuseColor.rgb)) * gLand;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.2, 0.085) * (0.75 + 0.5 * n), vale * 0.6);
  vec3 base0 = diffuseColor.rgb;
  float dry = dryness(base0);
  float green = smoothstep(0.0, 0.06, base0.g - base0.r) * (1.0 - dry);
  float flat0 = smoothstep(0.75, 0.92, vWNormal.y);
  // (Speed: each kind of detail is worked out only where it shows: close-in grass only close in,
  // dunes only on dry ground, gullies only on mountains.)
  // Green lands: meadows in two greens, sunlit and shaded hollows, and larger patches.
  float meadow = 0.5;
  float tuft = 0.5;
  if (green > 0.01) {
    meadow = fbm(vWPos.xz * 4.0);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.08, 0.92), green * smoothstep(0.55, 0.8, meadow) * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.82, 0.92, 0.86), green * (1.0 - smoothstep(0.2, 0.45, meadow)) * 0.5);
    float patchy = vnoise(vWPos.xz * 0.9 + 5.0) * 0.65 + vnoise(vWPos.xz * 1.9 + 21.0) * 0.35;
    diffuseColor.rgb *= mix(vec3(1.0), mix(vec3(0.8, 0.93, 0.76), vec3(1.1, 1.04, 0.88), smoothstep(0.3, 0.7, patchy)), green * mid * 0.6);
  }
  // Close in: the ground's own texture. Tufts of grass in several greens, bare soil and worn
  // patches; only where it is larger than a pixel (no shimmer far away).
  if (fine > 0.01) {
    tuft = vnoise(vWPos.xz * 38.0) * 0.6 + vnoise(vWPos.xz * 83.0 + 5.0) * 0.4;
    float soil = smoothstep(0.62, 0.78, vnoise(vWPos.xz * 9.0 + 3.0) * 0.6 + vnoise(vWPos.xz * 19.0) * 0.4) * (1.0 - dry * 0.5);
    vec3 grassVar = mix(vec3(0.74, 0.86, 0.68), vec3(1.16, 1.1, 0.84), tuft);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * grassVar, green * fine * 0.9);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.29, 0.2) * (0.8 + 0.4 * tuft), soil * fine * 0.45 * (green + dry * 0.4));
  }
  // Woodland seen from above: a carpet of crowns, lit on top and dark in the gaps between them
  // (the single trees drawn close in stand on it). Forest ground is the dark green of the
  // forest and jungle terrain colours.
  float lumF = dot(base0, vec3(0.3, 0.59, 0.11));
  float woods = smoothstep(0.1, 0.075, lumF) * smoothstep(0.0, 0.03, base0.g - base0.r) * gLand;
  float canopy = 0.0;
  if (woods > 0.01 && mid > 0.01) {
    vec2 cp = vWPos.xz * 7.0;
    float crowns = vnoise(cp) * 0.6 + vnoise(cp * 2.3 + 7.0) * 0.4;
    canopy = smoothstep(0.35, 0.75, crowns);
    float clearing = smoothstep(0.7, 0.8, vnoise(vWPos.xz * 0.8 + 41.0));
    vec3 crownCol = diffuseColor.rgb * mix(vec3(0.55, 0.62, 0.55), vec3(1.25, 1.22, 1.05), canopy);
    diffuseColor.rgb = mix(diffuseColor.rgb, crownCol, woods * mid * (1.0 - clearing));
    canopy *= woods * mid * (1.0 - clearing);
  }
  // Lowland farmland: a faint patchwork of fields on flat green and dry-grass plains.
  float lowland = flat0 * (1.0 - smoothstep(0.35, 0.6, vWPos.y)) * (1.0 - smoothstep(0.08, 0.25, amp)) * gLand * mid * (1.0 - dry * 0.7);
#ifdef LITE
  lowland = 0.0;
#endif
  if (lowland > 0.01) {
    vec2 cell = floor(vWPos.xz * vec2(5.0, 7.0) + vec2(vnoise(vWPos.xz * 0.7) * 3.0, 0.0));
    float pick = h21(cell);
    float farm = lowland * smoothstep(0.45, 0.7, vnoise(vWPos.xz * 0.35 + 9.0));
    gW[3] = farm;
    vec3 crop = pick < 0.33 ? vec3(1.18, 1.08, 0.7) : pick < 0.66 ? vec3(0.86, 1.02, 0.8) : vec3(1.05, 0.92, 0.78);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * crop, farm * 0.55);
  }
  // Sand dunes in the deserts: seas of sand alternate with flat gravel plains.
  float dune = 0.0;
  float dunes = 0.0;
  if (dry > 0.01 && mid > 0.01) {
    float warp = fbm(vWPos.xz * 0.6) * 4.0 + vnoise(vWPos.xz * 2.7) * 0.8;
    // (Fixed direction and spacing: scaling the absolute position by a varying factor would
    // shimmer into rings.)
    dune = 0.5 + 0.5 * sin(dot(vWPos.xz, vec2(0.8, 2.6)) * 3.2 + warp * 3.0);
    dune = pow(dune, 2.5);
    float erg = smoothstep(0.42, 0.62, fbm(vWPos.xz * 0.22 + 3.0));
    gW[5] = dry * erg * flat0;
    gW[6] = dry * (1.0 - erg);
    dunes = dry * flat0 * smoothstep(0.55, 0.75, base0.r + base0.g * 0.5) * mid * erg;
    diffuseColor.rgb *= 1.0 + (dune - 0.3) * 0.16 * dunes;
    // Gravel plains between the dune seas: darker, speckled.
    diffuseColor.rgb *= 1.0 - dry * (1.0 - erg) * 0.08 * (0.6 + 0.8 * vnoise(vWPos.xz * 14.0)) * mid;
  }
  // Beaches and pale shallows along the coast; dark wet sand at the waterline.
  // (Land never sits below LAND_MIN, 0.025, so only the slope down to the sea is beach.)
  float shore = 1.0 - smoothstep(0.05, 0.2, S + (n - 0.5) * 0.16);
  float latDeg = abs(tc.y - uEquatorRow) / 4.0;
  vec3 sand = mix(vec3(0.78, 0.68, 0.48), vec3(0.5, 0.49, 0.46), smoothstep(52.0, 60.0, latDeg)) * (0.92 + 0.16 * n);
  diffuseColor.rgb = mix(diffuseColor.rgb, sand, shore * 0.7 * (1.0 - smoothstep(0.6, 0.9, slope0())));
  diffuseColor.rgb *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.06, S));
  // Under the water: sand, then darker with depth.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.2, 0.17), smoothstep(0.0, 0.5, -S));
  // Damp, silty banks beside a river.
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.165, 0.1) * (0.8 + 0.4 * n), smoothstep(0.8, 0.98, rv) * 0.55 * mid * gLand);
  // Highlands turn browner and sparser, then to bare stony ground.
  float alt = smoothstep(0.6, 1.5, vWPos.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, 0.95, 0.85), alt * 0.5);
  // Mountains: ridged, gullied rock that catches the light (crags, scree, ridgelines).
  float mtn = smoothstep(0.3, 0.85, amp);
  // Ridges stand bare, ravines gather soil and shade.
  float crag = mtn * smoothstep(0.0, 0.45, md.z) * (0.55 + 0.45 * vnoise(vWPos.xz * 17.0));
  // Relief for the light: bumps, crags and dune ridges.
  float bumps = mid > 0.01 ? fbm(vWPos.xz * 6.0) * (0.6 + 0.8 * slope0()) * 0.014 : 0.0;
  if (fine > 0.01) bumps += (vnoise(vWPos.xz * 22.0) * 0.6 + vnoise(vWPos.xz * 45.0) * 0.4) * 0.004 * fine;
  gTerrainH = bumps * mid
    + mtn * mid * (vnoise(vWPos.xz * 13.0) * 0.6 + vnoise(vWPos.xz * 29.0) * 0.4) * 0.022
    + tuft * 0.0025 * fine
    + canopy * 0.02
    + dune * dunes * 0.01;
  // Richer ground colour (the light and haze wash it out otherwise).
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = max(vec3(0.0), mix(vec3(lum), diffuseColor.rgb, 1.0));
  // Rock on steep slopes, snow on high peaks.
  float slope = gSlope;
  // (Grey limestone and granite in the north, warm sandstone in dry lands.)
  vec3 rock = mix(mix(vec3(0.24, 0.225, 0.2), vec3(0.4, 0.375, 0.335), smoothstep(-0.1, 0.45, md.z)), vec3(0.45, 0.32, 0.2), dry * 0.6) * (0.8 + 0.4 * n);
  float treeline = mix(1.25, 0.35, smoothstep(30.0, 66.0, latDeg));
  float bare = max(smoothstep(0.4, 0.72, slope + (n - 0.5) * 0.25), crag * 0.7) * smoothstep(0.12, 0.45, amp);
  bare = max(bare, mtn * smoothstep(treeline, treeline + 0.35, vWPos.y + (n - 0.5) * 0.3) * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, rock, bare * gLand);
  // Valleys and the feet of slopes lie in their own shade; ridges catch more light.
  diffuseColor.rgb *= mix(1.0, gAO, 0.85 * gLand);
  // Permanent snow only on the highest ground (above about 5,500 m; the Tibetan and Andean high
  // plains stay bare in summer), thickest on ridges.
  float snowline = mix(1.95, 0.62, smoothstep(28.0, 66.0, latDeg));
  float peak = smoothstep(snowline, snowline + 0.2, vWPos.y + (n - 0.5) * 0.25 + md.z * 0.15) * smoothstep(0.3, 0.6, amp);
  gW[7] = peak * 1.5;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.95, 0.98), peak * (1.0 - 0.75 * smoothstep(0.62, 0.95, slope)));
  // Seasonal snow (the simulation's climate rule, by hemisphere; seasons.ts), blending in and out.
  float snowAmt = S > 0.0 ? seasonalSnow(tc, vWPos.xz) : 0.0;
  if (snowAmt > 0.0) {
    gW[7] = max(gW[7], snowAmt * 1.5);
    // Snow lies thinner under woods (the dark canopy shows through) and on steep rock.
    float cover = (0.82 - 0.25 * smoothstep(0.4, 0.7, slope)) * (1.0 - 0.5 * woods * (0.6 + 0.4 * canopy));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 1.0), cover * snowAmt);
  }
  // Photographed ground materials, by the landscape: grass, dry grass, forest floor, fields, rock,
  // sand, stony ground and snow. Each adds its surface's detail (its brightness against its own
  // average, and some of its hue) to the map's colour; two samplings at different sizes and
  // angles hide the repeat. Gone where it would be smaller than a pixel.
  if (uGroundOn > 0.0 && mid > 0.01 && gLand > 0.01) {
    gW[0] = green * (1.0 - woods) * (1.0 - gW[3]);
    gW[1] = dry * (1.0 - gW[5] - gW[6] * 0.5) + (1.0 - green - dry) * 0.35 * (1.0 - woods);
    gW[2] = woods;
    gW[4] = max(bare * 1.4, mtn * 0.6);
    gW[5] = max(gW[5], shore * 1.2);
    float wsum = 0.0;
    vec3 detail = vec3(0.0);
    vec2 nsum = vec2(0.0);
    vec2 p1 = vWPos.xz * 1.1;
    vec2 p2 = mat2(0.8, -0.6, 0.6, 0.8) * vWPos.xz * 0.31 + 0.37;
    for (int k = 0; k < 8; k++) {
      float w = gW[k];
      if (w < 0.04) continue;
#ifdef LITE
      if (w < 0.25) continue;
      vec3 a = texture(uGroundA, vec3(p1, float(k))).rgb;
#else
      vec3 a = mix(texture(uGroundA, vec3(p1, float(k))).rgb, texture(uGroundA, vec3(p2, float(k))).rgb, 0.45);
#endif
      vec3 ratio = a / max(uGroundMean[k], vec3(0.02));
      float lr = dot(ratio, vec3(0.3, 0.59, 0.11));
      // Snow keeps only a little of its photograph (its dark marks would repeat).
      vec3 d = mix(vec3(lr), ratio, k == 7 ? 0.0 : 0.55);
      d = mix(vec3(1.0), d, k == 7 ? 0.35 : 1.0);
#ifdef LITE
      vec2 nm = vec2(0.0);
#else
      vec2 nm = (texture(uGroundN, vec3(p1, float(k))).xy * 2.0 - 1.0) * 0.6
              + (texture(uGroundN, vec3(p2, float(k))).xy * 2.0 - 1.0) * 0.4;
#endif
      detail += d * w;
      nsum += nm * w;
      wsum += w;
    }
    if (wsum > 0.0) {
      float strength = mid * uGroundOn * gLand;
      diffuseColor.rgb *= mix(vec3(1.0), clamp(detail / wsum, vec3(0.35), vec3(1.9)), strength);
      gDetailN = nsum / wsum * strength;
    }
  }
  // Seasons and weather (Phase 14a; seasons.ts): the seasonal colour grade, then weather fronts,
  // river mist in the cool seasons and heat haze over hot deserts in summer. All before the
  // political tint and the fog of war, which stay as they were.
  float latN = (uEquatorRow - tc.y) / 4.0;
  if (gLand > 0.0 && uPaper < 1.0) {
    float veg = clamp(max(green, woods) * (1.0 - bare), 0.0, 1.0);
    vec3 graded = seasonGrade(diffuseColor.rgb, latN, veg, 0.0, 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, graded, gLand * (1.0 - 0.7 * snowAmt) * (1.0 - uPaper));
    float wsh = uWeatherShow * (1.0 - uPaper) * (1.0 - 0.8 * uPolitical) * gLand;
#ifdef LITE
    wsh = 0.0;
#endif
    if (wsh > 0.0) {
      diffuseColor.rgb = mix(diffuseColor.rgb, underWeather(diffuseColor.rgb, weatherAt(vWPos.xz, latN, dry)), wsh);
      vec4 ws = seasonHere(latN);
      float aLat = abs(latN);
      // River mist: a faint low haze drifting along the rivers in autumn, winter and spring.
      float cool = (ws.z + ws.w + 0.5 * ws.x) * smoothstep(22.0, 34.0, aLat) * mid;
      if (cool > 0.01) {
        if (rv > 0.01) {
          float drift = vnoise(vWPos.xz * 0.9 + vec2(uFxTime * 0.05, uFxTime * 0.015)) * 0.6 + vnoise(vWPos.xz * 2.3 - uFxTime * 0.03) * 0.4;
          float mist = rv * cool * smoothstep(0.3, 0.7, drift) * (1.0 - smoothstep(0.35, 0.9, vWPos.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.87, 0.9), mist * 0.45 * wsh);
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
  // The parchment atlas, far out: the land as a hand-drawn map. Paper with a faint wash of the
  // land's own colour, relief shaded in sepia ink, hatched mountains, and inked coasts.
  if (uPaper > 0.0) {
    float grain = vnoise(vWPos.xz * 1.7) * 0.6 + vnoise(vWPos.xz * 7.0) * 0.4;
    float blot = vnoise(vWPos.xz * 0.06 + 3.0);
    vec3 parchment = vec3(0.80, 0.70, 0.50) * (0.9 + 0.12 * grain) * (0.92 + 0.12 * blot);
    vec3 wash = mix(parchment, diffuseColor.rgb, 0.3);
    // Hill shading in ink: slopes away from the light darken.
    float lit = dot(gReliefN, normalize(vec3(-0.6, 0.7, -0.4)));
    float shadeInk = smoothstep(0.95, 0.55, lit) * gLand;
    wash *= 1.0 - 0.42 * shadeInk;
    // Mountains hatched with short strokes across the slope.
    vec2 hp = vWPos.xz * 5.5;
    float hatch = smoothstep(0.55, 0.95, sin(hp.x * 1.6 + hp.y * 2.4 + vnoise(hp * 0.3) * 4.0) * 0.5 + 0.5);
    wash = mix(wash, vec3(0.36, 0.26, 0.16), hatch * smoothstep(0.25, 0.8, amp) * 0.4 * gLand);
    // Coast: an inked line where land meets sea.
    float coastInk = 1.0 - smoothstep(0.0, 0.3, abs(S));
    wash = mix(wash, vec3(0.25, 0.18, 0.11), coastInk * 0.8);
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
    diffuseColor.rgb = mix(diffuseColor.rgb, pc.rgb, pc.a * (uPoliticalCover - 0.1 * uPaper) * uPolitical);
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

const HIGH = new Set(['hills', 'mountains', 'high_mountains']);
const aridCache = new WeakMap<HeightField, Float32Array>();
/** How desert-like the country round each relief sample is (0–1), from the tiles within about 4. */
export function aridity(map: MapInput, f: HeightField): Float32Array {
  return aridCache.get(f) ?? atOnce(ariditySteps(map, f));
}
function* ariditySteps(map: MapInput, f: HeightField): Generator<void, Float32Array> {
  // (High ground itself does not count either way: it takes its neighbours' climate.)
  const dryOf = map.terrainKeys.map((k) => (k === 'desert' ? 1 : k === 'steppe' ? 0.3 : 0));
  const says = map.terrainKeys.map((k) => (HIGH.has(k) || SEA.has(k) ? 0.04 : 1));
  const dry = new Float32Array(f.w * f.h);
  const all = new Float32Array(f.w * f.h);
  for (let sy = 0, i = 0; sy < f.h; sy++) {
    const row = Math.floor(sy / f.per) * map.cols;
    for (let sx = 0; sx < f.w; sx++, i++) {
      const t = map.terrain[row + Math.floor(sx / f.per)]!;
      dry[i] = dryOf[t]! * says[t]!;
      all[i] = says[t]!;
    }
  }
  yield;
  let d = boxBlur(dry, f.w, f.h, 6);
  yield;
  d = boxBlur(d, f.w, f.h, 4);
  yield;
  let a = boxBlur(all, f.w, f.h, 6);
  yield;
  a = boxBlur(a, f.w, f.h, 4);
  yield;
  for (let i = 0; i < d.length; i++) {
    const v = Math.min(1, Math.max(0, (d[i]! / Math.max(0.02, a[i]!) - 0.3) / 0.4));
    d[i] = v * v * (3 - 2 * v);
  }
  aridCache.set(f, d);
  return d;
}

const SEA = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

/**
 * Ground colour per relief sample (linear RGB): the terrain colours blurred over about a tile, so
 * climates blend into each other instead of meeting in squares.
 */
function colorField(map: MapInput, f: HeightField): Float32Array {
  return colorCache.get(f) ?? atOnce(colorSteps(map, f));
}

/**
 * Works the ground's colours out in steps (speed pass 5: before the first chunk asks for them, so
 * that the page can paint and answer clicks in between).
 */
export function* colorSteps(map: MapInput, f: HeightField): Generator<void, Float32Array> {
  const n = f.w * f.h;
  const lut = map.terrainKeys.map((k) => {
    const c = GROUND[k] ?? GROUND['plains']!;
    return [(c[0] / 255) ** 2.2, (c[1] / 255) ** 2.2, (c[2] / 255) ** 2.2] as const;
  });
  const wet = map.terrainKeys.map((k) => SEA.has(k));
  // Each sample looks up its tile a little to one side, by a slow wave, so climates meet along
  // wandering lines; water is left out of the blend, so coasts keep the land's own colour.
  const ch = [0, 1, 2, 3].map(() => new Float32Array(n));
  const row = (sy: number) => {
    const z = (sy + 0.5) / f.per;
    for (let sx = 0; sx < f.w; sx++) {
      const x = (sx + 0.5) / f.per;
      const wx = 0.42 * Math.sin(z * 1.9 + x * 0.6) + 0.25 * Math.sin(z * 4.3 - x * 2.1);
      const wz = 0.42 * Math.sin(x * 1.7 - z * 0.5) + 0.25 * Math.sin(x * 3.9 + z * 2.6);
      const c = Math.floor(x + wx + map.cols) % map.cols;
      const r = Math.min(map.rows - 1, Math.max(0, Math.floor(z + wz)));
      const t = map.terrain[r * map.cols + c]!;
      const i = sy * f.w + sx;
      if (wet[t]) continue;
      const q = lut[t]!;
      ch[0]![i] = q[0];
      ch[1]![i] = q[1];
      ch[2]![i] = q[2];
      ch[3]![i] = 1;
    }
  };
  for (let sy = 0; sy < f.h; sy++) {
    row(sy);
    if (sy % 64 === 63) yield;
  }
  // Hills and mountains take the climate round them: bare and tawny among deserts.
  const arid = aridCache.get(f) ?? (yield* ariditySteps(map, f));
  for (let i = 0; i < n; i++) {
    const a = arid[i]!;
    if (a <= 0 || !ch[3]![i]) continue;
    const t =
      map.terrain[
        Math.floor(Math.floor(i / f.w) / f.per) * map.cols + Math.floor((i % f.w) / f.per)
      ]!;
    if (!HIGH.has(map.terrainKeys[t]!)) continue;
    ch[0]![i] = ch[0]![i]! * (1 - a) + 0.42 * a;
    ch[1]![i] = ch[1]![i]! * (1 - a) + 0.295 * a;
    ch[2]![i] = ch[2]![i]! * (1 - a) + 0.165 * a;
  }
  yield;
  const soft: Float32Array[] = [];
  for (const c of ch) {
    soft.push(boxBlur(c, f.w, f.h, 2));
    yield;
  }
  const sand = lut[map.terrainKeys.indexOf('coastal_water')] ?? [0.3, 0.3, 0.2];
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const w = soft[3]![i]!;
    for (let k = 0; k < 3; k++) out[i * 3 + k] = w > 0.001 ? soft[k]![i]! / w : sand[k]!;
  }
  colorCache.set(f, out);
  return out;
}

/**
 * Builds one chunk's geometry at a level of detail (step = samples per vertex; below 1 the
 * heights between samples follow smooth curves, so coasts and ridges are rounded, not angular).
 */
export function buildChunkGeometry(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  step: number,
): THREE.BufferGeometry {
  const per = f.per;
  const colors = colorField(map, f);
  const sx0 = cx * CHUNK * per;
  const sy0 = cy * CHUNK * per;
  const span = Math.min(CHUNK, map.rows - cy * CHUNK) * per;
  const spanX = CHUNK * per;
  const nx = Math.round(spanX / step) + 1;
  const nz = Math.round(span / step) + 1;
  const pos = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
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
    const fy = Math.min(f.h - 1, Math.max(0, sy0 + (j - 1) * step));
    for (let i = 0; i < gx; i++) grid[j * gx + i] = at(sx0 + (i - 1) * step, fy);
  }
  for (let j = 0; j < nz; j++) {
    const fy = Math.min(f.h - 1, sy0 + j * step);
    for (let i = 0; i < nx; i++) {
      const fxRaw = sx0 + i * step;
      const k = j * nx + i;
      pos[k * 3] = (fxRaw + 0.5) / per;
      pos[k * 3 + 1] = grid[(j + 1) * gx + i + 1]!;
      pos[k * 3 + 2] = (fy + 0.5) / per;
      // Colour: bilinear between samples.
      const ix = Math.floor(fxRaw);
      const iy = Math.floor(fy);
      const tx = fxRaw - ix;
      const ty = fy - iy;
      const c00 = (Math.min(f.h - 1, iy) * f.w + (((ix % f.w) + f.w) % f.w)) * 3;
      const c10 = (Math.min(f.h - 1, iy) * f.w + ((((ix + 1) % f.w) + f.w) % f.w)) * 3;
      const c01 = (Math.min(f.h - 1, iy + 1) * f.w + (((ix % f.w) + f.w) % f.w)) * 3;
      const c11 = (Math.min(f.h - 1, iy + 1) * f.w + ((((ix + 1) % f.w) + f.w) % f.w)) * 3;
      for (let ch = 0; ch < 3; ch++)
        col[k * 3 + ch] =
          (colors[c00 + ch]! * (1 - tx) + colors[c10 + ch]! * tx) * (1 - ty) +
          (colors[c01 + ch]! * (1 - tx) + colors[c11 + ch]! * tx) * ty;
    }
  }
  // Normals from the height grid (central differences), so neighbouring chunks match exactly.
  const nrm = new Float32Array(nx * nz * 3);
  const run = 2 * step;
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const g = (j + 1) * gx + i + 1;
      const dx = ((grid[g + 1]! - grid[g - 1]!) / run) * per;
      const dz = ((grid[g + gx]! - grid[g - gx]!) / run) * per;
      const len = Math.hypot(dx, 1, dz);
      const k = (j * nx + i) * 3;
      nrm[k] = -dx / len;
      nrm[k + 1] = 1 / len;
      nrm[k + 2] = -dz / len;
    }
  const idx: number[] = [];
  for (let j = 0; j < nz - 1; j++)
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  // Skirts: a curtain hanging under each edge hides cracks between chunks of different detail.
  const ring: number[] = [];
  for (let i = 0; i < nx; i++) ring.push(i);
  for (let j = 1; j < nz; j++) ring.push(j * nx + nx - 1);
  for (let i = nx - 2; i >= 0; i--) ring.push((nz - 1) * nx + i);
  for (let j = nz - 2; j >= 0; j--) ring.push(j * nx);
  const base = nx * nz;
  const total = base + ring.length;
  const P = new Float32Array(total * 3);
  const C = new Float32Array(total * 3);
  const N = new Float32Array(total * 3);
  P.set(pos);
  C.set(col);
  N.set(nrm);
  ring.forEach((v, r) => {
    const k = (base + r) * 3;
    P[k] = pos[v * 3]!;
    P[k + 1] = pos[v * 3 + 1]! - 0.35;
    P[k + 2] = pos[v * 3 + 2]!;
    C.set(col.subarray(v * 3, v * 3 + 3), k);
    N.set(nrm.subarray(v * 3, v * 3 + 3), k);
  });
  for (let r = 0; r < ring.length; r++) {
    const a = ring[r]!;
    const b = ring[(r + 1) % ring.length]!;
    const a2 = base + r;
    const b2 = base + ((r + 1) % ring.length);
    idx.push(a, a2, b, b, a2, b2, a, b, a2, b, b2, a2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
