/**
 * Speed pass 5 (December 2026): the rules do less work for the same answers. Each test compares the
 * short way with the long one it replaced. (The test suite runs with `setVerifyCaches`, so every
 * remembered answer used on the way is worked out afresh and compared as well.)
 */
import { describe, expect, it } from 'vitest';
import {
  hashState,
  newGame,
  resolveSieges,
  stableIds,
  warKey,
  type ArmyState,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;

const startOf = (seed: number): GameState =>
  newGame(world, {
    scenarioId: scenario.id,
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
  });

/** Freezes a value through and through: whoever changes anything in it now throws. */
function freeze(value: unknown): void {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const v of Object.values(value)) freeze(v);
}

describe('one working copy of the towns for all sieges', () => {
  /**
   * Eight free towns besieged at once: one whose besiegers are gone, one led on by the army that
   * joined, one that opens its gates in the middle of the round, hungry ones and well stocked ones,
   * some with an army inside.
   */
  function manySieges(): GameState {
    const s = startOf(3);
    const [f] = stableIds(s.factions).filter((x) => x !== 'independent');
    const cols = world.map!.cols;
    const towns = stableIds(s.settlements)
      .filter((id) => s.settlements[id]!.owner === 'independent' && world.settlementTile[id])
      .slice(0, 8);
    expect(towns.length).toBe(8);
    const armies: Record<string, ArmyState> = { ...s.armies };
    const settlements = { ...s.settlements };
    const army = (id: string, owner: string, tile: number, men: number): void => {
      armies[id] = {
        id,
        owner,
        tile,
        units: [{ unit: stableIds(world.units)[0]!, men, exp: 0 }],
        captain: { command: 1 },
        general: null,
        landed: false,
        movement: 0,
      };
    };
    towns.forEach((sid, i) => {
      const tile = world.settlementTile[sid]!;
      if (i !== 1 && i !== 2) army(`a_lead${i}`, f!, tile + 1, 200 + i);
      if (i === 2 || i === 5) army(`a_more${i}`, f!, tile + cols, 90 + i);
      if (i >= 3) army(`a_inside${i}`, 'independent', tile, 60 + i);
      settlements[sid] = {
        ...settlements[sid]!,
        garrison: [{ unit: stableIds(world.units)[0]!, men: 100 + i }],
        siege: {
          armyId: `a_lead${i}`,
          by: f!,
          suppliesLeft: i === 0 ? 5 : i === 6 ? 1 : 0,
          equipment: i,
          ...(i === 2 || i === 5 ? { joined: [`a_more${i}`, 'a_gone'] } : {}),
          ...(i === 4 ? { hunger: world.siege.surrenderAfterTurns - 1 } : {}),
        },
      };
    });
    return { ...s, armies, settlements };
  }

  /** The same round with each siege in a state of its own, the others put aside meanwhile. */
  function oneByOne(s: GameState): ReturnType<typeof resolveSieges> {
    const events: ReturnType<typeof resolveSieges>['events'] = [];
    let now = s;
    for (const sid of stableIds(s.settlements)) {
      if (!now.settlements[sid]!.siege) continue;
      const alone = { ...now.settlements };
      for (const id of stableIds(now.settlements))
        if (id !== sid && alone[id]!.siege) alone[id] = { ...alone[id]!, siege: null };
      const r = resolveSieges(world, world.siege, { ...now, settlements: alone });
      const back = { ...r.state.settlements };
      for (const id of stableIds(now.settlements))
        if (id !== sid && now.settlements[id]!.siege)
          back[id] = { ...back[id]!, siege: now.settlements[id]!.siege };
      now = { ...r.state, settlements: back };
      events.push(...r.events);
    }
    return { state: now, events };
  }

  it('ends as when every siege is settled by itself, and leaves the old state alone', () => {
    const s = manySieges();
    const before = hashState(s);
    freeze(s);
    const all = resolveSieges(world, world.siege, s);
    const single = oneByOne(s);
    expect(all.events).toEqual(single.events);
    expect(hashState(all.state)).toBe(hashState(single.state));
    expect(all.state.armies).toEqual(single.state.armies);
    expect(hashState(s)).toBe(before);
    const types = all.events.map((e) => e.type);
    expect(types).toEqual(
      expect.arrayContaining(['SiegeLifted', 'Starvation', 'Surrendered', 'SettlementCaptured']),
    );
    // The gates open in the middle of the round: sieges after it still go on.
    expect(types.lastIndexOf('Starvation')).toBeGreaterThan(types.indexOf('Surrendered'));
  });

  it('hands back the records it was given when no town is besieged', () => {
    const s = startOf(3);
    const settlements = Object.fromEntries(
      stableIds(s.settlements).map((id) => [id, { ...s.settlements[id]!, siege: null }]),
    );
    const r = resolveSieges(world, world.siege, { ...s, settlements });
    expect(r.state.settlements).toBe(settlements);
    expect(r.state.armies).toBe(s.armies);
    expect(r.events).toEqual([]);
  });

  it('keeps the list of armies when nobody inside went hungry', () => {
    const s = manySieges();
    const stocked = { ...s.settlements };
    for (const id of stableIds(s.settlements))
      if (stocked[id]!.siege)
        stocked[id] = { ...stocked[id]!, siege: { ...stocked[id]!.siege!, suppliesLeft: 9 } };
    expect(resolveSieges(world, world.siege, { ...s, settlements: stocked }).state.armies).toBe(
      s.armies,
    );
  });

  it('a war that ended lifts the siege', () => {
    const s = manySieges();
    const [f, g] = stableIds(s.factions).filter((x) => x !== 'independent');
    const sid = stableIds(s.settlements).find((id) => s.settlements[id]!.siege)!;
    const settlements = { ...s.settlements, [sid]: { ...s.settlements[sid]!, owner: g! } };
    const war = { ...s, settlements, wars: [warKey(f!, g!)] };
    expect(resolveSieges(world, world.siege, war).state.settlements[sid]!.siege).not.toBeNull();
    const peace = { ...s, settlements: { ...settlements }, wars: [] };
    expect(resolveSieges(world, world.siege, peace).state.settlements[sid]!.siege).toBeNull();
  });
});
