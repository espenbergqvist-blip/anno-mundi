import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { S } from '../surfaces.ts';
import { TownPlan } from '../townPlan.ts';
import { bedded, treesOf, type Ground } from './ground.ts';
import { MONUMENT_MODELS } from './index.ts';

const GRASS = [0.12, 0.2, 0.06] as const;
const lay = (id: string, gy: Ground, sea?: number) => {
  const m = MONUMENT_MODELS[id]!;
  return bedded(m.build(), {
    x: 0.7,
    z: -0.2,
    rot: 0.4,
    size: 1,
    works: m.works,
    gy,
    soil: () => GRASS,
    wet: () => false,
    sea,
    far: false,
  });
};
const surfaces = (parts: THREE.BufferGeometry[]) =>
  parts.map((g) => g.getAttribute('surf').getX(0));
const size = (g: THREE.BufferGeometry) => {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  return [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z] as const;
};

describe('wonders in their landscape', () => {
  it('on level land nothing is raised and the plate of lawn is gone', () => {
    const own = lay('stonehenge', () => 0.03);
    expect(own.ground(0.7, -0.2)).toBeCloseTo(0.03, 6);
    // (The wide thin discs of the model: its lawn, 0.27 across.)
    expect(own.parts.some((g) => size(g)[0] > 0.2 && size(g)[1] < 0.01)).toBe(false);
    expect(surfaces(own.parts)).not.toContain(S.ground);
  });

  it('on a slope it stands level on a bank that runs out into the land', () => {
    const hill: Ground = (x) => (x - 0.7) * 0.15;
    const own = lay('stonehenge', hill);
    const w = MONUMENT_MODELS['stonehenge']!.works;
    const top = own.ground(0.7, -0.2);
    expect(own.ground(0.7 - w.w * 0.7, -0.2)).toBeCloseTo(top, 6);
    // Never below the land, and the land itself again a little further on.
    for (let x = 0.2; x < 1.2; x += 0.01)
      expect(own.ground(x, -0.2)).toBeGreaterThanOrEqual(hill(x, -0.2) - 1e-9);
    expect(own.ground(0.35, -0.2)).toBeCloseTo(hill(0.35, -0.2), 6);
    expect(surfaces(own.parts)).toContain(S.ground);
  });

  it('out at sea the model brings no water and no beach of its own', () => {
    const own = lay('nan_madol', () => -0.05, 0);
    for (const g of own.parts) expect(size(g)[0]).toBeLessThan(0.25);
    expect(own.ground(0.7, -0.2)).toBe(-0.05);
  });

  it('the path leads round it to a gate and never through water', () => {
    let seed = 1;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const dry = (_x: number, z: number) => z < 0.75;
    const plan = new TownPlan({
      family: 'radial',
      R: 0.3,
      tier: 3,
      walled: true,
      r,
      dry,
      core: 0.05,
    });
    const at = { x: 0.65, z: 0, r: 0.15 };
    const path = plan.pathTo(at, [0.65, 0.08], [0.65, 0.16], 0.012)!;
    expect(path.length).toBeGreaterThan(5);
    for (const [x, z] of path) expect(dry(x, z)).toBe(true);
    const [gx, gz] = path[0]!;
    const gate = Math.min(
      ...plan.gates.map((a) =>
        Math.hypot(Math.cos(a) * plan.edge(a) - gx, Math.sin(a) * plan.edge(a) - gz),
      ),
    );
    expect(gate).toBeLessThan(1e-6);
    // It keeps outside the walls.
    for (const [x, z] of path.slice(6))
      expect(Math.hypot(x, z)).toBeGreaterThan(plan.edge(Math.atan2(z, x)));
    expect(path.at(-1)).toEqual([0.65, 0.08]);
  });

  it('trees suit the climate', () => {
    expect(treesOf(25, 0.1, [0.6, 0.45, 0.25]).kinds).toContain('palm');
    expect(treesOf(63, 0.1, GRASS).kinds).toEqual(['conifer']);
    expect(treesOf(50, 0.1, GRASS).kinds).not.toContain('palm');
  });
});
