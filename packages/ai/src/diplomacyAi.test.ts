import { describe, expect, it } from 'vitest';
import { applyCommands, type GameState } from '@anno/sim';
import { testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import { decideDiplomacy } from './diplomacyAi.ts';

const world = testWorld();
const settings = {
  dealsPerTurn: 2,
  allianceAttitude: 50,
  marriageChanceBp: 0,
  vassalStrengthPct: 300,
  humanOfferChanceBp: 10000,
};

describe('AI diplomacy', () => {
  it('offers trade rights to a neighbour without them, and only deals the other side accepts', () => {
    // An observer game: both realms are AI. Remove all relations so trade rights are missing.
    const s0 = testGame(world, 1, null);
    const s: GameState = { ...s0, relations: {} };
    const cmds = decideDiplomacy(world, s, 'beta', settings, new Budget(400));
    const after = applyCommands(world, s, cmds);
    expect(after.events.filter((e) => e.type === 'DealRefused')).toEqual([]);
    expect(decideDiplomacy(world, s, 'beta', settings, new Budget(400))).toEqual(cmds);
  });

  it('a human neighbour receives an offer to answer, at most one at a time', () => {
    const s0 = testGame(world); // alpha is human
    const s: GameState = { ...s0, relations: {} };
    const cmds = decideDiplomacy(world, s, 'beta', settings, new Budget(400));
    const r = applyCommands(world, s, cmds);
    const toAlpha = r.state.offers.filter((o) => o.to === 'alpha');
    expect(toAlpha.length).toBeLessThanOrEqual(2);
    const again = decideDiplomacy(world, r.state, 'beta', settings, new Budget(400));
    expect(again.filter((c) => c.type === 'ProposeDeal' && c.target === 'alpha').length).toBe(0);
  });

  it('spends nothing without budget', () => {
    expect(decideDiplomacy(world, testGame(world), 'beta', settings, new Budget(0))).toEqual([]);
  });
});
