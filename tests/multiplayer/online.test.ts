/**
 * Multiplayer online (19 December 2026), headless: three laptops (a host and two guests) play
 * through the stand-in relay over real WebSockets, each with its own copy of the game.
 * - every laptop's game stays identical after every turn (20 turns);
 * - a realm can have only one player; nobody can give orders for another player's realm;
 * - the turn time limit ends the turn of a player who is still thinking;
 * - a player who drops is played by the computer, then rejoins and gets the same game;
 * - a saved game is continued later under a new code, each player claiming their old seat.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import {
  applyCommands,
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
import { connect, newSecret, type Link } from '../../packages/app/src/net/link.ts';
import {
  GuestSession,
  HostSession,
  type Clock,
  type Engine,
  type LobbyOptions,
  type StartConfig,
  type TurnStatus,
} from '../../packages/app/src/net/session.ts';

const { world, data } = loadWorld('regional_slice');
const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
const settings = aiSettingsFrom(data.balance);
const military = militarySettingsFrom(data.balance);
const court = courtSettingsFrom(data.balance);
const diplomacy = diplomacySettingsFrom(data.balance);

type CmdResult = { ok: true } | { ok: false; reason: string };
type Resolved = { turn: number; aiWork: Record<string, number> };

/** One laptop's game: the same steps the worker takes, on the rules directly. */
function laptop(): Engine<CmdResult, Resolved> & { state(): GameState } {
  let start: GameState | null = null;
  let current: GameState | null = null;
  let pending: Command[] = [];
  const game = () => {
    if (!current) throw new Error('no game');
    return current;
  };
  return {
    state: game,
    async newGame(cfg: StartConfig) {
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
    },
    async command(cmd, playerId) {
      const problem = ownershipProblem(game(), playerId, cmd);
      if (problem) return { ok: false, reason: problem };
      const r = applyCommands(world, game(), [cmd]);
      const rej = r.events.find((e) => e.type === 'CommandRejected');
      if (rej && rej.type === 'CommandRejected') return { ok: false, reason: rej.reason };
      current = r.state;
      pending.push(cmd);
      return { ok: true };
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
      return { turn: r.state.meta.turn, aiWork: r.aiWork };
    },
    async snapshot() {
      return new TextEncoder().encode(JSON.stringify({ start, pending }));
    },
    async restore(bytes) {
      const raw = JSON.parse(new TextDecoder().decode(bytes)) as {
        start: GameState;
        pending: unknown;
      };
      const orders = parseCommands(raw.pending);
      if (!orders) return { ok: false, reason: 'bad orders' };
      start = raw.start;
      current = applyCommands(world, start, orders).state;
      pending = orders;
      return { ok: true };
    },
    async setSeat() {},
    async hash() {
      return hashState(game());
    },
    async players() {
      return game().players;
    },
    async turn() {
      return game().meta.turn;
    },
  };
}

/** The host's turn clock, moved on by hand. */
function manualClock(): Clock & { fire(): void } {
  let t = 0;
  let next: (() => void) | null = null;
  return {
    now: () => t,
    later(fn, ms) {
      next = fn;
      return ms;
    },
    cancel() {
      next = null;
    },
    fire() {
      t += 1_000_000;
      const f = next;
      next = null;
      f?.();
    },
  };
}

const realClock: Clock = {
  now: () => Date.now(),
  later: (fn, ms) => setTimeout(fn, ms),
  cancel: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
};

async function until(test: () => boolean, what: string, ms = 30_000): Promise<void> {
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
  status: TurnStatus | null;
  notices: string[];
}

function player(): Player {
  return { engine: laptop(), resolved: 0, status: null, notices: [] };
}

function hooksFor(p: Player) {
  return {
    resolved: () => void p.resolved++,
    status: (s: TurnStatus) => void (p.status = s),
    notice: (n: { kind: string }) => void p.notices.push(n.kind),
  };
}

/** A tax order for one of the realm's own towns. */
function taxOrder(s: GameState, realm: string, turn: number): Command {
  const town = settlementsOf(s.settlements, realm)[0]!;
  return { type: 'SetTaxRate', factionId: realm, settlementId: town, rate: turn % 2 ? 3 : 1 };
}

describe('multiplayer online, three laptops', { timeout: 300_000 }, () => {
  it('plays 20 turns in step, with a time limit, a dropped player and a continued save', async () => {
    const code = 'MPTEST';
    const key = newSecret();
    const H = player();
    const A = player();
    const B = player();
    const clock = manualClock();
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
        hooks: { ...hooksFor(p), started: () => void p.notices.push('started') },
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
      const hashes = await Promise.all(laptops.map((p) => p.engine.hash()));
      expect(new Set(hashes).size).toBe(1);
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
        clock.fire(); // B's time runs out: the turn ends with B's orders so far.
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
    const savedHash = await H.engine.hash();
    host.close();
    a.close();
    b.close();
    const H2 = player();
    const A2 = player();
    const B2 = player();
    await H2.engine.restore(saved, 0);
    expect(await H2.engine.hash()).toBe(savedHash);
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
          started: () => void p.notices.push('started'),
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
              await h.resume();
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
    expect(await B.engine.hash()).toBe(await A.engine.hash());

    // The old host comes back as a player, to their own seat, and is sent the game.
    const H2 = player();
    const back = new GuestSession<CmdResult, Resolved>({
      link: await connect(url, code, 'guest'),
      engine: H2.engine,
      hooks: { ...hooksFor(H2), started: () => void H2.notices.push('started') },
      version: VERSION,
      name: 'Host',
      token: tokens.H,
      clock: realClock,
    });
    await until(() => nh.status().players[0]!.here, 'the old host back in seat 0');
    await until(() => H2.notices.includes('started'), 'the old host has the game');
    await Promise.all([nh.idle(), back.idle()]);
    expect(await H2.engine.hash()).toBe(await A.engine.hash());
    expect(back.seat).toBe(0);
    nh.close();
    b.close();
    back.close();
  });
});
