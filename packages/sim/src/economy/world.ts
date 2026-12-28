import type { WeatherRules } from '../military/weather.ts';
import { DEFAULT_MEMORY_RULES, type MemoryRules } from '../diplomacy/memory.ts';
import { DEFAULT_AMBITION_RULES, type AmbitionRules } from '../events/ambitions.ts';
import { DEFAULT_CRISIS_RULES, type CrisisRules } from '../events/crises.ts';
import type {
  Ambition,
  Crisis,
  Monument,
  BuildingChain,
  CharacterRecord,
  Culture,
  Faction,
  Names,
  ReligiousAuthority,
  FaithForm,
  HolySite,
  ReligiousOrder,
  HolyCall,
  MovementDef,
  Claimant,
  StoryEvent,
  StartingFleet,
  Technology,
  Retinue,
  Settlement,
  Treaty,
  Trait,
  Unit,
} from '../data/schemas.ts';
import { DEFAULT_CHARACTER_RULES, type CharacterRules } from '../characters/rules.ts';
import { parseCondition, type Cond } from '../characters/conditions.ts';
import { DEFAULT_GOVERNOR_RULES, type GovernorRules } from '../characters/posts.ts';
import { DEFAULT_AGENT_RULES, type AgentRules } from '../agents/agents.ts';
import { DEFAULT_FOG_RULES, type FogRules } from '../fog.ts';
import type { KnowledgeRules } from '../knowledge.ts';
import type { KnowledgeData } from '../data/schemas.ts';
import { DEFAULT_DIPLOMACY_RULES, type DiplomacyRules } from '../diplomacy/deals.ts';
import { DEFAULT_ATTITUDE_RULES, type AttitudeRules } from '../diplomacy/attitude.ts';
import { DEFAULT_FAITH_RULES, type FaithRules } from '../religion/faithRules.ts';
import { DEFAULT_RELIGION_RULES, type ReligionRules } from '../religion/religion.ts';
import { DEFAULT_TECH_RULES, type TechRules } from '../tech/tech.ts';
import type { MonumentRules } from '../monuments/rules.ts';
import type { WorldEventDef } from '../events/world.ts';

/** A trait with its trigger conditions parsed once. */
export interface CompiledTrait extends Trait {
  compiled: {
    when: Trait['triggers'][number]['when'];
    cond: Cond;
    chanceBp: number;
    gain: 1 | -1;
  }[];
}
export interface CompiledRetinue extends Retinue {
  compiled: { when: Retinue['gainedBy'][number]['when']; cond: Cond; chanceBp: number }[];
}
import type { BattleRules } from '../battle/resolver.ts';
import type { SiegeRules } from '../military/combat.ts';
import type { WarRules } from '../military/war.ts';

/** Map layers the rules need (from the baked map). Index = row × cols + col. */
export interface WorldMap {
  cols: number;
  rows: number;
  terrain: Uint8Array;
  flags: Uint8Array;
  region: Uint16Array;
  /** terrain id → key. */
  terrainKeys: readonly string[];
  /** Integer east–west width percent per row (brief §4). */
  rowWidthPct: readonly number[];
  /** Snow tier per tile (climate.ts), NO_SNOW = never. */
  snowTier: Uint8Array;
  /** Region index → settlement id (index 0 = none). */
  regionSettlement: readonly (string | null)[];
  /** Distance to land per tile in tens of km (open ocean for fleets, Phase 6b); absent in old fixtures. */
  distLand?: Uint8Array;
  /** Water at or beyond this distance is open ocean. */
  openOceanTens?: number;
  /** Region index → 'settled' | 'uninhabited' | 'wilderness' (brief §4); absent in old fixtures. */
  regionType?: readonly string[];
  riverEastFlag: number;
  riverSouthFlag: number;
  /** Phase 17a (M5): water tiles armies may walk until a year (data/map/land_bridges.json). */
  landBridges?: readonly LandBridgeTiles[];
  /** Phase 17c-1 (J1): rivers that change course by year (data/map/river_courses.json); see riverCourses.ts. */
  movingRivers?: readonly MovingRiver[];
  /** Phase 17c-2 (J4): ocean basins closed to ships without their key (data/map/ocean_routes.json). */
  oceans?: OceanBasins;
}

/** A land bridge as tile indices: open on foot (and closed to ships) before `untilYear`. */
export interface LandBridgeTiles {
  id: string;
  tiles: readonly number[];
  untilYear: number;
}

/** data/map/land_bridges.json records → tile indices on a map `cols` wide. */
export function landBridgeTiles(
  bridges: readonly {
    id: string;
    tiles: readonly (readonly [number, number])[];
    untilYear: number;
  }[],
  cols: number,
): LandBridgeTiles[] {
  return bridges.map((b) => ({
    id: b.id,
    tiles: b.tiles.map(([c, r]) => r * cols + c),
    untilYear: b.untilYear,
  }));
}

export interface ResourceInfo {
  id: string;
  baseValue: number;
}
import type { MovingRiver } from '../military/riverCourses.ts';
import type { OceanBasins } from '../military/oceans.ts';
import { compareIds, sortedIds, stableIds } from '../util/sortedIds.ts';
import type { EconomyRules } from './rules.ts';

/** A trade link from one settlement to another, with its route kind and sea length. */
/** [port, port, tiles] or [port, port, tiles, 1] for a lane across open ocean. */
export type SeaLaneInput =
  readonly [string, string, number] | readonly [string, string, number, number];

export interface TradeLink {
  to: string;
  kind: 'land' | 'sea';
  /** A sea link across open ocean (brief §5.8): only deep-water cultures use it. */
  deep?: boolean;
  /** Sea route length in tiles (0 for land). */
  seaTiles: number;
  /** Land links: region steps between the two settlements. */
  steps?: number;
}

/**
 * Static facts the turn processor needs and the save does not carry: data
 * records plus the baked region graph. Built once per game from /data; never
 * mutated. Everything is keyed by id and iterated through sorted id lists.
 */
export interface World {
  rules: EconomyRules;
  settlements: Readonly<Record<string, Settlement>>;
  settlementIds: readonly string[];
  buildings: Readonly<Record<string, BuildingChain>>;
  /** Phase 19: the monuments of the towns in play, by id, and by town; and their numbers. */
  monuments: readonly Monument[];
  monumentAt: Readonly<Record<string, Monument>>;
  monumentRules?: MonumentRules;
  /** Realm landmarks a monument has taken the place of: no longer offered. */
  retiredLandmarks: ReadonlySet<string>;
  units: Readonly<Record<string, Unit>>;
  resources: Readonly<Record<string, ResourceInfo>>;
  cultures: Readonly<Record<string, Culture>>;
  factions: Readonly<Record<string, Faction>>;
  /** Neighbouring settlements (adjacent regions). */
  neighbours: Readonly<Record<string, readonly string[]>>;
  /** Potential trade partners per settlement (land within reach, or sea lanes between ports). */
  tradeLinks: Readonly<Record<string, readonly TradeLink[]>>;
  /** The map, when the game needs movement (absent in economy-only tests). */
  map: WorldMap | null;
  /** Settlement id → tile index on the map. */
  settlementTile: Readonly<Record<string, number>>;
  /** Balance numbers for armies (brief §5.8). */
  army: ArmyRules;
  battle: BattleRules;
  siege: SiegeRules;
  war: WarRules;
  independent: { spawnChanceBp: number; maxPerRegion: number };
  /**
   * All sea lanes from each port (both directions), sorted by length then id. `deep` lanes cross
   * open ocean and need a deep-water culture (brief §5.8).
   */
  seaLanes: Readonly<Record<string, readonly { to: string; tiles: number; deep: boolean }[]>>;
  sailTilesPerTurn: number;
  /** Starting characters of 1000 (data/characters). */
  startingCharacters: readonly CharacterRecord[];
  /** Given names per culture group. */
  names: Readonly<Record<string, { male: readonly string[]; female: readonly string[] }>>;
  characterRules: CharacterRules;
  traits: Readonly<Record<string, CompiledTrait>>;
  retinue: Readonly<Record<string, CompiledRetinue>>;
  governor: GovernorRules;
  agents: AgentRules;
  fog: FogRules;
  /** Phase 17c-3 (J3): starting maps of the known world (balance.json `knowledge.*`). */
  knowledgeRules?: KnowledgeRules;
  /** Phase 17c-3 (J3): what each people knew in 1000 (data/knowledge/known_1000.json). */
  knowledge?: KnowledgeData;
  diplomacy: DiplomacyRules;
  attitude: AttitudeRules;
  /** Rulers with memory (Phase 15a). */
  memory: MemoryRules;
  startingTreaties: readonly Treaty[];
  authorities: readonly ReligiousAuthority[];
  /** Phase 18b: how authority works in each faith, holy sites and religious orders (data/faith). */
  faithForms: readonly FaithForm[];
  holySites: readonly HolySite[];
  religiousOrders: readonly ReligiousOrder[];
  /** Phase 18d: calls to holy war, movements and rival claimants. */
  holyCalls: readonly HolyCall[];
  movementDefs: readonly MovementDef[];
  claimants: readonly Claimant[];
  faith: FaithRules;
  /** Realm events by id (data/events, Phase 6b). */
  stories: Readonly<Record<string, StoryEvent>>;
  /** Fleets of 1000 (data/fleets). */
  startingFleets: readonly StartingFleet[];
  /** Technologies by id (Phase 7). */
  technologies: Readonly<Record<string, Technology>>;
  tech: TechRules;
  /** Historical world events (Phase 7). */
  worldEvents: Readonly<Record<string, WorldEventDef>>;
  /** Ambitions (Phase 15a) and when their eras begin. */
  ambitions: Readonly<Record<string, Ambition>>;
  ambitionRules: AmbitionRules;
  /** Era crises (Phase 15a). */
  crises: Readonly<Record<string, Crisis>>;
  crisisRules: CrisisRules;
  religion: ReligionRules;
}

export interface ArmyRules {
  maxUnits: number;
  movementPoints: readonly number[];
  terrainCost: readonly number[];
  snowCostPct: number;
  /** Extra movement to cross a river, unless the region's city has the top road level. */
  riverCrossingCost: number;
  /**
   * Owner request (6 December 2026): roads speed up marching. A step into a region whose city has
   * roads of level 1, 2, 3 costs this percent of its usual movement. Missing = roads do not.
   */
  roadStepCostPct?: readonly number[];
  /** Fleet movement per turn (hundredths; a sea step costs 100, a diagonal 141). */
  fleetMovement: number;
  /** Phase 17b (N6): storm chance per fleet per half-year, basis points, [coastal water, open sea]. */
  stormChanceBp?: readonly number[];
  /** Phase 17b (N6): storm seasons, six numbers each: lat min, lat max, lon min, lon max (whole degrees), season (0 summer, 1 winter), chance in percent. */
  stormSeasons?: readonly number[];
  /** Phase 17b (N6): in a storm, each ship sinks with this chance (bp); men aboard lose this share (bp). */
  stormSinkBp?: number;
  stormLossBp?: number;
  /** Phase 17b-2 (N7, N8): cold and sandstorms. Missing = the defaults in `military/weather.ts`. */
  weather?: WeatherRules;
  /**
   * Owner request (Phase 12b): a battle won by the attacker costs this percent of the army's full
   * movement, and the army keeps the rest: it may march on or attack again in the same turn.
   */
  battleCostPct: number;
  attritionBp: readonly number[];
  captainCommand: readonly number[];
}

export interface WorldInput {
  rules: EconomyRules;
  settlements: readonly Settlement[];
  buildings: readonly BuildingChain[];
  units: readonly Unit[];
  resources: readonly ResourceInfo[];
  cultures: readonly Culture[];
  factions: readonly Faction[];
  /** Only these settlements take part (the scenario's list). */
  activeSettlements: readonly string[];
  /** Adjacent settlement pairs from the region bake. */
  adjacency: readonly (readonly [string, string])[];
  /** Port pairs connected by sea lanes, with route length in tiles (and 1 for a deep-water lane). */
  seaLanes: readonly SeaLaneInput[];
  map?: WorldMap | null;
  /** Settlement id → [col, row] (from tiles.meta.json). */
  settlementTiles?: Readonly<Record<string, readonly [number, number]>>;
  army?: ArmyRules;
  battle?: BattleRules;
  siege?: SiegeRules;
  war?: WarRules;
  independent?: { spawnChanceBp: number; maxPerRegion: number };
  sailTilesPerTurn?: number;
  startingCharacters?: readonly CharacterRecord[];
  names?: readonly Names[];
  characterRules?: CharacterRules;
  traits?: readonly Trait[];
  retinue?: readonly Retinue[];
  governor?: GovernorRules;
  agents?: AgentRules;
  fog?: FogRules;
  knowledgeRules?: KnowledgeRules;
  knowledge?: KnowledgeData;
  diplomacy?: DiplomacyRules;
  attitude?: AttitudeRules;
  memory?: MemoryRules;
  startingTreaties?: readonly Treaty[];
  authorities?: readonly ReligiousAuthority[];
  faithForms?: readonly FaithForm[];
  holySites?: readonly HolySite[];
  religiousOrders?: readonly ReligiousOrder[];
  holyCalls?: readonly HolyCall[];
  movementDefs?: readonly MovementDef[];
  claimants?: readonly Claimant[];
  faith?: FaithRules;
  stories?: readonly StoryEvent[];
  startingFleets?: readonly StartingFleet[];
  technologies?: readonly Technology[];
  tech?: TechRules;
  worldEvents?: readonly WorldEventDef[];
  ambitions?: readonly Ambition[];
  ambitionRules?: AmbitionRules;
  crises?: readonly Crisis[];
  crisisRules?: CrisisRules;
  religion?: ReligionRules;
  monuments?: readonly Monument[];
  monumentRules?: MonumentRules;
}

/** Defaults matching balance.json, for worlds built without battle or siege rules (economy-only tests). */
export const DEFAULT_BATTLE_RULES: BattleRules = {
  maxRounds: 12,
  meleeDivisor: 8,
  missileDivisor: 20,
  chargeDivisor: 10,
  randomPct: [80, 120],
  matchupPct: [190, 150, 120, 70, 140, 125, 120],
  flankCapPct: 25,
  forestCoverPct: 30,
  riverAttackPct: 80,
  stancePct: [115, 110, 100, 100, 90, 85, 90, 100],
  routBasePct: 10,
  pursuitPct: 10,
  mountedDamagePct: 450,
  leaderPctPerCommand: 4,
  mountedToughnessPct: 300,
  defeatsToBreak: 3,
  hugeArmyMen: 2400,
  wearinessTurns: 4,
  wearinessMorale: 2,
  scatterPctPerDefeat: 10,
  scatterMaxPct: 40,
  wallMissilePct: [0, 10, 15, 20, 25, 30],
  fearMorale: [3, 1],
  unarmouredMaxArmour: 2,
  carryOverPct: 75,
  faceOpposite: 1,
};
export const DEFAULT_SIEGE_RULES: SiegeRules = {
  wallPct: [100, 120, 140, 170, 200, 220],
  wallFloorPct: 110,
  equipmentPctPerPoint: 10,
  equipmentPerTurn: [1, 2],
  supplyYears: 2,
  starvationBp: 1000,
  storeFarmBpPerYear: 4000,
  storesLessPctByTier: [0, 0, 0, 0, 0, 50, 100],
  insideArmyUse: 1,
  hungerMorale: 1,
  surrenderAfterTurns: 4,
  equipmentNeeded: [0, 1, 2, 3, 4, 5],
  equipmentPerSiegeUnit: 2,
  occupyOrderBp: 1500,
  sackOrderBp: 4000,
  conquestYears: 5,
  sackCoinPerPopMilli: 400,
  sackPopulationBp: 2000,
  sackMemoryYears: 20,
  massacrePopulationBp: 9000,
  massacreOrderBp: 1000,
  massacreMemoryYears: 60,
  petrifiedOrderBp: 1000,
  petrifiedYears: 8,
  experiencePerWin: 1,
  reinforceMaxArmies: 4,
};

/** Defaults used by economy-only tests that build a world without army rules. */
export const DEFAULT_ARMY_RULES: ArmyRules = {
  maxUnits: 20,
  movementPoints: [1200, 1800, 800],
  terrainCost: [200, 200, 200, 300, 300, 400, 300, 500, 400, 300, 600],
  snowCostPct: 150,
  riverCrossingCost: 600,
  fleetMovement: 4000,
  battleCostPct: 25,
  attritionBp: [300, 500],
  captainCommand: [1, 3],
};

/** Each placed settlement's tile index on the map (row × columns + column). */
function tilesOf(
  settlementIds: readonly string[],
  map: WorldMap | null,
  settlementTiles: WorldInput['settlementTiles'],
): Record<string, number> {
  const out: Record<string, number> = {};
  const cols = map?.cols ?? 0;
  for (const id of settlementIds) {
    const t = settlementTiles?.[id];
    if (t) out[id] = t[1] * cols + t[0];
  }
  return out;
}

/**
 * The same world with a map (speed pass): the map changes nothing else, so a world built before
 * the map arrived need not be built again. Exactly what `buildWorld` gives for the same input
 * with this map.
 */
export function withMap(
  world: World,
  map: WorldMap,
  settlementTiles: WorldInput['settlementTiles'],
): World {
  return { ...world, map, settlementTile: tilesOf(world.settlementIds, map, settlementTiles) };
}

const stepRows = new WeakMap<World, Map<string, ReadonlyMap<string, number>>>();

/**
 * Region steps from one settlement to every settlement it can reach over land borders (0 for
 * itself; a settlement that is missing cannot be reached). Worked out when first asked for and
 * remembered per world: the game asks from capitals only (distance to the capital), so the
 * table of all pairs that used to be built at the start is not needed. Undefined when `from` is
 * not a settlement of this world.
 */
export function stepsFrom(world: World, from: string): ReadonlyMap<string, number> | undefined {
  if (!world.neighbours[from]) return undefined;
  let rows = stepRows.get(world);
  if (!rows) stepRows.set(world, (rows = new Map()));
  let row = rows.get(from);
  if (!row) {
    const dist = new Map<string, number>([[from, 0]]);
    let frontier = [from];
    for (let d = 1; frontier.length; d++) {
      const next: string[] = [];
      for (const f of frontier)
        for (const n of world.neighbours[f] ?? []) {
          if (dist.has(n)) continue;
          dist.set(n, d);
          next.push(n);
        }
      frontier = next;
    }
    rows.set(from, (row = dist));
  }
  return row;
}

function byId<T extends { id: string }>(list: readonly T[]): Record<string, T> {
  const out: Record<string, T> = {};
  for (const x of [...list].sort((a, b) => compareIds(a.id, b.id))) out[x.id] = x;
  return out;
}

export function buildWorld(input: WorldInput): World {
  const active = new Set(input.activeSettlements);
  const settlements = byId(input.settlements.filter((s) => active.has(s.id)));
  const settlementIds = stableIds(settlements);
  const adj: Record<string, string[]> = {};
  for (const id of settlementIds) adj[id] = [];
  for (const [a, b] of input.adjacency) {
    if (!adj[a] || !adj[b] || a === b) continue;
    if (!adj[a].includes(b)) adj[a].push(b);
    if (!adj[b].includes(a)) adj[b].push(a);
  }
  for (const id of settlementIds) adj[id]!.sort(compareIds);

  // Land trade partners: every settlement within a few region steps (speed pass: found by a short
  // walk from each settlement, where a table of the steps between all pairs of settlements,
  // 2.3 million entries for the whole world, used to be built first).
  const links: Record<string, TradeLink[]> = {};
  const maxLand = input.rules.tradeLinkMaxSteps + 3; // reach grows with road level; filtered per turn
  for (const from of settlementIds) {
    const dist = new Map<string, number>([[from, 0]]);
    let frontier = [from];
    for (let d = 1; d <= maxLand && frontier.length; d++) {
      const next: string[] = [];
      for (const f of frontier)
        for (const n of adj[f]!) {
          if (dist.has(n)) continue;
          dist.set(n, d);
          next.push(n);
        }
      frontier = next;
    }
    const list: TradeLink[] = [];
    for (const [to, d] of dist)
      if (to !== from) list.push({ to, kind: 'land', seaTiles: 0, steps: d });
    links[from] = list.sort((x, y) => compareIds(x.to, y.to));
  }
  // Sea lanes: each port keeps only its nearest few (ties broken by id).
  // Coastal and deep-water lanes are chosen separately, so ocean routes never crowd out the
  // coastal partners of realms without deep-water skill.
  const lanesOf: Record<string, TradeLink[]> = {};
  for (const [a, b, tiles, deepFlag] of input.seaLanes) {
    if (!links[a] || !links[b] || tiles > input.rules.seaTradeMaxTiles) continue;
    const deep = deepFlag === 1;
    (lanesOf[a] ??= []).push({ to: b, kind: 'sea', seaTiles: tiles, ...(deep ? { deep } : {}) });
    (lanesOf[b] ??= []).push({ to: a, kind: 'sea', seaTiles: tiles, ...(deep ? { deep } : {}) });
  }
  for (const id of settlementIds) {
    const all = (lanesOf[id] ?? []).sort(
      (x, y) => x.seaTiles - y.seaTiles || compareIds(x.to, y.to),
    );
    const near = all.filter((l) => !l.deep).slice(0, input.rules.seaLanesPerPort);
    const deep = all
      .filter((l) => l.deep && !near.some((n) => n.to === l.to))
      .slice(0, input.rules.seaLanesPerPort);
    links[id]!.push(...near, ...deep);
  }
  for (const id of settlementIds) {
    links[id]!.sort((x, y) => compareIds(x.to, y.to) || compareIds(x.kind, y.kind));
  }

  // (Without their numbers, as in small test worlds, there are no monuments.)
  const monuments = input.monumentRules
    ? [...(input.monuments ?? [])]
        .filter((m) => settlements[m.settlement])
        .sort((a, b) => compareIds(a.id, b.id))
    : [];

  return {
    monuments,
    monumentAt: Object.fromEntries(monuments.map((m) => [m.settlement, m])),
    ...(input.monumentRules ? { monumentRules: input.monumentRules } : {}),
    retiredLandmarks: new Set(monuments.flatMap((m) => (m.replaces ? [m.replaces] : []))),
    rules: input.rules,
    settlements,
    settlementIds,
    buildings: byId(input.buildings),
    units: byId(
      input.units.map((u) => ({
        ...u,
        cost: Math.trunc((u.cost * input.rules.unitCostPct) / 100),
        upkeep: Math.trunc((u.upkeep * input.rules.unitUpkeepPct) / 100),
      })),
    ),
    resources: byId(input.resources),
    cultures: byId(input.cultures),
    factions: byId(input.factions),
    neighbours: adj,
    tradeLinks: links,
    map: input.map ?? null,
    settlementTile: tilesOf(settlementIds, input.map ?? null, input.settlementTiles),
    army: input.army ?? DEFAULT_ARMY_RULES,
    battle: input.battle ?? DEFAULT_BATTLE_RULES,
    siege: input.siege ?? DEFAULT_SIEGE_RULES,
    war: input.war ?? { peaceMinYears: 2, wearinessYears: 8, losingLossPct: 130 },
    independent: input.independent ?? { spawnChanceBp: 300, maxPerRegion: 1 },
    seaLanes: (() => {
      const out: Record<string, { to: string; tiles: number; deep: boolean }[]> = {};
      for (const [a, b, tiles, deepFlag] of input.seaLanes) {
        if (!links[a] || !links[b]) continue;
        const deep = deepFlag === 1;
        (out[a] ??= []).push({ to: b, tiles, deep });
        (out[b] ??= []).push({ to: a, tiles, deep });
      }
      for (const id of sortedIds(out))
        out[id]!.sort(
          (x, y) => x.tiles - y.tiles || compareIds(x.to, y.to) || Number(x.deep) - Number(y.deep),
        );
      return out;
    })(),
    sailTilesPerTurn: input.sailTilesPerTurn ?? 120,
    startingCharacters: input.startingCharacters ?? [],
    names: (() => {
      const out: Record<string, { male: readonly string[]; female: readonly string[] }> = {};
      for (const n of [...(input.names ?? [])].sort((a, b) => (a.culture < b.culture ? -1 : 1)))
        out[n.culture] = { male: n.male, female: n.female };
      return out;
    })(),
    characterRules: input.characterRules ?? DEFAULT_CHARACTER_RULES,
    governor: input.governor ?? DEFAULT_GOVERNOR_RULES,
    agents: input.agents ?? DEFAULT_AGENT_RULES,
    fog: input.fog ?? DEFAULT_FOG_RULES,
    ...(input.knowledgeRules ? { knowledgeRules: input.knowledgeRules } : {}),
    ...(input.knowledge ? { knowledge: input.knowledge } : {}),
    diplomacy: input.diplomacy ?? DEFAULT_DIPLOMACY_RULES,
    attitude: input.attitude ?? DEFAULT_ATTITUDE_RULES,
    memory: input.memory ?? DEFAULT_MEMORY_RULES,
    startingTreaties: input.startingTreaties ?? [],
    authorities: input.authorities ?? [],
    faithForms: input.faithForms ?? [],
    holySites: input.holySites ?? [],
    religiousOrders: input.religiousOrders ?? [],
    holyCalls: input.holyCalls ?? [],
    movementDefs: input.movementDefs ?? [],
    claimants: input.claimants ?? [],
    faith: input.faith ?? DEFAULT_FAITH_RULES,
    stories: byId(input.stories ?? []),
    startingFleets: input.startingFleets ?? [],
    technologies: byId(input.technologies ?? []),
    tech: input.tech ?? DEFAULT_TECH_RULES,
    worldEvents: byId(input.worldEvents ?? []),
    ambitions: byId(input.ambitions ?? []),
    ambitionRules: input.ambitionRules ?? DEFAULT_AMBITION_RULES,
    crises: byId(input.crises ?? []),
    crisisRules: input.crisisRules ?? DEFAULT_CRISIS_RULES,
    religion: input.religion ?? DEFAULT_RELIGION_RULES,
    traits: byId(
      (input.traits ?? []).map((t) => ({
        ...t,
        compiled: t.triggers.map((g) => ({
          when: g.when,
          cond: parseCondition(g.if),
          chanceBp: g.chanceBp,
          gain: g.gain,
        })),
      })),
    ),
    retinue: byId(
      (input.retinue ?? []).map((r) => ({
        ...r,
        compiled: r.gainedBy.map((g) => ({
          when: g.when,
          cond: parseCondition(g.if),
          chanceBp: g.chanceBp,
        })),
      })),
    ),
  };
}

/** May this faction cross open ocean? Deep-water cultures start with the skill (brief §5.8). */
export function canSailDeep(
  world: World,
  faction: string,
  state?: { factions: Readonly<Record<string, { techs?: readonly string[] }>> },
): boolean {
  if (state?.factions[faction]?.techs?.includes('ocean_navigation')) return true;
  const culture = world.factions[faction]?.culture;
  return culture ? (world.cultures[culture]?.deepWater ?? false) : false;
}
