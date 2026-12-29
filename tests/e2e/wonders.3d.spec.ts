import { expect, test } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { makeSave, newGame, refreshMonuments, type GameState } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Owner request (29 December 2026): at the start of a turn the camera flies to the player's wonders
 * whose step has just been finished, and the next step can be ordered right there. Played for real:
 * a saved game in which the works at Cairo and Qus end with the next turn.
 */
function savedGame(): Buffer {
  const { world, data } = loadWorld('world_1000');
  const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
  const start = newGame(world, {
    scenarioId: scenario.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: 'fatimids' }],
    startingTreasury: { ...scenario.startingTreasury, fatimids: 600_000 },
  });
  const works = {
    kind: 'build' as const,
    by: 'fatimids',
    turnsLeft: 1,
    total: 10,
    cost: 1000,
    since: 0,
  };
  const settlements = { ...start.settlements };
  for (const id of ['cairo', 'qus'])
    settlements[id] = { ...settlements[id]!, monument: { stage: 1, works } };
  const s: GameState = refreshMonuments(world, { ...start, settlements });
  return gzipSync(JSON.stringify(makeSave(s, [], 'test')));
}

// (A small window: the test browser draws the 3D map without a graphics chip.)
test.use({ viewport: { width: 1024, height: 640 } });

test('the camera visits finished steps of wonders, and the next is ordered there', async ({
  page,
}) => {
  test.setTimeout(300_000);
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
    buffer: savedGame(),
  });
  await expect(page.getByTestId('faction')).toContainText('Fatimid', { timeout: 60_000 });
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
  const win = page.getByTestId('wonders');
  await win.getByTestId('wonders-state').selectOption('working');
  await expect(win.getByTestId('wonder-tile-great_pyramid')).toBeVisible();
  await expect(win.getByTestId('wonder-tile-karnak')).toHaveCount(0);
  await page.keyboard.press('z');
  expect(errors).toEqual([]);
});
