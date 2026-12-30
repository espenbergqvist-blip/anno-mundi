/**
 * Speed pass 5: a player who opens a game of their own in the middle of an online game leaves that
 * one. The page (`leaveOnline` in App.tsx) closes the session, waits until `idle` answers, and only
 * then gives the game worker the other game. So a closed session must have done with the worker
 * when `idle` answers: whatever it asked for later would be carried out in the player's own game.
 */
import { describe, expect, it } from 'vitest';
import type { Link } from '../../packages/app/src/net/link.ts';
import {
  GuestSession,
  HostSession,
  LIFE,
  SUCCESSION_MS,
  type Engine,
  type Hooks,
  type LobbyOptions,
} from '../../packages/app/src/net/session.ts';
import { handClock } from './clock.ts';

type Answer = { ok: true } | { ok: false; reason: string };
const OPTIONS: LobbyOptions = {
  difficulty: 'normal',
  campaign: 'long',
  pacing: 2,
  seed: 7,
  historicalMaps: false,
  turnLimitSec: 120,
};
const ORDER = { type: 'SetPolicySpend', factionId: 'fatimids', pct: 50 };

/** A game worker that notes what it is asked, and answers when it is let. */
function worker() {
  const asked: string[] = [];
  let turn = 0;
  let gate: Promise<void> | null = null;
  const ask = async <T>(what: string, answer: () => T): Promise<T> => {
    asked.push(what);
    await gate;
    return answer();
  };
  const table = () => ({
    turn,
    orders: 0,
    players: [
      { id: 'p1', factionId: 'byzantium' },
      { id: 'p2', factionId: 'fatimids' },
    ],
  });
  const engine: Engine<Answer, number> = {
    newGame: () => ask('newGame', () => undefined),
    command: () => ask('command', () => ({ ok: true })),
    follow: () => ask('follow', () => ({ ok: true, now: false })),
    resolve: () => ask('resolve', () => ({ ...table(), turn: ++turn, result: turn })),
    prepare: () => ask('prepare', () => undefined),
    snapshot: () => ask('snapshot', () => new Uint8Array(1)),
    restore: () => ask('restore', () => ({ ok: true })),
    setSeat: () => ask('setSeat', () => undefined),
    table: () => ask('table', table),
    hash: () => ask('hash', () => 'h'),
    standing: () => ask('standing', () => ({ turn, start: 'h', orders: 0, given: '' })),
    missing: () => ask('missing', () => []),
  };
  return {
    engine,
    asked,
    /** Answers nothing until the function returned here is called. */
    hold(): () => void {
      let letGo = () => {};
      gate = new Promise<void>((done) => (letGo = done));
      return () => {
        gate = null;
        letGo();
      };
    },
  };
}

function line(): Link {
  return { send() {}, close() {}, onEvent() {}, onClose() {} };
}
const rounds = async (n = 5) => {
  for (let i = 0; i < n; i++) await new Promise<void>((done) => setImmediate(done));
};

describe('a session that is left', () => {
  it('has done with the game once it is idle (a guest, in the middle of a turn’s end)', async () => {
    const w = worker();
    const clock = handClock();
    const link = line();
    const told: string[] = [];
    let drawn = () => {};
    const hooks: Hooks<number> = {
      // (The page is still being drawn when the word comes to work the turn out.)
      refresh: () => new Promise<void>((done) => (drawn = done)),
      succeed: () => void told.push('succeed'),
    };
    const session = new GuestSession<Answer, number>({
      link,
      engine: w.engine,
      hooks,
      version: 'v',
      name: 'Bea',
      token: 't',
      clock,
    });
    const say = (data: unknown) => link.onEvent({ t: 'data', data });
    say({ k: 'start', start: { options: OPTIONS, factions: [], names: [] }, seat: 1 });
    say({ k: 'heirs', key: 'k', host: 0, seats: [] });
    say({ k: 'seq', turn: 0, i: 1, player: 'p1', n: 0, cmd: ORDER });
    say({ k: 'resolve', turn: 0, orders: 1, away: [] });
    say({ k: 'seq', turn: 1, i: 1, player: 'p1', n: 0, cmd: ORDER });
    await rounds();
    expect(w.asked).toContain('follow');
    expect(w.asked).not.toContain('resolve');

    const mine = session.submit(ORDER as never);
    const { onEvent } = link;
    session.close();
    let still = false;
    void session.idle().then(() => (still = true));
    await rounds();
    // The turn is not asked for yet, but it will be: this is what the page has to wait for.
    expect(still).toBe(false);
    drawn();
    await rounds();
    expect(still).toBe(true);
    expect(w.asked.at(-1)).toBe('hash');
    expect((await mine).ok).toBe(false);

    // From here on the worker has another game. Nothing that comes in or falls due reaches it.
    const before = w.asked.length;
    for (const heard of [onEvent, link.onEvent]) {
      heard({ t: 'data', data: { k: 'resolve', turn: 1, orders: 1, away: [] } });
      heard({ t: 'data', data: { k: 'snap', seat: 1, i: 0, of: 1, part: 'AA==' } });
      heard({ t: 'hostLeft' });
    }
    await clock.advance(SUCCESSION_MS.wait + LIFE.ask * 5);
    await rounds();
    expect(w.asked.slice(before)).toEqual([]);
    expect(told).toEqual([]);
  });

  it('has done with the game once it is idle (the host, with a guest’s order under way)', async () => {
    const w = worker();
    const clock = handClock();
    const link = line();
    const session = new HostSession<Answer, number>({
      link,
      engine: w.engine,
      hooks: {},
      version: 'v',
      clock,
      hostName: 'Ada',
      options: OPTIONS,
      realmOk: () => true,
    });
    const say = (data: unknown) => link.onEvent({ t: 'from', from: 'bea', data });
    session.pick('byzantium');
    say({ k: 'hello', name: 'Bea', token: 't', version: 'v' });
    say({ k: 'pick', realm: 'fatimids' });
    await session.start();
    const answer = w.hold();
    say({ k: 'cmd', n: 1, turn: 0, cmd: ORDER });
    say({ k: 'cmd', n: 2, turn: 0, cmd: ORDER });
    await rounds();
    expect(w.asked.filter((x) => x === 'follow')).toHaveLength(1);

    const { onEvent } = link;
    session.close();
    let still = false;
    void session.idle().then(() => (still = true));
    await rounds();
    expect(still).toBe(false);
    answer();
    await rounds();
    expect(still).toBe(true);

    // The second order, the turn whose time is up, the End turn of both: all of it comes too late.
    const before = w.asked.length;
    onEvent({ t: 'from', from: 'bea', data: { k: 'end', turn: 0 } });
    session.endTurn();
    await clock.advance((OPTIONS.turnLimitSec + 60) * 1000);
    expect((await session.submit(ORDER as never)).ok).toBe(false);
    await rounds();
    expect(w.asked.slice(before)).toEqual([]);
  });
});
