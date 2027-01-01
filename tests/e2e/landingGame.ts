import { expect, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { makeSave, newGame } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Owner report (1 January 2027): troops put ashore stood on the map while their ship was still
 * sailing there. Shared by the tests on both maps: a fleet with an army aboard is sent to a
 * distant shore, which lands the army there by the same right-click.
 */
interface Point {
  x: number;
  y: number;
}
interface Anno {
  screenPositionOfArmy(id: string): Point | null;
  screenPositionOfTile(col: number, row: number): Point;
  view: { centerOn(col: number, row: number, ppt?: number): void };
}
/** What one picture of the map showed. */
export interface Picture {
  ship: Point | null;
  army: Point | null;
}
type Watched = Window & { __anno: Anno; __pictures: Picture[]; __slowly: () => void };

const FLEET = 'fleet_1';
/** How many times slower the map's clock goes during the voyage. */
const SLOWER = 6;
/** The shore of Macedonia: the ship sails round Gallipoli and across the Aegean. */
const SHORE = { col: 814, row: 125 };

const { world, data } = loadWorld('regional_slice');

/** A new game of Byzantium's whose fleet at Constantinople has an army aboard. */
function prepared(): { save: Buffer; army: string } {
  const scenario = data.scenarios.find((s) => s.id === 'regional_slice')!;
  const s = newGame(world, {
    scenarioId: scenario.id,
    seed: 11,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: data.balance['climate.winterSeverityBp']!.value as number[],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: scenario.startingTreasury,
  });
  const fleet = s.fleets[FLEET]!;
  const army = Object.values(s.armies).find((a) => a.owner === fleet.owner)!;
  const armies = Object.fromEntries(Object.entries(s.armies).filter(([id]) => id !== army.id));
  const fleets = { ...s.fleets, [FLEET]: { ...fleet, carrying: army } };
  const save = makeSave({ ...s, armies, fleets }, 'test');
  return { save: gzipSync(JSON.stringify(save)), army: army.id };
}

const armyAt = (page: Page, id: string) =>
  page.evaluate((x) => (window as unknown as Watched).__anno.screenPositionOfArmy(x), id);

/**
 * Plays the landing and watches every picture of it. None may show the army while the ship is on its
 * way; then the army is there, and can be picked.
 */
export async function landsWithTheShip(page: Page, sailing?: () => Promise<void>): Promise<void> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const { save, army } = prepared();
  // A voyage takes a few seconds, in which a slow machine draws hardly a picture: the map's clock
  // can be made to go slower, so that there are always many.
  await page.addInitScript((slower) => {
    const real = performance.now.bind(performance);
    const ask = window.requestAnimationFrame.bind(window);
    let since = Infinity;
    const now = () => {
      const t = real();
      return t < since ? t : since + (t - since) / slower;
    };
    performance.now = now;
    window.requestAnimationFrame = (f) => ask(() => f(now()));
    (window as unknown as Watched).__slowly = () => (since = real());
  }, SLOWER);
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-load').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'landing.json.gz',
    mimeType: 'application/gzip',
    buffer: save,
  });
  await expect(page.getByTestId('status')).toContainText('Loaded', { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as Partial<Watched>).__anno));
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  // The fleet and the shore it is sent to, both in view.
  const panel = page.getByTestId('fleet-panel');
  await expect(async () => {
    await page.evaluate(() => (window as unknown as Watched).__anno.view.centerOn(825, 127, 24));
    await page.waitForTimeout(700);
    const at = (await armyAt(page, FLEET))!;
    await page.mouse.click(at.x, at.y);
    await expect(panel).toContainText('an army of', { timeout: 3_000 });
  }).toPass({ timeout: 90_000 });
  expect(await armyAt(page, army)).toBeNull();

  const from = (await armyAt(page, FLEET))!;
  await page.evaluate(
    ([fleet, id]) => {
      const w = window as unknown as Watched;
      w.__slowly();
      w.__pictures = [];
      const look = () => {
        w.__pictures.push({
          ship: w.__anno.screenPositionOfArmy(fleet!),
          army: w.__anno.screenPositionOfArmy(id!),
        });
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    },
    [FLEET, army],
  );
  const shore = await page.evaluate(
    (s) => (window as unknown as Watched).__anno.screenPositionOfTile(s.col, s.row),
    SHORE,
  );
  await page.mouse.click(shore.x, shore.y, { button: 'right' });
  await sailing?.();
  await expect.poll(() => armyAt(page, army), { timeout: 120_000 }).not.toBeNull();
  // (Should it have come too early, the ship still has to arrive.)
  let last = '';
  await expect
    .poll(
      async () => {
        const was = last;
        last = JSON.stringify(await armyAt(page, FLEET));
        return was === last;
      },
      { intervals: [4_000], timeout: 120_000 },
    )
    .toBe(true);

  const pictures = await page.evaluate(() => (window as unknown as Watched).__pictures);
  const end = (await armyAt(page, FLEET))!;
  const apart = (a: Point | null, b: Point) => (a ? Math.hypot(a.x - b.x, a.y - b.y) : 0);
  expect(apart(from, end)).toBeGreaterThan(200);
  // (The ship counts as under way if it still is in the picture after: what is asked between two
  // pictures may be a step ahead of what is drawn.)
  const onWay = pictures.filter(
    (p, i) =>
      apart(p.ship, end) > 5 &&
      apart(p.ship, from) > 5 &&
      apart(pictures[i + 1]?.ship ?? null, end) > 5,
  );
  expect(onWay.length, 'the ship was seen sailing').toBeGreaterThan(0);
  expect(onWay.filter((p) => p.army).length, 'pictures with the army ashore too early').toBe(0);

  // It stands beside the ship now, and a click picks it.
  const there = (await armyAt(page, army))!;
  expect(apart(there, end)).toBeLessThan(80);
  await page.keyboard.press('Escape');
  await page.mouse.click(there.x, there.y);
  await expect(page.getByTestId('army-panel')).toBeVisible();
  expect(errors).toEqual([]);
}
