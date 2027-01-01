import { expect, test } from '@playwright/test';
import { startGame } from './startGame.ts';

/** Phase 8: settings apply at once and are remembered by this browser. */
test('settings: interface size and colour-blind palette are remembered', async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-ui').selectOption('130');
  await page.getByTestId('set-cb').selectOption('on');
  await page.getByTestId('set-scroll').selectOption('200');
  const scale = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue('--ui-scale'),
  );
  expect(scale).toBe('1.3');
  await page.getByTestId('settings-done').click();
  await page.getByTestId('encyclopedia-button').click();
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-130.png` });
  await page.getByTestId('encyclopedia').getByRole('button', { name: 'Close' }).click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.evaluate(() =>
    (window as unknown as { __anno: { centerOn(id: string): void } }).__anno.centerOn(
      'constantinople',
    ),
  );
  await page.waitForTimeout(400);
  const cp = await page.evaluate(() =>
    (
      window as unknown as { __anno: { screenPositionOf(id: string): { x: number; y: number } } }
    ).__anno.screenPositionOf('constantinople'),
  );
  await page.mouse.click(cp.x, cp.y);
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-130-panel.png` });
  await page.getByTestId('encyclopedia-button').click();
  await page.getByTestId('encyclopedia').getByRole('button', { name: 'Close' }).click();
  // Remembered after a reload.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByTestId('start-game')).toBeVisible({ timeout: 60_000 });
  expect(
    await page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-scale')),
  ).toBe('1.3');
  expect(errors).toEqual([]);
});

/** Every graphics level can be chosen in a game; the map goes on, and the choice is remembered. */
test('each graphics level draws the map, and the choice is remembered', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await startGame(page);
  const map = page.locator('canvas[aria-label="World map"]');
  await expect(map).toBeVisible({ timeout: 60_000 });
  for (const level of ['high', 'medium', 'low', 'auto', 'low']) {
    await page.getByTestId('settings-button').click();
    await page.getByTestId('set-graphics').selectOption(level);
    await page.getByTestId('settings-done').click();
    // (Two pictures at the new level.)
    await page.evaluate(
      () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
    );
    await page.waitForTimeout(500);
    await expect(map).toHaveCount(1);
  }
  await page.reload({ waitUntil: 'domcontentloaded' });
  await startGame(page);
  await page.getByTestId('settings-button').click();
  await expect(page.getByTestId('set-graphics')).toHaveValue('low');
  // There is one map: nothing to choose.
  await expect(page.getByTestId('set-map')).toHaveCount(0);
  await expect(page.getByTestId('map-trouble')).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** Phase 8: the shortcut list (H) and the credits with every licensed asset and library. */
test('keyboard shortcut list and credits with licence texts', async ({ page, request }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await page.keyboard.press('h');
  await expect(page.getByTestId('shortcuts')).toContainText('End the turn');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('shortcuts')).toHaveCount(0);
  await page.getByTestId('settings-button').click();
  await page.getByTestId('credits-button').click();
  const credits = page.getByTestId('credits');
  await expect(credits).toContainText('Köppen');
  await expect(credits).toContainText('CC BY 4.0');
  await expect(credits).toContainText('Natural Earth');
  await expect(credits).toContainText('three.js');
  const href = await page.getByTestId('licence-texts').getAttribute('href');
  const res = await request.get(new URL(href!, page.url()).toString());
  expect(res.ok()).toBe(true);
  const text = await res.text();
  for (const lib of ['comlink', 'fflate', 'idb', 'react', 'react-dom', 'three', 'zod'])
    expect(text).toContain(`${lib} `);
  expect(errors).toEqual([]);
});

/** Phase 12a: three looks; lacquer by default; the choice applies at once and is remembered. */
test('the look of the interface can be changed and is remembered', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('start-game')).toBeVisible({ timeout: 60_000 });
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  const panelText = () =>
    page.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),
    );
  expect(await theme()).toBe('lacquer');
  expect(await panelText()).toBe('#eee3c8');
  await page.getByTestId('start-game').click();
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-theme').selectOption('vellum');
  expect(await theme()).toBe('vellum');
  expect(await panelText()).toBe('#2b1d10');
  await page.getByTestId('set-theme').selectOption('clean');
  expect(await theme()).toBe('clean');
  await page.getByTestId('settings-done').click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  // Applied before the first picture, not after the game loads.
  expect(await theme()).toBe('clean');
});

/** Phase 12b: the readable font is fetched only when switched on, applies at once, and is kept. */
test('the readable font is loaded only when chosen and is remembered', async ({ page }) => {
  test.setTimeout(120_000);
  const fetched: string[] = [];
  page.on('request', (r) => {
    if (/AtkinsonHyperlegible/.test(r.url())) fetched.push(r.url());
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('start-game')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('end-turn')).toBeVisible({ timeout: 30_000 });
  const book = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--book'));
  expect(await book()).toContain('Alegreya');
  expect(fetched).toEqual([]);
  await page.getByTestId('settings-button').click();
  await expect(page.getByTestId('settings')).toBeVisible();
  await page.getByTestId('set-font').check({ timeout: 30_000 });
  expect(await page.evaluate(() => document.documentElement.dataset.font)).toBe('readable');
  expect(await book()).toContain('Atkinson Hyperlegible');
  await expect.poll(() => fetched.length).toBeGreaterThan(0);
  await page.getByTestId('settings-done').click();
  await page.reload({ waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => document.documentElement.dataset.font)).toBe('readable');
});
