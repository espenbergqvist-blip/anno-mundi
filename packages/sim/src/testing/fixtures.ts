/** Small hand-made world for unit tests: real balance numbers and building chains, made-up places. */
import { readFileSync } from 'node:fs';
import {
  BalanceSchema,
  BuildingFileSchema,
  type Faction,
  type Settlement,
  type Unit,
  type Culture,
  type Monument,
} from '../data/schemas.ts';
import { characterRulesFrom } from '../characters/rules.ts';
import { armyRulesFrom, economyRulesFrom, type EconomyRules } from '../economy/rules.ts';
import { battleRulesFrom } from '../battle/resolver.ts';
import { siegeRulesFrom } from '../military/combat.ts';
import { warRulesFrom } from '../military/war.ts';
import {
  FLAG,
  MAP_COLS,
  MAP_ROWS,
  MAP_TILES,
  TERRAIN_ID,
  TERRAIN_KEYS,
} from '../data/mapFormat.ts';
import { NO_SNOW } from '../climate.ts';
import { buildWorld, type World, type WorldMap } from '../economy/world.ts';
import { monumentRulesFrom } from '../monuments/rules.ts';
import { newGame } from '../newGame.ts';
import type { GameState } from '../state.ts';

const read = (p: string) =>
  JSON.parse(readFileSync(new URL(`../../../../data/${p}`, import.meta.url), 'utf8'));
export const balance = BalanceSchema.parse(read('balance.json'));
export const buildings = BuildingFileSchema.parse(read('buildings/buildings.json'));
/** Unit prices as written in the unit data (×100%), so formula tests read the data's numbers directly. */
export const rules = { ...economyRulesFrom(balance), unitCostPct: 100, unitUpkeepPct: 100 };
export const WINTER = [2000, 4500, 2500, 1000];

const est = { status: 'estimated' as const, sourceIds: [], note: 'test' };
function settlement(id: string, o: Partial<Settlement>): Settlement {
  return {
    id,
    name: id.toUpperCase(),
    localNames: [],
    modernName: id,
    lat: 40,
    lon: 10,
    regionName: id,
    type: 'city',
    tier: 3,
    gamePopulation: 3000,
    historicalPopulationEstimate: null,
    owner1000: 'alpha',
    localPolityName: null,
    culture: 'latin_west',
    religionShares: { latin_christianity: 10000 },
    startingBuildings: [['core_government', 3]],
    resources: [],
    isPort: false,
    onRiver: false,
    wallLevel: 0,
    isCapital: false,
    heartlandOf: [],
    greatCity: false,
    foundedYear: null,
    provenance: est,
    fieldProvenance: {
      gamePopulation: est,
      owner1000: est,
      foundedYear: est,
      religionShares: est,
      localNames: est,
    },
    ...o,
  };
}

export const settlements: Settlement[] = [
  settlement('aa', {
    isCapital: true,
    isPort: true,
    resources: ['iron'],
    startingBuildings: [
      ['core_government', 3],
      ['ports', 1],
      ['markets', 1],
    ],
  }),
  settlement('bb', { gamePopulation: 1500, tier: 2, startingBuildings: [['core_government', 2]] }),
  settlement('cc', {
    owner1000: 'independent',
    localPolityName: 'Free town of CC',
    resources: ['wine'],
  }),
  settlement('dd', {
    owner1000: 'beta',
    isCapital: true,
    isPort: true,
    culture: 'arab_andalusi',
    religionShares: { sunni_islam: 8000, latin_christianity: 1500, judaism: 500 },
    startingBuildings: [
      ['core_government', 3],
      ['ports', 1],
    ],
  }),
];

export const cultures: Culture[] = [
  {
    id: 'latin_west',
    name: 'Latin',
    successionLaw: 'primogeniture',
    comingOfAge: 14,
    castleName: 'castle',
    learningBuildingName: 'School',
    hasHorses: true,
    hasCamels: false,
    hasElephants: false,
    deepWater: false,
    uniqueBuilding: null,
    provenance: est,
  },
  {
    id: 'arab_andalusi',
    name: 'Arab',
    successionLaw: 'designation',
    comingOfAge: 15,
    castleName: 'qalʿa',
    learningBuildingName: 'Madrasa',
    hasHorses: true,
    hasCamels: true,
    hasElephants: false,
    deepWater: false,
    uniqueBuilding: null,
    provenance: est,
  },
];

function faction(id: string, capital: string, culture: string, religion: string): Faction {
  return {
    id,
    name: id,
    endonyms: [],
    tier: 'playable',
    culture,
    religion,
    religionSubtype: null,
    capital,
    heartland: [capital],
    rivals: [],
    personality: 'mercantile',
    successionLaw: null,
    lineage: 'patrilineal',
    femaleRulersAllowed: false,
    color: '#123456',
    provenance: { ...est, note: '[U] test' },
  };
}
export const factions: Faction[] = [
  faction('alpha', 'aa', 'latin_west', 'latin_christianity'),
  faction('beta', 'dd', 'arab_andalusi', 'sunni_islam'),
];

function unit(
  id: string,
  culture: string,
  cost: number,
  upkeep: number,
  men: number,
  recruitFrom: [string, number],
  tags: Unit['tags'],
): Unit {
  return {
    id,
    name: id,
    culture,
    men,
    attack: 5,
    defence: 5,
    armour: 2,
    morale: 6,
    missile: 0,
    charge: 2,
    upkeep,
    cost,
    turns: 1,
    tags,
    recruitFrom,
    description: 'A test unit for unit tests only.',
    provenance: est,
  };
}
export const units: Unit[] = [
  unit('lw_levy', 'latin_west', 200, 60, 150, ['barracks', 1], ['infantry', 'levy']),
  unit('lw_spear', 'latin_west', 400, 120, 120, ['barracks', 2], ['infantry', 'spear']),
  unit('lw_knights', 'latin_west', 1000, 300, 60, ['stables', 2], ['cavalry', 'heavy']),
  unit('aa_levy', 'arab_andalusi', 220, 70, 150, ['barracks', 1], ['infantry', 'levy']),
  { ...unit('lw_ship', 'latin_west', 500, 100, 80, ['ports', 1], ['naval']), capacity: 3 },
  { ...unit('aa_ship', 'arab_andalusi', 500, 100, 80, ['ports', 1], ['naval']), capacity: 3 },
];

/** Test map rows: 288 ≈ equator, 108 ≈ 45°N, 48 ≈ 60°N (0.25° tiles from 72°N). */
export const EQUATOR_ROW = 288;
export const ROW_45 = 107;
export const ROW_60 = 47;
/** Settlement tiles on row 200 (≈ 22°N): aa at col 100, bb 110, cc 120, dd 130. */
export const SETTLEMENT_ROW = 200;

/** A plain map: plains everywhere, a mountain wall at col 115 (rows 190–210, gap at row 200 removed), a river edge east of col 105 on row 202, a lake at col 125 row 205, harbour water at (98, 203) and (132, 203), tundra that snows at rows 40–60. */
export function testMap(): WorldMap {
  const terrain = new Uint8Array(MAP_TILES).fill(TERRAIN_ID.plains);
  const flags = new Uint8Array(MAP_TILES);
  const snowTier = new Uint8Array(MAP_TILES).fill(NO_SNOW);
  for (let r = 190; r <= 210; r++)
    if (r !== 200) terrain[r * MAP_COLS + 115] = TERRAIN_ID.high_mountains;
  flags[202 * MAP_COLS + 105] = (flags[202 * MAP_COLS + 105] ?? 0) | FLAG.riverEast;
  terrain[205 * MAP_COLS + 125] = TERRAIN_ID.lake;
  // Little harbours beside the ports aa (100, 200) and dd (130, 200) for fleets (Phase 6b).
  terrain[203 * MAP_COLS + 98] = TERRAIN_ID.coastal_water;
  terrain[203 * MAP_COLS + 132] = TERRAIN_ID.coastal_water;
  for (let r = 40; r <= 60; r++) for (let c = 0; c < MAP_COLS; c++) snowTier[r * MAP_COLS + c] = 0;
  // The real baked table (no trigonometry in sim, even in tests).
  const rowWidthPct = (read('map/tiles.meta.json') as { rowWidthPct: number[] }).rowWidthPct;
  const region = new Uint16Array(MAP_TILES);
  // Regions: aa owns cols 95–104, bb 105–114, cc 116–124, dd 126–135, rows 190–210.
  const spans: [number, number, number][] = [
    [95, 104, 1],
    [105, 114, 2],
    [116, 124, 3],
    [126, 135, 4],
  ];
  for (const [a, b, k] of spans)
    for (let r = 190; r <= 210; r++) for (let c = a; c <= b; c++) region[r * MAP_COLS + c] = k;
  return {
    cols: MAP_COLS,
    rows: MAP_ROWS,
    terrain,
    flags,
    region,
    terrainKeys: TERRAIN_KEYS,
    rowWidthPct,
    snowTier,
    regionSettlement: [null, 'aa', 'bb', 'cc', 'dd'],
    riverEastFlag: FLAG.riverEast,
    riverSouthFlag: FLAG.riverSouth,
  };
}

let cachedMap: WorldMap | null = null;

const testNames = [
  {
    culture: 'latin_west',
    male: ['Odo', 'Hugh', 'Robert', 'Henry', 'Otto'],
    female: ['Emma', 'Agnes', 'Bertha', 'Judith', 'Matilda'],
    provenance: est,
  },
  {
    culture: 'arab_andalusi',
    male: ['Ali', 'Hasan', 'Yusuf', 'Ziri', 'Umar'],
    female: ['Fatima', 'Aisha', 'Zaynab', 'Asma', 'Subh'],
    provenance: est,
  },
];

export function testWorld(
  withRules: EconomyRules = rules,
  extra: Partial<Parameters<typeof buildWorld>[0]> = {},
): World {
  return buildWorld({
    rules: withRules,
    settlements,
    buildings,
    units,
    resources: [
      { id: 'iron', baseValue: 40 },
      { id: 'wine', baseValue: 40 },
    ],
    cultures,
    factions,
    activeSettlements: settlements.map((s) => s.id),
    adjacency: [
      ['aa', 'bb'],
      ['bb', 'cc'],
      ['cc', 'dd'],
    ],
    seaLanes: [['aa', 'dd', 120]],
    map: (cachedMap ??= testMap()),
    settlementTiles: {
      aa: [100, SETTLEMENT_ROW],
      bb: [110, SETTLEMENT_ROW],
      cc: [120, SETTLEMENT_ROW],
      dd: [130, SETTLEMENT_ROW],
    },
    army: armyRulesFrom(balance),
    battle: battleRulesFrom(balance),
    siege: siegeRulesFrom(balance),
    war: warRulesFrom(balance),
    independent: { spawnChanceBp: 0, maxPerRegion: 1 },
    names: testNames,
    characterRules: characterRulesFrom(balance),
    ...extra,
  });
}

/** Phase 19: a monument for the test world. */
export function testMonument(settlement: string, o: Partial<Monument> = {}): Monument {
  return {
    id: `m_${settlement}`,
    name: `Monument of ${settlement}`,
    localName: null,
    settlement,
    region: 'europe',
    rank: 'local',
    lat: 40,
    lon: 10,
    km: 0,
    standing: false,
    begun: 1000,
    finished: 1050,
    datesApprox: false,
    builder: null,
    kind: 'tower',
    faiths: [],
    effects: { main: 'orderBp', minor: null },
    why: 'A test effect.',
    history: 'A monument used by unit tests, and by nothing else in the game.',
    provenance: est,
    ...o,
  };
}
export const monumentWorld = (monuments: Monument[]): World =>
  testWorld(rules, { monuments, monumentRules: monumentRulesFrom(balance) });

export function testGame(
  world = testWorld(),
  seed = 1,
  factionId: string | null = 'alpha',
): GameState {
  return newGame(world, {
    scenarioId: 'test',
    seed,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: WINTER,
    players: [{ id: 'p1', factionId }],
    startingTreasury: { alpha: 5000, beta: 3000 },
  });
}
