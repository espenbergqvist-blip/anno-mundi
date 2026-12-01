/**
 * Speed pass (December 2026): the fast paths must give exactly what the plain ones give.
 * - A turn played step by step (each realm's orders applied once, economy orders written into the
 *   turn's own copies) ends in the same state, with the same events, as the pure turn processor
 *   applying the finished command log from the start of the turn.
 * - Applying commands never changes the state it was handed.
 * The test suite also runs with `setVerifyCaches(true)` (tests/setup/verify.ts), so every
 * remembered lookup used on the way is worked out again and compared.
 */
import { describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  applyCommands,
  canonicalJson,
  hashState,
  newGame,
  processTurn,
  settlementsOf,
  type Command,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

const { world, data } = loadWorld();
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
const settings = aiSettingsFrom(data.balance);
const military = militarySettingsFrom(data.balance);
const court = courtSettingsFrom(data.balance);
const diplomacy = diplomacySettingsFrom(data.balance);

function start(seed: number, factionId: string | null): GameState {
  return newGame(world, {
    scenarioId: scenario.id,
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId }],
    startingTreasury: scenario.startingTreasury,
  });
}

const play = (s: GameState, commands: Command[]) =>
  playTurn(
    world,
    s,
    [...commands, { type: 'EndTurn', playerId: 'p1' }],
    settings,
    undefined,
    military,
    court,
    diplomacy,
  );

describe('a turn played step by step', () => {
  it('equals the pure turn processor on its command log, state and events, for 24 turns', () => {
    let s = start(11, null);
    for (let turn = 0; turn < 24; turn++) {
      const before = hashState(s);
      const r = play(s, []);
      const pure = processTurn(world, s, r.log, s.rng);
      expect(hashState(pure.state), `state after turn ${turn}`).toBe(hashState(r.state));
      expect(canonicalJson(pure.events), `events of turn ${turn}`).toBe(canonicalJson(r.events));
      // Neither way of playing the turn touched the state it started from.
      expect(hashState(s), `start of turn ${turn} untouched`).toBe(before);
      s = r.state;
    }
  }, 120_000);

  it('equals it with a human player giving orders too', () => {
    const me = scenario.playableFactions[0]!;
    let s = start(5, me);
    for (let turn = 0; turn < 12; turn++) {
      // The player changes the tax in every town held, back and forth.
      const orders: Command[] = settlementsOf(s.settlements, me).map((id) => ({
        type: 'SetTaxRate',
        factionId: me,
        settlementId: id,
        rate: turn % 2 === 0 ? 2 : 1,
      }));
      const r = play(s, orders);
      const pure = processTurn(world, s, r.log, s.rng);
      expect(hashState(pure.state), `state after turn ${turn}`).toBe(hashState(r.state));
      expect(canonicalJson(pure.events), `events of turn ${turn}`).toBe(canonicalJson(r.events));
      s = r.state;
    }
  }, 120_000);
});

describe('commands applied in one batch', () => {
  it('leave the given state untouched and equal the same commands applied one at a time', () => {
    const me = scenario.playableFactions[0]!;
    const s = start(3, me);
    const before = canonicalJson(s);
    const towns = settlementsOf(s.settlements, me);
    const orders: Command[] = [
      ...towns.map((id): Command => ({
        type: 'SetTaxRate',
        factionId: me,
        settlementId: id,
        rate: 3,
      })),
      ...towns.map((id): Command => ({
        type: 'SetTaxRate',
        factionId: me,
        settlementId: id,
        rate: 0,
      })),
      // A rejected order in the middle changes nothing.
      { type: 'SetTaxRate', factionId: me, settlementId: 'no_such_place', rate: 1 },
      ...towns.map((id): Command => ({
        type: 'SetTaxRate',
        factionId: me,
        settlementId: id,
        rate: 2,
      })),
    ];
    const batch = applyCommands(world, s, orders);
    expect(canonicalJson(s)).toBe(before);
    let step = s;
    const events = [];
    for (const cmd of orders) {
      const r = applyCommands(world, step, [cmd]);
      step = r.state;
      events.push(...r.events);
    }
    expect(hashState(batch.state)).toBe(hashState(step));
    expect(canonicalJson(batch.events)).toBe(canonicalJson(events));
    for (const id of towns) expect(batch.state.settlements[id]!.taxRate).toBe(2);
    // The lookups by owner still match the batch's result (they are dropped on each write).
    expect(settlementsOf(batch.state.settlements, me)).toEqual(towns);
  });
});
