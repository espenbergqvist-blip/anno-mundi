/**
 * Region bake (brief §4 "Regions"):
 * 1. Uninhabited and wilderness polygons (region_polygons.geojson) reserve their land first;
 *    wilderness never takes land within `keepClearTiles` of a settlement.
 * 2. Each settlement claims the rest of its land mass by a weighted flood fill from its tile
 *    (terrain costs below; impassable peaks block and stay region 0).
 * 3. Islands with no settlement join the nearest settled region across a short stretch of
 *    water (ISLAND_COST); anything still left becomes one "Remote islands" wilderness region.
 * Also derives region adjacency (shared tile edges, plus short sea crossings)
 * and sea lanes between ports (shortest water path, avoiding open ocean).
 */
import {
  MAP_COLS,
  MAP_ROWS,
  MAP_TILES,
  TERRAIN_KEYS,
  TILE_DEG,
  TOP_LAT,
  WATER_TERRAINS,
  tileIndex,
  wrapCol,
  type MapLayers,
} from '@anno/sim';

export const TERRAIN_COST: Readonly<Record<string, number>> = {
  plains: 2,
  grassland: 2,
  steppe: 2,
  desert: 4,
  forest: 3,
  jungle: 4,
  hills: 3,
  mountains: 6,
  marsh: 4,
  tundra: 3,
  ice: 8,
};
/** Island pass: cost of one water tile, and the reach (≈ 13 water tiles, ≈ 350 km). */
export const ISLAND_WATER_COST = 3;
export const ISLAND_COST = 40;
/** Two settled regions touching the same wilderness are neighbours if their settlements are this close (tiles). */
export const ACROSS_WILDERNESS_TILES = 40;
/** Regions whose coasts are this many water tiles apart or fewer count as adjacent (straits). */
export const STRAIT_TILES = 4;

export interface SpecialRegionInput {
  id: string;
  name: string;
  type: 'cultural' | 'uninhabited' | 'wilderness';
  terrain?: readonly string[] | undefined;
  /** Polygon rings in [lon, lat] (GeoJSON order). */
  rings: readonly (readonly (readonly number[])[])[];
}

export interface RegionInfo {
  region: number;
  type: 'settled' | 'cultural' | 'uninhabited' | 'wilderness';
  /** Settlement id for settled regions, the polygon id otherwise. */
  id: string;
  name: string | null;
}

export interface RegionBakeInput {
  layers: MapLayers;
  specials?: readonly SpecialRegionInput[];
  keepClearTiles?: number;
  /** Settlement id → tile, already sorted by id. */
  settlements: readonly { id: string; col: number; row: number; isPort: boolean }[];
  openOceanTens: number;
  seaMaxTiles: number;
}

/** [port, port, route length in tiles] plus a trailing 1 for a deep-water (open-ocean) lane. */
export type SeaLane = [string, string, number] | [string, string, number, 1];
/** A deep-water lane is kept beside a coastal one only if it is at least this much shorter. */
export const DEEP_SHORTER_PCT = 20;
/** A port reaches the sea through coastal water up to this many tiles away. */
export const PORT_REACH = 3;

export interface RegionBakeResult {
  region: Uint16Array;
  /** Index k describes region k (index 0 is unused). */
  info: RegionInfo[];
  regionTiles: number[];
  unclaimedLand: number;
  adjacency: [string, string][];
  seaLanes: SeaLane[];
}

/** Even–odd test of a point against polygon rings in [lon, lat]. */
export function insideRings(
  lon: number,
  lat: number,
  rings: readonly (readonly (readonly number[])[])[],
): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let k = 0, j = ring.length - 1; k < ring.length; j = k++) {
      const [xi = 0, yi = 0] = ring[k]!;
      const [xj = 0, yj = 0] = ring[j]!;
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi)
        inside = !inside;
    }
  }
  return inside;
}

function neighbours4(i: number): number[] {
  const col = i % MAP_COLS;
  const row = Math.floor(i / MAP_COLS);
  const out = [tileIndex(wrapCol(col - 1), row), tileIndex(wrapCol(col + 1), row)];
  if (row > 0) out.push(i - MAP_COLS);
  if (row < MAP_ROWS - 1) out.push(i + MAP_COLS);
  return out;
}

/** Minimal binary heap keyed by [cost, regionIndex, tile] for a deterministic Dijkstra. */
class Heap {
  private readonly items: [number, number, number][] = [];
  push(x: [number, number, number]): void {
    const a = this.items;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (less(a[p]!, a[i]!)) break;
      [a[p], a[i]] = [a[i]!, a[p]!];
      i = p;
    }
  }
  pop(): [number, number, number] | undefined {
    const a = this.items;
    if (!a.length) return undefined;
    const top = a[0]!;
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && less(a[l]!, a[m]!)) m = l;
        if (r < a.length && less(a[r]!, a[m]!)) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i]!, a[m]!];
        i = m;
      }
    }
    return top;
  }
}
function less(x: [number, number, number], y: [number, number, number]): boolean {
  return x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2];
}

export function bakeRegions(input: RegionBakeInput): RegionBakeResult {
  const { layers } = input;
  const isWater = (i: number) => WATER_TERRAINS.has(layers.terrain[i]!);
  const cost = (i: number) => TERRAIN_COST[TERRAIN_KEYS[layers.terrain[i]!]!] ?? Infinity;

  const n = input.settlements.length;
  const specials = input.specials ?? [];
  const info: RegionInfo[] = [{ region: 0, type: 'settled', id: '', name: null }];
  input.settlements.forEach((s, k) =>
    info.push({ region: k + 1, type: 'settled', id: s.id, name: null }),
  );
  specials.forEach((sp, j) =>
    info.push({ region: n + 1 + j, type: sp.type, id: sp.id, name: sp.name }),
  );
  const region = new Uint16Array(MAP_TILES);
  const passable = (i: number) => !isWater(i) && Number.isFinite(cost(i));

  // 1. Polygons reserve their land (first feature wins; wilderness keeps clear of settlements).
  const nearSettlement = new Uint8Array(MAP_TILES);
  const R = input.keepClearTiles ?? 0;
  for (const s of input.settlements)
    for (let dr = -R; dr <= R; dr++)
      for (let dc = -R; dc <= R; dc++) {
        const row = s.row + dr;
        if (row >= 0 && row < MAP_ROWS) nearSettlement[tileIndex(wrapCol(s.col + dc), row)] = 1;
      }
  // An uninhabited polygon holding a (dormant) settlement is left to that settlement, which
  // owns the island once it is settled (Phase 7: Aotearoa, Rapa Nui).
  const skipSpecial = specials.map(
    (sp) =>
      sp.type === 'uninhabited' &&
      input.settlements.some((st) => {
        const lat = TOP_LAT - (st.row + 0.5) * TILE_DEG;
        const lon = -180 + (st.col + 0.5) * TILE_DEG;
        return insideRings(lon, lat, sp.rings);
      }),
  );
  if (specials.length) {
    for (let i = 0; i < MAP_TILES; i++) {
      if (!passable(i)) continue;
      const col = i % MAP_COLS;
      const row = Math.floor(i / MAP_COLS);
      const lat = TOP_LAT - (row + 0.5) * TILE_DEG;
      const lon = -180 + (col + 0.5) * TILE_DEG;
      const key = TERRAIN_KEYS[layers.terrain[i]!]!;
      for (let j = 0; j < specials.length; j++) {
        const sp = specials[j]!;
        if (skipSpecial[j]) continue;
        if (sp.terrain && !sp.terrain.includes(key)) continue;
        if (sp.type === 'wilderness' && nearSettlement[i]) continue;
        if (!insideRings(lon, lat, sp.rings)) continue;
        region[i] = n + 1 + j;
        break;
      }
    }
  }

  // 2. Weighted multi-source flood fill over the rest of the land (ties: region index, then tile).
  const best = new Float64Array(MAP_TILES).fill(Infinity);
  const heap = new Heap();
  input.settlements.forEach((s, k) => {
    const i = tileIndex(s.col, s.row);
    if (region[i]) return;
    best[i] = 0;
    heap.push([0, k + 1, i]);
  });
  for (let item = heap.pop(); item; item = heap.pop()) {
    const [c, r, i] = item;
    if (region[i] !== 0 || c > best[i]!) continue;
    region[i] = r;
    for (const nb of neighbours4(i)) {
      if (region[nb] !== 0 || !passable(nb)) continue;
      const nc = c + cost(nb);
      if (nc < best[nb]!) {
        best[nb] = nc;
        heap.push([nc, r, nb]);
      }
    }
  }

  // 3. Islands without a settlement: join the nearest settled region across a little water.
  {
    const near = new Float64Array(MAP_TILES).fill(Infinity);
    const owner = new Uint16Array(MAP_TILES);
    const h = new Heap();
    for (let i = 0; i < MAP_TILES; i++) {
      const r = region[i]!;
      if (r < 1 || r > n) continue;
      for (const nb of neighbours4(i))
        if (isWater(nb) && ISLAND_WATER_COST < near[nb]!) {
          near[nb] = ISLAND_WATER_COST;
          owner[nb] = r;
          h.push([ISLAND_WATER_COST, r, nb]);
        }
    }
    for (let item = h.pop(); item; item = h.pop()) {
      const [c, r, i] = item;
      if (c > near[i]! || owner[i] !== r) continue;
      if (!isWater(i)) {
        if (region[i]) continue;
        region[i] = r;
      }
      for (const nb of neighbours4(i)) {
        const land = passable(nb);
        if (!land && !isWater(nb)) continue;
        if (land && region[nb]) continue;
        const nc = c + (land ? cost(nb) : ISLAND_WATER_COST);
        if (nc <= ISLAND_COST && nc < near[nb]!) {
          near[nb] = nc;
          owner[nb] = r;
          h.push([nc, r, nb]);
        }
      }
    }
  }

  // 4. Whatever land is left (far islands) becomes one wilderness region.
  let remote = 0;
  for (let i = 0; i < MAP_TILES; i++) {
    if (!passable(i) || region[i]) continue;
    if (!remote) {
      remote = info.length;
      info.push({
        region: remote,
        type: 'wilderness',
        id: 'remote_islands',
        name: 'Remote islands',
      });
    }
    region[i] = remote;
  }

  const regionTiles = new Array<number>(info.length).fill(0);
  let unclaimedLand = 0;
  for (let i = 0; i < MAP_TILES; i++) {
    if (isWater(i)) continue;
    if (region[i]) regionTiles[region[i]!]!++;
    else unclaimedLand++;
  }

  // 2. Adjacency: shared land edges, then short sea crossings.
  const pairs = new Set<string>();
  const specialTouch = new Map<number, Set<number>>();
  const addPair = (a: number, b: number) => {
    if (a === b || !a || !b) return;
    if (a > n || b > n) {
      const [sp, other] = a > n ? [a, b] : [b, a];
      if (other <= n) {
        const set = specialTouch.get(sp) ?? new Set<number>();
        set.add(other);
        specialTouch.set(sp, set);
      }
      return;
    }
    pairs.add(a < b ? `${a},${b}` : `${b},${a}`);
  };
  for (let i = 0; i < MAP_TILES; i++) {
    if (!region[i]) continue;
    for (const nb of neighbours4(i)) if (region[nb]) addPair(region[i]!, region[nb]!);
  }
  // Water BFS from every coastal region tile, up to STRAIT_TILES, recording which region reached each water tile first.
  const reach = new Uint16Array(MAP_TILES);
  const depth = new Uint8Array(MAP_TILES);
  let frontier: number[] = [];
  for (let i = 0; i < MAP_TILES; i++) {
    if (!region[i]) continue;
    for (const nb of neighbours4(i)) {
      if (!isWater(nb)) continue;
      if (reach[nb] === 0) {
        reach[nb] = region[i]!;
        depth[nb] = 1;
        frontier.push(nb);
      } else addPair(reach[nb]!, region[i]!);
    }
  }
  for (let d = 1; d < STRAIT_TILES && frontier.length; d++) {
    const next: number[] = [];
    for (const w of frontier) {
      for (const nb of neighbours4(w)) {
        if (!isWater(nb)) continue;
        if (reach[nb] === 0) {
          reach[nb] = reach[w]!;
          depth[nb] = d + 1;
          next.push(nb);
        } else if (depth[nb]! + d <= STRAIT_TILES) addPair(reach[nb]!, reach[w]!);
      }
    }
    frontier = next;
  }
  // Settled regions on opposite edges of the same wilderness are neighbours when reasonably close.
  for (const sp of [...specialTouch.keys()].sort((a, b) => a - b)) {
    const list = [...specialTouch.get(sp)!].sort((a, b) => a - b);
    for (let x = 0; x < list.length; x++)
      for (let y = x + 1; y < list.length; y++) {
        const p = input.settlements[list[x]! - 1]!;
        const q = input.settlements[list[y]! - 1]!;
        const dc = Math.abs(p.col - q.col);
        const d = Math.max(Math.min(dc, MAP_COLS - dc), Math.abs(p.row - q.row));
        if (d <= ACROSS_WILDERNESS_TILES) pairs.add(`${list[x]},${list[y]}`);
      }
  }
  const idOf = (r: number) => input.settlements[r - 1]!.id;
  const adjacency = [...pairs]
    .map((p) => p.split(',').map(Number) as [number, number])
    .map(([a, b]) => [idOf(a), idOf(b)] as [string, string])
    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0));

  // 3. Sea lanes between ports. Coastal lanes avoid open ocean; a deep-water lane (brief §5.8) is
  //    added where crossing open ocean is the only route or clearly shorter (DEEP_SHORTER_PCT).
  const sea = (i: number) => isWater(i) && TERRAIN_KEYS[layers.terrain[i]!] !== 'lake';
  const coastal = (i: number) => sea(i) && layers.distLand[i]! < input.openOceanTens;
  const ports = input.settlements.map((s, k) => ({ ...s, k })).filter((s) => s.isPort);
  const portStarts = ports.map((p) => {
    // Coastal water within PORT_REACH tiles (Chebyshev) of the port's tile: fjords and river ports.
    const starts: number[] = [];
    for (let dr = -PORT_REACH; dr <= PORT_REACH; dr++)
      for (let dc = -PORT_REACH; dc <= PORT_REACH; dc++) {
        const row = p.row + dr;
        if (row < 0 || row >= MAP_ROWS) continue;
        const x = tileIndex(wrapCol(p.col + dc), row);
        if (coastal(x)) starts.push(x);
      }
    return [...new Set(starts)].sort((a, b) => a - b);
  });
  const portAtWater = new Map<number, number[]>();
  portStarts.forEach((starts, pi) => {
    for (const w of starts) portAtWater.set(w, [...(portAtWater.get(w) ?? []), pi]);
  });
  const dist = new Int32Array(MAP_TILES);
  const lanesFrom = (pi: number, ok: (i: number) => boolean): Map<number, number> => {
    dist.fill(-1);
    let wave = portStarts[pi]!;
    for (const w of wave) dist[w] = 0;
    const found = new Map<number, number>();
    for (let d = 0; wave.length && d <= input.seaMaxTiles; d++) {
      const next: number[] = [];
      for (const w of wave) {
        for (const other of portAtWater.get(w) ?? [])
          if (other > pi && !found.has(other)) found.set(other, d);
        for (const nb of neighbours4(w)) {
          if (dist[nb] !== -1 || !ok(nb)) continue;
          dist[nb] = d + 1;
          next.push(nb);
        }
      }
      wave = next;
    }
    return found;
  };
  const seaLanes: SeaLane[] = [];
  ports.forEach((p, pi) => {
    const near = lanesFrom(pi, coastal);
    const far = lanesFrom(pi, sea);
    for (const other of [...new Set([...near.keys(), ...far.keys()])].sort((a, b) => a - b)) {
      const dc = near.get(other);
      const dd = far.get(other);
      if (dc !== undefined) seaLanes.push([p.id, ports[other]!.id, dc]);
      if (dd !== undefined && (dc === undefined || dd * 100 < dc * (100 - DEEP_SHORTER_PCT)))
        seaLanes.push([p.id, ports[other]!.id, dd, 1]);
    }
  });

  return { region, info, regionTiles, unclaimedLand, adjacency, seaLanes };
}
