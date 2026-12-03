import { describe, expect, it } from 'vitest';
import type { GameEvent, GameState } from '@anno/sim';
import { notable, PacingTracker, realmsOf } from './pacing.ts';

/** A tiny state: `owners` gives each town's owner. */
const state = (owners: string[], factions: string[]): GameState =>
  ({
    factions: Object.fromEntries(factions.map((f) => [f, {}])),
    settlements: Object.fromEntries(owners.map((o, i) => [`s${i}`, { owner: o, dormant: false }])),
  }) as unknown as GameState;

describe('pacing measures (Phase 15b)', () => {
  it('finds the realms an event names', () => {
    expect(realmsOf({ type: 'WarDeclared', by: 'a', target: 'b' } as unknown as GameEvent)).toEqual(
      ['a', 'b'],
    );
  });

  it('a realm event the computer answers counts; one left to expire does not', () => {
    const ev = (byDefault: boolean) =>
      ({ type: 'StoryResolved', faction: 'a', event: 'x', choice: 'c', byDefault }) as GameEvent;
    expect(notable(ev(false))).toBe(true);
    expect(notable(ev(true))).toBe(false);
  });

  it('counts quiet turns and the longest quiet stretch', () => {
    const p = new PacingTracker(['a', 'b'], 9999);
    const s = state(['a', 'b'], ['a', 'b']);
    const war = { type: 'WarDeclared', by: 'a', target: 'x' } as unknown as GameEvent;
    const built = { type: 'BuildingCompleted', owner: 'b' } as unknown as GameEvent;
    for (let t = 1; t <= 10; t++) p.observe(t, 1000, s, t % 5 === 0 ? [war, built] : [built]);
    const r = p.result();
    // a: quiet 8 of 10 turns (longest 4); b: a finished building is routine, so quiet 10 of 10.
    expect(r.quietPctPer100).toEqual([90]);
    expect(r.medianLongestQuiet).toBe(10);
  });

  it('finds a collapse: half the peak lost within the window', () => {
    const p = new PacingTracker(['a'], 9999);
    const big = state(Array(10).fill('a'), ['a']);
    const small = state([...Array(4).fill('a'), ...Array(6).fill('b')], ['a', 'b']);
    p.observe(5, 1000, big, []);
    p.observe(10, 1000, small, []);
    expect(p.result().collapses).toEqual(['a@10 (10→4)']);
  });

  it('takes the largest share once the year is reached', () => {
    const p = new PacingTracker(['a'], 1350);
    p.observe(1, 1349, state(['a', 'a', 'b', 'b'], ['a', 'b']), []);
    p.observe(2, 1350, state(['a', 'a', 'a', 'b'], ['a', 'b']), []);
    expect(p.result().shareAtYear).toEqual({ year: 1350, pct: 75, realm: 'a' });
  });
});
