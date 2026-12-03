import { expect, test } from '@playwright/test';

/** Phase 15b: the advisor gives hints, which can be dismissed, followed, or switched off. */
test('the advisor speaks, can be dismissed and switched off', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });

  const card = page.getByTestId('advisor');
  await expect(card).toBeVisible({ timeout: 15_000 });
  const first = await page.getByTestId('advisor-hint').textContent();
  expect(first?.length).toBeGreaterThan(10);
  if (process.env['PHASE15_SHOTS']) {
    await card.screenshot({ path: 'docs/mockups/phase15b/advisor.png' });
    await page.screenshot({ path: 'docs/mockups/phase15b/advisor_screen.png' });
  }

  // "Show me" opens the town the hint is about.
  if (await page.getByTestId('advisor-show').count()) {
    await page.getByTestId('advisor-show').click();
    await expect(page.getByTestId('settlement-panel')).toBeVisible();
    await page.keyboard.press('Escape');
  }

  // Dismissed: the next hint (or none) takes its place.
  await page.getByTestId('advisor-dismiss').click();
  await expect
    .poll(async () =>
      (await page.getByTestId('advisor').count())
        ? await page.getByTestId('advisor-hint').textContent()
        : null,
    )
    .not.toBe(first);

  // Folded away and back.
  if (await card.count()) {
    await page.getByTestId('advisor-fold').click();
    await page.getByTestId('advisor-unfold').click();
    await expect(card).toBeVisible();
    // Switched off: gone, and Settings shows the switch unticked.
    await page.getByTestId('advisor-off').click();
    await expect(card).toHaveCount(0);
  }
  const kept = await page.evaluate(() => window.localStorage.getItem('anno-mundi.settings'));
  expect(kept).toContain('"advisor":false');
  expect(errors).toEqual([]);
});
