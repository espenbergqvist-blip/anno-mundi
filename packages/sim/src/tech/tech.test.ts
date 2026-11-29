import { describe, expect, it } from 'vitest';
import type { Technology } from '../data/schemas.ts';
import { canSailDeep } from '../economy/world.ts';
import { effect } from '../economy/formulas.ts';
import { checkRecruit } from '../economy/eligibility.ts';
import { seedRng } from '../rng.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { diffusionChance, eraOf, refreshTechBonus, startingTechs, yearlyTech } from './tech.ts';

const prov = { status: 'invented' as const, sourceIds: [], note: 'test' };
const tech = (id: string, over: Partial<Technology>): Technology => ({
  id,
  name: id,
  era: 'early',
  holders1000: [],
  origins: [],
  effects: [],
  description: 'A technology for the tests.',
  provenance: prov,
  ...over,
});

function techWorld() {
  const w = testWorld();
  const technologies = Object.fromEntries(
    [
      tech('mill', { holders1000: ['latin_west'], effects: [{ kind: 'farmBp', value: 500 }] }),
      tech('astro', { holders1000: ['arab_andalusi'] }),
      tech('later', { era: 'high', origins: [{ culture: 'latin_west', year: 1100 }] }),
      tech('high2', { era: 'high', origins: [{ culture: 'latin_west', year: 1100 }] }),
      tech('ocean_navigation', { era: 'late', effects: [{ kind: 'deepWater', value: 1 }] }),
    ].map((t) => [t.id, t]),
  );
  return { ...w, technologies };
}

describe('technology and eras (Phase 7, brief §5.13)', () => {
  const world = techWorld();

  it('realms start with what their culture knew in 1000', () => {
    expect(startingTechs(world, 'alpha')).toEqual(['mill']);
    expect(startingTechs(world, 'beta')).toEqual(['astro']);
    const s = testGame(world);
    expect(s.factions['alpha']!.techs).toEqual(['mill']);
  });

  it('technology effects reach every settlement of the owner', () => {
    const s = testGame(world);
    const own = Object.keys(s.settlements).find((id) => s.settlements[id]!.owner === 'alpha')!;
    expect(effect(world, s.settlements[own]!, 'farmBp')).toBeGreaterThanOrEqual(500);
    const bare = refreshTechBonus(world, {
      ...s,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, techs: [] } },
    });
    expect(bare.settlements[own]!.techBonus).toBeUndefined();
  });

  it('inventions appear in their origin culture in their year', () => {
    const s = testGame(world);
    const r = yearlyTech(world, s, 1100, seedRng(1));
    expect(r.state.factions['alpha']!.techs).toContain('later');
    expect(r.events).toContainEqual({
      type: 'TechAcquired',
      faction: 'alpha',
      tech: 'later',
      how: 'invented',
    });
    const early = yearlyTech(world, s, 1050, seedRng(1));
    expect(early.state.factions['alpha']!.techs).not.toContain('later');
  });

  it('diffusion chance adds up base, neighbours, war and learning', () => {
    const s = testGame(world);
    const peace = diffusionChance(world, s, 'beta', 'mill');
    expect(peace.bp).toBeGreaterThanOrEqual(world.tech.baseBp);
    const war = diffusionChance(world, { ...s, wars: ['alpha|beta'] }, 'beta', 'mill');
    expect(war.war).toBe(true);
    expect(war.bp).toBe(peace.bp + world.tech.warBp);
    expect(diffusionChance(world, s, 'beta', 'later').bp).toBe(0); // nobody holds it yet
  });

  it('eras need both the year and the technologies', () => {
    const s = testGame(world);
    expect(eraOf(world, s, 'alpha', 1200)).toBe('early');
    const withHigh = {
      ...s,
      factions: {
        ...s.factions,
        alpha: { ...s.factions['alpha']!, techs: ['high2', 'later', 'mill'] },
      },
    };
    expect(eraOf(world, withHigh, 'alpha', 1200)).toBe('high');
    expect(eraOf(world, withHigh, 'alpha', 1140)).toBe('early');
  });

  it('a unit that needs a technology waits for it; Ocean Navigation grants deep water', () => {
    const s = testGame(world);
    const unitWorld = {
      ...world,
      units: {
        ...world.units,
        lw_gun: { ...world.units['lw_levy']!, id: 'lw_gun', requiresTech: 'later' },
      },
    };
    const st = {
      ...s.settlements['aa']!,
      buildings: { ...s.settlements['aa']!.buildings, barracks: 1 },
    };
    expect(checkRecruit(unitWorld, st, 'lw_gun', 1000, ['mill'])).toMatchObject({ ok: false });
    expect(checkRecruit(unitWorld, st, 'lw_gun', 1000, ['later'])).toMatchObject({ ok: true });
    expect(canSailDeep(world, 'alpha', s)).toBe(false);
    const sailors = {
      ...s,
      factions: { ...s.factions, alpha: { ...s.factions['alpha']!, techs: ['ocean_navigation'] } },
    };
    expect(canSailDeep(world, 'alpha', sailors)).toBe(true);
  });
});
