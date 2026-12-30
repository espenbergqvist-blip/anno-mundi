import { expect, test, type Page } from '@playwright/test';

/**
 * Phase 12b (accessibility): every control a screen reader can reach has a name. Reads the
 * browser's own accessibility tree (Chrome DevTools Protocol, no extra packages) on the main
 * screens and lists every button, link, field, list, tab, dialog and image without a name.
 */
const NAMED_ROLES = new Set([
  'button',
  'link',
  'textbox',
  'searchbox',
  'combobox',
  'listbox',
  'checkbox',
  'radio',
  'slider',
  'spinbutton',
  'switch',
  'tab',
  'menuitem',
  'dialog',
  'alertdialog',
  'image',
  'img',
]);

interface AXNode {
  nodeId: string;
  ignored: boolean;
  role?: { value: string };
  name?: { value: string };
  backendDOMNodeId?: number;
}

async function unnamed(page: Page, screen: string): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('Accessibility.enable');
  const { nodes } = (await cdp.send('Accessibility.getFullAXTree')) as { nodes: AXNode[] };
  const out: string[] = [];
  let checked = 0;
  for (const n of nodes) {
    const role = n.role?.value ?? '';
    if (n.ignored || !NAMED_ROLES.has(role)) continue;
    checked++;
    if ((n.name?.value ?? '').trim() !== '') continue;
    let html = '';
    if (n.backendDOMNodeId !== undefined) {
      const r = (await cdp.send('DOM.getOuterHTML', { backendNodeId: n.backendDOMNodeId })) as {
        outerHTML: string;
      };
      html = r.outerHTML.replace(/\s+/g, ' ').slice(0, 160);
    }
    out.push(`${screen}: ${role} ${html}`);
  }
  await cdp.detach();
  // The tree was read: every screen has a few controls.
  if (checked < 3) out.push(`${screen}: only ${checked} controls found`);
  return out;
}

/** Names of the dialogs open now (role=dialog), so each window is known to be announced. */
async function dialogNames(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[role="dialog"], dialog[open]')].map(
      (d) =>
        d.getAttribute('aria-label') ??
        (d.getAttribute('aria-labelledby')
          ? (document.getElementById(d.getAttribute('aria-labelledby')!)?.textContent ?? '')
          : ''),
    ),
  );
}

test('every control on the main screens has an accessible name', async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const failures: string[] = [];

  // Title screen and the realm chooser.
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  failures.push(...(await unnamed(page, 'title')));
  await page.getByTestId('title-new').click();
  await expect(page.getByTestId('realm-chooser')).toBeVisible();
  await page.getByTestId('realm-byzantium').click();
  await expect(page.getByTestId('realm-card')).toBeVisible();
  failures.push(...(await unnamed(page, 'realm chooser')));

  // The game: top bar, map and overlays.
  await page.goto('/?scenario=regional_slice&notitle=1');
  await expect(page.getByTestId('start-game')).toBeVisible({ timeout: 60_000 });
  failures.push(...(await unnamed(page, 'new game window')));
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 30_000 });
  failures.push(...(await unnamed(page, 'game')));

  // The town window.
  await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
  await page.evaluate(() =>
    (window as unknown as { __anno: { centerOn(id: string): void } }).__anno.centerOn(
      'constantinople',
    ),
  );
  await page.waitForTimeout(400);
  const cp = await page.evaluate(() =>
    (
      window as unknown as { __anno: { screenPositionOf(id: string): { x: number; y: number } } }
    ).__anno.screenPositionOf('constantinople'),
  );
  await page.mouse.click(cp.x, cp.y);
  await expect(page.getByTestId('settlement-panel')).toBeVisible();
  failures.push(...(await unnamed(page, 'town window')));
  await page.keyboard.press('Escape');

  // The main windows, from the top bar.
  for (const [button, window] of [
    ['family-button', 'family-tree'],
    ['diplomacy-button', 'diplomacy'],
    ['tech-button', 'tech'],
    ['ledger-button', 'ledger'],
    ['encyclopedia-button', 'encyclopedia'],
    ['settings-button', 'settings'],
  ] as const) {
    await page.getByTestId(button).click();
    await expect(page.getByTestId(window)).toBeVisible();
    failures.push(...(await unnamed(page, window)));
    const names = await dialogNames(page);
    if (!names.length) failures.push(`${window}: not inside a dialog`);
    for (const n of names) if (!n.trim()) failures.push(`${window}: a dialog without a name`);
    if (window === 'settings') await page.getByTestId('settings-done').click();
    else await page.getByRole('button', { name: 'Close', exact: true }).last().click();
    await expect(page.getByTestId(window)).toHaveCount(0);
  }

  expect(failures).toEqual([]);
  expect(errors).toEqual([]);
});

test('messages and the turn summary are announced politely', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('end-turn')).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId('status')).toHaveAttribute('aria-live', 'polite');
  await page.getByTestId('end-turn').click();
  const summary = page.getByTestId('turn-summary');
  await expect(summary).toBeVisible({ timeout: 60_000 });
  await expect(summary).toHaveAttribute('aria-live', 'polite');
});
