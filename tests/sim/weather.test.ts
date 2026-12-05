import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WEATHER_RULES as R,
  coldLossBp,
  homeClimateOf,
  weatherLosses,
  type ArmyWeather,
} from '../../packages/sim/src/military/weather.ts';
import type { Pacing } from '../../packages/sim/src/calendar.ts';
import type { ArmyState } from '../../packages/sim/src/military/state.ts';
import { testWorld } from '../../packages/sim/src/testing/fixtures.ts';

/** Phase 17b-2: cold (N7) and sandstorms (N8). */
const base = testWorld();
// The test realms: Latin troops from a temperate land, Arab troops from the desert.
const world = {
  ...base,
  cultures: {
    ...base.cultures,
    latin_west: { ...base.cultures['latin_west']!, homeClimate: 'temperate' as const },
    arab_andalusi: { ...base.cultures['arab_andalusi']!, homeClimate: 'desert' as const },
  },
};

const army = (id: string, owner: string, unit: string, men = 200, winters?: number): ArmyState => ({
  id,
  owner,
  tile: 0,
  units: [{ unit, men, exp: 0, ...(winters === undefined ? {} : { winters }) }],
  captain: { command: 1 },
  general: null,
  landed: false,
  movement: 0,
});
const meta = (turn: number, winterSeverity: number, pacing: Pacing = 2) => ({
  seed: 42,
  turn,
  pacing,
  winterSeverity,
});
const snow: ArmyWeather = { onSnow: true, winterTurn: true, desert: false, inOwnTown: false };
const sand: ArmyWeather = { onSnow: false, winterTurn: false, desert: true, inOwnTown: false };

describe('the cold (N7)', () => {
  it('knows where troops come from: the unit’s culture, else the realm’s, else temperate', () => {
    expect(homeClimateOf(world, 'aa_levy', 'alpha')).toBe('desert');
    expect(homeClimateOf(world, 'lw_spear', 'beta')).toBe('temperate');
    expect(homeClimateOf(world, 'no_such_unit', 'beta')).toBe('desert');
    expect(homeClimateOf(world, 'no_such_unit', 'nobody')).toBe('temperate');
  });

  it('hurts warm-land troops only in cold and harsh winters, less in their own town', () => {
    expect(coldLossBp(R, 'desert', 0, 1, false)).toBe(0);
    expect(coldLossBp(R, 'desert', 0, 2, false)).toBe(600);
    expect(coldLossBp(R, 'tropical', 0, 3, false)).toBe(1000);
    expect(coldLossBp(R, 'warm', 0, 2, false)).toBe(300);
    expect(coldLossBp(R, 'warm', 0, 3, false)).toBe(500);
    expect(coldLossBp(R, 'warm', 0, 3, true)).toBe(125);
    for (const c of ['temperate', 'cold', 'steppe'] as const)
      expect(coldLossBp(R, c, 0, 3, false)).toBe(0);
  });

  it('spares troops who have spent three winters in the snow', () => {
    expect(coldLossBp(R, 'desert', 2, 3, false)).toBe(1000);
    expect(coldLossBp(R, 'desert', 3, 3, false)).toBe(0);
  });

  it('costs desert troops men in the snow and counts their winters; temperate troops are untouched', () => {
    const armies = { a1: army('a1', 'beta', 'aa_levy'), a2: army('a2', 'alpha', 'lw_spear') };
    const before = armies.a2;
    const ev = weatherLosses(world, R, meta(1, 2), armies, () => snow);
    expect(armies.a1.units[0]).toMatchObject({ men: 188, winters: 1 });
    expect(armies.a2).toBe(before);
    expect(ev).toEqual([
      {
        type: 'WeatherLoss',
        kind: 'cold',
        armyId: 'a1',
        owner: 'beta',
        tile: 0,
        men: 12,
        lostAll: false,
      },
    ]);
  });

  it('gets troops used to it: after three winter turns in the snow they lose no more', () => {
    const armies = { a1: army('a1', 'beta', 'aa_levy', 1000) };
    const lost: number[] = [];
    for (let turn = 1; turn <= 9; turn += 2) {
      const ev = weatherLosses(world, R, meta(turn, 3), armies, () => snow);
      lost.push(ev.length ? (ev[0] as { men: number }).men : 0);
    }
    expect(lost.slice(0, 3).every((n) => n > 0)).toBe(true);
    expect(lost.slice(3)).toEqual([0, 0]);
    expect(armies.a1.units[0]!.winters).toBe(3);
  });

  it('does not count a summer in the snow as a winter', () => {
    const armies = { a1: army('a1', 'beta', 'aa_levy') };
    weatherLosses(world, R, meta(2, 2), armies, () => ({ ...snow, winterTurn: false }));
    expect(armies.a1.units[0]!.winters).toBeUndefined();
    expect(armies.a1.units[0]!.men).toBe(188);
  });

  it('can end an army that is down to its last men', () => {
    const armies: Record<string, ArmyState> = { a1: army('a1', 'beta', 'aa_levy', 1) };
    const ev = weatherLosses(world, R, meta(1, 3), armies, () => snow);
    expect(armies['a1']).toBeUndefined();
    expect(ev[0]).toMatchObject({ kind: 'cold', men: 1, lostAll: true });
  });
});

describe('sandstorms (N8)', () => {
  function count(unit: string, owner: string, turns: number, pacing: Pacing = 2) {
    let hits = 0;
    let men = 0;
    for (let turn = 0; turn < turns; turn++) {
      const armies = { a1: army('a1', owner, unit, 1000) };
      const ev = weatherLosses(world, R, meta(turn, 1, pacing), armies, () => sand);
      if (ev.length) {
        hits++;
        men = (ev[0] as { men: number }).men;
      }
    }
    return { hits, men };
  }

  it('are rare: about 3% of armies in the desert each half-year', () => {
    const { hits } = count('lw_spear', 'alpha', 4000);
    expect(hits).toBeGreaterThan(80);
    expect(hits).toBeLessThan(170);
    expect(count('lw_spear', 'alpha', 4000, 1).hits).toBeGreaterThan(hits * 1.4);
  });

  it('hurt troops from desert lands less than others', () => {
    expect(count('aa_levy', 'beta', 400).men).toBe(20);
    expect(count('lw_spear', 'alpha', 400).men).toBe(80);
  });

  it('only strike in the desert, and are the same on a replay', () => {
    const a = { a1: army('a1', 'alpha', 'lw_spear', 1000) };
    expect(weatherLosses(world, R, meta(5, 1), a, () => ({ ...sand, desert: false }))).toEqual([]);
    const run = () => {
      const out: unknown[] = [];
      for (let turn = 0; turn < 200; turn++) {
        const armies = { a1: army('a1', 'alpha', 'lw_spear', 1000) };
        out.push(weatherLosses(world, R, meta(turn, 1), armies, () => sand));
      }
      return out;
    };
    expect(run()).toEqual(run());
  });
});
