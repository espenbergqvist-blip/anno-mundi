/**
 * Background sound (Phase 11): which recorded loops play, how loud and from which side, given
 * what the camera looks at. A pure function, so it is testable; `engine.ts` follows its answer.
 *
 * Far out: wind and the open sea. Continent zoom: the weather. Province zoom: rivers, birds,
 * livestock and, near towns of a faith, its bells or call to prayer. Close in: markets, smithies,
 * marching armies and ships.
 */

export const LOOPS = [
  'amb_wind',
  'amb_ocean',
  'amb_rain',
  'amb_river',
  'amb_birds_temperate',
  'amb_birds_wetland',
  'amb_tropical',
  'amb_crickets',
  'amb_winter_wind',
  'amb_desert_wind',
  'amb_market',
  'amb_smithy',
  'amb_sheep',
  'amb_cattle',
  'amb_horses',
  'amb_ship',
  'amb_gulls',
  'amb_march',
  'amb_campfire',
  // Phase 17b-2 (N10): content towns' cheerful crowd; rioting towns' angry crowd and fires.
  'amb_cheer',
  'amb_riot',
  'amb_fire',
] as const;
export type LoopId = (typeof LOOPS)[number];

export type SacredId =
  'sacred_church_bells' | 'sacred_temple_bell' | 'sacred_adhan' | 'sacred_gong';

/** What the camera sees, measured by the app each half second. */
export interface Listener {
  /** Zoom in screen pixels per map tile (3D and 2D maps report the same measure). */
  ppt: number;
  /** Share (0–1) of the tiles near the centre of the view by kind. */
  land: {
    sea: number;
    coast: number;
    forest: number;
    jungle: number;
    desert: number;
    grass: number;
    farm: number;
    mountain: number;
    snow: number;
    marsh: number;
    river: number;
  };
  /** 'winter' or 'summer' for half-year turns; null for yearly turns. */
  season: 'summer' | 'winter' | null;
  /** Whether the view centre is in the northern hemisphere (seasons are reversed in the south). */
  north: boolean;
  /** 0 (mild) … 3 (severe) winter this turn. */
  winterSeverity: number;
  /** Raining in the view (display weather; chosen by the app, not the game). */
  raining: boolean;
  /** Towns near the view centre: pan −1 (left) … 1 (right), nearness 0 … 1, size 1–6. */
  towns: readonly {
    id: string;
    pan: number;
    near: number;
    tier: number;
    port: boolean;
    faith: string;
    /** Phase 17b-2 (N10): a content or a rioting town. */
    mood?: 'content' | 'riot';
  }[];
  /** Armies on the move in view: pan and nearness. */
  armies: readonly { pan: number; near: number }[];
}

export interface LoopTarget {
  gain: number;
  pan: number;
}

/** Zoom bands, in pixels per tile. */
export const ZOOM = { far: 3, continent: 7, province: 14, close: 28 } as const;

function band(ppt: number, from: number, full: number): number {
  if (full > from) return Math.max(0, Math.min(1, (ppt - from) / (full - from)));
  return Math.max(0, Math.min(1, (from - ppt) / (from - full)));
}

/** Loudness of each loop (0–1) and its pan, for this listener. Loops not listed are silent. */
export function ambienceMix(l: Listener): Partial<Record<LoopId, LoopTarget>> {
  const out: Partial<Record<LoopId, LoopTarget>> = {};
  const put = (id: LoopId, gain: number, pan = 0) => {
    const g = Math.max(0, Math.min(1, gain));
    if (g > 0.01) out[id] = { gain: g, pan: Math.max(-1, Math.min(1, pan)) };
  };
  const farness = band(l.ppt, ZOOM.continent, ZOOM.far); // 1 when far out
  const midness = Math.min(
    band(l.ppt, ZOOM.far, ZOOM.continent),
    band(l.ppt, ZOOM.close, ZOOM.province),
  );
  const nearness = band(l.ppt, ZOOM.continent, ZOOM.province); // 1 at province zoom and closer
  const closeness = band(l.ppt, ZOOM.province, ZOOM.close); // 1 when close in
  const winterHere = l.season === 'winter' ? l.north : l.season === 'summer' ? !l.north : false;
  const cold = Math.max(l.land.snow, winterHere ? 0.35 + 0.2 * l.winterSeverity : 0);
  const a = l.land;

  // Far out: wind over the world, and the sea when the view is mostly water.
  put('amb_wind', 0.55 * farness + 0.15 * midness * (a.mountain + a.desert));
  put('amb_ocean', (0.6 * farness + 0.5 * nearness) * Math.min(1, a.sea + a.coast));
  // Weather at every zoom from the continent in.
  if (l.raining) put('amb_rain', 0.55 * (1 - farness * 0.6));
  put('amb_winter_wind', 0.5 * cold * (1 - closeness * 0.4));
  put('amb_desert_wind', 0.5 * a.desert * Math.max(midness, nearness));

  // Province zoom: the living land.
  const warm = !winterHere;
  put('amb_river', 0.5 * nearness * Math.min(1, a.river * 2.5));
  put(
    'amb_birds_temperate',
    0.5 * nearness * (a.forest + a.grass + a.farm) * (warm ? 1 : 0.25) * (1 - cold),
  );
  put('amb_birds_wetland', 0.55 * nearness * Math.min(1, a.marsh * 2.5));
  put('amb_tropical', 0.6 * nearness * Math.min(1, a.jungle * 1.6));
  put('amb_crickets', 0.25 * nearness * (a.grass + a.desert * 0.5) * (warm ? 1 : 0));
  put('amb_gulls', 0.35 * nearness * Math.min(1, a.coast * 2));

  // Towns: the nearest few set the market's loudness and side.
  const towns = [...l.towns].sort((x, y) => y.near - x.near || (x.id < y.id ? -1 : 1)).slice(0, 4);
  if (towns.length) {
    const weight = towns.reduce((s, t) => s + t.near * (0.5 + t.tier / 6), 0);
    const pan =
      towns.reduce((s, t) => s + t.pan * t.near * (0.5 + t.tier / 6), 0) / Math.max(0.001, weight);
    put('amb_market', 0.6 * closeness * Math.min(1, weight));
    put('amb_smithy', 0.3 * closeness * Math.min(1, weight * 0.7), pan * 0.7);
    put(
      'amb_sheep',
      0.25 * nearness * (1 - closeness * 0.5) * (a.grass + a.mountain * 0.5) * Math.min(1, weight),
      -pan * 0.5,
    );
    put(
      'amb_cattle',
      0.25 * nearness * (1 - closeness * 0.5) * a.farm * Math.min(1, weight),
      pan * 0.5,
    );
    const port = towns.find((t) => t.port);
    if (port) put('amb_ship', 0.45 * closeness * port.near, port.pan);
    if (out.amb_market) out.amb_market.pan = pan;
  }
  // Phase 17b-2 (N10): content towns sound cheerful; rioting towns roar, with fires crackling.
  // A riot carries further than a market: it is heard from province zoom.
  for (const mood of ['content', 'riot'] as const) {
    const these = l.towns.filter((t) => t.mood === mood && t.near > 0.05);
    if (!these.length) continue;
    const w = these.reduce((s, t) => s + t.near * (0.5 + t.tier / 6), 0);
    const p = these.reduce((s, t) => s + t.pan * t.near * (0.5 + t.tier / 6), 0) / w;
    if (mood === 'content') put('amb_cheer', 0.45 * closeness * Math.min(1, w), p);
    else {
      const reach = Math.max(closeness, 0.5 * nearness);
      put('amb_riot', 0.6 * reach * Math.min(1, w), p);
      put('amb_fire', 0.35 * reach * Math.min(1, w), p);
    }
  }

  // Armies close in: marching feet and horses, from their side.
  if (l.armies.length) {
    const w = l.armies.reduce((s, x) => s + x.near, 0);
    const pan = l.armies.reduce((s, x) => s + x.pan * x.near, 0) / Math.max(0.001, w);
    put('amb_march', 0.55 * closeness * Math.min(1, w), pan);
    put('amb_horses', 0.3 * closeness * Math.min(1, w * 0.6), pan);
    put('amb_campfire', 0.2 * closeness * Math.min(1, w * 0.5) * (warm ? 0.6 : 1), pan);
  }
  return out;
}

/** The sacred sound of a faith, if the game has one for it (owner decision 5: real, short, distant). */
export function sacredSoundOf(faith: string): SacredId | null {
  if (/christian|orthodox|miaphysite|church|nestorian/.test(faith)) return 'sacred_church_bells';
  if (/islam|sunni|shia|ismaili|ibadi/.test(faith)) return 'sacred_adhan';
  if (/buddh/.test(faith)) return 'sacred_temple_bell';
  if (/hindu|shaiv|vaishnav|jain/.test(faith)) return 'sacred_gong';
  return null;
}

/** Minimum seconds between two sacred sounds, so they stay occasional. */
export const SACRED_GAP_SEC = 75;
/** Sacred sounds play this quietly (distant), and for at most this long. */
export const SACRED_GAIN = 0.28;
export const SACRED_MAX_SEC = 14;

/**
 * Whether a sacred sound should play now, and which: only at province zoom or closer, near a town
 * of that faith, never sooner than SACRED_GAP_SEC after the last one.
 */
export function sacredCue(
  l: Listener,
  now: number,
  last: number,
  enabled: boolean,
): { id: SacredId; pan: number; gain: number } | null {
  if (!enabled || now - last < SACRED_GAP_SEC || l.ppt < ZOOM.province) return null;
  const town = [...l.towns]
    .filter((t) => t.near > 0.35 && sacredSoundOf(t.faith))
    .sort((x, y) => y.near - x.near || (x.id < y.id ? -1 : 1))[0];
  if (!town) return null;
  return { id: sacredSoundOf(town.faith)!, pan: town.pan, gain: SACRED_GAIN * town.near };
}
