import { expect, it } from 'vitest';
import { FAR, TownEdges } from './roadEnds.ts';

it('a road ends at the walls: inside them the distance is below nothing, outside it grows', () => {
  const edges = new TownEdges(1440, [{ col: 10, row: 10, tier: 5 }]);
  expect(edges.at(10.5, 10.5)).toBeLessThan(0);
  expect(edges.at(11.5, 10.5)).toBeGreaterThan(0);
  expect(edges.at(11.9, 10.5)).toBeGreaterThan(edges.at(11.5, 10.5));
  expect(edges.at(30, 30)).toBe(FAR);
});

it('a village has narrower walls than a city, and a town that grows is noticed', () => {
  const village = [{ col: 0, row: 5, tier: 1 }];
  const edges = new TownEdges(1440, village);
  const small = edges.at(1, 5.5);
  expect(edges.set(village)).toBe(false);
  expect(edges.set([{ col: 0, row: 5, tier: 6 }])).toBe(true);
  expect(edges.at(1, 5.5)).toBeLessThan(small);
  // (Over the date line too.)
  expect(edges.at(1439.9, 5.5)).toBeLessThan(FAR);
});
