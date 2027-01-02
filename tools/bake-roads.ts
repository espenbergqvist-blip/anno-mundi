/**
 * npm run bake-roads — the ways of all roads of the 3D map, worked out beforehand over the ground as
 * it is drawn (valleys and passes, never the summits), so that they are there when the map opens.
 *
 * Display only. Run it again after bake-coast, bake-relief or bake-relief-fine, and when towns move:
 * an old file does no harm (a pair that is not in it is worked out in the page), but its roads
 * follow the old valleys. Output: packages/render3d/assets/terrain/roads.bin.gz (roadFile.ts).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'fflate';
import { MAP_COLS } from '@anno/sim';
import { buildHeights } from '../packages/render3d/src/heights.ts';
import { packRoads, RoadFile, thinned, type Way } from '../packages/render3d/src/roadFile.ts';
import { RoadNetwork, THOROUGH } from '../packages/render3d/src/roads.ts';
import { DATA } from './lib/loadData.ts';
import { ASSETS, mapInput } from './lib/pageMap.ts';

type Found = {
  from: { col: number; row: number };
  to: { col: number; row: number };
  way: Way | null;
};
const { map, towns } = mapInput();
const regions = JSON.parse(readFileSync(join(DATA, 'map', 'regions.json'), 'utf8')) as {
  adjacency: [string, string][];
};
const pairs = [...new Set(regions.adjacency.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)))]
  .sort()
  .map((k) => k.split('|').map((id) => towns.get(id)) as [Found['from'], Found['to']])
  .filter(([a, b]) => a && b && a !== b);
// (Short ones first: the long ones then join them where they go the same way.)
const long = ([a, b]: (typeof pairs)[number]): number => {
  const dx = Math.abs(a.col - b.col);
  return Math.hypot(Math.min(dx, MAP_COLS - dx), a.row - b.row);
};
pairs.sort((p, q) => long(p) - long(q));

const began = Date.now();
const net = new RoadNetwork(map, buildHeights(map), THOROUGH);
const all: Found[] = pairs.map(([from, to]) => {
  const way = net.find(from, to);
  return { from, to, way: way && thinned(way, 0.012) };
});
const bytes = packRoads(all);
// (Read back as the page will.)
const back = new RoadFile(bytes);
for (const f of all)
  if (!!back.way(f.from, f.to, MAP_COLS) !== !!f.way) throw new Error('not packed as it was');
const gz = gzipSync(bytes, { level: 9 });
writeFileSync(join(ASSETS, 'roads.bin.gz'), gz);
console.log(
  `[roads] ${all.filter((f) => f.way).length} roads for ${pairs.length} pairs of towns, ${(gz.length / 1024).toFixed(0)} KB, ${((Date.now() - began) / 1000).toFixed(0)} s`,
);
