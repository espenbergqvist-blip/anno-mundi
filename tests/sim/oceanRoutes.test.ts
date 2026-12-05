import { describe, expect, it } from 'vitest';
import {
  applyFleetCommand,
  beyondShips,
  deepLaneOpen,
  fireWorldEvent,
  findSeaPath,
  harbourTile,
  isOpenOcean,
  isSea,
  newGame,
  openBasinOf,
  seaCold,
  seedRng,
  TechnologySchema,
  validateFleetCommand,
  worldEventEligible,
  yearlyTech,
  type FleetState,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Phase 17c-2 (J4), the routes to the Americas: "Ocean tiles beyond the reach of a realm's ships are
 * deadly … a direct crossing is lost; each route works for the right realms only; the tech opens the
 * Atlantic" (never before 1300).
 */
describe('the routes to the Americas', { timeout: 120_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const map = world.map!;
  const sc = data.scenarios.find((s) => s.id === 'world_1000')!;
  const base = newGame(world, {
    scenarioId: sc.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: sc.startingTreasury,
  });
  const tileAt = (lon: number, lat: number) =>
    Math.floor((72 - lat) * 4) * map.cols + Math.floor((lon + 180) * 4);
  /** The nearest sea tile going west from a point (to start a fleet off a coast). */
  const seaWestOf = (lon: number, lat: number) => {
    let t = tileAt(lon, lat);
    while (!isSea(world, t)) t--;
    return t;
  };
  const withTech = (s: GameState, f: string, tech: string): GameState => ({
    ...s,
    factions: {
      ...s.factions,
      [f]: { ...s.factions[f]!, techs: [...(s.factions[f]!.techs ?? []), tech].sort() },
    },
  });
  const withFleet = (
    s: GameState,
    owner: string,
    tile: number,
    extra: Partial<FleetState> = {},
  ) => {
    const fleet: FleetState = {
      id: 'fleet_test',
      owner,
      tile,
      ships: [{ unit: 'lw_cog', men: 60 }],
      movement: 1_000_000,
      carrying: null,
      ...extra,
    };
    return { ...s, fleets: { ...s.fleets, fleet_test: fleet } };
  };
  const midAtlantic = tileAt(-40, 30);
  const midPacific = tileAt(-120, -5);
  const indianOcean = tileAt(75, -15);

  it('marks the open Atlantic and Pacific, but not the Norse or Bering coasts', () => {
    for (const t of [midAtlantic, midPacific, indianOcean])
      expect(isOpenOcean(world, t)).toBe(true);
    expect(openBasinOf(world, midAtlantic)?.id).toBe('atlantic');
    expect(openBasinOf(world, midPacific)?.id).toBe('pacific');
    expect(openBasinOf(world, tileAt(175, 30))?.id).toBe('pacific');
    expect(openBasinOf(world, indianOcean)).toBeNull();
    // The Denmark Strait and the Bering Strait are coastal water, open to all.
    expect(openBasinOf(world, tileAt(-27, 66))).toBeNull();
    expect(openBasinOf(world, tileAt(-169, 65.5))).toBeNull();
  });

  it('lets each realm sail only its own waters', () => {
    // León (Latin West, no deep-water skill in 1000): no open ocean at all.
    expect(beyondShips(world, base, 'leon', midAtlantic)).toBe(true);
    expect(beyondShips(world, base, 'leon', indianOcean)).toBe(true);
    // With Ocean navigation: the Atlantic opens; the Pacific stays closed.
    const navigators = withTech(base, 'leon', 'ocean_navigation');
    expect(beyondShips(world, navigators, 'leon', midAtlantic)).toBe(false);
    expect(beyondShips(world, navigators, 'leon', midPacific)).toBe(true);
    // The Chola (deep-water sailors of the Indian Ocean): not the Atlantic or the Pacific.
    expect(beyondShips(world, base, 'chola', indianOcean)).toBe(false);
    expect(beyondShips(world, base, 'chola', midAtlantic)).toBe(true);
    expect(beyondShips(world, base, 'chola', midPacific)).toBe(true);
    // Tuʻi Tonga (Polynesian navigators): the Pacific, not the Atlantic.
    expect(beyondShips(world, base, 'tonga', midPacific)).toBe(false);
    expect(beyondShips(world, base, 'tonga', midAtlantic)).toBe(true);
    // The Norse sail deep water, but not the open Atlantic.
    expect(beyondShips(world, base, 'lade', midAtlantic)).toBe(true);
  });

  it('loses a fleet that sails a direct crossing without the ships for it', () => {
    const start = seaWestOf(-9, 40);
    const s = withFleet(base, 'leon', start);
    // The computer's route-finding never goes there …
    expect(findSeaPath(world, s, 'leon', start, midAtlantic)).toBeNull();
    // … the player's preview can show the way, and the order is allowed (with a warning) …
    const route = findSeaPath(world, s, 'leon', start, midAtlantic, 60000, true)!;
    expect(route).not.toBeNull();
    const cmd = {
      type: 'MoveFleet' as const,
      factionId: 'leon',
      fleetId: 'fleet_test',
      path: route.tiles,
    };
    expect(validateFleetCommand(world, s, cmd)).toBeNull();
    // … and the fleet is lost where its ships can't go.
    const r = applyFleetCommand(world, s, cmd);
    expect(r.state.fleets['fleet_test']).toBeUndefined();
    expect(r.events).toEqual([
      expect.objectContaining({ type: 'FleetStorm', lostAll: true, beyond: true, owner: 'leon' }),
    ]);
    const lostAt = (r.events[0] as { tile: number }).tile;
    expect(beyondShips(world, s, 'leon', lostAt)).toBe(true);
  });

  it('opens the Atlantic with Ocean navigation, and a real crossing brings contact', () => {
    const start = seaWestOf(-9, 40);
    const s = withFleet(withTech(base, 'leon', 'ocean_navigation'), 'leon', start);
    const route = findSeaPath(world, s, 'leon', start, midAtlantic)!;
    expect(route).not.toBeNull();
    const r = applyFleetCommand(world, s, {
      type: 'MoveFleet',
      factionId: 'leon',
      fleetId: 'fleet_test',
      path: route.tiles,
    });
    expect(r.state.fleets['fleet_test']!.tile).toBe(midAtlantic);
    expect(r.state.history.flags).toContain('crossed:atlantic:leon');
    // Contact can now come at any time from 1300, and comes at once.
    const contact = world.worldEvents['atlantic_contact']!;
    const in1320 = { ...r.state, meta: { ...r.state.meta, turn: 640 } };
    expect(worldEventEligible(world, in1320, contact)).toBe(true);
    const fired = fireWorldEvent(world, in1320, contact, seedRng(1));
    expect(fired.state.factions['leon']!.techs).toContain('new_world_crops');
    // Without a crossing, a human realm's ships and port are not enough.
    const humanLeon: GameState = {
      ...withTech(base, 'leon', 'ocean_navigation'),
      players: [{ id: 'p1', factionId: 'leon' }],
      meta: { ...base.meta, turn: 960 },
    };
    expect(worldEventEligible(world, humanLeon, contact)).toBe(false);
  });

  it('keeps the Norse route along the coasts: Norway to Vínland without open ocean', () => {
    const start = harbourTile(world, 'nidaros')!;
    const goal = harbourTile(world, 'leifsbudir')!;
    const s = withFleet(base, 'lade', start);
    const route = findSeaPath(world, s, 'lade', start, goal, 200_000)!;
    expect(route).not.toBeNull();
    expect(route.tiles.some((t) => isOpenOcean(world, t))).toBe(false);
  });

  it('opens the Pacific to Polynesian navigators only', () => {
    const start = harbourTile(world, 'tongatapu')!;
    const goal = harbourTile(world, 'anakena')!;
    const tonga = withFleet(base, 'tonga', start);
    expect(findSeaPath(world, tonga, 'tonga', start, goal, 200_000)).not.toBeNull();
    const chola = withFleet(base, 'chola', start, { owner: 'chola' });
    expect(findSeaPath(world, chola, 'chola', start, goal, 200_000)).toBeNull();
    // Armies sail the deep Polynesian lanes the same way.
    expect(deepLaneOpen(world, base, 'tonga', 'tahiti', 'tongatapu')).toBe(true);
    expect(deepLaneOpen(world, base, 'chola', 'tahiti', 'tongatapu')).toBe(false);
  });

  it('settles Rapa Nui only by a real voyage: no Polynesian realm, no settlers', () => {
    const def = world.worldEvents['settle_rapa_nui']!;
    const in1160 = { ...base, meta: { ...base.meta, turn: 320 } };
    expect(worldEventEligible(world, in1160, def)).toBe(true);
    const factions = { ...in1160.factions };
    for (const f of ['tonga', 'tui_manua', 'viti']) delete factions[f];
    const none = { ...in1160, factions };
    expect(worldEventEligible(world, none, def)).toBe(false);
  });

  it('never gives the ocean-going ships before 1300; the Latin West invents them in 1350', () => {
    const nav = world.technologies['ocean_navigation']!;
    expect(nav.earliestYear).toBe(1300);
    expect(nav.origins.find((o) => o.culture === 'latin_west')?.year).toBe(1350);
    // Even beside a realm that holds them, nobody learns them in 1299.
    const s = withTech(base, 'cordoba', 'ocean_navigation');
    const before = yearlyTech(world, s, 1299, seedRng(3)).state;
    expect(before.factions['leon']!.techs).not.toContain('ocean_navigation');
    expect(yearlyTech(world, base, 1349, seedRng(3)).state.factions['leon']!.techs).not.toContain(
      'ocean_navigation',
    );
    expect(yearlyTech(world, base, 1350, seedRng(3)).state.factions['leon']!.techs).toContain(
      'ocean_navigation',
    );
    // The data can't list an origin before the earliest year.
    const bad = { ...nav, origins: [{ culture: 'latin_west', year: 1250 }] };
    expect(TechnologySchema.safeParse(bad).success).toBe(false);
  });

  it('chills troops from warm lands aboard ships in the northern winter', () => {
    const warm = Object.values(world.units).find(
      (u) => world.cultures[u.culture ?? '']?.homeClimate === 'tropical' && !u.capacity,
    )!;
    const army = {
      ...Object.values(base.armies)[0]!,
      id: 'army_aboard',
      owner: 'leon',
      units: [{ unit: warm.id, men: 100, exp: 0 }],
    };
    const cold = tileAt(-30, 63);
    const s = withFleet(base, 'leon', cold, { carrying: army });
    const winter = (sev: number): GameState => ({
      ...s,
      meta: { ...s.meta, turn: 1, winterSeverity: sev as GameState['meta']['winterSeverity'] },
    });
    const r = seaCold(world, winter(3));
    expect(r.events).toEqual([expect.objectContaining({ type: 'WeatherLoss', kind: 'cold' })]);
    expect(r.state.fleets['fleet_test']!.carrying!.units[0]!.men).toBeLessThan(100);
    // A mild winter, or the same water in summer, harms nobody.
    expect(seaCold(world, winter(0)).events).toEqual([]);
    expect(seaCold(world, { ...winter(3), meta: { ...winter(3).meta, turn: 0 } }).events).toEqual(
      [],
    );
  });
});
