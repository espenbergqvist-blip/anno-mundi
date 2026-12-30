/**
 * Multiplayer online (19 December 2026): the host's laptop and the guests' laptops.
 *
 * Every laptop runs the same game. The host puts every order in one sequence and sends it to all;
 * each laptop applies the orders in that sequence, so every copy stays the same (the rules are
 * deterministic). The host keeps the turn clock and says when the turn is resolved, with the
 * realms of absent players (the computer leads them for that turn). After each turn the laptops
 * compare fingerprints; a laptop that differs is sent the host's game.
 *
 * Speed pass 5 (December 2026): every order says which turn it is for and which place it has in
 * it, so a laptop knows when it has missed one. A player whose line dropped says where they stand
 * and is sent only what they missed. The laptops ask each other for a sign of life, so a line that
 * has died without a word is noticed (see LIFE). A host whose own game is behind a guest's goes on
 * with the guest's (see Past).
 *
 * Display and connection only: no rule lives here. The clock is the host's, never the rules'.
 */
import { parseCommand, TURN_LIMITS, type Command, type TurnLimit } from '@anno/sim';
import { fromBase64, toBase64, type Link, type RelayEvent } from './link.ts';
import { NOWHERE, type Standing } from './standing.ts';

/** Why an order is refused that reached the host after its turn was worked out. */
export const TURN_OVER = 'the turn has already ended';

export type GameDifficulty = 'easy' | 'normal' | 'hard' | 'very_hard';

export interface LobbyOptions {
  difficulty: GameDifficulty;
  campaign: 'short' | 'long';
  pacing: 1 | 2;
  seed: number;
  historicalMaps: boolean;
  turnLimitSec: TurnLimit;
}

export interface LobbySeat {
  name: string;
  realm: string | null;
  /** Someone is in this seat (connected). */
  here: boolean;
  host: boolean;
}

export interface LobbyState {
  options: LobbyOptions;
  seats: LobbySeat[];
  /** A saved game: the seats and realms are fixed; each player claims their own seat. */
  resumed: boolean;
  /** The seat of the laptop the lobby is sent to (null: not yet in a seat). */
  you: number | null;
  /** The game is under way (a player rejoining chooses their seat). */
  started: boolean;
}

export interface StartConfig {
  options: LobbyOptions;
  factions: string[];
  names: string[];
}

export interface TurnStatus {
  turn: number;
  players: { seat: number; name: string; realm: string | null; ended: boolean; here: boolean }[];
  /** Time left this turn, in milliseconds when sent (null: no limit). */
  msLeft: number | null;
}

/** What a session needs to know of the game on its laptop, asked when a turn has begun. */
export interface Table {
  turn: number;
  /** How many orders of this turn have been given. */
  orders: number;
  /** The players by seat (they change only when a turn ends). */
  players: { id: string; factionId: string | null }[];
}

/** What a session needs from the game on its laptop (the worker in the app; the rules in tests). */
export interface Engine<C extends { ok: boolean }, R> {
  newGame(start: StartConfig, seat: number): Promise<void>;
  /** The player's own order: applied, and answered with all the page shows of it. */
  command(cmd: Command, playerId: string): Promise<C>;
  /** Another player's order: only applied. `now`: it concerns the player here (`concern.ts`). */
  follow(
    cmd: Command,
    playerId: string,
  ): Promise<{ ok: true; now: boolean } | { ok: false; reason: string }>;
  resolve(away: string[]): Promise<Table & { result: R }>;
  /** Begins to work the turn out as if it ended now, for a `resolve` that is about to come. */
  prepare(away: string[]): Promise<void>;
  snapshot(): Promise<Uint8Array>;
  restore(bytes: Uint8Array, seat: number): Promise<{ ok: true } | { ok: false; reason: string }>;
  setSeat(seat: number): Promise<void>;
  table(): Promise<Table>;
  /**
   * The fingerprint of the game as this turn began: of the turn it is when asked, however late the
   * answer comes and whatever is ordered meanwhile.
   */
  hash(): Promise<string>;
  /** Where this laptop stands, and what one that stands there has missed (see `standing.ts`). */
  standing(): Promise<Standing>;
  missing(at: Standing): Promise<{ player: string; cmd: Command }[] | null>;
}

export type Notice =
  | { kind: 'joined' | 'left' | 'back'; name: string }
  /** `lost`: the line has closed. `silent`: it may be dead, and should be opened anew. */
  | { kind: 'hostLeft' | 'hostBack' | 'resynced' | 'lost' | 'silent' }
  /** The host could not begin the game after all: back to the lobby. */
  | { kind: 'cancelled' }
  /** This laptop is the host, and goes on with the game of a player who had got further. */
  | { kind: 'caughtUp' }
  | { kind: 'refused'; reason: string };

export interface Hooks<R> {
  lobby?(l: LobbyState): void;
  /** The game has begun (or been received) on this laptop. */
  started?(): void;
  /** Orders of other players have been applied here (or the host's game taken on): draw it. */
  refresh?(): Promise<void> | void;
  status?(s: TurnStatus): void;
  resolved?(result: R): void;
  notice?(n: Notice): void;
  /**
   * Owner request (24 December 2026): the host has been gone long enough and this guest is next
   * in line: connect as host with `plan.key` and carry on with `HostSession` (`takeover: plan`).
   */
  succeed?(plan: Succession): void;
}

export interface Clock {
  now(): number;
  later(fn: () => void, ms: number): unknown;
  cancel(handle: unknown): void;
}

export const browserClock: Clock = {
  now: () => Date.now(),
  later: (fn, ms) => setTimeout(fn, ms),
  cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/**
 * A whole game is sent in parts, small enough for the relay and for a slow line: the guest answers
 * each, so that they are not taken for gone while it comes in.
 */
const PART_CHARS = 100_000;
/** A guest's order waits this long for the host before the player is told. */
const ORDER_WAIT_MS = 20_000;
/** Speed pass 5: the page is drawn once for all orders other players gave within this time. */
const SHOW_AFTER_MS = 250;
/**
 * Speed pass 5: how long one try to open a line may take, by how many have failed before it: soon
 * given up at first, for a network half awake never answers, and later long enough for a very slow
 * one (a line needs several ways there and back to open).
 */
export const TRY_MS: readonly number[] = [5_000, 5_000, 10_000, 20_000];
/** The same for a guest who takes the game over: there is one try, and nobody to wait for. */
export const TAKE_OVER_MS = 20_000;

/**
 * Speed pass 5: signs of life. A line can die without being closed (a laptop put to sleep, a
 * network gone from one moment to the next), and the relay learns of it late or never. So the host
 * asks its guests every `ask` ms, and a guest who has left `misses` questions in a row unanswered
 * counts as gone, like one whose line was closed. Questions are counted, not seconds, and answered
 * from the message itself, never from a timer: browsers slow down the timers of a hidden page (to
 * one a minute), but not its messages. A guest who hears nothing asks the host in turn, and after
 * one unanswered question more than the host allows opens their line anew. A host with nobody to
 * ask looks at the line from its other end after as long (`openAgain`). `answer`: how long a
 * question out of turn may wait, when the page is shown again or the network comes back. `patient`:
 * how many questions a guest leaves unanswered who waits for the whole game: those of the others
 * go out before it on the host's one line, and a new line would only add another at the end.
 */
export const LIFE = { ask: 15_000, misses: 3, answer: 5_000, patient: 16 } as const;

/**
 * Speed pass 5: the fingerprints of the turns that a laptop's game has gone through, the last ones.
 * They tell whether one game goes on from another. A laptop may become the host with a game that
 * the others have played on from (it was away while another was the host, or takes over without
 * having heard the last): it asks for theirs instead of setting everyone back to its own. But two
 * games that have gone different ways are never mixed up: then the host's goes on, as ever.
 */
export type Past = Map<number, string>;
const PAST_TURNS = 60;

type G2H =
  | { k: 'hello'; name: string; token: string; version: string }
  /** Where this laptop stands, after `hello` or when it has missed something (`NOWHERE`: no game). */
  | ({ k: 'at' } & Standing)
  | { k: 'pick'; realm: string }
  | { k: 'claim'; seat: number }
  | { k: 'cmd'; n: number; turn: number; cmd: unknown }
  | { k: 'end'; turn: number }
  | { k: 'hash'; turn: number; hash: string }
  /** Answers `give`: the whole game (`of` 0: this laptop's does not go on from the host's). */
  | Parcel
  | { k: 'ping' }
  | { k: 'pong' };

/** A part of a whole game; the first brings its past with it. */
interface Parcel {
  k: 'snap';
  i: number;
  of: number;
  part: string;
  past?: [number, string][];
}

type H2G =
  | { k: 'lobby'; lobby: LobbyState }
  | { k: 'refuse'; reason: string }
  | { k: 'start'; start: StartConfig; seat: number }
  /** The start has failed on the host's laptop: there is no game. */
  | { k: 'cancel' }
  | (Parcel & { seat: number })
  /** This guest's game is further on: does it go on from the host's, which begins `turn` so? */
  | { k: 'give'; turn: number; start: string }
  /** The order in place `i` (from 1) of `turn`; `cmd` null: it could not be read. */
  | { k: 'seq'; turn: number; i: number; player: string; n: number; cmd: Command | null }
  /** Answers `at`: this laptop's game is the host's, and nothing is missing any more. */
  | { k: 'fit' }
  | { k: 'rej'; n: number; reason: string }
  | { k: 'status'; status: TurnStatus }
  /** The turn ends, with this many orders. */
  | { k: 'resolve'; turn: number; orders: number; away: string[] }
  /** The host does not know this line (it was silent for long): say `hello` again. */
  | { k: 'who' }
  | { k: 'ping' }
  | { k: 'pong' }
  /**
   * Owner request (24 December 2026): what a guest needs to carry the game on if the host leaves
   * for good: the room's host key and every seat's name, realm and token.
   */
  | { k: 'heirs'; key: string; host: number; seats: HeirSeat[] };

/** One seat as a guest taking over the game needs it. */
export interface HeirSeat {
  name: string;
  realm: string | null;
  token: string | null;
}

/** What a guest needs to become the host (see GuestSession, `succeed`). */
export interface Succession {
  key: string;
  seats: HeirSeat[];
  /** The seat of the guest taking over. */
  mySeat: number;
  /** What their game has gone through (never sent). */
  past?: Past;
}

/**
 * Owner request (24 December 2026): how long the guests wait for a host who has gone before one
 * of them takes over: the first in seat order after `wait`, the next `step` later, and so on.
 */
export const SUCCESSION_MS = { wait: 20_000, step: 8_000 } as const;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const str = (x: unknown, max = 200): x is string => typeof x === 'string' && x.length <= max;
const int = (x: unknown): x is number => Number.isInteger(x);

/** Checks a message from a guest (anything the host does not expect is dropped). */
function readG2H(d: unknown): G2H | null {
  if (!isObj(d)) return null;
  switch (d['k']) {
    case 'hello':
      return str(d['name'], 100) && str(d['token'], 64) && str(d['version'], 64)
        ? { k: 'hello', name: d['name'], token: d['token'], version: d['version'] }
        : null;
    case 'pick':
      return str(d['realm'], 64) ? { k: 'pick', realm: d['realm'] } : null;
    case 'claim':
      return int(d['seat']) ? { k: 'claim', seat: d['seat'] } : null;
    case 'at':
      return int(d['turn']) &&
        int(d['orders']) &&
        d['orders'] >= 0 &&
        str(d['start'], 64) &&
        str(d['given'], 64)
        ? { k: 'at', turn: d['turn'], start: d['start'], orders: d['orders'], given: d['given'] }
        : null;
    case 'cmd':
      return int(d['n']) && int(d['turn'])
        ? { k: 'cmd', n: d['n'], turn: d['turn'], cmd: d['cmd'] }
        : null;
    case 'end':
      return int(d['turn']) ? { k: 'end', turn: d['turn'] } : null;
    case 'hash':
      return int(d['turn']) && str(d['hash'], 64)
        ? { k: 'hash', turn: d['turn'], hash: d['hash'] }
        : null;
    case 'snap':
      return int(d['i']) &&
        int(d['of']) &&
        d['i'] >= 0 &&
        d['i'] < Math.max(1, d['of']) &&
        d['of'] < 1000 &&
        str(d['part'], PART_CHARS)
        ? { k: 'snap', i: d['i'], of: d['of'], part: d['part'], past: readPast(d['past']) }
        : null;
    case 'ping':
    case 'pong':
      return { k: d['k'] };
    default:
      return null;
  }
}

/** The past that comes with a whole game (without one, nothing is known of it). */
function readPast(d: unknown): [number, string][] {
  const list: unknown[] = Array.isArray(d) ? d : [];
  return list.filter((x): x is [number, string] => Array.isArray(x) && int(x[0]) && str(x[1], 64));
}

/** A whole game in parts. */
function parcel(text: string, past: Past): Parcel[] {
  const of = Math.max(1, Math.ceil(text.length / PART_CHARS));
  return Array.from({ length: of }, (_, i) => ({
    k: 'snap',
    i,
    of,
    part: text.slice(i * PART_CHARS, (i + 1) * PART_CHARS),
    ...(i === 0 ? { past: [...past].slice(-PAST_TURNS) } : {}),
  }));
}

/** Gathers the parts of a whole game; the game once all of them are there. */
class Parts {
  private list: string[] = [];
  private past: Past = new Map();
  /** Some have come, and more are on their way. */
  get some(): boolean {
    return this.list.length > 0;
  }
  clear(): void {
    this.list = [];
  }
  add(m: Parcel): { bytes: Uint8Array; past: Past } | null {
    if (m.i === 0) {
      this.list = [];
      this.past = new Map(readPast(m.past));
    }
    this.list[m.i] = m.part;
    if (this.list.filter((x) => x !== undefined).length < m.of) return null;
    const bytes = fromBase64(this.list.join(''));
    this.list = [];
    return { bytes, past: this.past };
  }
}

/** The guests trust the host's messages (it runs the game); only their shape is checked. */
function readH2G(d: unknown): H2G | null {
  if (!isObj(d) || typeof d['k'] !== 'string') return null;
  if (d['k'] === 'seq')
    return str(d['player']) && int(d['n']) && int(d['turn']) && int(d['i'])
      ? {
          k: 'seq',
          turn: d['turn'],
          i: d['i'],
          player: d['player'],
          n: d['n'],
          cmd: parseCommand(d['cmd']),
        }
      : null;
  return d as H2G;
}

/** Runs async steps one after another, in the order they were queued. */
class Queue {
  private tail: Promise<unknown> = Promise.resolve();
  constructor(private readonly onError: (e: unknown) => void) {}
  run<T>(step: () => Promise<T>): Promise<T> {
    const p = this.tail.then(step);
    this.tail = p.catch((e: unknown) => this.onError(e));
    return p;
  }
  idle(): Promise<unknown> {
    return this.tail;
  }
}

/**
 * Speed pass 5: what the page shows of other players' orders. They are applied at once, but the
 * page is drawn once for all those of the last moment, unless one concerns the player here. All of
 * it happens in the session's queue, so no new turn comes in between; before a turn is worked out
 * the page is brought up to date, for what it shows of the new turn is told from the old one.
 */
class Screen {
  private due: unknown = null;
  private behind = false;

  constructor(
    private readonly queue: Queue,
    private readonly clock: Clock,
    private readonly draw: () => Promise<void> | void,
  ) {}

  /** The game has changed without the page knowing (in the queue). `now`: show it at once. */
  async changed(now: boolean): Promise<void> {
    this.behind = true;
    if (now) return this.show();
    this.due ??= this.clock.later(() => {
      this.due = null;
      void this.queue.run(() => this.show());
    }, SHOW_AFTER_MS);
  }

  /** Shows what has not been shown yet (in the queue). */
  async show(): Promise<void> {
    this.stop();
    if (!this.behind) return;
    this.behind = false;
    await this.draw();
  }

  stop(): void {
    if (this.due !== null) this.clock.cancel(this.due);
    this.due = null;
  }
}

/** This laptop's line to the relay: the link of the moment, replaced when it is opened anew. */
class Line {
  open = false;
  /** How many messages have come in. */
  heard = 0;
  private link: Link | null = null;
  private timer: unknown = null;
  /** For how many rounds in a row nothing has come in, and how much had by the last one. */
  private quiet = 0;
  private known = 0;

  constructor(
    private readonly clock: Clock,
    private readonly on: {
      event: (e: RelayEvent) => void;
      closed: (reason: string | null) => void;
      /** Nothing was heard though a sign of life was asked for. */
      silent: () => void;
    },
  ) {}

  /** Carries on with this link. The one before is no longer listened to. */
  take(link: Link): void {
    const old = this.link;
    if (old) {
      mute(old);
      // It may be alive after all. It is closed a little later: were the host told of its end
      // before it has heard from the new one, this player would count as gone for a moment.
      this.clock.later(() => old.close(), LIFE.answer);
    }
    this.link = link;
    this.open = true;
    this.quiet = 0;
    link.onEvent = (e) => {
      this.heard++;
      this.on.event(e);
    };
    link.onClose = (reason) => {
      this.open = false;
      this.on.closed(reason);
    };
  }

  send(m: unknown, to?: string): void {
    this.link?.send(m, to);
  }

  /** Asked once in every round of LIFE: for how many of them in a row nothing has come in. */
  quietRounds(): number {
    this.quiet = this.heard === this.known ? this.quiet + 1 : 0;
    this.known = this.heard;
    return this.quiet;
  }

  /** What waits to go out (see `Link.out`). */
  out(): { left: number; sent: number } {
    return this.link?.out?.() ?? { left: 0, sent: 0 };
  }

  /** Closes the line; nothing more is heard of it. */
  drop(): void {
    this.cancel();
    this.open = false;
    if (!this.link) return;
    mute(this.link);
    this.link.close();
    this.link = null;
  }

  /** Asks for a sign of life now (`ask`), and says so if nothing at all is heard in `wait` ms. */
  check(ask: () => void, wait: number = LIFE.answer): void {
    if (!this.open) return;
    this.cancel();
    const { link, heard } = this;
    const asked = this.clock.now();
    ask();
    this.timer = this.clock.later(() => {
      this.timer = null;
      if (!this.open || this.link !== link || this.heard !== heard) return;
      // (The page itself stood still: what came in meanwhile has not been read yet.)
      if (this.clock.now() - asked > 2 * wait) this.check(ask, wait);
      else this.on.silent();
    }, wait);
  }

  /**
   * Asks for a sign of life, twice at most, and tells whether anything at all has been heard.
   * (Before a line that may well work is given up: nothing is said about it, see `check`.)
   */
  async answers(ask: () => void): Promise<boolean> {
    const { link, heard } = this;
    const same = () => this.open && this.link === link;
    for (let i = 0; i < 2 && same() && this.heard === heard; i++) {
      ask();
      await new Promise<void>((done) => this.clock.later(done, LIFE.answer));
    }
    return same() && this.heard !== heard;
  }

  private cancel(): void {
    if (this.timer !== null) this.clock.cancel(this.timer);
    this.timer = null;
  }
}

function mute(link: Link): void {
  link.onEvent = () => {};
  link.onClose = () => {};
}

const cleanName = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 24);

// ---------------------------------------------------------------------------------------------
// Host
// ---------------------------------------------------------------------------------------------

interface Seat {
  name: string;
  realm: string | null;
  /** The relay id of the guest's connection; 'host' for the host; null when away. */
  conn: string | null;
  token: string | null;
  host: boolean;
  /**
   * The last turn this player has ended. (Its number, not a mark: a laptop quicker than this one
   * may end the new turn before it has begun here.)
   */
  endedTurn: number;
  /** How many questions in a row they have left unanswered (see LIFE). */
  silent: number;
  /**
   * They, or this laptop, have only just come back, and may have missed something: the turn does
   * not end before they have said where they stand, for this many rounds of questions at most.
   */
  behind: number;
}

export interface HostOptions<C extends { ok: boolean }, R> {
  /** Replaced by `relink` after a dropped connection. */
  link: Link;
  engine: Engine<C, R>;
  hooks: Hooks<R>;
  version: string;
  clock: Clock;
  hostName: string;
  options: LobbyOptions;
  /** For a new game: whether a realm can be chosen (exists and is playable). */
  realmOk: (id: string) => boolean;
  /** A saved game being continued: its players (seats, realms and names are fixed). */
  resumed?: { id: string; factionId: string | null; name?: string }[];
  /**
   * Owner request (24 December 2026): the room's host key and this laptop's own seat token, sent
   * to the guests so one of them can carry the game on if the host leaves, and so this laptop
   * gets its seat back as a guest.
   */
  key?: string;
  hostToken?: string;
  /** A game under way taken over from a host who left (see `Succession`). */
  takeover?: Succession;
}

export class HostSession<C extends { ok: boolean }, R> {
  readonly seats: Seat[];
  options: LobbyOptions;
  private phase: 'lobby' | 'playing' = 'lobby';
  private readonly resumed: boolean;
  private readonly queue: Queue;
  private readonly screen: Screen;
  private readonly line: Line;
  /** Fingerprints after each resolved turn (and the start), by turn. */
  private hashes: Past = new Map();
  /** Those of guests quicker than this laptop, kept until it has its own (speed pass 5). */
  private readonly early = new Map<number, { conn: string; hash: string }[]>();
  private turnNo = 0;
  /** How many orders of this turn stand in the sequence. */
  private given = 0;
  private players: Table['players'] = [];
  /** The game is made here and its turn known. What guests send before that waits or is kept. */
  private ready = false;
  /** The whole game for guests who need it: packed once in a turn, with the orders given since. */
  private packed: {
    text: string;
    orders: number;
    since: { player: string; cmd: Command }[];
  } | null = null;
  private deadline: number | null = null;
  private timer: unknown = null;
  private resolving = false;
  private closed = false;
  private readonly o: HostOptions<C, R>;
  /** Guests connected but not yet in a seat (a rejoin choosing a seat), by relay id. */
  private readonly waiting = new Map<string, { name: string; token: string }>();
  /** Signs of life: the next round of questions, and what had gone out by the last one. */
  private rounds: unknown = null;
  private sent = 0;
  /** This laptop's own line has been opened anew since a guest was last heard. */
  private tried = false;
  /**
   * The lines of guests counted as gone because they were silent, with the seats they had: they may
   * be heard again. `asked`: when they were last asked who they are.
   */
  private readonly lost = new Map<string, { seat: Seat; asked: number | null }>();
  /**
   * The guest who has been asked for their game, which is further on than this one, and what has
   * come of it. Until it is here nobody is told anything of the older game (`ready` is false).
   */
  private asked: { conn: string; parts: Parts; rounds: number } | null = null;
  /** The lines whose games do not go on from this one, or never came: they are sent this one. */
  private readonly inVain = new Set<string>();
  /** The time of this turn ran out while nobody was here who still plays (see `live`). */
  private late = false;

  constructor(o: HostOptions<C, R>) {
    this.o = { ...o };
    this.options = o.options;
    this.queue = new Queue((e) => console.error('multiplayer (host):', e));
    this.screen = new Screen(this.queue, o.clock, () => this.o.hooks.refresh?.());
    this.line = new Line(o.clock, {
      event: (e) => this.onRelay(e),
      closed: () => {
        this.apart();
        this.o.hooks.notice?.({ kind: 'lost' });
      },
      silent: () => this.reopen(),
    });
    this.resumed = !!o.resumed;
    if (o.takeover) {
      const t = o.takeover;
      this.seats = t.seats.map((s, i) => ({
        name: s.name,
        realm: s.realm,
        conn: i === t.mySeat ? 'host' : null,
        token: s.token,
        host: i === t.mySeat,
        endedTurn: -1,
        silent: 0,
        behind: 0,
      }));
      this.phase = 'playing';
      if (t.past) this.hashes = t.past;
    } else if (o.resumed) {
      this.seats = o.resumed.map((p) => ({
        name: p.name ?? '',
        realm: p.factionId,
        conn: null,
        token: null,
        host: false,
        endedTurn: -1,
        silent: 0,
        behind: 0,
      }));
    } else {
      this.seats = [
        {
          name: cleanName(o.hostName),
          realm: null,
          conn: 'host',
          token: o.hostToken ?? null,
          host: true,
          endedTurn: -1,
          silent: 0,
          behind: 0,
        },
      ];
    }
    this.relink(o.link);
    this.round();
  }

  /** After a dropped connection: carries on with a new one (the relay tells who is still here). */
  relink(link: Link): void {
    this.sent = 0;
    this.line.take(link);
  }

  /** This laptop's line works, for all it knows. */
  get linked(): boolean {
    return this.line.open;
  }

  /** How many messages have come in on it: it works for certain while this goes up. */
  get heard(): number {
    return this.line.heard;
  }

  /** This laptop's line is dead: lets go of it (the relay takes no second one from a host). */
  letGo(): void {
    this.apart();
    this.line.drop();
  }

  /**
   * This laptop's line is gone. Speed pass 5: a turn that everyone has ended waits for it, for the
   * others could not follow, and one of them may be taking the game over.
   */
  private apart(): void {
    if (this.phase !== 'playing') return;
    for (const s of this.present()) s.behind = LIFE.misses;
    // (Everyone says anew where they stand when it is back.)
    if (this.asked) this.ready = true;
    this.asked = null;
  }

  /** The seats of the guests who are here. */
  private present(): Seat[] {
    return this.seats.filter((s) => s.conn !== null && !s.host);
  }

  /** The host's seat (null in a continued game until the host has chosen one). */
  get mySeat(): number | null {
    const i = this.seats.findIndex((s) => s.host);
    return i < 0 ? null : i;
  }

  get started(): boolean {
    return this.phase === 'playing';
  }

  /** What this laptop has when it goes on as a guest, another player being the host now. */
  asGuest(): NonNullable<GuestOptions<C, R>['playing']> {
    return { seat: this.mySeat ?? 0, after: this.idle(), past: this.hashes };
  }

  /** Queues a step on the game (none is begun once the session is closed). */
  private step(run: () => Promise<void>): void {
    void this.queue.run(async () => {
      if (!this.closed) await run();
    });
  }

  // ---- lobby ----

  lobbyFor(you: number | null): LobbyState {
    return {
      options: this.options,
      seats: this.seats.map((s) => ({
        name: s.name,
        realm: s.realm,
        here: s.conn !== null,
        host: s.host,
      })),
      resumed: this.resumed,
      you,
      started: this.phase === 'playing',
    };
  }

  private sendLobby(): void {
    this.o.hooks.lobby?.(this.lobbyFor(this.mySeat));
    for (const [i, s] of this.seats.entries())
      if (s.conn && s.conn !== 'host') this.send(s.conn, { k: 'lobby', lobby: this.lobbyFor(i) });
    for (const id of this.waiting.keys()) this.send(id, { k: 'lobby', lobby: this.lobbyFor(null) });
  }

  setOptions(options: LobbyOptions): void {
    if (this.phase !== 'lobby' || this.resumed) return;
    this.options = {
      ...options,
      turnLimitSec: (TURN_LIMITS as readonly number[]).includes(options.turnLimitSec)
        ? options.turnLimitSec
        : 0,
    };
    this.sendLobby();
  }

  /** The host chooses their realm (new game) or seat (continued game). */
  pick(realm: string): string | null {
    const me = this.mySeat;
    if (me === null) return 'choose your seat first';
    return this.pickFor(me, realm);
  }

  claim(seat: number): string | null {
    if (!this.resumed || this.phase !== 'lobby') return 'not now';
    const s = this.seats[seat];
    if (!s || s.conn !== null) return 'that seat is taken';
    const mine = this.mySeat;
    if (mine !== null) Object.assign(this.seats[mine]!, { conn: null, host: false });
    Object.assign(s, {
      conn: 'host',
      host: true,
      name: s.name || cleanName(this.o.hostName),
      token: this.o.hostToken ?? s.token,
    });
    this.sendLobby();
    return null;
  }

  private pickFor(seat: number, realm: string): string | null {
    if (this.phase !== 'lobby' || this.resumed) return 'the realms are fixed';
    if (!this.o.realmOk(realm)) return 'no such realm';
    if (this.seats.some((s, i) => i !== seat && s.realm === realm))
      return 'another player has this realm';
    this.seats[seat]!.realm = realm;
    this.sendLobby();
    return null;
  }

  canStart(): boolean {
    if (this.phase !== 'lobby') return false;
    if (this.resumed) return this.mySeat !== null;
    return this.seats.length >= 2 && this.seats.every((s) => s.realm !== null);
  }

  /** Begins the game on every laptop. */
  async start(): Promise<void> {
    if (!this.canStart()) throw new Error('not ready');
    this.phase = 'playing';
    try {
      await this.queue.run(async () => {
        const me = this.mySeat!;
        const { engine } = this.o;
        if (this.resumed) {
          await engine.setSeat(me);
          this.take(await engine.table());
          // (First that it has begun: the last of them hears nothing more for some time.)
          this.sendLobby();
          for (const [i, s] of this.seats.entries())
            if (s.conn && s.conn !== 'host') await this.sendGame(s.conn, i);
        } else {
          const start: StartConfig = {
            options: this.options,
            factions: this.seats.map((s) => s.realm!),
            names: this.seats.map((s) => s.name),
          };
          // Speed pass 5: the guests are told first, so every laptop makes the game at the same
          // time. What a quicker one sends meanwhile is not lost: its orders wait in this queue,
          // its End turn and its fingerprint are kept with their turn.
          for (const [i, s] of this.seats.entries())
            if (s.conn && s.conn !== 'host') this.send(s.conn, { k: 'start', start, seat: i });
          this.shareHeirs();
          await engine.newGame(start, me);
          this.take(await engine.table());
        }
        this.o.hooks.started?.();
        this.note();
      });
    } catch (e) {
      // The guests may be in the game already: without a host there is none.
      this.phase = 'lobby';
      this.ready = false;
      this.early.clear();
      this.waiting.clear();
      for (const s of this.seats) s.endedTurn = -1;
      if (!this.resumed)
        for (let i = this.seats.length - 1; i >= 0; i--)
          if (this.seats[i]!.conn === null) this.seats.splice(i, 1);
      this.broadcast({ k: 'cancel' });
      this.sendLobby();
      throw e;
    }
    this.beginTurn();
  }

  /**
   * Owner request (24 December 2026): carries on a game taken over from a host who left. This
   * laptop's game is the one everyone continues; the turn starts again with a fresh clock, and
   * the players coming back are sent this game (speed pass 5: or what they have missed of it).
   * `after`: what this laptop still had to do as a guest, which comes first.
   */
  async resume(after?: Promise<unknown>): Promise<void> {
    if (!this.o.takeover) throw new Error('not a takeover');
    await this.queue.run(async () => {
      await after;
      this.take(await this.o.engine.table());
      this.note();
      await this.screen.changed(true);
    });
    this.beginTurn();
  }

  /** Notes how the game stands here: one just made or taken over, or a turn that has just begun. */
  private take(t: Table): void {
    this.turnNo = t.turn;
    this.given = t.orders;
    this.players = t.players;
    for (const [i, s] of this.seats.entries()) s.realm = t.players[i]?.factionId ?? null;
    this.packed = null;
    this.ready = true;
  }

  /**
   * Speed pass 5: takes this turn's fingerprint. It is asked for in the queue, before any order of
   * the new turn, and is that of the turn's beginning however long it takes; so neither the page
   * nor the next order waits for it. A quicker guest's fingerprint is compared as soon as it is here.
   */
  private note(): void {
    const turn = this.turnNo;
    this.o.engine
      .hash()
      .then((own) => {
        this.hashes.set(turn, own);
        const early = this.early.get(turn) ?? [];
        for (const t of [...this.early.keys()]) if (t <= turn) this.early.delete(t);
        for (const e of early) this.compare(e.conn, turn, e.hash);
      })
      .catch((e: unknown) => console.error('multiplayer (host):', e));
  }

  /** A guest whose game differs from this one is sent this one. */
  private compare(conn: string, turn: number, hash: string): void {
    const own = this.hashes.get(turn);
    if (own !== undefined) {
      if (own !== hash) this.resync(conn);
    } else if (!this.ready || turn >= this.turnNo)
      this.early.set(turn, [...(this.early.get(turn) ?? []), { conn, hash }]);
  }

  private shareHeirs(): void {
    const heirs = this.heirs();
    if (heirs) this.broadcast(heirs);
  }

  private heirs(): H2G | null {
    if (!this.o.key) return null;
    return {
      k: 'heirs',
      key: this.o.key,
      host: this.mySeat ?? -1,
      seats: this.seats.map((s) => ({ name: s.name, realm: s.realm, token: s.token })),
    };
  }

  // ---- playing ----

  /** The host's own order: applied here, then sent to everyone. */
  submit(cmd: Command): Promise<C> {
    const me = this.mySeat;
    const turn = this.turnNo;
    return this.queue.run(async () => {
      const seat = me === null ? undefined : this.seats[me];
      if (!seat || this.phase !== 'playing' || this.closed)
        return { ok: false, reason: 'not in a game' } as unknown as C;
      // Owner request (22 December 2026): a player who has ended their turn may still give orders
      // until the turn is worked out; an order that arrives after that is refused, not carried
      // into the next turn.
      // (Nor does one count that is given while the others' newer game is on its way here.)
      if (this.turnNo !== turn || !this.ready)
        return { ok: false, reason: TURN_OVER } as unknown as C;
      const player = this.playerId(me!);
      const r = await this.o.engine.command(cmd, player);
      if (r.ok) this.sequence(player, 0, cmd);
      return r;
    });
  }

  /** Gives an order applied here its place in the turn's sequence, and sends it to everyone. */
  private sequence(player: string, n: number, cmd: Command): void {
    this.given++;
    this.packed?.since.push({ player, cmd });
    this.broadcast({ k: 'seq', turn: this.turnNo, i: this.given, player, n, cmd });
  }

  /** The host ends their turn. */
  endTurn(): void {
    const me = this.mySeat;
    if (me === null || this.phase !== 'playing') return;
    this.seats[me]!.endedTurn = this.turnNo;
    this.afterChange();
  }

  /** Speed pass 5: shows now what others have just ordered (the player opens a window). */
  refresh(): void {
    void this.queue.run(() => this.screen.show());
  }

  /** A player whose realm has fallen watches: their turn is always over. */
  private hasEnded(s: Seat): boolean {
    return s.realm === null || s.endedTurn >= this.turnNo;
  }

  status(): TurnStatus {
    return {
      turn: this.turnNo,
      players: this.seats.map((s, i) => ({
        seat: i,
        name: s.name,
        realm: s.realm,
        ended: this.hasEnded(s),
        here: s.conn !== null,
      })),
      msLeft: this.deadline === null ? null : Math.max(0, this.deadline - this.o.clock.now()),
    };
  }

  private beginTurn(): void {
    if (this.closed) return;
    this.late = false;
    if (this.timer !== null) this.o.clock.cancel(this.timer);
    this.timer = null;
    const limit = this.options.turnLimitSec;
    this.deadline = limit > 0 ? this.o.clock.now() + limit * 1000 : null;
    if (limit > 0) this.timer = this.o.clock.later(() => this.timeUp(), limit * 1000);
    this.afterChange();
  }

  /** Time is up: every player still giving orders ends their turn with the orders given so far. */
  timeUp(): void {
    if (this.phase !== 'playing') return;
    // (The turn does not end now, and not at once either when one who still plays is back: their
    // time begins anew.)
    if (!this.live) {
      this.late = true;
      return;
    }
    for (const s of this.seats) s.endedTurn = Math.max(s.endedTurn, this.turnNo);
    this.afterChange();
  }

  private afterChange(): void {
    if (!this.ready || this.closed) return;
    if (this.late && this.live) return this.beginTurn();
    const st = this.status();
    this.o.hooks.status?.(st);
    this.broadcast({ k: 'status', status: st });
    this.shareHeirs();
    this.maybeResolve();
  }

  /** Ends the turn if everyone is done. */
  private maybeResolve(): void {
    if (!this.ready || this.closed || this.phase !== 'playing' || this.resolving) return;
    if (this.done && this.live && !this.present().some((s) => s.behind > 0)) void this.resolve();
  }

  /** Everyone who is here has ended the turn. */
  private get done(): boolean {
    return this.seats.every((s) => this.hasEnded(s) || s.conn === null);
  }

  /**
   * Somebody is here whose realm still stands. A game in which every player's realm has fallen
   * stays where it is. So does one that only players watch whose realms have fallen (speed pass 5):
   * the turns would run on by themselves, one after another, and those who still play would come
   * back to a game played without them.
   */
  private get live(): boolean {
    return this.seats.some((s) => s.realm !== null && s.conn !== null);
  }

  private async resolve(): Promise<void> {
    this.resolving = true;
    if (this.timer !== null) this.o.clock.cancel(this.timer);
    this.timer = null;
    this.deadline = null;
    try {
      await this.queue.run(async () => {
        // (Somebody may have come back while this waited behind an order: the turn is theirs too.)
        if (this.closed || !this.ready || !this.done) return;
        // Sent from the queue, so every order applied here before the turn ends reaches the
        // guests before the word to resolve it.
        const away = this.seats.filter((s) => s.conn === null && s.realm).map((s) => s.realm!);
        this.broadcast({ k: 'resolve', turn: this.turnNo, orders: this.given, away });
        await this.screen.show();
        const { result, ...table } = await this.o.engine.resolve(away);
        this.take(table);
        // Speed pass 5: the new turn is shown first, its fingerprint follows (see `note`).
        this.o.hooks.resolved?.(result);
        this.note();
      });
    } finally {
      this.resolving = false;
    }
    this.beginTurn();
  }

  private playerId(seat: number): string {
    return this.players[seat]?.id ?? `p${seat + 1}`;
  }

  // ---- messages ----

  private send(to: string, m: H2G): void {
    this.line.send(m, to);
  }
  private broadcast(m: H2G): void {
    this.line.send(m, '*');
  }

  /**
   * Sends one guest the whole game (in the queue). Speed pass 5: it is packed once for all who
   * need it in a turn; the orders given since then follow it, as they would have come anyway.
   */
  private async sendGame(to: string, seat: number): Promise<void> {
    this.packed ??= {
      text: toBase64(await this.o.engine.snapshot()),
      orders: this.given,
      since: [],
    };
    const { text, orders, since } = this.packed;
    for (const part of parcel(text, this.hashes)) this.send(to, { ...part, seat });
    this.sendOrders(to, orders, since);
  }

  /** Orders of this turn that one guest has not got, from the one after the first `have`. */
  private sendOrders(to: string, have: number, orders: { player: string; cmd: Command }[]): void {
    for (const [k, { player, cmd }] of orders.entries())
      this.send(to, { k: 'seq', turn: this.turnNo, i: have + k + 1, player, n: 0, cmd });
  }

  /**
   * Speed pass 5: a guest has said where they stand. If theirs is this very game, they are sent
   * the orders they have missed, and otherwise the whole game.
   */
  private async welcome(conn: string, at: Standing): Promise<void> {
    const i = this.seatOf(conn);
    if (i < 0 || !this.ready) return;
    if (at.turn > this.turnNo && !this.inVain.has(conn)) return this.askForGame(conn);
    const missed = at.turn === this.turnNo ? await this.o.engine.missing(at) : null;
    const s = this.seats[i]!;
    if (missed) {
      this.sendOrders(conn, at.orders, missed);
      this.send(conn, { k: 'fit' });
    } else {
      await this.sendGame(conn, i);
      // What they have ended was another game than this one. (Not so when they only have none, the
      // page loaded anew.)
      if (at.turn >= 0) s.endedTurn = Math.min(s.endedTurn, this.turnNo - 1);
    }
    this.send(conn, { k: 'status', status: this.status() });
    s.behind = 0;
    this.maybeResolve();
  }

  /** A guest's game is further on than this one: the game goes on from theirs (see Past). */
  private async askForGame(conn: string): Promise<void> {
    this.ready = false;
    this.asked = { conn, parts: new Parts(), rounds: 0 };
    this.send(conn, { k: 'give', turn: this.turnNo, start: await this.o.engine.hash() });
  }

  /** Goes on with the game a guest was asked for (in the queue), or with this one after all. */
  private async goOn(conn: string, game: { bytes: Uint8Array; past: Past } | null): Promise<void> {
    if (this.asked?.conn !== conn) return;
    this.asked = null;
    const { engine } = this.o;
    const r = game && (await engine.restore(game.bytes, this.mySeat ?? 0).catch(() => null));
    if (game && r?.ok) {
      this.hashes = game.past;
      this.take(await engine.table());
      this.note();
      await this.screen.changed(true);
      this.o.hooks.notice?.({ kind: 'caughtUp' });
    } else this.inVain.add(conn);
    this.ready = true;
    // Nobody was answered meanwhile: they say once more where they stand.
    for (const s of this.present()) {
      s.behind = LIFE.misses;
      this.send(s.conn!, { k: 'who' });
    }
    if (r?.ok) this.beginTurn();
    else this.afterChange();
  }

  private seatOf(conn: string): number {
    return this.seats.findIndex((s) => s.conn === conn);
  }

  /**
   * A guest's line has closed, or they have been `silent` for long. In the lobby of a new game the
   * silent one keeps the realm they have chosen until their line has closed: they may only have put
   * the tablet down. (If the host begins, the computer leads it until they are back.)
   */
  private gone(conn: string, silent = false): void {
    this.waiting.delete(conn);
    if (this.asked?.conn === conn) this.step(() => this.goOn(conn, null));
    const i = this.seatOf(conn);
    if (i < 0) return;
    const s = this.seats[i]!;
    if (this.phase === 'lobby' && !this.resumed && !(silent && s.realm !== null))
      this.seats.splice(i, 1);
    else s.conn = null;
    this.o.hooks.notice?.({ kind: 'left', name: s.name });
    this.sendLobby();
    if (this.phase === 'playing') this.afterChange();
  }

  /** Speed pass 5: asks every guest for a sign of life, and lets go of those long silent (LIFE). */
  private round(): void {
    this.rounds = this.o.clock.later(() => this.round(), LIFE.ask);
    if (!this.line.open) return;
    const here = this.present();
    if (!here.length) {
      // With nobody here there is nobody to ask, and another player may be the host by now.
      if (this.line.quietRounds() > LIFE.misses) this.lookFromOutside();
      return;
    }
    for (const s of here) if (s.behind > 0) s.behind--;
    this.maybeResolve();
    const { asked } = this;
    if (asked && ++asked.rounds > LIFE.misses) this.step(() => this.goOn(asked.conn, null));
    // A line still busy with a whole game is slow, not dead: a question would only wait behind it.
    const { left, sent } = this.line.out();
    const busy = left > 0 && sent > this.sent;
    this.sent = sent;
    if (busy) return;
    const gone = here.filter((s) => s.silent >= LIFE.misses);
    if (gone.length === here.length && !this.tried) {
      // Nobody answers at all: it may well be this laptop's own line that is dead. It is opened
      // anew first, and only who leaves another question unanswered after that is gone.
      this.tried = true;
      for (const s of here) s.silent = LIFE.misses - 1;
      return this.reopen();
    }
    for (const s of gone) {
      this.lost.set(s.conn!, { seat: s, asked: null });
      this.gone(s.conn!, true);
    }
    for (const s of here) s.silent++;
    this.broadcast({ k: 'ping' });
  }

  /** This laptop's line is most likely dead: the app opens it anew. */
  private reopen(): void {
    this.letGo();
    this.o.hooks.notice?.({ kind: 'silent' });
  }

  /** A line that may well work is kept until `openAgain` has looked at it from its other end. */
  private lookFromOutside(): void {
    this.o.hooks.notice?.({ kind: 'silent' });
  }

  /** The page is shown again, or the network is back: is anybody still there? */
  check(): void {
    // (Not while a whole game is still going out: the answers would come late.)
    if (!this.line.open || this.line.out().left > 0) return;
    if (this.present().length) this.line.check(() => this.broadcast({ k: 'ping' }));
    else this.lookFromOutside();
  }

  private onRelay(e: RelayEvent): void {
    if (e.t === 'left') {
      const { seat } = this.lost.get(e.id) ?? {};
      this.lost.delete(e.id);
      this.inVain.delete(e.id);
      // The seat that a silent player kept in the lobby (see `gone`) is free now.
      if (seat?.conn === null && this.phase === 'lobby' && !this.resumed) {
        const i = this.seats.indexOf(seat);
        if (i >= 0) this.seats.splice(i, 1);
        this.sendLobby();
      }
      return this.gone(e.id);
    }
    if (e.t !== 'from') return;
    const m = readG2H(e.data);
    if (!m) return;
    const i = this.seatOf(e.from);
    this.tried = false;
    if (i >= 0) this.seats[i]!.silent = 0;
    if (m.k === 'hello') return this.hello(e.from, m);
    // Someone taken for gone who is here after all: they say hello, and have their seat again.
    // (Asked once in a while, not for every message that has piled up: they would be sent the whole
    // game as often.)
    const lost = this.lost.get(e.from);
    if (lost) {
      const now = this.o.clock.now();
      if (lost.asked !== null && now - lost.asked < LIFE.ask) return;
      lost.asked = now;
      return this.send(e.from, { k: 'who' });
    }
    if (m.k === 'ping') return this.send(e.from, { k: 'pong' });
    if (m.k === 'claim') return this.claimFor(e.from, m.seat);
    if (i < 0) return;
    const seat = this.seats[i]!;
    switch (m.k) {
      case 'pick': {
        const why = this.pickFor(i, m.realm);
        if (why) this.send(e.from, { k: 'refuse', reason: why });
        return;
      }
      case 'cmd': {
        const cmd = parseCommand(m.cmd);
        if (!cmd) return this.send(e.from, { k: 'rej', n: m.n, reason: 'unreadable order' });
        this.step(async () => {
          if (this.phase !== 'playing') return;
          // The order names its turn: it is refused when that is over (see submit), and not when
          // the guest's laptop was only quicker to begin the next one.
          if (this.turnNo !== m.turn || !this.ready)
            return this.send(e.from, { k: 'rej', n: m.n, reason: TURN_OVER });
          const player = this.playerId(i);
          const r = await this.o.engine.follow(cmd, player);
          if (!r.ok) return this.send(e.from, { k: 'rej', n: m.n, reason: r.reason });
          this.sequence(player, m.n, cmd);
          await this.screen.changed(r.now);
        });
        return;
      }
      case 'end':
        if (this.phase !== 'playing') return;
        // (A later turn than this one: only from a laptop quicker to make the game or to work the
        // turn out. Otherwise it was ended in a game that is not this one.)
        if (m.turn > this.turnNo && this.ready && !this.resolving) return;
        seat.endedTurn = Math.max(seat.endedTurn, m.turn);
        this.afterChange();
        return;
      case 'hash':
        if (this.phase === 'playing') this.compare(e.from, m.turn, m.hash);
        return;
      case 'at':
        if (this.phase === 'playing') this.step(() => this.welcome(e.from, m));
        return;
      case 'snap': {
        const { asked } = this;
        if (asked?.conn !== e.from) return;
        asked.rounds = 0;
        const game = asked.parts.add(m);
        if (!m.of || game) this.step(() => this.goOn(e.from, m.of ? game : null));
        return;
      }
    }
  }

  /** Sends a guest the whole game, whatever they have. */
  private resync(conn: string): void {
    this.step(() => this.welcome(conn, NOWHERE));
  }

  private hello(conn: string, m: Extract<G2H, { k: 'hello' }>): void {
    this.lost.delete(conn);
    if (m.version !== this.o.version) {
      this.send(conn, { k: 'refuse', reason: 'version' });
      return;
    }
    const name = cleanName(m.name);
    // A player coming back to their seat.
    const back = this.seats.findIndex((s) => s.token === m.token && !s.host);
    if (back >= 0) {
      const s = this.seats[back]!;
      // (Someone who only opened their line anew, or has a host again, was never away.)
      const away = s.conn === null;
      s.conn = conn;
      s.silent = 0;
      if (away) this.o.hooks.notice?.({ kind: 'back', name: s.name });
      if (this.phase === 'playing') {
        // They say next where they stand (`at`), and are sent what they have missed.
        s.behind = LIFE.misses;
        this.afterChange();
      }
      this.sendLobby();
      return;
    }
    if (this.resumed || this.phase === 'playing') {
      // A continued game: the newcomer chooses one of the empty seats.
      this.waiting.set(conn, { name, token: m.token });
      this.send(conn, { k: 'lobby', lobby: this.lobbyFor(null) });
      return;
    }
    if (this.seats.length >= 8) {
      this.send(conn, { k: 'refuse', reason: 'full' });
      return;
    }
    this.seats.push({
      name,
      realm: null,
      conn,
      token: m.token,
      host: false,
      endedTurn: -1,
      silent: 0,
      behind: 0,
    });
    this.o.hooks.notice?.({ kind: 'joined', name });
    this.sendLobby();
  }

  private claimFor(conn: string, seat: number): void {
    const w = this.waiting.get(conn);
    const s = this.seats[seat];
    if (!w || !s || s.conn !== null || s.host) {
      this.send(conn, { k: 'refuse', reason: 'that seat is taken' });
      return;
    }
    this.waiting.delete(conn);
    Object.assign(s, { conn, token: w.token, name: s.name || w.name, silent: 0 });
    this.o.hooks.notice?.({ kind: 'joined', name: s.name });
    if (this.phase === 'playing') {
      this.resync(conn);
      this.afterChange();
    }
    this.sendLobby();
  }

  /** Waits until every queued step has run (tests). */
  idle(): Promise<unknown> {
    return this.queue.idle();
  }

  close(): void {
    this.closed = true;
    if (this.timer !== null) this.o.clock.cancel(this.timer);
    this.o.clock.cancel(this.rounds);
    this.screen.stop();
    this.line.drop();
  }
}

// ---------------------------------------------------------------------------------------------
// Guest
// ---------------------------------------------------------------------------------------------

export interface GuestOptions<C extends { ok: boolean }, R> {
  link: Link;
  engine: Engine<C, R>;
  hooks: Hooks<R>;
  version: string;
  name: string;
  /** Kept by this laptop for this game, so the player gets their seat back after a drop. */
  token: string;
  clock: Clock;
  /** How long to wait for a host who has gone (tests shorten it). */
  successionMs?: { wait: number; step: number };
  /**
   * Speed pass 5: this laptop was the host until another player took over, and has the game
   * already, in `seat`. `after`: what it still had to do as the host. (See `HostSession.asGuest`.)
   */
  playing?: { seat: number; after: Promise<unknown>; past?: Past };
}

export class GuestSession<C extends { ok: boolean }, R> {
  lobby: LobbyState | null = null;
  seat: number | null = null;
  /** The relay has said that the host is gone, and nothing has been heard of them since. */
  hostAway = false;
  private turnNo = -1;
  /** How many orders of this turn have been applied here. */
  private have = 0;
  private players: Table['players'] = [];
  /** Goes up with every turn that begins here, also that of a game sent by the host. */
  private begun = 0;
  /** The turn whose end this player has given, as long as this game is the one it was given in. */
  private endedAt = -1;
  /** What this laptop's game has gone through. */
  private past: Past = new Map();
  private n = 0;
  private readonly queue: Queue;
  private readonly screen: Screen;
  private readonly line: Line;
  private readonly waitingOrders = new Map<number, { done: (r: C) => void; timer: unknown }>();
  private readonly parts = new Parts();
  private inGame = false;
  /** The player has left: nothing that still waits in the queue is done any more. */
  private left = false;
  /** When this laptop last said where it stands, while the host's answer is still to come. */
  private askedAt: number | null = null;
  /** The host on this line has not said yet that this is the very game they play (see `fit`). */
  private unsure = false;
  private readonly o: GuestOptions<C, R>;
  /** Owner request (24 December 2026): the host's last word on how to carry the game on. */
  private heirs: { key: string; host: number; seats: HeirSeat[] } | null = null;
  private lastStatus: TurnStatus | null = null;
  private successionTimer: unknown = null;
  /** Signs of life: the next round. */
  private rounds: unknown;

  constructor(o: GuestOptions<C, R>) {
    this.o = { ...o };
    this.queue = new Queue((e) => console.error('multiplayer (guest):', e));
    this.screen = new Screen(this.queue, o.clock, () => this.o.hooks.refresh?.());
    this.line = new Line(o.clock, {
      event: (e) => this.onRelay(e),
      closed: (reason) => {
        this.failOrders('connection lost');
        this.o.hooks.notice?.(reason ? { kind: 'refused', reason } : { kind: 'lost' });
      },
      silent: () => this.o.hooks.notice?.({ kind: 'silent' }),
    });
    const { playing } = o;
    if (playing) {
      this.seat = playing.seat;
      if (playing.past) this.past = playing.past;
      this.step(async () => {
        await playing.after;
        this.take(await this.o.engine.table());
      });
    }
    this.relink(o.link);
    this.rounds = o.clock.later(() => this.round(), LIFE.ask);
  }

  /** The game is under way here. */
  get playing(): boolean {
    return this.inGame && !this.left;
  }

  /** After a dropped connection: carries on with a new one. */
  relink(link: Link): void {
    this.failOrders('connection lost');
    // (The rest of a whole game that was coming in on the old line will not come on this one.)
    this.parts.clear();
    this.line.take(link);
    this.introduce();
  }

  /** The relay takes no more lines ("game full"): this laptop's own dead one may be among them. */
  letGo(): void {
    this.line.drop();
  }

  /** Whether the line works after all: asks the host, and waits for some time for any word. */
  answered(): Promise<boolean> {
    return this.line.answers(() => this.send({ k: 'ping' }));
  }

  /**
   * Says who this is and, speed pass 5, where this laptop stands: the host sends what it has
   * missed, or the whole game if it has none or another.
   */
  private introduce(): void {
    this.send({
      k: 'hello',
      name: cleanName(this.o.name),
      token: this.o.token,
      version: this.o.version,
    });
    // In the queue: whatever has come in before is applied first.
    this.askedAt = this.o.clock.now();
    this.unsure = true;
    this.step(() => {
      // (A turn that has begun here meanwhile, or a game just brought along, is no word of theirs.)
      this.unsure = true;
      return this.sayWhere();
    });
  }

  private send(m: G2H): void {
    this.line.send(m);
  }

  /** Queues a step on the game. */
  private step(run: () => Promise<void>): void {
    void this.queue.run(async () => {
      if (!this.left) await run();
    });
  }

  pick(realm: string): void {
    this.send({ k: 'pick', realm });
  }

  claim(seat: number): void {
    this.send({ k: 'claim', seat });
  }

  /** Sends an order to the host; the answer comes once the host has put it in the sequence. */
  submit(cmd: Command): Promise<C> {
    if (!this.inGame)
      return Promise.resolve({ ok: false, reason: 'not in a game' } as unknown as C);
    const n = ++this.n;
    return new Promise<C>((done) => {
      const timer = this.o.clock.later(() => {
        this.waitingOrders.delete(n);
        done({ ok: false, reason: 'the host did not answer' } as unknown as C);
        this.check();
      }, ORDER_WAIT_MS);
      this.waitingOrders.set(n, { done, timer });
      // In the queue, behind the word of where this laptop stands: were the host to hear of the
      // order first, it would come back among those that were missed, and be taken for another's.
      const turn = this.turnNo;
      this.step(async () => {
        if (this.waitingOrders.has(n)) this.send({ k: 'cmd', n, turn, cmd });
      });
    });
  }

  endTurn(): void {
    if (!this.inGame) return;
    const { turnNo: turn, begun } = this;
    // In the queue, behind the orders given before it: were the host to hear of the end first, it
    // might work the turn out without them.
    this.step(async () => {
      if (this.begun !== begun) return;
      this.endedAt = turn;
      // (As long as this may be another game than the host's, it waits. But not when only an order
      // is missing here, or did not fit: else a laptop that is sent the game again and again would
      // keep everyone in this turn, and the next one sets it right.)
      if (!this.unsure) this.send({ k: 'end', turn });
    });
    // Speed pass 5: with this player the last one is done, so the host's word to work the turn out
    // is on its way. This laptop begins at once; it shows nothing before that word.
    const last = this.lastStatus;
    const others = last?.players.filter((p) => p.seat !== this.seat) ?? [];
    const done = others.every((p) => p.ended || p.realm === null || !p.here);
    if (last?.turn !== turn || !done || this.waitingOrders.size) return;
    const away = others.filter((p) => !p.here && p.realm !== null).map((p) => p.realm!);
    this.step(async () => {
      if (this.turnNo === turn) await this.o.engine.prepare(away);
    });
  }

  /** Speed pass 5: shows now what others have just ordered (the player opens a window). */
  refresh(): void {
    void this.queue.run(() => this.screen.show());
  }

  private failOrders(reason: string): void {
    for (const [n, w] of this.waitingOrders) {
      this.o.clock.cancel(w.timer);
      w.done({ ok: false, reason } as unknown as C);
      this.waitingOrders.delete(n);
    }
  }

  /** Notes how the game stands here: one just made or received, or a turn that has just begun. */
  private take(t: Table): void {
    this.turnNo = t.turn;
    this.have = t.orders;
    this.players = t.players;
    this.begun++;
    this.endedAt = -1;
    this.askedAt = null;
    this.unsure = false;
    this.inGame = true;
  }

  /**
   * Sends the host the fingerprint of the turn that has just begun. (Asked for in the queue, before
   * any order of the new turn; see `HostSession.note`.) `tell` false: it is the host's own game.
   */
  private note(tell = true): void {
    const { past, turnNo: turn } = this;
    this.o.engine
      .hash()
      .then((hash) => {
        past.set(turn, hash);
        if (tell) this.send({ k: 'hash', turn, hash });
      })
      .catch((e: unknown) => console.error('multiplayer (guest):', e));
  }

  /** Tells the host where this laptop stands (in the queue). */
  private async sayWhere(at?: Standing): Promise<void> {
    this.askedAt = this.o.clock.now();
    this.send({ k: 'at', ...(at ?? (this.inGame ? await this.o.engine.standing() : NOWHERE)) });
  }

  /**
   * The host's game is behind this one: sends this one if it goes on from the host's (in the queue).
   * (And only if the laptop still has the game of this table, for everyone will play it.)
   */
  private async give(m: Extract<H2G, { k: 'give' }>): Promise<void> {
    const t = this.inGame && this.past.get(m.turn) === m.start && (await this.o.engine.table());
    const own =
      t &&
      t.turn === this.turnNo &&
      t.players.length === this.players.length &&
      t.players.every((p, i) => p.id === this.players[i]!.id);
    if (!own) return this.send({ k: 'snap', i: 0, of: 0, part: '' });
    const text = toBase64(await this.o.engine.snapshot());
    for (const part of parcel(text, this.past)) this.send(part);
  }

  /**
   * An order or a turn is missing here, or an order does not fit: the host is told where this
   * laptop stands. Only once: what comes in before the answer is missing as well.
   */
  private async missed(at?: Standing): Promise<void> {
    if (this.askedAt !== null && this.o.clock.now() - this.askedAt < ORDER_WAIT_MS) return;
    await this.sayWhere(at);
  }

  /** The next order of the sequence (in the queue). */
  private async follow(m: Extract<H2G, { k: 'seq' }>): Promise<void> {
    if (!this.inGame || m.turn < this.turnNo) return;
    if (m.turn === this.turnNo && m.i <= this.have) return;
    if (m.turn > this.turnNo || m.i > this.have + 1) return this.missed();
    // This player's own order comes back with its place in the sequence; the page waits for it.
    const mine = this.players[this.seat ?? -1]?.id === m.player && this.waitingOrders.get(m.n);
    if (m.cmd && mine) {
      const r = await this.o.engine.command(m.cmd, m.player);
      if (r.ok) {
        this.have = m.i;
        this.o.clock.cancel(mine.timer);
        this.waitingOrders.delete(m.n);
        return mine.done(r);
      }
    } else if (m.cmd) {
      const r = await this.o.engine.follow(m.cmd, m.player);
      if (r.ok) {
        this.have = m.i;
        return this.screen.changed(r.now);
      }
    }
    // This laptop's game no longer matches the host's: ask for the host's.
    return this.missed(NOWHERE);
  }

  private onRelay(e: RelayEvent): void {
    if (e.t === 'hostLeft') {
      this.failOrders('the host is away');
      if (!this.hostAway) this.o.hooks.notice?.({ kind: 'hostLeft' });
      this.hostAway = true;
      this.awaitSuccession();
      return;
    }
    if (e.t !== 'hostBack' && e.t !== 'data') return;
    if (this.hostAway) {
      this.hostAway = false;
      this.cancelSuccession();
      this.o.hooks.notice?.({ kind: 'hostBack' });
    }
    if (e.t === 'hostBack') return this.introduce();
    const m = readH2G(e.data);
    if (!m) return;
    switch (m.k) {
      case 'ping':
        this.send({ k: 'pong' });
        return;
      case 'who':
        // (Only if the host has let this laptop in before: who was refused stays out.)
        if (this.lobby || this.inGame) this.introduce();
        return;
      case 'lobby':
        this.lobby = m.lobby;
        this.seat = m.lobby.you;
        this.o.hooks.lobby?.(m.lobby);
        return;
      case 'refuse':
        this.o.hooks.notice?.({ kind: 'refused', reason: m.reason });
        return;
      case 'start':
        this.seat = m.seat;
        this.step(async () => {
          await this.o.engine.newGame(m.start, m.seat);
          this.take(await this.o.engine.table());
          this.o.hooks.started?.();
          this.note();
        });
        return;
      case 'cancel':
        this.step(async () => {
          this.inGame = false;
          this.turnNo = -1;
          this.lastStatus = null;
          this.heirs = null;
          this.screen.stop();
          this.failOrders('the host is away');
          this.o.hooks.notice?.({ kind: 'cancelled' });
          // Who came while the game was being made has no seat yet, and asks for one again.
          this.introduce();
        });
        return;
      case 'snap': {
        this.send({ k: 'pong' });
        const game = this.parts.add(m);
        if (!game) return;
        this.seat = m.seat;
        this.step(async () => {
          const first = !this.inGame;
          const r = await this.o.engine.restore(game.bytes, m.seat);
          if (!r.ok) {
            this.askedAt = null;
            this.unsure = false;
            this.o.hooks.notice?.({ kind: 'refused', reason: r.reason });
            return;
          }
          this.take(await this.o.engine.table());
          this.past = game.past;
          this.note(false);
          if (first) this.o.hooks.started?.();
          else {
            await this.screen.changed(true);
            this.o.hooks.notice?.({ kind: 'resynced' });
          }
        });
        return;
      }
      case 'seq':
        this.step(() => this.follow(m));
        return;
      case 'give':
        this.step(() => this.give(m));
        return;
      case 'fit':
        this.step(async () => {
          this.askedAt = null;
          this.unsure = false;
          // (The word that this player has ended the turn may have been lost with the line, or
          // meant for a host who is gone. It counts for this game only, so it is not said before.)
          if (this.endedAt === this.turnNo) this.send({ k: 'end', turn: this.turnNo });
        });
        return;
      case 'rej': {
        const w = this.waitingOrders.get(m.n);
        if (!w) return;
        this.o.clock.cancel(w.timer);
        this.waitingOrders.delete(m.n);
        w.done({ ok: false, reason: m.reason } as unknown as C);
        return;
      }
      case 'heirs':
        if (typeof m.key === 'string' && Array.isArray(m.seats))
          this.heirs = { key: m.key, host: int(m.host) ? m.host : -1, seats: m.seats };
        return;
      case 'status': {
        const came = this.o.clock.now();
        this.step(async () => {
          // A status from before this laptop's last resolve is out of date.
          if (m.status.turn < this.turnNo) return;
          this.lastStatus = m.status;
          // (It may have waited behind a whole game: the clock has gone on meanwhile.)
          const { msLeft: left } = m.status;
          const msLeft = left && Math.max(0, left - (this.o.clock.now() - came));
          this.o.hooks.status?.({ ...m.status, msLeft });
        });
        return;
      }
      case 'resolve':
        this.step(async () => {
          if (!this.inGame || m.turn < this.turnNo) return;
          if (m.turn > this.turnNo || m.orders !== this.have) return this.missed();
          await this.screen.show();
          const { result, ...table } = await this.o.engine.resolve(m.away);
          this.take(table);
          this.o.hooks.resolved?.(result);
          this.note();
        });
        return;
    }
  }

  /** Speed pass 5: the guest's part of the signs of life (see LIFE). */
  private round(): void {
    this.rounds = this.o.clock.later(() => this.round(), LIFE.ask);
    if (!this.line.open) return;
    const quiet = this.line.quietRounds();
    const most = this.awaited ? LIFE.patient : LIFE.misses;
    if (quiet > most) this.o.hooks.notice?.({ kind: 'silent' });
    else if (quiet) this.send({ k: 'ping' });
  }

  /** The game has begun, and this laptop still waits for the host to send it (see `patient`). */
  private get awaited(): boolean {
    return !this.inGame && this.seat !== null && this.lobby?.started === true;
  }

  /** The page is shown again, or the network is back: does the line still work? */
  check(): void {
    // (While the whole game comes in, its parts tell. Before that the answer may be long in coming.)
    const wait = this.awaited ? LIFE.misses * LIFE.ask : LIFE.answer;
    if (!this.parts.some) this.line.check(() => this.send({ k: 'ping' }), wait);
  }

  /**
   * Owner request (24 December 2026): what this laptop needs to become the host, once the host
   * has shared it (null before the game has begun).
   */
  succession(): Succession | null {
    if (!this.heirs || !this.inGame || this.seat === null) return null;
    const { key, seats } = this.heirs;
    return { key, seats, mySeat: this.seat, past: this.past };
  }

  /**
   * The host has gone: the players still here wait, then the first in seat order takes over; if
   * that one cannot (or is gone too), the next tries a little later. A host coming back first
   * cancels it.
   */
  private awaitSuccession(): void {
    // (The relay says it again to a line opened anew: the wait goes on.)
    if (this.successionTimer !== null || !this.o.hooks.succeed) return;
    // The players who were here at the last word from the host, the host's own seat left out.
    // (Before the first word: all of them.)
    const seats = this.lastStatus
      ? this.lastStatus.players.filter((p) => p.here).map((p) => p.seat)
      : (this.heirs?.seats.map((_, i) => i) ?? []);
    const heirs = seats.filter((i) => i !== this.heirs?.host);
    // Speed pass 5: who has come back and had no answer from the host may have missed the last
    // orders, or whole turns: they wait until all the others have had their turn.
    const last = this.askedAt !== null && heirs.length > 1 ? heirs.length : 0;
    const rank = last + Math.max(0, heirs.indexOf(this.seat ?? -1));
    const ms = this.o.successionMs ?? SUCCESSION_MS;
    this.successionTimer = this.o.clock.later(
      () => {
        this.successionTimer = null;
        // In the queue: a game still being made here is ready first.
        this.step(async () => {
          const plan = this.hostAway ? this.succession() : null;
          if (plan) this.o.hooks.succeed?.(plan);
        });
      },
      ms.wait + rank * ms.step,
    );
  }

  private cancelSuccession(): void {
    if (this.successionTimer !== null) this.o.clock.cancel(this.successionTimer);
    this.successionTimer = null;
  }

  idle(): Promise<unknown> {
    return this.queue.idle();
  }

  /**
   * Leaves the game. `quiet`: handing over to a new session (taking over as host), so no notice;
   * what has come in from the old host before is still applied.
   */
  close(quiet = false): void {
    this.left = !quiet;
    this.cancelSuccession();
    this.o.clock.cancel(this.rounds);
    this.screen.stop();
    this.failOrders('left the game');
    this.line.drop();
  }
}
