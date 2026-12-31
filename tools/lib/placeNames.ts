/** Checks on the map's place names against the baked tiles (display data only). */
import { join } from 'node:path';
import {
  FLAG,
  MAP_COLS,
  MAP_ROWS,
  PlaceNameFileSchema,
  tileIndex,
  WATER_TERRAINS,
  wrapCol,
  type MapLayers,
  type PlaceName,
} from '@anno/sim';
import { tileOf } from './geo.ts';
import { DATA, parseFile } from './loadData.ts';

export const PLACE_NAMES_FILE = join(DATA, 'presentation', 'place_names.json');

export function loadPlaceNames(): PlaceName[] {
  return parseFile(PLACE_NAMES_FILE, PlaceNameFileSchema);
}

const WET: ReadonlySet<PlaceName['kind']> = new Set(['ocean', 'sea', 'gulf', 'strait', 'lake']);
/** How far (in tiles) a river's anchor point may lie from a river edge of the baked map. */
export const RIVER_REACH = 3;

function nearRiver(layers: MapLayers, col: number, row: number): boolean {
  for (let dr = -RIVER_REACH; dr <= RIVER_REACH; dr++) {
    const r = row + dr;
    if (r < 0 || r >= MAP_ROWS) continue;
    for (let dc = -RIVER_REACH; dc <= RIVER_REACH; dc++)
      if (layers.flags[tileIndex(wrapCol(col + dc), r)]! & (FLAG.riverEast | FLAG.riverSouth))
        return true;
  }
  return false;
}

/**
 * Seas and lakes are named on water, ranges, deserts and regions on land, rivers beside a river of
 * the baked map. Island regions (Polynesia, Micronesia) are named over open water.
 */
export function placeNameProblems(names: PlaceName[], layers: MapLayers): string[] {
  const problems: string[] = [];
  const ids = new Set<string>();
  const overWater = new Set(['polynesia', 'micronesia', 'nusantara']);
  for (const n of names) {
    if (ids.has(n.id)) problems.push(`place_names: duplicate id ${n.id}`);
    ids.add(n.id);
    const first = n.line[0]![0];
    const last = n.line.at(-1)![0];
    if (((((last - first + 180) % 360) + 360) % 360) - 180 < 0)
      problems.push(`place_names: ${n.id} runs east to west`);
    for (const [lon, lat] of n.line) {
      const { col, row } = tileOf(lat, lon);
      if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) {
        problems.push(`place_names: ${n.id} point ${lon},${lat} is off the map`);
        continue;
      }
      const water = WATER_TERRAINS.has(layers.terrain[tileIndex(col, row)]!);
      const at = `place_names: ${n.id} point ${lon},${lat}`;
      if (n.kind === 'river') {
        if (!nearRiver(layers, col, row)) problems.push(`${at} is not near a river`);
      } else if (WET.has(n.kind)) {
        if (!water) problems.push(`${at} is not on water`);
      } else if (water && !overWater.has(n.id)) problems.push(`${at} is not on land`);
    }
  }
  return problems;
}
