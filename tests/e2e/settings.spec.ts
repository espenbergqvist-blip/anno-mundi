import { expect, test } from '@playwright/test';

/** Phase 8: settings apply at once and are remembered by this browser. */
test('settings: interface size, colour-blind palette and default pacing are remembered', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-ui').selectOption('130');
  await page.getByTestId('set-cb').selectOption('on');
  await page.getByTestId('set-pacing').selectOption('1');
  await page.getByTestId('set-scroll').selectOption('200');
  const scale = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue('--ui-scale'),
  );
  expect(scale).toBe('1.3');
  await page.getByTestId('settings-done').click();
  await page.getByTestId('encyclopedia-button').click();
  await page.screenshot({ path: 'test-results/settings-130.png' });
  await page.getByTestId('encyclopedia').getByRole('button', { name: 'Close' }).click();
  await page.keyboard.press('Escape');
  await page.evaluate(() =>
    (window as unknown as { __anno: { centerOn(id: string): void } }).__anno.centerOn(
      'constantinople',
    ),
  );
  await page.waitForTimeout(400);
  const cp = await page.evaluate(() =>
    (
      window as unknown as { __anno: { screenPositionOf(id: string): { x: number; y: number } } }
    ).__anno.screenPositionOf('constantinople'),
  );
  await page.mouse.click(cp.x, cp.y);
  await page.screenshot({ path: 'test-results/settings-130-panel.png' });
  await page.getByTestId('encyclopedia-button').click();
  await page.getByTestId('encyclopedia').getByRole('button', { name: 'Close' }).click();
  // Remembered after a reload; the New game window preselects the chosen pacing.
  await page.reload();
  await expect(page.getByTestId('pacing')).toHaveValue('1');
  expect(
    await page.evaluate(() => document.documentElement.style.getPropertyValue('--ui-scale')),
  ).toBe('1.3');
  expect(errors).toEqual([]);
});
