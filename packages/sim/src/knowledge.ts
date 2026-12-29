/**
 * Phase 17c-3 (J3): starting maps of the known world. Each realm knows only part of the world: land
 * by region (a realm knows a region or not), sea by squares of 2° (`CELL` tiles). What a realm knows
 * is kept in the save as two bit sets per realm (base64). At the start it is what its people knew in
 * 1000 (`data/knowledge/known_1000.json`, plus the land around its towns and its trade partners'
 * towns); it grows with sight (towns, armies, fleets, agents) and with traded maps.
 *
 * A game without historical starting maps has no `state.knowledge`: everyone knows everything.
 */
import type { Balance, KnowledgeData } from './data/schemas.ts';
import { TILE_DEG, TOP_LAT } from './data/mapFormat.ts';
import type { World, WorldMap } from './economy/world.ts';
import type { GameState } from './state.ts';
import { inCulture } from './culture.ts';
import { sortedIds, stableIds } from './util/sortedIds.ts';
import { sharesMap } from './diplomacy/relations.ts';
import { religionOf } from './religion/realmReligion.ts';

/** What one realm knows: bit sets of regions and of sea squares, base64. */
export interface KnownLands {
  regions: string;
  sea: string;
}

/** Sea squares are this many tiles on a side (2° at 0.25° tiles). */
export const CELL = 8;

export interface KnowledgeRules {
  /** Land within this distance of a realm's own towns is known at the start (km). */
  startRadiusKm: number;
  /** Trade partners' towns are known at the start: up to this many regions away by land … */
  tradeLandSteps: number;
  /** … or this many sea tiles along the coasts. */
  tradeSeaTiles: number;
}
export const DEFAULT_KNOWLEDGE_RULES: KnowledgeRules = {
  startRadiusKm: 500,
  tradeLandSteps: 2,
  tradeSeaTiles: 60,
};

export function knowledgeRulesFrom(balance: Balance): KnowledgeRules {
  const get = (k: string) => {
    const e = balance[k];
    if (!e || typeof e.value !== 'number') throw new Error(`balance.json is missing ${k}`);
    return e.value;
  };
  return {
    startRadiusKm: get('knowledge.startRadiusKm'),
    tradeLandSteps: get('knowledge.tradeLandSteps'),
    tradeSeaTiles: get('knowledge.tradeSeaTiles'),
  };
}

// ---------------------------------------------------------------------------------------------
// Bit sets in base64 (no browser APIs in the rules).

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_INDEX = new Map([...B64].map((ch, i) => [ch, i]));

export function encodeBits(bits: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bits.length; i += 3) {
    const a = bits[i]!;
    const b = bits[i + 1] ?? 0;
    const c = bits[i + 2] ?? 0;
    out += B64[a >> 2]! + B64[((a & 3) << 4) | (b >> 4)]!;
    out += B64[((b & 15) << 2) | (c >> 6)]! + B64[c & 63]!;
  }
  return out;
}

export function decodeBits(text: string, bytes: number): Uint8Array {
  const out = new Uint8Array(bytes);
  let o = 0;
  for (let i = 0; i + 3 < text.length + 3 && o < bytes; i += 4) {
    const n0 = B64_INDEX.get(text[i] ?? 'A') ?? 0;
    const n1 = B64_INDEX.get(text[i + 1] ?? 'A') ?? 0;
    const n2 = B64_INDEX.get(text[i + 2] ?? 'A') ?? 0;
    const n3 = B64_INDEX.get(text[i + 3] ?? 'A') ?? 0;
    out[o++] = (n0 << 2) | (n1 >> 4);
    if (o < bytes) out[o++] = ((n1 & 15) << 4) | (n2 >> 2);
    if (o < bytes) out[o++] = ((n2 & 3) << 6) | n3;
  }
  return out;
}

const has = (bits: Uint8Array, i: number) => ((bits[i >> 3] ?? 0) & (1 << (i & 7))) !== 0;
const set = (bits: Uint8Array, i: number) => {
  bits[i >> 3] = (bits[i >> 3] ?? 0) | (1 << (i & 7));
};

// ---------------------------------------------------------------------------------------------
// The map's regions and sea squares (worked out once per map).

export interface KnowledgeIndex {
  regionCount: number;
  cellCols: number;
  cellRows: number;
  /** Per region: a tile near its middle (its town, else the middle of its tiles). */
  regionTile: Int32Array;
  /** Per region: the sea squares it touches, and those beside them (its coasts). */
  regionCells: readonly (readonly number[])[];
  /**
   * Per region: 1 when its land is known square by square, like the sea (regions without a town:
   * remote islands, ice, deserts). Owner bug report (22 December 2026): the map's leftover islands
   * all over the world form one "Remote islands" region, so a realm that knew one of them knew
   * them all.
   */
  bySquare: Uint8Array;
}

const indexCache = new WeakMap<WorldMap, KnowledgeIndex>();

export const cellOf = (map: { cols: number }, tile: number) => {
  const cellCols = Math.ceil(map.cols / CELL);
  return (
    Math.floor(Math.floor(tile / map.cols) / CELL) * cellCols + Math.floor((tile % map.cols) / CELL)
  );
};

export function knowledgeIndex(world: World): KnowledgeIndex {
  const map = world.map!;
  const hit = indexCache.get(map);
  if (hit) return hit;
  const regionCount = map.regionSettlement.length;
  const cellCols = Math.ceil(map.cols / CELL);
  const cellRows = Math.ceil(map.rows / CELL);
  const sumC = new Float64Array(regionCount);
  const sumR = new Float64Array(regionCount);
  const count = new Int32Array(regionCount);
  const cells: Set<number>[] = Array.from({ length: regionCount }, () => new Set<number>());
  for (let t = 0; t < map.cols * map.rows; t++) {
    const r = map.region[t] ?? 0;
    if (!r) continue;
    sumC[r]! += t % map.cols;
    sumR[r]! += Math.floor(t / map.cols);
    count[r]!++;
    cells[r]!.add(cellOf(map, t));
  }
  const regionTile = new Int32Array(regionCount).fill(-1);
  const regionCells: number[][] = [];
  for (let r = 0; r < regionCount; r++) {
    const sid = map.regionSettlement[r];
    const st = sid ? world.settlementTile[sid] : undefined;
    if (st !== undefined) regionTile[r] = st;
    else if (count[r]) {
      const c = Math.round(sumC[r]! / count[r]!);
      const row = Math.round(sumR[r]! / count[r]!);
      regionTile[r] = row * map.cols + c;
    }
    // The region's squares and the squares beside them: its coastal waters.
    const near = new Set<number>();
    for (const cell of cells[r]!) {
      const cc = cell % cellCols;
      const cr = Math.floor(cell / cellCols);
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
          const rr = cr + dr;
          if (rr < 0 || rr >= cellRows) continue;
          near.add(rr * cellCols + ((((cc + dc) % cellCols) + cellCols) % cellCols));
        }
    }
    regionCells.push([...near].sort((a, b) => a - b));
  }
  const bySquare = new Uint8Array(regionCount);
  for (let r = 1; r < regionCount; r++) if (!map.regionSettlement[r]) bySquare[r] = 1;
  const idx = { regionCount, cellCols, cellRows, regionTile, regionCells, bySquare };
  indexCache.set(map, idx);
  return idx;
}

// ---------------------------------------------------------------------------------------------
// Reading what a realm knows.

interface Decoded {
  regions: Uint8Array;
  sea: Uint8Array;
}
const decodeCache = new WeakMap<KnownLands, Decoded>();

function decoded(world: World, k: KnownLands): Decoded {
  const hit = decodeCache.get(k);
  if (hit) return hit;
  const idx = knowledgeIndex(world);
  const d = {
    regions: decodeBits(k.regions, Math.ceil(idx.regionCount / 8)),
    sea: decodeBits(k.sea, Math.ceil((idx.cellCols * idx.cellRows) / 8)),
  };
  decodeCache.set(k, d);
  return d;
}

/** Is historical knowledge in play for this realm? (No: it knows the whole world.) */
export function limitedKnowledge(state: GameState, faction: string): boolean {
  return !!state.knowledge?.[faction];
}

/**
 * The region by which a tile's land is known, or 0 when the tile is known by its square (sea, land
 * outside regions, and regions without a town).
 */
function knownByRegion(world: World, tile: number): number {
  const r = world.map!.region[tile] ?? 0;
  return r && !knowledgeIndex(world).bySquare[r] ? r : 0;
}

/** Does the realm know this tile? Land by its region, the rest by its square. */
export function knowsTile(world: World, state: GameState, faction: string, tile: number): boolean {
  const k = state.knowledge?.[faction];
  if (!k || !world.map) return true;
  const d = decoded(world, k);
  const r = knownByRegion(world, tile);
  return r ? has(d.regions, r) : has(d.sea, cellOf(world.map, tile));
}

/** Does the realm know where this town is? */
export function knowsSettlement(
  world: World,
  state: GameState,
  faction: string,
  sid: string,
): boolean {
  const t = world.settlementTile[sid];
  return t === undefined || knowsTile(world, state, faction, t);
}

const realmsCache = new WeakMap<GameState, Map<string, Set<string>>>();

/** The realms this realm knows of (it knows one of their towns); null when it knows everything. */
export function knownRealms(world: World, state: GameState, faction: string): Set<string> | null {
  if (!state.knowledge?.[faction]) return null;
  let byFaction = realmsCache.get(state);
  if (!byFaction) {
    byFaction = new Map();
    realmsCache.set(state, byFaction);
  }
  const hit = byFaction.get(faction);
  if (hit) return hit;
  const out = new Set<string>([faction]);
  for (const sid of stableIds(state.settlements)) {
    const o = state.settlements[sid]!.owner;
    if (!out.has(o) && knowsSettlement(world, state, faction, sid)) out.add(o);
  }
  byFaction.set(faction, out);
  return out;
}

/** Does the realm know of this other realm (any of its towns)? */
export function knowsRealm(
  world: World,
  state: GameState,
  faction: string,
  other: string,
): boolean {
  return knownRealms(world, state, faction)?.has(other) ?? true;
}

/** One byte per tile, 1 = known; null when the realm knows the whole world. */
export function knownTiles(world: World, state: GameState, faction: string): Uint8Array | null {
  const k = state.knowledge?.[faction];
  const map = world.map;
  if (!k || !map) return null;
  const d = decoded(world, k);
  const bySquare = knowledgeIndex(world).bySquare;
  const out = new Uint8Array(map.cols * map.rows);
  for (let t = 0; t < out.length; t++) {
    const r0 = map.region[t] ?? 0;
    const r = bySquare[r0] ? 0 : r0;
    out[t] = (r ? has(d.regions, r) : has(d.sea, cellOf(map, t))) ? 1 : 0;
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Building and growing knowledge.

/** Mutable bit sets for one realm while knowledge grows. */
class Growing {
  constructor(
    private readonly world: World,
    public regions: Uint8Array,
    public sea: Uint8Array,
    public changed = false,
  ) {}
  region(r: number): void {
    if (r <= 0 || has(this.regions, r) || knowledgeIndex(this.world).bySquare[r]) return;
    set(this.regions, r);
    this.changed = true;
    for (const c of knowledgeIndex(this.world).regionCells[r] ?? []) this.cell(c);
  }
  cell(c: number): void {
    if (has(this.sea, c)) return;
    set(this.sea, c);
    this.changed = true;
  }
  tile(t: number): void {
    const r = knownByRegion(this.world, t);
    if (r) this.region(r);
    else this.cell(cellOf(this.world.map!, t));
  }
  done(): KnownLands {
    return { regions: encodeBits(this.regions), sea: encodeBits(this.sea) };
  }
}

function emptyGrowing(world: World): Growing {
  const idx = knowledgeIndex(world);
  return new Growing(
    world,
    new Uint8Array(Math.ceil(idx.regionCount / 8)),
    new Uint8Array(Math.ceil((idx.cellCols * idx.cellRows) / 8)),
  );
}

/** Rows and columns of a box of whole degrees (columns may wrap across 180°). */
function boxCells(
  world: World,
  [latMin, latMax, lonMin, lonMax]: readonly number[],
): { inside: (row: number, col: number) => boolean } {
  const perDeg = Math.round(1 / TILE_DEG);
  const map = world.map!;
  const r0 = (TOP_LAT - latMax!) * perDeg;
  const r1 = (TOP_LAT - latMin!) * perDeg;
  const c0 = (lonMin! + 180) * perDeg;
  const c1 = (lonMax! + 180) * perDeg;
  const width = (((c1 - c0) % map.cols) + map.cols) % map.cols || map.cols;
  return {
    inside: (row, col) =>
      row >= r0 && row < r1 && (((col - c0) % map.cols) + map.cols) % map.cols < width,
  };
}

/** Each area's regions and sea squares (worked out once per map and data). */
const areaCache = new WeakMap<KnowledgeData, Map<string, { regions: number[]; cells: number[] }>>();
function areaParts(world: World, data: KnowledgeData) {
  const hit = areaCache.get(data);
  if (hit) return hit;
  const map = world.map!;
  const idx = knowledgeIndex(world);
  const out = new Map<string, { regions: number[]; cells: number[] }>();
  for (const area of data.areas) {
    const boxes = area.boxes.map((b) => boxCells(world, b));
    const inside = (t: number) =>
      boxes.some((b) => b.inside(Math.floor(t / map.cols), t % map.cols));
    const regions: number[] = [];
    for (let r = 1; r < idx.regionCount; r++) {
      const t = idx.regionTile[r]!;
      if (t >= 0 && inside(t)) regions.push(r);
    }
    const cells: number[] = [];
    for (let c = 0; c < idx.cellCols * idx.cellRows; c++) {
      const row = Math.floor(c / idx.cellCols) * CELL + CELL / 2;
      const col = (c % idx.cellCols) * CELL + CELL / 2;
      if (row < map.rows && inside(row * map.cols + col)) cells.push(c);
    }
    out.set(area.id, { regions, cells });
  }
  areaCache.set(data, out);
  return out;
}

/**
 * What every realm knows at the start: its culture's (and its own) areas, its faith's holy places,
 * the land within `startRadiusKm` of its towns and its trade partners' towns.
 */
export function startingKnowledge(
  world: World,
  state: GameState,
  data: KnowledgeData,
  rules: KnowledgeRules = world.knowledgeRules ?? DEFAULT_KNOWLEDGE_RULES,
): Record<string, KnownLands> {
  const map = world.map;
  if (!map) return {};
  const parts = areaParts(world, data);
  const idx = knowledgeIndex(world);
  const out: Record<string, KnownLands> = {};
  const towns = new Map<string, string[]>();
  for (const sid of stableIds(state.settlements)) {
    const o = state.settlements[sid]!.owner;
    const list = towns.get(o) ?? [];
    list.push(sid);
    towns.set(o, list);
  }
  // Distances in tiles, east–west shrunk by latitude (as `distanceKm`).
  const kmPerTile = Math.round(TILE_DEG * 111);
  const radius = Math.trunc(rules.startRadiusKm / kmPerTile);
  for (const f of sortedIds(state.factions)) {
    if (f === 'independent') continue;
    const g = emptyGrowing(world);
    const culture = world.factions[f]?.culture ?? '';
    const religion = religionOf(world, state, f) ?? '';
    for (const entry of data.knownBy) {
      if (entry.who !== f && !inCulture(world, culture, entry.who)) continue;
      for (const a of entry.areas) {
        const p = parts.get(a);
        for (const r of p?.regions ?? []) g.region(r);
        for (const c of p?.cells ?? []) g.cell(c);
      }
    }
    for (const entry of data.pilgrimage) {
      if (entry.religion !== religion) continue;
      for (const sid of entry.settlements) {
        const t = world.settlementTile[sid];
        if (t !== undefined) g.tile(t);
      }
    }
    const own = towns.get(f) ?? [];
    const seeds = new Set<number>();
    for (const sid of own) {
      const t = world.settlementTile[sid];
      if (t !== undefined) seeds.add(t);
      for (const link of world.tradeLinks[sid] ?? []) {
        // The map's links are every possible route; in 1000 merchants knew the nearer ones.
        if (
          link.kind === 'sea'
            ? link.deep || link.seaTiles > rules.tradeSeaTiles
            : (link.steps ?? 0) > rules.tradeLandSteps
        )
          continue;
        const lt = world.settlementTile[link.to];
        if (lt !== undefined) g.tile(lt);
      }
    }
    // Land around its own towns.
    for (let r = 1; r < idx.regionCount; r++) {
      const t = idx.regionTile[r]!;
      if (t < 0) continue;
      const row = Math.floor(t / map.cols);
      const width = map.rowWidthPct[row] ?? 100;
      for (const s of seeds) {
        const dcRaw = Math.abs((t % map.cols) - (s % map.cols));
        const dx = Math.trunc((Math.min(dcRaw, map.cols - dcRaw) * width) / 100);
        const dy = Math.abs(row - Math.floor(s / map.cols));
        if (Math.max(dx, dy) + Math.trunc((Math.min(dx, dy) * 41) / 100) <= radius) {
          g.region(r);
          break;
        }
      }
    }
    for (const t of seeds) g.tile(t);
    out[f] = g.done();
  }
  return out;
}

/** Tiles within `r` of `tile` (a disc), wrapping east–west. */
function eachInDisc(map: WorldMap, tile: number, r: number, visit: (t: number) => void): void {
  const c0 = tile % map.cols;
  const r0 = Math.floor(tile / map.cols);
  for (let dr = -r; dr <= r; dr++) {
    const row = r0 + dr;
    if (row < 0 || row >= map.rows) continue;
    for (let dc = -r; dc <= r; dc++) {
      if (dr * dr + dc * dc > r * r) continue;
      visit(row * map.cols + ((((c0 + dc) % map.cols) + map.cols) % map.cols));
    }
  }
}

/** The regions and the squares of sea in sight of one tile (each once). */
interface InSight {
  regions: readonly number[];
  cells: readonly number[];
}
const sightCache = new WeakMap<WorldMap, Map<number, InSight>>();
/** More places than this are never remembered at once (towns alone are about 1,500). */
const SIGHT_KEPT = 20_000;

/**
 * What an eye at `tile` sees within `r`. Speed pass 4: every town looked at its 317 tiles one by
 * one every turn, though they lie in a dozen regions and squares, always the same ones.
 */
function inSight(world: World, tile: number, r: number): InSight {
  const map = world.map!;
  let byPlace = sightCache.get(map);
  if (!byPlace) sightCache.set(map, (byPlace = new Map()));
  const key = tile * 64 + r;
  const hit = byPlace.get(key);
  if (hit) return hit;
  const regions = new Set<number>();
  const cells = new Set<number>();
  eachInDisc(map, tile, r, (t) => {
    const region = knownByRegion(world, t);
    if (region) regions.add(region);
    else cells.add(cellOf(map, t));
  });
  const seen = { regions: [...regions], cells: [...cells] };
  if (byPlace.size >= SIGHT_KEPT) byPlace.clear();
  byPlace.set(key, seen);
  return seen;
}

/**
 * Every realm learns what it (and those who share maps with it) sees now: the regions and sea
 * around its towns, armies, fleets and agents. Called at the end of each turn.
 */
export function learnFromSight(world: World, state: GameState): GameState {
  const map = world.map;
  const known = state.knowledge;
  if (!map || !known) return state;
  const [town = 10, army = 8, agentR = 6, spyR = 12, fleetR = 10] = world.fog.sight;
  // What each realm's own eyes cover, gathered once: [tile, radius] per realm.
  const eyes = new Map<string, [number, number][]>();
  const add = (owner: string, tile: number, r: number) => {
    const list = eyes.get(owner) ?? [];
    list.push([tile, r]);
    eyes.set(owner, list);
  };
  for (const id of stableIds(state.settlements)) {
    const t = world.settlementTile[id];
    if (t !== undefined) add(state.settlements[id]!.owner, t, town);
  }
  for (const id of stableIds(state.armies))
    add(state.armies[id]!.owner, state.armies[id]!.tile, army);
  for (const id of stableIds(state.fleets ?? {}))
    add(state.fleets[id]!.owner, state.fleets[id]!.tile, fleetR);
  for (const id of stableIds(state.agents)) {
    const a = state.agents[id]!;
    add(a.owner, a.tile, a.kind === 'spy' ? spyR : agentR);
  }
  const owners = [...eyes.keys()].sort();
  let next: Record<string, KnownLands> | null = null;
  for (const f of sortedIds(known)) {
    const k = known[f]!;
    const d = decoded(world, k);
    const g = new Growing(world, d.regions.slice(), d.sea.slice());
    for (const o of owners) {
      if (o !== f && !sharesMap(state, f, o)) continue;
      for (const [tile, r] of eyes.get(o)!) {
        const seen = inSight(world, tile, r);
        for (const region of seen.regions) g.region(region);
        for (const cell of seen.cells) g.cell(cell);
      }
    }
    if (!g.changed) continue;
    next ??= { ...known };
    next[f] = g.done();
  }
  return next ? { ...state, knowledge: next } : state;
}

/**
 * Phase 17c-3 (J3): a realm learns a whole area of the knowledge data (the land a voyage reached),
 * and the given tiles; unchanged without starting maps or for a realm without them.
 */
export function learnArea(
  world: World,
  state: GameState,
  faction: string,
  areaId: string | null,
  tiles: readonly number[] = [],
): GameState {
  const k = state.knowledge?.[faction];
  if (!k || !world.map) return state;
  const d = decoded(world, k);
  const g = new Growing(world, d.regions.slice(), d.sea.slice());
  const part = areaId && world.knowledge ? areaParts(world, world.knowledge).get(areaId) : null;
  for (const r of part?.regions ?? []) g.region(r);
  for (const c of part?.cells ?? []) g.cell(c);
  for (const t of tiles) g.tile(t);
  return g.changed ? { ...state, knowledge: { ...state.knowledge, [faction]: g.done() } } : state;
}

/** The realms holding a town in an area of the knowledge data (sorted). */
export function realmsInArea(world: World, state: GameState, areaId: string): string[] {
  const part = world.knowledge ? areaParts(world, world.knowledge).get(areaId) : null;
  if (!part || !world.map) return [];
  const regions = new Set(part.regions);
  const out = new Set<string>();
  for (const sid of stableIds(state.settlements)) {
    const t = world.settlementTile[sid];
    if (t !== undefined && regions.has(world.map.region[t] ?? 0))
      out.add(state.settlements[sid]!.owner);
  }
  out.delete('independent');
  return [...out].sort();
}

/** Trading maps: each realm learns everything the other knows. */
export function shareKnowledge(world: World, state: GameState, a: string, b: string): GameState {
  const known = state.knowledge;
  if (!known || !world.map) return state;
  const ka = known[a];
  const kb = known[b];
  if (!ka || !kb) return state;
  const da = decoded(world, ka);
  const db = decoded(world, kb);
  const union = (x: Uint8Array, y: Uint8Array) => x.map((v, i) => v | (y[i] ?? 0));
  const both = {
    regions: encodeBits(union(da.regions, db.regions)),
    sea: encodeBits(union(da.sea, db.sea)),
  };
  if (
    both.regions === ka.regions &&
    both.sea === ka.sea &&
    both.regions === kb.regions &&
    both.sea === kb.sea
  )
    return state;
  return { ...state, knowledge: { ...known, [a]: both, [b]: { ...both } } };
}
