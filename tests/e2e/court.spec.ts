import { expect, test, type Page } from '@playwright/test';

interface AnnoHooks {
  screenPositionOf: (id: string) => { x: number; y: number } | null;
  screenPositionOfAgent: (id: string) => { x: number; y: number } | null;
  centerOn: (id: string) => void;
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

  // A merchant from the garrison tab, selectable on the map.
  await page.getByTestId('recruit-agent-merchant').click();
  await expect(page.getByTestId('status')).toContainText('new agent');
  // Wait until the new agent is drawn (slower machines take longer than a fixed pause).
  const pos = await page
    .waitForFunction(
      () => (window as unknown as { __anno: AnnoHooks }).__anno.screenPositionOfAgent('agent_1'),
      undefined,
      { timeout: 30_000 },
    )
    .then((h) => h.jsonValue());
  expect(pos).not.toBeNull();
  await page.keyboard.press('Escape');
  await page.mouse.click(pos!.x, pos!.y);
  await expect(page.getByTestId('agent-panel')).toContainText('Merchant');

  // Owner request (26 December 2026): a priest at work shows as a pull in the town's Faiths card,
  // and its own panel tells its age and what it brings.
  await clickSettlement(page, 'thessaloniki');
  await page.getByTestId('recruit-agent-cleric').click();
  await expect(page.getByTestId('status')).toContainText('new agent');
  await page.getByTestId('faiths').hover();
  await expect(page.getByText(/towards .* \+0\.1% \(priest\)/).first()).toBeVisible();
  if (process.env['SHOT']) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: process.env['SHOT'] });
  }
  // Owner request (27 December 2026): with every place taken, the priest symbol is gone.
  await page.keyboard.press('Escape'); // closes the Faiths card, which lies over the symbols
  const priests = page.getByRole('button', { name: /Cleric · Thessaloniki/ });
  for (let n = 1; n < 3; n++) {
    await page.getByTestId('recruit-agent-cleric').click();
    await expect(priests).toHaveCount(n + 1);
  }
  await expect(page.getByTestId('recruit-agent-cleric')).toHaveCount(0);
  await expect(page.getByTestId('recruit-agent-spy')).toHaveCount(1);
  await priests.first().click();
  await expect(page.getByTestId('agent-mission')).toContainText('Works in Thessaloniki: +0.1%');
  // Owner request (27 December 2026): what calming does shows only while the mouse rests on it.
  await expect(page.getByText('+6% public order')).toHaveCount(0);
  // The panel grows a little as it opens: point at the words once they stand still.
  await page
    .getByTestId('agent-panel')
    .evaluate((el) => Promise.all(el.getAnimations().map((x) => x.finished)).then(() => null));
  await page.getByTestId('agent-effect-calm').first().hover();
  await expect(page.getByTestId('agent-effect-calm-card')).toContainText(
    '+6% public order in the town for 3 years',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('agent-age')).toHaveText(/^(2[5-9]|3\d|40)$/);

  // Two turns pass without errors.
  for (let i = 0; i < 2; i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '');
  }
  expect(errors).toEqual([]);
});
