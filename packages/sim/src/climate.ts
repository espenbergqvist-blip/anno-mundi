import type { Season } from './calendar.ts';
import { LAT_UNITS_PER_DEG, rowLatUnits } from './data/mapFormat.ts';
import { nextInt, type RngState } from './rng.ts';

/** Köppen-Geiger class codes by the climate byte stored in the map (Beck et al. 2018 numbering). */
export const KOPPEN_CODES = [
  '',
  'Af',
  'Am',
  'Aw',
  'BWh',
  'BWk',
  'BSh',
  'BSk',
  'Csa',
  'Csb',
  'Csc',
  'Cwa',
  'Cwb',
  'Cwc',
  'Cfa',
  'Cfb',
  'Cfc',
  'Dsa',
  'Dsb',
  'Dsc',
  'Dsd',
  'Dwa',
  'Dwb',
  'Dwc',
  'Dwd',
  'Dfa',
  'Dfb',
  'Dfc',
  'Dfd',
  'ET',
  'EF',
] as const;

/** Winter severity: 0 mild, 1 normal, 2 cold, 3 harsh. */
export type WinterSeverity = 0 | 1 | 2 | 3;
export const WINTER_SEVERITIES = 4;
export const NO_SNOW = 255;

const WATER = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

/**
 * Snow tier of a land tile: it is snow-covered in its own winter when that
 * winter's severity is at least this tier. NO_SNOW means never.
 * Latitude is the row centre in whole LAT_UNITS (see mapFormat), so no
 * trigonometry or fractions are needed.
 */
export function snowTier(climate: number, terrainKey: string, row: number): number {
  if (WATER.has(terrainKey)) return NO_SNOW;
  const lat = Math.abs(rowLatUnits(row));
  const deg = (d: number) => d * LAT_UNITS_PER_DEG;
  const code = KOPPEN_CODES[climate] ?? '';
  if (terrainKey === 'ice' || terrainKey === 'high_mountains' || code.startsWith('E')) return 0;
  // Cold continental climates: Scandinavia, Russia, Canada and similar.
  if (/^D[fw][bcd]$/.test(code) || code === 'Dsc' || code === 'Dsd') return 0;
  if (terrainKey === 'mountains') {
    // The map's mountain class covers much rugged Mediterranean country, so only
    // the Alps and ranges further north are white every winter; southern ranges
    // need a cold or harsh winter.
    if (lat >= deg(46)) return 0;
    if (lat >= deg(42)) return 2;
    return lat >= deg(36) ? 3 : NO_SNOW;
  }
  if (/^D[fw]a$/.test(code) || code === 'Dsb' || code === 'Cfc') return 1;
  if (code === 'Dsa') return 2;
  if (terrainKey === 'hills') {
    if (lat >= deg(50)) return 1;
    if (lat >= deg(44)) return 2;
    if (lat >= deg(38)) return 3;
  }
  if (code === 'BSk' || code === 'BWk') return lat >= deg(45) ? 1 : lat >= deg(40) ? 3 : NO_SNOW;
  // Mediterranean (dry-summer) climates: snow only in harsh winters, and only in the north.
  if (code.startsWith('Cs')) return lat >= deg(42) ? 3 : NO_SNOW;
  // Other temperate climates: Britain, northern France, Japan, the northern USA in cold or harsh winters.
  if (code.startsWith('C')) return lat >= deg(45) ? 2 : lat >= deg(35) ? 3 : NO_SNOW;
  return NO_SNOW;
}

/** True for rows whose centre lies north of the equator. */
export function isNorthernRow(row: number): boolean {
  return rowLatUnits(row) > 0;
}

/**
 * Snow level per hemisphere for a turn: the hemisphere in winter gets the
 * turn's severity, the other gets -1 (no snow). In 1-turn-per-year mode there
 * is no season, so no snow is shown.
 */
export function snowLevels(season: Season, severity: number): { north: number; south: number } {
  if (season === 'winter') return { north: severity, south: -1 };
  if (season === 'summer') return { north: -1, south: severity };
  return { north: -1, south: -1 };
}

export function isSnowy(tier: number, level: number): boolean {
  return tier !== NO_SNOW && tier <= level;
}

/** Rolls a winter severity from basis-point weights [mild, normal, cold, harsh] summing to 10000. */
export function rollWinterSeverity(
  rng: RngState,
  weightsBp: readonly number[],
): [WinterSeverity, RngState] {
  const [v, next] = nextInt(rng, 10000);
  let acc = 0;
  for (let s = 0; s < WINTER_SEVERITIES; s++) {
    acc += weightsBp[s] ?? 0;
    if (v < acc) return [s as WinterSeverity, next];
  }
  return [(WINTER_SEVERITIES - 1) as WinterSeverity, next];
}

export function validateSeverityWeights(weightsBp: readonly number[]): string | null {
  if (weightsBp.length !== WINTER_SEVERITIES) return `expected ${WINTER_SEVERITIES} weights`;
  if (weightsBp.some((w) => !Number.isSafeInteger(w) || w < 0))
    return 'weights must be non-negative integers';
  const sum = weightsBp.reduce((a, b) => a + b, 0);
  return sum === 10000 ? null : `weights sum to ${sum}, not 10000`;
}
