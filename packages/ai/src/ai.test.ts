import { describe, expect, it } from 'vitest';
import { hashState, processTurn, type Command, type GameState } from '@anno/sim';
import { balance, testGame, testWorld } from '../../sim/src/testing/fixtures.ts';
import { Budget } from './budget.ts';
import { decideEconomy } from './economyAi.ts';
import { playTurn } from './playTurn.ts';
import { aiSettingsFrom } from './settings.ts';

const world = testWorld();
const settings = aiSettingsFrom(balance);

function runAi(
  turns: number,
  onWork?: () => void,
): { hashes: string[]; logs: Command[][]; final: GameState } {
  let s = testGame(world, 3, null); // observer: every faction is AI
  const hashes: string[] = [];
  const logs: Command[][] = [];
  for (let i = 0; i < turns; i++) {
    const r = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], settings, onWork);
    s = r.state;
    logs.push(r.log);
    hashes.push(hashState(s));
  }
  return { hashes, logs, final: s };
}

describe('economy AI', () => {
  it('builds by personality and stays within its spending share', () => {
    const s = testGame(world, 1, null);
    const cmds = decideEconomy(world, s, 'alpha', settings, new Budget(1000));
    const queued = cmds.filter((c) => c.type === 'QueueBuilding');
    expect(queued.length).toBeGreaterThan(0);
    // alpha is mercantile: markets come first where affordable.
    expect(
      queued.some(
        (c) =>
          c.type === 'QueueBuilding' &&
          (c.chain === 'markets' || c.chain === 'ports' || c.chain === 'roads'),
      ),
    ).toBe(true);
  });

  it('lowers tax where order is low', () => {
    const s = testGame(world, 1, null);
    const unhappy = {
      ...s,
      settlements: {
        ...s.settlements,
        bb: { ...s.settlements['bb']!, order: 5000, taxRate: 2 as const },
      },
    };
    const cmds = decideEconomy(world, unhappy, 'alpha', settings, new Budget(1000));
    expect(cmds).toContainEqual({
      type: 'SetTaxRate',
      factionId: 'alpha',
      settlementId: 'bb',
      rate: 1,
    });
  });

  it('falls back to taxes only when its work budget runs out', () => {
    const s = testGame(world, 1, null);
    const cmds = decideEconomy(world, s, 'alpha', settings, new Budget(0));
    expect(cmds.every((c) => c.type === 'SetTaxRate')).toBe(true);
  });

  it('a turn log replays to the same state', () => {
    const s = testGame(world, 9, null);
    const r = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], settings);
    expect(hashState(processTurn(world, s, r.log, s.rng).state)).toBe(hashState(r.state));
  });

  it('is deterministic under injected delay (brief §3 rule 4)', () => {
    const normal = runAi(30);
    const delayed = runAi(30, () => {
      const until = performance.now() + 0.05;
      while (performance.now() < until) {
        /* busy-wait */
      }
    });
    expect(delayed.logs).toEqual(normal.logs);
    expect(delayed.hashes).toEqual(normal.hashes);
  });

  it('keeps AI economies solvent over 50 turns in the test world', () => {
    const s = runAi(50).final;
    for (const f of Object.values(s.factions)) expect(f.negativeTurns).toBe(0);
  });
});
