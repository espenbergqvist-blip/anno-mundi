/**
 * Trees on the 3D map (Phase 10), instanced per chunk: conifers in the north and on high ground,
 * broadleaf woods in temperate lands, palms in hot dry country, and dense jungle in the tropics.
 * Where they stand, and how thickly, says the cover map that the ground reads too (landCover.ts).
 * Placement is fixed (a hash), so the same forest grows every time.
 */
import * as THREE from 'three';
import { atOnce, type MapInput } from '@anno/render';
import { fineAt, fineThere } from './fineRelief.ts';
import { groundAt, type HeightField } from './heights.ts';
import { riverAt, shoreAt } from './landform.ts';
import { mergeParts, part } from './geometry.ts';
import {
  coverAt,
  drainAt,
  foothold,
  riverEdge,
  landCover,
  METRES_MAX,
  treeLineAt,
  vnoise,
  woodShare,
} from './landCover.ts';
import { placeReader, smooth, woodOf, type Place, type WoodKey } from './landPalette.ts';
import { CARD, frameOf, impostorMaterials, type VariantName } from './treeImpostors.ts';

/**
 * Kinds drawn as photographed cut-outs (Phase 14a): the variants each may use, and the height
 * of a typical one in tile units. Reeds keep their modelled shape.
 */
export const PHOTO = {
  conifer: { variants: ['spruce_a', 'spruce_b', 'spruce_a', 'scots_pine'], height: 0.176 },
  cypress: { variants: ['cypress'], height: 0.167 },
  pine: { variants: ['stone_pine'], height: 0.15 },
  broadleaf: {
    variants: ['oak_a', 'oak_c', 'beech', 'oak_b', 'lime', 'ash', 'oak_c'],
    height: 0.145,
  },
  birch: { variants: ['birch', 'beech'], height: 0.145 },
  olive: { variants: ['olive'], height: 0.097 },
  jungle: { variants: ['jungle_a', 'jungle_b', 'jungle_d', 'jungle_a', 'jungle_d'], height: 0.165 },
  /** The giants that stand out of the rainforest. */
  giant: { variants: ['jungle_c'], height: 0.27 },
  acacia: { variants: ['acacia'], height: 0.128 },
  palm: { variants: ['palm'], height: 0.158 },
  bush: { variants: ['shrub_a', 'shrub_b', 'shrub_d'], height: 0.06 },
  dryBush: { variants: ['dry_bush'], height: 0.045 },
  rock: { variants: ['rock_a', 'rock_b'], height: 0.05 },
} satisfies Record<string, { variants: VariantName[]; height: number }>;
let photoMats: ReturnType<typeof impostorMaterials> | null = null;

function hash(i: number): number {
  let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Reeds keep their modelled shape; all others are photographs. */
const REED = mergeParts([
  part(new THREE.ConeGeometry(0.006, 0.07, 4), [0.46, 0.52, 0.26], [0, 0.035, 0]),
  part(new THREE.ConeGeometry(0.006, 0.06, 4), [0.52, 0.54, 0.3], [0.015, 0.03, 0.01]),
  part(new THREE.ConeGeometry(0.006, 0.065, 4), [0.42, 0.5, 0.24], [-0.012, 0.032, 0.012]),
]);
const TREE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });

/** The `s`-th number (0–1) drawn for the `k`-th place on a tile: no two places share one, so no rows. */
const lot = (i: number, k: number, s: number): number => hash(Math.imul(i, 1009) + k * 10 + s);

/** Places for trees on a tile: so many rows of so many, each tree anywhere within its own cell. */
const ACROSS = 11;
/** The same on the Low graphics level (half as many trees, a little taller). */
const ACROSS_LOW = 7;
/** What grows in each kind of wood: kinds and their shares, adding up to 1. */
type Kind = keyof typeof PHOTO | 'reed';
const STAND: Record<WoodKey, [Kind, number][]> = {
  OAK: [
    ['broadleaf', 0.88],
    ['birch', 0.12],
  ],
  MIX: [
    ['broadleaf', 0.5],
    ['conifer', 0.38],
    ['birch', 0.12],
  ],
  MDW: [
    ['pine', 0.34],
    ['olive', 0.3],
    ['broadleaf', 0.2],
    ['cypress', 0.16],
  ],
  EVS: [
    ['broadleaf', 0.55],
    ['jungle', 0.25],
    ['pine', 0.2],
  ],
  TAI: [
    ['conifer', 0.9],
    ['birch', 0.1],
  ],
  LAR: [
    ['conifer', 0.7],
    ['birch', 0.3],
  ],
  JUN: [
    ['jungle', 0.91],
    ['palm', 0.09],
  ],
  MSF: [
    ['jungle', 0.8],
    ['palm', 0.2],
  ],
  ACA: [
    ['acacia', 0.9],
    ['palm', 0.1],
  ],
};

/** The four numbers of `aPlace` and the four bytes of `aLook` (treeImpostors.ts), tree by tree. */
class Plants {
  private readonly place: number[] = [];
  private readonly look: number[] = [];

  add(
    kind: Kind,
    x: number,
    y: number,
    z: number,
    size: number,
    wide: number,
    pick: number,
    turn: number,
    rank: number,
  ): void {
    const photo = PHOTO[kind as keyof typeof PHOTO];
    const v =
      photo.variants[
        Math.min(photo.variants.length - 1, Math.floor(pick * photo.variants.length))
      ]!;
    this.place.push(x, y, z, photo.height * size);
    const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
    this.look.push(byte((wide - 0.5) * 255), byte(turn * 255), frameOf(v)[0], byte(rank * 255));
  }

  /** The cards, those drawn furthest away first (see `thinOut`). */
  mesh(shadow: boolean): THREE.Mesh | null {
    const n = this.look.length / 4;
    if (!n) return null;
    // (Sorted by counting: a rank is one of 256.)
    const starts = new Uint32Array(257);
    for (let i = 0; i < n; i++) starts[this.look[i * 4 + 3]! + 1]!++;
    for (let i = 0; i < 256; i++) starts[i + 1]! += starts[i]!;
    const order = new Uint32Array(n);
    for (let i = 0; i < n; i++) order[starts[this.look[i * 4 + 3]!]!++] = i;
    const place = new Float32Array(n * 4);
    const look = new Uint8Array(n * 4);
    const ranks = new Float32Array(n);
    const box = new THREE.Box3();
    const p = new THREE.Vector3();
    order.forEach((from, to) => {
      for (let j = 0; j < 4; j++) {
        place[to * 4 + j] = this.place[from * 4 + j]!;
        look[to * 4 + j] = this.look[from * 4 + j]!;
      }
      ranks[to] = this.look[from * 4 + 3]! / 255;
      box.expandByPoint(p.fromArray(place, to * 4));
    });
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = CARD.index;
    geo.setAttribute('position', CARD.getAttribute('position'));
    geo.setAttribute('normal', CARD.getAttribute('normal'));
    geo.setAttribute('uv', CARD.getAttribute('uv'));
    geo.setAttribute('aPlace', new THREE.InstancedBufferAttribute(place, 4));
    geo.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 4, true));
    geo.instanceCount = n;
    geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
    // (Cards turn to the camera: wider by a tree's size.)
    geo.boundingSphere.radius += 0.4;
    photoMats ??= impostorMaterials();
    const mesh = new THREE.Mesh(geo, photoMats.material);
    mesh.customDepthMaterial = photoMats.depth;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.userData['ranks'] = ranks;
    return mesh;
  }
}

/** Draws only as many of a chunk's trees as its nearest point can show (`treesShown`). */
export function thinOut(trees: THREE.Object3D, shown: number): void {
  for (const o of trees.children) {
    const ranks = o.userData['ranks'] as Float32Array | undefined;
    if (!ranks) continue;
    // (The shader shrinks a tree away over the last 0.15 of its share.)
    const most = shown * 1.15;
    let [lo, hi] = [0, ranks.length];
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ranks[mid]! < most) lo = mid + 1;
      else hi = mid;
    }
    ((o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry).instanceCount = lo;
    o.visible = lo > 0;
  }
}

/** The woods of a chunk in steps (a row of tiles each), between which the map can draw a picture. */
export function* forestSteps(
  map: MapInput,
  f: HeightField,
  cx: number,
  cy: number,
  chunk: number,
  /** true: only the undergrowth, stones and reeds (built for chunks near the camera). */
  undergrowth = false,
  /** Fewer trees (the Low graphics level). */
  few = false,
): Generator<void, THREE.Group> {
  const group = new THREE.Group();
  const plants = new Plants();
  const reeds: number[] = [];
  const cover = landCover(map, f);
  const read = placeReader(map);
  const here: Place = { code: '', terrain: '', lat: 0, lon: 0, metres: 0 };
  const across = few ? ACROSS_LOW : ACROSS;
  // (Where the shore is known the low plains bear trees too: many of them lie under 45 metres.)
  const low = f.form ? 0.001 : 0.015;
  /** What grows on a tile: shares adding up, kind by kind. */
  const standOf = (i: number, metres: number): [Kind, number][] => {
    const list: [Kind, number][] = [];
    let sum = 0;
    for (const [key, k] of woodOf(read(i, metres, here)))
      for (const [kind, share] of STAND[key]) if (k > 0) list.push([kind, (sum += k * share)]);
    for (const e of list) e[1] /= sum;
    return list;
  };
  const near = (map.sites ?? []).filter(
    (t) =>
      Math.abs(t.row - (cy + 0.5) * chunk) < chunk / 2 + 3 &&
      Math.abs(t.col - (cx + 0.5) * chunk) < chunk / 2 + 3,
  );
  const inTown = (x: number, z: number) =>
    near.some((t) => (t.col + 0.5 - x) ** 2 + (t.row + 0.5 - z) ** 2 < 1.44);
  const stands = new Map<number, [Kind, number][]>();
  for (let r = cy * chunk; r < Math.min(map.rows, (cy + 1) * chunk); r++) {
    if (r > cy * chunk) yield;
    for (let c = cx * chunk; c < Math.min(map.cols, (cx + 1) * chunk); c++) {
      const i = r * map.cols + c;
      if (undergrowth) {
        small(map, f, c, r, plants, reeds, inTown);
        continue;
      }
      // (Nothing grows here or beside it: on to the next tile.)
      const wood = Math.max(
        ...[0.1, 0.5, 0.9].flatMap((u) =>
          [0.1, 0.5, 0.9].map((v) => coverAt(cover, c + u, r + v, 0)),
        ),
      );
      // (On the steppe single trees stand in the gullies, by their water; in the desert very few.)
      const arid = coverAt(cover, c + 0.5, r + 0.5, 1);
      const lone = arid < 0.3 || inTown(c + 0.5, r + 0.5) ? 0 : arid < 0.7 ? 1 : 0.18;
      const bare = wood < 0.012;
      if (bare && !lone) continue;
      for (let k = 0; k < across * across; k++) {
        // (Two numbers of its own: whether it stands here at all, and when it fades with distance.)
        const luck = lot(i, k, 2);
        if (bare && luck >= 0.3 * lone) continue;
        const own = lot(i, k, 0);
        const x = c + ((k % across) + own) / across;
        const z = r + (Math.floor(k / across) + lot(i, k, 1)) / across;
        const dry = coverAt(cover, x, z, 1);
        const closed = coverAt(cover, x, z, 0);
        let share = bare ? 0 : woodShare(x, z, closed, dry);
        if (lone && luck >= share && luck < 0.3 * lone)
          share = lone * Math.max(0.004, 0.3 * drainAt(x, z));
        if (luck >= share) continue;
        // Closed woods have thick and thin places too: clumps of tall trees, and hollows with few low ones.
        const lie =
          vnoise(x * 1.3 + 211, z * 1.3 + 211) * 0.6 + vnoise(x * 3.1 + 67, z * 3.1 + 67) * 0.4;
        if (share > 0.5) share *= 1 - 0.62 * (1 - smooth(0.3, 0.5, lie));
        if (luck >= share) continue;
        if (
          f.form &&
          (shoreAt(f.form, x, z) < (Math.abs(map.equatorRow - z) < 96 ? 0.14 : 0.2) ||
            riverAt(f.form, x, z) > riverEdge(closed))
        )
          continue;
        // (On the near bank the crowns would hide the water from the eye, which looks north.)
        if (
          f.form &&
          Math.max(
            riverAt(f.form, x, z - 0.1),
            riverAt(f.form, x, z - 0.2),
            riverAt(f.form, x, z - 0.3),
          ) > 0.9
        )
          continue;
        const y = groundAt(f, x, z);
        if (y <= low) continue;
        // (In the mountains: how high it really is here, and how steep.)
        let metres = coverAt(cover, x, z, 3) * METRES_MAX;
        const fine = f.form?.fine;
        if (fine && fineThere(fine, x, z)) {
          metres += fineAt(fine, x, z) * 3000;
          const e = 0.07;
          const steep = Math.hypot(groundAt(f, x + e, z) - y, groundAt(f, x, z + e) - y) / e;
          if (luck >= share * foothold(metres - treeLineAt(cover, x, z), steep)) continue;
        } else if (metres > 300 && luck >= share * foothold(metres - treeLineAt(cover, x, z), 0))
          continue;
        // Kinds stand in clumps, and wander across the border of their tile.
        const [wx, wz] = [
          vnoise(x * 0.9 + 3, z * 0.9 + 3) - 0.5,
          vnoise(x * 0.9 + 57, z * 0.9 + 57) - 0.5,
        ];
        const tc = ((Math.floor(x + wx * 1.6) % map.cols) + map.cols) % map.cols;
        const tr = Math.min(map.rows - 1, Math.max(0, Math.floor(z + wz * 1.6)));
        const t = tr * map.cols + tc;
        const key = t * 32 + Math.max(0, Math.floor(metres / 250));
        let stand = stands.get(key);
        if (!stand) stands.set(key, (stand = standOf(t, metres)));
        if (!stand.length) continue;
        const clump =
          vnoise(x * 2.6 + 91, z * 2.6 + 91) * 0.5 + vnoise(x * 0.8 + 21, z * 0.8 + 21) * 0.5;
        const which = Math.min(
          0.999,
          Math.max(0, (clump - 0.5) * 1.7 + 0.5 + (lot(i, k, 3) - 0.5) * 0.35),
        );
        let kind = stand.find((e) => which < e[1])?.[0] ?? stand[0]![0];
        // (A few giants stand out of the rainforest, each by itself.)
        if (
          kind === 'jungle' &&
          lot(i, k, 3) > 0.985 - 0.1 * smooth(0.45, 0.7, lie) &&
          Math.abs(map.equatorRow - z) < 92
        )
          kind = 'giant';
        // Many middling trees, a few great ones; smaller at the edges of the woods.
        const own2 = lot(i, k, 4);
        const size =
          (0.48 + 0.5 * own2 * own2 + 0.42 * own2 ** 9 + 0.16 * lot(i, k, 5)) *
          (0.78 + 0.22 * share) *
          (0.68 + 0.64 * lie) *
          (few ? 1.3 : 1);
        plants.add(
          kind,
          x,
          y,
          z,
          size,
          0.78 + lot(i, k, 6) * 0.44,
          // (Neighbours are often of one family.)
          (vnoise(x * 3.7 + 13, z * 3.7 + 13) * 1.6 + lot(i, k, 7) * 0.45) % 1,
          lot(i, k, 8),
          lot(i, k, 9),
        );
      }
    }
  }
  yield;
  const cards = plants.mesh(!undergrowth);
  if (cards) group.add(cards);
  if (reeds.length) {
    const inst = new THREE.InstancedMesh(REED, TREE_MAT, reeds.length / 16);
    inst.instanceMatrix.array.set(reeds);
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }
  return group;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
/** The same in one piece. */
export const forestFor = (...a: Parameters<typeof forestSteps>): THREE.Group =>
  atOnce(forestSteps(...a));

/** Undergrowth, stones and reeds on a tile: small things that give the land texture up close. */
function small(
  map: MapInput,
  f: HeightField,
  c: number,
  r: number,
  plants: Plants,
  reeds: number[],
  inTown: (x: number, z: number) => boolean,
): void {
  const i = r * map.cols + c;
  const key = map.terrainKeys[map.terrain[i]!] ?? '';
  const hs = hash(i * 23 + 5);
  const list: Kind[] = [];
  if (key === 'hills') list.push('rock', 'bush', hs < 0.5 ? 'rock' : 'bush');
  else if (key === 'mountains' || key === 'high_mountains') list.push('rock', 'rock', 'rock');
  else if (key === 'tundra') list.push('rock', 'dryBush');
  else if (key === 'steppe') {
    // (Shrubs in loose companies, here many, there none.)
    const many = Math.floor(9 * Math.max(0, vnoise(c * 0.37 + 9, r * 0.37 + 9) - 0.3) + hs);
    for (let k = 0; k < many; k++) list.push(k % 3 ? 'bush' : 'dryBush');
    list.push('dryBush', hs < 0.25 ? 'rock' : 'dryBush');
  } else if (key === 'desert') {
    if (hs < 0.35) list.push('rock', 'rock', 'dryBush');
  } else if (key === 'plains' || key === 'grassland') {
    if (hs < 0.6) list.push('bush');
  } else if (key === 'marsh') list.push('reed', 'reed', 'reed', 'bush');
  else if (key === 'forest' || key === 'jungle') list.push('bush', 'bush');
  // (Nothing grows inside the walls.)
  list.forEach((kind, k) => {
    const x = c + 0.08 + hash(i * 29 + k * 7 + 1) * 0.84;
    const z = r + 0.08 + hash(i * 31 + k * 5 + 2) * 0.84;
    const y = groundAt(f, x, z);
    if (y <= (f.form ? 0.001 : 0.015) || inTown(x, z)) return;
    // (Small: they are stones and shrubs, not boulders beside the towns.)
    const size = (0.7 + hash(i * 37 + k) * 0.8) * 0.5;
    const turn = hash(i * 41 + k);
    if (kind === 'reed') {
      M.compose(
        new THREE.Vector3(x, y, z),
        Q.setFromAxisAngle(UP, turn * Math.PI * 2),
        new THREE.Vector3(size, size, size),
      );
      reeds.push(...M.elements);
    } else plants.add(kind, x, y, z, size, 1, hash(i * 43 + k * 3), turn, 0);
  });
}
