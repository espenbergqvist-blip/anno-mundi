import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 12b acceptance: the game is played with the keyboard alone (no mouse anywhere in this
 * file): every main window opens and closes by key, a settlement is picked and given an order with
 * Tab and Enter, a turn ends, and a changed key works and is still there after a reload.
 */

/** Presses Tab until the focus is on an element matching `selector`. */
async function tabTo(page: Page, selector: string, max = 200) {
  for (let i = 0; i < max; i++) {
    if (await page.evaluate((sel) => !!document.activeElement?.matches(sel), selector)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error(`Tab never reached ${selector}`);
}

const focusInside = (page: Page, selector: string) =>
  page.evaluate((sel) => !!document.activeElement?.closest(sel), selector);

/** The New game window opens first: Tab to its start button and press Enter. */
async function startByKeyboard(page: Page) {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  // A fixed seed: the same armies and garrisons every run (a random seed made N pick a
  // different army in some runs).
  await page.getByTestId('seed').fill('11');
  const seed = await page.getByTestId('seed').inputValue();
  await expect.poll(() => focusInside(page, '[aria-modal="true"]')).toBe(true);
  await tabTo(page, '[data-testid="start-game"]');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  await expect(page.getByTestId('faction')).toContainText('Byzantine Empire');
}

async function endTurnWith(page: Page, key: string) {
  const before = await page.getByTestId('turn').textContent();
  await page.keyboard.press(key);
  await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 30_000 });
  // The turn summary closes with Escape too.
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('turn-summary')).toHaveCount(0);
}

test('the game can be played with the keyboard only', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startByKeyboard(page);

  // The footer shows the keys in use.
  await expect(page.getByTestId('help-line')).toContainText('T ends the turn');

  // Every main window opens with its key, takes the focus, and closes with Escape.
  for (const [key, id] of [
    ['f', '[data-testid="family-tree"]'],
    ['g', '[data-testid="diplomacy"]'],
    ['k', '[data-testid="tech"]'],
    ['e', '[data-testid="encyclopedia"]'],
    ['c', '[data-testid="settings"]'],
    ['v', '#slot-name'],
  ] as const) {
    await page.keyboard.press(key);
    await expect(page.locator(id)).toBeVisible();
    await expect.poll(() => focusInside(page, '[aria-modal="true"]')).toBe(true);
    // Tab stays inside the window.
    for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
    expect(await focusInside(page, '[aria-modal="true"]')).toBe(true);
    await page.keyboard.press('Escape');
    await expect(page.locator(id)).toHaveCount(0);
  }
  // The window's own key closes it again.
  await page.keyboard.press('k');
  await expect(page.getByTestId('tech')).toBeVisible();
  await page.keyboard.press('k');
  await expect(page.getByTestId('tech')).toHaveCount(0);

  // An own settlement by key: its window opens with the focus inside; Tab to a building, Enter.
  await page.keyboard.press('.');
  const panel = page.getByTestId('settlement-panel');
  await expect(panel).toBeVisible();
  await expect.poll(() => focusInside(page, '[data-testid="settlement-panel"]')).toBe(true);
  const first = await panel.locator('h2').first().textContent();
  await page.keyboard.press('.');
  await expect(panel.locator('h2').first()).not.toHaveText(first ?? '');
  await page.keyboard.press(',');
  await expect(panel.locator('h2').first()).toHaveText(first ?? '');
  await expect.poll(() => focusInside(page, '[data-testid="settlement-panel"]')).toBe(true);
  await tabTo(page, '[data-testid="settlement-panel"] button[data-testid^="build-"]');
  await page.keyboard.press('Enter');
  await expect(panel.getByTestId('queued-build-0')).toBeVisible();

  // Escape closes the panel; the turn ends by key.
  await page.keyboard.press('Escape');
  await expect(panel).toHaveCount(0);
  await endTurnWith(page, 't');

  // Settings → Keys…: give "End the turn" a new key; it works and survives a reload.
  await page.keyboard.press('c');
  await expect(page.getByTestId('settings')).toBeVisible();
  await tabTo(page, '[data-testid="keys-button"]');
  await page.keyboard.press('Enter');
  const keys = page.getByTestId('shortcuts');
  await expect(keys).toBeVisible();
  await tabTo(page, '[data-testid="key-endTurn"]');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('keys-message')).toContainText('Press the new key');
  await page.keyboard.press('q');
  await expect(page.getByTestId('key-endTurn-key')).toHaveText('Q');
  // A key that another action uses: the two swap.
  await page.keyboard.press('Enter');
  await page.keyboard.press('p');
  await expect(page.getByTestId('keys-message')).toContainText('took its old key');
  await expect(page.getByTestId('key-endTurn-key')).toHaveText('P');
  await expect(page.getByTestId('key-political-key')).toHaveText('Q');
  // ... and back: End the turn on Q, the political map on P again.
  await page.keyboard.press('Enter');
  await page.keyboard.press('q');
  await expect(page.getByTestId('key-endTurn-key')).toHaveText('Q');
  await expect(page.getByTestId('key-political-key')).toHaveText('P');
  // Reserved keys are refused.
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('keys-message')).toContainText('kept for moving');
  await expect(page.getByTestId('key-endTurn-key')).toHaveText('Q');
  // Escape goes back to Settings, and again to the map.
  await page.keyboard.press('Escape');
  await expect(keys).toHaveCount(0);
  await expect(page.getByTestId('settings')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('settings')).toHaveCount(0);
  await expect(page.getByTestId('help-line')).toContainText('Q ends the turn');
  // T no longer ends the turn; Q does.
  const turn = await page.getByTestId('turn').textContent();
  await page.keyboard.press('t');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('turn')).toHaveText(turn ?? '');
  await endTurnWith(page, 'q');

  await page.reload();
  await startByKeyboard(page);
  await expect(page.getByTestId('help-line')).toContainText('Q ends the turn');
  await endTurnWith(page, 'q');
  // Reset to defaults from the key list (H).
  await page.keyboard.press('h');
  await expect(keys).toBeVisible();
  await tabTo(page, '[data-testid="keys-reset"]');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('key-endTurn-key')).toHaveText('T');
  await page.keyboard.press('Escape');
  await expect(keys).toHaveCount(0);
  await endTurnWith(page, 't');
  expect(errors).toEqual([]);
});

test('an army can be picked and marched with the keyboard', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await startByKeyboard(page);
  // Troops of the capital's garrison with the keyboard: pick a unit, M, and choose where to.
  await page.keyboard.press('m');
  await expect(page.getByTestId('status')).toContainText('one of your armies');
  await page.keyboard.press('.');
  const panel = page.getByTestId('settlement-panel');
  await expect(panel).toBeVisible();
  // Find a settlement of ours with a garrison (the panel's figures arrive a moment later).
  for (let i = 0; i < 12; i++) {
    await expect(panel.getByTestId('income-headline')).toBeVisible();
    if (await panel.getByTestId('garrison-0').count()) break;
    await page.keyboard.press('.');
  }
  await tabTo(page, '[data-testid="settlement-panel"] [data-testid="garrison-0"]');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('pick-hint')).toContainText('1 highlighted');
  // The list shows itself only while the keyboard is on it.
  const field = page.getByTestId('army-move-target');
  const height = async () => (await field.locator('..').locator('..').boundingBox())!.height;
  expect(await height()).toBeLessThan(5);
  // (It moves nothing below it: a click there would miss when the list goes.)
  const raise = async () =>
    (await panel.getByText('Troops to raise').boundingBox())!.y -
    (await panel.getByTestId('garrison-grid').boundingBox())!.y;
  const before = await raise();
  await page.keyboard.press('m');
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('army-move-target');
  expect(await height()).toBeGreaterThan(15);
  expect(await raise()).toBeCloseTo(before, 0);
  // The first place in the list is the town itself: they form up there, or join the army there.
  await expect(field.locator('option').first()).toContainText(/\((form up|join the army) there\)/);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  const army = page.getByTestId('army-panel');
  await expect(army).toBeVisible();
  await expect(army).toContainText('100%');
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);
  // N picks an army; M goes to the march list; Tab, Enter marches there.
  await page.keyboard.press('n');
  await expect(army).toBeVisible();
  await expect(army).toContainText('100%');
  await page.keyboard.press('m');
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('army-move-target');
  // Typing a name picks it in the list (Thessaloniki: in the small map, and reachable by land).
  // (On a slow test machine the list's type-to-find can time out between keys and land on
  // Thebes; then the arrow keys finish the job, still from the keyboard.)
  const goTo = async (name: string, id: string) => {
    await page.keyboard.type(name);
    for (let i = 0; i < 40 && (await field.inputValue()) !== id; i++)
      await page.keyboard.press('ArrowDown');
    await expect(field).toHaveValue(id);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
  };
  await goTo('Thessaloniki', 'thessaloniki');
  await expect(army).not.toContainText('100%', { timeout: 30_000 });

  // Troops straight out of a garrison, the same way: to the nearest town.
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);
  await page.keyboard.press('.');
  for (let i = 0; i < 12; i++) {
    await expect(panel.getByTestId('income-headline')).toBeVisible();
    if (await panel.getByTestId('garrison-0').count()) break;
    await page.keyboard.press('.');
  }
  await tabTo(page, '[data-testid="settlement-panel"] [data-testid="garrison-0"]');
  await page.keyboard.press('Enter');
  await page.keyboard.press('m');
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('army-move-target');
  const near = field.locator('option').nth(1);
  await goTo((await near.textContent())!, (await near.getAttribute('value'))!);
  // (Near enough, and one's own, they are in its garrison already.)
  await expect(page.getByTestId('status')).toContainText(/march out of|garrison of/);
  expect(errors).toEqual([]);
});

test('a key pressed behind the loading picture is no order', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-new').click();
  await page.getByTestId('realm-byzantium').click();
  await page.getByTestId('chooser-tour').uncheck();
  // The key of "End turn" goes down in every picture in which the loading picture is there.
  const pressed = page.evaluate(
    () =>
      new Promise<number>((done) => {
        let n = 0;
        const look = () => {
          const there = !!document.querySelector('[data-testid="loading"]');
          if (there) {
            n++;
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 't', bubbles: true }));
          } else if (n) return done(n);
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  await page.getByTestId('chooser-start').click();
  expect(await pressed).toBeGreaterThan(0);
  await expect(page.getByTestId('turn')).toContainText('Turn 0');
  // Afterwards it is one again.
  await page.waitForTimeout(500);
  await expect(page.getByTestId('turn')).toContainText('Turn 0');
  await page.keyboard.press('t');
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 30_000 });
});
