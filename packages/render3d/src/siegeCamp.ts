/**
 * Siege camps (Phase 14b, display only): around a besieged town, the besiegers' tents with
 * pennants in their realm's colour, two or three siege engines facing the walls, and campfires
 * whose smoke rises with the towns' (same puffs, smoke.ts). Built in world units around the
 * town's centre; placed on land only.
 */
import * as THREE from 'three';
import { box, cloth, cone, cyl, mergeParts, part, swayMaterial, type RGB } from './geometry.ts';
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

/** A trebuchet: frame, beam and counterweight, facing `toward` (radians, the walls). */
function engine(at: [number, number, number], toward: number): THREE.BufferGeometry[] {
  const [x, y, z] = at;
  const out: THREE.BufferGeometry[] = [];
  const s = 0.9 * K;
  const rot = -toward;
  const local = (dx: number, dz: number): [number, number] => [
    x + Math.cos(toward) * dx - Math.sin(toward) * dz,
    z + Math.sin(toward) * dx + Math.cos(toward) * dz,
  ];
  // Two A-frames either side and the base.
  for (const side of [-1, 1]) {
    const [px, pz] = local(0, side * 0.014 * s);
    out.push(part(box(0.05 * s, 0.006 * s, 0.006 * s), WOOD, [px, y, pz], rot));
    out.push(part(box(0.006 * s, 0.05 * s, 0.006 * s), WOOD, [px, y, pz], rot));
  }
  // The throwing beam, raised toward the walls, and its counterweight.
  const [bx, bz] = local(0, 0);
  out.push(
    part(
      box(0.075 * s, 0.004 * s, 0.004 * s),
      DARK_WOOD,
      [bx, y + 0.048 * s, bz],
      rot,
      [1, 1, 1],
      0,
      0.5,
    ),
  );
  const [cx, cz] = local(-0.024 * s, 0);
  out.push(part(box(0.014 * s, 0.014 * s, 0.014 * s), DARK_WOOD, [cx, y + 0.02 * s, cz], rot));
  return out;
}

/**
 * The camp around a town at world `x`, `z` with radius `radius` (world units). `color` is the
 * besiegers' colour; `seed` varies the layout. Positions are absolute (y from the ground).
 */
export function siegeCamp(
  field: HeightField,
  x: number,
  z: number,
  radius: number,
  color: string,
  seed: number,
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
  // Siege engines facing the walls.
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + unit(seed, i + 300) * 1.2;
    const d = radius * 1.12 + 0.02;
    const px = x + Math.cos(a) * d;
    const pz = z + Math.sin(a) * d;
    if (!land(px, pz)) continue;
    parts.push(...engine([px, groundAt(field, px, pz), pz], a + Math.PI));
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
