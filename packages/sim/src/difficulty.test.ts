import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { testWorld } from './testing/fixtures.ts';
import { processTurn } from './turn.ts';
import { recruitCost } from './commands.ts';
import { acceptsPeace } from './military/war.ts';
import { byLevel } from './difficulty.ts';
import type { Difficulty, GameState } from './state.ts';

/**
 * Phase 7 (brief §5.15): difficulty changes computer income and aggression. Owner request
 * (6 December 2026): it also helps or handicaps the human realms (income, recruitment, starting
 * coin) and makes the computer slower to make peace with them on the harder levels.
 */
describe('difficulty', () => {
  const world = testWorld();
  const start = (level: Difficulty, incomePct: number) =>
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

  it('computer realms earn their bonus; the human realm earns its own (less on Very hard)', () => {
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
    const playerPct = byLevel(world.rules.playerIncomePct, 'very_hard', 0);
    expect(playerPct).toBeLessThan(0);
    expect(h.factions['alpha']!.lastIncome).toBe(
      n.factions['alpha']!.lastIncome +
        Math.trunc((n.factions['alpha']!.lastIncome * playerPct) / 100),
    );
  });

  it('on Easy the computer earns less and the human realm more', () => {
    const n = start('normal', 0);
    const e = start('easy', -20);
    const nt = processTurn(world, n, [{ type: 'EndTurn', playerId: 'p1' }], n.rng).state;
    const et = processTurn(world, e, [{ type: 'EndTurn', playerId: 'p1' }], e.rng).state;
    expect(et.factions['beta']!.lastIncome).toBeLessThan(nt.factions['beta']!.lastIncome);
    expect(et.factions['alpha']!.lastIncome).toBeGreaterThan(nt.factions['alpha']!.lastIncome);
  });

  it('the human realm starts with more coin on Easy and less on Very hard; the computer does not', () => {
    const coin = (d: Difficulty) => start(d, 0).factions;
    expect(coin('normal')['alpha']!.treasury).toBe(5000);
    expect(coin('easy')['alpha']!.treasury).toBe(
      (5000 * byLevel(world.rules.playerStartCoinPct, 'easy', 100)) / 100,
    );
    expect(coin('very_hard')['alpha']!.treasury).toBeLessThan(5000);
    expect(coin('easy')['beta']!.treasury).toBe(3000);
  });

  it('soldiers cost a human realm less on Easy; the computer pays full price', () => {
    const e = start('easy', -20);
    const pct = byLevel(world.rules.playerRecruitCostPct, 'easy', 100);
    expect(pct).toBeLessThan(100);
    expect(recruitCost(world, e, 'alpha', 400)).toBe((400 * pct) / 100);
    expect(recruitCost(world, e, 'beta', 400)).toBe(400);
    expect(recruitCost(world, start('normal', 0), 'alpha', 400)).toBe(400);
  });

  it('the computer holds out longer against a human offer of peace on the harder levels', () => {
    const atWar = (d: Difficulty, years: number): GameState => {
      const s = start(d, 0);
      return {
        ...s,
        meta: { ...s.meta, turn: years * 2 },
        wars: ['alpha|beta'],
        warInfo: { 'alpha|beta': { sinceTurn: 0, lost: {}, settlementsLost: {} } },
      };
    };
    const weary = world.war.wearinessYears;
    expect(acceptsPeace(world.war, atWar('normal', weary), 'beta', 'alpha')).toBe(true);
    expect(acceptsPeace(world.war, atWar('very_hard', weary), 'beta', 'alpha')).toBe(false);
    expect(acceptsPeace(world.war, atWar('easy', Math.ceil(weary / 2)), 'beta', 'alpha')).toBe(
      true,
    );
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
