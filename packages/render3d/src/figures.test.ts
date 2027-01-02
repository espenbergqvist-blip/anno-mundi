import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRESS_YEARS, dressYear, unitLook, WEAPON_UNITS } from '@anno/render';
import { soldiers } from './armies.ts';
import { castModel, DEFAULT_WEAPON, type Cast, type Troop } from './bodies.ts';
import {
  DRESSES,
  dressOf,
  gear,
  HELD,
  outfitOf,
  periodOf,
  type Dress,
  type GearSet,
  type LookName,
} from './dress.ts';
import { Crowd, MIDDLE_TO, NEAR_TO, withShade } from './crowd.ts';
import { CM, DETAILS, type Detail } from './sculpt.ts';
import { NO_ENGINES, PLAIN_WORKS_AT, WORKS_AT } from './siegeCamp.ts';
import {
  B,
  BEASTS,
  bonesAt,
  GAITS,
  gaitFor,
  M,
  MOUNT,
  PACES,
  REST,
  STANCES,
  type GaitName,
} from './skeleton.ts';

const ROOT = join(import.meta.dirname, '../../..');
const json = (p: string) => JSON.parse(readFileSync(join(ROOT, p), 'utf8')) as unknown;
interface Unit {
  id: string;
  tags: string[];
  armour: number;
  group?: string;
}
const UNITS = readdirSync(join(ROOT, 'data/units'))
  .filter((f) => f.endsWith('.json'))
  .flatMap((f) => json(`data/units/${f}`) as Unit[]);
const GROUPS = (json('data/cultures/cultures.json') as { id: string }[]).map((c) => c.id);
const LOOKS: readonly LookName[] = ['levy', 'light', 'line', 'heavy', 'elite'];
const TROOPS = Object.keys(DEFAULT_WEAPON) as Troop[];

/** Every dress there is: of each group, and of each people that dresses otherwise. */
const ALL: [string, Dress, string, string | undefined][] = Object.entries(DRESSES).flatMap(
  ([g, d]) => [
    [g, d, g, undefined] as [string, Dress, string, string | undefined],
    ...Object.keys(d.swaps ?? {}).map((c): [string, Dress, string, string | undefined] => [
      `${g}/${c}`,
      dressOf(g, c),
      g,
      c,
    ]),
  ],
);

describe('what units look like (January 2027)', () => {
  it('the table of weapons names only units there are, each once', () => {
    const ids = Object.values(WEAPON_UNITS).flatMap((l) => l ?? []);
    expect(new Set(ids).size).toBe(ids.length);
    const known = new Set(UNITS.map((u) => u.id));
    expect(ids.filter((id) => !known.has(id))).toEqual([]);
  });
  it('every unit has a rank, armour and a weapon with a way to hold it', () => {
    for (const u of UNITS) expect(HELD[unitLook(u, 'latin_west').weapon], u.id).toBeDefined();
  });
  it('dress changes only in years the game tells the map of', () => {
    for (const [name, d] of ALL) {
      for (const y of d.starts) expect(DRESS_YEARS, name).toContain(y);
      expect(d.periods.length, name).toBe(d.starts.length + 1);
      for (let y = 1000; y <= 1500; y += 7) expect(periodOf(d, dressYear(y))).toBe(periodOf(d, y));
    }
  });
});

describe('dress and gear', () => {
  it('every group has a dress, and every piece named in a dress has been made', () => {
    for (const g of GROUPS) expect(DRESSES[g], g).toBeDefined();
    const need = (kind: keyof GearSet, names: readonly (string | undefined)[], where: string) => {
      for (const n of names) if (n) expect(gear(kind, n), `${where}: ${kind} ${n}`).not.toBeNull();
    };
    for (const w of Object.keys(HELD)) need('weapons', [w], 'common');
    for (const [name, d] of ALL) {
      need('weapons', Object.values(d.weapons ?? {}), name);
      for (const m of Object.values(d.mounts)) need('harness', m.harness, name);
      for (const p of d.periods.keys())
        for (const l of LOOKS)
          for (const riding of [false, true]) {
            const o = outfitOf(d, p, l, riding);
            need('heads', o.heads, name);
            need('beards', o.beards ?? [], name);
            need('pieces', o.over ?? [], name);
            need('shields', [o.shield], name);
            need('harness', o.harness ?? [], name);
            expect(o.heads.length, name).toBeGreaterThan(0);
            expect(o.heads.length, name).toBeLessThanOrEqual(4);
            expect((o.beards ?? []).length, name).toBeLessThanOrEqual(4);
          }
    }
  });

  it('every figure is a sound shape of sensible size, and plainer the further away', () => {
    const most: Record<Detail, number> = { 0: 9000, 1: 5000, 2: 3200, 3: 1500 };
    for (const [name, d, group, culture] of ALL)
      for (const period of d.periods.keys())
        for (const kind of TROOPS)
          for (const look of LOOKS) {
            // (Ranks differ alike whatever they fight with: two kinds show them all.)
            if (look !== 'elite' && kind !== 'spear' && kind !== 'cavalry') continue;
            const cast: Cast = { kind, group, culture, period, look, weapon: DEFAULT_WEAPON[kind] };
            const model = castModel(cast);
            let last = Infinity;
            // (The finest of all would take long: one look of each kind.)
            for (const detail of look === 'elite' ? DETAILS : ([1] as const)) {
              const g = model.make(detail);
              const p = g.getAttribute('position');
              let bad = 0;
              for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i]!)) bad++;
              const where = `${name} ${period} ${kind} ${look} ${detail}`;
              expect(bad, where).toBe(0);
              const n = g.getIndex()!.count / 3;
              expect(n, where).toBeLessThan(last);
              // (A war elephant carries up to four people.)
              expect(n, where).toBeLessThan(most[detail] * (kind === 'elephant' ? 1.4 : 1));
              last = n;
              const box = new THREE.Box3().setFromBufferAttribute(p as THREE.BufferAttribute);
              expect(box.min.y, where).toBeGreaterThan(-25 * CM);
              expect(box.max.y, where).toBeGreaterThan(160 * CM);
              const bones = g.getAttribute('aBone').array;
              for (let i = 0; i < bones.length; i += 4) expect(bones[i]! < MOUNT + 18).toBe(true);
            }
          }
  }, 120_000);

  it('peoples without iron, horses or engines are never shown with any (January 2027)', () => {
    const groups = [...NO_ENGINES].sort();
    expect(groups).toEqual(['americas_oceania', 'andes', 'mesoamerica']);
    const culture = new Map(
      (json('data/cultures/regional.json') as { id: string; group: string }[]).map((c) => [
        c.id,
        c.group,
      ]),
    );
    const metal = new Set(
      Object.keys(HELD).filter(
        (w) => !['sling', 'bolas', 'spearThrower', 'club', 'edgedClub', 'bow'].includes(w),
      ),
    );
    // (Nobody can raise these units, so the map is never told of them.)
    for (const w of ['firePot', 'crossbow', 'handgun', 'fireLance']) metal.delete(w);
    for (const [name, d, group] of ALL)
      if (groups.includes(group))
        for (const w of metal) {
          // Each has a piece of its own by another name than the common one of iron.
          const own = d.weapons?.[w as keyof typeof HELD];
          expect(own, `${name}: ${w}`).toBeDefined();
          expect([...metal], `${name}: ${w}`).not.toContain(own);
        }
    for (const u of UNITS as (Unit & { culture: string })[]) {
      const group = culture.get(u.culture) ?? u.culture;
      if (!groups.includes(group)) continue;
      for (const t of ['cavalry', 'camel', 'elephant', 'siege'])
        expect(u.tags, u.id).not.toContain(t);
      const weapon = unitLook(u, group).weapon;
      expect(['crossbow', 'handgun', 'fireLance', 'firePot', 'sword', 'lance'], u.id).not.toContain(
        weapon,
      );
    }
    // Their siege camps have ladders and screens, and grow with the works as others do.
    expect(PLAIN_WORKS_AT.length).toBe(WORKS_AT.length);
    for (const list of PLAIN_WORKS_AT)
      for (const w of list) expect(['timber', 'ladders', 'mantlet']).toContain(w);
  });

  it('an army has the troops it was given, in their looks, and a bearer at its standard', () => {
    const a = {
      id: 'a',
      col: 1,
      row: 1,
      color: '#a03030',
      units: 4,
      spent: false,
      group: 'latin_west',
      year: 1200,
      kinds: ['spear', 'archer', 'cavalry', 'siege'] as const,
      looks: [
        { rank: 'levy', wear: 'none', weapon: 'spear' },
        { rank: 'regular', wear: 'half', weapon: 'crossbow' },
        { rank: 'elite', wear: 'full', weapon: 'lance' },
        { rank: 'regular', wear: 'none', weapon: 'tool' },
      ] as const,
    };
    const keys = soldiers(a).men.map((m) => m.model.key);
    for (const k of [
      'spear|latin_west||1|levy|spear|',
      'archer|latin_west||1|line|crossbow|',
      'cavalry|latin_west||1|elite|lance|',
    ])
      expect(keys).toContain(k);
    expect(keys.filter((k) => k.endsWith('|b'))).toHaveLength(1);
    expect(soldiers(a).men).toEqual(soldiers(a).men);
  });
});

describe('movement', () => {
  const sole = (m: THREE.Matrix4, p: readonly [number, number, number], side: number) =>
    new THREE.Vector3(p[0], p[1], p[2] * side).applyMatrix4(m);
  const gaits = Object.keys(GAITS) as GaitName[];

  it('a foot that is down goes back exactly as fast as the ground, and one is never below it', () => {
    for (const s of STANCES.filter((x) => !x.startsWith('ride')))
      for (const g of gaits) {
        const { reach, down } = GAITS[g];
        for (let i = 0; i < 32; i++) {
          const t = i / 32;
          const [a, b] = [t, t + 1 / 32].map((x) =>
            sole(bonesAt(s, g, x)[B.footR]!, [REST.ankle[0] + 13, 0, 10], 1),
          );
          if (t + 1 / 32 <= down) {
            expect(Math.abs(a!.y), `${s} ${g} ${i}`).toBeLessThan(0.9);
            expect(Math.abs(a!.x - b!.x - reach / 32), `${s} ${g} ${i}`).toBeLessThan(0.9);
          }
          expect(a!.y).toBeGreaterThan(-2.5);
        }
      }
  });
  it('beasts do the same, each by its own order of legs', () => {
    for (const name of ['horse', 'camel', 'elephant'] as const)
      for (const g of gaits) {
        const b = BEASTS[name];
        const from = b.order[g][0];
        const { reach, down } = PACES[g];
        const steps = Math.floor(down * 32);
        for (let i = 0; i < steps; i++) {
          const [p, q] = [i, i + 1].map((k) =>
            sole(
              bonesAt(name, g, from + k / 32)[M.legs[0]! + 2 - MOUNT]!,
              [b.fore[2][0] + { horse: 5, camel: 6, elephant: 13 }[name], 0, b.fore[2][2]],
              1,
            ),
          );
          expect(Math.abs(p!.x - q!.x - (reach * b.size) / 32), `${name} ${g} ${i}`).toBeLessThan(
            1.6,
          );
        }
      }
  });
  it('movements come back to where they began, without a jump', () => {
    for (const s of STANCES)
      for (const m of ['stand0', 'stand1', 'stand2', ...gaits] as const)
        bonesAt(s, m, 0).forEach((a, k) => {
          const b = bonesAt(s, m, 0.9999)[k]!;
          a.elements.forEach((x, i) =>
            expect(Math.abs(x - b.elements[i]!), `${s} ${m} ${k}`).toBeLessThan(0.8),
          );
        });
  });
  it('the faster, the longer the strides; never more turns a second than legs can go', () => {
    const order = gaits;
    let last = 0;
    for (let v = 50; v < 3000; v += 50) {
      const k = order.indexOf(gaitFor(v, false));
      expect(k).toBeGreaterThanOrEqual(last);
      last = k;
      if (v <= 2430) expect(v / GAITS[order[k]!].reach).toBeLessThanOrEqual(2.75);
    }
  });
});

it('a figure close by carries a simpler one that throws its shadow', () => {
  const cast: Cast = {
    kind: 'cavalry',
    group: 'latin_west',
    look: 'heavy',
    weapon: 'lance',
    period: 1,
  };
  const [near, light] = [castModel(cast).make(0), castModel(cast).make(3)];
  const two = withShade(near, light);
  const index = two.geometry.index!;
  const n = near.getAttribute('position').count;
  expect(two.full).toBe(near.index!.count);
  expect(index.count).toBe(two.full + light.index!.count);
  expect(two.shade * 5).toBeLessThan(two.full);
  // The picture takes only its own corners, the shadow only its own.
  expect(two.geometry.drawRange).toEqual({ start: 0, count: two.full });
  for (let i = 0; i < index.count; i++) expect(index.getX(i) < n).toBe(i < two.full);
  const at = two.geometry.getAttribute('position');
  expect(at.getY(index.getX(two.full))).toBe(
    light.getAttribute('position').getY(light.index!.getX(0)),
  );
});

it('in a great throng people become simpler sooner, and one army keeps its full detail', () => {
  const { men } = soldiers({ id: 'a', col: 0, row: 0, color: [150, 40, 40], units: 20 } as never);
  const one = new THREE.Object3D();
  const crowd = new Crowd();
  const show = (dist: number, armies: number) => {
    crowd.begin({ dist, tx: 0, tz: 0, low: false, ground: () => 0, spare: 1e9 });
    for (let i = 0; i < armies; i++) crowd.army(one, men);
    crowd.end();
    return crowd.level;
  };
  const many = Math.ceil(300 / men.length);
  show(NEAR_TO - 1, 1);
  expect(show(NEAR_TO - 1, 1)).toBe(0);
  show(NEAR_TO - 1, many);
  expect(crowd.more).toBe(true); // (drawn once more, more simply)
  expect(show(NEAR_TO - 1, many)).toBe(1);
  expect(show(MIDDLE_TO - 1, many)).toBe(2);
  expect(show(3, many)).toBe(0); // (close enough for fingers)
  show(NEAR_TO - 1, 1);
  expect(show(NEAR_TO - 1, 1)).toBe(0);
});
