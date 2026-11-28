import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { deriveRng, nextInt, nextU32, rollBp, seedRng, type RngState } from './rng.ts';

describe('xoshiro128**', () => {
  it('matches the reference output for state [1,2,3,4]', () => {
    let s: RngState = [1, 2, 3, 4];
    const out: number[] = [];
    for (let i = 0; i < 6; i++) {
      const [v, n] = nextU32(s);
      out.push(v);
      s = n;
    }
    expect(out).toEqual([11520, 0, 5927040, 70819200, 2031721883, 1637235492]);
  });

  it('does not mutate its input', () => {
    const s = seedRng(42);
    const copy = [...s];
    nextU32(s);
    expect([...s]).toEqual(copy);
  });

  it('is reproducible from a seed and differs between seeds', () => {
    expect(seedRng(7)).toEqual(seedRng(7));
    expect(seedRng(7)).not.toEqual(seedRng(8));
  });

  it('rejects non-integer seeds', () => {
    expect(() => seedRng(1.5)).toThrow();
  });

  it('nextInt stays in range and keeps words as uint32', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer({ min: 1, max: 0x100000000 }), (seed, n) => {
        const [v, next] = nextInt(seedRng(seed), n);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(n);
        expect(Number.isInteger(v)).toBe(true);
        for (const w of next) expect(w >>> 0).toBe(w);
      }),
    );
  });

  it('nextInt rejects bad bounds', () => {
    const s = seedRng(1);
    expect(() => nextInt(s, 0)).toThrow();
    expect(() => nextInt(s, 2.5)).toThrow();
    expect(() => nextInt(s, 0x100000001)).toThrow();
  });

  it('nextInt is roughly uniform', () => {
    let s = seedRng(123);
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 60000; i++) {
      const [v, n] = nextInt(s, 6);
      counts[v]!++;
      s = n;
    }
    for (const c of counts) expect(Math.abs(c - 10000)).toBeLessThan(500);
  });

  it('rollBp respects 0 and 10000', () => {
    let s = seedRng(5);
    for (let i = 0; i < 100; i++) {
      const [a, n1] = rollBp(s, 0);
      const [b, n2] = rollBp(n1, 10000);
      expect(a).toBe(false);
      expect(b).toBe(true);
      s = n2;
    }
  });

  it('deriveRng does not change the source and depends on the salt', () => {
    const s = seedRng(9);
    const copy = [...s];
    const a = deriveRng(s, 1);
    const b = deriveRng(s, 2);
    expect([...s]).toEqual(copy);
    expect(a).not.toEqual(b);
    expect(deriveRng(s, 1)).toEqual(a);
  });
});
