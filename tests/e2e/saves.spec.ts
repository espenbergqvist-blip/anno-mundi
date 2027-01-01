import { expect, test } from '@playwright/test';

/** Phase 16a: five rolling autosaves; a damaged save is explained and the newest good one offered. */
test('rolling autosaves, and recovery from a damaged save', async ({ page }) => {
  test.setTimeout(420_000); // (it opens the game many times)
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    // (To Safari's engine a sound still on its way when the page is left is an error.)
    if (!/\/audio\/.* due to access control checks/.test(e.message)) errors.push(e.message);
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });

  for (let n = 1; n <= 6; n++) {
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).toContainText(`Turn ${n}`, { timeout: 60_000 });
    await page.keyboard.press('Escape');
  }
  // The autosave follows the turn: wait until the newest is turn 6 and five are kept.
  const autosaves = () =>
    page.evaluate(
      () =>
        new Promise<string>((done) => {
          const req = indexedDB.open('anno-mundi');
          req.onsuccess = () => {
            const all = req.result.transaction('saves').objectStore('saves').getAll();
            all.onsuccess = () =>
              done(
                (all.result as { slot: string; turn: number }[])
                  .filter((x) => x.slot.startsWith('autosave'))
                  .map((x) => `${x.slot}:${x.turn}`)
                  .sort()
                  .join(' '),
              );
          };
        }),
    );
  // (Speed pass 5: the one that was the newest takes the place of the oldest; none other moves.)
  await expect
    .poll(autosaves, { timeout: 30_000 })
    .toBe('autosave-2:5 autosave-3:2 autosave-4:3 autosave-5:4 autosave:6');

  // The window sorts and names them by their age, whatever place each has.
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog').locator('li')).toContainText([
    /^Autosave \(latest\).*turn 6 /,
    /^Earlier autosave 1.*turn 5 /,
    /^Earlier autosave 2.*turn 4 /,
    /^Earlier autosave 3.*turn 3 /,
    /^Earlier autosave 4.*turn 2 /,
  ]);
  await page.getByTestId('load-autosave-4').click();
  await expect(page.getByTestId('status')).toContainText('Loaded “Earlier autosave 3”');
  await expect(page.getByTestId('turn')).toContainText('Turn 3', { timeout: 30_000 });

  // Damage the newest autosave, as a failing disk or an interrupted write might.
  await page.evaluate(
    () =>
      new Promise<void>((done) => {
        const req = indexedDB.open('anno-mundi');
        req.onsuccess = () => {
          const store = req.result.transaction('saves', 'readwrite').objectStore('saves');
          const get = store.get('autosave');
          get.onsuccess = () => {
            const bytes = new Uint8Array(get.result.bytes as Uint8Array);
            for (let i = 20; i < 60; i++) bytes[i] = 0;
            store.put({ ...get.result, bytes }).onsuccess = () => done();
          };
        };
      }),
  );

  await page.getByRole('button', { name: 'Load' }).click();
  await page.getByTestId('load-autosave').click();
  await expect(page.getByTestId('recover-text')).toContainText('could not be read');
  if (process.env['PHASE16_SHOTS'])
    await page
      .getByRole('dialog')
      .screenshot({ path: 'docs/mockups/phase16a/recover.png' })
      .catch(() => undefined);
  await page.getByTestId('recover-load').click();
  await expect(page.getByTestId('status')).toContainText('newest good save');
  await expect(page.getByTestId('turn')).toContainText('Turn 5', { timeout: 30_000 });

  // Behind the title the newest autosave is made ready: Continue says the same about a damaged one.
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-continue')).toContainText('Turn 6', { timeout: 30_000 });
  await page.getByTestId('title-continue').click();
  await expect(page.getByTestId('recover-text')).toContainText('“Autosave (latest)” could not');
  await expect(page.getByRole('dialog')).toContainText('“Earlier autosave 1” (turn 5)');
  await page.getByTestId('recover-load').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 5', { timeout: 30_000 });

  // Continue opens the newest autosave there is at the click, though an older one was made ready:
  // meanwhile the game in another tab may have stored one.
  const storeAgain = (slot: string) =>
    page.evaluate(
      (from) =>
        new Promise<void>((done, failed) => {
          const req = indexedDB.open('anno-mundi');
          req.onsuccess = () => {
            const tx = req.result.transaction('saves', 'readwrite');
            const store = tx.objectStore('saves');
            const get = store.get(from);
            get.onsuccess = () =>
              store.put({ ...get.result, slot: 'autosave', savedAt: new Date().toISOString() });
            tx.oncomplete = () => done();
            tx.onerror = () => failed(tx.error);
          };
        }),
      slot,
    );
  await storeAgain('autosave-4');
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-continue')).toContainText('Turn 3', { timeout: 30_000 });
  await page.waitForTimeout(1000);
  await storeAgain('autosave-5');
  await page.getByTestId('title-continue').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 4', { timeout: 30_000 });

  // A row in the list stands for the save it showed, also when another tab has stored one since:
  // that one has its name now, and it lies elsewhere.
  await page.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByRole('dialog').locator('li').first()).toContainText('turn 4 ');
  await page.waitForTimeout(1000);
  await page.evaluate(
    () =>
      new Promise<void>((done, failed) => {
        const req = indexedDB.open('anno-mundi');
        req.onsuccess = () => {
          const tx = req.result.transaction('saves', 'readwrite');
          const store = tx.objectStore('saves');
          const newest = store.get('autosave');
          newest.onsuccess = () => store.put({ ...newest.result, slot: 'autosave-3' });
          const other = store.get('autosave-4');
          other.onsuccess = () =>
            store.put({ ...other.result, slot: 'autosave', savedAt: new Date().toISOString() });
          tx.oncomplete = () => done();
          tx.onerror = () => failed(tx.error);
        };
      }),
  );
  await page.getByTestId('load-autosave').click();
  await expect(page.getByTestId('status')).toContainText('Loaded “autosave”', { timeout: 30_000 });
  await expect(page.getByTestId('turn')).toContainText('Turn 4');
  expect(errors).toEqual([]);
});
