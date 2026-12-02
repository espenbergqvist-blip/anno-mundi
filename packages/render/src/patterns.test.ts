import { describe, expect, it } from 'vitest';
import { PATTERN_COUNT, patternInk, patternMark } from './patterns.ts';

/** The pattern of number p over an 8 × 8 window, as a string of marks. */
const tile = (p: number, ox = 0, oy = 0) => {
  let s = '';
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) s += patternMark(p, ox + x, oy + y) ? '#' : '.';
  return s;
};

describe('realm patterns (colour-blind mode)', () => {
  it('eight different patterns, each marking a modest share of the fill', () => {
    const seen = new Set<string>();
    for (let p = 0; p < PATTERN_COUNT; p++) {
      const t = tile(p);
      seen.add(t);
      const share = [...t].filter((c) => c === '#').length / 64;
      expect(share, `pattern ${p}`).toBeGreaterThan(0.05);
      expect(share, `pattern ${p}`).toBeLessThan(0.5);
    }
    expect(seen.size).toBe(PATTERN_COUNT);
    expect(tile(PATTERN_COUNT)).toBe('.'.repeat(64));
  });

  it('repeats every 8 cells, also across negative coordinates', () => {
    for (let p = 0; p < PATTERN_COUNT; p++) {
      expect(tile(p, 8, 16)).toBe(tile(p));
      expect(tile(p, -8, -24)).toBe(tile(p));
    }
  });

  it('marks are darker on light colours and lighter on dark ones', () => {
    const light = patternInk([230, 159, 0, 110]);
    expect(light[0]).toBeLessThan(230);
    const dark = patternInk([51, 34, 136, 110]);
    expect(dark[0]).toBeGreaterThan(51);
    expect(light[3]).toBeGreaterThan(110);
  });
});
