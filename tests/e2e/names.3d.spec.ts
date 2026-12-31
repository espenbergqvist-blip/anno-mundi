import { expect, test, type Page } from '@playwright/test';

type Hooks = {
  view: {
    centerOn(c: number, r: number, ppt?: number): void;
    debugNames(): readonly { id: string; text: string }[];
  };
};
type Far = {
  centerOn(id: string): void;
  screenPositionOf(id: string): { x: number; y: number } | null;
  view: Hooks['view'] & { getCamera(): { cx: number; cy: number } };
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

/**
 * Owner request (31 December 2026): far out the signs of small towns make room for the names of the
 * realms. What still shows can be clicked, what does not cannot, and near by all is as before.
 */
test('far out only the signs that show can be clicked; near by all towns can', async ({ page }) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=world_1000&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Byzantine', { timeout: 60_000 });
  await expect.poll(() => names(page), { timeout: 60_000 }).toContain('byzantium');
  const panel = page.getByTestId('settlement-panel');
  /** Clicks a town with the map at this zoom, in the middle of the screen. */
  const click = async (id: string, ppt: number) => {
    const p = await page.evaluate(
      ([town, zoom]) => {
        const a = (window as unknown as { __anno: Far }).__anno;
        a.centerOn(town);
        const { cx, cy } = a.view.getCamera();
        a.view.centerOn(cx - 0.5, cy - 0.5, zoom);
        return a.screenPositionOf(town)!;
      },
      [id, ppt] as const,
    );
    await page.waitForTimeout(800);
    await page.mouse.click(p.x, p.y);
  };
  const FAR = 3.8;
  // A small town of the player, and a capital of somebody else.
  await click('patras', FAR);
  await expect(panel).toContainText('Patras');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await click('rome', FAR);
  await expect(panel).toContainText('Rome');
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  // A small town of somebody else.
  await click('erfurt', FAR);
  await page.waitForTimeout(800);
  await expect(panel).toHaveCount(0);
  await click('erfurt', 14);
  await expect(panel).toContainText('Erfurt');
  expect(errors).toEqual([]);
});
