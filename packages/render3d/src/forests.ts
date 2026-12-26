/**
 * Trees on the 3D map (Phase 10), instanced per chunk: conifers in the north and on high ground,
 * broadleaf woods in temperate lands, palms in hot dry country, and dense jungle in the tropics.
 * Placement is fixed per tile (a hash), so the same forest grows every time.
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';
import { riverAt, shoreAt } from './landform.ts';
import { mergeParts, part } from './geometry.ts';
import { aridity } from './terrain.ts';
import { CARD, frameOf, impostorMaterials, type VariantName } from './treeImpostors.ts';

/**
 * Kinds drawn as photographed cut-outs (Phase 14a): the variants each may use, and the height
 * of a typical one in tile units. Reeds keep their modelled shape.
 */
export const PHOTO: Partial<Record<string, { variants: VariantName[]; height: number }>> = {
  conifer: { variants: ['spruce_a', 'spruce_b'], height: 0.32 },
  cypress: { variants: ['cypress'], height: 0.28 },
  pine: { variants: ['stone_pine'], height: 0.27 },
  broadleaf: { variants: ['oak_a', 'oak_b', 'beech', 'oak_a'], height: 0.26 },
  birch: { variants: ['birch', 'beech'], height: 0.26 },
  olive: { variants: ['olive'], height: 0.17 },
  jungle: { variants: ['jungle_a', 'jungle_b'], height: 0.33 },
  acacia: { variants: ['acacia'], height: 0.22 },
  palm: { variants: ['palm'], height: 0.27 },
  bush: { variants: ['shrub_a', 'shrub_b', 'shrub_d'], height: 0.06 },
  dryBush: { variants: ['dry_bush'], height: 0.045 },
  rock: { variants: ['rock_a', 'rock_b'], height: 0.05 },
};
let photoMats: ReturnType<typeof impostorMaterials> | null = null;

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
  // Birch: pale trunk, light crown (northern broadleaf woods).
  birch: mergeParts([
    part(new THREE.CylinderGeometry(0.008, 0.011, 0.1, 5), [0.86, 0.84, 0.78], [0, 0.05, 0]),
    part(
      new THREE.IcosahedronGeometry(0.045, 0),
      [0.45, 0.58, 0.24],
      [0, 0.12, 0],
      0,
      [0.9, 1.3, 0.9],
    ),
  ]),
  // Cypress: tall and slender (the Mediterranean).
  cypress: mergeParts([
    part(new THREE.CylinderGeometry(0.008, 0.01, 0.03, 5), TRUNK, [0, 0.015, 0]),
    part(new THREE.ConeGeometry(0.028, 0.2, 6), [0.13, 0.26, 0.16], [0, 0.12, 0]),
  ]),
  // Acacia: a flat crown on a bare trunk (savanna).
  acacia: mergeParts([
    part(new THREE.CylinderGeometry(0.007, 0.011, 0.1, 5), TRUNK, [0, 0.05, 0], 0, [1, 1, 1], 0.15),
    part(new THREE.CylinderGeometry(0.075, 0.05, 0.022, 7), [0.36, 0.44, 0.18], [0.012, 0.105, 0]),
  ]),
  // (Umbrella pine and olive: their photographs only; these stand in while none is loaded.)
  pine: mergeParts([part(new THREE.IcosahedronGeometry(0.06, 0), [0.25, 0.42, 0.18], [0, 0.2, 0])]),
  olive: mergeParts([part(new THREE.IcosahedronGeometry(0.06, 0), [0.4, 0.44, 0.3], [0, 0.1, 0])]),
  bush: mergeParts([
    part(
      new THREE.IcosahedronGeometry(0.03, 0),
      [0.3, 0.38, 0.18],
      [0, 0.018, 0],
      0,
      [1.2, 0.7, 1],
    ),
    part(new THREE.IcosahedronGeometry(0.022, 0), [0.34, 0.42, 0.2], [0.03, 0.014, 0.01]),
  ]),
  dryBush: mergeParts([
    part(
      new THREE.IcosahedronGeometry(0.024, 0),
      [0.5, 0.46, 0.28],
      [0, 0.012, 0],
      0,
      [1.2, 0.6, 1],
    ),
  ]),
  rock: mergeParts([
    part(
      new THREE.DodecahedronGeometry(0.035, 0),
      [0.46, 0.43, 0.4],
      [0, 0.01, 0],
      0,
      [1.3, 0.75, 1],
    ),
    part(new THREE.DodecahedronGeometry(0.02, 0), [0.52, 0.49, 0.45], [0.04, 0.005, 0.02]),
  ]),
  reed: mergeParts([
    part(new THREE.ConeGeometry(0.006, 0.07, 4), [0.46, 0.52, 0.26], [0, 0.035, 0]),
    part(new THREE.ConeGeometry(0.006, 0.06, 4), [0.52, 0.54, 0.3], [0.015, 0.03, 0.01]),
    part(new THREE.ConeGeometry(0.006, 0.065, 4), [0.42, 0.5, 0.24], [-0.012, 0.032, 0.012]),
  ]),
};
const SMALL: ReadonlySet<string> = new Set(['bush', 'dryBush', 'rock', 'reed']);
const TREE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

/** Smooth noise, 0–1, from the fixed hash. */
function noise(x: number, z: number): number {
  const x0 = Math.floor(x);
  const z0 = Math.floor(z);
  const u = x - x0;
  const v = z - z0;
  const s = u * u * (3 - 2 * u);
  const t = v * v * (3 - 2 * v);
  const at = (i: number, j: number) => hash((z0 + j) * 7919 + x0 + i);
  return (at(0, 0) * (1 - s) + at(1, 0) * s) * (1 - t) + (at(0, 1) * (1 - s) + at(1, 1) * s) * t;
}

export function forestFor(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
  /** true: only the undergrowth, stones and reeds (built for chunks near the camera). */
  undergrowth = false,
  /** Share of the trees drawn (fewer on the Low graphics level). */
  density = 1,
): THREE.Group {
  // Instance matrices as flat numbers (no object per tree: chunks build without stutter).
  // Tiles near a town, with the town's middle: nothing grows inside the walls.
  const towns: { x: number; z: number }[] = [];
  for (const t of map.sites ?? [])
    if (
      t.row >= cy * chunk - 2 &&
      t.row <= (cy + 1) * chunk + 1 &&
      t.col >= cx * chunk - 2 &&
      t.col <= (cx + 1) * chunk + 1
    )
      towns.push({ x: t.col + 0.5, z: t.row + 0.5 });
  const inTown = (x: number, z: number) =>
    towns.some((t) => (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) < 1.44);
  const lists = Object.fromEntries(Object.keys(KINDS).map((k) => [k, []])) as unknown as Record<
    keyof typeof KINDS,
    number[]
  >;
  const dryAt = aridity(map, f);
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (let r = cy * chunk; r < Math.min(map.rows, (cy + 1) * chunk); r++) {
    const lat = Math.abs(72 - (r + 0.5) / 4);
    for (let c = cx * chunk; c < Math.min(map.cols, (cx + 1) * chunk); c++) {
      const i = r * map.cols + c;
      const key = map.terrainKeys[map.terrain[i]!] ?? '';
      const grove = noise(c * 0.31 + 3, r * 0.31 + 7);
      let count = 0;
      if (key === 'forest') count = 48;
      else if (key === 'jungle') count = 50;
      else if (key === 'grassland') count = grove > 0.52 ? 20 : 4;
      else if (key === 'hills') count = grove > 0.42 ? 21 : 6;
      else if (key === 'mountains') count = 24;
      else if (key === 'high_mountains') count = 5;
      else if (key === 'marsh') count = 4;
      else if (key === 'plains') count = grove > 0.6 ? 15 : 3;
      else if (key === 'steppe') count = lat < 20 ? 4 : grove > 0.7 ? 3 : 0;
      else if (key === 'desert') count = 7; // only beside water (below)
      if (key === 'hills' || key === 'mountains' || key === 'high_mountains')
        count *= 1 - 0.96 * dryAt[(r * f.per * f.w + c * f.per) | 0]!;
      count = Math.round(count * density);
      // Undergrowth, stones and reeds: small things that give the land texture up close.
      const small: (keyof typeof KINDS)[] = [];
      const hs = hash(i * 23 + 5);
      if (key === 'hills') small.push('rock', 'bush', hs < 0.5 ? 'rock' : 'bush');
      else if (key === 'mountains' || key === 'high_mountains') small.push('rock', 'rock', 'rock');
      else if (key === 'tundra') small.push('rock', 'dryBush');
      else if (key === 'steppe') small.push('dryBush', 'dryBush', hs < 0.3 ? 'rock' : 'dryBush');
      else if (key === 'desert') {
        if (hs < 0.35) small.push('rock', 'dryBush');
      } else if (key === 'plains' || key === 'grassland') {
        if (hs < 0.6) small.push('bush');
      } else if (key === 'marsh') small.push('reed', 'reed', 'reed', 'bush');
      else if (key === 'forest' || key === 'jungle') small.push('bush', 'bush');
      for (let k = 0; k < (undergrowth ? small.length : 0); k++) {
        const x = c + 0.08 + hash(i * 29 + k * 7 + 1) * 0.84;
        const z = r + 0.08 + hash(i * 31 + k * 5 + 2) * 0.84;
        const y = groundAt(f, x, z);
        if (y <= 0.015 || inTown(x, z)) continue;
        // (Small: they are stones and shrubs, not boulders beside the towns.)
        const sc = (0.7 + hash(i * 37 + k) * 0.8) * 0.5;
        q.setFromAxisAngle(up, hash(i * 41 + k) * Math.PI * 2);
        m.compose(P.set(x, y, z), q, S.set(sc, sc, sc));
        lists[small[k]!].push(...m.elements);
      }
      for (let k = 0; k < (undergrowth ? 0 : count); k++) {
        // (Spread past the tile's own edges, so woods never end in squares.)
        const x = c - 0.25 + hash(i * 7 + k) * 1.5;
        const z = r - 0.25 + hash(i * 13 + k + 3) * 1.5;
        if (f.form && shoreAt(f.form, x, z) < 0.22) continue;
        const wet = f.form ? riverAt(f.form, x, z) : 0;
        if (wet > 0.84 || inTown(x, z)) continue;
        const y = groundAt(f, x, z);
        if (y <= 0.015) continue;
        // Trees thin out to the tree line, lower towards the poles.
        const line = 1.25 - 0.9 * Math.min(1, Math.max(0, (lat - 30) / 36));
        if (y > line + (hash(i * 5 + k) - 0.5) * 0.3) continue;
        // Clearings and wood edges follow a slow pattern, not the tiles.
        const thick = noise(x * 1.35, z * 1.35);
        const woods = key === 'forest' || key === 'jungle';
        if (key === 'desert' ? wet < 0.2 : thick < (woods ? 0.2 : 0.46)) continue;
        let kind: keyof typeof KINDS;
        const hk = hash(i * 3 + k);
        // Around the Mediterranean: olives, cypresses and umbrella pines.
        const lon = c / 4 - 180;
        const med = lat > 30 && lat < 44.5 && r < map.equatorRow && lon > -10 && lon < 42;
        if (key === 'jungle') kind = hk < 0.1 ? 'palm' : 'jungle';
        else if (key === 'desert') kind = 'palm';
        else if (lat > 56 || y > 0.8) kind = hk < 0.15 && y < 0.8 ? 'birch' : 'conifer';
        else if (lat < 20)
          kind = woods
            ? hk < 0.2
              ? 'palm'
              : 'jungle'
            : key === 'hills' || key === 'mountains'
              ? hk < 0.5
                ? 'jungle'
                : 'acacia'
              : hk < 0.75
                ? 'acacia'
                : 'palm';
        else if (med)
          kind = woods
            ? hk < 0.3
              ? 'pine'
              : 'broadleaf'
            : hk < 0.35
              ? 'olive'
              : hk < 0.5
                ? 'cypress'
                : hk < 0.72
                  ? 'pine'
                  : 'broadleaf';
        else {
          // Spruce stands on the heights and in the north, oak and beech below.
          const cold =
            (lat - 40) / 22 + (y - 0.3) * 0.7 + (noise(x * 0.5 + 9, z * 0.5) - 0.5) * 0.9;
          kind = cold > 0.5 ? (hk < 0.12 ? 'birch' : 'conifer') : hk < 0.12 ? 'birch' : 'broadleaf';
        }
        // Many small trees and a few great ones, some broad, some narrow.
        const s = 0.56 + hash(i * 17 + k) ** 2 * 0.6;
        const wide = 0.86 + hash(i * 23 + k) * 0.32;
        q.setFromAxisAngle(up, hash(i * 19 + k) * Math.PI * 2);
        m.compose(P.set(x, y, z), q, S.set(s * wide, s, s * wide));
        lists[kind].push(...m.elements);
      }
    }
  }
  const group = new THREE.Group();
  // Photographed kinds: one instanced card mesh for all of them.
  const cardMs: number[] = [];
  const cardFrames: number[] = [];
  let photoShadow = false;
  for (const kind of Object.keys(lists) as (keyof typeof KINDS)[]) {
    const photo = PHOTO[kind];
    const ms = lists[kind];
    if (!photo || !ms.length) continue;
    if (!SMALL.has(kind)) photoShadow = true;
    for (let k = 0; k < ms.length; k += 16) {
      // Pick a variant from the instance's position (fixed per tree).
      const pick = hash(Math.floor(ms[k + 12]! * 977) ^ Math.floor(ms[k + 14]! * 613));
      const v = photo.variants[Math.floor(pick * photo.variants.length)]!;
      const [row, half, centre] = frameOf(v);
      const h = photo.height;
      for (let j = 0; j < 16; j++) cardMs.push(j < 12 && j % 4 !== 3 ? ms[k + j]! * h : ms[k + j]!);
      cardFrames.push(row, half, centre);
    }
    ms.length = 0;
  }
  if (cardMs.length) {
    photoMats ??= impostorMaterials();
    const n = cardMs.length / 16;
    const geo = new THREE.InstancedBufferGeometry().copy(
      CARD as unknown as THREE.InstancedBufferGeometry,
    );
    geo.setAttribute('aFrame', new THREE.InstancedBufferAttribute(new Float32Array(cardFrames), 3));
    const inst = new THREE.InstancedMesh(geo, photoMats.material, n);
    inst.instanceMatrix.array.set(cardMs);
    inst.customDepthMaterial = photoMats.depth;
    inst.castShadow = photoShadow;
    inst.receiveShadow = true;
    // Cards turn to the camera: widen the bounds by a tree's size.
    inst.computeBoundingSphere();
    inst.boundingSphere!.radius += 0.4;
    group.add(inst);
  }
  for (const kind of Object.keys(lists) as (keyof typeof KINDS)[]) {
    const ms = lists[kind];
    if (!ms.length) continue;
    const inst = new THREE.InstancedMesh(KINDS[kind], TREE_MAT, ms.length / 16);
    inst.instanceMatrix.array.set(ms);
    // Small things would only add speckle to the shadow map.
    inst.castShadow = !SMALL.has(kind);
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }
  return group;
}
