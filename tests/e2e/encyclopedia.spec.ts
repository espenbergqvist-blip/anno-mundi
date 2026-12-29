import { expect, test } from '@playwright/test';

/** Phase 8: the encyclopedia opens from the top bar and with E, searches, and shows provenance. */
test('the encyclopedia lists realms, units and sources, and searches', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await page.getByTestId('encyclopedia-button').click();
  const ency = page.getByTestId('encyclopedia');
  await expect(ency).toBeVisible();
  await page.getByTestId('ency-search').fill('Byzantine');
  await page.getByTestId('ency-item-byzantium').click();
  await expect(page.getByTestId('ency-entry')).toContainText('Constantinople');
  await expect(page.getByTestId('ency-provenance')).toContainText('Estimated');
  await page.getByTestId('ency-tab-units').click();
  await page.getByTestId('ency-search').fill('dromon');
  await expect(page.getByTestId('ency-entry')).toContainText('Carries army units');
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-units.png` });
  await page.getByTestId('ency-tab-sources').click();
  await expect(ency).toContainText('published sources are cited');
  await ency.getByRole('button', { name: 'Close' }).click();
  await expect(ency).toHaveCount(0);
  // The E key opens it too.
  await page.keyboard.press('e');
  await expect(ency).toBeVisible();
  expect(errors).toEqual([]);
});
