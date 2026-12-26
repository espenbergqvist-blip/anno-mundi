/**
 * The turn in which each step of a route is reached: 1 = this turn (owner request: coloured by
 * turn). `costs` are the steps' movement costs (river crossings included), `left0` the movement
 * left now and `full` that of a fresh turn.
 */
export function turnsAlong(costs: readonly number[], left0: number, full: number): number[] {
  let left = left0;
  let turn = 1;
  const out: number[] = [];
  for (const c of costs) {
    // A dearer step waits for next turn, unless the army still has its full movement.
    if (c > left && left < full) {
      turn++;
      left = full;
    }
    left = Math.max(0, left - c);
    out.push(turn);
  }
  return out;
}
