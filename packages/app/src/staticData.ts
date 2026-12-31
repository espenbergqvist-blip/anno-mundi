/**
 * Static game data for the page and the worker: the lists of gameData.ts (checked by validate-data
 * at build time, and by gameData.ts itself in development and tests), and look-ups made from them.
 */
import {
  oceanBasins,
  movingRivers,
  WATER_TERRAINS,
  landBridgeTiles,
  ambitionRulesFrom,
  crisisRulesFrom,
  monumentRulesFrom,
  techRulesFrom,
  armyRulesFrom,
  characterRulesFrom,
  agentRulesFrom,
  fogRulesFrom,
  knowledgeRulesFrom,
  diplomacyRulesFrom,
  attitudeRulesFrom,
  religionRulesFrom,
  faithRulesFrom,
  governorRulesFrom,
  battleRulesFrom,
  siegeRulesFrom,
  memoryRulesFrom,
  warRulesFrom,
  buildWorld,
  withMap,
  economyRulesFrom,
  type World,
  type WorldMap,
} from '@anno/sim';
import { gameData } from './gameData.ts';

export const {
  settlements,
  factions,
  cultures,
  religions,
  buildings,
  units,
  startingCharacters,
  names,
  /** Every trait file (general, culture and realm traits); retinue.json is separate. */
  traits,
  retinue,
  agentRecruit,
  treaties,
  authorities,
  faithForms,
  holySites,
  religiousOrders,
  holyCalls,
  movementDefs,
  claimants,
  /** Realm events (Phase 6b). */
  stories,
  /** Historical world events (Phase 7). */
  worldEvents,
  /** Sky events and the places of world events, for the event cinematics (Phase 14b, display only). */
  cinematics,
  /** Phase 16b: achievements (display only). */
  achievementDefs,
  /** Names on the map (display only). */
  placeNames,
  realmShortNames,
  /** Ambitions (Phase 15a). */
  ambitions,
  /** Era crises (Phase 15a). */
  crises,
  /** Monuments (Phase 19). */
  monuments,
  /** Fleets of 1000 (Phase 6b). */
  startingFleets,
  /** Technologies (Phase 7). */
  technologies,
  resources,
  /** Published sources the data cites (`sourceIds`); listed in the encyclopedia. */
  sources,
  /** The scenarios offered in the New game window (Phase 6a: the whole world is the default). */
  scenarios,
  balance,
  mapMeta,
  /** Phase 17a (M5): land bridges as raw records (for the renderers) and as tile indices (for the rules). */
  landBridges,
  /** Phase 17c-1 (J1): rivers that change course, as raw records and as tile edges. */
  riverCourses,
  oceanRoutes,
  knowledge1000,
  regions,
} = gameData;
/** The picture on each realm and world event card (Phase 13a, display only). */
export const eventPictureById = new Map(gameData.eventPictures.map((p) => [p.event, p]));
export const achievementById = new Map(achievementDefs.map((a) => [a.id, a]));
export const monumentById = new Map(monuments.map((m) => [m.id, m]));
export const monumentOfTown = new Map(monuments.map((m) => [m.settlement, m]));
export const DEFAULT_SCENARIO = 'world_1000';
/**
 * The scenario of this page, from the `?scenario=` address parameter (the main thread and the
 * worker both read it); switching scenario reloads the page.
 */
export const scenario = (() => {
  // The page reads ?scenario= from its address. The game worker's own address has no query, so
  // the page passes the scenario as the worker's name (Phase 16b fix: the worker always played
  // the default scenario, whatever was chosen).
  const wanted =
    new URLSearchParams(globalThis.location?.search ?? '').get('scenario') ??
    ((globalThis as { name?: string }).name || null);
  return (
    scenarios.find((x) => x.id === wanted) ?? scenarios.find((x) => x.id === DEFAULT_SCENARIO)!
  );
})();

export const factionById = new Map(factions.map((f) => [f.id, f]));
export const settlementById = new Map(settlements.map((s) => [s.id, s]));
export const buildingById = new Map(buildings.map((b) => [b.id, b]));
export const unitById = new Map(units.map((u) => [u.id, u]));
export const cultureById = new Map(cultures.map((c) => [c.id, c]));
export const religionById = new Map(religions.map((r) => [r.id, r]));
/** Settlement id → region index in the baked region layer. */
export const regionIndexOf = new Map(
  regions.regions.flatMap((r) => (r.settlement ? [[r.settlement, r.region] as const] : [])),
);
/** Region index → its kind and name, for map labels and the wilderness rule. */
export const regionInfo: { type: string; name: string }[] = (() => {
  const out: { type: string; name: string }[] = [{ type: 'none', name: '' }];
  for (const r of regions.regions) out[r.region] = { type: r.type, name: r.name };
  return out;
})();
/** Region index → kind, for the simulation's map. */
export const regionTypes: string[] = regionInfo.map((r) => r.type);

export function balanceNumber(key: string): number {
  const v = balance[key]?.value;
  if (typeof v !== 'number') throw new Error(`balance.json is missing ${key}`);
  return v;
}

export function balanceArray(key: string): number[] {
  const v = balance[key]?.value;
  if (!Array.isArray(v)) throw new Error(`balance.json is missing list ${key}`);
  return v;
}

/** Region index → settlement id, for the simulation's map. */
export const regionSettlement: (string | null)[] = (() => {
  const out: (string | null)[] = [null];
  for (const r of regions.regions) out[r.region] = r.settlement;
  return out;
})();

const settlementTiles = Object.fromEntries(
  Object.entries(mapMeta.settlements).map(([id, t]) => [id, [t.col, t.row] as const]),
);

/** A world built before the map arrived, with the map added (speed pass: not built twice). */
export function addMap(world: World, map: WorldMap): World {
  return withMap(
    world,
    {
      ...map,
      landBridges: map.landBridges ?? landBridgeTiles(landBridges, map.cols),
      movingRivers:
        map.movingRivers ??
        movingRivers(riverCourses, map.cols, map.rows, (t) =>
          WATER_TERRAINS.has(map.terrain[t] ?? 0),
        ),
      oceans: map.oceans ?? oceanBasins(oceanRoutes, map.cols, map.rows),
    },
    settlementTiles,
  );
}

/** The static world of the chosen scenario, for the simulation (map optional for economy-only use). */
export function buildGameWorld(map: WorldMap | null = null): World {
  return buildWorld({
    rules: economyRulesFrom(balance),
    settlements,
    buildings,
    units,
    resources,
    cultures,
    factions,
    activeSettlements: scenario.settlements,
    adjacency: regions.adjacency,
    seaLanes: regions.seaLanes,
    map,
    settlementTiles,
    army: armyRulesFrom(balance),
    battle: battleRulesFrom(balance),
    siege: siegeRulesFrom(balance),
    sailTilesPerTurn: balanceNumber('army.sailTilesPerTurn'),
    war: warRulesFrom(balance),
    independent: {
      spawnChanceBp: balanceNumber('independent.spawnChanceBp'),
      maxPerRegion: balanceNumber('independent.maxPerRegion'),
    },
    startingCharacters,
    names,
    characterRules: characterRulesFrom(balance),
    traits,
    retinue,
    governor: governorRulesFrom(balance),
    agents: agentRulesFrom(balance, agentRecruit),
    fog: fogRulesFrom(balance),
    knowledgeRules: knowledgeRulesFrom(balance),
    knowledge: knowledge1000,
    diplomacy: diplomacyRulesFrom(balance),
    attitude: attitudeRulesFrom(balanceArray('diplomacy.attitudeModifiers')),
    memory: memoryRulesFrom(balance),
    religion: religionRulesFrom(balance),
    startingTreaties: treaties,
    authorities,
    faithForms,
    holySites,
    religiousOrders,
    holyCalls,
    movementDefs,
    claimants,
    faith: faithRulesFrom(balance),
    stories,
    startingFleets,
    technologies,
    worldEvents: worldEvents as never,
    tech: techRulesFrom(balance),
    ambitions,
    ambitionRules: ambitionRulesFrom(balance),
    crises,
    crisisRules: crisisRulesFrom(balance),
    monuments,
    monumentRules: monumentRulesFrom(balance),
  });
}
