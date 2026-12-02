import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
  EMBLEM_GROUP_REGION,
  armsYear,
  emblemSpec,
  emblemSvg,
  isLatinRealm,
  obeysTinctureRule,
  realmTincture,
  type EmblemInput,
} from './emblem.ts';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../../../..');

function readArray(path: string): unknown[] {
  const j: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (Array.isArray(j)) return j;
  return (
    (Object.values(j as Record<string, unknown>).find(Array.isArray) as unknown[] | undefined) ?? []
  );
}

interface Row {
  id: string;
  name: string;
  culture: string;
  religion: string;
  color: string;
}

const groups = new Map<string, string>();
for (const c of readArray(join(ROOT, 'data/cultures/regional.json')) as Array<{
  id: string;
  group: string;
}>) {
  groups.set(c.id, c.group);
}
const factions: Row[] = [];
for (const f of readdirSync(join(ROOT, 'data/factions')).sort()) {
  if (f.endsWith('.json')) factions.push(...(readArray(join(ROOT, 'data/factions', f)) as Row[]));
}

function inputFor(r: Row, year: number): EmblemInput {
  const group = groups.get(r.culture) ?? (EMBLEM_GROUP_REGION[r.culture] ? r.culture : null);
  return {
    id: r.id,
    color: r.color,
    cultureGroup: group,
    region: group ? (EMBLEM_GROUP_REGION[group] ?? null) : null,
    religion: r.religion,
    year,
    culture: r.culture,
  };
}

/** Minimal well-formedness check: balanced tags, one root <svg>. */
function wellFormed(svg: string): boolean {
  const stack: string[] = [];
  const re = /<(\/?)([a-zA-Z][\w-]*)[^>]*?(\/?)>/g;
  let m: RegExpExecArray | null;
  let roots = 0;
  while ((m = re.exec(svg))) {
    const [, close, name, self] = m;
    if (close) {
      if (stack.pop() !== name) return false;
    } else if (!self) {
      if (stack.length === 0) roots++;
      stack.push(name!);
    }
  }
  return stack.length === 0 && roots === 1;
}

const YEARS = [1000, 1200, 1450];

describe('emblem engine', () => {
  it('has faction data to test', () => {
    expect(factions.length).toBeGreaterThan(100);
  });

  it('is deterministic: same input, same picture', () => {
    for (const r of factions) {
      for (const y of YEARS) {
        const a = emblemSvg(emblemSpec(inputFor(r, y)), 48);
        const b = emblemSvg(emblemSpec(inputFor(r, y)), 48);
        expect(a).toBe(b);
      }
    }
  });

  it('gives different realms different emblems', () => {
    const seen = new Set(factions.map((r) => emblemSvg(emblemSpec(inputFor(r, 1200)), 48)));
    expect(seen.size).toBe(factions.length);
  });

  it('gives every faction a valid SVG in 1000, 1200 and 1450', () => {
    for (const r of factions) {
      for (const y of YEARS) {
        const spec = emblemSpec(inputFor(r, y));
        for (const size of [24, 96]) {
          const svg = emblemSvg(spec, size);
          expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'), r.id).toBe(true);
          expect(svg.endsWith('</svg>'), r.id).toBe(true);
          expect(wellFormed(svg), `${r.id} ${y}`).toBe(true);
          expect(svg, r.id).not.toMatch(/NaN|undefined|null|Infinity/);
          expect(spec.label, r.id).not.toMatch(/NaN|undefined|null/);
        }
      }
    }
  });

  it('Latin realms fly banners in 1000 and bear arms by 1200', () => {
    const latin = factions.filter((r) => isLatinRealm(inputFor(r, 1000)));
    expect(latin.length).toBeGreaterThan(30);
    for (const r of latin) {
      const early = emblemSpec(inputFor(r, 1000));
      expect(early.system, r.id).toBe('latin_banner');
      expect(early.shape).not.toBe('shield');
      expect(early.arms).toBeNull();
      const later = emblemSpec(inputFor(r, 1200));
      expect(later.system, r.id).toBe('arms');
      expect(later.shape).toBe('shield');
      expect(later.arms).not.toBeNull();
    }
  });

  it('switches to arms at a per-realm year between 1140 and 1200', () => {
    const years = new Set<number>();
    for (const r of factions) {
      const y = armsYear(r.id);
      expect(y).toBeGreaterThanOrEqual(1140);
      expect(y).toBeLessThanOrEqual(1200);
      years.add(y);
      if (isLatinRealm(inputFor(r, 1000))) {
        expect(emblemSpec(inputFor(r, y - 1)).system).toBe('latin_banner');
        expect(emblemSpec(inputFor(r, y)).system).toBe('arms');
      }
    }
    expect(years.size).toBeGreaterThan(20);
  });

  it('never gives a non-Latin realm a shield', () => {
    for (const r of factions) {
      if (isLatinRealm(inputFor(r, 1000))) continue;
      for (const y of [1000, 1100, 1200, 1300, 1450, 1500]) {
        const spec = emblemSpec(inputFor(r, y));
        expect(spec.shape, `${r.id} ${y}`).not.toBe('shield');
        expect(spec.system).not.toBe('arms');
        expect(spec.arms).toBeNull();
      }
    }
  });

  it('never gives a shield to a non-Latin culture even with Latin religion', () => {
    for (const group of [
      'arab_andalusi',
      'east_asia',
      'sahelian',
      'byzantine_caucasus',
      'steppe',
    ]) {
      const spec = emblemSpec({
        id: `test_${group}`,
        color: '#aa3333',
        cultureGroup: group,
        region: EMBLEM_GROUP_REGION[group] ?? null,
        religion: 'latin_christianity',
        year: 1400,
      });
      expect(spec.shape).not.toBe('shield');
    }
  });

  it('every generated coat of arms obeys the rule of tincture', () => {
    let count = 0;
    const ids = [
      ...factions.map((r) => r.id),
      ...Array.from({ length: 400 }, (_, i) => `synthetic_${i}`),
    ];
    const colours = factions.map((r) => r.color);
    ids.forEach((id, i) => {
      const spec = emblemSpec({
        id,
        color: colours[i % colours.length]!,
        cultureGroup: 'latin_west',
        region: 'latin_europe',
        religion: 'latin_christianity',
        year: 1300,
      });
      expect(spec.arms).not.toBeNull();
      expect(obeysTinctureRule(spec.arms!), `${id}: ${spec.arms!.blazon}`).toBe(true);
      expect(spec.arms!.blazon).not.toMatch(/undefined|NaN/);
      count++;
    });
    expect(count).toBeGreaterThan(500);
  });

  it('the tincture check rejects metal on metal and colour on colour', () => {
    const or = realmTincture('#e3c35a');
    const gules = realmTincture('#b8323a');
    expect(or.kind).toBe('metal');
    expect(gules.kind).toBe('colour');
    const bad = {
      field: gules,
      division: null,
      ordinary: { kind: 'fess' as const, tincture: gules },
      charges: null,
      blazon: '',
    };
    expect(obeysTinctureRule(bad)).toBe(false);
    const bad2 = {
      field: or,
      division: null,
      ordinary: null,
      charges: { kind: 'roundel' as const, count: 3 as const, tincture: or, on: 'field' as const },
      blazon: '',
    };
    expect(obeysTinctureRule(bad2)).toBe(false);
    const good = { ...bad, ordinary: { kind: 'fess' as const, tincture: or } };
    expect(obeysTinctureRule(good)).toBe(true);
  });

  it('uses the tradition-appropriate system per culture', () => {
    const sys = (id: string, y = 1000) => {
      const r = factions.find((f) => f.id === id);
      if (!r) throw new Error(id);
      return emblemSpec(inputFor(r, y)).system;
    };
    expect(sys('japan')).toBe('mon');
    expect(sys('song')).toBe('seal');
    expect(sys('goryeo')).toBe('seal');
    expect(sys('daicoviet')).toBe('seal');
    expect(sys('pechenegs')).toBe('tamgha');
    expect(sys('ilkhanate', 1300)).toBe('tamgha');
    expect(sys('fatimids')).toBe('roundel');
    expect(sys('cordoba')).toBe('roundel');
    expect(sys('byzantium')).toBe('cross_banner');
    expect(sys('chola')).toBe('banner');
    expect(sys('ghana')).toBe('banner');
    expect(sys('tiwanaku')).toBe('banner');
    expect(sys('tonga')).toBe('banner');
    expect(sys('france')).toBe('latin_banner');
    expect(sys('france', 1250)).toBe('arms');
  });

  it('draws no crosses for realms that are not Christian', () => {
    for (const r of factions) {
      const spec = emblemSpec(inputFor(r, 1200));
      if (
        ['latin_christianity', 'eastern_orthodox', 'miaphysite', 'church_of_the_east'].includes(
          r.religion,
        )
      )
        continue;
      expect(spec.motif, r.id).not.toMatch(/cross/);
    }
  });

  it('handles odd input without NaN', () => {
    for (const color of ['#fff', 'not-a-colour', '#000000', '#ABCDEF']) {
      const spec = emblemSpec({
        id: '',
        color,
        cultureGroup: null,
        region: null,
        religion: '',
        year: Number.NaN,
      });
      const svg = emblemSvg(spec, 0);
      expect(svg).not.toMatch(/NaN|undefined|Infinity/);
      expect(wellFormed(svg)).toBe(true);
    }
  });
});
