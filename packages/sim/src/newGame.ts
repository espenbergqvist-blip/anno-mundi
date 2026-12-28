import { startingKnowledge } from './knowledge.ts';
import { byLevel } from './difficulty.ts';
import { turnsForYears, type Pacing } from './calendar.ts';
import { rollWinterSeverity, validateSeverityWeights } from './climate.ts';
import { initialCharacters } from './characters/life.ts';
import { raiseGuard } from './characters/posts.ts';
import { movementOf } from './military/armyCommands.ts';
import { startWar } from './military/war.ts';
import { emptyRelation, pairKey, withRelation } from './diplomacy/relations.ts';
import { orderBreakdown } from './economy/formulas.ts';
import type { FactionState, GarrisonUnit, SettlementState } from './economy/state.ts';
import type { World } from './economy/world.ts';
import { seedRng } from './rng.ts';
import { SAVE_VERSION, type Difficulty, type GameState, type PlayerSlot } from './state.ts';
import { sortedIds, stableIds } from './util/sortedIds.ts';
import { inContact } from './diplomacy/reach.ts';
import { launchShip } from './military/fleets.ts';
import { EMPTY_FAITH } from './religion/faithState.ts';
import { startFaith } from './religion/faith.ts';
import { refreshMonuments, startingMonument } from './monuments/monuments.ts';
import { refreshTechBonus, startingTechs } from './tech/tech.ts';
import type { Campaign } from './victory.ts';
import { inCulture } from './culture.ts';
import { seatsProblem, type SessionInfo } from './seats.ts';
import { religionOf } from './religion/realmReligion.ts';

export interface NewGameConfig {
  scenarioId: string;
  seed: number;
  pacing: Pacing;
  startYear: number;
  /** balance.json `climate.winterSeverityBp`. */
  winterSeverityBp: readonly number[];
  /** balance.json `climate.snowShiftMax` (Phase 17a); none when left out. */
  snowShiftMax?: number;
  players: PlayerSlot[];
  /** Starting coin per faction (scenario file). */
  startingTreasury: Readonly<Record<string, number>>;
  /** Campaign (Phase 7): Short or Long (both to 1500; Phase 17d: Short in turns of a year and a half). */
  campaign?: Campaign;
  /** Difficulty (Phase 7): computer income bonus and aggression; default Normal. */
  difficulty?: { level: Difficulty; aiIncomePct: number; aiAggressionPct: number };
  /**
   * Phase 17c-3 (J3): realms start knowing only the world their people knew in 1000 (needs the map
   * and `world.knowledge`). Fixed for the game.
   */
  historicalMaps?: boolean;
  /** Multiplayer (19 December 2026): online or on one computer, and the turn time limit. */
  session?: SessionInfo;
}

/** The culture's cheapest infantry unit recruitable from barracks level 1, used for starting garrisons. */
export function basicInfantry(world: World, culture: string): string | null {
  let best: string | null = null;
  for (const id of stableIds(world.units)) {
    const u = world.units[id]!;
    if (
      !inCulture(world, culture, u.culture) ||
      !u.tags.includes('infantry') ||
      u.recruitFrom[0] !== 'barracks' ||
      u.recruitFrom[1] !== 1
    )
      continue;
    if (best === null || u.cost < world.units[best]!.cost) best = id;
  }
  return best;
}

/** Builds turn 0 of a scenario from static data: owners, populations, buildings, garrisons, treasuries. */
/**
 * A settlement as it stood in 1000: owner, buildings, garrison of its culture's basic infantry and
 * faiths from data. Used by newGame and by the save migration that adds new settlements (Phase 9).
 */
export function initialSettlement(
  world: World,
  id: string,
  ownerOverride?: string,
): SettlementState {
  const s = world.settlements[id]!;
  const buildings: Record<string, number> = {};
  for (const [chain, level] of [...s.startingBuildings].sort((a, b) => (a[0] < b[0] ? -1 : 1)))
    buildings[chain] = level;
  const owner = ownerOverride ?? s.owner1000;
  const culture = world.factions[owner]?.culture ?? s.culture;
  const levy = basicInfantry(world, culture);
  const garrison: GarrisonUnit[] = [];
  const count = world.rules.startGarrisonUnitsByTier[s.tier - 1] ?? 1;
  // Dormant (uninhabited) settlements have no garrison until they are settled (Phase 7).
  if (levy && !s.dormant)
    for (let i = 0; i < count; i++) garrison.push({ unit: levy, men: world.units[levy]!.men });
  const monument = startingMonument(world, id);
  const religion: Record<string, number> = {};
  for (const r of sortedIds(s.religionShares)) religion[r] = s.religionShares[r]!;
  return {
    owner,
    independentName: owner === 'independent' ? (s.localPolityName ?? s.name) : null,
    type: s.type,
    tier: s.tier,
    population: s.gamePopulation,
    taxRate: 1,
    buildings,
    buildQueue: [],
    recruitQueue: [],
    garrison,
    religion,
    order: 0,
    rioting: false,
    siege: null,
    conquest: null,
    governor: null,
    governorBonus: null,
    builtThisYear: 0,
    infiltrated: null,
    ...(s.dormant ? { dormant: true } : {}),
    ...(monument ? { monument } : {}),
  };
}

export function newGame(world: World, config: NewGameConfig): GameState {
  if (config.players.length === 0) throw new Error('at least one player slot is required');
  // Multiplayer: every realm has at most one player.
  const seats = seatsProblem(config.players);
  if (seats) throw new Error(`players: ${seats}`);
  const weightsProblem = validateSeverityWeights(config.winterSeverityBp);
  if (weightsProblem) throw new Error(`winterSeverityBp: ${weightsProblem}`);
  const [winterSeverity, rngAfterWinter] = rollWinterSeverity(
    seedRng(config.seed),
    config.winterSeverityBp,
  );

  const settlements: Record<string, SettlementState> = {};
  for (const id of world.settlementIds) settlements[id] = initialSettlement(world, id);

  const factions: Record<string, FactionState> = {};
  const owners = new Set(
    world.settlementIds.map((id) => settlements[id]!.owner).filter((o) => o !== 'independent'),
  );
  for (const f of [...owners].sort()) {
    factions[f] = {
      treasury: config.startingTreasury[f] ?? 0,
      negativeTurns: 0,
      bankrupt: false,
      lastIncome: 0,
      lastExpenses: 0,
    };
  }
  for (const p of config.players) {
    if (p.factionId !== null && !factions[p.factionId])
      throw new Error(`player faction ${p.factionId} holds nothing in this scenario`);
  }
  // Owner request (6 December 2026): a human realm starts with more coin on Easy, less on Very hard.
  const startPct = byLevel(world.rules.playerStartCoinPct, config.difficulty?.level, 100);
  for (const p of config.players)
    if (p.factionId && factions[p.factionId] && startPct !== 100)
      factions[p.factionId] = {
        ...factions[p.factionId]!,
        treasury: Math.trunc((factions[p.factionId]!.treasury * startPct) / 100),
      };
  for (const id of world.settlementIds)
    settlements[id]!.order = orderBreakdown(world, settlements, factions, id).total;
  const people = initialCharacters(world, sortedIds(factions), config.startYear, rngAfterWinter);
  const rng = people.rng;

  const start: GameState = {
    meta: {
      saveVersion: SAVE_VERSION,
      scenarioId: config.scenarioId,
      seed: config.seed,
      // Owner decision (Phase 17d): the short campaign plays 1000–1500 in turns of a year and a half.
      pacing: config.campaign === 'short' ? '18m' : config.pacing,
      startYear: config.startYear,
      turn: 0,
      winterSeverity,
      nextArmyId: 1,
      nextCharacterId: people.nextCharacterId,
      nextAgentId: 1,
      nextDealId: 1,
      nextFleetId: 1,
      campaign: config.campaign ?? 'long',
      humanFactions: config.players.flatMap((p) => (p.factionId ? [p.factionId] : [])),
      ...(config.historicalMaps ? { historicalMaps: true } : {}),
      ...(config.session ? { session: { ...config.session } } : {}),
    },
    rules: {
      winterSeverityBp: [...config.winterSeverityBp],
      ...(config.snowShiftMax ? { snowShiftMax: config.snowShiftMax } : {}),
      difficulty: config.difficulty?.level ?? 'normal',
      aiIncomePct: config.difficulty?.aiIncomePct ?? 0,
      aiAggressionPct: config.difficulty?.aiAggressionPct ?? 100,
    },
    rng,
    players: config.players.map((p) => ({ ...p })),
    factions,
    settlements,
    armies: {},
    wars: [],
    warInfo: {},
    sackMemory: [],
    characters: people.characters,
    courts: people.courts,
    agents: {},
    intel: {},
    relations: {},
    reputation: {},
    offers: [],
    sanctionedWars: [],
    story: { fired: {}, pending: [] },
    fleets: {},
    history: { flags: [], plague: {} },
    ambitions: { baseline: {}, steps: {} },
    crises: {},
    policies: {},
    faith: EMPTY_FAITH,
  };
  let placed = placeRoyals(world, startingDiplomacy(world, start), config.startYear);
  // Fleets of 1000 (Phase 6b), in the harbours of ports the realm holds.
  for (const f of world.startingFleets) {
    if (placed.settlements[f.port]?.owner !== f.faction) continue;
    for (const ship of f.ships) placed = launchShip(world, placed, f.port, ship);
  }
  // Technologies of 1000 (Phase 7): what each culture group knew, with their settlement effects.
  const withTech: GameState['factions'] = {};
  for (const f of sortedIds(placed.factions))
    withTech[f] = { ...placed.factions[f]!, techs: startingTechs(world, f) };
  // Phase 18b: religious leaders, holy sites and the first year's pilgrims.
  placed = refreshMonuments(world, placed);
  placed = refreshTechBonus(world, startFaith(world, { ...placed, factions: withTech }));
  // Fleets of 1000 are ready to sail on the first turn.
  const fleets: GameState['fleets'] = {};
  for (const id of sortedIds(placed.fleets))
    fleets[id] = { ...placed.fleets[id]!, movement: world.army.fleetMovement };
  placed = { ...placed, fleets };
  // Phase 17c-3 (J3): starting maps of the known world.
  if (config.historicalMaps && world.map && world.knowledge)
    placed = { ...placed, knowledge: startingKnowledge(world, placed, world.knowledge) };
  return placed;
}

/**
 * Treaties and wars of 1000 from data (brief §5.10); every other pair of
 * realms in contact (diplomatic reach) trades freely, as before treaties existed.
 */
export function startingDiplomacy(world: World, s0: GameState): GameState {
  let s = s0;
  const present = (f: string) => !!s.factions[f];
  // Owner request (14 December 2026): on the easier levels a war of 1000 on a human realm starts
  // as a ceasefire, so a small realm such as León has time to build before the old enemy can strike.
  // Only when the human realm is the smaller of the two (by people): a war the human is winning,
  // such as Byzantium's against Bulgaria, goes on as in history.
  const humans = new Set(s.meta.humanFactions ?? []);
  const truceYears = byLevel(world.rules.startCeasefireYears, s.rules.difficulty, 0);
  const people = (f: string) =>
    sortedIds(s.settlements).reduce(
      (n, id) => n + (s.settlements[id]!.owner === f ? s.settlements[id]!.population : 0),
      0,
    );
  const humanSmaller = (a: string, b: string) =>
    humans.has(a) !== humans.has(b) &&
    (humans.has(a) ? people(a) < people(b) : people(b) < people(a));
  for (const t of world.startingTreaties) {
    if (!present(t.a) || !present(t.b)) continue;
    if (t.stance === 'war' && truceYears > 0 && humanSmaller(t.a, t.b)) {
      s = withRelation(s, t.a, t.b, (r) => ({
        ...r,
        stance: 'ceasefire',
        ceasefireUntil: s.meta.turn + turnsForYears(truceYears, s.meta.pacing),
      }));
      continue;
    }
    if (t.stance === 'war') {
      s = startWar(s, t.a, t.b);
      continue;
    }
    s = withRelation(s, t.a, t.b, (r) => ({
      ...r,
      stance: t.stance as Exclude<typeof t.stance, 'war'>,
      overlord: t.overlord ?? null,
      tradeRights: t.tradeRights ?? true,
      marriages: t.marriages ?? 0,
    }));
  }
  const ids = sortedIds(s.factions);
  // (Speed pass: the relations are copied once and filled in, where every pair in contact used
  // to copy the whole record again. `s` shows the record as it grows, as before.)
  const relations: GameState['relations'] = { ...s.relations };
  s = { ...s, relations };
  for (let i = 0; i < ids.length; i++)
    for (let j = i + 1; j < ids.length; j++) {
      const key = pairKey(ids[i]!, ids[j]!);
      if (s.wars.includes(key)) continue;
      // Owner request (Phase 6b): only realms in contact start with trade rights.
      if (!inContact(world, s, ids[i]!, ids[j]!)) continue;
      relations[key] = { ...(relations[key] ?? emptyRelation(s.meta.turn)), tradeRights: true };
    }
  const factions = { ...s.factions };
  for (const f of ids)
    if (world.authorities.some((a) => a.religion === religionOf(world, s, f)))
      factions[f] = { ...factions[f]!, standing: 0 };
  return { ...s, factions };
}

/**
 * Owner request (Phase 4 playtest): the ruler and the heir of every realm start
 * on the map with a small guard — the ruler in the capital, the heir in
 * another of the realm's settlements (adults only).
 */
function placeRoyals(world: World, stateIn: GameState, year: number): GameState {
  let state = stateIn;
  for (const f of sortedIds(state.courts)) {
    if (!state.factions[f] || world.factions[f]?.tier === 'religious_authority') continue;
    const coa = world.cultures[world.factions[f]?.culture ?? '']?.comingOfAge ?? 16;
    const { ruler, heir } = state.courts[f]!;
    const owned = stableIds(state.settlements).filter(
      (id) => state.settlements[id]!.owner === f && world.settlementTile[id] !== undefined,
    );
    const capital = world.factions[f]?.capital;
    const home = capital && owned.includes(capital) ? capital : owned[0];
    const adult = (id: string | null) =>
      id && state.characters[id] && year - state.characters[id]!.birthYear >= coa;
    if (home && adult(ruler)) {
      const r = raiseGuard(world, state, ruler!, home);
      if (typeof r !== 'string') state = r;
    }
    const other = owned.find((id) => id !== home);
    if (other && adult(heir) && heir !== ruler) {
      const r = raiseGuard(world, state, heir!, other);
      if (typeof r !== 'string') state = r;
    }
  }
  // At the start of the game the royal guards are ready to march.
  const armies = { ...state.armies };
  for (const id of sortedIds(armies))
    armies[id] = { ...armies[id]!, movement: movementOf(world, armies[id]!.units) };
  return { ...state, armies };
}
