import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { ART_SETTINGS, type ArtSetting } from '../illustrations/settings.ts';
import {
  buildingCardSvg,
  buildingTileSvg,
  hasBuildingArt,
  type BuildingArtInput,
} from './index.ts';

const DIR = join(fileURLToPath(new URL('.', import.meta.url)), '../../../../data/buildings');

interface Row {
  id: string;
  category: string;
  levels: { level: number; name: string }[];
}
const buildings: Row[] = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as Row[]);

const input = (b: Row, i: number, setting: ArtSetting): BuildingArtInput => ({
  id: b.id,
  name: b.levels[i]!.name,
  category: b.category,
  level: b.levels[i]!.level,
  setting,
});
const every = (setting: ArtSetting): BuildingArtInput[] =>
  buildings.flatMap((b) => b.levels.map((_, i) => input(b, i, setting)));

/** The drawing without its ids and colours: what is left is the design. */
const design = (svg: string): string =>
  svg
    .replace(/(id|href|clip-path)="[^"]*"/g, '')
    .replace(/url\([^)]*\)|#[0-9a-f]{3,8}\b/gi, '')
    .replace(/<defs>.*?<\/defs>/g, '');

const GENERAL = ['core_government', 'walls', 'markets', 'learning', 'barracks', 'farms'];

describe('building pictures', () => {
  it('has a drawing of its own for every building in the data', () => {
    expect(buildings.length).toBeGreaterThanOrEqual(228);
    expect(buildings.filter((b) => !hasBuildingArt(b.id)).map((b) => b.id)).toEqual([]);
  });

  it('shows at least 228 different designs in one and the same town', () => {
    for (const setting of ['latin', 'east_asia'] as const) {
      const first = buildings.map((b) => design(buildingTileSvg(input(b, 0, setting))));
      expect(new Set(first).size).toBeGreaterThanOrEqual(228);
    }
  });

  it('draws every level of a building differently, on the tile and on the card', () => {
    for (const make of [buildingTileSvg, buildingCardSvg])
      for (const b of buildings) {
        const all = b.levels.map((_, i) => design(make(input(b, i, 'latin'))));
        expect(new Set(all).size, b.id).toBe(all.length);
      }
  });

  it('builds the general chains in the manner of the town', () => {
    for (const id of GENERAL) {
      const b = buildings.find((x) => x.id === id)!;
      const all = ART_SETTINGS.map((s) => buildingTileSvg(input(b, b.levels.length - 1, s)));
      expect(new Set(all).size, id).toBe(ART_SETTINGS.length);
    }
    const market = buildings.find((x) => x.id === 'markets')!;
    const shapes = ART_SETTINGS.map((s) => design(buildingTileSvg(input(market, 3, s))));
    expect(new Set(shapes).size).toBeGreaterThanOrEqual(18);
  });

  it('gives the same picture for the same input', () => {
    for (const b of every('persia').filter((_, i) => i % 7 === 0)) {
      expect(buildingTileSvg(b)).toBe(buildingTileSvg({ ...b }));
      expect(buildingCardSvg(b)).toBe(buildingCardSvg({ ...b }));
    }
  });

  it('writes clean and light svg', () => {
    for (const setting of ['latin', 'korea', 'south_asia', 'mesoamerica'] as const) {
      let sum = 0;
      const all = every(setting);
      for (const b of all) {
        const [tile, card] = [buildingTileSvg(b), buildingCardSvg(b)];
        for (const svg of [tile, card]) expect(svg, b.id).not.toMatch(/undefined|NaN|Infinity/);
        expect(tile.length, `${b.id} ${b.level}`).toBeLessThan(5600);
        expect(card.length, `${b.id} ${b.level}`).toBeLessThan(30000);
        sum += tile.length;
      }
      expect(sum / all.length).toBeLessThan(2600);
    }
  });

  it('still draws something fitting for a building it does not know', () => {
    const b = { id: 'new_thing', name: 'Great market', category: 'economy', level: 2 };
    expect(hasBuildingArt(b.id)).toBe(false);
    expect(buildingTileSvg({ ...b, setting: 'latin' })).toContain('<path');
    expect(buildingCardSvg({ ...b, setting: 'latin' })).toContain('<path');
  });
});
