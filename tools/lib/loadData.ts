import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import type { z } from 'zod';
import {
  BalanceSchema,
  BuildingFileSchema,
  CharacterFileSchema,
  NamesFileSchema,
  AgentRecruitFileSchema,
  ReligiousAuthorityFileSchema,
  FaithFormFileSchema,
  HolySiteFileSchema,
  ReligiousOrderFileSchema,
  HolyCallFileSchema,
  MovementFileSchema,
  ClaimantFileSchema,
  TreatyFileSchema,
  RetinueFileSchema,
  TraitFileSchema,
  CultureFileSchema,
  FactionFileSchema,
  ReligionFileSchema,
  ResourceFileSchema,
  ScenarioSchema,
  UnitFileSchema,
  NamedSeasFileSchema,
  LandBridgeFileSchema,
  RiverCourseFileSchema,
  RiverMouthFileSchema,
  OceanRoutesFileSchema,
  KnowledgeFileSchema,
  RegionOverridesFileSchema,
  RegionPolygonsFileSchema,
  StoryEventFileSchema,
  StartingFleetFileSchema,
  TechnologyFileSchema,
  WorldEventFileSchema,
  AmbitionFileSchema,
  CrisisFileSchema,
  MonumentFileSchema,
  SettlementFileSchema,
  SourcesFileSchema,
  type Balance,
  type BuildingChain,
  type CharacterRecord,
  type Names,
  type Retinue,
  type Trait,
  type Culture,
  type Faction,
  type Religion,
  type Scenario,
  type Settlement,
  type Unit,
} from '@anno/sim';

export const ROOT = join(import.meta.dirname, '..', '..');
export const DATA = join(ROOT, 'data');

export class DataError extends Error {}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    throw new DataError(`${relative(ROOT, path)}: not valid JSON (${(e as Error).message})`);
  }
}

export function parseFile<T extends z.ZodType>(path: string, schema: T): z.infer<T> {
  const result = schema.safeParse(readJson(path));
  if (!result.success) {
    const lines = result.error.issues
      .slice(0, 10)
      .map((i) => `  at ${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new DataError(`${relative(ROOT, path)} failed validation:\n${lines.join('\n')}`);
  }
  return result.data;
}

function jsonFilesIn(dir: string): string[] {
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => join(dir, f));
}

export interface GameData {
  settlements: (Settlement & { file: string })[];
  factions: Faction[];
  balance: Balance;
  sources: z.infer<typeof SourcesFileSchema>;
  namedSeas: z.infer<typeof NamedSeasFileSchema>;
  /** Phase 17a (M5). */
  landBridges: z.infer<typeof LandBridgeFileSchema>;
  riverCourses: z.infer<typeof RiverCourseFileSchema>;
  riverMouths: z.infer<typeof RiverMouthFileSchema>;
  oceanRoutes: z.infer<typeof OceanRoutesFileSchema>;
  knowledge: z.infer<typeof KnowledgeFileSchema>;
  regionOverrides: z.infer<typeof RegionOverridesFileSchema>;
  regionPolygons: z.infer<typeof RegionPolygonsFileSchema>;
  cultures: Culture[];
  religions: Religion[];
  resources: z.infer<typeof ResourceFileSchema>;
  buildings: BuildingChain[];
  units: Unit[];
  scenarios: Scenario[];
  characters: CharacterRecord[];
  names: Names[];
  traits: Trait[];
  retinue: Retinue[];
  agents: z.infer<typeof AgentRecruitFileSchema>;
  treaties: z.infer<typeof TreatyFileSchema>;
  authorities: z.infer<typeof ReligiousAuthorityFileSchema>;
  faithForms: z.infer<typeof FaithFormFileSchema>;
  holySites: z.infer<typeof HolySiteFileSchema>;
  religiousOrders: z.infer<typeof ReligiousOrderFileSchema>;
  holyCalls: z.infer<typeof HolyCallFileSchema>;
  movementDefs: z.infer<typeof MovementFileSchema>;
  claimants: z.infer<typeof ClaimantFileSchema>;
  stories: z.infer<typeof StoryEventFileSchema>;
  startingFleets: z.infer<typeof StartingFleetFileSchema>;
  technologies: z.infer<typeof TechnologyFileSchema>;
  worldEvents: z.infer<typeof WorldEventFileSchema>;
  /** Phase 15a. */
  ambitions: z.infer<typeof AmbitionFileSchema>;
  crises: z.infer<typeof CrisisFileSchema>;
  /** Phase 19. */
  monuments: z.infer<typeof MonumentFileSchema>;
}

export function loadData(): GameData {
  const settlements = jsonFilesIn(join(DATA, 'settlements')).flatMap((f) =>
    parseFile(f, SettlementFileSchema).map((s) => ({ ...s, file: relative(ROOT, f) })),
  );
  const factions = jsonFilesIn(join(DATA, 'factions')).flatMap((f) =>
    parseFile(f, FactionFileSchema),
  );
  return {
    settlements,
    factions,
    balance: parseFile(join(DATA, 'balance.json'), BalanceSchema),
    sources: parseFile(join(DATA, 'sources.json'), SourcesFileSchema),
    namedSeas: parseFile(join(DATA, 'map', 'named_seas.json'), NamedSeasFileSchema),
    landBridges: parseFile(join(DATA, 'map', 'land_bridges.json'), LandBridgeFileSchema),
    riverCourses: parseFile(join(DATA, 'map', 'river_courses.json'), RiverCourseFileSchema),
    riverMouths: parseFile(join(DATA, 'map', 'river_mouths.json'), RiverMouthFileSchema),
    oceanRoutes: parseFile(join(DATA, 'map', 'ocean_routes.json'), OceanRoutesFileSchema),
    knowledge: parseFile(join(DATA, 'knowledge', 'known_1000.json'), KnowledgeFileSchema),
    regionPolygons: parseFile(
      join(DATA, 'map', 'region_polygons.geojson'),
      RegionPolygonsFileSchema,
    ),
    regionOverrides: parseFile(
      join(DATA, 'map', 'region_overrides.json'),
      RegionOverridesFileSchema,
    ),
    cultures: jsonFilesIn(join(DATA, 'cultures')).flatMap((f) => parseFile(f, CultureFileSchema)),
    religions: jsonFilesIn(join(DATA, 'religions')).flatMap((f) =>
      parseFile(f, ReligionFileSchema),
    ),
    resources: parseFile(join(DATA, 'resources.json'), ResourceFileSchema),
    buildings: jsonFilesIn(join(DATA, 'buildings')).flatMap((f) =>
      parseFile(f, BuildingFileSchema),
    ),
    units: jsonFilesIn(join(DATA, 'units')).flatMap((f) => parseFile(f, UnitFileSchema)),
    scenarios: jsonFilesIn(join(DATA, 'scenarios')).map((f) => parseFile(f, ScenarioSchema)),
    characters: jsonFilesIn(join(DATA, 'characters')).flatMap((f) =>
      parseFile(f, CharacterFileSchema),
    ),
    names: jsonFilesIn(join(DATA, 'names')).flatMap((f) => parseFile(f, NamesFileSchema)),
    traits: jsonFilesIn(join(DATA, 'traits'))
      .filter((f) => !f.endsWith('retinue.json'))
      .flatMap((f) => parseFile(f, TraitFileSchema)),
    retinue: parseFile(join(DATA, 'traits', 'retinue.json'), RetinueFileSchema),
    agents: parseFile(join(DATA, 'agents', 'agents.json'), AgentRecruitFileSchema),
    treaties: jsonFilesIn(join(DATA, 'diplomacy')).flatMap((f) => parseFile(f, TreatyFileSchema)),
    stories: jsonFilesIn(join(DATA, 'events'))
      .filter((f) => !f.endsWith('world_events.json'))
      .flatMap((f) => parseFile(f, StoryEventFileSchema)),
    worldEvents: parseFile(join(DATA, 'events', 'world_events.json'), WorldEventFileSchema),
    ambitions: jsonFilesIn(join(DATA, 'ambitions')).flatMap((f) =>
      parseFile(f, AmbitionFileSchema),
    ),
    monuments: jsonFilesIn(join(DATA, 'monuments')).flatMap((f) =>
      parseFile(f, MonumentFileSchema),
    ),
    crises: jsonFilesIn(join(DATA, 'crises')).flatMap((f) => parseFile(f, CrisisFileSchema)),
    technologies: jsonFilesIn(join(DATA, 'technologies')).flatMap((f) =>
      parseFile(f, TechnologyFileSchema),
    ),
    startingFleets: jsonFilesIn(join(DATA, 'fleets')).flatMap((f) =>
      parseFile(f, StartingFleetFileSchema),
    ),
    authorities: parseFile(
      join(DATA, 'authorities', 'authorities.json'),
      ReligiousAuthorityFileSchema,
    ),
    faithForms: parseFile(join(DATA, 'faith', 'forms.json'), FaithFormFileSchema),
    holySites: parseFile(join(DATA, 'faith', 'holy_sites.json'), HolySiteFileSchema),
    religiousOrders: parseFile(join(DATA, 'faith', 'orders.json'), ReligiousOrderFileSchema),
    holyCalls: parseFile(join(DATA, 'faith', 'calls.json'), HolyCallFileSchema),
    movementDefs: parseFile(join(DATA, 'faith', 'movements.json'), MovementFileSchema),
    claimants: parseFile(join(DATA, 'faith', 'claimants.json'), ClaimantFileSchema),
  };
}

export function balList(balance: Balance, key: string): number[] {
  const e = balance[key];
  if (!e || !Array.isArray(e.value)) throw new DataError(`balance.json is missing list "${key}"`);
  return e.value;
}

export function bal(balance: Balance, key: string): number {
  const e = balance[key];
  if (!e || typeof e.value !== 'number')
    throw new DataError(`balance.json is missing number "${key}"`);
  return e.value;
}
