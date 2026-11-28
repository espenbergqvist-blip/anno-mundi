/**
 * Region bake (brief §4 "Regions"): each settlement claims land by a weighted
 * flood fill from its tile (terrain costs below; impassable peaks block).
 * Land beyond MAX_COST of every settlement stays unclaimed (region 0) until
 * Phase 6a adds cultural-land, uninhabited and wilderness polygons.
 * Also derives region adjacency (shared tile edges, plus short sea crossings)
 * and sea lanes between ports (shortest water path, avoiding open ocean).
 */
import {
  MAP_COLS,
  MAP_ROWS,
  MAP_TILES,
  TERRAIN_KEYS,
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
/**
 * Flood-fill reach: about 75 plains tiles (≈ 2,000 km) of travel cost, so
 * neighbouring regions meet; only remote land (deep desert, the far north)
 * stays unclaimed until Phase 6a's wilderness polygons.
 */
export const MAX_COST = 150;
/** Regions whose coasts are this many water tiles apart or fewer count as adjacent (straits). */
export const STRAIT_TILES = 4;

export interface RegionBakeInput {
  layers: MapLayers;
  /** Settlement id → tile, already sorted by id. */
  settlements: readonly { id: string; col: number; row: number; isPort: boolean }[];
  openOceanTens: number;
  seaMaxTiles: number;
}

export interface RegionBakeResult {
  region: Uint16Array;
  regionTiles: number[];
  unclaimedLand: number;
  adjacency: [string, string][];
  seaLanes: [string, string, number][];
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

  // 1. Weighted multi-source flood fill (ties broken by region index, then tile).
  const region = new Uint16Array(MAP_TILES);
  const best = new Float64Array(MAP_TILES).fill(Infinity);
  const heap = new Heap();
  input.settlements.forEach((s, k) => {
    const i = tileIndex(s.col, s.row);
    best[i] = 0;
    heap.push([0, k + 1, i]);
  });
  for (let item = heap.pop(); item; item = heap.pop()) {
    const [c, r, i] = item;
    if (region[i] !== 0 || c > best[i]!) continue;
    region[i] = r;
    for (const n of neighbours4(i)) {
      if (region[n] !== 0 || isWater(n)) continue;
      const step = cost(n);
      if (!Number.isFinite(step)) continue;
      const nc = c + step;
      if (nc <= MAX_COST && nc < best[n]!) {
        best[n] = nc;
        heap.push([nc, r, n]);
      }
    }
  }

  const n = input.settlements.length;
  const regionTiles = new Array<number>(n + 1).fill(0);
  let unclaimedLand = 0;
  for (let i = 0; i < MAP_TILES; i++) {
    if (isWater(i)) continue;
    if (region[i]) regionTiles[region[i]!]!++;
    else unclaimedLand++;
  }

  // 2. Adjacency: shared land edges, then short sea crossings.
  const pairs = new Set<string>();
  const addPair = (a: number, b: number) => {
    if (a === b || !a || !b) return;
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
  const idOf = (r: number) => input.settlements[r - 1]!.id;
  const adjacency = [...pairs]
    .map((p) => p.split(',').map(Number) as [number, number])
    .map(([a, b]) => [idOf(a), idOf(b)] as [string, string])
    .sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : x[1] < y[1] ? -1 : x[1] > y[1] ? 1 : 0));

  // 3. Sea lanes between ports: BFS over navigable water (not open ocean) from each port's coast.
  const navigable = (i: number) =>
    isWater(i) &&
    layers.distLand[i]! < input.openOceanTens &&
    TERRAIN_KEYS[layers.terrain[i]!] !== 'lake';
  const ports = input.settlements.map((s, k) => ({ ...s, k })).filter((s) => s.isPort);
  const portStarts = ports.map((p) => {
    const t = tileIndex(p.col, p.row);
    const starts = [t, ...neighbours4(t)].flatMap((x) => [x, ...neighbours4(x)]).filter(navigable);
    return [...new Set(starts)].sort((a, b) => a - b);
  });
  const portAtWater = new Map<number, number[]>();
  portStarts.forEach((starts, pi) => {
    for (const w of starts) portAtWater.set(w, [...(portAtWater.get(w) ?? []), pi]);
  });
  const seaLanes: [string, string, number][] = [];
  const dist = new Int32Array(MAP_TILES);
  ports.forEach((p, pi) => {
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
          if (dist[nb] !== -1 || !navigable(nb)) continue;
          dist[nb] = d + 1;
          next.push(nb);
        }
      }
      wave = next;
    }
    for (const [other, d] of [...found].sort((a, b) => a[0] - b[0]))
      seaLanes.push([p.id, ports[other]!.id, d]);
  });

  return { region, regionTiles, unclaimedLand, adjacency, seaLanes };
}
