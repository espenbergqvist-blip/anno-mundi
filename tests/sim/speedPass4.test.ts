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
