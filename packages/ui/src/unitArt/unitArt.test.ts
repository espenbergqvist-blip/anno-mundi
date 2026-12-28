import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unitKind } from '../UnitIcon.tsx';
import { armOf, designOf, unitCardSvg, unitTileSvg } from './index.ts';
import { lookOf, lookProblems, type UnitLike } from './look.ts';

const DIR = join(fileURLToPath(new URL('.', import.meta.url)), '../../../../data/units');
const units = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as UnitLike[]);
const tiles = units.map((u) => unitTileSvg(u, 32));
const cards = units.map((u) => unitCardSvg(u, 240));
const kb = (xs: string[]) => xs.map((x) => Buffer.byteLength(x) / 1024).sort((a, b) => a - b);

describe('unit pictures (Phase 19, W13)', () => {
  it('every unit has a line of its own, and every word in it is known', () => {
    expect(units.length).toBeGreaterThan(400);
    expect(units.flatMap(lookProblems)).toEqual([]);
  });

  it('the pictures are whole: no undefined, no NaN, every reference has its target', () => {
    for (const svg of [...tiles, ...cards]) {
      expect(svg).toMatch(/^<svg [^>]*viewBox=/);
      expect(svg.endsWith('</svg>')).toBe(true);
      expect(svg).not.toMatch(/undefined|NaN|null|\[object/);
      const ids = new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
      for (const m of svg.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g))
        expect(ids.has(m[1] ?? m[2])).toBe(true);
    }
  });

  it('no two units share a design, colours apart', () => {
    expect(new Set(tiles.map(designOf)).size).toBe(units.length);
    expect(new Set(cards.map(designOf)).size).toBe(units.length);
  });

  it('they differ in arms and dress, not in beards or devices only', () => {
    const parts = (u: UnitLike) => {
      const l = lookOf(u);
      return [
        l.head.name,
        ...l.headAdds.map((x) => x.name),
        l.body.name,
        l.shield?.name,
        l.weapon?.name,
        l.other?.name,
        l.mount && l.mount.kind + l.mount.gear,
        l.elephant && l.elephant.kit + l.elephant.top,
        l.hull?.name,
        l.sail?.name,
        ...l.fit,
        l.engine?.name,
      ].join('|');
    };
    expect(new Set(units.map(parts)).size).toBeGreaterThanOrEqual(455);
    const perCulture = units.map((u) => `${u.culture}:${parts(u)}`);
    expect(new Set(perCulture).size).toBe(units.length);
  });

  it('the same unit always gives the same picture', () => {
    units.forEach((u, i) => {
      expect(unitTileSvg(u, 32)).toBe(tiles[i]);
      expect(unitCardSvg(u, 240)).toBe(cards[i]);
    });
  });

  it('the pictures stay light', () => {
    const t = kb(tiles);
    const c = kb(cards);
    expect(t[t.length >> 1]).toBeLessThan(4);
    expect(t[t.length - 1]).toBeLessThan(7);
    expect(c[c.length - 1]).toBeLessThan(25);
  });

  it('a tile keeps the arm of the badge in UnitIcon', () => {
    for (const u of units) expect(armOf(u.tags)).toBe(unitKind(u.tags));
  });

  it('a unit without a line still gets a picture from its tags and culture', () => {
    const tags = [
      ['infantry', 'spear'],
      ['cavalry', 'heavy'],
      ['naval'],
      ['siege'],
      ['elephant'],
      ['camel'],
      ['infantry', 'missile'],
    ];
    for (const culture of new Set(units.map((u) => u.culture)))
      for (const t of tags) {
        const u: UnitLike = { id: `new_${culture}_${t.join('_')}`, name: 'New', tags: t, culture };
        expect(lookProblems(u)).toEqual([`${u.id}: no line`]);
        expect(unitTileSvg(u, 32) + unitCardSvg(u, 240)).not.toMatch(/undefined|NaN/);
      }
  });
});
