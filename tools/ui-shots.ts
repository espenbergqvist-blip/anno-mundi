/**
 * npm run ui-shots — photographs the main windows in every look (Phase 12a), for review and the
 * phase report's before-and-after pictures. Run `npm run build` first.
 *   npx tsx tools/ui-shots.ts [outDir] [--themes lacquer,vellum,clean] [--ui 75,200]
 * Phase 12b: --ui photographs each look at the given interface sizes (file names gain _75 etc.);
 * --readable switches the readable font on (file names gain _readable).
 * Uses the 2D map so headless machines without WebGL 2 give the same pictures.
 */
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const out =
  process.argv[2] && !process.argv[2].startsWith('--')
    ? process.argv[2]
    : join(ROOT, 'docs/mockups/phase12a/shots');
const ti = process.argv.indexOf('--themes');
const themes = ti > 0 ? process.argv[ti + 1]!.split(',') : ['lacquer', 'vellum', 'clean'];
const ui = process.argv.indexOf('--ui');
const sizes = ui > 0 ? process.argv[ui + 1]!.split(',').map(Number) : [100];
const readableFont = process.argv.includes('--readable');
mkdirSync(out, { recursive: true });

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4183, strictPort: true },
});
const browser = await chromium.launch();
const errors: string[] = [];

async function shot(page: Page, name: string) {
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(out, `${name}.png`) });
}

for (const [th, uiPct] of themes.flatMap((t) => sizes.map((u) => [t, u] as const))) {
  const theme = `${uiPct === 100 ? th : `${th}_${uiPct}`}${readableFont ? '_readable' : ''}`;
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => errors.push(`${theme}: ${e.message}`));
  await page.addInitScript(
    ([t, u, r]) => {
      localStorage.setItem(
        'anno-mundi.settings',
        JSON.stringify({
          map: '2d',
          theme: t,
          uiPct: u,
          readableFont: r,
          scrollPct: 100,
          pacing: 2,
        }),
      );
    },
    [th, uiPct, readableFont] as const,
  );
  // The front door: the title menu and the realm chooser.
  await page.goto('http://localhost:4183/?scenario=regional_slice');
  await page.getByTestId('title-new').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(3000);
  await shot(page, `${theme}_title`);
  await page.getByTestId('title-new').click();
  await page.getByTestId('realm-fatimids').click();
  await shot(page, `${theme}_chooser`);
  await page.goto('http://localhost:4183/?scenario=regional_slice&notitle=1');
  await page.getByTestId('start-game').waitFor({ timeout: 60_000 });
  await shot(page, `${theme}_newgame`);
  await page.getByTestId('start-game').click();
  await page.getByTestId('end-turn').waitFor({ timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  // Constantinople's window.
  await page.evaluate(() =>
    (window as unknown as { __anno: { centerOn(id: string): void } }).__anno.centerOn(
      'constantinople',
    ),
  );
  await page.waitForTimeout(800);
  const pos = await page.evaluate(() =>
    (
      window as unknown as {
        __anno: { screenPositionOf(id: string): { x: number; y: number } | null };
      }
    ).__anno.screenPositionOf('constantinople'),
  );
  if (pos) await page.mouse.click(pos.x, pos.y);
  await shot(page, `${theme}_town`);
  await page.keyboard.press('Escape');
  for (const [key, name] of [
    ['f', 'family'],
    ['g', 'diplomacy'],
    ['k', 'technology'],
    ['r', 'trade'],
    ['e', 'encyclopedia'],
  ] as const) {
    await page.locator('body').press(key);
    await shot(page, `${theme}_${name}`);
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: /^(Close|Done)$/ })
      .first()
      .click({ timeout: 1000 })
      .catch(() => {});
    await page.waitForTimeout(200);
  }
  await page
    .getByTestId('settings-button')
    .click()
    .catch(() => {});
  await shot(page, `${theme}_settings`);
  await page.close();
}
await browser.close();
server.httpServer.close();
console.log(`Pictures in ${out}`);
if (errors.length) {
  console.log('Page errors:', errors.slice(0, 5).join(' / '));
  process.exitCode = 1;
}
