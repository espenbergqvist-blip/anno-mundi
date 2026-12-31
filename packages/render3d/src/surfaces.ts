/**
 * Which photographed surface a colour stands for (Phase 14a): palette slots and the named colours
 * are registered in `SURFACE` (geometry.ts). Speed pass 5: apart from the photographs themselves
 * (townSurfaces.ts), because towns are built in a worker, which draws nothing.
 */
import { lin, SURFACE, type RGB } from './geometry.ts';

/** Surface numbers (layer + 1; 0 is none). */
export const S = {
  none: 0,
  plaster: 1,
  tiles: 2,
  thatch: 3,
  stone: 4,
  planks: 5,
  mud: 6,
  slate: 7,
  brick: 8,
  /** Growing things (fields, garden trees): no photograph; they turn with the seasons. */
  field: -1,
  /** Bare hills and rocks: no photograph and no rows of tiles. */
  land: -2,
  /** The ground a wonder stands on: drawn like the land around it (townSurfaces.ts). */
  ground: -3,
} as const;

function hsv(c: RGB): { h: number; s: number; v: number } {
  const [r, g, b] = c.map((x) => (c[0] > 1 || c[1] > 1 || c[2] > 1 ? x / 255 : x)) as [
    number,
    number,
    number,
  ];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d + 6) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h, s: max ? d / max : 0, v: max };
}

/** The surface of a palette slot's colour. Exported for tests. */
export function surfaceFor(
  slot: 'wall' | 'roof' | 'stone' | 'wood' | 'dome' | 'other',
  c: RGB,
): number {
  const known = SURFACE.get(c);
  if (known !== undefined) return known;
  const { h, s, v } = hsv(c);
  switch (slot) {
    case 'wall':
      if (v < 0.42 && h < 50) return S.planks;
      if (s > 0.3 && h < 45) return S.mud;
      return S.plaster;
    case 'roof':
      if (s < 0.16 || (h >= 180 && h < 270 && s < 0.35)) return S.slate; // grey and blue-grey
      if (h >= 70 && h < 170) return v > 0.45 ? S.tiles : S.none; // glazed green tiles; turf
      if (h < 28 && s > 0.35) return S.tiles;
      if (h < 60) return S.thatch;
      return S.tiles;
    case 'stone':
      return h < 28 && s > 0.35 ? S.brick : S.stone;
    case 'wood':
      return S.planks;
    default:
      return S.none;
  }
}

/** Registers a named colour's surface (its own array, wherever it is used directly). */
export function named(c: RGB, surface: number): RGB {
  SURFACE.set(c, surface);
  return c;
}

/** A copy of a palette slot's colour carrying that slot's surface. */
export function slot(kind: Parameters<typeof surfaceFor>[0], c: RGB): RGB {
  const copy = [c[0], c[1], c[2]] as const;
  SURFACE.set(copy, surfaceFor(kind, c));
  return copy;
}

const blends = new WeakMap<RGB, WeakMap<RGB, RGB>>();
/**
 * Speed pass 5: the colour that a surface of `a` shows from afar when the part `t` of it is covered by
 * something small of the colour `b` (always with the same `t` for the same two).
 */
export function blend(a: RGB, b: RGB, t: number): RGB {
  let of = blends.get(a);
  if (!of) blends.set(a, (of = new WeakMap()));
  let c = of.get(b);
  if (!c) {
    const [p, q] = [lin(a), lin(b)];
    const mix = (i: 0 | 1 | 2) => 255 * (p[i] * (1 - t) + q[i] * t) ** (1 / 2.2);
    of.set(b, (c = named([mix(0), mix(1), mix(2)], SURFACE.get(a) ?? 0)));
  }
  return c;
}
