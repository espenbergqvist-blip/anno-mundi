import { describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  enterCost,
  IMPASSABLE,
  landOpen,
  landOwner,
  newGame,
  processTurn,
  seedRng,
  sortedIds,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Phase 17b (owner request N13): "Find out how armies end up inside a neutral realm without
 * access. Fix it ... Add a property test that no army ends a turn in a neutral realm without
 * access."
 */
describe('no trespassing', { timeout: 300_000 }, () => {
  const { world, data } = loadWorld();
  const sc = data.scenarios.find((s) => s.id === 'regional_slice')!;
  const start = (seed: number): GameState =>
    newGame(world, {
      scenarioId: sc.id,
      seed,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: sc.startingTreasury,
    });

  it('an army left in a realm it may not enter walks out at the end of the turn, with a notice event', () => {
    const s0 = start(1);
    const id = sortedIds(s0.armies)[0]!;
    const army = s0.armies[id]!;
    // A land tile in a realm this army's owner may not enter.
    const map = world.map!;
    let tile = -1;
    // The nearest such tile to where the army stands (rings outward, lowest index first).
    const ac = army.tile % map.cols;
    const ar = Math.floor(army.tile / map.cols);
    const near: number[] = [];
    for (let d = 1; d <= 40; d++)
      for (let dr = -d; dr <= d; dr++)
        for (let dc = -d; dc <= d; dc++)
          if (Math.max(Math.abs(dr), Math.abs(dc)) === d && ar + dr >= 0 && ar + dr < map.rows)
            near.push((ar + dr) * map.cols + ((ac + dc + map.cols) % map.cols));
    for (const t of near)
      if (
        tile < 0 &&
        enterCost(world, t) !== IMPASSABLE &&
        landOwner(world, s0, t) !== null &&
        !landOpen(world, s0, army.owner, t) &&
        !sortedIds(s0.armies).some((a) => s0.armies[a]!.tile === t)
      )
        tile = t;
    expect(tile).toBeGreaterThanOrEqual(0);
    const s = { ...s0, armies: { ...s0.armies, [id]: { ...army, tile } } };
    const r = processTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], seedRng(1));
    const after = r.state.armies[id];
    expect(after).toBeDefined();
    expect(after!.tile).not.toBe(tile);
    expect(landOpen(world, r.state, army.owner, after!.tile)).toBe(true);
    expect(r.events.some((e) => e.type === 'ArmyEvicted' && e.armyId === id)).toBe(true);
  });

  it('property: over 100 computer turns no army ends a turn where it may not be', () => {
    const settings = aiSettingsFrom(data.balance);
    const military = militarySettingsFrom(data.balance);
    const court = courtSettingsFrom(data.balance);
    const diplomacy = diplomacySettingsFrom(data.balance);
    let s = start(5);
    for (let turn = 0; turn < 100; turn++) {
      s = playTurn(
        world,
        s,
        [{ type: 'EndTurn', playerId: 'p1' }],
        settings,
        undefined,
        military,
        court,
        diplomacy,
      ).state;
      for (const id of sortedIds(s.armies)) {
        const a = s.armies[id]!;
        expect(
          landOpen(world, s, a.owner, a.tile),
          `turn ${s.meta.turn}: ${id} of ${a.owner} in ${landOwner(world, s, a.tile)}`,
        ).toBe(true);
      }
    }
  });
});
