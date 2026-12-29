/** Speed pass 5: the old version stands back for a stored newer one, and never for long. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { switchTo, useStoredUpdate } from './pwa.ts';

/** The browser's side: `waiting` hears the question; `takeOver` is what follows a takeover. */
function browser(o: { controlled?: boolean; waiting?: ((port: MessagePort) => void) | null }) {
  const asked: unknown[] = [];
  let changed = () => {};
  const waiting = o.waiting && {
    postMessage: (text: unknown, ports: MessagePort[]) => {
      asked.push(text);
      o.waiting!(ports[0]!);
    },
  };
  const workers = {
    controller: o.controlled === false ? null : {},
    getRegistration: () => Promise.resolve({ waiting: waiting || null }),
    addEventListener: (_: string, f: () => void) => {
      changed = f;
    },
  } as unknown as ServiceWorkerContainer;
  return { workers, asked, takeOver: () => changed() };
}

/** Whether a promise has settled, once everything else that is under way has run. */
async function settled(p: Promise<void>): Promise<boolean> {
  let done = false;
  void p.then(() => (done = true));
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  return done;
}

describe('a stored newer version at the start', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('an ordinary opening waits for nothing', async () => {
    const reload = vi.fn();
    for (const b of [browser({ controlled: false }), browser({ waiting: null })]) {
      const update = useStoredUpdate(b.workers, reload);
      expect(await settled(update.start)).toBe(true);
      expect(update.found).toBe(false);
    }
    expect(vi.getTimerCount()).toBe(0);
    expect(reload).not.toHaveBeenCalled();
  });

  it('the old version does not start while the newer one takes over; then the page reloads', async () => {
    const reload = vi.fn();
    const b = browser({ waiting: () => {} });
    const update = useStoredUpdate(b.workers, reload);
    expect(await settled(update.start)).toBe(false);
    expect(update.found).toBe(true);
    expect(b.asked).toEqual(['skipWaitingIfAlone']);
    b.takeOver();
    expect(reload).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(60_000);
    expect(await settled(update.start)).toBe(false);
  });

  it('starts at once when the newer one stays back for another tab', async () => {
    const reload = vi.fn();
    const b = browser({ waiting: (port) => port.postMessage('another tab is open') });
    const update = useStoredUpdate(b.workers, reload);
    expect(await settled(update.start)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    // The other tab is closed later on and the newer version does take over: as ever, a reload.
    b.takeOver();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('starts after a short time when nothing answers, and still reloads if it comes later', async () => {
    const reload = vi.fn();
    const b = browser({ waiting: () => {} });
    const update = useStoredUpdate(b.workers, reload);
    expect(await settled(update.start)).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(await settled(update.start)).toBe(true);
    b.takeOver();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('starts when the browser will not say', async () => {
    const workers = {
      controller: {},
      getRegistration: () => Promise.reject(new Error('blocked')),
      addEventListener: () => {},
    } as unknown as ServiceWorkerContainer;
    const update = useStoredUpdate(workers, () => {});
    expect(await settled(update.start)).toBe(true);
  });
});

describe('"Reload now"', () => {
  /** The stored version in the state `state`; `takeOver` is what the browser says afterwards. */
  function stored(state: ServiceWorkerState) {
    const said: unknown[] = [];
    let changed = () => {};
    const next = { state, postMessage: (text: unknown) => void said.push(text) };
    const workers = {
      addEventListener: (_: string, f: () => void) => {
        changed = f;
      },
    } as unknown as ServiceWorkerContainer;
    return { next, workers, said, takeOver: () => changed() };
  }

  it('asks the waiting version to take over and reloads once it has', () => {
    const reload = vi.fn();
    const b = stored('installed');
    switchTo(b.next, b.workers, reload);
    expect(b.said).toEqual(['skipWaiting']);
    expect(reload).not.toHaveBeenCalled();
    b.takeOver();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('reloads at once when another tab has switched already, or a newer one took its place', () => {
    for (const state of ['activating', 'activated', 'redundant'] as const) {
      const reload = vi.fn();
      const b = stored(state);
      switchTo(b.next, b.workers, reload);
      expect(reload).toHaveBeenCalledTimes(1);
      expect(b.said).toEqual([]);
    }
  });
});
