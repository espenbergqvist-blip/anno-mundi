/** How large towns are on the map (speed pass 5: apart from what builds them, in a worker). */

/** Towns are modelled at this fraction of their shown size. */
export const TOWN_SCALE = 2.2;
/** The radius of a town as modelled, by its size (1 to 6). */
export const RADIUS = [0.2, 0.26, 0.32, 0.38, 0.44, 0.5];

/** A town's shown radius in tiles (for placing armies at its edge). */
export function townRadius(tier: number): number {
  return (RADIUS[Math.min(6, Math.max(1, tier)) - 1] ?? 0.3) * TOWN_SCALE;
}

/** The nearest town whose houses cover a point of the map (which wraps around after `cols`). */
export function townCovering(
  towns: readonly { col: number; row: number; look?: { tier: number } | undefined }[],
  x: number,
  z: number,
  cols: number,
): { col: number; row: number } | null {
  let best: { col: number; row: number } | null = null;
  let near = Infinity;
  for (const m of towns) {
    const dz = z - (m.row + 0.5);
    if (Math.abs(dz) > 1.2) continue;
    const apart = Math.abs(x - (m.col + 0.5)) % cols;
    const d = Math.hypot(Math.min(apart, cols - apart), dz);
    if (d <= townRadius(m.look?.tier ?? 2) && d < near) {
      best = { col: m.col, row: m.row };
      near = d;
    }
  }
  return best;
}
