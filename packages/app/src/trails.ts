/**
 * The route an army or fleet walked this turn, for the 3D map's marching animation (Phase 14b,
 * display only). The game keeps where armies are, not the steps they took; the steps are rebuilt
 * from the move orders applied this turn (each a list of tiles) and the march plan carried over.
 *
 * An order may be cut short (movement ran out, a battle, a blocked tile) and the next order then
 * starts from where it stopped: walking the orders in turn, the route backs up to the last tile
 * next to the next step. Returns null when the pieces do not join up (the map then glides).
 */
export function walkedRoute(
  start: number,
  end: number,
  segments: readonly (readonly number[])[],
  cols: number,
): number[] | null {
  if (start === end) return null;
  const route = [start];
  for (const seg of segments)
    for (const t of seg) {
      if (t === route[route.length - 1]) continue;
      while (route.length && !adjacent(route[route.length - 1]!, t, cols)) route.pop();
      if (!route.length) return null;
      route.push(t);
    }
  // The army stands at `end`: the route stops at its last visit there.
  const k = route.lastIndexOf(end);
  return k > 0 ? route.slice(0, k + 1) : null;
}

/** Neighbouring tiles (eight directions; the map wraps east–west). */
export function adjacent(a: number, b: number, cols: number): boolean {
  const ar = Math.floor(a / cols);
  const br = Math.floor(b / cols);
  if (Math.abs(ar - br) > 1) return false;
  let dc = Math.abs((a % cols) - (b % cols));
  dc = Math.min(dc, cols - dc);
  return dc <= 1 && a !== b;
}
