import { expect, test, type Page } from '@playwright/test';

/** Phase 17a: the new and changed windows (relation label, war card, save names). */

async function start(page: Page, faction = 'byzantium'): Promise<void> {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.getByTestId(`faction-${faction}`).check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`);
}

test('M13: a foreign town shows the relation beside Negotiate', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await expect(async () => {
    await page.evaluate(() => window.__anno!.centerOn('ohrid'));
    await page.waitForTimeout(400);
    const p = await page.evaluate(() => window.__anno!.screenPositionOf('ohrid'));
    await page.mouse.click(p!.x, p!.y);
    await expect(page.getByTestId('negotiate')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByTestId('relation')).toHaveText(
    /At war|Neutral|Truce|At peace|Alliance|Your vassal|Your overlord/,
  );
  expect(errors).toEqual([]);
});

test('M2: declaring war shows the big war card', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  await page.keyboard.press('g');
  await page.getByTestId('realm-venice').click();
  await page.getByTestId('declare-venice').click();
  await page.getByTestId('declare-confirm-venice').click();
  const card = page.getByTestId('war-alerts');
  await expect(card).toBeVisible();
  await expect(card).toContainText('Venice');
  await page.getByTestId('war-dismiss').click();
  await expect(card).toBeHidden();
  expect(errors).toEqual([]);
});

test('M14: the save name is year, season and realm, and a taken name is flagged', async ({
  page,
}) => {
  await start(page);
  await page.getByTitle('Save', { exact: true }).click();
  const name = page.getByTestId('save-name');
  await expect(name).toHaveValue(/^1000-(Summer|Winter)-.+/);
  const first = await name.inputValue();
  await page.getByTestId('save-confirm').click();
  await expect(name).toBeHidden();
  await page.getByTitle('Save', { exact: true }).click();
  // The second save in the same turn gets "-2", and typing the first name warns.
  await expect(page.getByTestId('save-name')).toHaveValue(`${first}-2`);
  await page.getByTestId('save-name').fill(first);
  await expect(page.getByTestId('save-replaces')).toBeVisible();
});
