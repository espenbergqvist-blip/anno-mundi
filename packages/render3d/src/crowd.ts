/**
 * All soldiers in sight, drawn together (January 2027). Every look (say, a Norman spearman of the
 * line) is one shape on the graphics chip, and all who share it, in whatever army, are drawn in one
 * call: each brings his place, his size, the colours of his realm, skin and hair, his lot among the
 * look's variations, and the movement he is in (`skeleton.ts`). Shapes are made when somebody in
 * sight first needs them, within the time a picture can spare, and the ones not seen for long go.
 *
 * `mapView3d.ts` calls `begin`, `army` for each army in reach, and `end` before every picture.
 * Nothing is sent to the chip unless somebody moved or came.
 */
import * as THREE from 'three';
import { swayTime, type RGB } from './geometry.ts';
import { CM, type Detail } from './sculpt.ts';
import {
  COLUMN,
  GAITS,
  LIFE_SEC,
  MOUNT,
  PACES,
  poses,
  ROWS,
  type GaitName,
  type Motion,
} from './skeleton.ts';

// ---- what one soldier is ----

/** One soldier of an army, as its formation places him (`armies.ts`). */
export interface Soldier {
  /** Which shape he shares, and how to make it (`figureModel` in bodies.ts). */
  model: Model;
  /** His place in the formation, in the army's own units (x forward, z to the right). */
  x: number;
  z: number;
  /** Turned aside from the army's front (radians, to the left). */
  turn: number;
  /** Height and breadth beside the ordinary (0.95 to 1.05; 0.92 to 1.08). */
  tall: number;
  broad: number;
  realm: RGB;
  skin: RGB;
  hair: RGB;
  /** His horse's coat. */
  coat: RGB;
  /** His lot in each group of variations (0 to 1): headgear, hair and beard, arms, the rest. */
  lots: readonly [number, number, number, number];
  /** Where in his life he is (0 to 1), and how fast it goes (1: ordinary). */
  beat: number;
  pace: number;
  /** Which way of standing (0, 1, 2). */
  way: 0 | 1 | 2;
}
/** A look shared by many. `key` tells looks apart; a shape is made for each detail when needed. */
export interface Model {
  key: string;
  make: (detail: Detail) => THREE.InstancedBufferGeometry;
  /** Lines of his and his mount's movements. */
  lines: (man: Motion, mount: Motion) => readonly [man: number, mount: number];
  /** Where a rider sits (centimetres), and his mount's size. */
  seat: readonly [x: number, y: number, size: number];
  /** How long his mount's strides are beside a horse's (its own size counted in). */
  stride?: number;
  /** Holds the standard, which stands fast in the army's own ground: he never leaves its side. */
  bearer?: boolean;
}
/**
 * How an army is going, set by `marching.ts` on its group as `userData.going`. Each foot goes by
 * the distance walked. `near` 0 to 1: from standing to being fully under way.
 */
export interface Going {
  motion: GaitName;
  mountMotion: GaitName;
  /** Centimetres of a soldier's own size walked so far. */
  cm: number;
  near: number;
  /**
   * The way itself, for a column that bends round its corners: where somebody is who goes `ahead`
   * of the middle (map units), counted from there, and his heading. `bend` 0 to 1: how far the ranks
   * follow it (0: they stand square).
   */
  way?: (ahead: number) => readonly [dx: number, dz: number, heading: number];
  bend?: number;
}

// ---- the material ----

/** When people are drawn: after roads and borders (2), before dust, rings and weather (5 and up). */
export const PEOPLE_ORDER = 4.5;
const FLOATS = 32;
const HEAD = `
attribute vec4 aTone;
attribute vec4 aMat;
attribute vec4 aBone;
attribute vec2 aUv;
attribute vec4 iRow0;
attribute vec4 iRow1;
attribute vec4 iRow2;
attribute vec4 iCols;
attribute vec4 iLots;
attribute vec4 iLife;
attribute vec4 iWalk;
attribute vec4 iSeat;
uniform sampler2D uPoses;
uniform vec2 uPoseSize;
uniform float uLife;
uniform float uFar;
varying vec3 vTone;
varying vec4 vCloth; // surface, pattern x, pattern y (cm), shade
mat4 poseLine(float b, float line) {
  float column = floor(line / ${ROWS.toFixed(1)});
  float y = (line - column * ${ROWS.toFixed(1)} + 0.5) / uPoseSize.y;
  float x = b * 3.0 + column * ${COLUMN.toFixed(1)};
  vec4 a = texture2D(uPoses, vec2((x + 0.5) / uPoseSize.x, y));
  vec4 c = texture2D(uPoses, vec2((x + 1.5) / uPoseSize.x, y));
  vec4 d = texture2D(uPoses, vec2((x + 2.5) / uPoseSize.x, y));
  return mat4(a.x, c.x, d.x, 0.0, a.y, c.y, d.y, 0.0, a.z, c.z, d.z, 0.0, a.w, c.w, d.w, 1.0);
}
mat4 poseOf(float b) {
  bool beast = b > ${(MOUNT - 0.5).toFixed(1)};
  float k = beast ? b - ${MOUNT.toFixed(1)} : b;
  float still = (beast ? iLife.w : iLife.x) + fract(iLife.y + uLife * iLife.z) * 32.0;
  if (iWalk.y <= 0.0) return poseLine(k, still);
  float going = (beast ? iWalk.w : iWalk.x) + fract(beast ? iLots.w : iWalk.z) * 32.0;
  if (iWalk.y >= 1.0) return poseLine(k, going);
  return poseLine(k, still) * (1.0 - iWalk.y) + poseLine(k, going) * iWalk.y;
}
mat4 figureMatrix() {
  mat4 m = poseOf(aBone.x);
  if (aBone.z < 254.5) m = m * (aBone.z / 255.0) + poseOf(aBone.y) * (1.0 - aBone.z / 255.0);
  if (iSeat.z > 0.0) {
    if (aBone.x < ${(MOUNT - 0.5).toFixed(1)}) {
      // A rider: his hips sit on the back of his mount and go with it.
      mat4 b = poseOf(${MOUNT.toFixed(1)});
      vec3 seat = (b * vec4(iSeat.x, iSeat.y, 0.0, 1.0)).xyz * iSeat.z;
      mat3 r = mat3(b);
      m[3].y -= ${(96 * CM).toFixed(6)};
      m = mat4(vec4(r * m[0].xyz, 0.0), vec4(r * m[1].xyz, 0.0), vec4(r * m[2].xyz, 0.0), vec4(r * m[3].xyz + seat, 1.0));
    } else m = mat4(vec4(m[0].xyz * iSeat.z, 0.0), vec4(m[1].xyz * iSeat.z, 0.0), vec4(m[2].xyz * iSeat.z, 0.0), vec4(m[3].xyz * iSeat.z, 1.0));
  }
  return m;
}
mat4 placeMatrix() {
  return mat4(iRow0.x, iRow1.x, iRow2.x, 0.0, iRow0.y, iRow1.y, iRow2.y, 0.0, iRow0.z, iRow1.z, iRow2.z, 0.0, iRow0.w, iRow1.w, iRow2.w, 1.0);
}
bool notHis() {
  // One of several looks in the same shape: only his own is drawn.
  if (aMat.z < 0.5) return false;
  float o = aMat.z - 1.0;
  float group = floor(o / 16.0);
  float choice = floor(mod(o, 16.0) / 4.0);
  float of = mod(o, 4.0) + 1.0;
  float lot = group < 0.5 ? iLots.x : group < 1.5 ? iLots.y : group < 2.5 ? iLots.z : iSeat.w;
  return abs(floor(lot * of) - choice) > 0.5;
}
vec3 unpack(float c) {
  return vec3(floor(c / 65536.0), floor(mod(c, 65536.0) / 256.0), mod(c, 256.0)) / 255.0;
}`;
const PLACE = `
bool hidden = notHis(); // (Nothing is worked out for what he does not wear.)
mat4 figure = hidden ? mat4(1.0) : figureMatrix();
mat4 place = placeMatrix();`;
const POINT = `
{
  float wind = aBone.w / 255.0;
  if (wind > 0.0) {
    float ph = uLife * 4.2 + iLots.x * 40.0 - position.x * 90.0 + position.y * 60.0;
    transformed.z += sin(ph) * wind * 0.0035;
    transformed.y += sin(ph * 0.7 + 1.3) * wind * 0.0012;
  }
  transformed = hidden ? vec3(0.0) : (place * figure * vec4(transformed, 1.0)).xyz;
}`;
const COLOURS = `
{
  vec3 own = aTone.rgb;
  float slot = aMat.y;
  vec3 realm = unpack(iCols.x);
  float luma = dot(realm, vec3(0.3, 0.59, 0.11));
  vec3 c = own;
  vec3 shade = own * 1.275;
  if (slot > 6.5) {
    // Cloth of his own: no two pieces were dyed and worn alike.
    if (slot > 7.5) {
      // (Of several dyes: the paint's, undyed wool, walnut, dull indigo. Too like the owner's: undyed.)
      float d = fract(iLots.x * 3.3 + iLots.z);
      vec3 wool = vec3(0.72, 0.66, 0.54);
      if (d > 0.8) c = vec3(0.40, 0.45, 0.53);
      else if (d > 0.58) c = vec3(0.56, 0.45, 0.33);
      else if (d > 0.32) c = wool;
      if (distance(c, realm) < 0.28) c = mix(c, wool, 0.7);
    }
    float a = fract(iLots.x * 7.13 + iLots.y * 3.7);
    float b = fract(iLots.z * 5.31 + iLots.x * 2.9);
    c *= 0.84 + 0.3 * a;
    c *= vec3(1.0 + (b - 0.5) * 0.14, 1.0, 1.0 - (b - 0.5) * 0.16);
    // Cloth too like the realm's colour gives way to it.
    // (Near by it is darker then. From afar that made whole armies black: there it is paler.)
    if (distance(c, realm) < 0.235) c = mix(c * 0.66, mix(c, vec3(0.78, 0.72, 0.6), 0.45), uFar);
    c = mix(c, realm, 0.16 * uFar);
  } else if (slot > 5.5) c = unpack(iCols.w) * shade * 0.42;
  else if (slot > 4.5) c = unpack(iCols.w) * shade;
  else if (slot > 3.5) c = unpack(iCols.z) * shade;
  else if (slot > 2.5) c = unpack(iCols.y) * shade;
  else if (slot > 1.5) c = (luma > 0.42 ? vec3(0.2, 0.16, 0.13) : vec3(0.83, 0.8, 0.71)) * shade;
  else if (slot > 0.5) c = mix(realm, vec3(0.5, 0.44, 0.36), 0.12) * shade * (0.93 + 0.12 * iLots.z);
  // A man a few points high is mostly his own shade: from afar his clothes are lighter for it.
  c = pow(max(c, 0.0), vec3(1.0 - 0.36 * uFar));
  // Dust and mud of the road about the feet and hems.
  float low = 1.0 - smoothstep(0.0, 0.030, position.y);
  c = mix(c, c * 0.55 + vec3(0.10, 0.08, 0.055), low * 0.6);
  vTone = pow(max(c, 0.0), vec3(2.2)) * mix(0.35, 1.0, aTone.a);
  vCloth = vec4(aMat.x, aUv, aTone.a);
}`;
const LOOK = `
varying vec3 vTone;
varying vec4 vCloth;
float figRough, figMetal;
float fh(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float fn2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fh(i), fh(i + vec2(1.0, 0.0)), f.x), mix(fh(i + vec2(0.0, 1.0)), fh(i + vec2(1.0, 1.0)), f.x), f.y);
}
void figureLook(inout vec3 c) {
  vec2 p = vCloth.yz;
  float s = floor(vCloth.x + 0.5);
  // How many centimetres lie in one point of the picture: patterns go before they shimmer.
  float cm = max(length(dFdx(p)), length(dFdy(p)));
  float close = 1.0 - smoothstep(0.7, 2.2, cm);
  float mid = 1.0 - smoothstep(2.0, 6.0, cm);
  figRough = 0.92; figMetal = 0.0;
  float worn = fn2(p * 0.22) * 0.6 + fn2(p * 0.07 + 7.0) * 0.4;
  if (s < 1.5) {
    // Cloth: soft folds down its length, and fading.
    float fold = sin(p.x * 0.55 + fn2(p * vec2(0.1, 0.03)) * 5.0);
    c *= 1.0 + mid * (0.12 * fold + 0.16 * (worn - 0.5));
  } else if (s < 2.5) {
    // Quilting: soft ridges between lines of stitches.
    float r = abs(fract(p.x / 5.0) - 0.5) * 2.0;
    c *= mix(0.94, 0.72 + 0.36 * sqrt(1.0 - r * r * 0.98), mid) * (0.95 + 0.12 * worn);
  } else if (s < 3.5) {
    // Mail: rows of rings, dark between, with a glint here and there.
    vec2 q = p / vec2(1.7, 1.5);
    q.x += step(1.0, mod(q.y, 2.0)) * 0.5;
    vec2 f = fract(q) - 0.5;
    float ring = smoothstep(0.5, 0.3, abs(length(f) - 0.3) * 2.6);
    c *= mix(1.0, 0.45 + 0.95 * ring, close) * (0.88 + 0.24 * worn);
    c += close * step(0.93, fh(floor(q))) * ring * 0.12;
    figRough = 0.55; figMetal = 0.3;
  } else if (s < 4.5) {
    // Lamellar: upright plates in rows, each row's foot in shade, laced.
    vec2 q = vec2(p.x / 3.0, p.y / 6.0);
    vec2 f = fract(q);
    float gap = smoothstep(0.0, 0.16, f.x) * smoothstep(1.0, 0.86, f.x);
    float row = smoothstep(0.0, 0.22, f.y) * (0.78 + 0.34 * f.y);
    c *= mix(0.9, (0.5 + 0.55 * gap) * (0.42 + 0.72 * row), mid) * (0.9 + 0.25 * fh(floor(q)) * close);
    figRough = 0.5; figMetal = 0.25;
  } else if (s < 5.5) {
    c *= 0.9 + 0.22 * worn;
    figRough = 0.36 + 0.16 * worn; figMetal = 0.35;
  } else if (s < 6.5) {
    c *= 0.84 + 0.34 * worn;
    figRough = 0.68;
  } else if (s < 7.5) {
    c *= 1.0 + mid * 0.22 * (fn2(p * vec2(0.9, 0.06)) - 0.5) + 0.16 * (worn - 0.5);
    figRough = 0.8;
  } else if (s < 8.5) figRough = 0.62;
  else if (s < 9.5) {
    c *= 1.0 + close * 0.5 * (fn2(p * vec2(1.6, 0.16)) - 0.5);
    figRough = 0.7;
  } else if (s < 10.5) {
    c *= 0.9 + 0.2 * worn;
    figRough = 0.58;
  } else if (s < 11.5) c *= 1.0 + close * 0.3 * sin(p.y * 2.2 + abs(fract(p.x * 0.3) - 0.5) * 5.0);
  else if (s < 12.5) {
    // A cloth coat with plates inside: rows of rivet heads.
    vec2 f = fract(p / 5.0) - 0.5;
    c *= 0.94 + 0.14 * worn;
    c = mix(c, vec3(0.62, 0.5, 0.26), close * smoothstep(0.17, 0.1, length(f)));
  } else if (s < 13.5) {
    vec2 q = p / vec2(4.0, 3.4);
    q.x += step(1.0, mod(q.y, 2.0)) * 0.5;
    vec2 f = fract(q) - vec2(0.5, 1.0);
    c *= mix(0.9, 0.5 + 0.65 * smoothstep(0.0, 0.5, 0.95 - length(f * vec2(1.3, 1.0))), mid);
    figRough = 0.5; figMetal = 0.2;
  } else if (s < 14.5) { figRough = 0.38; figMetal = 0.35; c *= 0.85 + 0.3 * worn; }
  else if (s < 15.5) c *= 1.0 + mid * 0.2 * sin(p.y * 2.4);
  else {
    // Thick skin: fine wrinkles across, deep folds here and there, dust in pale patches.
    float fold = fn2(vec2(p.x * 0.05, p.y * 0.55)) * 0.6 + fn2(p * vec2(0.35, 0.12) + 3.0) * 0.4;
    c *= 1.0 + mid * 0.4 * (smoothstep(0.15, 0.7, fold) - 0.7);
    c = mix(c, vec3(0.3, 0.24, 0.18), 0.3 * smoothstep(0.5, 0.85, worn));
    figRough = 0.86;
  }
}`;

/** 0 near by, 1 where a man is a few points high: colours grow lighter and figures a little larger. */
const far = { value: 0 };
export const farOf = (dist: number, from = 8, to = 22): number => {
  const t = Math.min(1, Math.max(0, (dist - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** How much larger people are from afar, beside the room they have in their ranks. */
export const GROWN = 0.2;

/**
 * For making shaders ready. With normals, like the shapes that are drawn later: without them the
 * browser makes another shader, and the first army still held the page up.
 */
export const STAND_IN = new THREE.BufferGeometry();
for (const name of ['position', 'normal'])
  STAND_IN.setAttribute(name, new THREE.BufferAttribute(new Float32Array(9), 3));

/** The soldiers' material, and the one that draws their shadows. */
function materials(): { look: THREE.MeshStandardMaterial; depth: THREE.MeshDepthMaterial } {
  const uniforms = {
    uPoses: { value: poses.texture },
    uPoseSize: { value: poses.size },
    uLife: swayTime,
    uFar: far,
  };
  const look = new THREE.MeshStandardMaterial({
    roughness: 1,
    metalness: 1,
    side: THREE.DoubleSide,
    // (Nothing shows through them, but they are drawn after the land's roads and borders, which lie a
    // little nearer to the eye than the ground and would be painted over people's legs.)
    transparent: true,
    // (Not mixed with what is behind: so the graphics chip leaves out whatever is hidden.)
    blending: THREE.NoBlending,
    // (Or three.js draws them twice, their backs and then their fronts.)
    forceSinglePass: true,
  });
  look.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>${HEAD}`)
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>${PLACE}
objectNormal = normalize(mat3(place) * (mat3(figure) * objectNormal));`,
      )
      .replace('#include <begin_vertex>', `#include <begin_vertex>${POINT}${COLOURS}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>${LOOK}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{ vec3 c = vTone; figureLook(c); diffuseColor.rgb = c; }`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = figRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = figMetal;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
// Metal mirrors the sky above and the ground below (the map has no picture of its surroundings).
if (figMetal > 0.1) {
  vec3 up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  float sky = dot(reflect(-normalize(vViewPosition), normal), up);
  totalEmissiveRadiance += diffuseColor.rgb * (1.0 - figRough) * smoothstep(-0.1, 0.9, sky) * 0.75;
}`,
      );
  };
  look.customProgramCacheKey = () => 'crowd';
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>${HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>${PLACE}${POINT}`)
      // (A little further from the sun than it is: a man's own folds do not speckle him.)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
gl_Position.z -= projectionMatrix[2][2] * length(place[1].xyz) * ${(7 * CM).toFixed(6)};`,
      );
  };
  depth.customProgramCacheKey = () => 'crowd-depth';
  return { look, depth };
}

// ---- the crowd ----

/** Camera distances at which figures become simpler (a little later on the way back). */
export const NEAR_TO = 11;
export const MIDDLE_TO = 26;
export const FAR_TO = 68;
/** Shapes not drawn for so many pictures make room for others, when there are more than this many. */
const KEPT = 260;
const IDLE_PICTURES = 600;

/** The level of detail of whoever throws the shadow of a finer figure. */
const SHADE: Detail = 3;
/** With so many people in the picture they become simpler sooner: at this part of each distance. */
const THRONG = { from: 130, until: 100, part: 0.4 };

interface Shape {
  geometry: THREE.InstancedBufferGeometry;
  mesh: THREE.Mesh;
  buffer: THREE.InstancedInterleavedBuffer;
  n: number;
  seen: number;
}
const LAYOUT: readonly string[] = [
  'iRow0',
  'iRow1',
  'iRow2',
  'iCols',
  'iLots',
  'iLife',
  'iWalk',
  'iSeat',
];

/**
 * One shape with a simpler one behind it: a shadow needs no fingers and folds, and close by it was
 * half the work of drawing an army. `full` says how many corners belong to the first.
 */
export function withShade(
  g: THREE.InstancedBufferGeometry,
  light: THREE.InstancedBufferGeometry,
): { geometry: THREE.InstancedBufferGeometry; full: number; shade: number } {
  const both = new THREE.InstancedBufferGeometry();
  for (const [name, a] of Object.entries(g.attributes)) {
    const b = light.getAttribute(name);
    const list = a.array;
    const all = new (list.constructor as new (n: number) => typeof list)(
      list.length + b.array.length,
    );
    all.set(list);
    all.set(b.array, list.length);
    both.setAttribute(name, new THREE.BufferAttribute(all, a.itemSize, a.normalized));
  }
  const [n, full, shade] = [g.getAttribute('position').count, g.index!.count, light.index!.count];
  const total = n + light.getAttribute('position').count;
  const index = new (total > 65535 ? Uint32Array : Uint16Array)(full + shade);
  index.set(g.index!.array);
  light.index!.array.forEach((v, i) => (index[full + i] = v + n));
  both.setIndex(new THREE.BufferAttribute(index, 1));
  both.setDrawRange(0, full);
  return { geometry: both, full, shade };
}

/** What the crowd needs to know of a picture. */
export interface Picture {
  /** Camera distance, and the place it looks at. */
  dist: number;
  tx: number;
  tz: number;
  /** Low graphics: never the finest figures. */
  low: boolean;
  /** Browser tests without a graphics chip: none but the plain ones. */
  plain?: boolean;
  ground: (x: number, z: number) => number;
  /** Milliseconds that may go into making new shapes (one is always made). */
  spare: number;
}
interface Kept {
  key: string;
  data: Float32Array;
  shapes: Shape[];
}

const pack = (c: RGB): number =>
  (Math.round(Math.min(255, c[0])) << 16) +
  (Math.round(Math.min(255, c[1])) << 8) +
  Math.round(Math.min(255, c[2]));

export class Crowd {
  readonly group = new THREE.Group();
  /** Some in sight have no shape yet: draw again. */
  more = false;
  private readonly shapes = new Map<string, Shape>();
  private readonly mats = materials();
  private detail: Detail = 1;
  private grown = 1;
  private picture: Picture | null = null;
  private spent = 0;
  private made = 0;
  private count = 0;
  private throng = false;
  private stamp = '';
  private was = '';
  private readonly blocks: { data: Float32Array; shapes: Shape[] }[] = [];
  private readonly near = { x: 0, z: 0 };

  constructor() {
    this.group.userData['crowd'] = this;
  }

  /** Something in the soldiers' material, so its shader can be made ready while the map opens. */
  sample(): THREE.Object3D {
    const o = new THREE.Mesh(STAND_IN, this.mats.look);
    o.receiveShadow = true;
    return o;
  }

  /** The level of detail now (tests and tools). */
  get level(): Detail {
    return this.detail;
  }
  /** Shapes on the chip (tests and tools). */
  get size(): number {
    return this.shapes.size;
  }

  begin(p: Picture): void {
    this.picture = p;
    this.count++;
    this.more = false;
    this.spent = 0;
    this.made = 0;
    this.stamp = '';
    const d = p.dist;
    far.value = farOf(d, 4, 15);
    this.grown = 1 + GROWN * farOf(d);
    this.blocks.length = 0;
    const part = this.throng ? THRONG.part : 1;
    const to = (limit: number, level: Detail) => limit * part * (this.detail <= level ? 1.06 : 1);
    this.detail =
      d < to(NEAR_TO, 0) && !p.low ? 0 : d < to(MIDDLE_TO, 1) ? 1 : d < to(FAR_TO, 2) ? 2 : 3;
    if (p.plain && this.detail < 2) this.detail = 2;
    // (Places are counted from near the camera, or a far longitude would make limbs tremble.)
    const [x, z] = [Math.round(p.tx / 8) * 8, Math.round(p.tz / 8) * 8];
    this.near.x = x;
    this.near.z = z;
    this.group.position.set(x, 0, z);
  }

  /** The shape of a look at the present detail, or a neighbouring one while it is waited for. */
  private shape(m: Model): Shape | null {
    const key = (d: number) => `${d}|${m.key}`;
    let s = this.shapes.get(key(this.detail));
    if (!s && (this.made === 0 || this.spent < this.picture!.spare)) {
      const from = performance.now();
      s = this.add(key(this.detail), m);
      this.spent += performance.now() - from;
      this.made++;
    }
    if (!s) {
      this.more = true;
      for (const d of [1, 2, 3, 0]) s ??= this.shapes.get(key(d));
    }
    if (s) s.seen = this.count;
    return s ?? null;
  }

  private add(key: string, m: Model): Shape {
    const own = m.make(this.detail);
    const two = this.detail < SHADE ? withShade(own, m.make(SHADE)) : null;
    const geometry = two?.geometry ?? own;
    const mesh = new THREE.Mesh(geometry, this.mats.look);
    if (two) {
      mesh.onBeforeShadow = () => geometry.setDrawRange(two.full, two.shade);
      mesh.onAfterShadow = () => geometry.setDrawRange(0, two.full);
    }
    mesh.customDepthMaterial = this.mats.depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.renderOrder = PEOPLE_ORDER;
    mesh.visible = false;
    this.group.add(mesh);
    const s: Shape = { geometry, mesh, buffer: null!, n: 0, seen: this.count };
    this.room(s, 16);
    this.shapes.set(key, s);
    return s;
  }

  /** Room for `n` soldiers in a shape's list. */
  private room(s: Shape, n: number): void {
    let size = 16;
    while (size < n) size *= 2;
    const old = s.buffer;
    const b = new THREE.InstancedInterleavedBuffer(new Float32Array(size * FLOATS), FLOATS, 1);
    b.setUsage(THREE.DynamicDrawUsage);
    if (old) {
      b.array.set(old.array as Float32Array);
      // (The old list leaves the graphics chip with the shape's other numbers.)
      s.geometry.dispose();
    }
    LAYOUT.forEach((name, i) =>
      s.geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(b, 4, i * 4)),
    );
    s.buffer = b;
  }

  /**
   * An army in reach. `o` is its group on the map (place, turn and size); how it goes is
   * `o.userData.going`. Its soldiers stand each on the ground under his own feet.
   */
  army(o: THREE.Object3D, soldiers: readonly Soldier[]): void {
    const p = this.picture!;
    const going = o.userData['going'] as Going | undefined;
    const near = going?.near ?? 0;
    const at = o.position;
    const place = `${at.x},${at.y},${at.z},${o.rotation.y},${o.scale.x},${this.grown},${this.detail},${this.near.x},${this.near.z},${soldiers.length},${near ? `${going!.cm},${near},${going!.motion},${going!.bend}` : ''}`;
    let kept = o.userData['kept'] as (Kept & { of: readonly Soldier[] }) | undefined;
    if (!kept || kept.key !== place || kept.of !== soldiers) {
      const data =
        kept?.data.length === soldiers.length * FLOATS
          ? kept.data
          : new Float32Array(soldiers.length * FLOATS);
      const shapes: Shape[] = [];
      let whole = true;
      const c = Math.cos(o.rotation.y);
      const s = Math.sin(o.rotation.y);
      const k = o.scale.x;
      soldiers.forEach((f, i) => {
        const shape = this.shape(f.model);
        if (!shape || !this.shapes.has(`${this.detail}|${f.model.key}`)) whole = false;
        shapes.push(shape!);
        if (!shape) return;
        let x = at.x + (c * f.x + s * f.z) * k;
        let z = at.z + (c * f.z - s * f.x) * k;
        let a = o.rotation.y;
        const bend = f.model.bearer ? 0 : (going?.bend ?? 0);
        if (bend > 0 && going?.way) {
          const [dx, dz, h] = going.way(f.x * k);
          x += (at.x + dx + Math.sin(h) * f.z * k - x) * bend;
          z += (at.z + dz + Math.cos(h) * f.z * k - z) * bend;
          a += Math.atan2(Math.sin(h - a), Math.cos(h - a)) * bend;
        }
        a += f.turn * (1 - near * 0.7);
        const y = p.ground(x, z);
        // Near by the ground's slope goes through him: every foot and hoof is on it, he stays upright.
        let gx = 0;
        let gz = 0;
        if (this.detail < 2) {
          const e = (f.model.seat[2] ? 90 : 35) * CM * k;
          gx = Math.max(-0.45, Math.min(0.45, (p.ground(x + e, z) - p.ground(x - e, z)) / (2 * e)));
          gz = Math.max(-0.45, Math.min(0.45, (p.ground(x, z + e) - p.ground(x, z - e)) / (2 * e)));
        }
        // (Whoever holds the standard, too: its pole is only a hair beside him.)
        const large = k * this.grown;
        const [ca, sa] = [Math.cos(a) * large, Math.sin(a) * large];
        const [b, t] = [f.broad, f.tall];
        const [stand, standM] = f.model.lines(`stand${f.way}`, `stand${f.way}`);
        const [go, goM] = near > 0 ? f.model.lines(going!.motion, going!.mountMotion) : [0, 0];
        // Each keeps his own step, a little before or behind the next man's.
        const own = f.lots[1] * 0.45;
        const turns = near ? going!.cm / (GAITS[going!.motion].reach * b * this.grown) + own : 0;
        const mountTurns = near
          ? going!.cm / (PACES[going!.mountMotion].reach * b * this.grown * (f.model.stride ?? 1)) +
            own
          : 0;
        data.set(
          [
            ca * b,
            0,
            sa * b,
            x - this.near.x,
            (gx * ca - gz * sa) * b,
            large * t,
            (gx * sa + gz * ca) * b,
            y,
            -sa * b,
            0,
            ca * b,
            z - this.near.z,
            pack(f.realm),
            pack(f.skin),
            pack(f.hair),
            pack(f.coat),
            f.lots[0],
            f.lots[1],
            f.lots[2],
            mountTurns % 1,
            stand,
            f.beat,
            f.pace / LIFE_SEC,
            standM,
            go,
            near,
            (f.model.seat[2] ? mountTurns : turns) % 1,
            goM,
            f.model.seat[0] * CM,
            f.model.seat[1] * CM,
            f.model.seat[2],
            f.lots[3],
          ],
          i * FLOATS,
        );
      });
      kept = { key: whole ? place : '', data, shapes, of: soldiers };
      o.userData['kept'] = kept;
      this.stamp += '!';
    } else for (const s of kept.shapes) s.seen = this.count;
    this.stamp += `${o.id};`;
    this.blocks.push(kept);
  }

  /** How many shapes were made for this picture. */
  end(): number {
    // Nobody came, went or moved: the lists on the chip still hold.
    const same = this.stamp === this.was && !this.stamp.includes('!') && !this.more;
    this.was = this.stamp;
    if (!same) {
      for (const s of this.shapes.values()) s.n = 0;
      for (const b of this.blocks)
        b.shapes.forEach((s, i) => {
          if (!s) return;
          if ((s.n + 1) * FLOATS > s.buffer.array.length) this.room(s, s.n + 1);
          s.buffer.array.set(b.data.subarray(i * FLOATS, (i + 1) * FLOATS), s.n * FLOATS);
          s.n++;
        });
      for (const s of this.shapes.values()) {
        s.mesh.visible = s.n > 0;
        s.geometry.instanceCount = s.n;
        if (!s.n) continue;
        s.buffer.clearUpdateRanges();
        s.buffer.addUpdateRange(0, s.n * FLOATS);
        s.buffer.needsUpdate = true;
      }
    }
    const people = this.blocks.reduce((n, b) => n + b.shapes.length, 0);
    const throng = people > (this.throng ? THRONG.until : THRONG.from);
    if (throng !== this.throng) this.more = true;
    this.throng = throng;
    if (this.shapes.size > KEPT) this.tidy();
    return this.made;
  }

  private tidy(): void {
    for (const [key, s] of this.shapes)
      if (!s.n && this.count - s.seen > IDLE_PICTURES) {
        this.group.remove(s.mesh);
        s.geometry.dispose();
        this.shapes.delete(key);
      }
  }
}
