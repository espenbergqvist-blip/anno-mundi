/**
 * Photographed ground materials for the 3D map (art upgrade, step 1, December 2026). Eight CC0
 * textures from Poly Haven (see docs/ASSET_LICENSES.md), each a colour image and a surface-relief
 * (normal) image, 512 × 512, packed into two texture arrays for the terrain shader. Layers:
 *   0 grass · 1 dry grass · 2 forest floor · 3 ploughed fields · 4 rock · 5 sand · 6 stony ground ·
 *   7 snow.
 * The terrain keeps its own colours for each landscape; a texture adds the detail of its surface
 * (its brightness relative to its own average, and a little of its hue), so the photographs
 * never fight the map's palette. They load after the map is shown; until then the terrain looks
 * as before.
 */
import * as THREE from 'three';
import a0 from '../assets/terrain/0_leafy_grass_albedo.jpg?url';
import n0 from '../assets/terrain/0_leafy_grass_normal.jpg?url';
import a1 from '../assets/terrain/1_grass_ground_albedo.jpg?url';
import n1 from '../assets/terrain/1_grass_ground_normal.jpg?url';
import a2 from '../assets/terrain/2_forest_leaves_02_albedo.jpg?url';
import n2 from '../assets/terrain/2_forest_leaves_02_normal.jpg?url';
import a3 from '../assets/terrain/3_farm_soil_albedo.jpg?url';
import n3 from '../assets/terrain/3_farm_soil_normal.jpg?url';
import a4 from '../assets/terrain/4_aerial_rocks_02_albedo.jpg?url';
import n4 from '../assets/terrain/4_aerial_rocks_02_normal.jpg?url';
import a5 from '../assets/terrain/5_aerial_beach_01_albedo.jpg?url';
import n5 from '../assets/terrain/5_aerial_beach_01_normal.jpg?url';
import a6 from '../assets/terrain/6_dry_ground_rocks_albedo.jpg?url';
import n6 from '../assets/terrain/6_dry_ground_rocks_normal.jpg?url';
import a7 from '../assets/terrain/7_snow_02_albedo.jpg?url';
import n7 from '../assets/terrain/7_snow_02_normal.jpg?url';

const ALBEDO = [a0, a1, a2, a3, a4, a5, a6, a7];
const NORMAL = [n0, n1, n2, n3, n4, n5, n6, n7];
export const LAYERS = ALBEDO.length;
const SIZE = 512;

export interface GroundTextures {
  albedo: THREE.DataArrayTexture;
  normal: THREE.DataArrayTexture;
  /** Each layer's average colour (linear), to turn its colour into relative detail. */
  means: THREE.Vector3[];
}

/** A one-layer stand-in until the real textures arrive (neutral detail, flat surface). */
export function placeholderGround(): GroundTextures {
  const make = (v: [number, number, number]) => {
    const d = new Uint8Array(4 * LAYERS);
    for (let i = 0; i < LAYERS; i++) d.set([...v, 255], i * 4);
    const t = new THREE.DataArrayTexture(d, 1, 1, LAYERS);
    t.needsUpdate = true;
    return t;
  };
  return {
    albedo: make([128, 128, 128]),
    normal: make([128, 128, 255]),
    means: Array.from({ length: LAYERS }, () => new THREE.Vector3(0.5, 0.5, 0.5)),
  };
}

async function pixels(url: string): Promise<Uint8ClampedArray> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const bmp = await createImageBitmap(await res.blob());
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bmp, 0, 0, SIZE, SIZE);
  bmp.close();
  return ctx.getImageData(0, 0, SIZE, SIZE).data;
}

function arrayTexture(data: Uint8Array, srgb: boolean): THREE.DataArrayTexture {
  const t = new THREE.DataArrayTexture(data, SIZE, SIZE, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** Loads and packs the eight materials (about 2.3 MB of images). */
export async function loadGroundTextures(): Promise<GroundTextures> {
  const layer = SIZE * SIZE * 4;
  const albedo = new Uint8Array(layer * LAYERS);
  const normal = new Uint8Array(layer * LAYERS);
  const means: THREE.Vector3[] = [];
  const [as, ns] = await Promise.all([
    Promise.all(ALBEDO.map(pixels)),
    Promise.all(NORMAL.map(pixels)),
  ]);
  as.forEach((px, i) => {
    albedo.set(px, i * layer);
    // The layer's average colour in linear light (sRGB decoded), for relative detail.
    let r = 0;
    let g = 0;
    let b = 0;
    const lin = (v: number) => (v / 255) ** 2.2;
    for (let k = 0; k < px.length; k += 16) {
      r += lin(px[k]!);
      g += lin(px[k + 1]!);
      b += lin(px[k + 2]!);
    }
    const n = px.length / 16;
    means.push(new THREE.Vector3(r / n, g / n, b / n));
  });
  ns.forEach((px, i) => normal.set(px, i * layer));
  return { albedo: arrayTexture(albedo, true), normal: arrayTexture(normal, false), means };
}
