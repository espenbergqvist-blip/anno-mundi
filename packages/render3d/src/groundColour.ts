/**
 * The ground's own colours, for what stands on it. Speed pass 5: apart from terrain.ts, which works
 * them out while it draws the land, so that the worker that builds towns can read them too.
 */
import type { HeightField } from './heights.ts';

/** Colour per relief sample (linear, three numbers each), filled by terrain.ts. */
export const colorCache = new WeakMap<HeightField, Float32Array>();

/** The ground's own colour at a place (linear), once the land has been drawn; else null. */
export function groundColorAt(
  f: HeightField,
  x: number,
  z: number,
): readonly [number, number, number] | null {
  const c = colorCache.get(f);
  if (!c) return null;
  const sx = ((Math.floor(x * f.per) % f.w) + f.w) % f.w;
  const sy = Math.min(f.h - 1, Math.max(0, Math.floor(z * f.per)));
  const i = (sy * f.w + sx) * 3;
  return [c[i]!, c[i + 1]!, c[i + 2]!];
}
