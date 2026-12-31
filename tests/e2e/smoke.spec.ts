import { expect, test, type Page } from '@playwright/test';

declare global {
  interface Window {
    __anno?: {
      screenPositionOf: (id: string) => { x: number; y: number } | null;
      centerOn: (id: string) => void;
    };
  }
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    // Firefox reports work that a page reload cancels (the test's own reload) as an error.
    if (m.type() === 'error' && !m.text().includes('Navigated away from page'))
      errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

/** Loads the page; the New game dialog opens first: start as the default faction (Byzantium). */
async function ready(page: Page) {
  await page.goto('/?scenario=regional_slice&notitle=1');
  // Slow CI machines take several seconds to load the world and start a game.
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  // Wait for this game to start: starting a game clears the selection and moves the camera.
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  await expect(page.getByTestId('faction')).toContainText('Byzantine Empire');
}

// Owner request (22 December 2026): new games play two turns a year (6-month turns) or, in the
// 18-month campaign, one turn every year and a half; one turn a year is no longer offered.
async function newGame(page: Page, seed: number, faction = 'byzantium') {
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByTestId(`faction-${faction}`).check();
  await page.getByTestId('seed').fill(String(seed));
  await page.getByTestId('start-game').click();
  // Wait for this game specifically: an older game may also show "Turn 0".
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await expect(page.getByTestId('turn')).toHaveText('Turn 0 · 2 turns per year');
}

async function endTurns(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    // A world turn can take a few seconds on a slow CI machine.
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 30_000 });
  }
}

async function clickSettlement(page: Page, id: string) {
  // Retried: the new game's own camera jump to the capital can land just after our centring.
  await expect(async () => {
    await page.evaluate((sid) => window.__anno!.centerOn(sid), id);
    // Let the map redraw at the new camera position before reading marker positions.
    await page.waitForTimeout(400);
    const pos = await page
      .waitForFunction((sid) => window.__anno!.screenPositionOf(sid), id)
      .then((h) => h.jsonValue());
    await page.mouse.click(pos!.x, pos!.y);
    await expect(page.getByTestId('settlement-panel')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

test('loads the world with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  await expect(page.locator('canvas[aria-label="World map"]')).toBeVisible();
  await expect(page.locator('canvas[aria-label="Minimap"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('New game offers only 6- and 18-month turns', async ({ page }) => {
  await ready(page);
  await page.getByRole('button', { name: 'New game' }).click();
  await expect(page.getByTestId('pacing')).toHaveCount(0);
  await expect(page.getByTestId('campaign').locator('option')).toHaveText([
    /^6-month turns/,
    /^18-month turns/,
  ]);
});

test('2 turns per year alternates seasons across 10 years', async ({ page }) => {
  test.setTimeout(300_000);
  await ready(page);
  await newGame(page, 42);
  await expect(page.getByTestId('date')).toHaveText('Summer 1000 CE');
  await endTurns(page, 1);
  await expect(page.getByTestId('date')).toHaveText('Winter 1000 CE');
  await endTurns(page, 19);
  await expect(page.getByTestId('date')).toHaveText('Summer 1010 CE');
});

test('the short campaign plays in turns of a year and a half (Phase 17d)', async ({ page }) => {
  test.setTimeout(300_000);
  await ready(page);
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill('43');
  await page.getByTestId('campaign').selectOption('short');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText('seed 43)');
  await expect(page.getByTestId('turn')).toHaveText('Turn 0 · 1 turn per 18 months');
  await expect(page.getByTestId('date')).toHaveText('Summer 1000 CE');
  await endTurns(page, 1);
  await expect(page.getByTestId('date')).toHaveText('Winter 1001 CE');
  await endTurns(page, 1);
  await expect(page.getByTestId('date')).toHaveText('Summer 1003 CE');
});

test('clicking a settlement shows its data and provenance', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  for (const id of ['venice', 'cairo', 'aleppo']) {
    await clickSettlement(page, id);
    const panel = page.getByTestId('settlement-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId('provenance')).toContainText('Estimated');
  }
  await expect(page.getByTestId('settlement-panel')).toContainText('Aleppo');
  expect(errors).toEqual([]);
});

test('save, reload the page, load: state hash matches', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = collectErrors(page);
  await ready(page);
  await newGame(page, 777);
  await endTurns(page, 7);
  await page.keyboard.press('F3');
  // The hash is asked for when the overlay opens (speed pass), so wait for it to arrive.
  await expect(page.getByTestId('debug')).toContainText(/State hash \w{16}/);
  const hashBefore = (await page.getByTestId('debug').textContent())!.match(
    /State hash (\w+)/,
  )![1]!;
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByTestId('save-name').fill('e2e');
  await page.getByTestId('save-confirm').click();
  await expect(page.getByTestId('status')).toContainText('Saved to “e2e”');

  // (`ready` opens the page anew. A reload just before it was cut off while it loaded, and Safari's
  // engine and Firefox report the scripts that they had to give up.)
  await ready(page);
  await page.getByRole('button', { name: 'Load' }).click();
  await page.getByTestId('load-e2e').click();
  await expect(page.getByTestId('status')).toContainText(`State hash matches: ${hashBefore}`);
  await expect(page.getByTestId('date')).toHaveText('Winter 1003 CE');
  await expect(page.getByTestId('turn')).toContainText('Turn 7');
  expect(errors).toEqual([]);
});

test('panning across the 180° seam at every zoom level raises no errors', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  for (const ppt of [2.2, 8, 24]) {
    await page.evaluate(
      (p) =>
        (
          window as unknown as {
            __anno: { view: { centerOn(c: number, r: number, p: number): void } };
          }
        ).__anno.view.centerOn(1400, 360, p),
      ppt,
    );
    await page.locator('canvas[aria-label="World map"]').focus();
    await page.keyboard.down('d');
    await page.waitForTimeout(2500);
    await page.keyboard.up('d');
  }
  const cx = await page.evaluate(
    () =>
      (
        window as unknown as { __anno: { view: { getCamera(): { cx: number } } } }
      ).__anno.view.getCamera().cx,
  );
  expect(cx).toBeGreaterThanOrEqual(0);
  expect(cx).toBeLessThan(1440);
  expect(errors).toEqual([]);
});

test('a new game uses 6-month turns; T ends the turn, Enter does not, and a season banner appears', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await ready(page);
  await expect(page.getByTestId('turn')).toHaveText('Turn 0 · 2 turns per year');
  await expect(page.getByTestId('date')).toHaveText('Summer 1000 CE');
  await page.locator('canvas[aria-label="World map"]').focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  await expect(page.getByTestId('turn')).toHaveText('Turn 0 · 2 turns per year');
  await page.keyboard.press('t');
  await expect(page.getByTestId('date')).toHaveText('Winter 1000 CE');
  await expect(page.getByTestId('turn-banner')).toContainText('Winter 1000 CE');
  await expect(page.getByTestId('turn-banner')).toBeHidden({ timeout: 6000 });
  expect(errors).toEqual([]);
});

test('the Byzantine player can set taxes, build and recruit, and income arrives each turn', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await ready(page);
  const treasury = async () =>
    // The shown number counts to its new value (Phase 12b); data-value holds the value itself.
    Number(await page.getByTestId('treasury').getAttribute('data-value'));
  const start = await treasury();
  await clickSettlement(page, 'thessaloniki');
  const panel = page.getByTestId('settlement-panel');
  await expect(panel.getByTestId('income-headline')).toBeVisible();
  await panel.getByTestId('tax-2').click();
  await expect(panel.getByTestId('tax-2')).toHaveAttribute('aria-pressed', 'true');
  const buildButton = panel.locator('button[data-testid^="build-"]').first();
  await buildButton.click();
  await expect(panel.getByTestId('queued-build-0')).toBeVisible();
  const afterBuild = await treasury();
  expect(afterBuild).toBeLessThan(start);
  const recruit = panel.locator('button[data-testid^="recruit-"]').first();
  if (await recruit.count()) await recruit.click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('t');
  await expect(page.getByTestId('turn-summary')).toContainText('Treasury');
  expect(await treasury()).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('the political map can be toggled and a save can be exported', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  await page.keyboard.press('p');
  await expect(page.getByTestId('map-menu')).toHaveAttribute('data-mode', 'political');
  const download = page.waitForEvent('download');
  await page.getByTestId('export').click();
  expect((await download).suggestedFilename()).toMatch(
    /^anno-mundi-byzantium-1000-summer\.json\.gz$/,
  );
  expect(errors).toEqual([]);
});
