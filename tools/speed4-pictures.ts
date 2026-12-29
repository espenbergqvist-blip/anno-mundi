/**
 * Speed search 4: do two builds draw the same pictures? Loads the same save in both, stops the
 * map's clock, photographs the same places and counts the points that differ.
 *   npx tsx tools/speed4-pictures.ts --save file.json.gz --old folder --new folder --to folder
 *     [--map 2d] [--graphics high] [--view trade] [--only home-wide,alps]
 */
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { gunzipSync, strFromU8 } from 'fflate';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const save = resolve(arg('save', ''));
const to = resolve(arg('to', '.'));
const map = arg('map', '3d');
const graphics = arg('graphics', 'high');
const only = arg('only', '');
/** The keys of the map views (political, faith, trade). */
const VIEWS: Record<string, string> = { political: 'p', faith: 'q', trade: 'r' };
const base = Number(arg('port', '4392'));
mkdirSync(to, { recursive: true });
const st = (
  JSON.parse(strFromU8(gunzipSync(readFileSync(save)))) as {
    state: {
      meta: { turn: number };
      settlements: Record<string, { rioting?: boolean; siege?: unknown; owner: string }>;
      players: { factionId: string }[];
    };
  }
).state;
const me = st.players[0]!.factionId;
const own = Object.keys(st.settlements)
  .filter((id) => st.settlements[id]!.owner === me)
  .sort();
const riot = own.find((id) => st.settlements[id]!.rioting);
const siege = Object.keys(st.settlements)
  .sort()
  .find((id) => st.settlements[id]!.siege);
interface V {
  centerOn(c: number, r: number, p?: number): void;
  setPathPreview(p: unknown): void;
}
type W = { __anno: { view: V; centerOn(id: string): void }; __stop?: number };

async function shoot(name: string, dist: string, port: number): Promise<Record<string, Buffer>> {
  const server = await preview({
    configFile: join(ROOT, 'packages/app/vite.config.ts'),
    build: { outDir: resolve(dist) },
    preview: { port, strictPort: true },
  });
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-gpu', '--ignore-gpu-blocklist'],
  });
  const c = await browser.newContext({
    viewport: { width: 1200, height: 760 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  await c.addInitScript('globalThis.__name = (f) => f');
  await c.addInitScript(() => {
    // The map's clock stands still, and is moved on by hand: every wave, cloud and bird is then in
    // the same place in both builds.
    const raf = window.requestAnimationFrame.bind(window);
    (window as unknown as W).__stop = 5_000_000;
    window.requestAnimationFrame = (f) => raf(() => f((window as unknown as W).__stop!));
  });
  await c.addInitScript(
    (s) => localStorage.setItem('anno-mundi.settings', s),
    JSON.stringify({ map, graphics, advisor: false }),
  );
  const page = await c.newPage();
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  await page.goto(`http://localhost:${port}/`);
  await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('title-load').click();
  await page.getByTestId('import-file').setInputFiles(save);
  await page.waitForFunction(
    (t) =>
      (document.querySelector('[data-testid="turn"]')?.textContent ?? '').startsWith(`Turn ${t}`),
    st.meta.turn,
    { timeout: 120_000 },
  );
  await page.waitForTimeout(3500);
  const key = VIEWS[arg('view', '')];
  if (key) {
    await page.locator('canvas[aria-label="World map"]').focus();
    await page.keyboard.press(key);
    await page.waitForTimeout(1500);
  }
  await page.addStyleTag({
    content:
      '.app > *:not(.mapHost) { visibility: hidden !important; } .app > *:not(.mapHost) * { visibility: hidden !important; }',
  });
  const pics: Record<string, Buffer> = {};
  const at = async (label: string, go: () => Promise<unknown>, ms = 2200) => {
    if (only && !only.split(',').includes(label)) return;
    await go();
    await page.waitForTimeout(ms / 2);
    for (let i = 0; i < 6; i++) {
      await page.evaluate(() => {
        (window as unknown as W).__stop! += 1000;
      });
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(ms / 2);
    pics[label] = await page.screenshot({ path: join(to, `${label}-${name}.png`) });
  };
  const look = (page: Page, id: string, ppt: number) =>
    page.evaluate(
      ([i, p]) => {
        const a = (window as unknown as W).__anno;
        a.centerOn(String(i));
        const cam = (a.view as unknown as { getCamera(): { cx: number; cy: number } }).getCamera();
        a.view.centerOn(cam.cx - 0.5, cam.cy - 0.5, Number(p));
      },
      [id, ppt] as const,
    );
  const home = own.includes('constantinople') ? 'constantinople' : own[0]!;
  await at(
    'whole-world',
    () => page.evaluate(() => (window as unknown as W).__anno.view.centerOn(760, 200, 1)),
    1500,
  );
  await at('home-wide', () => look(page, home, 5), 1500);
  await at('home-middle', () => look(page, home, 12), 4000);
  await at('home-near', () => look(page, home, 40), 4000);
  await at('home-close', () => look(page, home, 110), 2500);
  await at('china-rivers', () => look(page, 'kaifeng', 30), 4000);
  await at('alps', () => look(page, 'milan', 30), 4000);
  if (riot) await at('riot', () => look(page, riot, 60), 3000);
  if (siege) await at('siege', () => look(page, siege, 60), 3000);
  await at(
    'route',
    () =>
      page.evaluate(() => {
        const v = (window as unknown as W).__anno.view;
        const cam = (v as unknown as { getCamera(): { cx: number; cy: number } }).getCamera();
        const tiles = Array.from({ length: 14 }, (_, i) => ({
          col: Math.floor(cam.cx) - 7 + i,
          row: Math.floor(cam.cy) + (i % 3) - 1,
        }));
        v.setPathPreview({
          tiles,
          reachable: 6,
          attack: true,
          turns: tiles.map((_, i) => 1 + Math.floor(i / 3)),
          dangerFrom: 11,
        });
      }),
    900,
  );
  await browser.close();
  await server.close();
  if (problems.length) console.log(name, 'PROBLEMS', problems.slice(0, 6));
  return pics;
}

const old = await shoot('old', arg('old', join(ROOT, 'dist')), base);
const now = await shoot('new', arg('new', ''), base + 1);
const again = process.argv.includes('--again')
  ? await shoot('again', arg('old', join(ROOT, 'dist')), base + 2)
  : null;
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();
await page.addInitScript('globalThis.__name = (f) => f');
await page.goto('about:blank');
const compare = (a: Buffer, b: Buffer) =>
  page.evaluate(
    async ([x, y]) => {
      const load = async (s: string) => {
        const im = new Image();
        im.src = `data:image/png;base64,${s}`;
        await im.decode();
        const c = document.createElement('canvas');
        c.width = im.width;
        c.height = im.height;
        const g = c.getContext('2d')!;
        g.drawImage(im, 0, 0);
        return g.getImageData(0, 0, im.width, im.height).data;
      };
      const [p, q] = [await load(x!), await load(y!)];
      let some = 0;
      let clear = 0;
      let worst = 0;
      for (let i = 0; i < p.length; i += 4) {
        const d = Math.max(
          Math.abs(p[i]! - q[i]!),
          Math.abs(p[i + 1]! - q[i + 1]!),
          Math.abs(p[i + 2]! - q[i + 2]!),
        );
        if (d) some++;
        if (d > 24) clear++;
        if (d > worst) worst = d;
      }
      const n = p.length / 4;
      return {
        some: Math.round((some / n) * 10000) / 100,
        clear: Math.round((clear / n) * 10000) / 100,
        worst,
      };
    },
    [a.toString('base64'), b.toString('base64')] as const,
  );
const lines: string[] = [];
for (const k of Object.keys(old)) {
  const d = await compare(old[k]!, now[k]!);
  const e = again ? await compare(old[k]!, again[k]!) : null;
  lines.push(
    `${k.padEnd(14)} old/new: ${d.some}% of points differ, ${d.clear}% clearly, worst ${d.worst}${e ? ` | old/old: ${e.some}%, ${e.clear}%, worst ${e.worst}` : ''}`,
  );
}
console.log(lines.join('\n'));
writeFileSync(join(to, 'result.txt'), lines.join('\n'));
await browser.close();
process.exit(0);
