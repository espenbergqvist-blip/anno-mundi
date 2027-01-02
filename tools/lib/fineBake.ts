/**
 * The sums behind `tools/bake-relief-fine.ts`: the real elevation at FINE_PER samples per tile
 * edge, the smooth relief as the game draws it, and the difference between the two.
 */
import {
  FINE_BLOCK,
  FINE_PER,
  FINE_SIDE,
  encodeFine,
} from '../../packages/render3d/src/fineRelief.ts';
import { coneAt, coneHeight, CONES } from '../../packages/render3d/src/cones.ts';
import { boxBlur, decodeMetres } from '../../packages/render3d/src/heights.ts';
import { envelope, erode } from './erode.ts';

/** Which cells of a fine grid, and how much of each, lie under each sample of a coarser one. */
export function shares(n: number, cell: number, limit: number): { from: number; w: number[] }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = i * cell;
    const b = a + cell;
    const from = Math.floor(a + 1e-9);
    const w: number[] = [];
    for (let j = from; j < Math.min(limit, Math.ceil(b - 1e-9)); j++)
      w.push((Math.min(b, j + 1) - Math.max(a, j)) / cell);
    return { from, w };
  });
}

const spline = (t: number): number[] => {
  const s = 1 - t;
  return [
    (s * s * s) / 6,
    (3 * t * t * t - 6 * t * t + 4) / 6,
    (3 * s * s * s - 6 * s * s + 4) / 6,
    (t * t * t) / 6,
  ];
};

/**
 * A mean over 3.5 km rounds ridges off and fills narrow valleys. Here each sample on high ground
 * (against its surroundings) moves towards the highest point it covers, and each in a hollow
 * towards the lowest, so crests stay crests and valley floors stay open.
 */
export function crisp(
  mean: Float32Array,
  lowest: Int16Array,
  highest: Int16Array,
  w: number,
  h: number,
): void {
  const wide = boxBlur(boxBlur(mean, w, h, 3), w, h, 3);
  for (let i = 0; i < mean.length; i++) {
    const d = (mean[i]! - wide[i]!) / Math.max(60, highest[i]! - lowest[i]!) / 0.6;
    const t = Math.min(1, Math.abs(d));
    const k = 0.8 * t * t * (3 - 2 * t);
    mean[i]! += k * ((d > 0 ? highest[i]! : lowest[i]!) - mean[i]!);
  }
}

/** Where a river runs (1), in samples: there the valleys lie. `lines`: its points in tiles. */
export function rivers(
  lines: readonly { pts: readonly [number, number][] }[],
  cols: number,
  rows: number,
): Uint8Array {
  const W = cols * FINE_PER;
  const H = rows * FINE_PER;
  const out = new Uint8Array(W * H);
  for (const { pts } of lines)
    pts.forEach(([x, z], i) => {
      const [a, b] = pts[i + 1] ?? [x, z];
      for (let k = 0; k < 4; k++) {
        const px = (x + ((a - x) * k) / 4) * FINE_PER;
        const pz = (z + ((b - z) * k) / 4) * FINE_PER;
        // (Two samples wide, so that no slope runs over it between two corners.)
        for (const [dx, dz] of [
          [0, 0],
          [-1, 0],
          [0, -1],
          [-1, -1],
        ] as const) {
          const q = Math.round(pz) + dz;
          if (q >= 0 && q < H) out[q * W + ((((Math.round(px) + dx) % W) + W) % W)] = 1;
        }
      }
    });
  return out;
}

const ease = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/**
 * Gives the mountains the order that the eye looks for (see erode.ts): a few long ridges with their
 * spurs, and valleys that run together. Heights in metres; worked out in samples, as they are drawn.
 */
export function wear(
  height: Float32Array,
  kept: Float32Array,
  river: Uint8Array,
  cols: number,
  rows: number,
  say?: (what: string) => void,
): void {
  const W = cols * FINE_PER;
  const H = rows * FINE_PER;
  const k = FINE_PER / 3000;
  const z = height.map((v) => v * k);
  const on = new Uint8Array(W * H);
  // (The sea stays at nought: there the water runs to.)
  for (let i = 0; i < on.length; i++)
    on[i] =
      z[i]! > 0 && kept[Math.floor(i / W / FINE_PER) * cols + Math.floor((i % W) / FINE_PER)]! > 0
        ? 1
        : 0;
  const soft = (g: Float32Array, r: number) => boxBlur(boxBlur(g, W, H, r), W, H, r);
  const near = soft(z, 1);
  const floor = soft(envelope(near, W, H, 5, false), 3);
  const crest = soft(envelope(z, W, H, 4, true), 2);
  say?.('crests and floors');
  // (What is higher than the country round it grows a little more: a few peaks rule the range.)
  const wide = soft(crest, 14);
  const steepest = new Float32Array(W * H);
  for (let i = 0; i < z.length; i++) {
    if (!on[i]) continue;
    const relief = Math.max(0.01, crest[i]! - floor[i]!);
    // Where the land is high in truth the ridges rise, and where a valley lies in truth it stays one.
    const t = (near[i]! - floor[i]!) / relief;
    const top = crest[i]! + 0.2 * relief + 0.5 * Math.max(0, Math.min(3.5, crest[i]! - wide[i]!));
    const x = i % W;
    const y = Math.floor(i / W);
    const luck =
      0.5 +
      0.28 *
        Math.sin(x * 0.31 + 2.1 * Math.sin(y * 0.17)) *
        Math.sin(y * 0.27 + 1.7 * Math.sin(x * 0.13)) +
      0.22 * Math.sin(x * 0.83 + y * 0.61 + 2 * Math.sin(y * 0.41 - x * 0.2));
    crest[i] = floor[i]! + (top - floor[i]!) * ease(0.03, 0.4, t) * (0.78 + 0.36 * luck);
    // Rock stands steeper where ice has cut it.
    steepest[i] = 0.95 + 0.5 * ease(1300, 3400, top / k);
    // A river keeps the valley it has: everything round it drains to it.
    if (river[i]! > 0) {
      z[i] = Math.min(z[i]!, floor[i]! + 0.1 * relief);
      crest[i] = z[i]!;
    }
  }
  erode(
    { w: W, h: H, z, crest, floor, steepest, on },
    { rounds: ROUNDS, cut: 0.16, gather: 0.5, rise: 0.1 },
    (r) => r % 8 === 0 && say?.(`round ${r}`),
  );
  for (let i = 0; i < z.length; i++) if (on[i]) height[i] = z[i]! / k;
}
const ROUNDS = 45;

/** Cones with their place in tiles. */
export const conesAt = () => CONES.map((c) => ({ ...c, x: coneAt(c)[0], z: coneAt(c)[1] }));
/** Sets the great volcanoes on the land: the lumps round them sink, and each stands alone. */
export function raiseCones(
  height: Float32Array,
  cones: ReturnType<typeof conesAt>,
  W: number,
  H: number,
): void {
  for (const c of cones) {
    const R = c.radius * FINE_PER;
    const [x0, z0] = [c.x * FINE_PER - 0.5, c.z * FINE_PER - 0.5];
    const far = Math.ceil(R * 1.7);
    const i = (x: number, z: number) => Math.min(H - 1, Math.max(0, z)) * W + ((x + W) % W);
    // Its foot: what lies lowest but for a quarter, in a ring about it.
    const ring: number[] = [];
    for (let a = 0; a < 64; a++)
      for (const u of [0.9, 1.1, 1.3]) {
        const t = (a / 64) * 2 * Math.PI;
        const v =
          height[i(Math.round(x0 + Math.cos(t) * R * u), Math.round(z0 + Math.sin(t) * R * u))]!;
        if (v > 5) ring.push(v);
      }
    ring.sort((a, b) => a - b);
    const foot = ring[Math.floor(ring.length * 0.3)] ?? 0;
    for (let z = Math.floor(z0) - far; z <= z0 + far; z++)
      for (let x = Math.floor(x0) - far; x <= x0 + far; x++) {
        const [dx, dz] = [x - x0, z - z0];
        const a = Math.atan2(dz, dx);
        // (Sixteen gullies, none like the next, and a foot that runs in and out.)
        const own = c.lon * 3.1 + c.lat;
        const u =
          (Math.hypot(dx, dz) / R) *
          (1 + 0.06 * Math.sin(a * 3 + own) + 0.04 * Math.sin(a * 5 - own));
        const was = height[i(x, z)]!;
        if (was <= 0) continue;
        const gully = Math.sin(a * 16 + 2.2 * Math.sin(a * 3 + own) + 1.5 * u) * 0.5 + 0.5;
        const top =
          foot +
          3000 * (coneHeight(c, u) - 0.045 * gully * ease(0.1, 0.35, u) * (1 - ease(0.7, 1, u)));
        const low = foot + (was - foot) * ease(0.75, 1.6, u);
        height[i(x, z)] = u < 1 ? Math.max(top, Math.min(low, top + 300 * ease(0.5, 1, u))) : low;
      }
  }
}

/** The smooth relief in metres above the sea, as landform.ts draws it, at FINE_PER per tile. */
export function smoothRelief(
  relief: Uint8Array,
  cols: number,
  rows: number,
  per: number,
): Float32Array {
  const metres = Float32Array.from({ length: 256 }, (_, b) => Math.max(0, decodeMetres(b)));
  const bw = cols * per;
  const bh = rows * per;
  const W = cols * FINE_PER;
  const H = rows * FINE_PER;
  const wide = new Float32Array(W * bh);
  for (let x = 0; x < W; x++) {
    const f = ((x + 0.5) / FINE_PER) * per - 0.5;
    const x0 = Math.floor(f);
    const w = spline(f - x0);
    for (let i = 0; i < 4; i++) {
      const c = (x0 - 1 + i + bw) % bw;
      for (let y = 0; y < bh; y++) wide[y * W + x]! += w[i]! * metres[relief[y * bw + c]!]!;
    }
  }
  const out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) {
    const f = Math.min(bh - 1, Math.max(0, ((y + 0.5) / FINE_PER) * per - 0.5));
    const y0 = Math.floor(f);
    const w = spline(f - y0);
    for (let i = 0; i < 4; i++) {
      const r = Math.min(bh - 1, Math.max(0, y0 - 1 + i)) * W;
      for (let x = 0; x < W; x++) out[y * W + x]! += w[i]! * wide[r + x]!;
    }
  }
  return out;
}

/**
 * How much of the difference is kept, per tile (0–1): all of it where the ground is rugged, none on
 * plains (`low` metres of mean difference or less) and none out at sea.
 */
export function keep(
  diff: Float32Array,
  land: Uint8Array,
  cols: number,
  rows: number,
  low: number,
): Float32Array {
  const mean = new Float32Array(cols * rows);
  const W = cols * FINE_PER;
  for (let y = 0; y < rows * FINE_PER; y++)
    for (let x = 0; x < W; x++)
      mean[Math.floor(y / FINE_PER) * cols + Math.floor(x / FINE_PER)]! +=
        Math.abs(diff[y * W + x]!) / (FINE_PER * FINE_PER);
  const out = new Float32Array(cols * rows);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let near = false;
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const k = Math.min(rows - 1, Math.max(0, r + j)) * cols + ((c + i + cols) % cols);
          sum += mean[k]! * (2 - Math.abs(i)) * (2 - Math.abs(j));
          if (land[k]) near = true;
        }
      const t = Math.min(1, Math.max(0, sum / 16 / low - 1));
      out[r * cols + c] = near ? t * t * (3 - 2 * t) : 0;
    }
  return out;
}

/** The codes of one block: the difference times what is kept (blended between the tiles). */
export function blockOf(
  diff: Float32Array,
  kept: Float32Array,
  cols: number,
  rows: number,
  bx: number,
  by: number,
): Int8Array {
  const q = new Int8Array(FINE_SIDE * FINE_SIDE);
  const W = cols * FINE_PER;
  for (let y = 0; y < FINE_SIDE; y++) {
    const z = Math.min(rows - 1, Math.max(0, by * FINE_BLOCK + (y + 0.5) / FINE_PER - 0.5));
    const r = Math.floor(z);
    const v = z - r;
    const r0 = r * cols;
    const r1 = Math.min(rows - 1, r + 1) * cols;
    for (let x = 0; x < FINE_SIDE; x++) {
      const g = bx * FINE_BLOCK + (x + 0.5) / FINE_PER - 0.5;
      const c = Math.floor(g);
      const u = g - c;
      const c0 = (c + cols) % cols;
      const c1 = (c + 1) % cols;
      const k =
        (kept[r0 + c0]! * (1 - u) + kept[r0 + c1]! * u) * (1 - v) +
        (kept[r1 + c0]! * (1 - u) + kept[r1 + c1]! * u) * v;
      if (k > 0)
        q[y * FINE_SIDE + x] = encodeFine(k * diff[(by * FINE_SIDE + y) * W + bx * FINE_SIDE + x]!);
    }
  }
  return q;
}
