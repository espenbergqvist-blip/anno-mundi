import { expect, test } from '@playwright/test';

/** Phase 6b: a realm event offers a choice in a window; choosing applies it and closes the window. */
test('a realm event appears with choices and can be answered', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill('31');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText('seed 31)');
  const story = page.getByTestId('story');
  for (let i = 0; i < 25 && !(await story.isVisible()); i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 30_000 });
    // The event window opens just after the turn view updates.
    await page.waitForTimeout(600);
  }
  await expect(story).toBeVisible();
  const choices = story.locator('button[data-testid^="story-choice-"]');
  expect(await choices.count()).toBeGreaterThanOrEqual(2);
  const title = await story.getAttribute('aria-label');
  await choices.first().click();
  // The answered event closes (another waiting event may take its place).
  await expect(page.locator(`[data-testid="story"][aria-label="${title}"]`)).toHaveCount(0);
  expect(errors).toEqual([]);
});
