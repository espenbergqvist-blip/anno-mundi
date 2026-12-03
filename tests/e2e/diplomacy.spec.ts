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

/** Owner request (December 2026): a foreign town's panel opens Diplomacy with its realm chosen. */
test('Negotiate on a foreign town opens Diplomacy with that realm selected', async ({ page }) => {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Byzantine Empire');
  await expect(async () => {
    await page.evaluate(() => window.__anno!.centerOn('ohrid'));
    await page.waitForTimeout(400);
    const p = await page.evaluate(() => window.__anno!.screenPositionOf('ohrid'));
    await page.mouse.click(p!.x, p!.y);
    await expect(page.getByTestId('negotiate')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await page.getByTestId('negotiate').click();
  await expect(page.getByTestId('diplomacy')).toBeVisible();
  await expect(page.getByTestId('realm-panel')).toContainText('Bulgarian Tsardom');
});
