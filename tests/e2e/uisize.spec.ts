import { expect, test, type Locator } from '@playwright/test';

/**
 * Phase 12b (accessibility): the interface stays usable at 75% and 200% on a 1600 × 900 screen.
 * Windows and panels fit inside the screen (they scroll inside rather than run off it), and the
 * controls that finish each screen can be reached.
 */
test.use({ viewport: { width: 1600, height: 900 } });

/** Parts of an element that lie outside the screen, in pixels. */
async function overflow(target: Locator) {
  return target.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return {
      top: Math.max(0, -Math.round(box.top)),
      left: Math.max(0, -Math.round(box.left)),
      bottom: Math.max(0, Math.round(box.bottom - window.innerHeight)),
      right: Math.max(0, Math.round(box.right - window.innerWidth)),
    };
  });
}
const NONE = { top: 0, left: 0, bottom: 0, right: 0 };

for (const uiPct of [75, 200]) {
  test(`the interface is usable at ${uiPct}%`, async ({ page }) => {
    test.setTimeout(240_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((u) => {
      localStorage.setItem(
        'anno-mundi.settings',
        JSON.stringify({ map: '2d', uiPct: u, scrollPct: 100, pacing: 2 }),
      );
    }, uiPct);

    // Title: every menu entry can be reached (the menu scrolls if it must).
    await page.goto('/?scenario=regional_slice');
    await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
    for (const id of ['title-new', 'title-settings'])
      if (await page.getByTestId(id).count()) {
        await page.getByTestId(id).scrollIntoViewIfNeeded();
        await expect(page.getByTestId(id)).toBeInViewport();
      }

    // Realm chooser: the list and the card fit; Start can be reached.
    await page.getByTestId('title-new').click();
    await page.getByTestId('realm-byzantium').click();
    expect(await overflow(page.getByTestId('realm-chooser'))).toEqual(NONE);
    expect(await overflow(page.getByTestId('realm-card'))).toEqual(NONE);
    await page.getByTestId('chooser-start').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('chooser-start')).toBeInViewport();

    // The game: the top bar fits the width; End turn shows.
    await page.goto('/?scenario=regional_slice&notitle=1');
    await page.getByTestId('faction-byzantium').check();
    const modal = page.locator('[role="dialog"][aria-modal="true"]');
    expect(await overflow(modal)).toEqual(NONE);
    await page.getByTestId('start-game').scrollIntoViewIfNeeded();
    await expect(page.getByTestId('start-game')).toBeInViewport();
    await page.getByTestId('start-game').click();
    await expect(page.getByTestId('end-turn')).toBeInViewport({ timeout: 30_000 });
    for (const id of ['end-turn', 'settings-button', 'encyclopedia-button'])
      expect(await overflow(page.getByTestId(id)), id).toEqual(NONE);

    // The town window fits below the bar and scrolls inside.
    await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
    await page.evaluate(() =>
      (window as unknown as { __anno: { centerOn(id: string): void } }).__anno.centerOn(
        'constantinople',
      ),
    );
    await page.waitForTimeout(400);
    const cp = await page.evaluate(() =>
      (
        window as unknown as {
          __anno: { screenPositionOf(id: string): { x: number; y: number } };
        }
      ).__anno.screenPositionOf('constantinople'),
    );
    await page.mouse.click(cp.x, cp.y);
    await expect(page.getByTestId('settlement-panel')).toBeVisible();
    expect(await overflow(page.getByTestId('settlement-panel'))).toEqual(NONE);
    await page.keyboard.press('Escape');

    // The main windows fit; their Close button can be reached.
    for (const [button, window] of [
      ['family-button', 'family-tree'],
      ['diplomacy-button', 'diplomacy'],
      ['tech-button', 'tech'],
      ['ledger-button', 'ledger'],
      ['encyclopedia-button', 'encyclopedia'],
      ['settings-button', 'settings'],
    ] as const) {
      await page.getByTestId(button).click();
      await expect(page.getByTestId(window)).toBeVisible();
      const box = window === 'settings' ? modal : page.getByTestId(window);
      expect(await overflow(box), window).toEqual(NONE);
      const close =
        window === 'settings'
          ? page.getByTestId('settings-done')
          : page.getByRole('button', { name: 'Close', exact: true }).last();
      await close.scrollIntoViewIfNeeded();
      await expect(close).toBeInViewport();
      await close.click();
      await expect(page.getByTestId(window)).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}
