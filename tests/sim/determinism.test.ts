import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  hashState,
  newGame,
  processTurn,
  replayHash,
  type Command,
  type GameState,
} from '@anno/sim';

/** Update only with an explanation in the commit message. */
const GOLDEN_HASH_SEED1_100_TURNS = 'd9cc67bf07243c38';

function start(seed: number): GameState {
  return newGame({
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2000, 4500, 2500, 1000],
    players: [{ id: 'p1', factionId: null }],
    owners: [
      { id: 'constantinople', owner: 'byzantium' },
      { id: 'cairo', owner: 'fatimids' },
      { id: 'kaifeng', owner: 'song' },
    ],
  });
}

function run(
  seed: number,
  turns: number,
): { hashes: string[]; log: Command[][]; final: GameState } {
  let s = start(seed);
  const hashes: string[] = [];
  const log: Command[][] = [];
  for (let i = 0; i < turns; i++) {
    const cmds: Command[] = [{ type: 'EndTurn', playerId: 'p1' }];
    s = processTurn(s, cmds, s.rng).state;
    log.push(cmds);
    hashes.push(hashState(s));
  }
  return { hashes, log, final: s };
}

describe('determinism', () => {
  it('golden run: seed 1, 100 turns (2 per year)', () => {
    expect(hashState(run(1, 100).final)).toBe(GOLDEN_HASH_SEED1_100_TURNS);
  });

  it('twin run: two independent runs match turn by turn', () => {
    expect(run(1, 100).hashes).toEqual(run(1, 100).hashes);
  });

  it('replay reproduces the final hash', () => {
    const r = run(77, 100);
    expect(replayHash(start(77), r.log)).toBe(hashState(r.final));
  });

  it('no NaN, negative turns or missing owners for any seed (property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2 ** 31 }),
        fc.integer({ min: 0, max: 30 }),
        (seed, turns) => {
          const s = run(seed, turns).final;
          expect(s.meta.turn).toBe(turns);
          for (const st of Object.values(s.settlements)) expect(st.owner.length).toBeGreaterThan(0);
          expect(() => hashState(s)).not.toThrow();
        },
      ),
      { numRuns: 50 },
    );
  });
});
