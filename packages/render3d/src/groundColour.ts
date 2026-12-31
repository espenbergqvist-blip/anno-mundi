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

/** The same, blended between the samples as the land is drawn. */
export function softGroundColorAt(
  f: HeightField,
  x: number,
  z: number,
): readonly [number, number, number] | null {
  const [sx, sz] = [x * f.per - 0.5, z * f.per - 0.5];
  const [u, v] = [sx - Math.floor(sx), sz - Math.floor(sz)];
  const at = (i: number, j: number) =>
    groundColorAt(f, (Math.floor(sx) + i + 0.5) / f.per, (Math.floor(sz) + j + 0.5) / f.per);
  const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
  if (!a || !b || !c || !d) return null;
  const mix = (k: 0 | 1 | 2) =>
    (a[k] * (1 - u) + b[k] * u) * (1 - v) + (c[k] * (1 - u) + d[k] * u) * v;
  return [mix(0), mix(1), mix(2)];
}
