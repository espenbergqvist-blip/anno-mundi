import { expect, test, type Page } from '@playwright/test';
import { gzipSync } from 'node:zlib';
import { makeSave, newGame, type GameState } from '@anno/sim';
import { loadWorld } from '../../tools/lib/world.ts';

/**
 * Owner request (30 December 2026): highlighted troops of a garrison march with a right-click on
 * the map, along the usual arrow; there is no button to form an army first. No more than one army
 * holds can be highlighted at once.
 */
// (A smaller window: the test browser draws the map without a graphics chip.)
test.use({ viewport: { width: 1280, height: 800 } });

const TOWN = 'constantinople';
interface Point {
  x: number;
  y: number;
}
interface Anno {
  screenPositionOf(id: string): Point | null;
  screenPositionOfArmy(id: string): Point | null;
  screenPositionOfTile(col: number, row: number): Point;
  view: { centerOn(col: number, row: number, ppt?: number): void; debugPath(): number };
}
const { world, data } = loadWorld('regional_slice');
const home = world.settlementTile[TOWN]!;
const cols = world.map?.cols ?? 1800;

/** A new game of Byzantium's with 25 units in Constantinople. */
function prepared(change: (s: GameState) => GameState = (s) => s): Buffer {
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
  const st = s.settlements[TOWN]!;
  const garrison = Array.from({ length: 25 }, (_, i) => ({
    ...st.garrison[i % st.garrison.length]!,
  }));
  const settlements = { ...s.settlements, [TOWN]: { ...st, garrison } };
  return gzipSync(JSON.stringify(makeSave(change({ ...s, settlements }), 'test')));
}

/** Opens a prepared game with the town in the middle of the map; hands back the errors' list. */
async function open(page: Page, save: Buffer): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scenario=regional_slice');
  await page.getByTestId('title-load').click();
  await page.getByTestId('import-file').setInputFiles({
    name: 'march.json.gz',
    mimeType: 'application/gzip',
    buffer: save,
  });
  await expect(page.getByTestId('status')).toContainText('Loaded', { timeout: 60_000 });
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: Anno }).__anno));
  // (An opened game shows its capital, behind the loading picture; and until the next picture is
  // drawn, which takes seconds on a slow machine, the towns are where they were in the last one.)
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  await expect(async () => {
    await page.evaluate(() =>
      (window as unknown as { __anno: Anno }).__anno.view.centerOn(829, 122, 30),
    );
    await page.waitForTimeout(700);
    // Constantinople lies six tiles east of there.
    // (Seen at a slant: not quite to the point.)
    expect(Math.abs((await town(page)).x - 820)).toBeLessThan(12);
  }).toPass({ timeout: 60_000 });
  return errors;
}
const tile = (page: Page, col: number, row: number) =>
  page.evaluate(
    ([c, r]) => (window as unknown as { __anno: Anno }).__anno.screenPositionOfTile(c!, r!),
    [col, row],
  );
const town = async (page: Page) =>
  (await page.evaluate(
    (id) => (window as unknown as { __anno: Anno }).__anno.screenPositionOf(id),
    TOWN,
  ))!;
const arrow = (page: Page) =>
  page.evaluate(() => (window as unknown as { __anno: Anno }).__anno.view.debugPath());
const highlighted = (page: Page) =>
  page.getByTestId('settlement-panel').locator('[data-testid^="garrison-"][aria-pressed="true"]');
const garrison = (page: Page) =>
  page.getByTestId('settlement-panel').locator('[data-testid^="garrison-"][aria-pressed]');

test('highlighted troops march with a right-click, twenty at most, and board a fleet', async ({
  page,
}) => {
  test.setTimeout(180_000);
  let guard = '';
  const save = prepared((s) => {
    guard = Object.values(s.armies).find((a) => a.tile === home)!.id;
    return s;
  });
  const errors = await open(page, save);
  const at = await town(page);
  await page.mouse.click(at.x, at.y);
  await expect(garrison(page)).toHaveCount(25);
  await expect(page.getByTestId('form-army')).toHaveCount(0);

  // With nobody highlighted the pointer draws no arrow; with one unit it does.
  const west = await tile(page, 822, 120);
  await page.mouse.move(west.x, west.y, { steps: 3 });
  await page.waitForTimeout(400);
  expect(await arrow(page)).toBe(0);
  await page.getByTestId('garrison-0').click();
  await expect(page.getByTestId('pick-hint')).toContainText('1 highlighted: right-click the map');
  await expect(page.getByTestId('pick-hint')).toContainText('join the army there');
  await page.mouse.move(west.x, west.y, { steps: 3 });
  await expect.poll(() => arrow(page)).toBeGreaterThan(3);
  // The arrow shows what the click will do. The flag of the army in the town is drawn beside it, and
  // the name of a town below it: both mean the town.
  const flag = (await page.evaluate(
    (id) => (window as unknown as { __anno: Anno }).__anno.screenPositionOfArmy(id),
    guard,
  ))!;
  expect(Math.max(at.x - flag.x, at.y - flag.y)).toBeGreaterThan(15); // (another square)
  await page.mouse.move(flag.x, flag.y, { steps: 3 });
  await expect.poll(() => arrow(page)).toBe(0);
  const far = (await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.screenPositionOf('philippopolis'),
  ))!;
  await page.mouse.move(far.x, far.y, { steps: 3 });
  await expect.poll(() => arrow(page)).toBeGreaterThan(3);
  await page.waitForTimeout(600); // (the arrow follows the pointer a little later)
  const steps = await arrow(page);
  const name = (await page
    .locator('.mapHost span', { hasText: /^Philippopolis$/ })
    .first()
    .boundingBox())!;
  const below = { x: name.x + name.width / 2, y: name.y + name.height / 2 };
  expect(below.y - far.y).toBeGreaterThan(5); // (the name, not the town itself)
  await page.mouse.move(below.x, below.y, { steps: 3 });
  await page.waitForTimeout(600);
  expect(await arrow(page)).toBe(steps);
  await page.getByTestId('garrison-0').click();
  await expect(highlighted(page)).toHaveCount(0);

  // Twenty at most: the others wait until one is let go.
  const pick = page.getByTestId('pick-all');
  await expect(pick).toHaveText('Pick 20');
  await pick.click();
  await expect(highlighted(page)).toHaveCount(20);
  await expect(page.getByTestId('pick-hint')).toContainText('20 highlighted');
  await page.getByTestId('garrison-24').click();
  await expect(highlighted(page)).toHaveCount(20);
  await expect(page.getByTestId('garrison-24')).toHaveAttribute('aria-pressed', 'false');
  await page.getByTestId('garrison-3').click();
  await page.getByTestId('garrison-24').click();
  await expect(page.getByTestId('garrison-24')).toHaveAttribute('aria-pressed', 'true');
  await expect(highlighted(page)).toHaveCount(20);
  await expect(pick).toHaveText('Pick none');

  // Off they go, past the army that stands in the town. (Pressed twice, it is one order: neither
  // a second one nor a rally point for new troops.)
  await page.mouse.click(west.x, west.y, { button: 'right', clickCount: 2 });
  const army = page.getByTestId('army-panel');
  await expect(army).toContainText('20 of 20 units');
  await expect(army).not.toContainText('100%');
  await expect(page.getByTestId('status')).toContainText('march out of Constantinople');
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);
  await page.mouse.click(at.x, at.y);
  await expect(garrison(page)).toHaveCount(5);
  await expect(highlighted(page)).toHaveCount(0);
  await expect(page.getByTestId('rally')).toContainText('stay in the garrison');

  // One of those left goes aboard the fleet in the harbour. (An army stands in the town: it takes
  // the way round by the shore.)
  await page.getByTestId('garrison-1').click();
  const fleet = (await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.screenPositionOfArmy('fleet_1'),
  ))!;
  await page.mouse.move(fleet.x, fleet.y, { steps: 3 });
  await expect.poll(() => arrow(page)).toBeGreaterThan(0);
  await page.mouse.click(fleet.x, fleet.y, { button: 'right' });
  await expect.poll(() => arrow(page)).toBe(0);
  await page.keyboard.press('Escape');
  await expect(async () => {
    await page.mouse.click(fleet.x, fleet.y);
    await expect(page.getByTestId('fleet-panel')).toContainText('an army of', { timeout: 2_000 });
  }).toPass({ timeout: 20_000 });
  await page.keyboard.press('Escape');

  // Sent to another town of the realm, they are to join its garrison. The town they leave stays
  // open or gives way to their army: either way three units are left there.
  await page.mouse.click(at.x, at.y);
  await expect(garrison(page)).toHaveCount(4);
  await page.getByTestId('garrison-0').click();
  const other = (await page.evaluate(() =>
    (window as unknown as { __anno: Anno }).__anno.screenPositionOf('philippopolis'),
  ))!;
  await page.mouse.click(other.x, other.y, { button: 'right' });
  await expect(page.getByTestId('status')).toContainText(/garrison of Philippopolis/);
  expect(errors).toEqual([]);
});

test('an enemy at the gates is attacked from the garrison, or not after all', async ({ page }) => {
  test.setTimeout(180_000);
  // A Bulgarian army on the square west of the town, and no army of Byzantium's in it.
  const save = prepared((s) => {
    const foe = Object.values(s.armies).find((a) => a.owner === 'bulgaria')!;
    const rest = Object.entries(s.armies).filter(([, a]) => a.tile !== home);
    return {
      ...s,
      armies: { ...Object.fromEntries(rest), [foe.id]: { ...foe, tile: home - 1 } },
    };
  });
  const errors = await open(page, save);
  const at = await town(page);
  await page.mouse.click(at.x, at.y);
  await page.getByTestId('pick-all').click();
  await expect(page.getByTestId('pick-hint')).not.toContainText('join the army');
  const foe = await tile(page, (home - 1) % cols, Math.floor(home / cols));
  const dialog = page.getByTestId('battle-dialog');
  await page.mouse.click(foe.x, foe.y, { button: 'right' });
  await expect(dialog).toBeVisible();
  await expect(page.getByTestId('battle-odds')).toContainText('chance of victory');
  // Thought better of it: nobody has left the garrison, and they are still highlighted.
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(garrison(page)).toHaveCount(25);
  await expect(highlighted(page)).toHaveCount(20);
  // Once more, and this time they fight.
  await page.waitForTimeout(700); // (not the second half of a double click)
  await page.mouse.click(foe.x, foe.y, { button: 'right' });
  await expect(dialog).toBeVisible();
  await page.getByTestId('battle-go').click();
  await expect(page.getByTestId('battle-report')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('battle-report')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.mouse.click(at.x, at.y);
  await expect(garrison(page)).toHaveCount(5);
  expect(errors).toEqual([]);
});

test('troops stay highlighted over a turn, and no stray click sets a rally point', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const NEAR = 'thessaloniki';
  const save = prepared((s) => {
    const st = s.settlements[NEAR]!;
    const { garrison } = s.settlements[TOWN]!;
    const settlements = { ...s.settlements, [NEAR]: { ...st, garrison: garrison.slice(0, 4) } };
    return { ...s, settlements };
  });
  const errors = await open(page, save);
  const at = await town(page);
  await page.mouse.click(at.x, at.y);
  await expect(garrison(page)).toHaveCount(25);
  // A unit finishes its training as the turn ends: the two that are highlighted are still meant.
  await page.getByTestId('recruit-bc_thematic_levy').click();
  await expect(page.getByTestId('training-row')).toBeVisible();
  await page.getByTestId('garrison-0').click();
  await page.getByTestId('garrison-2').click();
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1');
  await expect(garrison(page)).toHaveCount(26);
  await expect(highlighted(page)).toHaveCount(2);
  await expect(page.getByTestId('garrison-2')).toHaveAttribute('aria-pressed', 'true');

  // Into a town near by they are gone at once, and nobody is seen going: another click there, however
  // late, sets no rally point. (Elsewhere it does.)
  const place = (id: string) =>
    page.evaluate((x) => (window as unknown as { __anno: Anno }).__anno.screenPositionOf(x)!, id);
  // (From the outliner: the map shows the town then.)
  await page.getByRole('button', { name: /^Thessaloniki/ }).click();
  await expect(page.getByTestId('settlement-panel')).toContainText('Thessaloniki');
  await expect.poll(() => garrison(page).count()).toBeLessThan(10);
  const there = await garrison(page).count(); // (one may have deserted in that turn)
  await page.getByTestId('garrison-0').click();
  await expect.poll(async () => Math.round((await place(NEAR)).x)).toBe(640);
  const to = await place('berroia');
  // (The pointer is there a moment before the click, as with a hand: where it is the map only
  // tells with its next picture, and the tests' map draws few.)
  await page.mouse.move(to.x, to.y, { steps: 3 });
  await page.waitForTimeout(600);
  await page.mouse.click(to.x, to.y, { button: 'right' });
  await expect(garrison(page)).toHaveCount(there - 1);
  await page.waitForTimeout(1_000);
  await page.mouse.click(to.x, to.y, { button: 'right' });
  await page.waitForTimeout(700);
  await expect(page.getByTestId('rally')).toContainText('stay in the garrison');
  await page.mouse.move(to.x, to.y - 90, { steps: 3 });
  await page.mouse.click(to.x, to.y - 90, { button: 'right' });
  await expect(page.getByTestId('rally')).toContainText('New troops march to near');
  expect(errors).toEqual([]);
});
