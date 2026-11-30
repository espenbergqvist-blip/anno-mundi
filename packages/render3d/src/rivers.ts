/** Rivers on the 3D map (Phase 10): ribbons along the tile edges the map marks as rivers. */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { heightAt, type HeightField } from './heights.ts';

const RIVER_MAT = new THREE.MeshStandardMaterial({
  color: 0x3d78b8,
  roughness: 0.25,
  metalness: 0.05,
  emissive: 0x0b2440,
  emissiveIntensity: 0.4,
});
const HALF = 0.075;
const STEPS = 4;

export function riverMesh(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
): THREE.Mesh | null {
  const pos: number[] = [];
  const idx: number[] = [];
  const add = (x0: number, z0: number, x1: number, z1: number) => {
    // A flat ribbon following the ground in STEPS pieces.
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const nx = (-dz / len) * HALF;
    const nz = (dx / len) * HALF;
    const base = pos.length / 3;
    for (let s = 0; s <= STEPS; s++) {
      const t = s / STEPS;
      const x = x0 + dx * t;
      const z = z0 + dz * t;
      const y = Math.max(0.005, heightAt(f, x, z)) + 0.015;
      pos.push(x + nx, y, z + nz, x - nx, y, z - nz);
    }
    for (let s = 0; s < STEPS; s++) {
      const a = base + s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  };
  const col0 = cx * chunk;
  const row0 = cy * chunk;
  for (let r = row0; r < Math.min(map.rows, row0 + chunk); r++)
    for (let c = col0; c < Math.min(map.cols, col0 + chunk); c++) {
      const fl = map.flags[r * map.cols + c]!;
      if (fl & map.flagBits.riverEast) add(c + 1, r, c + 1, r + 1);
      if (fl & map.flagBits.riverSouth) add(c, r + 1, c + 1, r + 1);
    }
  if (!idx.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, RIVER_MAT);
  mesh.receiveShadow = true;
  return mesh;
}
