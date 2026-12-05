import { expect, test } from '@playwright/test';

/** Phase 16b: achievements are announced when earned and listed, all visible, in their window. */
test('the first turn earns an achievement; the window lists them all', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // The notice slides in; on slow CI machines Playwright never saw it stand still (December 2026).
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });

  const notice = page.getByTestId('achievement-notice');
  await expect(notice).toContainText('The first page');
  await expect(notice).not.toContainText('A full treasury');
  if (process.env['PHASE16_SHOTS']) {
    await page.waitForTimeout(700);
    await page.screenshot({ path: 'docs/mockups/phase16b/achievement_notice.png' });
  }
  // Kept in this browser.
  const kept = await page.evaluate(() =>
    Object.keys(JSON.parse(localStorage.getItem('anno-mundi.achievements') ?? '{}') as object),
  );
  expect(kept).toContain('first_turn');

  await page.keyboard.press('Escape');
  // A direct click: the notice hides itself after 6 s, so no waiting for it to stand still.
  await notice.dispatchEvent('click');
  const win = page.getByTestId('achievements');
  await expect(win).toBeVisible();
  await expect(page.getByTestId('ach-first_turn')).toHaveAttribute('data-earned', 'yes');
  await expect(page.getByTestId('ach-first_turn')).toContainText('Byzantine Empire, 1000, Normal');
  await expect(page.getByTestId('ach-victory')).toHaveAttribute('data-earned', 'no');
  await expect(page.getByTestId('ach-victory')).toContainText('Win a campaign.');
  const all = await win.locator('li').count();
  expect(all).toBeGreaterThanOrEqual(28);
  await expect(page.getByTestId('achievements-count')).toContainText(`of ${all} earned`);
  if (process.env['PHASE16_SHOTS'])
    await win.screenshot({ path: 'docs/mockups/phase16b/achievements.png' });
  await win.getByRole('button', { name: 'Close' }).click();
  await expect(win).toHaveCount(0);

  // A later turn does not announce it again.
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });
  await page.waitForTimeout(1500);
  await expect(
    page.getByTestId('achievement-notice').filter({ hasText: 'The first page' }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the title screen opens the achievements', async ({ page }) => {
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('title-achievements').click();
  await expect(page.getByTestId('achievements')).toBeVisible();
  await expect(page.getByTestId('achievements-count')).toContainText('0 of');
});
