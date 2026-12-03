/**
 * npm run measure-download — Phase 16a (Build Prompt v3, Pillar G item 6): what a player
 * downloads, per map and graphics level, served from dist/ (run `npm run build` first).
 * - "To play": an empty browser opens the world and plays for 15 seconds on the 2D map and on
 *   the 3D map at Low, Medium and High. Counted as sent over the network (compressed), sorted
 *   into code, map data, pictures, ground textures, sound and other.
 * - "Offline store": what the offline store adds afterwards, once (the files listed in sw.js).
 * Chromium only (it reports sizes as sent).
 */
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const DIST = join(ROOT, 'dist');
const MB = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;
const kinds = ['code', 'map data', 'pictures', 'textures', 'sound', 'other'] as const;
type Kind = (typeof kinds)[number];
function kindOf(url: string): Kind {
  const p = new URL(url).pathname;
  if (/\.(js|css|html)$|\/$/.test(p)) return 'code';
  if (/\/audio\//.test(p)) return 'sound';
  if (/_(albedo|normal)-[\w-]+\.jpg$/.test(p)) return 'textures';
  if (/\.(bin|gz)$|\.json$/.test(p)) return 'map data';
  if (/\.(jpg|jpeg|png|webp|svg)$/.test(p)) return 'pictures';
  return 'other';
}

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4176, strictPort: true },
});
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const rows: string[] = [];
for (const [label, map, graphics] of [
  ['2D map', '2d', 'auto'],
  ['3D map, Low', '3d', 'low'],
  ['3D map, Medium', '3d', 'medium'],
  ['3D map, High', '3d', 'high'],
] as const) {
  // The offline store is left out here and counted on its own below.
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    serviceWorkers: 'block',
  });
  await ctx.addInitScript(
    (v) => window.localStorage.setItem('anno-mundi.settings', v),
    JSON.stringify({ map, graphics }),
  );
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  const urls = new Map<string, string>();
  const bytes = Object.fromEntries(kinds.map((k) => [k, 0])) as Record<Kind, number>;
  cdp.on('Network.responseReceived', (e: { requestId: string; response: { url: string } }) =>
    urls.set(e.requestId, e.response.url),
  );
  cdp.on('Network.loadingFinished', (e: { requestId: string; encodedDataLength: number }) => {
    const u = urls.get(e.requestId);
    if (u?.startsWith('http')) bytes[kindOf(u)] += e.encodedDataLength;
  });
  await page.goto('http://localhost:4176/?notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  // The first click starts the sound, as on the title screen.
  await page.mouse.click(960, 540);
  await page.waitForTimeout(15_000);
  const total = kinds.reduce((a, k) => a + bytes[k], 0);
  rows.push(
    `${label}: ${MB(total)} (${kinds
      .filter((k) => bytes[k] > 0)
      .map((k) => `${k} ${MB(bytes[k])}`)
      .join(', ')})`,
  );
  await ctx.close();
}

// The offline store: every file listed in the built service worker, as sent compressed (code and
// data are compressed by the web server; pictures and sound already are).
const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
const shell = JSON.parse(/const SHELL = (\[.*?\]);/s.exec(sw)![1]!) as string[];
let store = 0;
for (const f of shell) {
  if (f === './') continue;
  const path = join(DIST, f);
  store += /\.(js|css|html|json|svg|webmanifest|bin)$/.test(f)
    ? gzipSync(readFileSync(path)).length
    : statSync(path).size;
}
rows.push(
  `Offline store (once, in the background after the first start; every level): ${MB(store)} in ${shell.length - 1} files`,
);
for (const r of rows) console.log(r);
await browser.close();
server.httpServer.close();
