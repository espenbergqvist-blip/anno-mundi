import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { startGame } from './startGame.ts';

/**
 * 1 January 2027: there is one map, drawn with WebGL 2. Where it cannot be shown, a plain message
 * says so and what helps, and the player's games are not lost.
 */

/** The browser's 3D graphics, which `__chip.there` takes away and gives back. */
const chip = (page: Page, there: boolean) =>
  page.addInitScript((first) => {
    const w = window as unknown as { __chip: { there: boolean } };
    w.__chip = { there: first };
    const get = HTMLCanvasElement.prototype.getContext as unknown as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      return String(a[0]).startsWith('webgl') && !w.__chip.there ? null : get.apply(this, a);
    } as typeof HTMLCanvasElement.prototype.getContext;
  }, there);
const switchChip = (page: Page, there: boolean) =>
  page.evaluate((on) => {
    (window as unknown as { __chip: { there: boolean } }).__chip.there = on;
  }, there);

test('a browser without 3D graphics is told so, and what helps', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await chip(page, false);
  await page.goto('/?scenario=regional_slice');
  const told = page.getByTestId('map-trouble');
  await expect(told).toBeVisible({ timeout: 60_000 });
  await expect(told).toHaveAttribute('data-kind', 'unsupported');
  await expect(told).toHaveAccessibleName('The map cannot be shown');
  await expect(told).toContainText('WebGL 2');
  await expect(told).toContainText('hardware acceleration');
  // No loading picture stays, nothing behind can be reached, and no game is offered for saving.
  await expect(page.getByTestId('loading')).toHaveCount(0);
  await expect(page.locator('.app')).toHaveAttribute('inert', '');
  await expect(page.getByTestId('map-trouble-save')).toHaveCount(0);
  await expect.poll(() => told.evaluate((e) => e.contains(document.activeElement))).toBe(true);

  // Still none: the message is there again. (Without a map so far the page is loaded anew.)
  await page.getByTestId('map-trouble-try').click();
  await expect(told).toHaveAttribute('data-kind', 'unsupported', { timeout: 60_000 });
  await expect(page.getByTestId('map-trouble-try')).toHaveText('Try again', { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('a map lost in the middle of a game: the game is kept, saved, and goes on', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await chip(page, true);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await startGame(page);
  await expect(page.locator('.mapHost[data-map]')).toBeVisible({ timeout: 90_000 });
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });

  // The browser takes the graphics chip away and has no other.
  await switchChip(page, false);
  await page.evaluate(() => {
    const map = document.querySelector<HTMLCanvasElement>('canvas[aria-label="World map"]')!;
    const get = (window as unknown as { __chip: { there: boolean } }).__chip;
    get.there = true;
    const gl = map.getContext('webgl2')!;
    get.there = false;
    gl.getExtension('WEBGL_lose_context')!.loseContext();
  });
  const told = page.getByTestId('map-trouble');
  await expect(told).toHaveAttribute('data-kind', 'lost', { timeout: 60_000 });
  await expect(page.getByTestId('map-trouble-safe')).toBeVisible();

  // The keys of the game do nothing behind it.
  await page.keyboard.press('t');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('turn')).toContainText('Turn 1');

  // The game can be kept: in this browser, and as a file that holds this very turn.
  await page.getByTestId('map-trouble-save').click();
  await expect(page.getByTestId('map-trouble-said')).toContainText('Saved', { timeout: 30_000 });
  const coming = page.waitForEvent('download');
  await page.getByTestId('map-trouble-download').click();
  const file = await coming;
  expect(file.suggestedFilename()).toMatch(/\.json\.gz$/);
  const save = JSON.parse(gunzipSync(readFileSync(await file.path())).toString()) as {
    state: { meta: { turn: number } };
  };
  expect(save.state.meta.turn).toBe(1);

  // Trying again too early keeps the message and the game; once the chip is back, it goes on.
  await page.getByTestId('map-trouble-try').click();
  await expect(told).toHaveAttribute('data-kind', 'unsupported', { timeout: 60_000 });
  await expect(page.getByTestId('map-trouble-try')).toHaveText('Try again');
  await switchChip(page, true);
  await page.getByTestId('map-trouble-try').click();
  await expect(told).toHaveCount(0, { timeout: 90_000 });
  await expect(page.locator('canvas[aria-label="World map"]')).toHaveCount(1);
  await expect(page.getByTestId('turn')).toContainText('Turn 1');
  await expect(async () => {
    // (The report of the last turn may lie over the button.)
    await page.keyboard.press('Escape');
    await page.getByTestId('end-turn').click({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });
  expect(errors).toEqual([]);
});

test('a chip lost while the map is being built is noticed too', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext as unknown as (...a: unknown[]) => unknown;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
      const gl = get.apply(this, a) as WebGL2RenderingContext | null;
      // In the first pause of the building, long before the map listens for it.
      if (a[0] === 'webgl2' && gl)
        setTimeout(() => gl.getExtension('WEBGL_lose_context')?.loseContext(), 0);
      return gl;
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/?scenario=regional_slice');
  const told = page.getByTestId('map-trouble');
  await expect(told).toBeVisible({ timeout: 90_000 });
  await expect(told).toHaveAttribute('data-kind', /^(lost|failed)$/);
});

test('a map that hangs is told of, and the message goes when the map comes', async ({ page }) => {
  test.setTimeout(180_000);
  // The page's seconds run fast, so that the test need not wait a minute and a half.
  await page.addInitScript(() => {
    const every = window.setInterval.bind(window);
    window.setInterval = ((f: TimerHandler, ms?: number, ...a: unknown[]) =>
      every(f, ms === 1000 ? 100 : ms, ...a)) as typeof window.setInterval;
  });
  let deliver = () => {};
  const held = new Promise<void>((go) => (deliver = go));
  await page.route(/relief[^/]*\.gz/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/?scenario=regional_slice');
  const told = page.getByTestId('map-trouble');
  await expect(told).toHaveAttribute('data-kind', 'slow', { timeout: 60_000 });
  await expect(told).toContainText('taking much longer');
  deliver();
  await expect(told).toHaveCount(0, { timeout: 90_000 });
});
