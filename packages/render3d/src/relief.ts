/**
 * Relief shading for the 3D map (graphics pass, December 2026). One texture, worked out once from
 * the height field, gives the terrain shader what the mesh alone cannot at every zoom:
 * - R, G: the ground's slope east–west and north–south, exaggerated for the light (as cartographic
 *   hill shading does), so ranges read even where the mesh is coarse far away;
 * - B: ambient occlusion, darker in valleys, gorges and at the foot of slopes;
 * - A: how high the mountain detail rises here (landform.ts `amp`).
 */
import * as THREE from 'three';
import { boxBlur, type HeightField } from './heights.ts';
import { shoreAt } from './landform.ts';

/** Slope exaggeration for the light only (the mesh keeps its own heights). */
const SHADE_EXAGGERATION = 2.6;

/** Made in steps, between which the page can paint and answer clicks (speed pass 5). */
export function* reliefSteps(f: HeightField): Generator<void, THREE.DataTexture> {
  const { w, h } = f;
  // Land heights only (the sea floor would shade the coasts).
  const land = new Float32Array(w * h);
  // (The land's own height carried on under the water, so lakes and coasts have no dark rim.)
  const from = f.form?.land ?? f.y!;
  for (let i = 0; i < land.length; i++) land[i] = Math.max(0, from[i]!);
  const near = boxBlur(land, w, h, 2);
  yield;
  const wide = boxBlur(land, w, h, 7);
  yield;
  // By the sea the sky is open on the water's side, however high the land rises behind.
  const sea = new Float32Array(w * h);
  const form = f.form;
  for (let i = 0; i < sea.length; i++)
    sea[i] = (
      form
        ? shoreAt(form, ((i % w) + 0.5) / f.per, (Math.floor(i / w) + 0.5) / f.per) < 0
        : f.y![i]! <= 0
    )
      ? 1
      : 0;
  yield;
  const water = boxBlur(sea, w, h, 6);
  yield;
  const data = new Uint8Array(w * h * 4);
  const at = (x: number, y: number) => land[Math.min(h - 1, Math.max(0, y)) * w + ((x + w) % w)]!;
  const step = 1 / f.per; // world units between samples
  const shade = (y: number) => {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const dx = ((at(x + 1, y) - at(x - 1, y)) / (2 * step)) * SHADE_EXAGGERATION;
      const dz = ((at(x, y + 1) - at(x, y - 1)) / (2 * step)) * SHADE_EXAGGERATION;
      // Slopes up to ±4 (very steep) in a byte each.
      data[i * 4] = Math.round(128 + Math.max(-4, Math.min(4, dx)) * 31.75);
      data[i * 4 + 1] = Math.round(128 + Math.max(-4, Math.min(4, dz)) * 31.75);
      // Occlusion: how far the point lies below its neighbourhood, near and wide.
      const hollow = Math.max(0, near[i]! - land[i]!) * 5 + Math.max(0, wide[i]! - land[i]!) * 1.0;
      const shut = Math.max(0, 1 - 3.5 * water[i]!);
      data[i * 4 + 2] = Math.round(255 * Math.max(0.35, 1 - hollow * shut));
      data[i * 4 + 3] = f.form?.amp[i] ?? 0;
    }
  };
  for (let y = 0; y < h; y++) {
    shade(y);
    if (y % 128 === 127) yield;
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
