/**
 * npm run landscape-shots [-- --out dir] [-- --only name] — pictures of the 3D map at fixed places
 * and zooms, to judge trees, towns and seasons (Phase 14a). Run `npm run build` first.
 * Writes docs/mockups/phase14a/<name>.png unless --out is given.
 */
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? process.argv[outArg + 1]! : join(ROOT, 'docs/mockups/phase14a');
const onlyArg = process.argv.indexOf('--only');
const ONLY = onlyArg > 0 ? process.argv[onlyArg + 1]!.split(',') : null;

/** Tile column and row from longitude and latitude (0.25° tiles from 72° N). */
const at = (lon: number, lat: number): [number, number] => [(lon + 180) * 4, (72 - lat) * 4];

const SHOTS: {
  name: string;
  where: [number, number];
  ppt: number;
  /** Display switches for the shot (see debugGfx in the 3D view), reset afterwards. */
  gfx?: Record<string, unknown>;
}[] = [
  { name: 'sacked', where: at(22.95, 40.64), ppt: 300, gfx: { ruins: 0.3 } },
  { name: 'rebuilding', where: at(22.95, 40.64), ppt: 300, gfx: { ruins: 4 } },
  { name: 'balkans_close', where: at(22.3, 43.4), ppt: 160 },
  { name: 'town_close', where: at(22.9, 42.8), ppt: 400 },
  { name: 'thessaloniki_close', where: at(22.95, 40.64), ppt: 300 },
  { name: 'cairo_close', where: at(31.25, 30.05), ppt: 300 },
  { name: 'novgorod_close', where: at(31.27, 58.52), ppt: 300 },
  { name: 'kaifeng_close', where: at(114.3, 34.8), ppt: 300 },
  { name: 'balkans_near', where: at(22.5, 42.6), ppt: 48 },
  { name: 'balkans_mid', where: at(23, 42), ppt: 16 },
  { name: 'scandinavia_near', where: at(15, 61), ppt: 48 },
  { name: 'italy_near', where: at(12.5, 42.5), ppt: 48 },
  { name: 'congo_near', where: at(22, 0), ppt: 48 },
  { name: 'savanna_near', where: at(35, -3), ppt: 48 },
  { name: 'nile_close', where: at(31.2, 27.2), ppt: 160 },
  { name: 'forest_close', where: at(25.5, 46.5), ppt: 160 },
  { name: 'constantinople_near', where: at(28.9, 41.0), ppt: 48 },
];

mkdirSync(OUT, { recursive: true });
const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4175, strictPort: true },
});
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.goto('http://localhost:4175/?notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('start-game').click();
  await page.waitForSelector('[data-testid="start-game"]', { state: 'detached' });
  await page.waitForTimeout(2500);
  for (const s of SHOTS) {
    if (ONLY && !ONLY.includes(s.name)) continue;
    await page.evaluate(
      ([c, r, p]) =>
        (
          window as unknown as {
            __anno: { view: { centerOn(c: number, r: number, p: number): void } };
          }
        ).__anno.view.centerOn(c, r, p),
      [s.where[0], s.where[1], s.ppt] as const,
    );
    type Gfx = { __anno: { view: { debugGfx(o: Record<string, unknown>): void } } };
    if (s.gfx)
      await page.evaluate((g) => (window as unknown as Gfx).__anno.view.debugGfx(g), s.gfx);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(OUT, `${s.name}.png`) });
    if (s.gfx?.['ruins'] !== undefined)
      await page.evaluate(() => (window as unknown as Gfx).__anno.view.debugGfx({ ruins: null }));
    console.log(s.name);
  }
} finally {
  await browser.close();
  await server.httpServer.close();
}
