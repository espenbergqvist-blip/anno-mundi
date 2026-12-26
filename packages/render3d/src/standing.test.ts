import { describe, expect, it } from 'vitest';
import type { HeightField } from './heights.ts';
import { COAST_PER, shoreAt, type Landform } from './landform.ts';
import { besideTown, clearOfWalls } from './standing.ts';

/** A 12 × 12 map where `land(x, z)` says which ground is dry. */
function field(land: (x: number, z: number) => boolean): HeightField {
  const n = 12 * COAST_PER;
  const coast = new Uint8Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      coast[j * n + i] = land((i + 0.5) / COAST_PER, (j + 0.5) / COAST_PER) ? 255 : 0;
  return { form: { cols: 12, rows: 12, coast } as unknown as Landform } as HeightField;
}

describe('besideTown', () => {
  const sides: [string, (x: number, z: number) => boolean][] = [
    ['north', (_x, z) => z > 5],
    ['east', (x) => x < 7],
    ['south', (_x, z) => z < 7],
    ['west', (x) => x > 5],
  ];
  for (const [name, land] of sides)
    it(`puts armies ashore and fleets afloat with the sea to the ${name}`, () => {
      const f = field(land);
      const army = besideTown(f, 6, 6, 0.8, false);
      const fleet = besideTown(f, 6, 6, 0.8, true);
      expect(shoreAt(f.form!, army.x, army.z)).toBeGreaterThan(0);
      expect(shoreAt(f.form!, fleet.x, fleet.z)).toBeLessThan(0);
    });

  it('prefers the south-east, in plain view, when there is room everywhere', () => {
    const p = besideTown(
      field(() => true),
      6,
      6,
      0.8,
      false,
    );
    expect(p.x).toBeGreaterThan(6);
    expect(p.z).toBeGreaterThan(6);
  });
});

describe('clearOfWalls', () => {
  const f = field((_x, z) => z > 5);
  it('moves a fleet out from under the walls of a wide town, and it stays afloat', () => {
    const p = clearOfWalls(f, 6, 4.8, true, [{ x: 6, z: 6, walls: 1.3 }]);
    expect(Math.hypot(p.x - 6, p.z - 6)).toBeGreaterThan(1.3);
    expect(shoreAt(f.form!, p.x, p.z)).toBeLessThan(0);
  });
  it('leaves alone what already stands clear', () => {
    expect(clearOfWalls(f, 6, 2, true, [{ x: 6, z: 6, walls: 1.3 }])).toEqual({ x: 6, z: 2 });
  });
});
