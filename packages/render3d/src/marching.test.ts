/** Phase 14b: marching armies are ferried where their step crosses a river edge. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import type { Going } from './crowd.ts';
import type { HeightField } from './heights.ts';
import { crossesRiver, eased, Marches } from './marching.ts';

const cols = 6;
const rows = 4;
const flags = new Uint8Array(cols * rows);
const E = 1;
const S = 2;
// A river along the east edge of column 2 (rows 0–3), and the south edge of (4, 1).
for (let r = 0; r < rows; r++) flags[r * cols + 2] = E;
flags[1 * cols + 4] = S;
const map = {
  cols,
  rows,
  flags,
  flagBits: { riverEast: E, riverSouth: S, coastal: 4 },
} as unknown as MapInput;
const T = (c: number, r: number) => r * cols + c;

describe('crossing rivers on the march', () => {
  it('finds a river between two tiles side by side, either way', () => {
    expect(crossesRiver(map, T(2, 1), T(3, 1))).toBe(true);
    expect(crossesRiver(map, T(3, 1), T(2, 1))).toBe(true);
    expect(crossesRiver(map, T(1, 1), T(2, 1))).toBe(false);
  });
  it('finds a river between two tiles one above the other', () => {
    expect(crossesRiver(map, T(4, 1), T(4, 2))).toBe(true);
    expect(crossesRiver(map, T(4, 2), T(4, 1))).toBe(true);
    expect(crossesRiver(map, T(4, 0), T(4, 1))).toBe(false);
  });
  it('a diagonal step crosses when both ways round cross', () => {
    expect(crossesRiver(map, T(2, 1), T(3, 2))).toBe(true);
    expect(crossesRiver(map, T(0, 1), T(1, 2))).toBe(false);
  });
});

describe('how a march gathers way and comes to rest (January 2027)', () => {
  it('goes the whole way, never back and without a jump, whatever it lasts', () => {
    for (const sec of [1, 1.28, 2.56, 4]) {
      let last = 0;
      for (let i = 0; i <= 1000; i++) {
        const { at, speed } = eased(i / 1000, sec);
        expect(at).toBeGreaterThanOrEqual(last);
        expect(at - last).toBeLessThan(0.0016);
        expect(speed).toBeGreaterThanOrEqual(0);
        expect(speed).toBeLessThanOrEqual(1);
        last = at;
      }
      expect(eased(0, sec)).toEqual({ at: 0, speed: 0 });
      expect(last).toBeCloseTo(1, 9);
      expect(eased(1, sec).speed).toBe(0);
    }
  });

  it('a host bends round its corners, turns smoothly and keeps the way it came', () => {
    const wide = 20;
    const field = { w: wide, h: wide, per: 1, y: new Float32Array(wide * wide).fill(0.1) };
    const marches = new Marches(map, field as unknown as HeightField, () => 0);
    const obj = new THREE.Object3D();
    obj.scale.setScalar(2);
    const entry = { x: 2.5, z: 2.5, y: 0.1 };
    const pts = [
      [2.5, 2.5],
      [3.5, 2.5],
      [4.5, 2.5],
      [4.5, 3.5],
      [4.5, 4.5],
    ].map(([x, z]) => ({ x: x!, z: z!, tile: -1 }));
    marches.start('a', obj, entry, pts, false, 10);
    let was = 0;
    let bent = 0;
    for (let t = 10; t < 11.6; t += 1 / 60) {
      marches.update(t, 100);
      expect(Math.abs(obj.rotation.y - was)).toBeLessThan(0.2);
      was = obj.rotation.y;
      const going = obj.userData['going'] as Going | undefined;
      if (!going) continue;
      // Front and rear of the column go different ways in the corner; near the middle all is joined.
      const [front, rear] = [going.way!(0.3), going.way!(-0.3)];
      bent = Math.max(bent, Math.abs(front[2] - rear[2]));
      expect(Math.hypot(...(going.way!(0).slice(0, 2) as [number, number]))).toBeLessThan(0.25);
    }
    expect(bent).toBeGreaterThan(0.5);
    expect(obj.userData['going']).toBeUndefined();
    // South (+z) is a quarter turn to the right.
    expect(obj.rotation.y).toBeCloseTo(-Math.PI / 2, 1);
    expect([entry.x, entry.z]).toEqual([4.5, 4.5]);
  });
});
