import { expect, test } from '@playwright/test';

/** Phase 6a: the whole world is the default scenario; the regional slice stays selectable. */
test('the world scenario opens by default, plays a turn, and the slice can be chosen', async ({
  page,
}) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1');
  // Phase 9: the whole world (1,516 settlements) takes a few seconds to load on a slow CI machine.
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await expect(page.getByTestId('scenario-select')).toHaveValue('world_1000');
  await page.getByTestId('faction-chola').check();
  // Phase 7: difficulty is chosen in the New game window.
  await page.getByTestId('difficulty').selectOption('hard');
  await expect(page.getByText('30% more and are far more warlike')).toBeVisible();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Chola', { timeout: 30_000 });
  // Phase 7: the Technology window lists the era and every technology.
  await page.getByTestId('tech-button').click();
  await expect(page.getByTestId('tech')).toContainText('Early era');
  await expect(page.getByTestId('tech')).toContainText('Water-powered mill');
  await page.getByTestId('tech').getByRole('button', { name: 'Close' }).click();
  const before = await page.getByTestId('turn').textContent();
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 60_000 });

  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByTestId('scenario-select').selectOption('regional_slice');
  await page.waitForURL(/scenario=regional_slice/);
  await expect(page.getByTestId('scenario-select')).toHaveValue('regional_slice');
  await expect(page.getByTestId('faction-chola')).toHaveCount(0);
  expect(errors).toEqual([]);
});
