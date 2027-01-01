/**
 * npx tsx tools/portrait-shots.ts — photographs the portraits in the game (Phase 13a): the
 * realm chooser, the family window and the diplomacy window. Run `npm run build` first.
 * Writes docs/mockups/phase13a/{chooser,family,diplomacy}_portraits.png.
 */
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const out = process.argv[2] ?? join(ROOT, 'docs/mockups/phase13a');
mkdirSync(out, { recursive: true });

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4184, strictPort: true },
});
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const errors: string[] = [];
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => {
  localStorage.setItem(
    'anno-mundi.settings',
    JSON.stringify({ theme: 'lacquer', uiPct: 100, scrollPct: 100, pacing: 2 }),
  );
});

async function shot(p: Page, name: string) {
  await p.waitForTimeout(500);
  await p.screenshot({ path: join(out, `${name}.png`) });
}

await page.goto('http://localhost:4184/?scenario=regional_slice');
await page.getByTestId('title-new').waitFor({ timeout: 60_000 });
await page.getByTestId('title-new').click();
await page.getByTestId('realm-byzantium').click();
await shot(page, 'chooser_portraits');

await page.goto('http://localhost:4184/?scenario=regional_slice&notitle=1');
await page.getByTestId('faction-byzantium').check();
await page.getByTestId('start-game').click();
await page.getByTestId('end-turn').waitFor({ timeout: 60_000 });
await page.waitForTimeout(1500);

await page.getByTestId('family-button').click();
await page.getByTestId('family-tree').waitFor();
await shot(page, 'family_portraits');
await page.keyboard.press('Escape');
await page
  .getByRole('button', { name: /^Close$/ })
  .first()
  .click({ timeout: 1000 })
  .catch(() => {});

await page.getByTestId('diplomacy-button').click();
const dip = page.getByTestId('diplomacy').first();
await dip.waitFor();
await dip.locator('[data-testid^="realm-"]').first().click();
await shot(page, 'diplomacy_portraits');

await browser.close();
server.httpServer.close();
console.log(`Pictures in ${out}`);
if (errors.length) {
  console.log('Page errors:', errors.slice(0, 5).join(' / '));
  process.exitCode = 1;
}
