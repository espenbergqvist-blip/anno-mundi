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
  peaceOfferPaymentTurns: 2,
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

  it('losing a war with a human realm, the computer offers peace (owner decision, 14 December 2026)', () => {
    const s0 = testGame(world); // alpha is human
    const war = (lostByBeta: number, turn: number): GameState => ({
      ...s0,
      meta: { ...s0.meta, turn },
      wars: ['alpha|beta'],
      warInfo: {
        'alpha|beta': {
          sinceTurn: 0,
          lost: { alpha: 0, beta: 0 },
          settlementsLost: { alpha: 0, beta: lostByBeta },
        } as GameState['warInfo'][string],
      },
      settlements: { ...s0.settlements, cc: { ...s0.settlements['cc']!, owner: 'beta' } },
      factions: {
        ...s0.factions,
        beta: { ...s0.factions['beta']!, lastIncome: 100, treasury: 5000 },
      },
    });
    const peace = (s: GameState) =>
      decideDiplomacy(world, s, 'beta', settings, new Budget(400)).find(
        (c) => c.type === 'ProposeDeal' && c.target === 'alpha',
      );
    // Losing, and the war is old enough: peace, with two turns of income.
    expect(peace(war(1, 20))).toEqual({
      type: 'ProposeDeal',
      factionId: 'beta',
      target: 'alpha',
      items: [{ kind: 'peace' }, { kind: 'payment', from: 'beta', amount: 200, years: 0 }],
    });
    // Not losing, or too soon: no peace offer.
    expect(JSON.stringify(peace(war(0, 20)) ?? null)).not.toContain('peace');
    expect(JSON.stringify(peace(war(1, 1)) ?? null)).not.toContain('peace');
  });

  it('spends nothing without budget', () => {
    expect(decideDiplomacy(world, testGame(world), 'beta', settings, new Budget(0))).toEqual([]);
  });
});
