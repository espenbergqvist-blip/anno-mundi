import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { makeSave, newGame } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Speed pass 5: a player opens another game (a save, a new one) in the same visit. Nothing that the
 * page has kept of the last game shows in it, and its own news come as they would after a reload.
 */
// (A smaller window: the test browser draws the map without a graphics chip.)
test.use({ viewport: { width: 1280, height: 800 } });

/** What the page offers to tests (App.tsx, `__anno`). */
interface Anno {
  send(cmd: unknown): Promise<unknown>;
  wonder(id: string): void;
}
const order = (page: Page, cmd: unknown) =>
  page.evaluate((c) => (window as unknown as { __anno: Anno }).__anno.send(c), cmd);

test('an offer and a wonder of the last game stay behind, and the same offer is told again', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('scenario-select')).toHaveValue('regional_slice');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('humans').selectOption('2');
  await page.getByTestId('hotseat-2').selectOption('fatimids');
  await page.getByTestId('seed').fill('11');
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText('11', { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: Anno }).__anno));
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByTestId('save-name').fill('before');
  await page.getByTestId('save-confirm').click();
  await expect(page.getByTestId('status')).toContainText('before');

  /** Byzantium offers a payment and ends the turn; the Fatimids sit down and see its card. */
  const card = page.getByTestId('offer-alerts');
  const offer = async (from: string, amount: number) => {
    const given = await order(page, {
      type: 'ProposeDeal',
      factionId: 'byzantium',
      target: 'fatimids',
      items: [{ kind: 'payment', from, amount, years: 0 }],
    });
    expect(given).not.toBe(null);
    await page.getByTestId('end-turn').click();
    await page.getByTestId('handover-ready').click({ timeout: 60_000 });
    await expect(page.getByTestId('faction')).toContainText('Fatimid');
    await expect(card).toContainText(`${amount} coin`, { timeout: 15_000 });
  };
  await offer('byzantium', 100);

  // With that card and the one of a finished wonder on the screen, the save is loaded.
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(page.getByTestId('load-before')).toBeVisible();
  await page.evaluate(() => (window as unknown as { __anno: Anno }).__anno.wonder('leaning_tower'));
  await expect(page.getByTestId('wonder-moment')).toBeVisible();
  // (The cards lie over the list, where a mouse does not reach it; the keyboard does.)
  await page.getByTestId('load-before').evaluate((b) => (b as HTMLElement).click());
  await expect(page.getByTestId('status')).toContainText('Loaded “before”', { timeout: 60_000 });
  await expect(page.getByTestId('faction')).toContainText('Byzantine');
  await expect(page.getByTestId('wonder-moment')).toHaveCount(0);
  await expect(card).toHaveCount(0);

  // The turn is played again. This time Byzantium asks for coin, and that is what the card says:
  // the offer has the number, the sender and the year of the one before.
  await offer('fatimids', 500);
  await expect(card).not.toContainText('100 coin');
});

/** A game in its last year: it is over with the next turn that is worked out. */
function lastYear(realms: readonly string[]): Buffer {
  const { world, data } = loadWorld('regional_slice');
  const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
  const s = newGame(world, {
    scenarioId: scenario.id,
    seed: 11,
    pacing: 1,
    startYear: 1499,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: realms.map((factionId, i) => ({ id: `p${i + 1}`, factionId })),
    startingTreasury: scenario.startingTreasury,
  });
  return gzipSync(JSON.stringify(makeSave(s, 'test')));
}

test('every game that ends has its end screen, but not behind the hand-over card', async ({
  page,
}) => {
  test.setTimeout(240_000);
  await page.goto('/?scenario=regional_slice');
  const open = async (save: Buffer) => {
    await page.getByTestId('import-file').setInputFiles({
      name: 'last.json.gz',
      mimeType: 'application/gzip',
      buffer: save,
    });
    await expect(page.getByTestId('status')).toContainText('Loaded', { timeout: 60_000 });
    await expect(page.getByTestId('turn')).toContainText('Turn 0');
  };
  const end = page.getByTestId('end-screen');
  const alone = lastYear(['byzantium']);
  await page.getByTestId('title-load').click();
  await open(alone);
  await page.getByTestId('end-turn').click();
  await expect(end).toBeVisible({ timeout: 60_000 });
  // "Continue" lets the player look round and play on.
  await page.getByTestId('end-continue').click();
  await expect(end).toHaveCount(0);
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });
  await expect(end).toHaveCount(0);

  // The same visit, the save once more: its end is shown again.
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  await open(alone);
  await expect(end).toHaveCount(0);
  await page.getByTestId('end-turn').click();
  await expect(end).toBeVisible({ timeout: 60_000 });
  // The end screen's way to another realm leads to the choice of it, without the end screen.
  await page.getByTestId('end-try').click();
  await expect(page.getByTestId('realm-chooser')).toBeVisible();
  await expect(end).toHaveCount(0);

  // Two players at one computer: the end waits until the next of them has sat down. (Behind the
  // card it took the keyboard: Enter pressed one of its buttons, unseen.)
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-load').click();
  await open(lastYear(['byzantium', 'fatimids']));
  const ready = page.getByTestId('handover-ready');
  await page.getByTestId('end-turn').click();
  await ready.click({ timeout: 60_000 });
  await page.getByTestId('end-turn').click();
  await expect(ready).toBeVisible({ timeout: 60_000 });
  await expect(end).toHaveCount(0);
  await expect(ready).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(end).toBeVisible();
});

test('the first turn after the tour has its news, and a save that is opened has none', async ({
  page,
}) => {
  test.setTimeout(300_000);
  /** The notices after the first turn of a game with this seed, with or without the tour before it. */
  const news = async (seed: number, tour: boolean): Promise<string[]> => {
    await page.goto(`/?scenario=regional_slice&seed=${seed}`);
    await page.getByTestId('title-new').click();
    await page.getByTestId('realm-byzantium').click();
    await page.getByTestId('chooser-tour').setChecked(tour);
    await page.getByTestId('chooser-start').click();
    if (tour) await page.getByTestId('tour-skip').click({ timeout: 60_000 });
    await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
    // (They come with the new turn itself; the summary of it is drawn last.)
    await expect(page.getByTestId('turn-summary')).toBeVisible();
    return page.getByTestId('notices').locator('> div').allInnerTexts();
  };
  // A start in which a town of the player's is besieged in the first turn.
  let seed = 1;
  let without = await news(seed, false);
  while (!without.length && seed < 5) without = await news(++seed, false);
  expect(without).not.toEqual([]);
  expect(await news(seed, true)).toEqual(without);

  // The same siege in a save, opened from the beginning of the same campaign: it is known there.
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByTestId('save-name').fill('siege');
  await page.getByTestId('save-confirm').click();
  await page.getByRole('button', { name: 'New game', exact: true }).click();
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('seed').fill(String(seed));
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 0', { timeout: 60_000 });
  await page.getByRole('button', { name: 'Load', exact: true }).click();
  await page.getByTestId('load-siege').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  await expect(page.getByTestId('status')).toContainText('Loaded “siege”');
  await expect(page.getByTestId('notices')).toHaveCount(0);
});
