/**
 * npx tsx tools/view-shots.ts [--out dir] [--only a,b] [--port n] [--map 2d] [--colour-blind] —
 * pictures of the map's views (owner request, 31 December 2026) in the real game: realms, relations,
 * faiths and cultures, the realm under the pointer lit up, and the list of views. Run
 * `npm run build` first.
 */
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : null;
};
const OUT = arg('out') ?? join(ROOT, 'docs/mockups/mapnames');
const ONLY = arg('only')?.split(',');
const PORT = Number(arg('port') ?? 4275);
const MAP = arg('map') ?? '3d';
const colourBlind = process.argv.includes('--colour-blind');
const tag = `${MAP === '2d' ? '2d_' : ''}${colourBlind ? 'colourblind_' : ''}`;

/** Name, longitude, latitude, pixels per tile, the view's key, where the pointer rests, a click. */
const SHOTS: {
  name: string;
  at: [number, number, number];
  key?: string;
  point?: [number, number];
  click?: [number, number];
  menu?: boolean;
}[] = [
  { name: 'view_land_lit', at: [24, 42, 9], point: [31, 39.5] },
  { name: 'view_land_lit_country', at: [12.5, 45, 20], point: [11, 48.5] },
  { name: 'view_realms_lit', at: [24, 42, 9], key: 'p', point: [31, 39.5] },
  { name: 'view_relations', at: [28, 40, 8], key: '1', point: [44, 33] },
  { name: 'view_relations_far', at: [30, 35, 3.1], key: '1' },
  { name: 'view_relations_other', at: [28, 40, 8], key: '1', click: [31, 30.3], point: [36, 33] },
  { name: 'view_faiths', at: [28, 40, 8], key: 'q', point: [31, 28] },
  { name: 'view_cultures', at: [18, 44, 8], key: '2', point: [2.5, 47.5] },
  { name: 'view_cultures_far', at: [30, 35, 3.1], key: '2' },
  { name: 'view_menu', at: [18, 44, 8], menu: true },
];

mkdirSync(OUT, { recursive: true });
const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: PORT, strictPort: true },
});
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
});
interface View {
  centerOn(c: number, r: number, p: number): void;
  screenPositionOfTile(c: number, r: number): { x: number; y: number };
}
type Win = { __anno: { view: View } };
const tile = (lon: number, lat: number) => [(lon + 180) * 4, (72 - lat) * 4] as const;
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  await page.addInitScript((s) => localStorage.setItem('anno-mundi.settings', JSON.stringify(s)), {
    map: MAP,
    colourBlind,
  });
  await page.goto(`http://localhost:${PORT}/?notitle=1`);
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('start-game').click();
  await page.waitForSelector('[data-testid="start-game"]', { state: 'detached' });
  await page.waitForTimeout(4000);
  const screenOf = (lon: number, lat: number) =>
    page.evaluate(
      ([c, r]) => (window as unknown as Win).__anno.view.screenPositionOfTile(c, r),
      tile(lon, lat),
    );
  for (const s of SHOTS) {
    if (ONLY && !ONLY.some((o) => s.name.startsWith(o))) continue;
    await page.mouse.move(800, 20);
    if (s.key) await page.keyboard.press(s.key);
    await page.evaluate(([c, r, p]) => (window as unknown as Win).__anno.view.centerOn(c, r, p), [
      ...tile(s.at[0], s.at[1]),
      s.at[2],
    ] as const);
    await page.waitForTimeout(1800);
    if (s.click) {
      const p = await screenOf(...s.click);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(600);
    }
    if (s.point) {
      const p = await screenOf(...s.point);
      await page.mouse.move(p.x, p.y, { steps: 4 });
    }
    if (s.menu) await page.getByTestId('map-menu').click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(OUT, `${tag}${s.name}.jpg`), type: 'jpeg', quality: 86 });
    if (s.menu) await page.keyboard.press('Escape');
    if (s.key) await page.keyboard.press(s.key);
    console.log(s.name);
  }
} finally {
  await browser.close();
  await server.httpServer.close();
}
