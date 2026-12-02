/**
 * Phase 12b: realm patterns for the political map in colour-blind mode, so realms differ by more
 * than colour. Eight patterns, numbered as the app assigns them (packages/app/src/colors.ts); the
 * 3D map draws the same eight in its terrain shader (packages/render3d/src/terrain.ts).
 *
 * Coordinates are whole pattern cells counted from the world's top-left corner, so a pattern runs
 * on unbroken across chunk edges. One period is four cells (eight for the large dots).
 */
export const PATTERN_COUNT = 8;

const mod = (v: number, m: number) => ((v % m) + m) % m;

/** True where pattern `p` draws a mark at cell (gx, gy). */
export function patternMark(p: number, gx: number, gy: number): boolean {
  switch (p) {
    case 0: // diagonal lines, rising
      return mod(gx + gy, 4) === 0;
    case 1: // diagonal lines, falling
      return mod(gx - gy, 4) === 0;
    case 2: // horizontal lines
      return mod(gy, 4) === 0;
    case 3: // vertical lines
      return mod(gx, 4) === 0;
    case 4: // dots
      return mod(gx, 4) === 1 && mod(gy, 4) === 1;
    case 5: // squares (grid)
      return mod(gx, 4) === 0 || mod(gy, 4) === 0;
    case 6: // diamonds (both diagonals)
      return mod(gx + gy, 4) === 0 || mod(gx - gy, 4) === 0;
    case 7: {
      // large dots
      const x = mod(gx, 8);
      const y = mod(gy, 8);
      return x >= 2 && x <= 4 && y >= 2 && y <= 4;
    }
    default:
      return false;
  }
}

/**
 * The colour of a pattern's marks over a realm fill: a darker shade of the realm's colour, or a
 * lighter one for dark colours, so the marks show on every fill.
 */
export function patternInk(
  rgba: readonly [number, number, number, number],
): readonly [number, number, number, number] {
  const [r, g, b] = rgba;
  const luma = (r * 299 + g * 587 + b * 114) / 1000;
  if (luma < 90)
    return [
      Math.round(r + (255 - r) * 0.55),
      Math.round(g + (255 - g) * 0.55),
      Math.round(b + (255 - b) * 0.55),
      200,
    ];
  return [Math.round(r * 0.35), Math.round(g * 0.35), Math.round(b * 0.35), 190];
}
