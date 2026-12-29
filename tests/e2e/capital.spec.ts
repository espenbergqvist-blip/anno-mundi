import { test, expect } from '@playwright/test';
import { startGame } from './startGame.ts';

type Mark = { id: string; major: boolean; color: string };
interface MapSpy {
  __anno: { view: { setMarkers(list: Mark[]): void } };
  __marks?: Mark[];
}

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
  // What the map is told of its towns from here on.
  await page.evaluate(() => {
    const w = window as unknown as MapSpy;
    const { view } = w.__anno;
    const tell = view.setMarkers.bind(view);
    view.setMarkers = (list) => tell((w.__marks = list));
  });
  const mark = (id: string) =>
    page.evaluate((id) => (window as unknown as MapSpy).__marks?.find((m) => m.id === id), id);
  await btn.click();
  await expect(btn).toHaveCount(0);
  await expect(page.getByTestId('settlement-panel').getByLabel('Capital')).toBeVisible();

  // Found by the review of speed pass 5: the flat map kept the old capital's large mark, and the
  // old colours after the switch to the colour-blind ones, until some town changed hands.
  await expect.poll(async () => (await mark('ancyra'))?.major).toBe(true);
  const purple = (await mark('ancyra'))!.color;
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-cb').selectOption('on');
  await expect.poll(async () => (await mark('ancyra'))!.color).not.toBe(purple);
});
