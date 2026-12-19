import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startLocalRelay, type LocalRelay } from './local.ts';
import { admit, validCode } from './room.ts';

let relay: LocalRelay;
beforeAll(async () => {
  relay = await startLocalRelay(0);
});
afterAll(() => relay.close());

/** A connection that collects what it receives. */
function open(path: string) {
  const ws = new WebSocket(`ws://localhost:${relay.port}${path}`);
  const got: Record<string, unknown>[] = [];
  const waiters: (() => void)[] = [];
  ws.addEventListener('message', (e) => {
    got.push(JSON.parse(String(e.data)) as Record<string, unknown>);
    waiters.splice(0).forEach((w) => w());
  });
  const until = async (test: (m: Record<string, unknown>) => boolean) => {
    for (let i = 0; i < 200; i++) {
      const hit = got.find(test);
      if (hit) return hit;
      await new Promise<void>((r) => {
        waiters.push(r);
        setTimeout(r, 20);
      });
    }
    throw new Error(`never received: ${JSON.stringify(got)}`);
  };
  const ready = new Promise<void>((r) => ws.addEventListener('open', () => r()));
  return { ws, got, until, ready };
}

const KEY = 'k'.repeat(20);

describe('relay', () => {
  it('codes are six letters or digits without look-alikes', () => {
    expect(validCode('ABC234')).toBe(true);
    expect(validCode('ABC10O')).toBe(false);
    expect(validCode('abc234')).toBe(false);
  });

  it('a guest cannot open a room; a second host cannot take one', () => {
    expect(admit([], 'guest', null, null)).toBe('no game with this code');
    expect(admit([], 'host', KEY, 'x'.repeat(20))).toBe('code in use');
    expect(admit([], 'host', 'short', null)).toBe('bad key');
  });

  it('passes messages between host and guests, and tells who comes and goes', async () => {
    const host = open(`/room/HHHH22?role=host&key=${KEY}`);
    await host.until((m) => m['t'] === 'hello');
    const a = open('/room/HHHH22');
    const ah = await a.until((m) => m['t'] === 'hello');
    await host.until((m) => m['t'] === 'joined' && m['id'] === ah['id']);
    a.ws.send(JSON.stringify({ data: { k: 'hi' } }));
    const fromA = await host.until((m) => m['t'] === 'from');
    expect(fromA).toEqual({ t: 'from', from: ah['id'], data: { k: 'hi' } });
    host.ws.send(JSON.stringify({ to: '*', data: { k: 'all' } }));
    expect(await a.until((m) => m['t'] === 'data')).toEqual({ t: 'data', data: { k: 'all' } });
    // A second host with another key is refused.
    const thief = open(`/room/HHHH22?role=host&key=${'z'.repeat(20)}`);
    expect(await thief.until((m) => m['t'] === 'error')).toEqual({
      t: 'error',
      reason: 'code in use',
    });
    // The host's laptop drops and comes back with its key.
    host.ws.close();
    await a.until((m) => m['t'] === 'hostLeft');
    const back = open(`/room/HHHH22?role=host&key=${KEY}`);
    await back.until((m) => m['t'] === 'joined' && m['id'] === ah['id']);
    await a.until((m) => m['t'] === 'hostBack');
    relay.drop('HHHH22', String(ah['id']));
    await back.until((m) => m['t'] === 'left' && m['id'] === ah['id']);
    back.ws.close();
  });

  it('refuses guests for an unknown code', async () => {
    const g = open('/room/QQQQ22');
    expect(await g.until((m) => m['t'] === 'error')).toEqual({
      t: 'error',
      reason: 'no game with this code',
    });
  });
});
