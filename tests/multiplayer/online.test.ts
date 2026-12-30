/**
 * Multiplayer online (19 December 2026), headless: three laptops (a host and two guests) play
 * through the stand-in relay over real WebSockets, each with its own copy of the game.
 * - every laptop's game stays identical after every turn (20 turns);
 * - a realm can have only one player; nobody can give orders for another player's realm;
 * - the turn time limit ends the turn of a player who is still thinking;
 * - a player who drops is played by the computer, then rejoins and gets the same game;
 * - a saved game is continued later under a new code, each player claiming their old seat.
 * Speed pass 5 (December 2026): what each laptop does when messages come early or late, or when a
 * line drops or dies without a word; every one of them ends with the same game on every laptop.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  applyCommands,
  commandFaction,
  hashState,
  newGame,
  ownershipProblem,
  parseCommands,
  settlementsOf,
  type Command,
  type GameState,
} from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';
import { startLocalRelay, type LocalRelay } from '../../packages/relay/src/local.ts';
import { concerns } from '../../packages/app/src/concern.ts';
import { connect, newSecret, type Link } from '../../packages/app/src/net/link.ts';
import { openAgain, type Room } from '../../packages/app/src/net/reopen.ts';
import { missingOrders, ordersPrint } from '../../packages/app/src/net/standing.ts';
import {
  GuestSession,
  HostSession,
  LIFE,
  SUCCESSION_MS,
  type Clock,
  type Engine,
  type Hooks,
  type HostOptions,
  type LobbyOptions,
  type StartConfig,
  type Succession,
  type TurnStatus,
} from '../../packages/app/src/net/session.ts';
import { handClock, type HandClock } from './clock.ts';

const { world, data } = loadWorld('regional_slice');
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
const settings = aiSettingsFrom(data.balance);
const military = militarySettingsFrom(data.balance);
const court = courtSettingsFrom(data.balance);
const diplomacy = diplomacySettingsFrom(data.balance);

type CmdResult = { ok: true } | { ok: false; reason: string };
type Resolved = { turn: number; aiWork: Record<string, number> };

/** One laptop's game: the same steps the worker takes, on the rules directly. */
function laptop() {
  let start: GameState | null = null;
  let current: GameState | null = null;
  let pending: Command[] = [];
  let seat = 0;
  const game = () => {
    if (!current) throw new Error('no game');
    return current;
  };
  const table = () => ({
    turn: game().meta.turn,
    orders: pending.length,
    players: game().players.map((p) => ({ id: p.id, factionId: p.factionId })),
  });
  const give = (cmd: Command, playerId: string): CmdResult => {
    const problem = ownershipProblem(game(), playerId, cmd);
    if (problem) return { ok: false, reason: problem };
    const r = applyCommands(world, game(), [cmd]);
    const rej = r.events.find((e) => e.type === 'CommandRejected');
    if (rej && rej.type === 'CommandRejected') return { ok: false, reason: rej.reason };
    current = r.state;
    pending.push(cmd);
    return { ok: true };
  };
  const count = { packed: 0, restored: 0 };
  const engine: Engine<CmdResult, Resolved> = {
    async newGame(cfg: StartConfig, index) {
      await gate.newGame;
      start = newGame(world, {
        scenarioId: scenario.id,
        seed: cfg.options.seed,
        pacing: cfg.options.pacing,
        startYear: 1000,
        winterSeverityBp: [2500, 5000, 1700, 800],
        players: cfg.factions.map((f, i) => ({
          id: `p${i + 1}`,
          factionId: f,
          name: cfg.names[i],
        })),
        startingTreasury: scenario.startingTreasury,
        session: { mode: 'online', turnLimitSec: cfg.options.turnLimitSec },
      });
      current = start;
      pending = [];
      seat = index;
    },
    command: async (cmd, playerId) => give(cmd, playerId),
    async follow(cmd, playerId) {
      const before = game();
      const r = give(cmd, playerId);
      return r.ok
        ? { ok: true, now: concerns(before, game(), game().players[seat]!.factionId) }
        : r;
    },
    async resolve(away) {
      const players = game().players;
      const r = playTurn(
        world,
        start!,
        [...pending, ...players.map((p) => ({ type: 'EndTurn' as const, playerId: p.id }))],
        settings,
        undefined,
        military,
        court,
        diplomacy,
        new Set(away),
      );
      start = current = r.state;
      pending = [];
      return { ...table(), result: { turn: r.state.meta.turn, aiWork: r.aiWork } };
    },
    async prepare(away) {
      prepared.push(away);
    },
    async snapshot() {
      count.packed++;
      return new TextEncoder().encode(JSON.stringify({ start, pending }));
    },
    async restore(bytes, index) {
      const raw = JSON.parse(new TextDecoder().decode(bytes)) as {
        start: GameState;
        pending: unknown;
      };
      const orders = parseCommands(raw.pending);
      if (!orders) return { ok: false, reason: 'bad orders' };
      count.restored++;
      start = raw.start;
      current = applyCommands(world, start, orders).state;
      pending = [...orders];
      seat = index;
      return { ok: true };
    },
    async setSeat(index) {
      seat = index;
    },
    table: async () => table(),
    async hash() {
      const turnStart = start!;
      await gate.hash;
      return hashState(turnStart);
    },
    async standing() {
      await gate.standing;
      return {
        turn: start!.meta.turn,
        start: hashState(start!),
        orders: pending.length,
        given: ordersPrint(pending),
      };
    },
    async missing(at) {
      const orders = missingOrders(at, {
        turn: start!.meta.turn,
        start: hashState(start!),
        orders: pending,
      });
      const by = (realm: string) => game().players.find((p) => p.factionId === realm)!.id;
      return orders && orders.map((cmd) => ({ player: by(commandFaction(game(), cmd)!), cmd }));
    },
  };
  /** Set: the step waits for it (a slow laptop). */
  const gate: Partial<Record<'newGame' | 'hash' | 'standing', Promise<unknown>>> = {};
  const prepared: string[][] = [];
  return {
    ...engine,
    gate,
    count,
    /** The turns it was told to begin early: the realms the computer leads in each. */
    prepared,
    state: game,
    /** The fingerprint of the game as it is now, all orders given included. */
    now: () => hashState(game()),
    /** The realm of the player in `index` has fallen: they only watch. */
    fall(index: number) {
      const players = start!.players.map((p, i) => (i === index ? { ...p, factionId: null } : p));
      start = { ...start!, players };
      current = applyCommands(world, start, pending).state;
    },
    /** Makes this laptop's game another one (a fault that must not go unnoticed). */
    spoil() {
      const f = start!.factions['venice']!;
      const off = { ...start!, factions: { ...start!.factions, venice: { ...f, treasury: 7 } } };
      start = off;
      current = applyCommands(world, off, pending).state;
    },
  };
}

/** Something that others wait for until it is let go. */
function held(): { on: Promise<void>; letGo: () => void } {
  let letGo = () => {};
  const on = new Promise<void>((done) => (letGo = done));
  return { on, letGo };
}

const realClock: Clock = {
  now: () => Date.now(),
  later: (fn, ms) => setTimeout(fn, ms),
  cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

async function until(test: () => boolean, what: string, ms = 90_000): Promise<void> {
  const t0 = Date.now();
  while (!test()) {
    if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}

const OPTIONS: LobbyOptions = {
  difficulty: 'normal',
  campaign: 'long',
  pacing: 2,
  seed: 7,
  historicalMaps: false,
  turnLimitSec: 120,
};
const VERSION = 'test';
const REALMS = ['byzantium', 'fatimids', 'bulgaria'];

let relay: LocalRelay;
let url: string;
beforeAll(async () => {
  relay = await startLocalRelay(0);
  url = `ws://localhost:${relay.port}`;
});
afterAll(() => relay.close());

interface Player {
  engine: ReturnType<typeof laptop>;
  resolved: number;
  refreshed: number;
  status: TurnStatus | null;
  notices: string[];
}

function player(): Player {
  return { engine: laptop(), resolved: 0, refreshed: 0, status: null, notices: [] };
}

function hooksFor(p: Player) {
  return {
    started: () => void p.notices.push('started'),
    resolved: () => void p.resolved++,
    refresh: () => void p.refreshed++,
    status: (s: TurnStatus) => void (p.status = s),
    notice: (n: { kind: string }) => void p.notices.push(n.kind),
  };
}

/** A tax order for one of the realm's own towns. */
function taxOrder(s: GameState, realm: string, turn: number): Command {
  const town = settlementsOf(s.settlements, realm)[0]!;
  return { type: 'SetTaxRate', factionId: realm, settlementId: town, rate: turn % 2 ? 3 : 1 };
}

describe('multiplayer online, three laptops', { timeout: 600_000 }, () => {
  it('plays 20 turns in step, with a time limit, a dropped player and a continued save', async () => {
    const code = 'MPTEST';
    const key = newSecret();
    const H = player();
    const A = player();
    const B = player();
    const clock = handClock(20);
    const hostLink = await connect(url, code, 'host', key);
    let host = new HostSession({
      link: hostLink,
      engine: H.engine,
      hooks: hooksFor(H),
      version: VERSION,
      clock,
      hostName: 'Host',
      options: OPTIONS,
      realmOk: (id) => scenario.playableFactions.includes(id),
    });
    const tokens = { A: newSecret(), B: newSecret() };
    const guest = async (p: Player, name: string, token: string, c = code) =>
      new GuestSession({
        link: await connect(url, c, 'guest'),
        engine: p.engine,
        hooks: hooksFor(p),
        version: VERSION,
        name,
        token,
        clock: realClock,
      });
    let a = await guest(A, 'Anna', tokens.A);
    let b = await guest(B, 'Bo', tokens.B);
    await until(() => host.seats.length === 3, 'both guests in the lobby');

    // A guest on another version of the game is turned away.
    const C = player();
    const wrong = new GuestSession({
      link: await connect(url, code, 'guest'),
      engine: C.engine,
      hooks: hooksFor(C),
      version: 'other',
      name: 'Cy',
      token: newSecret(),
      clock: realClock,
    });
    await until(() => C.notices.includes('refused'), 'the wrong version refused');
    wrong.close();

    // Each realm has one player: a realm already taken cannot be picked.
    expect(host.pick(REALMS[0]!)).toBe(null);
    a.pick(REALMS[0]!);
    await until(() => A.notices.includes('refused'), 'a taken realm refused');
    a.pick(REALMS[1]!);
    b.pick(REALMS[2]!);
    await until(() => host.canStart(), 'every seat has a realm');
    expect(host.seats.map((s) => s.realm)).toEqual(REALMS);
    await host.start();
    await until(
      () => A.notices.includes('started') && B.notices.includes('started'),
      'the guests have the game',
    );

    const laptops = [H, A, B];
    const sameEverywhere = async () => {
      await Promise.all([host.idle(), a.idle(), b.idle()]);
      expect(new Set(laptops.map((p) => p.engine.now())).size).toBe(1);
    };
    await sameEverywhere();
    expect(H.engine.state().players.map((p) => p.name)).toEqual(['Host', 'Anna', 'Bo']);

    const L = { H, A, B };
    let resolvedBy = 0;
    const playTurnOnline = async (turn: number, opts: { bThinks?: boolean; bAway?: boolean }) => {
      const s = L.H.engine.state();
      // Everyone gives an order for their own realm (at the same time).
      const [rh, ra, rb] = await Promise.all([
        host.submit(taxOrder(s, REALMS[0]!, turn)),
        a.submit(taxOrder(s, REALMS[1]!, turn)),
        opts.bAway ? Promise.resolve({ ok: true }) : b.submit(taxOrder(s, REALMS[2]!, turn)),
      ]);
      expect([rh.ok, ra.ok, rb.ok]).toEqual([true, true, true]);
      // Nobody can give orders for someone else's realm.
      const steal = await a.submit(taxOrder(s, REALMS[0]!, turn));
      expect(steal).toEqual({ ok: false, reason: 'not your realm' });
      host.endTurn();
      a.endTurn();
      if (!opts.bThinks && !opts.bAway) b.endTurn();
      if (opts.bThinks) {
        await until(
          () => (L.H.status?.players.filter((p) => p.ended).length ?? 0) === 2,
          'two players done',
        );
        expect(L.H.resolved).toBe(resolvedBy);
        // Owner request (22 December 2026): having ended their turn, the host and A may still
        // give orders while B thinks; they stay done.
        const later = L.H.engine.state();
        const [lh, la] = await Promise.all([
          host.submit(taxOrder(later, REALMS[0]!, turn + 1)),
          a.submit(taxOrder(later, REALMS[1]!, turn + 1)),
        ]);
        expect([lh.ok, la.ok]).toEqual([true, true]);
        expect(L.H.status?.players.filter((p) => p.ended).length).toBe(2);
        await clock.advance(120_000); // B's time runs out: the turn ends with B's orders so far.
      }
      resolvedBy++;
      await until(
        () =>
          L.H.resolved === resolvedBy &&
          L.A.resolved === resolvedBy &&
          (opts.bAway || L.B.resolved === resolvedBy),
        `turn ${turn} resolved everywhere`,
      );
    };

    for (let turn = 1; turn <= 8; turn++) {
      await playTurnOnline(turn, { bThinks: turn === 3 });
      await sameEverywhere();
    }

    // B's laptop drops. The turn goes on without B; the computer leads B's realm.
    relay.drop(code, (b as unknown as { o: { link: Link & { id: string } } }).o.link.id);
    await until(() => H.status?.players[2]?.here === false, 'B shown as away');
    await playTurnOnline(9, { bAway: true });
    expect(H.engine.state().players[2]!.factionId).toBe(REALMS[2]);
    // B comes back to the same seat and is sent the game.
    b.relink(await connect(url, code, 'guest'));
    await until(() => H.status?.players[2]?.here === true, 'B back');
    await until(() => B.notices.includes('resynced'), 'B has the game again');
    await sameEverywhere();
    resolvedBy = H.resolved;
    A.resolved = B.resolved = H.resolved;
    for (let turn = 10; turn <= 14; turn++) {
      await playTurnOnline(turn, {});
      await sameEverywhere();
    }

    // The evening ends: the host keeps the game, and everyone continues it later.
    const saved = await H.engine.snapshot();
    const savedHash = H.engine.now();
    host.close();
    a.close();
    b.close();
    const H2 = player();
    const A2 = player();
    const B2 = player();
    await H2.engine.restore(saved, 0);
    expect(H2.engine.now()).toBe(savedHash);
    const code2 = 'MPTES2';
    host = new HostSession({
      link: await connect(url, code2, 'host', newSecret()),
      engine: H2.engine,
      hooks: hooksFor(H2),
      version: VERSION,
      clock,
      hostName: 'Host',
      options: OPTIONS,
      realmOk: () => false,
      resumed: H2.engine.state().players,
    });
    expect(host.claim(0)).toBe(null);
    a = await guest(A2, 'Anna', newSecret(), code2);
    b = await guest(B2, 'Bo', newSecret(), code2);
    await until(() => (a.lobby?.seats.length ?? 0) === 3, 'A sees the saved seats');
    // A cannot take the host's seat; each claims their own.
    a.claim(0);
    await until(() => A2.notices.includes('refused'), 'a taken seat refused');
    a.claim(1);
    b.claim(2);
    await until(() => host.seats.every((s) => s.conn !== null), 'every seat claimed');
    await host.start();
    await until(
      () => A2.notices.includes('started') && B2.notices.includes('started'),
      'the guests have the saved game',
    );
    laptops.splice(0, 3, H2, A2, B2);
    Object.assign(L, { H: H2, A: A2, B: B2 });
    resolvedBy = 0;
    await sameEverywhere();
    for (let turn = 15; turn <= 20; turn++) {
      await playTurnOnline(turn, {});
      await sameEverywhere();
    }
    expect(H2.engine.state().meta.turn).toBeGreaterThanOrEqual(20);
    host.close();
    a.close();
    b.close();
  });

  // Owner request (24 December 2026): the game outlives its host.
  it('when the host leaves, a player takes over and the old host comes back as a player', async () => {
    const code = 'MPHXRS';
    const key = newSecret();
    const tokens = { H: newSecret(), A: newSecret(), B: newSecret() };
    const H = player();
    const A = player();
    const B = player();
    const host = new HostSession({
      link: await connect(url, code, 'host', key),
      engine: H.engine,
      hooks: hooksFor(H),
      version: VERSION,
      clock: realClock,
      hostName: 'Host',
      options: { ...OPTIONS, turnLimitSec: 0 },
      realmOk: (id) => scenario.playableFactions.includes(id),
      key,
      hostToken: tokens.H,
    });
    // What the app does when told to take over (see App.tsx, takeOverRef).
    let newHost: HostSession<CmdResult, Resolved> | null = null;
    const guest = async (p: Player, name: string, token: string) => {
      const g: GuestSession<CmdResult, Resolved> = new GuestSession<CmdResult, Resolved>({
        link: await connect(url, code, 'guest'),
        engine: p.engine,
        hooks: {
          ...hooksFor(p),
          succeed: (plan) =>
            void (async () => {
              p.notices.push('succeed');
              let link;
              try {
                link = await connect(url, code, 'host', plan.key);
              } catch {
                return;
              }
              const h = new HostSession<CmdResult, Resolved>({
                link,
                engine: p.engine,
                hooks: hooksFor(p),
                version: VERSION,
                clock: realClock,
                hostName: name,
                options: { ...OPTIONS, turnLimitSec: 0 },
                realmOk: () => false,
                key: plan.key,
                hostToken: token,
                takeover: plan,
              });
              g.close(true);
              await h.resume(g.idle());
              newHost = h;
            })(),
        },
        version: VERSION,
        name,
        token,
        clock: realClock,
        successionMs: { wait: 300, step: 3000 },
      });
      return g;
    };
    const a = await guest(A, 'Anna', tokens.A);
    const b = await guest(B, 'Bo', tokens.B);
    await until(() => host.seats.length === 3, 'both guests in the lobby');
    expect(host.pick(REALMS[0]!)).toBe(null);
    a.pick(REALMS[1]!);
    b.pick(REALMS[2]!);
    await until(() => host.canStart(), 'every seat has a realm');
    await host.start();
    await until(
      () => A.notices.includes('started') && B.notices.includes('started'),
      'the guests have the game',
    );
    // One turn with the host.
    host.endTurn();
    a.endTurn();
    b.endTurn();
    await until(() => A.resolved === 1 && B.resolved === 1, 'turn 1 everywhere');
    await until(() => a.succession() !== null && b.succession() !== null, 'succession shared');

    // The host closes the game. Anna (first in seat order) takes over; Bo does not.
    host.close();
    await until(() => newHost !== null, 'Anna is the host');
    const nh = newHost as unknown as HostSession<CmdResult, Resolved>;
    await until(() => B.notices.includes('hostBack'), 'Bo sees a host again');
    await until(() => nh.status().players[2]!.here, 'Bo back in his seat');
    expect(B.notices).not.toContain('succeed');
    expect(nh.mySeat).toBe(1);
    expect(nh.status().players[0]!.here).toBe(false); // the old host is away

    // The game goes on: Anna and Bo play a turn; the computer leads the old host's realm.
    await Promise.all([nh.idle(), b.idle()]);
    const s = A.engine.state();
    const [okA, okB] = await Promise.all([
      nh.submit(taxOrder(s, REALMS[1]!, 2)),
      b.submit(taxOrder(s, REALMS[2]!, 2)),
    ]);
    expect([okA.ok, okB.ok]).toEqual([true, true]);
    nh.endTurn();
    b.endTurn();
    await until(() => A.resolved === 2 && B.resolved === 2, 'turn 2 without the old host');
    await Promise.all([nh.idle(), b.idle()]);
    expect(B.engine.now()).toBe(A.engine.now());

    // The old host comes back as a player, to their own seat, and is sent the game.
    const H2 = player();
    const back = new GuestSession<CmdResult, Resolved>({
      link: await connect(url, code, 'guest'),
      engine: H2.engine,
      hooks: hooksFor(H2),
      version: VERSION,
      name: 'Host',
      token: tokens.H,
      clock: realClock,
    });
    await until(() => nh.status().players[0]!.here, 'the old host back in seat 0');
    await until(() => H2.notices.includes('started'), 'the old host has the game');
    await Promise.all([nh.idle(), back.idle()]);
    expect(H2.engine.now()).toBe(A.engine.now());
    expect(back.seat).toBe(0);
    nh.close();
    b.close();
    back.close();
  });
});

// ---- Speed pass 5 (December 2026): early and late messages, lost and dead lines ----

/** A line that can die without being closed: nothing goes out and nothing comes in any more. */
interface Wire extends Link {
  id: string;
  dead: boolean;
  /** How many messages of each kind have come in. */
  got: Record<string, number>;
}
const lines: Link[] = [];
function wire(inner: Link & { id: string }): Wire {
  lines.push(inner);
  const w: Wire = {
    id: inner.id,
    dead: false,
    got: {},
    send: (data, to) => void (w.dead || inner.send(data, to)),
    close: () => void (w.dead || inner.close()),
    onEvent: () => {},
    onClose: () => {},
  };
  inner.onEvent = (e) => {
    if (w.dead) return;
    const k = e.t === 'data' ? (e.data as { k: string }).k : e.t;
    w.got[k] = (w.got[k] ?? 0) + 1;
    w.onEvent(e);
  };
  inner.onClose = (reason) => void (w.dead || w.onClose(reason));
  return w;
}
afterAll(() => lines.forEach((l) => l.close()));

/** One player's laptop, doing with the session what the app does (`App.tsx`), on its own clock. */
class Laptop {
  readonly engine = laptop();
  readonly clock: HandClock = handClock(15);
  readonly token = newSecret();
  readonly notices: string[] = [];
  resolved = 0;
  refreshed = 0;
  status: TurnStatus | null = null;
  link!: Wire;
  room!: Room<CmdResult, Resolved>;
  /** Set: does not take over when it is this one's turn. */
  shy = false;

  constructor(
    readonly name: string,
    readonly code: string,
  ) {}

  private readonly hooks: Hooks<Resolved> = {
    ...hooksFor(this),
    succeed: (plan) => void (this.shy || this.takeOver(plan)),
  };
  private common(link: Wire) {
    const { engine, hooks, clock, name, token } = this;
    return { link, engine, hooks, version: VERSION, clock, name, token };
  }
  private host(link: Wire, key: string, extra: Partial<HostOptions<CmdResult, Resolved>>) {
    const session = new HostSession<CmdResult, Resolved>({
      ...this.common(link),
      hostName: this.name,
      hostToken: this.token,
      options: { ...OPTIONS, turnLimitSec: 0 },
      realmOk: (id) => scenario.playableFactions.includes(id),
      key,
      ...extra,
    });
    this.room = { role: 'host', code: this.code, key, session };
    return session;
  }

  async open(extra: Partial<HostOptions<CmdResult, Resolved>> = {}): Promise<void> {
    const key = newSecret();
    this.link = wire(await connect(url, this.code, 'host', key));
    this.host(this.link, key, extra);
  }
  async join(): Promise<void> {
    this.link = wire(await connect(url, this.code, 'guest'));
    const session = new GuestSession<CmdResult, Resolved>(this.common(this.link));
    this.room = { role: 'guest', code: this.code, session };
  }
  /** The app would be trying to open the line again. */
  get lost(): boolean {
    return this.notices.slice(this.mended).some((n) => n === 'lost' || n === 'silent');
  }
  private mended = 0;
  /** One try to open a lost line again; true if it is open. */
  async again(): Promise<boolean> {
    const { room } = this;
    const found = await openAgain(url, room, this.clock);
    if (!found) return false;
    this.mended = this.notices.length;
    if (found === 'fine') return true;
    this.link = wire(found.link);
    if (room.role === 'host' && found.role === 'guest') {
      const playing = room.session.asGuest();
      room.session.close();
      const session = new GuestSession<CmdResult, Resolved>({
        ...this.common(this.link),
        playing,
      });
      this.room = { role: 'guest', code: this.code, session };
    } else room.session.relink(this.link);
    return true;
  }
  private async takeOver(plan: Succession): Promise<void> {
    const old = this.room.session as GuestSession<CmdResult, Resolved>;
    const link = await connect(url, this.code, 'host', plan.key).catch(() => null);
    if (!link) return;
    this.link = wire(link);
    const session = this.host(this.link, plan.key, { takeover: plan });
    old.close(true);
    await session.resume(old.idle());
    this.notices.push('host');
  }

  get asHost(): HostSession<CmdResult, Resolved> {
    return this.room.session as HostSession<CmdResult, Resolved>;
  }
  get asGuest(): GuestSession<CmdResult, Resolved> {
    return this.room.session as GuestSession<CmdResult, Resolved>;
  }
  get realm(): string {
    return REALMS[
      this.room.session instanceof HostSession ? this.asHost.mySeat! : this.asGuest.seat!
    ]!;
  }
  /** Gives an order that means something every time: another tax rate in one of its towns. */
  tax(rate: 0 | 1 | 2 | 3, town = 0): Promise<CmdResult> {
    const settlementId = settlementsOf(this.engine.state().settlements, this.realm)[town]!;
    return this.room.session.submit({
      type: 'SetTaxRate',
      factionId: this.realm,
      settlementId,
      rate,
    });
  }
}

/**
 * The random evenings of `stays in step …`, by number. (`EVENINGS=1,2,3 npx vitest run
 * tests/multiplayer/online.test.ts -t evening` plays others.)
 */
const EVENINGS = (process.env['EVENINGS'] ?? '3,8').split(',').map(Number);
const eveningCode = (seed: number) =>
  ['ABCDEFGHJK'[Math.floor(seed / 10) % 10], 'ABCDEFGHJK'[seed % 10]].join('');

/** Lets the wire carry what is on its way. */
const wait = (ms = 60) => new Promise<void>((done) => setTimeout(done, ms));

/** A host and two guests with a game under way, in its first turn. */
async function threeAtPlay(code: string, begin = true) {
  const all = ['Host', 'Anna', 'Bo'].map((n) => new Laptop(n, code));
  const [h, a, b] = all as [Laptop, Laptop, Laptop];
  await h.open();
  await a.join();
  await b.join();
  await until(() => h.asHost.seats.length === 3, 'both guests in the lobby');
  h.asHost.pick(REALMS[0]!);
  a.asGuest.pick(REALMS[1]!);
  b.asGuest.pick(REALMS[2]!);
  await until(() => h.asHost.canStart(), 'every seat has a realm');
  const idle = async () => {
    for (let i = 0; i < 3; i++) {
      await wait(20);
      await Promise.all(all.map((l) => l.room.session.idle()));
    }
  };
  const same = async () => {
    await idle();
    expect(new Set(all.map((l) => l.engine.now())).size).toBe(1);
  };
  if (begin) {
    await h.asHost.start();
    await until(() => [a, b].every((l) => l.notices.includes('started')), 'the game everywhere');
    await same();
  }
  const close = () => all.forEach((l) => l.room.session.close());
  /** Everyone here ends the turn, and every one of them has the next. */
  const turn = async (here: Laptop[] = all) => {
    const before = here.map((l) => l.resolved);
    for (const l of here) l.room.session.endTurn();
    await until(() => here.every((l, i) => l.resolved === before[i]! + 1), 'the next turn');
  };
  return { h, a, b, all, idle, same, close, turn };
}

describe('multiplayer online, speed pass 5', { timeout: 300_000 }, () => {
  it('keeps a fingerprint that comes before the host’s own, and still acts on a different one', async () => {
    const { h, a, b, same, close, turn } = await threeAtPlay('SPEEDA');
    // Anna's game becomes another one, and the host's laptop is slow with its own fingerprint.
    a.engine.spoil();
    const slow = held();
    h.engine.gate.hash = slow.on;
    await turn();
    await wait();
    expect(h.resolved).toBe(1); // (the host's new turn does not wait for it)
    expect((await h.tax(3)).ok).toBe(true); // nor does the first order of the new turn
    expect(a.link.got['snap']).toBeUndefined();
    slow.letGo();
    await until(() => a.notices.includes('resynced'), 'Anna has the host’s game');
    await same();
    expect(b.link.got['snap']).toBeUndefined();
    expect(h.engine.count.packed).toBe(1);
    close();
  });

  it('applies others’ orders at once, but draws once for those of a quarter of a second', async () => {
    const { h, a, b, all, idle, same, close } = await threeAtPlay('SPEEDB');
    for (const l of all) l.refreshed = 0;
    for (let i = 0; i < 20; i++) expect((await b.tax(i % 2 ? 1 : 3, i % 4)).ok).toBe(true);
    await idle();
    expect(a.engine.now()).toBe(b.engine.now());
    expect(h.engine.now()).toBe(b.engine.now());
    expect([h.refreshed, a.refreshed, b.refreshed]).toEqual([0, 0, 0]);
    await h.clock.advance(250);
    await a.clock.advance(250);
    await idle();
    expect([h.refreshed, a.refreshed, b.refreshed]).toEqual([1, 1, 0]);

    // A proposal to Anna is shown to her at once; to the host with the next round.
    const offer: Command = {
      type: 'ProposeDeal',
      factionId: REALMS[2]!,
      target: REALMS[1]!,
      items: [{ kind: 'payment', from: REALMS[2]!, amount: 5, years: 0 }],
    };
    expect((await b.asGuest.submit(offer)).ok).toBe(true);
    await idle();
    expect([h.refreshed, a.refreshed]).toEqual([1, 2]);
    // Opening a window shows it at once; the round that was due has nothing left to show.
    h.asHost.refresh();
    await idle();
    expect(h.refreshed).toBe(2);
    await h.clock.advance(1000);
    expect(h.refreshed).toBe(2);

    // What is not yet shown when the turn ends is shown before the new turn is.
    expect((await b.tax(0)).ok).toBe(true);
    await idle();
    expect(a.refreshed).toBe(2);
    for (const l of all) l.room.session.endTurn();
    await until(() => all.every((l) => l.resolved === 1), 'the next turn');
    expect([h.refreshed, a.refreshed]).toEqual([3, 3]);
    await same();
    close();
  });

  it('sends a player whose line dropped only what they missed', async () => {
    const { h, a, b, same, close, turn } = await threeAtPlay('SPEEDC');
    const drop = async (l: Laptop) => {
      relay.drop(l.code, l.link.id);
      await until(() => l.notices.includes('lost'), 'the line lost');
      l.notices.length = 0;
    };
    const everything = () => [h.engine.count.packed, a.engine.count.restored];

    // Nothing missed: "you are right".
    expect((await a.tax(3)).ok).toBe(true);
    await drop(a);
    expect(await a.again()).toBe(true);
    await until(() => a.link.got['fit'] === 1, 'Anna’s game fits');
    expect(a.link.got['seq']).toBeUndefined();
    await same();

    // Two orders missed: those two.
    await drop(a);
    await until(() => h.status?.players[1]?.here === false, 'Anna shown as away');
    expect((await b.tax(0)).ok).toBe(true);
    expect((await h.tax(1)).ok).toBe(true);
    expect(await a.again()).toBe(true);
    await until(() => a.link.got['fit'] === 1, 'Anna has the orders');
    expect(a.link.got['seq']).toBe(2);
    await same();
    expect(h.notices.filter((n) => n === 'back')).toHaveLength(2);
    expect(everything()).toEqual([0, 0]);
    // (And the game goes on from there: the next order has the next place.)
    expect((await b.tax(3)).ok).toBe(true);
    await same();

    // A turn missed: the whole game, packed once for the two who need it.
    await drop(a);
    await drop(b);
    await until(() => h.status?.players.filter((p) => p.here).length === 1, 'both away');
    h.asHost.endTurn();
    await until(() => h.resolved === 1, 'the turn without them');
    expect((await h.tax(3)).ok).toBe(true);
    expect(await Promise.all([a.again(), b.again()])).toEqual([true, true]);
    await until(
      () => [a, b].every((l) => l.notices.includes('resynced')),
      'both have the game again',
    );
    await same();
    expect(everything()).toEqual([1, 1]);
    expect(a.refreshed).toBeGreaterThan(0); // (the page is told, not only the player)
    // An order given after it was packed comes behind it, for whoever needs the game later.
    expect((await a.tax(0)).ok).toBe(true);
    b.engine.spoil();
    await drop(b);
    expect(await b.again()).toBe(true);
    await until(() => b.notices.includes('resynced'), 'Bo has the game again');
    await same();
    expect(everything()).toEqual([1, 1]);
    await turn();
    await same();
    close();
  });

  it('notices a player whose line died without a word, and welcomes them back', async () => {
    const { h, a, b, idle, same, close, turn } = await threeAtPlay('SPEEDD');
    a.link.dead = true;
    h.asHost.endTurn();
    b.asGuest.endTurn();
    // Three questions unanswered, and the time to answer the last of them.
    await h.clock.advance(3 * LIFE.ask);
    expect(h.status?.players[1]?.here).toBe(true);
    expect(h.resolved).toBe(0);
    await h.clock.advance(LIFE.ask);
    expect(h.status?.players[1]?.here).toBe(false);
    expect(h.notices).toContain('left');
    await until(() => h.resolved === 1 && b.resolved === 1, 'the turn goes on without Anna');
    expect(b.notices).not.toContain('hostLeft'); // (the host kept its line: Bo answered)

    // Anna's line was only blocked: what had piled up comes in now, and she is asked who she is.
    a.link.dead = false;
    await h.clock.advance(LIFE.ask);
    await until(() => h.status?.players[1]?.here === true, 'Anna back');
    await until(() => a.notices.includes('resynced'), 'Anna has the game');
    await same();
    expect(h.notices).toContain('back');
    await turn();

    // Silent again, but with nothing missed: she is only told that all is well.
    a.link.dead = true;
    await h.clock.advance(5 * LIFE.ask);
    expect(h.status?.players[1]?.here).toBe(false);
    a.link.dead = false;
    await h.clock.advance(LIFE.ask);
    await until(() => h.status?.players[1]?.here === true, 'Anna back again');
    await idle();
    expect(a.engine.count.restored).toBe(1);
    await same();
    close();
  });

  it('never takes a hidden page, a laptop at work or a slow line for a dead one', async () => {
    const { h, a, b, same, close } = await threeAtPlay('SPEEDE');
    // A hidden page's timers hardly run, but its messages come in. First the guests' ...
    await h.clock.advance(20 * LIFE.ask);
    expect(h.status?.players.every((p) => p.here)).toBe(true);
    expect(h.notices).toEqual(['joined', 'joined', 'started']);
    // ... then the host's: the guests ask, and are answered.
    await Promise.all([a.clock.advance(20 * LIFE.ask), b.clock.advance(20 * LIFE.ask)]);
    expect([...a.notices, ...b.notices]).toEqual(['started', 'started']);
    // A guest at work on a turn: the page answers while the game does not.
    const work = held();
    const { resolve } = a.engine;
    const engine = (a.asGuest as unknown as { o: { engine: { resolve: typeof resolve } } }).o
      .engine;
    engine.resolve = async (away) => {
      await work.on;
      return resolve(away);
    };
    for (const l of [h, a, b]) l.room.session.endTurn();
    await until(() => b.resolved === 1 && h.resolved === 1, 'the turn on the quick laptops');
    await h.clock.advance(10 * LIFE.ask);
    expect(a.resolved).toBe(0);
    expect(h.status?.players[1]?.here).toBe(true);
    work.letGo();
    await until(() => a.resolved === 1, 'the turn on the slow laptop');
    await same();

    // The host's line is busy with a whole game: the questions stand behind it.
    let sent = 0;
    h.link.out = () => ({ left: 1000, sent: (sent += 1000) });
    a.link.dead = b.link.dead = true;
    await h.clock.advance(10 * LIFE.ask);
    expect(h.status?.players.every((p) => p.here)).toBe(true);
    expect(h.notices).not.toContain('silent');
    // Once it no longer moves, they count again.
    h.link.out = () => ({ left: 1000, sent });
    await h.clock.advance(5 * LIFE.ask);
    expect(h.notices).toContain('silent');
    close();
  });

  it('looks at a line when the page is shown again, and when an order is not answered', async () => {
    const { h, a, b, idle, same, close } = await threeAtPlay('SPEEDT');
    // All is well: a question, an answer, and nothing more.
    for (const l of [h, a]) {
      l.room.session.check();
      await l.clock.advance(LIFE.answer);
    }
    expect([a.link.got['ping'], a.link.got['pong'], b.link.got['ping']]).toEqual([1, 1, 1]);
    expect([...h.notices, ...a.notices]).not.toContain('silent');

    // Anna's line died while her page was hidden: known in seconds, and the order it swallowed
    // is given up when the line is opened anew.
    a.link.dead = true;
    const order = a.tax(3);
    a.room.session.check();
    await a.clock.advance(LIFE.answer);
    expect(a.notices.filter((n) => n === 'silent')).toHaveLength(1);
    expect(await a.again()).toBe(true);
    expect(await order).toMatchObject({ ok: false, reason: 'connection lost' });
    await until(() => a.link.got['fit'] === 1, 'Anna’s game fits');
    expect((await a.tax(3)).ok).toBe(true);
    expect(h.notices).not.toContain('left'); // (she was never away)
    await same();

    // An order that nobody answers is a reason to look as well.
    a.notices.length = 0;
    a.link.dead = true;
    const lost = a.tax(0);
    await a.clock.advance(20_000);
    expect(await lost).toMatchObject({ ok: false, reason: 'the host did not answer' });
    await a.clock.advance(LIFE.answer);
    expect(a.notices).toContain('silent');
    expect(await a.again()).toBe(true);
    await same();

    // The host's page is shown again, and its line is dead.
    h.link.dead = true;
    h.room.session.check();
    await h.clock.advance(LIFE.answer);
    expect(h.notices).toContain('silent');
    expect(h.asHost.linked).toBe(false);
    await idle();
    close();
  });

  it('opens the host’s dead line anew, without taking its own ghost for another host', async () => {
    const { h, a, b, all, same, close, turn } = await threeAtPlay('SPEEDF');
    const ghost = h.link.id;
    h.link.dead = true;
    // An order given now is applied here and reaches nobody yet.
    expect((await h.tax(3)).ok).toBe(true);
    a.asGuest.endTurn();
    b.asGuest.endTurn();
    h.asHost.endTurn();
    await wait();
    expect(h.resolved).toBe(0); // (their End turn never came)
    await h.clock.advance(4 * LIFE.ask);
    expect(h.notices).toContain('silent');
    expect(h.notices).not.toContain('left'); // its own line is looked at first
    // The relay still holds the old line: nobody else may be the host, and nobody is.
    const early = h.again();
    let tried = false;
    void early.then(() => (tried = true));
    while (!tried) await h.clock.advance(1000); // (nobody answers: it gives up after a while)
    expect(await early).toBe(false);
    expect(h.room.role).toBe('host');
    // Meanwhile the guests hear nothing, and look at their own lines without losing their seats.
    await a.clock.advance(5 * LIFE.ask);
    expect(a.notices).toContain('silent');
    expect(await a.again()).toBe(true);
    // The relay notices at last.
    relay.drop(h.code, ghost);
    await until(() => b.notices.includes('hostLeft'), 'the relay lets go of the old line');
    expect(await h.again()).toBe(true);
    await until(() => all.every((l) => l.resolved === 1), 'the turn that all had ended');
    expect([a.link.got['seq'], b.link.got['fit']]).toEqual([1, 1]);
    expect(h.engine.count.packed).toBe(0);
    expect(b.notices).toContain('hostBack');
    expect(h.notices).not.toContain('left');
    await same();
    await turn();
    await same();
    close();
  });

  it('ends no turn that the others could not follow while the host’s own line is down', async () => {
    const { h, a, b, all, same, close } = await threeAtPlay('SPEEDU');
    a.asGuest.endTurn();
    b.asGuest.endTurn();
    await until(() => h.status?.players.filter((p) => p.ended).length === 2, 'the guests done');
    relay.drop(h.code, h.link.id);
    await until(() => h.notices.includes('lost'), 'the host’s line lost');
    expect((await h.tax(3)).ok).toBe(true);
    h.asHost.endTurn();
    await wait();
    expect(h.resolved).toBe(0);
    expect(await h.again()).toBe(true);
    await until(() => all.every((l) => l.resolved === 1), 'the turn everywhere');
    expect([a, b].map((l) => l.link.got['seq'])).toEqual([1, 1]);
    expect(all.map((l) => l.engine.count.packed)).toEqual([0, 0, 0]);
    await same();
    // One who has come back but does not say where he stands holds the others up only for a while.
    const stuck = held();
    b.engine.gate.standing = stuck.on;
    b.asGuest.endTurn();
    await until(() => h.status?.players[2]?.ended === true, 'Bo done');
    relay.drop(b.code, b.link.id);
    await until(() => h.status?.players[2]?.here === false, 'Bo away');
    expect(await b.again()).toBe(true);
    await until(() => h.status?.players[2]?.here === true, 'Bo back');
    for (const l of [h, a]) l.room.session.endTurn();
    await until(() => h.status?.players.every((p) => p.ended) === true, 'everyone done');
    await wait();
    expect(h.resolved).toBe(1);
    await h.clock.advance(3 * LIFE.ask);
    await until(() => h.resolved === 2 && a.resolved === 2, 'the turn without a word from Bo');
    expect(h.status?.players[2]?.here).toBe(true);
    stuck.letGo();
    await until(() => b.notices.includes('resynced'), 'Bo has the game');
    await same();
    close();
  });

  it('a host who is alone looks at the line from its other end', async () => {
    const { h, a, b, same, close } = await threeAtPlay('SPEEDV');
    // A line that works is left alone.
    for (const l of [a, b]) relay.drop(l.code, l.link.id);
    await until(() => h.status?.players.filter((p) => p.here).length === 1, 'the host alone');
    const line = h.link;
    for (const look of [() => h.clock.advance(5 * LIFE.ask), () => h.asHost.check()]) {
      expect(h.lost).toBe(false);
      await look();
      expect(h.lost).toBe(true);
      expect(h.asHost.linked).toBe(true);
      expect(await h.again()).toBe(true);
    }
    expect([h.link, h.room.role]).toEqual([line, 'host']);
    expect(await a.again()).toBe(true);
    await until(() => h.status?.players[1]?.here === true, 'Anna back');
    expect(a.notices).not.toContain('hostLeft');

    // It dies when the host is alone once more, and Anna finds the host gone.
    relay.drop(a.code, a.link.id);
    await until(() => h.status?.players[1]?.here === false, 'the host alone again');
    h.link.dead = true;
    expect(await a.again()).toBe(true);
    relay.drop(h.code, h.link.id);
    await until(() => a.notices.includes('hostLeft'), 'the relay lets go of the host');
    // (On a busy computer the host's last word may not have reached her: then others go first.)
    await a.clock.advance(SUCCESSION_MS.wait + 3 * SUCCESSION_MS.step);
    await until(() => a.notices.includes('host'), 'Anna carries the game on');
    await h.clock.advance(5 * LIFE.ask);
    expect(h.lost).toBe(true);
    expect(await h.again()).toBe(true);
    expect(h.room.role).toBe('guest');
    expect(await b.again()).toBe(true);
    await until(() => a.asHost.status().players.every((p) => p.here), 'everyone here');
    await same();
    close();
  });

  it('two laptops that both believe they are host end with one', async () => {
    const { h, a, b, all, same, close, turn } = await threeAtPlay('SPEEDG');
    // The relay loses the host's line, and the host does not learn of it.
    h.link.dead = true;
    relay.drop(h.code, h.link.id);
    await until(() => b.notices.includes('hostLeft'), 'the host gone');
    expect((await h.tax(3)).ok).toBe(true);
    await a.clock.advance(SUCCESSION_MS.wait);
    await until(() => a.notices.includes('host'), 'Anna carries the game on');
    await until(() => a.asHost.status().players[2]!.here, 'Bo with her');
    expect((await b.tax(1)).ok).toBe(true);
    // The old host finds nobody at the other end, looks at its line, and finds Anna in its place.
    await h.clock.advance(4 * LIFE.ask);
    expect(h.notices).toContain('silent');
    expect(await h.again()).toBe(true);
    expect(h.room.role).toBe('guest');
    await until(() => a.asHost.status().players[0]!.here, 'the old host in its seat');
    // What it ordered on its own is not in the game: it is sent the one the others play.
    await until(() => h.notices.includes('resynced'), 'the old host has Anna’s game');
    await same();
    expect(h.asGuest.seat).toBe(0);
    expect(h.notices.filter((n) => n === 'started')).toHaveLength(1);
    await turn();
    await same();

    // And back again, with nothing missed: no game is sent.
    const packed = all.map((l) => l.engine.count.packed);
    relay.drop(a.code, a.link.id);
    await until(() => a.notices.includes('lost'), 'Anna’s line lost');
    await h.clock.advance(SUCCESSION_MS.wait);
    await until(() => h.notices.includes('host'), 'the first host again');
    expect(await a.again()).toBe(true);
    await until(() => h.asHost.status().players.every((p) => p.here), 'everyone here');
    await same();
    expect(all.map((l) => l.engine.count.packed)).toEqual(packed);
    await turn();
    await same();
    close();
  });

  it('keeps what quicker laptops send before the host has made the game', async () => {
    const { h, a, b, same, close } = await threeAtPlay('SPEEDH', false);
    const slow = held();
    h.engine.gate.newGame = slow.on;
    const begun = h.asHost.start();
    await until(() => [a, b].every((l) => l.notices.includes('started')), 'the guests are ready');
    const orders = [a.tax(3), b.tax(1), a.tax(0, 1)];
    b.asGuest.endTurn();
    await wait();
    expect(h.notices).not.toContain('started');
    slow.letGo();
    await begun;
    expect((await Promise.all(orders)).map((r) => r.ok)).toEqual([true, true, true]);
    await same();
    expect(h.status?.players.map((p) => p.ended)).toEqual([false, false, true]);
    expect(h.engine.count.packed).toBe(0);
    a.asGuest.endTurn();
    h.asHost.endTurn();
    await until(() => [h, a, b].every((l) => l.resolved === 1), 'the next turn');
    await same();
    close();
  });

  it('takes everyone back to the lobby when the host cannot make the game', async () => {
    const { h, a, b, idle, same, close, turn } = await threeAtPlay('SPEEDJ', false);
    h.engine.gate.newGame = Promise.reject(new Error('no room'));
    await expect(h.asHost.start()).rejects.toThrow('no room');
    await until(() => [a, b].every((l) => l.notices.includes('cancelled')), 'the guests are told');
    await idle();
    expect([a.asGuest.playing, b.asGuest.playing]).toEqual([false, false]);
    expect((await a.asGuest.submit({ type: 'EndTurn', playerId: 'p2' })).ok).toBe(false);
    expect(h.asHost.started).toBe(false);
    expect(h.asHost.seats.map((s) => s.realm)).toEqual(REALMS);
    // Once more, and this time it works.
    h.engine.gate.newGame = undefined;
    await h.asHost.start();
    await until(() => [a, b].every((l) => l.asGuest.playing), 'the game everywhere');
    await same();
    await turn();
    await same();
    close();
  });

  it.each(EVENINGS)('stays in step through an evening of failing lines (%i)', async (seed) => {
    const { all, idle, same, close } = await threeAtPlay(`EVEN${eveningCode(seed)}`);
    const wrong = vi.spyOn(console, 'error');
    let x = seed;
    const pick = (n: number) => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return (x >>> 8) % n;
    };
    const orders: Promise<CmdResult>[] = [];
    const log: string[] = [];
    /** Tries a lost line again, as the app does; the relay has noticed the end of the old one. */
    const mend = async (l: Laptop) => {
      if (l.link.dead) relay.drop(l.code, l.link.id);
      let done = false;
      const tried = l.again().finally(() => (done = true));
      while (!done) await l.clock.advance(1000);
      return tried;
    };
    for (let step = 0; step < 50; step++) {
      const l = all[pick(3)]!;
      const what = pick(9);
      log.push(`${step}: ${l.name} ${what}`);
      if (what < 3) orders.push(l.tax(pick(4) as 0 | 1 | 2 | 3, pick(4)));
      else if (what === 3) relay.drop(l.code, l.link.id);
      else if (what === 4) l.link.dead = true;
      else if (what === 5 && l.lost) await mend(l);
      else if (what === 6) for (const p of all) p.room.session.endTurn();
      else if (what === 7) for (const p of all) await p.clock.advance(pick(4) * LIFE.ask);
      if (pick(2)) await idle();
    }
    // The network works again. Everyone finds back to one game, with one host.
    const settled = () => {
      const hosts = all.filter((l) => l.room.role === 'host');
      return (
        hosts.length === 1 &&
        !all.some((l) => l.lost || l.link.dead) &&
        hosts[0]!.asHost.status().players.every((p) => p.here)
      );
    };
    for (let i = 0; i < 40 && !settled(); i++) {
      for (const l of all) if (l.lost) await mend(l);
      for (const l of all) await l.clock.advance(LIFE.ask);
      await idle();
    }
    for (const l of all) log.push(`${l.name}: ${l.room.role}, ${l.notices.join(' ')}`);
    expect(settled(), log.join('\n')).toBe(true);
    await same();
    for (const l of all) await l.clock.advance(20_000);
    expect(await Promise.all(orders)).toHaveLength(orders.length); // (every one is answered)
    // And the game goes on.
    const before = all.map((l) => l.engine.state().meta.turn);
    for (const l of all) l.room.session.endTurn();
    await until(
      () => all.every((l, i) => l.engine.state().meta.turn === before[i]! + 1),
      'the next turn',
    );
    await same();
    expect(wrong.mock.calls).toEqual([]);
    wrong.mockRestore();
    close();
  });

  it('plays no turns by itself when only watchers are left', async () => {
    const { h, a, b, all, idle, same, close, turn } = await threeAtPlay('SPEEDW');
    // The realms of the host and of Anna have fallen; only Bo still plays, and his line dies.
    for (const l of all) for (const seat of [0, 1]) l.engine.fall(seat);
    await turn();
    b.link.dead = true;
    await h.clock.advance(5 * LIFE.ask);
    expect(h.status?.players.map((p) => p.here)).toEqual([true, true, false]);
    await wait(500);
    await idle();
    expect([h.resolved, a.resolved]).toEqual([1, 1]);
    // The host leaves as well: nor does Anna's laptop, which takes over, play on alone.
    h.room.session.close();
    await until(() => a.notices.includes('hostLeft'), 'the host gone');
    await a.clock.advance(SUCCESSION_MS.wait);
    await until(() => a.notices.includes('host'), 'Anna carries the game on');
    await wait(500);
    expect(a.resolved).toBe(1);
    // Bo is back in the very turn he left, and it ends when he ends it.
    relay.drop(b.code, b.link.id);
    b.link.dead = false;
    expect(await b.again()).toBe(true);
    await until(() => a.asHost.status().players[2]!.here, 'Bo back');
    await until(() => b.link.got['fit'] === 1, 'Bo’s game fits');
    b.asGuest.endTurn();
    await until(() => a.resolved === 2 && b.resolved === 2, 'the next turn');
    await wait(300);
    expect(a.resolved).toBe(2);
    all.shift();
    await same();
    close();
  });

  it('counts an End turn only in the game it was given in', async () => {
    const { h, a, b, all, idle, same, close } = await threeAtPlay('SPEEDX');
    // Anna's line is lost; Bo gives an order she does not hear of, and ends his turn.
    relay.drop(a.code, a.link.id);
    await until(() => h.status?.players[1]?.here === false, 'Anna away');
    expect((await b.tax(3)).ok).toBe(true);
    b.asGuest.endTurn();
    await until(() => h.status?.players[2]?.ended === true, 'Bo done');
    // The host goes for good. Bo's laptop cannot take over: Anna's does, without his order.
    b.shy = true;
    h.link.dead = true;
    expect(await a.again()).toBe(true);
    await wait();
    relay.drop(h.code, h.link.id);
    await until(() => a.notices.includes('hostLeft'), 'the host gone');
    await a.clock.advance(SUCCESSION_MS.wait + 3 * SUCCESSION_MS.step);
    await until(() => a.notices.includes('host'), 'Anna carries the game on');
    await until(() => b.notices.includes('resynced'), 'Bo has Anna’s game');
    all.shift()!.room.session.close();
    await same();
    // He has not ended this one: it waits for him.
    a.asHost.endTurn();
    await wait(300);
    await idle();
    expect(a.asHost.status().players[2]).toMatchObject({ here: true, ended: false });
    expect(a.resolved).toBe(0);
    expect((await b.tax(1)).ok).toBe(true);
    b.asGuest.endTurn();
    await until(() => a.resolved === 1 && b.resolved === 1, 'the next turn');
    await same();

    // When it is the same game, the word that he had ended the turn is said again.
    b.asGuest.endTurn();
    await until(() => a.asHost.status().players[2]!.ended, 'Bo done');
    const stuck = held();
    b.engine.gate.standing = stuck.on;
    relay.drop(b.code, b.link.id);
    await until(() => b.notices.includes('lost'), 'Bo’s line lost');
    (a.asHost.seats[2] as { endedTurn: number }).endedTurn = -1; // (it never got through)
    expect(await b.again()).toBe(true);
    await wait();
    // (Not before it is known that it is the same.)
    expect(a.asHost.status().players[2]!.ended).toBe(false);
    stuck.letGo();
    await until(() => a.asHost.status().players[2]!.ended, 'Bo done again');
    a.asHost.endTurn();
    await until(() => a.resolved === 2 && b.resolved === 2, 'the turn after that');
    await same();
    close();
  });

  it('answers an order given while a laptop still works out where it stands', async () => {
    const { h, a, b, same, close } = await threeAtPlay('SPEEDY');
    relay.drop(a.code, a.link.id);
    await until(() => h.status?.players[1]?.here === false, 'Anna away');
    expect((await b.tax(0)).ok).toBe(true);
    const slow = held();
    a.engine.gate.standing = slow.on;
    expect(await a.again()).toBe(true);
    const order = a.tax(3);
    await wait();
    slow.letGo();
    // (It was carried out, but came back among those she had missed: after 20 seconds she was
    // told that the host had not answered.)
    expect(await Promise.race([order, wait(30_000)])).toEqual({ ok: true });
    await same();
    close();
  });

  it('a host with an older game goes on with the one the others have played', async () => {
    const { h, a, b, all, idle, same, close, turn } = await threeAtPlay('SPEEDZ');
    await turn();
    // The host is away; Anna takes over, and two turns are played.
    h.link.dead = true;
    relay.drop(h.code, h.link.id);
    await until(() => a.notices.includes('hostLeft'), 'the host gone');
    await a.clock.advance(SUCCESSION_MS.wait);
    await until(() => a.notices.includes('host'), 'Anna carries the game on');
    await until(() => a.asHost.status().players[2]!.here, 'Bo with her');
    await turn([a, b]);
    await turn([a, b]);
    expect((await b.tax(3)).ok).toBe(true);
    b.asGuest.endTurn();
    await until(() => a.asHost.status().players[2]!.ended, 'Bo done');
    await idle();
    const newest = b.engine.now();
    // Her line dies, the relay lets go of it, and the first host is back at that very moment.
    a.link.dead = true;
    relay.drop(a.code, a.link.id);
    await h.clock.advance(4 * LIFE.ask);
    expect(await h.again()).toBe(true);
    expect(h.room.role).toBe('host');
    await until(() => h.notices.includes('caughtUp'), 'the first host has Bo’s game');
    await until(() => h.status?.players[2]?.ended === true, 'and knows that he had ended the turn');
    await idle();
    expect([h.engine.now(), b.engine.now()]).toEqual([newest, newest]);
    expect(b.engine.count.restored).toBe(0); // (he was not set back)
    // Anna comes back as a player: nothing is missing.
    await a.clock.advance(4 * LIFE.ask);
    expect(await a.again()).toBe(true);
    expect(a.room.role).toBe('guest');
    await until(() => h.asHost.status().players.every((p) => p.here), 'everyone here');
    await same();
    expect(a.engine.now()).toBe(newest);
    expect(a.engine.count.restored).toBe(0);
    const at = (l: Laptop) => l.engine.state().meta.turn;
    const five = at(b) + 1;
    for (const l of [h, a]) l.room.session.endTurn();
    await until(() => all.every((l) => at(l) === five), 'the next turn');
    await same();

    // The other way round: only the one who comes back as a player has the last turn.
    // (The relay forgets a game that nobody is connected to: somebody else is.)
    lines.push(await connect(url, h.code, 'guest'));
    relay.drop(a.code, a.link.id);
    relay.drop(b.code, b.link.id);
    await until(() => h.status?.players.filter((p) => p.here).length === 1, 'the host alone');
    h.asHost.endTurn();
    await until(() => at(h) === five + 1, 'a turn without the others');
    await idle();
    const last = h.engine.now();
    h.link.dead = true;
    expect(await a.again()).toBe(true);
    await wait();
    relay.drop(h.code, h.link.id);
    await until(() => a.asGuest.hostAway, 'the host gone');
    await a.clock.advance(SUCCESSION_MS.wait + 3 * SUCCESSION_MS.step);
    await until(() => a.room.role === 'host', 'Anna carries the game on');
    expect(at(a)).toBe(five);
    expect(await h.again()).toBe(true);
    expect(h.room.role).toBe('guest');
    await until(() => a.notices.includes('caughtUp'), 'Anna has the last turn as well');
    expect(await b.again()).toBe(true);
    await until(() => a.asHost.status().players.every((p) => p.here), 'everyone here');
    await same();
    expect(all.map((l) => l.engine.now())).toEqual([last, last, last]);
    close();
  });

  it('does not mix up games that have gone different ways', async () => {
    const { h, a, b, all, idle, same, close, turn } = await threeAtPlay('SPEED2');
    // The host is alone for two turns; its line is lost, and Anna and Bo go on from the first.
    // (The relay forgets a game that nobody is connected to: somebody else is.)
    lines.push(await connect(url, h.code, 'guest'));
    for (const l of [a, b]) relay.drop(l.code, l.link.id);
    await until(() => h.status?.players.filter((p) => p.here).length === 1, 'the host alone');
    for (const n of [1, 2]) {
      h.asHost.endTurn();
      await until(() => h.resolved === n, 'a turn without the others');
    }
    h.link.dead = true;
    for (const l of [a, b]) expect(await l.again()).toBe(true);
    await wait();
    relay.drop(h.code, h.link.id);
    await until(() => a.asGuest.hostAway, 'the host gone');
    await a.clock.advance(SUCCESSION_MS.wait + 3 * SUCCESSION_MS.step);
    await until(() => a.notices.includes('host'), 'Anna carries the game on');
    await until(() => a.asHost.status().players[2]!.here, 'Bo with her');
    expect((await b.tax(3)).ok).toBe(true);
    await turn([a, b]);
    await idle();
    const theirs = a.engine.now();
    // The first host comes back with a later turn, but of another game: theirs goes on.
    expect(h.engine.state().meta.turn).toBeGreaterThan(a.engine.state().meta.turn);
    expect(await h.again()).toBe(true);
    await until(() => h.notices.includes('resynced'), 'the first host has their game');
    await same();
    expect(all.map((l) => l.engine.now())).toEqual([theirs, theirs, theirs]);
    expect(a.notices).not.toContain('caughtUp');
    await turn();
    await same();
    close();
  });

  it('lets who may have missed something take over last', async () => {
    const { h, a, b, same, close } = await threeAtPlay('SPEED3');
    // Anna's line is opened anew and Bo gives an order, while the host's own line dies.
    relay.drop(a.code, a.link.id);
    await until(() => h.status?.players[1]?.here === false, 'Anna away');
    expect((await b.tax(3)).ok).toBe(true);
    h.link.dead = true;
    expect(await a.again()).toBe(true);
    await wait();
    relay.drop(h.code, h.link.id);
    await until(() => [a, b].every((l) => l.notices.includes('hostLeft')), 'the host gone');
    await a.clock.advance(SUCCESSION_MS.wait + SUCCESSION_MS.step);
    expect(a.room.role).toBe('guest');
    await b.clock.advance(SUCCESSION_MS.wait + SUCCESSION_MS.step);
    await until(() => b.notices.includes('host'), 'Bo carries the game on');
    await until(() => b.asHost.status().players[1]!.here, 'Anna with him');
    await until(() => a.link.got['seq'] === 1, 'Anna has the order she had missed');
    h.room.session.close();
    await Promise.all([a.asGuest.idle(), b.asHost.idle()]);
    expect(a.engine.now()).toBe(b.engine.now());
    void same;
    close();
  });

  it('keeps the seat and the realm of a player who is silent in the lobby', async () => {
    const { h, a, b, all, same, close, turn } = await threeAtPlay('SPEED4', false);
    a.link.dead = true;
    await h.clock.advance(5 * LIFE.ask);
    expect(h.asHost.seats.map((s) => [s.realm, s.conn !== null])).toEqual([
      [REALMS[0], true],
      [REALMS[1], false],
      [REALMS[2], true],
    ]);
    b.asGuest.pick(REALMS[1]!);
    await until(() => b.notices.includes('refused'), 'the realm is still Anna’s');
    // She was only looking at something else, and has it again; no second seat.
    a.link.dead = false;
    await h.clock.advance(LIFE.ask);
    await until(() => h.asHost.seats[1]?.conn !== null, 'Anna back');
    expect(h.asHost.seats.map((s) => s.name)).toEqual(['Host', 'Anna', 'Bo']);
    // Silent once more: the host begins without waiting, and she finds the game when she is back.
    a.link.dead = true;
    await h.clock.advance(5 * LIFE.ask);
    await h.asHost.start();
    await until(() => b.notices.includes('started'), 'the game at Bo’s');
    expect(h.status?.players.map((p) => p.here)).toEqual([true, false, true]);
    a.link.dead = false;
    await h.clock.advance(LIFE.ask);
    await until(() => a.notices.includes('started'), 'the game at Anna’s');
    await same();
    expect(all.map((l) => l.realm)).toEqual(REALMS);
    await turn();
    await same();
    close();
  });

  it('gives a silent player’s seat away once the relay says that the line has closed', async () => {
    const { h, a, b, close } = await threeAtPlay('SPEED5', false);
    a.link.dead = true;
    await h.clock.advance(5 * LIFE.ask);
    expect(h.asHost.seats).toHaveLength(3);
    relay.drop(a.code, a.link.id);
    await until(() => h.asHost.seats.length === 2, 'the seat is free');
    expect(h.asHost.seats.map((s) => s.name)).toEqual(['Host', 'Bo']);
    await until(() => b.asGuest.seat === 1, 'Bo knows his new place');
    close();
  });

  it('asks a player taken for gone only once who they are', async () => {
    const { h, a, same, close } = await threeAtPlay('SPEED6');
    a.link.dead = true;
    await h.clock.advance(5 * LIFE.ask);
    expect(h.status?.players[1]?.here).toBe(false);
    a.link.dead = false;
    // What had piled up on her line comes in all at once.
    for (let i = 0; i < 6; i++) a.link.send({ k: 'pong' });
    await until(() => h.status?.players[1]?.here === true, 'Anna back');
    await until(() => (a.link.got['fit'] ?? 0) > 0, 'her game fits');
    await wait();
    expect(a.link.got['who']).toBe(1);
    expect(a.link.got['fit']).toBe(1);
    await same();
    close();
  });

  it('lets the laptop of the last player begin the turn at once', async () => {
    const { h, a, b, idle, same, close } = await threeAtPlay('SPEEDK');
    const prepared = () => [h, a, b].map((l) => l.engine.prepared);
    b.asGuest.endTurn();
    await idle();
    expect(prepared()).toEqual([[], [], []]);
    relay.drop(h.code, b.link.id);
    await until(() => a.status?.players[2]?.here === false, 'Bo away');
    h.asHost.endTurn();
    await until(() => a.status?.players[0]?.ended === true, 'only Anna still plays');
    a.asGuest.endTurn();
    // Bo's realm is led by the computer in this turn: the turn that will be worked out.
    await until(() => a.resolved === 1 && h.resolved === 1, 'the next turn');
    expect(prepared()).toEqual([[], [[REALMS[2]]], []]);
    expect(await b.again()).toBe(true);
    await same();
    close();
  });
});
