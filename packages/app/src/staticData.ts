/**
 * Static game data bundled into the app and the worker (validated at build
 * time by validate-data; parsed again here so a bad file fails loudly).
 */
import {
  BalanceSchema,
  BuildingFileSchema,
  CharacterFileSchema,
  NamesFileSchema,
  RetinueFileSchema,
  TraitFileSchema,
  CultureFileSchema,
  FactionFileSchema,
  MapMetaSchema,
  LandBridgeFileSchema,
  RiverCourseFileSchema,
  OceanRoutesFileSchema,
  oceanBasins,
  movingRivers,
  WATER_TERRAINS,
  landBridgeTiles,
  ReligionFileSchema,
  ResourceFileSchema,
  ScenarioSchema,
  SourcesFileSchema,
  StoryEventFileSchema,
  StartingFleetFileSchema,
  TechnologyFileSchema,
  WorldEventFileSchema,
  EventPictureFileSchema,
  CinematicsFileSchema,
  AchievementsFileSchema,
  AmbitionFileSchema,
  ambitionRulesFrom,
  CrisisFileSchema,
  crisisRulesFrom,
  monumentRulesFrom,
  MonumentFileSchema,
  techRulesFrom,
  SettlementFileSchema,
  UnitFileSchema,
  armyRulesFrom,
  characterRulesFrom,
  agentRulesFrom,
  fogRulesFrom,
  knowledgeRulesFrom,
  KnowledgeFileSchema,
  diplomacyRulesFrom,
  attitudeRulesFrom,
  religionRulesFrom,
  TreatyFileSchema,
  ReligiousAuthorityFileSchema,
  FaithFormFileSchema,
  HolySiteFileSchema,
  ReligiousOrderFileSchema,
  HolyCallFileSchema,
  MovementFileSchema,
  ClaimantFileSchema,
  faithRulesFrom,
  AgentRecruitFileSchema,
  governorRulesFrom,
  battleRulesFrom,
  siegeRulesFrom,
  memoryRulesFrom,
  warRulesFrom,
  buildWorld,
  withMap,
  economyRulesFrom,
  type Faction,
  type Settlement,
  type World,
  type WorldMap,
} from '@anno/sim';
import balanceJson from '../../../data/balance.json';
import metaJson from '../../../data/map/tiles.meta.json';
import landBridgesJson from '../../../data/map/land_bridges.json';
import riverCoursesJson from '../../../data/map/river_courses.json';
import oceanRoutesJson from '../../../data/map/ocean_routes.json';
import knowledgeJson from '../../../data/knowledge/known_1000.json';
import regionsJson from '../../../data/map/regions.json';
import resourcesJson from '../../../data/resources.json';
import sourcesJson from '../../../data/sources.json';
import regionalSliceJson from '../../../data/scenarios/regional_slice.json';
import worldJson from '../../../data/scenarios/world_1000.json';
import retinueJson from '../../../data/traits/retinue.json';
import agentsJson from '../../../data/agents/agents.json';
import treatiesJson from '../../../data/diplomacy/treaties_1000.json';
import authoritiesJson from '../../../data/authorities/authorities.json';
import faithFormsJson from '../../../data/faith/forms.json';
import holySitesJson from '../../../data/faith/holy_sites.json';
import religiousOrdersJson from '../../../data/faith/orders.json';
import holyCallsJson from '../../../data/faith/calls.json';
import movementsJson from '../../../data/faith/movements.json';
import claimantsJson from '../../../data/faith/claimants.json';
import worldEventsJson from '../../../data/events/world_events.json';
import eventPicturesJson from '../../../data/presentation/event_pictures.json';
import cinematicsJson from '../../../data/presentation/cinematics.json';
import achievementsJson from '../../../data/presentation/achievements.json';

type Glob = Record<string, unknown>;
const glob = {
  settlements: import.meta.glob('../../../data/settlements/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  factions: import.meta.glob('../../../data/factions/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  cultures: import.meta.glob('../../../data/cultures/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  religions: import.meta.glob('../../../data/religions/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  buildings: import.meta.glob('../../../data/buildings/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  units: import.meta.glob('../../../data/units/*.json', { eager: true, import: 'default' }) as Glob,
  characters: import.meta.glob('../../../data/characters/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  names: import.meta.glob('../../../data/names/*.json', { eager: true, import: 'default' }) as Glob,
  events: import.meta.glob('../../../data/events/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  fleets: import.meta.glob('../../../data/fleets/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  technologies: import.meta.glob('../../../data/technologies/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  ambitions: import.meta.glob('../../../data/ambitions/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  monuments: import.meta.glob('../../../data/monuments/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
  crises: import.meta.glob('../../../data/crises/*.json', {
    eager: true,
    import: 'default',
  }) as Glob,
};
const files = (g: Glob) =>
  Object.keys(g)
    .sort()
    .map((k) => g[k]);
const byId = <T extends { id: string }>(list: T[]) =>
  list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** Every city next to water may have a port (from the region bake; owner request, Phase 6b). */
const portIds = new Set((regionsJson as unknown as { ports: string[] }).ports);
export const settlements: Settlement[] = byId(
  files(glob.settlements)
    .flatMap((f) => SettlementFileSchema.parse(f))
    .map((x) => (portIds.has(x.id) && !x.isPort ? { ...x, isPort: true } : x)),
);
export const factions: Faction[] = byId(
  files(glob.factions).flatMap((f) => FactionFileSchema.parse(f)),
);
export const cultures = byId(files(glob.cultures).flatMap((f) => CultureFileSchema.parse(f)));
export const religions = byId(files(glob.religions).flatMap((f) => ReligionFileSchema.parse(f)));
export const buildings = byId(files(glob.buildings).flatMap((f) => BuildingFileSchema.parse(f)));
export const units = byId(files(glob.units).flatMap((f) => UnitFileSchema.parse(f)));
export const startingCharacters = byId(
  files(glob.characters).flatMap((f) => CharacterFileSchema.parse(f)),
);
export const names = files(glob.names).flatMap((f) => NamesFileSchema.parse(f));
const traitFiles = import.meta.glob('../../../data/traits/*.json', {
  eager: true,
  import: 'default',
}) as Record<string, unknown>;
/** Every trait file (general, culture and realm traits); retinue.json is separate. */
export const traits = Object.keys(traitFiles)
  .sort()
  .filter((k) => !k.endsWith('retinue.json'))
  .flatMap((k) => TraitFileSchema.parse(traitFiles[k]));
export const retinue = RetinueFileSchema.parse(retinueJson);
export const agentRecruit = AgentRecruitFileSchema.parse(agentsJson);
export const treaties = TreatyFileSchema.parse(treatiesJson);
export const authorities = ReligiousAuthorityFileSchema.parse(authoritiesJson);
export const faithForms = FaithFormFileSchema.parse(faithFormsJson);
export const holySites = HolySiteFileSchema.parse(holySitesJson);
export const religiousOrders = ReligiousOrderFileSchema.parse(religiousOrdersJson);
export const holyCalls = HolyCallFileSchema.parse(holyCallsJson);
export const movementDefs = MovementFileSchema.parse(movementsJson);
export const claimants = ClaimantFileSchema.parse(claimantsJson);
/** Realm events (Phase 6b). */
export const stories = Object.keys(glob.events)
  .sort()
  .filter((k) => !k.endsWith('world_events.json'))
  .flatMap((k) => StoryEventFileSchema.parse(glob.events[k]));
/** Historical world events (Phase 7). */
export const worldEvents = WorldEventFileSchema.parse(worldEventsJson);
/** The picture on each realm and world event card (Phase 13a, display only). */
export const eventPictureById = new Map(
  EventPictureFileSchema.parse(eventPicturesJson).map((p) => [p.event, p]),
);
/** Sky events and the places of world events, for the event cinematics (Phase 14b, display only). */
export const cinematics = CinematicsFileSchema.parse(cinematicsJson);
/** Phase 16b: achievements (display only). */
export const achievementDefs = AchievementsFileSchema.parse(achievementsJson);
export const achievementById = new Map(achievementDefs.map((a) => [a.id, a]));
/** Ambitions (Phase 15a). */
export const ambitions = files(glob.ambitions).flatMap((f) => AmbitionFileSchema.parse(f));
/** Era crises (Phase 15a). */
export const crises = files(glob.crises).flatMap((f) => CrisisFileSchema.parse(f));
/** Monuments (Phase 19). */
export const monuments = byId(files(glob.monuments).flatMap((f) => MonumentFileSchema.parse(f)));
export const monumentById = new Map(monuments.map((m) => [m.id, m]));
export const monumentOfTown = new Map(monuments.map((m) => [m.settlement, m]));
/** Fleets of 1000 (Phase 6b). */
export const startingFleets = files(glob.fleets).flatMap((f) => StartingFleetFileSchema.parse(f));
/** Technologies (Phase 7). */
export const technologies = files(glob.technologies).flatMap((f) => TechnologyFileSchema.parse(f));
export const resources = ResourceFileSchema.parse(resourcesJson);
/** Published sources the data cites (`sourceIds`); listed in the encyclopedia. */
export const sources = SourcesFileSchema.parse(sourcesJson);
/** The scenarios offered in the New game window (Phase 6a: the whole world is the default). */
export const scenarios = [ScenarioSchema.parse(worldJson), ScenarioSchema.parse(regionalSliceJson)];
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
export const balance = BalanceSchema.parse(balanceJson);
export const mapMeta = MapMetaSchema.parse(metaJson);
/** Phase 17a (M5): land bridges as raw records (for the renderers) and as tile indices (for the rules). */
export const landBridges = LandBridgeFileSchema.parse(landBridgesJson);
/** Phase 17c-1 (J1): rivers that change course, as raw records and as tile edges. */
export const riverCourses = RiverCourseFileSchema.parse(riverCoursesJson);
export const oceanRoutes = OceanRoutesFileSchema.parse(oceanRoutesJson);
export const knowledge1000 = KnowledgeFileSchema.parse(knowledgeJson);

interface RegionsFile {
  regions: {
    region: number;
    type: 'settled' | 'cultural' | 'uninhabited' | 'wilderness';
    settlement: string | null;
    id?: string;
    name: string;
    tiles: number;
  }[];
  adjacency: [string, string][];
  seaLanes: [string, string, number][];
}
export const regions = regionsJson as unknown as RegionsFile;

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
