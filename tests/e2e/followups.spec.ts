import { expect, test } from '@playwright/test';

/** Owner requests after Phase 9: idle settlements, and a filter for the summary's "Elsewhere". */
test('idle settlements list and the Elsewhere filter', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });

  // Idle settlements: the count, the list, and a click opens the settlement.
  const button = page.getByTestId('idle-button');
  const count = async () => Number(((await button.textContent()) ?? '').match(/\d+/)![0]);
  const before = await count();
  expect(before).toBeGreaterThan(0);
  await button.click();
  const list = page.getByTestId('idle-list');
  await expect(list).toBeVisible();
  const first = list.locator('button[data-testid^="idle-"]').first();
  const id = ((await first.getAttribute('data-testid')) ?? '').replace('idle-', '');
  await first.click();
  const panel = page.getByTestId('settlement-panel');
  await expect(panel).toBeVisible();
  await panel.locator('button[data-testid^="build-"]').first().click();
  await expect.poll(count).toBe(before - 1);
  await expect(list.getByTestId(`idle-${id}`)).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.keyboard.press('i');
  await expect(list).toHaveCount(0);

  // Elsewhere filter: Near me by default; All shows at least as much.
  // Play until something happens elsewhere (usually the first turn or two).
  for (let i = 0; i < 6 && !(await page.getByTestId('elsewhere-near').isVisible()); i++) {
    const turn = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(turn ?? '', { timeout: 60_000 });
    await expect(page.getByTestId('turn-summary')).toBeVisible();
  }
  await expect(page.getByTestId('elsewhere-near')).toHaveAttribute('aria-pressed', 'true');
  const shown = () => page.getByTestId('elsewhere-list').locator('li').count();
  const near = await shown();
  await page.getByTestId('elsewhere-all').click();
  expect(await shown()).toBeGreaterThanOrEqual(near);
  await page.getByTestId('elsewhere-wars').click();
  await expect(page.getByTestId('elsewhere-wars')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
