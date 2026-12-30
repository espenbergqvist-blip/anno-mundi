/**
 * Speed pass 5 (December 2026): what the two sessions say on their line, each alone with a line and a
 * game that the test moves by hand. (Whole games over the stand-in relay are in `online.test.ts`.)
 */
import { describe, expect, it } from 'vitest';
import type { Link, RelayEvent } from '../../packages/app/src/net/link.ts';
import {
  GuestSession,
  HostSession,
  LIFE,
  type Engine,
  type LobbyState,
  type TurnStatus,
} from '../../packages/app/src/net/session.ts';
import { handClock } from './clock.ts';

type Said = { k: string } & Record<string, unknown>;

/** A line whose other end is the test. */
function line() {
  const said: Said[] = [];
  const link: Link = {
    send: (m) => void said.push(m as Said),
    close: () => {},
    onEvent: () => {},
    onClose: () => {},
  };
  return {
    link,
    said,
    kinds: () => said.map((m) => m.k),
    /** The host says this. */
    data: (data: unknown) => link.onEvent({ t: 'data', data }),
    /** The guest on line `from` says this. */
    from: (from: string, data: unknown) => link.onEvent({ t: 'from', from, data }),
    relay: (e: RelayEvent) => link.onEvent(e),
  };
}

const players = [
  { id: 'p1', factionId: 'byzantium' },
  { id: 'p2', factionId: 'fatimids' },
  { id: 'p3', factionId: 'bulgaria' },
];
/** A game that has a turn and nothing else. */
function game(turn = 7) {
  const g = {
    turn,
    slow: Promise.resolve() as Promise<unknown>,
    /** Working a turn out takes until then. */
    busy: Promise.resolve() as Promise<unknown>,
    fallen: [] as number[],
    /** Whether other players' orders can be carried out here. */
    fits: true,
  };
  const table = () => ({
    turn: g.turn,
    orders: 0,
    players: players.map((p, i) => (g.fallen.includes(i) ? { ...p, factionId: null } : p)),
  });
  const engine: Engine<{ ok: true }, null> = {
    newGame: async () => {},
    command: async () => ({ ok: true }),
    async follow() {
      await g.slow;
      return g.fits ? { ok: true, now: false } : { ok: false, reason: 'does not fit' };
    },
    async resolve() {
      await g.busy;
      return { ...table(), turn: ++g.turn, result: null };
    },
    prepare: async () => {},
    snapshot: async () => new Uint8Array(150_000),
    async restore() {
      await g.slow;
      return { ok: true };
    },
    setSeat: async () => {},
    table: async () => table(),
    hash: async () => `h${g.turn}`,
    standing: async () => ({ turn: g.turn, start: `h${g.turn}`, orders: 0, given: '' }),
    missing: async () => null,
  };
  return Object.assign(g, { engine });
}
const tick = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
const options = {
  difficulty: 'normal',
  campaign: 'long',
  pacing: 2,
  seed: 1,
  historicalMaps: false,
  turnLimitSec: 120,
} as const;
const lobby = (started: boolean, you: number | null = 1): LobbyState => ({
  options,
  seats: players.map((p, i) => ({
    name: `N${i}`,
    realm: p.factionId,
    here: true,
    host: i === 0,
  })),
  resumed: true,
  you,
  started,
});

/** `wasHost`: this laptop was the host until another player took over, and has the game already. */
function guest(wasHost = false) {
  const l = line();
  const g = game();
  const clock = handClock();
  const notices: string[] = [];
  const status: TurnStatus[] = [];
  const session = new GuestSession({
    link: l.link,
    engine: g.engine,
    hooks: { notice: (n) => void notices.push(n.kind), status: (s) => void status.push(s) },
    version: 'v',
    name: 'Anna',
    token: 'a'.repeat(24),
    clock,
    ...(wasHost ? { playing: { seat: 1, after: Promise.resolve() } } : {}),
  });
  return { ...l, g, clock, notices, status, session };
}
const snap = (i: number, of: number) => ({ k: 'snap', seat: 1, i, of, part: '' });

describe('a guest', () => {
  it('waits patiently for the whole game once the game has begun', async () => {
    // In the lobby a silent line is soon opened anew.
    const a = guest();
    a.data({ k: 'lobby', lobby: lobby(false) });
    await a.clock.advance(5 * LIFE.ask);
    expect(a.notices).toContain('silent');
    // The host has begun, and sends the others the game first: a new line would only make it
    // send one more. (The player looking at the page is no reason either.)
    const b = guest();
    b.data({ k: 'lobby', lobby: lobby(true) });
    b.session.check();
    await b.clock.advance(2 * LIFE.answer);
    expect(b.notices).toEqual([]);
    b.data({ k: 'pong' });
    await b.clock.advance(LIFE.patient * LIFE.ask);
    expect(b.notices).toEqual([]);
    await b.clock.advance(2 * LIFE.ask);
    expect(b.notices).toContain('silent');
    // Who has the game does not wait so long.
    const c = guest();
    c.data({ k: 'lobby', lobby: lobby(true) });
    c.data(snap(0, 1));
    await tick();
    expect(c.session.playing).toBe(true);
    await c.clock.advance(6 * LIFE.ask);
    expect(c.notices).toContain('silent');
    for (const x of [a, b, c]) x.session.close();
  });

  it('looks at a new line even if a whole game was cut short on the old one', async () => {
    const a = guest();
    a.data(snap(0, 2));
    a.session.check();
    expect(a.kinds()).not.toContain('ping'); // (its parts tell that the line works)
    const next = line();
    a.session.relink(next.link);
    a.session.check();
    expect(next.kinds()).toContain('ping');
    a.session.close();
  });

  it('takes the time that the host’s word had to wait here off the clock', async () => {
    const a = guest();
    let letGo = () => {};
    a.g.slow = new Promise<void>((done) => (letGo = done));
    a.data(snap(0, 1));
    const st = { turn: 7, players: [], msLeft: 60_000 };
    a.data({ k: 'status', status: st });
    a.data({ k: 'status', status: { ...st, msLeft: null } });
    await a.clock.advance(5000);
    letGo();
    await a.clock.advance(0);
    expect(a.status.map((s) => s.msLeft)).toEqual([55_000, null]);
    a.session.close();
  });

  it('gives its game only when it goes on from the host’s, and is still this table’s', async () => {
    const a = guest();
    const past = [5, 6].map((turn) => [turn, `h${turn}`]);
    a.data({ ...snap(0, 1), past });
    await tick();
    const ask = async (turn: number, start: string) => {
      a.said.length = 0;
      a.data({ k: 'give', turn, start });
      await tick();
      return a.said.filter((m) => m.k === 'snap').map((m) => m['of']);
    };
    expect(await ask(6, 'h6')).toEqual([2, 2]);
    expect(a.said.find((m) => m.k === 'snap')?.['past']).toEqual([...past, [7, 'h7']]);
    expect(await ask(6, 'another')).toEqual([0]);
    expect(await ask(3, 'h3')).toEqual([0]);
    // (The player has opened a game of their own meanwhile.)
    a.g.turn = 400;
    expect(await ask(6, 'h6')).toEqual([0]);
    a.session.close();
  });

  it('says that it has ended the turn after the orders given before, however busy it is', async () => {
    const a = guest();
    a.data(snap(0, 1));
    await tick();
    // Another player's order is still being carried out here.
    let letGo = () => {};
    a.g.slow = new Promise<void>((done) => (letGo = done));
    const cmd = { type: 'SetTaxRate', factionId: 'fatimids', settlementId: 'x', rate: 1 } as const;
    a.data({ k: 'seq', turn: 7, i: 1, player: 'p3', n: 0, cmd: { ...cmd, factionId: 'bulgaria' } });
    a.said.length = 0;
    void a.session.submit(cmd);
    a.session.endTurn();
    letGo();
    await tick();
    // (The other way round the host might work the turn out before it hears of the order.)
    expect(a.kinds()).toEqual(['cmd', 'end']);
    // An End turn that was still waiting when the host sent another game is not one of that game.
    a.g.slow = new Promise<void>((done) => (letGo = done));
    a.said.length = 0;
    a.data(snap(0, 1));
    a.session.endTurn();
    letGo();
    await tick();
    expect(a.kinds()).not.toContain('end');
    a.session.close();
  });

  it('says that it has ended the turn only once the host knows its game', async () => {
    // A host who comes back as a player brings a game along, perhaps not the one the others play.
    const a = guest(true);
    await tick();
    expect(a.session.playing).toBe(true);
    a.session.endTurn();
    await tick();
    expect(a.kinds()).toEqual(['hello', 'at']);
    a.data({ k: 'fit' });
    await tick();
    expect(a.said.at(-1)).toEqual({ k: 'end', turn: 7 });
    // The line is opened anew while the next turn is still being worked out here.
    let letGo = () => {};
    a.g.busy = new Promise<void>((done) => (letGo = done));
    a.data({ k: 'resolve', turn: 7, orders: 0, away: [] });
    await tick();
    const next = line();
    a.session.relink(next.link);
    letGo();
    await tick();
    a.session.endTurn();
    await tick();
    expect(next.kinds()).toContain('at');
    expect(next.kinds()).not.toContain('end');
    next.data({ k: 'fit' });
    await tick();
    expect(next.said.at(-1)).toEqual({ k: 'end', turn: 8 });
    a.session.close();
  });

  it('can end the turn also while the host has to send it the game again and again', async () => {
    const a = guest();
    a.data(snap(0, 1));
    await tick();
    a.g.fits = false;
    const cmd = { type: 'SetTaxRate', factionId: 'bulgaria', settlementId: 'x', rate: 1 } as const;
    a.data({ k: 'seq', turn: 7, i: 1, player: 'p3', n: 0, cmd });
    await tick();
    expect(a.said.at(-1)).toMatchObject({ k: 'at', turn: -1 });
    a.session.endTurn();
    await tick();
    // (Otherwise all would wait for this player for good; with the next turn it is set right.)
    expect(a.said.at(-1)).toEqual({ k: 'end', turn: 7 });
    a.session.close();
  });

  it('says whether its line works after all', async () => {
    const a = guest();
    const yes = a.session.answered();
    a.data({ k: 'pong' });
    await a.clock.advance(LIFE.answer);
    expect(await yes).toBe(true);
    let no: boolean | null = null;
    void a.session.answered().then((x) => (no = x));
    await a.clock.advance(LIFE.answer);
    expect(no).toBe(null); // (the host may only be slow: it is asked once more)
    await a.clock.advance(LIFE.answer);
    expect(no).toBe(false);
    a.link.onClose(null);
    expect(await a.session.answered()).toBe(false);
    a.session.close();
  });
});

describe('a host', () => {
  function host(takeover = true) {
    const l = line();
    const g = game();
    const clock = handClock();
    const notices: string[] = [];
    const session = new HostSession({
      link: l.link,
      engine: g.engine,
      hooks: { notice: (n) => void notices.push(n.kind) },
      version: 'v',
      clock,
      hostName: 'Host',
      options,
      realmOk: () => true,
      ...(takeover
        ? {
            takeover: {
              key: 'k',
              mySeat: 0,
              seats: players.map((p, i) => ({ name: `N${i}`, realm: p.factionId, token: `t${i}` })),
            },
          }
        : { resumed: players }),
    });
    const hello = (from: string, seat: number) =>
      l.from(from, { k: 'hello', name: `N${seat}`, token: `t${seat}`, version: 'v' });
    const at = (from: string, turn: number) =>
      l.from(from, { k: 'at', turn, start: `h${turn}`, orders: 0, given: '' });
    return { ...l, g, clock, notices, session, hello, at };
  }

  it('gives a player who comes back to watchers only the time of a whole turn', async () => {
    const h = host();
    h.g.fallen = [0, 2];
    await h.session.resume();
    // The time runs out, but nobody is here who still plays.
    const limit = options.turnLimitSec * 1000;
    await h.clock.advance(1.5 * limit);
    h.hello('g2', 2);
    h.at('g2', 7);
    await tick();
    expect(h.g.turn).toBe(7);
    h.hello('g1', 1);
    h.at('g1', 7);
    await tick();
    expect(h.g.turn).toBe(7);
    expect(h.session.status().msLeft).toBe(limit);
    // Then it ends in good time, as ever.
    for (let ms = 0; ms < limit; ms += LIFE.ask) {
      expect(h.g.turn).toBe(7);
      for (const g of ['g1', 'g2']) h.from(g, { k: 'pong' });
      await h.clock.advance(LIFE.ask);
    }
    await tick();
    expect(h.g.turn).toBe(8);
    h.session.close();
  });

  it('does not end a turn on somebody who is back before it is worked out', async () => {
    const h = host();
    await h.session.resume();
    h.hello('g1', 1);
    h.at('g1', 7);
    await tick();
    // An order is still being carried out when the last of those who are here is done.
    let letGo = () => {};
    h.g.slow = new Promise<void>((done) => (letGo = done));
    const cmd = { type: 'SetTaxRate', factionId: 'fatimids', settlementId: 'x', rate: 1 };
    h.from('g1', { k: 'cmd', n: 1, turn: 7, cmd });
    h.session.endTurn();
    h.from('g1', { k: 'end', turn: 7 });
    h.hello('g2', 2);
    h.at('g2', 7);
    letGo();
    await tick();
    expect(h.g.turn).toBe(7);
    expect(h.kinds()).not.toContain('resolve');
    h.from('g2', { k: 'end', turn: 7 });
    await tick();
    expect(h.g.turn).toBe(8);
    h.session.close();
  });

  it('says that a continued game has begun before it sends it', async () => {
    const h = host(false);
    h.session.claim(0);
    h.hello('g1', 1);
    h.from('g1', { k: 'claim', seat: 1 });
    h.said.length = 0;
    await h.session.start();
    const told = h.said.findIndex((m) => (m['lobby'] as LobbyState | undefined)?.started);
    expect(told).toBeGreaterThanOrEqual(0);
    expect(told).toBeLessThan(h.kinds().indexOf('snap'));
    h.session.close();
  });

  it('goes on with its own game when the newer one never comes', async () => {
    const h = host();
    await h.session.resume();
    h.hello('g1', 1);
    h.at('g1', 9);
    await tick();
    expect(h.said.find((m) => m.k === 'give')).toEqual({ k: 'give', turn: 7, start: 'h7' });
    // Until it is here, nobody is told anything of the older one, and no order counts.
    h.said.length = 0;
    h.hello('g2', 2);
    h.at('g2', 7);
    await tick();
    expect(h.kinds()).not.toContain('snap');
    const order = {
      type: 'SetTaxRate',
      factionId: 'byzantium',
      settlementId: 'x',
      rate: 1,
    } as const;
    expect(await h.session.submit(order)).toMatchObject({ ok: false });
    // A part comes, and then no more: the host asks everyone again, and does not ask in vain twice.
    h.from('g1', { k: 'snap', i: 0, of: 2, part: '' });
    for (let i = 0; i < 4; i++) {
      expect(h.kinds()).not.toContain('who');
      for (const g of ['g1', 'g2']) h.from(g, { k: 'pong' });
      await h.clock.advance(LIFE.ask);
    }
    expect(h.kinds().filter((k) => k === 'who')).toHaveLength(2);
    h.said.length = 0;
    h.at('g1', 9);
    h.at('g2', 7);
    await tick();
    expect(h.kinds()).not.toContain('give');
    expect(h.said.filter((m) => m.k === 'snap' && m['i'] === 0)).toHaveLength(2);
    expect(h.notices).not.toContain('caughtUp');
    expect((await h.session.submit(order)).ok).toBe(true);
    h.session.close();
  });

  it('asks the next one when the guest with the newer game leaves', async () => {
    const h = host();
    await h.session.resume();
    h.hello('g1', 1);
    h.hello('g2', 2);
    h.at('g1', 9);
    h.at('g2', 8);
    await tick();
    h.relay({ t: 'left', id: 'g1' });
    await tick();
    h.at('g2', 8);
    await tick();
    expect(h.kinds().filter((k) => k === 'give')).toHaveLength(2);
    // Their game comes, and the host has it as soon as it is whole.
    h.g.turn = 8;
    h.from('g2', { k: 'snap', i: 0, of: 1, part: '', past: [[7, 'h7']] });
    await tick();
    expect(h.notices).toContain('caughtUp');
    expect(h.session.status().turn).toBe(8);
    h.session.close();
  });
});
