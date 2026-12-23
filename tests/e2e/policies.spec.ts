import { expect, test, type Page } from '@playwright/test';

/** Phase 15b: town policies and the realm-wide default (templates removed, 23 December 2026). */
async function clickSettlement(page: Page, id: string) {
  await expect(async () => {
    await page.evaluate((sid) => window.__anno!.centerOn(sid), id);
    await page.waitForTimeout(400);
    const pos = await page
      .waitForFunction((sid) => window.__anno!.screenPositionOf(sid), id)
      .then((h) => h.jsonValue());
    await page.mouse.click(pos!.x, pos!.y);
    await expect(page.getByTestId('settlement-panel')).toBeVisible({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
}

test('a town gets a policy, and the summary says what towns did', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });

  await clickSettlement(page, 'thessaloniki');
  const panel = page.getByTestId('settlement-panel');

  // A policy for this town.
  await panel.getByTestId('policy-town').selectOption('money');
  await expect(panel.getByTestId('policy-town')).toHaveValue('money');

  // The realm-wide default: every town without its own grows.
  await panel.getByTestId('policy-realm-toggle').click();
  await panel.getByTestId('policy-realm').selectOption('grow');
  await expect(panel.getByTestId('policy-realm')).toHaveValue('grow');
  await expect(panel.getByTestId('policy-spend')).toBeVisible();

  // Owner request (23 December 2026): no templates box any more.
  await expect(panel.getByTestId('templates')).toHaveCount(0);
  if (process.env['PHASE15_SHOTS'])
    await panel.screenshot({ path: 'docs/mockups/phase15b/policy_panel.png' });

  // The outliner marks towns that run themselves.
  await expect(
    page.getByTestId('outliner').getByRole('img', { name: 'On a policy: runs itself' }).first(),
  ).toBeVisible();

  // The turn summary says what the towns on a policy did.
  await page.keyboard.press('Escape');
  await page.getByTestId('end-turn').click();
  const summary = page.getByTestId('turn-summary');
  await expect(summary).toBeVisible({ timeout: 60_000 });
  await expect(summary).toContainText(/\((grow|make money)\)|share of income was spent/);
  if (process.env['PHASE15_SHOTS'])
    await summary.screenshot({ path: 'docs/mockups/phase15b/policy_summary.png' });

  expect(errors).toEqual([]);
});
