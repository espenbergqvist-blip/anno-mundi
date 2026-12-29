import { expect, test } from '@playwright/test';
import { startGame } from './startGame.ts';

/** What the page's drawing library reports after each drawing (the hook its developer tools use). */
type Drawn = { __drawn: number[] };

/**
 * Speed pass 5: the page holds about a hundred pieces of state, and a change of any of them used to
 * draw every part of it again: the top bar, the list of towns, the open panel. Moving the pointer
 * from one land to the next now draws the name of the land alone.
 */
test('moving the pointer over the map draws the name of the land, not the whole page', async ({
  page,
}) => {
  await page.addInitScript(() => {
    type Part = {
      tag: number;
      flags: number;
      alternate: Part | null;
      child: Part | null;
      sibling: Part | null;
    };
    const counts: number[] = ((window as unknown as Drawn).__drawn = []);
    // Counts the parts that did work: a part (tag 0, 11 or 15) is new or carries the mark 1.
    const look = (parent: Part): number => {
      let n = 0;
      for (let c = parent.child; c; c = c.sibling) {
        const old = c.alternate;
        if ([0, 11, 15].includes(c.tag) && (!old || c.flags & 1)) n++;
        if (!old || old.child !== c.child) n += look(c);
      }
      return n;
    };
    (window as unknown as Record<string, unknown>)['__REACT_DEVTOOLS_GLOBAL_HOOK__'] = {
      renderers: new Map(),
      supportsFiber: true,
      inject: () => 1,
      checkDCE() {},
      onCommitFiberUnmount() {},
      onPostCommitFiberRoot() {},
      onCommitFiberRoot: (_: number, root: { current: Part }) => counts.push(look(root.current)),
    };
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await startGame(page);
  await expect(page.getByTestId('outliner')).toBeVisible({ timeout: 60_000 });
  await page.getByTestId('outliner-settlement-constantinople').click();
  await expect(page.getByTestId('settlement-panel')).toBeVisible();
  // (The welcome message goes away by itself after six seconds, which draws the page once.)
  await expect(page.getByTestId('status')).toHaveCount(0, { timeout: 30_000 });
  const label = page.getByTestId('region-label');
  const names = new Set<string>();
  const draws: number[] = [];
  // Westwards over Thrace and the Balkans, from land to land.
  for (let col = 826; col >= 806; col -= 4) {
    const p = await page.evaluate(
      (c) =>
        (
          window as unknown as {
            __anno: { screenPositionOfTile(col: number, row: number): { x: number; y: number } };
          }
        ).__anno.screenPositionOfTile(c, 120),
      col,
    );
    // (Let the answers to the last order arrive first; they may draw their own parts.)
    await page.waitForTimeout(500);
    await page.evaluate(() => void ((window as unknown as Drawn).__drawn.length = 0));
    await page.mouse.move(p.x, p.y);
    await expect(label).toBeVisible();
    await page.waitForTimeout(200);
    names.add((await label.textContent()) ?? '');
    draws.push(...(await page.evaluate(() => [...(window as unknown as Drawn).__drawn])));
  }
  expect(names.size).toBeGreaterThan(2);
  expect(draws.length).toBeGreaterThan(1);
  // The label's watcher and the label itself.
  expect(Math.max(...draws)).toBeLessThanOrEqual(2);
});
