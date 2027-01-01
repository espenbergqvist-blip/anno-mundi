/**
 * Photographed trees, shrubs and rocks (Phase 14a). `npm run bake-trees` photographs CC0 models
 * (Poly Haven) from 8 directions and 2 heights into two sheets; here every plant is one flat
 * card that turns to face the camera and shows the photograph taken from the nearest direction.
 * The shape sheet gives each pixel its surface direction, so the map's own sun, sky light,
 * shadows and haze fall on the cut-outs like on everything else.
 *
 * Instances: `aPlace` holds the foot's position and the height, `aLook` four bytes (how broad, the
 * turn about the vertical, the variant's row, its rank). Every tree has a rank for life: with the
 * distance from the camera fewer ranks are drawn, so woods thin out tree by tree, and the canopy in
 * the ground (terrain.ts) stands in for them. Both take their colour from the same map
 * (landCover.ts), so the change shows in the shapes only. Display only.
 */
import * as THREE from 'three';
import sheet from './treeSheet.json';
import colourUrl from '../assets/trees/trees_colour.webp?url';
import { fxTime, SEASON_GLSL, seasonW, weatherShow, weatherTime } from './seasons.ts';
import { COVER_GLSL, SHOWN_GLSL } from './landCover.ts';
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

/**
 * What the plants of each row are: 1 evergreen, 2 sheds its leaves, 0 keeps its own colour (stones,
 * dry bushes); and the mean colour of its photographs (linear, measured on the sheets), by which the
 * photograph becomes light and shade on the colour that the land gives its woods.
 */
const ROW: Record<VariantName, [kind: 0 | 1 | 2, r: number, g: number, b: number]> = {
  spruce_a: [1, 0.0251, 0.0495, 0.0218],
  spruce_b: [1, 0.031, 0.0561, 0.0204],
  stone_pine: [1, 0.0685, 0.1208, 0.0304],
  cypress: [1, 0.0261, 0.0532, 0.0208],
  oak_a: [2, 0.0862, 0.1556, 0.0281],
  oak_b: [2, 0.0645, 0.1288, 0.024],
  beech: [2, 0.1115, 0.1909, 0.0325],
  birch: [2, 0.1799, 0.2449, 0.0554],
  olive: [1, 0.156, 0.1908, 0.0871],
  acacia: [1, 0.1298, 0.1564, 0.0351],
  jungle_a: [1, 0.0361, 0.1074, 0.0231],
  jungle_b: [1, 0.0595, 0.1474, 0.021],
  palm: [1, 0.0348, 0.0571, 0.0082],
  shrub_a: [1, 0.083, 0.0878, 0.0356],
  shrub_b: [1, 0.0864, 0.0928, 0.0365],
  shrub_d: [1, 0.0822, 0.0834, 0.0374],
  dry_bush: [0, 0.1189, 0.1127, 0.0309],
  rock_a: [0, 0.1416, 0.0944, 0.06],
  rock_b: [0, 0.1261, 0.0769, 0.0449],
};
/** How each kind differs from the colour of its wood: spruce darker and bluer, birch lighter. */
const TINT: Partial<Record<VariantName, [number, number, number]>> = {
  spruce_a: [0.84, 0.92, 1.02],
  spruce_b: [0.88, 0.95, 1.0],
  cypress: [0.85, 0.94, 0.95],
  beech: [1.06, 1.04, 0.95],
  birch: [1.14, 1.12, 1.0],
  olive: [1.25, 1.18, 1.35],
  palm: [1.08, 1.06, 0.9],
};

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
  uCover: { value: null as THREE.Texture | null },
  uClime: { value: null as THREE.Texture | null },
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
  uCover: { value: THREE.Texture };
  uClime: { value: THREE.Texture };
}): void {
  uniforms.uCover = t.uCover;
  uniforms.uClime = t.uClime;
  uniforms.uSnow = t.uSnow;
  uniforms.uSnowNorth = t.uSnowNorth;
  uniforms.uSnowSouth = t.uSnowSouth;
  uniforms.uEquatorRow = t.uEquatorRow;
  uniforms.uCols = t.uCols;
  uniforms.uRows = t.uRows;
  uniforms.uNoise = t.uNoise;
}
/** Where the map's camera is. (The shadow picture has a camera of its own, and asks this one.) */
export const treeEye = { value: new THREE.Vector3() };
const rows = {
  uRow: {
    value: VARIANT_NAMES.map((v) => {
      const [, half, centre] = frameOf(v);
      return new THREE.Vector3(half, centre, ROW[v]![0]);
    }),
  },
  uRowMean: {
    value: VARIANT_NAMES.map((v) => {
      const [, r, g, b] = ROW[v]!;
      const t = TINT[v] ?? [1, 1, 1];
      // (Held against its brightness, mostly: a little of the photograph's own hue stays.)
      const l = 0.3 * r + 0.59 * g + 0.11 * b;
      const by = (m: number, k: number) => k / (l * 0.15 + m * 0.85);
      return new THREE.Vector3(by(r, t[0]), by(g, t[1]), by(b, t[2]));
    }),
  },
  uEye: treeEye,
};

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
  uniform vec3 uRow[${ROWS}];
  uniform vec3 uEye;
  attribute vec4 aPlace;
  attribute vec4 aLook;
  flat varying vec2 vBbRow;
  varying vec2 vBbUv;
  varying vec3 vBbWorld;
  varying vec4 vBbTree;
`;
/** Replaces project_vertex: places the card and chooses its photograph. */
const VERT_PROJECT = /* glsl */ `
  vec4 bbBase = modelMatrix * vec4(aPlace.xyz, 1.0);
  float bbRow = floor(aLook.z * 255.0 + 0.5);
  vec3 bbFrame = uRow[int(bbRow)];
  // Thinned out with the distance: a tree shrinks away as the share drawn falls below its rank.
  float bbFar = distance(bbBase.xyz, uEye);
  float bbShown = treesShown(bbFar);
  float bbLeft = clamp((bbShown * 1.15 - aLook.w) / 0.15, 0.0, 1.0);
  // (Those that stay grow a little, to cover the ground of those that went.)
  float bbH = aPlace.w * sqrt(bbLeft) * (1.0 + 0.45 * (1.0 - bbShown));
  vBbRow = vec2(bbRow, bbFrame.z);
  float bbRot = aLook.y * 6.2831853;
  vec3 bbCentre = bbBase.xyz + vec3(0.0, bbFrame.y * bbH, 0.0);
  vec3 bbTo = cameraPosition - bbCentre;
  // An orthographic (sun) camera looks along its view direction from far away.
  if (isOrthographic) bbTo = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
  float bbAz = atan(bbTo.x, bbTo.z) - bbRot;
  float bbCol = mod(floor(bbAz / (6.2831853 / ${AZ.toFixed(1)}) + 0.5), ${AZ.toFixed(1)});
  float bbEl = atan(bbTo.y, length(bbTo.xz));
  float bbRing = bbEl > ${ELEV_SPLIT.toFixed(4)} ? 1.0 : 0.0;
  vec2 bbCell = vec2(bbRing * ${AZ.toFixed(1)} + bbCol, bbRow);
  // Sheet row 0 is at the top of the image; textures are flipped (v = 1 at the top).
  vBbUv = vec2((bbCell.x + uv.x) / ${COLS.toFixed(1)}, 1.0 - (bbCell.y + 1.0 - uv.y) / ${ROWS.toFixed(1)});
  vec3 bbRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 bbUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float bbSize = bbFrame.x * bbH;
  for (int i = 0; i < ${CLEARINGS}; i++) {
    if (i >= uClearN) break;
    bbSize *= smoothstep(0.75, 1.1, distance(bbBase.xz, uClear[i].xy) / uClear[i].z);
  }
  // Each tree's own shade of green, and noise of its own to ruffle its outline.
  vBbTree = vec4(fract(sin(dot(bbBase.xz, vec2(12.99, 78.23))) * 4375.85), fract(sin(dot(bbBase.xz, vec2(39.35, 11.14))) * 2461.41), position.xy);
  float bbWide = 0.5 + aLook.x;
  vBbWorld = bbCentre + (bbRight * position.x * bbWide + bbUp * position.y) * bbSize;
  vec4 mvPosition = viewMatrix * vec4(vBbWorld, 1.0);
  gl_Position = projectionMatrix * mvPosition;
`;

function patchVertex(s: THREE.WebGLProgramParametersWithUniforms): void {
  Object.assign(s.uniforms, clearings, rows);
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_PARS}\n${SHOWN_GLSL}`)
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
uniform vec3 uRowMean[${ROWS}];
flat varying vec2 vBbRow;
varying vec2 vBbUv;
varying vec3 vBbWorld;
varying vec4 vBbTree;
float vnoise(vec2 p) { return texture(uNoise, (p + 0.5) / 256.0).r; }
${SEASON_GLSL}
${COVER_GLSL}`,
      )
      .replace(
        '#include <map_fragment>',
        `// A leafy, uneven outline and gaps of shade inside the crown, still there from far off.
  float ruffle = vnoise(vBbTree.zw * 5.0 + vBbTree.xy * 200.0) * 0.6 + vnoise(vBbTree.zw * 12.0 + vBbTree.yx * 170.0) * 0.4;
  // Close in, clumps of leaves: small lit tufts and the gaps between them (the sheets are smooth).
  vec2 tuftAt = vBbTree.zw * 11.0 + vBbTree.xy * 90.0;
  float tuftK = 1.0 - smoothstep(0.35, 0.9, fwidth(tuftAt.y) * 1.6);
  vec2 tuft = vec2(0.5);
  if (tuftK > 0.0) tuft = mix(tuft, vec2(vnoise(tuftAt) * 0.55 + vnoise(tuftAt * 2.3 + 9.0) * 0.45, vnoise(tuftAt.yx + 31.0) * 0.55 + vnoise(tuftAt.yx * 2.3 + 77.0) * 0.45), tuftK);
  vec2 tc = vec2(mod(vBbWorld.x, uCols), clamp(vBbWorld.z, 0.0, uRows - 0.001));
  float latN = (uEquatorRow - tc.y) / 4.0;
  // (Broadleaved trees stand bare in winter: much sky between their branches.)
  float bareK = vBbRow.y > 1.5 ? seasonHere(latN).w * smoothstep(24.0, 32.0, abs(latN)) : 0.0;
  // Bare crowns: branches that fan out from the trunk, forking as they go, with sky between them.
  float twig = 0.5;
  if (bareK > 0.0) {
    vec2 from = vBbTree.zw - vec2(0.0, -0.3);
    float far_ = length(from);
    float round_ = atan(from.x, from.y) + (vnoise(vBbTree.zw * 3.0 + vBbTree.xy * 60.0) - 0.5) * 1.1;
    float fork = mix(vnoise(vec2(round_ * 3.4 + vBbTree.x * 90.0, far_ * 1.6)), vnoise(vec2(round_ * 7.0 + vBbTree.y * 90.0, far_ * 2.6)), smoothstep(0.15, 0.6, far_));
    twig = mix(0.5, fork, 1.0 - smoothstep(0.16, 0.4, fwidth(vBbTree.w)));
  }
${COVERAGE.replace('(bbShape.b - 0.5)', '(min(bbShape.b * 4.0 - 1.0, bbShape.b - 0.5 + (ruffle - 0.6) * (0.85 + 0.5 * bareK) + (tuft.x - 0.5) * 0.7 + bareK * ((twig - 0.5) * 2.4 - 0.22)))')}
  vec3 bbCol = texture2D(uColour, vBbUv).rgb;
  if (vBbRow.y > 0.5) {
    // The photograph is the light and shade of the crown; its colour is that of the wood here.
    vec3 leaf = climeAt(4, vBbWorld.xz / vec2(uCols, uRows), latN);
    bbCol = leaf * mix(vec3(1.0), clamp(bbCol * uRowMean[int(vBbRow.x + 0.5)], vec3(0.1), vec3(2.6)), 0.8) * (0.62 + 0.72 * ruffle);
    // (Crowns shade themselves and each other; so much lighter they match the canopy in the ground.)
    bbCol *= vBbRow.y > 1.5 ? 1.55 : 1.5;
    bbCol *= (0.84 + 0.32 * vBbTree.x) * mix(vec3(0.93, 1.0, 1.03), vec3(1.08, 1.0, 0.97), vBbTree.y);
    // (Bare branches: grey-brown, not the brown of dead leaves.)
    bbCol = mix(bbCol, vec3(dot(bbCol, vec3(0.3, 0.59, 0.11))) * vec3(1.02, 0.86, 0.74), bareK * 0.7) * (1.0 - 0.35 * bareK);
    // (In autumn no two broadleaved trees turn on the same day: green, yellow, rust.)
    if (vBbRow.y > 1.5) bbCol *= mix(vec3(1.0), mix(vec3(0.68, 1.06, 0.9), vec3(1.32, 0.86, 0.8), vBbTree.y), seasonHere(latN).z * 0.8);
  }
  // (The photographed stones are brown; most rock is grey.)
  if (vBbRow.x > ${(ROWS - 2.5).toFixed(1)}) bbCol = mix(bbCol, vec3(dot(bbCol, vec3(0.3, 0.59, 0.11))) * vec3(1.55, 1.5, 1.4), 0.8);
  bbCol *= 0.55 + 0.9 * smoothstep(0.2, 0.8, tuft.x);
  diffuseColor.rgb *= bbCol;`,
      )
      .replace(
        '#include <normal_fragment_begin>',
        `float faceDirection = 1.0;
  vec2 bbN = clamp(bbShape.xy * 2.0 - 1.0 + (tuft - 0.5) * 1.1, -0.98, 0.98);
  vec3 normal = normalize(vec3(bbN, sqrt(max(0.0, 1.0 - dot(bbN, bbN)))));
  vec3 nonPerturbedNormal = normal;
  {
    // Weather fronts dim the leaves like the land beneath, and snow settles on their upward-facing
    // parts where it lies on the ground.
    if (uWeatherShow > 0.0)
      diffuseColor.rgb = mix(diffuseColor.rgb, underWeather(diffuseColor.rgb, weatherAt(vBbWorld.xz, latN, 0.0)), uWeatherShow);
    float snow = seasonalSnow(tc, vBbWorld.xz);
    if (snow > 0.0) {
      float up = dot(normal, normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0)));
      float flake = vnoise(vBbWorld.xz * 40.0 + vBbWorld.y * 23.0);
      // On the lit tops of the branches; the dark hollows inside the crown stay dark.
      float lit = smoothstep(0.02, 0.09, dot(bbCol, vec3(0.3, 0.59, 0.11)));
      float lying = snow * smoothstep(0.35, 0.9, up + (flake - 0.5) * 0.9) * lit;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.66, 0.73), lying * (0.7 - 0.45 * bareK));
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
