import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { historyShows, LANDMARKS, landmarksOf } from './landmarks.ts';
import { drawSacred } from './sacredKits.ts';
import { SACRED_PLACES } from './sacredPlaces.ts';
import { TownPlan, type Family } from './townPlan.ts';

/**
 * The iconic religious building of every town that has one (display only). That the data itself
 * holds together is checked with the rest of /data (tools/lib/sacredPlaces.ts).
 */
describe('the iconic religious buildings', { timeout: 60_000 }, () => {
  it('can all be drawn', () => {
    for (const p of SACRED_PLACES)
      if (p.building && p.building[0] !== '@')
        expect(drawSacred(p.building).length, `${p.town} ${p.building}`).toBeGreaterThan(0);
  });

  it('come with the first part in use of a church that took long to build', () => {
    for (const [id, year] of [
      ['bourges', 1214],
      ['amiens', 1236],
      ['lyon', 1245],
      ['reims', 1241],
    ] as const) {
      const heart = (y: number) =>
        landmarksOf(id, y, 'latin_christianity').some((l) => l.at === 'centre');
      expect([heart(year - 1), heart(year)], id).toEqual([false, true]);
    }
  });

  it('Florence has one baptistery: its own until the model of the cathedral brings it', () => {
    const inside = (year: number, shown?: string) =>
      landmarksOf('florence', year, 'latin_christianity', shown).filter((l) => l.at === 'inside');
    expect(inside(1420)).toHaveLength(1);
    expect(inside(1420, 'florence_dome')).toHaveLength(0);
    expect(inside(1450, 'florence_dome')).toHaveLength(0);
  });

  it('a stair climbs its hill to the level top', () => {
    const parts = drawSacred('ch L11 #stone +hill2.2 +stair');
    const hill = parts.find((g) => g.userData['hill'])!;
    hill.computeBoundingBox();
    const steps = parts.slice(parts.indexOf(hill) + 1).map((g) => {
      g.computeBoundingBox();
      return g.boundingBox as THREE.Box3;
    });
    expect(steps.length).toBeGreaterThan(5);
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.max.y).toBeLessThan(steps[i - 1]!.max.y);
      expect(steps[i]!.min.z).toBeGreaterThan(steps[i - 1]!.min.z);
    }
    expect(steps[0]!.max.y).toBeGreaterThan(hill.boundingBox!.max.y * 0.85);
    expect(steps.at(-1)!.max.y).toBeLessThan(0.005);
  });

  it('never show a wonder of the game beside the building that it is', () => {
    for (const [id, list] of Object.entries(LANDMARKS))
      for (const l of list) {
        if (!l.wonder) continue;
        const religion = l.faiths?.[0] ?? 'none';
        for (const year of [1000, l.from ?? 1000, 1500]) {
          for (const stage of [1, 2, 3] as const) {
            const look = { religion, monument: { id: l.wonder, stage } };
            const shown = historyShows(id, year, look);
            const all = landmarksOf(id, year, religion, shown?.id);
            const its = all.filter((x) => x.wonder === l.wonder && x.at === 'centre').length;
            const name = `${id} ${l.wonder} ${year} ${stage}`;
            expect(its, name).toBeLessThanOrEqual(1);
            if (shown)
              expect(
                all.some((x) => x.wonder === l.wonder || x.before === l.wonder),
                name,
              ).toBe(false);
          }
        }
      }
  });

  it('find a place on their own side of any town, clear of what stands there', () => {
    const R = [0.2, 0.26, 0.32, 0.38, 0.44, 0.5];
    for (const family of ['radial', 'street', 'grid', 'yards', 'camp'] as Family[])
      for (let tier = 1; tier <= 6; tier++)
        for (const outside of [false, true])
          for (let k = 0; k < 8; k++) {
            let seed = tier * 97 + k;
            const plan = new TownPlan({
              family,
              R: R[tier - 1]!,
              tier,
              walled: k % 2 === 0,
              r: () => (seed = (seed * 16807) % 2147483647) / 2147483647,
              // Water on one side.
              dry: (x) => x < 0.24,
              roads: [0.4, 2.1, 4],
              core: 0.09,
            });
            const dir = (k / 8) * Math.PI * 2;
            for (const rad of [0.08, 0.06]) {
              const before = [...plan.taken];
              const p = plan.towards(outside, Math.min(rad, R[tier - 1]! * 0.42), dir);
              const name = `${family} ${tier} ${outside} ${k}`;
              expect(p, name).not.toBeNull();
              const r = plan.taken.at(-1)!.r;
              for (const t of before)
                expect(Math.hypot(p!.x - t.x, p!.z - t.z), name).toBeGreaterThan(r + t.r);
              expect(p!.x, name).toBeLessThan(0.24);
            }
          }
  });
});
