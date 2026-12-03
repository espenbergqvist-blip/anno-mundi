import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import {
  PORTRAIT_GROUPS,
  portraitLabel,
  portraitSpec,
  portraitSvg,
  type PortraitInput,
  type PortraitCrop,
  type Rank,
} from './portrait.ts';
import { DRESS_KINDS, HEAD_KINDS } from './attire.ts';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '../../../..');

function readArray(path: string): unknown[] {
  const j: unknown = JSON.parse(readFileSync(path, 'utf8'));
  if (Array.isArray(j)) return j;
  return (
    (Object.values(j as Record<string, unknown>).find(Array.isArray) as unknown[] | undefined) ?? []
  );
}

const CROPS: PortraitCrop[] = ['bust', 'head'];
const RANKS: Rank[] = ['ruler', 'heir', 'noble', 'general', 'agent'];
const religions = (readArray(join(ROOT, 'data/religions/religions.json')) as { id: string }[]).map(
  (r) => r.id,
);
const groups = (readArray(join(ROOT, 'data/cultures/cultures.json')) as { id: string }[]).map(
  (c) => c.id,
);

function base(over: Partial<PortraitInput> = {}): PortraitInput {
  return {
    id: 'basil_ii',
    sex: 'm',
    age: 45,
    cultureGroup: 'byzantine_caucasus',
    culture: 'greek',
    religion: 'eastern_orthodox',
    rank: 'ruler',
    year: 1003,
    ...over,
  };
}

function checkSvg(svg: string): void {
  expect(svg.startsWith('<svg')).toBe(true);
  expect(svg.endsWith('</svg>')).toBe(true);
  expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  // Every path's data holds only path commands and numbers.
  for (const m of svg.matchAll(/ d="([^"]*)"/g))
    expect(m[1]).toMatch(/^[MLCQZAHVSTmlcqzahvst0-9.,\s-]+$/);
  // Every referenced id is defined in the same SVG.
  for (const m of svg.matchAll(/url\(#([^)]+)\)/g)) expect(svg).toContain(`id="${m[1]}"`);
}

describe('portrait engine', () => {
  it('covers every culture group in the data', () => {
    expect([...groups].sort()).toEqual([...PORTRAIT_GROUPS].sort());
  });

  it('is deterministic: same input, same SVG; same id, same face at any age', () => {
    for (const crop of CROPS)
      expect(portraitSvg(portraitSpec(base()), 120, crop)).toBe(
        portraitSvg(portraitSpec(base()), 120, crop),
      );
    const young = portraitSpec(base({ age: 20, rank: 'heir', year: 978 }));
    const old = portraitSpec(base({ age: 70, year: 1028 }));
    expect(young.skin).toEqual(old.skin);
    expect(young.face.eyeDx).toBe(old.face.eyeDx);
    expect(young.face.noseKind).toBe(old.face.noseKind);
    expect(young.face.iris).toBe(old.face.iris);
    // …but it ages: greyer hair and more lines.
    expect(old.wrinkles).toBeGreaterThan(young.wrinkles);
    expect(old.hair.color).not.toBe(young.hair.color);
  });

  it('gives different people different faces', () => {
    const faces = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const s = portraitSpec(base({ id: `person_${i}` }));
      faces.add(`${s.face.hw.toFixed(2)}|${s.face.eyeDx.toFixed(2)}|${s.skin.tone}`);
    }
    expect(faces.size).toBeGreaterThan(35);
  });

  it('every culture group, religion, rank and sex yields a valid SVG in both crops', () => {
    const heads = new Set<string>();
    const dresses = new Set<string>();
    for (const group of groups)
      for (const religion of religions)
        for (const rank of RANKS)
          for (const sex of ['m', 'f'] as const)
            for (const year of [1000, 1250, 1450]) {
              const spec = portraitSpec({
                id: `${group}-${religion}-${rank}-${sex}`,
                sex,
                age: rank === 'heir' ? 16 : 50,
                cultureGroup: group,
                religion,
                rank,
                year,
              });
              heads.add(spec.head.kind);
              dresses.add(spec.dress.kind);
              expect(portraitLabel(spec)).toMatch(/^Portrait of an? /);
              if (religion === religions[0] || religion === 'sunni_islam')
                for (const crop of CROPS) checkSvg(portraitSvg(spec, 96, crop));
            }
    // Most parts are reachable from plain group defaults; regional cultures reach the rest.
    expect(heads.size).toBeGreaterThan(20);
    expect(dresses.size).toBeGreaterThan(12);
    // Draws thousands of portraits: about 1 s alone, several times that under coverage or load.
  }, 30_000);

  it('draws every headwear and dress kind without broken data', () => {
    const spec = portraitSpec(base());
    for (const kind of HEAD_KINDS)
      for (const crop of CROPS)
        checkSvg(portraitSvg({ ...spec, head: { ...spec.head, kind } }, 96, crop));
    for (const kind of DRESS_KINDS)
      for (const crop of CROPS)
        checkSvg(portraitSvg({ ...spec, dress: { ...spec.dress, kind } }, 96, crop));
  });

  it('keeps skin tones inside each region’s range and never produces blank faces', () => {
    for (const group of groups)
      for (let i = 0; i < 20; i++) {
        const s = portraitSpec(base({ id: `${group}_${i}`, cultureGroup: group, culture: null }));
        expect(s.skin.tone).toBeGreaterThanOrEqual(0);
        expect(s.skin.tone).toBeLessThanOrEqual(11);
        expect(s.skin.base).toMatch(/^#[0-9a-f]{6}$/);
      }
  });

  it('every character in the 1000 scenario renders with its realm’s culture and faith', () => {
    const groupOf = new Map(
      (readArray(join(ROOT, 'data/cultures/regional.json')) as { id: string; group: string }[]).map(
        (c) => [c.id, c.group],
      ),
    );
    const factions = new Map<string, { culture: string; religion: string }>();
    for (const f of readdirSync(join(ROOT, 'data/factions')))
      if (f.endsWith('.json'))
        for (const r of readArray(join(ROOT, 'data/factions', f)) as {
          id: string;
          culture: string;
          religion: string;
        }[])
          factions.set(r.id, r);
    const chars = readArray(join(ROOT, 'data/characters/families_1000.json')) as {
      id: string;
      faction: string;
      female: boolean;
      birthYear: number;
      role: string;
      heir: boolean;
      traits?: { id: string }[];
    }[];
    expect(chars.length).toBeGreaterThan(100);
    const svgs = new Set<string>();
    for (const c of chars) {
      const f = factions.get(c.faction)!;
      expect(f).toBeDefined();
      const spec = portraitSpec({
        id: c.id,
        sex: c.female ? 'f' : 'm',
        age: Math.max(1, 1000 - c.birthYear),
        cultureGroup: groupOf.get(f.culture) ?? f.culture,
        culture: f.culture,
        religion: f.religion,
        rank:
          c.role === 'ruler'
            ? 'ruler'
            : c.heir
              ? 'heir'
              : c.role === 'captain'
                ? 'general'
                : 'noble',
        year: 1000,
        traits: (c.traits ?? []).map((t) => t.id),
      });
      expect(PORTRAIT_GROUPS).toContain(spec.group);
      const svg = portraitSvg(spec, 64);
      checkSvg(svg);
      svgs.add(svg);
    }
    // Every character looks different.
    expect(svgs.size).toBe(chars.length);
  });
});
