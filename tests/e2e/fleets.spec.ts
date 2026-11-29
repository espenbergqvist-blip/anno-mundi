import { expect, test } from '@playwright/test';

interface Anno {
  screenPositionOfArmy: (id: string) => { x: number; y: number } | null;
  screenPositionOfTile: (col: number, row: number) => { x: number; y: number };
  centerOn: (id: string) => void;
}

/** Phase 6b: the Byzantine fleet lies at Constantinople; select it, read its panel, sail it. */
test('a fleet can be selected and sailed', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: Anno }).__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.centerOn('constantinople'),
  );
  await page.waitForTimeout(500);
  const pos = await page
    .waitForFunction(() =>
      (window as unknown as { __anno: Anno }).__anno.screenPositionOfArmy('fleet_1'),
    )
    .then((h) => h.jsonValue());
  await page.mouse.click(pos!.x, pos!.y);
  const panel = page.getByTestId('fleet-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Dromon');
  // Right-click the Sea of Marmara (40.75°N, 28.5°E); the fleet's movement drops.
  const before = await panel.textContent();
  const sea = await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.screenPositionOfTile(834, 125),
  );
  await page.mouse.click(sea.x, sea.y, { button: 'right' });
  await expect(panel).not.toHaveText(before ?? '', { timeout: 5000 });
  expect(errors).toEqual([]);
});
