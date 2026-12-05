import type { Season } from './calendar.ts';
import { LAT_UNITS_PER_DEG, MAP_COLS, rowLatUnits } from './data/mapFormat.ts';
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
 * Phase 17a (owner request M4): snow tiers are in tenths of a winter severity, so the snowline can
 * lie between the four kinds of winter. A tile is white when the turn's snow level (severity × 10,
 * shifted a little each winter) is at least its tier.
 */
export const SNOW_STEP = 10;

/**
 * Where a climate's snowline lies: [latitude in degrees, tier in severities] from north to south.
 * Between two points the tier grows evenly with distance south; north of the first point it stays
 * at the first tier; south of the last there is no snow (or the next rule applies, for hills).
 */
type SnowLine = readonly (readonly [number, number])[];
const MOUNTAIN_LINE: SnowLine = [
  // The map's mountain class covers much rugged Mediterranean country, so only the Alps and ranges
  // further north are white every winter; southern ranges need a cold or harsh winter.
  [46, 0],
  [42, 2],
  [36, 3],
];
const HILL_LINE: SnowLine = [
  [50, 1],
  [44, 2],
  [38, 3],
];
// Cold steppe and cold desert (Central Asia, Mongolia, the Great Basin).
const COLD_DRY_LINE: SnowLine = [
  [50, 0],
  [45, 1],
  [40, 3],
];
// Mediterranean (dry-summer) climates: snow only in harsh winters, and only in the north.
const DRY_SUMMER_LINE: SnowLine = [[42, 3]];
// Other temperate climates: Britain, northern France, Japan, the northern USA in cold or harsh winters.
const TEMPERATE_LINE: SnowLine = [
  [45, 2],
  [35, 3],
];

function lineTier(line: SnowLine, lat: number): number {
  const deg = (d: number) => d * LAT_UNITS_PER_DEG;
  const first = line[0]!;
  if (lat >= deg(first[0])) return first[1] * SNOW_STEP;
  for (let i = 1; i < line.length; i++) {
    const [hiLat, hiTier] = line[i - 1]!;
    const [loLat, loTier] = line[i]!;
    if (lat >= deg(loLat)) {
      const span = deg(hiLat) - deg(loLat);
      return (
        hiTier * SNOW_STEP + Math.trunc(((loTier - hiTier) * SNOW_STEP * (deg(hiLat) - lat)) / span)
      );
    }
  }
  return NO_SNOW;
}

/**
 * A gentle, fixed waviness of the snowline (Phase 17a, M4), in latitude units, between −amp and
 * +amp: smooth integer value noise over a coarse grid, so the line bends with the land instead of
 * following one row of the map. Integer only (deterministic everywhere).
 */
export function snowWobble(col: number, row: number, amp: number): number {
  if (amp <= 0 || col < 0) return 0;
  const octave = (cell: number, salt: number) => {
    const cx = Math.floor(col / cell);
    const cy = Math.floor(row / cell);
    const fx = col - cx * cell;
    const fy = row - cy * cell;
    const at = (x: number, y: number) => (hash2(x, y, salt) % 2001) - 1000;
    const top = at(cx, cy) * (cell - fx) + at(cx + 1, cy) * fx;
    const bottom = at(cx, cy + 1) * (cell - fx) + at(cx + 1, cy + 1) * fx;
    return Math.trunc((top * (cell - fy) + bottom * fy) / (cell * cell));
  };
  // Two octaves: broad bends about 6° across, and smaller ones about 2°.
  const n = Math.trunc((octave(24, 17) * 2 + octave(8, 91)) / 3);
  return Math.trunc((n * amp) / 1000);
}

/** A small integer hash of two numbers (no floating point). */
function hash2(x: number, y: number, salt: number): number {
  let h =
    (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(salt, 2246822519)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Snow tier of a land tile, in tenths of a severity (SNOW_STEP): it is snow-covered in its own
 * winter when that winter's snow level is at least this tier. NO_SNOW means never. Latitude is the
 * row centre in whole LAT_UNITS (see mapFormat), so no trigonometry or fractions are needed.
 * `col` and `wobble` (latitude units, balance.json `climate.snowWobbleTiles` × 2) bend the snowline
 * (Phase 17a); without them the line follows latitude exactly, as before.
 */
export function snowTier(
  climate: number,
  terrainKey: string,
  row: number,
  col = -1,
  wobble = 0,
): number {
  return tierBy(snowRule(climate, terrainKey), row, col, wobble);
}

/** The snow rule of a climate and terrain: a fixed tier, or snowlines (tried in order). */
type SnowRule = number | readonly SnowLine[];

function snowRule(climate: number, terrainKey: string): SnowRule {
  if (WATER.has(terrainKey)) return NO_SNOW;
  const code = KOPPEN_CODES[climate] ?? '';
  if (terrainKey === 'ice' || terrainKey === 'high_mountains' || code.startsWith('E')) return 0;
  // Cold continental climates: Scandinavia, Russia, Canada and similar.
  if (/^D[fw][bcd]$/.test(code) || code === 'Dsc' || code === 'Dsd') return 0;
  if (terrainKey === 'mountains') return [MOUNTAIN_LINE];
  if (/^D[fw]a$/.test(code) || code === 'Dsb' || code === 'Cfc') return SNOW_STEP;
  if (code === 'Dsa') return 2 * SNOW_STEP;
  // Hills follow their own line; south of it, their climate's (if any).
  const hills: SnowLine[] = terrainKey === 'hills' ? [HILL_LINE] : [];
  if (code === 'BSk' || code === 'BWk') return [...hills, COLD_DRY_LINE];
  if (code.startsWith('Cs')) return [...hills, DRY_SUMMER_LINE];
  if (code.startsWith('C')) return [...hills, TEMPERATE_LINE];
  return hills.length ? hills : NO_SNOW;
}

function tierBy(rule: SnowRule, row: number, col: number, wobble: number): number {
  if (typeof rule === 'number') return rule;
  const lat = Math.abs(rowLatUnits(row)) + snowWobble(col, row, wobble);
  for (const line of rule) {
    const t = lineTier(line, lat);
    if (t !== NO_SNOW) return t;
  }
  return NO_SNOW;
}

/** True for rows whose centre lies north of the equator. */
export function isNorthernRow(row: number): boolean {
  return rowLatUnits(row) > 0;
}

/**
 * Snow level per hemisphere for a turn: the hemisphere in winter gets the
 * turn's severity (in SNOW_STEP tenths, shifted), the other gets -1 (no snow). In 1-turn-per-year mode there
 * is no season, so no snow is shown.
 */
export function snowLevels(
  season: Season,
  severity: number,
  /** Phase 17a (M4): this winter's shift of the snowline, in tenths of a severity. */
  shift = 0,
): { north: number; south: number } {
  const level = Math.max(0, severity * SNOW_STEP + shift);
  if (season === 'winter') return { north: level, south: -1 };
  if (season === 'summer') return { north: -1, south: level };
  return { north: -1, south: -1 };
}

/**
 * Phase 17a (M4): how far this turn's snowline lies from the usual one for its kind of winter, in
 * tenths of a severity (−max … +max). Taken from the game's seed and the turn, not the random
 * stream, so no other roll changes; every winter differs, and replays agree.
 */
export function snowShift(seed: number, turn: number, max: number): number {
  if (max <= 0) return 0;
  return (hash2(seed, turn, 7919) % (2 * max + 1)) - max;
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

/** balance.json `climate.snowWobbleTiles` at the time of writing, used when no value is given. */
export const SNOW_WOBBLE_TILES = 8;

/**
 * The snow tier of every tile of the map (Phase 17a: shared by the game, the tools and the tests).
 * The snowline bends by up to `wobbleTiles` tiles north or south (balance.json
 * `climate.snowWobbleTiles`).
 */
export function snowTiers(
  climate: ArrayLike<number>,
  terrain: ArrayLike<number>,
  terrainKeys: readonly string[],
  wobbleTiles = SNOW_WOBBLE_TILES,
): Uint8Array {
  const cols = MAP_COLS;
  const rows = Math.trunc(climate.length / cols);
  const tiers = new Uint8Array(cols * rows);
  const wobble = wobbleTiles * 2; // two latitude units per tile
  // Speed pass: the rule depends only on the climate and the terrain, so each pair is worked out once.
  const rules = new Map<number, SnowRule>();
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) {
      const i = row * cols + col;
      const key = climate[i]! * 256 + terrain[i]!;
      let rule = rules.get(key);
      if (rule === undefined)
        rules.set(key, (rule = snowRule(climate[i]!, terrainKeys[terrain[i]!] ?? '')));
      tiers[i] = tierBy(rule, row, col, wobble);
    }
  return tiers;
}
