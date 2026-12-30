/** Speed pass 5: the old version stands back for a stored newer one, and never for long. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { switchTo, useStoredUpdate, watchForUpdate } from './pwa.ts';

/** The browser's side: `waiting` hears the question; `takeOver` is what follows a takeover. */
function browser(o: { controlled?: boolean; waiting?: ((port: MessagePort) => void) | null }) {
  const asked: unknown[] = [];
  let changed = () => {};
  const waiting = o.waiting && {
    state: 'installed',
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
  return { workers, asked, next: waiting, takeOver: () => changed() };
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
    const [reload, late] = [vi.fn(), vi.fn()];
    const b = browser({ waiting: (port) => port.postMessage('another tab is open') });
    const update = useStoredUpdate(b.workers, reload, late);
    expect(await settled(update.start)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(late).not.toHaveBeenCalled();
    // "Reload now" in the other tab: the newer version takes over here too, but a game is under way.
    b.takeOver();
    expect(reload).not.toHaveBeenCalled();
    expect(late.mock.calls).toEqual([[b.next]]);
  });

  it('starts after a short time when nothing answers, and no reload comes after that', async () => {
    const [reload, late] = [vi.fn(), vi.fn()];
    const b = browser({ waiting: () => {} });
    const update = useStoredUpdate(b.workers, reload, late);
    expect(await settled(update.start)).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(await settled(update.start)).toBe(true);
    b.takeOver();
    expect(reload).not.toHaveBeenCalled();
    expect(late.mock.calls).toEqual([[b.next]]);
  });

  it('waits no longer for a browser that never says whether there is a newer one', async () => {
    let says = (_: object) => {};
    const b = browser({ waiting: () => {} });
    b.workers.getRegistration = () => new Promise((ok) => (says = ok as typeof says));
    const update = useStoredUpdate(b.workers, () => {});
    expect(await settled(update.start)).toBe(false);
    vi.advanceTimersByTime(2000);
    expect(await settled(update.start)).toBe(true);
    // It does say so in the end: now the game has started, and nobody is asked to take over.
    says({ waiting: b.next });
    expect(await settled(update.start)).toBe(true);
    expect([update.found, b.asked]).toEqual([false, []]);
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

describe('the page from its first script on', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubEnv('PROD', true);
    vi.resetModules();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  /** A page of the published game that has just been opened. */
  async function opened(o: Parameters<typeof browser>[0]) {
    const b = browser(o);
    const register = vi.fn(() => new Promise(() => {}));
    const reload = vi.fn();
    const heard: Record<string, () => void> = {};
    vi.stubGlobal('navigator', { serviceWorker: Object.assign(b.workers, { register }) });
    vi.stubGlobal('document', { readyState: 'loading' });
    vi.stubGlobal('window', {
      addEventListener: (type: string, f: () => void) => (heard[type] = f),
      setTimeout: (f: () => void, ms: number) => setTimeout(f, ms),
      location: { reload },
    });
    const pwa = await import('./pwa.ts');
    const update = pwa.registerPwa();
    await settled(update.start);
    return { ...b, pwa, update, register, reload, loaded: () => heard['load']?.() };
  }

  /** The files of the first start, and only they, have the line to themselves. */
  it('a first visit stores the game once the map is there, not when the page has loaded', async () => {
    const p = await opened({ controlled: false });
    p.loaded();
    vi.advanceTimersByTime(60_000);
    expect(p.register).not.toHaveBeenCalled();
    p.pwa.startServiceWorker();
    expect(p.register.mock.calls).toEqual([['./sw.js']]);
  });

  it('a first visit whose map cannot come stores the game a little later', async () => {
    const p = await opened({ controlled: false });
    p.loaded();
    p.pwa.startServiceWorkerSoon();
    vi.advanceTimersByTime(3999);
    expect(p.register).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(p.register).toHaveBeenCalledTimes(1);
  });

  it('a later visit looks for a newer version a little after the page has loaded', async () => {
    const p = await opened({ waiting: null });
    vi.advanceTimersByTime(60_000);
    expect(p.register).not.toHaveBeenCalled();
    p.loaded();
    vi.advanceTimersByTime(4000);
    expect(p.register).toHaveBeenCalledTimes(1);
    p.pwa.startServiceWorker();
    expect(p.register).toHaveBeenCalledTimes(1);
  });

  it('a late takeover shows the banner, and never reloads a page with a map', async () => {
    const next = (port: MessagePort) => port.postMessage('another tab is open');
    const p = await opened({ waiting: next });
    const told = vi.fn();
    p.pwa.onPwaChange(told);
    p.pwa.startServiceWorker();
    p.loaded();
    vi.advanceTimersByTime(4000);
    expect(p.pwa.updateReady()).toBe(false);
    p.next!.state = 'activated';
    p.takeOver();
    expect(p.reload).not.toHaveBeenCalled();
    expect(p.pwa.updateReady()).toBe(true);
    expect(told).toHaveBeenCalledTimes(1);
    // "Reload now" has nothing to wait for any more.
    p.pwa.applyUpdate();
    expect(p.reload).toHaveBeenCalledTimes(1);
    expect(p.asked).toEqual(['skipWaitingIfAlone']);
  });

  it('a page that is still loading starts anew: the files it has yet to ask for are gone', async () => {
    const p = await opened({ waiting: () => {} });
    vi.advanceTimersByTime(2000);
    expect(await settled(p.update.start)).toBe(true);
    p.loaded();
    vi.advanceTimersByTime(4000);
    p.takeOver();
    expect(p.reload).toHaveBeenCalledTimes(1);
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

describe('the banner of a newer version', () => {
  /** A registration; `installs` lets the browser fetch a version and store it. */
  function registered(o: { active: boolean; waiting?: boolean; controlled: boolean }) {
    const heard: Record<string, () => void> = {};
    const next = {
      state: 'installing',
      addEventListener: (_: string, f: () => void) => {
        heard['state'] = f;
      },
    };
    const reg = {
      active: o.active ? {} : null,
      waiting: o.waiting ? next : null,
      installing: null as object | null,
      addEventListener: (_: string, f: () => void) => {
        heard['found'] = f;
      },
    };
    const workers = { controller: o.controlled ? {} : null };
    const found = vi.fn();
    watchForUpdate(
      reg as unknown as ServiceWorkerRegistration,
      workers as unknown as ServiceWorkerContainer,
      found,
    );
    /** `claimed`: the page has a controller already when it hears that the version is stored. */
    const installs = (claimed = false) => {
      reg.installing = next;
      heard['found']!();
      if (claimed) workers.controller = {};
      next.state = 'installed';
      heard['state']?.();
    };
    return { installs, found, next };
  }

  it('comes when a newer version has been stored, or waits already', () => {
    const b = registered({ active: true, controlled: true });
    expect(b.found).not.toHaveBeenCalled();
    b.installs();
    expect(b.found.mock.calls).toEqual([[b.next]]);
    expect(registered({ active: true, waiting: true, controlled: true }).found).toBeCalledTimes(1);
  });

  it('never comes on a first visit, not even when the page hears late that the game is stored', () => {
    for (const claimed of [false, true]) {
      const b = registered({ active: false, controlled: false });
      b.installs(claimed);
      expect(b.found).not.toHaveBeenCalled();
    }
  });
});
