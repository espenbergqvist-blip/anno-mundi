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

type Season = 'spring' | 'summer' | 'autumn' | 'winter';
/** A shot may preview a season (display only): the season's colours and its snow (north, south). */
const SHOTS: {
  name: string;
  where: [number, number];
  ppt: number;
  /** Display switches for the shot (see debugGfx in the 3D view), reset afterwards. */
  gfx?: Record<string, unknown>;
  season?: Season;
  snow?: [number, number];
}[] = [
  { name: 'sacked', where: at(22.95, 40.64), ppt: 300, gfx: { ruins: 0.3 } },
  { name: 'rebuilding', where: at(22.95, 40.64), ppt: 300, gfx: { ruins: 4 } },
  { name: 'siege_camp', where: at(22.95, 40.64), ppt: 220, gfx: { siege: 'thessaloniki' } },
  { name: 'troubled', where: at(22.95, 40.64), ppt: 200, gfx: { prosperity: 0 } },
  { name: 'thriving', where: at(22.95, 40.64), ppt: 200, gfx: { prosperity: 3 } },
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
  // Seasons and weather (Phase 14a task 5).
  {
    name: 'seasons_balkans_summer',
    where: at(22.5, 44.6),
    ppt: 24,
    season: 'summer',
    snow: [-1, 1],
  },
  {
    name: 'seasons_balkans_autumn',
    where: at(22.5, 44.6),
    ppt: 24,
    season: 'autumn',
    snow: [-1, -1],
  },
  {
    name: 'seasons_balkans_winter',
    where: at(22.5, 44.6),
    ppt: 24,
    season: 'winter',
    snow: [1, -1],
  },
  {
    name: 'seasons_forest_winter',
    where: at(25.5, 46.5),
    ppt: 160,
    season: 'winter',
    snow: [2, -1],
  },
  {
    name: 'seasons_forest_autumn',
    where: at(25.5, 46.5),
    ppt: 160,
    season: 'autumn',
    snow: [-1, -1],
  },
  { name: 'seasons_north_winter', where: at(20, 65), ppt: 40, season: 'winter', snow: [2, -1] },
  { name: 'seasons_aurora', where: at(20, 65.5), ppt: 20, season: 'winter', snow: [2, -1] },
  { name: 'seasons_sahara_summer', where: at(9, 25), ppt: 48, season: 'summer', snow: [-1, 1] },
  { name: 'seasons_river_winter', where: at(31.2, 30.6), ppt: 48, season: 'winter', snow: [1, -1] },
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
    if (s.season) {
      const [season, north, south] = [s.season, s.snow?.[0] ?? -1, s.snow?.[1] ?? -1] as const;
      await page.evaluate(
        ([season, north, south]) => {
          const v = (
            window as unknown as {
              __anno: {
                view: {
                  setSnow(l: { north: number; south: number }): void;
                  setSeason?(s: string): void;
                  debugGfx(o: { fog?: boolean }): void;
                };
              };
            }
          ).__anno.view;
          // The whole land in sight, so the season shows everywhere (pictures only).
          v.debugGfx({ fog: false });
          v.setSeason?.(season);
          v.setSnow({ north, south });
        },
        [season, north, south] as const,
      );
      // The season blends in over a few seconds.
      await page.waitForTimeout(2000);
    }
    await page.waitForTimeout(2500);
    await page.screenshot({ path: join(OUT, `${s.name}.png`) });
    if (s.gfx)
      await page.evaluate(() =>
        (window as unknown as Gfx).__anno.view.debugGfx({
          ruins: null,
          prosperity: null,
          siege: null,
        }),
      );
    console.log(s.name);
  }
} finally {
  await browser.close();
  await server.httpServer.close();
}
