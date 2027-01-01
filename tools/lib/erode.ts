/**
 * Water and landslides, for the real ridges and valleys (bake-relief-fine.ts).
 *
 * Heights on this map are drawn nine times too tall for their width, so the real valleys of a range,
 * three or four kilometres apart, would stand side by side as needles. Here the land is worn into the
 * shape that country of such steepness would have: rain runs off along the real valleys, every stream
 * cuts as deep as the water it has gathered, and no slope stands steeper than rock can. Small ridges
 * melt into the large ones, valleys join up, and the peaks that are highest in truth stay the highest.
 * (The sums are those of Braun and Willett, "A very efficient O(n), implicit and parallel method to
 * solve the stream power equation", 2013: each place is worn towards the place its water runs to. Named from memory; the paper was not opened.)
 */
export interface Country {
  /** Grid size; it wraps east–west. All heights are in samples (one sample wide is one high). */
  w: number;
  h: number;
  /** The land as measured; what comes out is written over it. */
  z: Float32Array;
  /** The height every ridge strives for, and below which nothing is cut. */
  crest: Float32Array;
  floor: Float32Array;
  /** How steep a slope can stand, per place. */
  steepest: Float32Array;
  /** Where to work (1), and where the land stays as it is and water runs away (0). */
  on: Uint8Array;
}
export interface Wear {
  rounds: number;
  /** How hard the water cuts, and how much harder where more has gathered. */
  cut: number;
  gather: number;
  /** How quickly the land rises towards its crests in one round (0–1). */
  rise: number;
}

/** Wears the country down, and gives the water gathered at each place worked on (others 0). */
export function erode(c: Country, o: Wear, say?: (round: number) => void): Float32Array {
  const { w, h, z } = c;
  const at = new Int32Array(w * h).fill(-1);
  let n = 0;
  for (let i = 0; i < z.length; i++) if (c.on[i]) at[i] = n++;
  const cell = new Int32Array(n);
  for (let i = 0; i < z.length; i++) if (at[i]! >= 0) cell[at[i]!] = i;
  const to = new Int32Array(n);
  const run = new Float32Array(n);
  const first = new Int32Array(n);
  const next = new Int32Array(n);
  const order = new Int32Array(n);
  const water = new Float32Array(n);
  const D = Math.SQRT2;
  const turn = new Uint8Array(n);
  for (let k = 0; k < n; k++) turn[k] = (Math.imul(k ^ 0x5bd1e995, 0x85ebca6b) >>> 13) & 255;
  for (let round = 0; round < o.rounds; round++) {
    say?.(round);
    // Where the water of each place runs to: the steepest way down.
    first.fill(-1);
    for (let k = 0; k < n; k++) {
      const i = cell[k]!;
      const x = i % w;
      const e = x + 1 === w ? 1 - w : 1;
      const v = x ? -1 : w - 1;
      const up = i >= w ? -w : 0;
      const down = i < w * (h - 1) ? w : 0;
      const own = z[i]!;
      let best = 0;
      let way = -1;
      let far = 1;
      const look = (j: number, d: number) => {
        const s = (own - z[j]!) / d;
        if (s > best) {
          best = s;
          way = j;
          far = d;
        }
      };
      look(i + e, 1);
      look(i + v, 1);
      look(i + up, 1);
      look(i + down, 1);
      // (A little luck for the slanting ways, or every valley would run along the grid.)
      const d = D * (0.94 + 0.16 * (turn[k]! / 255));
      look(i + up + e, d);
      look(i + up + v, d);
      look(i + down + e, d);
      look(i + down + v, d);
      to[k] = way;
      run[k] = far === 1 ? 1 : D;
      const r = way >= 0 ? at[way]! : -1;
      if (r >= 0) {
        next[k] = first[r]!;
        first[r] = k;
      }
    }
    // From the mouths upstream.
    let last = 0;
    for (let k = 0; k < n; k++) {
      const r = to[k]! >= 0 ? at[to[k]!]! : -1;
      if (r < 0) order[last++] = k;
    }
    for (let q = 0; q < last; q++)
      for (let k = first[order[q]!]!; k >= 0; k = next[k]!) order[last++] = k;
    water.fill(1);
    for (let q = last - 1; q >= 0; q--) {
      const k = order[q]!;
      const r = to[k]! >= 0 ? at[to[k]!]! : -1;
      if (r >= 0) water[r]! += water[k]!;
    }
    for (let q = 0; q < last; q++) {
      const k = order[q]!;
      const i = cell[k]!;
      let y = z[i]! + Math.max(0, c.crest[i]! - z[i]!) * o.rise;
      if (to[k]! >= 0) {
        const below = z[to[k]!]!;
        const f = (o.cut * Math.pow(water[k]!, o.gather)) / run[k]!;
        y = Math.max((y + f * below) / (1 + f), Math.min(y, c.floor[i]!));
        y = Math.min(y, below + c.steepest[i]! * run[k]!);
      }
      z[i] = y;
    }
  }
  const out = new Float32Array(w * h);
  for (let k = 0; k < n; k++) out[cell[k]!] = water[k]!;
  return out;
}

/** The highest (or lowest) height within `rad` samples each way, softened at the same scale. */
export function envelope(
  z: Float32Array,
  w: number,
  h: number,
  rad: number,
  most: boolean,
): Float32Array {
  const pick = most ? Math.max : Math.min;
  // (Running extremes over a square, row by row and then column by column: van Herk's way.)
  const line = (n: number, get: (i: number) => number, put: (i: number, v: number) => void) => {
    const k = 2 * rad + 1;
    const len = n + 2 * rad;
    const a = new Float32Array(len);
    const b = new Float32Array(len);
    for (let i = 0; i < len; i++) {
      const v = get(i - rad);
      a[i] = i % k ? pick(a[i - 1]!, v) : v;
    }
    for (let i = len - 1; i >= 0; i--) {
      const v = get(i - rad);
      b[i] = i === len - 1 || i % k === k - 1 ? v : pick(b[i + 1]!, v);
    }
    for (let i = 0; i < n; i++) put(i, pick(b[i]!, a[i + k - 1]!));
  };
  const tmp = new Float32Array(z.length);
  const out = new Float32Array(z.length);
  for (let y = 0; y < h; y++)
    line(
      w,
      (i) => z[y * w + ((i + w) % w)]!,
      (i, v) => (tmp[y * w + i] = v),
    );
  for (let x = 0; x < w; x++)
    line(
      h,
      (i) => tmp[Math.min(h - 1, Math.max(0, i)) * w + x]!,
      (i, v) => (out[i * w + x] = v),
    );
  return out;
}
