/**
 * Multiplayer (19 December 2026): the app's side of online play. The sessions (net/session.ts)
 * drive the game worker through this engine; the relay's address and the player's name and seat
 * tokens are kept here. Nothing leaves the laptop but what the players type (their name) and the
 * game itself, sent to the other players through the relay.
 */
import type * as Comlink from 'comlink';
import type { Command } from '@anno/sim';
import type { WorkerApi } from './worker.ts';
import type { Engine, StartConfig } from './net/session.ts';

type Remote = Comlink.Remote<WorkerApi>;
export type CommandResult = Awaited<ReturnType<WorkerApi['command']>>;
export type ResolveResult = Awaited<ReturnType<WorkerApi['resolveOnline']>>;

/**
 * The relay's address: set when the site is built (`VITE_RELAY_URL`), the stand-in relay on this
 * computer during development, or `?relay=` for tests. Null when online play is not set up.
 */
export function relayUrl(): string | null {
  const q = new URLSearchParams(window.location.search).get('relay');
  if (q && /^wss?:\/\/[\w.:-]+(\/[\w./-]*)?$/.test(q)) return q;
  const built = import.meta.env['VITE_RELAY_URL'] as string | undefined;
  if (built) return built;
  return import.meta.env.DEV ? 'ws://localhost:8787' : null;
}

/** The link a host sends to friends: this page with `?join=CODE`. */
export function inviteLink(code: string): string {
  const u = new URL(window.location.href);
  u.search = '';
  u.hash = '';
  u.searchParams.set('join', code);
  const relay = new URLSearchParams(window.location.search).get('relay');
  if (relay) u.searchParams.set('relay', relay);
  return u.toString();
}

const NAME_KEY = 'anno.mp.name';
const TOKEN_KEY = 'anno.mp.tokens';

function store(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function savedName(): string {
  return store()?.getItem(NAME_KEY) ?? '';
}
export function keepName(name: string): void {
  try {
    store()?.setItem(NAME_KEY, name.trim().slice(0, 24));
  } catch {
    // Private browsing: the name is simply asked again.
  }
}

/** This laptop's seat token for a game code, so a dropped player gets their seat back. */
export function tokenFor(code: string, make: () => string): string {
  let all: Record<string, string>;
  try {
    all = JSON.parse(store()?.getItem(TOKEN_KEY) ?? '{}') as Record<string, string>;
  } catch {
    all = {};
  }
  const have = all[code];
  if (have) return have;
  const token = make();
  // Only the last few games are remembered.
  const keep = Object.entries(all).slice(-9);
  try {
    store()?.setItem(TOKEN_KEY, JSON.stringify(Object.fromEntries([...keep, [code, token]])));
  } catch {
    // Without storage the token lasts as long as the page.
  }
  return token;
}

/** The game worker, as the online session needs it. */
export function workerEngine(
  worker: Remote,
  onNewGame?: (start: StartConfig, seat: number) => Promise<void>,
): Engine<CommandResult, ResolveResult> {
  return {
    async newGame(start, seat) {
      if (onNewGame) await onNewGame(start, seat);
      else
        await worker.newGame(
          start.options.seed,
          start.options.pacing,
          start.factions[0] ?? null,
          start.options.difficulty,
          start.options.campaign,
          start.factions.slice(1),
          start.options.historicalMaps,
          {
            names: start.names,
            session: { mode: 'online', turnLimitSec: start.options.turnLimitSec },
            seat,
          },
        );
    },
    command: (cmd: Command, playerId: string) => worker.command(cmd, playerId),
    follow: (cmd, playerId) => worker.follow(cmd, playerId),
    async resolve(away) {
      const result = await worker.resolveOnline(away);
      const { turn, hotseat } = result.view;
      return { result, turn, orders: 0, players: hotseat.players };
    },
    prepare: (away) => worker.prepareOnline(away),
    snapshot: () => worker.snapshot(__GAME_VERSION__),
    async restore(bytes, seat) {
      const r = await worker.restore(bytes, seat);
      return r.ok ? { ok: true } : { ok: false, reason: r.reason };
    },
    async setSeat(seat) {
      await worker.setSeat(seat);
    },
    table: () => worker.seats(),
    hash: () => worker.turnHash(),
    standing: () => worker.standing(),
    missing: (at) => worker.missing(at),
  };
}
