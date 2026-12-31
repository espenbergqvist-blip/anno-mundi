import { expect, test, type Page } from '@playwright/test';

type Hooks = {
  view: {
    centerOn(c: number, r: number, ppt?: number): void;
    screenPositionOfTile(c: number, r: number): { x: number; y: number };
    screenPositionOfArmy(id: string): { x: number; y: number } | null;
    debugLit(): string | null;
    debugNames(): readonly { id: string }[];
  };
};
const tile = (lon: number, lat: number) => [(lon + 180) * 4, (72 - lat) * 4] as const;
const lit = (page: Page) =>
  page.evaluate(() => (window as unknown as { __anno: Hooks }).__anno.view.debugLit());
const look = (page: Page, lon: number, lat: number, ppt: number) =>
  page.evaluate(
    ([c, r, p]) => (window as unknown as { __anno: Hooks }).__anno.view.centerOn(c, r, p),
    [...tile(lon, lat), ppt] as const,
  );
/** Moves the pointer over a place on the map; returns where that is on the screen. */
async function point(page: Page, lon: number, lat: number) {
  const p = await page.evaluate(
    ([c, r]) => (window as unknown as { __anno: Hooks }).__anno.view.screenPositionOfTile(c, r),
    tile(lon, lat),
  );
  await page.mouse.move(p.x - 3, p.y);
  await page.mouse.move(p.x, p.y);
  return p;
}
const begin = async (page: Page, faction: string, second?: string) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=world_1000&notitle=1');
  await page.getByTestId(`faction-${faction}`).check();
  if (second) {
    await page.getByTestId('humans').selectOption('2');
    await page.getByTestId('hotseat-2').selectOption(second);
  }
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('start-game')).toHaveCount(0, { timeout: 60_000 });
  await page.waitForFunction(
    () => Boolean((window as unknown as { __anno?: Partial<Hooks> }).__anno?.view),
    undefined,
    { timeout: 60_000 },
  );
  return errors;
};

/**
 * Owner request (31 December 2026): the realm under the pointer lights up, and the map can be
 * coloured by relations and by cultures besides realms and faiths, all from one button.
 */
for (const map of ['3d', '2d'] as const)
  test(`the views of the ${map} map: one list, relations, cultures, and the realm that lights up`, async ({
    page,
  }) => {
    test.setTimeout(400_000);
    await page.addInitScript(
      (m) => localStorage.setItem('anno-mundi.settings', JSON.stringify({ map: m })),
      map,
    );
    const errors = await begin(page, 'byzantium');
    const menu = page.getByTestId('map-menu');
    const note = page.getByTestId('map-note');
    await look(page, 30, 40, 9);

    // The land as it is: the realm lights up without a note; at sea and on unknown land nothing.
    await expect
      .poll(async () => (await point(page, 33, 39), lit(page)), { timeout: 60_000 })
      .toBe('byzantium');
    await expect(note).toHaveCount(0);
    await expect.poll(async () => (await point(page, 34, 43), lit(page))).toBeNull();

    // Realms, by the key: the note names the realm and what it is to the player.
    await page.keyboard.press('p');
    await expect(menu).toHaveAttribute('data-mode', 'political');
    await point(page, 21.5, 42);
    await expect(note).toContainText('Bulgarian Tsardom');
    await expect(note).toContainText('At war');
    expect(await lit(page)).toBe('bulgaria');

    // Relations, from the list, with the keyboard alone.
    await menu.click();
    await expect(page.getByTestId('map-political')).toHaveAttribute('aria-checked', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(menu).toHaveAttribute('data-mode', 'relations');
    await expect(page.getByTestId('map-relations')).toHaveCount(0);
    const relations = page.getByTestId('relations-legend');
    await expect(relations).toContainText('Relations: Byzantine Empire');
    await expect(page.getByTestId('relations-key-war')).toContainText('(1)');

    // A click on another realm shows its relations, and there is a way back.
    const p = await point(page, 21.5, 42);
    await page.mouse.click(p.x, p.y);
    await expect(relations).toContainText('Relations: Bulgarian Tsardom');
    await point(page, 33, 39);
    await expect(note).toContainText('At war · to Bulgarian Tsardom');
    await page.getByTestId('relations-back').click();
    await expect(relations).toContainText('Relations: Byzantine Empire');

    // Cultures; the names of the realms stay on the map in every view.
    await page.keyboard.press('2');
    const cultures = page.getByTestId('culture-legend');
    await expect(cultures).toContainText('Greek');
    await expect(cultures).not.toContainText('Maya');
    await point(page, 33, 39);
    await expect(note).toContainText('Greek');
    // (Worked out a little in each picture: without a graphics chip that takes a while.)
    await expect
      .poll(
        () =>
          page.evaluate(() =>
            (window as unknown as { __anno: Hooks }).__anno.view.debugNames().map((n) => n.id),
          ),
        { timeout: 60_000 },
      )
      .toContain('byzantium');
    await page.getByTestId('culture-map-off').click();
    await expect(menu).toHaveAttribute('data-mode', 'land');

    // While an order is being aimed no realm lights up; afterwards it does again.
    await page.getByTestId('outliner').getByText('Basil II').click();
    await expect(page.getByTestId('army-panel')).toBeVisible();
    await look(page, 30, 40, 9);
    await point(page, 33, 39);
    await expect.poll(() => lit(page)).toBeNull();
    await page.keyboard.press('Escape');
    await point(page, 32, 39);
    await expect.poll(() => lit(page)).toBe('byzantium');
    expect(errors).toEqual([]);
  });

test('two players at one computer: the relations of the one whose turn it is', async ({ page }) => {
  test.setTimeout(400_000);
  const errors = await begin(page, 'byzantium', 'chichen');
  await page.keyboard.press('1');
  const relations = page.getByTestId('relations-legend');
  await expect(relations).toContainText('Relations: Byzantine Empire');
  await page.keyboard.press('t');
  await expect(page.getByTestId('handover')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('handover-ready').click();
  await expect(page.getByTestId('faction')).toContainText('Chich', { timeout: 60_000 });
  await expect(relations).toContainText('Relations: Chich');
  await expect(relations).not.toContainText('Byzantine');
  await page.keyboard.press('2');
  await expect(page.getByTestId('culture-legend')).toContainText('Maya');
  await expect(page.getByTestId('culture-legend')).not.toContainText('Greek');
  // Nothing of the land this player has never heard of lights up.
  await look(page, 30, 40, 9);
  await point(page, 33, 39);
  await page.waitForTimeout(500);
  expect(await lit(page)).toBeNull();
  await expect(page.getByTestId('map-note')).toHaveCount(0);
  expect(errors).toEqual([]);
});
