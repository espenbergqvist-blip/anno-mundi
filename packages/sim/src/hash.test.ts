import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalJson, fnv1a64, hashState } from './hash.ts';

describe('fnv1a64', () => {
  it('matches published FNV-1a 64-bit test vectors', () => {
    expect(fnv1a64('')).toBe('cbf29ce484222325');
    expect(fnv1a64('a')).toBe('af63dc4c8601ec8c');
    expect(fnv1a64('foobar')).toBe('85944171f73967e8');
  });
});

describe('canonicalJson', () => {
  it('sorts keys and ignores insertion order', () => {
    expect(canonicalJson({ b: 1, a: [true, null, 'x'] })).toBe('{"a":[true,null,"x"],"b":1}');
    expect(hashState({ a: 1, b: 2 })).toBe(hashState({ b: 2, a: 1 }));
  });

  it('skips undefined fields and normalises -0', () => {
    expect(canonicalJson({ a: undefined, b: -0 })).toBe('{"b":0}');
  });

  it('rejects fractions, NaN and unsupported types', () => {
    expect(() => canonicalJson({ a: 1.5 })).toThrow(/non-integer/);
    expect(() => canonicalJson(Number.NaN)).toThrow();
    expect(() => canonicalJson(() => 1)).toThrow(/unsupported/);
  });

  it('is order-independent for any record (property)', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.integer()), (rec) => {
        const reversed = Object.fromEntries(Object.entries(rec).reverse());
        expect(hashState(reversed)).toBe(hashState(rec));
      }),
    );
  });
});
