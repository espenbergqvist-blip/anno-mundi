import { test, expect } from '@playwright/test';
import { startGame } from './startGame.ts';

/** Owner request (December 2026): the player can move the capital from a settlement's panel. */
test('the capital can be moved from a settlement panel', async ({ page }) => {
  test.setTimeout(200_000);
  await page.goto('/?notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await startGame(page);
  await page.waitForFunction(() => Boolean(window.__anno));
  await page.evaluate(() => window.__anno!.centerOn('ancyra'));
  await page.waitForTimeout(1500);
  const p = await page.evaluate(() => window.__anno!.screenPositionOf('ancyra'));
  expect(p).not.toBeNull();
  await page.mouse.click(p!.x, p!.y);
  const btn = page.getByTestId('make-capital');
  await expect(btn).toBeVisible();
  await btn.click();
  await expect(btn).toHaveCount(0);
  await expect(page.getByTestId('settlement-panel').getByLabel('Capital')).toBeVisible();
});
