/**
 * Trees on the 3D map (Phase 10), instanced per chunk: conifers in the north and on high ground,
 * broadleaf woods in temperate lands, palms in hot dry country, and dense jungle in the tropics.
 * Placement is fixed per tile (a hash), so the same forest grows every time.
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';
import { mergeParts, part } from './geometry.ts';

function hash(i: number): number {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const TRUNK: [number, number, number] = [0.33, 0.24, 0.16];

const KINDS = {
  conifer: mergeParts([
    part(new THREE.CylinderGeometry(0.012, 0.016, 0.06, 5), TRUNK, [0, 0.03, 0]),
    part(new THREE.ConeGeometry(0.06, 0.12, 7), [0.16, 0.3, 0.2], [0, 0.11, 0]),
    part(new THREE.ConeGeometry(0.045, 0.09, 7), [0.18, 0.34, 0.22], [0, 0.17, 0]),
  ]),
  broadleaf: mergeParts([
    part(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 5), TRUNK, [0, 0.035, 0]),
    part(new THREE.IcosahedronGeometry(0.065, 0), [0.25, 0.42, 0.18], [0, 0.11, 0]),
    part(new THREE.IcosahedronGeometry(0.045, 0), [0.3, 0.48, 0.2], [0.03, 0.14, 0.02]),
  ]),
  jungle: mergeParts([
    part(new THREE.CylinderGeometry(0.012, 0.018, 0.12, 5), TRUNK, [0, 0.06, 0]),
    part(new THREE.IcosahedronGeometry(0.08, 0), [0.1, 0.33, 0.14], [0, 0.15, 0]),
    part(new THREE.IcosahedronGeometry(0.055, 0), [0.14, 0.4, 0.16], [-0.04, 0.12, 0.03]),
  ]),
  palm: mergeParts([
    part(new THREE.CylinderGeometry(0.008, 0.012, 0.13, 5), TRUNK, [0, 0.065, 0]),
    part(new THREE.ConeGeometry(0.07, 0.03, 6), [0.3, 0.46, 0.18], [0, 0.135, 0]),
  ]),
};
const TREE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

export function forestFor(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
): THREE.Group {
  const lists: Record<keyof typeof KINDS, THREE.Matrix4[]> = {
    conifer: [],
    broadleaf: [],
    jungle: [],
    palm: [],
  };
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let r = cy * chunk; r < Math.min(map.rows, (cy + 1) * chunk); r++) {
    const lat = Math.abs(72 - (r + 0.5) / 4);
    for (let c = cx * chunk; c < Math.min(map.cols, (cx + 1) * chunk); c++) {
      const i = r * map.cols + c;
      const key = map.terrainKeys[map.terrain[i]!] ?? '';
      let count = 0;
      if (key === 'forest') count = 9;
      else if (key === 'jungle') count = 11;
      else if (key === 'grassland') count = hash(i) < 0.25 ? 3 : 0;
      else if (key === 'hills') count = hash(i) < 0.3 ? 3 : 0;
      else if (key === 'marsh') count = hash(i) < 0.4 ? 2 : 0;
      else if (key === 'plains') count = hash(i) < 0.1 ? 2 : 0;
      else if (key === 'desert' && lat < 32) count = hash(i) < 0.06 ? 2 : 0;
      for (let k = 0; k < count; k++) {
        const x = c + 0.1 + hash(i * 7 + k) * 0.8;
        const z = r + 0.1 + hash(i * 13 + k + 3) * 0.8;
        const y = groundAt(f, x, z);
        if (y <= 0.02) continue;
        let kind: keyof typeof KINDS;
        if (key === 'jungle') kind = 'jungle';
        else if (key === 'desert') kind = 'palm';
        else if (lat > 52 || y > 0.55) kind = 'conifer';
        else if (lat < 18 && key !== 'hills') kind = hash(i + k) < 0.4 ? 'palm' : 'jungle';
        else kind = hash(i * 3 + k) < (lat > 44 ? 0.55 : 0.15) ? 'conifer' : 'broadleaf';
        const s = 0.8 + hash(i * 17 + k) * 0.7;
        q.setFromAxisAngle(up, hash(i * 19 + k) * Math.PI * 2);
        m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s));
        lists[kind].push(m.clone());
      }
    }
  }
  const group = new THREE.Group();
  for (const kind of Object.keys(lists) as (keyof typeof KINDS)[]) {
    const ms = lists[kind];
    if (!ms.length) continue;
    const inst = new THREE.InstancedMesh(KINDS[kind], TREE_MAT, ms.length);
    ms.forEach((mm, j) => inst.setMatrixAt(j, mm));
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }
  return group;
}
