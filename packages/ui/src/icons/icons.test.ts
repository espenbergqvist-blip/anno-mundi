/**
 * Icon completeness (Phase 12a, brief v3 Pillar C item 5): every building chain, unit, resource,
 * technology and trait in /data resolves to a glyph that exists; none of the first four uses the
 * generic fallback, and at most 5% of traits do. The data is read as plain JSON (the UI never
 * imports the simulation).
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { GENERIC_GLYPH, GLYPHS, GLYPH_GROUPS } from './glyphs.ts';
import {
  STAT_GLYPHS,
  STATUS_KEYS,
  WORSHIP_CHAIN_RELIGION,
  iconForAgent,
  iconForBuilding,
  iconForReligion,
  iconForResource,
  iconForStatus,
  iconForTech,
  iconForTrait,
  iconForUnit,
  resolveBuildingIcon,
  resolveTraitIcon,
  type TraitLike,
} from './iconFor.ts';

const DATA = join(import.meta.dirname, '../../../../data');
const json = <T>(rel: string): T => JSON.parse(readFileSync(join(DATA, rel), 'utf8')) as T;
const dir = <T>(rel: string): T[] =>
  readdirSync(join(DATA, rel))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .flatMap((f) => json<T[]>(`${rel}/${f}`));

interface Building {
  id: string;
  category: string;
  requiresReligion: string | null;
}
interface Unit {
  id: string;
  name: string;
  tags: string[];
}

const buildings = dir<Building>('buildings');
const units = dir<Unit>('units');
const resources = json<{ id: string }[]>('resources.json');
const techs = json<{ id: string }[]>('technologies/technologies.json');
const traits = dir<TraitLike>('traits');
const religions = json<{ id: string; placeOfWorshipChain: string | null }[]>(
  'religions/religions.json',
);
const agents = json<{ kind: string }[]>('agents/agents.json');

const exists = (g: string) => GLYPHS[g] !== undefined;

describe('glyphs', () => {
  it('are well-formed markup in a 24-unit square', () => {
    for (const [id, body] of Object.entries(GLYPHS)) {
      expect(body.length, id).toBeGreaterThan(20);
      expect(body, id).not.toMatch(/NaN|undefined|Infinity/);
      expect(body, id).toMatch(/^<(path|g)[\s>]/);
      // only the theme colours: no fixed colours inside a glyph
      expect(body, id).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(/i);
    }
  });

  it('are all listed in a group exactly once', () => {
    const listed = GLYPH_GROUPS.flatMap(([, ids]) => ids);
    expect(new Set(listed).size).toBe(listed.length);
    expect([...listed].sort()).toEqual(Object.keys(GLYPHS).sort());
  });
});

describe('every entity has a fitting icon', () => {
  it('buildings: each chain resolves by its own id or its faith, never generic', () => {
    expect(buildings.length).toBeGreaterThan(100);
    for (const b of buildings) {
      const r = resolveBuildingIcon(b);
      expect(exists(r.glyph), b.id).toBe(true);
      expect(['chain', 'religion'], `${b.id} fell back to ${r.via}`).toContain(r.via);
      // BuildingIcon only knows the chain id: it must reach the same glyph.
      expect(iconForBuilding({ id: b.id, category: b.category }), b.id).toBe(r.glyph);
    }
  });

  it('places of worship: each faith with a chain has its own architecture', () => {
    const seen = new Map<string, string>();
    for (const r of religions) {
      if (!r.placeOfWorshipChain) continue;
      expect(WORSHIP_CHAIN_RELIGION[r.placeOfWorshipChain], r.id).toBe(r.id);
      const g = iconForReligion(r.id);
      expect(g.startsWith('wor_'), r.id).toBe(true);
      expect(seen.get(g), `${r.id} shares ${g}`).toBeUndefined();
      seen.set(g, r.id);
    }
  });

  it('the core chains each have their own icon', () => {
    const core = buildings.filter((b) => b.category !== 'unique' && b.category !== 'religion');
    const glyphs = core.map((b) => iconForBuilding(b));
    expect(new Set(glyphs).size).toBe(core.length);
  });

  it('units: every unit resolves to a troop or ship icon, never generic', () => {
    expect(units.length).toBeGreaterThan(300);
    for (const u of units) {
      const g = iconForUnit(u);
      expect(exists(g), u.id).toBe(true);
      expect(g, u.id).not.toBe(GENERIC_GLYPH);
      expect(g.startsWith('unit_'), u.id).toBe(true);
      if (u.tags.includes('naval'))
        expect([
          'unit_galley',
          'unit_longship',
          'unit_cog',
          'unit_junk',
          'unit_dhow',
          'unit_canoe',
        ]).toContain(g);
      // tags alone (UnitIcon without a name) also find a glyph
      expect(iconForUnit({ tags: u.tags }), u.id).not.toBe(GENERIC_GLYPH);
    }
  });

  it('units: every unit icon on screen is given the unit name (same icon everywhere)', () => {
    // Owner bug report (Phase 16b): the training row drew Dane-Axe Infantry with a sword, the
    // recruit row with an axe, because the training row left out the name (97 unit types).
    const src = join(import.meta.dirname, '..');
    const files = readdirSync(src, { recursive: true })
      .map(String)
      .filter((f) => /\.tsx$/.test(f) && !f.endsWith('.test.tsx'));
    let seen = 0;
    for (const f of files)
      for (const m of readFileSync(join(src, f), 'utf8').matchAll(/<UnitIcon\b[^>]*\/>/g)) {
        seen++;
        expect(m[0], f).toMatch(/\bname=/);
      }
    expect(seen).toBeGreaterThanOrEqual(6);
  });

  it('units: names pick the specific weapon or ship', () => {
    const by = (id: string) => iconForUnit(units.find((u) => u.id === id)!);
    expect(by('lw_crossbowmen')).toBe('unit_crossbow');
    expect(by('lw_handgunners')).toBe('unit_gun');
    expect(by('ng_dane_axe_infantry')).toBe('unit_axe');
    expect(by('ng_longship')).toBe('unit_longship');
    expect(by('ea_war_junk')).toBe('unit_junk');
    expect(by('pt_dhow')).toBe('unit_dhow');
    expect(by('lw_cog')).toBe('unit_cog');
    expect(by('ng_ram_crew')).toBe('unit_ram');
    expect(by('st_horse_archers')).toBe('unit_horse_archer');
    expect(by('aa_camel_riders')).toBe('unit_camel');
    expect(by('lw_household_knights')).toBe('unit_guard_horse');
  });

  it('resources: each has its own icon', () => {
    const glyphs = resources.map((r) => iconForResource(r.id));
    for (const [i, g] of glyphs.entries()) {
      expect(exists(g), resources[i]!.id).toBe(true);
      expect(g, resources[i]!.id).not.toBe(GENERIC_GLYPH);
    }
    expect(new Set(glyphs).size).toBe(resources.length);
  });

  it('technologies: each has its own icon', () => {
    const glyphs = techs.map((t) => iconForTech(t));
    for (const [i, g] of glyphs.entries()) {
      expect(exists(g), techs[i]!.id).toBe(true);
      expect(g, techs[i]!.id).not.toBe(GENERIC_GLYPH);
    }
    expect(new Set(glyphs).size).toBe(techs.length);
  });

  it('traits and retinue: by theme, at most 5% generic', () => {
    expect(traits.length).toBeGreaterThan(300);
    const generic: string[] = [];
    for (const t of traits) {
      const r = resolveTraitIcon(t);
      expect(exists(r.glyph), t.id).toBe(true);
      expect(iconForTrait(t)).toBe(r.glyph);
      if (r.glyph === GENERIC_GLYPH) generic.push(t.id);
    }
    // Any trait listed here has no fitting theme yet.
    expect(generic).toEqual([]);
    expect(generic.length).toBeLessThanOrEqual(Math.floor(traits.length * 0.05));
  });

  it('traits: themes fit the trait', () => {
    const by = (id: string) => iconForTrait(traits.find((t) => t.id === id)!);
    expect(by('pious')).toBe('stat_faith');
    expect(by('just_judge')).toBe('trait_scales');
    expect(by('fond_of_wine')).toBe('trait_cup');
    expect(by('horse_lord')).toBe('res_horses');
    expect(by('sea_wolf')).toBe('unit_cog');
    expect(by('builder')).toBe('trait_trowel');
    expect(by('li_seasonal_camps')).toBe('bld_yurt');
    expect(by('chinese_upright_magistrate')).toBe('trait_scales');
    expect(by('physician')).toBe('bld_hospital');
  });

  it('agents, statuses and stat glyphs exist', () => {
    for (const a of agents) expect(iconForAgent(a.kind), a.kind).not.toBe(GENERIC_GLYPH);
    for (const key of STATUS_KEYS) expect(exists(iconForStatus(key)), key).toBe(true);
    for (const key of [
      'public order',
      'unrest',
      'plague',
      'famine',
      'siege',
      'blockade',
      'war',
      'peace',
      'alliance',
      'vassal',
      'trade',
      'income',
      'food',
      'population',
      'faith',
      'garrison',
      'movement',
      'attrition',
      'winter',
    ]) {
      expect(iconForStatus(key), key).not.toBe(GENERIC_GLYPH);
    }
    expect(iconForStatus('Public-Order')).toBe('stat_order');
    expect(iconForStatus('no such status')).toBe(GENERIC_GLYPH);
    for (const g of Object.values(STAT_GLYPHS)) expect(exists(g)).toBe(true);
  });
});

describe('glyph markup', () => {
  it('every path starts with a move-to (no markup nested inside a path)', () => {
    const bad: string[] = [];
    for (const id of Object.keys(GLYPHS).sort())
      for (const m of GLYPHS[id]!.matchAll(/ d="([^"]*)"/g))
        if (!/^\s*[Mm]/.test(m[1]!)) bad.push(`${id}: ${m[1]!.slice(0, 30)}`);
    expect(bad).toEqual([]);
  });
});
