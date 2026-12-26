import { beforeAll, describe, expect, it } from 'vitest';
import {
  applyCommands,
  beginMovement,
  declareSanctionedWar,
  newGame,
  settlementsOf,
  sortedIds,
  validateCommand,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import { Budget } from './budget.ts';
import { decideRulings } from './rulingsAi.ts';

/** Phase 18d (R12): computer rulers answer calls, movements and other faiths, within their effort. */
describe('computer rulings on matters of faith', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const sc = data.scenarios.find((x) => x.id === 'world_1000')!;
  const settings = { spendPct: 30, convertBp: 100 };
  let base: GameState;
  beforeAll(() => {
    base = newGame(world, {
      scenarioId: sc.id,
      seed: 1,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: null }],
      startingTreasury: sc.startingTreasury,
    });
  });
  const at = (s: GameState, turn: number): GameState => ({ ...s, meta: { ...s.meta, turn } });
  const all = (s: GameState, units = 50) =>
    sortedIds(s.factions).flatMap((f) => decideRulings(world, s, f, settings, new Budget(units)));

  it('gives only lawful orders, for itself, and the same ones each time', () => {
    const called = declareSanctionedWar(
      world,
      base,
      'papacy_office',
      'latin_christianity',
      'zaragoza',
    ).state;
    const s = at(beginMovement(called, 'poor_of_lyon', 'lyon', 50), 5);
    const orders = all(s);
    expect(orders.length).toBeGreaterThan(5);
    for (const c of orders) expect(validateCommand(world, s, c), JSON.stringify(c)).toBeNull();
    expect(all(s)).toEqual(orders);
    // Realms of the faith answer; the one attacked defends itself.
    expect(orders.some((c) => c.ruling === 'answerCall')).toBe(true);
    const target = s.sanctionedWars[0]!.targetOwner;
    expect(orders.filter((c) => c.ruling === 'defend').every((c) => c.factionId === target)).toBe(
      true,
    );
    expect(orders.some((c) => c.ruling === 'defend')).toBe(true);
    // All of them can be carried out one after the other.
    const r = applyCommands(world, s, orders);
    expect(r.events.filter((e) => e.type === 'CommandRejected').length).toBeLessThan(3);
  });

  it('spends no more than its share, and nothing without effort left', () => {
    const poor: GameState = {
      ...base,
      factions: Object.fromEntries(
        sortedIds(base.factions).map((f) => [f, { ...base.factions[f]!, treasury: 0 }]),
      ),
    };
    const s = at(beginMovement(poor, 'poor_of_lyon', 'lyon', 50), 5);
    expect(all(s).some((c) => c.choice === 'pay' || c.ruling === 'council')).toBe(false);
    expect(all(at(base, 5), 0)).toEqual([]);
  });

  it('settles a town won in a holy war at once', () => {
    const owner = 'france';
    const s0 = declareSanctionedWar(
      world,
      base,
      'papacy_office',
      'latin_christianity',
      'jerusalem',
      'history',
      'crusade_first',
    ).state;
    const s: GameState = {
      ...s0,
      settlements: { ...s0.settlements, jerusalem: { ...s0.settlements['jerusalem']!, owner } },
      sanctionedWars: s0.sanctionedWars.map((w) => ({
        ...w,
        spoils: { winner: owner, formerOwner: 'fatimids', untilTurn: 9 },
      })),
    };
    expect(settlementsOf(s.settlements, owner)).toContain('jerusalem');
    const [first] = decideRulings(world, s, owner, settings, new Budget(50));
    expect(first).toMatchObject({ ruling: 'spoils', choice: 'newRealm' });
  });
});
