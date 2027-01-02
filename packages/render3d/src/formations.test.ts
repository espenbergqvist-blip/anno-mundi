import { describe, expect, it } from 'vitest';
import type { Troop } from './bodies.ts';
import { figuresFor, formation, MANNERS, orderOf } from './formations.ts';
import { peopleAt, roomFor, standardScale, unitScale } from './armyField.ts';

const GROUPS = [
  'latin_west',
  'byzantine_caucasus',
  'arab_andalusi',
  'steppe',
  'south_asia',
  'mesoamerica',
];
const mix = (n: number, ...kinds: Troop[]): Troop[] =>
  Array.from({ length: n }, (_, i) => kinds[i % kinds.length]!);
/** Nobody stands nearer to another than this. */
const REACH: Partial<Record<Troop, number>> = {
  cavalry: 0.055,
  horseArcher: 0.055,
  camel: 0.055,
  elephant: 0.095,
  siege: 0.095,
};

describe('how armies stand (January 2027)', () => {
  it('every kind of troop an army has is seen, and none it has not', () => {
    for (const group of GROUPS) {
      const host: Troop[] = [...mix(19, 'spear', 'archer', 'cavalry'), 'siege'];
      expect(new Set(formation({ kinds: host, units: 20, group }).men.map((m) => m.kind))).toEqual(
        new Set(host),
      );
      const all: Troop[] = ['spear', 'infantry', 'archer', 'cavalry', 'camel', 'elephant', 'siege'];
      const at = formation({ kinds: all, units: 7, group }).men;
      expect(new Set(at.map((m) => m.kind))).toEqual(new Set(all));
      for (const m of at) expect(all[m.unit]).toBe(m.kind);
    }
  });

  it('there are never more beasts or engines than the army has', () => {
    const kinds: Troop[] = ['spear', 'elephant'];
    for (let units = 2; units < 20; units++) {
      const at = formation({ kinds, units, group: 'south_asia' }).men;
      expect(at.filter((m) => m.kind === 'elephant')).toHaveLength(1);
    }
  });

  it('a band, a field army and a great host differ in number and in size', () => {
    for (const group of GROUPS) {
      const [band, field, host] = [3, 9, 20].map((n) =>
        formation({ kinds: mix(n, 'spear', 'archer', 'cavalry'), units: n, group }),
      );
      const room = (f: typeof band) => f!.half[0] * f!.half[1];
      expect(field!.men.length).toBeGreaterThan(band!.men.length * 1.5);
      expect(host!.men.length).toBeGreaterThan(field!.men.length * 1.5);
      expect(room(field)).toBeGreaterThan(room(band) * 1.3);
      expect(room(host)).toBeGreaterThan(room(field) * 1.3);
    }
  });

  it('nobody stands in another, nor on the standard', () => {
    for (const group of GROUPS)
      for (let units = 1; units <= 20; units++)
        for (const kinds of [
          mix(units, 'spear'),
          mix(units, 'spear', 'archer', 'cavalry'),
          mix(units, 'horseArcher', 'cavalry'),
          mix(units, 'infantry', 'camel', 'cavalry', 'spear'),
          mix(units, 'spear', 'elephant', 'archer', 'cavalry', 'siege'),
        ]) {
          const f = formation({ kinds, units, group });
          const where = `${group} ${units} ${kinds.slice(0, 5).join(' ')}`;
          f.men.forEach((a, i) => {
            expect(Math.hypot(a.x - f.pole[0], a.z - f.pole[1]), `${where} pole`).toBeGreaterThan(
              0.03,
            );
            expect(Math.abs(a.x), where).toBeLessThanOrEqual(f.half[0]);
            expect(Math.abs(a.z), where).toBeLessThanOrEqual(f.half[1]);
            for (const b of f.men.slice(i + 1)) {
              const need = Math.max(REACH[a.kind] ?? 0.032, REACH[b.kind] ?? 0.032);
              expect(Math.hypot(a.x - b.x, a.z - b.z), where).toBeGreaterThan(need * 0.95);
            }
          });
        }
  });

  it('peoples draw up in ways of their own', () => {
    expect(new Set(GROUPS.map((g) => orderOf(g))).size).toBe(Object.keys(MANNERS).length);
    const kinds = mix(12, 'spear', 'archer', 'cavalry');
    const at = GROUPS.map((group) => JSON.stringify(formation({ kinds, units: 12, group }).men));
    expect(new Set(at).size).toBe(GROUPS.length);
    expect(figuresFor(12)).toBeGreaterThan(figuresFor(5));
  });
});

describe('armies at every zoom', () => {
  it('nothing jumps as the camera goes out, and standards never shrink on the land', () => {
    for (let d = 2.2; d < 330; d *= 1.01) {
      for (const f of [unitScale, standardScale]) {
        expect(f(d * 1.01)).toBeGreaterThanOrEqual(f(d));
        expect(f(d * 1.01) / f(d)).toBeLessThan(1.015);
      }
      expect(Math.abs(peopleAt(d * 1.01) - peopleAt(d))).toBeLessThan(0.05);
    }
    expect(peopleAt(75)).toBe(1);
    expect(peopleAt(330)).toBe(0);
  });
  it('neighbours make room for each other, and never vanish', () => {
    expect(roomFor(3, 2, 0.5)).toBe(1);
    expect(roomFor(1.5, 2, 0.5)).toBe(0.75);
    expect(roomFor(0, 2, 0.5)).toBe(0.5);
  });
});
