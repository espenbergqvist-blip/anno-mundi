import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUILDINGS, buildingPicture } from './buildings.ts';
import { chosen, LOOKS, shared, soldierPicture } from './soldiers.ts';

type Row = { id: string; levels: unknown[] };
const all = (dir: string): Row[] =>
  readdirSync(new URL(`../../../../data/${dir}`, import.meta.url)).flatMap(
    (f) =>
      JSON.parse(
        readFileSync(new URL(`../../../../data/${dir}/${f}`, import.meta.url), 'utf8'),
      ) as Row[],
  );
const sound = (d: string) => d.length > 40 && !/NaN|undefined|null/.test(d);

describe('the plain card pictures', () => {
  const units = all('units');
  it('draws every soldier, and no two alike', () => {
    const pictures = units.map((u) => [u.id, soldierPicture(u.id) ?? ''] as const);
    expect(pictures.filter(([, d]) => !sound(d)).map(([id]) => id)).toEqual([]);
    expect(new Set(pictures.map(([, d]) => d)).size).toBe(units.length);
    // Not just a different drawing: a different design (weapon, shield, sign, head or mount).
    expect(shared).toEqual([]);
    expect(new Set(units.map((u) => chosen.get(u.id))).size).toBe(units.length);
  });
  it('describes no soldier that is not in the game', () => {
    const known = new Set(units.map((u) => u.id));
    expect(Object.keys(LOOKS).filter((id) => !known.has(id))).toEqual([]);
  });
  it('draws every level of every building, and no two alike', () => {
    const levels = new Map(all('buildings').map((b) => [b.id, b.levels.length]));
    for (const [id, n] of levels) {
      const drawn = BUILDINGS[id] ?? [];
      expect(drawn.length, id).toBe(n);
      for (const d of drawn) expect(sound(d), id).toBe(true);
    }
    expect(Object.keys(BUILDINGS).filter((id) => !levels.has(id))).toEqual([]);
    const every = Object.values(BUILDINGS).flat();
    expect(new Set(every).size).toBe(every.length);
    expect(buildingPicture('walls', 9)).toBe(BUILDINGS['walls']![4]);
    expect(buildingPicture('no_such_building')).toBeUndefined();
  });
});
