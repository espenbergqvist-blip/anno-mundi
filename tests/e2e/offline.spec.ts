import { expect, test } from '@playwright/test';

/** Phase 16a: after one visit the game starts and plays without a network; it can be installed. */
test('plays offline after one visit, and has what installing needs', async ({ page, context }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });

  // The manifest names the app and its icons.
  const manifest = await page.evaluate(async () => {
    const href = document.querySelector('link[rel="manifest"]')!.getAttribute('href')!;
    return (await fetch(href)).json() as Promise<{ name: string; icons: { sizes: string }[] }>;
  });
  expect(manifest.name).toBe('Anno Mundi');
  expect(manifest.icons.map((i) => i.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );

  // The service worker has stored the game and controls the page.
  await page.waitForFunction(
    async () => {
      const reg = await navigator.serviceWorker.ready;
      return reg.active?.state === 'activated' && navigator.serviceWorker.controller !== null;
    },
    undefined,
    { timeout: 60_000 },
  );

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  await context.setOffline(false);
  // WebKit reports pictures and music not stored yet (offline, never seen) as page errors;
  // Chromium and Firefox log them quietly. Anything else still fails the test.
  const notStoredYet = /^(Response served by service worker is an error|Cannot load .*)$/;
  expect(errors.filter((e) => !notStoredYet.test(e))).toEqual([]);
});

test('the title screen offers Install when the browser does', async ({ page }) => {
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('title-install')).toHaveCount(0);
  // The browser's own offer, as Chrome sends it when the game can be installed.
  await page.evaluate(() => {
    const e = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(e, {
      prompt: () => {
        (window as unknown as { prompted: boolean }).prompted = true;
        return Promise.resolve();
      },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    window.dispatchEvent(e);
  });
  await page.getByTestId('title-install').click();
  expect(await page.evaluate(() => (window as unknown as { prompted?: boolean }).prompted)).toBe(
    true,
  );
  await expect(page.getByTestId('title-install')).toHaveCount(0);
});
