/**
 * Army movement (brief §4 tile width, §5.8 costs and zones of control).
 * Integer costs in hundredths of a movement point; no trigonometry: the
 * east–west scaling uses the baked rowWidthPct table.
 */
import { riverMapIn } from './riverCourses.ts';
import { isNorthernRow, isSnowy, snowLevels, snowShift } from '../climate.ts';
import { dateOfTurn } from '../calendar.ts';
import type { World, WorldMap } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { compareIds, sortedIds, stableIds } from '../util/sortedIds.ts';
import { remembered, sameList, sameMap } from '../util/verify.ts';
import { armiesByTile } from '../indexes.ts';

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
/** The most squares in the way of one order. */
export const PATH_MAX = 2000;

export function tileOf(map: WorldMap, col: number, row: number): number {
  return row * map.cols + (((col % map.cols) + map.cols) % map.cols);
}

const costTables = new WeakMap<World, readonly number[]>();

/** Cost of entering each terrain id (speed pass): worked out once per world, not per step. */
function costTable(world: World): readonly number[] {
  return remembered(
    costTables,
    world,
    () =>
      world.map!.terrainKeys.map((key) => {
        const i = (LAND_COST_ORDER as readonly string[]).indexOf(key);
        return i < 0 ? IMPASSABLE : (world.army.terrainCost[i] ?? IMPASSABLE);
      }),
    sameList,
    'terrain costs',
  );
}

/** Base cost of entering a tile (before width scaling and season), or IMPASSABLE. */
export function enterCost(world: World, tile: number): number {
  // Water, impassable peaks and anything off the map have no cost in the table.
  const cost = costTable(world)[world.map!.terrain[tile]!];
  return cost === undefined ? IMPASSABLE : cost;
}

/**
 * What a step's cost depends on besides the map: this turn's snow levels and (Phase 17a, M5) the
 * year, which says whether a land bridge is still open. Without a year every bridge is closed.
 */
export interface StepConditions {
  north: number;
  south: number;
  year?: number;
}

/** Snow levels for the current turn (north/south), from the season and the turn's winter severity. */
export function currentSnow(state: GameState): StepConditions {
  const d = dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear);
  // Phase 17a (M4): each winter's snowline lies a little north or south of the usual one.
  const shift = snowShift(state.meta.seed, state.meta.turn, state.rules.snowShiftMax ?? 0);
  return { ...snowLevels(d.season, state.meta.winterSeverity, shift), year: d.year };
}

const bridgeTables = new WeakMap<WorldMap, ReadonlyMap<number, number>>();

/** Land-bridge tiles → the year they close (Phase 17a, M5). */
export function bridgeTiles(map: WorldMap): ReadonlyMap<number, number> {
  let t = bridgeTables.get(map);
  if (!t) {
    const m = new Map<number, number>();
    for (const b of map.landBridges ?? []) for (const tile of b.tiles) m.set(tile, b.untilYear);
    bridgeTables.set(map, (t = m));
  }
  return t;
}

/** Is this tile a land bridge that can still be walked in `year`? */
export function bridgeOpen(map: WorldMap, tile: number, year: number | undefined): boolean {
  if (year === undefined) return false;
  const until = bridgeTiles(map).get(tile);
  return until !== undefined && year < until;
}

/** A tile's flags; 0 off the top or bottom of the map (columns wrap). */
function flagsAt(map: WorldMap, col: number, row: number): number {
  return map.flags[row * map.cols + (((col % map.cols) + map.cols) % map.cols)]! | 0;
}

/** True when the edge between two orthogonally or diagonally adjacent tiles crosses a river. */
export function crossesRiver(
  map: WorldMap,
  fromCol: number,
  fromRow: number,
  dc: number,
  dr: number,
): boolean {
  const E = map.riverEastFlag;
  const S = map.riverSouthFlag;
  if (dr === 0) return (flagsAt(map, dc > 0 ? fromCol : fromCol - 1, fromRow) & E) !== 0;
  if (dc === 0) return (flagsAt(map, fromCol, dr > 0 ? fromRow : fromRow - 1) & S) !== 0;
  // Diagonal: crossing either of the two edges that meet at the corner counts.
  const ec = dc > 0 ? fromCol : fromCol - 1;
  if (((flagsAt(map, ec, fromRow) | flagsAt(map, ec, fromRow + dr)) & E) !== 0) return true;
  const sr = dr > 0 ? fromRow : fromRow - 1;
  return ((flagsAt(map, fromCol, sr) | flagsAt(map, fromCol + dc, sr)) & S) !== 0;
}

/** The road level (0 = none) of the city whose region holds this tile. */
function roadLevelAt(world: World, state: GameState, tile: number): number {
  const map = world.map!;
  const sid = map.regionSettlement[map.region[tile] ?? 0];
  return sid ? (state.settlements[sid]?.buildings['roads'] ?? 0) : 0;
}

/**
 * Owner request (6 December 2026): roads speed up marching. A step into a region whose city has
 * roads costs `army.roadStepCostPct` of its usual movement for that road level (at least 1).
 */
export function withRoads(world: World, cost: number, level: number): number {
  const pct = level > 0 ? world.army.roadStepCostPct?.[level - 1] : undefined;
  return pct === undefined ? cost : Math.max(1, Math.trunc((cost * pct) / 100));
}

/** The cheapest a step may become on roads, percent (for route-search distance estimates). */
export function bestRoadPct(world: World): number {
  return Math.min(100, ...(world.army.roadStepCostPct ?? []));
}

/** Does this tile's region belong to a city with the highest road level (a quick river crossing)? */
function topRoads(world: World, state: GameState, tile: number): boolean {
  const map = world.map!;
  const sid = map.regionSettlement[map.region[tile] ?? 0];
  if (!sid) return false;
  const top = world.buildings['roads']?.levels.length ?? 0;
  return top > 0 && (state.settlements[sid]?.buildings['roads'] ?? 0) >= top;
}

/**
 * Extra movement for a step across a river (owner request, Phase 6a): `army.riverCrossingCost`,
 * or nothing where the region on either bank has a city with the highest roads (brief §5.8's
 * "ford or bridge").
 */
export function riverCost(
  world: World,
  state: GameState,
  fromCol: number,
  fromRow: number,
  dc: number,
  dr: number,
): number {
  const map = world.map!;
  // Phase 17c-1 (J1): the rivers as they run this year.
  if (
    !crossesRiver(
      riverMapIn(map, dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year),
      fromCol,
      fromRow,
      dc,
      dr,
    )
  )
    return 0;
  const from = tileOf(map, fromCol, fromRow);
  const to = tileOf(map, fromCol + dc, fromRow + dr);
  if (topRoads(world, state, from) || topRoads(world, state, to)) return 0;
  return world.army.riverCrossingCost;
}

/**
 * Full cost of a step for an army: terrain, width and snow (`stepCost`), less on roads in the region
 * stepped into, plus any river crossing.
 */
export function moveStepCost(
  world: World,
  state: GameState,
  snow: StepConditions,
  fromCol: number,
  fromRow: number,
  dc: number,
  dr: number,
): number {
  const base = stepCost(world, snow, fromCol, fromRow, dc, dr);
  if (base === IMPASSABLE) return IMPASSABLE;
  const to = tileOf(world.map!, fromCol + dc, fromRow + dr);
  return (
    withRoads(world, base, roadLevelAt(world, state, to)) +
    riverCost(world, state, fromCol, fromRow, dc, dr)
  );
}

/**
 * `moveStepCost` (or `stepCost`, for agents) with everything that holds for a whole route search
 * worked out once (speed pass 2): the terrain cost table, this year's rivers, the snow levels and,
 * per region, whether its city has the highest roads. A search asks for a step cost hundreds of
 * thousands of times a turn; the answers are exactly those of `moveStepCost` and `stepCost`.
 */
export function stepCoster(
  world: World,
  state: GameState,
  snow: StepConditions,
  rivers: boolean,
): (fromCol: number, fromRow: number, dc: number, dr: number) => number {
  const map = world.map!;
  const costs = costTable(world);
  const terrain = map.terrain;
  const cols = map.cols;
  const rows = map.rows;
  const widths = map.rowWidthPct;
  const snowTier = map.snowTier;
  const snowPct = world.army.snowCostPct;
  const bridgeCost = world.army.terrainCost[0] ?? 100;
  const crossing = world.army.riverCrossingCost;
  const year = rivers
    ? dateOfTurn(state.meta.turn, state.meta.pacing, state.meta.startYear).year
    : undefined;
  const riverMap = rivers ? riverMapIn(map, year) : map;
  // Per region: 0 = not looked at yet, 1 = top roads, 2 = not.
  const roads = new Uint8Array(map.regionSettlement.length + 1);
  // Per region: road level + 1 (0 = not looked at yet); only armies march faster on roads.
  const roadLevels = new Uint8Array(map.regionSettlement.length + 1);
  const roadsOn = rivers && (world.army.roadStepCostPct?.length ?? 0) > 0;
  const levelAt = (tile: number): number => {
    const idx = map.region[tile] ?? 0;
    if (idx >= roadLevels.length) return roadLevelAt(world, state, tile);
    let v = roadLevels[idx]!;
    if (v === 0) roadLevels[idx] = v = roadLevelAt(world, state, tile) + 1;
    return v - 1;
  };
  const top = (tile: number): boolean => {
    const idx = map.region[tile] ?? 0;
    if (idx >= roads.length) return topRoads(world, state, tile);
    let v = roads[idx]!;
    if (v === 0) roads[idx] = v = topRoads(world, state, tile) ? 1 : 2;
    return v === 1;
  };
  return (fromCol, fromRow, dc, dr) => {
    const row = fromRow + dr;
    if (row < 0 || row >= rows) return IMPASSABLE;
    const col = fromCol + dc;
    const to = row * cols + (((col % cols) + cols) % cols);
    let cost = costs[terrain[to]!];
    if (cost === undefined || cost === IMPASSABLE) {
      if (!bridgeOpen(map, to, snow.year)) return IMPASSABLE;
      cost = bridgeCost;
    }
    const width = widths[row] ?? 100;
    if (dr === 0) cost = Math.trunc((cost * width) / 100);
    else if (dc !== 0) cost = Math.trunc((cost * (100 + width)) / 200);
    const level = isNorthernRow(row) ? snow.north : snow.south;
    if (isSnowy(snowTier[to] ?? 255, level)) cost = Math.trunc((cost * snowPct) / 100);
    cost = Math.max(1, cost);
    if (roadsOn) cost = withRoads(world, cost, levelAt(to));
    if (!rivers || !crossesRiver(riverMap, fromCol, fromRow, dc, dr)) return cost;
    if (top(tileOf(map, fromCol, fromRow)) || top(to)) return cost;
    return cost + crossing;
  };
}

/**
 * Cost of one step (dc, dr ∈ {-1,0,1}) from a tile: base terrain cost of the
 * destination, × row width east–west (brief §4), × snow multiplier.
 */
export function stepCost(
  world: World,
  snow: StepConditions,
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
  if (cost === IMPASSABLE) {
    // Phase 17a (M5): a land bridge is walked like open plains while it stands.
    if (!bridgeOpen(map, to, snow.year)) return IMPASSABLE;
    cost = world.army.terrainCost[0] ?? 100;
  }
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
  // (Speed pass: hostility is asked once per owner, not once per army and settlement.)
  const hostile = new Map<string, boolean>();
  for (const id of sortedIds(state.armies)) {
    const a = state.armies[id]!;
    let h = hostile.get(a.owner);
    if (h === undefined) hostile.set(a.owner, (h = isHostile(state, faction, a.owner)));
    if (h) mark(a.tile);
  }
  for (const id of stableIds(state.settlements)) {
    const st = state.settlements[id]!;
    if (st.garrison.length === 0) continue;
    const tile = world.settlementTile[id];
    if (tile === undefined) continue;
    let h = hostile.get(st.owner);
    if (h === undefined) hostile.set(st.owner, (h = isHostile(state, faction, st.owner)));
    if (h) mark(tile);
  }
  return zoc;
}

/**
 * `hostileZoc(...).has(tile)`, answered tile by tile (speed pass, December 2026). A march asks
 * about the few tiles on its way, so the whole set (nine tiles around every hostile army and
 * garrisoned settlement, several thousand entries) need not be built for each march: a tile is in
 * the zone when one of its nine neighbours holds a hostile army or a hostile garrisoned settlement.
 */
export function hostileZocLazy(
  world: World,
  state: GameState,
  faction: string,
  /**
   * The armies record is complete (not a working copy edited in place), so the armies near a tile
   * can be looked up by square. (Speed pass 5: a march used to list the squares of every hostile
   * army first, to ask about the few on its way.)
   */
  complete = false,
): { has(tile: number): boolean } {
  const map = world.map!;
  const hostile = new Map<string, boolean>();
  const foe = (owner: string): boolean => {
    let h = hostile.get(owner);
    if (h === undefined) hostile.set(owner, (h = isHostile(state, faction, owner)));
    return h;
  };
  let foeArmyOn: (tile: number) => boolean;
  if (complete) {
    const byTile = armiesByTile(state.armies);
    foeArmyOn = (t) => byTile.get(t)?.some((id) => foe(state.armies[id]!.owner)) ?? false;
  } else {
    const tiles = new Set<number>();
    for (const id of sortedIds(state.armies)) {
      const a = state.armies[id]!;
      if (foe(a.owner)) tiles.add(a.tile);
    }
    foeArmyOn = (t) => tiles.has(t);
  }
  return {
    has(tile: number): boolean {
      const col = tile % map.cols;
      const row = Math.floor(tile / map.cols);
      for (let dr = -1; dr <= 1; dr++) {
        if (row + dr < 0 || row + dr >= map.rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const t = tileOf(map, col + dc, row + dr);
          if (foeArmyOn(t)) return true;
          for (const sid of settlementsOn(world, t)) {
            const st = state.settlements[sid];
            if (st && st.garrison.length > 0 && foe(st.owner)) return true;
          }
        }
      }
      return false;
    },
  };
}

const settlementMaps = new WeakMap<World, { at: Map<number, string>; has: Uint8Array }>();
const coveredBy = new WeakMap<World, WeakMap<object, boolean>>();

function settlementMapOf(world: World, ids: readonly string[]): Map<number, string> {
  const at = new Map<number, string>();
  for (const id of ids) {
    const t = world.settlementTile[id];
    if (t !== undefined) at.set(t, id);
  }
  return at;
}

/**
 * Where the settlements stand (speed pass): they never move, so the answer is worked out once per
 * world and shared by every state whose settlements include all the placed ones (every real
 * game). `has` is one byte per tile (1 = a settlement) for the route search's inner loop; it is
 * null for a hand-made state that lacks some of the world's settlements, which gets its own map.
 */
export function settlementTiles(
  world: World,
  state: GameState,
): { at: ReadonlyMap<number, string>; has: Uint8Array | null } {
  let byState = coveredBy.get(world);
  if (!byState) coveredBy.set(world, (byState = new WeakMap()));
  // Speed pass 3: remembered by the record's id list, which copies with the same keys share
  // (`sameKeysAs`), so a copied settlements record is not checked again town by town.
  const ids = stableIds(state.settlements);
  const covers = remembered(
    byState,
    ids,
    () => stableIds(world.settlementTile).every((id) => state.settlements[id] !== undefined),
    (a, b) => a === b,
    'settlement coverage',
  );
  if (!covers) return { at: settlementMapOf(world, stableIds(state.settlements)), has: null };
  return remembered(
    settlementMaps,
    world,
    () => {
      const at = settlementMapOf(world, stableIds(world.settlementTile));
      const has = new Uint8Array(world.map ? world.map.cols * world.map.rows : 0);
      for (const t of at.keys()) if (t >= 0 && t < has.length) has[t] = 1;
      return { at, has };
    },
    (a, b) => sameMap(a.at, b.at),
    'settlement tiles',
  );
}

const tileSettlements = new WeakMap<World, Map<number, string[]>>();

/**
 * The settlements on a tile or one of its 8 neighbours (columns wrap), in id order: the same
 * answer as testing every placed settlement's distance, from a table built once per world.
 */
function settlementsByTile(world: World): Map<number, string[]> {
  let byTile = tileSettlements.get(world);
  if (!byTile) {
    byTile = new Map();
    for (const id of stableIds(world.settlementTile)) {
      const t = world.settlementTile[id]!;
      const list = byTile.get(t);
      if (list) list.push(id);
      else byTile.set(t, [id]);
    }
    tileSettlements.set(world, byTile);
  }
  return byTile;
}

const NO_SETTLEMENTS: readonly string[] = Object.freeze([]);

/**
 * The placed settlements standing on a tile, in id order (shared: do not change it). The same
 * answer as looking through every placed settlement for that tile, from a table built once per
 * world.
 */
export function settlementsOn(world: World, tile: number): readonly string[] {
  return settlementsByTile(world).get(tile) ?? NO_SETTLEMENTS;
}

export function settlementsAround(world: World, tile: number): string[] {
  const map = world.map;
  if (!map) return [];
  const byTile = settlementsByTile(world);
  const out: string[] = [];
  const col = tile % map.cols;
  const row = Math.floor(tile / map.cols);
  for (let dr = -1; dr <= 1; dr++) {
    if (row + dr < 0 || row + dr >= map.rows) continue;
    for (let dc = -1; dc <= 1; dc++) {
      const here = byTile.get(tileOf(map, col + dc, row + dr));
      if (here) for (const id of here) out.push(id);
    }
  }
  return out.sort(compareIds);
}

/** Tiles occupied by armies (any owner) and by settlements, for blocking. */
export function occupancy(
  world: World,
  state: GameState,
): { armyAt: ArmyAt; settlementAt: ReadonlyMap<number, string> } {
  const armyAt = new Map<number, string>();
  for (const id of sortedIds(state.armies)) armyAt.set(state.armies[id]!.tile, id);
  return { armyAt, settlementAt: settlementTiles(world, state).at };
}

/**
 * `occupancy` for a state whose armies record is complete and will not be edited in place (army
 * orders and marches; not the battle and siege steps, which edit their working copy). Speed pass
 * 3: answered from the remembered armies-by-tile lookup instead of a map of every army built
 * afresh for each move.
 */
export function occupancyOf(
  world: World,
  state: GameState,
): { armyAt: ArmyAt; settlementAt: ReadonlyMap<number, string> } {
  return {
    armyAt: armyAtOf(armiesByTile(state.armies)),
    settlementAt: settlementTiles(world, state).at,
  };
}

/** The army standing on a tile: the last in id order when several share it. */
export interface ArmyAt {
  get(tile: number): string | undefined;
  has(tile: number): boolean;
}

const armyAtCache = new WeakMap<ReadonlyMap<number, readonly string[]>, ArmyAt>();

/**
 * Speed pass 3: answered from the remembered armies-by-tile lookup instead of a map of every army
 * built afresh for each move. The answer is the one the old map gave: it was filled in id order,
 * so the last army in id order on a tile was the one it kept.
 */
function armyAtOf(byTile: ReadonlyMap<number, readonly string[]>): ArmyAt {
  let hit = armyAtCache.get(byTile);
  if (!hit) {
    hit = {
      get: (tile) => {
        const ids = byTile.get(tile);
        return ids ? ids[ids.length - 1] : undefined;
      },
      has: (tile) => byTile.has(tile),
    };
    armyAtCache.set(byTile, hit);
  }
  return hit;
}
