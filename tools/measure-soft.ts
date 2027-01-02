/**
 * npm run measure-soft — Phase 18a: frame times of the 3D map drawn WITHOUT a graphics chip (the
 * software renderer of the browser tests). A stand-in for a very weak computer: it shows which
 * parts of the picture cost most. Serves dist/ (run `npm run build` first); about a minute.
 *   --port 4221 · --graphics low|medium|high|auto · --parts (switch parts off one at a time)
 *   --dist <folder> (another build than dist/)
 */
import { chromium } from '@playwright/test';
import { join, resolve } from 'node:path';
import { preview } from 'vite';
import { ROOT } from './lib/loadData.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const port = Number(arg('port', '4221'));
const graphics = arg('graphics', 'auto');
const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  build: { outDir: resolve(arg('dist', join(ROOT, 'dist'))) },
  preview: { port, strictPort: true },
});
const browser = await chromium.launch({
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--enable-webgl',
    '--mute-audio',
  ],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
// (tsx wraps functions in a helper the page does not have.)
await page.addInitScript('globalThis.__name = (f) => f');
page.setDefaultTimeout(120_000);
await page.addInitScript(
  (g) => localStorage.setItem('anno-mundi.settings', JSON.stringify({ graphics: g })),
  graphics,
);
await page.goto(`http://localhost:${port}/?scenario=regional_slice&notitle=1`);
await page.getByTestId('faction-byzantium').check();
await page.getByTestId('start-game').click();
type View = { centerOn(c: number, r: number, z: number): void; debugGfx(o: object): void };
type Win = { __anno?: { view?: View } };
await page.waitForFunction(() => !!(window as unknown as Win).__anno?.view, null, {
  timeout: 60_000,
});
await page.waitForTimeout(3000);
// The map is built and drawn once before measuring.
await page.evaluate(
  () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
);
const ms = async (gfx: object | null, zoom: number): Promise<number> =>
  page.evaluate(
    async ([o, z]) => {
      const v = (window as unknown as Win).__anno!.view!;
      if (o) v.debugGfx(o as object);
      v.centerOn(830, 123, z as number);
      const wait = () => new Promise<number>((r) => requestAnimationFrame(r));
      // Everything near is built first.
      const start = performance.now();
      while (performance.now() - start < 1500) await wait();
      // The average: without a graphics chip frames come in bursts.
      const from = await wait();
      let last = from;
      let n = 0;
      while (last - from < 6000 || n < 3) {
        last = await wait();
        n++;
      }
      return (last - from) / n;
    },
    [gfx, zoom] as const,
  );
const line = async (name: string, gfx: object | null) =>
  console.log(
    `${name.padEnd(22)} close ${(await ms(gfx, 40)).toFixed(0).padStart(5)} ms · middle ${(await ms(null, 14)).toFixed(0).padStart(5)} ms`,
  );
await ms(null, 40);
if (process.argv.includes('--parts')) {
  await line('all, scale 1', { dpr: 1 });
  await line('without ground', { terrain: false });
  await line('without sea', { terrain: true, water: false });
  await line('without borders', { water: true, borders: false });
  await line('without clouds', { borders: true, clouds: false });
  await line('plain finish', { clouds: true, post: false });
  await line('without trees', { trees: false });
  await line('without shadows', { trees: true, shadows: false });
} else await line(`graphics ${graphics}`, null);
await browser.close();
await server.close();
