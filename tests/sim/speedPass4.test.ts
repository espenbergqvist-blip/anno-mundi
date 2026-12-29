/**
 * Speed pass 4 (December 2026): the game's worker plays the coming turn in pieces while the player
 * is still thinking. That is only safe if the turn never touches the state it began from (it is
 * still on the screen) and if it does not matter what is asked about that state in between.
 */
import { describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
  playTurnSteps,
} from '@anno/ai';
import {
  armiesOf,
  charactersOf,
  contactsOf,
  findPath,
  hashState,
  newGame,
  settlementsOf,
  stableIds,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';
import { worshipLevel } from '../../packages/sim/src/agents/clerics.ts';
import { traitAllowed, triggersOf } from '../../packages/sim/src/characters/traits.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
const settings = [
  aiSettingsFrom(data.balance),
  undefined,
  militarySettingsFrom(data.balance),
  courtSettingsFrom(data.balance),
  diplomacySettingsFrom(data.balance),
] as const;

/** Freezes a state through and through: whoever changes anything in it now throws. */
function freeze(value: unknown): void {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const v of Object.values(value)) freeze(v);
}

describe('a turn in pieces', () => {
  it('leaves the state it began from alone, and questions in between change nothing', () => {
    let state = newGame(world, {
      scenarioId: scenario.id,
      seed: 5,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: scenario.startingTreasury,
      historicalMaps: true,
    });
    for (let turn = 0; turn < 8; turn++) {
      freeze(state);
      const before = hashState(state);
      const orders = [{ type: 'EndTurn' as const, playerId: 'p1' }];
      const whole = playTurn(world, state, orders, ...settings);
      const realms = stableIds(state.factions);
      const steps = playTurnSteps(world, state, orders, ...settings);
      let pieces = 0;
      let r = steps.next();
      while (!r.done) {
        // (Checked against fresh answers: the test suite runs with `setVerifyCaches`.)
        if (++pieces % 3 === 0) {
          const f = realms[pieces % realms.length]!;
          const town = settlementsOf(state.settlements, f)[0];
          const army = armiesOf(state.armies, f)[0];
          charactersOf(state.characters, f);
          contactsOf(world, state, f);
          if (town && army)
            findPath(world, state, f, state.armies[army]!.tile, world.settlementTile[town]!, 3000);
        }
        r = steps.next();
      }
      expect(pieces).toBeGreaterThan(40);
      expect(hashState(r.value.state)).toBe(hashState(whole.state));
      expect(r.value.log).toEqual(whole.log);
      expect(r.value.events).toEqual(whole.events);
      expect(hashState(state)).toBe(before);
      state = whole.state;
    }
  }, 60_000);
});

describe('short lists instead of long searches', () => {
  it('a realm’s trait triggers are those the walk over every trait let through, in its order', () => {
    for (const when of ['yearly', 'governor', 'battle'])
      for (const faction of stableIds(world.factions)) {
        const walked = stableIds(world.traits).flatMap((id) => {
          const trait = world.traits[id]!;
          const allowed = traitAllowed(world, trait, { faction } as never);
          return trait.compiled
            .filter((t) => t.when === when && !(t.gain > 0 && !allowed))
            .map((trig) => ({ id, trig }));
        });
        expect(triggersOf(world, when, faction)).toEqual(walked);
      }
  });

  it('each faith’s place of worship is the one the search found, and no faith keeps its answer', () => {
    const buildings = Object.fromEntries(stableIds(world.buildings).map((b, i) => [b, i + 1]));
    const faiths = new Set(
      stableIds(world.buildings).map((b) => world.buildings[b]!.requiresReligion ?? undefined),
    );
    for (const faith of [...faiths, 'no_such_faith', undefined]) {
      const found = stableIds(world.buildings).find(
        (b) =>
          world.buildings[b]!.category === 'religion' &&
          world.buildings[b]!.requiresReligion === faith,
      );
      expect(worshipLevel(world, { buildings }, faith)).toBe(found ? buildings[found] : 0);
    }
  });
});
