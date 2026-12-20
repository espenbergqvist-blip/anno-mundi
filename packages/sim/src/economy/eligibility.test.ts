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

  it('allows one faith’s place of worship per city (Phase 17a, M10)', () => {
    const dd = game.settlements['dd']!;
    expect(checkBuild(world, dd, 'dd', 'worship_jewish', 2)).toMatchObject({ ok: true });
    const withMosque = { ...dd, buildings: { ...dd.buildings, worship_sunni: 1 } };
    expect(checkBuild(world, withMosque, 'dd', 'worship_jewish', 2)).toMatchObject({
      ok: false,
      reason: 'a place of worship of another faith stands here',
    });
    expect(checkBuild(world, withMosque, 'dd', 'worship_latin', 2)).toMatchObject({ ok: false });
    // The realm's own faith may build where nobody follows it yet (owner request, Dec 2026),
    // but not beside another faith's place of worship.
    const conquered = { ...aa, owner: 'beta' };
    expect(conquered.religion['sunni_islam'] ?? 0).toBe(0);
    expect(checkBuild(world, conquered, 'aa', 'worship_sunni', 2)).toMatchObject({ ok: true });
    expect(checkBuild(world, conquered, 'aa', 'worship_jewish', 2)).toMatchObject({
      ok: false,
      reason: 'that faith is not present',
    });
    const withChurch = { ...conquered, buildings: { ...conquered.buildings, worship_latin: 1 } };
    expect(checkBuild(world, withChurch, 'aa', 'worship_sunni', 2)).toMatchObject({
      ok: false,
      reason: 'a place of worship of another faith stands here',
    });
    // The same faith's temple can still grow.
    expect(checkBuild(world, withMosque, 'dd', 'worship_sunni', 2)).toMatchObject({
      ok: true,
      level: 2,
    });
    // A queued temple counts too.
    const queued = {
      ...dd,
      buildQueue: [{ chain: 'worship_latin', level: 1, turnsLeft: 2, cost: 100 }],
    };
    expect(checkBuild(world, queued, 'dd', 'worship_sunni', 2)).toMatchObject({ ok: false });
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
    // Listed: every building except other cultures' and realms' unique ones (and harbours inland).
    const listed = buildOptions(world, aa, 'aa', 2).map((c) => c.chain);
    expect(listed).toContain('farms');
    for (const c of listed) {
      const b = world.buildings[c]!;
      expect(!b.requiresCulture || b.requiresCulture === 'latin_west').toBe(true);
      expect(!b.requiresFaction || b.requiresFaction === 'alpha').toBe(true);
    }
  });

  it('never lists what a settlement can never build (owner request, Phase 8)', () => {
    expect(world.buildings['mines']).toBeDefined();
    expect(world.buildings['elephant_stables']).toBeDefined();
    const chains = (st: typeof aa, id: string) =>
      buildOptions(world, st, id, 2).map((c) => c.chain);
    expect(chains(aa, 'aa')).toContain('mines'); // aa has iron
    expect(chains(bb, 'bb')).not.toContain('mines'); // bb has no mineral
    // Latin West never fielded war elephants: no elephant pens anywhere it rules.
    expect(chains(aa, 'aa')).not.toContain('elephant_stables');
    expect(chains(aa, 'aa')).toContain('stables');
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
      'lw_ship',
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

describe('realm landmarks (Phase 6b)', () => {
  it('only the owning realm may build a landmark, and only once in the realm', () => {
    const base = testWorld();
    const lm = {
      ...base.buildings['landmark_byzantium']!,
      id: 'landmark_alpha',
      requiresFaction: 'alpha',
    };
    lm.levels = lm.levels.map((l) => ({ ...l, minTier: 1 }));
    const world = { ...base, buildings: { ...base.buildings, landmark_alpha: lm } };
    const s = testGame(world);
    const own = Object.keys(s.settlements).filter((id) => s.settlements[id]!.owner === 'alpha');
    const [a, b] = own;
    expect(checkBuild(world, s.settlements[a!]!, a!, 'landmark_alpha', 2, s.settlements).ok).toBe(
      true,
    );
    const built = {
      ...s.settlements,
      [a!]: {
        ...s.settlements[a!]!,
        buildings: { ...s.settlements[a!]!.buildings, landmark_alpha: 1 },
      },
    };
    if (b)
      expect(checkBuild(world, built[b]!, b, 'landmark_alpha', 2, built)).toMatchObject({
        ok: false,
      });
    const beta = Object.keys(s.settlements).find((id) => s.settlements[id]!.owner === 'beta')!;
    expect(
      buildOptions(world, s.settlements[beta]!, beta, 2, s.settlements).map((c) => c.chain),
    ).not.toContain('landmark_alpha');
  });
});
