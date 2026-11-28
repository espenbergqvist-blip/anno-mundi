/** Terrain colours (original palette). */
export const TERRAIN_COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  deep_ocean: [27, 56, 99],
  shallow_sea: [44, 86, 140],
  coastal_water: [66, 112, 164],
  lake: [86, 140, 190],
  plains: [176, 186, 116],
  grassland: [134, 170, 92],
  steppe: [198, 186, 132],
  desert: [226, 204, 150],
  forest: [72, 112, 66],
  jungle: [42, 96, 58],
  hills: [160, 146, 104],
  mountains: [128, 110, 92],
  high_mountains: [226, 226, 230],
  marsh: [100, 128, 104],
  tundra: [176, 180, 168],
  ice: [240, 244, 250],
};
export const OPEN_OCEAN: readonly [number, number, number] = [18, 40, 76];
export const RIVER = '#3f7fd0';
export const COAST = 'rgba(30, 40, 50, 0.55)';
export const GRID = 'rgba(0, 0, 0, 0.08)';
export const GLYPH_DARK = 'rgba(40, 30, 20, 0.55)';
export const GLYPH_LIGHT = 'rgba(255, 255, 255, 0.5)';

export function rgb([r, g, b]: readonly [number, number, number]): string {
  return `rgb(${r},${g},${b})`;
}

/** Cheap integer hash for per-tile shading variation (presentation only). */
export function tileHash(i: number): number {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
