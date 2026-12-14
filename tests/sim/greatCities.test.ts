import { describe, expect, it } from 'vitest';
import { GREAT_CITIES, GREAT_CITIES_EACH, greatCitiesFor } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/** Design review, batch 4: each realm is set the Great Cities nearest its capital. */
const { world } = loadWorld('world_1000');

describe('Great Cities by region', { timeout: 60_000 }, () => {
  it('every listed city exists', () => {
    for (const c of GREAT_CITIES) expect(world.settlements[c], c).toBeDefined();
  });

  it('each playable realm gets 8 distinct cities from the list', () => {
    for (const f of Object.keys(world.factions).sort()) {
      if (world.factions[f]!.tier !== 'playable') continue;
      const list = greatCitiesFor(world, f);
      expect(list).toHaveLength(GREAT_CITIES_EACH);
      expect(new Set(list).size).toBe(GREAT_CITIES_EACH);
    }
  });

  it('the lists are local: Song gets Chinese capitals, Ghana West African cities', () => {
    expect(greatCitiesFor(world, 'song')).toEqual(expect.arrayContaining(['kaifeng', 'hangzhou']));
    expect(greatCitiesFor(world, 'song')).not.toContain('rome');
    expect(greatCitiesFor(world, 'ghana')).toEqual(expect.arrayContaining(['koumbisaleh', 'gao']));
    expect(greatCitiesFor(world, 'byzantium')).toContain('constantinople');
  });
});
