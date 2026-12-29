import { expect, test, type Page } from '@playwright/test';

/** Phase 11: the title screen, choosing a realm, the opening tour, Continue and the sound. */

interface AudioDebug {
  unlocked: boolean;
  region: string | null;
  mood: string;
  barsScheduled: number;
  events: string[];
}
const audioState = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __annoAudio: { debug(): AudioDebug } }).__annoAudio.debug(),
  );

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test('title → choose a realm → tour → game, with music following the realm', async ({
  page,
  browserName,
}) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  // No game interface on the title screen.
  await expect(page.getByTestId('end-turn')).toHaveCount(0);
  await page.getByTestId('title-new').click();
  const chooser = page.getByTestId('realm-chooser');
  await expect(chooser).toBeVisible();
  // The region filter narrows the list.
  await page.getByTestId('filter-region').selectOption('islamic_west');
  await expect(page.getByTestId('realm-cordoba')).toBeVisible();
  await expect(page.getByTestId('realm-byzantium')).toHaveCount(0);
  await page.getByTestId('filter-region').selectOption('');
  await page.getByTestId('realm-fatimids').click();
  const card = page.getByTestId('realm-card');
  await expect(card).toContainText('Fatimid');
  await expect(card).toContainText('Strengths');
  await expect(page.getByTestId('card-provenance')).toHaveText('Estimated');
  await page.getByTestId('chooser-start').click();
  // The tour shows the realm's places, then hands over.
  await expect(page.getByTestId('tour')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('tour-skip').click();
  await expect(page.getByTestId('faction')).toContainText('Fatimid', { timeout: 30_000 });
  await expect(page.getByTestId('end-turn')).toBeVisible();
  // Sound started with the first click; the music plays the realm's region.
  await expect
    .poll(async () => (await audioState(page)).region, { timeout: 10_000 })
    .toBe('islamic_east');
  const a = await audioState(page);
  expect(a.unlocked).toBe(true);
  expect(a.events).toContain('seal');
  // Slow CI machines take longer than the default 5 s to start the music. Firefox on GitHub's
  // Linux machines has no sound device and never plays a bar (failed every night since early
  // December 2026; it plays on a Mac), so there only the region and the unlock are checked.
  if (!(process.env['CI'] && browserName === 'firefox'))
    await expect
      .poll(async () => (await audioState(page)).barsScheduled, { timeout: 20_000 })
      .toBeGreaterThan(0);
  expect(errors).toEqual([]);
});

test('Continue goes straight back into the autosaved game', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-new').click();
  await page.getByTestId('realm-venice').click();
  await page.getByTestId('chooser-tour').uncheck();
  await page.getByTestId('chooser-start').click();
  await expect(page.getByTestId('faction')).toContainText('Venice', { timeout: 30_000 });
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  // The autosave follows the turn: in a moment, or on a slow computer after a few seconds.
  const stored = () =>
    page.evaluate(
      () =>
        new Promise<number>((done) => {
          const req = indexedDB.open('anno-mundi');
          req.onsuccess = () => {
            const db = req.result;
            const n = db.transaction('saves').objectStore('saves').count('autosave');
            n.onsuccess = () => {
              db.close();
              done(n.result);
            };
          };
        }),
    );
  await expect.poll(stored, { timeout: 30_000 }).toBe(1);
  await page.goto('/?scenario=regional_slice');
  const cont = page.getByTestId('title-continue');
  await expect(cont).toBeVisible({ timeout: 30_000 });
  await expect(cont).toContainText('Turn 1');
  await cont.click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 30_000 });
  await expect(page.getByTestId('faction')).toContainText('Venice');
});

test('hot-seat seats fill from the list; sound settings are kept', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-multiplayer').click();
  await page.getByTestId('mp-local').click();
  const start = page.getByTestId('chooser-start');
  await expect(start).toBeDisabled();
  await page.getByTestId('realm-byzantium').click();
  // Multiplayer: a realm another seat holds is greyed out.
  await expect(page.getByTestId('realm-byzantium')).toBeDisabled();
  await page.getByTestId('realm-bulgaria').click();
  await expect(page.getByTestId('seats')).toContainText('Byzantine');
  await expect(page.getByTestId('seats')).toContainText('Bulgaria');
  await expect(start).toBeEnabled();
  await page.getByTestId('chooser-back').click();
  await page.getByTestId('mp-back').click();
  // Settings → Sound from the title.
  await page.getByTestId('title-settings').click();
  await expect(page.getByTestId('sound-settings')).toBeVisible();
  await page.getByTestId('snd-music').fill('20');
  await page.getByTestId('snd-sacred').uncheck();
  await page.getByTestId('settings-done').click();
  await page.reload();
  await page.getByTestId('title-settings').click({ timeout: 30_000 });
  await expect(page.getByTestId('snd-music')).toHaveValue('20');
  await expect(page.getByTestId('snd-sacred')).not.toBeChecked();
});

test('the credits roll scrolls over the map, opens the licences and closes', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('title-credits').click();
  const roll = page.getByTestId('credits-roll');
  await expect(roll).toBeVisible();
  for (const id of ['made', 'history', 'map', 'art', 'font', 'sound', 'runtime', 'tools'])
    await expect(page.getByTestId(`roll-${id}`)).toBeAttached();
  await expect(page.getByTestId('roll-made')).toContainText('The Anno Mundi project');
  await expect(page.getByTestId('roll-map')).toContainText('Natural Earth');
  // It moves by itself. WebKit on GitHub's Linux machines draws without a graphics chip and
  // scrolled only about 19 px in 10 s (failed every night since early December 2026), so the
  // check gives it 20 s and asks only that it has clearly moved.
  await expect
    .poll(() => roll.evaluate((el) => el.scrollTop), { timeout: 20_000 })
    .toBeGreaterThan(15);
  if (process.env['PHASE16_SHOTS']) {
    await page.getByTestId('roll-art').evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400);
    await page.screenshot({ path: 'docs/mockups/phase16a/credits_roll.png' });
  }
  // The licence window returns to the roll.
  await page.getByTestId('roll-licences').click();
  await expect(page.getByTestId('credits')).toBeVisible();
  await page.getByTestId('credits').getByRole('button', { name: 'Close' }).click();
  await expect(roll).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(roll).toHaveCount(0);
  await expect(page.getByTestId('title-screen')).toBeVisible();
  expect(errors).toEqual([]);
});

/** Speed pass 5: the title shows and answers before the map is built. */
test.describe('while the map is on its way', () => {
  // (Still and small: what is asked here has nothing to do with how fast the title is drawn.)
  test.use({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const MAP_SCRIPT = /\/assets\/mapView-[^/]+\.js$/;
  interface Anno {
    screenPositionOf(id: string): { x: number; y: number } | null;
  }
  /** How far from the middle of the window a town stands on the map (parts of the window). */
  const offCentre = (page: Page, town: string) =>
    page.evaluate((id) => {
      const at = (window as unknown as { __anno: Anno }).__anno.screenPositionOf(id);
      if (!at) return 9;
      return Math.max(
        Math.abs(at.x / window.innerWidth - 0.5),
        Math.abs(at.y / window.innerHeight - 0.5),
      );
    }, town);

  test('the title can be used at once, and the game waits behind its picture for the map', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    let bringMap = () => {};
    const gate = new Promise<void>((go) => (bringMap = go));
    await page.route(MAP_SCRIPT, async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto('/?scenario=regional_slice');
    await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
    const host = page.locator('.mapHost');
    const loading = page.getByTestId('loading');
    // A window of the title, a realm and a game: all chosen before there is a map.
    await page.getByTestId('title-achievements').click();
    await page.getByTestId('achievements').getByRole('button', { name: 'Close' }).click();
    await page.getByTestId('title-new').click();
    await page.getByTestId('realm-fatimids').click();
    await page.getByTestId('chooser-tour').uncheck();
    await page.getByTestId('chooser-start').click();
    await expect(loading).toBeVisible();
    // The game is there, but not the map: the picture stays in front of it.
    await expect(page.getByTestId('faction')).toContainText('Fatimid', { timeout: 30_000 });
    await expect(host.locator('canvas')).toHaveCount(0);
    await page.waitForTimeout(1000);
    await expect(loading).toBeVisible();
    await expect(host).not.toHaveAttribute('data-map');
    bringMap();
    await expect(loading).toHaveCount(0, { timeout: 30_000 });
    await expect(host).toHaveAttribute('data-map', 'now');
    await expect(host.locator('canvas')).toBeVisible();
    // What was asked of the map before it was there has been done: it looks at the capital.
    expect(await offCentre(page, 'cairo')).toBeLessThan(0.1);
    expect(errors).toEqual([]);
  });

  test('a tab that nobody looks at opens the game too', async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
      // In the background nothing is drawn, and timers come once a second.
      let seen = false;
      const kept: FrameRequestCallback[] = [];
      const draw = window.requestAnimationFrame.bind(window);
      const wait = window.setTimeout.bind(window);
      Object.defineProperty(document, 'hidden', { get: () => !seen });
      window.requestAnimationFrame = (f) => (seen ? draw(f) : kept.push(f));
      window.setTimeout = ((f: () => void, ms = 0) =>
        wait(f, seen ? ms : Math.max(ms, 1000))) as typeof window.setTimeout;
      (window as unknown as { __look: () => void }).__look = () => {
        seen = true;
        for (const f of kept.splice(0)) draw(f);
        document.dispatchEvent(new Event('visibilitychange'));
      };
    });
    await page.goto('/?scenario=regional_slice');
    await expect(page.locator('.mapHost canvas')).toHaveCount(1, { timeout: 60_000 });
    await expect(page.locator('.mapHost')).toHaveAttribute('data-map', 'softly', {
      timeout: 30_000,
    });
    // Somebody looks: the game can be played.
    await page.evaluate(() => (window as unknown as { __look: () => void }).__look());
    await page.getByTestId('title-new').click();
    await page.getByTestId('realm-venice').click();
    await page.getByTestId('chooser-tour').uncheck();
    await page.getByTestId('chooser-start').click();
    await expect(page.getByTestId('faction')).toContainText('Venice', { timeout: 30_000 });
    await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30_000 });
    expect(await offCentre(page, 'venice')).toBeLessThan(0.1);
  });

  test('a map that cannot be loaded is told', async ({ page }) => {
    await page.route(MAP_SCRIPT, (route) => route.abort());
    await page.goto('/?scenario=regional_slice');
    await expect(page.getByText('The map could not be loaded')).toBeVisible({ timeout: 30_000 });
  });
});
