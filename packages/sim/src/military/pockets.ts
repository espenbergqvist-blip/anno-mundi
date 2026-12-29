/**
 * Closed pockets (speed pass 4, December 2026). In a late game about five in six of the tiles the
 * computer's armies looked at belonged to searches that found no way at all, and the same armies
 * asked for the same impossible march every turn. Nearly always the goal lies in a small pocket:
 * an island of land behind closed borders, foreign towns and armies, often a single tile.
 *
 * Whether a step is possible depends on nothing but the tile stepped onto (open land, or a land
 * bridge while it stands) and on who or what holds that tile. So the land from which a goal can be
 * reached is found by flooding outwards from the goal, and when the flood ends without touching
 * the start, no route exists: exactly what the full search would have found out, at a fraction of
 * the work. The pocket is remembered with its fence, the closed tiles around it that could open
 * one day. As long as every tile of the fence is still closed the pocket still has no way in, and
 * the next search for that goal is answered at once; where one has opened, the pocket grows.
 *
 * A pocket may hold tiles that have closed since: it is then larger than need be, which can only
 * mean that a hopeless search is made after all, never that a route is overlooked.
 */
import type { World } from '../economy/world.ts';

export interface Pocket {
  /** The goal and every tile that leads to it. */
  tiles: Set<number>;
  /** Tiles beside them that are closed now but could be walked on if they opened. */
  fence: Set<number>;
}

/** What a flood needs to know about the land, for one realm at one moment. */
export interface Ground {
  cols: number;
  rows: number;
  /** Can the realm's army stand on this tile on its way (walkable, and nothing in the way)? */
  free: (tile: number) => boolean;
  /** Could it ever (land, or a land bridge)? Water and high peaks never can. */
  mayOpen: (tile: number) => boolean;
}

/** Pockets with more tiles than this are not worth remembering. */
export const POCKET_MAX_TILES = 65536;
/** Together no more than this many tiles are kept (some megabytes at most). */
const KEEP_TILES = 200_000;

interface Kept {
  pockets: Map<string, Pocket>;
  tiles: number;
  /** Goals that turned out to be reachable: their next long search is not worth a wide flood. */
  reached: Set<string>;
}
const kept = new WeakMap<World, Kept>();

function keptFor(world: World): Kept {
  let k = kept.get(world);
  if (!k) kept.set(world, (k = { pockets: new Map(), tiles: 0, reached: new Set() }));
  return k;
}

export function rememberPocket(world: World, key: string, pocket: Pocket): void {
  const k = keptFor(world);
  forgetPocket(world, key);
  if (k.tiles + pocket.tiles.size > KEEP_TILES) {
    k.pockets.clear();
    k.tiles = 0;
  }
  k.pockets.set(key, pocket);
  k.tiles += pocket.tiles.size;
  k.reached.delete(key);
}

function forgetPocket(world: World, key: string): void {
  const k = keptFor(world);
  const old = k.pockets.get(key);
  if (!old) return;
  k.pockets.delete(key);
  k.tiles -= old.tiles.size;
}

export function noteReached(world: World, key: string): void {
  keptFor(world).reached.add(key);
}
export function wasReached(world: World, key: string): boolean {
  return keptFor(world).reached.has(key);
}

/** Is `start` in the pocket or beside it? */
function touches(pocket: Pocket, start: number, cols: number, rows: number): boolean {
  if (pocket.tiles.has(start)) return true;
  const c = start % cols;
  const r = Math.floor(start / cols);
  for (let dr = -1; dr <= 1; dr++) {
    const row = r + dr;
    if (row < 0 || row >= rows) continue;
    for (let dc = -1; dc <= 1; dc++) {
      const col = c + dc;
      const t = row * cols + (col < 0 ? col + cols : col >= cols ? col - cols : col);
      if (pocket.tiles.has(t)) return true;
    }
  }
  return false;
}

/** True when the pocket remembered for this goal still proves that no route leads there. */
export function provedClosed(world: World, key: string, start: number, ground: Ground): boolean {
  const k = keptFor(world);
  const pocket = k.pockets.get(key);
  if (!pocket) return false;
  const opened: number[] = [];
  for (const t of pocket.fence) if (ground.free(t)) opened.push(t);
  if (opened.length) {
    const before = pocket.tiles.size;
    grow(pocket, opened, ground);
    k.tiles += pocket.tiles.size - before;
    if (pocket.tiles.size > POCKET_MAX_TILES) {
      forgetPocket(world, key);
      return false;
    }
  }
  return !touches(pocket, start, ground.cols, ground.rows);
}

/** Takes the tiles that have opened, and everything behind them, into the pocket. */
function grow(pocket: Pocket, opened: readonly number[], ground: Ground): void {
  const { cols, rows, free, mayOpen } = ground;
  const queue: number[] = [];
  for (const t of opened) {
    pocket.fence.delete(t);
    pocket.tiles.add(t);
    queue.push(t);
  }
  for (let q = 0; q < queue.length && pocket.tiles.size <= POCKET_MAX_TILES; q++) {
    const c = queue[q]! % cols;
    const r = Math.floor(queue[q]! / cols);
    for (let dr = -1; dr <= 1; dr++) {
      const row = r + dr;
      if (row < 0 || row >= rows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const col = c + dc;
        const t = row * cols + (col < 0 ? col + cols : col >= cols ? col - cols : col);
        if (pocket.tiles.has(t) || pocket.fence.has(t)) continue;
        if (free(t)) {
          pocket.tiles.add(t);
          queue.push(t);
        } else if (mayOpen(t)) pocket.fence.add(t);
      }
    }
  }
}

/** Working memory for floods, kept between them (a tile counts only with this flood's number). */
interface Scratch {
  n: number;
  stamp: Uint32Array;
  gen: number;
}
let scratch: Scratch | null = null;

/**
 * A flood from the goal over free tiles that can be carried on in stages, so that a search that
 * soon finds its way hardly pays for it.
 */
export class Flood {
  private readonly ground: Ground;
  private readonly start: number;
  private readonly tiles: number[];
  private readonly fence: number[] = [];
  private readonly mark: Scratch;
  private readonly gen: number;
  private next = 0;
  /** Set once the flood has its answer: it is not carried on after that. */
  private answer: 'reached' | 'closed' | null = null;

  constructor(ground: Ground, goal: number, start: number) {
    const n = ground.cols * ground.rows;
    if (!scratch || scratch.n !== n || scratch.gen > 0xfffffff0)
      scratch = { n, stamp: new Uint32Array(n), gen: 0 };
    this.gen = ++scratch.gen;
    this.mark = scratch;
    this.ground = ground;
    this.start = start;
    this.tiles = [goal];
    scratch.stamp[goal] = this.gen;
  }

  /**
   * Floods on until `cap` tiles are found: 'reached' when the start touches the pocket (a route
   * exists), 'closed' when the pocket is complete without it, 'more' when there is more to flood.
   */
  run(cap: number): 'reached' | 'closed' | 'more' {
    if (this.answer) return this.answer;
    const { cols, rows, free, mayOpen } = this.ground;
    const { tiles, fence, start, gen } = this;
    const stamp = this.mark.stamp;
    if (scratch !== this.mark || this.mark.gen !== gen) return 'more'; // (another flood took over)
    while (this.next < tiles.length) {
      if (tiles.length > cap) return 'more';
      const from = tiles[this.next++]!;
      const c = from % cols;
      const r = Math.floor(from / cols);
      for (let dr = -1; dr <= 1; dr++) {
        const row = r + dr;
        if (row < 0 || row >= rows) continue;
        for (let dc = -1; dc <= 1; dc++) {
          const col = c + dc;
          const t = row * cols + (col < 0 ? col + cols : col >= cols ? col - cols : col);
          if (stamp[t] === gen) continue;
          if (t === start) return (this.answer = 'reached');
          stamp[t] = gen;
          if (free(t)) tiles.push(t);
          else if (mayOpen(t)) fence.push(t);
        }
      }
    }
    return (this.answer = 'closed');
  }

  pocket(): Pocket {
    return { tiles: new Set(this.tiles), fence: new Set(this.fence) };
  }
}
