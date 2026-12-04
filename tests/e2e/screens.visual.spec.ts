import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 16b: screenshot (visual regression) tests. Every window and screen is compared with an
 * approved picture in tests/visual/, and key map views at each graphics level.
 *
 * Runs only with VISUAL=1, on GitHub's Linux machines (the same fonts and software drawing every
 * time): nightly, and by hand. The "refresh" run of .github/workflows/visual.yml replaces the
 * approved pictures after a deliberate change to the look.
 *
 * For the windows the map itself is hidden (a plain background), so a picture changes only when
 * the window does. The map views keep the map, with a small tolerance for the drawing of water,
 * clouds and smoke.
 */

const SEED = '16016';
/** Every picture: hide what fades on a timer (messages, the achievement notice) and the version. */
const COMMON_STYLE = 'tests/e2e/visual-common.css';
/** Windows also hide the map and the title globe behind them. */
const PANEL_STYLE = 'tests/e2e/visual-panels.css';

/**
 * The page's clock is Playwright's. It starts at the same date in every run and runs normally;
 * each picture is taken at a fixed moment (an hour later per picture) with the clock paused there,
 * after the map has drawn a frame at that moment. So the clouds and water stand where they stood
 * in the approved picture, and nothing is drawn while the picture is taken (on GitHub's machine,
 * which draws in software, a map still drawing made every picture take about 15 s).
 */
const START = new Date('2026-01-01T00:00:00Z').getTime();
const HOUR = 3_600_000;
const shots = new WeakMap<Page, number>();
test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: START });
});

async function still(page: Page, take: () => Promise<void>): Promise<void> {
  // Fonts first, while the clock still runs: a font still loading when the clock stops may never
  // finish (seen on GitHub's machine for the 2D map's labels).
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  const n = (shots.get(page) ?? 0) + 1;
  shots.set(page, n);
  await page.clock.pauseAt(START + n * HOUR);
  // Let the map draw at that moment (the 3D map is held to 2 frames a second in these tests).
  await page.clock.runFor(1000);
  try {
    await take();
  } finally {
    await page.clock.resume();
  }
}

async function startGame(page: Page, extra = ''): Promise<void> {
  await page.goto(`/?scenario=regional_slice&notitle=1${extra}`);
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill(SEED);
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${SEED})`, { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
}

async function panel(page: Page, name: string): Promise<void> {
  await page.waitForTimeout(300);
  await still(page, () =>
    expect(page).toHaveScreenshot(`${name}.png`, {
      stylePath: [COMMON_STYLE, PANEL_STYLE],
      // A few pixels of text smoothing may differ between runs.
      maxDiffPixelRatio: 0.001,
    }),
  );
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
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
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
  await page.getByTestId('form-army').click();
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
  if (await page.getByTestId('story').isVisible()) await panel(page, 'story');
  await closeAll(page);
  if (await page.getByTestId('turn-summary').isVisible()) await panel(page, 'turn-summary');
});

const TIERS = ['low', 'medium', 'high'] as const;
for (const tier of TIERS) {
  test(`map views, 3D, graphics ${tier}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.addInitScript((g) => {
      localStorage.setItem(
        'anno-mundi.settings',
        JSON.stringify({
          scrollPct: 100,
          uiPct: 100,
          colourBlind: false,
          pacing: 2,
          map: '3d',
          graphics: g,
        }),
      );
    }, tier);
    // Two frames a second: the software-drawn 3D map would otherwise keep the test browser too
    // busy to take the picture (the look is the same; only the drawing is slower).
    await startGame(page, '&maxfps=2');
    await mapView(page, `map3d-${tier}-constantinople`, 'constantinople');
    await mapView(page, `map3d-${tier}-venice`, 'venezia');
  });
}

test('map views, 2D', async ({ page }) => {
  test.setTimeout(200_000);
  await startGame(page);
  await mapView(page, 'map2d-constantinople', 'constantinople');
  await page.getByTestId('political').click();
  await mapView(page, 'map2d-political', 'constantinople');
});

async function mapView(page: Page, name: string, town: string): Promise<void> {
  await page.evaluate((id) => (window as unknown as { __anno: Anno }).__anno.centerOn(id), town);
  // Let the camera settle and the textures and trees arrive.
  await page.waitForTimeout(4000);
  await still(page, () =>
    expect(page).toHaveScreenshot(`${name}.png`, {
      stylePath: COMMON_STYLE,
      maxDiffPixelRatio: 0.03,
      timeout: 30_000,
    }),
  );
}
