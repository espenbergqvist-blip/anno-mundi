import { describe, expect, it } from 'vitest';
import { loadBakedMap } from './bakedMap.ts';
import { loadData } from './loadData.ts';
import { loadPlaceNames, placeNameProblems } from './placeNames.ts';

describe('place names on the map', () => {
  const names = loadPlaceNames();
  const { layers } = loadBakedMap();

  it('lie where their kind belongs on the baked map', () => {
    expect(placeNameProblems(names, layers)).toEqual([]);
    expect(names.length).toBeGreaterThanOrEqual(120);
  });

  it('name only rivers that move as such', () => {
    const moving = new Set(loadData().riverCourses.map((r) => r.id));
    for (const n of names) if (n.riverCourse) expect(moving).toContain(n.riverCourse);
  });

  it('notice a sea on land, a range at sea, a lost river and a line written backwards', () => {
    const base = names.find((n) => n.id === 'mediterranean')!;
    const problems = placeNameProblems(
      [
        {
          ...base,
          id: 'a',
          line: [
            [10, 23],
            [12, 23],
          ],
        },
        { ...base, id: 'b', kind: 'mountains' },
        {
          ...base,
          id: 'c',
          kind: 'river',
          line: [
            [-40, 30],
            [-38, 30],
          ],
        },
        { ...base, id: 'd', line: [...base.line].reverse() },
      ],
      layers,
    ).join('\n');
    expect(problems).toMatch(/a point .* is not on water/);
    expect(problems).toMatch(/b point .* is not on land/);
    expect(problems).toMatch(/c point .* is not near a river/);
    expect(problems).toMatch(/d runs east to west/);
  });
});
