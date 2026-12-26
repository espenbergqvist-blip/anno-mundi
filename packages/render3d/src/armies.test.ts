import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { figuresFor, pennant, ranks } from './armies.ts';
import { siegeStage, WORKS_AT } from './siegeCamp.ts';
import { agentFigure, DRESS, figure, mergeFigures, trebuchet, type Troop } from './soldiers.ts';
import { fishingBoatGeometry, traderGeometry } from './ships.ts';

const ROOT = join(import.meta.dirname, '../../..');
const groups = (
  JSON.parse(readFileSync(join(ROOT, 'data/cultures/cultures.json'), 'utf8')) as { id: string }[]
).map((c) => c.id);
const TROOPS: readonly Troop[] = [
  'spear',
  'infantry',
  'archer',
  'cavalry',
  'horseArcher',
  'camel',
  'elephant',
  'siege',
];

function box(g: THREE.BufferGeometry): THREE.Box3 {
  const at = g.getAttribute('position').array;
  let bad = 0;
  for (let i = 0; i < at.length; i++) if (!Number.isFinite(at[i]!)) bad++;
  expect(bad).toBe(0);
  g.computeBoundingBox();
  return g.boundingBox!;
}

describe('armies on the 3D map (Phase 18e)', () => {
  it('shows more figures for a larger army, never none and never a crowd', () => {
    let last = 0;
    for (let units = 0; units <= 60; units++) {
      const n = figuresFor(units);
      expect(n).toBeGreaterThanOrEqual(Math.max(1, last));
      expect(n).toBeLessThanOrEqual(24);
      last = n;
    }
    expect(figuresFor(20)).toBeGreaterThan(figuresFor(2));
  });

  it('draws the troops the army has, each in a place of its own', () => {
    const kinds: Troop[] = ['spear', 'spear', 'archer', 'cavalry', 'elephant', 'siege'];
    const at = ranks({ kinds, units: 12 });
    for (const f of at) expect(kinds).toContain(f.kind);
    expect(new Set(at.map((f) => f.kind)).size).toBeGreaterThanOrEqual(4);
    expect(new Set(at.map((f) => `${f.x.toFixed(4)},${f.z.toFixed(4)}`)).size).toBe(at.length);
    // The same army always stands the same way; one with no list of troops still shows people.
    expect(ranks({ kinds, units: 12 })).toEqual(at);
    expect(ranks({ units: 3 }).length).toBeGreaterThan(0);
  });

  it('every culture dresses every kind of troop, on its feet and of a sensible height', () => {
    for (const g of groups) {
      expect(DRESS[g], g).toBeDefined();
      for (const k of TROOPS) {
        const b = box(mergeFigures(figure(k, DRESS[g]!, [160, 40, 40], 0, 0, 1)));
        expect(b.min.y, `${g} ${k}`).toBeGreaterThan(-0.02);
        expect(b.max.y, `${g} ${k}`).toBeGreaterThan(0.05);
        expect(b.max.y, `${g} ${k}`).toBeLessThan(0.35);
      }
    }
  });

  it('agents, engines and small boats are sound models', () => {
    for (const k of ['diplomat', 'spy', 'merchant', 'cleric', 'assassin', 'princess', 'other'])
      expect(box(mergeFigures(agentFigure(k, [160, 40, 40]))).max.y, k).toBeGreaterThan(0.05);
    for (const g of [mergeFigures(trebuchet(0, 0, 1)), traderGeometry(), fishingBoatGeometry()])
      expect(box(g).isEmpty()).toBe(false);
  });

  it("a holy war's pennant has a cross for the churches and is plain for other faiths", () => {
    for (const f of ['latin_christianity', 'eastern_orthodox', 'reformed_church'])
      expect(pennant(f, 0.1), f).toHaveLength(3);
    for (const f of ['sunni_islam', 'hinduism', 'buddhism', 'mesoamerican_religion'])
      expect(pennant(f, 0.1), f).toHaveLength(1);
    for (const g of pennant('latin_christianity', 0.1)) box(g);
  });
});

describe('the besiegers’ works (Phase 18e)', () => {
  it('grow in stages as the works in the rules fill, and never shrink', () => {
    let last = 0;
    for (let w = 0; w <= 100; w++) {
      const s = siegeStage(w);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
    expect(siegeStage(0)).toBe(0);
    expect(siegeStage(100)).toBe(WORKS_AT.length - 1);
    expect(siegeStage(99)).toBeLessThan(WORKS_AT.length - 1);
  });

  it('timber first, the great towers only when all is ready', () => {
    expect(new Set(WORKS_AT[0])).toEqual(new Set(['timber']));
    WORKS_AT.forEach((w, i) => expect(w.includes('tower')).toBe(i === WORKS_AT.length - 1));
  });
});
