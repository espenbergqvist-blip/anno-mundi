import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type * as THREE from 'three';
import { historyShows, LANDMARKS, landmarksOf } from '../landmarks.ts';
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
    for (const { id } of all) {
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
    }
  }, 300_000);

  it('a holy building that is a wonder stands from its own year, and never twice', () => {
    const wonder = 'notre_dame';
    const look = { religion: 'latin_christianity', wonder };
    const seen = (year: number, monument?: MonumentLook) => {
      const shown = historyShows('paris', year, monument ? { ...look, monument } : look);
      const list = landmarksOf('paris', year, look.religion, shown?.id);
      return {
        model: shown?.stage,
        drawn: list.filter((l) => l.wonder === wonder).length,
        old: list.filter((l) => l.before === wonder).length,
      };
    };
    const [begun, done]: MonumentLook[] = [
      { id: wonder, stage: 1 },
      { id: wonder, stage: 3 },
    ];
    // Before its year: the old cathedral, or the works or the wonder as the game has them.
    expect(seen(1100)).toEqual({ model: undefined, drawn: 0, old: 1 });
    expect(seen(1100, begun)).toEqual({ model: 1, drawn: 0, old: 0 });
    expect(seen(1100, done)).toEqual({ model: 3, drawn: 0, old: 0 });
    // Its choir in use, then the finished church: also while the realm works on the wonder.
    for (const m of [undefined, begun]) {
      expect(seen(1200, m)).toEqual({ model: undefined, drawn: 1, old: 0 });
      expect(seen(1300, m)).toEqual({ model: 3, drawn: 0, old: 0 });
    }
    expect(seen(1200, done)).toEqual({ model: 3, drawn: 0, old: 0 });
    // A wonder in ruins is seen in ruins.
    const hurt: MonumentLook = { id: wonder, stage: 3, damaged: true };
    expect(historyShows('paris', 1400, { ...look, monument: hurt })).toBe(hurt);
  });

  it('every wonder told of among the famous buildings is one of that very town', () => {
    const town = new Map(all.map((m) => [m.id, m.settlement]));
    for (const [id, list] of Object.entries(LANDMARKS))
      for (const l of list)
        for (const w of [l.wonder, l.before]) if (w) expect(town.get(w), `${id} ${w}`).toBe(id);
    // What is no holy building stands only where the game raised it.
    for (const id of ['white_tower', 'charles_bridge', 'forbidden_city', 'great_enclosure']) {
      const look = { religion: 'latin_christianity', wonder: id };
      expect(historyShows(town.get(id)!, 1499, look), id).toBeUndefined();
      const m: MonumentLook = { id, stage: 1 };
      expect(historyShows(town.get(id)!, 1499, { ...look, monument: m }), id).toBe(m);
    }
  });
});
