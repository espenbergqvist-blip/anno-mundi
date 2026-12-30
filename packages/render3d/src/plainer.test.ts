/** Speed pass 5: towns for far away, of far fewer faces and yet the same to look at from there. */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { Marker, SettlementLook } from '@anno/render';
import regional from '../../../data/cultures/regional.json';
import { box, cone, cyl, dome, eaveRoof, part, type RGB } from './geometry.ts';
import type { HeightField } from './heights.ts';
import { LANDMARKS } from './landmarks.ts';
import { MONUMENT_MODELS } from './monuments/index.ts';
import { plainer } from './plainer.ts';
import { townShape, type TownShape } from './settlements.ts';

const W = 80;
const land = (height: (x: number, z: number) => number): HeightField => {
  const y = new Float32Array(W * W);
  for (let r = 0; r < W; r++) for (let c = 0; c < W; c++) y[r * W + c] = height(c / 2, r / 2);
  return { w: W, h: W, per: 2, y };
};
const slope = land((x, z) => 0.2 + x * 0.02 + Math.sin(z) * 0.05);

const marker = (id: string, look: Partial<SettlementLook> = {}): Marker => ({
  id,
  col: 20,
  row: 20,
  label: 'Test',
  color: '#aa3344',
  major: true,
  look: {
    group: 'latin_west',
    culture: 'frankish',
    tier: 4,
    castle: false,
    walls: 2,
    port: false,
    capital: false,
    greatCity: false,
    religion: 'latin_christianity',
    ...look,
  },
});

// ---- a town as it is seen from the distance where the plain ones begin ----

/** One point of the screen there, in town units, and the camera's angle. */
const POINT = 0.0142;
const [DOWN, ALONG] = [Math.sin(1.13), Math.cos(1.13)];
const SUN = new THREE.Vector3(-0.55, 0.62, 0.48).normalize();
const GRASS = [0.14, 0.2, 0.045];
/** Each point of the picture is the middle of so many samples across and down. */
const FINE = 3;
/** Faces no farther apart than this lie in one plane for the graphics chip. */
const LEVEL = 2e-5;

/** A small picture of the town, its colours as on the screen. */
function picture(s: TownShape, half: number, turned: number): Float32Array {
  const n = Math.ceil((2 * half) / POINT) * FINE;
  const near = new Float32Array(n * n).fill(-Infinity);
  const samples = new Float32Array(n * n * 3).map((_, i) => GRASS[i % 3]!);
  const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
  const q = new Float64Array(9);
  for (let i = 0; i < s.coarse * 3; i += 9) {
    for (let j = 0; j < 9; j += 3) {
      const [x, y, z] = [s.position[i + j]!, s.position[i + j + 1]!, s.position[i + j + 2]!];
      const far = x * sin + z * cos;
      q[j] = ((x * cos - z * sin + half) * FINE) / POINT;
      q[j + 1] = ((far * DOWN - y * ALONG + half) * FINE) / POINT;
      q[j + 2] = y * DOWN + far * ALONG;
    }
    const area = (q[3]! - q[0]!) * (q[7]! - q[1]!) - (q[6]! - q[0]!) * (q[4]! - q[1]!);
    if (area >= 0) continue; // (It is turned away.)
    const light =
      0.4 +
      Math.max(
        0,
        (s.normal[i]! * cos - s.normal[i + 2]! * sin) * SUN.x +
          s.normal[i + 1]! * SUN.y +
          (s.normal[i]! * sin + s.normal[i + 2]! * cos) * SUN.z,
      );
    const from = (k: number) => Math.max(0, Math.ceil(Math.min(q[k]!, q[k + 3]!, q[k + 6]!) - 0.5));
    const to = (k: number) => Math.min(n, Math.max(q[k]!, q[k + 3]!, q[k + 6]!) + 0.5);
    for (let r = from(1); r < to(1); r++)
      for (let c = from(0); c < to(0); c++) {
        const [px, py] = [c + 0.5, r + 0.5];
        const u = ((q[3]! - px) * (q[7]! - py) - (q[6]! - px) * (q[4]! - py)) / area;
        const v = ((q[6]! - px) * (q[1]! - py) - (q[0]! - px) * (q[7]! - py)) / area;
        const w = 1 - u - v;
        const at = r * n + c;
        const depth = u * q[2]! + v * q[5]! + w * q[8]!;
        if (u < 0 || v < 0 || w < 0 || depth < near[at]! - LEVEL) continue;
        // (Of two faces in one plane the graphics chip shows now the one, now the other: here half
        // of each.)
        const share = depth > near[at]! + LEVEL ? 1 : 0.5;
        near[at] = Math.max(near[at]!, depth);
        for (let k = 0; k < 3; k++) {
          const c = u * s.color[i + k]! + v * s.color[i + 3 + k]! + w * s.color[i + 6 + k]!;
          samples[at * 3 + k] = samples[at * 3 + k]! * (1 - share) + light * c * share;
        }
      }
  }
  const points = new Float32Array((n / FINE) ** 2 * 3);
  for (let i = 0; i < n * n; i++) {
    const [r, c] = [Math.floor(i / n / FINE), Math.floor((i % n) / FINE)];
    for (let k = 0; k < 3; k++)
      points[(r * (n / FINE) + c) * 3 + k]! += samples[i * 3 + k]! / FINE ** 2;
  }
  return points.map((x) => 255 * Math.min(1, x) ** (1 / 2.2));
}

/** How two pictures of a town differ: the share of its points that do so clearly, and on the whole. */
function difference(a: Float32Array, b: Float32Array): { clearly: number; whole: number } {
  let [points, clearly] = [0, 0];
  const whole = [0, 0, 0];
  for (let i = 0; i < a.length; i += 3) {
    const by = [0, 1, 2].map((k) => b[i + k]! - a[i + k]!);
    const bare = GRASS.every((x, k) => Math.abs(a[i + k]! - 255 * x ** (1 / 2.2)) < 0.5);
    if (bare && by.every((x) => x === 0)) continue;
    points++;
    if (by.some((x) => Math.abs(x) > 16)) clearly++;
    by.forEach((x, k) => (whole[k]! += x));
  }
  return { clearly: clearly / points, whole: Math.max(...whole.map(Math.abs)) / points };
}

describe('towns seen from far away', () => {
  it('look the same as whole ones, of about half the faces', () => {
    let [all, few, i, clearly] = [0, 0, 0, 0];
    const look = (id: string, x: Partial<SettlementLook>) => {
      const m = marker(id, x);
      const whole = townShape(m, slope, 20.5, 20.5, {});
      const plain = townShape(m, slope, 20.5, 20.5, { far: true });
      const why = `${id} ${JSON.stringify(x)}`;
      // (Nothing in it is set apart for near by.)
      expect(plain.coarse, why).toBe(plain.wave.length);
      expect(plain.years).toEqual(whole.years);
      expect(plain.wonder).toEqual(whole.wonder);
      const half = whole.ball[3] * 1.05;
      const d = difference(picture(whole, half, ++i), picture(plain, half, i));
      // (Of the points that a town covers. The most in a camp of yurts, which covers very few.)
      expect(d.clearly, why).toBeLessThan(0.06);
      expect(d.whole, why).toBeLessThan(1.6);
      clearly += d.clearly;
      all += whole.coarse;
      few += plain.coarse;
    };
    // (Every style of houses, by turns as a small and as a great town.)
    (regional as unknown as { id: string; group: string }[]).forEach(({ id, group }, k) => {
      const tier = k % 2 ? 5 : 2;
      look('some_town', { culture: id, group, tier, walls: tier - 1, port: tier === 5 });
    });
    for (const id of Object.keys(LANDMARKS).filter((_, k) => k % 15 === 0)) look(id, {});
    for (const id of Object.keys(MONUMENT_MODELS).filter((_, k) => k % 10 === 0))
      look('some_town', { monument: { id, stage: 3 } });
    expect(i).toBeGreaterThan(60);
    expect(clearly / i).toBeLessThan(0.0125);
    expect(few / all).toBeLessThan(0.58);
  }, 240_000);

  it('are as plain on Low graphics, after a sack and while something is built', () => {
    for (const [x, low] of [
      [{}, true],
      [{ sackedYearsAgo: 1 }, false],
      [{ constructing: true, castle: true }, false],
    ] as const) {
      const at = (far: boolean) => townShape(marker('t', x), slope, 20.5, 20.5, { far, low });
      expect(at(true).coarse).toBeLessThan(at(false).coarse * 0.7);
    }
  });
});

describe('finished pieces for far away', () => {
  const pieces = (parts: THREE.BufferGeometry[]) => plainer(parts, () => 0);
  const RED: RGB = [200, 60, 50];
  const size = (g: THREE.BufferGeometry) => {
    g.computeBoundingBox();
    return g.boundingBox!.getSize(new THREE.Vector3()).toArray();
  };
  const faces = (g: THREE.BufferGeometry | null) => (g ? g.getAttribute('position').count / 3 : 0);
  /** How large the faces turned up (1) or down (-1) are together, as seen from above. */
  const above = (g: THREE.BufferGeometry, side: 1 | -1 = 1) => {
    const p = g.getAttribute('position');
    let sum = 0;
    const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i);
      b.fromBufferAttribute(p, i + 1).sub(a);
      c.fromBufferAttribute(p, i + 2).sub(a);
      sum += Math.max(0, (side * b.cross(c).y) / 2);
    }
    return sum;
  };

  it('keep a box where it is, without the side that is never seen', () => {
    const b = part(box(0.05, 0.03, 0.02), RED, [0.1, 0, 0.2]);
    const p = pieces([b])!;
    expect(faces(p)).toBe(10);
    expect(size(p)).toEqual(size(b));
    // A slab is only its top, at the same height.
    const slab = pieces([part(box(0.05, 0.0015, 0.04), RED)])!;
    expect(faces(slab)).toBe(2);
    expect([...slab.getAttribute('position').array].filter((_, i) => i % 3 === 1)).toEqual(
      Array.from({ length: 6 }, () => Math.fround(0.0015)),
    );
  });

  it('leave out what cannot be seen, and what found no place', () => {
    const lost = part(box(0.05, 0.05, 0.05), RED, [NaN, 0, 0]);
    expect(pieces([part(box(0.006, 0.006, 0.006), RED), lost])).toBeNull();
    expect(faces(pieces([lost, part(box(0.02, 0.02, 0.02), RED)]))).toBe(10);
  });

  it('keep the underside of a roof in the air, which throws its shadow', () => {
    const roof = (y: number, w = 0.07) => part(eaveRoof(w, 0.05, 0.016), RED, [0, y, 0]);
    expect(above(pieces([roof(0.03)])!, -1)).toBeGreaterThan(above(roof(0.03), -1) * 0.95);
    // On the ground, or too small for a shadow that could be seen, it is left out.
    expect(above(pieces([roof(0)])!, -1)).toBeLessThan(1e-9);
    expect(above(pieces([roof(0.03, 0.002)])!, -1)).toBeLessThan(1e-9);
  });

  it('are round of fewer faces, as high and as large as before', () => {
    for (const g of [
      part(dome(0.015), RED, [0.1, 0.02, 0]),
      part(cyl(0.01, 0.012, 0.05, 12), RED),
      part(cone(0.02, 0.03, 16), RED),
      part(cyl(0.0028, 0.0028, 0.06, 8), RED),
      part(new THREE.IcosahedronGeometry(0.008, 1), RED, [0, 0.01, 0]),
    ]) {
      const p = pieces([g])!;
      expect(faces(p)).toBeLessThan(faces(g) * 0.7);
      expect(above(p) / above(g)).toBeGreaterThan(0.9);
      expect(above(p) / above(g)).toBeLessThan(1.1);
      const [a, b] = [size(p), size(g)];
      for (const k of [0, 2]) expect(Math.abs(a[k]! - b[k]!)).toBeLessThan(0.004);
      expect(p.boundingBox!.max.y).toBeCloseTo(g.boundingBox!.max.y, 5);
    }
  });
});
