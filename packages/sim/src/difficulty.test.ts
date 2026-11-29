import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { testWorld } from './testing/fixtures.ts';
import { processTurn } from './turn.ts';

/** Phase 7 (owner request; brief §5.15): difficulty changes computer income and aggression only. */
describe('difficulty', () => {
  const world = testWorld();
  const start = (level: 'normal' | 'very_hard', incomePct: number) =>
    newGame(world, {
      scenarioId: 'test',
      seed: 3,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: 'alpha' }],
      startingTreasury: { alpha: 5000, beta: 3000 },
      difficulty: {
        level,
        aiIncomePct: incomePct,
        aiAggressionPct: level === 'normal' ? 100 : 130,
      },
    });

  it('computer realms earn the income bonus; the human player does not', () => {
    const normal = start('normal', 0);
    const hard = start('very_hard', 30);
    expect(hard.rules).toMatchObject({
      difficulty: 'very_hard',
      aiIncomePct: 30,
      aiAggressionPct: 130,
    });
    const n = processTurn(world, normal, [{ type: 'EndTurn', playerId: 'p1' }], normal.rng).state;
    const h = processTurn(world, hard, [{ type: 'EndTurn', playerId: 'p1' }], hard.rng).state;
    expect(h.factions['beta']!.lastIncome).toBe(
      n.factions['beta']!.lastIncome + Math.trunc((n.factions['beta']!.lastIncome * 30) / 100),
    );
    expect(h.factions['alpha']!.lastIncome).toBe(n.factions['alpha']!.lastIncome);
  });

  it('a game without a chosen difficulty plays at Normal', () => {
    const s = newGame(world, {
      scenarioId: 'test',
      seed: 3,
      pacing: 2,
      startYear: 1000,
      winterSeverityBp: [2500, 5000, 1700, 800],
      players: [{ id: 'p1', factionId: 'alpha' }],
      startingTreasury: { alpha: 5000, beta: 3000 },
    });
    expect(s.rules).toMatchObject({ difficulty: 'normal', aiIncomePct: 0, aiAggressionPct: 100 });
  });
});
