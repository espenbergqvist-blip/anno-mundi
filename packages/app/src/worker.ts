/// <reference lib="webworker" />
import { advisorFacts, advisorHints, pickCounsellor } from './advisor.ts';
import { ambitionsView, crisisStoriesView } from './workerAmbitions.ts';
import { faithMap, faithStoriesView, religionView } from './workerFaith.ts';
import { faithLegacy } from './workerRulings.ts';
import { prosperity, ruinYears } from './prosperity.ts';
import { shownContacts } from './workerContacts.ts';
import { joinWalks, walkedRoute } from './trails.ts';
import { concerns } from './concern.ts';
import { missingOrders, ordersPrint, type Standing } from './net/standing.ts';
import { isIdle, isIdleAgent, waitsAboard } from './idle.ts';
import { causewaySegments, type Segment } from './causeway.ts';
import { Background, Job, byMessage } from './background.ts';
import { SAVE_GZIP_LEVEL, SavePacking } from './packing.ts';
import { sameBytes } from './saveBytes.ts';
import { parsedJson, textIn } from './saveText.ts';
import * as Comlink from 'comlink';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  factionStrength,
  militarySettingsFrom,
  playTurnSteps,
  planPolicies,
  policySettingsFrom,
  type PlayTurnResult,
} from '@anno/ai';
import {
  religionOf,
  MAX_NAME_LENGTH,
  BUILT_ELSEWHERE,
  OTHER_FAITH,
  ownershipProblem,
  commandFaction,
  type SessionInfo,
  parseCommands,
  demolishCheck,
  FLAG,
  MAP_COLS,
  MAP_ROWS,
  STANCES,
  acceptsPeace,
  applyCommands,
  calmBpOf,
  battleInputs,
  besiegerOf,
  canSally,
  buildOptions,
  findPath,
  currentSnow,
  IMPASSABLE,
  enterCost,
  tileOf,
  moveStepCost,
  chebyshev,
  isHostile,
  garrisonMovement,
  movementOf,
  previewBattle,
  wallPctOf,
  stormNeeds,
  matchups,
  type SettlementState,
  warKey,
  yearsAtWar,
  agentUpkeepYear,
  tradeAllowed,
  tradeLinks,
  checkRecruit,
  buildingLevelCost,
  dateOfTurn,
  knownOwners,
  stanceOf,
  mayStormAfterBesieging,
  seaBattleSides,
  garrisonUpkeepYear,
  realmSizeUpkeep,
  growthBpYear,
  growthBreakdown,
  hashState,
  hashStateSteps,
  makeSave,
  runSteps,
  type SaveFile,
  type Steps,
  trimScars,
  trimLedger,
  type LedgerEntry,
  type ChronicleEntry,
  newGame,
  orderBreakdown,
  perTurn,
  readSave,
  readSaveSteps,
  type LoadResult,
  revoltChanceBp,
  soldiersInTown,
  migrationFlows,
  refillPopulation,
  townRevoltChanceBp,
  riotChanceBp,
  settlementIncomeYear,
  sortedIds,
  policyOf,
  stableIds,
  settlementsOf,
  armiesOf,
  unitsOfCulture,
  type CombatCommand,
  type DealItem,
  type Command,
  type GameEvent,
  type Stance,
  type GameState,
  type ArmyState,
  type Season,
  type Pacing,
  contactsOf,
  alliesOf,
  overlordOf,
  vassalsOf,
  groupOf,
  inContact,
  DIFFICULTIES,
  type Difficulty,
  goalProgress,
  greatCitiesFor,
  scoreParts,
  type ScoreParts,
  ranking,
  type Campaign,
  type Outcome,
  capitalOf,
  moveCapitalCheck,
  warnCrisis,
  policiesOf,
  turnsForYears,
  halfYearsPerTurn,
  recruitCost,
  shipCutBp,
  cutBy,
  effect,
} from '@anno/sim';
import {
  dealOptions,
  dealPreview,
  describeItem,
  faithView,
  offersView,
  storiesView,
  realmTies,
  relationsView,
  sanctionedView,
} from './workerDiplomacy.ts';
import {
  boardPlan,
  embarkOptions,
  fleetDetail,
  fleetMarkers,
  fleetOrder,
  techView,
} from './workerFleets.ts';
import { turnsAlong } from './turnsAlong.ts';
import {
  agentDetail,
  agentMarkers,
  agentOptions,
  candidates,
  characterView,
  courtView,
  nearestTown,
  planAgentRoute,
  visibleArmyIds,
  agentKindName,
} from './workerCourt.ts';
import {
  addMap,
  balance,
  balanceArray,
  balanceNumber,
  buildGameWorld,
  buildingById,
  factionById,
  landBridges,
  mapMeta,
  regionSettlement,
  regionTypes,
  religionById,
  achievementDefs,
  scenario,
  settlementById,
  unitById,
} from './staticData.ts';
import { factionColor, INDEPENDENT_COLOR, setColourBlind } from './colors.ts';
import { knowsTown, mapKnowledge, seenBy } from './workerVis.ts';
import { dressYear, unitLook, type SettlementLook } from '@anno/render';
import { townWonder, wonderNews, wondersView, wonderUpkeepYear } from './workerMonuments.ts';
import { chronicleStart, chronicleView, recordChronicle } from './chronicle.ts';
import { achievementFacts, humanRealms, metAchievements } from './achievements.ts';
import type { HallFacts } from './hall.ts';
import type { ChronicleView, WonderNews } from '@anno/ui';

/** Game-wide view sent to the screen after every change. */
export interface WorkerGameView {
  turn: number;
  year: number;
  season: 'summer' | 'winter' | null;
  pacing: Pacing;
  seed: number;
  /**
   * Goes up by one whenever the game state changes (an order, a turn, a load): what the screen
   * watches to refresh. (Speed pass: it replaced the state hash here, which took 30–60 ms to work
   * out after every order; the hash is now asked for only where it is shown or saved.)
   */
  revision: number;
  winterSeverity: number;
  /** Phase 17a (M4): this turn's snow levels per hemisphere (with the winter's shift). */
  snow: { north: number; south: number };
  /** Phase 17a (M5): causeway segments of land bridges that still stand (tile units). */
  causeways: readonly Segment[];
  playerFactionId: string | null;
  /** Hot-seat (Phase 8): every human player and whose turn it is. */
  hotseat: {
    /** `player`: the name the person typed (multiplayer), if any. */
    players: {
      id: string;
      factionId: string | null;
      name: string;
      color: string;
      player?: string;
    }[];
    active: number;
    /** Multiplayer (19 December 2026): online or one computer, and the turn time limit. */
    session: SessionInfo | null;
    /** Online: the seat this laptop plays. */
    seat: number | null;
  };
  /** The human players' realms (speed pass: income is no longer added up for every realm). */
  factions: Record<
    string,
    {
      treasury: number;
      incomePerTurn: number;
      expensesPerTurn: number;
      /** Phase 12b: where the money comes from and goes, per turn (they add up to the totals). */
      parts: { towns: number; garrisons: number; armies: number; agents: number; size: number };
    }
  >;
  owners: Record<string, string>;
  independentNames: Record<string, string | null>;
  /** Settlements under siege that the player can see (owner request, Phase 7: shown on the map). */
  besieged: string[];
  /** Phase 14b: who besieges each of those (the siege camp's colours on the 3D map). */
  besiegers: Record<string, string>;
  /** Phase 18e: siege works ready before each besieged town, in per cent (the camp on the map). */
  siegeWorks: Record<string, number>;
  /** Phase 17b-2 (N10): content and rioting towns the player can see. */
  moods: Record<string, 'content' | 'riot'>;
  /** Not yet settled (Phase 7): hidden on the map. */
  dormant: string[];
  /** Phase 17c-3 (J3): towns the player's realm has never heard of: hidden completely. */
  unknown: string[];
  /** Each realm's capital now (it can be moved: owner request, December 2026). */
  capitals: string[];
  /** The player's campaign goal and progress (Phase 7). */
  /** Design review, batch 4: quiet-turn decisions are on for the player's realm. */
  nudgeOn: boolean;
  goal:
    (ReturnType<typeof goalProgress> & { rivalNames: string[]; greatCityNames: string[] }) | null;
  /** Realms in diplomatic contact with the player (the turn summary's "Near me" filter). */
  contacts: string[];
  /** Phase 13b: who matters most to the player, for ranking "while you waited". */
  standing: { enemies: string[]; friends: string[]; neighbours: string[] };
  /** The player's settlements with nothing in their building queue (owner request). */
  idle: { id: string; name: string; tier: number }[];
  /**
   * The player's armies that have not moved this turn, with no march order and no siege; `aboard`
   * the fleet that carries it, when that lies still without a voyage.
   */
  idleArmies: {
    id: string;
    name: string;
    units: number;
    near: string;
    col: number;
    row: number;
    aboard: { fleet: string } | null;
  }[];
  /** The player's agents that have not moved or acted this turn and have no standing work. */
  idleAgents: {
    id: string;
    name: string;
    kind: string;
    clericName: string | null;
    near: string;
    col: number;
    row: number;
  }[];
  /** Phase 11: what the music follows (display only). */
  music: { atWar: boolean; siege: boolean; plague: boolean };
  /** Phase 13a: each realm's ruler now, for portraits (display only). */
  rulers: Record<
    string,
    { id: string; name: string; female: boolean; birthYear: number; traits: string[] }
  >;
  /** Victory, defeat or the campaign's end, once reached; with the final ranking. */
  outcome:
    | (Outcome & {
        ranking: { faction: string; name: string; score: number }[];
        /** Design review, batch 4: the player's score in parts, and a neighbour to try next. */
        parts: ScoreParts | null;
        neighbour: { id: string; name: string } | null;
        /** Phase 18d: how the realm's religious life is remembered. */
        legacy: { key: string; params?: Record<string, string | number> } | null;
      })
    | null;
}

let world = buildGameWorld();

/** Every realm's living ruler, for portraits (display only; a few fields per realm). */
function rulersOf(s: GameState): WorkerGameView['rulers'] {
  const out: WorkerGameView['rulers'] = {};
  for (const f of sortedIds(s.courts)) {
    const c = s.characters[s.courts[f]!.ruler ?? ''];
    if (!c || c.deathYear !== null) continue;
    out[f] = {
      id: c.id,
      name: c.name,
      female: c.female,
      birthYear: c.birthYear,
      traits: sortedIds(c.traits),
    };
  }
  return out;
}
const aiSettings = aiSettingsFrom(balance);
const policySettings = policySettingsFrom(balance);
const militarySettings = militarySettingsFrom(balance);
const courtSettings = courtSettingsFrom(balance);
const diplomacySettings = diplomacySettingsFrom(balance);
const PREVIEW_RESOLVES = balanceNumber('battle.previewResolves');
/** Hot-seat (Phase 8): the index of the human whose turn it is, in `players`. */
let active = 0;
/**
 * Multiplayer (19 December 2026): the seat this laptop plays in an online game (then `active`
 * never moves), or null on one computer.
 */
let seat: number | null = null;

/** State at the start of the current turn, the player's commands so far, and the result of applying them. */
let turnStart: GameState | null = null;
let pending: Command[] = [];
let current: GameState | null = null;
/** Phase 12b: the message ledger, written by the interface and kept in saves. */
let ledger: LedgerEntry[] = [];
/** Phase 13b: the Chronicle of the whole campaign, recorded here after each resolved turn. */
let chronicle: ChronicleEntry[] = [];
/** Phase 14a: the turn each settlement was last sacked (ruins on the 3D map; saved, outside the state). */
let scars: Record<string, number> = {};

/** Notes sacks among `events`, as happening in `turn`. */
/**
 * Phase 14b: the routes armies and fleets walked since the map last showed them (display only),
 * by id, as tile lists from where they stood to where they stand.
 */
let trails: Record<string, number[]> = {};
/** Phase 17a (M3): armies that merged into another since the map last showed them (display only). */
let ghosts: Record<string, ArmyState> = {};
/**
 * Owner request (30 December 2026): armies that have set out from a garrison since the map last
 * showed them, with their town's tile: their walk begins there (display only).
 */
let setOut: Record<string, number> = {};
/**
 * Armies put ashore since the map last showed them, with the fleet they left and its tile then
 * (display only).
 */
let ashore: Record<string, { fleet: string; tile: number }> = {};
/**
 * Speed pass 5: online the map is drawn once for several orders of other players, so both are kept
 * until the map has drawn them: what every change brought, with the revision it led to. (And since
 * 1 January 2027 for one player too: a right-click that sails a fleet and lands its army is two
 * orders, and where both were drawn at once the ship was not seen sailing.)
 */
let walks: {
  revision: number;
  trails: typeof trails;
  ghosts: typeof ghosts;
  setOut: typeof setOut;
  ashore: typeof ashore;
}[] = [];
/** The revision the map last asked about, and the last one it has drawn. */
let mapAsked = 0;
let mapDrawn = 0;

/** Another game: nobody has walked in it yet. */
function forgetWalks(): void {
  trails = {};
  ghosts = {};
  setOut = {};
  ashore = {};
  walks = [];
}

/** Notes the routes walked from `before` to `after` under the given move orders. */
function noteTrails(
  before: GameState,
  after: GameState,
  orders: readonly Command[],
  withPlans: boolean,
  events: readonly GameEvent[],
): void {
  trails = {};
  const paths = new Map<string, number[][]>();
  for (const c of orders) {
    const id =
      c.type === 'MoveArmy'
        ? c.armyId
        : c.type === 'MoveFleet'
          ? c.fleetId
          : c.type === 'MoveAgent'
            ? c.agentId
            : null;
    if (id === null || !('path' in c) || !c.path) continue;
    paths.set(id, [...(paths.get(id) ?? []), c.path]);
  }
  const note = (id: string, from: number | undefined, to: number | undefined, plan?: number[]) => {
    if (from === undefined || to === undefined || from === to) return;
    const segs = paths.get(id) ?? (withPlans && plan ? [plan] : []);
    const route = walkedRoute(from, to, segs, MAP_COLS);
    if (route) trails[id] = route;
  };
  for (const id of sortedIds(after.armies))
    note(id, before.armies[id]?.tile, after.armies[id]!.tile, before.armies[id]?.plan);
  // Phase 17a (M3): an army that joined another this time walked to it before it merged. It is
  // kept as a ghost (display only) so the map walks it there instead of making it vanish.
  ghosts = {};
  for (const c of orders) {
    if (c.type !== 'MoveArmy') continue;
    const was = before.armies[c.armyId];
    if (!was || after.armies[c.armyId]) continue;
    const end = c.path[c.path.length - 1];
    const joined = sortedIds(after.armies).some(
      (o) => after.armies[o]!.tile === end && after.armies[o]!.owner === was.owner,
    );
    if (end === undefined || !joined) continue;
    note(c.armyId, was.tile, end);
    if (trails[c.armyId]) ghosts[c.armyId] = { ...was, tile: end };
  }
  // Owner request (Phase 17c-3): an army that marched into its town's garrison walks in too,
  // whether by the order just given or by its standing march at the end of the turn.
  for (const id of sortedIds(before.armies)) {
    const was = before.armies[id]!;
    if (after.armies[id] || ghosts[id]) continue;
    const order = orders.find(
      (c): c is Extract<Command, { type: 'MoveArmy' }> =>
        c.type === 'MoveArmy' && c.armyId === id && c.garrison === true,
    );
    const end = order
      ? order.path[order.path.length - 1]
      : was.garrisonAt
        ? world.settlementTile[was.garrisonAt]
        : undefined;
    const town = end === undefined ? undefined : settlementAt(end);
    if (end === undefined || !town || after.settlements[town]?.owner !== was.owner) continue;
    // Only if its men are there now (not an army that fell on the way).
    const men = (st: GameState['settlements'][string] | undefined) =>
      (st?.garrison ?? []).reduce((n, u) => n + u.men, 0);
    if (men(after.settlements[town]) <= men(before.settlements[town])) continue;
    note(id, was.tile, end, was.plan);
    if (trails[id]) ghosts[id] = { ...was, tile: end };
  }
  // Owner request (30 December 2026): troops sent out of a garrison walk from their town. (A
  // player's order, noted by itself; the computer's armies form up in the town first.) They may
  // have joined an army or another garrison already: then they walk there as a ghost.
  setOut = {};
  const sent = orders.length === 1 && orders[0]!.type === 'FormArmy' ? orders[0]! : null;
  const home = sent?.path ? world.settlementTile[sent.settlementId] : undefined;
  if (sent?.path && home !== undefined) {
    const id = `army_${before.meta.nextArmyId}`;
    const end = after.armies[id]?.tile ?? sent.path[sent.path.length - 1]!;
    paths.set(id, [sent.path]);
    note(id, home, end);
    if (trails[id]) {
      setOut[id] = home;
      const { garrison } = before.settlements[sent.settlementId]!;
      const seen = sent.units.map((i) => garrison[i]!);
      const troops = marcher({ town: sent.settlementId, units: sent.units, seen }, before);
      if (!after.armies[id] && troops) ghosts[id] = { ...troops, id, tile: end };
    }
  }
  for (const id of sortedIds(after.fleets))
    note(id, before.fleets[id]?.tile, after.fleets[id]!.tile, before.fleets[id]?.plan);
  // Owner request (27 December 2026): agents walk too.
  for (const id of sortedIds(after.agents))
    note(id, before.agents[id]?.tile, after.agents[id]!.tile, before.agents[id]?.plan);
  // Owner report (1 January 2027): who came ashore waits on the map for the ship. (Not who was
  // ashore before: at the end of a turn its events tell of the players' own landings once more.)
  ashore = {};
  for (const e of events) {
    const ship = e.type === 'ArmyLanded' ? after.fleets[e.fleetId] : undefined;
    if (e.type === 'ArmyLanded' && ship && !before.armies[e.armyId])
      ashore[e.armyId] = { fleet: e.fleetId, tile: ship.tile };
  }
  // Speed pass 5: with what the map has not drawn yet.
  walks = [
    ...walks.filter((w) => w.revision > mapDrawn),
    { revision: revision + 1, trails, ghosts, setOut, ashore },
  ];
  const all = Object.assign({}, ...walks.map((w) => w.ghosts)) as typeof ghosts;
  ghosts = all;
  setOut = Object.assign({}, ...walks.map((w) => w.setOut)) as typeof setOut;
  ashore = Object.assign({}, ...walks.map((w) => w.ashore)) as typeof ashore;
  trails = joinWalks(
    walks.map((w) => w.trails),
    (id) => (after.armies[id] ?? after.fleets[id] ?? after.agents[id] ?? all[id])?.tile,
  );
}

function noteScars(events: readonly GameEvent[], turn: number): void {
  for (const e of events)
    if (e.type === 'SettlementCaptured' && e.sacked) scars[e.settlementId] = turn;
}

/** Counts changes of the game state, for the screen (see WorkerGameView.revision). */
let revision = 0;

/** What is done in small bites between the page's questions: saves first, then the next turn. */
// (A real worker has `importScripts`; the tests run this file in Node, on their own clock.)
const background = new Background('importScripts' in globalThis ? byMessage() : undefined);

/** Speed pass 5: saves are packed by a small worker of their own, where the browser can do it. */
const packing = new SavePacking(
  'importScripts' in globalThis &&
    [globalThis.Worker, globalThis.CompressionStream, globalThis.DecompressionStream].every(
      (has) => typeof has === 'function',
    )
    ? () => new Worker(new URL('./packer.ts', import.meta.url), { type: 'module' })
    : null,
);

/** Quiet time after a change before the next turn is worked out ahead, in ms. */
const AHEAD_AFTER_ORDER_MS = 300;
const AHEAD_AFTER_TURN_MS = 400;
/** A game just opened: let the page and its map finish first. */
const AHEAD_AFTER_OPENING_MS = 2500;
/** Online the others' orders keep coming, and each one starts it again. */
const AHEAD_ONLINE_MS = 2500;

/**
 * Speed pass 4 (December 2026): the rest of the turn, worked out while the player is still
 * thinking (see `turnSteps`). It holds for exactly one `revision`: any order, turn or loaded game
 * makes it worthless, and it is simply forgotten. End turn uses it when it still holds, finishing
 * whatever is left; the result is the same as working it out then.
 */
let ahead: { revision: number; away: string; job: Job<TurnDone> } | null = null;
let aheadTimer: ReturnType<typeof setTimeout> | null = null;
const NOBODY: ReadonlySet<string> = new Set();
/** Online: the realms the computer led in the last turn, for want of their player. */
let lastAway: ReadonlySet<string> = NOBODY;

/** Call after every change of the game: the screen refreshes, and the next turn is begun again. */
function changed(quietMs: number, prepare = true): void {
  revision++;
  forgetAhead();
  if (!prepare) return;
  // Hot-seat: only the last player of the round ends the turn for the computer's realms.
  if (seat === null && nextHuman() >= 0) return;
  aheadTimer = setTimeout(
    () => {
      aheadTimer = null;
      if (!turnStart) return;
      // Online: the realms that were absent last time are probably absent still.
      beginAhead(seat === null ? NOBODY : lastAway);
    },
    seat === null ? quietMs : Math.max(quietMs, AHEAD_ONLINE_MS),
  );
}

function beginAhead(away: ReadonlySet<string>): void {
  const job = new Job(turnSteps(away));
  ahead = { revision, away: awayKey(away), job };
  background.add(job);
}

function forgetAhead(): void {
  if (aheadTimer !== null) clearTimeout(aheadTimer);
  aheadTimer = null;
  if (ahead) background.drop(ahead.job);
  ahead = null;
}

const awayKey = (away: ReadonlySet<string>): string => [...away].sort().join('|');

/** Hot-seat (Phase 8): the next player of this round after the active one, or -1. */
const nextHuman = (): number =>
  current ? current.players.findIndex((p, i) => i > active && p.factionId !== null) : -1;

function game(): GameState {
  if (!current) throw new Error('no game running');
  return current;
}

const hashCache = new WeakMap<GameState, { active: number; hash: string }>();

/** The state hash as saves record it (with the active player), worked out once per state. */
function currentHash(): string {
  const s = game();
  const hit = hashCache.get(s);
  if (hit && hit.active === active) return hit.hash;
  const hash = hashState({ ...s, meta: { ...s.meta, activePlayer: active } });
  hashCache.set(s, { active, hash });
  return hash;
}

/**
 * Speed pass 5: the fingerprints that the laptops of an online game compare, each worked out once:
 * of the state itself, whoever plays here (a save notes the player as well, see `currentHash`).
 */
const sharedHashes = new WeakMap<GameState, string>();

function* sharedHashSteps(s: GameState): Steps<string> {
  const known = sharedHashes.get(s);
  if (known !== undefined) return known;
  const hash = yield* hashStateSteps(s);
  sharedHashes.set(s, hash);
  return hash;
}

/**
 * The shared fingerprint of the game as this turn began, worked out in small bites, so that
 * neither the page nor an order waits for it. The state is taken down now and never changes: what
 * is ordered meanwhile makes no difference.
 */
function turnHash(): Promise<string> {
  if (!turnStart) throw new Error('no game running');
  return background.add(new Job(sharedHashSteps(turnStart)), true).result();
}

/** The game as it stands, as the bytes of a save file with its fingerprint (`JSON`, gzipped). */
function saveSteps(
  s: GameState,
  gameVersion: string,
): Steps<{ packed: Uint8Array | Promise<Uint8Array>; hash: string }> {
  // Everything is taken down now; only the packing may happen later.
  const player = active;
  const known = hashCache.get(s);
  const file: SaveFile = makeSave(
    { ...s, meta: { ...s.meta, activePlayer: player } },
    gameVersion,
    known?.active === player ? known.hash : '',
    ledger,
    chronicle,
    scars,
  );
  return (function* () {
    if (!file.stateHash) {
      file.stateHash = yield* hashStateSteps(file.state);
      hashCache.set(s, { active: player, hash: file.stateHash });
    }
    return { packed: yield* packing.steps(file), hash: file.stateHash };
  })();
}

function playerFaction(): string | null {
  return game().players[active]?.factionId ?? null;
}

/** Owner request: armies with nothing to do this turn, named after the nearest settlement. */
function idleArmiesOf(s: GameState, me: string): WorkerGameView['idleArmies'] {
  const sieging = new Set<string>();
  for (const sid of sortedIds(s.settlements)) {
    const siege = s.settlements[sid]!.siege;
    if (siege) [siege.armyId, ...(siege.joined ?? [])].forEach((a) => sieging.add(a));
  }
  const line = (a: ArmyState, tile: number) => ({
    id: a.id,
    name: a.general ? (s.characters[a.general]?.name ?? '') : '',
    units: a.units.length,
    near: nearestName(tile),
    col: tile % MAP_COLS,
    row: Math.floor(tile / MAP_COLS),
  });
  const ashore = sortedIds(s.armies)
    .map((id) => s.armies[id]!)
    .filter(
      (a) =>
        a.owner === me &&
        !a.plan?.length &&
        !sieging.has(a.id) &&
        a.units.length > 0 &&
        a.movement >= movementOf(world, a.units),
    )
    .map((a) => ({ ...line(a, a.tile), aboard: null }));
  const afloat = sortedIds(s.fleets)
    .map((id) => s.fleets[id]!)
    .filter((f) => f.owner === me && waitsAboard(world, f))
    .map((f) => ({
      ...line(f.carrying!, f.tile),
      aboard: { fleet: f.id },
    }));
  return [...ashore, ...afloat];
}

/**
 * Phase 13b: the realms that matter most to the player: enemies at war, friends (allies, overlord,
 * vassals) and neighbours (owners of settlements bordering the player's). Sorted, display only.
 */
function standingOf(
  s: GameState,
  me: string,
): { enemies: string[]; friends: string[]; neighbours: string[] } {
  const enemies = s.wars
    .map((w) => w.split('|'))
    .filter((p) => p.includes(me))
    .map((p) => (p[0] === me ? p[1]! : p[0]!));
  const lord = overlordOf(s, me);
  const friends = [...alliesOf(s, me), ...vassalsOf(s, me), ...(lord ? [lord] : [])];
  const near = new Set<string>();
  for (const id of sortedIds(s.settlements)) {
    if (s.settlements[id]!.owner !== me) continue;
    for (const n of world.neighbours[id] ?? []) {
      const o = s.settlements[n]?.owner;
      if (o && o !== me && o !== 'independent') near.add(o);
    }
  }
  return {
    enemies: [...new Set(enemies)].sort(),
    friends: [...new Set(friends)].sort(),
    neighbours: [...near].sort(),
  };
}

/** Phase 17a (M13): how we stand with another realm, for the label beside Negotiate. */
const causewayCache = new Map<string, Segment[]>();
/** Causeway segments of the land bridges still standing in `year` (Phase 17a, M5). */
function causewaysIn(year: number | undefined): Segment[] {
  const map = world.map;
  if (!map || year === undefined) return [];
  const out: Segment[] = [];
  for (const b of landBridges) {
    if (year >= b.untilYear) continue;
    let segs = causewayCache.get(b.id);
    if (!segs) {
      segs = causewaySegments(b.tiles, (c, r) =>
        r >= 0 && r < map.rows ? enterCost(world, tileOf(map, c, r)) !== IMPASSABLE : false,
      );
      causewayCache.set(b.id, segs);
    }
    out.push(...segs);
  }
  return out;
}

function relationTo(s: GameState, me: string | null, other: string): string | null {
  if (!me || other === me || other === 'independent' || !factionById.has(other)) return null;
  if (overlordOf(s, other) === me) return 'yourVassal';
  if (overlordOf(s, me) === other) return 'yourOverlord';
  return stanceOf(s, me, other);
}

/** The nearest settlement's name to a tile (outliner and idle lists). */
const nearestName = (tile: number): string => nearestTown(world, tile);

/**
 * Phase 12b: the outliner, everything the player commands in one list: armies, fleets, agents and
 * settlements, each with where it is and whether it needs attention.
 */
function outliner() {
  const s = game();
  const me = playerFaction();
  if (!me) return null;
  const at = (tile: number) => ({ col: tile % MAP_COLS, row: Math.floor(tile / MAP_COLS) });
  // Each besieging army, with the turns until the walls can be stormed.
  const sieging = new Map<string, ReturnType<typeof stormCountdown>>();
  for (const sid of sortedIds(s.settlements)) {
    const siege = s.settlements[sid]!.siege;
    if (!siege) continue;
    const storm = stormCountdown(s, sid);
    [siege.armyId, ...(siege.joined ?? [])].forEach((a) => sieging.set(a, storm));
  }
  const armies = sortedIds(s.armies)
    .filter((id) => s.armies[id]!.owner === me && s.armies[id]!.units.length > 0)
    .map((id) => {
      const a = s.armies[id]!;
      const status: 'sieging' | 'marching' | 'idle' | 'moved' = sieging.has(id)
        ? 'sieging'
        : a.plan?.length
          ? 'marching'
          : a.movement >= movementOf(world, a.units)
            ? 'idle'
            : 'moved';
      return {
        id,
        name: a.general ? (s.characters[a.general]?.name ?? '') : '',
        men: a.units.reduce((n, u) => n + u.men, 0),
        units: a.units.length,
        near: nearestName(a.tile),
        status,
        ...(sieging.has(id) ? { storm: sieging.get(id)! } : {}),
        ...at(a.tile),
      };
    });
  const fleets = sortedIds(s.fleets)
    .filter((id) => s.fleets[id]!.owner === me)
    .map((id) => {
      const f = s.fleets[id]!;
      return {
        id,
        ships: f.ships.length,
        carrying: f.carrying !== null,
        near: nearestName(f.tile),
        status: f.plan?.length ? ('marching' as const) : ('idle' as const),
        ...at(f.tile),
      };
    });
  const agents = sortedIds(s.agents)
    .filter((id) => s.agents[id]!.owner === me)
    .map((id) => {
      const a = s.agents[id]!;
      return {
        id,
        name: a.name,
        kind: a.kind,
        near: nearestName(a.tile),
        status: a.plan?.length ? ('marching' as const) : ('idle' as const),
        ...at(a.tile),
      };
    });
  const settlements = sortedIds(s.settlements)
    .filter((id) => s.settlements[id]!.owner === me && !s.settlements[id]!.dormant)
    .map((id) => {
      const st = s.settlements[id]!;
      const tile = world.settlementTile[id]!;
      return {
        id,
        name: settlementById.get(id)?.name ?? id,
        tier: st.tier,
        population: st.population,
        idle: isIdle(world, s, id),
        besieged: st.siege !== null && st.siege !== undefined,
        rioting: st.rioting,
        // Phase 15b: the town runs itself on a policy.
        automated: policyOf(s, me, id) !== null,
        ...at(tile),
      };
    });
  return { armies, fleets, agents, settlements };
}

function view(): WorkerGameView {
  const s = game();
  const d = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear);
  const owners: Record<string, string> = {};
  const independentNames: Record<string, string | null> = {};
  const income: Record<string, number> = {};
  const expenses: Record<string, number> = {};
  const me = playerFaction();
  // With fog of war, the player sees the owners they believe in (last seen when out of sight).
  const seen = me ? seenBy(world, s, me) : null;
  const believed = me && seen ? knownOwners(world, s, me, seen) : null;
  const besieged: string[] = [];
  const besiegers: Record<string, string> = {};
  const siegeWorks: Record<string, number> = {};
  const moods: Record<string, 'content' | 'riot'> = {};
  const contentBp = world.rules.orderContentBp ?? 11500;
  let mySiege = false;
  let myPlague = false;
  for (const id of stableIds(s.settlements)) {
    const st = s.settlements[id]!;
    if (me && st.siege && (st.owner === me || st.siege.by === me)) mySiege = true;
    if (me && st.owner === me && (s.history.plague[id]?.untilTurn ?? -1) >= s.meta.turn)
      myPlague = true;
    owners[id] = believed?.[id] ?? st.owner;
    independentNames[id] = st.independentName;
    const tile = world.settlementTile[id];
    if (st.siege && (!seen || st.owner === me || (tile !== undefined && seen[tile] === 1))) {
      besieged.push(id);
      besiegers[id] = st.siege.by;
      const storm = stormCountdown(s, id);
      siegeWorks[id] =
        storm.stormIn === 0 || storm.worksNeeded <= 0
          ? 100
          : Math.min(99, Math.trunc((storm.worksHave * 100) / storm.worksNeeded));
    }
    if (
      st.owner !== 'independent' &&
      (!seen || st.owner === me || (tile !== undefined && seen[tile] === 1))
    ) {
      if (st.rioting) moods[id] = 'riot';
      else if (st.order >= contentBp && !st.siege) moods[id] = 'content';
    }
  }
  // Income and upkeep per turn, for the human players' realms only: the top bar shows the
  // player's own, and adding up every realm's trade after each order was the slowest part of
  // answering a click.
  const factions: WorkerGameView['factions'] = {};
  for (const p of s.players) {
    const f = p.factionId;
    if (!f || !s.factions[f] || factions[f]) continue;
    const canTrade = (a: string, b: string) => tradeAllowed(s, a, b);
    const parts = { towns: 0, garrisons: 0, armies: 0, agents: 0, size: 0, wonders: 0 };
    let held = 0;
    for (const id of settlementsOf(s.settlements, f)) {
      const town = perTurn(
        settlementIncomeYear(world, s.settlements, id, canTrade, s.factions).net,
        s.meta.pacing,
        s.meta.turn,
      );
      const garrison = perTurn(
        garrisonUpkeepYear(world, s.settlements[id]!),
        s.meta.pacing,
        s.meta.turn,
      );
      income[f] = (income[f] ?? 0) + town;
      expenses[f] = (expenses[f] ?? 0) + garrison;
      const wonder = perTurn(wonderUpkeepYear(world, s, id), s.meta.pacing, s.meta.turn);
      expenses[f] += wonder;
      parts.towns += town;
      parts.garrisons += garrison;
      parts.wonders += wonder;
      if (!s.settlements[id]!.dormant) held++;
    }
    // Field armies and agents cost upkeep too.
    for (const aid of armiesOf(s.armies, f)) {
      const yearly = s.armies[aid]!.units.reduce(
        (t, u) => t + (world.units[u.unit]?.upkeep ?? 0),
        0,
      );
      const cost = perTurn(yearly, s.meta.pacing, s.meta.turn);
      expenses[f] = (expenses[f] ?? 0) + cost;
      parts.armies += cost;
    }
    // Phase 17b-2 (N11): a big realm pays more for its soldiers.
    parts.size = realmSizeUpkeep(world.rules, held, parts.garrisons + parts.armies);
    expenses[f] = (expenses[f] ?? 0) + parts.size;
    parts.agents = perTurn(agentUpkeepYear(world, s, f), s.meta.pacing, s.meta.turn);
    expenses[f] = (expenses[f] ?? 0) + parts.agents;
    factions[f] = {
      treasury: s.factions[f]!.treasury,
      incomePerTurn: income[f] ?? 0,
      expensesPerTurn: expenses[f] ?? 0,
      parts,
    };
  }
  return {
    turn: s.meta.turn,
    year: d.year,
    season: d.season,
    pacing: s.meta.pacing,
    seed: s.meta.seed,
    revision,
    winterSeverity: s.meta.winterSeverity,
    snow: currentSnow(s),
    causeways: causewaysIn(currentSnow(s).year),
    playerFactionId: playerFaction(),
    hotseat: {
      players: game().players.map((p) => ({
        id: p.id,
        factionId: p.factionId,
        name: p.factionId ? nameOfFaction(p.factionId) : 'Observer',
        color: p.factionId ? colorOf(p.factionId) : INDEPENDENT_COLOR,
        ...(p.name ? { player: p.name } : {}),
      })),
      active,
      session: s.meta.session ?? null,
      seat,
    },
    factions,
    owners,
    independentNames,
    besieged,
    besiegers,
    siegeWorks,
    moods,
    dormant: sortedIds(s.settlements).filter((id) => s.settlements[id]!.dormant),
    unknown: me ? sortedIds(s.settlements).filter((id) => !knowsTown(world, s, me, id)) : [],
    music: {
      atWar: me !== null && s.wars.some((w) => w.split('|').includes(me)),
      siege: mySiege,
      plague: myPlague,
    },
    capitals: sortedIds(s.factions).flatMap((f) => {
      const c = capitalOf(world, s.factions, f);
      return c && s.settlements[c]?.owner === f ? [c] : [];
    }),
    rulers: rulersOf(s),
    // Review 4a: the rivals and Great Cities by name, for the opening card.
    nudgeOn: me ? !(s.story?.nudgeOff ?? []).includes(me) : true,
    goal: me
      ? {
          ...goalProgress(world, s, me),
          rivalNames: (world.factions[me]?.rivals ?? []).map(nameOfFaction),
          greatCityNames: greatCitiesFor(world, me).map((c) => settlementById.get(c)?.name ?? c),
        }
      : null,
    contacts: me ? shownContacts(world, s, me) : [],
    standing: me ? standingOf(s, me) : { enemies: [], friends: [], neighbours: [] },
    idle: me
      ? sortedIds(s.settlements)
          .filter((id) => {
            const st = s.settlements[id]!;
            return st.owner === me && !st.dormant && isIdle(world, s, id);
          })
          .map((id) => ({
            id,
            name: settlementById.get(id)?.name ?? id,
            tier: s.settlements[id]!.tier,
          }))
      : [],
    idleArmies: me ? idleArmiesOf(s, me) : [],
    idleAgents: me
      ? sortedIds(s.agents)
          .map((id) => s.agents[id]!)
          .filter((a) => a.owner === me && isIdleAgent(world, a))
          .map((a) => ({
            id: a.id,
            name: a.name,
            kind: a.kind,
            clericName: agentKindName(world, s, me, a.kind),
            near: nearestName(a.tile),
            col: a.tile % MAP_COLS,
            row: Math.floor(a.tile / MAP_COLS),
          }))
      : [],
    outcome: s.meta.outcome
      ? {
          ...s.meta.outcome,
          ranking: ranking(s).map((r) => ({ ...r, name: nameOfFaction(r.faction) })),
          parts: me ? scoreParts(s, me) : null,
          neighbour: me ? neighbourToTry(me) : null,
          legacy: me ? faithLegacy(world, s, me) : null,
        }
      : null,
  };
}

/** What a building level does, for the hover card (owner request). */
function effectsOf(chain: string, level: number): { kind: string; value: number }[] {
  const b = buildingById.get(chain);
  // Owner request (23 December 2026): a place of worship's order depends on who follows its faith.
  const worship = b?.category === 'religion' && !!b.requiresReligion;
  return (b?.levels[level - 1]?.effects ?? []).map((e) =>
    worship && e.kind === 'orderBp'
      ? {
          kind: 'orderBpWorship',
          value: Math.trunc((e.value * world.religion.worshipFollowerOrderPct) / 100),
        }
      : { kind: e.kind, value: e.value },
  );
}

/**
 * People moving into this town from others (+) or away from it (−) a year, and the population up to
 * which neighbours move in (owner request, 26 December 2026); null when nobody moves. The other
 * towns are named only for the player's own.
 */
function movingView(
  s: GameState,
  id: string,
  mine: boolean,
): { net: number; fillTo: number; towns: { name: string; people: number }[] } | null {
  const towns = migrationFlows(world, s)
    .filter((f) => f.to === id || f.from === id)
    .map((f) => {
      const other = f.to === id ? f.from : f.to;
      return {
        name: settlementById.get(other)?.name ?? other,
        people: f.to === id ? f.people : -f.people,
      };
    })
    .sort((a, b) => Math.abs(b.people) - Math.abs(a.people) || (a.name < b.name ? -1 : 1));
  if (!towns.length) return null;
  return {
    net: towns.reduce((n, f) => n + f.people, 0),
    fillTo: refillPopulation(world.rules, s.settlements[id]!),
    towns: mine ? towns : [],
  };
}

const ORDER_PART_SIGNS: readonly [string, 1 | -1][] = [
  ['base', 1],
  ['garrison', 1],
  ['buildings', 1],
  ['worship', 1],
  ['faith', 1],
  ['tax', 1],
  ['squalor', -1],
  ['distance', -1],
  ['culture', -1],
  ['bankruptcy', -1],
  ['conquest', -1],
  ['petrified', 1],
  ['flood', -1],
  ['governor', 1],
  ['standing', 1],
  ['calm', 1],
  ['holy', 1],
  ['church', 1],
  ['wonders', 1],
];

/** Phase 12b: which buildings (and technologies) give a town its order, largest first. */
function buildingOrderSources(
  st: GameState['settlements'][string],
  levelName: (chain: string, level: number) => string,
): { label: string; value: number }[] {
  const out: { label: string; value: number }[] = [];
  for (const chain of sortedIds(st.buildings)) {
    const level = st.buildings[chain]!;
    const lv = world.buildings[chain]?.levels[level - 1];
    const v = lv?.effects.reduce((n, e) => n + (e.kind === 'orderBp' ? e.value : 0), 0) ?? 0;
    if (v) out.push({ label: levelName(chain, level), value: v });
  }
  const tech = st.techBonus?.['orderBp'] ?? 0;
  if (tech) out.push({ label: '@tech', value: tech });
  return out.sort((a, b) => b.value - a.value || (a.label < b.label ? -1 : 1));
}

/** Phase 19: how far the town's monument has risen, for the map (work under way shows its stage). */
function monumentLook(st: GameState['settlements'][string], id: string) {
  const m = world.monumentAt[id];
  const now = st.monument;
  if (!m || !now) return {};
  const stage = now.works?.kind === 'build' ? Math.min(2, now.stage + 1) : now.stage;
  if (stage < 1) return {};
  return {
    monument: {
      id: m.id,
      stage: stage as 1 | 2 | 3,
      ...(now.damaged ? { damaged: true } : {}),
      ...(m.standing ? { old: true } : {}),
      ...(now.works ? { busy: true } : {}),
    },
  };
}

function settlementDetail(id: string) {
  const s = game();
  const st = s.settlements[id];
  if (!st) return null;
  const mine = st.owner === playerFaction();
  const pacing = s.meta.pacing;
  const turn = s.meta.turn;
  const ob = orderBreakdown(world, s.settlements, s.factions, id) as unknown as Record<
    string,
    number
  >;
  // The clerics' calming has a line of its own beside the rest of religious life.
  ob['calm'] = calmBpOf(world.faith, s.faith.calm[id], s.meta.turn);
  ob['holy'] = (ob['holy'] ?? 0) - ob['calm'];
  const soldiers = soldiersInTown(world, s.armies, id, st);
  const inc = settlementIncomeYear(
    world,
    s.settlements,
    id,
    (a, b) => tradeAllowed(s, a, b),
    s.factions,
  );
  const upkeep = garrisonUpkeepYear(world, st);
  const pt = (y: number) => perTurn(y, pacing, turn);
  const owner = factionById.get(st.owner);
  const chainName = (c: string) =>
    buildingById.get(c)?.nameByCulture[owner?.culture ?? ''] ?? buildingById.get(c)?.name ?? c;
  const levelName = (c: string, l: number) =>
    buildingById.get(c)?.levels[l - 1]?.name ?? `${c} ${l}`;
  const roster = owner ? unitsOfCulture(world, owner.culture) : [];
  return {
    id,
    owner: st.owner,
    ownerName: owner?.name ?? 'Independent',
    ownerColor: owner?.color ?? '#8a8a8a',
    independentName: st.independentName,
    isMine: mine,
    // Owner request (Phase 17a, M13): our relation with a foreign town's realm, beside Negotiate.
    relation: relationTo(s, playerFaction(), st.owner),
    isCapital: capitalOf(world, s.factions, st.owner) === id,
    // Moving the capital here (owner request, December 2026): its cost, and why not, if not.
    capitalMove:
      mine && capitalOf(world, s.factions, st.owner) !== id
        ? {
            cost: world.rules.capitalMoveCost,
            blocked: moveCapitalCheck(world, s, st.owner, id),
          }
        : null,
    rally: mine ? rallyView(id) : null,
    policy: mine
      ? {
          own: policiesOf(s, st.owner).towns[id] ?? null,
          realm: policiesOf(s, st.owner).default,
          spendPct: policiesOf(s, st.owner).spendPct,
        }
      : null,
    type: st.type,
    tier: st.tier,
    population: st.population,
    growthBpYear: growthBpYear(world, st),
    growthParts: (() => {
      const g = growthBreakdown(world, st);
      return [
        { key: 'base', value: g.base },
        { key: 'buildings', value: g.buildings },
        { key: 'tax', value: g.tax },
        { key: 'squalor', value: -g.squalor },
        { key: 'flood', value: -g.flood },
        { key: 'size', value: g.size },
        { key: 'lowOrder', value: -g.lowOrder },
      ].filter((p) => p.value !== 0);
    })(),
    moving: movingView(s, id, mine),
    taxRate: st.taxRate,
    rioting: st.rioting,
    order: {
      total: ob['total']!,
      contentBp: world.rules.orderContentBp ?? 11500,
      // Review 3c (14 December 2026): the chance of a riot and of a revolt at the next turn.
      riotBp: st.owner === 'independent' ? 0 : riotChanceBp(world.rules, ob['total']!),
      revoltBp: townRevoltChanceBp(world.rules, st, ob['total']!, soldiers),
      // Owner request (26 December 2026): the soldiers outnumber the people, who can't revolt.
      outnumbered:
        st.owner !== 'independent' &&
        st.population < soldiers &&
        revoltChanceBp(world.rules, ob['total']!) > 0,
      petrifiedTurns: st.petrified?.turnsLeft ?? 0,
      parts: ORDER_PART_SIGNS.map(([key, sign]) => ({
        key,
        value: sign * (ob[key] ?? 0),
        // Phase 12b: the buildings' share, building by building (and the realm's technologies).
        ...(key === 'buildings' ? { sub: buildingOrderSources(st, levelName) } : {}),
      })).filter((p) => p.value !== 0),
    },
    income: {
      tax: pt(inc.tax),
      trade: pt(inc.trade),
      farming: pt(inc.farming),
      mining: pt(inc.mining),
      pilgrims: pt(inc.pilgrims),
      visitors: pt(inc.visitors),
      corruption: pt(inc.corruption),
      upkeep: pt(upkeep),
      wonder: pt(wonderUpkeepYear(world, s, id)),
      net: pt(inc.net) - pt(upkeep) - pt(wonderUpkeepYear(world, s, id)),
    },
    religions: sortedIds(st.religion)
      .map((r) => ({ id: r, name: religionById.get(r)?.name ?? r, bp: st.religion[r]! }))
      .sort((a, b) => b.bp - a.bp),
    buildings: sortedIds(st.buildings).map((c) => ({
      category: buildingById.get(c)?.category ?? 'economy',
      chain: c,
      name: chainName(c),
      level: st.buildings[c]!,
      levelName: levelName(c, st.buildings[c]!),
      effects: effectsOf(c, st.buildings[c]!),
      // Tear-down (owner request, Phase 8): the refund, or why it cannot be torn down.
      demolishRefund: Math.trunc(
        (buildingLevelCost(world, c, st.buildings[c]!) * world.rules.demolishRefundPct) / 100,
      ),
      demolishBlocked: demolishCheck(world, st, c),
    })),
    wonder: townWonder(world, s, id, playerFaction()),
    buildQueue: st.buildQueue.map((q) => ({
      chain: q.chain,
      name: chainName(q.chain),
      level: q.level,
      levelName: levelName(q.chain, q.level),
      turnsLeft: q.turnsLeft,
      totalTurns: Math.max(
        q.turnsLeft,
        turnsForYears(buildingById.get(q.chain)?.levels[q.level - 1]?.years ?? 1, pacing),
      ),
      category: buildingById.get(q.chain)?.category ?? 'economy',
      effects: effectsOf(q.chain, q.level),
      cost: q.cost,
    })),
    buildOptions: mine
      ? buildOptions(
          world,
          st,
          id,
          pacing,
          s.settlements,
          s.factions[st.owner]?.techs ?? [],
          s.factions[st.owner]?.religion,
        )
          .filter(
            (o) =>
              o.ok ||
              (o.reason !== 'fully built' &&
                o.reason !== 'belongs to another culture' &&
                o.reason !== 'that faith is not present' &&
                // Owner request (22 December 2026): once a faith's place of worship stands (or is
                // being built), other faiths' places of worship are not listed at all.
                o.reason !== OTHER_FAITH &&
                // Owner request (26 December 2026): a building allowed once in the realm is not
                // listed in the other towns once it stands (or is being built) in one.
                o.reason !== BUILT_ELSEWHERE),
          )
          .map((o) => ({
            chain: o.chain,
            name: chainName(o.chain),
            levelName: levelName(o.chain, o.level),
            level: o.level,
            category: buildingById.get(o.chain)?.category ?? 'economy',
            effects: effectsOf(o.chain, o.level),
            ok: o.ok && s.factions[st.owner]!.treasury >= o.cost,
            cost: o.ok
              ? o.cost
              : cutBy(buildingLevelCost(world, o.chain, o.level), effect(world, st, 'buildCostBp')),
            turns: o.ok ? o.turns : 0,
            reason: o.ok
              ? s.factions[st.owner]!.treasury >= o.cost
                ? null
                : 'not enough coin'
              : o.reason,
          }))
      : [],
    // Owner request (30 December 2026): how many troops may march together, and the size of the
    // player's army that stands in the town, if one does: more troops can join it.
    armyMax: world.army.maxUnits,
    armyHere: mine ? (s.armies[armyInTown(id) ?? '']?.units.length ?? null) : null,
    garrison: st.garrison.map((g) => ({
      unit: g.unit,
      name: unitById.get(g.unit)?.name ?? g.unit,
      men: g.men,
      // Marched here this turn: how much of its movement is left.
      ...(mine && g.movement !== undefined
        ? { leftPct: Math.trunc((g.movement * 100) / movementOf(world, [g])) }
        : {}),
      tags: [...(unitById.get(g.unit)?.tags ?? [])],
    })),
    wallPct: wallPctOf(world, world.siege, st),
    governor:
      st.governor && s.characters[st.governor]
        ? characterView(world, s, s.characters[st.governor]!, playerFaction())
        : null,
    governorCandidates: mine ? candidates(world, s, st.owner, 'governor', id) : [],
    agentOptions: agentOptions(world, s, id, playerFaction()),
    faithPressure: faithView(world, s, id)?.pressure ?? [],
    siege: st.siege
      ? {
          byName: factionById.get(st.siege.by)?.name ?? st.siege.by,
          ...siegeFood(st.siege),
          ...stormCountdown(s, id),
          byYou: st.siege.by === playerFaction(),
          canSally: mine && canSally(world, s, id),
        }
      : null,
    recruitQueue: st.recruitQueue.map((q) => ({
      unit: q.unit,
      // Owner request (27 December 2026): agents in training stand among the soldiers.
      ...(q.agent
        ? { agent: { kind: q.agent, clericName: agentKindName(world, s, st.owner, q.agent) } }
        : {}),
      name: unitById.get(q.unit)?.name ?? q.unit,
      turnsLeft: q.turnsLeft,
      totalTurns: Math.max(
        q.turnsLeft,
        q.agent ? world.agents.trainTurns : (unitById.get(q.unit)?.turns ?? 1),
      ),
      tags: [...(unitById.get(q.unit)?.tags ?? [])],
      cost: q.cost,
    })),
    recruitOptions: mine
      ? roster.map((u) => {
          const check = checkRecruit(
            world,
            st,
            u.id,
            dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year,
            s.factions[st.owner]?.techs ?? [],
          );
          // What this realm pays (less on Easy, or when joining a sanctioned war).
          const price = recruitCost(
            world,
            s,
            st.owner,
            u.cost,
            shipCutBp(world, st, world.units[u.id] ?? u),
          );
          const affordable = s.factions[st.owner]!.treasury >= price;
          return {
            unit: u.id,
            name: u.name,
            men: u.men,
            cost: price,
            upkeep: u.upkeep,
            turns: u.turns,
            tags: [...u.tags],
            ok: check.ok && affordable,
            reason: check.ok ? (affordable ? null : 'not enough coin') : check.reason,
          };
        })
      : [],
  };
}

// ---- Armies, battles and diplomacy (Phase 3) ----

const colorOf = (f: string) => factionColor(f);
const nameOfFaction = (f: string) =>
  f === 'independent' ? 'Independent' : (factionById.get(f)?.name ?? f);
const colRow = (tile: number) => ({ col: tile % MAP_COLS, row: Math.floor(tile / MAP_COLS) });
function settlementAt(tile: number): string | null {
  for (const id of sortedIds(world.settlementTile))
    if (world.settlementTile[id] === tile && game().settlements[id]) return id;
  return null;
}

/** Phase 14b: the route walked since the last view, as map tiles (3D marching). */
function trailOf(id: string): { trail?: { col: number; row: number }[] } {
  const t = trails[id];
  return t ? { trail: t.map((tile) => colRow(tile)) } : {};
}

function armyMarkers() {
  const s = game();
  const seen = visibleArmyIds(world, s, playerFaction());
  const me = playerFaction();
  const vis = me ? seenBy(world, s, me) : null;
  // Merged armies walk to the army they joined (only where the player can see).
  const ghostIds = sortedIds(ghosts).filter((id) => !vis || vis[ghosts[id]!.tile] === 1);
  const armyOf = (id: string) => s.armies[id] ?? ghosts[id]!;
  // (Only the year in which dress last changed: armies are not made anew every turn.)
  const year = dressYear(dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year);
  // Phase 18e: who marches in a holy war (public knowledge) carries its pennant.
  const holy = new Map<string, string>();
  for (const w of s.sanctionedWars)
    if (!w.spoils) for (const f of w.joiners) if (!holy.has(f)) holy.set(f, w.religion);
  return [...sortedIds(s.armies).filter((id) => seen.has(id)), ...ghostIds].map((id) => {
    const a = armyOf(id);
    // (Men without a realm, such as rebels, dress like the people their troops come from.)
    const culture =
      world.factions[a.owner]?.culture ?? unitById.get(a.units[0]?.unit ?? '')?.culture ?? '';
    const group = groupOf(world, culture);
    return {
      ...(s.armies[id] ? {} : { ghost: true }),
      id,
      owner: a.owner,
      ...colRow(a.tile),
      color: colorOf(a.owner),
      units: a.units.length,
      spent: a.movement <= 0,
      ...(holy.has(a.owner) ? { holy: holy.get(a.owner)! } : {}),
      royal: !!a.general && !!s.characters[a.general]?.family,
      // 3D map (Phase 10): soldiers dress by the owner's culture; riders when mostly mounted.
      culture,
      group,
      mountedPct: a.units.length
        ? Math.round(
            (100 *
              a.units.filter((u) => {
                const tags = unitById.get(u.unit)?.tags ?? [];
                return (
                  tags.includes('cavalry') || tags.includes('camel') || tags.includes('elephant')
                );
              }).length) /
              a.units.length,
          )
        : 0,
      // What the army is made of, in order (3D figures by kind of troop).
      kinds: a.units.map((u) => figureKind(unitById.get(u.unit)?.tags ?? [])),
      // January 2027: their rank, armour and weapon, and the year, for their dress.
      looks: a.units.map((u) => lookOf(u.unit, group)),
      year,
      ...trailOf(id),
      ...(ashore[id] ? { ashore: { fleet: ashore[id].fleet, ...colRow(ashore[id].tile) } } : {}),
      // (Another player's troops only if the town they come from is in sight.)
      ...(setOut[id] !== undefined && (a.owner === me || !vis || vis[setOut[id]] === 1)
        ? { setOut: true }
        : {}),
    };
  });
}

const lookOf = (id: string, group: string) => {
  const u = unitById.get(id);
  return unitLook({ id, tags: u?.tags ?? [], armour: u?.armour ?? 0 }, group);
};

/** The kind of figure that stands for a unit on the 3D map. */
function figureKind(
  tags: readonly string[],
): 'spear' | 'infantry' | 'archer' | 'cavalry' | 'horseArcher' | 'camel' | 'elephant' | 'siege' {
  const has = (x: string) => tags.includes(x);
  if (has('elephant')) return 'elephant';
  if (has('siege')) return 'siege';
  if (has('camel')) return 'camel';
  if (has('cavalry')) return has('missile') ? 'horseArcher' : 'cavalry';
  if (has('missile')) return 'archer';
  if (has('spear')) return 'spear';
  return 'infantry';
}

function unitRows(units: readonly { unit: string; men: number; exp?: number }[]) {
  return units.map((u) => ({
    unit: u.unit,
    name: unitById.get(u.unit)?.name ?? u.unit,
    men: u.men,
    fullMen: unitById.get(u.unit)?.men ?? u.men,
    exp: u.exp ?? 0,
    tags: [...(unitById.get(u.unit)?.tags ?? [])],
  }));
}

/** Review B3 (14 December 2026): the governor who led a town's own defence, if still alive and in office. */
function governorView(settlementId: string, owner: string) {
  const s = game();
  const st = s.settlements[settlementId];
  const g = st && st.owner === owner && st.governor ? s.characters[st.governor] : undefined;
  return g && g.deathYear === null ? characterView(world, s, g, playerFaction()) : null;
}

/**
 * Design review, batch 4: a realm to try after this campaign: a playable rival, else the playable
 * realm whose capital is nearest this one's (the map wraps east–west).
 */
function neighbourToTry(me: string): { id: string; name: string } | null {
  const playable = (f: string) => f !== me && world.factions[f]?.tier === 'playable';
  const rival = (world.factions[me]?.rivals ?? []).find(playable);
  if (rival) return { id: rival, name: nameOfFaction(rival) };
  const cols = world.map?.cols ?? 1;
  const at = (f: string) => world.settlementTile[world.factions[f]?.capital ?? ''];
  const home = at(me);
  if (home === undefined) return null;
  let best: { id: string; d: number } | null = null;
  for (const f of sortedIds(world.factions)) {
    const t = at(f);
    if (!playable(f) || t === undefined) continue;
    const dc0 = Math.abs((t % cols) - (home % cols));
    const dc = Math.min(dc0, cols - dc0);
    const dr = Math.floor(t / cols) - Math.floor(home / cols);
    const d = dc * dc + dr * dr;
    if (!best || d < best.d) best = { id: f, d };
  }
  return best ? { id: best.id, name: nameOfFaction(best.id) } : null;
}

function armyDetail(id: string) {
  const s = game();
  const a = s.armies[id];
  if (!a) return null;
  const me = playerFaction();
  const mine = a.owner === me;
  const here = settlementAt(a.tile);
  const full = movementOf(world, a.units);
  const sail =
    mine && here && s.settlements[here]!.owner === me && world.settlements[here]?.isPort
      ? (world.seaLanes[here] ?? [])
          .filter((l) => l.tiles <= world.sailTilesPerTurn && s.settlements[l.to])
          .map((l) => {
            const r = applyCommands(world, s, [
              { type: 'SailArmy', factionId: a.owner, armyId: id, toSettlement: l.to },
            ]);
            const rej = r.events.find((e) => e.type === 'CommandRejected');
            return {
              to: l.to,
              name: settlementById.get(l.to)?.name ?? l.to,
              owner: s.settlements[l.to]!.owner,
              ownerName: nameOfFaction(s.settlements[l.to]!.owner),
              tiles: l.tiles,
              ok: !rej,
              reason: rej && rej.type === 'CommandRejected' ? rej.reason : null,
            };
          })
      : [];
  return {
    id,
    owner: a.owner,
    ownerName: nameOfFaction(a.owner),
    ownerColor: colorOf(a.owner),
    isMine: mine,
    ...colRow(a.tile),
    units: unitRows(a.units),
    men: a.units.reduce((t, u) => t + u.men, 0),
    movement: a.movement,
    fullMovement: full,
    command: a.captain.command,
    settlement: here,
    settlementName: here ? (settlementById.get(here)?.name ?? here) : null,
    canGarrison: mine && !!here && s.settlements[here]!.owner === me,
    sail,
    maxUnits: world.army.maxUnits,
    general:
      a.general && s.characters[a.general]
        ? characterView(world, s, s.characters[a.general]!, me)
        : null,
    generalCandidates: mine ? candidates(world, s, a.owner, 'general') : [],
    plan: planOf(a),
  };
}

/**
 * Plans an order for the army towards a tile: a move, a merge, or a move that
 * ends next to a target to attack. Never changes the game.
 */
/** The army's standing march order, as tiles with the turn each is reached. */
function planOf(a: {
  tile: number;
  plan?: number[];
  movement: number;
  units: readonly { unit: string }[];
}) {
  if (!a.plan?.length || !world.map) return null;
  const snow = currentSnow(game());
  const costs: number[] = [];
  let prev = a.tile;
  for (const t of a.plan) {
    const c = prev % MAP_COLS;
    const r = Math.floor(prev / MAP_COLS);
    let dc = (t % MAP_COLS) - c;
    if (dc > 1) dc = -1;
    if (dc < -1) dc = 1;
    const dr = Math.floor(t / MAP_COLS) - r;
    costs.push(moveStepCost(world, game(), snow, c, r, dc, dr));
    prev = t;
  }
  // The order continues at the start of next turn with full movement.
  return {
    tiles: a.plan.map(colRow),
    stepTurns: turnsAlong(costs, 0, movementOf(world, a.units)),
  };
}

/**
 * Owner request (Phase 17c-3): the town's rally point and the road its new troops would take now
 * (the march itself is planned again when they are trained).
 */
function rallyView(id: string) {
  const s = game();
  const st = s.settlements[id];
  const home = world.settlementTile[id];
  if (!st?.rally || st.rally.owner !== st.owner || home === undefined || !world.map) return null;
  const goal = st.rally.tile;
  const path = findPath(world, s, st.owner, home, goal);
  const regionTown = world.map.regionSettlement[world.map.region[goal] ?? 0];
  const garrison = st.garrison.length ? st.garrison : [{ unit: '' }];
  const full = movementOf(world, garrison);
  return {
    ...colRow(goal),
    near: regionTown ? (settlementById.get(regionTown)?.name ?? regionTown) : '',
    tiles: path ? path.tiles.map(colRow) : [],
    stepTurns: path ? turnsAlong(path.costs, full, full) : [],
  };
}

/** Highlighted troops of a town's garrison, by their places in it. */
export interface Troops {
  town: string;
  units: readonly number[];
  /** What the player saw at those places. */
  seen: readonly { unit: string; men: number }[];
}

/**
 * The army that is meant by its id; or, for troops still in a garrison, the army they would march
 * out as (owner request, 30 December 2026: planned, previewed and ordered like any other).
 */
function marcher(who: string | Troops, s: GameState = game()): ArmyState | null {
  if (typeof who === 'string') return s.armies[who] ?? null;
  const st = s.settlements[who.town];
  const tile = world.settlementTile[who.town];
  const units = who.units.map((i, k) => {
    const g = st?.garrison[i];
    // (The garrison may have changed since: they are nobody then, not others in their stead.)
    return g?.unit === who.seen[k]?.unit && g?.men === who.seen[k]?.men ? g : undefined;
  });
  if (!st || tile === undefined || !units.length || units.some((u) => !u)) return null;
  return {
    id: '',
    owner: st.owner,
    tile,
    units: units.map((u) => ({ unit: u!.unit, men: u!.men, exp: 0 })),
    captain: { command: world.army.captainCommand[0] ?? 1 },
    general: null,
    landed: false,
    movement: garrisonMovement(
      world,
      units.map((u) => u!),
    ),
  };
}

/** The player's army that stands on the square of one of the player's towns, if any. */
function armyInTown(id: string): string | null {
  const s = game();
  const tile = world.settlementTile[id];
  return (
    sortedIds(s.armies).find(
      (a) => s.armies[a]!.tile === tile && s.armies[a]!.owner === s.settlements[id]?.owner,
    ) ?? null
  );
}

function planRoute(who: string | Troops, col: number, row: number) {
  const s = game();
  const a = marcher(who);
  const me = playerFaction();
  if (!a || a.owner !== me || !world.map) return null;
  const goal = row * MAP_COLS + col;
  if (goal === a.tile) return null;
  const enemyArmy = sortedIds(s.armies).find(
    (x) => s.armies[x]!.tile === goal && s.armies[x]!.owner !== me,
  );
  const town = settlementAt(goal);
  const townOwner = town ? s.settlements[town]!.owner : null;
  let target: { kind: 'army' | 'settlement'; id: string; owner: string } | null = null;
  if (enemyArmy) target = { kind: 'army', id: enemyArmy, owner: s.armies[enemyArmy]!.owner };
  else if (town && townOwner !== me) target = { kind: 'settlement', id: town, owner: townOwner! };
  if (target && !isHostile(s, me, target.owner))
    return {
      blocked: 'notAtWar' as const,
      target: { ...target, ownerName: nameOfFaction(target.owner) },
    };
  const path = findPath(world, s, me, a.tile, goal);
  if (!path) return { blocked: 'noRoute' as const, target: null };
  const stepTurns = turnsAlong(path.costs, a.movement, movementOf(world, a.units));
  const reachable = stepTurns.filter((t) => t === 1).length;
  const moveTiles = target ? path.tiles.slice(0, -1) : path.tiles;
  return {
    blocked: null,
    tiles: path.tiles.map(colRow),
    stepTurns,
    reachable,
    movePath: moveTiles,
    /** Adjacent already: the attack can be ordered right away. */
    adjacentNow: target !== null && path.tiles.length === 1,
    /** No movement left this turn (an attack needs some). */
    spent: a.movement <= 0,
    target: target ? { ...target, ownerName: nameOfFaction(target.owner) } : null,
    /** Owner request (Phase 17c-3): the route ends in an own town, whose garrison it joins. */
    ownTown: town && townOwner === me ? (settlementById.get(town)?.name ?? town) : null,
    turns: stepTurns.at(-1) ?? 1,
  };
}

type BattleOrder =
  /** `from`: highlighted troops of a garrison, who form up for it only when the attack begins. */
  | { kind: 'army'; armyId: string; targetArmyId: string; from?: Troops }
  /** Phase 17a (M12): one fleet attacking another. */
  | { kind: 'fleet'; fleetId: string; targetFleetId: string }
  | { kind: 'settlement'; armyId: string; settlementId: string; assault: boolean; from?: Troops }
  | { kind: 'sally'; settlementId: string };

function orderCommand(
  me: string,
  o: Exclude<BattleOrder, { kind: 'fleet' }>,
  stance: Stance,
): CombatCommand {
  if (o.kind === 'army')
    return {
      type: 'AttackArmy',
      factionId: me,
      armyId: o.armyId,
      targetArmyId: o.targetArmyId,
      stance,
    };
  if (o.kind === 'sally')
    return { type: 'Sally', factionId: me, settlementId: o.settlementId, stance };
  return {
    type: 'AttackSettlement',
    factionId: me,
    armyId: o.armyId,
    settlementId: o.settlementId,
    stance,
    assault: o.assault,
    onCapture: 'occupy',
  };
}

/** Everything the pre-battle dialog shows: both sides, the ground, and the odds per stance. */
/** Phase 17a (M12): the attack window for a fleet attacking a fleet: both fleets and the odds. */
function fleetPreview(o: Extract<BattleOrder, { kind: 'fleet' }>, me: string) {
  const s = game();
  const a = s.fleets[o.fleetId];
  const d = s.fleets[o.targetFleetId];
  if (!a || !d) return null;
  const cmd: Command = {
    type: 'AttackFleet',
    factionId: me,
    fleetId: o.fleetId,
    targetFleetId: o.targetFleetId,
  };
  const check = applyCommands(world, s, [cmd]).events.find((e) => e.type === 'CommandRejected');
  const reason = check && check.type === 'CommandRejected' ? check.reason : null;
  const odds = STANCES.map((stance, i) => {
    const inp = reason ? null : seaBattleSides(world, s, o.fleetId, o.targetFleetId, stance);
    if (!inp) return { stance, winBp: null, attackerLoss: 0, defenderLoss: 0 };
    const p = previewBattle(
      world.battle,
      inp.attacker,
      inp.defender,
      inp.field,
      s.rng,
      (s.meta.turn * 31 + i + 1) >>> 0,
      PREVIEW_RESOLVES,
    );
    return {
      stance,
      winBp: p.attackerWinBp,
      attackerLoss: p.attackerLoss,
      defenderLoss: p.defenderLoss,
    };
  });
  const side = (owner: string, ships: readonly { unit: string; men: number }[]) => ({
    owner,
    name: nameOfFaction(owner),
    color: colorOf(owner),
    units: unitRows(ships),
    leader: null,
  });
  return {
    reason,
    stormOnly: false,
    battle: true,
    attacker: side(a.owner, a.ships),
    defender: side(d.owner, d.ships),
    terrain: 'sea' as string | null,
    river: false,
    wallPct: 100,
    walled: false,
    siege: null,
    odds,
  };
}

/** Phase 17b (N4): what the siege window says about food and hunger. */
function siegeFood(siege: NonNullable<SettlementState['siege']>) {
  const hunger = siege.hunger ?? 0;
  return {
    by: siege.by,
    suppliesLeft: siege.suppliesLeft,
    equipment: siege.equipment,
    hunger,
    surrenderIn: Math.max(1, world.siege.surrenderAfterTurns - hunger),
  };
}

/**
 * Owner request (23 December 2026): how long until the besiegers have siege works enough to storm
 * the walls. 0 means they may storm now.
 */
function stormCountdown(s: GameState, sid: string) {
  const siege = s.settlements[sid]?.siege;
  const need = siege
    ? stormNeeds(world, s, besiegerOf(world, s, sid)?.id ?? siege.armyId, sid)
    : null;
  return {
    stormIn: need?.turns ?? 0,
    worksNeeded: need?.needed ?? 0,
    worksHave: need?.have ?? 0,
    worksPerTurn: need?.perTurn ?? 0,
  };
}

function battlePreview(o: BattleOrder) {
  let s = game();
  const me = playerFaction();
  if (!me) return null;
  if (o.kind === 'fleet') return fleetPreview(o, me);
  // Owner request (30 December 2026): troops still in the garrison, as if they had formed up.
  if (o.kind !== 'sally' && o.from) {
    const formed = applyCommands(world, s, [
      {
        type: 'FormArmy',
        factionId: me,
        settlementId: o.from.town,
        units: [...o.from.units],
        seen: [...o.from.seen],
      },
    ]);
    if (formed.events.some((e) => e.type === 'CommandRejected')) return null;
    o = { ...o, armyId: `army_${s.meta.nextArmyId}` };
    s = formed.state;
  }
  const st = o.kind === 'army' ? null : s.settlements[o.settlementId];
  const wallPct = st ? wallPctOf(world, world.siege, st) : 100;
  // Phase 17b (N5): walls without enough siege works can only be besieged; preview that instead.
  const need = o.kind === 'settlement' ? stormNeeds(world, s, o.armyId, o.settlementId) : null;
  const stormBlocked = !!need && need.turns > 0;
  if (stormBlocked && o.kind === 'settlement') o = { ...o, assault: false };
  const base = orderCommand(me, o, 'balanced');
  const check = applyCommands(world, s, [base]).events.find((e) => e.type === 'CommandRejected');
  const reason = check && check.type === 'CommandRejected' ? check.reason : null;
  const odds = STANCES.map((stance, i) => {
    const cmd = orderCommand(me, o, stance);
    const inp = reason ? null : battleInputs(world, world.siege, s, cmd);
    if (!inp) return { stance, winBp: null, attackerLoss: 0, defenderLoss: 0 };
    const p = previewBattle(
      world.battle,
      inp.attacker,
      inp.defender,
      inp.field,
      s.rng,
      (s.meta.turn * 31 + i + 1) >>> 0,
      PREVIEW_RESOLVES,
    );
    return {
      stance,
      winBp: p.attackerWinBp,
      attackerLoss: p.attackerLoss,
      defenderLoss: p.defenderLoss,
    };
  });
  const inp = reason ? null : battleInputs(world, world.siege, s, base);
  const sideRows = (
    side:
      | { owner: string; units: readonly { unit: { id: string }; men: number; exp: number }[] }
      | undefined,
  ) => (side ? unitRows(side.units.map((u) => ({ unit: u.unit.id, men: u.men, exp: u.exp }))) : []);
  // Who leads each side, and what their quality adds (owner request).
  const leaderName = (armyId: string | undefined, settlementId?: string) => {
    const g = armyId
      ? s.armies[armyId]?.general
      : settlementId
        ? s.settlements[settlementId]?.governor
        : null;
    return g ? (s.characters[g]?.name ?? null) : null;
  };
  const leaderOf = (
    side: { leaderPct?: number; command: number; moraleBonus?: number } | undefined,
    name: string | null,
  ) =>
    side
      ? {
          name,
          damagePct: side.leaderPct ?? 0,
          morale: side.command + (side.moraleBonus ?? 0),
        }
      : null;
  const attackerOwner = inp?.attacker.owner ?? me;
  const defenderOwner =
    inp?.defender.owner ??
    (o.kind === 'army' ? (s.armies[o.targetArmyId]?.owner ?? '') : (st?.owner ?? ''));
  // Phase 17a (M6): an army that began the siege this turn has no movement left, but may storm.
  const stormOnly =
    o.kind === 'settlement' &&
    (s.armies[o.armyId]?.movement ?? 1) <= 0 &&
    mayStormAfterBesieging(s, o.armyId, orderCommand(me, { ...o, assault: true }, 'balanced'));
  return {
    reason,
    stormOnly,
    stormNeeds: need
      ? { needed: need.needed, have: need.have, turns: need.turns, perTurn: need.perTurn }
      : null,
    // Phase 17b (N2): the troop matchups that will tell, in plain words in the window.
    matchups: inp
      ? matchups(world.battle, inp.attacker, inp.defender, inp.field).map((m) => ({
          kind: m.kind,
          mine: (m.side === 'attacker' ? inp.attacker.owner : inp.defender.owner) === me,
        }))
      : [],
    battle: inp !== null,
    attacker: {
      owner: attackerOwner,
      name: nameOfFaction(attackerOwner),
      color: colorOf(attackerOwner),
      // No fight (an empty town, or a siege without assault): still list the attacking troops.
      units: inp
        ? sideRows(inp.attacker)
        : o.kind === 'sally'
          ? unitRows(st?.garrison ?? [])
          : unitRows(s.armies[o.armyId]?.units ?? []),
      leader: leaderOf(
        inp?.attacker,
        leaderName(inp?.attackerArmy ?? undefined, o.kind === 'sally' ? o.settlementId : undefined),
      ),
    },
    defender: {
      owner: defenderOwner,
      name: nameOfFaction(defenderOwner),
      color: colorOf(defenderOwner),
      // No fight: list who holds the place (the garrison and any army inside) or the target army.
      units: inp
        ? sideRows(inp.defender)
        : o.kind === 'army'
          ? unitRows(s.armies[o.targetArmyId]?.units ?? [])
          : o.kind === 'sally'
            ? unitRows(s.armies[st?.siege?.armyId ?? '']?.units ?? [])
            : unitRows([
                ...(st?.garrison ?? []),
                ...sortedIds(s.armies)
                  .map((id) => s.armies[id]!)
                  .filter(
                    (a) => a.tile === world.settlementTile[o.settlementId] && a.owner === st?.owner,
                  )
                  .flatMap((a) => a.units),
              ]),
      leader: leaderOf(
        inp?.defender,
        leaderName(
          inp?.defenderArmy ?? undefined,
          o.kind === 'settlement' ? o.settlementId : undefined,
        ),
      ),
    },
    terrain: inp?.field.terrain ?? null,
    river: inp?.field.riverCrossing ?? false,
    // What the walls are worth in this battle: less when part of the defenders stand outside them.
    wallPct: inp && o.kind === 'settlement' ? inp.field.wallPct : wallPct,
    walled: wallPct > 100,
    siege: st?.siege ? siegeFood(st.siege) : null,
    odds,
  };
}

function diplomacy() {
  const s = game();
  const me = playerFaction();
  if (!me) return [];
  const mine = factionStrength(world, s, me);
  return (
    sortedIds(s.factions)
      .filter((f) => f !== me && f !== 'independent')
      .filter((f) => sortedIds(s.settlements).some((id) => s.settlements[id]!.owner === f))
      // Owner request (Phase 6b): only realms within diplomatic reach are listed.
      .filter((f) => inContact(world, s, me, f))
      .map((f) => {
        const atWar = s.wars.includes(warKey(me, f));
        const info = s.warInfo[warKey(me, f)];
        return {
          id: f,
          name: nameOfFaction(f),
          color: colorOf(f),
          atWar,
          years: atWar ? yearsAtWar(s, me, f) : 0,
          lost: info ? { mine: info.lost[me] ?? 0, theirs: info.lost[f] ?? 0 } : null,
          settlements: sortedIds(s.settlements).filter((id) => s.settlements[id]!.owner === f)
            .length,
          /** Their strength relative to yours, in percent. */
          strengthPct: Math.round((factionStrength(world, s, f) * 100) / Math.max(1, mine)),
          willAcceptPeace: atWar && acceptsPeace(world.war, s, f, me),
        };
      })
  );
}

/** Names behind the ids in events, so the screen can write the turn summary. */
export interface EventLabels {
  characters: Record<string, string>;
  traits: Record<string, string>;
  retinue: Record<string, string>;
  /** Phase 18d: the faith each human realm's crown holds now. */
  faiths?: Record<string, string>;
  /** Phase 15b: what each automated town did this turn, and why (its policy). */
  policy?: PolicyNoteView[];
}

export interface PolicyNoteView {
  faction: string;
  town: string;
  policy: string;
  kind: string;
  what: string;
}

function labelsFor(events: readonly GameEvent[]): EventLabels {
  const s = game();
  const faiths: Record<string, string> = {};
  for (const p of s.players) {
    const faith = p.factionId ? religionOf(world, s, p.factionId) : undefined;
    if (faith) faiths[p.factionId!] = faith;
  }
  const out: EventLabels = { characters: {}, traits: {}, retinue: {}, faiths };
  const person = (id: string | null | undefined) => {
    if (id && s.characters[id]) out.characters[id] = s.characters[id]!.name;
  };
  for (const e of events) {
    const x = e as Record<string, unknown>;
    for (const k of ['characterId', 'spouseId', 'father', 'mother', 'from', 'to'])
      if (typeof x[k] === 'string') person(x[k] as string);
    if (e.type === 'TraitChanged') {
      const t = world.traits[e.trait];
      const lvl = Math.max(1, e.level);
      out.traits[`${e.trait}:${e.level}`] =
        t?.levels.find((l) => l.level === lvl)?.label ?? e.trait;
    }
    if (e.type === 'RetinueJoined')
      out.retinue[e.retinue] = world.retinue[e.retinue]?.name ?? e.retinue;
  }
  return out;
}

function migrationContext() {
  return { world, scenarioId: scenario.id, startingTreasury: scenario.startingTreasury };
}

/**
 * Speed pass 5: the newest autosave, read in quiet moments while the title is shown, so that
 * Continue finds it ready (or goes on from where it is). It is used only by `load`, and only for
 * the very same bytes; whatever else begins a game forgets it, with its memory.
 */
let prepared: { bytes: Uint8Array; job: Job<LoadResult | null> } | null = null;
/** The world here is only the one behind the title. In a game nothing is made ready. */
let behindTitle = false;

/** Reads a save's text in pieces; null when anything is wrong with it (`load` then says what). */
function* preparing(text: Uint8Array): Steps<LoadResult | null> {
  try {
    const raw = yield* parsedJson(yield* textIn(text));
    const r = yield* readSaveSteps(raw, migrationContext());
    return r.ok ? r : null;
  } catch {
    return null;
  }
}

function forgetPrepared(): void {
  if (prepared) background.drop(prepared.job);
  prepared = null;
}

/** What the rest of a turn comes to. */
interface TurnDone {
  /** The orders that the human realms' town policies gave, with their reasons. */
  policy: { commands: Command[]; notes: PolicyNoteView[] };
  result: PlayTurnResult;
}

/**
 * Works out the rest of the turn from the game as it stands: each human realm's town policies,
 * then the computer's realms (and the realms of absent players), then the end of the turn. In
 * pieces, and without changing anything here: whether it is done at once when the turn ends or
 * beforehand, a bite at a time, is all the same (speed pass 4).
 */
function turnSteps(away: ReadonlySet<string>): Steps<TurnDone> {
  if (!turnStart) throw new Error('no game running');
  // Taken now: orders given later start this again, they never reach into it. The register of towns
  // is a fresh copy, for the rules keep by it how far each realm reaches (`reach.ts`), which also
  // hangs on what the realm knows: an attempt thrown away must leave nothing behind for the next.
  const start = { ...turnStart, settlements: { ...turnStart.settlements } };
  const from = { world, start, now: game(), orders: [...pending] };
  return (function* (): Steps<TurnDone> {
    const { world, start, now, orders } = from;
    const players = now.players;
    // Phase 15b: each human realm's town policies become ordinary commands, with their reasons.
    const policyNotes: PolicyNoteView[] = [];
    const policyOrders: Command[] = [];
    let planned = now;
    for (const p of players) {
      if (!p.factionId) continue;
      const plan = planPolicies(world, planned, p.factionId, policySettings);
      yield;
      if (!plan.commands.length && !plan.notes.length) continue;
      policyOrders.push(...plan.commands);
      planned = applyCommands(world, planned, plan.commands).state;
      yield;
      for (const n of plan.notes)
        policyNotes.push({
          faction: p.factionId,
          town: settlementById.get(n.settlement)?.name ?? n.settlement,
          policy: n.policy,
          kind: n.kind,
          what:
            n.kind === 'built' && n.what
              ? (world.buildings[n.what]?.levels[(n.level ?? 1) - 1]?.name ??
                world.buildings[n.what]?.name ??
                n.what)
              : n.kind === 'recruit' && n.what
                ? (world.units[n.what]?.name ?? n.what)
                : '',
        });
    }
    const result = yield* playTurnSteps(
      world,
      start,
      [
        ...orders,
        ...policyOrders,
        ...players.map((p) => ({ type: 'EndTurn' as const, playerId: p.id })),
      ],
      aiSettings,
      undefined,
      militarySettings,
      courtSettings,
      diplomacySettings,
      away,
    );
    return { policy: { commands: policyOrders, notes: policyNotes }, result };
  })();
}

/** Ends the turn: takes the turn worked out ahead when it still holds, or works it out now. */
function resolveTurn(away: ReadonlySet<string>) {
  if (!turnStart) throw new Error('no game running');
  const players = game().players;
  // The save of the turn before is packed first, should it still wait: however quickly the player
  // ends turns, each is in the browser's store before the next is worked out.
  packing.finishNow(background);
  {
    const holds = ahead?.revision === revision && ahead.away === awayKey(away);
    const ready = holds && !ahead?.job.failed ? ahead?.job : undefined;
    const { policy, result: r } = ready ? ready.finish() : runSteps(turnSteps(away));
    pending.push(...policy.commands);
    // Phase 13b: the Chronicle notes what this turn changed (display only, outside the state).
    chronicle.push(...recordChronicle(world, turnStart, r.state, r.events));
    chronicle.push(...chronicleStart(r.state, chronicle));
    // Owner, 29 December 2026: the wonders of every human realm that want its attention.
    const wonders: Record<string, WonderNews[]> = {};
    for (const f of humanRealms(r.state))
      wonders[f] = wonderNews(world, turnStart, r.state, r.events, f);
    noteScars(r.events, turnStart.meta.turn);
    scars = trimScars(scars, r.state.meta.turn);
    // Phase 14b: everyone's marches this turn, from where the map shows them now (the players'
    // own orders were already shown as they were given; the log begins with them).
    noteTrails(game(), r.state, r.log.slice(pending.length), true, r.events);
    turnStart = r.state;
    current = r.state;
    pending = [];
    const live = r.state.players.filter((p) => p.factionId !== null).length;
    // Online, each laptop keeps its own seat; on one computer the first live player goes next.
    active =
      seat ??
      Math.max(
        0,
        r.state.players.findIndex((p) => p.factionId !== null),
      );
    changed(AHEAD_AFTER_TURN_MS);
    return {
      view: view(),
      events: r.events,
      aiWork: r.aiWork,
      labels: { ...labelsFor(r.events), policy: policy.notes },
      wonders,
      handover: seat === null && live > 1,
      difficulty: r.state.rules.difficulty,
      // Every human realm that took part, including one that fell this turn (Phase 16b).
      achievements: Object.fromEntries(
        humanRealms(r.state, players).map((f) => [
          f,
          metAchievements(achievementDefs, achievementFacts(world, r.state, f), r.events, f),
        ]),
      ),
    };
  }
}

/** Applies one order to the game and keeps it for the turn's log. */
function giveOrder(
  cmd: Command,
  playerId?: string,
): { ok: true; events: GameEvent[] } | { ok: false; reason: string } {
  const before = game();
  // Multiplayer (19 December 2026): an order is only for the realm of the player who gave it.
  const by = playerId ?? before.players[active]?.id;
  if (!by) return { ok: false, reason: 'no player' };
  const problem = ownershipProblem(before, by, cmd);
  if (problem) return { ok: false, reason: problem };
  const r = applyCommands(world, before, [cmd]);
  const rejected = r.events.find((e) => e.type === 'CommandRejected');
  if (rejected && rejected.type === 'CommandRejected')
    return { ok: false, reason: rejected.reason };
  // Phase 14b: the army or fleet marches along its order on the 3D map.
  noteTrails(before, r.state, [cmd], false, r.events);
  pending.push(cmd);
  current = r.state;
  // A town the player sacks shows its ruins at once.
  noteScars(r.events, game().meta.turn);
  changed(AHEAD_AFTER_ORDER_MS);
  return { ok: true, events: r.events };
}

const api = {
  /** Receives the decoded map from the main thread (sent once, before the first game). */
  init(parts: {
    terrain: Uint8Array;
    flags: Uint8Array;
    region: Uint16Array;
    snowTier: Uint8Array;
    distLand?: Uint8Array;
    openOceanTens?: number;
  }): void {
    // The world was built when the worker started; the map only has to be added to it.
    world = addMap(world, {
      cols: MAP_COLS,
      rows: MAP_ROWS,
      terrain: parts.terrain,
      flags: parts.flags,
      region: parts.region,
      terrainKeys: mapMeta.terrain,
      rowWidthPct: mapMeta.rowWidthPct,
      snowTier: parts.snowTier,
      regionSettlement,
      regionType: regionTypes,
      ...(parts.distLand ? { distLand: parts.distLand } : {}),
      ...(parts.openOceanTens ? { openOceanTens: parts.openOceanTens } : {}),
      riverEastFlag: FLAG.riverEast,
      riverSouthFlag: FLAG.riverSouth,
    });
  },
  playableFactions(): { id: string; settlements: number }[] {
    return scenario.playableFactions.map((id) => ({
      id,
      settlements: scenario.settlements.filter((s) => settlementById.get(s)?.owner1000 === id)
        .length,
    }));
  },
  newGame(
    seed: number,
    pacing: Pacing,
    factionId: string | null,
    difficulty: Difficulty = 'normal',
    campaign: Campaign = 'long',
    /** Hot-seat (Phase 8): the realms of further human players, in play order. */
    others: string[] = [],
    /** Phase 17c-3 (J3): starting maps of the known world (fixed for the game). */
    historicalMaps = false,
    /** Multiplayer (19 December 2026): the players' names by seat, and how the game is played. */
    extra: {
      names?: (string | null)[];
      session?: SessionInfo;
      seat?: number;
      /** The world behind the title screen: nobody will end its turn, so it is not prepared. */
      title?: boolean;
    } = {},
  ): WorkerGameView {
    behindTitle = extra.title === true;
    if (!behindTitle) forgetPrepared();
    const level = Math.max(0, DIFFICULTIES.indexOf(difficulty));
    turnStart = newGame(world, {
      campaign,
      difficulty: {
        level: DIFFICULTIES[level]!,
        aiIncomePct: balanceArray('difficulty.aiIncomePct')[level] ?? 0,
        aiAggressionPct: balanceArray('difficulty.aiAggressionPct')[level] ?? 100,
      },
      scenarioId: scenario.id,
      seed,
      pacing,
      startYear: balanceNumber('calendar.startYear'),
      winterSeverityBp: balanceArray('climate.winterSeverityBp'),
      snowShiftMax: balanceNumber('climate.snowShiftMax'),
      players: [factionId, ...others].map((f, i) => {
        const name = extra.names?.[i]?.trim().slice(0, MAX_NAME_LENGTH);
        return { id: `p${i + 1}`, factionId: f, ...(name ? { name } : {}) };
      }),
      ...(extra.session ? { session: extra.session } : {}),
      startingTreasury: scenario.startingTreasury,
      historicalMaps,
    });
    current = turnStart;
    pending = [];
    ledger = [];
    chronicle = chronicleStart(turnStart, []);
    scars = {};
    forgetWalks();
    seat = extra.seat ?? null;
    active = seat ?? 0;
    lastAway = NOBODY;
    changed(AHEAD_AFTER_OPENING_MS, !extra.title);
    return view();
  },
  view,
  settlementDetail,
  /** Applies one player command immediately (so the screen updates) and keeps it for the turn's log. */
  command(
    cmd: Command,
    /** Multiplayer: the player who gave the order (another laptop's); by default the one here. */
    playerId?: string,
  ):
    | { ok: true; view: WorkerGameView; events: GameEvent[]; labels: EventLabels }
    | { ok: false; reason: string } {
    const r = giveOrder(cmd, playerId);
    return r.ok
      ? { ok: true, view: view(), events: r.events, labels: labelsFor(r.events) }
      : { ok: false, reason: r.reason };
  },
  /**
   * Speed pass 5: the same for the order of another player, without a new view: the page draws
   * several of them at once (`viewSince`). `now`: this one concerns the player here, and is shown
   * without delay.
   */
  follow(
    cmd: Command,
    playerId: string,
  ): { ok: true; now: boolean } | { ok: false; reason: string } {
    const before = game();
    const r = giveOrder(cmd, playerId);
    return r.ok
      ? { ok: true, now: concerns(before, game(), playerFaction()) }
      : { ok: false, reason: r.reason };
  },
  /** Speed pass 5: the view, or null if the game is still the one of revision `have`. */
  viewSince: (have: number): WorkerGameView | null => (revision === have ? null : view()),
  armies: () => [
    ...armyMarkers(),
    ...fleetMarkers(world, game(), playerFaction(), MAP_COLS).map((f) => ({
      ...f,
      ...trailOf(f.id),
    })),
  ],
  fleetDetail: (id: string) => fleetDetail(world, game(), id, playerFaction(), MAP_COLS),
  fleetOrder: (id: string, col: number, row: number) =>
    fleetOrder(world, game(), id, col, row, MAP_COLS),
  embarkOptions: (armyId: string) => embarkOptions(world, game(), armyId),
  boardPlan: (who: string | Troops, col: number, row: number) =>
    boardPlan(world, game(), marcher(who), row * MAP_COLS + col, playerFaction(), MAP_COLS),
  tech: () => {
    const s = game();
    return techView(
      world,
      s,
      playerFaction(),
      dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear).year,
    );
  },
  armyDetail,
  armyInTown,
  governorView,
  outliner,
  /** Phase 15b: the advisor's counsellor and hints for the player's realm. */
  advisor: () => {
    const me = playerFaction();
    const s = game();
    if (!me) return null;
    const facts = advisorFacts(world, s, me);
    if (!facts) return null;
    const cid = pickCounsellor(world, s, me);
    return {
      counsellor: cid ? characterView(world, s, s.characters[cid]!, me) : null,
      hints: advisorHints(facts),
    };
  },
  /** Hostile armies right beside an army (owner request: an intercepted army may attack them). */
  adjacentEnemies(armyId: string): { id: string; ownerName: string }[] {
    const s = game();
    const a = s.armies[armyId];
    if (!a) return [];
    return sortedIds(s.armies)
      .filter((id) => {
        const o = s.armies[id]!;
        return (
          o.owner !== a.owner &&
          isHostile(s, a.owner, o.owner) &&
          chebyshev(world, a.tile, o.tile) <= 1
        );
      })
      .map((id) => ({ id, ownerName: nameOfFaction(s.armies[id]!.owner) }));
  },
  relations: () => relationsView(world, game(), playerFaction()),
  /** The map of relations: those of `from`, or of the player's own realm. */
  realmTies: (from: string | null) => {
    const whose = from ?? playerFaction();
    return whose ? realmTies(world, game(), playerFaction(), whose) : null;
  },
  dealOptions: (target: string) => dealOptions(world, game(), playerFaction(), target),
  dealPreview: (target: string, items: DealItem[]) =>
    dealPreview(world, game(), playerFaction(), target, items),
  offers: () => offersView(game(), playerFaction()),
  faith: (id: string) => faithView(world, game(), id),
  sanctioned: () => sanctionedView(world, game(), playerFaction()),
  describeItems: (items: DealItem[]) => items.map((i) => describeItem(game(), i)),
  /** Realm events waiting for the player's choice (Phase 6b), with each choice's effects. */
  stories: () => [
    ...storiesView(world, game(), playerFaction()),
    // Phase 15a: crises waiting for the player's choice, as cards of the same kind.
    ...crisisStoriesView(world, game(), playerFaction()),
    // Phase 18b: religious life, last (the pop-up setting may hide some).
    ...faithStoriesView(world, game(), playerFaction()),
  ],
  /**
   * Phase 15a, for checks and screenshots only: announces a crisis now, as if its year had come
   * (the console hook `__anno.crisis(id)`). Not part of the turn log.
   */
  debugWarnCrisis: (id: string) => {
    if (!turnStart || !current) return null;
    turnStart = warnCrisis(world, turnStart, id).state;
    current = warnCrisis(world, current, id).state;
    changed(AHEAD_AFTER_ORDER_MS);
    return view();
  },
  /** Phase 15a: the Ambitions window. */
  ambitions: () => ambitionsView(world, game(), playerFaction()),
  /** Phase 18b: the Religion window, and the faith most people follow in every town. */
  religion: () => religionView(world, game(), playerFaction()),
  /** Phase 19: the Wonders window. */
  wonders: () => wondersView(world, game(), playerFaction()),
  faithMap: () => faithMap(world, game()),

  court: (faction?: string) =>
    courtView(world, game(), faction ?? playerFaction() ?? '', playerFaction()),
  character: (id: string) => {
    const c = game().characters[id];
    return c ? characterView(world, game(), c, playerFaction()) : null;
  },
  agents: () => {
    // (Only the map asks for these, right after the armies.)
    mapAsked = revision;
    return agentMarkers(world, game(), playerFaction()).map((a) => ({ ...a, ...trailOf(a.id) }));
  },
  /** Speed pass 5: the map has drawn what it was last told of armies and agents. */
  mapShown(): void {
    mapDrawn = mapAsked;
  },
  agentDetail: (id: string) => agentDetail(world, game(), id, playerFaction()),
  planAgentRoute: (id: string, col: number, row: number) =>
    planAgentRoute(world, game(), id, col, row, playerFaction()),
  /** Tiles the player sees now (1 byte each), or null for an observer; transferred. */
  fog(): Uint8Array | null {
    const me = playerFaction();
    if (!me) return null;
    // Phase 17c-3: 1 in sight, 0 known, 2 never known (a fresh array, so it can be transferred).
    const vis = mapKnowledge(world, game(), me);
    return Comlink.transfer(vis, [vis.buffer as ArrayBuffer]);
  },
  /**
   * 3D map (Phase 10b): how towns stand now (size, walls, buildings, work in progress), for the
   * player's own towns and those in sight. Others keep the look the player last knew (their data).
   */
  townLooks(): Record<
    string,
    {
      tier: number;
      buildings: Record<string, number>;
      constructing: boolean;
      sackedYearsAgo?: number;
      prosperity: number;
      monument?: NonNullable<SettlementLook['monument']>;
    }
  > {
    const s = game();
    const me = playerFaction();
    const vis = me ? seenBy(world, s, me) : null;
    const out: Record<
      string,
      {
        tier: number;
        buildings: Record<string, number>;
        constructing: boolean;
        sackedYearsAgo?: number;
        prosperity: number;
        monument?: NonNullable<SettlementLook['monument']>;
      }
    > = {};
    for (const id of sortedIds(s.settlements)) {
      const st = s.settlements[id]!;
      const tile = world.settlementTile[id];
      const seen = !vis || st.owner === me || (tile !== undefined && vis[tile] === 1);
      if (!seen) continue;
      // Ruins after a sack (Phase 14a), in years, so both pacings rebuild at the same speed; and
      // in a few steps (speed pass 5): the map builds the town anew whenever the number changes.
      const sacked =
        scars[id] !== undefined
          ? ruinYears(((s.meta.turn - scars[id]) * halfYearsPerTurn(s.meta.pacing)) / 2)
          : undefined;
      out[id] = {
        tier: st.tier,
        buildings: { ...st.buildings },
        constructing: st.buildQueue.length > 0,
        ...(sacked !== undefined ? { sackedYearsAgo: sacked } : {}),
        ...monumentLook(st, id),
        // How busy its fields, quay and market look (Phase 14a, display only).
        prosperity: prosperity(
          {
            type: st.type,
            tier: st.tier,
            population: st.population,
            rioting: st.rioting,
            besieged: st.siege !== null,
            plague: (s.history.plague[id]?.untilTurn ?? -1) >= s.meta.turn,
            ...(sacked !== undefined ? { sackedYearsAgo: sacked } : {}),
          },
          world.rules,
        ),
      };
    }
    return out;
  },
  /** 3D map (Phase 10b): the player's active trade links, each once, with its yearly value and kind. */
  /**
   * Trade routes for the 3D map's trade view: every active trade link the player can see (one
   * end held by the player or in sight), with whether it crosses between two realms (trade under
   * trading rights) and whether the player takes part.
   */
  tradeRoutes(): {
    a: string;
    b: string;
    kind: 'land' | 'sea';
    value: number;
    crossRealm: boolean;
    mine: boolean;
  }[] {
    const s = game();
    const me = playerFaction();
    const vis = me ? seenBy(world, s, me) : null;
    const known = (id: string) => {
      const st = s.settlements[id];
      if (!st) return false;
      if (!vis || st.owner === me) return true;
      const tile = world.settlementTile[id];
      return tile !== undefined && vis[tile] === 1;
    };
    const seen = new Set<string>();
    const out: {
      a: string;
      b: string;
      kind: 'land' | 'sea';
      value: number;
      crossRealm: boolean;
      mine: boolean;
    }[] = [];
    const canTrade = (x: string, y: string) => tradeAllowed(s, x, y);
    for (const id of stableIds(s.settlements)) {
      const st = s.settlements[id]!;
      if (st.owner === 'independent' || !known(id)) continue;
      for (const l of tradeLinks(world, s.settlements, id, canTrade)) {
        const key = id < l.to ? `${id}|${l.to}` : `${l.to}|${id}`;
        if (seen.has(key)) continue;
        // Phase 17c-3: no route to a town the player has never heard of.
        if (me && !knowsTown(world, s, me, l.to)) continue;
        seen.add(key);
        const other = s.settlements[l.to]!;
        out.push({
          a: id,
          b: l.to,
          kind: l.kind,
          value: l.value,
          crossRealm: other.owner !== st.owner,
          mine: st.owner === me || other.owner === me,
        });
      }
    }
    return out;
  },
  /**
   * Roads for the 3D map: every pair of neighbouring settlements, with the road level the player
   * knows (the lower of the two towns' roads; towns out of sight count as tracks, level 0).
   */
  roads(): { a: string; b: string; level: number }[] {
    const s = game();
    const me = playerFaction();
    const vis = me ? seenBy(world, s, me) : null;
    const level = (id: string) => {
      const st = s.settlements[id];
      if (!st) return 0;
      const tile = world.settlementTile[id];
      const seenNow = !vis || st.owner === me || (tile !== undefined && vis[tile] === 1);
      return seenNow ? (st.buildings['roads'] ?? 0) : 0;
    };
    const out: { a: string; b: string; level: number }[] = [];
    for (const a of stableIds(world.neighbours))
      for (const b of world.neighbours[a] ?? []) {
        if (b <= a || s.settlements[a]?.dormant || s.settlements[b]?.dormant) continue;
        if (me && (!knowsTown(world, s, me, a) || !knowsTown(world, s, me, b))) continue;
        out.push({ a, b, level: Math.min(level(a), level(b)) });
      }
    return out;
  },
  /** Settings (Phase 8): the colour-blind-safe realm palette for markers and views. */
  setColourBlind(on: boolean): void {
    setColourBlind(on);
  },
  planRoute,
  battlePreview,
  diplomacy,
  endTurn(): {
    view: WorkerGameView;
    events: GameEvent[];
    aiWork: Record<string, number>;
    labels: EventLabels;
    /** What the turn brought each human realm's wonders. */
    wonders: Record<string, WonderNews[]>;
    /** Hot-seat: the computer must be handed to the (now active) next player. */
    handover: boolean;
    /** Phase 16b: the achievements each human realm met at the end of this turn. */
    achievements: Record<string, string[]>;
    difficulty: string;
  } {
    if (!turnStart) throw new Error('no game running');
    // Hot-seat (Phase 8): the next human plays before the computer moves.
    // A player whose realm has fallen is an observer and is skipped.
    const next = nextHuman();
    if (next >= 0) {
      active = next;
      changed(AHEAD_AFTER_TURN_MS);
      return {
        view: view(),
        events: [],
        aiWork: {},
        labels: labelsFor([]),
        wonders: {},
        handover: true,
        achievements: {},
        difficulty: game().rules.difficulty,
      };
    }
    return resolveTurn(new Set());
  },
  /**
   * Multiplayer, online (19 December 2026): every laptop resolves the turn when the host says so,
   * with the same set of absent realms (the computer leads them this turn).
   */
  resolveOnline(away: string[]): ReturnType<typeof resolveTurn> {
    if (!turnStart) throw new Error('no game running');
    lastAway = new Set(away);
    return resolveTurn(lastAway);
  },
  /**
   * Speed pass 5: this player was the last to end the turn, so the host's word to work it out is on
   * its way: begins at once instead of after the quiet time (see `changed`).
   */
  prepareOnline(away: string[]): void {
    const absent = new Set(away);
    if (ahead?.revision === revision && ahead.away === awayKey(absent)) return;
    forgetAhead();
    beginAhead(absent);
  },
  /**
   * Multiplayer: the seats (ids, realms, names) and the turn with the number of orders given in
   * it, without building a whole view.
   */
  seats(): { players: GameState['players']; turn: number; orders: number } {
    const g = game();
    return {
      players: g.players.map((p) => ({ ...p })),
      turn: g.meta.turn,
      orders: pending.length,
    };
  },
  /** Multiplayer, online: this laptop plays `index` in `players` (its view and its orders). */
  setSeat(index: number | null): WorkerGameView | null {
    seat = index;
    walks = [];
    if (index !== null) active = index;
    changed(AHEAD_AFTER_OPENING_MS);
    return turnStart ? view() : null;
  },
  /**
   * Multiplayer: the game's fingerprint, the same on every laptop whatever seat each plays (so
   * laptops can check they still agree).
   */
  sharedHash(): string {
    return runSteps(sharedHashSteps(game()));
  },
  /** Speed pass 5: the one the laptops compare after every turn: as the turn began. */
  turnHash,
  /** Speed pass 5: where this laptop stands in the online game (see `standing.ts`). */
  async standing(): Promise<Standing> {
    const at = { turn: game().meta.turn, orders: pending.length, given: ordersPrint(pending) };
    return { ...at, start: await turnHash() };
  },
  /** What a laptop that stands at `at` has missed; null if its game is another one. */
  async missing(at: Standing): Promise<{ player: string; cmd: Command }[] | null> {
    const s = game();
    const here = { turn: s.meta.turn, orders: [...pending] };
    const orders = missingOrders(at, { ...here, start: await turnHash() });
    const giver = (cmd: Command) =>
      s.players.find((p) => p.factionId === commandFaction(s, cmd))?.id ?? '';
    return orders && orders.map((cmd) => ({ player: giver(cmd), cmd }));
  },
  /**
   * Multiplayer: the state at the start of this turn and the orders given since, gzipped, so a
   * laptop that joins or rejoins arrives at exactly the same game (`restore`).
   */
  snapshot(gameVersion: string): Uint8Array {
    if (!turnStart) throw new Error('no game running');
    const bytes = gzipSync(
      strToU8(
        JSON.stringify({
          save: makeSave(
            turnStart,
            gameVersion,
            // (Speed pass 5: worked out for this turn already, as a rule.)
            runSteps(sharedHashSteps(turnStart)),
            ledger,
            chronicle,
            scars,
          ),
          pending,
        }),
      ),
      { level: SAVE_GZIP_LEVEL },
    );
    return Comlink.transfer(bytes, [bytes.buffer as ArrayBuffer]);
  },
  /** Multiplayer: takes on a game sent by the host (`snapshot`), playing `index` in `players`. */
  restore(
    bytes: Uint8Array,
    index: number,
  ): { ok: true; view: WorkerGameView } | { ok: false; reason: string } {
    forgetPrepared();
    let raw: { save: unknown; pending: unknown };
    try {
      raw = JSON.parse(strFromU8(gunzipSync(bytes))) as { save: unknown; pending: unknown };
    } catch {
      return { ok: false, reason: 'the game sent by the host is damaged' };
    }
    const r = readSave(raw.save, migrationContext());
    if (!r.ok) return r;
    if (r.save.state.meta.scenarioId !== scenario.id)
      return { ok: false, reason: 'the host plays another scenario' };
    const orders = parseCommands(raw.pending);
    if (!orders) return { ok: false, reason: 'the orders sent by the host are damaged' };
    const after = applyCommands(world, r.save.state, orders);
    if (after.events.some((e) => e.type === 'CommandRejected'))
      return { ok: false, reason: 'the orders sent by the host do not fit the game' };
    behindTitle = false;
    turnStart = r.save.state;
    sharedHashes.set(turnStart, r.save.stateHash);
    current = after.state;
    pending = [...orders];
    ledger = r.save.ledger;
    chronicle = [...r.save.chronicle, ...chronicleStart(r.save.state, r.save.chronicle)];
    scars = { ...r.save.scars };
    forgetWalks();
    seat = index;
    active = index;
    changed(AHEAD_AFTER_OPENING_MS);
    return { ok: true, view: view() };
  },
  /**
   * Gzipped save bytes of the current state, including commands given this turn (they are
   * already applied); transferred, not copied. Phase 16a: with the turn and date of the state
   * actually saved, so its label always matches.
   *
   * Speed pass 4: with `later` (the autosave after a turn) the game is taken down now, exactly as
   * it stands, but packed in small bites, so the page's questions about the new turn need not wait
   * for it. Turns ended meanwhile do not change what is saved, and saves are packed in order.
   */
  async save(
    gameVersion: string,
    later = false,
  ): Promise<{
    bytes: Uint8Array;
    hash: string;
    turn: number;
    year: number;
    season: 'summer' | 'winter' | null;
  }> {
    const s = game();
    const d = dateOfTurn(s.meta.turn, s.meta.pacing, s.meta.startYear);
    const job = new Job(saveSteps(s, gameVersion));
    const { packed, hash } = later ? await background.add(job, true).result() : job.finish();
    const bytes = await packed;
    return Comlink.transfer({ bytes, hash, turn: s.meta.turn, year: d.year, season: d.season }, [
      bytes.buffer as ArrayBuffer,
    ]);
  },
  /** Phase 12b: adds the interface's message lines for a turn to the ledger. */
  addLedger(entries: LedgerEntry[]): void {
    // Review B9: with historical starting maps, news about realms the player has neither met nor
    // seen a town of stays out of their ledger.
    const s = game();
    const known = new Map<string, boolean>();
    const knows = (me: string, realm: string): boolean => {
      const k = `${me}|${realm}`;
      let v = known.get(k);
      if (v === undefined) {
        v =
          realm === me ||
          contactsOf(world, s, me).includes(realm) ||
          settlementsOf(s.settlements, realm).some((id) => knowsTown(world, s, me, id));
        known.set(k, v);
      }
      return v;
    };
    const kept = entries.filter(
      (e) =>
        e.mine ||
        e.global ||
        !s.knowledge?.[e.faction] ||
        !e.realms?.length ||
        e.realms.some((r) => knows(e.faction, r)),
    );
    ledger = trimLedger([...ledger, ...kept], s.meta.turn);
  },
  /** Phase 12b: the ledger lines of one realm, oldest first. */
  ledgerOf(faction: string): (LedgerEntry & { year: number; season: Season })[] {
    const m = game().meta;
    return ledger
      .filter((e) => e.faction === faction)
      .map((e) => ({ ...e, ...dateOfTurn(e.turn, m.pacing, m.startYear) }));
  },
  /** Phase 16b: what a realm's Hall of Chronicles entry records. */
  hallFacts(faction: string): HallFacts {
    const s = game();
    const a = achievementFacts(world, s, faction);
    return {
      realm: faction,
      realmName: factionById.get(faction)?.name ?? faction,
      scenario: s.meta.scenarioId,
      seed: s.meta.seed,
      difficulty: s.rules.difficulty,
      startYear: s.meta.startYear,
      year: a.year,
      turn: s.meta.turn,
      towns: a.towns,
      treasury: a.treasury,
      ambitionsDone: a.ambitionsDone,
    };
  },
  /** Phase 13b: one realm's Chronicle, with every name it needs. */
  chronicleOf(faction: string): ChronicleView {
    return chronicleView(world, game(), chronicle, faction);
  },
  /** The current state hash (shown in the debug overlay). */
  stateHash: (): string => currentHash(),
  /**
   * Phase 16a: checks a save without loading it (unpacks it, checks its fingerprint, migrates it
   * and checks it fits this world). The current game is untouched.
   */
  verifySave(
    bytes: Uint8Array,
  ): { ok: true; turn: number; scenarioId: string } | { ok: false; reason: string } {
    let raw: unknown;
    try {
      raw = JSON.parse(strFromU8(gunzipSync(bytes)));
    } catch {
      return { ok: false, reason: 'the file is damaged or not a save' };
    }
    const r = readSave(raw, migrationContext());
    if (!r.ok) return r;
    const st = r.save.state;
    if (st.meta.scenarioId === scenario.id)
      for (const id of Object.keys(st.settlements))
        if (!world.settlements[id])
          return { ok: false, reason: `this save refers to an unknown settlement (${id})` };
    return { ok: true, turn: st.meta.turn, scenarioId: st.meta.scenarioId };
  },
  /**
   * Speed pass 5: begins to read the newest autosave for a `load` that may follow. `bytes` are the
   * file, `text` what is in it (as UTF-8, unpacked by the page).
   */
  prepare(bytes: Uint8Array, text: Uint8Array): void {
    // (The page may have unpacked it too late, when the player was in a game already.)
    if (!behindTitle || (prepared && sameBytes(prepared.bytes, bytes))) return;
    forgetPrepared();
    prepared = { bytes, job: background.add(new Job(preparing(text))) };
  },
  /** Opens a save: a file's bytes, or (`unpacked`) the text in it as UTF-8. */
  load(
    bytes: Uint8Array,
    unpacked = false,
  ):
    | {
        ok: true;
        view: WorkerGameView;
        /** The loaded state's hash, worked out afresh. */
        hash: string;
        savedHash: string;
        migratedFrom: number | null;
      }
    | { ok: false; reason: string; scenarioId?: string } {
    const ready = prepared && sameBytes(prepared.bytes, bytes) ? prepared.job : null;
    forgetPrepared();
    let r = ready?.finish() ?? null;
    if (!r) {
      let raw: unknown;
      try {
        raw = JSON.parse(strFromU8(unpacked ? bytes : gunzipSync(bytes)));
      } catch {
        return { ok: false, reason: 'the file is damaged or not a save' };
      }
      r = readSave(raw, migrationContext());
    }
    if (!r.ok) return r;
    // A save from the other scenario: the page reloads into that scenario and loads it there.
    if (r.save.state.meta.scenarioId !== scenario.id)
      return { ok: false, reason: 'scenario', scenarioId: r.save.state.meta.scenarioId };
    for (const id of Object.keys(r.save.state.settlements)) {
      if (!world.settlements[id])
        return { ok: false, reason: `this save refers to an unknown settlement (${id})` };
    }
    behindTitle = false;
    turnStart = r.save.state;
    current = turnStart;
    pending = [];
    active = Math.min(r.save.state.meta.activePlayer ?? 0, r.save.state.players.length - 1);
    // An online game loaded here is hosted again: the host says which seat this laptop plays.
    seat = null;
    ledger = r.save.ledger;
    chronicle = [...r.save.chronicle, ...chronicleStart(r.save.state, r.save.chronicle)];
    scars = { ...r.save.scars };
    forgetWalks();
    // (`readSave` has just worked out this very fingerprint and compared it with the file's.)
    if (turnStart.meta.activePlayer === active)
      hashCache.set(turnStart, { active, hash: r.save.stateHash });
    changed(AHEAD_AFTER_OPENING_MS);
    return {
      ok: true,
      view: view(),
      hash: currentHash(),
      savedHash: r.save.stateHash,
      migratedFrom: r.migratedFrom,
    };
  },
};

export type WorkerApi = typeof api;
export type SettlementDetail = NonNullable<ReturnType<typeof settlementDetail>>;
export type ArmyDetail = NonNullable<ReturnType<typeof armyDetail>>;
export type RoutePlan = NonNullable<ReturnType<typeof planRoute>>;
export type RouteTarget = NonNullable<Extract<RoutePlan, { blocked: null }>['target']>;
export type BattlePreviewView = NonNullable<ReturnType<typeof battlePreview>>;
export type DiplomacyRow = ReturnType<typeof diplomacy>[number];
export type { BattleOrder };
Comlink.expose(api);
