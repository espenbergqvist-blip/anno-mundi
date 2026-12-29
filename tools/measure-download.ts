/**
 * npm run measure-download — Phase 16a (Build Prompt v3, Pillar G item 6): what a player
 * downloads, per map and graphics level, served from dist/ (run `npm run build` first).
 * - "To play": an empty browser opens the world and plays for 15 seconds on the 2D map and on
 *   the 3D map at Low, Medium and High. Counted as sent over the network (compressed), sorted
 *   into code, game data, map data, fonts, pictures, ground textures, sound and other.
 * - "Offline store": what the offline store adds afterwards, once (the files listed in sw.js).
 * Counted where it is sent, so that what the game's worker asks for is in it too.
 *   [--dist folder] another build than dist/   [--port 4176]   [--files] every file of each visit
 */
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { gzipSync } from 'node:zlib';
import { join, resolve } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const DIST = resolve(arg('dist', join(ROOT, 'dist')));
const PORT = Number(arg('port', '4176'));
const LIST = process.argv.includes('--files');
const MB = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`;
const kinds = [
  'code',
  'game data',
  'map data',
  'fonts',
  'pictures',
  'textures',
  'sound',
  'other',
] as const;
type Kind = (typeof kinds)[number];
function kindOf(url: string): Kind {
  const p = new URL(url).pathname;
  if (/\.(js|css|html)$|\/$/.test(p)) return 'code';
  if (/\/audio\//.test(p)) return 'sound';
  if (/_(albedo|normal)-[\w-]+\.jpg$/.test(p)) return 'textures';
  if (/\/assets\/.*\.json$/.test(p)) return 'game data';
  if (/\.(bin|gz)$|\.json$/.test(p)) return 'map data';
  if (/\.(ttf|woff2?)$/.test(p)) return 'fonts';
  if (/\.(jpg|jpeg|png|webp|svg)$/.test(p)) return 'pictures';
  return 'other';
}

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  build: { outDir: DIST },
  preview: { port: PORT, strictPort: true },
});
/** What has been sent since the visit began (the texts already compressed, as on the web). */
let sent: { url: string; bytes: number }[] = [];
server.httpServer.prependListener('request', (req: IncomingMessage, res: ServerResponse) => {
  const f = { url: `http://localhost:${PORT}${req.url}`, bytes: 0 };
  sent.push(f);
  for (const k of ['write', 'end'] as const) {
    const plain = res[k].bind(res) as (...a: unknown[]) => unknown;
    (res as unknown as Record<string, unknown>)[k] = (chunk: unknown, ...rest: unknown[]) => {
      if (typeof chunk === 'string' || chunk instanceof Uint8Array)
        f.bytes += Buffer.byteLength(chunk);
      return plain(chunk, ...rest);
    };
  }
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
  sent = [];
  await page.goto(`http://localhost:${PORT}/?notitle=1`);
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  // The first click starts the sound, as on the title screen.
  await page.mouse.click(960, 540);
  await page.waitForTimeout(15_000);
  const bytes = Object.fromEntries(kinds.map((k) => [k, 0])) as Record<Kind, number>;
  for (const f of sent) bytes[kindOf(f.url)] += f.bytes;
  const total = kinds.reduce((a, k) => a + bytes[k], 0);
  rows.push(
    `${label}: ${MB(total)} (${kinds
      .filter((k) => bytes[k] > 0)
      .map((k) => `${k} ${MB(bytes[k])}`)
      .join(', ')})`,
  );
  if (LIST)
    rows.push(
      ...sent
        .sort((a, b) => b.bytes - a.bytes)
        .map(
          (f) => `    ${String(f.bytes).padStart(9)}  ${kindOf(f.url)}: ${new URL(f.url).pathname}`,
        ),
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
