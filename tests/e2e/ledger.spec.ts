import { expect, test, type Page } from '@playwright/test';

/** Phase 12b: the message ledger fills turn by turn and is kept in the save. */
async function start(page: Page) {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
}

test('the ledger keeps every turn’s messages, filters them, and survives save and load', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  for (let i = 0; i < 3; i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 30_000 });
  }
  await page.keyboard.press('Escape');
  await page.locator('body').press('l');
  const ledger = page.getByTestId('ledger');
  await expect(ledger).toBeVisible();
  const list = page.getByTestId('ledger-list').locator('li');
  const all = await list.count();
  expect(all).toBeGreaterThan(0);
  // Income is reported every turn: three turns give at least three dated groups.
  await expect(page.getByTestId('ledger-list')).toContainText('1001 CE');
  await page.getByTestId('ledger-whose-mine').click();
  const mine = await list.count();
  expect(mine).toBeGreaterThan(0);
  expect(mine).toBeLessThanOrEqual(all);
  await page.getByTestId('ledger-search').fill('zzzz no such text');
  await expect(list).toHaveCount(0);
  await page.getByTestId('ledger-search').fill('');
  await page.getByTestId('ledger-whose-all').click();
  await expect(list).toHaveCount(all);
  await page.getByTestId('ledger-close').click();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByTestId('save-name').fill('ledger');
  await page.getByTestId('save-confirm').click();
  await expect(page.getByTestId('status')).toContainText('Saved to “ledger”');
  await page.reload();
  await start(page);
  await page.getByRole('button', { name: 'Load' }).click();
  await page.getByTestId('load-ledger').click();
  await expect(page.getByTestId('status')).toContainText('State hash matches');
  await page.getByTestId('ledger-button').click();
  await expect(page.getByTestId('ledger-list').locator('li')).toHaveCount(all);
  expect(errors).toEqual([]);
});
