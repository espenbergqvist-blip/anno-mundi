import { describe, expect, it } from 'vitest';
import { newGame } from './newGame.ts';
import { sortedIds } from './util/sortedIds.ts';

describe('newGame', () => {
  const cfg = {
    seed: 3,
    pacing: 1 as const,
    startYear: 1000,
    winterSeverityBp: [2000, 4500, 2500, 1000],
    players: [{ id: 'p1', factionId: null }],
    owners: [
      { id: 'zabid', owner: 'independent' },
      { id: 'aachen', owner: 'hre' },
    ],
  };

  it('builds settlements in sorted id order with one owner each', () => {
    const s = newGame(cfg);
    expect(Object.keys(s.settlements)).toEqual(['aachen', 'zabid']);
    expect(sortedIds(s.settlements)).toEqual(['aachen', 'zabid']);
    expect(s.meta.turn).toBe(0);
  });

  it('rejects duplicates and empty player lists', () => {
    expect(() =>
      newGame({ ...cfg, owners: [...cfg.owners, { id: 'aachen', owner: 'x' }] }),
    ).toThrow();
    expect(() => newGame({ ...cfg, players: [] })).toThrow();
  });
});

describe('newGame rules', () => {
  it('rejects winter weights that do not sum to 10000', () => {
    expect(() =>
      newGame({
        seed: 1,
        pacing: 2,
        startYear: 1000,
        winterSeverityBp: [1, 2, 3, 4],
        players: [{ id: 'p1', factionId: null }],
        owners: [],
      }),
    ).toThrow(/winterSeverityBp/);
  });
});
