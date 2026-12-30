/** View models the UI renders. app builds these from sim state and static data. */
import type { WonderView } from './monuments/view.ts';
import type { EventPicture } from './illustrations/settings.ts';

export type Season = 'summer' | 'winter' | null;

export interface GameView {
  turn: number;
  year: number;
  season: Season;
  /** 1 or 2 turns a year, or '18m': a year and a half (Phase 17d, the short campaign). */
  pacing: 1 | 2 | '18m';
  seed: number;
  /** Goes up whenever the game state changes. */
  revision: number;
}

export interface ProvenanceView {
  status: 'documented' | 'estimated' | 'invented';
  sourceIds: string[];
  note: string;
}

export interface SettlementView {
  id: string;
  name: string;
  localNames: { lang: string; name: string; script?: string | undefined }[];
  modernName: string;
  regionName: string;
  type: 'city' | 'castle';
  tier: number;
  owner1000: { id: string; name: string; color: string } | null;
  currentOwner: { id: string; name: string; color: string } | null;
  localPolityName: string | null;
  isPort: boolean;
  onRiver: boolean;
  isCapital: boolean;
  greatCity: boolean;
  foundedYear: number | null;
  lat: number;
  lon: number;
  col: number;
  row: number;
  landForced: boolean;
  provenance: ProvenanceView;
}

export interface SaveSlotView {
  slot: string;
  turn: number;
  year: number;
  season: Season;
  hash: string;
}

export interface StatsView {
  avgFps: number;
  worstFrameMs: number;
  ppt: number;
}

export interface FactionSummaryView {
  id: string;
  name: string;
  color: string;
  treasury: number;
  incomePerTurn: number;
  expensesPerTurn: number;
  /** Phase 12b: per-turn sources of the income and expenses. */
  parts?:
    | {
        towns: number;
        garrisons: number;
        armies: number;
        agents: number;
        size?: number;
        wonders?: number;
      }
    | undefined;
}

export interface OrderView {
  total: number;
  /** Phase 17b-2 (N10): at or above this the town is content (balance `order.contentBp`). */
  contentBp?: number;
  /** Review 3c: chance (bp) of a riot and of a revolt at the next turn. */
  riotBp?: number;
  revoltBp?: number;
  /** Turns left in which the survivors of a massacre can't revolt (0 = not petrified). */
  petrifiedTurns?: number;
  /** The ruler's soldiers in the town outnumber its people: order is low enough, but no revolt. */
  outnumbered?: boolean;
  /** Signed contributions in basis points, in display order. */
  parts: { key: string; value: number; sub?: { label: string; value: number }[] }[];
}

export interface IncomeView {
  tax: number;
  trade: number;
  farming: number;
  mining: number;
  pilgrims: number;
  corruption: number;
  upkeep: number;
  /** Phase 19: coin from visitors to the town's wonder, and what it costs to keep. */
  visitors?: number;
  wonder?: number;
  net: number;
}

export interface BuildOptionView {
  chain: string;
  name: string;
  levelName: string;
  level: number;
  category: string;
  ok: boolean;
  cost: number;
  turns: number;
  reason: string | null;
  effects?: { kind: string; value: number }[];
}

export interface RecruitOptionView {
  unit: string;
  name: string;
  men: number;
  cost: number;
  upkeep: number;
  turns: number;
  tags: string[];
  ok: boolean;
  reason: string | null;
}

export interface SettlementEconomyView {
  id: string;
  owner: string;
  ownerName: string;
  ownerColor: string;
  independentName: string | null;
  isMine: boolean;
  /** Phase 17a (M13): our relation with a foreign owner (a stance, or 'yourVassal' / 'yourOverlord'); null for our own and Independent towns. */
  relation?: string | null;
  /** The realm's capital now (it can be moved). */
  isCapital?: boolean;
  /** Making this the capital (owner request, December 2026): cost, and why not when blocked. */
  capitalMove?: { cost: number; blocked: string | null } | null;
  /**
   * Owner request (Phase 17c-3): where newly trained land troops march (the region's town names
   * the place), with the road there; null when they stay in the garrison.
   */
  rally?: {
    col: number;
    row: number;
    near: string;
    tiles: { col: number; row: number }[];
    stepTurns: number[];
  } | null;
  /** Phase 15b: the town's own policy ('none', or null to follow the realm's), the realm's default, and the spending share. */
  policy?: { own: string | null; realm: string | null; spendPct: number } | null;
  type: 'city' | 'castle';
  tier: number;
  population: number;
  growthBpYear: number;
  /** Review 3a: the parts of the yearly growth (bp), for the population card. */
  growthParts?: { key: string; value: number }[];
  /**
   * People a year moving in from (+) or away to (−) other towns, the largest groups first, and the
   * population up to which neighbours move in; null when nobody moves (nothing is shown then).
   */
  moving?: { net: number; fillTo: number; towns: { name: string; people: number }[] } | null;
  taxRate: 0 | 1 | 2 | 3;
  rioting: boolean;
  order: OrderView;
  /** Per turn. */
  income: IncomeView;
  religions: { id: string; name: string; bp: number }[];
  buildings: {
    chain: string;
    name: string;
    level: number;
    levelName: string;
    category?: string;
    effects?: { kind: string; value: number }[];
    /** Coin returned if the top level is torn down (Phase 8). */
    demolishRefund?: number;
    /** Why it cannot be torn down, or null. */
    demolishBlocked?: string | null;
  }[];
  /** Phase 19: the town's great building, if it has one. */
  wonder?: WonderView | null;
  buildQueue: {
    chain: string;
    name: string;
    level: number;
    levelName: string;
    turnsLeft: number;
    totalTurns?: number;
    category?: string;
    effects?: { kind: string; value: number }[];
    cost: number;
  }[];
  buildOptions: BuildOptionView[];
  /** `leftPct`: marched there this turn; how much of its movement is left. */
  garrison: { unit: string; name: string; men: number; tags?: string[]; leftPct?: number }[];
  /** Units one army holds at most: no more can be highlighted to march (owner, 30 December 2026). */
  armyMax: number;
  /** Units of the player's army that stands in the town (more can join it there); null without one. */
  armyHere: number | null;
  recruitQueue: {
    unit: string;
    /** An agent in training, not a unit. */
    agent?: { kind: string; clericName: string | null };
    name: string;
    turnsLeft: number;
    totalTurns?: number;
    tags?: string[];
    cost: number;
  }[];
  recruitOptions: RecruitOptionView[];
  /** Phase 3: the siege of this settlement, if any. */
  siege?: SiegeView | null;
  wallPct?: number;
  /** Phase 4. */
  governor?: CharacterView | null;
  governorCandidates?: CandidateView[];
  agentOptions?: AgentOptionView[];
  /** Phase 5: this year's pull towards each faith, and why. */
  faithPressure?: FaithPullView[];
}

export interface SiegeView {
  by: string;
  byName: string;
  suppliesLeft: number;
  equipment: number;
  /** Phase 17b (N4): turns gone hungry, and turns until a hungry town surrenders. */
  hunger: number;
  surrenderIn: number;
  /**
   * Owner request (23 December 2026): turns until the besiegers have siege works enough to storm
   * the walls (0: they may storm now), and the works the walls need.
   */
  stormIn?: number;
  worksNeeded?: number;
  worksHave?: number;
  worksPerTurn?: number;
  /** The player leads this siege. */
  byYou?: boolean;
  /** The player's garrison can sally against the besiegers. */
  canSally: boolean;
}

export interface UnitRowView {
  unit: string;
  name: string;
  men: number;
  fullMen: number;
  exp: number;
  tags: string[];
}

export interface ArmyView {
  id: string;
  owner: string;
  ownerName: string;
  ownerColor: string;
  isMine: boolean;
  units: UnitRowView[];
  men: number;
  movement: number;
  fullMovement: number;
  command: number;
  settlement: string | null;
  settlementName: string | null;
  canGarrison: boolean;
  sail: {
    to: string;
    name: string;
    ownerName: string;
    tiles: number;
    ok: boolean;
    reason: string | null;
  }[];
  maxUnits: number;
  general?: CharacterView | null;
  generalCandidates?: CandidateView[];
}

export interface ArmyActions {
  onGarrison: () => void;
  onDisband: (index: number) => void;
  onSail: (to: string) => void;
  /** Board a fleet lying alongside or in this port (Phase 6b). */
  onEmbark?: ((fleetId: string) => void) | undefined;
  embarkFleets?: { id: string; ships: number; capacity: number }[] | undefined;
  onGeneral?: ((characterId: string | null) => void) | undefined;
  onShowCharacter?: ((id: string) => void) | undefined;
  /** Phase 12b: march to a settlement without the mouse (the same order as a right-click). */
  moveTargets?: { id: string; name: string }[] | undefined;
  onMoveTo?: ((settlementId: string) => void) | undefined;
}

export type StanceView = 'aggressive' | 'balanced' | 'defensive' | 'hold';

export interface BattleSideView {
  owner: string;
  name: string;
  color: string;
  units: UnitRowView[];
  /** The leader's quality: extra damage (%) and morale points (owner request). */
  leader?: { name: string | null; damagePct: number; morale: number } | null;
}

export interface BattlePreviewView {
  /** Phase 17a (M6): the army began the siege this turn; it may only storm now. */
  stormOnly?: boolean;
  reason: string | null;
  /** False when no fight happens (an empty settlement, or a siege without assault). */
  battle: boolean;
  attacker: BattleSideView;
  defender: BattleSideView;
  terrain: string | null;
  river: boolean;
  wallPct: number;
  walled: boolean;
  siege: {
    by: string;
    suppliesLeft: number;
    equipment: number;
    hunger: number;
    surrenderIn: number;
  } | null;
  /** Phase 17b (N5): siege works the walls need before they can be stormed; null when none. */
  stormNeeds?: { needed: number; have: number; turns: number; perTurn?: number } | null;
  /** Phase 17b (N2): troop matchups that favour a side; `mine` when they favour the player. */
  matchups?: { kind: string; mine: boolean }[];
  odds: { stance: StanceView; winBp: number | null; attackerLoss: number; defenderLoss: number }[];
}

/** What the pre-battle dialog is about. */
export interface BattleDialogTarget {
  kind: 'army' | 'settlement' | 'sally';
  title: string;
}

export interface BattleChoice {
  stance: StanceView;
  /** Settlements only: storm the walls now (true) or besiege (false). */
  assault: boolean;
  onCapture: 'occupy' | 'sack' | 'massacre';
}

export interface BattleReportView {
  title: string;
  /** Narrative sentences, already written from locale templates. */
  story: string[];
  winnerSide: 'attacker' | 'defender';
  mineWon: boolean | null;
  attacker: {
    /** Phase 12a: the realm, for its emblem. */
    owner?: string;
    name: string;
    color: string;
    units: { unit?: string; name: string; men: number; lost: number; tags?: string[] }[];
  };
  defender: {
    owner?: string;
    name: string;
    color: string;
    units: { unit?: string; name: string; men: number; lost: number; tags?: string[] }[];
  };
  strength: { attacker: number; defender: number }[];
  /**
   * Phase 13b (battle pages): what the diagram replays, copied from the battle record. Optional
   * so a report without them still opens (the diagram then shows only the start and the end).
   */
  kind?: 'field' | 'assault' | 'sally' | 'relief' | 'sea';
  terrain?: string | null;
  river?: boolean;
  rounds?: number;
  decisive?: boolean;
  outcome?:
    'retreat' | 'destroyed' | 'captured-settlement' | 'held' | 'siege-begun' | 'sunk' | 'withdrew';
  /** The record's events, each with a short caption for the diagram's timeline. */
  events?: { kind: string; side: 'attacker' | 'defender'; round: number; caption: string }[];
  /** Armies at the start, for looking up their generals (null for a garrison). */
  attackerArmy?: string | null;
  defenderArmy?: string | null;
  /** Review B3: the town fought over, so its governor can be named when its own garrison defended. */
  settlement?: string | null;
  /** The player's own battle: the full page with the diagram and commanders (owner decision). */
  full?: boolean;
  /** Display seed (turn and tile), for the diagram's scenery. */
  seed?: number;
}

export interface DiplomacyRowView {
  id: string;
  name: string;
  color: string;
  atWar: boolean;
  years: number;
  lost: { mine: number; theirs: number } | null;
  settlements: number;
  strengthPct: number;
  willAcceptPeace: boolean;
}

export interface PlayableFactionView {
  id: string;
  name: string;
  endonym: string | null;
  color: string;
  capitalName: string;
  settlements: number;
  personality: string;
  religionName: string;
}

export interface SummaryLineView {
  kind:
    | 'income'
    | 'building'
    | 'wonder'
    | 'unit'
    | 'tier'
    | 'riot'
    | 'revolt'
    | 'bankruptcy'
    | 'battle'
    | 'capture'
    | 'war'
    | 'peace'
    | 'siege'
    | 'starvation'
    | 'band'
    | 'family'
    | 'succession'
    | 'trait'
    | 'agent';
  /** Battle lines open their report when clicked. */
  reportIndex?: number;
  /** Review 3e (14 December 2026): the town the line is about; clicking it shows the town. */
  at?: string;
  text: string;
  mine: boolean;
  /** Realms the line concerns (for the "Elsewhere" filter). */
  realms?: string[];
  /** News that matters everywhere (world events): always shown under "Near me". */
  global?: boolean;
  /** World events: the picture drawn above the line (Phase 13a). */
  picture?: EventPicture | null;
}

// ---- Phase 4: characters and agents ----

export interface AttributesView {
  command: number;
  administration: number;
  piety: number;
  influence: number;
  renown: number;
}

export interface CharacterView {
  id: string;
  name: string;
  female: boolean;
  faction: string;
  factionName: string;
  color: string;
  age: number;
  birthYear: number;
  deathYear: number | null;
  alive: boolean;
  attrs: AttributesView;
  /** Phase 12b: the sources of each attribute (own value, traits, retinue, limit). */
  attrParts?: Record<keyof AttributesView, { label: string; value: number }[]> | undefined;
  traits: { id: string; level: number; label: string; category: string }[];
  retinue: { id: string; name: string }[];
  post: { kind: 'general' | 'governor'; id: string; name: string } | null;
  isRuler: boolean;
  isHeir: boolean;
  family: boolean;
  ofDynasty: boolean;
  /** Not a historical person: born or generated in play. */
  generated: boolean;
  spouseId: string | null;
  fatherId: string | null;
  motherId: string | null;
  childIds: string[];
  adoptable: boolean;
  canDesignate: boolean;
  canAdopt: boolean;
  /** Can take the field with a small guard (owner request). */
  canTakeField?: boolean;
}

export interface CourtView {
  faction: string;
  factionName: string;
  color: string;
  law: 'primogeniture' | 'seniority' | 'designation' | 'elective';
  femaleRulers: boolean;
  rulerId: string;
  heirId: string | null;
  /** gen: generations from the ruler (−2 grandparents … +3). */
  people: (CharacterView & { gen: number })[];
  captains: CharacterView[];
}

export interface CandidateView {
  id: string;
  name: string;
  command: number;
  administration: number;
}

/** One pull on a town's faith this year (bp); for clerics, how many are at work and their title. */
export interface FaithPullView {
  faith: string;
  bp: number;
  source: string;
  people?: { n: number; kind: string | null };
}

export interface AgentOptionView {
  kind: 'diplomat' | 'spy' | 'assassin' | 'merchant' | 'cleric';
  clericName: string | null;
  cost: number;
  upkeep: number;
  cap: number;
  ok: boolean;
  reason: string | null;
}

export interface AgentActionView {
  action: string;
  targetId: string;
  targetName: string;
  chain?: string;
  chance: number | null;
  cost: number;
  reason: string | null;
}

export type ClericTaskKind = 'calm' | 'spread';

export interface AgentView {
  id: string;
  kind: 'diplomat' | 'spy' | 'assassin' | 'merchant' | 'cleric';
  clericName: string | null;
  name: string;
  owner: string;
  ownerName: string;
  ownerColor: string;
  mine: boolean;
  skill: number;
  age: number;
  /** A cleric's work: the town, the people won over a year (bp), and whether the town has room. */
  mission?: { town: string; bp: number; room: boolean; places: number; most: number } | null;
  /** A cleric's two standing tasks, the one chosen, and what they bring (percent). */
  tasks?: {
    chosen: ClericTaskKind | null;
    /** The faith speaks of the word of the Lord. */
    lord: boolean;
    calm: { chance: number | null; reason: string | null };
    spread: { chance: number | null; reason: string | null };
    /** Percent of the town's people who follow its faith: calming works in proportion. */
    followers: number;
    calmNow: number;
    calmMax: number;
    order: number;
    years: number;
    /** Percent of a town's people a year without spreading the faith, and with it. */
    usual: number;
    doubled: number;
  };
  /** Review 9: a merchant's yearly earnings where it stands, and its yearly upkeep. */
  tradeYear?: number;
  upkeepYear?: number;
  /** The rest of its journey; `to` is the town nearest its end, `turns` how many more turns. */
  plan: {
    tiles: { col: number; row: number }[];
    stepTurns: number[];
    to: string;
    turns: number;
  } | null;
  movement: number;
  fullMovement: number;
  options: AgentActionView[];
}

/** The fleet panel (Phase 6b). */
export interface FleetView {
  id: string;
  owner: string;
  ownerName: string;
  isMine: boolean;
  movement: number;
  fullMovement: number;
  capacity: number;
  deepWater: boolean;
  /** Phase 17c-2 (J4): ocean basins whose open water is beyond this realm's ships (ids). */
  closedOceans: string[];
  inPort: string | null;
  ships: {
    unit: string;
    name: string;
    men: number;
    fullMen: number;
    capacity: number;
    tags: string[];
  }[];
  carrying: { id: string; units: number; men: number } | null;
  /** The voyage under way: the squares still to sail, and the turn each is reached (own fleets). */
  plan: { tiles: { col: number; row: number }[]; stepTurns: number[] } | null;
}

/** Campaign goal progress (Phase 7). */
export interface GoalView {
  campaign: 'short' | 'long';
  endYear: number;
  settlements: number;
  settlementsNeeded: number;
  heartlandHeld: number;
  heartlandNeeded: number;
  rivalsEliminated: number;
  rivalsNeeded: number;
  greatCities: number;
  greatCitiesNeeded: number;
  /** Review 4a: names, for the opening card. */
  rivalNames?: string[];
  greatCityNames?: string[];
}

/** Victory, defeat or the campaign's end (Phase 7). */
export interface OutcomeView {
  kind: 'victory' | 'defeat' | 'ended';
  faction: string | null;
  year: number;
  reason: string;
  ranking: { faction: string; name: string; score: number }[];
  /** Design review, batch 4: the player's score in its six parts. */
  parts?: {
    settlements: number;
    people: number;
    treasury: number;
    learning: number;
    standing: number;
    buildings: number;
  } | null;
  /** A realm to try next (a rival, else the nearest playable realm). */
  neighbour?: { id: string; name: string } | null;
  /** Phase 18d: how the realm's religious life is remembered. */
  legacy?: { key: string; params?: Record<string, string | number> } | null;
}

/** Encyclopedia (Phase 8): generated from the data files. */
export interface EncyclopediaEntryView {
  id: string;
  name: string;
  subtitle: string;
  facts: { label: string; value: string }[];
  text?: string;
  /** Colour swatch (realms). */
  color?: string;
  provenance: { status: 'documented' | 'estimated' | 'invented'; note: string; sources: string[] };
}
export interface EncyclopediaSectionView {
  id: string;
  title: string;
  /** Shown above the entries (e.g. how sources are used). */
  note?: string;
  entries: EncyclopediaEntryView[];
}
