/**
 * Speed pass 5 (December 2026): one try to open a line, and to open a lost one again, over the
 * stand-in relay. (What the game does with the line is in `online.test.ts`.)
 */
import { createServer, type Server } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { connect, newSecret, type Link } from '../../packages/app/src/net/link.ts';
import { openAgain, type Room } from '../../packages/app/src/net/reopen.ts';
import { LIFE } from '../../packages/app/src/net/session.ts';
import { startLocalRelay, type LocalRelay } from '../../packages/relay/src/local.ts';
import { handClock } from './clock.ts';

type AnyRoom = Room<{ ok: boolean }, unknown>;

let relay: LocalRelay;
let url: string;
const open: Link[] = [];
const line = async (...args: Parameters<typeof connect>) => {
  const link = await connect(...args);
  open.push(link);
  return link;
};
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

beforeAll(async () => {
  relay = await startLocalRelay(0);
  url = `ws://localhost:${relay.port}`;
});
afterAll(async () => {
  for (const l of open) l.close();
  await relay.close();
});

describe('one try to open a line', () => {
  it('is given up when nobody answers, and closed', async () => {
    // A network half awake: the line is taken up, but no word ever comes.
    let taken = 0;
    let ended = 0;
    const deaf: Server = createServer((s) => {
      taken++;
      s.on('data', () => {});
      s.on('error', () => {});
      s.on('close', () => ended++);
    });
    await new Promise<void>((done) => deaf.listen(0, done));
    const { port } = deaf.address() as { port: number };
    const late = connect(`ws://localhost:${port}`, 'SPEEDM', 'guest', undefined, 100);
    await expect(late).rejects.toThrow('no connection');
    expect(taken).toBeGreaterThan(0);
    for (let i = 0; i < 100 && ended < taken; i++) await wait(20);
    expect(ended).toBe(taken);
    deaf.close();
  });

  it('is not cut off by its time limit once it is open', async () => {
    const link = await line(url, 'SPEEDN', 'host', newSecret(), 150);
    let closed = false;
    link.onClose = () => (closed = true);
    await wait(300);
    expect(closed).toBe(false);
    // The relay's own reason is passed on as before.
    await expect(connect(url, 'SPEEDN', 'host', newSecret(), 5000)).rejects.toThrow('code in use');
  });

  it('says how much waits to go out, and how much has gone', async () => {
    const link = await line(url, 'SPEEDP', 'host', newSecret());
    expect(link.out!()).toEqual({ left: 0, sent: 0 });
    link.send('x'.repeat(3_000_000));
    const first = link.out!();
    expect(first.left).toBeGreaterThan(1_000_000);
    expect(first.left + first.sent).toBeGreaterThan(3_000_000);
    for (let i = 0; i < 200 && link.out!().left; i++) await wait(20);
    expect(link.out!()).toEqual({ left: 0, sent: first.left + first.sent });
  });
});

describe('opening a lost line again', () => {
  let letGo = 0;
  const session = { heard: 0, linked: true, letGo: () => void letGo++ };
  const hostRoom = (code: string, key: string) =>
    ({ role: 'host', code, key, session }) as unknown as AnyRoom;
  const reopened = async (room: AnyRoom) => {
    const found = await openAgain(url, room, handClock());
    if (!found || found === 'fine') throw new Error('no line');
    open.push(found.link);
    return found.role;
  };

  it('comes back as the host when the place is free', async () => {
    expect(await reopened(hostRoom('SPEEDQ', newSecret()))).toBe('host');
  });

  it('comes back as a guest only when somebody else really is the host', async () => {
    const key = newSecret();
    // The relay still holds this laptop's own dead line: a line that never answers.
    const ghost = await line(url, 'SPEEDR', 'host', key);
    const clock = handClock();
    let found: Awaited<ReturnType<typeof openAgain>> | undefined;
    void openAgain(url, hostRoom('SPEEDR', key), clock).then((f) => (found = f));
    for (let i = 0; i < 200 && !clock.waiting(); i++) await wait(10);
    expect(found).toBeUndefined();
    await clock.advance(LIFE.answer);
    await wait(20);
    expect(found).toBeNull();
    expect(letGo).toBe(1);
    // Another player is the host: they answer.
    ghost.onEvent = (e) => {
      if (e.t === 'from' && (e.data as { k: string }).k === 'ping')
        ghost.send({ k: 'pong' }, e.from);
    };
    expect(await reopened(hostRoom('SPEEDR', key))).toBe('guest');
    // It is this laptop itself: the question comes in on its own line.
    ghost.onEvent = (e) => {
      session.heard++;
      if (e.t === 'from') ghost.send({ k: 'pong' }, e.from);
    };
    expect(await openAgain(url, hostRoom('SPEEDR', key), handClock())).toBe('fine');
    expect(letGo).toBe(1);
  });

  it('takes only the answer to its question for an answer', async () => {
    const key = newSecret();
    const own = await line(url, 'SPEEDT', 'host', key);
    // This laptop's own line works after all, and tells everybody something before it answers.
    own.onEvent = (e) => {
      if (e.t !== 'from') return;
      own.send({ k: 'clock' }, e.from);
      setTimeout(() => {
        session.heard++;
        own.send({ k: 'pong' }, e.from);
      }, 40);
    };
    // (It took itself for a guest of its own line, and the game was left without a host.)
    expect(await openAgain(url, hostRoom('SPEEDT', key), handClock())).toBe('fine');
    // Its line answers, but the session has given it up meanwhile: another try is needed.
    session.linked = false;
    expect(await openAgain(url, hostRoom('SPEEDT', key), handClock())).toBeNull();
    session.linked = true;
  });

  it('lets go of its own dead line when the relay takes no more', async () => {
    await line(url, 'SPEEDS', 'host', newSecret());
    const guests: Link[] = [];
    for (let i = 0; i < 7; i++) guests.push(await line(url, 'SPEEDS', 'guest'));
    let works = true;
    let gone = 0;
    const own = {
      answered: async () => works,
      letGo: () => {
        gone++;
        guests[0]!.close();
      },
    };
    const room = { role: 'guest', code: 'SPEEDS', session: own } as unknown as AnyRoom;
    // (It is looked at once more first: it may work, and only the host have been slow to answer.)
    expect(await openAgain(url, room, handClock())).toBe('fine');
    expect(gone).toBe(0);
    works = false;
    expect(await openAgain(url, room, handClock())).toBeNull();
    expect(gone).toBe(1);
    await wait(50);
    expect(await reopened(room)).toBe('guest');
  });

  it('gives a try more time the more have failed', async () => {
    // A network on which no line ever opens.
    vi.useFakeTimers();
    vi.stubGlobal(
      'WebSocket',
      class {
        addEventListener(): void {}
        close(): void {}
      },
    );
    try {
      const room = { role: 'guest', code: 'SPEEDW', session } as unknown as AnyRoom;
      for (const [failed, limit] of [5000, 5000, 10_000, 20_000, 20_000].entries()) {
        let ended = false;
        void openAgain(url, room, handClock(), failed).then(() => (ended = true));
        await vi.advanceTimersByTimeAsync(limit - 1);
        expect(ended).toBe(false);
        await vi.advanceTimersByTimeAsync(1);
        expect(ended).toBe(true);
      }
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
