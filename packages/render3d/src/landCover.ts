/**
 * What lies and grows where (landscape work, January 2027): one map that the ground's shader reads
 * instead of guessing from the ground's colour. Two samples to a tile, four numbers each: R wood,
 * G sand and dry steppe, B green open ground, A stony ground.
 *
 * (The shader used to guess all four from the colour, so no colour could be changed without moving
 * the dunes and the woods.) Display only: what a tile is in the game stays the tile's.
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import type { HeightField } from './heights.ts';
import { colorCache } from './groundColour.ts';

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** The four numbers of every relief sample, from the ground's colours. */
export function* coverSteps(_map: MapInput, f: HeightField): Generator<void, Uint8Array> {
  const c = colorCache.get(f)!;
  const out = new Uint8Array(f.w * f.h * 4);
  const row = (y: number) => {
    for (let i = y * f.w; i < (y + 1) * f.w; i++) {
      const [r, g, b] = [c[i * 3]!, c[i * 3 + 1]!, c[i * 3 + 2]!];
      const dry =
        smooth(-0.01, 0.06, r - g) * smooth(0.02, 0.12, r - b) * smooth(0.25, 0.45, r + g);
      const light = r * 0.3 + g * 0.59 + b * 0.11;
      out[i * 4] = 255 * (1 - smooth(0.075, 0.1, light)) * smooth(0, 0.03, g - r);
      out[i * 4 + 1] = 255 * dry;
      out[i * 4 + 2] = 255 * smooth(0, 0.06, g - r) * (1 - dry);
      out[i * 4 + 3] = 255 * smooth(0.42, 0.55, b / Math.max(0.001, r));
    }
  };
  for (let y = 0; y < f.h; y++) {
    row(y);
    if (y % 64 === 63) yield;
  }
  return out;
}

export function coverTexture(data: Uint8Array, f: HeightField): THREE.DataTexture {
  const t = new THREE.DataTexture(data as Uint8Array<ArrayBuffer>, f.w, f.h, THREE.RGBAFormat);
  t.wrapS = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
