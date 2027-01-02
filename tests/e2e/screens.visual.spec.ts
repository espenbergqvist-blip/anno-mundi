import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 16b: screenshot (visual regression) tests. Every window and screen is compared with an
 * approved picture in tests/visual/; key map views at each graphics level are pictured and checked
 * to draw (see below).
 *
 * Runs only with VISUAL=1, on GitHub's Linux machines (the same fonts and software drawing every
 * time): nightly, and by hand. The "refresh" run of .github/workflows/visual.yml replaces the
 * approved pictures after a deliberate change to the look.
 *
 * For the windows the map itself is hidden (a plain background), so a picture changes only when
 * the window does.
 */

const SEED = '16016';
/** Every picture: hide what fades on a timer (messages, the achievement notice) and the version. */
const COMMON_STYLE = 'tests/e2e/visual-common.css';
/** Windows also hide the map and the title globe behind them. */
const PANEL_STYLE = 'tests/e2e/visual-panels.css';

/**
 * The map is held to one frame a second (`?maxfps=1`). It is hidden in the window pictures, and
 * on GitHub's machine, which draws in software, a map drawing at full speed kept the browser so
 * busy that every picture took about 15 s.
 */
const SLOW_MAP = '&maxfps=1';

async function startGame(page: Page): Promise<void> {
  await page.goto(`/?scenario=regional_slice&notitle=1${SLOW_MAP}`);
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill(SEED);
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${SEED})`, { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await mapShown(page);
}

/** Until the map shows, the page has another ground (speed pass 5). */
async function mapShown(page: Page): Promise<void> {
  await expect(page.locator('.mapHost')).toHaveAttribute('data-map', /./, { timeout: 60_000 });
}

/**
 * What fades on a timer (messages, the achievement notice) or carries the build's version code is
 * not part of what is checked: hidden on the element itself just before a picture (a style sheet
 * alone did not always reach the achievement notice on GitHub's machine).
 */
async function hideTransient(page: Page): Promise<void> {
  await page.evaluate(() => {
    for (const id of ['status', 'achievement-notice', 'title-foot', 'credits-version'])
      for (const el of document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`))
        el.style.setProperty('visibility', 'hidden', 'important');
  });
}

async function panel(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(300);
  await hideTransient(page);
  await expect(page).toHaveScreenshot(`${name}.png`, {
    stylePath: [COMMON_STYLE, PANEL_STYLE],
    // A few pixels of text smoothing may differ between runs.
    maxDiffPixelRatio: 0.001,
  });
}

async function closeAll(page: Page): Promise<void> {
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
}

interface Anno {
  centerOn(id: string): void;
  screenPositionOf(id: string): { x: number; y: number } | null;
  screenPositionOfArmy(id: string): { x: number; y: number } | null;
}

test('front door: title, realm chooser, tour, achievements, Hall, settings, credits', async ({
  page,
}) => {
  test.setTimeout(300_000);
  await page.goto(`/?scenario=regional_slice${SLOW_MAP}`);
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await mapShown(page);
  await panel(page, 'title');
  await page.getByTestId('title-achievements').click();
  await expect(page.getByTestId('achievements')).toBeVisible();
  await panel(page, 'title-achievements');
  // On the title screen the windows close with their Close button.
  await page.getByTestId('achievements').getByRole('button', { name: 'Close' }).click();
  await page.getByTestId('title-hall').click();
  await expect(page.getByTestId('hall')).toBeVisible();
  await panel(page, 'title-hall-empty');
  await page.getByTestId('hall').getByRole('button', { name: 'Close' }).click();
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('settings')).toBeVisible();
  await panel(page, 'title-settings');
  await page.getByTestId('settings-done').click();
  // Credits: the roll (still, as reduced motion is asked for), then its licence window.
  await page.getByTestId('title-credits').click();
  await expect(page.getByTestId('credits-roll')).toBeVisible();
  await panel(page, 'title-credits-roll');
  await page.getByTestId('roll-licences').click();
  await expect(page.getByTestId('credits')).toBeVisible();
  await panel(page, 'title-credits');
  await page.getByTestId('credits').getByRole('button', { name: 'Close' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('credits-roll')).toHaveCount(0);
  await page.getByTestId('title-new').click();
  await expect(page.getByTestId('realm-chooser')).toBeVisible();
  await page.getByTestId('realm-byzantium').click();
  await expect(page.getByTestId('realm-card')).toContainText('Byzant');
  await panel(page, 'realm-chooser');
  await page.getByTestId('chooser-start').click();
  await expect(page.getByTestId('tour')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  await panel(page, 'tour');
});

test('the game windows, one by one', async ({ page }) => {
  test.setTimeout(400_000);
  await startGame(page);
  // The main screen, with the outliner (open from the start) on the left.
  await expect(page.getByTestId('outliner')).toBeVisible();
  await panel(page, 'game');

  const windows: [button: string, root: string, name: string][] = [
    ['diplomacy-button', 'diplomacy', 'diplomacy'],
    ['family-button', 'family-tree', 'family'],
    ['tech-button', 'tech', 'learning'],
    ['ambitions-button', 'ambitions', 'ambitions'],
    ['ledger-button', 'ledger', 'ledger'],
    ['chronicle-button', 'chronicle', 'chronicle'],
    ['encyclopedia-button', 'encyclopedia', 'encyclopedia'],
    ['settings-button', 'settings', 'settings'],
  ];
  for (const [button, root, name] of windows) {
    await page.getByTestId(button).click();
    await expect(page.getByTestId(root)).toBeVisible();
    await panel(page, name);
    await closeAll(page);
    if (await page.getByTestId(root).isVisible()) {
      const close = page.getByTestId(`${root}-close`).or(page.getByTestId(`${root}-done`));
      if (await close.count()) await close.first().click();
    }
    await expect(page.getByTestId(root)).toBeHidden();
  }

  // Keyboard shortcuts, credits and achievements open from Settings.
  for (const [button, root, name] of [
    ['keys-button', 'keys', 'keys'],
    ['achievements-button', 'achievements', 'achievements'],
  ] as const) {
    await page.getByTestId('settings-button').click();
    await page.getByTestId(button).click();
    await expect(page.getByTestId(root === 'keys' ? 'keys-close' : root)).toBeVisible();
    await panel(page, name);
    await closeAll(page);
    if (await page.getByTestId('keys-close').isVisible())
      await page.getByTestId('keys-close').click();
    if (await page.getByTestId('settings').isVisible())
      await page.getByTestId('settings-done').click();
  }

  // A town and an army.
  await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.centerOn('constantinople'),
  );
  await page.waitForTimeout(500);
  const town = await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.screenPositionOf('constantinople'),
  );
  await page.mouse.click(town!.x, town!.y);
  await expect(page.getByTestId('settlement-panel')).toBeVisible();
  await panel(page, 'town');
  await page.getByTestId('pick-all').click();
  await page.mouse.click(town!.x, town!.y, { button: 'right' });
  await expect(page.getByTestId('army-panel')).toBeVisible();
  await panel(page, 'army');
  await closeAll(page);

  // Save and load.
  await page.keyboard.press('Control+s');
  if (await page.getByTestId('save-name').isVisible()) {
    await panel(page, 'save');
    await closeAll(page);
  }

  // The end of a turn: the turn summary, and any story card that comes with it.
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('end-turn')).toBeEnabled({ timeout: 60_000 });
  // (The card comes a moment after the turn: without the wait it was sometimes left out.)
  await page
    .getByTestId('story')
    .waitFor({ timeout: 10_000 })
    .catch(() => {});
  if (await page.getByTestId('story').isVisible()) await panel(page, 'story');
  await closeAll(page);
  if (await page.getByTestId('turn-summary').isVisible()) await panel(page, 'turn-summary');
});

/*
 * Map views. Software drawing on GitHub's machine places clouds, water and smoke a little
 * differently in every run, so these are not compared pixel by pixel (Phase 16b, simplified after
 * five attempts; see PROGRESS.md). Each view is pictured every night and kept with the run
 * ("map-views"), and the test checks that the map really drew: the picture must hold at least
 * twice as much detail (compressed size) as the same screen with the map hidden.
 */
const TIERS = ['low', 'medium', 'high'] as const;
for (const tier of TIERS) {
  test(`map views, 3D, graphics ${tier}`, async ({ page }) => {
    // Up to 15 minutes: on GitHub's machine, which draws in software, one tier takes 4–5, and the
    // full mountains of Medium and High longer.
    test.setTimeout(900_000);
    await page.addInitScript((g) => {
      localStorage.setItem(
        'anno-mundi.settings',
        JSON.stringify({
          scrollPct: 100,
          uiPct: 100,
          colourBlind: false,
          pacing: 2,
          graphics: g,
        }),
      );
      // As players see it, not as lightly as in the other tests.
      localStorage.removeItem('anno-mundi.testDrawing');
    }, tier);
    await startGame(page);
    await mapView(page, `map3d-${tier}-constantinople`, 'constantinople');
    await mapView(page, `map3d-${tier}-venice`, 'venice');
    if (tier !== 'low') return;
    await page.keyboard.press('p');
    await mapView(page, 'map3d-low-political', 'constantinople');
  });
}

const css = (file: string) => readFileSync(file, 'utf8');

async function mapView(page: Page, name: string, town: string): Promise<void> {
  await page.evaluate((id) => (window as unknown as { __anno: Anno }).__anno.centerOn(id), town);
  // Let the camera settle and the textures and trees arrive (at one frame a second).
  await page.waitForTimeout(8000);
  await hideTransient(page);
  const withMap = await page.screenshot({
    path: `test-results/map-views/${name}.png`,
    style: css(COMMON_STYLE),
    timeout: 300_000,
  });
  const without = await page.screenshot({
    style: css(COMMON_STYLE) + css(PANEL_STYLE),
    timeout: 300_000,
  });
  expect(withMap.length, `${name}: the map draws`).toBeGreaterThan(2 * without.length);
}
