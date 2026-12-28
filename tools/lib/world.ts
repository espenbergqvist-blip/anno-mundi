/** Builds the real scenario world in Node (tools, long runs, tests). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  FLAG,
  MAP_COLS,
  MAP_ROWS,
  WATER_TERRAINS,
  armyRulesFrom,
  landBridgeTiles,
  movingRivers,
  oceanBasins,
  characterRulesFrom,
  agentRulesFrom,
  fogRulesFrom,
  knowledgeRulesFrom,
  diplomacyRulesFrom,
  attitudeRulesFrom,
  memoryRulesFrom,
  ambitionRulesFrom,
  crisisRulesFrom,
  monumentRulesFrom,
  religionRulesFrom,
  faithRulesFrom,
  governorRulesFrom,
  battleRulesFrom,
  siegeRulesFrom,
  warRulesFrom,
  buildWorld,
  economyRulesFrom,
  snowTiers,
  type World,
  type WorldMap,
  techRulesFrom,
} from '@anno/sim';
import { loadBakedMap } from './bakedMap.ts';
import { DATA, loadData, type GameData } from './loadData.ts';

export function loadWorld(scenarioId = 'regional_slice'): { world: World; data: GameData } {
  const data = loadData();
  const scenario = data.scenarios.find((s) => s.id === scenarioId);
  if (!scenario) throw new Error(`no scenario ${scenarioId}`);
  const regions = JSON.parse(readFileSync(join(DATA, 'map', 'regions.json'), 'utf8')) as {
    regions: { region: number; type: string; settlement: string | null }[];
    ports: string[];
    adjacency: [string, string][];
    seaLanes: [string, string, number][];
  };
  const { layers, meta } = loadBakedMap();
  // Snow tiers as the game bakes them (Phase 17a: with the snowline's waviness).
  const tiers = snowTiers(
    layers.climate,
    layers.terrain,
    meta.terrain,
    data.balance['climate.snowWobbleTiles']!.value as number,
  );
  const regionSettlement: (string | null)[] = [null];
  const regionType: string[] = ['none'];
  for (const r of regions.regions) {
    regionSettlement[r.region] = r.settlement;
    regionType[r.region] = r.type;
  }
  const map: WorldMap = {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    terrain: layers.terrain,
    flags: layers.flags,
    region: layers.region,
    terrainKeys: meta.terrain,
    rowWidthPct: meta.rowWidthPct,
    snowTier: tiers,
    regionSettlement,
    regionType,
    distLand: layers.distLand,
    openOceanTens: Math.ceil((data.balance['map.openOceanKm']!.value as number) / 10),
    riverEastFlag: FLAG.riverEast,
    riverSouthFlag: FLAG.riverSouth,
    landBridges: landBridgeTiles(data.landBridges, MAP_COLS),
    movingRivers: movingRivers(data.riverCourses, MAP_COLS, MAP_ROWS, (t) =>
      WATER_TERRAINS.has(layers.terrain[t] ?? 0),
    ),
    oceans: oceanBasins(data.oceanRoutes, MAP_COLS, MAP_ROWS),
  };
  const settlementTiles: Record<string, [number, number]> = {};
  for (const [id, t] of Object.entries(meta.settlements)) settlementTiles[id] = [t.col, t.row];
  const world = buildWorld({
    rules: economyRulesFrom(data.balance),
    // Every city next to water may have a port (region bake; owner request, Phase 6b).
    settlements: data.settlements.map((x) =>
      regions.ports.includes(x.id) && !x.isPort ? { ...x, isPort: true } : x,
    ),
    buildings: data.buildings,
    units: data.units,
    resources: data.resources,
    cultures: data.cultures,
    factions: data.factions,
    activeSettlements: scenario.settlements,
    adjacency: regions.adjacency,
    seaLanes: regions.seaLanes,
    map,
    settlementTiles,
    army: armyRulesFrom(data.balance),
    battle: battleRulesFrom(data.balance),
    siege: siegeRulesFrom(data.balance),
    sailTilesPerTurn: data.balance['army.sailTilesPerTurn']!.value as number,
    war: warRulesFrom(data.balance),
    independent: {
      spawnChanceBp: data.balance['independent.spawnChanceBp']!.value as number,
      maxPerRegion: data.balance['independent.maxPerRegion']!.value as number,
    },
    startingCharacters: data.characters,
    names: data.names,
    characterRules: characterRulesFrom(data.balance),
    traits: data.traits,
    governor: governorRulesFrom(data.balance),
    agents: agentRulesFrom(data.balance, data.agents),
    fog: fogRulesFrom(data.balance),
    knowledgeRules: knowledgeRulesFrom(data.balance),
    knowledge: data.knowledge,
    diplomacy: diplomacyRulesFrom(data.balance),
    attitude: attitudeRulesFrom(data.balance['diplomacy.attitudeModifiers']!.value as number[]),
    memory: memoryRulesFrom(data.balance),
    religion: religionRulesFrom(data.balance),
    startingTreaties: data.treaties,
    authorities: data.authorities,
    faithForms: data.faithForms,
    holySites: data.holySites,
    religiousOrders: data.religiousOrders,
    holyCalls: data.holyCalls,
    movementDefs: data.movementDefs,
    claimants: data.claimants,
    faith: faithRulesFrom(data.balance),
    stories: data.stories,
    startingFleets: data.startingFleets,
    technologies: data.technologies,
    worldEvents: data.worldEvents as never,
    tech: techRulesFrom(data.balance),
    retinue: data.retinue,
    ambitions: data.ambitions,
    ambitionRules: ambitionRulesFrom(data.balance),
    crises: data.crises,
    crisisRules: crisisRulesFrom(data.balance),
    monuments: data.monuments,
    monumentRules: monumentRulesFrom(data.balance),
  });
  return { world, data };
}
