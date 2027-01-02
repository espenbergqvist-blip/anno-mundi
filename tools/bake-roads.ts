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
import { packRoads, RoadFile, type Bridge, type Way } from '../packages/render3d/src/roadFile.ts';
import { RoadNetwork } from '../packages/render3d/src/roads.ts';
import { DATA } from './lib/loadData.ts';
import { ASSETS, mapInput } from './lib/pageMap.ts';
import { roadWeb } from './lib/roadWeb.ts';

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
// (Short ones first: the long ones then join them where they go the same way, lib/roadWeb.ts.)
const long = ([a, b]: (typeof pairs)[number]): number => {
  const dx = Math.abs(a.col - b.col);
  return Math.hypot(Math.min(dx, MAP_COLS - dx), a.row - b.row);
};
pairs.sort((p, q) => long(p) - long(q));

const began = Date.now();
const field = buildHeights(map);
// (Which towns have a road between them at all is found over the tiles, as in the page.)
const net = new RoadNetwork(map, field);
const joined = pairs.filter(([from, to]) => net.find(from, to));
const ways = roadWeb(
  map,
  field,
  joined.map(([from, to]) => ({ from, to })),
  (s) => console.log(`[roads] ${s}`),
);
const lost = ways.filter((w) => !w).length;
if (lost) throw new Error(`${lost} roads found no way over the net`);
const known = new Map(joined.map((p, i) => [p, ways[i]!] as const));
const all: Found[] = pairs.map((p) => ({ from: p[0], to: p[1], way: known.get(p) ?? null }));
// Where a stretch of road crosses a river there is a bridge. (Brooks are forded.)
const beds = new Map<number, [number, number, number, number, number][]>();
const tileOf = (x: number, z: number) =>
  Math.floor(z) * MAP_COLS + (((Math.floor(x) % MAP_COLS) + MAP_COLS) % MAP_COLS);
for (const r of field.rivers ?? [])
  for (let i = 1; !r.brook && i < r.pts.length; i++) {
    const [[ax, az], [bx, bz]] = [r.pts[i - 1]!, r.pts[i]!];
    const k = tileOf(ax, az);
    (beds.get(k) ?? beds.set(k, []).get(k)!).push([ax, az, bx, bz, r.half[i]!]);
  }
function bridges(way: Way): Omit<Bridge, 'on'>[] {
  const out: Omit<Bridge, 'on'>[] = [];
  for (let i = 1; i < way.length; i++) {
    const [[px, pz], [qx, qz]] = [way[i - 1]!, way[i]!];
    const [dx, dz] = [qx - px, qz - pz];
    const near = new Set<number>();
    const n = Math.ceil(Math.hypot(dx, dz) * 2) + 1;
    for (let k = 0; k <= n; k++)
      for (let r = -1; r <= 1; r++)
        for (let c = -1; c <= 1; c++)
          near.add(tileOf(px + (dx * k) / n + c, pz + (dz * k) / n + r));
    for (const t of near)
      for (const [ax0, az, bx0, bz, half] of beds.get(t) ?? []) {
        const off = Math.round((px - ax0) / MAP_COLS) * MAP_COLS;
        const [ax, ex, ez] = [ax0 + off, bx0 - ax0, bz - az];
        const cross = dx * ez - dz * ex;
        if (Math.abs(cross) < 1e-9) continue;
        const u = ((ax - px) * ez - (az - pz) * ex) / cross;
        const v = ((ax - px) * dz - (az - pz) * dx) / cross;
        if (u < 0 || u >= 1 || v < 0 || v >= 1 || half < 0.008) continue;
        const [x, z] = [px + dx * u, pz + dz * u];
        // (Two rivers meet here, or the road touches one twice: one bridge will do.)
        if (out.some((b) => Math.hypot(b.x - x, b.z - z) < 0.16)) continue;
        out.push({ x, z, angle: Math.atan2(dz, dx), half });
      }
  }
  return out;
}
const bytes = packRoads(all, MAP_COLS, bridges);
// (Read back as the page will.)
const back = new RoadFile(bytes);
for (const f of all)
  if (!!back.way(f.from, f.to, MAP_COLS) !== !!f.way) throw new Error('not packed as it was');
const gz = gzipSync(bytes, { level: 9 });
writeFileSync(join(ASSETS, 'roads.bin.gz'), gz);
console.log(
  `[roads] ${back.bridges.length} bridges, ${all.filter((f) => f.way).length} roads for ${pairs.length} pairs of towns, ${(gz.length / 1024).toFixed(0)} KB, ${((Date.now() - began) / 1000).toFixed(0)} s`,
);
