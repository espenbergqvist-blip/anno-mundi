import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { hashState, processTurn, replayHash, type Command, type GameState } from '@anno/sim';
import { testGame, testWorld } from '../../packages/sim/src/testing/fixtures.ts';

/** Update only with an explanation in the commit message. */
const GOLDEN_HASH_SEED1_100_TURNS = 'fd75ab4b0e9c9b87';

const world = testWorld();

/** Scripted commands: build and recruit a little, change taxes, so the economy is exercised. */
function scripted(turn: number): Command[] {
  const cmds: Command[] = [];
  if (turn === 0)
    cmds.push({ type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'barracks' });
  if (turn === 3)
    cmds.push({ type: 'RecruitUnit', factionId: 'alpha', settlementId: 'aa', unit: 'lw_levy' });
  if (turn === 5)
    cmds.push({ type: 'SetTaxRate', factionId: 'alpha', settlementId: 'bb', rate: 2 });
  if (turn % 10 === 7)
    cmds.push({ type: 'QueueBuilding', factionId: 'alpha', settlementId: 'aa', chain: 'farms' });
  cmds.push({ type: 'EndTurn', playerId: 'p1' });
  return cmds;
}

function run(
  seed: number,
  turns: number,
): { hashes: string[]; log: Command[][]; final: GameState } {
  let s = testGame(world, seed);
  const hashes: string[] = [];
  const log: Command[][] = [];
  for (let i = 0; i < turns; i++) {
    const cmds = scripted(i);
    s = processTurn(world, s, cmds, s.rng).state;
    log.push(cmds);
    hashes.push(hashState(s));
  }
  return { hashes, log, final: s };
}

describe('determinism', () => {
  it('golden run: seed 1, 100 turns with economy commands', () => {
    expect(hashState(run(1, 100).final)).toBe(GOLDEN_HASH_SEED1_100_TURNS);
  });

  it('twin run: two independent runs match turn by turn', () => {
    expect(run(1, 100).hashes).toEqual(run(1, 100).hashes);
  });

  it('replay reproduces the final hash', () => {
    const r = run(77, 100);
    expect(replayHash(world, testGame(world, 77), r.log)).toBe(hashState(r.final));
  });

  it('different seeds diverge only through the RNG (property: always hashable, turn count exact)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.integer({ min: 0, max: 30 }),
        (seed, turns) => {
          const s = run(seed, turns).final;
          expect(s.meta.turn).toBe(turns);
          expect(() => hashState(s)).not.toThrow();
        },
      ),
      { numRuns: 30 },
    );
  });
});
