/**
 * Owner requests (December 2026): moving the capital, and communication technologies that cut
 * the cost of distance from it.
 */
import { turnsForYears } from '../calendar.ts';
import { describe, expect, it } from 'vitest';
import { applyCommands, validateCommand } from '../index.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import type { GameState } from '../state.ts';
import { capitalOf, distanceLeftBp, orderBreakdown, settlementIncomeYear } from './formulas.ts';

const world = testWorld();
const move = (settlementId: string) =>
  ({ type: 'MoveCapital', factionId: 'alpha', settlementId }) as const;

describe('moving the capital', () => {
  it('moves it, costs coin, and distance is then counted from the new capital', () => {
    const s = testGame(world);
    expect(capitalOf(world, s.factions, 'alpha')).toBe('aa');
    expect(orderBreakdown(world, s.settlements, s.factions, 'bb').distance).toBe(700);
    const r = applyCommands(world, s, [move('bb')]);
    expect(validateCommand(world, s, move('bb'))).toBeNull();
    const f = r.state.factions['alpha']!;
    expect(f.capital).toBe('bb');
    expect(f.capitalMovedTurn).toBe(s.meta.turn);
    expect(f.treasury).toBe(s.factions['alpha']!.treasury - world.rules.capitalMoveCost);
    expect(capitalOf(world, r.state.factions, 'alpha')).toBe('bb');
    expect(orderBreakdown(world, r.state.settlements, r.state.factions, 'bb').distance).toBe(0);
    expect(orderBreakdown(world, r.state.settlements, r.state.factions, 'aa').distance).toBe(700);
  });

  it('refuses a settlement not held, the current capital, without coin, or too soon again', () => {
    const s = testGame(world);
    expect(validateCommand(world, s, move('dd'))).not.toBeNull();
    expect(validateCommand(world, s, move('aa'))).toBe('already the capital');
    const poor: GameState = {
      ...s,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, treasury: 10 } },
    };
    expect(validateCommand(world, poor, move('bb'))).toBe('not enough coin');
    const moved = applyCommands(world, s, [move('bb')]).state;
    expect(validateCommand(world, moved, move('aa'))).toBe('the capital was moved too recently');
    const later: GameState = {
      ...moved,
      meta: {
        ...moved.meta,
        turn:
          moved.meta.turn + turnsForYears(world.rules.capitalMoveCooldownYears, moved.meta.pacing),
      },
    };
    expect(validateCommand(world, later, move('aa'))).toBeNull();
  });
});

describe('communication technologies', () => {
  it('cut the order and corruption cost of distance, up to the cap', () => {
    expect(distanceLeftBp(world.rules, 0)).toBe(10000);
    expect(distanceLeftBp(world.rules, 1500)).toBe(8500);
    expect(distanceLeftBp(world.rules, 99999)).toBe(10000 - world.rules.distanceMaxCutBp);
    const s = testGame(world);
    const plain = orderBreakdown(world, s.settlements, s.factions, 'bb').distance;
    const fast = {
      ...s.settlements,
      bb: { ...s.settlements['bb']!, techBonus: { distanceCutBp: 3500 } },
    };
    expect(orderBreakdown(world, fast, s.factions, 'bb').distance).toBe(
      Math.trunc((plain * 6500) / 10000),
    );
    const before = settlementIncomeYear(world, s.settlements, 'bb', undefined, s.factions);
    const after = settlementIncomeYear(world, fast, 'bb', undefined, s.factions);
    expect(after.corruption).toBeLessThanOrEqual(before.corruption);
    if (before.corruption > 0) expect(after.corruption).toBeLessThan(before.corruption);
  });
});
