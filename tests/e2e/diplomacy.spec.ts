import { expect, test } from '@playwright/test';

test('relations, the deal builder with a live answer, and a proposal', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill('11');
  // Wait for this game to start: starting a game clears the selection and moves the camera.
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await expect(page.getByTestId('status')).toContainText('seed 11)');

  await page.keyboard.press('g');
  const win = page.getByTestId('diplomacy');
  await expect(win).toContainText('Your reputation');
  // Rus' is Byzantium's ally in 1000.
  await page.getByTestId('realm-rus').click();
  await expect(page.getByTestId('realm-panel')).toContainText('Alliance');
  // Venice: propose map sharing; the answer is shown before sending.
  await page.getByTestId('realm-venice').click();
  await page.getByTestId('deal-mapInfo').check();
  await expect(page.getByTestId('deal-likelihood')).toContainText(/accept|refuse/);
  await page.getByTestId('deal-propose').click();
  await expect(page.getByTestId('status')).toContainText(/Venice/);
  expect(errors).toEqual([]);
});
