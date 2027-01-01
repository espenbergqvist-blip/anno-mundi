/**
 * npx tsx tools/battle-shots.ts [--check] — photographs the battle page (Phase 13b). Run
 * `npm run build` first. The assault is a real one: Byzantium marches on Sredets (seed 42, as in
 * tests/e2e/armies.spec.ts) and storms it. The field battle is a record written here, opened
 * through the test hook `__anno.showBattle`, played back like any other.
 * Writes docs/mockups/phase13b/battle_page_{assault,field}.png. With --check it also writes
 * the page in every look at 100% and 200% interface size to the scratch folder given by
 * BATTLE_SHOTS_CHECK (not committed).
 */
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';

const out = join(ROOT, 'docs/mockups/phase13b');
mkdirSync(out, { recursive: true });
const checkDir = process.argv.includes('--check') ? process.env['BATTLE_SHOTS_CHECK'] : undefined;

interface Hooks {
  centerOn: (id: string) => void;
  screenPositionOf: (id: string) => { x: number; y: number } | null;
  screenPositionOfTile: (col: number, row: number) => { x: number; y: number };
  showBattle: (rec: unknown, me: string | null, turn?: number) => void;
}

const FIELD = {
  type: 'Battle',
  tile: 123 * 1440 + 816,
  attacker: 'bulgaria',
  defender: 'byzantium',
  attackerArmy: null,
  defenderArmy: null,
  settlement: null,
  kind: 'field',
  winner: 'defender',
  decisive: true,
  rounds: 5,
  attackerUnits: [
    { unit: 'sc_levy_spearmen', men: 1200, lost: 610 },
    { unit: 'sc_archers', men: 400, lost: 150 },
    { unit: 'sc_druzhina_cavalry', men: 500, lost: 260 },
  ],
  defenderUnits: [
    { unit: 'bc_skoutatoi', men: 1000, lost: 220 },
    { unit: 'bc_toxotai', men: 400, lost: 40 },
    { unit: 'bc_kataphraktoi', men: 300, lost: 60 },
  ],
  strength: [
    { attacker: 21000, defender: 24000 },
    { attacker: 18500, defender: 22800 },
    { attacker: 15600, defender: 21500 },
    { attacker: 12100, defender: 20600 },
    { attacker: 8200, defender: 19900 },
    { attacker: 0, defender: 19400 },
  ],
  events: [
    { kind: 'volleys', side: 'defender', round: 1 },
    { kind: 'charge', side: 'attacker', round: 1 },
    { kind: 'spearsHeld', side: 'defender', round: 2 },
    { kind: 'rout', side: 'attacker', round: 5 },
    { kind: 'pursuit', side: 'defender', round: 5 },
  ],
  outcome: 'retreat',
};

const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4186, strictPort: true },
});
const browser = await chromium.launch({ args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
const errors: string[] = [];

async function open(theme: string, uiPct: number): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(
    ([t, u]) => {
      localStorage.setItem(
        'anno-mundi.settings',
        JSON.stringify({ theme: t, uiPct: u, scrollPct: 100, pacing: 2 }),
      );
    },
    [theme, uiPct] as const,
  );
  await page.goto('http://localhost:4186/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill('42');
  await page.getByTestId('pacing').selectOption('2');
  await page.getByTestId('start-game').click();
  await page.getByTestId('end-turn').waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1000);
  return page;
}

async function lastFrame(page: Page) {
  const d = page.getByTestId('battle-diagram');
  await d.waitFor();
  const frames = Number(await d.getAttribute('data-frames'));
  await page.waitForFunction(
    (n) =>
      document.querySelector('[data-testid="battle-diagram"]')?.getAttribute('data-frame') ===
      String(n),
    frames - 1,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(900);
}

async function field(page: Page, file: string) {
  await page.evaluate((rec) => {
    (window as unknown as { __anno: Hooks }).__anno.showBattle(rec, 'byzantium', 14);
  }, FIELD);
  await lastFrame(page);
  await page.screenshot({ path: file });
  await page.keyboard.press('Escape');
}

// The field battle, in the default look.
{
  const page = await open('lacquer', 100);
  await field(page, join(out, 'battle_page_field.png'));
  await page.close();
}

// A real assault on Sredets.
{
  const page = await open('lacquer', 100);
  const pos = async (id: string) => {
    await page.evaluate((sid) => (window as unknown as { __anno: Hooks }).__anno.centerOn(sid), id);
    await page.waitForTimeout(400);
    return (
      await page.waitForFunction(
        (sid) => (window as unknown as { __anno: Hooks }).__anno.screenPositionOf(sid),
        id,
      )
    ).jsonValue();
  };
  const cp = await pos('constantinople');
  await page.mouse.click(cp!.x, cp!.y);
  await page.getByTestId('pick-all').click();
  await page.mouse.click(cp!.x, cp!.y, { button: 'right' });
  const dialog = page.getByTestId('battle-dialog');
  for (let turn = 0; turn < 10 && !(await dialog.isVisible()); turn++) {
    const sp = await pos('sredets');
    await page.mouse.click(sp!.x, sp!.y, { button: 'right' });
    await page.waitForTimeout(1500);
    if (await dialog.isVisible()) break;
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await page.waitForFunction(
      (b) => document.querySelector('[data-testid="turn"]')?.textContent !== b,
      before,
    );
  }
  await page.getByText('Storm the walls now').click();
  await page.getByTestId('battle-go').click();
  await lastFrame(page);
  await page.screenshot({ path: join(out, 'battle_page_assault.png') });
  await page.close();
}

if (checkDir) {
  mkdirSync(checkDir, { recursive: true });
  for (const theme of ['lacquer', 'vellum', 'clean'])
    for (const ui of [100, 200]) {
      const page = await open(theme, ui);
      await field(page, join(checkDir, `field_${theme}_${ui}.png`));
      await page.close();
    }
}

await browser.close();
server.httpServer.close();
if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}
console.log(`Wrote ${out}/battle_page_{field,assault}.png`);
