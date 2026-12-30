/**
 * Speed pass 5: what the service worker (sw/sw.js) stores of a new version, and when it refuses.
 * The file itself runs here, with stand-ins for the browser's store and for the network.
 */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

const SOURCE = readFileSync(new URL('../sw/sw.js', import.meta.url), 'utf8');
const SHARED = './assets/map-shared.gz';

/** The published files of a version: a page that names some of the others, as the build writes it. */
function version(name: string, names = name) {
  const files: Record<string, string> = {
    './manifest.webmanifest': '{}',
    [SHARED]: 'the map'.repeat(100),
    [`./assets/index-${names}.js`]: `first ${names} `.repeat(100),
    [`./assets/main-${names}.js`]: `main ${names} `.repeat(100),
    [`./assets/style-${names}.css`]: `style ${names} `.repeat(100),
  };
  const page = `<html data-build="${name}"><head>
    <link rel="manifest" href="./manifest.webmanifest" /><link rel="icon" href="data:image/svg+xml,x" />
    <script type="module" crossorigin src="./assets/index-${names}.js"></script>
    <link rel="stylesheet" crossorigin href="./assets/style-${names}.css">
    <link rel="modulepreload" href="./assets/main-${names}.js" crossorigin>
    <script>for(const h of ["${SHARED}"])add(h,'preload')</script></head></html>`;
  return { name, files: { './': page, './index.html': page, ...files } as Record<string, string> };
}
type Version = ReturnType<typeof version>;

/** One browser with its stores, at a site whose files the test changes as it goes. */
function browser(home: string) {
  const at = (u: string | { url: string }) => new URL(typeof u === 'string' ? u : u.url, home);
  const key = (u: string | { url: string }) => at(u).origin + at(u).pathname;
  const b = {
    /** What the site answers now; a file that is missing answers 404. */
    site: {} as Record<string, string>,
    /** The line breaks when this file is asked for. */
    broken: '',
    /** Bytes that still find room. */
    room: Infinity,
    stores: new Map<string, Map<string, string>>(),
    asked: [] as string[],
    /** Runs the worker of `v` as the browser does when it finds a new one. */
    async install(v: Version): Promise<void> {
      await worker(v).run('install');
    },
    async takeOver(v: Version): Promise<void> {
      await worker(v).run('activate');
    },
    /** What the player gets at a start with `v` in charge: the page, and the files it cannot have. */
    async open(v: Version) {
      const { answer } = worker(v);
      const page = await answer(home, 'navigate');
      const names = [...page.matchAll(/(?:\.\/|[^"]*\/)(assets\/[^"]+)/g)].map((m) => `./${m[1]!}`);
      const missing: string[] = [];
      for (const n of names) if ((await answer(at(n).href)) === '') missing.push(n);
      return { build: /data-build="([^"]+)"/.exec(page)?.[1], missing };
    },
  };
  const store = (files: Map<string, string>) => ({
    match: async (u: string | { url: string }) => {
      const had = files.get(key(u));
      return had === undefined ? undefined : new Response(had);
    },
    put: async (u: string | { url: string }, res: Response) => {
      const body = await res.text();
      const more = body.length - (files.get(key(u))?.length ?? 0);
      if (more > b.room) throw new DOMException('Quota exceeded.', 'QuotaExceededError');
      b.room -= more;
      files.set(key(u), body);
    },
    keys: async () => [...files.keys()],
    delete: async (u: string) => {
      b.room += files.get(u)?.length ?? 0;
      return files.delete(u);
    },
  });
  const caches = {
    open: async (name: string) => {
      if (!b.stores.has(name)) b.stores.set(name, new Map());
      return store(b.stores.get(name)!);
    },
    keys: async () => [...b.stores.keys()],
    has: async (name: string) => b.stores.has(name),
    match: async (u: string | { url: string }) => {
      for (const files of b.stores.values()) {
        const had = await store(files).match(u);
        if (had) return had;
      }
      return undefined;
    },
    // (In Chromium the room of a store that is taken away as a whole comes back only when the worker
    // that has it open ends, up to half a minute later.)
    delete: async (name: string) => b.stores.delete(name),
  };
  function fetch(req: { url: string; signal?: AbortSignal | null }): Promise<Response> {
    const name = `./${at(req).href.slice(home.length)}`;
    b.asked.push(name);
    return new Promise((ok, fail) => {
      req.signal?.addEventListener('abort', () => fail(new DOMException('', 'AbortError')));
      setImmediate(() => {
        if (name === b.broken) return fail(new TypeError('Failed to fetch'));
        const body = b.site[name];
        ok(new Response(body ?? 'nothing here', { status: body === undefined ? 404 : 200 }));
      });
    });
  }
  class Request {
    url: string;
    signal: AbortSignal | null;
    constructor(u: string, init: { signal?: AbortSignal } = {}) {
      this.url = at(u).href;
      this.signal = init.signal ?? null;
    }
  }
  type Heard = (e: object) => void;
  function worker(v: Version) {
    const heard: Record<string, Heard> = {};
    const self = {
      location: at('sw.js'),
      addEventListener: (type: string, f: Heard) => void (heard[type] = f),
      clients: { claim: async () => {} },
    };
    const list = JSON.stringify(Object.keys(v.files));
    const code = SOURCE.replace('__VERSION__', v.name).replace('__SHELL__', list);
    vm.runInNewContext(code, { self, caches, fetch, Request, Response, URL, AbortController });
    return {
      run: (type: string) =>
        new Promise<unknown>((ok) => heard[type]!({ waitUntil: (p: Promise<unknown>) => ok(p) })),
      /** The body the page gets for a request; '' when there is none to be had. */
      answer: async (url: string, mode = 'cors') => {
        const request = { method: 'GET', url, mode, headers: new Headers() };
        const res = await new Promise<Response>((ok) =>
          heard['fetch']!({ request, respondWith: (p: Promise<Response>) => ok(p) }),
        );
        return res.ok ? res.text() : '';
      },
    };
  }
  return b;
}

const [one, two] = [version('one'), version('two')];
/** A player who has version one, at the moment version two has been published. */
async function updating(home = 'https://x.test/anno-mundi/') {
  const b = browser(home);
  b.site = { ...one.files };
  await b.install(one);
  await b.takeOver(one);
  b.site = { ...two.files };
  b.asked = [];
  return b;
}

// The published game lies in a folder; the tests and a local copy have it at the top.
describe.each(['https://x.test/anno-mundi/', 'https://x.test/'])('an update at %s', (home) => {
  it('is stored whole, and only what changed is downloaded', async () => {
    const b = await updating(home);
    expect(await b.open(one)).toEqual({ build: 'one', missing: [] });
    await b.install(two);
    expect(b.asked).not.toContain(SHARED);
    expect(b.asked).toHaveLength(Object.keys(two.files).length - 1);
    await b.takeOver(two);
    b.site = {}; // (offline)
    expect(await b.open(two)).toEqual({ build: 'two', missing: [] });
    expect([...b.stores.keys()].filter((k) => k.startsWith('anno-shell'))).toHaveLength(1);
  });

  /**
   * The delivery network keeps copies of the page and of sw.js for ten minutes, each for itself.
   * Stored beside the new files, the older page asked at every start for files that were neither
   * stored nor on the site any more: the game never opened again.
   */
  it.each([['./'], ['./index.html'], ['./', './index.html']])(
    'is refused while the site still hands out the page of the version before (%s, %s)',
    async (...late) => {
      const b = await updating(home);
      for (const u of late) b.site[u] = one.files[u]!;
      await expect(b.install(two)).rejects.toThrow('another version');
      // Nothing has happened to the version that runs.
      expect(await b.open(one)).toEqual({ build: 'one', missing: [] });
      // The next visit tries again; what has been fetched already is not fetched twice.
      b.site = { ...two.files };
      b.asked = [];
      await b.install(two);
      expect(b.asked.filter((u) => u.includes('/assets/'))).toEqual([]);
      await b.takeOver(two);
      expect(await b.open(two)).toEqual({ build: 'two', missing: [] });
    },
  );
});

describe('a page is this version’s own when everything it names is stored with it', () => {
  it('whatever the addresses look like', async () => {
    for (const [from, to] of [
      ['./assets/', '/anno-mundi/assets/'],
      ['./assets/', 'assets/'],
      ['.js"', '.js?v=2"'],
    ] as const) {
      const b = await updating();
      for (const u of ['./', './index.html']) b.site[u] = two.files[u]!.replaceAll(from, to);
      await b.install(two);
      await b.takeOver(two);
      expect((await b.open(two)).missing).toEqual([]);
    }
  });

  it('whatever a virus scanner writes into it', async () => {
    // (Refused for that, no version would ever reach this player again.)
    const b = await updating();
    const more = '<script src="https://guard.test/assets/watch.js"></script></head>';
    for (const u of ['./', './index.html']) b.site[u] = two.files[u]!.replace('</head>', more);
    await b.install(two);
    // The page of the version before is refused all the same.
    const late = await updating();
    late.site['./'] = one.files['./']!.replace('</head>', more);
    await expect(late.install(two)).rejects.toThrow('another version');
  });

  it('not when it is no page of the game at all', async () => {
    const b = await updating();
    b.site['./index.html'] = '<html><body>Back in a moment</body></html>';
    await expect(b.install(two)).rejects.toThrow('another version');
  });
});

describe('an update that cannot be stored', () => {
  it('for lack of room leaves nothing behind: the saves need what there is', async () => {
    const b = await updating();
    b.room = 2500; // (a part of the new version)
    await expect(b.install(two)).rejects.toThrow('Quota');
    expect(b.room).toBe(2500);
    expect([...b.stores.keys()]).toEqual(['anno-shell-one']);
    expect(await b.open(one)).toEqual({ build: 'one', missing: [] });
    // Once there is room it is stored as ever.
    b.room = Infinity;
    await b.install(two);
    await b.takeOver(two);
    expect(await b.open(two)).toEqual({ build: 'two', missing: [] });
  });

  it('because the line breaks keeps what it has fetched', async () => {
    const b = await updating();
    b.broken = './assets/main-two.js';
    await expect(b.install(two)).rejects.toThrow('Failed to fetch');
    expect(await b.open(one)).toEqual({ build: 'one', missing: [] });
    b.broken = '';
    b.asked = [];
    await b.install(two);
    expect(b.asked.filter((u) => u.includes('/assets/'))).toEqual(['./assets/main-two.js']);
  });

  it('because another one takes over meanwhile and clears it away', async () => {
    // Version two waits when version three is published. "Reload now" lets two in while three is
    // still on its way, and a version that takes over clears every store but its own: three went on
    // storing into nothing, counted as stored, and did not open without a network.
    const [b, three] = [await updating(), version('three')];
    await b.install(two);
    b.site = { ...three.files };
    const refused = expect(b.install(three)).rejects.toThrow('cleared away');
    await b.takeOver(two);
    await refused;
    b.site = {}; // (offline)
    expect(await b.open(two)).toEqual({ build: 'two', missing: [] });
    b.site = { ...three.files };
    await b.install(three);
    await b.takeOver(three);
    b.site = {};
    expect(await b.open(three)).toEqual({ build: 'three', missing: [] });
  });

  it('leaves the version that runs alone, even when both have the same number', async () => {
    // (The same commit built twice, by another builder: the same store, but other files.)
    const again = version('one', 'again');
    for (const trouble of ['no room', 'the line breaks'] as const) {
      const b = await updating();
      b.site = { ...again.files };
      if (trouble === 'no room') b.room = 2500;
      else b.broken = './assets/main-again.js';
      await expect(b.install(again)).rejects.toThrow();
      b.site = {}; // (offline)
      expect(await b.open(one)).toEqual({ build: 'one', missing: [] });
    }
  });
});
