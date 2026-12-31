/**
 * npx tsx tools/name-shots.ts [--out dir] [--only a,b] [--port n] [--realm id] [--map 2d] —
 * pictures of the names on the map (owner request, 31 December 2026) in the real game, watched by
 * an observer who knows the whole world, or played as one realm (`--realm`), who does not. Run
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
const REALM = arg('realm');
const MAP = arg('map') ?? '3d';

/** Name, longitude, latitude, pixels per tile, political view, turn of the camera. */
const SHOTS: [string, number, number, number, boolean?, number?][] = [
  ['far_atlantic', -20, 25, 3.1],
  ['far_asia', 95, 30, 3.1],
  ['far_asia_political', 95, 30, 3.1, true],
  ['far_americas', -85, 5, 3.1],
  ['far_pacific', 175, -5, 3.1],
  ['continent_europe', 14, 48, 7],
  ['continent_europe_political', 14, 48, 7, true],
  ['continent_middle_east', 45, 32, 7],
  ['continent_middle_east_political', 45, 32, 7, true],
  ['continent_china', 110, 33, 7],
  ['continent_india', 80, 21, 8],
  ['continent_africa', 5, 14, 6],
  ['continent_southeast_asia', 110, 5, 7],
  ['country_andes', -76, -8, 14],
  ['country_west_africa', -3, 11, 12],
  ['country_italy', 12.5, 43, 18],
  ['country_italy_political', 12.5, 43, 18, true],
  ['country_britain', -3, 53.5, 18],
  ['country_egypt', 31, 28, 18],
  ['country_anatolia', 32, 39, 16, true],
  ['country_japan', 136, 36, 18],
  ['country_mexico', -98, 19, 16],
  ['country_turned', 20, 45, 16, false, 0.6],
  ['country_vietnam', 105, 19, 20],
  ['country_ife', 5, 7.5, 30],
  ['near_rhine', 7.6, 49.6, 42],
  ['near_nile', 31.2, 28.5, 42],
  ['near_alps', 9.5, 46.4, 42],
  ['town_rome', 12.5, 41.9, 200],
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
  flyTo?(s: { col: number; row: number; ppt: number; yaw?: number }[], o: object): void;
  debugNames?(): { text: string }[];
  getStats(): { avgFps: number; worstFrameMs: number };
  resetStats(): void;
}
type Win = { __anno: { view: View } };
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  if (MAP === '2d')
    await page.addInitScript(() =>
      localStorage.setItem('anno-mundi.settings', JSON.stringify({ map: '2d' })),
    );
  await page.goto(`http://localhost:${PORT}/?notitle=1`);
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId(REALM ? `faction-${REALM}` : 'faction-observe').check();
  await page.getByTestId('start-game').click();
  await page.waitForSelector('[data-testid="start-game"]', { state: 'detached' });
  await page.waitForTimeout(4000);
  let political = false;
  for (const [name, lon, lat, ppt, tinted = false, yaw] of SHOTS) {
    if (ONLY && !ONLY.some((o) => name.startsWith(o))) continue;
    if (tinted !== political) {
      await page.keyboard.press('p');
      political = tinted;
    }
    await page.evaluate(
      ([c, r, p, yaw]) => {
        const v = (window as unknown as Win).__anno.view;
        if (yaw && v.flyTo) v.flyTo([{ col: c, row: r, ppt: p, yaw }], { sec: 0.2 });
        else {
          v.flyTo?.([{ col: c, row: r, ppt: p, yaw: 0 }], { sec: 0.05 });
          if (!v.flyTo) v.centerOn(c, r, p);
        }
      },
      [(lon + 180) * 4, (72 - lat) * 4, ppt, yaw ?? 0] as const,
    );
    await page.waitForTimeout(2500);
    await page.screenshot({
      path: join(OUT, `${name}.jpg`),
      type: 'jpeg',
      quality: 86,
    });
    console.log(name);
  }
} finally {
  await browser.close();
  await server.httpServer.close();
}
