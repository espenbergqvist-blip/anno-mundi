/**
 * Trade routes on the 3D map (Phase 10b): land routes follow the ground in amber, sea routes arc
 * over the water in blue; bright dashes flow along them to show goods moving, and a route grows
 * thicker with its yearly value.
 *
 * Speed pass 4 (December 2026): the lines of one part of the world are one shape, and the graphics
 * chip makes them thicker or thinner as the camera moves. Before, each of up to 2,000 lines was an
 * object of its own, made anew at every step of the zoom: the picture stood still for up to 0.8 s.
 */
import * as THREE from 'three';
import type { TradeRouteView } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';

export const tradeTime = { value: 0 };

/**
 * Colours: land trade amber, sea trade blue, and trade between two realms (under trading
 * rights) gold, over land or sea. Routes the player's realm takes no part in are fainter.
 */
const LAND = 0xd9a441;
const SEA = 0x4aa8e0;
const BETWEEN_REALMS = 0xffd36b;
const FAINT = 0.55;

/** Corners around a line. */
const SIDES = 6;
/** Lines are joined by the part of the world their middle lies in: squares of this many tiles. */
const PART = 32;
/** The thickest the zoom makes them (`tradeWiden` at the greatest distance), for a part's ball. */
const THICKEST = 32;

/** Trade routes thicken in steps as the camera pulls back, so that they stay readable. */
export function tradeWiden(distance: number): number {
  return Math.min(THICKEST, 2 ** Math.round(Math.log2(Math.max(1, distance / 18))));
}

function material(widen: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: tradeTime,
      uWiden: widen,
      uColors: {
        value: [new THREE.Color(LAND), new THREE.Color(SEA), new THREE.Color(BETWEEN_REALMS)],
      },
    },
    vertexShader: `
attribute vec3 aAcross;
attribute vec4 aLine; // lift, distance along the line, colour, strength
uniform float uWiden;
uniform vec3 uColors[3];
varying float vAlong;
varying float vStrength;
varying vec3 vColor;
void main() {
  vAlong = aLine.y;
  vStrength = aLine.w;
  vColor = aLine.z < 0.5 ? uColors[0] : aLine.z < 1.5 ? uColors[1] : uColors[2];
  vec3 p = position + aAcross * uWiden;
  p.y += aLine.x * uWiden;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: `
uniform float uTime;
varying float vAlong;
varying float vStrength;
varying vec3 vColor;
void main() {
  // Dashes about two tiles apart, moving from the first town to the second.
  float d = fract(vAlong * 0.5 - uTime * 0.6);
  float dash = smoothstep(0.0, 0.08, d) * (1.0 - smoothstep(0.3, 0.42, d));
  vec3 c = mix(vColor * 0.75, vec3(1.0, 0.97, 0.85), dash * 0.8);
  gl_FragColor = vec4(c, (0.55 + 0.4 * dash) * vStrength);
  #include <colorspace_fragment>
}`,
  });
}

/** One line: ring by ring its middle and the two directions across it. */
export interface LineShape {
  /** Rings (one more than the pieces between them). */
  rings: number;
  length: number;
  middle: Float32Array;
  normal: Float32Array;
  binormal: Float32Array;
}

/**
 * The smooth line through some points (x, y, z one after another), cut into pieces of about a
 * quarter of a tile. Exactly the shape that three.js makes of them (`CatmullRomCurve3` and
 * `TubeGeometry`; a test compares the two), worked out in plain numbers and many times faster.
 */
export function lineShape(pts: readonly number[]): LineShape {
  const n = pts.length / 3;
  const last = n - 2;
  // The curve between two points is one polynomial for each of x, y and z.
  const c = new Float64Array((n - 1) * 12);
  const at = (i: number, k: number): number =>
    i < 0
      ? 2 * pts[k]! - pts[3 + k]!
      : i >= n
        ? 2 * pts[(n - 1) * 3 + k]! - pts[(n - 2) * 3 + k]!
        : pts[i * 3 + k]!;
  const step = (i: number): number => {
    const dx = at(i + 1, 0) - at(i, 0);
    const dy = at(i + 1, 1) - at(i, 1);
    const dz = at(i + 1, 2) - at(i, 2);
    return Math.sqrt(Math.sqrt(dx * dx + dy * dy + dz * dz));
  };
  for (let i = 0; i <= last; i++) {
    let d0 = step(i - 1);
    let d1 = step(i);
    let d2 = step(i + 1);
    if (d1 < 1e-4) d1 = 1;
    if (d0 < 1e-4) d0 = d1;
    if (d2 < 1e-4) d2 = d1;
    for (let k = 0; k < 3; k++) {
      const x0 = at(i - 1, k);
      const x1 = at(i, k);
      const x2 = at(i + 1, k);
      const x3 = at(i + 2, k);
      const t1 = ((x1 - x0) / d0 - (x2 - x0) / (d0 + d1) + (x2 - x1) / d1) * d1;
      const t2 = ((x2 - x1) / d1 - (x3 - x1) / (d1 + d2) + (x3 - x2) / d2) * d1;
      const o = i * 12 + k * 4;
      c[o] = x1;
      c[o + 1] = t1;
      c[o + 2] = -3 * x1 + 3 * x2 - 2 * t1 - t2;
      c[o + 3] = 2 * x1 - 2 * x2 + t1 + t2;
    }
  }
  let px = 0;
  let py = 0;
  let pz = 0;
  const point = (t: number): void => {
    const p = (n - 1) * t;
    const i = Math.min(last, Math.floor(p));
    const w = p - i;
    const o = i * 12;
    px = c[o]! + w * (c[o + 1]! + w * (c[o + 2]! + w * c[o + 3]!));
    py = c[o + 4]! + w * (c[o + 5]! + w * (c[o + 6]! + w * c[o + 7]!));
    pz = c[o + 8]! + w * (c[o + 9]! + w * (c[o + 10]! + w * c[o + 11]!));
  };
  // How far along the line each of 200 even steps lies, to cut it into pieces of one length.
  const STEPS = 200;
  const far = new Float64Array(STEPS + 1);
  point(0);
  for (let i = 1; i <= STEPS; i++) {
    const x = px;
    const y = py;
    const z = pz;
    point(i / STEPS);
    far[i] = far[i - 1]! + Math.hypot(px - x, py - y, pz - z);
  }
  const length = far[STEPS]!;
  const pieces = Math.max(12, Math.round(length * 4));
  const rings = pieces + 1;
  const middle = new Float32Array(rings * 3);
  const normal = new Float32Array(rings * 3);
  const binormal = new Float32Array(rings * 3);
  // Direction of the line (t), and the two directions across it, carried along without twisting.
  let ax = 0;
  let ay = 0;
  let az = 0;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let r = 0, s = 0; r < rings; r++) {
    const want = (r / pieces) * length;
    while (s < STEPS && far[s + 1]! <= want) s++;
    const t =
      s >= STEPS || far[s]! === want
        ? s / STEPS
        : (s + (want - far[s]!) / (far[s + 1]! - far[s]!)) / STEPS;
    point(t);
    middle[r * 3] = px;
    middle[r * 3 + 1] = py;
    middle[r * 3 + 2] = pz;
    point(Math.max(0, t - 0.0001));
    const x = px;
    const y = py;
    const z = pz;
    point(Math.min(1, t + 0.0001));
    let tx = px - x;
    let ty = py - y;
    let tz = pz - z;
    const long = Math.hypot(tx, ty, tz) || 1;
    tx /= long;
    ty /= long;
    tz /= long;
    if (r === 0) {
      // Any direction across will do: from the axis the line runs along the least.
      const x0 = Math.abs(tx);
      const y0 = Math.abs(ty);
      const z0 = Math.abs(tz);
      const ex = x0 < y0 && x0 < z0 ? 1 : 0;
      const ez = z0 <= y0 && z0 <= x0 ? 1 : 0;
      const ey = ex || ez ? 0 : 1;
      let vx = ty * ez - tz * ey;
      let vy = tz * ex - tx * ez;
      let vz = tx * ey - ty * ex;
      const v = Math.hypot(vx, vy, vz) || 1;
      vx /= v;
      vy /= v;
      vz /= v;
      nx = ty * vz - tz * vy;
      ny = tz * vx - tx * vz;
      nz = tx * vy - ty * vx;
    } else {
      let vx = ay * tz - az * ty;
      let vy = az * tx - ax * tz;
      let vz = ax * ty - ay * tx;
      const v = Math.hypot(vx, vy, vz);
      if (v > Number.EPSILON) {
        vx /= v;
        vy /= v;
        vz /= v;
        const angle = Math.acos(Math.min(1, Math.max(-1, ax * tx + ay * ty + az * tz)));
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        const along = (vx * nx + vy * ny + vz * nz) * (1 - cos);
        const qx = nx * cos + (vy * nz - vz * ny) * sin + vx * along;
        const qy = ny * cos + (vz * nx - vx * nz) * sin + vy * along;
        const qz = nz * cos + (vx * ny - vy * nx) * sin + vz * along;
        nx = qx;
        ny = qy;
        nz = qz;
      }
    }
    normal[r * 3] = nx;
    normal[r * 3 + 1] = ny;
    normal[r * 3 + 2] = nz;
    binormal[r * 3] = ty * nz - tz * ny;
    binormal[r * 3 + 1] = tz * nx - tx * nz;
    binormal[r * 3 + 2] = tx * ny - ty * nx;
    ax = tx;
    ay = ty;
    az = tz;
  }
  return { rings, length, middle, normal, binormal };
}

/** A road as world points, from town to town. */
type Road = readonly [number, number][] | null;
type RoadPath = (a: string, b: string) => Road;

/** A route with its line, and what the line was made from. */
interface Line {
  shape: LineShape;
  /** The middle of its box: how far north it lies. */
  north: number;
  lift: number;
  road: Road;
}

/** The lines of one part of the world. */
interface Part {
  /** What it shows (to know whether it has to be made again). */
  key: string;
  mesh: THREE.Mesh;
  /** The middle of the part, to show the copy of the world nearest the camera. */
  x: number;
}

/** All trade routes shown on the map. */
export class TradeLines {
  readonly group = new THREE.Group();
  private readonly widen = { value: 1 };
  private readonly material = material(this.widen);
  private readonly lines = new Map<string, Line>();
  private readonly parts = new Map<string, Part>();
  /** The routes of each part, and the parts still to be made, the nearest last. */
  private wanted = new Map<string, { key: string; x: number; routes: TradeRouteView[] }>();
  private waiting: string[] = [];

  constructor(
    private readonly field: HeightField,
    private readonly cols: number,
    /** Land routes follow the roads between their towns when these are known, else run straight. */
    private readonly roadPath: RoadPath,
  ) {}

  /** Shows these routes (none: null). They are made in `work`, those near the camera first. */
  set(routes: readonly TradeRouteView[] | null, camX: number, camZ: number): void {
    this.wanted = new Map();
    const found = new Map<string, { x: number; z: number }>();
    const used = new Set<string>();
    for (const r of routes ?? []) {
      used.add(lineKey(r));
      const ax = r.from.col + 0.5;
      const bx = this.near(ax, r.to.col + 0.5);
      const bz = r.to.row + 0.5;
      const az = r.from.row + 0.5;
      if (Math.hypot(bx - ax, bz - az) < 0.5) continue;
      const c = Math.floor((ax + bx) / 2 / PART);
      const w = Math.floor((az + bz) / 2 / PART);
      const id = `${c},${w}`;
      let part = this.wanted.get(id);
      if (!part) {
        this.wanted.set(id, (part = { key: '', x: (c + 0.5) * PART, routes: [] }));
        found.set(id, { x: (c + 0.5) * PART, z: (w + 0.5) * PART });
      }
      part.routes.push(r);
      part.key += `${r.fromId},${r.toId},${r.kind},${r.value},${r.crossRealm},${r.mine};`;
    }
    for (const key of [...this.lines.keys()]) if (!used.has(key)) this.lines.delete(key);
    for (const [id, p] of [...this.parts])
      if (!this.wanted.has(id)) {
        this.group.remove(p.mesh);
        p.mesh.geometry.dispose();
        this.parts.delete(id);
      }
    this.waiting = [...this.wanted].flatMap(([id, p]) =>
      this.parts.get(id)?.key === p.key ? [] : [id],
    );
    const away = (id: string): number => {
      const at = found.get(id)!;
      const dx = Math.abs(at.x - camX) % this.cols;
      return Math.hypot(Math.min(dx, this.cols - dx), at.z - camZ);
    };
    this.waiting.sort((a, b) => away(b) - away(a));
  }

  /** Makes waiting parts until the clock says `until` (at least one). True when one was made. */
  work(until: number): boolean {
    let made = false;
    while (this.waiting.length && (!made || performance.now() < until)) {
      this.make(this.waiting.pop()!);
      made = true;
    }
    return made;
  }

  /** Thicker from afar, and each part in the copy of the world nearest the camera. */
  place(widen: number, wrapX: (x: number) => number): void {
    this.widen.value = widen;
    for (const p of this.parts.values()) {
      const x = wrapX(p.x) - p.x;
      if (p.mesh.position.x === x) continue;
      p.mesh.position.x = x;
      p.mesh.updateMatrix();
    }
  }

  /** Some roads have been laid since: lines that should follow them are made again. */
  roadsChanged(): void {
    for (const [id, p] of this.wanted)
      if (
        !this.waiting.includes(id) &&
        p.routes.some((r) => {
          const line = r.kind === 'land' ? this.lines.get(lineKey(r)) : undefined;
          return line !== undefined && !sameRoad(line.road, this.roadOf(r));
        })
      )
        this.waiting.unshift(id);
  }

  /** The ground has changed: every line is worked out again. */
  groundChanged(): void {
    this.lines.clear();
    this.waiting = [...this.wanted.keys()];
  }

  /** `x`, or its copy one world further, whichever is nearer to `from`. */
  private near(from: number, x: number): number {
    let to = x;
    while (to - from > this.cols / 2) to -= this.cols;
    while (from - to > this.cols / 2) to += this.cols;
    return to;
  }

  private roadOf(r: TradeRouteView): Road {
    if (r.kind !== 'land' || !r.fromId || !r.toId) return null;
    const road = this.roadPath(r.fromId, r.toId);
    return road && road.length > 1 ? road : null;
  }

  private lineOf(r: TradeRouteView): Line {
    const key = lineKey(r);
    const road = this.roadOf(r);
    const known = this.lines.get(key);
    if (known && sameRoad(known.road, road)) return known;
    const f = this.field;
    const ax = r.from.col + 0.5;
    const az = r.from.row + 0.5;
    const bx = this.near(ax, r.to.col + 0.5);
    const bz = r.to.row + 0.5;
    const dist = Math.hypot(bx - ax, bz - az);
    const pts: number[] = [];
    let lift = 0;
    if (road) {
      const shift = Math.round((ax - road[0]![0]) / this.cols) * this.cols;
      for (const [x, z] of road) pts.push(x + shift, groundAt(f, x + shift, z), z);
      lift = 0.05;
    } else if (r.kind === 'land') {
      const n = Math.max(8, Math.round(dist * 3));
      for (let i = 0; i <= n; i++) {
        const x = ax + (bx - ax) * (i / n);
        const z = az + (bz - az) * (i / n);
        pts.push(x, groundAt(f, x, z), z);
      }
      lift = 0.06;
    } else {
      // An arc over the sea, rising with the distance.
      const rise = 0.35 + dist * 0.06;
      const n = Math.max(16, Math.round(dist * 2));
      const from = groundAt(f, ax, az);
      const to = groundAt(f, bx, bz);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const y = (1 - t) * from + t * to + 0.05 + Math.sin(t * Math.PI) * rise;
        pts.push(ax + (bx - ax) * t, y, az + (bz - az) * t);
      }
    }
    const shape = lineShape(pts);
    let low = Infinity;
    let high = -Infinity;
    for (let i = 2; i < shape.middle.length; i += 3) {
      low = Math.min(low, shape.middle[i]!);
      high = Math.max(high, shape.middle[i]!);
    }
    const line = { shape, north: (low + high) / 2, lift, road };
    this.lines.set(key, line);
    return line;
  }

  private make(id: string): void {
    const want = this.wanted.get(id);
    if (!want) return;
    // From north to south, as the map draws everything that lets light through: where routes share a
    // road, the dashes of the nearest one are seen.
    const lines = want.routes
      .map((route) => ({ route, ...this.lineOf(route) }))
      .sort((a, b) => a.north - b.north);
    const rings = lines.reduce((a, l) => a + l.shape.rings, 0);
    const position = new Float32Array(rings * SIDES * 3);
    const across = new Float32Array(rings * SIDES * 3);
    const line = new Float32Array(rings * SIDES * 4);
    const corners = rings * SIDES;
    const pieces = rings - lines.length;
    const index =
      corners > 65_535 ? new Uint32Array(pieces * SIDES * 6) : new Uint16Array(pieces * SIDES * 6);
    const box = new THREE.Box3();
    let v = 0;
    let e = 0;
    for (const { route: r, shape, lift } of lines) {
      const radius = 0.035 + Math.min(0.07, r.value / 4000);
      const color = r.crossRealm ? 2 : r.kind === 'land' ? 0 : 1;
      const strength = r.mine === false ? FAINT : 1;
      const m = shape.middle;
      const n = shape.normal;
      const b = shape.binormal;
      for (let i = 0; i < shape.rings; i++) {
        const o = i * 3;
        box.expandByPoint(at.set(m[o]!, m[o + 1]!, m[o + 2]!));
        const along = (i / (shape.rings - 1)) * shape.length;
        for (let j = 0; j < SIDES; j++, v++) {
          const cos = COS[j]! * radius;
          const sin = SIN[j]! * radius;
          position[v * 3] = m[o]!;
          position[v * 3 + 1] = m[o + 1]!;
          position[v * 3 + 2] = m[o + 2]!;
          across[v * 3] = cos * n[o]! + sin * b[o]!;
          across[v * 3 + 1] = cos * n[o + 1]! + sin * b[o + 1]!;
          across[v * 3 + 2] = cos * n[o + 2]! + sin * b[o + 2]!;
          line[v * 4] = lift;
          line[v * 4 + 1] = along;
          line[v * 4 + 2] = color;
          line[v * 4 + 3] = strength;
          if (i === 0) continue;
          const right = v - SIDES;
          const next = j === SIDES - 1 ? v - SIDES + 1 : v + 1;
          index[e++] = right;
          index[e++] = v;
          index[e++] = next - SIDES;
          index[e++] = v;
          index[e++] = next;
          index[e++] = next - SIDES;
        }
      }
    }
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
    shape.setAttribute('aAcross', new THREE.BufferAttribute(across, 3));
    shape.setAttribute('aLine', new THREE.BufferAttribute(line, 4));
    shape.setIndex(new THREE.BufferAttribute(index, 1));
    shape.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    shape.boundingSphere.radius += (0.105 + 0.06) * THICKEST;
    const mesh = new THREE.Mesh(shape, this.material);
    mesh.renderOrder = 3;
    mesh.matrixAutoUpdate = false;
    const before = this.parts.get(id);
    this.parts.set(id, { key: want.key, mesh, x: want.x });
    this.group.add(mesh);
    if (before) {
      this.group.remove(before.mesh);
      before.mesh.geometry.dispose();
    }
  }
}

const lineKey = (r: TradeRouteView): string =>
  `${r.kind},${r.from.col},${r.from.row},${r.to.col},${r.to.row}`;

const sameRoad = (a: Road, b: Road): boolean =>
  a === b ||
  (!!a &&
    !!b &&
    a.length === b.length &&
    a.every((p, i) => p[0] === b[i]![0] && p[1] === b[i]![1]));

const at = new THREE.Vector3();
/** The corners around a line, as three.js sets them. */
const COS = Array.from({ length: SIDES }, (_, j) => -Math.cos((j / SIDES) * Math.PI * 2));
const SIN = Array.from({ length: SIDES }, (_, j) => Math.sin((j / SIDES) * Math.PI * 2));
