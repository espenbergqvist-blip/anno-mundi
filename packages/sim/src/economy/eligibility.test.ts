import { describe, expect, it } from 'vitest';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { buildOptions, checkBuild, checkRecruit, unitsOfCulture } from './eligibility.ts';

describe('building eligibility', () => {
  const world = testWorld();
  const game = testGame(world);
  const aa = game.settlements['aa']!;
  const bb = game.settlements['bb']!;

  it('queues the next level with cost and turns scaled by pacing', () => {
    const c = checkBuild(world, aa, 'aa', 'farms', 2);
    expect(c).toMatchObject({ ok: true, level: 1, cost: 300, turns: 2 });
    const withQueued = {
      ...aa,
      buildQueue: [{ chain: 'farms', level: 1, turnsLeft: 2, cost: 300 }],
    };
    expect(checkBuild(world, withQueued, 'aa', 'farms', 2)).toMatchObject({ ok: true, level: 2 });
  });

  it('enforces coast, resources, faith, tier, technology and queue limits', () => {
    expect(checkBuild(world, bb, 'bb', 'ports', 2)).toMatchObject({
      ok: false,
      reason: 'needs a coast',
    });
    expect(checkBuild(world, bb, 'bb', 'mines', 2)).toMatchObject({
      ok: false,
      reason: 'needs a mineral resource',
    });
    expect(checkBuild(world, aa, 'aa', 'mines', 2)).toMatchObject({ ok: true });
    expect(checkBuild(world, aa, 'aa', 'worship_sunni', 2)).toMatchObject({
      ok: false,
      reason: 'that faith is not present',
    });
    expect(checkBuild(world, bb, 'bb', 'markets', 2)).toMatchObject({ ok: true });
    expect(checkBuild(world, { ...bb, tier: 1 }, 'bb', 'markets', 2)).toMatchObject({
      ok: false,
      reason: 'needs tier 2',
    });
    expect(
      checkBuild(world, { ...aa, buildings: { ...aa.buildings, walls: 4 } }, 'aa', 'walls', 2),
    ).toMatchObject({ ok: false });
    const full = {
      ...aa,
      buildQueue: Array.from({ length: 6 }, () => ({
        chain: 'roads',
        level: 1,
        turnsLeft: 1,
        cost: 0,
      })),
    };
    expect(checkBuild(world, full, 'aa', 'farms', 2)).toMatchObject({
      ok: false,
      reason: 'queue full',
    });
    expect(checkBuild(world, aa, 'aa', 'no_such', 2)).toMatchObject({
      ok: false,
      reason: 'unknown building',
    });
  });

  it('a new seat of government needs the population of the tier it unlocks', () => {
    expect(checkBuild(world, aa, 'aa', 'core_government', 2)).toMatchObject({
      ok: false,
      reason: 'needs 6000 population',
    });
    expect(
      checkBuild(world, { ...aa, population: 6500 }, 'aa', 'core_government', 2),
    ).toMatchObject({ ok: true, level: 4 });
    expect(buildOptions(world, aa, 'aa', 2).length).toBe(Object.keys(world.buildings).length);
  });
});

describe('recruitment eligibility', () => {
  const world = testWorld();
  const game = testGame(world);
  const aa = game.settlements['aa']!;

  it('needs the faction roster and the building level', () => {
    expect(checkRecruit(world, aa, 'lw_levy')).toMatchObject({
      ok: false,
      reason: 'needs barracks level 1',
    });
    const withBarracks = { ...aa, buildings: { ...aa.buildings, barracks: 2 } };
    expect(checkRecruit(world, withBarracks, 'lw_spear')).toMatchObject({ ok: true });
    expect(checkRecruit(world, withBarracks, 'aa_levy')).toMatchObject({ ok: false });
    expect(checkRecruit(world, game.settlements['cc']!, 'lw_levy')).toMatchObject({ ok: false });
    expect(unitsOfCulture(world, 'latin_west').map((u) => u.id)).toEqual([
      'lw_knights',
      'lw_levy',
      'lw_spear',
    ]);
  });
});

describe('harbours (owner request, Phase 6b)', () => {
  const world = testWorld();
  const s = testGame(world);
  it('a city away from water never lists harbour buildings; a port city does', () => {
    const inland = Object.keys(world.settlements).find((id) => !world.settlements[id]!.isPort)!;
    const port = Object.keys(world.settlements).find((id) => world.settlements[id]!.isPort)!;
    const chains = (id: string) =>
      buildOptions(world, s.settlements[id]!, id, 2).map((c) => c.chain);
    expect(chains(inland)).not.toContain('ports');
    expect(chains(port)).toContain('ports');
  });
});
