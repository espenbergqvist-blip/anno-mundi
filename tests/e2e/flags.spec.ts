import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { makeSave, newGame } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Soldiers, January 2027: from further up an army is a flag and a number. A left click on either
 * chooses the army, whoever's it is, and of several the one in front; but a town behind a flag can
 * still be chosen by its houses and its name, and an order goes to the land that a flag hides.
 */
// (A smaller window: the test browser draws the map without a graphics chip.)
test.use({ viewport: { width: 1280, height: 800 } });

interface Point {
  x: number;
  y: number;
}
type Box = [x0: number, y0: number, x1: number, y1: number];
interface Sign {
  id: string;
  flag: Box;
  plate: Box;
}
interface Anno {
  screenPositionOf(id: string): Point | null;
  screenPositionOfArmy(id: string): Point | null;
  view: {
    centerOn(col: number, row: number, ppt?: number): void;
    debugSigns(): Sign[];
    debugArmies(): { id: string; x: number; z: number }[];
    tileAt(x: number, y: number): { col: number; row: number } | null;
  };
}
type Win = { __anno: Anno };

const { world, data } = loadWorld('regional_slice');
const cols = world.map?.cols ?? 1440;
/** Who stands where in Thrace: each pair so that one's flag hangs before the other, or a town. */
const PLACES = {
  army_901: ['byzantium', 827, 121, 3],
  army_902: ['bulgaria', 823, 116, 4],
  // (One square apart, one behind the other.)
  army_903: ['byzantium', 831, 120, 5],
  army_904: ['bulgaria', 831, 119, 6],
  // (Its flag hangs over Philippopolis.)
  army_905: ['byzantium', 819, 121, 7],
} as const;

function prepared(): Buffer {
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
  const armies = { ...s.armies };
  for (const [id, [owner, col, row, n]] of Object.entries(PLACES))
    armies[id] = {
      id,
      owner,
      tile: row * cols + col,
      units: Array.from({ length: n }, () => ({ unit: 'bc_skoutatoi', men: 120, exp: 0 })),
      captain: { command: 1 },
      general: null,
      landed: false,
      movement: 9000,
    };
  return gzipSync(JSON.stringify(makeSave({ ...s, armies }, 'test')));
}

const signs = (page: Page) =>
  page.evaluate(() => (window as unknown as Win).__anno.view.debugSigns());
const middle = ([x0, y0, x1, y1]: Box): Point => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
const within = (p: Point, [x0, y0, x1, y1]: Box, by = 0) =>
  p.x > x0 - by && p.x < x1 + by && p.y > y0 - by && p.y < y1 + by;

test('a click on a flag or a number chooses its army; towns and orders are not in its way', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-load').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'flags.json.gz',
    mimeType: 'application/gzip',
    buffer: prepared(),
  });
  await expect(page.getByTestId('status')).toContainText('Loaded', { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: Anno }).__anno));
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  let all: Sign[] = [];
  /** Shows Thrace at so many points for a square, and reads where the flags are then. */
  const see = (ppt: number) =>
    // (Until the next picture is drawn, they are where they were in the last one.)
    expect(async () => {
      await page.evaluate((p) => (window as unknown as Win).__anno.view.centerOn(829, 119, p), ppt);
      await page.waitForTimeout(700);
      const before = all;
      all = await signs(page);
      expect(all.filter((s) => s.id in PLACES)).toHaveLength(5);
      expect(all).toEqual(before);
    }).toPass({ timeout: 90_000 });
  await see(30);
  const of = (id: string) => all.find((s) => s.id === id)!;
  const army = page.getByTestId('army-panel');
  /** Left click: the army of this number of units is chosen. */
  const chooses = async (p: Point, units: number) => {
    await page.mouse.click(p.x, p.y);
    await expect(army).toContainText(`${units} of 20 units`);
    await expect(army).toBeVisible();
  };
  const leave = async () => {
    await page.keyboard.press('Escape');
    await expect(army).toHaveCount(0);
  };

  // One's own army, by its number and by its flag; and a stranger's.
  await chooses(middle(of('army_901').plate), 3);
  await leave();
  await chooses(middle(of('army_901').flag), 3);
  await leave();
  await chooses(middle(of('army_902').plate), 4);
  await leave();
  await chooses(middle(of('army_902').flag), 4);
  await leave();

  // A town behind a flag.
  const at = (await page.evaluate(() =>
    (window as unknown as Win).__anno.screenPositionOf('philippopolis'),
  ))!;
  const over = of('army_905');
  expect(within(at, [over.flag[0], over.flag[1], over.flag[2], over.plate[3]], 12)).toBe(true);
  const town = page.getByTestId('settlement-panel');
  await page.mouse.click(at.x, at.y);
  await expect(town).toContainText('Philippopolis');
  await page.keyboard.press('Escape');
  await expect(town).toHaveCount(0);
  const name = page.locator('.mapHost span', { hasText: /^Philippopolis$/ }).first();
  const box = (await name.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(town).toContainText('Philippopolis');
  await page.keyboard.press('Escape');

  // An order is never caught by a flag: the army goes to the land behind it.
  await chooses(middle(of('army_901').plate), 3);
  const own = of('army_901').flag;
  const aim: Point = { x: own[2] - 4, y: own[1] + 3 };
  const land = (await page.evaluate(
    (p) => (window as unknown as Win).__anno.view.tileAt(p.x, p.y),
    aim,
  ))!;
  expect([land.col, land.row]).not.toEqual([827, 121]);
  await page.mouse.click(aim.x, aim.y, { button: 'right' });
  await expect
    .poll(
      async () => {
        const a = (
          await page.evaluate(() => (window as unknown as Win).__anno.view.debugArmies())
        ).find((x) => x.id === 'army_901')!;
        return [Math.floor(a.x), Math.floor(a.z)];
      },
      { timeout: 30_000 },
    )
    .toEqual([land.col, land.row]);
  await expect(army).toContainText('3 of 20 units'); // (still the one chosen)

  // From further up two flags lie over each other: where both are, the army in front is chosen, and
  // each number is its own army's.
  await leave();
  await see(10);
  const [front, back] = [of('army_903'), of('army_904')];
  const both: Point = {
    x: (Math.max(front.flag[0], back.flag[0]) + Math.min(front.flag[2], back.flag[2])) / 2,
    y: front.flag[1] + 2,
  };
  expect(within(both, front.flag) && within(both, back.flag)).toBe(true);
  await chooses(both, 5);
  await leave();
  await chooses(middle(front.plate), 5);
  await leave();
  await chooses(middle(back.plate), 6);
  await leave();

  expect(errors).toEqual([]);
});
