import { expect, test } from '@playwright/test';

// Speed pass 5: a smaller window, since the map is drawn without a graphics chip on the machines
// that run the tests, and 60 hand-overs wait for it. (The layout at full size has its own tests.)
test.use({ viewport: { width: 1280, height: 800 } });

/**
 * Phase 8 acceptance: hot-seat with 3 humans plays 20 turns, and the hand-over screen hides the
 * previous player's view each time (brief §10).
 */
test('three humans play 20 hot-seat turns with a hand-over between each', async ({ page }) => {
  test.setTimeout(600_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('scenario-select')).toHaveValue('regional_slice');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('humans').selectOption('3');
  await page.getByTestId('hotseat-2').selectOption('fatimids');
  await page.getByTestId('hotseat-3').selectOption('cordoba');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Byzantine');

  const order = ['Fatimid', 'Córdoba', 'Byzantine'];
  const dismiss = async () => {
    const summary = page.getByTestId('turn-summary');
    if (await summary.isVisible()) await page.keyboard.press('Escape');
  };
  for (let turn = 0; turn < 20; turn++) {
    const date = await page.getByTestId('date').textContent();
    for (const next of order) {
      await dismiss();
      await page.getByTestId('end-turn').click();
      const handover = page.getByTestId('handover');
      await expect(handover).toBeVisible({ timeout: 120_000 });
      // The previous player's realm is hidden behind the opaque screen.
      await expect(handover).toContainText(next);
      await expect(page.getByTestId('handover-ready')).toBeFocused();
      await page.getByTestId('handover-ready').click();
      await expect(handover).toHaveCount(0);
      await expect(page.getByTestId('faction')).toContainText(next);
    }
    // After the last human, the turn resolved and the date moved on.
    await expect(page.getByTestId('date')).not.toHaveText(date ?? '');
  }
  expect(errors).toEqual([]);
});

/**
 * Speed pass 5: a second press of T, a moment too late, ended the turn of the next player, who had
 * not even sat down. No key of the game works behind the hand-over card, but its own button does.
 */
test('no key of the game works behind the hand-over card', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('scenario-select')).toHaveValue('regional_slice');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('humans').selectOption('3');
  await page.getByTestId('hotseat-2').selectOption('fatimids');
  await page.getByTestId('hotseat-3').selectOption('cordoba');
  await page.getByTestId('seed').fill('11');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText('11', { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  const camera = () =>
    page.evaluate(() => {
      const { cx, cy, ppt } = (
        window as unknown as {
          __anno: { view: { getCamera(): { cx: number; cy: number; ppt: number } } };
        }
      ).__anno.view.getCamera();
      return [cx, cy, ppt];
    });
  const handover = page.getByTestId('handover');
  await page.keyboard.press('t');
  await expect(handover).toContainText('Fatimid', { timeout: 60_000 });
  const before = await camera();
  // End turn, Diplomacy, the list of keys, Settings, the next town, along the map, nearer.
  for (const key of ['t', 'g', '?', 'o', 'n', '+', 'Escape']) await page.keyboard.press(key);
  await page.keyboard.press('w', { delay: 300 });
  await page.keyboard.press('Tab');
  await page.waitForTimeout(1500);
  await expect(handover).toContainText('Fatimid');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  expect(await camera()).toEqual(before);
  await expect(page.getByTestId('handover-ready')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(handover).toHaveCount(0);
  await expect(page.getByTestId('faction')).toContainText('Fatimid');
  // From here on the keys are the player's.
  await page.keyboard.press('t');
  await expect(handover).toContainText('Córdoba', { timeout: 60_000 });
  await page.keyboard.press('Space');
  await expect(page.getByTestId('faction')).toContainText('Córdoba');
});
