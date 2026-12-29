import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { makeSave, newGame, refreshMonuments, type GameState } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Owner request (29 December 2026): at the start of a turn the camera flies to the player's wonders
 * whose step has just been finished, and the next step can be ordered right there. Played for real:
 * a saved game in which the works in these towns end with the next turn.
 */
function savedGame(realms: readonly string[], towns: Readonly<Record<string, string>>): Buffer {
  const { world, data } = loadWorld('world_1000');
  const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
  const startingTreasury = { ...scenario.startingTreasury };
  for (const realm of realms) startingTreasury[realm] = 600_000;
  const start = newGame(world, {
    scenarioId: scenario.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: realms.map((factionId, i) => ({ id: `p${i + 1}`, factionId })),
    startingTreasury,
  });
  const settlements = { ...start.settlements };
  for (const [id, by] of Object.entries(towns)) {
    const works = { kind: 'build' as const, by, turnsLeft: 1, total: 10, cost: 1000, since: 0 };
    settlements[id] = { ...settlements[id]!, monument: { stage: 1, works } };
  }
  const s: GameState = refreshMonuments(world, { ...start, settlements });
  return gzipSync(JSON.stringify(makeSave(s, [], 'test')));
}

async function open(page: Page, save: Buffer): Promise<string[]> {
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByTestId('title-load').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'wonders.json.gz',
    mimeType: 'application/gzip',
    buffer: save,
  });
  await expect(page.getByTestId('faction')).toContainText('Fatimid', { timeout: 60_000 });
  return errors;
}

// (A small window: the test browser draws the 3D map without a graphics chip.)
test.use({ viewport: { width: 1024, height: 640 } });

test('the camera visits finished steps of wonders, and the next is ordered there', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await open(page, savedGame(['fatimids'], { cairo: 'fatimids', qus: 'fatimids' }));
  await page.getByTestId('end-turn').click();

  // The bigger of the two first: what is finished, the coin at hand, and the order with its price.
  const cine = page.getByTestId('cinematic');
  await expect(cine).toContainText('Great Pyramid of Giza: the main work is finished', {
    timeout: 60_000,
  });
  await expect(cine).toContainText('1 of 2');
  const order = page.getByTestId('cinematic-action');
  await expect(order).toHaveText('Complete the restoration: 300,000 coin, 14 turns');
  if (process.env['SHOT']) {
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${process.env['SHOT']}/wonder-visit.png` });
  }

  // A window lies over the visit, and Escape closes the window, not the visit behind it.
  const win = page.getByTestId('wonders');
  await page.keyboard.press('z');
  await expect(win).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(win).toHaveCount(0);
  await expect(cine).toContainText('Great Pyramid of Giza');

  // (A visit hears no clicks in its first 0.4 s.)
  await page.waitForTimeout(500);
  await order.click();
  await expect(cine).toContainText('Temples of Karnak: the main work is finished');
  await expect(cine).toContainText('2 of 2');
  await page.keyboard.press('Escape');
  await expect(cine).toHaveCount(0);

  // The report of the turn keeps both, with the way there; the order given is under way.
  await expect(
    page.getByText(/the next step of a wonder can begin: Temples of Karnak/),
  ).toBeVisible();
  await page.keyboard.press('z');
  await win.getByTestId('wonders-state').selectOption('working');
  await expect(win.getByTestId('wonder-tile-great_pyramid')).toBeVisible();
  await expect(win.getByTestId('wonder-tile-karnak')).toHaveCount(0);
  await page.keyboard.press('z');

  // A turn without news: one wonder that nobody has begun, though the coin for it was there.
  await page.getByTestId('end-turn').click();
  await expect(cine).toContainText('It waits for your order.', { timeout: 60_000 });
  await expect(order).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cine).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('on one computer, a visit without an answer does not stay for the next player', async ({
  page,
}) => {
  test.setTimeout(300_000);
  const errors = await open(
    page,
    savedGame(['fatimids', 'song'], { cairo: 'fatimids', jiazhou: 'song' }),
  );
  const cine = page.getByTestId('cinematic');
  const ready = page.getByTestId('handover-ready');
  const next = async (realm: string) => {
    await expect(page.getByTestId('handover')).toContainText(realm, { timeout: 60_000 });
    await expect(cine).toHaveCount(0);
    await ready.click();
    await expect(page.getByTestId('faction')).toContainText(realm);
  };
  await page.getByTestId('end-turn').click();
  await next('Song');
  await expect(cine).toHaveCount(0);
  await page.getByTestId('end-turn').click();

  // The turn is resolved: the first player sees their wonder, and ends the turn without an answer.
  await next('Fatimid');
  await expect(cine).toContainText('Great Pyramid of Giza: the main work is finished');
  await expect(cine).not.toContainText('Leshan');
  await page.keyboard.press('t');
  await next('Song');
  await expect(cine).toContainText('Leshan');
  await expect(cine).not.toContainText('Pyramid');
  await page.keyboard.press('Escape');
  await expect(cine).toHaveCount(0);
  expect(errors).toEqual([]);
});
