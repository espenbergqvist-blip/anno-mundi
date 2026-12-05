import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  isNorthernRow,
  isSnowy,
  KOPPEN_CODES,
  NO_SNOW,
  rollWinterSeverity,
  snowLevels,
  snowShift,
  snowTier,
  snowWobble,
  SNOW_STEP,
  validateSeverityWeights,
} from './climate.ts';
import { seedRng } from './rng.ts';
import { TILES_PER_DEG, TOP_LAT } from './data/mapFormat.ts';

const k = (code: string) => KOPPEN_CODES.indexOf(code as (typeof KOPPEN_CODES)[number]);
/** Row whose centre is nearest the latitude. */
const rowAt = (lat: number) => Math.floor((TOP_LAT - lat) * TILES_PER_DEG);
const WEIGHTS = [2000, 4500, 2500, 1000];
/** The mildest winter (0–3) that whitens a tile of this tier; NO_SNOW if none (Phase 17a scale). */
const from = (tier: number) => (tier === NO_SNOW ? NO_SNOW : Math.ceil(tier / SNOW_STEP));

describe('snow tiers', () => {
  it('cold continental and polar land always snows in its winter (Scandinavia, Russia, Canada)', () => {
    expect(from(snowTier(k('Dfc'), 'forest', rowAt(62)))).toBe(0); // central Sweden, Siberia, Canada
    expect(from(snowTier(k('Dfb'), 'forest', rowAt(56)))).toBe(0); // Moscow
    expect(from(snowTier(k('ET'), 'tundra', rowAt(68)))).toBe(0);
    expect(from(snowTier(k('BWh'), 'high_mountains', rowAt(30)))).toBe(0);
  });

  it('Britain, northern France and Japan snow only in cold or harsh winters', () => {
    expect(from(snowTier(k('Cfb'), 'plains', rowAt(52)))).toBe(2); // England
    expect(from(snowTier(k('Cfa'), 'plains', rowAt(36)))).toBe(3); // central Honshu
    expect(from(snowTier(k('Dfa'), 'plains', rowAt(42)))).toBe(1); // northern USA, Hokkaido edge
  });

  it('tropics, hot deserts and water never snow', () => {
    expect(from(snowTier(k('Af'), 'jungle', rowAt(0)))).toBe(NO_SNOW);
    expect(from(snowTier(k('BWh'), 'desert', rowAt(25)))).toBe(NO_SNOW);
    expect(from(snowTier(k('Cfb'), 'coastal_water', rowAt(52)))).toBe(NO_SNOW);
    expect(from(snowTier(k('Csa'), 'plains', rowAt(32)))).toBe(NO_SNOW);
  });

  it('uses absolute latitude, so the southern hemisphere mirrors the northern', () => {
    expect(from(snowTier(k('Cfb'), 'plains', rowAt(-46)))).toBe(2); // southern New Zealand
    expect(from(snowTier(k('Cfb'), 'mountains', rowAt(-47)))).toBe(0);
    expect(isNorthernRow(rowAt(10))).toBe(true);
    expect(isNorthernRow(rowAt(-10))).toBe(false);
  });

  it('hills and cold steppe step down with latitude', () => {
    expect(from(snowTier(k('Csa'), 'hills', rowAt(51)))).toBe(1);
    expect(from(snowTier(k('Csa'), 'hills', rowAt(46)))).toBe(2);
    expect(from(snowTier(k('Csa'), 'hills', rowAt(40)))).toBe(3);
    expect(from(snowTier(k('BSk'), 'steppe', rowAt(48)))).toBe(1);
    expect(from(snowTier(k('BSk'), 'steppe', rowAt(41)))).toBe(3); // Anatolian plateau: harsh winters only
    expect(from(snowTier(k('BSk'), 'steppe', rowAt(30)))).toBe(NO_SNOW);
    expect(from(snowTier(k('Csa'), 'mountains', rowAt(47)))).toBe(0); // Alps
    expect(from(snowTier(k('Csa'), 'mountains', rowAt(43)))).toBe(2); // northern Apennines, Pyrenees
    expect(from(snowTier(k('Csa'), 'mountains', rowAt(38)))).toBe(3); // Anatolia, southern Iberia
    expect(from(snowTier(k('Csa'), 'mountains', rowAt(30)))).toBe(NO_SNOW);
    expect(from(snowTier(k('Csa'), 'plains', rowAt(43)))).toBe(3);
    expect(from(snowTier(k('Csb'), 'plains', rowAt(40)))).toBe(NO_SNOW); // central Iberia lowland
    expect(from(snowTier(k('Dsa'), 'steppe', rowAt(39)))).toBe(2);
    expect(from(snowTier(k('Dsb'), 'steppe', rowAt(40)))).toBe(1); // eastern Anatolia
    expect(from(snowTier(k('Aw'), 'mountains', rowAt(10)))).toBe(NO_SNOW);
  });
});

describe('seasons and severity', () => {
  it('only the hemisphere in winter gets snow; 1-turn mode shows none', () => {
    expect(snowLevels('winter', 2)).toEqual({ north: 20, south: -1 });
    expect(snowLevels('summer', 3)).toEqual({ north: -1, south: 30 });
    // Phase 17a: a winter's shift moves the level, never below the coldest land (0).
    expect(snowLevels('winter', 1, 3)).toEqual({ north: 13, south: -1 });
    expect(snowLevels('winter', 0, -4)).toEqual({ north: 0, south: -1 });
    expect(snowLevels(null, 3)).toEqual({ north: -1, south: -1 });
    expect(isSnowy(2, 2)).toBe(true);
    expect(isSnowy(3, 2)).toBe(false);
    expect(isSnowy(NO_SNOW, 3)).toBe(false);
    expect(isSnowy(0, -1)).toBe(false);
  });

  it('severity follows the weights over many rolls', () => {
    let rng = seedRng(99);
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 20000; i++) {
      const [s, next] = rollWinterSeverity(rng, WEIGHTS);
      counts[s]!++;
      rng = next;
    }
    WEIGHTS.forEach((w, i) => expect(Math.abs(counts[i]! / 2 - w)).toBeLessThan(250));
  });

  it('severity is always 0–3 and deterministic (property)', () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = rollWinterSeverity(seedRng(seed), WEIGHTS);
        expect(a).toEqual(rollWinterSeverity(seedRng(seed), WEIGHTS));
        expect([0, 1, 2, 3]).toContain(a[0]);
      }),
    );
  });

  it('validates weight tables', () => {
    expect(validateSeverityWeights(WEIGHTS)).toBeNull();
    expect(validateSeverityWeights([5000, 5000])).toMatch(/expected 4/);
    expect(validateSeverityWeights([1, 2, 3, 4])).toMatch(/sum/);
    expect(validateSeverityWeights([-1, 5001, 2500, 2500])).toMatch(/non-negative/);
    expect(rollWinterSeverity(seedRng(1), [0, 0, 0, 0])[0]).toBe(3);
  });
});

describe('snowlines bend and move (Phase 17a, owner request M4)', () => {
  it('the cold-steppe snowline steps down smoothly instead of jumping at 45°', () => {
    const t = (lat: number) => snowTier(k('BSk'), 'steppe', rowAt(lat));
    expect(t(50)).toBe(0);
    expect(t(47)).toBeGreaterThan(0);
    expect(t(47)).toBeLessThan(SNOW_STEP);
    expect(t(45)).toBe(SNOW_STEP);
    expect(t(42)).toBeGreaterThan(SNOW_STEP);
    expect(t(42)).toBeLessThan(3 * SNOW_STEP);
  });

  it('the waviness is fixed, gentle and bends the line along a row', () => {
    const amp = 16;
    const row = rowAt(45);
    const w = Array.from({ length: 400 }, (_, c) => snowWobble(c, row, amp));
    expect(Math.max(...w)).toBeLessThanOrEqual(amp);
    expect(Math.min(...w)).toBeGreaterThanOrEqual(-amp);
    expect(new Set(w).size).toBeGreaterThan(10);
    // Smooth: neighbouring tiles differ by little.
    for (let c = 1; c < w.length; c++) expect(Math.abs(w[c]! - w[c - 1]!)).toBeLessThanOrEqual(3);
    expect(snowWobble(10, row, amp)).toBe(snowWobble(10, row, amp));
    // Without a column there is no waviness (the old straight rule).
    expect(snowWobble(-1, row, amp)).toBe(0);
  });

  it('along a row of steppe at the snowline, some tiles are white and some are not', () => {
    const row = rowAt(45);
    const level = snowLevels('winter', 1).north;
    const white = Array.from({ length: 600 }, (_, c) =>
      isSnowy(snowTier(k('BSk'), 'steppe', row, c, 16), level),
    );
    expect(white.some(Boolean)).toBe(true);
    expect(white.some((x) => !x)).toBe(true);
  });

  it('each winter shifts the line a little, within the limit, the same in every replay', () => {
    const shifts = Array.from({ length: 40 }, (_, turn) => snowShift(1234, turn, 4));
    for (const x of shifts) expect(Math.abs(x)).toBeLessThanOrEqual(4);
    expect(new Set(shifts).size).toBeGreaterThan(4);
    expect(snowShift(1234, 7, 4)).toBe(shifts[7]);
    expect(snowShift(1234, 7, 0)).toBe(0);
  });
});
