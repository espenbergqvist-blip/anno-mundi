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
import { limb, trebuchet } from './soldiers.ts';
import { groundAt, heightAt, type HeightField } from './heights.ts';
import { buildSmoke, type SmokeSource } from './smoke.ts';

const MAT = swayMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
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
type Work = 'timber' | 'ladders' | 'mantlet' | 'trebuchet' | 'ram' | 'tower';
export const WORKS_AT: readonly (readonly Work[])[] = [
  ['timber', 'timber'],
  ['timber', 'ladders', 'mantlet', 'mantlet'],
  ['ladders', 'mantlet', 'trebuchet', 'mantlet', 'timber'],
  ['ladders', 'trebuchet', 'mantlet', 'ram', 'mantlet', 'trebuchet'],
  ['ladders', 'trebuchet', 'tower', 'mantlet', 'ram', 'trebuchet', 'tower', 'ladders'],
];

/**
 * The camp around a town at world `x`, `z` with radius `radius` (world units). `color` is the
 * besiegers' colour; `seed` varies the layout; `works` is how much of the siege works the walls
 * call for stands ready, in per cent: the camp shows it. Positions are absolute (y from the ground).
 */
export function siegeCamp(
  field: HeightField,
  x: number,
  z: number,
  radius: number,
  color: string,
  seed: number,
  works = 60,
): THREE.Group {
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
    const big = unit(seed, i + 100) < 0.25;
    const w = (big ? 0.05 : 0.034) * K;
    const canvas = CANVAS[i % CANVAS.length]!;
    if (big) {
      // A round pavilion with a pennant.
      parts.push(part(cyl(w * 0.6, w * 0.6, w * 0.45, 8), canvas, [px, y, pz]));
      parts.push(part(cone(w * 0.68, w * 0.5, 8), canvas, [px, y + w * 0.45, pz]));
      parts.push(part(cyl(0.0015 * K, 0.0015 * K, w * 0.6, 4), DARK_WOOD, [px, y + w * 0.9, pz]));
      parts.push(
        cloth(box(0.0015 * K, 0.008 * K, 0.02 * K), pennant, [px, y + w * 1.38, pz + 0.01 * K]),
      );
    } else {
      // A ridge tent, turned along the ring.
      parts.push(part(cone(w * 0.62, w * 0.62, 4), canvas, [px, y, pz], -a + Math.PI / 4));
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
    parts.push(part(cyl(0.012 * K, 0.014 * K, 0.002 * K, 7), ASH, [px, y, pz]));
    parts.push(part(cone(0.006 * K, 0.012 * K, 5), FIRE, [px, y + 0.002 * K, pz]));
    // (Smoke puffs start 0.1 above their source and spread over a town-sized area: kept small.)
    smoke.push({ x: px, y: y - 0.08, z: pz, count: 1, seed: seed + i });
  }
  // The works built so far, facing the walls (Phase 18e).
  const ready = WORKS_AT[siegeStage(works)]!;
  ready.forEach((w, i) => {
    const a = (i / ready.length) * Math.PI * 2 + unit(seed, i + 300) * 0.5;
    const d = radius * 1.12 + (w === 'timber' ? 0.1 : 0.03);
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!land(px, pz)) return;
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
                : trebuchet(0, 0, s * 1.15);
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
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  const fires = buildSmoke(smoke);
  if (fires) g.add(fires);
  return g;
}
