import { expect, test, type Page } from '@playwright/test';
import { mapScript } from './light.ts';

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
  test.setTimeout(180_000);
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
  test.setTimeout(150_000);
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
  // The copy of the game that a first visit stores would bring the map without asking.
  test.beforeEach(({ page }) =>
    page.addInitScript(() => {
      delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker;
    }),
  );
  const MAP_SCRIPT = mapScript();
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

  /**
   * Holds the map back: its script comes only when this is called. (In Safari's engine only on a first
   * visit: a script that it has loaded before comes all the same.)
   */
  const ONCE = 'here the map can be held back only once';
  async function holdMap(page: Page): Promise<() => void> {
    let bringMap = () => {};
    const gate = new Promise<void>((go) => (bringMap = go));
    await page.route(MAP_SCRIPT, async (route) => {
      await gate;
      await route.continue();
    });
    return () => bringMap();
  }

  test('the title can be used at once, and the game waits behind its picture for the map', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    const bringMap = await holdMap(page);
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

  /** Counts the pictures of the page with a game but neither a map nor a loading picture. */
  const watchForHoles = (page: Page) =>
    page.addInitScript(() => {
      const seen = { holes: 0, pictures: 0 };
      (window as unknown as { __seen: typeof seen }).__seen = seen;
      const has = (id: string) => !!document.querySelector(`[data-testid="${id}"]`);
      const look = () => {
        requestAnimationFrame(look);
        if (!has('end-turn')) return;
        seen.pictures++;
        const map = document.querySelector('.mapHost canvas');
        if (!has('loading') && (!map || Number(getComputedStyle(map).opacity) < 0.05)) seen.holes++;
      };
      requestAnimationFrame(look);
    });
  /** The game is there, and stays behind the picture until the map is; then it is on the map. */
  async function waitsForTheMap(page: Page, bringMap: () => void): Promise<void> {
    const loading = page.getByTestId('loading');
    await expect(page.getByTestId('faction')).toContainText('Byzantine', { timeout: 30_000 });
    await expect(page.locator('.mapHost canvas')).toHaveCount(0);
    await page.waitForTimeout(700);
    await expect(loading).toBeVisible();
    bringMap();
    await expect(loading).toHaveCount(0, { timeout: 30_000 });
    await expect(page.locator('.mapHost')).toHaveAttribute('data-map', 'now');
    expect(await offCentre(page, 'constantinople')).toBeLessThan(0.1);
    const { holes, pictures } = await page.evaluate(
      () => (window as unknown as { __seen: { holes: number; pictures: number } }).__seen,
    );
    expect(pictures).toBeGreaterThan(0);
    expect(holes).toBe(0);
  }

  test('the tutorial waits behind the picture too, from the title and by its address', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', ONCE);
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await watchForHoles(page);
    for (const way of ['title', 'address']) {
      const bringMap = await holdMap(page);
      await page.goto(`/?scenario=regional_slice${way === 'address' ? '&tutorial=1' : ''}`);
      if (way === 'title') await page.getByTestId('title-tutorial').click({ timeout: 30_000 });
      await waitsForTheMap(page, bringMap);
      await expect(page.getByTestId('tutorial')).toContainText('turn 1 of 5');
      await page.unroute(MAP_SCRIPT);
    }
    // Once the map is there the tutorial shows no picture, as before.
    await page.goto('/?scenario=regional_slice');
    await expect(page.locator('.mapHost[data-map]')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => {
      const seen = { loading: false };
      (window as unknown as { __loading: typeof seen }).__loading = seen;
      new MutationObserver(() => {
        seen.loading ||= !!document.querySelector('[data-testid="loading"]');
      }).observe(document.body, { childList: true, subtree: true });
    });
    await page.getByTestId('title-tutorial').click();
    await expect(page.getByTestId('tutorial')).toContainText('turn 1 of 5', { timeout: 30_000 });
    expect(
      await page.evaluate(
        () => (window as unknown as { __loading: { loading: boolean } }).__loading.loading,
      ),
    ).toBe(false);
    expect(errors).toEqual([]);
  });

  /** The owner's choice of 1 January 2027: there is one map, whatever an older version stored. */
  test('whoever had chosen the 2D map gets the 3D map, and keeps the other settings', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const errors = collectErrors(page);
    await page.addInitScript(() => {
      if (!localStorage.getItem('visited'))
        localStorage.setItem(
          'anno-mundi.settings',
          JSON.stringify({ scrollPct: 200, uiPct: 130, colourBlind: true, pacing: 2, map: '2d' }),
        );
      localStorage.setItem('visited', 'yes');
    });
    // (The address could ask for it too.)
    await page.goto('/?scenario=regional_slice&tutorial=1&map=2d');
    await expect(page.getByTestId('tutorial')).toContainText('turn 1 of 5', { timeout: 30_000 });
    await expect(page.locator('.mapHost[data-map]')).toBeVisible({ timeout: 90_000 });
    // (The 2D map could not fly.)
    const flies = () =>
      page.evaluate(
        () => 'flying' in (window as unknown as { __anno: { view: object } }).__anno.view,
      );
    expect(await flies()).toBe(true);
    await expect(page).toHaveURL(/\?scenario=regional_slice$/);
    await page.getByTestId('settings-button').click();
    await expect(page.getByTestId('set-ui')).toHaveValue('130');
    await expect(page.getByTestId('set-scroll')).toHaveValue('200');
    await expect(page.getByTestId('set-cb')).toHaveValue('on');
    await expect(page.getByTestId('set-map')).toHaveCount(0);
    // So it is after a change of the settings, and the next time.
    await page.getByTestId('set-scroll').selectOption('50');
    await page.getByTestId('settings-done').click();
    await page.goto('/?scenario=regional_slice&notitle=1');
    await expect(page.locator('.mapHost[data-map]')).toBeVisible({ timeout: 90_000 });
    expect(await flies()).toBe(true);
    await expect(page.getByTestId('map-trouble')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the quickest click on the tutorial gets the tutorial’s own game', async ({ page }) => {
    // Pressed in the very moment in which it comes into the page.
    await page.addInitScript(() => {
      new MutationObserver((_, watch) => {
        const button = document.querySelector<HTMLElement>('[data-testid="title-tutorial"]');
        if (!button) return;
        watch.disconnect();
        button.click();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto('/?scenario=regional_slice');
    await expect(page.getByTestId('tutorial')).toContainText('turn 1 of 5', { timeout: 30_000 });
    await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30_000 });
    // (The world behind the title has a seed of its own, and must not come after it.)
    await expect(page.getByTestId('status')).toContainText('seed 1000)');
  });

  test('a save from the list waits behind the picture too, also one of the other world', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'webkit', ONCE);
    test.setTimeout(240_000);
    const errors = collectErrors(page);
    await watchForHoles(page);
    // A save of this scenario.
    await page.goto('/?scenario=regional_slice&notitle=1');
    await page.getByTestId('faction-byzantium').check();
    const seed = await page.getByTestId('seed').inputValue();
    await page.getByTestId('start-game').click();
    await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.locator('#slot-name').fill('Kept');
    await page.getByTestId('save-confirm').click();
    await expect(page.getByTestId('status')).toContainText('Saved');
    // From the title of the other scenario the page is loaded anew, with the save.
    for (const from of ['regional_slice', 'world_1000']) {
      const bringMap = await holdMap(page);
      await page.goto(`/?scenario=${from}`);
      await page.getByTestId('title-load').click({ timeout: 60_000 });
      await page.getByTestId('load-Kept').click();
      if (from !== 'regional_slice') await page.waitForURL(/scenario=regional_slice/);
      await waitsForTheMap(page, bringMap);
      // The line about it is still there to be read.
      await expect(page.getByTestId('status')).toContainText('Loaded “Kept”');
      await page.unroute(MAP_SCRIPT);
    }
    expect(errors).toEqual([]);
  });

  test('no button behind the picture can be reached with the keyboard', async ({ page }) => {
    test.setTimeout(180_000);
    const bringMap = await holdMap(page);
    await page.goto('/?scenario=regional_slice');
    await page.getByTestId('title-new').click({ timeout: 30_000 });
    await page.getByTestId('realm-byzantium').click();
    await page.getByTestId('chooser-tour').uncheck();
    await page.getByTestId('chooser-start').click();
    const end = page.getByTestId('end-turn');
    await expect(end).toHaveCount(1, { timeout: 30_000 });
    // Neither by way of the Tab key nor otherwise: the picture keeps the focus.
    const inThePage = () => page.evaluate(() => !!document.activeElement?.closest('.app'));
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      expect(await inThePage()).toBe(false);
    }
    await end.evaluate((b) => b.focus());
    expect(await inThePage()).toBe(false);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('loading')).toBeVisible();
    await expect(page.getByTestId('turn')).toContainText('Turn 0');
    // Afterwards they are buttons again.
    bringMap();
    await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30_000 });
    await expect(page.getByTestId('turn')).toContainText('Turn 0');
    await end.focus();
    await expect(end).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 30_000 });
  });

  test('the clock of a shared computer, and what is said of the game, begin when it is seen', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const bringMap = await holdMap(page);
    await page.goto('/?scenario=regional_slice');
    await page.getByTestId('title-multiplayer').click({ timeout: 30_000 });
    await page.getByTestId('mp-local').click();
    await page.getByTestId('realm-venice').click();
    await page.getByTestId('realm-cordoba').click();
    await page.getByTestId('chooser-turn-limit').selectOption('120');
    await page.getByTestId('chooser-start').click();
    await expect(page.getByTestId('faction')).toContainText('Venice', { timeout: 30_000 });
    await page.waitForTimeout(6500);
    bringMap();
    await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 30_000 });
    // (It would be past 1:54 if it had run behind the picture.)
    await expect(page.getByTestId('mp-clock')).toContainText(/(2:0[01]|1:5[5-9])$/, {
      timeout: 1000,
    });
    await expect(page.getByTestId('status')).toContainText('New game started');
    // … and the line goes by itself after a while, as always.
    await expect(page.getByTestId('status')).toHaveCount(0);
  });

  test('the map is whole as soon as the picture has gone', async ({ page }) => {
    test.setTimeout(180_000);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const bringMap = await holdMap(page);
    await page.goto('/?scenario=regional_slice');
    await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
    // Its soft coming-in behind the title takes so long here that the game always cuts it short.
    await page.addStyleTag({
      content: `.mapHost[data-map='softly'] > * { transition-duration: 60s !important; }`,
    });
    bringMap();
    const host = page.locator('.mapHost');
    await expect(host).toHaveAttribute('data-map', 'softly', { timeout: 30_000 });
    await page.getByTestId('title-new').click();
    await page.getByTestId('realm-byzantium').click();
    await page.getByTestId('chooser-tour').uncheck();
    // How much of the map is to be seen in the very picture in which nothing hides it any more.
    const seen = page.evaluate(
      () =>
        new Promise<number>((done) => {
          let was = false;
          const look = () => {
            const there = !!document.querySelector('[data-testid="loading"]');
            if (was && !there)
              return done(Number(getComputedStyle(document.querySelector('canvas')!).opacity));
            was = there;
            requestAnimationFrame(look);
          };
          look();
        }),
    );
    await page.getByTestId('chooser-start').click();
    expect(await seen).toBe(1);
  });

  test('a tab that nobody looks at opens the game too', async ({ page }) => {
    test.setTimeout(180_000);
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

  test('a game that nobody can answer for is told too, and no picture stays for ever', async ({
    page,
  }) => {
    // (The line breaks before the game worker's first script has come.)
    let breakLine = () => {};
    const broken = new Promise<void>((go) => (breakLine = go));
    await page.route(/\/assets\/workerEntry-[^/]+\.js$/, async (route) => {
      await broken;
      await route.abort();
    });
    await page.goto('/?scenario=regional_slice');
    await page.getByTestId('title-tutorial').click({ timeout: 30_000 });
    await page.waitForTimeout(1000);
    breakLine();
    await expect(page.getByText('The map could not be loaded')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId('loading')).toHaveCount(0);
  });

  test('a map that cannot be loaded is told', async ({ page }) => {
    await page.route(MAP_SCRIPT, (route) => route.abort());
    await page.goto('/?scenario=regional_slice');
    const told = page.getByTestId('map-trouble');
    await expect(told).toHaveAttribute('data-kind', 'failed', { timeout: 30_000 });
    await expect(told).toContainText('The map cannot be shown');
    await expect(page.getByTestId('loading')).toHaveCount(0);
    // The line is back: the button brings the map, and the message goes.
    await page.unroute(MAP_SCRIPT);
    await page.getByTestId('map-trouble-try').click();
    await expect(page.locator('.mapHost[data-map]')).toBeVisible({ timeout: 90_000 });
    await expect(told).toHaveCount(0);
  });
});
