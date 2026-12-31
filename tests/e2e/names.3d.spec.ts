import { expect, test, type Page } from '@playwright/test';

type Hooks = {
  view: {
    centerOn(c: number, r: number, ppt?: number): void;
    debugNames(): readonly { id: string; text: string }[];
  };
};
const names = (page: Page) =>
  page.evaluate(
    () =>
      (window as unknown as { __anno?: Hooks }).__anno?.view.debugNames().map((n) => n.id) ?? [],
  );

/**
 * Owner request (31 December 2026): names on the map. Each player at one computer reads the names
 * of the realms and lands they know, and no others; the switch in the Settings takes them away.
 */
test('names on the map: only what the player knows, and a switch', async ({ page }) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=world_1000&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('humans').selectOption('2');
  await page.getByTestId('hotseat-2').selectOption('chichen');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Byzantine', { timeout: 60_000 });
  await expect.poll(() => names(page), { timeout: 60_000 }).toContain('byzantium');
  const first = await names(page);
  expect(first).toContain('black_sea');
  expect(first).not.toContain('chichen');
  expect(first).not.toContain('gulf_of_mexico');

  await page.keyboard.press('t');
  await expect(page.getByTestId('handover')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('handover-ready').click();
  await expect(page.getByTestId('faction')).toContainText('Chich', { timeout: 60_000 });
  await expect.poll(() => names(page), { timeout: 60_000 }).toContain('chichen');
  const second = await names(page);
  expect(second).not.toContain('byzantium');
  expect(second).not.toContain('black_sea');

  await page.evaluate(() =>
    (window as unknown as { __anno: Hooks }).__anno.view.centerOn(365, 205, 20),
  );
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-map-names').uncheck();
  await expect.poll(() => names(page)).toEqual([]);
  await page.getByTestId('set-map-names').check();
  await expect.poll(() => names(page), { timeout: 60_000 }).toContain('chichen');
  expect(errors).toEqual([]);
});
