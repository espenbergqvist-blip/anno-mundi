import { expect, test, type Page } from '@playwright/test';

/** The test hooks the app exposes on window (see App.tsx). */
interface AnnoHooks {
  screenPositionOf: (id: string) => { x: number; y: number } | null;
  screenPositionOfTile: (col: number, row: number) => { x: number; y: number };
  centerOn: (id: string) => void;
  alerts: () => { siege: string[]; flash: string[] };
}

async function start(page: Page, seed: number) {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill(String(seed));
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
}

async function settlementPos(page: Page, id: string) {
  await page.evaluate(
    (sid) => (window as unknown as { __anno: AnnoHooks }).__anno.centerOn(sid),
    id,
  );
  await page.waitForTimeout(400);
  return page
    .waitForFunction(
      (sid) => (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOf(sid),
      id,
    )
    .then((h) => h.jsonValue());
}

/** Keeps marching on Sredets, turn after turn, until the attack window opens. */
async function marchOnSredets(page: Page) {
  const dialog = page.getByTestId('battle-dialog');
  for (let turn = 0; turn < 8 && !(await dialog.isVisible()); turn++) {
    const before = await page.getByTestId('turn').textContent();
    // (On a slow machine the window may open only now, in front of the button.)
    const opened = await page
      .getByTestId('end-turn')
      .click({ timeout: 10_000 })
      .then(() => false)
      .catch(() => dialog.isVisible());
    if (opened) break;
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '');
    // A realm event may ask a question meanwhile, over the town; leave it for later.
    await page.waitForTimeout(800);
    const later = page.getByRole('button', { name: 'Decide later' });
    if (await later.isVisible()) await later.click();
    const sp = await settlementPos(page, 'sredets');
    await page.mouse.click(sp!.x, sp!.y, { button: 'right' });
    await page.waitForTimeout(1500);
  }
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Attack Sredets');
  return dialog;
}

test('at war with Bulgaria: form an army, march, and storm a settlement', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await start(page, 42);

  // Byzantium starts at war with Bulgaria (Basil II's war, from the 1000 treaty data).
  await page.getByTestId('diplomacy-button').click();
  await page.getByTestId('realm-bulgaria').click();
  await expect(page.getByTestId('realm-panel')).toContainText('War');
  await page.getByRole('button', { name: 'Close' }).click();

  // The garrison of Constantinople joins the army that stands there (a right-click on the town).
  const cp = await settlementPos(page, 'constantinople');
  await page.mouse.click(cp!.x, cp!.y);
  await page.getByTestId('pick-all').click();
  await page.mouse.click(cp!.x, cp!.y, { button: 'right' });
  const panel = page.getByTestId('army-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('100%');

  // Right-click a tile to the west: the army moves and spends movement.
  const west = await page.evaluate(() =>
    (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOfTile(822, 120),
  );
  await page.mouse.click(west.x, west.y, { button: 'right' });
  await expect(panel).not.toContainText('100%');

  const dialog = await marchOnSredets(page);
  // Phase 17b (N5): the walls need siege works first. Besiege, then storm once they are built.
  // Owner request (23 December 2026): an hourglass with the turns left; its card explains.
  const mark = page.getByTestId('battle-dialog').getByTestId('storm-mark');
  await expect(mark).toHaveAttribute('data-turns', /^[1-9]\d*$/);
  await page.getByTestId('battle-dialog').getByTestId('storm-in').hover();
  await expect(page.getByTestId('storm-in-card')).toContainText('Siege works built');
  await page.getByText('Besiege (starve them out)').first().click();
  await page.getByTestId('battle-go').click();
  await expect(dialog).toBeHidden();
  for (let turn = 0; turn < 6; turn++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '');
    // A realm event may ask a question meanwhile; leave it for later.
    await page.waitForTimeout(800);
    const later = page.getByRole('button', { name: 'Decide later' });
    if (await later.isVisible()) await later.click();
    const sp = await settlementPos(page, 'sredets');
    await page.mouse.click(sp!.x, sp!.y, { button: 'right' });
    await expect(dialog).toBeVisible();
    if ((await mark.getAttribute('data-turns')) === '0') break;
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  }
  // Owner request (23 December 2026): the window says when the walls are ready.
  await expect(mark).toHaveAttribute('data-turns', '0');
  // Owner request (23 December 2026): a third choice if the town falls, with a plain warning.
  await page.getByTestId('capture-massacre').check();
  await expect(page.getByTestId('massacre-warning')).toContainText('Nine in ten');
  await page.getByText('Storm the walls now').click();
  await expect(page.getByTestId('battle-odds')).toContainText('chance of victory');
  await page.getByTestId('battle-go').click();

  const report = page.getByTestId('battle-report');
  await expect(report).toBeVisible();
  await expect(report).toContainText('Sredets');
  // Phase 13b: the battle page has a name, a replayed plan of the battle and the prose.
  await expect(page.getByTestId('battle-name')).toContainText(
    /Siege-Assault of Sredets|Storming of Sredets|Assault on the Walls of Sredets|Defence of Sredets/,
  );
  const diagram = page.getByTestId('battle-diagram');
  await expect(diagram).toBeVisible();
  const frames = Number(await diagram.getAttribute('data-frames'));
  expect(frames).toBeGreaterThanOrEqual(2);
  // The plan plays through to the last round by itself.
  await expect(diagram).toHaveAttribute('data-frame', String(frames - 1), { timeout: 30_000 });
  await expect(page.getByTestId('battle-prose')).toContainText('Sredets');
  await expect(page.getByTestId('battle-commander')).toHaveCount(2);
  // Escape closes the page.
  await page.keyboard.press('Escape');
  await expect(report).toBeHidden();
  // Owner request (26 December 2026): the town's survivors are petrified, and its order card says so.
  const taken = await settlementPos(page, 'sredets');
  await page.mouse.click(taken!.x, taken!.y);
  // (The window unfolds as it opens: wait, so the headline doesn't move away from the pointer.)
  await page.waitForTimeout(800);
  await page.getByTestId('order-headline').hover();
  await expect(page.getByText('petrified: cannot revolt for 16 more turns')).toBeVisible();
  await expect(page.getByText('Petrified+10%')).toBeVisible();
  // Owner request (26 December 2026): the emptied town draws people from the towns around it.
  await expect(page.getByTestId('moving')).toContainText('a year moving in');
  await page.getByTestId('growth-headline').hover();
  const growth = page.getByTestId('growth-headline-card');
  await expect(growth).toContainText('fewer people than it was built for');
  await expect(growth).toContainText('– from ');
  await expect(growth).toBeInViewport({ ratio: 1 });
  expect(errors).toEqual([]);
});

test('the population card says nothing of people moving when nobody does (owner request, 26 December 2026)', async ({
  page,
}) => {
  await start(page, 42);
  const cp = await settlementPos(page, 'constantinople');
  await page.mouse.click(cp!.x, cp!.y);
  await expect(page.getByTestId('settlement-panel')).toContainText('Constantinople');
  // (The window unfolds as it opens: wait, so the headline doesn't move away from the pointer.)
  await page.waitForTimeout(800);
  await page.getByTestId('growth-headline').hover();
  const card = page.getByTestId('growth-headline-card');
  await expect(card).toBeInViewport({ ratio: 1 });
  await expect(card).toContainText('Natural growth');
  await expect(card).not.toContainText('moving');
  await expect(page.getByTestId('moving')).toHaveCount(0);
});

test('a besieged city shows a siege ring on the map (owner request, Phase 7)', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await start(page, 42);

  // Byzantium starts at war with Bulgaria (Basil II's war, from the 1000 treaty data).
  await page.getByTestId('diplomacy-button').click();
  await page.getByTestId('realm-bulgaria').click();
  await expect(page.getByTestId('realm-panel')).toContainText('War');
  await page.getByRole('button', { name: 'Close' }).click();

  // The garrison of Constantinople joins the army that stands there (a right-click on the town).
  const cp = await settlementPos(page, 'constantinople');
  await page.mouse.click(cp!.x, cp!.y);
  await page.getByTestId('pick-all').click();
  await page.mouse.click(cp!.x, cp!.y, { button: 'right' });
  const panel = page.getByTestId('army-panel');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('100%');

  // Right-click a tile to the west: the army moves and spends movement.
  const west = await page.evaluate(() =>
    (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOfTile(822, 120),
  );
  await page.mouse.click(west.x, west.y, { button: 'right' });
  await expect(panel).not.toContainText('100%');

  const dialog = await marchOnSredets(page);
  await page.getByText('Besiege (starve them out)').first().click();
  // Owner request (1 January 2027): the choices and the button stand above the armies, in sight
  // without scrolling even in a low window.
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: 1280, height: 640 });
  const go = (await page.getByTestId('battle-go').boundingBox())!;
  const armies = (await page.getByTestId('battle-armies').boundingBox())!;
  expect(go.y + go.height).toBeLessThan(640);
  expect(armies.y).toBeGreaterThan(go.y + go.height);
  await page.setViewportSize(size);
  // Owner report (Phase 17b): with no fight to preview, both sides still list their troops.
  await expect(dialog.locator('section').first()).not.toContainText('No troops.');
  await expect(dialog.locator('section').nth(1)).not.toContainText('No troops.');
  await page.getByTestId('battle-go').click();
  await expect
    .poll(() =>
      page.evaluate(() => (window as unknown as { __anno: AnnoHooks }).__anno.alerts().siege),
    )
    .toContain('sredets');
  await page.keyboard.press('Escape');
  // Phase 17b (N4): the town shows how long its food lasts.
  const town = await settlementPos(page, 'sredets');
  await page.mouse.click(town!.x, town!.y);
  await expect(page.getByTestId('siege-box').first()).toContainText(/Food lasts \d+ more turn/);
  // Owner request (23 December 2026): and, as an hourglass, how long until it can be stormed.
  const box = page.getByTestId('siege-box').first();
  await expect(box.getByTestId('storm-mark')).toHaveAttribute('data-turns', /^[1-9]\d*$/);
  await box.getByTestId('storm-in').hover();
  await expect(page.getByTestId('storm-in-card').first()).toContainText('Storming the walls');
  await expect(page.getByTestId('storm-in-card').first()).toContainText(
    /Siege works built\s*\d+ \/ \d+/,
  );
  await page.keyboard.press('Escape');
  await settlementPos(page, 'sredets');
  if (process.env['SHOT']) {
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${process.env['SHOT']}-siege-ring.png` });
  }
  expect(errors).toEqual([]);
});

/** Owner request (Phase 8): a building can be torn down from the city panel, after a confirmation. */
test('a building can be torn down for some salvage', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page, 42);
  const cp = await settlementPos(page, 'constantinople');
  await page.mouse.click(cp!.x, cp!.y);
  const panel = page.getByTestId('settlement-panel');
  await expect(panel).toBeVisible();
  const coin = async () =>
    Number(
      ((await page.getByTestId('faction').textContent()) ?? '')
        .match(/([\d,]+) coin/)![1]!
        .replace(/,/g, ''),
    );
  const before = await coin();
  const tile = panel
    .locator('[data-testid^="built-"]:not([data-testid="built-core_government"])')
    .first();
  const id = (await tile.getAttribute('data-testid'))!;
  await tile.click();
  await expect(page.getByTestId('demolish-confirm')).toContainText('salvage returns');
  await page.mouse.move(5, 500);
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-demolish.png` });
  await page.getByTestId('demolish-no').click();
  await expect(page.getByTestId('demolish-confirm')).toHaveCount(0);
  await panel.getByTestId(id).click();
  await page.getByTestId('demolish-yes').click();
  await expect.poll(coin).toBeGreaterThan(before);
  expect(errors).toEqual([]);
});
