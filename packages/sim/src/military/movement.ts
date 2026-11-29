/**
 * Army movement (brief §4 tile width, §5.8 costs and zones of control).
 * Integer costs in hundredths of a movement point; no trigonometry: the
 * east–west scaling uses the baked rowWidthPct table.
 */
import { isNorthernRow, isSnowy, snowLevels } from '../climate.ts';
import { dateOfTurn } from '../calendar.ts';
import type { World, WorldMap } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';

/** Terrain keys in the order of the `army.terrainCost` balance list. */
export const LAND_COST_ORDER = [
  'plains',
  'grassland',
  'steppe',
  'desert',
  'forest',
  'jungle',
  'hills',
  'mountains',
  'marsh',
  'tundra',
  'ice',
] as const;
export const IMPASSABLE = Number.MAX_SAFE_INTEGER;

export function tileOf(map: WorldMap, col: number, row: number): number {
  return row * map.cols + (((col % map.cols) + map.cols) % map.cols);
}

/** Base cost of entering a tile (before width scaling and season), or IMPASSABLE. */
export function enterCost(world: World, tile: number): number {
  const map = world.map!;
  const key = map.terrainKeys[map.terrain[tile]!] ?? '';
  const i = (LAND_COST_ORDER as readonly string[]).indexOf(key);
  if (i < 0) return IMPASSABLE; // water and impassable peaks
  return world.army.terrainCost[i] ?? IMPASSABLE;
}

/** Snow levels for the current turn (north/south), from the season and the turn's winter severity. */
export function currentSnow(state: GameState): { north: number; south: number } {
  const d = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear);
  return snowLevels(d.season, state.meta.winterSeverity);
}

/** True when the edge between two orthogonally or diagonally adjacent tiles crosses a river. */
export function crossesRiver(
  map: WorldMap,
  fromCol: number,
  fromRow: number,
  dc: number,
  dr: number,
): boolean {
  const f = (c: number, r: number) => map.flags[tileOf(map, c, r)] ?? 0;
  const east = (c: number, r: number) => (f(c, r) & map.riverEastFlag) !== 0;
  const south = (c: number, r: number) => (f(c, r) & map.riverSouthFlag) !== 0;
  if (dr === 0) return dc > 0 ? east(fromCol, fromRow) : east(fromCol - 1, fromRow);
  if (dc === 0) return dr > 0 ? south(fromCol, fromRow) : south(fromCol, fromRow - 1);
  // Diagonal: crossing either of the two edges that meet at the corner counts.
  const vert =
    dc > 0
      ? east(fromCol, fromRow) || east(fromCol, fromRow + dr)
      : east(fromCol - 1, fromRow) || east(fromCol - 1, fromRow + dr);
  const horiz =
    dr > 0
      ? south(fromCol, fromRow) || south(fromCol + dc, fromRow)
      : south(fromCol, fromRow - 1) || south(fromCol + dc, fromRow - 1);
  return vert || horiz;
}

const bridgeCache = new WeakMap<object, Set<number>>();

/**
 * Tiles with a bridge or ford (brief §5.8: "crossing a river without a ford or bridge ends
 * movement"): every settlement's tile and its 8 neighbours. Cached per world.
 */
export function bridgeTiles(world: World): Set<number> {
  const hit = bridgeCache.get(world.settlementTile);
  if (hit) return hit;
  const map = world.map!;
  const out = new Set<number>();
  for (const sid of sortedIds(world.settlementTile)) {
    const t = world.settlementTile[sid]!;
    const c = t % map.cols;
    const r = Math.floor(t / map.cols);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++)
        if (r + dr >= 0 && r + dr < map.rows) out.add(tileOf(map, c + dc, r + dr));
  }
  bridgeCache.set(world.settlementTile, out);
  return out;
}

/** Does this step cross a river where there is no bridge, so that it ends the army's turn? */
export function riverStops(
  world: World,
  fromCol: number,
  fromRow: number,
  dc: number,
  dr: number,
): boolean {
  const map = world.map!;
  if (!crossesRiver(map, fromCol, fromRow, dc, dr)) return false;
  const bridges = bridgeTiles(world);
  const from = tileOf(map, fromCol, fromRow);
  const to = tileOf(map, fromCol + dc, fromRow + dr);
  return !bridges.has(from) && !bridges.has(to);
}

/**
 * Cost of one step (dc, dr ∈ {-1,0,1}) from a tile: base terrain cost of the
 * destination, × row width east–west (brief §4), × snow multiplier.
 */
export function stepCost(
  world: World,
  snow: { north: number; south: number },
  fromCol: number,
  fromRow: number,
  dc: number,
  dr: number,
): number {
  const map = world.map!;
  const row = fromRow + dr;
  if (row < 0 || row >= map.rows) return IMPASSABLE;
  const to = tileOf(map, fromCol + dc, row);
  let cost = enterCost(world, to);
  if (cost === IMPASSABLE) return IMPASSABLE;
  const width = map.rowWidthPct[row] ?? 100;
  if (dr === 0) cost = Math.trunc((cost * width) / 100);
  else if (dc !== 0) cost = Math.trunc((cost * (100 + width)) / 200);
  const level = isNorthernRow(row) ? snow.north : snow.south;
  if (isSnowy(map.snowTier[to] ?? 255, level))
    cost = Math.trunc((cost * world.army.snowCostPct) / 100);
  return Math.max(1, cost);
}

/** Factions hostile to `faction`: at war, or Independent (always hostile). */
export function isHostile(state: GameState, faction: string, other: string): boolean {
  if (faction === other) return false;
  if (other === 'independent' || faction === 'independent') return true;
  const key = faction < other ? `${faction}|${other}` : `${other}|${faction}`;
  return state.wars.includes(key);
}

/** Tiles in an enemy zone of control for `faction`: the 8 neighbours of hostile armies and garrisoned hostile settlements. */
export function hostileZoc(world: World, state: GameState, faction: string): Set<number> {
  const map = world.map!;
  const zoc = new Set<number>();
  const mark = (tile: number) => {
    const col = tile % map.cols;
    const row = Math.floor(tile / map.cols);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if (row + dr < 0 || row + dr >= map.rows) continue;
        zoc.add(tileOf(map, col + dc, row + dr));
      }
  };
  for (const id of sortedIds(state.armies)) {
    const a = state.armies[id]!;
    if (isHostile(state, faction, a.owner)) mark(a.tile);
  }
  for (const id of sortedIds(state.settlements)) {
    const st = state.settlements[id]!;
    const tile = world.settlementTile[id];
    if (tile !== undefined && st.garrison.length > 0 && isHostile(state, faction, st.owner))
      mark(tile);
  }
  return zoc;
}

/** Tiles occupied by armies (any owner) and by settlements, for blocking. */
export function occupancy(
  world: World,
  state: GameState,
): { armyAt: Map<number, string>; settlementAt: Map<number, string> } {
  const armyAt = new Map<number, string>();
  for (const id of sortedIds(state.armies)) armyAt.set(state.armies[id]!.tile, id);
  const settlementAt = new Map<number, string>();
  for (const id of sortedIds(state.settlements)) {
    const t = world.settlementTile[id];
    if (t !== undefined) settlementAt.set(t, id);
  }
  return { armyAt, settlementAt };
}
