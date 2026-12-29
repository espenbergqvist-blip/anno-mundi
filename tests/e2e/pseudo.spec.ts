import { expect, test, type Page } from '@playwright/test';
import { startGame } from './startGame.ts';

/**
 * Phase 12b (brief v3 Pillar C.9): the layout survives texts 40% longer and right-to-left layout.
 * Every text is wrapped in ⟦ ⟧ and lengthened; the main screens must still work, raise no errors
 * and keep their controls on screen.
 */
async function onScreen(page: Page, testId: string) {
  // A long window may scroll: the control must be reachable, then fully on screen.
  await page.getByTestId(testId).first().scrollIntoViewIfNeeded();
  const box = await page.getByTestId(testId).first().boundingBox();
  expect(box, testId).not.toBeNull();
  const vp = page.viewportSize()!;
  expect(box!.x, testId).toBeGreaterThanOrEqual(-1);
  expect(box!.y, testId).toBeGreaterThanOrEqual(-1);
  expect(box!.x + box!.width, testId).toBeLessThanOrEqual(vp.width + 1);
  expect(box!.y + box!.height, testId).toBeLessThanOrEqual(vp.height + 1);
}

for (const mode of ['long', 'rtl'] as const) {
  test(`the interface survives the "${mode}" test language`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(`/?scenario=regional_slice&notitle=1&pseudo=${mode}`);
    await expect(page.getByTestId('start-game')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('start-game')).toContainText('⟦');
    await onScreen(page, 'start-game');
    await startGame(page);
    await expect(page.getByTestId('end-turn')).toBeVisible({ timeout: 30_000 });
    for (const id of ['end-turn', 'faction', 'date', 'ledger-button']) await onScreen(page, id);
    await page.getByTestId('outliner-settlement-constantinople').click({ timeout: 30_000 });
    await onScreen(page, 'settlement-panel');
    await onScreen(page, 'income-headline');
    await page.getByTestId('ledger-button').click();
    await onScreen(page, 'ledger-close');
    await page.getByTestId('ledger-close').click();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).toContainText('1', { timeout: 30_000 });
    if (process.env['SHOT'])
      await page.screenshot({ path: `${process.env['SHOT']}-pseudo-${mode}.png` });
    expect(errors).toEqual([]);
  });
}
