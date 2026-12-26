import { expect, test } from '@playwright/test';

/** Phase 18b: the Religion window, a gift, the faith map, and the pop-up setting, with the keyboard. */
test('the Religion window explains the faith, and actions and the faith map work', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('faction-france').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('France', { timeout: 30_000 });

  await page.getByTestId('religion-button').click();
  const win = page.getByTestId('religion');
  await expect(win).toBeVisible();
  // Who leads the faith, how things stand and why, and what can be done.
  await expect(win.getByTestId('faith-leader')).toContainText('Pope');
  await expect(win.getByTestId('faith-standing')).toContainText('Change each year');
  await expect(win.getByTestId('faith-sites')).toContainText('Jerusalem');
  await expect(win.getByTestId('faith-others')).toContainText('Caliph');
  expect(await win.locator('text=/religion\\.|faithCard\\./').count()).toBe(0);
  if (process.env['PHASE18_SHOTS'])
    await win.screenshot({ path: 'docs/mockups/phase18b/religion_window.png' });
  // A gift raises the standing at once and cannot be repeated for some years.
  const gift = win.getByTestId('faith-donate');
  await expect(gift).toBeEnabled();
  await gift.click();
  await expect(win).toContainText('a gift +10');
  await expect(gift).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(win).toHaveCount(0);
  // By its key.
  await page.keyboard.press('x');
  await expect(win).toBeVisible();
  // The map of faiths, with its key to the colours.
  await win.getByTestId('faith-map').click();
  await expect(win).toHaveCount(0);
  const legend = page.getByTestId('faith-legend');
  await expect(legend).toContainText('Latin Christianity');
  if (process.env['PHASE18_SHOTS'])
    await page.screenshot({ path: 'docs/mockups/phase18b/faith_map.png' });
  await page.keyboard.press('q');
  await expect(legend).toHaveCount(0);
  expect(errors).toEqual([]);
});

/** A faith without a single leader has its own mechanic and its own words. */
test('a realm without a religious leader sees its own institutions', async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto('/?notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('faction-chola').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Chola', { timeout: 30_000 });
  await page.getByTestId('religion-button').click();
  const win = page.getByTestId('religion');
  await expect(win.getByTestId('faith-leader')).toContainText('No single leader');
  await expect(win).toContainText('A great temple festival');
  await expect(win.getByTestId('faith-sites')).toContainText('★');
  if (process.env['PHASE18_SHOTS'])
    await win.screenshot({ path: 'docs/mockups/phase18b/religion_window_chola.png' });
});

/** Phase 18d: rulings on people of other faiths, rival leaders and the churches, by mouse. */
test('a ruler decides on other faiths and on who leads his own', async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('faction-cordoba').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('Córdoba', { timeout: 30_000 });
  await page.getByTestId('religion-button').click();
  const win = page.getByTestId('religion');
  // Two caliphs from the start, and Córdoba looks to its own.
  const claims = win.getByTestId('faith-claimants');
  await expect(claims).toContainText('Hishām II');
  await expect(claims.getByTestId('ruling-abbasid_caliphate-cordoba_caliph')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // People of another faith: protect them, and see it in force.
  const policies = win.getByTestId('faith-policies');
  const row = policies.locator('details').first();
  if ((await row.getAttribute('open')) === null) await row.locator('summary').click();
  const protect = row.getByRole('button', { name: 'Protect', exact: true });
  await expect(protect).toHaveAttribute('aria-pressed', 'false');
  await protect.click();
  await expect(protect).toHaveAttribute('aria-pressed', 'true');
  await expect(row).toContainText('protected by the crown');
  await expect(row.getByRole('button', { name: 'Tax separately' })).toBeDisabled();
  expect(await win.locator('text=/rulings\\.|rulingCard\\.|religion\\./').count()).toBe(0);
  if (process.env['PHASE18_SHOTS']) {
    await policies.scrollIntoViewIfNeeded();
    await win.screenshot({ path: 'docs/mockups/phase18d/religion_window_cordoba.png' });
  }
  expect(errors).toEqual([]);
});

/** Owner request (26 December 2026): once in the realm, and then no longer listed in other towns. */
test('once a great abbey is being built in one town, the others no longer list it', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?notitle=1&seed=5');
  await expect(page.getByTestId('date')).toContainText('1000 CE', { timeout: 30_000 });
  await page.getByTestId('faction-france').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('faction')).toContainText('France', { timeout: 30_000 });
  // It costs a little more than France starts with.
  for (const turn of ['Turn 1', 'Turn 2']) {
    await page.getByTestId('end-turn').click();
    await expect(page.getByTestId('turn')).toContainText(turn, { timeout: 60_000 });
    const later = page.getByTestId('story-later');
    await later.waitFor({ timeout: 3000 }).catch(() => {});
    if (await later.isVisible()) await later.click();
    await page.keyboard.press('Escape');
  }
  const town = async (id: string, name: string) => {
    await page.getByTestId(`outliner-settlement-${id}`).click();
    await expect(page.getByTestId('settlement-panel')).toContainText(name);
  };
  const abbey = page.getByTestId('build-foundation_latin_christianity');
  await town('reims', 'Reims');
  await expect(abbey).toBeVisible();
  await town('orleans', 'Orléans');
  await abbey.click();
  await expect(page.getByTestId('queued-build-0')).toBeVisible();
  await town('reims', 'Reims');
  await expect(page.getByTestId('build-farms').first()).toBeVisible();
  await expect(abbey).toHaveCount(0);
  // Called off in Orléans, it can be built in Reims again.
  await town('orleans', 'Orléans');
  await page.getByTestId('queued-build-0').click();
  await expect(abbey).toBeVisible();
  await town('reims', 'Reims');
  await expect(abbey).toBeVisible();
  expect(errors).toEqual([]);
});
