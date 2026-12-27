/** Phase 18b: what the game remembers about religious life (all integers and strings). */
export const TEMPERS = ['gentle', 'zealous', 'worldly', 'scholarly'] as const;
export type Temper = (typeof TEMPERS)[number];

/** The living holder of a religious office (R1). */
export interface FaithLeader {
  name: string;
  birthYear: number;
  sinceYear: number;
  temper: Temper;
  piety: number;
  /** The town the office is kept in now. */
  seat: string;
  /** free; captive: under a ruler of another faith; exiled: away from its own seat. */
  status: 'free' | 'captive' | 'exiled';
  /** How many holders the game has seen (picks the next name). */
  nth: number;
  /** The realm whose candidate this holder was, if any. */
  favours: string | null;
  /** The character who holds the office, when a realm's ruler does (the Pope, the Fatimid imam). */
  ruler: string | null;
}

export const ACCESS = ['open', 'taxed', 'closed'] as const;
export type SiteAccess = (typeof ACCESS)[number];

/** Phase 18d (R11): how a ruler treats the people of another faith, kindest first. */
export const FAITH_POLICIES = ['protected', 'tolerated', 'taxed', 'restricted', 'pressed'] as const;
export type FaithPolicy = (typeof FAITH_POLICIES)[number];

/** Phase 18d (R9): how a ruler answers a movement. */
export const MOVEMENT_ANSWERS = ['tolerate', 'debate', 'reform', 'suppress', 'adopt'] as const;
export type MovementAnswer = (typeof MOVEMENT_ANSWERS)[number];

/** A religious movement alive in the world (R9); its story is in `data/faith/movements.json`. */
export interface Movement {
  id: string;
  sinceYear: number;
  /** Support in each town it has reached, 1–100 percent of the faithful there. */
  towns: Record<string, number>;
  /** How each realm that met it has answered. */
  answers: Record<string, MovementAnswer>;
  /** It has become a church of its own. */
  broken: boolean;
}

/** Someone who also claims a religious office (R10). */
export interface Rival {
  id: string;
  title: string;
  leader: FaithLeader;
}

export interface StandingCause {
  kind: string;
  amount: number;
  turn: number;
}

/** A realm's religious life. Absent for a realm that has done nothing yet. */
export interface RealmFaith {
  /** The latest reasons standing changed, newest last. */
  causes: StandingCause[];
  /** The turn each action was last used (cooldowns). */
  used: Record<string, number>;
  /** 0 none, 1 warned, 2 excommunicated, 3 interdict. */
  censure: number;
  /** The ruler appoints the bishops himself. */
  bishops: boolean;
  /** Pilgrims of other faiths at the realm's holy sites. */
  access: SiteAccess;
  /** Religious orders with land and privileges here, sorted. */
  orders: string[];
  /** Coin spent on a friend's candidacy at the next election. */
  backing: number;
  blessedUntil: number;
  dispensationUntil: number;
  escortUntil: number;
  /** The town that keeps the realm's great relic. */
  relicAt: string | null;
  /** The ruler is away on pilgrimage. */
  journey: { site: string; returnsTurn: number } | null;
  /** Policy towards other faiths; a faith not named here is tolerated (R11). */
  policies: Record<string, FaithPolicy>;
  /** The turn each policy was set. */
  policySince: Record<string, number>;
  /** Faiths once pressed to convert, and until which turn they remember it. */
  wronged: Record<string, number>;
  /** The claimant this realm holds to be the true leader; null: the holder of the seat. */
  recognises: string | null;
  /** When the crown last changed its faith, and from which. */
  converted: { from: string; turn: number } | null;
}

export const FIGURE_KINDS = ['preacher', 'scholar', 'mystic', 'healer', 'reformer'] as const;
export type FigureKind = (typeof FIGURE_KINDS)[number];
export const FIGURE_ANSWERS = ['support', 'host', 'ignore', 'ban'] as const;
export type FigureAnswer = (typeof FIGURE_ANSWERS)[number];

/** A religious figure living in a town (R6). */
export interface FaithFigure {
  id: string;
  kind: FigureKind;
  name: string;
  faith: string;
  place: string;
  sinceTurn: number;
  untilTurn: number;
  stance: 'new' | 'support' | 'host' | 'ignore';
}

export interface FaithState {
  leaders: Record<string, FaithLeader>;
  realms: Record<string, RealmFaith>;
  /** Damage (0–100) of holy sites that have been harmed. */
  damage: Record<string, number>;
  figures: FaithFigure[];
  /** Towns clerics have calmed: until which turn each success is felt. */
  calm: Record<string, number[]>;
  nextFigure: number;
  /** Movements, by the order they arose. */
  movements: Movement[];
  /** Rome and Constantinople: how strained they are, and whether they have broken (R10). */
  schism: { tension: number; broken: boolean };
  /** Other claimants of an office. */
  rivals: Record<string, Rival[]>;
  /** How much an office's word weighs, 0–100. */
  prestige: Record<string, number>;
  /** The first turn each faith's people would answer another call to arms. */
  callReady: Record<string, number>;
  /** Historical calls that have been made. */
  called: string[];
}

export const EMPTY_FAITH: FaithState = {
  leaders: {},
  realms: {},
  damage: {},
  figures: [],
  calm: {},
  nextFigure: 1,
  movements: [],
  schism: { tension: 0, broken: false },
  rivals: {},
  prestige: {},
  callReady: {},
  called: [],
};

export const NEW_REALM_FAITH: RealmFaith = {
  causes: [],
  used: {},
  censure: 0,
  bishops: false,
  access: 'open',
  orders: [],
  backing: 0,
  blessedUntil: 0,
  dispensationUntil: 0,
  escortUntil: 0,
  relicAt: null,
  journey: null,
  policies: {},
  policySince: {},
  wronged: {},
  recognises: null,
  converted: null,
};
