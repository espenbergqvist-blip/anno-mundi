import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
};

/**
 * Owner report (28 December 2026): on a slow network the page waited for the newest version and
 * did not open, though the browser had stored the game. The stored game opens at once; an update
 * is stored in the background, downloads only what changed, and is used from the next start.
 */
test('the stored game opens on a dead-slow network, and updates itself in the background', async ({
  page,
}) => {
  test.setTimeout(180_000);
  let version = 1;
  let stalled = false;
  let assets = 0;
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url!, 'http://x').pathname);
    const file = join('dist', path === '/' ? 'index.html' : path);
    if (stalled) return; // (never answers)
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    if (path.startsWith('/assets/')) assets++;
    let body: Buffer = readFileSync(file);
    if (file.endsWith('index.html'))
      body = Buffer.from(body.toString().replace('<html', `<html data-build="${version}"`));
    if (path === '/sw.js')
      body = Buffer.from(
        body.toString().replace(/const VERSION = '/, `const VERSION = '${version}-`),
      );
    const type = TYPES[extname(file)] ?? 'application/octet-stream';
    if (type === 'application/octet-stream') {
      res.writeHead(200, { 'content-type': type }).end(body);
      return;
    }
    res.writeHead(200, { 'content-type': type, 'content-encoding': 'gzip' }).end(gzipSync(body));
  });
  await new Promise<void>((ok) => server.listen(0, 'localhost', ok));
  const url = `http://localhost:${(server.address() as AddressInfo).port}/?scenario=regional_slice&notitle=1`;
  const build = () => page.evaluate(() => document.documentElement.dataset['build']);
  const opened = () =>
    expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 40_000 });
  try {
    await page.addInitScript(() =>
      localStorage.setItem('anno-mundi.settings', JSON.stringify({ map: '2d', pacing: 2 })),
    );
    await page.goto(url);
    await opened();
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, {
      timeout: 60_000,
    });

    // A new version is out, but the network delivers nothing: the stored game opens.
    version = 2;
    stalled = true;
    await page.reload();
    await opened();
    expect(await build()).toBe('1');

    // The network is back: the new version is stored in the background, and a later start uses it.
    stalled = false;
    server.closeAllConnections();
    assets = 0;
    for (let i = 0; i < 10 && (await build()) !== '2'; i++) {
      await page.waitForTimeout(2000);
      await page.reload();
      await opened();
    }
    expect(await build()).toBe('2');
    // Only what changed was downloaded: here none of the files that both versions share.
    expect(assets).toBe(0);

    // From then on it opens without a network too.
    stalled = true;
    await page.reload();
    await opened();
    expect(await build()).toBe('2');
  } finally {
    server.closeAllConnections();
    server.close();
  }
});
