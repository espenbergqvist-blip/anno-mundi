/**
 * Heights for the 3D map (Phase 10). The relief bake stores one byte per sample (see
 * tools/bake-relief.ts); this turns it into world units, where one tile is one unit.
 * Heights are exaggerated, as campaign maps do, so that mountains read at a glance.
 */
import type { MapInput } from '@anno/render';

/** World units per metre above sea level (a 4,000 m range rises one tile). */
export const LAND_SCALE = 1 / 4000;
/** Lowest land stands this far above the water so coasts never flood. */
export const LAND_MIN = 0.025;
/** Sea floor: just below the water at the shore, down to SEA_DEPTH in the deep ocean. */
export const SEA_SHELF = 0.04;
export const SEA_DEPTH = 0.9;

export function decodeMetres(b: number): number {
  if (b >= 128) {
    const t = (b - 128) / 127;
    return t * t * 8900;
  }
  const t = (127 - b) / 127;
  return -t * t * 11000;
}

const WATER_KEYS = new Set(['deep_ocean', 'shallow_sea', 'coastal_water', 'lake']);

export interface HeightField {
  /** Samples per row and rows (relief grid). */
  w: number;
  h: number;
  per: number;
  /** World-unit height per sample (water samples are below 0). */
  y: Float32Array;
  /** 1 where the sample's tile is water. */
  water: Uint8Array;
}

/** Builds world-unit heights from the relief bytes and the tiles (which decide land and water). */
export function buildHeights(map: MapInput): HeightField {
  const per = map.reliefPerTile ?? 2;
  const w = map.cols * per;
  const h = map.rows * per;
  const relief = map.relief;
  const isWater = map.terrainKeys.map((k) => WATER_KEYS.has(k));
  const y = new Float32Array(w * h);
  const water = new Uint8Array(w * h);
  const tileWater = (col: number, row: number) =>
    isWater[
      map.terrain[
        Math.min(map.rows - 1, Math.max(0, row)) * map.cols + ((col + map.cols) % map.cols)
      ]!
    ] === true;
  const metres = (sx: number, sy: number) => (relief ? decodeMetres(relief[sy * w + sx]!) : 0);
  // Land or water per sample: the tile decides, except along coasts, where the real elevation
  // draws the shoreline at sample resolution (about 14 km).
  for (let row = 0; row < map.rows; row++)
    for (let col = 0; col < map.cols; col++) {
      const wet = tileWater(col, row);
      let coast = false;
      for (let dr = -1; dr <= 1 && !coast; dr++)
        for (let dc = -1; dc <= 1; dc++) if (tileWater(col + dc, row + dr) !== wet) coast = true;
      let best = -1;
      let bestM = wet ? Infinity : -Infinity;
      let kept = 0;
      for (let a = 0; a < per; a++)
        for (let b = 0; b < per; b++) {
          const sx = col * per + b;
          const sy = row * per + a;
          const m = metres(sx, sy);
          // Land tiles give up a corner only to clearly deep water; sea tiles gain only clear land.
          const sampleWet = coast ? (wet ? m < 20 : m < -150) : wet;
          water[sy * w + sx] = sampleWet ? 1 : 0;
          if (sampleWet === wet) kept++;
          if (wet ? m < bestM : m > bestM) {
            bestM = m;
            best = sy * w + sx;
          }
        }
      // A land tile the elevation would drown (a small island) stays wholly land, so every place
      // an army can stand looks like land; a sea tile keeps at least its deepest sample as water.
      if (kept === 0 && !wet)
        for (let a = 0; a < per; a++)
          for (let b = 0; b < per; b++) water[(row * per + a) * w + col * per + b] = 0;
      else if (kept === 0 && best >= 0) water[best] = 1;
    }
  for (let sy = 0; sy < h; sy++)
    for (let sx = 0; sx < w; sx++) {
      const i = sy * w + sx;
      const m = metres(sx, sy);
      if (water[i]) {
        const depth = Math.max(0, -m);
        y[i] = -SEA_SHELF - Math.sqrt(depth / 11000) * SEA_DEPTH;
      } else {
        y[i] = LAND_MIN + Math.max(0, m) * LAND_SCALE;
      }
    }
  // Coasts: blur heights near the shore so coastlines follow smooth curves instead of tile
  // squares, then make sure every land tile still shows land and every water tile water.
  const blur = (src: Float32Array, rad: number): Float32Array => {
    const tmp = new Float32Array(src.length);
    const dst = new Float32Array(src.length);
    const n = rad * 2 + 1;
    for (let sy = 0; sy < h; sy++)
      for (let sx = 0; sx < w; sx++) {
        let sum = 0;
        for (let d = -rad; d <= rad; d++) sum += src[sy * w + ((sx + d + w) % w)]!;
        tmp[sy * w + sx] = sum / n;
      }
    for (let sy = 0; sy < h; sy++)
      for (let sx = 0; sx < w; sx++) {
        let sum = 0;
        for (let d = -rad; d <= rad; d++)
          sum += tmp[Math.min(h - 1, Math.max(0, sy + d)) * w + sx]!;
        dst[sy * w + sx] = sum / n;
      }
    return dst;
  };
  const soft = blur(y, 2);
  const light = blur(y, 1);
  const out = new Float32Array(y.length);
  for (let sy = 0; sy < h; sy++)
    for (let sx = 0; sx < w; sx++) {
      const i = sy * w + sx;
      // Near a shore (within two samples of the other kind): the soft field; elsewhere a light touch.
      let coast = false;
      for (let dy = -2; dy <= 2 && !coast; dy++)
        for (let dx = -2; dx <= 2; dx++) {
          const j = Math.min(h - 1, Math.max(0, sy + dy)) * w + ((sx + dx + w) % w);
          if (water[j] !== water[i]) {
            coast = true;
            break;
          }
        }
      out[i] = coast ? soft[i]! : (light[i]! + y[i]!) / 2;
      if (!water[i] && !coast) out[i] = Math.max(LAND_MIN, out[i]!);
    }
  // Each sample stays on its side of the water line, so the shore follows the samples.
  for (let i = 0; i < out.length; i++)
    out[i] = water[i] ? Math.min(out[i]!, -0.008) : Math.max(out[i]!, 0.008);
  return { w, h, per, y: out, water };
}

/** Height at a world point (bilinear between samples; x wraps east–west). */
export function heightAt(f: HeightField, x: number, z: number): number {
  const fx = x * f.per - 0.5;
  const fz = Math.min(f.h - 1, Math.max(0, z * f.per - 0.5));
  const x0 = Math.floor(fx);
  const z0 = Math.floor(fz);
  const tx = fx - x0;
  const tz = fz - z0;
  const z1 = Math.min(f.h - 1, z0 + 1);
  const xa = ((x0 % f.w) + f.w) % f.w;
  const xb = (xa + 1) % f.w;
  const a = f.y[z0 * f.w + xa]!;
  const b = f.y[z0 * f.w + xb]!;
  const c = f.y[z1 * f.w + xa]!;
  const d = f.y[z1 * f.w + xb]!;
  return (a * (1 - tx) + b * tx) * (1 - tz) + (c * (1 - tx) + d * tx) * tz;
}

/** Ground height for an object on a tile: never below the water surface. */
export function groundAt(f: HeightField, x: number, z: number): number {
  return Math.max(0, heightAt(f, x, z));
}
