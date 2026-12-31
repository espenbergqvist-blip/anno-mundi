import { describe, expect, it } from 'vitest';
import { lineInTiles, placeLabels, REALM_NAMES } from './mapNames.ts';
import { factionById, realmShortNames } from './staticData.ts';

describe('what the names on the map are made from', () => {
  it('has a name for every realm, without what stands in brackets', () => {
    expect(REALM_NAMES['byzantium']).toEqual({ full: 'Byzantine Empire', short: 'Byzantium' });
    for (const [id, n] of Object.entries(REALM_NAMES)) {
      expect(n.full, id).not.toMatch(/[()]/);
      expect(n.full.length, id).toBeGreaterThan(2);
    }
  });
  it('shortens only realms that exist, once each, and never to something longer', () => {
    expect(new Set(realmShortNames.map((r) => r.realm)).size).toBe(realmShortNames.length);
    for (const { realm, short } of realmShortNames) {
      expect(factionById.has(realm), realm).toBe(true);
      expect(short.length, realm).toBeLessThanOrEqual(factionById.get(realm)!.name.length);
    }
  });
  it('takes a line over the 180th meridian the short way', () => {
    const [a, b] = lineInTiles([
      [178, 60],
      [-178, 60],
    ]);
    expect(b![0] - a![0]).toBe(16);
  });
  it('the Yellow River’s name goes where the river ran in that year', () => {
    const mouth = (year: number) =>
      placeLabels(year)
        .find((p) => p.id === 'huang_he')!
        .line.at(-1)!;
    expect(mouth(1000)[1]).toBeLessThan(mouth(1200)[1] - 5);
  });
});
