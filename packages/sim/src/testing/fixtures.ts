/** Small hand-made world for unit tests: real balance numbers and building chains, made-up places. */
import { readFileSync } from 'node:fs';
import {
  BalanceSchema,
  BuildingFileSchema,
  type Faction,
  type Settlement,
  type Unit,
  type Culture,
} from '../data/schemas.ts';
import { economyRulesFrom } from '../economy/rules.ts';
import { buildWorld, type World } from '../economy/world.ts';
import { newGame } from '../newGame.ts';
import type { GameState } from '../state.ts';

const read = (p: string) =>
  JSON.parse(readFileSync(new URL(`../../../../data/${p}`, import.meta.url), 'utf8'));
export const balance = BalanceSchema.parse(read('balance.json'));
export const buildings = BuildingFileSchema.parse(read('buildings/buildings.json'));
export const rules = economyRulesFrom(balance);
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
];

export function testWorld(): World {
  return buildWorld({
    rules,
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
  });
}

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
