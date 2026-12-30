import { expect, test } from '@playwright/test';

type Hooks = {
  screenPositionOfTile(col: number, row: number): { x: number; y: number };
  view: {
    centerOn(c: number, r: number, ppt?: number): void;
  };
};

test.use({ actionTimeout: 60_000 });

/**
 * Owner report (28 December 2026): merchants in a city showed as idle. A big city's houses reach
 * over the squares beside its own, and a right-click there sent the merchant beside the city, where
 * it earns nothing. Now it goes into the city, earns, and is not listed as idle.
 */
test('a right-click among the houses at the edge of a city sends a merchant into it', async ({
  page,
}) => {
  test.setTimeout(600_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill('7');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText('seed 7)', { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  const endTurn = async () => {
    const turn = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(turn ?? '', { timeout: 60_000 });
  };
  await page
    .getByRole('button', { name: /^Constantinople/ })
    .first()
    .click();
  await page.getByTestId('recruit-agent-merchant').click();
  await endTurn();
  await page.getByRole('button', { name: /Merchant · Constantinople/ }).click();
  const panel = page.getByTestId('agent-panel');
  const merchant = await panel.getAttribute('data-agent');
  // Constantinople's own square.
  const [col, row] = [835, 123];

  // Zoomed in, `share` of the way from the middle of the city to the middle of a square near it.
  const rightClick = async (dc: number, share: number, ppt: number) => {
    await page.evaluate(
      ([c, r, z]) => (window as unknown as { __anno: Hooks }).__anno.view.centerOn(c!, r!, z),
      [col, row, ppt],
    );
    await page.waitForTimeout(800);
    const p = await page.evaluate(
      ([c, r, d, k]) => {
        const a = (window as unknown as { __anno: Hooks }).__anno;
        const from = a.screenPositionOfTile(c!, r!);
        const to = a.screenPositionOfTile(c! + d!, r!);
        return { x: from.x + (to.x - from.x) * k!, y: from.y + (to.y - from.y) * k! };
      },
      [col, row, dc, share],
    );
    await page.mouse.click(p.x, p.y, { button: 'right' });
  };
  const trade = panel.getByText(/coin a year here/);

  // Out of the city: it earns nothing there.
  await rightClick(-3, 1, 80);
  await expect(trade).toContainText('+0 coin');
  await endTurn();
  // (The turn in brief lies over the list on some turns. A click waits for two pictures of the page,
  // and without a graphics chip one of the 3D map can take more than a second.)
  await expect(async () => {
    const brief = page.getByTestId('turn-summary');
    if (await brief.isVisible())
      await brief.getByRole('button', { name: 'Close' }).click({ timeout: 10_000 });
    await page.locator(`[data-testid="outliner-agent-${merchant}"]`).click({ timeout: 10_000 });
  }).toPass({ timeout: 90_000 });
  await expect(panel).toHaveAttribute('data-agent', merchant!);
  await page.getByTestId('idle-button').click();
  await expect(page.getByTestId(`idle-agent-${merchant}`)).toContainText('earns nothing here');
  await page.getByTestId('idle-button').click();
  if (process.env['SHOT']) await page.screenshot({ path: `${process.env['SHOT']}-merchant.png` });

  // Back, with a click on the houses that stand on the square beside the city's own.
  await rightClick(-1, 0.7, 150);
  await expect(trade).toContainText(/\+[1-9]/);
  await endTurn();
  await page.getByTestId('idle-button').click();
  await expect(page.getByTestId('idle-list')).toBeVisible();
  await expect(page.getByTestId(`idle-agent-${merchant}`)).toHaveCount(0);
});
