import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import {
  Blend,
  displaySeason,
  ease,
  forwardPhase,
  SEASON_BLEND_MS,
  seasonPhase,
  seasonWeights,
  SNOW_BLEND_MS,
} from './seasons.ts';
import { auroraStrength } from './atmosphere.ts';
import { riverNearness } from './terrain.ts';

describe('seasons on the 3D map', () => {
  it('one-turn-a-year games show summer', () => {
    expect(displaySeason(null)).toBe('summer');
    expect(displaySeason('winter')).toBe('winter');
  });

  it('season weights are full at each season and sum to 1 in between', () => {
    expect(seasonWeights(seasonPhase('spring'))).toEqual([1, 0, 0, 0]);
    expect(seasonWeights(seasonPhase('summer'))).toEqual([0, 1, 0, 0]);
    expect(seasonWeights(seasonPhase('autumn'))).toEqual([0, 0, 1, 0]);
    expect(seasonWeights(seasonPhase('winter'))).toEqual([0, 0, 0, 1]);
    for (let p = -4; p <= 8; p += 0.37) {
      const w = seasonWeights(p);
      expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
      for (const x of w) expect(x).toBeGreaterThanOrEqual(0);
    }
    // Winter hands over to spring as the year wraps.
    expect(seasonWeights(3.5)).toEqual([0.5, 0, 0, 0.5]);
    expect(seasonWeights(7)).toEqual([0, 0, 0, 1]);
  });

  it('the year only turns forward: summer to winter passes autumn, winter to summer passes spring', () => {
    const summer = seasonPhase('summer');
    const toWinter = forwardPhase(summer, 'winter');
    expect(toWinter).toBe(3);
    expect(seasonWeights((summer + toWinter) / 2)[2]).toBe(1); // autumn half-way
    const toSummer = forwardPhase(toWinter, 'summer');
    expect(toSummer).toBe(5);
    expect(seasonWeights((toWinter + toSummer) / 2)[0]).toBe(1); // spring half-way
    expect(forwardPhase(5, 'summer')).toBe(5);
    for (let from = 0; from < 12; from += 0.5)
      for (const s of ['spring', 'summer', 'autumn', 'winter'] as const) {
        const to = forwardPhase(from, s);
        expect(to).toBeGreaterThanOrEqual(from);
        expect(to).toBeLessThan(from + 4);
      }
  });

  it('easing runs from 0 to 1 and clamps', () => {
    expect(ease(-1)).toBe(0);
    expect(ease(0)).toBe(0);
    expect(ease(0.5)).toBe(0.5);
    expect(ease(1)).toBe(1);
    expect(ease(2)).toBe(1);
  });

  it('blends last a few seconds', () => {
    expect(SNOW_BLEND_MS).toBeGreaterThanOrEqual(2000);
    expect(SNOW_BLEND_MS).toBeLessThanOrEqual(3000);
    expect(SEASON_BLEND_MS).toBeGreaterThanOrEqual(2000);
    expect(SEASON_BLEND_MS).toBeLessThanOrEqual(4000);
  });

  it('a blend jumps on its first value, then moves smoothly and stops', () => {
    const b = new Blend(1000);
    b.set(-1, 0);
    expect(b.step(0)).toBe(false);
    expect(b.value).toBe(-1);
    b.set(3, 100);
    expect(b.step(100)).toBe(true);
    expect(b.value).toBe(-1);
    b.step(600);
    expect(b.value).toBeCloseTo(1, 9);
    expect(b.step(1100)).toBe(false);
    expect(b.value).toBe(3);
    // A new target mid-way starts from where the value is.
    b.set(-1, 2000);
    b.step(2500);
    const mid = b.value;
    b.set(3, 2500);
    b.step(2500);
    expect(b.value).toBeCloseTo(mid, 9);
    // Instant: straight there.
    b.set(0, 2600, true);
    expect(b.step(2600)).toBe(false);
    expect(b.value).toBe(0);
  });

  it('the northern lights show only in winter, in the far north, close enough in', () => {
    expect(auroraStrength(1, 68, 30)).toBe(1);
    expect(auroraStrength(0, 68, 30)).toBe(0);
    expect(auroraStrength(1, 45, 30)).toBe(0);
    expect(auroraStrength(1, 68, 200)).toBe(0);
    expect(auroraStrength(0.5, 68, 30)).toBeCloseTo(0.5, 9);
  });

  it('river mist lies on river tiles and their neighbours', () => {
    const cols = 6;
    const rows = 4;
    const flags = new Uint8Array(cols * rows);
    flags[1 * cols + 2] = 1; // river east of (2,1)
    const map = {
      cols,
      rows,
      flags,
      flagBits: { riverEast: 1, riverSouth: 2 },
    } as unknown as MapInput;
    const m = riverNearness(map);
    expect(m[1 * cols + 2]).toBe(255);
    expect(m[1 * cols + 3]).toBe(255);
    expect(m[0 * cols + 2]).toBe(110);
    expect(m[2 * cols + 4]).toBe(110);
    expect(m[3 * cols + 2]).toBe(0);
    expect(m[1 * cols + 0]).toBe(0);
  });
});
