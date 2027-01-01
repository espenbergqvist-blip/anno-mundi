import { expect, test, type Page } from '@playwright/test';

interface AnnoHooks {
  screenPositionOf: (id: string) => { x: number; y: number } | null;
  screenPositionOfAgent: (id: string) => { x: number; y: number } | null;
  centerOn: (id: string) => void;
  view: { centerOn: (col: number, row: number, ppt: number) => void };
}

async function start(page: Page, seed: number) {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill(String(seed));
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
}

async function clickSettlement(page: Page, id: string) {
  await page.evaluate(
    (sid) => (window as unknown as { __anno: AnnoHooks }).__anno.centerOn(sid),
    id,
  );
  await page.waitForTimeout(400);
  const pos = await page
    .waitForFunction(
      (sid) => (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOf(sid),
      id,
    )
    .then((h) => h.jsonValue());
  await page.mouse.click(pos!.x, pos!.y);
}

test('the family tree, a governor, an agent and the turn summary', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await start(page, 7);

  // Family tree: Basil II rules, Constantine VIII is heir.
  await page.getByTestId('family-button').click();
  const tree = page.getByTestId('family-tree');
  await expect(tree).toContainText('Basil II');
  await expect(tree).toContainText('Constantine VIII');
  await expect(page.getByTestId('character-basil_ii')).toContainText('Ruler');
  // Phase 13a: painted portraits on the card and on every person in the tree.
  const portrait = page.getByTestId('character-basil_ii').getByTestId('portrait-basil_ii');
  await expect(portrait).toBeVisible();
  expect(await portrait.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(
    0,
  );
  await expect(tree.getByTestId('portrait-constantine_viii').first()).toBeVisible();
  // The family tree opens quickly even with every portrait drawn.
  await tree.getByRole('button', { name: 'Close' }).click();
  const t0 = Date.now();
  await page.getByTestId('family-button').click();
  await expect(tree.getByTestId('portrait-basil_ii').first()).toBeVisible();
  // 1.5 s is the target on the owner's Mac; GitHub's shared machines draw without a graphics
  // chip and run two browsers at once, so there the check only guards against a large slowdown.
  expect(Date.now() - t0).toBeLessThan(process.env['CI'] ? 4000 : 1500);
  await tree.getByRole('button', { name: 'Close' }).click();

  // A governor for Constantinople.
  await clickSettlement(page, 'constantinople');
  const row = page.getByTestId('governor-row');
  await row.locator('select').selectOption({ index: 1 });
  await expect(row.locator('select')).not.toHaveValue('');

  // Owner request (27 December 2026): an agent is in training first, among the soldiers.
  const endTurn = async () => {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 60_000 });
    // The turn summary shows once no panel is open, and lies over the map and the lists.
    const summary = page.getByTestId('turn-summary');
    await expect(async () => {
      if (!(await summary.isVisible())) await page.keyboard.press('Escape');
      await expect(summary).toBeVisible({ timeout: 700 });
    }).toPass({ timeout: 20_000 });
    const text = await summary.innerText();
    await summary.getByRole('button', { name: 'Close' }).click();
    await expect(summary).toHaveCount(0);
    return text;
  };
  const training = page.getByTestId('training-row');
  await page.getByTestId('recruit-agent-merchant').click();
  await expect(page.getByTestId('status')).toContainText('in training');
  await expect(training.getByTestId('queued-unit-0')).toHaveAccessibleName(/Merchant/);
  // Every place for priests taken by those in training: the priest symbol is gone.
  await clickSettlement(page, 'thessaloniki');
  for (let n = 0; n < 3; n++) {
    await page.getByTestId('recruit-agent-cleric').click();
    await expect(training.getByTestId(`queued-unit-${n}`)).toHaveAccessibleName(/priest/);
  }
  await expect(page.getByTestId('recruit-agent-cleric')).toHaveCount(0);
  await expect(page.getByTestId('recruit-agent-spy')).toHaveCount(1);
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-training.png` });
  const priests = page.getByRole('button', { name: /Cleric · Thessaloniki/ });
  await expect(priests).toHaveCount(0);
  expect(await endTurn()).toContain('Constantinople: a new merchant is ready.');

  // The merchant is there now, selectable on the map.
  await expect(priests).toHaveCount(3);
  // Wait until the new agent is drawn (slower machines take longer than a fixed pause).
  await clickSettlement(page, 'constantinople');
  // (Every realm's agents finish training together: its number is not known beforehand.)
  await page.getByRole('button', { name: /Merchant · Constantinople/ }).click();
  const merchant = await page.getByTestId('agent-panel').getAttribute('data-agent');
  // (The town's name lies close below those who stand before it, and means the town: from this
  // height they are clear of it.)
  await page.evaluate(() =>
    (window as unknown as { __anno: AnnoHooks }).__anno.view.centerOn(835, 124, 20),
  );
  await page.waitForTimeout(600);
  const pos = await page
    .waitForFunction(
      (id) => (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOfAgent(id!),
      merchant,
      { timeout: 30_000 },
    )
    .then((h) => h.jsonValue());
  expect(pos).not.toBeNull();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('agent-panel')).toHaveCount(0);
  await page.mouse.click(pos!.x, pos!.y - 6);
  await expect(page.getByTestId('agent-panel')).toContainText('Merchant');

  // Owner request (26 December 2026): a priest at work shows as a pull in the town's Faiths card,
  // and its own panel tells its age and what it brings.
  await clickSettlement(page, 'thessaloniki');
  await expect(training).toHaveCount(0);
  await page.getByTestId('faiths').hover();
  await expect(page.getByText(/towards .* \+0\.3% \(priest × 3\)/).first()).toBeVisible();
  await page.keyboard.press('Escape'); // closes the Faiths card
  // Owner request (27 December 2026): the Idle list names the priests without a task, not the
  // merchant, who earns where it stands.
  await page.getByTestId('idle-button').click();
  const idleAgents = page.locator('button[data-testid^="idle-agent-"]');
  await expect(idleAgents).toHaveCount(3);
  await expect(idleAgents.first()).toContainText('near Thessaloniki priest · no task chosen');
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-idle.png` });
  await idleAgents.first().click();
  await expect(page.getByTestId('agent-mission')).toContainText('Works in Thessaloniki: +0.1%');
  // Owner request (27 December 2026): what a task brings shows only while the mouse rests on it.
  await expect(page.getByText('+2% public order')).toHaveCount(0);
  // The panel grows a little as it opens: point at the words once they stand still.
  await page
    .getByTestId('agent-panel')
    .evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)).then(() => null));
  await expect(page.getByTestId('agent-panel')).toContainText('Spread the word of the Lord');
  await page.getByTestId('agent-effect-calm').hover();
  await expect(page.getByTestId('agent-effect-calm-card')).toContainText('to +20% at most');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('agent-age')).toHaveText(/^(2[5-9]|3\d|40)$/);
  // A task for life: chosen once, it stays chosen; choosing the other changes it.
  const calm = page.getByTestId('agent-task-calm');
  const spread = page.getByTestId('agent-task-spread');
  await spread.click();
  await expect(spread).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('agent-mission')).toContainText('Works in Thessaloniki: +0.2%');
  await expect(idleAgents).toHaveCount(2);
  await page.getByTestId('idle-button').click();
  await expect(page.getByTestId('idle-list')).toHaveCount(0);
  await calm.click();
  await expect(calm).toHaveAttribute('aria-pressed', 'true');
  await expect(spread).toHaveAttribute('aria-pressed', 'false');
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-tasks.png` });
  await endTurn();
  await priests.first().click();
  await expect(calm).toHaveAttribute('aria-pressed', 'true');

  // Owner report (28 December 2026): sent on a long way, an agent remembers it and walks on by
  // itself every turn, until it arrives or is told to stop.
  await page.getByRole('button', { name: /Merchant · Constantinople/ }).click();
  await expect(page.getByTestId('agent-panel')).toContainText('Merchant');
  const thessaloniki = await page
    .waitForFunction(() =>
      (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOf('thessaloniki'),
    )
    .then((h) => h.jsonValue());
  await page.mouse.click(thessaloniki!.x, thessaloniki!.y, { button: 'right' });
  const journey = page.getByTestId('agent-journey');
  await expect(journey).toContainText('On its way to Thessaloniki');
  const left = async () => Number(((await journey.textContent()) ?? '').match(/(\d+) more/)![1]);
  const first = await left();
  expect(first).toBeGreaterThan(1);
  if (process.env['SHOT']) {
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${process.env['SHOT']}-journey.png` });
  }
  await endTurn();
  await page.locator(`[data-testid="outliner-agent-${merchant}"]`).click();
  await expect(page.getByTestId('agent-panel')).toHaveAttribute('data-agent', merchant!);
  await expect.poll(left).toBe(first - 1);
  await page.getByTestId('agent-stop').click();
  await expect(journey).toHaveCount(0);

  // Two turns pass without errors.
  for (let i = 0; i < 2; i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '');
  }
  expect(errors).toEqual([]);
});
