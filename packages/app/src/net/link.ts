/**
 * Multiplayer (19 December 2026): one connection to the relay, as host or guest. The relay only
 * passes messages on (see packages/relay/src/room.ts); this wraps the browser's WebSocket.
 */

export type RelayEvent =
  | { t: 'hello'; id: string }
  | { t: 'joined'; id: string }
  | { t: 'left'; id: string }
  | { t: 'from'; from: string; data: unknown }
  | { t: 'data'; data: unknown }
  | { t: 'hostLeft' }
  | { t: 'hostBack' }
  | { t: 'error'; reason: string };

/** What the sessions need from a connection (the tests may give their own). */
export interface Link {
  /** Host: to one guest (by relay id) or to all ('*'). Guest: `to` is ignored (always the host). */
  send(data: unknown, to?: string): void;
  close(): void;
  /**
   * Speed pass 5: how much still waits to go out, and how much has gone out so far. A line that is
   * busy with a whole game is slow, not dead.
   */
  out?(): { left: number; sent: number };
  onEvent: (e: RelayEvent) => void;
  /** The connection has ended (the reason, if the relay gave one). */
  onClose: (reason: string | null) => void;
}

/** Letters and digits that cannot be mistaken for one another (no I, L, O, 0, 1). */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomFrom(letters: string, n: number): string {
  const bytes = new Uint8Array(n);
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => letters[b % letters.length]).join('');
}

/** A new game code ("K7QX2M"). */
export function newGameCode(): string {
  return randomFrom(CODE_LETTERS, 6);
}

/** A secret only this laptop knows: the host's key, or a player's seat token. */
export function newSecret(): string {
  return randomFrom('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 24);
}

/** Tidies a typed or pasted code (spaces, lower case, a whole invite link). */
export function cleanCode(text: string): string {
  const fromLink = /[?&]join=([A-Za-z0-9]+)/.exec(text);
  return (fromLink ? fromLink[1]! : text).replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

export function isGameCode(code: string): boolean {
  return /^[A-HJ-NP-Z2-9]{6}$/.test(code) && ![...code].some((c) => !CODE_LETTERS.includes(c));
}

/**
 * Opens a connection; resolves once the relay has said hello (or fails with its reason).
 * `limitMs` (speed pass 5): a try that hangs, on a network half awake, is given up after this
 * long, so that the next one can begin.
 */
export function connect(
  relayUrl: string,
  code: string,
  role: 'host' | 'guest',
  key?: string,
  limitMs?: number,
): Promise<Link & { id: string }> {
  const url =
    `${relayUrl.replace(/\/$/, '')}/room/${code}` +
    (role === 'host' ? `?role=host&key=${encodeURIComponent(key ?? '')}` : '');
  return new Promise((resolve, reject) => {
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      reject(new Error('no connection'));
      return;
    }
    let settled = false;
    let error: string | null = null;
    let given = 0;
    const limit =
      limitMs === undefined
        ? undefined
        : setTimeout(() => {
            if (settled) return;
            settled = true;
            ws.close();
            reject(new Error('no connection'));
          }, limitMs);
    const link: Link & { id: string } = {
      id: '',
      send(data, to) {
        if (ws.readyState !== WebSocket.OPEN) return;
        const text = JSON.stringify(role === 'host' ? { to: to ?? '*', data } : { data });
        given += text.length;
        ws.send(text);
      },
      close() {
        ws.close(1000, 'bye');
      },
      out: () => ({ left: ws.bufferedAmount, sent: given - ws.bufferedAmount }),
      onEvent: () => {},
      onClose: () => {},
    };
    ws.addEventListener('message', (m) => {
      let e: RelayEvent;
      try {
        e = JSON.parse(String(m.data)) as RelayEvent;
      } catch {
        return;
      }
      if (e.t === 'error') {
        error = e.reason;
        if (!settled) {
          settled = true;
          clearTimeout(limit);
          reject(new Error(e.reason));
        }
        return;
      }
      if (e.t === 'hello' && !settled) {
        settled = true;
        clearTimeout(limit);
        link.id = e.id;
        resolve(link);
        return;
      }
      link.onEvent(e);
    });
    ws.addEventListener('close', () => {
      if (!settled) {
        settled = true;
        clearTimeout(limit);
        reject(new Error(error ?? 'no connection'));
        return;
      }
      link.onClose(error);
    });
  });
}

/** Bytes to text and back, for sending a game through the relay. */
export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export function fromBase64(text: string): Uint8Array {
  const s = atob(text);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
