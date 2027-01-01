import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { LIGHT, mapShows } from './light.ts';
import { startGame } from './startGame.ts';

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
};

/**
 * The built game as a site of its own, whose version and network the test changes as it goes. The
 * scripts and the style sheet of version 2 have names of their own, as after every real change, and
 * the names of version 1 are gone from the site then.
 */
async function site() {
  const s = {
    version: 1,
    /** The network delivers nothing. */
    stalled: false,
    /** The page itself is still that of the version before (a copy in the delivery network). */
    latePage: false,
    /** Requests for the files that all versions here share. */
    assets: 0,
    url: '',
    wakeUp: () => server.closeAllConnections(),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const own = readdirSync('dist/assets').filter((name) => /\.(js|css)$/.test(name));
  const anyOwn = new RegExp(own.map((name) => name.replaceAll('.', '\\.')).join('|'), 'g');
  const nameIn = (version: number, name: string) =>
    version === 1 ? name : name.replace(/\.\w+$/, (end) => `-${version}${end}`);
  /** A file as version `version` has it. */
  const read = (file: string, version: number): Buffer => {
    const body = readFileSync(file);
    if (!/\.(html|js|css)$/.test(file)) return body;
    let text = body.toString().replace(anyOwn, (name) => nameIn(version, name));
    if (file.endsWith('index.html')) text = text.replace('<html', `<html data-build="${version}"`);
    if (file.endsWith('sw.js')) text = text.replace(/const VERSION = '/, `$&${version}-`);
    return Buffer.from(text);
  };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
    if (s.stalled) return; // (never answers)
    const asset = path.startsWith('/assets/') ? path.slice('/assets/'.length) : null;
    const plain = asset && own.find((name) => nameIn(s.version, name) === asset);
    let file = join('dist', path === '/' ? 'index.html' : path);
    if (plain) file = join('dist/assets', plain);
    if (!existsSync(file) || (asset && !plain && own.includes(asset))) {
      res.writeHead(404).end();
      return;
    }
    if (asset && !plain) s.assets++;
    const late = s.latePage && file.endsWith('index.html');
    const body = read(file, late ? s.version - 1 : s.version);
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    if (type === 'application/octet-stream') {
      res.writeHead(200, { 'content-type': type }).end(body);
      return;
    }
    res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip' }).end(gzipSync(body));
  });
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok));
  s.url = `http://localhost:${(server.address() as AddressInfo).port}/?scenario=regional_slice&notitle=1`;
  return s;
}

/** The map drawn lightly (this site is not the one of the configuration), and a note in the tab of every version of the game that builds a map in it. */
const prepare = (page: Page) =>
  page.addInitScript((light) => {
    for (const { name, value } of light) localStorage.setItem(name, value);
    new MutationObserver((_, watch) => {
      if (!document.querySelector('.mapHost canvas')) return;
      watch.disconnect();
      const before = JSON.parse(sessionStorage.getItem('built') ?? '[]') as string[];
      const now = document.documentElement.dataset['build'] ?? '';
      sessionStorage.setItem('built', JSON.stringify([...before, now]));
    }).observe(document, { childList: true, subtree: true });
  }, LIGHT);
const build = (page: Page) => page.evaluate(() => document.documentElement.dataset['build']);
/**
 * The game is there, and its map: only then does the page look for a newer version at once, and only
 * from then on may a game be under way in it (pwa.ts).
 */
const opened = async (page: Page) => {
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 40_000 });
  await mapShows(page, 90_000);
};
/** Opens the page again; afterwards `built` holds the versions that built a map since. */
async function reopen(page: Page) {
  await page.evaluate(() => sessionStorage.removeItem('built'));
  await page.reload();
  await opened(page);
}
const built = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem('built') ?? '[]') as string[]);
/** The first visit has stored the game. */
const stored = (page: Page) =>
  page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
    timeout: 60_000,
  });
/** Whether a newer version is stored and waits. */
const waits = (page: Page) =>
  page.evaluate(async () => Boolean((await navigator.serviceWorker.getRegistration())?.waiting));

/**
 * Owner report (28 December 2026): on a slow network the page waited for the newest version and
 * did not open, though the browser had stored the game. The stored game opens at once; an update
 * is stored in the background, downloads only what changed, and is used from the next start.
 */
test('the stored game opens on a dead-slow network, and updates itself in the background', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const s = await site();
  try {
    await prepare(page);
    await page.goto(s.url);
    await opened(page);
    await stored(page);

    // A new version is out, but the network delivers nothing: the stored game opens.
    s.version = 2;
    s.stalled = true;
    await reopen(page);
    expect(await build(page)).toBe('1');

    // The network is back: the new version is stored in the background, and a later start uses it.
    s.stalled = false;
    s.wakeUp();
    s.assets = 0;
    for (let i = 0; i < 10 && (await build(page)) !== '2'; i++) {
      await page.waitForTimeout(2000);
      await reopen(page);
    }
    expect(await build(page)).toBe('2');
    // Speed pass 5: the old version stood back at once. It used to build its map first, only for
    // the reload to throw it away.
    await expect.poll(() => built(page)).toEqual(['2']);
    // Only what changed was downloaded: here none of the files that both versions share.
    expect(s.assets).toBe(0);

    // From then on it opens without a network too.
    s.stalled = true;
    await reopen(page);
    expect(await build(page)).toBe('2');
  } finally {
    s.close();
  }
});

/** Speed pass 5: a page whose newer version stays back must not wait for it. */
test('with another tab open the old version starts, and at once', async ({ page, context }) => {
  test.setTimeout(300_000);
  const s = await site();
  try {
    await prepare(page);
    await page.goto(s.url);
    await opened(page);
    await stored(page);
    s.version = 2;
    await reopen(page);
    // The newer version has been fetched and stored, and waits.
    await expect.poll(() => waits(page), { timeout: 60_000 }).toBe(true);

    const second = await context.newPage();
    await prepare(second);
    // The page's own time limit never comes: only the newer version's answer can start this one.
    await second.addInitScript(() => {
      const wait = window.setTimeout.bind(window);
      window.setTimeout = ((f: () => void, ms = 0) =>
        ms === 2000 ? 0 : wait(f, ms)) as typeof window.setTimeout;
    });
    await second.goto(s.url);
    await opened(second);
    expect(await build(second)).toBe('1');
    await expect.poll(() => built(second)).toEqual(['1']);

    // The first tab was left alone, and once it is closed the next start is the new version's.
    expect(await build(page)).toBe('1');
    await page.close();
    for (let i = 0; i < 5 && (await build(second)) !== '2'; i++) {
      await second.waitForTimeout(500);
      await reopen(second);
    }
    expect(await build(second)).toBe('2');
    await expect.poll(() => built(second)).toEqual(['2']);
  } finally {
    s.close();
  }
});

/**
 * Speed pass 5: a page that had started beside another tab reloaded by itself as soon as "Reload
 * now" was pressed in that tab, in the middle of a game and with all orders of the turn.
 */
test('"Reload now" in one tab leaves the game in another one alone', async ({ page, context }) => {
  test.setTimeout(300_000);
  const s = await site();
  try {
    await prepare(page);
    await page.goto(s.url);
    await opened(page);
    await stored(page);
    s.version = 2;
    await reopen(page);
    await startGame(page);
    await expect(page.getByTestId('update-banner')).toBeVisible({ timeout: 60_000 });

    const second = await context.newPage();
    await prepare(second);
    await second.goto(s.url);
    await opened(second);
    await startGame(second);
    await second.getByTestId('end-turn').click();
    await expect(second.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
    await second.evaluate(() => {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        document.documentElement.dataset['changed'] = 'yes';
      });
    });

    await page.getByTestId('update-banner').getByRole('button').click();
    await expect(page.locator('html')).toHaveAttribute('data-build', '2', { timeout: 40_000 });
    await opened(page);
    // The other tab has heard of it, and plays on with the version it began with.
    await expect(second.locator('html')).toHaveAttribute('data-changed', 'yes');
    expect(await build(second)).toBe('1');
    await expect(async () => {
      // (The report of the last turn may lie over the button.)
      await second.keyboard.press('Escape');
      await second.getByTestId('end-turn').click({ timeout: 2000 });
    }).toPass();
    await expect(second.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });
    // It changes when the player says so.
    await second.getByTestId('update-banner').getByRole('button').click();
    await expect(second.locator('html')).toHaveAttribute('data-build', '2', { timeout: 40_000 });
    await opened(second);
  } finally {
    s.close();
  }
});

/**
 * Speed pass 5: the site's delivery network may hand out the page of the version before beside the
 * new files. Stored together, they made a game that never opened again.
 */
test('a new version is not stored with the page of the version before', async ({ page }) => {
  test.setTimeout(300_000);
  const s = await site();
  /** Has the browser look for a new version, and says what came of it. */
  const update = () =>
    page.evaluate(async () => {
      const reg = (await navigator.serviceWorker.getRegistration())!;
      await reg.update();
      const next = reg.installing;
      if (!next) return reg.waiting ? 'installed' : 'none';
      return new Promise((tell) =>
        next.addEventListener('statechange', () => tell(next.state), { once: true }),
      );
    });
  try {
    await prepare(page);
    await page.goto(s.url);
    await opened(page);
    await stored(page);
    s.version = 2;
    s.latePage = true;
    expect(await update()).toBe('redundant');

    // The version before is whole: it opens, and without a network too.
    s.stalled = true;
    for (let i = 0; i < 2; i++) {
      await reopen(page);
      expect(await build(page)).toBe('1');
    }

    // The new page has come through: now the new version is stored and used.
    s.latePage = false;
    s.stalled = false;
    s.wakeUp();
    await expect.poll(update, { timeout: 60_000 }).toBe('installed');
    s.stalled = true;
    await reopen(page);
    expect(await build(page)).toBe('2');
    expect(await built(page)).toEqual(['2']);
  } finally {
    s.close();
  }
});
