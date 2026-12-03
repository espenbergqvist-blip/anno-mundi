import { expect, test } from '@playwright/test';

/** Phase 16a: problem reports are offered only to players who opted in, and are read before sending. */
test('problem reports: off by default, then a report with seed and fingerprint', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.waitForFunction(() => Boolean(window.__anno));
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  const boom = (msg: string) =>
    page.evaluate((m) => {
      window.setTimeout(() => {
        throw new Error(m);
      }, 0);
    }, msg);

  // Off by default: something goes wrong, nothing is offered.
  await boom('first test error');
  await page.waitForTimeout(500);
  await expect(page.getByTestId('error-notice')).toHaveCount(0);

  // The player opts in.
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-reports').check();
  await page.keyboard.press('Escape');
  await boom('second test error');
  await expect(page.getByTestId('error-notice')).toBeVisible();
  await page.getByTestId('error-notice').getByRole('button', { name: 'Report a problem…' }).click();
  const text = page.getByTestId('report-text');
  await expect(text).toContainText('second test error');
  await expect(text).toContainText(`seed: ${seed}`);
  await expect(text).toContainText(/state fingerprint: \w{16}/);
  await expect(text).not.toContainText('localhost');
  if (process.env['PHASE16_SHOTS'])
    await page.getByRole('dialog').screenshot({ path: 'docs/mockups/phase16a/report.png' });
  const href = await page.getByTestId('report-send').getAttribute('href');
  expect(href).toMatch(/^https:\/\/github\.com\/[^/]+\/anno-mundi\/issues\/new\?title=/);
  expect(decodeURIComponent(href!)).toContain('second test error');
  await expect(page.getByTestId('report-save')).toBeVisible();
});
