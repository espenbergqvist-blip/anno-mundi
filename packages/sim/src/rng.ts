/**
 * xoshiro128** seeded PRNG (Blackman and Vigna), integer-only.
 * State is four unsigned 32-bit words, stored as a plain array so it
 * serialises into saves and the state hash.
 */
export type RngState = readonly [number, number, number, number];

/** splitmix32 step: returns [nextSeed, output]. */
function splitmix32(seed: number): [number, number] {
  const next = (seed + 0x9e3779b9) >>> 0;
  let z = next;
  z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
  z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
  z = (z ^ (z >>> 16)) >>> 0;
  return [next, z];
}

export function seedRng(seed: number): RngState {
  if (!Number.isSafeInteger(seed)) throw new Error(`seed must be an integer, got ${seed}`);
  let s = seed >>> 0;
  const words: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [next, out] = splitmix32(s);
    s = next;
    words.push(out);
  }
  // xoshiro must not start from all zeros; splitmix32 makes this practically impossible.
  if (isAllZero(words)) words[0] = 1;
  return words as unknown as RngState;
}

function isAllZero(words: readonly number[]): boolean {
  for (const w of words) if (w !== 0) return false;
  return true;
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

/** Returns [uint32 output, next state]. Pure: never mutates its input. */
export function nextU32(state: RngState): [number, RngState] {
  const [s0, s1, s2, s3] = state;
  const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
  const t = (s1 << 9) >>> 0;
  let n2 = (s2 ^ s0) >>> 0;
  let n3 = (s3 ^ s1) >>> 0;
  const n1 = (s1 ^ n2) >>> 0;
  const n0 = (s0 ^ n3) >>> 0;
  n2 = (n2 ^ t) >>> 0;
  n3 = rotl(n3, 11);
  return [result, [n0, n1, n2, n3]];
}

/**
 * Uniform integer in [0, n) without modulo bias (rejection sampling).
 * n must be a positive integer no larger than 2^32.
 */
export function nextInt(state: RngState, n: number): [number, RngState] {
  if (!Number.isSafeInteger(n) || n <= 0 || n > 0x100000000) {
    throw new Error(`nextInt bound must be an integer in 1..2^32, got ${n}`);
  }
  const limit = 0x100000000 - (0x100000000 % n);
  let s = state;
  for (;;) {
    const [v, next] = nextU32(s);
    s = next;
    if (v < limit) return [v % n, s];
  }
}

/** True with probability bp / 10000 (basis points). */
export function rollBp(state: RngState, bp: number): [boolean, RngState] {
  const [v, next] = nextInt(state, 10000);
  return [v < bp, next];
}

/**
 * Derived stream for previews and AI estimates: mixes the game RNG with a
 * salt WITHOUT advancing the game RNG. Same inputs → same stream.
 */
export function deriveRng(state: RngState, salt: number): RngState {
  let h = (salt >>> 0) ^ 0x5bd1e995;
  const words: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [next, out] = splitmix32((h ^ (state[i] ?? 0)) >>> 0);
    h = next;
    words.push(out);
  }
  if (isAllZero(words)) words[0] = 1;
  return words as unknown as RngState;
}
