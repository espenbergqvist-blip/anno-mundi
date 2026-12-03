import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

/** Phase 13b: the Chronicle is written turn by turn, kept in the save, and exports a page. */
async function start(page: Page) {
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
}

test('the Chronicle opens on the ruler’s reign, survives save and load, and exports a page', async ({
  page,
  context,
}) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  for (let i = 0; i < 4; i++) {
    const before = await page.getByTestId('turn').textContent();
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).not.toHaveText(before ?? '', { timeout: 30_000 });
  }
  await page.keyboard.press('Escape');
  await page.locator('body').press('y');
  const book = page.getByTestId('chronicle');
  await expect(book).toBeVisible();
  const chapter = page.getByTestId('chronicle-chapter').first();
  await expect(chapter).toContainText('The reign of');
  const title = (await chapter.locator('h3').textContent()) ?? '';
  const ruler = title.replace('The reign of ', '').trim();
  expect(ruler.length).toBeGreaterThan(1);
  await expect(chapter).toContainText(`${ruler} `);
  await expect(chapter.locator('img').first()).toBeVisible();
  const text = (await book.textContent()) ?? '';
  // The same key closes the window.
  await page.locator('body').press('y');
  await expect(book).toBeHidden();

  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByTestId('save-name').fill('chronicle');
  await page.getByTestId('save-confirm').click();
  await expect(page.getByTestId('status')).toContainText('Saved to “chronicle”');
  await page.reload();
  await start(page);
  await page.getByRole('button', { name: 'Load' }).click();
  await page.getByTestId('load-chronicle').click();
  await expect(page.getByTestId('status')).toContainText('State hash matches');
  await page.getByTestId('chronicle-button').click();
  await expect(page.getByTestId('chronicle')).toBeVisible();
  // The same game gives the same Chronicle, word for word.
  expect((await page.getByTestId('chronicle').textContent()) ?? '').toBe(text);

  // Export opens a printable page in a new tab.
  const [tab] = await Promise.all([
    context.waitForEvent('page'),
    page.getByTestId('chronicle-export').click(),
  ]);
  await tab.waitForLoadState();
  await expect(tab.locator('h1')).toContainText('The Chronicle of');
  await expect(tab.locator('.chapter h2').first()).toHaveText(`The reign of ${ruler}`);
  expect(await tab.locator('.chapter img').count()).toBeGreaterThan(0);
  await tab.close();

  // "Save as web page" downloads the same page as a file.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByTestId('chronicle-download').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^chronicle_.*\.html$/);
  const html = readFileSync((await download.path())!, 'utf8');
  expect(html).toContain(`The reign of ${ruler}`);
  expect(html).toContain('@media print');
  expect(errors).toEqual([]);
});
