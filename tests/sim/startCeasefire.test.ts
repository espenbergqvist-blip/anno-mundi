import { describe, expect, it } from 'vitest';
import { newGame, stanceOf, type Difficulty } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Owner request (14 December 2026): León, at war with Córdoba from the first turn, could not
 * survive even on Easy. On the easier levels a war of 1000 on a smaller human realm starts as a
 * ceasefire (`difficulty.startCeasefireYears`); a war the human realm is the larger side of goes on.
 */
const { world, data } = loadWorld('world_1000');
const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
const winter = data.balance['climate.winterSeverityBp']!.value as number[];
const start = (human: string, level: Difficulty) =>
  newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: winter,
    players: [{ id: 'p1', factionId: human }],
    startingTreasury: sc.startingTreasury,
    difficulty: { level, aiIncomePct: 0, aiAggressionPct: 100 },
  });

// Each case builds a whole world game (slow on CI machines).
describe('starting wars on the easier levels', { timeout: 60_000 }, () => {
  it('León starts in a 10-year ceasefire with Córdoba on Easy, 3 years on Normal', () => {
    const easy = start('leon', 'easy');
    expect(stanceOf(easy, 'leon', 'cordoba')).toBe('ceasefire');
    expect(easy.relations['cordoba|leon']!.ceasefireUntil).toBe(20);
    expect(start('leon', 'normal').relations['cordoba|leon']!.ceasefireUntil).toBe(6);
  });

  it('the war goes on on Hard and Very hard, and when the human realm is the larger side', () => {
    expect(stanceOf(start('leon', 'hard'), 'leon', 'cordoba')).toBe('war');
    expect(stanceOf(start('leon', 'very_hard'), 'leon', 'cordoba')).toBe('war');
    expect(stanceOf(start('byzantium', 'easy'), 'byzantium', 'bulgaria')).toBe('war');
    expect(stanceOf(start('cordoba', 'easy'), 'leon', 'cordoba')).toBe('war');
  });

  it('wars between computer realms are untouched', () => {
    expect(stanceOf(start('leon', 'easy'), 'byzantium', 'bulgaria')).toBe('war');
  });
});
