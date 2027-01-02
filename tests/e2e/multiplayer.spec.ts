import { expect, test, type Browser, type Page } from '@playwright/test';
import { mapScript, mapShows } from './light.ts';

/**
 * Multiplayer (19 December 2026): three browsers play one online game through the stand-in relay
 * (started by the Playwright config on port 8788), and two players share one computer.
 */
// Speed pass 5: smaller windows; three maps are drawn at once, without a graphics chip.
test.use({ viewport: { width: 1280, height: 800 } });

const RELAY = `ws://localhost:${process.env['E2E_RELAY_PORT'] ?? 8788}`;
const BASE = `/?scenario=regional_slice&relay=${encodeURIComponent(RELAY)}`;

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  return errors;
}

/** Speed pass 5: a page's lines to the relay: what came in on them, and a network that fails. */
interface Net {
  cut: boolean;
  got: string[];
  lines: WebSocket[];
}
/** The kinds of messages that have come in since the last `forget`. */
const came = (page: Page) =>
  page.evaluate(() => (window as unknown as { __net: Net }).__net.got.join(' '));
const forget = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __net: Net }).__net.got.length = 0;
  });
/** The network is gone: every line closes, and no other can be opened. */
const cut = (page: Page) =>
  page.evaluate(() => {
    const net = (window as unknown as { __net: Net }).__net;
    net.cut = true;
    for (const ws of net.lines) ws.close();
  });
/** The network is back, and the browser says so. */
const mend = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __net: Net }).__net.cut = false;
    window.dispatchEvent(new Event('online'));
  });

async function newPage(browser: Browser): Promise<Page> {
  // (Two or three pages at once on one machine: small, and the title's camera stands still.)
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  await ctx.addInitScript(() => {
    const net: Net = { cut: false, got: [], lines: [] };
    const Native = window.WebSocket;
    class Watched extends Native {
      constructor(url: string | URL) {
        if (net.cut) throw new Error('no network');
        super(url);
        net.lines.push(this);
        this.addEventListener('message', (m) => {
          const e = JSON.parse(String(m.data)) as { t: string; data?: { k: string } };
          net.got.push(e.t === 'data' ? e.data!.k : e.t);
        });
      }
    }
    Object.assign(window, { WebSocket: Watched, __net: net });
  });
  return ctx.newPage();
}

/** The test hooks come with the map, which a busy machine may still be building. */
const mapThere = (page: Page) =>
  page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));

const sharedHash = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { __anno: { sharedHash(): Promise<string> } }).__anno.sharedHash(),
  );

test('three players host, join and play an online game in step', async ({ browser }) => {
  test.setTimeout(600_000);
  const host = await newPage(browser);
  const errors = collectErrors(host);
  await host.goto(BASE);
  await expect(host.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await host.getByTestId('title-multiplayer').click();
  await host.getByTestId('mp-host').click();
  await host.getByTestId('mp-host-name').fill('Ada');
  await host.getByTestId('mp-host-go').click();
  const code = (await host.getByTestId('mp-invite-code').textContent({ timeout: 30_000 }))!.trim();
  expect(code).toMatch(/^[A-Z2-9]{6}$/);

  // Two friends follow the invite link.
  const guests: Page[] = [];
  for (const name of ['Bea', 'Cid']) {
    const g = await newPage(browser);
    errors.push(...collectErrors(g));
    await g.goto(`${BASE}&join=${code}`);
    // A page still loading the map (three browsers at once on a test machine) can take a while.
    await expect(g.getByTestId('mp-code')).toHaveValue(code, { timeout: 180_000 });
    await g.getByTestId('mp-name').fill(name);
    await g.getByTestId('mp-join-go').click();
    await expect(g.getByTestId('mp-lobby')).toBeVisible({ timeout: 30_000 });
    await mapShows(g);
    guests.push(g);
  }
  const [bea, cid] = guests as [Page, Page];
  await expect(host.getByTestId('mp-seats')).toContainText('Cid', { timeout: 30_000 });

  // The host sets a time limit; the guests see it but cannot change it.
  await host.getByTestId('chooser-turn-limit').selectOption('120');
  await expect(bea.getByTestId('chooser-turn-limit')).toHaveValue('120');
  await expect(bea.getByTestId('chooser-turn-limit')).toBeDisabled();
  await expect(bea.getByTestId('chooser-start')).toHaveCount(0);

  // Each realm has one player: the host's realm is greyed out for the others.
  await host.getByTestId('realm-byzantium').click();
  await expect(bea.getByTestId('realm-byzantium')).toBeDisabled();
  await bea.getByTestId('realm-fatimids').click();
  await expect(cid.getByTestId('realm-fatimids')).toBeDisabled();
  await cid.getByTestId('realm-bulgaria').click();
  await expect(host.getByTestId('mp-seats')).toContainText('Bulgaria');
  const begin = host.getByTestId('chooser-start');
  await expect(begin).toBeEnabled();
  await begin.click();

  // Everyone is in the game, each in their own realm, with the players bar and the clock.
  const all = [host, bea, cid];
  const realms = ['Byzantine', 'Fatimid', 'Bulgaria'];
  for (const [i, p] of all.entries()) {
    await expect(p.getByTestId('faction')).toContainText(realms[i]!, { timeout: 60_000 });
    await expect(p.getByTestId('mp-bar')).toBeVisible();
    await expect(p.getByTestId('mp-clock')).toBeVisible();
    await mapThere(p);
  }
  await expect(host.getByTestId('mp-player-1')).toHaveAttribute('data-state', 'playing');

  // A player cannot give orders for another player's realm.
  const steal = await bea.evaluate(() =>
    (window as unknown as { __anno: { send(c: unknown): Promise<unknown> } }).__anno.send({
      type: 'SetPolicy',
      factionId: 'byzantium',
      settlementId: null,
      policy: 'grow',
    }),
  );
  expect(steal).toBe(null);

  // Bea ends her turn: the host sees it; the turn waits for the others.
  await bea.getByTestId('end-turn').click();
  await expect(host.getByTestId('mp-player-1')).toHaveAttribute('data-state', 'done');
  await expect(bea.getByTestId('mp-waiting-others')).toBeVisible();
  await expect(host.getByTestId('turn')).toContainText('Turn 0');
  // Owner requests (22 December 2026): having ended her turn, Bea may still give orders; her offer
  // to share maps reaches the host at once, as a card and in an open Diplomacy window.
  await host.getByTestId('diplomacy-button').click();
  await expect(host.getByTestId('diplomacy')).toBeVisible();
  const offered = await bea.evaluate(() =>
    (window as unknown as { __anno: { send(c: unknown): Promise<unknown> } }).__anno.send({
      type: 'ProposeDeal',
      factionId: 'fatimids',
      target: 'byzantium',
      items: [{ kind: 'mapInfo' }],
    }),
  );
  expect(offered).not.toBe(null);
  await expect(host.getByTestId('offers')).toContainText('Fatimid', { timeout: 30_000 });
  await host.keyboard.press('Escape');
  await expect(host.getByTestId('offer-alerts')).toBeVisible();
  await expect(host.getByTestId('offer-alerts')).toContainText('Fatimid');
  await host.getByTestId('offer-later').click();
  await expect(host.getByTestId('offer-alerts')).toHaveCount(0);
  await host.getByTestId('end-turn').click();
  await cid.getByTestId('end-turn').click();
  for (const p of all)
    await expect(p.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });

  // The three games are the same.
  await expect.poll(async () => new Set(await Promise.all(all.map(sharedHash))).size).toBe(1);
  const sound = () => errors.filter((e) => !/favicon|ResizeObserver/.test(e));
  expect(sound()).toEqual([]);

  // Speed pass 5: Cid's network fails while Bea gives an order. Once it is back he has at once
  // what he missed, and is not sent the whole game.
  const inStep = () =>
    expect.poll(async () => new Set(await Promise.all(all.map(sharedHash))).size).toBe(1);
  await forget(cid);
  await cut(cid);
  await expect(host.getByTestId('mp-player-2')).toHaveAttribute('data-state', 'away');
  // (He is told, for as long as it lasts.)
  await expect(cid.getByTestId('mp-bar')).toContainText('Connection lost. Reconnecting…');
  const missed = await bea.evaluate(() =>
    (window as unknown as { __anno: { send(c: unknown): Promise<unknown> } }).__anno.send({
      type: 'SetPolicy',
      factionId: 'fatimids',
      settlementId: null,
      policy: 'grow',
    }),
  );
  expect(missed).not.toBe(null);
  await mend(cid);
  await expect.poll(() => came(cid)).toMatch(/seq.* fit/);
  await expect(host.getByTestId('mp-player-2')).toHaveAttribute('data-state', 'playing');
  await inStep();
  expect(await came(cid)).not.toContain('snap');
  await expect(cid.getByTestId('mp-bar-problem')).toHaveCount(0);
  // The same for the host: the others wait, and then only say where they stand.
  for (const p of [bea, cid]) await forget(p);
  await cut(host);
  for (const p of [bea, cid]) await expect.poll(() => came(p)).toContain('hostLeft');
  // Having ended the turn, the host reads that the line is lost, not that the others are awaited.
  await host.getByTestId('end-turn').click();
  await expect(host.getByTestId('mp-player-0')).toHaveAttribute('data-state', 'done');
  await expect(host.getByTestId('mp-bar')).toContainText('Connection lost. Reconnecting…');
  await expect(host.getByTestId('mp-waiting-others')).toHaveCount(0);
  await mend(host);
  for (const p of [bea, cid]) await expect.poll(() => came(p)).toMatch(/hostBack.* fit/);
  await expect(host.getByTestId('mp-waiting-others')).toBeVisible();
  for (const p of all) await expect(p.getByTestId('mp-bar-problem')).toHaveCount(0);
  await inStep();
  for (const p of [bea, cid]) expect(await came(p)).not.toContain('snap');
  expect(sound()).toEqual([]);

  // Owner request (24 December 2026): the host closes the game; after a short wait Bea (first in
  // seat order) takes over, and Bea and Cid play on while the computer leads the host's realm.
  await host.context().close();
  // (The message "you are now the host" can be replaced at once by "Cid is back", so the test
  // checks what lasts: the old host shown away on both, and the turn worked out without them.)
  for (const p of [bea, cid])
    await expect(p.getByTestId('mp-player-0')).toHaveAttribute('data-state', 'away', {
      timeout: 60_000,
    });
  await expect(bea.getByTestId('status')).not.toContainText('If they are not back', {
    timeout: 60_000,
  });
  await bea.getByTestId('end-turn').click();
  await cid.getByTestId('end-turn').click();
  for (const p of [bea, cid])
    await expect(p.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });
  await expect
    .poll(async () => new Set(await Promise.all([bea, cid].map(sharedHash))).size)
    .toBe(1);
  await Promise.all([bea, cid].map((p) => p.context().close()));
});

test('two players on one computer: realms greyed, a turn clock', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?scenario=regional_slice');
  await expect(page.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  // A double-click on Multiplayer opens its menu, not the choice that appears under the mouse.
  await page.getByTestId('title-multiplayer').dblclick();
  await expect(page.getByTestId('mp-menu')).toBeVisible();
  await expect(page.getByTestId('mp-join-form')).toHaveCount(0);
  await page.getByTestId('mp-local').click();
  await page.getByTestId('realm-venice').click();
  await expect(page.getByTestId('realm-venice')).toBeDisabled();
  await page.getByTestId('realm-cordoba').click();
  await page.getByTestId('chooser-turn-limit').selectOption('120');
  await page.getByTestId('chooser-start').click();
  await expect(page.getByTestId('faction')).toContainText('Venice', { timeout: 60_000 });
  await expect(page.getByTestId('mp-clock')).toContainText(/^⏳ (2:00|1:5\d)$/);
  await page.getByTestId('end-turn').click();
  await expect(page.getByTestId('handover')).toBeVisible();
  await page.getByTestId('handover-ready').click();
  await expect(page.getByTestId('faction')).toContainText('Córdoba');
  await expect(page.getByTestId('mp-clock')).toBeVisible();

  // Owner request (23 December 2026): players can send each other coin, however far apart.
  const coin = async () => Number(await page.getByTestId('treasury').getAttribute('data-value'));
  await page.getByTestId('diplomacy-button').click();
  await page.getByTestId('realm-venice').click();
  const deal = page.getByTestId('deal-builder');
  await deal.getByRole('spinbutton').fill('300');
  await deal.getByRole('button', { name: 'Add' }).first().click();
  await expect(page.getByTestId('deal-items')).toContainText('You pay 300 coin now');
  await expect(page.getByTestId('deal-blocked')).toHaveCount(0);
  await page.getByTestId('deal-propose').click();
  await expect(page.getByTestId('offers')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await page.getByTestId('end-turn').click();
  await page.getByTestId('handover-ready').click();
  await expect(page.getByTestId('faction')).toContainText('Venice');
  const venice = await coin();
  await page.locator('[data-testid^=offer-accept-]').first().click();
  await expect.poll(coin).toBe(venice + 300);
});

/** Speed pass 5: the lobby can be used before the map is built. */
test('a guest whose map is not there when the host begins waits behind the loading picture', async ({
  browser,
}) => {
  test.setTimeout(420_000);
  const host = await newPage(browser);
  const guest = await newPage(browser);
  const errors = [...collectErrors(host), ...collectErrors(guest)];
  await host.goto(BASE);
  await host.getByTestId('title-multiplayer').click({ timeout: 60_000 });
  await host.getByTestId('mp-host').click();
  await host.getByTestId('mp-host-name').fill('Ada');
  await host.getByTestId('mp-host-go').click();
  const code = (await host.getByTestId('mp-invite-code').textContent({ timeout: 30_000 }))!.trim();
  let bringMap = () => {};
  const gate = new Promise<void>((go) => (bringMap = go));
  await guest.route(mapScript(), async (route) => {
    await gate;
    await route.continue();
  });
  await guest.goto(`${BASE}&join=${code}`);
  await guest.getByTestId('mp-name').fill('Bea', { timeout: 60_000 });
  await guest.getByTestId('mp-join-go').click();
  await expect(guest.getByTestId('mp-lobby')).toBeVisible({ timeout: 30_000 });
  await host.getByTestId('realm-byzantium').click();
  await expect(guest.getByTestId('realm-byzantium')).toBeDisabled();
  await guest.getByTestId('realm-fatimids').click();
  await expect(host.getByTestId('chooser-start')).toBeEnabled();
  const begun = Date.now();
  await host.getByTestId('chooser-start').click();
  const loading = guest.getByTestId('loading');
  await expect(guest.getByTestId('faction')).toContainText('Fatimid', { timeout: 60_000 });
  await expect(guest.locator('.mapHost canvas')).toHaveCount(0);
  await guest.waitForTimeout(700);
  await expect(loading).toBeVisible();
  bringMap();
  await expect(loading).toHaveCount(0, { timeout: 90_000 });
  // The picture makes way for the map, which then shows at once. But no picture stays longer than 45
  // seconds (LOADING_MOST_MS in App.tsx), and GitHub's slowest machines need more than that for two
  // maps: there the map comes after the picture has gone, and only has to come. (2 January 2027: the
  // published version failed here in 7 of 9 runs on such machines, for that reason alone.)
  const inTime = Date.now() - begun < 45_000;
  await mapShows(guest);
  if (inTime) await expect(guest.locator('.mapHost')).toHaveAttribute('data-map', 'now');
  // Both are in the same game.
  await mapThere(host);
  await expect.poll(async () => (await sharedHash(guest)) === (await sharedHash(host))).toBe(true);
  await expect(host.getByTestId('loading')).toHaveCount(0);
  await guest.getByTestId('end-turn').click();
  await host.getByTestId('end-turn').click();
  for (const p of [host, guest])
    await expect(p.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  expect(errors).toEqual([]);
});

/** Phase 18d: a holy war online. One player calls it, one marches, one declines; all games agree. */
test('three players answer one holy war, each for their own realm', async ({ browser }) => {
  test.setTimeout(420_000);
  const send = (page: Page, cmd: unknown) =>
    page.evaluate(
      (c) =>
        (window as unknown as { __anno: { send(x: unknown): Promise<unknown> } }).__anno.send(c),
      cmd,
    );
  const host = await newPage(browser);
  const errors = collectErrors(host);
  // Whether the Patriarch agrees is a matter of chance: this start is one where he does.
  await host.goto(`${BASE}&seed=8`);
  await expect(host.getByTestId('title-screen')).toBeVisible({ timeout: 30_000 });
  await host.getByTestId('title-multiplayer').click();
  await host.getByTestId('mp-host').click();
  await host.getByTestId('mp-host-name').fill('Ada');
  await host.getByTestId('mp-host-go').click();
  const code = (await host.getByTestId('mp-invite-code').textContent({ timeout: 30_000 }))!.trim();
  const guests: Page[] = [];
  for (const name of ['Bea', 'Cid']) {
    const g = await newPage(browser);
    errors.push(...collectErrors(g));
    await g.goto(`${BASE}&join=${code}`);
    await expect(g.getByTestId('mp-code')).toHaveValue(code, { timeout: 90_000 });
    await g.getByTestId('mp-name').fill(name);
    await g.getByTestId('mp-join-go').click();
    await expect(g.getByTestId('mp-lobby')).toBeVisible({ timeout: 30_000 });
    await mapShows(g);
    guests.push(g);
  }
  const [bea, cid] = guests as [Page, Page];
  await host.getByTestId('realm-byzantium').click();
  await bea.getByTestId('realm-rus').click();
  await cid.getByTestId('realm-bulgaria').click();
  await expect(host.getByTestId('mp-seats')).toContainText('Bulgaria');
  await host.getByTestId('chooser-start').click();
  const all = [host, bea, cid];
  for (const p of all) await expect(p.getByTestId('mp-bar')).toBeVisible({ timeout: 60_000 });
  await expect(cid.getByTestId('faction')).toContainText('Bulgaria', { timeout: 60_000 });
  for (const p of all) await mapThere(p);

  await send(host, {
    type: 'FaithRuling',
    factionId: 'byzantium',
    ruling: 'petition',
    target: 'hims',
  });
  // Both others are asked, each for their own realm; the caller is not.
  for (const p of [bea, cid])
    await expect(p.getByTestId('story')).toContainText('A call for', { timeout: 30_000 });
  await expect(host.getByTestId('story')).toHaveCount(0);
  // Nobody answers for someone else.
  expect(
    await send(bea, {
      type: 'FaithRuling',
      factionId: 'bulgaria',
      ruling: 'answerCall',
      target: 'sw_1',
      choice: 'refuse',
    }),
  ).toBe(null);
  await bea.getByTestId('story-choice-join').click();
  await cid.getByTestId('story-choice-refuse').click();
  for (const p of [bea, cid]) await expect(p.getByTestId('story')).toHaveCount(0);
  // Everyone sees who marches and who declined.
  await host.getByTestId('religion-button').click();
  const wars = host.getByTestId('faith-wars');
  await expect(wars).toContainText(/Marching:.*Rus/, { timeout: 30_000 });
  await expect(wars).toContainText(/Declined:.*Bulgaria/);
  if (process.env['PHASE18_SHOTS'])
    await host
      .getByTestId('religion')
      .screenshot({ path: 'docs/mockups/phase18d/holy_war_online.png' });
  await host.keyboard.press('Escape');
  for (const p of all) await p.getByTestId('end-turn').click();
  for (const p of all)
    await expect(p.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  await expect.poll(async () => new Set(await Promise.all(all.map(sharedHash))).size).toBe(1);
  expect(errors.filter((e) => !/favicon|ResizeObserver/.test(e))).toEqual([]);
  await Promise.all(all.map((p) => p.context().close()));
});

/**
 * Speed pass 5: a player opens a game of their own in the middle of an online game. The online game
 * used to go on underneath and play it: its turns ended in the player's own campaign, were
 * autosaved there, and its orders were refused. Now the player has left the online game, and to the
 * others it is as if they had closed the page.
 */
test('who opens a game of their own leaves the online game', async ({ browser }) => {
  test.setTimeout(420_000);
  const send = (page: Page, cmd: unknown) =>
    page.evaluate(
      (c) =>
        (window as unknown as { __anno: { send(x: unknown): Promise<unknown> } }).__anno.send(c),
      cmd,
    );
  const bea = await newPage(browser);
  const errors = collectErrors(bea);
  // Bea's own campaign, saved twice; one of the two saves is damaged, as a failing disk might.
  await bea.goto(`${BASE}&notitle=1`);
  await expect(bea.getByTestId('scenario-select')).toHaveValue('regional_slice');
  await bea.getByTestId('faction-venice').check();
  await bea.getByTestId('seed').fill('11');
  await bea.getByTestId('start-game').click();
  await expect(bea.getByTestId('status')).toContainText('11', { timeout: 60_000 });
  await bea.getByTestId('end-turn').click();
  await expect(bea.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  for (const name of ['Mine', 'Broken']) {
    await bea.getByRole('button', { name: 'Save', exact: true }).click();
    await bea.getByTestId('save-name').fill(name);
    await bea.getByTestId('save-confirm').click();
    await expect(bea.getByTestId('status')).toContainText(name);
  }
  await bea.evaluate(
    () =>
      new Promise<void>((done) => {
        const req = indexedDB.open('anno-mundi');
        req.onsuccess = () => {
          const store = req.result.transaction('saves', 'readwrite').objectStore('saves');
          const get = store.get('Broken');
          get.onsuccess = () => {
            const bytes = new Uint8Array(get.result.bytes as Uint8Array);
            bytes.fill(0, 20, 60);
            store.put({ ...get.result, bytes }).onsuccess = () => done();
          };
        };
      }),
  );

  const ada = await newPage(browser);
  errors.push(...collectErrors(ada));
  // (A fixed start: in some games another realm's offer comes just then, over what is clicked.)
  await ada.goto(`${BASE}&seed=8`);
  await ada.getByTestId('title-multiplayer').click({ timeout: 60_000 });
  await ada.getByTestId('mp-host').click();
  await ada.getByTestId('mp-host-name').fill('Ada');
  await ada.getByTestId('mp-host-go').click();
  const code = (await ada.getByTestId('mp-invite-code').textContent({ timeout: 30_000 }))!.trim();
  await ada.getByTestId('realm-byzantium').click();
  const join = async () => {
    await bea.goto(`${BASE}&join=${code}`);
    await expect(bea.getByTestId('mp-code')).toHaveValue(code, { timeout: 90_000 });
    await bea.getByTestId('mp-name').fill('Bea');
    await bea.getByTestId('mp-join-go').click();
    await mapShows(bea);
  };
  await join();
  await bea.getByTestId('realm-fatimids').click();
  await expect(ada.getByTestId('mp-seats')).toContainText('Fatimid');
  await ada.getByTestId('chooser-start').click();
  for (const p of [ada, bea]) {
    await expect(p.getByTestId('mp-bar')).toBeVisible({ timeout: 60_000 });
    await mapThere(p);
  }
  const atAda = ada.getByTestId('mp-player-1');

  // The damaged save cannot be opened: the online game goes on.
  await bea.getByRole('button', { name: 'Load', exact: true }).click();
  await bea.getByTestId('load-Broken').click();
  await expect(bea.getByTestId('recover-text')).toContainText('could not be read');
  await bea.keyboard.press('Escape');
  await expect(bea.getByTestId('recover-text')).toHaveCount(0);
  await expect(bea.getByTestId('mp-bar')).toBeVisible();
  await expect(atAda).toHaveAttribute('data-state', 'playing');
  await bea.getByTestId('end-turn').click();
  await expect(atAda).toHaveAttribute('data-state', 'done');

  // Her own campaign, opened at the very moment in which the online turn is worked out.
  await bea.getByRole('button', { name: 'Load', exact: true }).click();
  await expect(bea.getByTestId('load-Mine')).toBeVisible();
  await Promise.all([ada.getByTestId('end-turn').click(), bea.getByTestId('load-Mine').click()]);
  await expect(bea.getByTestId('status')).toContainText(
    'You have left the online game. Loaded “Mine”',
    { timeout: 60_000 },
  );
  // (The fingerprint of the game that was saved.)
  const mine = /State hash matches: (\w+)/.exec(
    (await bea.getByTestId('status').textContent()) ?? '',
  )?.[1];
  await expect(bea.getByTestId('faction')).toContainText('Venice');
  await expect(bea.getByTestId('mp-bar')).toHaveCount(0);
  await expect(atAda).toHaveAttribute('data-state', 'away');
  await expect(ada.getByTestId('turn')).toContainText('Turn 1', { timeout: 60_000 });
  // Ada plays on alone. Nothing of that reaches Bea's campaign.
  await ada.getByTestId('end-turn').click();
  await expect(ada.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });
  await bea.waitForTimeout(1500);
  await expect(bea.getByTestId('turn')).toContainText('Turn 1');
  expect(await sharedHash(bea)).toBe(mine);
  // It is hers alone: an order is carried out, and the turn waits for nobody.
  const given = await send(bea, {
    type: 'SetPolicy',
    factionId: 'venice',
    settlementId: null,
    policy: 'grow',
  });
  expect(given).not.toBe(null);
  await bea.getByTestId('end-turn').click();
  await expect(bea.getByTestId('turn')).toContainText('Turn 2', { timeout: 60_000 });

  // The invitation still leads back to her seat.
  await join();
  await expect(bea.getByTestId('faction')).toContainText('Fatimid', { timeout: 60_000 });
  await expect(atAda).toHaveAttribute('data-state', 'playing');
  await mapThere(bea);
  await expect.poll(async () => (await sharedHash(bea)) === (await sharedHash(ada))).toBe(true);

  // The host leaves in the same way, with a new game. Bea takes over, as when a page is closed.
  await ada.getByRole('button', { name: 'New game', exact: true }).click();
  await ada.getByTestId('seed').fill('12');
  await ada.getByTestId('start-game').click();
  await expect(ada.getByTestId('status')).toContainText('You have left the online game.', {
    timeout: 60_000,
  });
  await expect(ada.getByTestId('status')).toContainText('seed 12');
  await expect(ada.getByTestId('mp-bar')).toHaveCount(0);
  const hers = await sharedHash(ada);
  await expect(bea.getByTestId('mp-player-0')).toHaveAttribute('data-state', 'away', {
    timeout: 60_000,
  });
  await expect(bea.getByTestId('mp-bar-problem')).toHaveCount(0);
  await bea.getByTestId('end-turn').click();
  await expect(bea.getByTestId('turn')).toContainText('Turn 3', { timeout: 60_000 });
  await expect(ada.getByTestId('turn')).toContainText('Turn 0');
  expect(await sharedHash(ada)).toBe(hers);
  expect(errors.filter((e) => !/favicon|ResizeObserver/.test(e))).toEqual([]);
  await Promise.all([ada, bea].map((p) => p.context().close()));
});
