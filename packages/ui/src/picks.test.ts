import { describe, expect, it } from 'vitest';
import { pickMany, togglePick } from './picks.ts';

describe('the troops highlighted in a garrison', () => {
  it('are kept in the garrison’s order, and a second click lets go', () => {
    let units: readonly number[] = [];
    for (const u of [4, 0, 2]) units = togglePick(units, u, 20);
    expect(units).toEqual([0, 2, 4]);
    expect(togglePick(units, 2, 20)).toEqual([0, 4]);
  });

  it('are no more than one army holds', () => {
    const full = pickMany([], 35, 20);
    expect(full).toHaveLength(20);
    expect(togglePick(full, 30, 20)).toBe(full);
    // One goes, another may come.
    const changed = togglePick(togglePick(full, 3, 20), 30, 20);
    expect(changed).toHaveLength(20);
    expect(changed).toContain(30);
    expect(changed).not.toContain(3);
  });

  it('“all” adds to those already chosen, and lets go of all when nobody more may march', () => {
    expect(pickMany([7], 4 + 5, 20)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(pickMany([30], 35, 3)).toEqual([0, 1, 30]);
    expect(pickMany([0, 1, 30], 35, 3)).toEqual([]);
    expect(pickMany([0, 1], 2, 20)).toEqual([]);
    expect(pickMany([], 0, 20)).toEqual([]);
  });
});
