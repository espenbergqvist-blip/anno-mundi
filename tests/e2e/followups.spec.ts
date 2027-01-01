import { expect, test } from '@playwright/test';

/** Owner requests after Phase 9: idle settlements and armies, and a filter for the summary's "Elsewhere". */
test('idle settlements list and the Elsewhere filter', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });

  // Idle settlements: the count, the list, and a click opens the settlement.
  const button = page.getByTestId('idle-button');
  const count = async () => Number(((await button.textContent()) ?? '').match(/\d+/)![0]);
  const before = await count();
  expect(before).toBeGreaterThan(0);
  await button.click();
  const list = page.getByTestId('idle-list');
  await expect(list).toBeVisible();
  const first = list
    .locator(
      'button[data-testid^="idle-"]:not([data-testid^="idle-army-"]):not([data-testid^="idle-agent-"])',
    )
    .first();
  const id = ((await first.getAttribute('data-testid')) ?? '').replace('idle-', '');
  await first.click();
  const panel = page.getByTestId('settlement-panel');
  await expect(panel).toBeVisible();
  await panel.locator('button[data-testid^="build-"]').first().click();
  await expect.poll(count).toBe(before - 1);
  await expect(list.getByTestId(`idle-${id}`)).toHaveCount(0);
  // Idle armies: a new army appears in the list; marching it removes it.
  await panel.getByTestId('garrison-0').click();
  // (The map may be a moment behind the panel: the town has a place once it is drawn.)
  type Hooks = { __anno?: { screenPositionOf(id: string): { x: number; y: number } | null } };
  const town = await page
    .waitForFunction((id) => (window as unknown as Hooks).__anno?.screenPositionOf(id) ?? null, id)
    .then((h) => h.jsonValue());
  await page.mouse.click(town!.x, town!.y, { button: 'right' });
  await expect(page.getByTestId('army-panel')).toBeVisible();
  const armyItems = list.locator('button[data-testid^="idle-army-"]');
  await expect(armyItems.first()).toBeVisible();
  const armyCount = await armyItems.count();
  const armyId = ((await armyItems.first().getAttribute('data-testid')) ?? '').replace(
    'idle-army-',
    '',
  );
  await armyItems.first().click();
  await expect(page.getByTestId('army-panel')).toBeVisible();
  // The map goes to the army at once, but its place on the screen follows with the next picture drawn:
  // a machine without a graphics card may need longer than any fixed pause.
  const offCentre = () =>
    page.evaluate((id) => {
      const anno = (
        window as unknown as {
          __anno: { screenPositionOfArmy(id: string): { x: number; y: number } | null };
        }
      ).__anno;
      const p = anno.screenPositionOfArmy(id);
      return p ? Math.abs(p.x - window.innerWidth / 2) : Infinity;
    }, armyId);
  await expect.poll(offCentre, { timeout: 30_000 }).toBeLessThan(60);
  const target = await page.evaluate((id) => {
    const anno = (
      window as unknown as {
        __anno: {
          screenPositionOfArmy(id: string): { x: number; y: number } | null;
          view: { getCamera(): { ppt: number } };
        };
      }
    ).__anno;
    const p = anno.screenPositionOfArmy(id)!;
    return { x: p.x - 4 * anno.view.getCamera().ppt, y: p.y };
  }, armyId);
  await page.mouse.click(target.x, target.y, { button: 'right' });
  await expect.poll(() => armyItems.count()).toBe(armyCount - 1);
  await page.keyboard.press('Escape');
  await page.keyboard.press('i');
  await expect(list).toHaveCount(0);

  // Elsewhere filter: Near me by default; All shows at least as much.
  // Play until something happens elsewhere (usually the first turn or two).
  for (let i = 0; i < 6 && !(await page.getByTestId('elsewhere-near').isVisible()); i++) {
    const turn = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(turn ?? '', { timeout: 60_000 });
    await expect(page.getByTestId('turn-summary')).toBeVisible();
  }
  await expect(page.getByTestId('elsewhere-near')).toHaveAttribute('aria-pressed', 'true');
  // Phase 13b: the section is "While you waited", ranked; highlighted lines come first.
  await expect(page.getByTestId('waited-title')).toHaveText('While you waited');
  const tops = await page.getByTestId('elsewhere-list').locator('li[data-top]').count();
  if (tops > 0)
    await expect(page.getByTestId('elsewhere-list').locator('li').first()).toHaveAttribute(
      'data-top',
      '',
    );
  const shown = () => page.getByTestId('elsewhere-list').locator('li').count();
  const near = await shown();
  await page.getByTestId('elsewhere-all').click();
  expect(await shown()).toBeGreaterThanOrEqual(near);
  await page.getByTestId('elsewhere-wars').click();
  await expect(page.getByTestId('elsewhere-wars')).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});
