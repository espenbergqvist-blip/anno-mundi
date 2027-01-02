/**
 * Siege camps (Phase 14b, display only): around a besieged town, the besiegers' tents with
 * pennants in their realm's colour, the siege works built so far (Phase 18e: timber, then ladders and
 * screens, trebuchets, a ram, towers), and campfires
 * whose smoke rises with the towns' (same puffs, smoke.ts). Built in world units around the
 * town's centre; placed on land only.
 */
import * as THREE from 'three';
import {
  box,
  cloth,
  cone,
  cyl,
  gable,
  mergeParts,
  part,
  swayMaterial,
  type RGB,
} from './geometry.ts';
import { limb } from './soldiers.ts';
import { colouring, personModel, type Cast } from './bodies.ts';
import { PEOPLE_ORDER, STAND_IN, type Model, type Soldier } from './crowd.ts';
import { dressOf, periodOf } from './dress.ts';
import { inHand } from './gear.ts';
import { paint } from './sculpt.ts';
import type { Stance } from './skeleton.ts';
import { groundAt, heightAt, type HeightField } from './heights.ts';
import { buildSmoke, type SmokeSource } from './smoke.ts';

// (Drawn after the roads, as people are, or a road would lie across the tents beside it: crowd.ts.)
const MAT = swayMaterial({
  vertexColors: true,
  roughness: 0.85,
  metalness: 0,
  transparent: true,
});
/** Something in the camp's material, so that its shader can be made ready while the map opens. */
/** (The camp's shapes carry their colours.) */
const STAND_IN_COLOURED = STAND_IN.clone().setAttribute(
  'color',
  new THREE.BufferAttribute(new Float32Array(9), 3),
);
export const campSample = (): THREE.Object3D => {
  const o = new THREE.Mesh(STAND_IN_COLOURED, MAT);
  o.castShadow = o.receiveShadow = true;
  return o;
};
const CANVAS: RGB[] = [
  [222, 210, 184],
  [206, 192, 162],
  [190, 172, 140],
];
const WOOD: RGB = [104, 72, 44];
const DARK_WOOD: RGB = [74, 52, 34];
const PLANK: RGB = [138, 104, 68];
const HIDE: RGB = [122, 92, 66];
const WICKER: RGB = [164, 134, 86];
const IRON: RGB = [92, 94, 98];
const FIRE: RGB = [255, 150, 60];
const ASH: RGB = [60, 54, 50];
/** Camp pieces are drawn larger than life, like the towns (which are 2.2 times larger). */
const K = 2.6;

const shade = (c: RGB, k: number): RGB => [
  Math.min(255, c[0] * k),
  Math.min(255, c[1] * k),
  Math.min(255, c[2] * k),
];

/** A small deterministic number in [0, 1) from a seed and an index. */
function unit(seed: number, i: number): number {
  let h = (seed * 2654435761 + i * 40503) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** Parts drawn facing +x, turned to face `toward` (radians) and moved to `at`. */
function facing(
  parts: THREE.BufferGeometry[],
  at: readonly [number, number, number],
  toward: number,
): THREE.BufferGeometry[] {
  const m = new THREE.Matrix4().makeRotationY(-toward).setPosition(...at);
  for (const g of parts) g.applyMatrix4(m);
  return parts;
}

/** A pile of cut timber: works begun but nothing standing yet. */
function timber(s: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 4 - r; i++) {
      const z = (i - (3 - r) / 2) * 0.011 * s;
      const y = (0.0055 + r * 0.0095) * s;
      out.push(limb([-0.04 * s, y, z], [0.04 * s, y, z], 0.0053 * s, 0.0045 * s, WOOD, 6));
    }
  return out;
}

/** Ladders leaning on a frame. */
function ladders(s: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const q of [-1, 0, 1]) {
    const z = q * 0.034 * s;
    for (const d of [-0.007, 0.007])
      out.push(
        limb(
          [-0.03 * s, 0, z + d * s],
          [0.012 * s, 0.1 * s, z + d * s],
          0.0018 * s,
          0.0018 * s,
          WOOD,
          4,
        ),
      );
    for (let k = 1; k < 8; k++)
      out.push(
        limb(
          [(-0.03 + k * 0.00525) * s, k * 0.0125 * s, z - 0.007 * s],
          [(-0.03 + k * 0.00525) * s, k * 0.0125 * s, z + 0.007 * s],
          0.0011 * s,
          0.0011 * s,
          WOOD,
          3,
        ),
      );
  }
  out.push(
    limb(
      [0.012 * s, 0.092 * s, -0.05 * s],
      [0.012 * s, 0.092 * s, 0.05 * s],
      0.0024 * s,
      0.0024 * s,
      DARK_WOOD,
      5,
    ),
  );
  for (const q of [-1, 1])
    out.push(
      limb(
        [0.026 * s, 0, q * 0.048 * s],
        [0.012 * s, 0.094 * s, q * 0.048 * s],
        0.0024 * s,
        0.0024 * s,
        DARK_WOOD,
        5,
      ),
    );
  return out;
}

const wheel = (x: number, z: number, r: number): THREE.BufferGeometry =>
  part(
    new THREE.CylinderGeometry(r, r, r * 0.35, 12),
    DARK_WOOD,
    [x, r, z],
    0,
    [1, 1, 1],
    Math.PI / 2,
  );

/** A battering ram under its hide roof, on wheels. */
function ram(s: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const x of [-0.04, 0.04])
    for (const q of [-1, 1]) {
      out.push(wheel(x * s, q * 0.03 * s, 0.012 * s));
      out.push(
        limb(
          [x * s, 0.012 * s, q * 0.025 * s],
          [x * s, 0.05 * s, q * 0.022 * s],
          0.0028 * s,
          0.0028 * s,
          WOOD,
          5,
        ),
      );
    }
  // The roof of hides, steep so stones roll off.
  out.push(part(gable(0.12 * s, 0.07 * s, 0.032 * s), HIDE, [0, 0.046 * s, 0]));
  out.push(
    limb([-0.058 * s, 0.031 * s, 0], [0.078 * s, 0.031 * s, 0], 0.0062 * s, 0.0062 * s, WOOD, 7),
  );
  out.push(
    limb([0.078 * s, 0.031 * s, 0], [0.092 * s, 0.031 * s, 0], 0.0078 * s, 0.0045 * s, IRON, 7),
  );
  return out;
}

/** A wheeled siege tower: storeys narrowing upward, hides on its face and a bridge to let down. */
function tower(s: number, pennant: RGB): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const x of [-0.03, 0.03])
    for (const q of [-1, 1]) out.push(wheel(x * s, q * 0.04 * s, 0.014 * s));
  for (let k = 0; k < 4; k++) {
    const w = (0.08 - k * 0.008) * s;
    const y = (0.016 + k * 0.045) * s;
    out.push(part(box(w, 0.043 * s, w * 0.92), k % 2 ? WOOD : PLANK, [0, y, 0]));
    out.push(part(box(w * 1.05, 0.004 * s, w * 0.98), DARK_WOOD, [0, y + 0.042 * s, 0]));
    // Hides over the front, and loopholes at the sides.
    out.push(part(box(0.003 * s, 0.036 * s, w * 0.8), HIDE, [w / 2 + 0.001 * s, y + 0.003 * s, 0]));
    for (const q of [-1, 1])
      out.push(
        part(box(0.008 * s, 0.014 * s, 0.002 * s), DARK_WOOD, [0, y + 0.016 * s, q * w * 0.461]),
      );
  }
  const top = 0.196 * s;
  for (const q of [-1, 1])
    out.push(part(box(0.056 * s, 0.014 * s, 0.003 * s), WOOD, [0, top, q * 0.026 * s]));
  // The bridge, still raised.
  out.push(
    limb(
      [0.03 * s, top - 0.002 * s, 0],
      [0.04 * s, top + 0.036 * s, 0],
      0.0026 * s,
      0.0026 * s,
      DARK_WOOD,
      4,
    ),
  );
  out.push(
    part(
      box(0.004 * s, 0.038 * s, 0.044 * s),
      PLANK,
      [0.034 * s, top - 0.002 * s, 0],
      0,
      [1, 1, 1],
      0,
      -0.24,
    ),
  );
  out.push(
    limb([-0.02 * s, top, 0], [-0.02 * s, top + 0.05 * s, 0], 0.0016 * s, 0.0016 * s, DARK_WOOD, 4),
  );
  out.push(
    cloth(box(0.0016 * s, 0.016 * s, 0.034 * s), pennant, [-0.02 * s, top + 0.033 * s, 0.017 * s]),
  );
  return out;
}

/** A counterweight engine at rest, its long arm drawn down behind (bodies.ts has the one that marches). */
function trebuchet(s: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const bar = (a: V3, b: V3, r: number, c: RGB = WOOD) =>
    out.push(
      limb([a[0] * s, a[1] * s, a[2] * s], [b[0] * s, b[1] * s, b[2] * s], r * s, r * s, c, 6),
    );
  for (const z of [-0.029, 0.029]) {
    bar([-0.057, 0.005, z], [0.064, 0.005, z], 0.0045);
    bar([-0.041, 0.006, z], [0, 0.108, z * 0.72], 0.0037);
    bar([0.046, 0.006, z], [0, 0.108, z * 0.72], 0.0037);
    bar([-0.022, 0.054, z * 0.86], [0.024, 0.054, z * 0.86], 0.0026);
  }
  for (const x of [-0.05, 0.005, 0.057]) bar([x, 0.005, -0.035], [x, 0.005, 0.035], 0.004);
  bar([0, 0.108, -0.027], [0, 0.108, 0.027], 0.0032, DARK_WOOD);
  out.push(
    limb([0.038 * s, 0.136 * s, 0], [-0.102 * s, 0.036 * s, 0], 0.0055 * s, 0.0029 * s, PLANK, 7),
  );
  out.push(part(box(0.032 * s, 0.033 * s, 0.034 * s), DARK_WOOD, [0.038 * s, 0.079 * s, 0]));
  bar([0.038, 0.136, 0], [0.038, 0.111, 0], 0.002, IRON);
  bar([-0.102, 0.036, 0], [-0.053, 0.012, 0], 0.001, WICKER);
  return out;
}
type V3 = [number, number, number];

/** A wicker screen that shelters archers. */
function mantlet(s: number): THREE.BufferGeometry[] {
  return [
    part(box(0.004 * s, 0.036 * s, 0.05 * s), WICKER, [0, 0.002 * s, 0], 0, [1, 1, 1], 0, 0.16),
    limb(
      [-0.024 * s, 0, 0.014 * s],
      [-0.004 * s, 0.028 * s, 0.014 * s],
      0.0016 * s,
      0.0016 * s,
      WOOD,
      4,
    ),
    limb(
      [-0.024 * s, 0, -0.014 * s],
      [-0.004 * s, 0.028 * s, -0.014 * s],
      0.0016 * s,
      0.0016 * s,
      WOOD,
      4,
    ),
  ];
}

/** What stands ready at each stage of the siege works (0–4). Exported for tests. */
export const siegeStage = (worksPct: number): 0 | 1 | 2 | 3 | 4 =>
  worksPct >= 100 ? 4 : worksPct >= 67 ? 3 : worksPct >= 34 ? 2 : worksPct > 0 ? 1 : 0;
/** Peoples who had neither wheels nor iron, nor engines that throw. */
export const NO_ENGINES: ReadonlySet<string> = new Set([
  'mesoamerica',
  'andes',
  'americas_oceania',
]);
type Work = 'timber' | 'ladders' | 'mantlet' | 'trebuchet' | 'ram' | 'tower';
export const WORKS_AT: readonly (readonly Work[])[] = [
  ['timber', 'timber'],
  ['timber', 'ladders', 'mantlet', 'mantlet'],
  ['ladders', 'mantlet', 'trebuchet', 'mantlet', 'timber'],
  ['ladders', 'trebuchet', 'mantlet', 'ram', 'mantlet', 'trebuchet'],
  ['ladders', 'trebuchet', 'tower', 'mantlet', 'ram', 'trebuchet', 'tower', 'ladders'],
];

/** Theirs at the same stages: more ladders and screens, all of wood and cane. */
export const PLAIN_WORKS_AT: readonly (readonly Work[])[] = [
  ['timber', 'timber'],
  ['timber', 'ladders', 'mantlet', 'mantlet'],
  ['ladders', 'mantlet', 'ladders', 'mantlet', 'timber'],
  ['ladders', 'mantlet', 'ladders', 'mantlet', 'mantlet', 'ladders'],
  ['ladders', 'mantlet', 'ladders', 'mantlet', 'ladders', 'mantlet', 'ladders', 'ladders'],
];

/**
 * The camp around a town at world `x`, `z` with radius `radius` (world units). `color` is the
 * besiegers' colour; `seed` varies the layout; `works` is how much of the siege works the walls
 * call for stands ready, in per cent: the camp shows it; `group` is the besiegers' group of cultures.
 * Positions are absolute (y from the ground).
 */
export function siegeCamp(
  field: HeightField,
  x: number,
  z: number,
  radius: number,
  color: string,
  seed: number,
  works = 60,
  group = 'latin_west',
): THREE.Group {
  const engines = !NO_ENGINES.has(group);
  const fires: Spot[] = [];
  const sites: Spot[] = [];
  const banner = new THREE.Color(color);
  const pennant: RGB = [banner.r * 255, banner.g * 255, banner.b * 255];
  const parts: THREE.BufferGeometry[] = [];
  const smoke: SmokeSource[] = [];
  const land = (px: number, pz: number) => heightAt(field, px, pz) > 0.006;
  const ring = radius * 1.12 + 0.14;
  // Tents in two loose rows around the town.
  const tents = 26;
  for (let i = 0; i < tents; i++) {
    const a = (i / tents) * Math.PI * 2 + (unit(seed, i) - 0.5) * 0.25;
    const d = ring + (i % 2) * 0.13 + unit(seed, i + 50) * 0.06;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!land(px, pz)) continue;
    const y = groundAt(field, px, pz);
    const big = engines && unit(seed, i + 100) < 0.25;
    const w = (big ? 0.05 : 0.034) * K;
    const canvas = CANVAS[i % CANVAS.length]!;
    if (big) {
      // A round pavilion, a band in the lord's colour at its eaves, and his pennant.
      const top = y + w * 1.02;
      parts.push(part(cyl(w * 0.58, w * 0.62, w * 0.45, 12), canvas, [px, y, pz]));
      parts.push(part(cone(w * 0.7, w * 0.62, 12), shade(canvas, 1.06), [px, y + w * 0.42, pz]));
      parts.push(part(cyl(w * 0.66, w * 0.7, w * 0.07, 12), pennant, [px, y + w * 0.38, pz]));
      parts.push(
        part(
          box(w * 0.1, w * 0.36, w * 0.2),
          DARK_WOOD,
          [px - Math.cos(a) * w * 0.57, y, pz - Math.sin(a) * w * 0.57],
          -a,
        ),
      );
      parts.push(
        part(cyl(0.0009 * K, 0.0012 * K, w * 0.42, 5), DARK_WOOD, [px, top - w * 0.04, pz]),
      );
      parts.push(
        cloth(box(0.0008 * K, 0.007 * K, 0.019 * K), pennant, [
          px,
          top + w * 0.24,
          pz + 0.0095 * K,
        ]),
      );
    } else {
      // A ridge tent of two sheets on a pole, its dark mouth towards the town; no two stand alike.
      const long = w * (1.15 + unit(seed, i + 150) * 0.35);
      const way = -a + (unit(seed, i + 160) - 0.5) * 0.7;
      parts.push(part(gable(long, w * 0.98, w * 0.66), canvas, [px, y, pz], way));
      const [fx, fz] = [Math.cos(way), -Math.sin(way)];
      parts.push(
        part(
          gable(long * 0.02, w * 0.5, w * 0.5),
          DARK_WOOD,
          [px - fx * long * 0.5, y, pz - fz * long * 0.5],
          way,
        ),
      );
      parts.push(
        limb(
          [px - fx * long * 0.56, y + w * 0.655, pz - fz * long * 0.56],
          [px + fx * long * 0.56, y + w * 0.655, pz + fz * long * 0.56],
          0.0011 * K,
          0.0011 * K,
          DARK_WOOD,
          4,
        ),
      );
    }
  }
  // Campfires between the tents, with smoke.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + unit(seed, i + 200) * 0.6;
    const d = ring + 0.065;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!land(px, pz)) continue;
    const y = groundAt(field, px, pz);
    fires.push([px - x, pz - z, a]);
    parts.push(part(cyl(0.012 * K, 0.014 * K, 0.002 * K, 7), ASH, [px, y, pz]));
    parts.push(part(cone(0.006 * K, 0.012 * K, 5), FIRE, [px, y + 0.002 * K, pz]));
    // (Smoke puffs start 0.1 above their source and spread over a town-sized area: kept small.)
    smoke.push({ x: px, y: y - 0.08, z: pz, count: 1, seed: seed + i });
  }
  // The works built so far, facing the walls (Phase 18e).
  const ready = (engines ? WORKS_AT : PLAIN_WORKS_AT)[siegeStage(works)]!;
  ready.forEach((w, i) => {
    const a = (i / ready.length) * Math.PI * 2 + unit(seed, i + 300) * 0.5;
    const d = radius * 1.12 + (w === 'timber' ? 0.1 : 0.03);
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!land(px, pz)) return;
    sites.push([px - x, pz - z, a]);
    const s = K * 0.62;
    const made =
      w === 'timber'
        ? timber(s)
        : w === 'ladders'
          ? ladders(s)
          : w === 'mantlet'
            ? mantlet(s * 1.2)
            : w === 'ram'
              ? ram(s)
              : w === 'tower'
                ? tower(s * 0.72, pennant)
                : trebuchet(s * 1.15);
    parts.push(...facing(made, [px, groundAt(field, px, pz), pz], a + Math.PI));
  });
  // Sharpened stakes between the camp and the open country.
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    if (unit(seed, i + 400) < 0.35) continue;
    const d = ring + 0.27;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!land(px, pz)) continue;
    const y = groundAt(field, px, pz);
    for (const k of [-1, 0, 1]) {
      const sx = px - Math.sin(a) * k * 0.022;
      const sz = pz + Math.cos(a) * k * 0.022;
      parts.push(
        limb(
          [sx, y - 0.01, sz],
          [sx + Math.cos(a) * 0.022, y + 0.042, sz + Math.sin(a) * 0.022],
          0.0034,
          0.0008,
          DARK_WOOD,
          4,
        ),
      );
    }
  }
  const g = new THREE.Group();
  if (parts.length) {
    const mesh = new THREE.Mesh(mergeParts(parts), MAT);
    mesh.renderOrder = PEOPLE_ORDER - 0.1;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  const plumes = buildSmoke(smoke);
  if (plumes) g.add(plumes);
  g.userData['spots'] = { fires, sites } satisfies CampSpots;
  return g;
}

// ---- the people of the camp (January 2027) ----

/** A place in the camp, from the middle of the town, and the way out from it (radians). */
type Spot = readonly [x: number, z: number, out: number];
export interface CampSpots {
  fires: readonly Spot[];
  sites: readonly Spot[];
}
/** How large they are beside an army's men close by (`unitScale` in armyField.ts is 2 there). */
export const CREW_SCALE = 1.7;
/** Camera distance beyond which they are not drawn. */
export const CREW_DIST = 30;

const axe = (m: Parameters<NonNullable<Parameters<typeof personModel>[4]>>[0]): void =>
  inHand(m, 'right', () => {
    m.bar([0, -18, 0], [0, 44, 0], 1.5, 1.4, paint(WOOD, 'wood'), 5);
    m.block([-3, 36, -1.4], [13, 46, 1.4], paint(IRON, 'iron'));
  });
/** The same work with a blade of ground stone. */
const stoneAxe: typeof axe = (m) =>
  inHand(m, 'right', () => {
    m.bar([0, -18, 0], [0, 44, 0], 1.5, 1.8, paint(WOOD, 'wood'), 5);
    m.blob([5, 39, 0], [7, 3.4, 2.2], paint([104, 110, 104], 'plain'), 6, 4);
  });
/**
 * The besiegers' people about the camp: some sit or stand round the fires, some work at the engines.
 * They wear what the levies of `group` wear. To be drawn by the crowd in an object at the town's
 * middle, of the size `CREW_SCALE`.
 */
export function campCrew(
  spots: CampSpots,
  group: string,
  culture: string | undefined,
  year: number,
  color: string,
  seed: number,
): Soldier[] {
  const c = new THREE.Color(color).convertLinearToSRGB();
  const realm: RGB = [c.r * 255, c.g * 255, c.b * 255];
  const dress = dressOf(group, culture);
  const period = periodOf(dress, year);
  const cast: Cast = { kind: 'infantry', group, culture, period, look: 'levy', weapon: 'tool' };
  const model = (stance: Stance): Model =>
    personModel(
      ['camp', group, dress === dressOf(group) ? '' : culture, period, stance].join('|'),
      group,
      () => ({ ...dress.periods[period]!.levy }),
      stance,
      stance === 'toil' ? (NO_ENGINES.has(group) ? stoneAxe : axe) : undefined,
    );
  const out: Soldier[] = [];
  const add = (x: number, z: number, turn: number, stance: Stance): void => {
    const i = out.length;
    const r = (k: number) => unit(seed + i * 131, 700 + k);
    out.push({
      model: model(stance),
      x: x / CREW_SCALE,
      z: z / CREW_SCALE,
      turn: turn + (r(0) - 0.5) * 0.3,
      tall: 0.95 + r(1) * 0.1,
      broad: 0.94 + r(2) * 0.13,
      realm,
      ...colouring(cast, r(3), r(4), r(5)),
      lots: [(i * 0.382 + r(6) * 0.2) % 1, (i * 0.618) % 1, r(7), r(8)],
      beat: r(9),
      pace: 0.85 + r(10) * 0.3,
      way: 0,
    });
  };
  // Round each fire two or three, turned to it: most sit.
  spots.fires.forEach(([x, z, a], f) => {
    for (let k = 0; k < 2 + (f % 2); k++) {
      const b = a + 1.9 + k * 1.75 + unit(seed, 600 + f) * 0.5;
      const d = 0.082;
      add(x + Math.cos(b) * d, z + Math.sin(b) * d, Math.PI - b, k === 1 ? 'listen' : 'sit');
    }
  });
  // At every second of the works somebody is busy, on the side away from the walls.
  spots.sites.forEach(([x, z, a], s) => {
    if (s % 2) return;
    const d = 0.13;
    add(x + Math.cos(a + 0.4) * d, z + Math.sin(a + 0.4) * d, Math.PI - a, 'toil');
  });
  return out;
}
