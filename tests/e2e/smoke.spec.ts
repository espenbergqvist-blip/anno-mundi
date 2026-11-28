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
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

async function ready(page: Page) {
  await page.goto('/');
  await expect(page.getByTestId('date')).toContainText('1000 CE');
  await page.waitForFunction(() => Boolean(window.__anno));
}

async function newGame(page: Page, seed: number, pacing: 1 | 2) {
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByTestId('seed').fill(String(seed));
  await page.getByTestId('pacing').selectOption(String(pacing));
  await page.getByTestId('start-game').click();
  // Wait for this game specifically: an older game may also show "Turn 0".
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await expect(page.getByTestId('turn')).toHaveText(
    `Turn 0 · ${pacing === 1 ? '1 turn per year' : '2 turns per year'}`,
  );
}

async function endTurns(page: Page, n: number) {
  for (let i = 0; i < n; i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '');
  }
}

async function clickSettlement(page: Page, id: string) {
  await page.evaluate((sid) => window.__anno!.centerOn(sid), id);
  const pos = await page
    .waitForFunction((sid) => window.__anno!.screenPositionOf(sid), id)
    .then((h) => h.jsonValue());
  await page.mouse.click(pos!.x, pos!.y);
}

test('loads the world with no console errors', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  await expect(page.locator('canvas[aria-label="World map"]')).toBeVisible();
  await expect(page.locator('canvas[aria-label="Minimap"]')).toBeVisible();
  await page.waitForTimeout(500);
  expect(errors).toEqual([]);
});

test('the year advances correctly across 10 years (1 turn per year)', async ({ page }) => {
  await ready(page);
  await newGame(page, 42, 1);
  await endTurns(page, 10);
  await expect(page.getByTestId('date')).toHaveText('1010 CE');
  await expect(page.getByTestId('turn')).toContainText('Turn 10');
});

test('2 turns per year alternates seasons across 10 years', async ({ page }) => {
  await ready(page);
  await newGame(page, 42, 2);
  await expect(page.getByTestId('date')).toHaveText('Summer 1000 CE');
  await endTurns(page, 1);
  await expect(page.getByTestId('date')).toHaveText('Winter 1000 CE');
  await endTurns(page, 19);
  await expect(page.getByTestId('date')).toHaveText('Summer 1010 CE');
});

test('clicking a settlement shows its data and provenance', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  for (const id of ['venice', 'tongatapu', 'cahokia']) {
    await clickSettlement(page, id);
    const panel = page.getByTestId('settlement-panel');
    await expect(panel).toBeVisible();
    await expect(panel.getByTestId('provenance')).toContainText('Estimated');
  }
  await expect(page.getByTestId('settlement-panel')).toContainText('Cahokia');
  expect(errors).toEqual([]);
});

test('save, reload the page, load: state hash matches', async ({ page }) => {
  const errors = collectErrors(page);
  await ready(page);
  await newGame(page, 777, 2);
  await endTurns(page, 7);
  await page.keyboard.press('F3');
  const hashBefore = (await page.getByTestId('debug').textContent())!.match(
    /State hash (\w+)/,
  )![1]!;
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByTestId('save-name').fill('e2e');
  await page.getByTestId('save-confirm').click();
  await expect(page.getByTestId('status')).toContainText('Saved to “e2e”');

  await page.reload();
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
