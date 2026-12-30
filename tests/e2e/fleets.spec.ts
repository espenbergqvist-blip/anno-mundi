import { expect, test } from '@playwright/test';

interface Anno {
  screenPositionOfArmy: (id: string) => { x: number; y: number } | null;
  screenPositionOfTile: (col: number, row: number) => { x: number; y: number };
  centerOn: (id: string) => void;
  view: { debugPath: () => number; debugLayouts: () => Record<string, number> };
}

/** Phase 6b: the Byzantine fleet lies at Constantinople; select it, read its panel, sail it. */
test('a fleet can be selected and sailed', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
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
  // Owner report (26 December 2026): the line to where the fleet can go always shows, as an army's
  // does: also once its movement is spent, and for a port as for open water.
  const line = () =>
    page.evaluate(() => (window as unknown as { __anno: Anno }).__anno.view.debugPath());
  const hover = async (col: number, row: number) => {
    await page.mouse.move(700, 60);
    const at = await page.evaluate(
      ([c, r]) => (window as unknown as { __anno: Anno }).__anno.screenPositionOfTile(c!, r!),
      [col, row],
    );
    await page.mouse.move(at.x, at.y, { steps: 3 });
    return at;
  };
  await hover(850, 118); // the Black Sea
  await expect.poll(line).toBeGreaterThan(5);
  // Speed pass 5: another route lays out the route alone, not every town in view with its name.
  const layouts = () =>
    page.evaluate(() => ({
      ...(window as unknown as { __anno: Anno }).__anno.view.debugLayouts(),
    }));
  const still = async () => {
    const a = JSON.stringify(await layouts());
    await page.waitForTimeout(300);
    return JSON.stringify(await layouts()) === a;
  };
  await expect.poll(still).toBe(true); // (the fleet has arrived, and all ground is painted)
  const was = await layouts();
  await hover(846, 118);
  await expect.poll(async () => (await layouts())['route']).toBeGreaterThan(was['route']!);
  const now = await layouts();
  for (const layer of ['towns', 'alerts', 'armies', 'agents', 'fog', 'minimap'])
    expect(now[layer], layer).toBe(was[layer]);
  // Sail to and fro until no movement is left.
  for (let i = 0; i < 6 && !/Movement left\s*0 /.test((await panel.innerText()) ?? ''); i++) {
    const to = await hover(i % 2 ? 834 : 850, i % 2 ? 125 : 118);
    await page.mouse.click(to.x, to.y, { button: 'right' });
    await page.waitForTimeout(700);
  }
  await expect(panel).toContainText(/Movement left\s*0/);
  await hover(834, 125);
  await expect.poll(line).toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

/** Owner request (Phase 8): with an army selected, right-clicking one's own fleet boards it. */
test('right-clicking a fleet with an army selected boards it', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: Anno }).__anno));
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
  await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.centerOn('constantinople'),
  );
  await page.waitForTimeout(500);
  const city = await page
    .waitForFunction(() =>
      (
        window as unknown as { __anno: Anno & { screenPositionOf: (id: string) => unknown } }
      ).__anno.screenPositionOf('constantinople'),
    )
    .then((h) => h.jsonValue() as Promise<{ x: number; y: number }>);
  await page.mouse.click(city.x, city.y);
  await page.getByTestId('garrison-0').click();
  await page.mouse.click(city.x, city.y, { button: 'right' });
  await expect(page.getByTestId('army-panel')).toBeVisible();
  const fleet = await page
    .waitForFunction(() =>
      (window as unknown as { __anno: Anno }).__anno.screenPositionOfArmy('fleet_1'),
    )
    .then((h) => h.jsonValue());
  await page.mouse.click(fleet!.x, fleet!.y, { button: 'right' });
  // The army is aboard: select the fleet and read its panel.
  await page.keyboard.press('Escape');
  await page.mouse.click(fleet!.x, fleet!.y);
  await expect(page.getByTestId('fleet-panel')).toContainText('an army of');
  // Owner request (27 December 2026): aboard a fleet without a voyage, it is among the idle armies.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('fleet-panel')).toHaveCount(0);
  await page.getByTestId('idle-button').click();
  const aboard = page.getByTestId('idle-list').getByRole('button', { name: /aboard, no voyage/ });
  await expect(aboard).toHaveCount(1);
  await aboard.click();
  await expect(page.getByTestId('fleet-panel')).toContainText('an army of');
  expect(errors).toEqual([]);
});
