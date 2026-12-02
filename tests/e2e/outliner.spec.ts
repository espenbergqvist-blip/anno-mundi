import { expect, test } from '@playwright/test';

/** Phase 12b: the outliner lists what the player commands and jumps to it. */
test('the outliner lists armies and towns, opens a town, folds away and stays folded', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('start-game').click();
  const outliner = page.getByTestId('outliner');
  await expect(outliner).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('outliner-head-armies')).toContainText(/Armies \(\d+\)/);
  await page.getByTestId('outliner-settlement-thessaloniki').click();
  await expect(page.getByTestId('settlement-panel')).toContainText('Thessaloniki');
  // Folding a section hides its lines.
  await page.getByTestId('outliner-head-settlements').click();
  await expect(page.getByTestId('outliner-settlement-thessaloniki')).toHaveCount(0);
  // Only what needs attention: every town left has something to look at.
  await page.getByTestId('outliner-head-settlements').click();
  await page.getByTestId('outliner-attention').check();
  await expect(page.getByTestId('outliner-head-settlements')).toContainText(/Towns \(\d+\)/);
  await page.getByTestId('outliner-close').click();
  await expect(outliner).toHaveCount(0);
  await page.reload();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('outliner-open')).toBeVisible({ timeout: 30_000 });
  await page.locator('body').press('o');
  await expect(outliner).toBeVisible();
  expect(errors).toEqual([]);
});
