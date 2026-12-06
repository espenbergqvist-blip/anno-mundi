import { expect, test } from '@playwright/test';

/**
 * Phase 16b: the Hall of Chronicles. The browser's save database grows a second store; saves from
 * before are kept. A game placed from its Chronicle appears in the Hall with its picture.
 */
test('the Hall keeps a game with its Chronicle; old saves survive the upgrade', async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));

  // A database as an earlier version left it: version 1, one save.
  await page.goto('/manifest.webmanifest');
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const req = indexedDB.open('anno-mundi', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('saves', { keyPath: 'slot' });
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          tx.objectStore('saves').put({
            slot: 'from-before',
            turn: 3,
            year: 1001,
            season: 'summer',
            hash: 'x',
            savedAt: '2026-11-01T00:00:00Z',
            bytes: new Uint8Array([1, 2, 3]),
          });
          tx.oncomplete = () => {
            req.result.close();
            done();
          };
        };
      }),
  );

  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByTestId('load-from-before')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  await page.keyboard.press('Escape');
  await page.getByTestId('chronicle-button').click();
  await page.getByTestId('chronicle-hall').click();
  // Placing waits for the game worker, which may still be packing the turn's autosave: about a
  // second here, but GitHub's machines ran past the usual 15 seconds (6 December 2026).
  await expect(page.getByTestId('chronicle-hall')).toContainText('Placed in the Hall', {
    timeout: 60_000,
  });
  await page.getByTestId('chronicle-close').click();

  // From the title screen.
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await page.getByTestId('title-hall').click();
  const hall = page.getByTestId('hall');
  const entry = hall.locator('li').first();
  await expect(entry).toHaveAttribute('data-testid', /^hall-regional_slice-\d+-byzantium$/);
  await expect(entry).toContainText('Byzantine Empire');
  await expect(entry).toContainText('Unfinished');
  await expect(entry).toContainText('1000–1000 CE · turn 1 · Normal');
  const picture = entry.locator('img');
  await expect(picture).toHaveAttribute('src', /^data:image\/jpeg/);
  expect(await picture.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(360);
  if (process.env['PHASE16_SHOTS'])
    await hall.screenshot({ path: 'docs/mockups/phase16b/hall.png' });

  // Reading opens the Chronicle page.
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    entry.getByTestId('hall-read').click(),
  ]);
  await tab.waitForLoadState();
  await expect(tab.locator('body')).toContainText('Byzantine');
  await tab.close();

  // Removing asks twice.
  await entry.getByTestId('hall-remove').click();
  await expect(entry).toBeVisible();
  await entry.getByTestId('hall-remove-yes').click();
  await expect(hall.getByTestId('hall-empty')).toBeVisible();
  expect(errors).toEqual([]);
});
