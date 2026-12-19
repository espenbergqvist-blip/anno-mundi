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
  // The autosave follows the turn.
  await page.waitForTimeout(1500);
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
