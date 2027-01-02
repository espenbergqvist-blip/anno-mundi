/**
 * Seasons and weather on the 3D map (Phase 14a, task 5). Display only: nothing here reads or
 * changes the game state beyond the season and snow levels the app passes in.
 *
 * - Snow blends in and out over a few seconds (the snow levels move smoothly, so the snow
 *   spreads from the coldest land outward, tier by tier, and melts back the same way).
 * - A seasonal colour grade, by hemisphere: fresh greens in spring, warm full summer,
 *   golden-brown autumn, greyer and cooler winter; the tropics only yellow a little in their
 *   dry season. The game has two seasons (summer and winter turns); when the turn changes the
 *   grade passes through the season between (autumn on the way to winter, spring on the way
 *   back), so the change reads as the year turning.
 * - Weather fronts: slow-moving rain and overcast patches that dim and grey the land beneath.
 * - River mist in the cool seasons, heat haze over hot deserts in summer, northern lights.
 *
 * Shared uniform objects (like clouds.ts): the terrain and the trees read the same values.
 */
import * as THREE from 'three';

export type DisplaySeason = 'spring' | 'summer' | 'autumn' | 'winter';

/** How long the snow takes to blend in or out (ms). */
export const SNOW_BLEND_MS = 2500;
/** How long the colour grade takes to pass to the next season (ms). */
export const SEASON_BLEND_MS = 3000;

/** Place of each season on the year's circle (northern hemisphere). */
const PHASE: Record<DisplaySeason, number> = { spring: 0, summer: 1, autumn: 2, winter: 3 };

/** The game's season (summer/winter turns, or none in one-turn-a-year games) for display. */
export function displaySeason(s: DisplaySeason | null | undefined): DisplaySeason {
  return s ?? 'summer';
}

/** Phase (0–4, wrapping) of a season. */
export function seasonPhase(s: DisplaySeason): number {
  return PHASE[s];
}

/**
 * The phase to move to: the year only turns forward, so from summer to winter the grade passes
 * through autumn, and from winter to summer through spring. The result is ≥ `from` and less
 * than `from + 4`; equal to `from` when already there.
 */
export function forwardPhase(from: number, to: DisplaySeason): number {
  const target = PHASE[to];
  const f = ((from % 4) + 4) % 4;
  let d = target - f;
  if (d < -1e-9) d += 4;
  return from + d;
}

/**
 * Weights of spring, summer, autumn and winter (northern hemisphere) at a phase: each season is
 * full at its own phase and hands over linearly to the next. The weights sum to 1.
 */
export function seasonWeights(phase: number): [number, number, number, number] {
  const p = ((phase % 4) + 4) % 4;
  const i = Math.floor(p);
  const f = p - i;
  const w: [number, number, number, number] = [0, 0, 0, 0];
  w[i % 4] = 1 - f;
  w[(i + 1) % 4] = f;
  return w;
}

/** Smooth ease in and out (0–1). */
export function ease(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/**
 * A value that moves smoothly to a new target over a set time. `set` with `instant` (or the first
 * call) jumps straight there, so loading a game does not play the blend.
 */
export class Blend {
  private from = 0;
  private to = 0;
  private start = 0;
  private started = false;
  value = 0;
  constructor(private readonly ms: number) {}
  set(target: number, now: number, instant = false): void {
    if (!this.started || instant) {
      this.started = true;
      this.from = this.to = this.value = target;
      this.start = now - this.ms;
      return;
    }
    if (target === this.to) return;
    this.from = this.value;
    this.to = target;
    this.start = now;
  }
  /** Straight to where it is going (speed pass 5: nobody is looking on). */
  finish(now: number): void {
    if (this.started) this.set(this.to, now, true);
  }
  /** Moves the value on; returns true while it is still moving. */
  step(now: number): boolean {
    if (!this.started) return false;
    const t = (now - this.start) / this.ms;
    this.value = this.from + (this.to - this.from) * ease(t);
    return t < 1;
  }
  get target(): number {
    return this.to;
  }
}

/** Weights of the four seasons in the north (spring, summer, autumn, winter), blended. */
export const seasonW = { value: new THREE.Vector4(0, 1, 0, 0) };
/** Seconds for the drifting weather (frozen on Low graphics). */
export const weatherTime = { value: 0 };
/** Seconds for mist, heat haze and the northern lights (frozen on Low graphics). */
export const fxTime = { value: 0 };
/** 0–1: weather, mist and haze strength (0 on the political map and the parchment atlas). */
export const weatherShow = { value: 1 };

/**
 * GLSL shared by the terrain and the trees. Needs `vnoise(vec2)` and the uniforms
 * `uSeasonW`, `uWeatherTime`, `uFxTime`, `uWeatherShow`.
 */
export const SEASON_GLSL = /* glsl */ `
uniform vec4 uSeasonW;
uniform float uWeatherTime, uFxTime, uWeatherShow;
// The season here (spring, summer, autumn, winter weights): the south has the opposite season.
vec4 seasonHere(float lat) {
  return mix(uSeasonW.zwxy, uSeasonW, smoothstep(-3.0, 3.0, lat));
}
// Seasonal colour grade. lat: signed degrees; veg: how much of the colour is living plants (0–1);
// leaf: 1 for the trees' leaves (they turn more, and brighter, than grass in autumn); vary: 0–1,
// a slowly varying number so neighbouring trees turn to different shades.
vec3 seasonGrade(vec3 c, float lat, float veg, float leaf, float vary) {
  float a = abs(lat);
  vec4 w = seasonHere(lat);
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  float temperate = smoothstep(20.0, 34.0, a);
  float boreal = smoothstep(54.0, 64.0, a);
  // Spring: fresh, light greens.
  vec3 spring = mix(c, c * vec3(0.9, 1.12, 0.84), veg * 0.8) * 1.02;
  // Summer: warm, full light.
  vec3 summer = c * vec3(1.03, 1.0, 0.95);
  // Autumn: leaves turn to gold, ochre and russet, grass to straw (less in the evergreen north).
  vec3 ochre = vec3(lum) * mix(vec3(1.75, 0.92, 0.34), vec3(1.5, 1.18, 0.4), vary) * (1.0 + 0.45 * leaf);
  vec3 autumn = mix(c, ochre, veg * (0.38 + 0.4 * leaf) * (1.0 - boreal * 0.65)) * vec3(1.03, 0.98, 0.9);
  // Winter: dormant, brownish grass; the whole land greyer and cooler.
  vec3 dormant = mix(vec3(lum), c, 0.55) * vec3(1.08, 0.98, 0.82);
  vec3 winter = mix(c, dormant, veg * 0.7 * (1.0 - boreal * 0.5));
  winter = mix(vec3(dot(winter, vec3(0.3, 0.59, 0.11))), winter, 0.78) * vec3(0.93, 0.97, 1.05) * 0.96;
  vec3 temp = spring * w.x + summer * w.y + autumn * w.z + winter * w.w;
  // Tropics: the dry season (local winter, and half of the seasons either side) yellows the grass.
  float dryS = (w.w + 0.5 * (w.x + w.z)) * smoothstep(5.0, 14.0, a);
  vec3 tropic = mix(c, mix(c, vec3(lum) * vec3(1.35, 1.08, 0.6), veg * 0.35), dryS);
  return mix(tropic, temp, temperate);
}
// Weather fronts (0–1): slow banks of rain and overcast. Commonest in the mid-latitude winter;
// in the tropics in the local summer (the rains); almost none over dry land (dry: 0–1).
float weatherAt(vec2 xz, float lat, float dry) {
  vec2 p = xz * 0.03 + vec2(uWeatherTime * 0.018, uWeatherTime * 0.005);
  float n = vnoise(p) * 0.6 + vnoise(p * 2.7 + 31.0) * 0.4;
  vec4 w = seasonHere(lat);
  float a = abs(lat);
  float midlat = smoothstep(30.0, 42.0, a);
  float tropics = 1.0 - smoothstep(10.0, 20.0, a);
  float wet = midlat * (0.3 + 0.45 * w.w + 0.2 * w.z + 0.1 * w.x) + tropics * (0.1 + 0.45 * w.y);
  wet *= 1.0 - 0.85 * dry;
  float th = 0.82 - 0.34 * wet;
  return smoothstep(th, th + 0.14, n);
}
// Seasonal snow (the simulation's climate rule, by hemisphere) at tile coordinates tc, world
// position xz: which of the four nearest tiles lie under snow, blended between their centres and
// broken up with noise, so the snowline wanders across the land instead of following tile edges.
// The levels move smoothly when the season changes (a tile of tier t fades in as the level goes
// from t − 1 to t), so the snow spreads from the coldest land outward and melts back the same way.
// Needs uSnow (the tier in blue, terrain.ts), uSnowNorth, uSnowSouth, uEquatorRow, uCols, uRows.
float snowTiles(vec2 g, float level) {
  vec2 g0 = floor(g);
  vec2 gf = g - g0;
  float s00 = 0.0, s10 = 0.0, s01 = 0.0, s11 = 0.0;
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(float(k & 1), float(k >> 1));
    ivec2 t = ivec2(int(mod(g0.x + o.x, uCols)), int(clamp(g0.y + o.y, 0.0, uRows - 1.0)));
    float tr = texelFetch(uSnow, t, 0).b * 255.0;
    float on = tr < 254.5 ? clamp(level + 1.0 - tr, 0.0, 1.0) : 0.0;
    if (k == 0) s00 = on; else if (k == 1) s10 = on; else if (k == 2) s01 = on; else s11 = on;
  }
  return mix(mix(s00, s10, gf.x), mix(s01, s11, gf.x), gf.y);
}
// How much of the country round a place lies under snow (0-1; the ground's shader works it out, where
// SNOW_BELT is set): the snow does not end at a line, it thins out over several tiles.
float gBelt = -1.0;
// lift: how far the place stands above the land round it, -1 to 1 (snow holds longer on heights).
float seasonalSnow(vec2 tc, vec2 xz, float lift) {
  float level = tc.y < uEquatorRow ? uSnowNorth : uSnowSouth;
  if (level <= -1.0) return 0.0;
  // Read a little to one side and the other (Phase 18a), so the edge is a wandering belt where
  // the snow thins out in drifts, not a cut line. Two sizes of wandering: no tile steps are left.
  vec2 way = vec2(vnoise(xz * 0.7 + 17.0), vnoise(xz * 0.7 + 71.0)) * 1.4 - 0.7;
  // What the tiles say here, blended between their middles.
  float told = snowTiles(tc - 0.5 + way * 0.6 + (vec2(vnoise(xz * 2.6 + 91.0), vnoise(xz * 2.6 + 33.0)) - 0.5) * 0.55, level);
#ifdef PLAIN
  float covered = told;
#elif defined(LITE)
  float covered = snowTiles(tc - 0.5 + way, level);
#else
  vec2 wide = (vec2(vnoise(xz * 0.21 + 43.0), vnoise(xz * 0.21 + 5.0)) - 0.5) * 2.6;
  float covered = (snowTiles(tc - 0.5 + way + wide, level) + snowTiles(tc - 0.5 - way * 0.9 + wide, level)) * 0.5;
#endif
#ifdef SNOW_BELT
  // (Each of the four strays in its own way, or the shapes of the tiles would show.)
  vec2 a = way * 2.2 + wide, b = vec2(-way.y, way.x) * 2.2 + wide;
  gBelt = (covered * 2.0 + snowTiles(tc - 0.5 + a + vec2(3.0, 1.2), level) + snowTiles(tc - 0.5 + b + vec2(-1.2, 3.0), level) + snowTiles(tc - 0.5 - a - vec2(3.0, 1.2), level) + snowTiles(tc - 0.5 - b - vec2(-1.2, 3.0), level)) / 6.0;
#endif
#ifdef SNOW_BELT
  if (gBelt + told <= 0.0) return 0.0;
  if (gBelt * told >= 1.0 && abs(uEquatorRow - tc.y) > 132.0) return 1.0;
#else
  if (covered + told <= 0.0) return 0.0;
  if (covered * told >= 1.0) return 1.0;
#endif
  float drift = vnoise(xz * 1.6) * 0.34 + vnoise(xz * 5.0) * 0.3 + vnoise(xz * 17.0) * 0.2 + vnoise(xz * 43.0) * 0.16;
  float lies = smoothstep(0.26, 0.74, covered + (drift - 0.5) * 1.1 + lift * 0.42);
#ifdef SNOW_BELT
  // Patches by height and shade: deep snow far inside, thin snow with bare places towards its edge, and
  // the last patches some tiles out on the free land. (A lone white tile among green ones is a thin one.)
  // (Under a high sun, in the Andes and the Himalaya, it melts off the sunny slopes and the valley floors.)
  float melts = 1.0 - smoothstep(22.0, 33.0, abs(uEquatorRow - tc.y) * 0.25);
  float lean = told * 0.3 + gBelt * 0.7 - 0.4 * melts;
  float patches = (vnoise(xz * 0.9 + 131.0) - 0.5) * 0.5 + (drift - 0.5) * 1.9 + lift * 0.34;
  float patchy = smoothstep(0.26, 0.74, lean + patches);
  float inner = smoothstep(0.4, 0.85, gBelt);
  return clamp(patchy, min(0.9, 0.3 + 0.6 * inner + 0.4 * smoothstep(0.15, 0.4, gBelt) * smoothstep(0.0, 0.4, lift)) * (1.0 - 0.6 * melts) * smoothstep(0.5, 0.85, told), (0.1 + 0.6 * smoothstep(0.0, 0.35, patches)) * smoothstep(0.02, 0.3, gBelt) + 0.7 * smoothstep(0.1, 0.6, told));
#endif
  // A tile that is snowed in stays clearly white; one that is not gets no more than a dusting.
  return clamp(lies, 0.8 * smoothstep(0.5, 0.85, told), (0.14 + 0.28 * drift) + 0.7 * smoothstep(0.08, 0.5, told));
}
float seasonalSnow(vec2 tc, vec2 xz) { return seasonalSnow(tc, xz, 0.0); }
// Rain and overcast beneath a front: the land a little darker and greyer.
vec3 underWeather(vec3 c, float wx) {
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  return mix(c, vec3(lum) * vec3(0.95, 0.98, 1.04), 0.35 * wx) * (1.0 - 0.2 * wx);
}
`;
