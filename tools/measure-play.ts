/**
 * npm run measure-play -- [--runs 3] [--late-turns 100] [--2d]
 * Speed pass 2: how quickly the game answers while playing, served from dist/ (run `npm run build`
 * first) in Playwright's Chromium with the graphics card, 3D map unless --2d. Each run measures,
 * in ms:
 *  - page load until the new-game chooser is ready, and a new game (whole world, Byzantium) until
 *    turn 0 shows;
 *  - one order (a tax rate) at turn 0, and End turn until the next turn shows and until End turn
 *    can be pressed again, for turns 1–12;
 *  - in a late game (an all-computer game played headless to --late-turns, then handed to
 *    Byzantium and imported as a save): loading it, one order, 5 End turns, opening Diplomacy,
 *    the Ledger and the Chronicle, and exporting a save;
 *  - the page's live memory at the end.
 * Prints one JSON line per run and the medians.
 */
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { gzipSync, strToU8 } from 'fflate';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  aiSettingsFrom,
  courtSettingsFrom,
  diplomacySettingsFrom,
  militarySettingsFrom,
  playTurn,
} from '@anno/ai';
import { makeSave, newGame } from '@anno/sim';
import { ROOT } from './lib/loadData.ts';
import { loadWorld } from './lib/world.ts';

const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const runs = Number(arg('runs', '3'));
const lateTurns = Number(arg('late-turns', '100'));
const flat = process.argv.includes('--2d');

/**
 * A late game: every realm played by the computer, then Byzantium handed to the player. Also says
 * which town to give the order in: the realm's largest (Constantinople may have been lost by then).
 */
function lateSave(): { file: string; town: string } {
  const { world, data } = loadWorld('world_1000');
  const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
  let s = newGame(world, {
    scenarioId: scenario.id,
    seed: 7,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: null }],
    startingTreasury: scenario.startingTreasury,
  });
  const ai = [
    aiSettingsFrom(data.balance),
    undefined,
    militarySettingsFrom(data.balance),
    courtSettingsFrom(data.balance),
    diplomacySettingsFrom(data.balance),
  ] as const;
  for (let t = 0; t < lateTurns; t++)
    s = playTurn(world, s, [{ type: 'EndTurn', playerId: 'p1' }], ...ai).state;
  const me = s.factions['byzantium'] ? 'byzantium' : Object.keys(s.factions).sort()[0]!;
  s = {
    ...s,
    players: [{ ...s.players[0]!, factionId: me }],
    meta: { ...s.meta, humanFactions: [me] },
  };
  const town = Object.keys(s.settlements)
    .sort()
    .filter((id) => s.settlements[id]!.owner === me && !s.settlements[id]!.dormant)
    .reduce((a, b) => (s.settlements[b]!.population > s.settlements[a]!.population ? b : a));
  const dir = mkdtempSync(join(tmpdir(), 'anno-measure-'));
  const file = join(dir, `late-${lateTurns}.json.gz`);
  writeFileSync(file, gzipSync(strToU8(JSON.stringify(makeSave(s, [], 'measure')))));
  return { file, town };
}

/** In the page: clicks `selector` and waits until `done()` holds; the time between, in ms. */
async function timed(page: Page, selector: string, done: string, timeoutMs = 60_000) {
  return page.evaluate(
    async ([sel, cond, limit]) => {
      const check = new Function(`return (${cond})`) as () => boolean;
      const el = document.querySelector(sel) as HTMLElement | null;
      if (!el) throw new Error(`no ${sel}`);
      const t0 = performance.now();
      el.click();
      while (!check()) {
        if (performance.now() - t0 > (limit as number)) throw new Error(`timeout ${sel}`);
        await new Promise((r) => requestAnimationFrame(r));
      }
      return performance.now() - t0;
    },
    [selector, done, timeoutMs] as const,
  );
}

const turnText = `(document.querySelector('[data-testid="turn"]')?.textContent ?? '')`;
const endTurnReady = `!document.querySelector('[data-testid="end-turn"]')?.disabled`;

/** End turn: until the next turn shows, and until End turn can be pressed again. */
async function endTurn(page: Page) {
  const before = (await page.evaluate(turnText)) as string;
  const shows = await timed(
    page,
    '[data-testid="end-turn"]',
    `${turnText} !== ${JSON.stringify(before)}`,
  );
  const t0 = await page.evaluate(() => performance.now());
  await page.waitForFunction(endTurnReady, undefined, { timeout: 60_000, polling: 'raf' });
  const again = shows + ((await page.evaluate(() => performance.now())) - t0);
  await page.keyboard.press('Escape');
  return { shows, again };
}

/** Where things stand on the map: set by the game for the tests. */
type Anno = {
  centerOn(id: string): void;
  screenPositionOf(id: string): { x: number; y: number } | null;
};

/**
 * One order (a tax rate) in `town`. A card (an offer, a story, the turn's summary) may cover the map
 * and an army may stand before the town (repaired 29 December 2026: the late game's order waited for
 * a window that never opened), so whatever is open is closed first and the click is tried again.
 */
async function order(page: Page, town: string) {
  const open = page.getByTestId('settlement-panel');
  for (let go = 0; go < 5 && !(await open.isVisible()); go++) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.evaluate((id) => (window as unknown as { __anno: Anno }).__anno.centerOn(id), town);
    await page.waitForTimeout(700);
    const pos = await page.evaluate(
      (id) => (window as unknown as { __anno: Anno }).__anno.screenPositionOf(id),
      town,
    );
    if (!pos) continue;
    await page.mouse.click(pos.x, pos.y);
    await open.waitFor({ timeout: 2500 }).catch(() => {});
  }
  if (!(await open.isVisible())) throw new Error(`the window of ${town} did not open`);
  const panel = '[data-testid="settlement-panel"]';
  const pick =
    (await page.locator(`${panel} [data-testid="tax-2"]`).getAttribute('aria-pressed')) === 'true'
      ? 'tax-1'
      : 'tax-2';
  const ms = await timed(
    page,
    `${panel} [data-testid="${pick}"]`,
    `document.querySelector('${panel} [data-testid="${pick}"]')?.getAttribute('aria-pressed') === 'true'`,
  );
  await page.keyboard.press('Escape');
  return ms;
}

async function openWindow(page: Page, button: string, win: string) {
  const ms = await timed(
    page,
    `[data-testid="${button}"]`,
    `!!document.querySelector('[data-testid="${win}"]')`,
  );
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  return ms;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? Math.round(s[Math.floor(s.length / 2)]!) : null;
};
const avg = (xs: number[]) => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

console.error(`making a late game (${lateTurns} turns, headless)…`);
const late0 = lateSave();
const server = await preview({
  configFile: join(ROOT, 'packages/app/vite.config.ts'),
  preview: { port: 4176, strictPort: true },
});
const browser = await chromium.launch({
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc'],
});
const results: Record<string, number | null>[] = [];
for (let run = 0; run < runs; run++) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  if (flat)
    await context.addInitScript(() =>
      localStorage.setItem('anno-mundi.settings', JSON.stringify({ map: '2d' })),
    );
  const page = await context.newPage();
  const t0 = Date.now();
  await page.goto('http://localhost:4176/?notitle=1');
  await page.getByTestId('start-game').waitFor({ timeout: 60_000 });
  await page.waitForFunction(
    () => Boolean((window as unknown as { __anno?: unknown }).__anno),
    undefined,
    { timeout: 60_000 },
  );
  const loadMs = Date.now() - t0;
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill(String(100 + run));
  const newGameMs = await timed(
    page,
    '[data-testid="start-game"]',
    `(document.querySelector('[data-testid="status"]')?.textContent ?? '').includes('seed ${100 + run})') && ${turnText}.startsWith('Turn 0')`,
  );
  await page.waitForTimeout(1500);
  const order0 = await order(page, 'constantinople');
  const early = [];
  for (let i = 0; i < 12; i++) early.push(await endTurn(page));
  // The late game.
  await page.getByRole('button', { name: 'Load' }).click();
  const loadSaveStart = await page.evaluate(() => performance.now());
  await page.getByTestId('import-file').setInputFiles(late0.file);
  await page.waitForFunction(`${turnText}.startsWith('Turn ${lateTurns}')`, undefined, {
    timeout: 120_000,
    polling: 'raf',
  });
  const loadSaveMs = (await page.evaluate(() => performance.now())) - loadSaveStart;
  await page.waitForTimeout(2000);
  const orderLate = await order(page, late0.town);
  const late = [];
  for (let i = 0; i < 5; i++) late.push(await endTurn(page));
  const diplomacyMs = await openWindow(page, 'diplomacy-button', 'diplomacy');
  const ledgerMs = await openWindow(page, 'ledger-button', 'ledger');
  const chronicleMs = await openWindow(page, 'chronicle-button', 'chronicle');
  const e0 = Date.now();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('export').click(),
  ]);
  const exportMs = Date.now() - e0;
  await download.cancel().catch(() => {});
  const heapMb = await page.evaluate(() => {
    (globalThis as { gc?: () => void }).gc?.();
    const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return m ? Math.round(m.usedJSHeapSize / 1048576) : null;
  });
  const r = {
    loadMs,
    newGameMs: Math.round(newGameMs),
    order0Ms: Math.round(order0),
    endTurnShowsEarlyMs: avg(early.map((x) => x.shows)),
    endTurnAgainEarlyMs: avg(early.map((x) => x.again)),
    loadLateSaveMs: Math.round(loadSaveMs),
    orderLateMs: Math.round(orderLate),
    endTurnShowsLateMs: avg(late.map((x) => x.shows)),
    endTurnAgainLateMs: avg(late.map((x) => x.again)),
    diplomacyMs: Math.round(diplomacyMs),
    ledgerMs: Math.round(ledgerMs),
    chronicleMs: Math.round(chronicleMs),
    exportSaveMs: exportMs,
    pageHeapMb: heapMb,
  };
  console.log(JSON.stringify(r));
  results.push(r);
  await context.close();
}
const medians: Record<string, number | null> = {};
for (const k of Object.keys(results[0]!))
  medians[k] = median(results.map((r) => r[k]).filter((x): x is number => x !== null));
console.log(JSON.stringify({ median: medians, map: flat ? '2d' : '3d', runs, lateTurns }));
await browser.close();
await server.close();
