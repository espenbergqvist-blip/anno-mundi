import { expect, test, type Page } from '@playwright/test';

type Hooks = {
  centerOn(id: string): void;
  screenPositionOf(id: string): { x: number; y: number } | null;
  screenPositionOfArmy(id: string): { x: number; y: number } | null;
  screenPositionOfTile(col: number, row: number): { x: number; y: number };
  view: {
    getCamera(): { cx: number; ppt: number };
    centerOn(c: number, r: number, ppt?: number): void;
    flyTo(stops: object[], opts: object): void;
    flying(): boolean;
    debugMarches(): number;
    debugTowns?(): { waiting: number; standing: number };
    debugAgents(): { id: string; x: number; z: number; walking: boolean }[];
  };
};
const anno = (page: Page) =>
  page.evaluate(() => Boolean((window as unknown as { __anno?: Hooks }).__anno));

/** Starts the Mediterranean game as Byzantium on the 3D map; hands back the list errors go to. */
async function start(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto('/?scenario=regional_slice&notitle=1');
  await page.getByTestId('faction-byzantium').check();
  const seed = await page.getByTestId('seed').inputValue();
  await page.getByTestId('start-game').click();
  await expect(page.getByTestId('status')).toContainText(`seed ${seed})`, { timeout: 60_000 });
  await expect.poll(() => anno(page), { timeout: 60_000 }).toBe(true);
  // It is the 3D map: a WebGL 2 canvas with labels drawn over it.
  expect(
    await page.evaluate(() => !!document.querySelector('canvas[aria-label="World map"]')),
  ).toBe(true);
  return errors;
}

/**
 * Phase 10: what the map is for: select, order, political view, turns.
 * (Speed pass 5: two tests instead of one, which run side by side.)
 */
test('the 3D map: select a city, march its troops out, end a turn, an agent walks', async ({
  page,
}) => {
  test.setTimeout(600_000);
  const errors = await start(page);

  // Select Constantinople by clicking it on the map.
  const openTown = () =>
    expect(async () => {
      await page.evaluate(() => {
        const a = (window as unknown as { __anno: Hooks }).__anno;
        a.view.centerOn(830, 123, 40);
      });
      await page.waitForTimeout(600);
      const p = await page.evaluate(() =>
        (window as unknown as { __anno: Hooks }).__anno.screenPositionOf('constantinople'),
      );
      await page.mouse.click(p!.x, p!.y);
      await expect(page.getByTestId('settlement-panel')).toContainText('Constantinople', {
        timeout: 3000,
      });
    }).toPass({ timeout: 60_000 });
  await openTown();
  const panel = page.getByTestId('settlement-panel');
  await panel.getByTestId('recruit-agent-merchant').click(); // (sent on its way next turn)

  // Troops of the garrison, sent to the houses at the edge of their own town: they join the army
  // that stands there. (Those houses stand on the next square.)
  const army = page.getByTestId('army-panel');
  await panel.getByTestId('garrison-0').click();
  const [middle, next] = await page.evaluate(() => {
    const a = (window as unknown as { __anno: Hooks }).__anno;
    return [a.screenPositionOf('constantinople')!, a.screenPositionOfTile(834, 123)] as const;
  });
  await page.mouse.click(middle.x + 0.72 * (next.x - middle.x), next.y, { button: 'right' });
  await expect(page.getByTestId('status')).toContainText('have joined the army in Constantinople');
  await expect(army).toContainText('100%');
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);

  // Sent west with a right-click they march straight out, without a button.
  await openTown();
  await panel.getByTestId('garrison-0').click();
  const west = await page.evaluate(() =>
    (window as unknown as { __anno: Hooks }).__anno.screenPositionOfTile(822, 120),
  );
  await page.mouse.click(west.x, west.y, { button: 'right' });
  // Phase 14b: it walks its route rather than jumping.
  await expect
    .poll(
      () =>
        page.evaluate(() => (window as unknown as { __anno: Hooks }).__anno.view.debugMarches()),
      { intervals: [50], timeout: 5_000 },
    )
    .toBeGreaterThan(0);
  await expect(army).toBeVisible({ timeout: 30_000 });
  await expect(army).not.toContainText('100%');

  // End a turn on the 3D map (the army is let go first: its panel would hide the turn's report).
  await page.keyboard.press('Escape');
  await expect(army).toHaveCount(0);
  const turn = await page.getByTestId('turn').textContent();
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('turn')).not.toHaveText(turn ?? '', { timeout: 60_000 });

  // Owner request (27 December 2026): an agent walks to where it is sent instead of jumping.
  // (The report lies over the list of agents until it is closed.)
  await expect(page.getByTestId('turn-summary')).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('turn-summary')).toHaveCount(0);
  const agents = () =>
    page.evaluate(() => (window as unknown as { __anno: Hooks }).__anno.view.debugAgents());
  await page.getByRole('button', { name: /Merchant · Constantinople/ }).click();
  await expect(page.getByTestId('agent-panel')).toContainText('Merchant');
  // (Every realm's agents finish training together: its number is not known beforehand.)
  const merchant = await page.getByTestId('agent-panel').getAttribute('data-agent');
  const before = (await agents()).find((x) => x.id === merchant)!;
  expect(before.walking).toBe(false);
  // (In some games an event card opens after the turn, over the place to click: it is put off.)
  const later = page.getByRole('button', { name: 'Decide later' });
  await expect(async () => {
    if (await later.isVisible()) await later.click();
    await page.evaluate(() =>
      (window as unknown as { __anno: Hooks }).__anno.view.centerOn(826, 122, 40),
    );
    await page.waitForTimeout(400);
    const goal = await page.evaluate(() =>
      (window as unknown as { __anno: Hooks }).__anno.screenPositionOfTile(823, 120),
    );
    await page.mouse.click(goal.x, goal.y, { button: 'right' });
    await expect
      .poll(async () => (await agents()).find((x) => x.id === merchant)!.walking, {
        intervals: [50],
        timeout: 8_000,
      })
      .toBe(true);
  }).toPass({ timeout: 60_000 });
  await expect
    .poll(async () => (await agents()).find((x) => x.id === merchant)!.walking, {
      timeout: 20_000,
    })
    .toBe(false);
  const after = (await agents()).find((x) => x.id === merchant)!;
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});

test('the 3D map: political view, trade routes, cinematics, graphics levels', async ({ page }) => {
  test.setTimeout(600_000);
  const errors = await start(page);

  // A key that is let go while another window is in front does not leave the map running.
  const cx = () =>
    page.evaluate(() => (window as unknown as { __anno: Hooks }).__anno.view.getCamera().cx);
  const before = await cx();
  await page.keyboard.down('d');
  await expect.poll(cx).toBeGreaterThan(before);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(500);
  const stopped = await cx();
  await page.waitForTimeout(700);
  expect(await cx()).toBe(stopped);
  await page.keyboard.up('d');

  // The political view and back.
  await page.evaluate(() =>
    (window as unknown as { __anno: Hooks }).__anno.view.centerOn(830, 123, 40),
  );
  await page.keyboard.press('p');
  await expect(page.getByTestId('map-menu')).toHaveAttribute('data-mode', 'political');
  await page.keyboard.press('p');

  // Town names sit on a plate in the owner's colour (Phase 10c).
  const plate = await page.evaluate(() => {
    const el = [...document.querySelectorAll('span')].find(
      (e) => e.textContent === 'Constantinople' && e.style.background !== '',
    );
    return el ? el.style.background : '';
  });
  expect(plate).not.toBe('');

  // Trade routes (Phase 10b): the R key and the Map button's list switch them on and off.
  await page.getByTestId('map-menu').click();
  const trade = page.getByTestId('trade-button');
  await expect(trade).toHaveAttribute('aria-checked', 'false');
  await page.keyboard.press('r');
  await expect(trade).toHaveAttribute('aria-checked', 'true');
  const routes = () =>
    page.evaluate(() =>
      (
        window as unknown as { __anno: { view: { debugTrade(): number } } }
      ).__anno.view.debugTrade(),
    );
  // (A busy machine draws one picture in 2.5 s, and the routes come from the worker between two.)
  await expect.poll(routes, { timeout: 60_000 }).toBeGreaterThan(0);
  await trade.click();
  await expect(trade).toHaveAttribute('aria-checked', 'false');
  await expect.poll(routes).toBe(0);
  await page.keyboard.press('Escape');
  await expect(trade).toHaveCount(0);

  // Event cinematics (Phase 14b): a comet in 1066 and a world event, skipped by Escape and by a click.
  type Cine = { __anno: { cinematic(e: unknown[], a?: number, b?: number, ms?: number): void } };
  await page.evaluate(() => (window as unknown as Cine).__anno.cinematic([], 1065, 1066, 60_000));
  await expect(page.getByTestId('cinematic')).toBeVisible();
  await expect(page.getByTestId('cinematic')).toContainText('In the sky');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('cinematic')).toHaveCount(0);
  await page.evaluate(() =>
    (window as unknown as Cine).__anno.cinematic(
      [{ type: 'WorldEvent', event: 'schism_1054', faction: null, settlement: null }],
      undefined,
      undefined,
      60_000,
    ),
  );
  await expect(page.getByTestId('cinematic')).toBeVisible();
  // (For its first moment it hears no clicks, on purpose: App.tsx, CINE_DEAF_MS.)
  await page.waitForTimeout(600);
  await page.getByTestId('cinematic').click();
  await expect(page.getByTestId('cinematic')).toHaveCount(0);
  // The Settings switch is there and on by default.
  await page.getByTestId('settings-button').click();
  await expect(page.getByTestId('set-cinematics')).toBeChecked();
  await page.getByTestId('settings-done').click();

  // Graphics levels (graphics pass): low, then back to automatic, without errors.
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-graphics').selectOption('low');
  await page.getByTestId('settings-done').click();
  await page.waitForTimeout(800);
  await page.getByTestId('settings-button').click();
  await page.getByTestId('set-graphics').selectOption('auto');
  await page.getByTestId('settings-done').click();
  await page.waitForTimeout(800);

  expect(errors).toEqual([]);
});

test.describe('in a tab that plays on while a new version takes the place of its own', () => {
  test.use({ viewport: { width: 1280, height: 720 } });

  /**
   * Speed pass 5: the next map had no towns, and the last one kept its memory for good. A next map
   * comes when the browser has taken the graphics chip away and the player asks to try again.
   */
  test('the 3D map comes back with its towns, and nothing is left of the one before', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    // Every place on the graphics chip that the page is given, as long as it is held.
    type Places = { places: WeakRef<WebGL2RenderingContext>[] };
    await page.addInitScript(() => {
      // (There the worker that stores the game has let go of this version's files; here there is none.)
      delete (Navigator.prototype as { serviceWorker?: unknown }).serviceWorker;
      const w = window as unknown as Places;
      w.places = [];
      const get = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, 'getContext')!
        .value as (this: HTMLCanvasElement, ...a: unknown[]) => unknown;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
        const had = w.places.length && w.places.some((p) => p.deref()?.canvas === this);
        const c = get.apply(this, a);
        if (c && a[0] === 'webgl2' && !had) w.places.push(new WeakRef(c as WebGL2RenderingContext));
        return c;
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    const errors = await start(page);
    /** The towns round Constantinople. */
    const towns = () =>
      page.evaluate(() => {
        const { view } = (window as unknown as { __anno: Hooks }).__anno;
        view.centerOn(830, 123, 40);
        const n = view.debugTowns?.() ?? { waiting: -1, standing: 0 };
        return { waiting: n.waiting, some: n.standing > 0 };
      });
    const all = { waiting: 0, some: true };
    await expect.poll(towns, { timeout: 120_000 }).toEqual(all);
    const cdp = await page.context().newCDPSession(page);
    /** What the page holds in memory (MB). */
    const held = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      const h = await cdp.send('Runtime.getHeapUsage');
      return (h.usedSize + h.backingStorageSize) / 1e6;
    };
    const before = await held();
    await page.route('**/assets/townWorker-*', (r) => r.fulfill({ status: 404 }));
    await page.evaluate(() => {
      const map = document.querySelector<HTMLCanvasElement>('canvas[aria-label="World map"]')!;
      map.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext();
    });
    await expect(page.getByTestId('map-trouble')).toHaveAttribute('data-kind', 'lost', {
      timeout: 60_000,
    });
    await page.getByTestId('map-trouble-try').click();
    await expect(page.getByTestId('map-trouble')).toHaveCount(0, { timeout: 120_000 });
    await expect.poll(towns, { timeout: 120_000 }).toEqual(all);
    const places = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return await page.evaluate(() =>
        (window as unknown as Places).places
          .map((p) => p.deref())
          .filter((c) => c && !c.isContextLost())
          .map((c) => (c!.canvas as HTMLCanvasElement).isConnected),
      );
    };
    await expect.poll(places, { timeout: 30_000 }).toEqual([true]);
    // (A map that is kept for good is some 200 MB more.)
    await expect.poll(held, { timeout: 30_000 }).toBeLessThan(before + 80);
    expect(errors).toEqual([]);
  });
});

/** Speed pass 5: the camera when a game opens from the title. */
test('the 3D map: a game opens at its capital, near and at rest, whatever flight was on', async ({
  page,
}) => {
  test.setTimeout(400_000);
  await page.goto('/?scenario=regional_slice');
  await expect.poll(() => anno(page), { timeout: 60_000 }).toBe(true);
  const camera = () =>
    page.evaluate(() => {
      const { view } = (window as unknown as { __anno: Hooks }).__anno;
      return { ppt: Math.round(view.getCamera().ppt * 10) / 10, flying: view.flying() };
    });
  expect((await camera()).flying).toBe(true);
  await page.getByTestId('title-new').click();
  await page.getByTestId('chooser-tour').uncheck();
  // The game is begun while the camera is still on its way to the realm just chosen, high up.
  await page.evaluate(() => {
    const go = () => {
      const begin = document.querySelector<HTMLButtonElement>('[data-testid="chooser-start"]');
      if (begin && !begin.disabled) begin.click();
      else requestAnimationFrame(go);
    };
    document.querySelector<HTMLButtonElement>('[data-testid="realm-cordoba"]')!.click();
    go();
  });
  await expect(page.getByTestId('faction')).toContainText('Córdoba', { timeout: 60_000 });
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  expect(await camera()).toEqual({ ppt: 8, flying: false });

  // A save loaded from the title ends the title's flight, even one that begins in that very moment
  // (as it once could, when the map was ready just as the save came).
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.locator('#slot-name').fill('Kept');
  await page.getByTestId('save-confirm').click();
  await expect(page.getByTestId('status')).toContainText('Saved');
  await page.goto('/?scenario=regional_slice');
  await expect.poll(() => anno(page), { timeout: 60_000 }).toBe(true);
  await page.evaluate(() => {
    const { view } = (window as unknown as { __anno: Hooks }).__anno;
    const centerOn = view.centerOn;
    view.centerOn = (...at) => {
      centerOn(...at);
      view.centerOn = centerOn;
      const round = [
        { col: 100, row: 100, ppt: 7 },
        { col: 900, row: 120, ppt: 7 },
      ];
      view.flyTo(round, { sec: 16, loop: true, locked: true });
    };
  });
  await page.getByTestId('title-load').click();
  await page.getByTestId('load-Kept').click();
  await expect(page.getByTestId('faction')).toContainText('Córdoba', { timeout: 60_000 });
  await expect(page.getByTestId('loading')).toHaveCount(0, { timeout: 60_000 });
  await expect.poll(camera).toEqual({ ppt: 10, flying: false });
});
