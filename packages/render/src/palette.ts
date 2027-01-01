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

export function rgb([r, g, b]: readonly [number, number, number]): string {
  return `rgb(${r},${g},${b})`;
}
