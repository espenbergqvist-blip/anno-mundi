import { expect, test } from '@playwright/test';

/** Phase 19: the wonder card in the town window, the Wonders window, and the finishing screen. */
test('a wonder is restored from the town window and found in the Wonders window', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('faction-fatimids').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Fatimid', { timeout: 30_000 });

  // The window from the top bar: cards, filters, one opened, and the way to its town.
  await page.getByTestId('wonders-button').click();
  const win = page.getByTestId('wonders');
  await expect(win).toBeVisible();
  await win.getByTestId('wonders-state').selectOption('mine');
  const tile = win.getByTestId('wonder-tile-great_pyramid');
  await expect(tile).toBeVisible();
  await expect(tile.locator('img')).toBeVisible({ timeout: 30_000 });
  await win.getByTestId('wonders-region').selectOption('europe');
  await expect(tile).toHaveCount(0);
  await win.getByTestId('wonders-region').selectOption('all');
  await tile.click();
  await expect(win.getByTestId('wonder-open')).toContainText('Giza');
  await win.getByTestId('wonder-show').click();
  await expect(win).toHaveCount(0);

  // The town window leads with its card. There is not enough coin yet: the card says so.
  const card = page.getByTestId('wonder-great_pyramid');
  await expect(card).toBeVisible();
  await expect(card.locator('img')).toBeVisible({ timeout: 30_000 });
  await expect(card.getByTestId('wonder-state')).toContainText('Stands since long ago');
  await expect(card.getByTestId('wonder-build')).toBeDisabled();
  await expect(card.getByTestId('wonder-why')).toContainText('enough coin');

  // By its key, and closed again by the same key.
  await page.keyboard.press('z');
  await expect(win).toBeVisible();
  await page.keyboard.press('z');
  await expect(win).toHaveCount(0);

  // A finished wonder fills the screen, and Escape puts it away.
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.evaluate(() =>
    (window as unknown as { __anno: { wonder: (id: string) => void } }).__anno.wonder(
      'leaning_tower',
    ),
  );
  const moment = page.getByTestId('wonder-moment');
  await expect(moment).toContainText('Leaning Tower');
  await expect(moment.locator('img')).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(moment).toHaveCount(0);
  expect(errors).toEqual([]);
});
