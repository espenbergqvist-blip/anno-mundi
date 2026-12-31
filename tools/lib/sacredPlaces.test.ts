import { describe, expect, it } from 'vitest';
import { SacredPlaceSchema } from '@anno/sim';
import { loadData } from './loadData.ts';
import { loadSacredPlaces, sacredPlaceProblems } from './sacredPlaces.ts';

describe('the famous holy buildings of the towns', () => {
  const places = loadSacredPlaces();
  const data = loadData();

  it('stand in real towns, for faiths and as wonders of the game', () => {
    expect(sacredPlaceProblems(places, data)).toEqual([]);
    expect(places.length).toBeGreaterThan(900);
  });

  it('notice an unknown town, faith and wonder, and years that run backwards', () => {
    const p = places[0]!;
    const problems = sacredPlaceProblems(
      [{ ...p, town: 'atlantis', faiths: ['none_such'], monument: 'pharos' }],
      data,
    );
    expect(problems).toHaveLength(3);
    expect(SacredPlaceSchema.safeParse({ ...p, from: 1300, until: 1200 }).success).toBe(false);
    expect(SacredPlaceSchema.safeParse({ ...p, building: undefined }).success).toBe(false);
  });
});
