/**
 * A town's mood on the 3D map (Phase 17b-2, N10; display only):
 * - content: strings of bunting from the town centre, lanterns, and a soft warm light;
 * - rioting: fires in the streets with dark smoke rising, and (in mapView3d) a pulsing orange ring.
 * Built in world units around the town's centre, like the siege camps; placed on land only.
 */
import * as THREE from 'three';
import { box, cone, cyl, mergeParts, part, swayMaterial, type RGB } from './geometry.ts';
import { groundAt, heightAt, type HeightField } from './heights.ts';
import { buildSmoke, type SmokeSource } from './smoke.ts';
import type { TownMood } from '@anno/render';

const MAT = swayMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 });
/** Flames and lanterns give their own light: not shaded by the sun. */
const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true });
const BUNTING: RGB[] = [
  [196, 52, 44],
  [232, 186, 64],
  [52, 96, 170],
  [70, 140, 72],
  [236, 230, 214],
];
const POLE: RGB = [92, 66, 42];
const LANTERN: RGB = [255, 206, 120];
const FIRE: RGB = [255, 140, 50];
const FIRE_CORE: RGB = [255, 214, 120];
const ASH: RGB = [48, 42, 38];
/** Drawn larger than life, like the towns and the siege camps. */
const K = 1.5;

function unit(seed: number, i: number): number {
  let h = (seed * 2654435761 + i * 40503) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** The dressing for a town of this mood at (x, z), `radius` its size in world units. */
export function townMood(
  field: HeightField,
  x: number,
  z: number,
  radius: number,
  mood: TownMood,
  seed: number,
): THREE.Group {
  const land = (px: number, pz: number) => heightAt(field, px, pz) > 0;
  const g = new THREE.Group();
  const parts: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const smoke: SmokeSource[] = [];
  if (mood === 'content') {
    // A tall pole in the square, with strings of small flags running down to the edge of town.
    const y0 = groundAt(field, x, z);
    const top = y0 + 0.19 * K;
    parts.push(part(cyl(0.0022 * K, 0.0028 * K, 0.19 * K, 5), POLE, [x, y0, z]));
    const strings = 7;
    for (let s = 0; s < strings; s++) {
      const a = (s / strings) * Math.PI * 2 + unit(seed, s) * 0.5;
      const ex = x + Math.cos(a) * radius * 0.85;
      const ez = z + Math.sin(a) * radius * 0.85;
      if (!land(ex, ez)) continue;
      const ey = groundAt(field, ex, ez) + 0.075 * K;
      const flags = 13;
      for (let f = 1; f <= flags; f++) {
        const k = f / (flags + 1);
        // The string sags a little in the middle.
        const sag = Math.sin(k * Math.PI) * 0.008 * K;
        const px = x + (ex - x) * k;
        const pz = z + (ez - z) * k;
        const py = top + (ey - top) * k - sag;
        parts.push(
          part(
            cone(0.008 * K, 0.017 * K, 3),
            BUNTING[(f + s) % BUNTING.length]!,
            [px, py, pz],
            a,
            [1, 1, 0.4],
            Math.PI,
          ),
        );
      }
      // A post and a lantern where the string ends.
      parts.push(part(cyl(0.0018 * K, 0.002 * K, 0.075 * K, 5), POLE, [ex, ey - 0.075 * K, ez]));
      glow.push(part(box(0.009 * K, 0.011 * K, 0.009 * K), LANTERN, [ex, ey + 0.006 * K, ez]));
    }
    // A soft warm light over the town.
    // (brightest in the square, fading out before the walls)
    const disc = new THREE.CircleGeometry(radius * 1.1, 32);
    const glowC = new Float32Array(disc.getAttribute('position').count * 3);
    glowC.set([1, 1, 1]);
    disc.setAttribute('color', new THREE.BufferAttribute(glowC, 3));
    const light = new THREE.Mesh(
      disc,
      new THREE.MeshBasicMaterial({
        color: 0xffb868,
        vertexColors: true,
        depthTest: false,
        transparent: true,
        opacity: 0.14,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    light.rotation.x = -Math.PI / 2;
    light.position.set(x, y0 + 0.004 * K, z);
    light.renderOrder = 3;
    g.add(light);
  } else {
    // Fires in the streets, each with ash around it and smoke rising.
    const fires = 3 + Math.floor(unit(seed, 1) * 3);
    for (let i = 0; i < fires; i++) {
      const a = unit(seed, i + 10) * Math.PI * 2;
      const d = radius * (0.25 + unit(seed, i + 20) * 0.5);
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (!land(px, pz)) continue;
      const y = groundAt(field, px, pz);
      const big = 1.8 + unit(seed, i + 30) * 0.9;
      parts.push(part(cyl(0.016 * K * big, 0.018 * K * big, 0.002 * K, 8), ASH, [px, y, pz]));
      glow.push(
        part(cone(0.009 * K * big, 0.026 * K * big, 6), FIRE, [px, y + 0.013 * K * big, pz]),
      );
      glow.push(
        part(
          cone(0.005 * K * big, 0.016 * K * big, 5),
          FIRE_CORE,
          [px, y + 0.009 * K * big, pz],
          0.5,
        ),
      );
      smoke.push({ x: px, y: y - 0.06, z: pz, count: 2, seed: seed + i * 7 });
    }
  }
  if (parts.length) {
    const mesh = new THREE.Mesh(mergeParts(parts), MAT);
    mesh.castShadow = true;
    g.add(mesh);
  }
  if (glow.length) g.add(new THREE.Mesh(mergeParts(glow), GLOW));
  const puffs = buildSmoke(smoke);
  if (puffs) g.add(puffs);
  return g;
}
