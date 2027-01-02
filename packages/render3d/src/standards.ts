/**
 * The standards of all armies and fleets (January 2027): pole, flag with the realm's emblem, the
 * pennant of a holy war, and the plate with the number of units. All poles are drawn in one call, all
 * cloth in one, and all plates in one, however many armies there are.
 *
 * A flag always shows its face: it flies to the right as the player looks, and leans towards him as he
 * looks down from higher up, while its pole stays upright. Its light does not change with that, so a
 * realm has one colour. An army with no moves left has a dark plate with an hourglass instead of a
 * light one; one led by the ruling family has a crown.
 */
import * as THREE from 'three';
import { PEOPLE_ORDER, STAND_IN } from './crowd.ts';
import { lin, swayTime, type RGB } from './geometry.ts';

/** What an army's standard shows. `at` is the pole's foot in the army's own measures. */
export interface Standard {
  at: readonly [x: number, y: number, z: number];
  height: number;
  realm: RGB;
  emblem?: string | undefined;
  units: number;
  /** A number from 0 to 1 of its own, for the wind in its cloth. */
  lot: number;
  royal: boolean;
  spent: boolean;
  /** Its pennant: the colour, and whether it bears a cross. */
  holy?: { color: RGB; cross: boolean } | undefined;
}

/** The flag's length and height, and where the pennant and the plate are, from the pole's top. */
const FLAG = [0.158, 0.104] as const;
const PENNANT = [0.215, 0.036] as const;
const PLATE = [0.094, 0.062] as const;

/** How far plates are drawn before flags from a distance of 20 on, in an army's own measures. */
const OVER = 1;

/** A flag and its plate in the picture: corners in points, and how far off they are drawn. */
export interface Sign {
  flag: readonly [x0: number, y0: number, x1: number, y1: number];
  plate: readonly [x0: number, y0: number, x1: number, y1: number];
  /** Of two that overlap the one with the smaller number is seen. */
  depth: number;
}
/**
 * Which of these signs is seen at a place in the picture (-1: none), and whether it is its plate.
 * Plates are drawn before all flags; among plates and among flags the nearest is in front.
 */
export function signAt(
  signs: readonly Sign[],
  x: number,
  y: number,
): { index: number; plate: boolean } {
  let index = -1;
  let plate = false;
  signs.forEach((s, i) => {
    const on = ([x0, y0, x1, y1]: Sign['flag']) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const number = on(s.plate);
    if (!number && (plate || !on(s.flag))) return;
    if (index >= 0 && number === plate && s.depth >= signs[index]!.depth) return;
    index = i;
    plate = number;
  });
  return { index, plate };
}

// ---- emblems: one picture with a place for each ----

const CELL = 128;
class Emblems {
  readonly canvas = document.createElement('canvas');
  texture: THREE.CanvasTexture;
  readonly value: { value: THREE.Texture };
  readonly across = { value: 8 };
  private readonly slots = new Map<string, number>();
  private readonly images: (HTMLImageElement | null)[] = [];
  private fresh = false;
  constructor() {
    this.canvas.width = this.canvas.height = CELL * this.across.value;
    this.texture = this.make();
    this.value = { value: this.texture };
  }
  private make(): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(this.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    return t;
  }
  private draw(i: number): void {
    const img = this.images[i];
    if (!img) return;
    const n = this.across.value;
    // (With an empty rim, so that neighbours do not run together from afar.)
    const [x, y] = [(i % n) * CELL + 8, Math.floor(i / n) * CELL + 8];
    this.canvas.getContext('2d')!.drawImage(img, x, y, CELL - 16, CELL - 16);
    this.fresh = true;
  }
  /** The place of an emblem; its picture comes as soon as it is ready. */
  slot(url: string): number {
    const old = this.slots.get(url);
    if (old !== undefined) return old;
    const i = this.slots.size;
    if (i >= 256) return -1;
    this.slots.set(url, i);
    this.images.push(null);
    if (i >= this.across.value ** 2) {
      // No room left: the same again on a larger sheet.
      this.across.value *= 2;
      this.canvas.width = this.canvas.height = CELL * this.across.value;
      this.texture.dispose();
      this.texture = this.make();
      this.value.value = this.texture;
      for (let k = 0; k < i; k++) this.draw(k);
    }
    const img = new Image();
    img.onload = () => {
      this.images[i] = img;
      this.draw(i);
    };
    img.src = url;
    return i;
  }
  /** Sends what has come in since the last picture, all at once. */
  send(): void {
    if (this.fresh) this.texture.needsUpdate = true;
    this.fresh = false;
  }
}

/** The signs on the plates, white on nothing: 0 to 9, an hourglass and a crown. */
const SIGN = 96;
function signs(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = SIGN * 12;
  c.height = SIGN;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold ${SIGN * 0.96}px Palatino, "Palatino Linotype", "Book Antiqua", "Times New Roman", serif`;
  for (let i = 0; i < 10; i++) ctx.fillText(String(i), (i + 0.5) * SIGN, SIGN * 0.83);
  const shape = (at: number, points: readonly (readonly [number, number])[]) => {
    ctx.beginPath();
    points.forEach(([x, y], i) =>
      i ? ctx.lineTo((at + x) * SIGN, y * SIGN) : ctx.moveTo((at + x) * SIGN, y * SIGN),
    );
    ctx.closePath();
    ctx.fill();
  };
  // The hourglass: two lids and two bulbs.
  shape(10, [
    [0.18, 0.08],
    [0.82, 0.08],
    [0.82, 0.2],
    [0.18, 0.2],
  ]);
  shape(10, [
    [0.18, 0.8],
    [0.82, 0.8],
    [0.82, 0.92],
    [0.18, 0.92],
  ]);
  shape(10, [
    [0.25, 0.26],
    [0.75, 0.26],
    [0.55, 0.5],
    [0.75, 0.74],
    [0.25, 0.74],
    [0.45, 0.5],
  ]);
  shape(11, [
    [0.14, 0.84],
    [0.06, 0.28],
    [0.3, 0.52],
    [0.5, 0.14],
    [0.7, 0.52],
    [0.94, 0.28],
    [0.86, 0.84],
  ]);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---- shapes ----

/** A pole one high and one thick, its gilded head, and a crown (told apart by `aPart`: 0, 1, 2). */
function poleShape(): THREE.BufferGeometry {
  const pos: number[] = [];
  const normal: number[] = [];
  const which: number[] = [];
  const add = (g: THREE.BufferGeometry, of: number) => {
    const s = g.index ? g.toNonIndexed() : g;
    pos.push(...s.getAttribute('position').array);
    normal.push(...s.getAttribute('normal').array);
    for (let i = 0; i < s.getAttribute('position').count; i++) which.push(of);
    g.dispose();
  };
  const shaft = new THREE.CylinderGeometry(0.0017, 0.0024, 1, 6, 1, true);
  shaft.translate(0, 0.5, 0);
  add(shaft, 0);
  const ball = new THREE.SphereGeometry(0.0052, 8, 5);
  ball.translate(0, 0.002, 0);
  add(ball, 1);
  const leaf = new THREE.ConeGeometry(0.0062, 0.03, 4);
  leaf.scale(1, 1, 0.45);
  leaf.translate(0, 0.021, 0);
  add(leaf, 1);
  // The crown: a band that opens upwards, with five points.
  const n = 10;
  const at = (i: number, y: number, r: number): [number, number, number] => [
    Math.cos((i / n) * Math.PI * 2) * r,
    y,
    Math.sin((i / n) * Math.PI * 2) * r,
  ];
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i, 0.002, 0.0115), at(i + 1, 0.002, 0.0115)];
    const top = (k: number) => at(k, k % 2 ? 0.029 : 0.015, k % 2 ? 0.0165 : 0.014);
    const [c, d] = [top(i), top(i + 1)];
    const out = at(i + 0.5, 0.1, 1);
    for (const p of [a, c, b, b, c, d]) {
      pos.push(...p);
      normal.push(out[0], 0.25, out[2]);
      which.push(2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(which, 1));
  return g;
}
/** Flag (part 0) and pennant (part 1): x along the cloth from the pole, y down from its upper edge. */
function clothShape(): THREE.BufferGeometry {
  const pos: number[] = [];
  const normal: number[] = [];
  const idx: number[] = [];
  for (const [part, nx, ny] of [
    [0, 12, 4],
    [1, 14, 2],
  ] as const) {
    const from = pos.length / 3;
    for (let i = 0; i <= nx; i++)
      for (let j = 0; j <= ny; j++) {
        pos.push(i / nx, j / ny, part);
        normal.push(0, 1, 0);
      }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const a = from + i * (ny + 1) + j;
        const b = a + ny + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(idx);
  return g;
}

// ---- shaders ----

/** An army's numbers: foot and size; colour and lot; height, emblem, units, states; pennant. */
const FLOATS = 16;
const LAYOUT = ['iFoot', 'iRealm', 'iWhat', 'iHoly'] as const;
const ROYAL = 1;
const SPENT = 2;
const CHOSEN = 4;

const COMMON = `
attribute vec4 iFoot;
attribute vec4 iRealm;
attribute vec4 iWhat;
attribute vec4 iHoly;
uniform vec3 uRight, uUp, uToEye, uMast;
uniform float uTilt;
#ifndef MAST
#define MAST uMast
#endif
bool has(float bit) { return mod(floor(iWhat.w / bit), 2.0) > 0.5; }
/** The pole's top, and "up" for what hangs from it. */
vec3 mastTop() { return iFoot.xyz + MAST * (iWhat.x * iFoot.w); }
vec3 hang() { return normalize(mix(vec3(0.0, 1.0, 0.0), uUp, uTilt)); }
float flagTop() { return iHoly.w > 0.5 ? ${(PENNANT[1] + 0.01).toFixed(4)} : 0.004; }`;
/** Shadows are those of a pole that stands upright. */
const UPRIGHT = '#define MAST vec3(0.0, 1.0, 0.0)\n';
/** Drawn as if it were a little nearer to the eye: no tree or rise of the ground cuts a sign in two. */
const FORWARD = (by: string) => `
{
  vec4 nearer = projectionMatrix * (mvPosition + vec4(normalize(-mvPosition.xyz) * ${by}, 0.0));
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}`;

const POLE_POINT = `
if (aPart < 0.5) transformed = vec3(position.x, 0.0, position.z) + MAST * (position.y * iWhat.x);
else transformed = MAST * iWhat.x + position * ((aPart > 1.5) == has(${ROYAL}.0) ? 1.0 : 0.0);
transformed = iFoot.xyz + transformed * iFoot.w;`;

const CLOTH_POINT = `
vec3 right = uRight;
{
  // Each in a wind of its own, a little to one side or the other.
  float aside = sin(iRealm.w * 40.0) * 0.16 + sin(uSway * 0.5 + iRealm.w * 30.0) * 0.07;
  right = normalize(uRight + uToEye * aside);
}
vec3 up = hang();
vec3 face = normalize(cross(right, up));
bool streamer = position.z > 0.5;
float u = position.x;
float v = position.y;
vec2 size = streamer ? vec2(${PENNANT[0]}, ${PENNANT[1]}) : vec2(${FLAG[0]}, ${FLAG[1]});
float free = smoothstep(0.0, 0.5, u) * (0.45 + 0.55 * u);
float ph = u * (streamer ? 13.0 : 7.6) + v * 1.3 - uSway * 3.4 - iRealm.w * 50.0;
float fold = (sin(ph) + 0.35 * sin(ph * 1.9 + 1.0)) * free;
float slope = (cos(ph) + 0.6 * cos(ph * 1.9 + 1.0)) * free;
float y = v;
if (streamer) {
  // It narrows, and ends in two tails.
  float narrow = 1.0 - 0.45 * u;
  y = 0.5 + (v - 0.5) * narrow;
}
float drop = (streamer ? 0.35 : 0.13) * u * u + sin(ph * 0.5 + 2.0) * 0.045 * free;
float top = streamer ? 0.004 : flagTop();
vec3 p = right * (u * size.x * (1.0 - 0.05 * free))
  - up * (top + (y + drop) * size.y)
  + face * fold * (streamer ? 0.011 : 0.0125);
transformed = mastTop() + p * iFoot.w * (streamer && iHoly.w < 0.5 ? 0.0 : 1.0);
vAt = vec3(u, v, streamer ? 1.0 : 0.0);
vFold = slope;
vRealm = iRealm.rgb;
vHoly = iHoly;
vEmblem = iWhat.y;
vChosen = has(${CHOSEN}.0) ? 1.0 : 0.0;`;

const CLOTH_LOOK = `
varying vec3 vAt;
varying float vFold;
varying vec3 vRealm;
varying vec4 vHoly;
varying float vEmblem;
varying float vChosen;
uniform sampler2D uEmblems;
uniform float uAcross;
vec3 clothColour() {
  float u = vAt.x;
  float v = vAt.y;
  float px = max(fwidth(v), 0.0001);
  vec3 c;
  // Woven, and darker in the folds.
  float shade = 1.0 + 0.26 * clamp(vFold, -1.2, 1.2);
  if (vAt.z > 0.5) {
    if (u > 0.8 && abs(v - 0.5) < (u - 0.8) * 2.2) discard;
    c = vHoly.rgb;
    if (vHoly.w > 1.5) {
      // A red cross on white: upright and crossbar of one breadth.
      float x = (u - 0.14) * ${(PENNANT[0] / PENNANT[1]).toFixed(3)};
      float y = v - 0.5;
      float cross = max(step(abs(x), 0.1) * step(abs(y), 0.42), step(abs(y), 0.1) * step(abs(x), 0.42));
      c = mix(c, vec3(0.36, 0.02, 0.015), cross);
      c = mix(c, vec3(0.36, 0.02, 0.015), step(0.42, u) * step(abs(y), 0.12));
    } else c = mix(c, c * 0.42, step(0.38, abs(v - 0.5)));
    return c * shade;
  }
  c = vRealm;
  float luma = dot(c, vec3(0.3, 0.59, 0.11));
  // A hem of the other tone, so that the flag stands out on any ground.
  vec3 hem = luma > 0.16 ? c * 0.3 : mix(c, vec3(0.74, 0.62, 0.38), 0.72);
  vec2 rim = min(vec2(u, v), 1.0 - vec2(u, v)) * vec2(${FLAG[0]}, ${FLAG[1]}) / ${FLAG[1]};
  float edge = rim.y < rim.x || u < 0.5 ? rim.y : rim.x;
  c = mix(hem, c, smoothstep(0.045, 0.045 + px * 1.2, edge));
  // The sleeve at the pole.
  c *= mix(0.62, 1.0, smoothstep(0.02, 0.045, u));
  if (vEmblem > -0.5) {
    float side = 0.84;
    vec2 q = vec2((u - 0.5) * ${(FLAG[0] / FLAG[1]).toFixed(4)}, v - 0.5) / side + 0.5;
    vec2 cell = vec2(mod(vEmblem, uAcross), floor(vEmblem / uAcross));
    vec2 uv = (cell + clamp(q, 0.02, 0.98)) / uAcross;
    vec4 e = texture2D(uEmblems, vec2(uv.x, 1.0 - uv.y));
    c = mix(c, e.rgb, e.a * step(abs(q.x - 0.5), 0.5) * step(abs(q.y - 0.5), 0.5));
  }
  return c * shade * (0.96 + 0.05 * sin(u * 300.0) * (1.0 - smoothstep(0.004, 0.012, px)));
}`;

const PLATE_VERTEX = `
${COMMON}
uniform float uPlate;
uniform float uOver;
uniform vec3 uNear;
varying vec2 vP;
varying vec3 vState;
varying float vUnits;
void main() {
  float big = uPlate * (has(${CHOSEN}.0) ? 1.14 : 1.0);
  // (Room for the crown above and the hourglass beside it.)
  vec2 p = vec2(mix(-0.06, 0.09, position.x), mix(-0.042, 0.072, position.y));
  vP = p;
  vUnits = iWhat.z;
  vState = vec3(has(${ROYAL}.0), has(${SPENT}.0), has(${CHOSEN}.0));
  vec3 up = hang();
  // (A crown has room of its own under the flag.)
  float down = flagTop() + (has(${ROYAL}.0) ? 0.03 * big : 0.0) + ${(FLAG[1] + 0.011).toFixed(4)};
  vec3 at = mastTop() + iFoot.w * (
    uRight * (${(PLATE[0] / 2 + 0.006).toFixed(4)} * big + p.x * big)
    - up * (down + ${(PLATE[1] / 2).toFixed(4)} * big) + up * p.y * big);
  vec4 mvPosition = viewMatrix * vec4(at + uNear, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  // (From further up in front of the flags of its neighbours too: no number is ever behind cloth.)
  ${FORWARD('iFoot.w * (0.52 + uOver)')}
}`;
const PLATE_FRAGMENT = `
uniform sampler2D uSigns;
varying vec2 vP;
varying vec3 vState;
varying float vUnits;
float sign12(float i, vec2 p, float size) {
  vec2 q = p / size + 0.5;
  if (abs(q.x - 0.5) > 0.48 || abs(q.y - 0.5) > 0.48) return 0.0;
  vec2 d = vec2(1.0 / 12.0, 1.0);
  return textureGrad(uSigns, (vec2(i, 0.0) + q) * d, dFdx(p) / size * d, dFdy(p) / size * d).a;
}
float box(vec2 p, vec2 half_, float r) {
  vec2 q = abs(p) - half_ + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
void main() {
  float px = length(vec2(dFdx(vP.x), dFdy(vP.x)));
  vec2 size = vec2(${PLATE[0]}, ${PLATE[1]}) * 0.5;
  float d = box(vP, size, 0.014);
  bool spent = vState.y > 0.5;
  // The hourglass hangs at the plate's side, in a round of its own.
  vec2 h = vP - vec2(size.x + 0.018, 0.0);
  if (spent) d = min(d, length(h) - 0.0235);
  // Light parchment with dark ink: ready. Dark wood with pale figures: nothing left this turn.
  vec3 ground = spent ? vec3(0.036, 0.028, 0.022) : vec3(0.80, 0.70, 0.50);
  vec3 ink = spent ? vec3(0.50, 0.44, 0.34) : vec3(0.022, 0.013, 0.008);
  vec3 rim = spent ? vec3(0.30, 0.25, 0.18) : vec3(0.06, 0.035, 0.018);
  float wide = max(0.0042, px * 1.1);
  if (vState.z > 0.5) { rim = vec3(1.0, 0.86, 0.42); wide = max(0.0075, px * 1.7); }
  vec3 c = mix(ground, rim, smoothstep(-wide - px * 0.6, -wide + px * 0.6, d));
  float a = 1.0 - smoothstep(-px * 0.6, px * 0.6, d);
  float n = clamp(vUnits, 0.0, 99.0);
  float got = 0.0;
  if (n < 9.5) got = sign12(n, vP, 0.056);
  else got = max(sign12(floor(n / 10.0), vP + vec2(0.0165, 0.0), 0.056), sign12(mod(n, 10.0), vP - vec2(0.0165, 0.0), 0.056));
  c = mix(c, ink, got);
  if (spent) c = mix(c, vec3(0.95, 0.72, 0.30), sign12(10.0, h, 0.034));
  // A dark line round it all, for snow and sand.
  float out_ = (1.0 - smoothstep(0.003, 0.0065, d)) * 0.5;
  if (vState.x > 0.5) {
    vec2 k = vP - vec2(0.0, size.y + 0.0165);
    float crown = sign12(11.0, k, 0.046);
    float under = sign12(11.0, k, 0.056);
    c = mix(mix(vec3(0.05, 0.028, 0.008), c, a), vec3(1.0, 0.68, 0.16), crown);
    a = max(a, max(under, crown));
  }
  c = mix(vec3(0.012, 0.009, 0.006), c, a / max(a, 0.001));
  float whole = max(a, out_);
  c = mix(vec3(0.012, 0.009, 0.006), c, a / max(whole, 0.001));
  if (whole < 0.01) discard;
  gl_FragColor = vec4(c, whole);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// ---- drawing them ----

/** What they need to know of the camera. */
export interface Eye {
  dist: number;
  camera: THREE.Camera;
}

export class Standards {
  readonly group = new THREE.Group();
  private readonly uniforms = {
    uSway: swayTime,
    uRight: { value: new THREE.Vector3(1, 0, 0) },
    uUp: { value: new THREE.Vector3(0, 1, 0) },
    uToEye: { value: new THREE.Vector3(0, 0, 1) },
    uNear: { value: new THREE.Vector3() },
    uMast: { value: new THREE.Vector3(0, 1, 0) },
    uTilt: { value: 0 },
    uPlate: { value: 1 },
    uOver: { value: 0 },
    uShadow: { value: 1 },
  };
  private readonly emblems = new Emblems();
  private readonly meshes: THREE.Mesh[];
  private readonly samples: THREE.Object3D[];
  private buffer: THREE.InstancedInterleavedBuffer;
  private n = 0;
  private was = 0;
  private changed = true;
  private readonly data = new Float32Array(FLOATS);

  constructor() {
    const u = this.uniforms;
    const pole = new THREE.MeshLambertMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      forceSinglePass: true,
    });
    pole.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${COMMON}\nattribute float aPart;\nvarying float vPart;`,
        )
        .replace('#include <begin_vertex>', `vec3 transformed;${POLE_POINT}\nvPart = aPart;`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vPart;')
        .replace(
          '#include <color_fragment>',
          'diffuseColor.rgb = vPart < 0.5 ? vec3(0.085, 0.052, 0.028) : vec3(0.86, 0.56, 0.14);',
        )
        .replace(
          '#include <emissivemap_fragment>',
          'if (vPart > 0.5) totalEmissiveRadiance += vec3(0.16, 0.10, 0.02);',
        );
    };
    pole.customProgramCacheKey = () => 'standard-pole';
    const poleDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
    poleDepth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\n${UPRIGHT}${COMMON}\nattribute float aPart;`,
        )
        // (A crown throws no shadow of its own: it lay on the ground as a great ring.)
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed;${POLE_POINT}\nif (aPart > 1.5) transformed = iFoot.xyz;`,
        );
    };
    poleDepth.customProgramCacheKey = () => 'standard-pole-depth';

    const varyings = `
varying vec3 vAt;
varying float vFold;
varying vec3 vRealm;
varying vec4 vHoly;
varying float vEmblem;
varying float vChosen;
uniform float uSway;`;
    // (Drawn after the ring round who is chosen, which may shine through what is before it.)
    const cloth = new THREE.MeshLambertMaterial({ transparent: true });
    cloth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, {
        uEmblems: this.emblems.value,
        uAcross: this.emblems.across,
      });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${COMMON}${varyings}`)
        .replace(
          '#include <beginnormal_vertex>',
          // (Lit as if it lay open to the sky, whichever way it turns.)
          'vec3 objectNormal = vec3(0.0, 1.0, 0.0);',
        )
        .replace('#include <begin_vertex>', `vec3 transformed;${CLOTH_POINT}`)
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>${FORWARD('iFoot.w * 0.47')}`,
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>${CLOTH_LOOK}`)
        .replace('#include <color_fragment>', 'diffuseColor.rgb = clothColour();');
    };
    cloth.customProgramCacheKey = () => 'standard-cloth';
    cloth.shadowSide = THREE.DoubleSide;
    const clothDepth = new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      side: THREE.DoubleSide,
    });
    clothDepth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', `#include <common>\n${UPRIGHT}${COMMON}${varyings}`)

        .replace('uniform float uSway;', 'uniform float uSway;\nuniform float uShadow;')
        // (From further up the shadow of a flag lay far from its army, as if it belonged to none.)
        .replace(
          '#include <begin_vertex>',
          `vec3 transformed;${CLOTH_POINT}\ntransformed = mix(mastTop(), transformed, uShadow);`,
        );
    };
    clothDepth.customProgramCacheKey = () => 'standard-cloth-depth';

    const plate = new THREE.ShaderMaterial({
      uniforms: { ...u, uSigns: { value: signs() } },
      vertexShader: PLATE_VERTEX,
      fragmentShader: PLATE_FRAGMENT,
      transparent: true,
    });

    const quad = new THREE.PlaneGeometry(1, 1);
    quad.translate(0.5, 0.5, 0);
    this.buffer = new THREE.InstancedInterleavedBuffer(new Float32Array(32 * FLOATS), FLOATS, 1);
    const mesh = (shape: THREE.BufferGeometry, look: THREE.Material, order: number) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = shape.index;
      for (const [k, a] of Object.entries(shape.attributes)) g.setAttribute(k, a);
      const m = new THREE.Mesh(g, look);
      m.frustumCulled = false;
      m.renderOrder = order;
      m.visible = false;
      m.userData['notFeet'] = true;
      this.group.add(m);
      return m;
    };
    const poles = mesh(poleShape(), pole, PEOPLE_ORDER);
    poles.castShadow = true;
    poles.customDepthMaterial = poleDepth;
    const cloths = mesh(clothShape(), cloth, 6);
    cloths.castShadow = true;
    cloths.customDepthMaterial = clothDepth;
    this.meshes = [poles, cloths, mesh(quad, plate, 7)];
    this.samples = [pole, cloth, plate].map((m) => new THREE.Mesh(STAND_IN, m) as THREE.Object3D);
    this.room(this.buffer);
    // (What tells an owner apart: the picture tool can hide it.)
    this.group.userData['sign'] = true;
  }

  /** Something in each material, so that the shaders can be made ready while the map opens. */
  sample(): readonly THREE.Object3D[] {
    return this.samples;
  }

  private room(b: THREE.InstancedInterleavedBuffer): void {
    b.setUsage(THREE.DynamicDrawUsage);
    this.buffer = b;
    for (const m of this.meshes) {
      const g = m.geometry as THREE.InstancedBufferGeometry;
      LAYOUT.forEach((name, i) =>
        g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, 4, i * 4)),
      );
    }
  }

  begin(eye: Eye, near: THREE.Vector3): void {
    const u = this.uniforms;
    const e = eye.camera.matrixWorld.elements;
    u.uRight.value.set(e[0]!, e[1]!, e[2]!);
    u.uUp.value.set(e[4]!, e[5]!, e[6]!);
    u.uToEye.value.set(e[8]!, 0, e[10]!).normalize();
    // Seen from above an upright pole is short, and its flag would lie on the men beside it: it leans
    // away from the player just so far that it is as high in the picture as from the side.
    // (Less from very far, where no people are left to cover: there it marks the place itself.)
    const f = Math.min(1, Math.max(0, (eye.dist - 84) / 76));
    const high = 0.9 - 0.5 * f * f * (3 - 2 * f);
    u.uMast.value.set(0, 1, 0).addScaledVector(u.uUp.value, Math.max(0, high - e[5]!));
    // The higher the eye, the more the cloth leans back to face it: gently, from 9 to 50.
    const t = Math.min(1, Math.max(0, (eye.dist - 9) / 41));
    u.uTilt.value = 0.25 + 0.7 * t * t * (3 - 2 * t);
    const p = Math.min(1, Math.max(0, (eye.dist - 2.5) / 7));
    u.uPlate.value = 0.66 + 0.5 * p * p * (3 - 2 * p);
    const o = Math.min(1, Math.max(0, (eye.dist - 9) / 11));
    u.uOver.value = OVER * o * o * (3 - 2 * o);
    u.uShadow.value = 1 - Math.min(1, Math.max(0, (eye.dist - 8) / 10));
    if (!near.equals(u.uNear.value)) u.uNear.value.copy(near);
    this.group.position.copy(near);
    this.n = 0;
  }

  /** The standard of an army at `o`; `size` is what its own measures are multiplied by. */
  add(o: THREE.Object3D, s: Standard, size: number, chosen: boolean): void {
    const near = this.uniforms.uNear.value;
    const k = o.scale.x;
    const [c, z] = [Math.cos(o.rotation.y), Math.sin(o.rotation.y)];
    const d = this.data;
    const [r, g, b] = lin(s.realm);
    d[0] = o.position.x + (c * s.at[0] + z * s.at[2]) * k - near.x;
    d[1] = o.position.y + s.at[1] * k - near.y;
    d[2] = o.position.z + (c * s.at[2] - z * s.at[0]) * k - near.z;
    d[3] = size;
    d[4] = r;
    d[5] = g;
    d[6] = b;
    d[7] = s.lot;
    d[8] = s.height;
    d[9] = s.emblem ? this.emblems.slot(s.emblem) : -1;
    d[10] = s.units;
    d[11] = (s.royal ? ROYAL : 0) + (s.spent ? SPENT : 0) + (chosen ? CHOSEN : 0);
    const holy = s.holy ? lin(s.holy.color) : [0, 0, 0];
    d[12] = holy[0]!;
    d[13] = holy[1]!;
    d[14] = holy[2]!;
    d[15] = s.holy ? (s.holy.cross ? 2 : 1) : 0;
    const at = this.n++ * FLOATS;
    if (at + FLOATS > this.buffer.array.length) {
      const old = this.buffer.array as Float32Array;
      for (const m of this.meshes) m.geometry.dispose();
      const more = new Float32Array(old.length * 2);
      more.set(old);
      this.room(new THREE.InstancedInterleavedBuffer(more, FLOATS, 1));
      this.changed = true;
    }
    const all = this.buffer.array;
    for (let i = 0; i < FLOATS; i++) {
      const x = Math.fround(d[i]!);
      if (all[at + i] === x) continue;
      all[at + i] = x;
      this.changed = true;
    }
  }

  /**
   * Where the cloth and the plate of an army's standard hang: the upper left and lower right corner
   * of each, and how much nearer to the eye than they are they count (as in the shaders).
   */
  hangs(
    o: THREE.Object3D,
    s: Standard,
    size: number,
    chosen = false,
  ): { flag: [THREE.Vector3, THREE.Vector3]; plate: [THREE.Vector3, THREE.Vector3] } {
    const u = this.uniforms;
    const k = o.scale.x;
    const [c, z] = [Math.cos(o.rotation.y), Math.sin(o.rotation.y)];
    const top = new THREE.Vector3(
      o.position.x + (c * s.at[0] + z * s.at[2]) * k,
      o.position.y + s.at[1] * k,
      o.position.z + (c * s.at[2] - z * s.at[0]) * k,
    ).addScaledVector(u.uMast.value, s.height * size);
    const down = new THREE.Vector3(0, 1, 0).lerp(u.uUp.value, u.uTilt.value).normalize();
    const at = (right: number, low: number) =>
      top
        .clone()
        .addScaledVector(u.uRight.value, right * size)
        .addScaledVector(down, -low * size);
    const flag = s.holy ? PENNANT[1] + 0.01 : 0.004;
    const big = u.uPlate.value * (chosen ? 1.14 : 1);
    const crown = s.royal ? 0.03 * big : 0;
    const plate = flag + crown + FLAG[1] + 0.011;
    return {
      // (It droops a little at its far end.)
      flag: [at(0, s.holy ? 0 : flag), at(FLAG[0], flag + FLAG[1] * 1.13)],
      plate: [
        at(0.006, plate - crown),
        // (With the hourglass at its side.)
        at(0.006 + (PLATE[0] + (s.spent ? 0.04 : 0)) * big, plate + PLATE[1] * big),
      ],
    };
  }

  end(): void {
    if (this.changed) {
      this.buffer.clearUpdateRanges();
      this.buffer.addUpdateRange(0, this.n * FLOATS);
      this.buffer.needsUpdate = true;
    }
    if (this.changed || this.n !== this.was)
      for (const m of this.meshes) {
        m.visible = this.n > 0;
        (m.geometry as THREE.InstancedBufferGeometry).instanceCount = this.n;
      }
    this.was = this.n;
    this.changed = false;
    this.emblems.send();
  }
}
