import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
};

/** The built game as a site of its own, whose version and network the test changes as it goes. */
async function site() {
  const s = {
    version: 1,
    /** The network delivers nothing. */
    stalled: false,
    /** Requests for the files that all versions here share. */
    assets: 0,
    url: '',
    wakeUp: () => server.closeAllConnections(),
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
    const file = join('dist', path === '/' ? 'index.html' : path);
    if (s.stalled) return; // (never answers)
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    if (path.startsWith('/assets/')) s.assets++;
    let body: Buffer = readFileSync(file);
    if (file.endsWith('index.html'))
      body = Buffer.from(body.toString().replace('<html', `<html data-build="${s.version}"`));
    if (path === '/sw.js')
      body = Buffer.from(
        body.toString().replace(/const VERSION = '/, `const VERSION = '${s.version}-`),
      );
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

/** The 2D map, and a note in the tab of every version of the game that builds a map in it. */
const prepare = (page: Page) =>
  page.addInitScript(() => {
    localStorage.setItem('anno-mundi.settings', JSON.stringify({ map: '2d', pacing: 2 }));
    new MutationObserver((_, watch) => {
      if (!document.querySelector('.mapHost canvas')) return;
      watch.disconnect();
      const before = JSON.parse(sessionStorage.getItem('built') ?? '[]') as string[];
      const now = document.documentElement.dataset['build'] ?? '';
      sessionStorage.setItem('built', JSON.stringify([...before, now]));
    }).observe(document, { childList: true, subtree: true });
  });
const build = (page: Page) => page.evaluate(() => document.documentElement.dataset['build']);
const opened = (page: Page) =>
  expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 40_000 });
/** Opens the page again; afterwards `built` holds the versions that built a map since. */
async function reopen(page: Page) {
  await page.evaluate(() => sessionStorage.removeItem('built'));
  await page.reload();
  await opened(page);
}
const built = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem('built') ?? '[]') as string[]);

/**
 * Owner report (28 December 2026): on a slow network the page waited for the newest version and
 * did not open, though the browser had stored the game. The stored game opens at once; an update
 * is stored in the background, downloads only what changed, and is used from the next start.
 */
test('the stored game opens on a dead-slow network, and updates itself in the background', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const s = await site();
  try {
    await prepare(page);
    await page.goto(s.url);
    await opened(page);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
      timeout: 60_000,
    });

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
  test.setTimeout(180_000);
  const s = await site();
  try {
    await prepare(page);
    await page.goto(s.url);
    await opened(page);
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
      timeout: 60_000,
    });
    s.version = 2;
    await reopen(page);
    // The newer version has been fetched and stored, and waits.
    await expect
      .poll(
        () =>
          page.evaluate(async () =>
            Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
          ),
        { timeout: 60_000 },
      )
      .toBe(true);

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
