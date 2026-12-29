import { sortedIds } from './util/sortedIds.ts';
import type { Steps } from './util/steps.ts';

/**
 * Canonical serialisation: object keys sorted, no whitespace. Only strings,
 * booleans, null, safe integers, arrays and plain objects are allowed, which
 * also enforces the integers-only state rule (a fraction throws here).
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  switch (typeof value) {
    case 'string':
      return JSON.stringify(value);
    case 'boolean':
      return value ? 'true' : 'false';
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new Error(`non-integer number in state: ${value}`);
      }
      return Object.is(value, -0) ? '0' : String(value);
    case 'object': {
      if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
      const rec = value as Record<string, unknown>;
      const parts: string[] = [];
      for (const k of sortedIds(rec)) {
        const v = rec[k];
        if (v === undefined) continue;
        parts.push(`${JSON.stringify(k)}:${canonicalJson(v)}`);
      }
      return `{${parts.join(',')}}`;
    }
    default:
      throw new Error(`unsupported value in state: ${typeof value}`);
  }
}

/**
 * FNV-1a 64-bit over the UTF-16 code units of a string, computed in two
 * 32-bit halves with Math.imul. Returns 16 lowercase hex digits.
 */
export function fnv1a64(text: string): string {
  // offset basis 0xcbf29ce484222325, prime 0x100000001b3
  let hi = 0xcbf29ce4;
  let lo = 0x84222325;
  for (let i = 0; i < text.length; i++) {
    lo = (lo ^ text.charCodeAt(i)) >>> 0;
    // (hi:lo) * (0x100:0x000001b3)
    const loMul = lo * 0x1b3; // < 2^41, exact in a double
    const newLo = loMul >>> 0;
    const carry = Math.floor(loMul / 0x100000000);
    const newHi = (Math.imul(hi, 0x1b3) + ((lo << 8) >>> 0) + carry) >>> 0;
    hi = newHi;
    lo = newLo;
  }
  return hi.toString(16).padStart(8, '0') + lo.toString(16).padStart(8, '0');
}

/**
 * `fnv1a64(canonicalJson(state))`, worked out without building the text.
 *
 * Speed pass 2 (December 2026): the canonical text of a whole-world state is several megabytes, and
 * building it and then reading it back cost about 40 ms per save, most of it making and clearing
 * away short strings. This walks the state in the same order and feeds the same characters straight
 * into the same FNV-1a, kept in four 16-bit pieces so every step is small-integer arithmetic. The
 * answer is identical (tested against the two-step form on random values and on real games).
 */
export function hashState(state: unknown): string {
  h0 = 0x2325;
  h1 = 0x8422;
  h2 = 0x9ce4;
  h3 = 0xcbf2;
  walk(state);
  return hex4(h3) + hex4(h2) + hex4(h1) + hex4(h0);
}

/** How many entries of a long record are read between two pauses. */
const LOT = 64;

/**
 * `hashState` in pieces (speed pass 4, December 2026): the same answer, with a pause possible after
 * every field of the state and every few entries of its long records. The running value is put
 * back before each piece, so other fingerprints may be worked out in between.
 */
export function* hashStateSteps(state: unknown): Steps<string> {
  let at: [number, number, number, number] = [0x2325, 0x8422, 0x9ce4, 0xcbf2];
  const piece = (work: () => void): void => {
    [h0, h1, h2, h3] = at;
    work();
    at = [h0, h1, h2, h3];
  };
  yield* walkSteps(state, 2, piece);
  return hex4(at[3]) + hex4(at[2]) + hex4(at[1]) + hex4(at[0]);
}

function* walkSteps(value: unknown, depth: number, piece: (work: () => void) => void): Steps<void> {
  if (depth <= 0 || typeof value !== 'object' || value === null || Array.isArray(value)) {
    piece(() => walk(value));
    return;
  }
  const rec = value as Record<string, unknown>;
  const keys = sortedIds(rec).filter((k) => rec[k] !== undefined);
  piece(() => feed(0x7b)); // {
  if (depth > 1)
    for (let i = 0; i < keys.length; i++) {
      piece(() => {
        if (i > 0) feed(0x2c); // ,
        feedText(quotedKey(keys[i]!));
      });
      yield* walkSteps(rec[keys[i]!], depth - 1, piece);
      yield;
    }
  else
    for (let from = 0; from < keys.length; from += LOT) {
      piece(() => {
        for (let i = from; i < Math.min(from + LOT, keys.length); i++) {
          if (i > 0) feed(0x2c);
          feedText(quotedKey(keys[i]!));
          walk(rec[keys[i]!]);
        }
      });
      yield;
    }
  piece(() => feed(0x7d)); // }
}

// The running FNV-1a 64 state, lowest 16 bits first. Only the fingerprints here use it; the one in
// pieces keeps its own copy between them.
let h0 = 0;
let h1 = 0;
let h2 = 0;
let h3 = 0;

/** Feeds one UTF-16 code unit: xor it in, then multiply by the prime 2^40 + 0x1b3 (mod 2^64). */
function feed(c: number): void {
  const v0 = h0 ^ c;
  const t0 = v0 * 0x1b3;
  const t1 = h1 * 0x1b3 + (t0 >>> 16);
  const t2 = h2 * 0x1b3 + (v0 << 8) + (t1 >>> 16);
  h3 = (h3 * 0x1b3 + (h1 << 8) + (t2 >>> 16)) & 0xffff;
  h0 = t0 & 0xffff;
  h1 = t1 & 0xffff;
  h2 = t2 & 0xffff;
}

function feedText(s: string): void {
  for (let i = 0; i < s.length; i++) feed(s.charCodeAt(i));
}

const hex4 = (n: number) => n.toString(16).padStart(4, '0');

/** True when `JSON.stringify(s)` is just `s` in quotes (nothing to escape). */
function plain(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c < 0x20 || c === 0x22 || c === 0x5c || (c >= 0xd800 && c <= 0xdfff)) return false;
  }
  return true;
}

/** `JSON.stringify(key) + ':'`, remembered: the same few thousand keys recur in every state. */
const quotedKeys = new Map<string, string>();
function quotedKey(k: string): string {
  let q = quotedKeys.get(k);
  if (q === undefined) {
    q = `${JSON.stringify(k)}:`;
    if (quotedKeys.size < 100_000) quotedKeys.set(k, q);
  }
  return q;
}

/** Feeds exactly the characters `canonicalJson(value)` returns, and throws where it throws. */
function walk(value: unknown): void {
  if (value === null) return feedText('null');
  switch (typeof value) {
    case 'string':
      if (plain(value)) {
        feed(0x22);
        feedText(value);
        feed(0x22);
      } else feedText(JSON.stringify(value));
      return;
    case 'boolean':
      return feedText(value ? 'true' : 'false');
    case 'number':
      if (!Number.isSafeInteger(value)) {
        throw new Error(`non-integer number in state: ${value}`);
      }
      return feedText(Object.is(value, -0) ? '0' : String(value));
    case 'object': {
      if (Array.isArray(value)) {
        feed(0x5b); // [
        for (let i = 0; i < value.length; i++) {
          if (i > 0) feed(0x2c); // ,
          const v: unknown = value[i];
          if (v === undefined && !(i in value)) continue; // a hole: `join` writes nothing
          walk(v);
        }
        return feed(0x5d); // ]
      }
      const rec = value as Record<string, unknown>;
      feed(0x7b); // {
      let first = true;
      for (const k of sortedIds(rec)) {
        const v = rec[k];
        if (v === undefined) continue;
        if (first) first = false;
        else feed(0x2c);
        feedText(quotedKey(k));
        walk(v);
      }
      return feed(0x7d); // }
    }
    default:
      throw new Error(`unsupported value in state: ${typeof value}`);
  }
}
