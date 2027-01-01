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
import { boxBlur, decodeMetres } from '../../packages/render3d/src/heights.ts';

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

/**
 * Draws crests up to an edge: between samples 3.5 km apart a ridge would look like a pillow. Each
 * sample rises by half of how far it stands above its two neighbours across the ridge (the way in
 * which that is most); hollows go down a little, so that valleys keep their floors.
 */
export function edged(height: Float32Array, w: number, h: number): void {
  const was = height.slice();
  for (let y = 1; y < h - 1; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const v = was[i]!;
      if (v <= 0) continue;
      const e = x + 1 === w ? 1 - w : 1;
      const o = x ? -1 : w - 1;
      let most = 0;
      const look = (a: number, b: number, k: number) => {
        const c = (v - (was[i + a]! + was[i + b]!) / 2) * k;
        if (Math.abs(c) > Math.abs(most)) most = c;
      };
      look(e, o, 1);
      look(w, -w, 1);
      look(w + e, o - w, 0.7);
      look(w + o, e - w, 0.7);
      height[i] = Math.max(0, v + Math.max(-600, Math.min(900, most * (most > 0 ? 0.5 : 0.15))));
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
