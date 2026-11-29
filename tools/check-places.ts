/**
 * Quick placement check for settlements before the region bake (Phase 9 authoring aid):
 * water tiles, spacing clashes and ports away from the coast. Optional argument: a file name
 * (e.g. europe.json) to report only clashes that involve settlements from that file.
 *   npx tsx tools/check-places.ts europe.json
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MAP_COLS, MAP_ROWS, TERRAIN_KEYS, WATER_TERRAINS, tileIndex } from '@anno/sim';
import { loadBakedMap } from './lib/bakedMap.ts';
import { tileOf } from './lib/geo.ts';
import { DATA } from './lib/loadData.ts';

const only = process.argv[2];
const dir = join(DATA, 'settlements');
const all: { id: string; lat: number; lon: number; isPort: boolean; file: string }[] = [];
for (const f of readdirSync(dir)
  .filter((x) => x.endsWith('.json'))
  .sort())
  for (const s of JSON.parse(readFileSync(join(dir, f), 'utf8')) as typeof all)
    all.push({ ...s, file: f });
const { layers } = loadBakedMap();
const isWater = (t: number) => WATER_TERRAINS.has(t);
const problems: string[] = [];
const ids = new Map<string, string>();
const tiles = all.map((s) => ({ ...s, ...tileOf(s.lat, s.lon) }));
for (const s of tiles) {
  const mine = !only || s.file === only;
  if (ids.has(s.id)) problems.push(`duplicate id ${s.id} (${ids.get(s.id)} and ${s.file})`);
  ids.set(s.id, s.file);
  if (!mine) continue;
  const t = layers.terrain[tileIndex(s.col, s.row)]!;
  if (isWater(t)) problems.push(`${s.id}: on ${TERRAIN_KEYS[t]} (move it onto land)`);
  if (s.isPort) {
    let water = false;
    // Same reach as the region bake's harbour search (3 tiles).
    for (let dr = -3; dr <= 3; dr++)
      for (let dc = -3; dc <= 3; dc++) {
        const r = s.row + dr;
        if (r < 0 || r >= MAP_ROWS) continue;
        const c = (s.col + dc + MAP_COLS) % MAP_COLS;
        if (isWater(layers.terrain[tileIndex(c, r)]!)) water = true;
      }
    if (!water) problems.push(`${s.id}: isPort but no water within 3 tiles`);
  }
}
for (let i = 0; i < tiles.length; i++)
  for (let j = i + 1; j < tiles.length; j++) {
    const a = tiles[i]!;
    const b = tiles[j]!;
    if (only && a.file !== only && b.file !== only) continue;
    const dc = Math.min(Math.abs(a.col - b.col), MAP_COLS - Math.abs(a.col - b.col));
    if (Math.max(dc, Math.abs(a.row - b.row)) < 2)
      problems.push(`too close (under 2 tiles): ${a.id} (${a.file}) – ${b.id} (${b.file})`);
  }
console.log(problems.length ? problems.join('\n') : 'no placement problems');
console.log(`${all.length} settlements in total`);
