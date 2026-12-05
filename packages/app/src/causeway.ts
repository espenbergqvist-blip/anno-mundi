/**
 * Phase 17a (M5): where to draw a land bridge's causeway. Through each bridge tile the line joins
 * the two opposite neighbours that are land (or bridge) across the narrowest gap, so the causeway
 * runs straight from shore to shore. Display only.
 */
export type Segment = readonly [number, number, number, number];

export function causewaySegments(
  tiles: readonly (readonly [number, number])[],
  isLand: (col: number, row: number) => boolean,
): Segment[] {
  const bridge = new Set(tiles.map(([c, r]) => `${c},${r}`));
  const solid = (c: number, r: number) => bridge.has(`${c},${r}`) || isLand(c, r);
  const out: Segment[] = [];
  for (const [c, r] of tiles) {
    let best: [number, number] | null = null;
    let bestD = Infinity;
    // Opposite pairs: (dc, dr) and (−dc, −dr), each pair once.
    for (const [dc, dr] of [
      [1, 0],
      [0, 1],
      [1, 1],
      [1, -1],
    ] as const) {
      if (!solid(c + dc, r + dr) || !solid(c - dc, r - dr)) continue;
      const d = dc * dc + dr * dr;
      if (d < bestD) {
        bestD = d;
        best = [dc, dr];
      }
    }
    if (!best) continue;
    const [dc, dr] = best;
    out.push([c - dc + 0.5, r - dr + 0.5, c + 0.5, r + 0.5]);
    out.push([c + 0.5, r + 0.5, c + dc + 0.5, r + dr + 0.5]);
  }
  return out;
}
