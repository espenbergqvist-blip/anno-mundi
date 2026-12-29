import { Shapes, sortedIds, valuesAsAdded } from './util/sortedIds.ts';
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
 *
 * Speed pass 5: the same with two fifths fewer steps of the processor. The letters of one text are
 * fed in one loop that keeps the running value to itself, and the field names of the many records
 * that are alike (every person, every unit) are put in order once (see `Shapes`).
 */
export function hashState(state: unknown): string {
  shapes.clear();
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
  shapes.clear();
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
        feedName(keys[i]!);
      });
      yield* walkSteps(rec[keys[i]!], depth - 1, piece);
      yield;
    }
  else
    for (let from = 0; from < keys.length; from += LOT) {
      piece(() => {
        for (let i = from; i < Math.min(from + LOT, keys.length); i++) {
          if (i > 0) feed(0x2c);
          feedName(keys[i]!);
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

/**
 * `feed` for every character of `s` from place `from` on, with the running value in local variables
 * (they can stay in the processor; the shared ones were fetched and put back for every letter).
 * With `quoted`, for the inside of a JSON text: gives false, and changes nothing, when a character
 * has to be written in another way there.
 */
function feedText(s: string, from = 0, quoted = false): boolean {
  // (The masks change nothing; they tell the compiler that these are small whole numbers.)
  let a = h0 & 0xffff;
  let b = h1 & 0xffff;
  let c = h2 & 0xffff;
  let d = h3 & 0xffff;
  for (let i = from; i < s.length; i++) {
    const ch = s.charCodeAt(i);
    if (quoted && (ch < 0x20 || ch === 0x22 || ch === 0x5c || (ch >= 0xd800 && ch <= 0xdfff)))
      return false;
    const v = a ^ ch;
    const t0 = v * 0x1b3;
    const t1 = b * 0x1b3 + (t0 >>> 16);
    const t2 = c * 0x1b3 + (v << 8) + (t1 >>> 16);
    d = (d * 0x1b3 + (b << 8) + (t2 >>> 16)) & 0xffff;
    a = t0 & 0xffff;
    b = t1 & 0xffff;
    c = t2 & 0xffff;
  }
  h0 = a;
  h1 = b;
  h2 = c;
  h3 = d;
  return true;
}

/** Feeds `JSON.stringify(s)`. */
function feedString(s: string): void {
  feed(0x22); // "
  if (!feedText(s, 0, true)) feedText(JSON.stringify(s).slice(1, -1));
  feed(0x22);
}

/** Feeds a field's name and its colon. */
function feedName(k: string): void {
  feedString(k);
  feed(0x3a); // :
}

const hex4 = (n: number) => n.toString(16).padStart(4, '0');

/**
 * The texts between the values of records that are alike: `,"name":` for each of their fields.
 * (`join` makes a text of one piece; one put together from parts would be slower to read.) Emptied
 * whenever a fingerprint begins, so it never grows with the length of the game.
 */
const shapes = new Shapes((names) => names.map((k) => [...`,${JSON.stringify(k)}:`].join('')));

/** Feeds exactly the characters `canonicalJson(value)` returns, and throws where it throws. */
function walk(value: unknown): void {
  if (value === null) return void feedText('null');
  switch (typeof value) {
    case 'string':
      return feedString(value);
    case 'boolean':
      return void feedText(value ? 'true' : 'false');
    case 'number':
      if (value >= 0 && value < 10 && Number.isInteger(value)) return feed(0x30 + value); // 0–9
      if (!Number.isSafeInteger(value)) {
        throw new Error(`non-integer number in state: ${value}`);
      }
      return void feedText(String(value));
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
      const shape = shapes.of(rec);
      let first = true;
      if (shape) {
        const { order, made: texts } = shape;
        const values = valuesAsAdded(rec);
        for (let i = 0; i < order.length; i++) {
          const v = values[order[i]!];
          if (v === undefined) continue;
          feedText(texts[i]!, first ? 1 : 0); // without its comma when it is the first
          first = false;
          walk(v);
        }
      } else
        for (const k of sortedIds(rec)) {
          const v = rec[k];
          if (v === undefined) continue;
          if (first) first = false;
          else feed(0x2c);
          feedName(k);
          walk(v);
        }
      return feed(0x7d); // }
    }
    default:
      throw new Error(`unsupported value in state: ${typeof value}`);
  }
}
