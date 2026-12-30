import { expect, test, type Page } from '@playwright/test';
import { startGame } from './startGame.ts';

type Hooks = {
  centerOn(id: string): void;
  screenPositionOf(id: string): { x: number; y: number } | null;
  screenPositionOfTile(col: number, row: number): { x: number; y: number };
};

async function clickCity(page: Page, id: string) {
  await expect(async () => {
    await page.evaluate((sid) => (window as unknown as { __anno: Hooks }).__anno.centerOn(sid), id);
    await page.waitForTimeout(400);
    const pos = await page.evaluate(
      (sid) => (window as unknown as { __anno: Hooks }).__anno.screenPositionOf(sid),
      id,
    );
    await page.mouse.click(pos!.x, pos!.y);
    await expect(page.getByTestId('settlement-panel')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

async function endTurn(page: Page) {
  const before = await page.getByTestId('turn').textContent();
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 30_000 });
  const summary = page.getByTestId('turn-summary');
  if (await summary.isVisible()) await page.keyboard.press('Escape');
  // A story card may lie over the middle of the map: put it off, as a player would.
  const later = page.getByTestId('story-later');
  await later.waitFor({ timeout: 3000 }).catch(() => {});
  if (await later.isVisible()) await later.click();
}

/** Phase 8 acceptance: the tutorial walks through the first 5 turns. */
test('the tutorial walks through the first 5 turns as Byzantium', async ({ page }) => {
  test.setTimeout(400_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1');
  // Started from the world map: the page switches to the Mediterranean map.
  await page.getByTestId('start-tutorial').click();
  await page.waitForURL(/scenario=regional_slice/);
  const card = page.getByTestId('tutorial');
  await expect(card).toContainText('turn 1 of 5', { timeout: 30_000 });
  await expect(page.getByTestId('faction')).toContainText('Byzantine');
  // (The loading picture goes when the map is there: on a slow machine long after the game.)
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  const ticked = (id: string) =>
    expect(page.getByTestId(`tut-${id}`)).toContainText('✓', { timeout: 20_000 });

  // Turn 1: the capital, taxes, a building.
  await clickCity(page, 'constantinople');
  await ticked('select');
  const panel = page.getByTestId('settlement-panel');
  await panel.getByTestId('tax-2').click();
  await ticked('tax');
  await panel.locator('button[data-testid^="build-"]').first().click();
  await ticked('build');
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-tutorial.png` });
  await page.keyboard.press('Escape');
  await endTurn(page);

  // Turn 2: recruit, diplomacy.
  await expect(card).toContainText('turn 2 of 5');
  await clickCity(page, 'constantinople');
  await panel.locator('button[data-testid^="recruit-"]:not([disabled])').first().click();
  await ticked('recruit');
  await page.keyboard.press('Escape');
  await page.getByTestId('diplomacy-button').click();
  await ticked('diplomacy');
  await page.getByTestId('diplomacy').getByRole('button', { name: 'Close' }).click();
  await endTurn(page);

  // Turn 3: form an army and march.
  await expect(card).toContainText('turn 3 of 5');
  await clickCity(page, 'constantinople');
  await page.getByTestId('garrison-0').click();
  await page.getByTestId('form-army').click();
  await ticked('form');
  // The new army is selected once the worker answers (slower on CI).
  await expect(page.getByTestId('army-panel')).toBeVisible({ timeout: 20_000 });
  const west = await page.evaluate(() =>
    (window as unknown as { __anno: Hooks }).__anno.screenPositionOfTile(822, 120),
  );
  await page.mouse.click(west.x, west.y, { button: 'right' });
  await ticked('march');
  await endTurn(page);

  // Turn 4: technology and the encyclopedia.
  await expect(card).toContainText('turn 4 of 5');
  await page.getByTestId('tech-button').click();
  await ticked('tech');
  await page.getByTestId('tech').getByRole('button', { name: 'Close' }).click();
  await page.getByTestId('encyclopedia-button').click();
  await ticked('encyclopedia');
  await page.getByTestId('encyclopedia').getByRole('button', { name: 'Close' }).click();
  await endTurn(page);

  // Turn 5: the family and saving.
  await expect(card).toContainText('turn 5 of 5');
  await page.getByTestId('family-button').click();
  await ticked('family');
  await page.getByTestId('family-tree').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('family-tree')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await ticked('save');
  await page.getByTestId('save-confirm').click();
  await endTurn(page);

  await expect(card).toContainText('Tutorial complete');
  await page.getByTestId('tut-finish').click();
  await expect(card).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the tutorial’s card stays in a save of the tutorial, and goes with another game', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await startGame(page);
  const save = async (name: string) => {
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByTestId('save-name').fill(name);
    await page.getByTestId('save-confirm').click();
    await expect(page.getByTestId('save-name')).toHaveCount(0);
  };
  const load = async (name: string) => {
    await page.getByRole('button', { name: 'Load' }).click();
    await page.getByTestId(`load-${name}`).click();
    await expect(page.getByTestId('status')).toContainText(`Loaded “${name}”`, { timeout: 30_000 });
  };
  await save('another');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.getByTestId('start-tutorial').click();
  const card = page.getByTestId('tutorial');
  await expect(card).toContainText('turn 1 of 5', { timeout: 30_000 });
  await save('lesson');
  await load('lesson');
  await expect(card).toContainText('turn 1 of 5');
  await load('another');
  await expect(card).toHaveCount(0);
});
