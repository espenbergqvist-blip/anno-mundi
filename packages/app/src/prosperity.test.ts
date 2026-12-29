import { describe, expect, it } from 'vitest';
import { halfYearsPerTurn, PACINGS } from '@anno/sim';
import { sackRuin } from '../../render3d/src/settlements.ts';
import { prosperity, ruinYears } from './prosperity.ts';

const rules = { cityTierMinPop: [0, 400, 2000, 6000, 12000, 24000], castleTierPopCap: [600, 1500] };
const town = { type: 'city' as const, tier: 3, rioting: false, besieged: false, plague: false };

describe('how prosperous a town looks (Phase 14a)', () => {
  it('grows with the town towards its next size', () => {
    expect(prosperity({ ...town, population: 2100 }, rules)).toBe(1);
    expect(prosperity({ ...town, population: 4000 }, rules)).toBe(2);
    expect(prosperity({ ...town, population: 5800 }, rules)).toBe(3);
    // The largest size: twice its minimum counts as full.
    expect(prosperity({ ...town, tier: 6, population: 45000 }, rules)).toBe(3);
    expect(prosperity({ ...town, type: 'castle', tier: 2, population: 700 }, rules)).toBe(2);
  });
  it('is troubled by riots, sieges, plague and a recent sack', () => {
    const rich = { ...town, population: 5800 };
    expect(prosperity({ ...rich, rioting: true }, rules)).toBe(0);
    expect(prosperity({ ...rich, besieged: true }, rules)).toBe(0);
    expect(prosperity({ ...rich, plague: true }, rules)).toBe(0);
    expect(prosperity({ ...rich, sackedYearsAgo: 2 }, rules)).toBe(0);
    expect(prosperity({ ...rich, sackedYearsAgo: 6 }, rules)).toBe(3);
  });
});

describe('the ruins of a sacked town age in steps (speed pass 5)', () => {
  /** The real years since the sack, turn by turn, at each length of turn. */
  const turns = PACINGS.map((p) =>
    Array.from({ length: 41 }, (_, t) => (t * halfYearsPerTurn(p)) / 2),
  );
  it('the town is built anew a few times instead of every turn', () => {
    const times = turns.map((ys) => {
      const told = ys.map(ruinYears);
      return told.filter((y, i) => i > 0 && y !== told[i - 1]).length;
    });
    // One turn a year, two, and a turn of a year and a half (before: 10, 20 and 7).
    expect(times).toEqual([5, 7, 5]);
  });
  it('the first two years stay as they are, and later the map is never a year off', () => {
    for (const years of turns.flat()) {
      const told = ruinYears(years);
      if (years < 2) expect(told).toBe(years);
      else if (told !== undefined) expect(Math.abs(told - years)).toBeLessThanOrEqual(1);
      // It ends when the drawn ruin does, and not before.
      expect(told === undefined, `${years}`).toBe(sackRuin(years) === 0);
      expect(Math.abs(sackRuin(told) - sackRuin(years))).toBeLessThanOrEqual(1 / 8);
      // More smoke while it smoulders (rebuildSmoke): from the same turn to the same turn.
      expect((told ?? 99) < 1.5).toBe(years < 1.5);
    }
  });
  it('never grows older and younger again, and what the town earns looks the same', () => {
    for (const ys of turns) {
      const ruin = ys.map((y) => sackRuin(ruinYears(y)));
      for (let i = 1; i < ruin.length; i++) expect(ruin[i]).toBeLessThanOrEqual(ruin[i - 1]!);
    }
    for (const years of turns.flat()) {
      const told = ruinYears(years);
      const look = (y: number | undefined) =>
        prosperity(
          { ...town, population: 5800, ...(y === undefined ? {} : { sackedYearsAgo: y }) },
          rules,
        );
      expect(look(told)).toBe(look(years));
    }
  });
});
