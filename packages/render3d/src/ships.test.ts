import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SHIP, SHIP_KINDS, shipGeometry, shipKindFor } from './armies.ts';
import { Wakes } from './wakes.ts';

const ROOT = join(import.meta.dirname, '../../..');
const groups = (
  JSON.parse(readFileSync(join(ROOT, 'data/cultures/cultures.json'), 'utf8')) as { id: string }[]
).map((c) => c.id);
const regional = JSON.parse(readFileSync(join(ROOT, 'data/cultures/regional.json'), 'utf8')) as {
  id: string;
  group: string;
}[];

describe('ships per region (Phase 14b)', () => {
  it('every culture group has a ship kind of its own in the table', () => {
    expect(groups.length).toBeGreaterThan(10);
    for (const g of groups) expect(SHIP_KINDS, g).toContain(SHIP[g]);
  });

  it('every regional culture gets a known kind', () => {
    for (const c of regional) expect(SHIP_KINDS, c.id).toContain(shipKindFor(c.group, c.id));
  });

  it('dromons for Byzantium, cogs in the Latin west, outriggers in South-East Asia and Polynesia', () => {
    expect(shipKindFor('byzantine_caucasus', 'greek')).toBe('dromon');
    expect(shipKindFor('latin_west', 'frankish')).toBe('cog');
    expect(shipKindFor('southeast_asia', 'malay_javanese')).toBe('outrigger');
    expect(shipKindFor('americas_oceania', 'polynesian')).toBe('outrigger');
    expect(shipKindFor(undefined)).toBe('galley');
  });

  it('every kind builds a non-empty model with finite positions', () => {
    for (const k of SHIP_KINDS) {
      const g = shipGeometry(k);
      const pos = g.getAttribute('position');
      expect(pos.count, k).toBeGreaterThan(30);
      for (let i = 0; i < pos.count; i++) expect(Number.isFinite(pos.getY(i)), k).toBe(true);
      g.computeBoundingBox();
      // About a ship's length (bow towards +x), standing on the waterline.
      const b = g.boundingBox!;
      expect(b.max.x - b.min.x, k).toBeGreaterThan(0.15);
      expect(b.max.x - b.min.x, k).toBeLessThan(0.6);
      expect(b.max.y, k).toBeGreaterThan(0.1);
    }
  });
});

describe('wakes', () => {
  it('draws one wake per moving ship, none for ships at rest, up to the cap', () => {
    const w = new Wakes(3);
    const mesh = w.group.children[0] as unknown as { count: number };
    w.set([
      { x: 1, z: 1, heading: 0, speed: 0.3 },
      { x: 2, z: 1, heading: 1, speed: 0 },
      { x: 3, z: 1, heading: 2, speed: 0.1, size: 0.2 },
    ]);
    expect(mesh.count).toBe(2);
    w.begin();
    for (let i = 0; i < 5; i++) w.add(i, 0, 0, 0.2);
    w.end();
    expect(mesh.count).toBe(3);
    w.set([]);
    expect(mesh.count).toBe(0);
    w.dispose();
  });
});
