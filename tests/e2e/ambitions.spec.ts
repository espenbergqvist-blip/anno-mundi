import { expect, test } from '@playwright/test';

/** Phase 15a: the Ambitions window, and a crisis warning that asks the player how to prepare. */
test('ambitions are listed, and a crisis card offers its choices', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('faction-liao').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Liao', { timeout: 30_000 });

  // The Ambitions window: the realm's own ambitions, each with its steps and reward.
  await page.getByTestId('ambitions-button').click();
  const win = page.getByTestId('ambitions');
  await expect(win).toBeVisible();
  expect(await win.locator('section[data-testid^="ambition-"]').count()).toBeGreaterThanOrEqual(3);
  await expect(win).toContainText('On fulfilment');
  if (process.env['PHASE15_SHOTS'])
    await win.screenshot({ path: 'docs/mockups/phase15a/ambitions.png' });
  await win.getByRole('button', { name: 'Close' }).click();
  await expect(win).toHaveCount(0);
  // And by its key.
  await page.keyboard.press('j');
  await expect(win).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(win).toHaveCount(0);

  // A crisis is announced: the card names the danger and offers ways to prepare.
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.evaluate(() =>
    (window as unknown as { __anno: { crisis: (id: string) => Promise<void> } }).__anno.crisis(
      'mongol_crisis',
    ),
  );
  const card = page.locator('[data-testid="story"][aria-label="A storm on the steppe"]');
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText('expected in');
  await expect(card.locator('button[data-testid^="story-choice-"]')).toHaveCount(3);
  if (process.env['PHASE15_SHOTS'])
    await card.screenshot({ path: 'docs/mockups/phase15a/crisis_card.png' });
  await card.getByTestId('story-choice-submit').click();
  await expect(card).toHaveCount(0);
  expect(errors).toEqual([]);
});
