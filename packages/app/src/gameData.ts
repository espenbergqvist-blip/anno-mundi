/**
 * The game's data as the checkers give it: every file of /data is run through its schema here, so
 * a bad file fails loudly. staticData.ts makes its lists from this.
 *
 * Speed pass 5: only in development and in the tests. The published game used to do the same at
 * every start, in the page and again in the worker (some 50 ms each). Now the build runs this file
 * once, writes what comes out as JSON, and puts gameDataFile.ts in its place (gameDataPlugin.ts).
 * So everything the checkers make of /data belongs into `gameData`, as plain records and lists.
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
  PlaceNameFileSchema,
  RealmShortNameFileSchema,
  MapMetaSchema,
  LandBridgeFileSchema,
  RiverCourseFileSchema,
  OceanRoutesFileSchema,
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
  CrisisFileSchema,
  MonumentFileSchema,
  SettlementFileSchema,
  UnitFileSchema,
  KnowledgeFileSchema,
  TreatyFileSchema,
  ReligiousAuthorityFileSchema,
  FaithFormFileSchema,
  HolySiteFileSchema,
  ReligiousOrderFileSchema,
  HolyCallFileSchema,
  MovementFileSchema,
  ClaimantFileSchema,
  AgentRecruitFileSchema,
  type Faction,
  type Settlement,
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
import placeNamesJson from '../../../data/presentation/place_names.json';
import realmShortNamesJson from '../../../data/presentation/realm_short_names.json';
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
const traitFiles = import.meta.glob('../../../data/traits/*.json', {
  eager: true,
  import: 'default',
}) as Glob;
const files = (g: Glob) =>
  Object.keys(g)
    .sort()
    .map((k) => g[k]);
const byId = <T extends { id: string }>(list: T[]) =>
  list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

/** The region bake (tools/bake-regions.ts); written by our own tool, so it has no schema. */
export interface RegionsFile {
  regions: {
    region: number;
    type: 'settled' | 'cultural' | 'uninhabited' | 'wilderness';
    settlement: string | null;
    id?: string;
    name: string;
    tiles: number;
  }[];
  /** Neighbours and sea lanes: for the rules only. Not in the published page (null there). */
  adjacency: [string, string][];
  seaLanes: [string, string, number][];
}

/** Every city next to water may have a port (from the region bake; owner request, Phase 6b). */
const portIds = new Set((regionsJson as unknown as { ports: string[] }).ports);
const settlements: Settlement[] = byId(
  files(glob.settlements)
    .flatMap((f) => SettlementFileSchema.parse(f))
    .map((x) => (portIds.has(x.id) && !x.isPort ? { ...x, isPort: true } : x)),
);
const factions: Faction[] = byId(files(glob.factions).flatMap((f) => FactionFileSchema.parse(f)));

export const gameData = {
  settlements,
  factions,
  cultures: byId(files(glob.cultures).flatMap((f) => CultureFileSchema.parse(f))),
  religions: byId(files(glob.religions).flatMap((f) => ReligionFileSchema.parse(f))),
  buildings: byId(files(glob.buildings).flatMap((f) => BuildingFileSchema.parse(f))),
  units: byId(files(glob.units).flatMap((f) => UnitFileSchema.parse(f))),
  startingCharacters: byId(files(glob.characters).flatMap((f) => CharacterFileSchema.parse(f))),
  names: files(glob.names).flatMap((f) => NamesFileSchema.parse(f)),
  traits: Object.keys(traitFiles)
    .sort()
    .filter((k) => !k.endsWith('retinue.json'))
    .flatMap((k) => TraitFileSchema.parse(traitFiles[k])),
  retinue: RetinueFileSchema.parse(retinueJson),
  agentRecruit: AgentRecruitFileSchema.parse(agentsJson),
  treaties: TreatyFileSchema.parse(treatiesJson),
  authorities: ReligiousAuthorityFileSchema.parse(authoritiesJson),
  faithForms: FaithFormFileSchema.parse(faithFormsJson),
  holySites: HolySiteFileSchema.parse(holySitesJson),
  religiousOrders: ReligiousOrderFileSchema.parse(religiousOrdersJson),
  holyCalls: HolyCallFileSchema.parse(holyCallsJson),
  movementDefs: MovementFileSchema.parse(movementsJson),
  claimants: ClaimantFileSchema.parse(claimantsJson),
  stories: Object.keys(glob.events)
    .sort()
    .filter((k) => !k.endsWith('world_events.json'))
    .flatMap((k) => StoryEventFileSchema.parse(glob.events[k])),
  worldEvents: WorldEventFileSchema.parse(worldEventsJson),
  eventPictures: EventPictureFileSchema.parse(eventPicturesJson),
  cinematics: CinematicsFileSchema.parse(cinematicsJson),
  /** Names on the map (their provenance is read in /data only, and stays out of the page). */
  placeNames: PlaceNameFileSchema.parse(placeNamesJson).map(
    ({ id, name, kind, rank, line, riverCourse }) => ({
      id,
      name,
      kind,
      rank,
      line,
      ...(riverCourse ? { riverCourse } : {}),
    }),
  ),
  realmShortNames: RealmShortNameFileSchema.parse(realmShortNamesJson),
  achievementDefs: AchievementsFileSchema.parse(achievementsJson),
  ambitions: files(glob.ambitions).flatMap((f) => AmbitionFileSchema.parse(f)),
  crises: files(glob.crises).flatMap((f) => CrisisFileSchema.parse(f)),
  monuments: byId(files(glob.monuments).flatMap((f) => MonumentFileSchema.parse(f))),
  startingFleets: files(glob.fleets).flatMap((f) => StartingFleetFileSchema.parse(f)),
  technologies: files(glob.technologies).flatMap((f) => TechnologyFileSchema.parse(f)),
  resources: ResourceFileSchema.parse(resourcesJson),
  sources: SourcesFileSchema.parse(sourcesJson),
  scenarios: [ScenarioSchema.parse(worldJson), ScenarioSchema.parse(regionalSliceJson)],
  balance: BalanceSchema.parse(balanceJson),
  mapMeta: MapMetaSchema.parse(metaJson),
  landBridges: LandBridgeFileSchema.parse(landBridgesJson),
  riverCourses: RiverCourseFileSchema.parse(riverCoursesJson),
  oceanRoutes: OceanRoutesFileSchema.parse(oceanRoutesJson),
  knowledge1000: KnowledgeFileSchema.parse(knowledgeJson),
  regions: regionsJson as unknown as RegionsFile,
};
export type GameData = typeof gameData;
