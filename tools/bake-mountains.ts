/**
 * npm run bake-mountains — the mountain detail of the 3D map (Phase 18a, G1): a small square of
 * river-cut mountains that repeats without a seam. The real elevation gives every range its place
 * and height; this tile gives it ridges, spurs and ravines (packages/render3d/src/landform.ts).
 *
 * Made entirely here. Land rises steadily while rivers cut into it (the "stream power" law of
 * landscape evolution, solved downstream to upstream as Braun and Willett describe), so valleys
 * branch and ridges run between them as in real ranges. A fixed seed: the same every time.
 * Output: packages/render3d/assets/terrain/mountains.bin.gz (packed since speed pass 5), SIZE × SIZE
 * × 2 bytes: first all the heights (0 lowest, 255 highest), then all the ravines (0 none, 255 a deep
 * stream bed).
 */
import { gzipSync } from 'fflate';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const SIZE = 512;
const N = SIZE * SIZE;
const ROUNDS = 110;

let seed = 0x5eed1234;
function rnd(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Gradient noise that repeats every `period` cells. */
function gradientNoise(period: number): (x: number, y: number) => number {
  const g = new Float32Array(period * period * 2);
  for (let i = 0; i < period * period; i++) {
    const a = rnd() * Math.PI * 2;
    g[i * 2] = Math.cos(a);
    g[i * 2 + 1] = Math.sin(a);
  }
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  const m = (v: number) => ((v % period) + period) % period;
  return (x, y) => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const dot = (ix: number, iy: number) => {
      const k = m(y0 + iy) * period + m(x0 + ix);
      return g[k * 2]! * (fx - ix) + g[k * 2 + 1]! * (fy - iy);
    };
    const u = fade(fx);
    const a = dot(0, 0) * (1 - u) + dot(1, 0) * u;
    const b = dot(0, 1) * (1 - u) + dot(1, 1) * u;
    return a + (b - a) * fade(fy);
  };
}

const wrap = (i: number) => (i + SIZE) & (SIZE - 1);
const big = gradientNoise(3);
const mid = gradientNoise(8);
const fineN = gradientNoise(24);
const tiny = gradientNoise(96);
const h = new Float64Array(N);
const uplift = new Float32Array(N);
const outlet = new Uint8Array(N);
for (let y = 0; y < SIZE; y++)
  for (let x = 0; x < SIZE; x++) {
    const u = x / SIZE;
    const v = y / SIZE;
    const i = y * SIZE + x;
    // Main valleys: winding lines at the lowest level, where the rivers leave.
    const line = big(u * 3, v * 3) + mid(u * 8, v * 8) * 0.22 + fineN(u * 24, v * 24) * 0.05;
    outlet[i] = Math.abs(line) < 0.012 ? 1 : 0;
    uplift[i] = 0.7 + 0.9 * Math.min(1, Math.abs(line) * 3) + 0.5 * mid(u * 8 + 3.3, v * 8 + 1.7);
    h[i] = tiny(u * 96, v * 96) * 0.4 + rnd() * 0.4 + 0.5;
    if (outlet[i]) h[i] = 0;
  }

const DX = [1, -1, 0, 0, 1, 1, -1, -1];
const DY = [0, 0, 1, -1, 1, -1, 1, -1];
const receiver = new Int32Array(N);
const order = new Int32Array(N);
const area = new Float64Array(N);
const level = new Float64Array(N);
const seen = new Uint8Array(N);
// A binary heap of cells by water level (priority flood: every cell finds its way out).
const heap = new Int32Array(N + 1);
let size = 0;
const push = (i: number) => {
  let k = ++size;
  while (k > 1 && level[heap[k >> 1]!]! > level[i]!) {
    heap[k] = heap[k >> 1]!;
    k >>= 1;
  }
  heap[k] = i;
};
const pop = (): number => {
  const top = heap[1]!;
  const last = heap[size--]!;
  let k = 1;
  while (k * 2 <= size) {
    let c = k * 2;
    if (c < size && level[heap[c + 1]!]! < level[heap[c]!]!) c++;
    if (level[heap[c]!]! >= level[last]!) break;
    heap[k] = heap[c]!;
    k = c;
  }
  heap[k] = last;
  return top;
};
function route(): void {
  seen.fill(0);
  size = 0;
  let n = 0;
  for (let i = 0; i < N; i++)
    if (outlet[i]) {
      level[i] = h[i]!;
      receiver[i] = i;
      seen[i] = 1;
      push(i);
    }
  while (size) {
    const i = pop();
    order[n++] = i;
    const x = i & (SIZE - 1);
    const y = i >> 9;
    for (let d = 0; d < 8; d++) {
      const j = wrap(y + DY[d]!) * SIZE + wrap(x + DX[d]!);
      if (seen[j]) continue;
      seen[j] = 1;
      level[j] = Math.max(h[j]!, level[i]! + 1e-4);
      receiver[j] = i;
      push(j);
    }
  }
  // Where the ground falls more steeply another way, the stream takes that way.
  for (let i = 0; i < N; i++) {
    if (outlet[i] || level[i]! > h[i]!) continue;
    const x = i & (SIZE - 1);
    const y = i >> 9;
    let best = 0;
    for (let d = 0; d < 8; d++) {
      const j = wrap(y + DY[d]!) * SIZE + wrap(x + DX[d]!);
      const s = (level[i]! - level[j]!) / (d < 4 ? 1 : Math.SQRT2);
      if (s > best) {
        best = s;
        receiver[i] = j;
      }
    }
  }
  area.fill(1);
  for (let k = N - 1; k >= 0; k--) {
    const i = order[k]!;
    if (receiver[i] !== i) area[receiver[i]!]! += area[i]!;
  }
}
const K = 0.34;
const TALUS = 1.15;
for (let t = 0; t < ROUNDS; t++) {
  route();
  for (let k = 0; k < N; k++) {
    const i = order[k]!;
    const r = receiver[i]!;
    if (r === i) continue;
    const f = K * Math.pow(area[i]!, 0.45);
    const dist = (i & (SIZE - 1)) !== (r & (SIZE - 1)) && i >> 9 !== r >> 9 ? Math.SQRT2 : 1;
    h[i] = (h[i]! + uplift[i]! + (f / dist) * h[r]!) / (1 + f / dist);
    // Slopes steeper than loose rock can hold slide.
    h[i] = Math.min(h[i]!, h[r]! + TALUS * dist);
  }
}
route();
// A light smoothing rounds the single-cell steps.
let s = Float64Array.from(h);
for (let pass = 0; pass < 2; pass++) {
  const o = new Float64Array(N);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      let sum = s[y * SIZE + x]! * 4;
      for (let d = 0; d < 8; d++)
        sum += s[wrap(y + DY[d]!) * SIZE + wrap(x + DX[d]!)]! * (d < 4 ? 2 : 1);
      o[y * SIZE + x] = sum / 16;
    }
  s = o;
}
let lo = Infinity;
let hi = -Infinity;
let mean = 0;
for (const v of s) {
  lo = Math.min(lo, v);
  hi = Math.max(hi, v);
  mean += v / N;
}
const out = new Uint8Array(N * 2);
for (let i = 0; i < N; i++) {
  out[i] = Math.round(((s[i]! - lo) / (hi - lo)) * 255);
  out[N + i] = Math.round(255 * Math.min(1, Math.max(0, Math.log2(area[i]!) - 3) / 9));
}
const gz = gzipSync(out, { level: 9, mtime: 0 });
writeFileSync(join(ROOT, 'packages/render3d/assets/terrain/mountains.bin.gz'), gz);
console.log(
  `[mountains] ${SIZE}×${SIZE}, mean ${((mean - lo) / (hi - lo)).toFixed(3)}, ${(gz.length / 1024).toFixed(0)} KB compressed`,
);
