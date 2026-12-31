/**
 * How a wonder lies in its landscape (display only). The models (models*.ts) stand on a plate of
 * lawn or sand, which suits the card and the gallery; on the map that plate made them look like
 * tokens put down beside the town. Here the plate goes: what surrounds the main building is laid
 * over the land as it is, and only where the land slopes does an earthwork, sloping out gently and
 * coloured like the ground, carry the building.
 */
import * as THREE from 'three';
import { lin, type RGB } from '../geometry.ts';
import { named, S } from '../surfaces.ts';
import type { Pt } from '../townPlan.ts';
import { LEAF, type Parts, type Works } from './kit.ts';

export type Ground = (x: number, z: number) => number;
export type Soil = (x: number, z: number) => readonly [number, number, number] | null;

export interface Bed {
  /** Where it stands, its turn and its size, in town units. */
  x: number;
  z: number;
  rot: number;
  size: number;
  works: Works;
  gy: Ground;
  soil: Soil;
  /** Whether a place is water. */
  wet: (x: number, z: number) => boolean;
  /** Out in the water, whose surface lies at this height; or (null) across a river. */
  sea?: number | null | undefined;
  /** Seen from far away. */
  far: boolean;
}

export interface Bedded {
  parts: Parts;
  /** Parts that took the place of others (their finer triangles follow the ground). */
  of: Map<THREE.BufferGeometry, THREE.BufferGeometry>;
  /** The height of the ground with its earthwork. */
  ground: Ground;
  /** The middle of its front, and a point clear of all of it before that. */
  front: Pt;
  before: Pt;
  /** How far from its middle it reaches. */
  reach: number;
}

const SKY = new THREE.Vector3(0, 1, 0);
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
/** A fixed, wandering number between 0 and 1. */
const uneven = (x: number, z: number) =>
  0.5 +
  0.25 * Math.sin(x * 61 + 2.1 * Math.sin(z * 47)) +
  0.25 * Math.sin(z * 83 + 1.7 * Math.sin(x * 39 + 1));

interface Plate {
  g: THREE.BufferGeometry;
  b: THREE.Box3;
  area: number;
  round: boolean;
  kind: 'water' | 'turf' | 'earth' | 'stone';
}

/** The wide thin plates at a model's foot, and what they are made of. */
function platesOf(parts: Parts, feet: THREE.Box3, k: number): Plate[] {
  const all = (feet.max.x - feet.min.x) * (feet.max.z - feet.min.z);
  const out: Plate[] = [];
  for (const g of parts) {
    const b = g.boundingBox!;
    const [w, d] = [b.max.x - b.min.x, b.max.z - b.min.z];
    if (b.min.y > 0.0045 * k || b.max.y - b.min.y > 0.009 * k || w * d < all * 0.2) continue;
    const p = g.getAttribute('position');
    const c = g.getAttribute('color');
    const [r, gr, bl] = [c.getX(0), c.getY(0), c.getZ(0)];
    let round = true;
    for (let i = 0; i < p.count && round; i++) {
      const u = ((p.getX(i) - b.min.x) / w) * 2 - 1;
      const v = ((p.getZ(i) - b.min.z) / d) * 2 - 1;
      round = u * u + v * v < 1.35;
    }
    const kind =
      bl > r * 1.4
        ? 'water'
        : g.getAttribute('surf').getX(0) > 0.5
          ? 'stone'
          : gr > r * 0.95
            ? 'turf'
            : 'earth';
    out.push({ g, b, area: w * d, round, kind });
  }
  return out;
}

/** Lays a finished model (its parts about its own middle) into the land. */
export function bedded(list: Parts, o: Bed): Bedded {
  const k = o.size;
  const feet = new THREE.Box3();
  for (const g of list) {
    g.computeBoundingBox();
    feet.union(g.boundingBox!);
  }
  const all = (feet.max.x - feet.min.x) * (feet.max.z - feet.min.z);
  const atSea = o.sea !== undefined;
  const plates = platesOf(list, feet, k);
  const waters = plates.filter((p) => p.kind === 'water');
  const pool = Math.max(0, ...waters.map((p) => p.area));
  const gone = new Set<THREE.BufferGeometry>();
  const lawns = new Set<THREE.BufferGeometry>();
  for (const p of plates) {
    const natural = p.kind === 'turf' || p.kind === 'earth';
    if (atSea) {
      // The sea is there already.
      if (p.kind === 'water' || (natural && p.area > pool && pool > 0)) gone.add(p.g);
    } else if (natural) {
      // An island in a moat or a pond stays, as part of the land.
      if (p.area < pool) lawns.add(p.g);
      else if (p.kind === 'turf' || p.round || p.area > all * 0.72) gone.add(p.g);
    }
  }

  const [cos, sin] = [Math.cos(o.rot), Math.sin(o.rot)];
  const out = (x: number, z: number): Pt => [o.x + x * cos + z * sin, o.z - x * sin + z * cos];

  // The part that must stand level: what was built, and still water.
  const w = o.works;
  const core = {
    x0: ((w.x ?? 0) - w.w) * k,
    x1: ((w.x ?? 0) + w.w) * k,
    z0: ((w.z ?? 0) - w.d) * k,
    z1: ((w.z ?? 0) + w.d) * k,
  };
  if (!atSea)
    for (const { b } of waters) {
      core.x0 = Math.min(core.x0, b.min.x);
      core.x1 = Math.max(core.x1, b.max.x);
      core.z0 = Math.min(core.z0, b.min.z);
      core.z1 = Math.max(core.z1, b.max.z);
    }
  // (A little to spare, so that its very edge is level too.)
  core.x0 -= 0.01;
  core.x1 += 0.01;
  core.z0 -= 0.01;
  core.z1 += 0.01;
  let [lo, hi] = [Infinity, -Infinity];
  for (let i = 0; i <= 6; i++)
    for (let j = 0; j <= 6; j++) {
      const y = o.gy(
        ...out(core.x0 + ((core.x1 - core.x0) * i) / 6, core.z0 + ((core.z1 - core.z0) * j) / 6),
      );
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
  const level = typeof o.sea === 'number' ? o.sea : Math.min(hi, o.gy(o.x, o.z) + 0.07);
  // The bank runs out over more than twice its height.
  const run = Math.min(0.14, Math.max(0.03, (level - lo) * 2.6));
  /** The height of the ground, earthwork and all, at a place of the model. */
  const height = (x: number, z: number): number => {
    const y = o.gy(...out(x, z));
    if (level <= y) return y;
    const [dx, dz] = [Math.max(core.x0 - x, 0, x - core.x1), Math.max(core.z0 - z, 0, z - core.z1)];
    if (typeof o.sea === 'number') return level;
    if (dx >= run || dz >= run) return y;
    return y + (level - y) * (1 - smooth(Math.hypot(dx, dz) / run));
  };
  const near = sampled(height, feet);
  const slope = (x: number, z: number): [number, number, number] => {
    const e = 0.006;
    const nx = -(height(x + e, z) - height(x - e, z)) / (2 * e);
    const nz = -(height(x, z + e) - height(x, z - e)) / (2 * e);
    const l = Math.hypot(nx, 1, nz);
    return [nx / l, 1 / l, nz / l];
  };

  const leaf = lin(LEAF);
  let far2 = 0;
  const parts: Parts = [];
  const of = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const g0 of list) {
    if (gone.has(g0)) continue;
    const b = g0.boundingBox!;
    const plate = plates.find((p) => p.g === g0);
    const wide = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    const inCore =
      b.min.x >= core.x0 && b.max.x <= core.x1 && b.min.z >= core.z0 && b.max.z <= core.z1;
    const g = wide > 0.02 * k && !inCore && !o.far ? finer(g0, near, plate ? 0.02 : 0.1) : g0;
    if (g !== g0) of.set(g, g0);
    const data = (name: string) => g.getAttribute(name).array as Float32Array;
    const [p, n, c, surf] = [data('position'), data('normal'), data('color'), data('surf')];
    const high = b.max.y - b.min.y;
    // Hills and knolls beside the building rise out of the land in its own colour.
    const hill =
      !plate &&
      !inCore &&
      surf[0]! < 0.5 &&
      wide > 0.045 * k &&
      high > 0.014 * k &&
      b.min.y < 0.004 * k &&
      c[2]! < c[0]! * 1.4;
    if (Math.abs(c[0]! - leaf[0]) + Math.abs(c[1]! - leaf[1]) < 1e-3) surf.fill(S.field);
    /** Colours a corner like the ground beneath it, `u` 0 not at all … 1 wholly. */
    const earthen = (i: number, x: number, z: number, u: number): boolean => {
      const own = o.soil(...out(x, z));
      if (own) for (let j = 0; j < 3; j++) c[i + j]! += (own[j]! - c[i + j]!) * u;
      return own !== null;
    };
    const pond = plate?.kind === 'water' && plate.round;
    const land = hill || lawns.has(g0);
    // A court is trodden out into the grass: its edges are lost in the ground.
    const court = !land && plate && plate.kind !== 'water' && !pool && !inCore;
    for (let i = 0; i < p.length; i += 3) {
      let [x, z] = [p[i]!, p[i + 2]!];
      const y = p[i + 1]!;
      if (pond) {
        // A pond, not a dish: its bank wanders in and out.
        const [mx, mz] = [(b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2];
        const a = Math.atan2((z - mz) / (b.max.z - b.min.z), (x - mx) / (b.max.x - b.min.x));
        const s = 0.93 + 0.045 * Math.sin(a * 3 + 1) + 0.03 * Math.sin(a * 7 + k * 9);
        [x, z] = [mx + (x - mx) * s, mz + (z - mz) * s];
      }
      if (land) {
        const u = hill ? smooth((y - b.min.y) / (high * 0.9)) * 0.8 : 0;
        if (earthen(i, x, z, 1 - u)) surf[i / 3] = S.ground;
      } else if (court) {
        const e = Math.min(x - b.min.x, b.max.x - x, z - b.min.z, b.max.z - z) / (0.03 * k);
        const u = 1 - smooth(e);
        if (u > 0.01) earthen(i, x, z, u * (0.45 + 0.55 * uneven(...out(x, z))));
      }
      if (plate && n[i + 1]! > 0.95) n.set(slope(x, z), i);
      far2 = Math.max(far2, x * x + z * z);
      // (The foot of a hill reaches down into the land, which may curve away between its corners.)
      p[i + 1] = near(x, z) + (hill && y < b.min.y + 0.002 ? y - 0.012 : y);
      [p[i], p[i + 2]] = out(x, z);
      const [nx, nz] = [n[i]!, n[i + 2]!];
      n[i] = nx * cos + nz * sin;
      n[i + 2] = nz * cos - nx * sin;
    }
    parts.push(g);
  }
  if (!atSea) {
    const bank = earthwork(core, run, level - lo, height, slope, out, o);
    if (bank) parts.push(bank);
  }
  const front = out((w.x ?? 0) * k, ((w.z ?? 0) + w.d) * k + 0.004);
  return {
    parts,
    of,
    ground: (x, z) => {
      if (atSea) return o.gy(x, z);
      const [dx, dz] = [x - o.x, z - o.z];
      return height(dx * cos - dz * sin, dx * sin + dz * cos);
    },
    front,
    before: out((w.x ?? 0) * k, feet.max.z + 0.012),
    reach: Math.sqrt(far2),
  };
}

/**
 * The ground under a model, read off a fine grid: a model has some 50,000 corners, and asking the land
 * for each of them took three times as long as all the rest of its town.
 */
function sampled(height: Ground, feet: THREE.Box3): Ground {
  const cell = 0.008;
  const [x0, z0] = [feet.min.x - cell, feet.min.z - cell];
  const nx = Math.ceil((feet.max.x - x0) / cell) + 2;
  const nz = Math.ceil((feet.max.z - z0) / cell) + 2;
  const y = new Float32Array(nx * nz);
  for (let j = 0, i = 0; j < nz; j++)
    for (let k = 0; k < nx; k++) y[i++] = height(x0 + k * cell, z0 + j * cell);
  return (x, z) => {
    const [fx, fz] = [(x - x0) / cell, (z - z0) / cell];
    const [k, j] = [Math.floor(fx), Math.floor(fz)];
    if (k < 0 || j < 0 || k >= nx - 1 || j >= nz - 1) return height(x, z);
    const [u, v, i] = [fx - k, fz - j, j * nx + k];
    return (
      (y[i]! * (1 - u) + y[i + 1]! * u) * (1 - v) + (y[i + nx]! * (1 - u) + y[i + nx + 1]! * u) * v
    );
  };
}

/** The bank that carries a building where the land falls away beneath it. */
function earthwork(
  core: { x0: number; x1: number; z0: number; z1: number },
  run: number,
  deep: number,
  height: Ground,
  slope: (x: number, z: number) => [number, number, number],
  out: (x: number, z: number) => Pt,
  o: Bed,
): THREE.BufferGeometry | null {
  if (deep < 0.0015) return null;
  const [x0, z0] = [core.x0 - run, core.z0 - run];
  const [w, d] = [core.x1 + run - x0, core.z1 + run - z0];
  const step = o.far ? 0.04 : 0.018;
  const [nx, nz] = [Math.ceil(w / step), Math.ceil(d / step)];
  const at = Array.from({ length: (nx + 1) * (nz + 1) }, (_, i) => {
    const [x, z] = [x0 + (w * (i % (nx + 1))) / nx, z0 + (d * Math.floor(i / (nx + 1))) / nz];
    const [wx, wz] = out(x, z);
    const y = o.gy(wx, wz);
    const t = height(x, z);
    const up = t - y;
    // (Where nothing was raised it dips under the land, so that no edge shows.)
    return { x, z, wx, wz, y: up > 0.0008 ? t + 0.0004 : y - 0.0035, up };
  });
  const pos: number[] = [];
  const nrm: number[] = [];
  const col: number[] = [];
  const put = (v: (typeof at)[number]) => {
    pos.push(v.wx, v.y, v.wz);
    const q = new THREE.Vector3(...slope(v.x, v.z)).applyAxisAngle(SKY, o.rot);
    nrm.push(q.x, q.y, q.z);
    col.push(...(o.soil(v.wx, v.wz) ?? [0.2, 0.22, 0.1]));
  };
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      for (const [p, q, r] of [
        [a, a + nx + 1, a + 1],
        [a + 1, a + nx + 1, a + nx + 2],
      ] as const) {
        const three = [at[p]!, at[q]!, at[r]!];
        if (three.every((v) => v.up < 0.0008 || o.wet(v.wx, v.wz))) continue;
        three.forEach(put);
      }
    }
  if (!pos.length) return null;
  const g = new THREE.BufferGeometry();
  const n = pos.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3));
  g.setAttribute('wave', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(n).fill(S.ground), 1));
  return g;
}

/**
 * The same shape with its long faces halved until they follow the ground; where the ground is even
 * they stay as they are (`g` itself, if all of them do). No side longer than `most` is left as it is
 * over uneven ground.
 */
function finer(g: THREE.BufferGeometry, height: Ground, most: number): THREE.BufferGeometry {
  const names = ['position', 'normal', 'color', 'wave', 'surf'];
  const src = names.map((k) => g.getAttribute(k) as THREE.BufferAttribute);
  const SIZE = [3, 3, 3, 1, 1];
  const start = [0, 3, 6, 9, 10];
  type V = number[];
  const out: V[] = [];
  let split = false;
  const mid = (a: V, b: V): V => a.map((v, i) => (v + b[i]!) / 2);
  const bent = (a: V, b: V, l: number): boolean => {
    const [ya, yb] = [height(a[0]!, a[2]!), height(b[0]!, b[2]!)];
    const at = (t: number) => height(a[0]! + (b[0]! - a[0]!) * t, a[2]! + (b[2]! - a[2]!) * t);
    const off = (t: number) => Math.abs(at(t) - ya - (yb - ya) * t);
    return Math.max(off(0.5), l > 0.06 ? Math.max(off(0.25), off(0.75)) : 0) > 0.0007;
  };
  const cut = (a: V, b: V, c: V, depth: number): void => {
    const l = [a, b, c].map((p, i) => {
      const q = [b, c, a][i]!;
      return Math.hypot(p[0]! - q[0]!, p[2]! - q[2]!);
    });
    const i = l.indexOf(Math.max(...l));
    const long = l[i]!;
    const [p, q, r] = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ][i] as [V, V, V];
    if (
      depth > 9 ||
      long < 0.016 ||
      !((long > most && most < 0.05) || bent(a, b, l[0]!) || bent(b, c, l[1]!) || bent(c, a, l[2]!))
    ) {
      out.push(a, b, c);
      return;
    }
    split = true;
    const m = mid(p, q);
    cut(p, m, r, depth + 1);
    cut(m, q, r, depth + 1);
  };
  const p = src[0]!.array;
  // (Most shapes stand on even ground: seen before anything is copied.)
  let even = most > 0.05;
  for (let i = 0; i < p.length && even; i += 9)
    for (let j = 0; j < 3 && even; j++) {
      const [a, b] = [i + j * 3, i + ((j + 1) % 3) * 3];
      const l = Math.hypot(p[a]! - p[b]!, p[a + 2]! - p[b + 2]!);
      even = l < 0.016 || !bent([p[a]!, 0, p[a + 2]!], [p[b]!, 0, p[b + 2]!], l);
    }
  if (even) return g;
  const read = (i: number): V =>
    src.flatMap((a, j) => Array.from({ length: SIZE[j]! }, (_, c) => a.array[i * SIZE[j]! + c]!));
  for (let i = 0; i < src[0]!.count; i += 3) cut(read(i), read(i + 1), read(i + 2), 0);
  if (!split) return g;
  const r = new THREE.BufferGeometry();
  names.forEach((k, j) => {
    const a = new Float32Array(out.length * SIZE[j]!);
    out.forEach((v, i) => {
      for (let c = 0; c < SIZE[j]!; c++) a[i * SIZE[j]! + c] = v[start[j]! + c]!;
    });
    r.setAttribute(k, new THREE.BufferAttribute(a, SIZE[j]!));
  });
  return r;
}

/** Trees round a wonder, as they grow in its climate. */
export type Tree = 'round' | 'conifer' | 'cypress' | 'palm' | 'dry';
export function treesOf(
  lat: number,
  height: number,
  soil: readonly [number, number, number] | null,
): { kinds: Tree[]; n: number } {
  const a = Math.abs(lat);
  // (Yellow ground is desert or dry steppe.)
  const dry = soil ? soil[0] > soil[1] * 1.12 : false;
  const steppe = soil ? soil[0] > soil[1] * 1.01 : false;
  if (dry) return a < 36 ? { kinds: ['palm', 'dry'], n: 7 } : { kinds: ['dry'], n: 4 };
  if (height > 0.8 || a > 57) return { kinds: ['conifer'], n: 10 };
  if (steppe) return { kinds: a < 36 ? ['round', 'palm', 'dry'] : ['round', 'dry'], n: 8 };
  if (a < 22) return { kinds: ['round', 'palm', 'round'], n: 16 };
  if (a < 44 && a > 30) return { kinds: ['round', 'cypress', 'round'], n: 14 };
  return { kinds: a > 48 ? ['round', 'round', 'conifer'] : ['round'], n: 14 };
}

/** The colour of a trodden path. */
export const PATH: RGB = named([152, 128, 94], S.land);
