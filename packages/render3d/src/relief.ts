/**
 * Relief shading for the 3D map (graphics pass, December 2026). One texture, worked out once from
 * the height field, gives the terrain shader what the mesh alone cannot at every zoom:
 * - R, G: the ground's slope east–west and north–south, exaggerated for the light (as cartographic
 *   hill shading does), so ranges read even where the mesh is coarse far away;
 * - B: ambient occlusion, darker in valleys, gorges and at the foot of slopes;
 * - A: how far the ground stands above its surroundings (ridges and peaks light, hollows dark).
 */
import * as THREE from 'three';
import type { HeightField } from './heights.ts';

/** Slope exaggeration for the light only (the mesh keeps its own heights). */
const SHADE_EXAGGERATION = 2.6;

function boxBlur(src: Float32Array, w: number, h: number, rad: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const n = rad * 2 + 1;
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let d = -rad; d <= rad; d++) sum += src[y * w + ((d + w) % w)]!;
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = sum / n;
      sum += src[y * w + ((x + rad + 1) % w)]! - src[y * w + ((x - rad + w) % w)]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let d = -rad; d <= rad; d++) sum += tmp[Math.min(h - 1, Math.max(0, d)) * w + x]!;
    for (let y = 0; y < h; y++) {
      out[y * w + x] = sum / n;
      sum += tmp[Math.min(h - 1, y + rad + 1) * w + x]! - tmp[Math.max(0, y - rad) * w + x]!;
    }
  }
  return out;
}

export function makeReliefTexture(f: HeightField): THREE.DataTexture {
  const { w, h } = f;
  // Land heights only (the sea floor would shade the coasts).
  const land = new Float32Array(w * h);
  for (let i = 0; i < land.length; i++) land[i] = Math.max(0, f.y[i]!);
  const near = boxBlur(land, w, h, 2);
  const wide = boxBlur(land, w, h, 7);
  const data = new Uint8Array(w * h * 4);
  const at = (x: number, y: number) => land[Math.min(h - 1, Math.max(0, y)) * w + ((x + w) % w)]!;
  const step = 1 / f.per; // world units between samples
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = ((at(x + 1, y) - at(x - 1, y)) / (2 * step)) * SHADE_EXAGGERATION;
      const dz = ((at(x, y + 1) - at(x, y - 1)) / (2 * step)) * SHADE_EXAGGERATION;
      // Slopes up to ±4 (very steep) in a byte each.
      data[i * 4] = Math.round(128 + Math.max(-4, Math.min(4, dx)) * 31.75);
      data[i * 4 + 1] = Math.round(128 + Math.max(-4, Math.min(4, dz)) * 31.75);
      // Occlusion: how far the point lies below its neighbourhood, near and wide.
      const hollow = Math.max(0, near[i]! - land[i]!) * 6 + Math.max(0, wide[i]! - land[i]!) * 2.2;
      data[i * 4 + 2] = Math.round(255 * Math.max(0.35, 1 - hollow));
      // Prominence: above the wide neighbourhood is a ridge, below it a hollow.
      const prom = (land[i]! - wide[i]!) * 3;
      data[i * 4 + 3] = Math.round(128 + Math.max(-1, Math.min(1, prom)) * 127);
    }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
