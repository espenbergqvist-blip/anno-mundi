/**
 * Photographed trees, shrubs and rocks (Phase 14a). `npm run bake-trees` photographs CC0 models
 * (Poly Haven) from 8 directions and 2 heights into two sheets; here every plant is one flat
 * card that turns to face the camera and shows the photograph taken from the nearest direction.
 * The shape sheet gives each pixel its surface direction, so the map's own sun, sky light,
 * shadows and haze fall on the cut-outs like on everything else.
 *
 * Instances: the instance matrix holds the foot's position, the turn about the vertical and the
 * height (uniform scale); `aFrame` holds (variant row, half-size, centre height), both as
 * fractions of the height. Display only.
 */
import * as THREE from 'three';
import sheet from './treeSheet.json';
import colourUrl from '../assets/trees/trees_colour.webp?url';
import { fxTime, SEASON_GLSL, seasonW, weatherShow, weatherTime } from './seasons.ts';
import shapeUrl from '../assets/trees/trees_shape.webp?url';

export type VariantName = (typeof sheet.variants)[number]['name'];
const INDEX = new Map(sheet.variants.map((v, i) => [v.name, i]));
const AZ = sheet.azimuths;
const COLS = AZ * sheet.elevations.length;
const ROWS = sheet.variants.length;
/** Between the low and the high photograph. */
const ELEV_SPLIT = (sheet.elevations[0]! + sheet.elevations[1]!) / 2;

/** (row, half, centre) for a variant. */
export function frameOf(name: VariantName): [number, number, number] {
  const i = INDEX.get(name);
  if (i === undefined) throw new Error(`no tree variant ${name}`);
  const v = sheet.variants[i]!;
  return [i, v.half, v.centre];
}

export const VARIANT_NAMES: readonly VariantName[] = sheet.variants.map((v) => v.name);

const loader = new THREE.TextureLoader();
function load(url: string, srgb: boolean): THREE.Texture {
  const t = loader.load(url);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  return t;
}

const uniforms = {
  uColour: { value: null as THREE.Texture | null },
  uShape: { value: null as THREE.Texture | null },
  // The terrain's fog of war (shared uniform objects, so switching it updates both).
  uFog: { value: null as THREE.Texture | null },
  uFogOn: { value: 0 },
  // What the realm knows, softened (the chart's edge follows it; owner request, 6 December 2026).
  uKnown: { value: null as THREE.Texture | null },
  uTiles: { value: new THREE.Vector2(1, 1) },
  // Seasons (Phase 14a): the terrain's snow and the shared season uniforms (linkTreeSeasons).
  uSnow: { value: null as THREE.Texture | null },
  uSnowNorth: { value: -1 },
  uSnowSouth: { value: -1 },
  uEquatorRow: { value: 0 },
  uCols: { value: 1 },
  uRows: { value: 1 },
  uNoise: { value: null as THREE.Texture | null },
  uSeasonW: seasonW,
  uWeatherTime: weatherTime,
  uFxTime: fxTime,
  uWeatherShow: weatherShow,
};

/** Shares the terrain's fog of war with the plants, so unseen land veils them too. */
export function linkTreeFog(
  fog: { value: THREE.Texture },
  fogOn: { value: number },
  cols: number,
  rows: number,
  known: THREE.Texture,
): void {
  uniforms.uKnown.value = known;
  uniforms.uFog = fog;
  uniforms.uFogOn = fogOn;
  uniforms.uTiles.value.set(cols, rows);
}
/**
 * Shares the terrain's seasonal snow (its uniform objects, so the snow blend moves both) and its
 * noise with the plants: snow settles on their upward-facing parts where it lies on the ground.
 */
export function linkTreeSeasons(t: {
  uSnow: { value: THREE.Texture };
  uSnowNorth: { value: number };
  uSnowSouth: { value: number };
  uEquatorRow: { value: number };
  uCols: { value: number };
  uRows: { value: number };
  uNoise: { value: THREE.Texture };
}): void {
  uniforms.uSnow = t.uSnow;
  uniforms.uSnowNorth = t.uSnowNorth;
  uniforms.uSnowSouth = t.uSnowSouth;
  uniforms.uEquatorRow = t.uEquatorRow;
  uniforms.uCols = t.uCols;
  uniforms.uRows = t.uRows;
  uniforms.uNoise = t.uNoise;
}
/** Most clearings at once, and the clearings now: middle x and z, radius (world units). */
export const CLEARINGS = 12;
const clearings = {
  uClear: { value: Array.from({ length: CLEARINGS }, () => new THREE.Vector3()) },
  uClearN: { value: 0 },
};
/**
 * Clearings in the woods (owner request, 27 December 2026): no tree hides an agent at work. Trees
 * within a clearing shrink into the ground, and are back when it is gone.
 */
export function setClearings(list: readonly { x: number; z: number; r: number }[]): void {
  const n = Math.min(CLEARINGS, list.length);
  clearings.uClearN.value = n;
  for (let i = 0; i < n; i++)
    clearings.uClear.value[i]!.set(list[i]!.x, list[i]!.z, Math.max(0.001, list[i]!.r));
}
function textures(): void {
  if (uniforms.uColour.value) return;
  uniforms.uColour.value = load(colourUrl, true);
  uniforms.uShape.value = load(shapeUrl, false);
}

const VERT_PARS = /* glsl */ `
  uniform vec3 uClear[${CLEARINGS}];
  uniform int uClearN;
  attribute vec3 aFrame;
  varying vec2 vBbUv;
  varying vec3 vBbWorld;
  varying vec4 vBbTree;
`;
/** Replaces project_vertex: places the card and chooses its photograph. */
const VERT_PROJECT = /* glsl */ `
  vec4 bbBase = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float bbH = length(instanceMatrix[1].xyz);
  float bbRot = atan(-instanceMatrix[0].z, instanceMatrix[0].x);
  vec3 bbCentre = bbBase.xyz + vec3(0.0, aFrame.z * bbH, 0.0);
  vec3 bbTo = cameraPosition - bbCentre;
  // An orthographic (sun) camera looks along its view direction from far away.
  if (isOrthographic) bbTo = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float bbAz = atan(bbTo.x, bbTo.z) - bbRot;
  float bbCol = mod(floor(bbAz / (6.2831853 / ${AZ.toFixed(1)}) + 0.5), ${AZ.toFixed(1)});
  float bbEl = atan(bbTo.y, length(bbTo.xz));
  float bbRing = bbEl > ${ELEV_SPLIT.toFixed(4)} ? 1.0 : 0.0;
  vec2 bbCell = vec2(bbRing * ${AZ.toFixed(1)} + bbCol, aFrame.x);
  // Sheet row 0 is at the top of the image; textures are flipped (v = 1 at the top).
  vBbUv = vec2((bbCell.x + uv.x) / ${COLS.toFixed(1)}, 1.0 - (bbCell.y + 1.0 - uv.y) / ${ROWS.toFixed(1)});
  vec3 bbRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 bbUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float bbSize = aFrame.y * bbH;
  for (int i = 0; i < ${CLEARINGS}; i++) {
    if (i >= uClearN) break;
    bbSize *= smoothstep(0.75, 1.1, distance(bbBase.xz, uClear[i].xy) / uClear[i].z);
  }
  // Each tree's own shade of green, and noise of its own to ruffle its outline.
  vBbTree = vec4(fract(sin(dot(bbBase.xz, vec2(12.99, 78.23))) * 4375.85), fract(sin(dot(bbBase.xz, vec2(39.35, 11.14))) * 2461.41), position.xy);
  float bbWide = length(instanceMatrix[0].xyz) / max(bbH, 0.0001);
  vBbWorld = bbCentre + (bbRight * position.x * bbWide + bbUp * position.y) * bbSize;
  vec4 mvPosition = viewMatrix * vec4(vBbWorld, 1.0);
  gl_Position = projectionMatrix * mvPosition;
`;

function patchVertex(s: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(s.uniforms, clearings);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
    .replace('#include <project_vertex>', VERT_PROJECT)
    .replace(
      '#include <worldpos_vertex>',
      '#if defined( USE_SHADOWMAP ) || defined( USE_ENVMAP )\n  vec4 worldPosition = vec4(vBbWorld, 1.0);\n#endif',
    );
}

/** Coverage with a crisp edge at every distance (so small, far trees do not thin away). */
const COVERAGE = /* glsl */ `
  vec4 bbShape = texture2D(uShape, vBbUv);
  float bbCov = (bbShape.b - 0.5) / max(fwidth(bbShape.b), 0.0001) + 0.5;
  if (bbCov < 0.5) discard;
`;

/** The lit material for the cards, and its shadow (depth) partner. */
export function impostorMaterials(): {
  material: THREE.MeshStandardMaterial;
  depth: THREE.MeshDepthMaterial;
} {
  textures();
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, metalness: 0 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    patchVertex(s);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uColour, uShape, uFog, uKnown, uSnow, uNoise;
uniform float uFogOn, uSnowNorth, uSnowSouth, uEquatorRow, uCols, uRows;
uniform vec2 uTiles;
varying vec2 vBbUv;
varying vec3 vBbWorld;
varying vec4 vBbTree;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SEASON_GLSL}`,
      )
      .replace(
        '#include <map_fragment>',
        `// A leafy, uneven outline and gaps of shade inside the crown, still there from far off.
  float ruffle = vnoise(vBbTree.zw * 5.0 + vBbTree.xy * 200.0) * 0.6 + vnoise(vBbTree.zw * 12.0 + vBbTree.yx * 170.0) * 0.4;
${COVERAGE.replace('(bbShape.b - 0.5)', '(bbShape.b - 0.5 + (ruffle - 0.62) * 0.55)')}
  vec3 bbCol = texture2D(uColour, vBbUv).rgb;
  bbCol *= 0.62 + 0.76 * ruffle;
  bbCol *= mix(vec3(0.74, 0.8, 0.8), vec3(1.2, 1.12, 0.92), vBbTree.x);
  diffuseColor.rgb *= mix(vec3(dot(bbCol, vec3(0.299, 0.587, 0.114))), bbCol, 0.86) * 1.02;`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `float faceDirection = 1.0;
  vec2 bbN = bbShape.xy * 2.0 - 1.0;
  vec3 normal = normalize(vec3(bbN, sqrt(max(0.0, 1.0 - dot(bbN, bbN)))));
  vec3 nonPerturbedNormal = normal;
  {
    // Seasons (Phase 14a): the leaves take the season's colour (greens towards ochre in autumn,
    // dormant and grey in winter), weather fronts dim them like the land beneath, and snow
    // settles on their upward-facing parts where it lies on the ground.
    vec2 tc = vec2(mod(vBbWorld.x, uCols), clamp(vBbWorld.z, 0.0, uRows - 0.001));
    float latN = (uEquatorRow - tc.y) / 4.0;
    float veg = smoothstep(-0.01, 0.05, bbCol.g - bbCol.r);
    diffuseColor.rgb = seasonGrade(diffuseColor.rgb, latN, veg, 1.0, vnoise(vBbWorld.xz * 3.1));
    if (uWeatherShow > 0.0)
      diffuseColor.rgb = mix(diffuseColor.rgb, underWeather(diffuseColor.rgb, weatherAt(vBbWorld.xz, latN, 0.0)), uWeatherShow);
    float snow = seasonalSnow(tc, vBbWorld.xz);
    if (snow > 0.0) {
      float up = dot(normal, normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0)));
      float flake = vnoise(vBbWorld.xz * 40.0 + vBbWorld.y * 23.0);
      // On the lit tops of the branches; the dark hollows inside the crown stay dark.
      float lit = smoothstep(0.03, 0.16, dot(bbCol, vec3(0.3, 0.59, 0.11)));
      float lying = snow * smoothstep(0.45, 0.95, up + (flake - 0.5) * 0.8) * lit;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.76, 0.82), lying * 0.6);
    }
  }
  // Fog of war, as on the terrain: unseen land is muted, cooler and a little darker.
  if (uFogOn > 0.0) {
    float vis = texture2D(uFog, vec2(mod(vBbWorld.x, uTiles.x), vBbWorld.z) / uTiles).r;
    float g = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    vec3 veiled = mix(diffuseColor.rgb, vec3(g), 0.6) * vec3(0.74, 0.77, 0.84) * 0.9 + vec3(0.025, 0.03, 0.045);
    diffuseColor.rgb = mix(veiled, diffuseColor.rgb, smoothstep(0.45, 0.95, vis));
    // Phase 17c-3 (J3): no trees on never-known land; since the old-chart look, none just
    // inside its inked edge either.
    if (texture2D(uKnown, vec2(mod(vBbWorld.x, uTiles.x), vBbWorld.z) / uTiles).r < 0.62) discard;
  }`,
      );
  };
  material.customProgramCacheKey = () => 'tree-impostor';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    patchVertex(s);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uShape;\nvarying vec2 vBbUv;\nvarying vec3 vBbWorld;',
      )
      .replace('void main() {', `void main() {\n${COVERAGE}`);
  };
  depth.customProgramCacheKey = () => 'tree-impostor-depth';
  return { material, depth };
}

/** The card: a 2 × 2 square around the frame centre (corners at ±1). */
export const CARD = new THREE.PlaneGeometry(2, 2);
