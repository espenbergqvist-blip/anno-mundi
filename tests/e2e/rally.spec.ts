import { expect, test, type Page } from '@playwright/test';

type Hooks = {
  centerOn(id: string): void;
  screenPositionOf(id: string): { x: number; y: number } | null;
};
const hooks = (page: Page) =>
  page.evaluate(() => Boolean((window as unknown as { __anno?: Hooks }).__anno));

/**
 * Owner request (Phase 17c-3): with a town selected, a right-click on the map sets where its newly
 * trained troops march (a small flag shows for a moment); a right-click on the town stops it.
 */
test('a town’s rally point is set with a right-click and cleared on the town', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Byzantine', { timeout: 30_000 });
  await expect.poll(() => hooks(page), { timeout: 30_000 }).toBe(true);
  await page.evaluate(() =>
    (window as unknown as { __anno: Hooks }).__anno.centerOn('constantinople'),
  );
  await page.waitForTimeout(800);
  const at = async () =>
    (await page.evaluate(() =>
      (window as unknown as { __anno: Hooks }).__anno.screenPositionOf('constantinople'),
    ))!;
  const p = await at();
  await page.mouse.click(p.x, p.y);
  const rally = page.getByTestId('rally');
  await expect(rally).toContainText('stay in the garrison');
  await page.mouse.click(p.x - 120, p.y - 30, { button: 'right' });
  await expect(page.getByTestId('rally-flag')).toHaveCount(1);
  await expect(rally).toContainText('New troops march to');
  // The flag is only a moment's sign. (It goes with a picture of the map, which on a busy machine
  // can be a long time coming: 5 s was too short on GitHub.)
  await expect(page.getByTestId('rally-flag')).toHaveCount(0, { timeout: 30_000 });
  const q = await at();
  await page.mouse.click(q.x, q.y, { button: 'right' });
  await expect(rally).toContainText('stay in the garrison');
  expect(errors).toEqual([]);
});
