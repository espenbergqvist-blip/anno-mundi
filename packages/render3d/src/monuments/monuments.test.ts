import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { LANDMARKS, landmarksOf } from '../landmarks.ts';
import { MONUMENT_MODELS, monumentParts, type MonumentLook } from './index.ts';

/** Phase 19 (W10): every monument has a model of its own, sound at every stage of its life. */
const dir = join(import.meta.dirname, '../../../../data/monuments');
const all = readdirSync(dir).flatMap(
  (f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { id: string; settlement: string }[],
);

/** The most triangles one model may have (it is scaled and drawn once per town in sight). */
const MOST = 24_000;

function measure(parts: THREE.BufferGeometry[]) {
  let tris = 0;
  let broken = 0;
  let top = 0;
  let shape = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    tris += p.count / 3;
    const a = p.array;
    for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i]!)) broken++;
    for (let i = 0; i < a.length; i += 3) {
      top = Math.max(top, a[i + 1]!);
      shape = (shape * 31 + Math.round(a[i]! * 1e4) * 7 + Math.round(a[i + 1]! * 1e4)) % 1e9;
    }
  }
  return { tris, broken, top, shape };
}

describe('monument models', () => {
  it('there is one for every monument and none for any other id', () => {
    expect(Object.keys(MONUMENT_MODELS).sort()).toEqual(all.map((m) => m.id).sort());
  });

  it('each is sound at every stage, whole, old and damaged, and no two are alike', () => {
    const shapes = new Set<number>();
    for (const { id, settlement } of all) {
      const def = MONUMENT_MODELS[id];
      if (!def) continue;
      const looks: MonumentLook[] = [
        { id, stage: 1 },
        { id, stage: 2 },
        { id, stage: 3 },
        { id, stage: 3, damaged: true },
        { id, stage: 1, old: true, busy: true },
      ];
      const states = looks.map((l) => measure(monumentParts(l)));
      const [first, , done] = states;
      states.forEach((m, i) => {
        expect(m.broken, `${id} ${JSON.stringify(looks[i])}`).toBe(0);
        expect(m.tris, id).toBeGreaterThan(0);
      });
      expect(done!.tris, id).toBeLessThanOrEqual(MOST);
      expect(done!.top, id).toBeGreaterThan(0.012);
      expect(first!.shape, `${id}: its first stage looks finished`).not.toBe(done!.shape);
      expect(shapes.has(done!.shape), `${id} repeats another model`).toBe(false);
      shapes.add(done!.shape);
      for (const i of def.replaces ?? [])
        expect(LANDMARKS[settlement]?.[i], `${id} replaces ${i}`).toBeDefined();
    }
  }, 300_000);

  it('an unbuilt monument does not rise by itself, and what stood there before stays', () => {
    const its = MONUMENT_MODELS['notre_dame']!.replaces;
    const old = LANDMARKS['paris']![0];
    // In its year the old map raised the cathedral; now only the realm's own work does.
    expect(landmarksOf('paris', 1400, 'catholic', its, true)).toContain(old);
    expect(landmarksOf('paris', 1400, 'catholic', its, true)).not.toContain(LANDMARKS['paris']![1]);
    expect(landmarksOf('paris', 1400, 'catholic', its)).not.toContain(old);
    for (const { id, settlement } of all) {
      const taken = MONUMENT_MODELS[id]?.replaces;
      if (!taken) continue;
      for (const l of landmarksOf(settlement, 1450, 'catholic', taken, true))
        if (taken.includes(LANDMARKS[settlement]!.indexOf(l)))
          expect(l.from === undefined || l.until !== undefined, id).toBe(true);
    }
  });
});
