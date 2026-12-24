/**
 * Multiplayer online (19 December 2026): the host's laptop and the guests' laptops.
 *
 * Every laptop runs the same game. The host puts every order in one sequence and sends it to all;
 * each laptop applies the orders in that sequence, so every copy stays the same (the rules are
 * deterministic). The host keeps the turn clock and says when the turn is resolved, with the
 * realms of absent players (the computer leads them for that turn). After each turn the laptops
 * compare fingerprints; a laptop that differs is sent the host's game.
 *
 * Display and connection only: no rule lives here. The clock is the host's, never the rules'.
 */
import { parseCommand, TURN_LIMITS, type Command, type TurnLimit } from '@anno/sim';
import { fromBase64, toBase64, type Link, type RelayEvent } from './link.ts';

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

/** What a session needs from the game on its laptop (the worker in the app; the rules in tests). */
export interface Engine<C extends { ok: boolean }, R> {
  newGame(start: StartConfig, seat: number): Promise<void>;
  command(cmd: Command, playerId: string): Promise<C>;
  resolve(away: string[]): Promise<R>;
  snapshot(): Promise<Uint8Array>;
  restore(bytes: Uint8Array, seat: number): Promise<{ ok: true } | { ok: false; reason: string }>;
  setSeat(seat: number): Promise<void>;
  hash(): Promise<string>;
  players(): Promise<{ id: string; factionId: string | null; name?: string }[]>;
  turn(): Promise<number>;
}

export type Notice =
  | { kind: 'joined' | 'left' | 'back'; name: string }
  | { kind: 'hostLeft' | 'hostBack' | 'resynced' | 'lost' }
  | { kind: 'refused'; reason: string };

export interface Hooks<C, R> {
  lobby?(l: LobbyState): void;
  /** The game has begun (or been received) on this laptop. */
  started?(): void;
  /** An order from another player has been applied here. */
  applied?(result: C, playerId: string): void;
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

/** Snapshot pieces are sent in parts small enough for the relay. */
const PART_CHARS = 500_000;
/** A guest's order waits this long for the host before the player is told. */
const ORDER_WAIT_MS = 20_000;

type G2H =
  | { k: 'hello'; name: string; token: string; version: string }
  | { k: 'pick'; realm: string }
  | { k: 'claim'; seat: number }
  | { k: 'cmd'; n: number; cmd: unknown }
  | { k: 'end'; turn: number }
  | { k: 'hash'; turn: number; hash: string }
  | { k: 'resync' };

type H2G =
  | { k: 'lobby'; lobby: LobbyState }
  | { k: 'refuse'; reason: string }
  | { k: 'start'; start: StartConfig; seat: number }
  | { k: 'snap'; seat: number; i: number; of: number; part: string }
  | { k: 'seq'; player: string; n: number; cmd: Command }
  | { k: 'rej'; n: number; reason: string }
  | { k: 'status'; status: TurnStatus }
  | { k: 'resolve'; turn: number; away: string[] }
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
    case 'cmd':
      return int(d['n']) ? { k: 'cmd', n: d['n'], cmd: d['cmd'] } : null;
    case 'end':
      return int(d['turn']) ? { k: 'end', turn: d['turn'] } : null;
    case 'hash':
      return int(d['turn']) && str(d['hash'], 64)
        ? { k: 'hash', turn: d['turn'], hash: d['hash'] }
        : null;
    case 'resync':
      return { k: 'resync' };
    default:
      return null;
  }
}

/** The guests trust the host's messages (it runs the game); only their shape is checked. */
function readH2G(d: unknown): H2G | null {
  if (!isObj(d) || typeof d['k'] !== 'string') return null;
  if (d['k'] === 'seq') {
    const cmd = parseCommand(d['cmd']);
    return cmd && str(d['player']) && int(d['n'])
      ? { k: 'seq', player: d['player'], n: d['n'], cmd }
      : null;
  }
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
  /** Ended this turn. */
  ended: boolean;
}

export interface HostOptions<C extends { ok: boolean }, R> {
  /** Replaced by `relink` after a dropped connection. */
  link: Link;
  engine: Engine<C, R>;
  hooks: Hooks<C, R>;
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
  /** Fingerprints after each resolved turn (and the start), by turn. */
  private readonly hashes = new Map<number, string>();
  private turnNo = 0;
  private deadline: number | null = null;
  private timer: unknown = null;
  private resolving = false;
  private readonly o: HostOptions<C, R>;
  /** Guests connected but not yet in a seat (a rejoin choosing a seat), by relay id. */
  private readonly waiting = new Map<string, { name: string; token: string }>();

  constructor(o: HostOptions<C, R>) {
    this.o = { ...o };
    this.options = o.options;
    this.queue = new Queue((e) => console.error('multiplayer (host):', e));
    this.resumed = !!o.resumed;
    if (o.takeover) {
      const t = o.takeover;
      this.seats = t.seats.map((s, i) => ({
        name: s.name,
        realm: s.realm,
        conn: i === t.mySeat ? 'host' : null,
        token: s.token,
        host: i === t.mySeat,
        ended: false,
      }));
      this.phase = 'playing';
    } else if (o.resumed) {
      this.seats = o.resumed.map((p) => ({
        name: p.name ?? '',
        realm: p.factionId,
        conn: null,
        token: null,
        host: false,
        ended: false,
      }));
    } else {
      this.seats = [
        {
          name: cleanName(o.hostName),
          realm: null,
          conn: 'host',
          token: o.hostToken ?? null,
          host: true,
          ended: false,
        },
      ];
    }
    this.relink(o.link);
  }

  /** After a dropped connection: carries on with a new one (the relay tells who is still here). */
  relink(link: Link): void {
    this.o.link = link;
    link.onEvent = (e) => this.onRelay(e);
    link.onClose = () => this.o.hooks.notice?.({ kind: 'lost' });
  }

  /** The host's seat (null in a continued game until the host has chosen one). */
  get mySeat(): number | null {
    const i = this.seats.findIndex((s) => s.host);
    return i < 0 ? null : i;
  }

  get started(): boolean {
    return this.phase === 'playing';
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
    await this.queue.run(async () => {
      const me = this.mySeat!;
      if (this.resumed) {
        await this.o.engine.setSeat(me);
        const bytes = await this.o.engine.snapshot();
        for (const [i, s] of this.seats.entries())
          if (s.conn && s.conn !== 'host') this.sendSnapshot(s.conn, i, bytes);
      } else {
        const start: StartConfig = {
          options: this.options,
          factions: this.seats.map((s) => s.realm!),
          names: this.seats.map((s) => s.name),
        };
        await this.o.engine.newGame(start, me);
        for (const [i, s] of this.seats.entries())
          if (s.conn && s.conn !== 'host') this.send(s.conn, { k: 'start', start, seat: i });
      }
      this.turnNo = await this.o.engine.turn();
      this.hashes.set(this.turnNo, await this.o.engine.hash());
    });
    this.o.hooks.started?.();
    await this.beginTurn();
  }

  /**
   * Owner request (24 December 2026): carries on a game taken over from a host who left. This
   * laptop's game is the one everyone continues; the turn starts again with a fresh clock, and
   * the players coming back are sent this game.
   */
  async resume(): Promise<void> {
    if (!this.o.takeover) throw new Error('not a takeover');
    await this.queue.run(async () => {
      this.turnNo = await this.o.engine.turn();
      this.hashes.set(this.turnNo, await this.o.engine.hash());
    });
    await this.beginTurn();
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
      if (!seat || this.phase !== 'playing')
        return { ok: false, reason: 'not in a game' } as unknown as C;
      // Owner request (22 December 2026): a player who has ended their turn may still give orders
      // until the turn is worked out; an order that arrives after that is refused, not carried
      // into the next turn.
      if (this.turnNo !== turn) return { ok: false, reason: TURN_OVER } as unknown as C;
      const player = await this.playerId(me!);
      const r = await this.o.engine.command(cmd, player);
      if (r.ok) this.broadcast({ k: 'seq', player, n: 0, cmd });
      return r;
    });
  }

  /** The host ends their turn. */
  endTurn(): void {
    const me = this.mySeat;
    if (me === null || this.phase !== 'playing') return;
    this.seats[me]!.ended = true;
    this.afterChange();
  }

  status(): TurnStatus {
    return {
      turn: this.turnNo,
      players: this.seats.map((s, i) => ({
        seat: i,
        name: s.name,
        realm: s.realm,
        ended: s.ended,
        here: s.conn !== null,
      })),
      msLeft: this.deadline === null ? null : Math.max(0, this.deadline - this.o.clock.now()),
    };
  }

  private async beginTurn(): Promise<void> {
    const players = await this.queue.run(() => this.o.engine.players());
    // A player whose realm has fallen watches: their turn is always over.
    for (const [i, s] of this.seats.entries()) {
      s.realm = players[i]?.factionId ?? null;
      s.ended = s.realm === null;
    }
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
    for (const s of this.seats) s.ended = true;
    this.afterChange();
  }

  private afterChange(): void {
    const st = this.status();
    this.o.hooks.status?.(st);
    this.broadcast({ k: 'status', status: st });
    const heirs = this.phase === 'playing' ? this.heirs() : null;
    if (heirs) this.broadcast(heirs);
    const done = this.seats.every((s) => s.ended || s.realm === null || s.conn === null);
    // A game in which every player's realm has fallen stays where it is.
    const live = this.seats.some((s) => s.realm !== null);
    if (done && live && !this.resolving) void this.resolve();
  }

  private async resolve(): Promise<void> {
    this.resolving = true;
    if (this.timer !== null) this.o.clock.cancel(this.timer);
    this.timer = null;
    this.deadline = null;
    try {
      const r = await this.queue.run(async () => {
        // Sent from the queue, so every order applied here before the turn ends reaches the
        // guests before the word to resolve it.
        const away = this.seats.filter((s) => s.conn === null && s.realm).map((s) => s.realm!);
        this.broadcast({ k: 'resolve', turn: this.turnNo, away });
        const result = await this.o.engine.resolve(away);
        this.turnNo = await this.o.engine.turn();
        this.hashes.set(this.turnNo, await this.o.engine.hash());
        return result;
      });
      this.o.hooks.resolved?.(r);
    } finally {
      this.resolving = false;
    }
    await this.beginTurn();
  }

  private async playerId(seat: number): Promise<string> {
    const players = await this.o.engine.players();
    return players[seat]?.id ?? `p${seat + 1}`;
  }

  // ---- messages ----

  private send(to: string, m: H2G): void {
    this.o.link.send(m, to);
  }
  private broadcast(m: H2G): void {
    this.o.link.send(m, '*');
  }

  private sendSnapshot(to: string, seat: number, bytes: Uint8Array): void {
    const text = toBase64(bytes);
    const of = Math.max(1, Math.ceil(text.length / PART_CHARS));
    for (let i = 0; i < of; i++)
      this.send(to, {
        k: 'snap',
        seat,
        i,
        of,
        part: text.slice(i * PART_CHARS, (i + 1) * PART_CHARS),
      });
  }

  private seatOf(conn: string): number {
    return this.seats.findIndex((s) => s.conn === conn);
  }

  private onRelay(e: RelayEvent): void {
    if (e.t === 'left') {
      this.waiting.delete(e.id);
      const i = this.seatOf(e.id);
      if (i < 0) return;
      const s = this.seats[i]!;
      if (this.phase === 'lobby' && !this.resumed) this.seats.splice(i, 1);
      else s.conn = null;
      this.o.hooks.notice?.({ kind: 'left', name: s.name });
      this.sendLobby();
      if (this.phase === 'playing') this.afterChange();
      return;
    }
    if (e.t !== 'from') return;
    const m = readG2H(e.data);
    if (!m) return;
    const i = this.seatOf(e.from);
    if (m.k === 'hello') return this.hello(e.from, m);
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
        // The turn this order was given in: noted on arrival, checked in the queue (see submit).
        const turn = this.turnNo;
        void this.queue.run(async () => {
          if (this.phase !== 'playing') return;
          if (this.turnNo !== turn)
            return this.send(e.from, { k: 'rej', n: m.n, reason: TURN_OVER });
          const player = await this.playerId(i);
          const r = await this.o.engine.command(cmd, player);
          if (!r.ok) {
            const reason = (r as unknown as { reason?: string }).reason ?? 'not allowed';
            return this.send(e.from, { k: 'rej', n: m.n, reason });
          }
          this.broadcast({ k: 'seq', player, n: m.n, cmd });
          this.o.hooks.applied?.(r, player);
        });
        return;
      }
      case 'end':
        if (this.phase !== 'playing' || m.turn !== this.turnNo) return;
        seat.ended = true;
        this.afterChange();
        return;
      case 'hash':
        if (this.hashes.get(m.turn) !== undefined && this.hashes.get(m.turn) !== m.hash)
          this.resync(e.from, i);
        return;
      case 'resync':
        this.resync(e.from, i);
        return;
    }
  }

  private resync(conn: string, seat: number): void {
    void this.queue.run(async () => {
      this.sendSnapshot(conn, seat, await this.o.engine.snapshot());
      this.send(conn, { k: 'status', status: this.status() });
    });
  }

  private hello(conn: string, m: Extract<G2H, { k: 'hello' }>): void {
    if (m.version !== this.o.version) {
      this.send(conn, { k: 'refuse', reason: 'version' });
      return;
    }
    const name = cleanName(m.name);
    // A player coming back to their seat.
    const back = this.seats.findIndex((s) => s.token === m.token && !s.host);
    if (back >= 0) {
      const s = this.seats[back]!;
      s.conn = conn;
      this.o.hooks.notice?.({ kind: 'back', name: s.name });
      if (this.phase === 'playing') {
        this.resync(conn, back);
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
    this.seats.push({ name, realm: null, conn, token: m.token, host: false, ended: false });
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
    Object.assign(s, { conn, token: w.token, name: s.name || w.name });
    this.o.hooks.notice?.({ kind: 'joined', name: s.name });
    if (this.phase === 'playing') {
      this.resync(conn, seat);
      this.afterChange();
    }
    this.sendLobby();
  }

  /** Waits until every queued step has run (tests). */
  idle(): Promise<unknown> {
    return this.queue.idle();
  }

  close(): void {
    if (this.timer !== null) this.o.clock.cancel(this.timer);
    this.o.link.close();
  }
}

// ---------------------------------------------------------------------------------------------
// Guest
// ---------------------------------------------------------------------------------------------

export interface GuestOptions<C extends { ok: boolean }, R> {
  link: Link;
  engine: Engine<C, R>;
  hooks: Hooks<C, R>;
  version: string;
  name: string;
  /** Kept by this laptop for this game, so the player gets their seat back after a drop. */
  token: string;
  clock: Clock;
  /** How long to wait for a host who has gone (tests shorten it). */
  successionMs?: { wait: number; step: number };
}

export class GuestSession<C extends { ok: boolean }, R> {
  lobby: LobbyState | null = null;
  seat: number | null = null;
  private turnNo = -1;
  private ended = false;
  private n = 0;
  private readonly queue: Queue;
  private readonly waitingOrders = new Map<number, { done: (r: C) => void; timer: unknown }>();
  private parts: string[] = [];
  private inGame = false;
  private readonly o: GuestOptions<C, R>;
  /** Owner request (24 December 2026): the host's last word on how to carry the game on. */
  private heirs: { key: string; host: number; seats: HeirSeat[] } | null = null;
  private lastStatus: TurnStatus | null = null;
  private successionTimer: unknown = null;

  constructor(o: GuestOptions<C, R>) {
    this.o = { ...o };
    this.queue = new Queue((e) => console.error('multiplayer (guest):', e));
    this.relink(o.link);
  }

  /** After a dropped connection: says hello again; the host sends its game back. */
  relink(link: Link): void {
    this.o.link = link;
    link.onEvent = (e) => this.onRelay(e);
    link.onClose = (reason) => {
      this.failOrders('connection lost');
      this.o.hooks.notice?.(reason ? { kind: 'refused', reason } : { kind: 'lost' });
    };
    this.hello();
  }

  private hello(): void {
    this.o.link.send({
      k: 'hello',
      name: cleanName(this.o.name),
      token: this.o.token,
      version: this.o.version,
    } satisfies G2H);
  }

  pick(realm: string): void {
    this.o.link.send({ k: 'pick', realm } satisfies G2H);
  }

  claim(seat: number): void {
    this.o.link.send({ k: 'claim', seat } satisfies G2H);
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
      }, ORDER_WAIT_MS);
      this.waitingOrders.set(n, { done, timer });
      this.o.link.send({ k: 'cmd', n, cmd } satisfies G2H);
    });
  }

  endTurn(): void {
    if (!this.inGame) return;
    this.ended = true;
    this.o.link.send({ k: 'end', turn: this.turnNo } satisfies G2H);
  }

  private failOrders(reason: string): void {
    for (const [n, w] of this.waitingOrders) {
      this.o.clock.cancel(w.timer);
      w.done({ ok: false, reason } as unknown as C);
      this.waitingOrders.delete(n);
    }
  }

  private onRelay(e: RelayEvent): void {
    if (e.t === 'hostLeft') {
      this.failOrders('the host is away');
      this.o.hooks.notice?.({ kind: 'hostLeft' });
      this.awaitSuccession();
      return;
    }
    if (e.t === 'hostBack') {
      this.cancelSuccession();
      this.o.hooks.notice?.({ kind: 'hostBack' });
      this.hello();
      return;
    }
    if (e.t !== 'data') return;
    const m = readH2G(e.data);
    if (!m) return;
    switch (m.k) {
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
        void this.queue.run(async () => {
          await this.o.engine.newGame(m.start, m.seat);
          this.inGame = true;
          this.turnNo = await this.o.engine.turn();
          this.o.hooks.started?.();
          this.o.link.send({
            k: 'hash',
            turn: this.turnNo,
            hash: await this.o.engine.hash(),
          } satisfies G2H);
        });
        return;
      case 'snap': {
        if (m.i === 0) this.parts = [];
        this.parts[m.i] = m.part;
        if (this.parts.filter((x) => x !== undefined).length < m.of) return;
        const bytes = fromBase64(this.parts.join(''));
        this.parts = [];
        this.seat = m.seat;
        const first = !this.inGame;
        void this.queue.run(async () => {
          const r = await this.o.engine.restore(bytes, m.seat);
          if (!r.ok) {
            this.o.hooks.notice?.({ kind: 'refused', reason: r.reason });
            return;
          }
          this.inGame = true;
          this.turnNo = await this.o.engine.turn();
          if (first) this.o.hooks.started?.();
          else this.o.hooks.notice?.({ kind: 'resynced' });
        });
        return;
      }
      case 'seq':
        void this.queue.run(async () => {
          const r = await this.o.engine.command(m.cmd, m.player);
          if (!r.ok) {
            // This laptop's game no longer matches the host's: ask for the host's.
            this.o.link.send({ k: 'resync' } satisfies G2H);
            return;
          }
          const mine = m.n > 0 && this.waitingOrders.get(m.n);
          const players = await this.o.engine.players();
          if (mine && players[this.seat ?? -1]?.id === m.player) {
            this.o.clock.cancel(mine.timer);
            this.waitingOrders.delete(m.n);
            mine.done(r);
          } else this.o.hooks.applied?.(r, m.player);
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
      case 'status':
        void this.queue.run(async () => {
          // A status from before this laptop's last resolve is out of date.
          if (m.status.turn < this.turnNo) return;
          this.lastStatus = m.status;
          const mine = m.status.players[this.seat ?? -1];
          this.ended = mine?.ended ?? false;
          this.o.hooks.status?.(m.status);
        });
        return;
      case 'resolve':
        void this.queue.run(async () => {
          if (!this.inGame || m.turn !== this.turnNo) return;
          const r = await this.o.engine.resolve(m.away);
          this.turnNo = await this.o.engine.turn();
          this.ended = false;
          this.o.hooks.resolved?.(r);
          this.o.link.send({
            k: 'hash',
            turn: this.turnNo,
            hash: await this.o.engine.hash(),
          } satisfies G2H);
        });
        return;
    }
  }

  /**
   * Owner request (24 December 2026): what this laptop needs to become the host, once the host
   * has shared it (null before the game has begun).
   */
  succession(): Succession | null {
    if (!this.heirs || !this.inGame || this.seat === null) return null;
    return { key: this.heirs.key, seats: this.heirs.seats, mySeat: this.seat };
  }

  /**
   * The host has gone: the players still here wait, then the first in seat order takes over; if
   * that one cannot (or is gone too), the next tries a little later. A host coming back first
   * cancels it.
   */
  private awaitSuccession(): void {
    this.cancelSuccession();
    const plan = this.succession();
    if (!plan || !this.o.hooks.succeed) return;
    // The players who were here at the last word from the host, the host's own seat left out.
    const here = (this.lastStatus?.players ?? [])
      .filter((p) => p.here && p.seat !== this.heirs!.host)
      .map((p) => p.seat);
    const rank = Math.max(0, here.indexOf(plan.mySeat));
    const ms = this.o.successionMs ?? SUCCESSION_MS;
    this.successionTimer = this.o.clock.later(
      () => {
        this.successionTimer = null;
        this.o.hooks.succeed?.(plan);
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

  /** Leaves the game. `quiet`: handing over to a new session (taking over as host), so no notice. */
  close(quiet = false): void {
    this.cancelSuccession();
    this.failOrders('left the game');
    if (quiet) this.o.link.onClose = () => {};
    this.o.link.close();
  }
}
