/**
 * Speed pass 4 (December 2026): a goal that lies in a closed pocket of land is given up at once,
 * and the pocket is remembered from turn to turn with the tiles that fence it in. The answers must
 * stay exactly those of the search it saves, also when borders open and close and armies come and
 * go between two questions about the same goal.
 */
import { describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { findPath, newGame, nextInt, seedRng, stableIds, type GameState } from '@anno/sim';
import {
  Flood,
  provedClosed,
  rememberPocket,
  type Ground,
} from '../../packages/sim/src/military/pockets.ts';
import { loadWorld } from '../../tools/lib/world.ts';
import { findPathReference } from './pathReference.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;

/** A little land drawn in letters: `.` open, `#` closed for now, `~` water. */
function drawn(rows: string[]): Ground & { rows_: string[] } {
  const cols = rows[0]!.length;
  const at = (t: number) => rows[Math.floor(t / cols)]![t % cols]!;
  return {
    cols,
    rows: rows.length,
    free: (t) => at(t) === '.',
    mayOpen: (t) => at(t) !== '~',
    rows_: rows,
  };
}

describe('a flood from the goal', () => {
  it('finds a closed pocket, with the closed tiles that fence it in', () => {
    const ground = drawn([
      '~~~~~~~~', //
      '~..#...~',
      '~..#...~',
      '~##~...~',
      '~~~~~~~~',
    ]);
    const flood = new Flood(ground, 9, 8 + 5);
    expect(flood.run(100)).toBe('closed');
    const pocket = flood.pocket();
    expect([...pocket.tiles].sort((a, b) => a - b)).toEqual([9, 10, 17, 18]);
    expect([...pocket.fence].sort((a, b) => a - b)).toEqual([11, 19, 25, 26]);
  });

  it('stops when the start touches it, or when it has seen enough for now', () => {
    const ground = drawn(['.........', '.........', '.........']);
    expect(new Flood(ground, 0, 9 + 4).run(100)).toBe('reached');
    const flood = new Flood(ground, 0, 9 + 4);
    expect(flood.run(2)).toBe('more');
    expect(flood.run(100)).toBe('reached');
  });

  it('goes round the world: the last column is beside the first', () => {
    const ground = drawn(['..~~~~.', '..~~~~.']);
    expect(new Flood(ground, 0, 6).run(100)).toBe('reached');
    const flood = new Flood(ground, 0, 3 + 7);
    expect(flood.run(100)).toBe('closed');
    expect(flood.pocket().tiles.size).toBe(6);
  });

  it('is remembered while its fence stays closed, and grows where it opens', () => {
    const own = { ...world };
    const shut = drawn(['.#..', '~~~~']);
    const flood = new Flood(shut, 0, 3);
    // (The last column touches the first, so this start is beside the goal …)
    expect(flood.run(100)).toBe('reached');
    // … and this one is not.
    const far = drawn(['.#..~', '~~~~~']);
    const f2 = new Flood(far, 0, 3);
    expect(f2.run(100)).toBe('closed');
    rememberPocket(own, 'x|0', f2.pocket());
    expect(provedClosed(own, 'x|0', 3, far)).toBe(true);
    expect(provedClosed(own, 'x|0', 1, far)).toBe(false); // beside the goal
    expect(provedClosed(own, 'x|0', 3, drawn(['....~', '~~~~~']))).toBe(false); // opened
    // Closed again: the pocket has grown past the gate, so it no longer proves anything here,
    // which only means that the search is made.
    expect(provedClosed(own, 'x|0', 3, far)).toBe(false);
  });
});

describe('routes to goals that may lie in a closed pocket', () => {
  it('are those of the full search, whatever has changed since the pocket was learnt', () => {
    let s = newGame(world, {
      scenarioId: scenario.id,
      seed: 33,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: scenario.startingTreasury,
    });
    const states: GameState[] = [];
    for (let i = 0; i < 10; i++) {
      s = playTurn(
        world,
        s,
        [{ type: 'EndTurn', playerId: 'p1' }],
        aiSettingsFrom(data.balance),
        undefined,
        militarySettingsFrom(data.balance),
        courtSettingsFrom(data.balance),
        diplomacySettingsFrom(data.balance),
      ).state;
      states.push(s);
      // The same world with no armies in the way, and with every other town in one hand.
      if (i % 3 === 0) states.push({ ...s, armies: {} });
      if (i % 3 === 1) {
        const ids = stableIds(s.settlements);
        const settlements = { ...s.settlements };
        ids.forEach((id, n) => {
          if (n % 2 === 0) settlements[id] = { ...settlements[id]!, owner: 'byzantium' };
        });
        states.push({ ...s, settlements });
      }
    }
    let rng = seedRng(99);
    const pick = (n: number) => {
      const [v, next] = nextInt(rng, n);
      rng = next;
      return v;
    };
    const towns = stableIds(world.settlementTile).map((id) => world.settlementTile[id]!);
    // Few goals and few realms, so that the same question comes back again and again.
    const goals = Array.from({ length: 12 }, () => {
      const t = towns[pick(towns.length)]!;
      return pick(2) === 0 ? t : t + 1;
    });
    const realms = ['byzantium', 'fatimids', 'pisa'].filter((f) => s.factions[f]);
    let found = 0;
    let none = 0;
    for (let i = 0; i < 260; i++) {
      const state = states[pick(states.length)]!;
      const faction = realms[pick(realms.length)]!;
      const goal = goals[pick(goals.length)]!;
      const start = pick(3) === 0 ? goal + pick(5) + 1 : towns[pick(towns.length)]!;
      const weight = pick(2) === 0 ? 100 : 150;
      const fast = findPath(world, state, faction, start, goal, 60000, weight);
      const full = findPathReference(world, state, faction, start, goal, 60000, weight, true);
      expect(fast, `search ${i}: ${faction} ${start} → ${goal}`).toEqual(full);
      if (fast) found++;
      else none++;
    }
    expect(found).toBeGreaterThan(20);
    expect(none).toBeGreaterThan(60);
  }, 120_000);
});
