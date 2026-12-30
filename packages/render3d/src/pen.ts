/**
 * A fast way to draw many small shapes into one model (Phase 18c): whole quarters of houses, walls
 * that follow the ground, streets and fields. Faces are written straight into one set of arrays,
 * in the layout of `part()` (geometry.ts), so the result merges with the other parts of a town.
 */
import * as THREE from 'three';
import { lin, SURFACE, type RGB } from './geometry.ts';
import { unseen } from './plainer.ts';

const TAU = Math.PI * 2;
/** The smallest patch drawn in a town seen from far away, in square town units (see plainer.ts). */
const LEAST_PATCH = 1.2e-5;
export type P3 = readonly [number, number, number];
type Ink = readonly [number, number, number, number];

type Sheets = [
  pos: Float32Array<ArrayBuffer>,
  nrm: Float32Array<ArrayBuffer>,
  col: Float32Array<ArrayBuffer>,
  srf: Float32Array<ArrayBuffer>,
];
/** Working sheets handed on from one town to the next, so building many makes little waste. */
const SHEETS: Sheets[] = [];
const blank = (): Sheets => [
  new Float32Array(9 * 4096),
  new Float32Array(9 * 4096),
  new Float32Array(9 * 4096),
  new Float32Array(3 * 4096),
];

export class Pen {
  private pos: Float32Array<ArrayBuffer>;
  private nrm: Float32Array<ArrayBuffer>;
  private col: Float32Array<ArrayBuffer>;
  private srf: Float32Array<ArrayBuffer>;
  private n = 0;
  /** Low graphics: the smallest things (back windows, battlements, fences) are left out. */
  plain = false;
  /** Speed pass 5: a town seen from far away, of simpler shapes (see plainer.ts). */
  far = false;
  /** Draws nothing (the finest things of a town seen from far away). */
  mute = false;
  /** Where the finest things go when set apart, so they can be left undrawn from far away. */
  apart: Pen | null = null;
  /** The pen for the finest things (this one, unless they are set apart). */
  get fine(): Pen {
    if (!this.apart) return this;
    this.apart.foot = this.foot;
    return this.apart;
  }
  /** Where the building being drawn meets the ground: its sides darken softly towards it. */
  foot = NaN;
  private readonly inks = new Map<RGB, Ink>();

  constructor() {
    [this.pos, this.nrm, this.col, this.srf] = SHEETS.pop() ?? blank();
  }

  /** Hands the sheets on (the pen, and geometry not yet copied by a merge, are done with). */
  free(): void {
    if (SHEETS.length < 4) SHEETS.push([this.pos, this.nrm, this.col, this.srf]);
    this.n = 0;
    [this.pos, this.nrm, this.col, this.srf] = [
      new Float32Array(),
      new Float32Array(),
      new Float32Array(),
      new Float32Array(),
    ];
  }

  /** Corners drawn so far. */
  get count(): number {
    return this.n;
  }

  private ink(c: RGB): Ink {
    let i = this.inks.get(c);
    if (!i) {
      const l = lin(c);
      this.inks.set(c, (i = [l[0], l[1], l[2], SURFACE.get(c) ?? 0]));
    }
    return i;
  }

  private room(k: number): void {
    if ((this.n + k) * 3 <= this.pos.length) return;
    const grow = (a: Float32Array): Float32Array<ArrayBuffer> => {
      const b = new Float32Array(a.length * 2);
      b.set(a);
      return b;
    };
    this.pos = grow(this.pos);
    this.nrm = grow(this.nrm);
    this.col = grow(this.col);
    this.srf = grow(this.srf);
  }

  /** A triangle, its corners anticlockwise as seen from outside; `k` lightens or darkens it. */
  tri(a: P3, b: P3, c: P3, color: RGB, k = 1): void {
    if (this.mute) return;
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (!(len > 1e-12)) return;
    nx /= len;
    ny /= len;
    nz /= len;
    this.room(3);
    const ink = this.ink(color);
    const side = ny < 0.85 && !Number.isNaN(this.foot);
    for (const p of [a, b, c]) {
      const i = this.n * 3;
      let q = k;
      if (side) {
        const t = Math.min(1, Math.max(0, (p[1] - this.foot) / 0.016));
        q = k * (0.6 + 0.4 * t * t * (3 - 2 * t));
      }
      this.pos[i] = p[0];
      this.pos[i + 1] = p[1];
      this.pos[i + 2] = p[2];
      this.nrm[i] = nx;
      this.nrm[i + 1] = ny;
      this.nrm[i + 2] = nz;
      this.col[i] = ink[0] * q;
      this.col[i + 1] = ink[1] * q;
      this.col[i + 2] = ink[2] * q;
      this.srf[this.n++] = ink[3];
    }
  }

  quad(a: P3, b: P3, c: P3, d: P3, color: RGB, k = 1): void {
    this.tri(a, b, c, color, k);
    this.tri(a, c, d, color, k);
  }

  /** A box standing on y (no underside; no top either, if it is null), turned by `rot`. */
  box(
    at: P3,
    w: number,
    h: number,
    d: number,
    rot: number,
    c: RGB,
    top: RGB | null = c,
    k = 1,
  ): void {
    const p = place(at, rot);
    let x = w / 2;
    let z = d / 2;
    if (this.far && unseen(w, h, d)) {
      // Of a chimney only a patch, about as large as what is seen of its top and sides together.
      const wider = Math.sqrt(1 + (0.2 * (w + d) * h) / (w * d));
      if (!top || w * d * wider * wider < LEAST_PATCH) return;
      x *= wider;
      z *= wider;
      return this.quad(p(-x, h, z), p(x, h, z), p(x, h, -z), p(-x, h, -z), top, k);
    }
    this.quad(p(-x, 0, z), p(x, 0, z), p(x, h, z), p(-x, h, z), c, k);
    this.quad(p(x, 0, -z), p(-x, 0, -z), p(-x, h, -z), p(x, h, -z), c, k);
    this.quad(p(x, 0, z), p(x, 0, -z), p(x, h, -z), p(x, h, z), c, k);
    this.quad(p(-x, 0, -z), p(-x, 0, z), p(-x, h, z), p(-x, h, -z), c, k);
    if (top) this.quad(p(-x, h, z), p(x, h, z), p(x, h, -z), p(-x, h, -z), top, k);
  }

  /** A ridge roof over w × d (ridge along the length w), its eaves reaching out by `over`. */
  gable(
    at: P3,
    w: number,
    d: number,
    h: number,
    rot: number,
    roof: RGB,
    wall: RGB,
    over = 0.003,
    k = 1,
  ): void {
    const p = place(at, rot);
    const x = w / 2;
    const xo = x + over * 0.7;
    const z = d / 2;
    const drop = (over / z) * h;
    this.quad(p(-xo, -drop, z + over), p(xo, -drop, z + over), p(xo, h, 0), p(-xo, h, 0), roof, k);
    this.quad(
      p(xo, -drop, -z - over),
      p(-xo, -drop, -z - over),
      p(-xo, h, 0),
      p(xo, h, 0),
      roof,
      k,
    );
    this.tri(p(x, 0, z), p(x, 0, -z), p(x, h * 0.97, 0), wall, k);
    this.tri(p(-x, 0, -z), p(-x, 0, z), p(-x, h * 0.97, 0), wall, k);
  }

  /** An East Asian roof: wide eaves, the slope easing outwards, a dark ridge. */
  eaves(at: P3, w: number, d: number, h: number, rot: number, roof: RGB, wall: RGB): void {
    const p = place(at, rot);
    const over = d * 0.26;
    const x = w / 2 + over * 0.55;
    const z = d / 2 + over;
    const m = d * 0.24;
    const hm = h * 0.52;
    const lift = h * 0.12;
    for (const s of [1, -1] as const) {
      const l = -x * s;
      const r = x * s;
      if (this.far) {
        // One slope for the two (it takes as much light as they do together), the dark ridge in it.
        this.quad(
          p(l, -0.0015 + lift, z * s),
          p(r, -0.0015 + lift, z * s),
          p(r * 0.94, h, 0),
          p(l * 0.94, h, 0),
          roof,
          0.985,
        );
        continue;
      }
      this.quad(
        p(l, -0.0015 + lift, z * s),
        p(r, -0.0015 + lift, z * s),
        p(r * 0.96, hm, m * s),
        p(l * 0.96, hm, m * s),
        roof,
      );
      this.quad(
        p(l * 0.96, hm, m * s),
        p(r * 0.96, hm, m * s),
        p(r * 0.94, h, 0),
        p(l * 0.94, h, 0),
        roof,
      );
    }
    const g = w / 2;
    this.tri(p(g, 0, d / 2), p(g, 0, -d / 2), p(g, h * 0.9, 0), wall);
    this.tri(p(-g, 0, -d / 2), p(-g, 0, d / 2), p(-g, h * 0.9, 0), wall);
    if (this.far) return;
    const top = p(0, h, 0);
    this.box([top[0], top[1] - 0.0008, top[2]], w * 1.02, 0.0022, 0.0022, rot, roof, roof, 0.6);
  }

  /** A hipped roof over w × d. */
  hip(at: P3, w: number, d: number, h: number, rot: number, roof: RGB, over = 0.003): void {
    const p = place(at, rot);
    const x = w / 2 + over;
    const z = d / 2 + over;
    const r = Math.max(0, x - z);
    this.quad(p(-x, 0, z), p(x, 0, z), p(r, h, 0), p(-r, h, 0), roof);
    this.quad(p(x, 0, -z), p(-x, 0, -z), p(-r, h, 0), p(r, h, 0), roof);
    this.tri(p(x, 0, z), p(x, 0, -z), p(r, h, 0), roof);
    this.tri(p(-x, 0, -z), p(-x, 0, z), p(-r, h, 0), roof);
  }

  /** A round wall (radii at foot and top), and optionally a flat top. */
  drum(at: P3, r0: number, r1: number, h: number, seg: number, c: RGB, top?: RGB, k = 1): void {
    const [x, y, z] = at;
    if (this.far) {
      const wide = 2 * Math.max(r0, r1);
      if (unseen(wide, h, wide)) return;
      // Half the sides, and as large as before when seen from above.
      const n = Math.max(4, 2 * Math.ceil(seg / 4));
      const wider = Math.sqrt((seg * Math.sin(TAU / seg)) / (n * Math.sin(TAU / n)));
      r0 *= wider;
      r1 *= wider;
      seg = n;
    }
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const b = ((i + 1) / seg) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const cb = Math.cos(b);
      const sb = Math.sin(b);
      const t0: P3 = [x + ca * r1, y + h, z + sa * r1];
      const t1: P3 = [x + cb * r1, y + h, z + sb * r1];
      const f1: P3 = [x + cb * r0, y, z + sb * r0];
      this.tri(f1, [x + ca * r0, y, z + sa * r0], t0, c, k);
      if (r1 > 0) this.tri(f1, t0, t1, c, k);
      if (top && r1 > 0) this.tri([x, y + h, z], t1, t0, top, k);
    }
  }

  /**
   * A tree or palm seen from far away: a leafy roof. Its underside is not seen, but it throws the
   * shadow (the sun's picture is drawn of the faces turned away from it).
   */
  crown(at: P3, r: number, h: number, c: RGB, k = 1): void {
    this.drum(at, r, 0, h, 4, c, undefined, k);
    const [x, y, z] = at;
    const s = r * 0.886;
    this.quad([x - s, y, z - s], [x + s, y, z - s], [x + s, y, z + s], [x - s, y, z + s], c, k);
  }

  /** A small bushy tree. */
  tree(at: P3, r: number, h: number, c: RGB, trunk: RGB, k = 1): void {
    const [x, y, z] = at;
    if (this.far) return this.crown([x, y + h * 0.55, z], r, h * 0.47, c, k * 1.05);
    this.drum([x, y, z], r * 0.14, r * 0.1, h * 0.5, 4, trunk);
    this.drum([x, y + h * 0.32, z], r * 0.55, r, h * 0.26, 6, c, undefined, k * 0.8);
    this.drum([x, y + h * 0.58, z], r, r * 0.62, h * 0.26, 6, c, undefined, k);
    this.drum([x, y + h * 0.84, z], r * 0.62, 0, h * 0.18, 6, c, undefined, k * 1.12);
  }

  /** A strip of ground along a line, `w` wide, laid over the land at `gy` + `lift`. */
  strip(
    pts: readonly (readonly [number, number])[],
    w: number,
    gy: (x: number, z: number) => number,
    lift: number,
    c: RGB,
    k = 1,
  ): void {
    let last: [P3, P3] | null = null;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)]!;
      const b = pts[Math.min(pts.length - 1, i + 1)]!;
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const ox = (-dz / len) * (w / 2);
      const oz = (dx / len) * (w / 2);
      const [x, z] = pts[i]!;
      const l: P3 = [x + ox, gy(x + ox, z + oz) + lift, z + oz];
      const r: P3 = [x - ox, gy(x - ox, z - oz) + lift, z - oz];
      if (last) this.quad(last[0], l, r, last[1], c, k);
      last = [l, r];
    }
  }

  /** A field or yard laid over the land: w × d, divided so it follows the ground. */
  drape(
    x: number,
    z: number,
    w: number,
    d: number,
    rot: number,
    gy: (x: number, z: number) => number,
    lift: number,
    c: RGB,
    k = 1,
    nx = 3,
    nz = 1,
  ): void {
    const p = place([x, 0, z], rot);
    const at = (i: number, j: number): P3 => {
      const q = p((i / nx - 0.5) * w, 0, (j / nz - 0.5) * d);
      return [q[0], gy(q[0], q[2]) + lift, q[2]];
    };
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        this.quad(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j), c, k);
  }

  /** What was drawn, on the pen's own sheets: merge or use it before `free`. */
  geometry(): THREE.BufferGeometry | null {
    if (!this.n) return null;
    const g = new THREE.BufferGeometry();
    const n = this.n;
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.subarray(0, n * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.nrm.subarray(0, n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col.subarray(0, n * 3), 3));
    g.setAttribute('wave', new THREE.BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('surf', new THREE.BufferAttribute(this.srf.subarray(0, n), 1));
    return g;
  }
}

/** Places local offsets (x along, y up, z across) at a point, turned by `rot` (as in `part`). */
export function place(at: P3, rot: number): (x: number, y: number, z: number) => P3 {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return (x, y, z) => [at[0] + x * c + z * s, at[1] + y, at[2] - x * s + z * c];
}
