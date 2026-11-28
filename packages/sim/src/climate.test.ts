import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  isNorthernRow,
  isSnowy,
  KOPPEN_CODES,
  NO_SNOW,
  rollWinterSeverity,
  snowLevels,
  snowTier,
  validateSeverityWeights,
} from './climate.ts';
import { seedRng } from './rng.ts';
import { TILES_PER_DEG, TOP_LAT } from './data/mapFormat.ts';

const k = (code: string) => KOPPEN_CODES.indexOf(code as (typeof KOPPEN_CODES)[number]);
/** Row whose centre is nearest the latitude. */
const rowAt = (lat: number) => Math.floor((TOP_LAT - lat) * TILES_PER_DEG);
const WEIGHTS = [2000, 4500, 2500, 1000];

describe('snow tiers', () => {
  it('cold continental and polar land always snows in its winter (Scandinavia, Russia, Canada)', () => {
    expect(snowTier(k('Dfc'), 'forest', rowAt(62))).toBe(0); // central Sweden, Siberia, Canada
    expect(snowTier(k('Dfb'), 'forest', rowAt(56))).toBe(0); // Moscow
    expect(snowTier(k('ET'), 'tundra', rowAt(68))).toBe(0);
    expect(snowTier(k('BWh'), 'high_mountains', rowAt(30))).toBe(0);
  });

  it('Britain, northern France and Japan snow only in cold or harsh winters', () => {
    expect(snowTier(k('Cfb'), 'plains', rowAt(52))).toBe(2); // England
    expect(snowTier(k('Cfa'), 'plains', rowAt(36))).toBe(3); // central Honshu
    expect(snowTier(k('Dfa'), 'plains', rowAt(42))).toBe(1); // northern USA, Hokkaido edge
  });

  it('tropics, hot deserts and water never snow', () => {
    expect(snowTier(k('Af'), 'jungle', rowAt(0))).toBe(NO_SNOW);
    expect(snowTier(k('BWh'), 'desert', rowAt(25))).toBe(NO_SNOW);
    expect(snowTier(k('Cfb'), 'coastal_water', rowAt(52))).toBe(NO_SNOW);
    expect(snowTier(k('Csa'), 'plains', rowAt(32))).toBe(NO_SNOW);
  });

  it('uses absolute latitude, so the southern hemisphere mirrors the northern', () => {
    expect(snowTier(k('Cfb'), 'plains', rowAt(-46))).toBe(2); // southern New Zealand
    expect(snowTier(k('Cfb'), 'mountains', rowAt(-47))).toBe(0);
    expect(isNorthernRow(rowAt(10))).toBe(true);
    expect(isNorthernRow(rowAt(-10))).toBe(false);
  });

  it('hills and cold steppe step down with latitude', () => {
    expect(snowTier(k('Csa'), 'hills', rowAt(51))).toBe(1);
    expect(snowTier(k('Csa'), 'hills', rowAt(46))).toBe(2);
    expect(snowTier(k('Csa'), 'hills', rowAt(40))).toBe(3);
    expect(snowTier(k('BSk'), 'steppe', rowAt(48))).toBe(1);
    expect(snowTier(k('BSk'), 'steppe', rowAt(41))).toBe(3); // Anatolian plateau: harsh winters only
    expect(snowTier(k('BSk'), 'steppe', rowAt(30))).toBe(NO_SNOW);
    expect(snowTier(k('Csa'), 'mountains', rowAt(47))).toBe(0); // Alps
    expect(snowTier(k('Csa'), 'mountains', rowAt(43))).toBe(2); // northern Apennines, Pyrenees
    expect(snowTier(k('Csa'), 'mountains', rowAt(38))).toBe(3); // Anatolia, southern Iberia
    expect(snowTier(k('Csa'), 'mountains', rowAt(30))).toBe(NO_SNOW);
    expect(snowTier(k('Csa'), 'plains', rowAt(43))).toBe(3);
    expect(snowTier(k('Csb'), 'plains', rowAt(40))).toBe(NO_SNOW); // central Iberia lowland
    expect(snowTier(k('Dsa'), 'steppe', rowAt(39))).toBe(2);
    expect(snowTier(k('Dsb'), 'steppe', rowAt(40))).toBe(1); // eastern Anatolia
    expect(snowTier(k('Aw'), 'mountains', rowAt(10))).toBe(NO_SNOW);
  });
});

describe('seasons and severity', () => {
  it('only the hemisphere in winter gets snow; 1-turn mode shows none', () => {
    expect(snowLevels('winter', 2)).toEqual({ north: 2, south: -1 });
    expect(snowLevels('summer', 3)).toEqual({ north: -1, south: 3 });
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
