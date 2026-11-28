import { sortedIds } from './util/sortedIds.ts';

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

export function hashState(state: unknown): string {
  return fnv1a64(canonicalJson(state));
}
