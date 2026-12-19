/**
 * The relay (multiplayer, 19 December 2026): passes messages between the laptops of one game and
 * keeps nothing. It knows no game rules; the host's laptop runs the game.
 *
 * One room per game, named by a six-letter code. The host connects first, with a secret key it
 * made up; it may reconnect with the same key (a laptop that slept). Guests connect with the code.
 *   host  → relay: {"to": "<guest id>" | "*", "data": …}
 *   guest → relay: {"data": …}
 *   relay → host:  {"t":"joined","id"} · {"t":"left","id"} · {"t":"from","from":"<id>","data":…}
 *   relay → guest: {"t":"data","data":…} · {"t":"hostLeft"} · {"t":"hostBack"}
 *   relay → anyone: {"t":"hello","id"} on arrival · {"t":"error","reason"} before closing
 * This file is platform-free: the Cloudflare adapter and the stand-in relay for tests share it.
 */

export type Role = 'host' | 'guest';

export interface Peer {
  id: string;
  role: Role;
  send(text: string): void;
  close(code: number, reason: string): void;
}

/** At most 7 guests (8 players in all, as on one computer); messages up to about 1 MB. */
export const RELAY_LIMITS = { guests: 7, messageChars: 1_000_000 } as const;

const CODE = /^[A-HJ-NP-Z2-9]{6}$/;
const KEY = /^[A-Za-z0-9_-]{16,64}$/;

export function validCode(code: string): boolean {
  return CODE.test(code);
}
export function validKey(key: string): boolean {
  return KEY.test(key);
}

/**
 * Whether a new connection may enter the room. `storedKey`: the host key the room remembers (null
 * if the room is new or forgotten). Returns an error text, or null.
 */
export function admit(
  peers: readonly Peer[],
  role: Role,
  key: string | null,
  storedKey: string | null,
): string | null {
  if (role === 'host') {
    if (!key || !validKey(key)) return 'bad key';
    if (storedKey !== null && storedKey !== key) return 'code in use';
    if (peers.some((p) => p.role === 'host')) return 'code in use';
    return null;
  }
  if (storedKey === null) return 'no game with this code';
  if (peers.filter((p) => p.role === 'guest').length >= RELAY_LIMITS.guests) return 'game full';
  return null;
}

const text = (o: unknown) => JSON.stringify(o);

/** Tells everyone about a peer that has just arrived (`peers` includes it). */
export function arrived(peers: readonly Peer[], me: Peer): void {
  me.send(text({ t: 'hello', id: me.id }));
  const host = peers.find((p) => p.role === 'host');
  if (me.role === 'host') {
    for (const g of peers) {
      if (g.role !== 'guest') continue;
      g.send(text({ t: 'hostBack' }));
      me.send(text({ t: 'joined', id: g.id }));
    }
  } else if (host) host.send(text({ t: 'joined', id: me.id }));
  else me.send(text({ t: 'hostLeft' }));
}

/** Tells the others about a peer that has gone (`peers` no longer includes it). */
export function departed(peers: readonly Peer[], gone: Peer): void {
  if (gone.role === 'host') {
    for (const g of peers) if (g.role === 'guest') g.send(text({ t: 'hostLeft' }));
    return;
  }
  peers.find((p) => p.role === 'host')?.send(text({ t: 'left', id: gone.id }));
}

/** Passes one message on. Anything malformed or too large is dropped. */
export function route(peers: readonly Peer[], from: Peer, raw: string): void {
  if (raw.length > RELAY_LIMITS.messageChars) return;
  let msg: unknown;
  try {
    msg = JSON.parse(raw);
  } catch {
    return;
  }
  if (typeof msg !== 'object' || msg === null || !('data' in msg)) return;
  const data = (msg as { data: unknown }).data;
  if (from.role === 'guest') {
    peers.find((p) => p.role === 'host')?.send(text({ t: 'from', from: from.id, data }));
    return;
  }
  const to = (msg as { to?: unknown }).to;
  for (const p of peers)
    if (p.role === 'guest' && (to === '*' || to === p.id)) p.send(text({ t: 'data', data }));
}
