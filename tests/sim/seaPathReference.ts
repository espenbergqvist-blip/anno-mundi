/**
 * Speed pass 2: the sea route search as it was before its open list became a heap (a scan of the
 * whole list for the smallest priority, then the smallest tile). Kept only to check that the
 * faster search returns exactly the same routes.
 */
import {
  beyondShipsOf,
  bridgeOpen,
  currentSnow,
  isSea,
  sortedIds,
  tileOf,
  type GameState,
  type World,
} from '@anno/sim';

export function findSeaPathReference(
  world: World,
  state: GameState,
  faction: string,
  start: number,
  goal: number,
  maxExpansions = 60000,
  beyond = false,
): { tiles: number[]; costs: number[] } | null {
  const map = world.map;
  if (!map || start === goal || !isSea(world, goal)) return null;
  const year = currentSnow(state).year;
  if (bridgeOpen(map, goal, year)) return null;
  const closedTo = beyondShipsOf(world, state, faction);
  const others = new Map<number, string>();
  for (const id of sortedIds(state.fleets)) others.set(state.fleets[id]!.tile, id);
  const cols = map.cols;
  const seaStep = (a: number, b: number) =>
    a % cols !== b % cols && Math.floor(a / cols) !== Math.floor(b / cols) ? 141 : 100;
  const gc = goal % cols;
  const gr = Math.floor(goal / cols);
  const h = (t: number) => {
    const dcRaw = Math.abs((t % cols) - gc);
    const dx = Math.min(dcRaw, cols - dcRaw);
    const dy = Math.abs(Math.floor(t / cols) - gr);
    return 100 * Math.max(dx, dy) + 41 * Math.min(dx, dy);
  };
  const g = new Map<number, number>([[start, 0]]);
  const parent = new Map<number, number>();
  const open: [number, number][] = [[h(start), start]];
  const closed = new Set<number>();
  let expanded = 0;
  while (open.length) {
    let bi = 0;
    for (let i = 1; i < open.length; i++)
      if (
        open[i]![0] < open[bi]![0] ||
        (open[i]![0] === open[bi]![0] && open[i]![1] < open[bi]![1])
      )
        bi = i;
    const [, t] = open.splice(bi, 1)[0]!;
    if (closed.has(t)) continue;
    if (t === goal) break;
    closed.add(t);
    if (++expanded > maxExpansions) return null;
    const c = t % cols;
    const r = Math.floor(t / cols);
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        if ((dr === 0 && dc === 0) || r + dr < 0 || r + dr >= map.rows) continue;
        const n = tileOf(map, c + dc, r + dr);
        if (closed.has(n) || !isSea(world, n) || bridgeOpen(map, n, year)) continue;
        if (!beyond && closedTo(n)) continue;
        const o = others.get(n);
        if (o !== undefined && state.fleets[o]!.owner !== faction && n !== goal) continue;
        const ng = g.get(t)! + seaStep(t, n);
        if (ng < (g.get(n) ?? Infinity)) {
          g.set(n, ng);
          parent.set(n, t);
          open.push([ng + h(n), n]);
        }
      }
  }
  if (!parent.has(goal)) return null;
  const tiles: number[] = [];
  for (let t = goal; t !== start; t = parent.get(t)!) tiles.push(t);
  tiles.reverse();
  const costs = tiles.map((t, i) => seaStep(i === 0 ? start : tiles[i - 1]!, t));
  return { tiles, costs };
}
