/**
 * Speed search 4: times the waits a player feels, one at a time, in Chromium with the graphics
 * card, and (with --trace) splits each into kinds of work.
 *   npx tsx tools/speed4-waits.ts --part <name> [--save file.json.gz] [--rounds 3] [--turns 6]
 *     [--dist folder] [--trace] [--count] [--cpu 4] [--map 2d] [--graphics low] [--out file.json]
 * Parts: open, newgame, load, select, orders, windows, endturn, battle, map, still, hotseat,
 *        online, session.
 * Wall times come from a normal build without --trace; --trace needs the readable build of
 * tools/speed4-vite-prof.config.ts and is only for the split; --count adds sizes and redraws.
 * Run one part at a time with nothing else going on.
 */
import {
  chromium,
  type Browser,
  type BrowserContext,
  type CDPSession,
  type Page,
} from '@playwright/test';
import { preview } from 'vite';
import { gunzipSync, strFromU8 } from 'fflate';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { ROOT } from './lib/loadData.ts';
import { readTrace, type WaitSplit } from './lib/speed4Trace.ts';

const has = (k: string) => process.argv.includes(`--${k}`);
const arg = (k: string, d: string) => {
  const i = process.argv.indexOf(`--${k}`);
  return i > 0 ? process.argv[i + 1]! : d;
};
const part = arg('part', '');
const saveFile = arg('save', '');
const dist = resolve(arg('dist', join(ROOT, 'dist')));
const rounds = Number(arg('rounds', '3'));
const turns = Number(arg('turns', '6'));
const trace = has('trace');
const count = has('count');
const cpu = Number(arg('cpu', '1'));
const mapKind = arg('map', '3d');
const graphics = arg('graphics', 'auto');
const dsf = Number(arg('dsf', '2'));
const only = arg('only', '');
const port = Number(arg('port', '4391'));
const out = arg('out', '');
const URL0 = `http://localhost:${port}/`;
const PROBE = join(ROOT, 'tools/lib/speed4Probe.js');

interface Row {
  part: string;
  game: string;
  name: string;
  round: number;
  ms: number | null;
  settledMs: number | null;
  commits?: number;
  drawnParts?: number;
  worstTaskMs?: number;
  requests?: { name: string; ms: number; unpackMs: number; size?: number }[];
  idb?: { op: string; ms: number | null; syncMs: number; bytes?: number }[];
  split?: Omit<WaitSplit, 'name'>;
  extra?: Record<string, unknown>;
}
const rows: Row[] = [];
const gameName = saveFile ? basename(saveFile).replace(/\.json\.gz$/, '') : 'new';

const T = (id: string) => `[data-testid="${id}"]`;
const here = (id: string) => `!!document.querySelector('${T(id)}')`;
const gone = (id: string) => `!document.querySelector('${T(id)}')`;
const text = (id: string) => `(document.querySelector('${T(id)}')?.textContent ?? '')`;

let server!: Awaited<ReturnType<typeof preview>>;
let browser!: Browser;

/** What a recording says about one wait; its name is the row's already. */
function withoutName(w: WaitSplit): Omit<WaitSplit, 'name'> {
  const copy: Partial<WaitSplit> = { ...w };
  delete copy.name;
  return copy as Omit<WaitSplit, 'name'>;
}

async function launch(extra: string[] = []) {
  server = await preview({
    configFile: join(ROOT, 'packages/app/vite.config.ts'),
    build: { outDir: dist },
    preview: { port, strictPort: true },
  });
  browser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--js-flags=--expose-gc', ...extra],
  });
}

async function newContext(settings: Record<string, unknown> = {}): Promise<BrowserContext> {
  const c = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: dsf,
  });
  await c.addInitScript('globalThis.__name = (f) => f');
  await c.addInitScript({ path: PROBE });
  await c.addInitScript(
    (s) => {
      if (!localStorage.getItem('anno-mundi.settings'))
        localStorage.setItem('anno-mundi.settings', s);
    },
    JSON.stringify({ map: mapKind, graphics, ...settings }),
  );
  if (count) await c.addInitScript('window.__s4.count = true');
  return c;
}
async function throttle(page: Page) {
  if (cpu <= 1) return;
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
}

interface S4 {
  arm(n: string, d: string, on: string, limit: number): void;
  run(n: string, start: string, d: string, limit: number): Promise<number | null>;
  settled(q: number, limit: number): Promise<number>;
  reset(): void;
  result: Promise<number | null>;
  req: { name: string; at: number; got: number | null; unpack: number; size?: number }[];
  idb: { op: string; at: number; ms: number | null; sync: number; bytes?: number }[];
  commits: [number, number][];
  long: [number, number][];
  frames: [number, number][];
  glFrames: Record<string, number>[];
  bufferBytes: number;
  imageWidth: number;
  t0: number;
  count: boolean;
  pauseMap: boolean;
}
type Win = { __s4: S4 };

const CATEGORIES = [
  '-*',
  'devtools.timeline',
  'disabled-by-default-devtools.timeline',
  'blink.user_timing',
  'v8.execute',
  'v8',
  'disabled-by-default-v8.cpu_profiler',
  'disabled-by-default-v8.gc',
  '__metadata',
  'gpu',
];

/**
 * One wait: from the player's click, key or command to the picture that shows the change; then on
 * until every answer is in and the page is quiet.
 */
async function wait(
  page: Page,
  name: string,
  done: string,
  act: (() => Promise<unknown>) | { js: string },
  o: {
    on?: string;
    limit?: number;
    quiet?: number;
    round?: number;
    first?: 'worker' | 'page';
  } = {},
): Promise<Row> {
  const { on = 'pointerdown', limit = 60_000, quiet = 250, round = 0, first = 'worker' } = o;
  await page.evaluate(() => (window as unknown as Win).__s4.reset());
  if (trace) await browser.startTracing(page, { categories: CATEGORIES });
  let ms: number | null;
  if ('js' in act)
    ms = await page.evaluate(
      ([n, s, d, l]) => (window as unknown as Win).__s4.run(n!, s!, d!, Number(l)),
      [name, act.js, done, String(limit)],
    );
  else {
    await page.evaluate(
      ([n, d, e, l]) => (window as unknown as Win).__s4.arm(n!, d!, e!, Number(l)),
      [name, done, on, String(limit)],
    );
    await act();
    ms = await page.evaluate(() => (window as unknown as Win).__s4.result);
  }
  const settledMs = await page.evaluate(
    ([q, l]) => (window as unknown as Win).__s4.settled(q!, l!),
    [quiet, limit] as const,
  );
  const info = await page.evaluate(() => {
    const S = (window as unknown as Win).__s4;
    return {
      commits: S.commits.length,
      drawnParts: S.commits.reduce((a, c) => a + c[1], 0),
      worst: S.long.reduce((a, l) => Math.max(a, l[1]), 0),
      req: S.req.map((r) => ({
        name: r.name,
        ms: Math.round((r.got ?? 0) - r.at),
        unpackMs: Math.round(r.unpack * 10) / 10,
        ...(r.size === undefined ? {} : { size: r.size }),
      })),
      idb: S.idb.map((r) => ({
        op: r.op,
        ms: r.ms === null ? null : Math.round(r.ms * 10) / 10,
        syncMs: Math.round(r.sync * 10) / 10,
        ...(r.bytes === undefined ? {} : { bytes: r.bytes }),
      })),
    };
  });
  let split: Row['split'];
  if (trace) {
    const buf = await browser.stopTracing();
    const t = readTrace(buf, dist, first);
    const w = t.waits.find((x) => x.name === name);
    if (w) {
      split = withoutName(w);
    }
    if (has('keep'))
      writeFileSync(join(dirname(out || '.'), `trace-${name.replace(/\W+/g, '-')}.json`), buf);
  }
  const row: Row = {
    part,
    game: gameName,
    name,
    round,
    ms: ms === null ? null : Math.round(ms * 10) / 10,
    settledMs: Math.round(settledMs * 10) / 10,
    commits: info.commits,
    ...(count ? { drawnParts: info.drawnParts } : {}),
    worstTaskMs: info.worst,
    requests: info.req,
    ...(info.idb.length ? { idb: info.idb } : {}),
    ...(split ? { split } : {}),
  };
  rows.push(row);
  print(row);
  return row;
}

function print(r: Row) {
  const req = r.requests?.length
    ? ` · asks ${r.requests.length}: ${r.requests.map((q) => `${q.name} ${q.ms}${q.size === undefined ? '' : `(${Math.round(q.size / 1024)}K)`}`).join(', ')}`
    : '';
  console.log(
    `${r.name.padEnd(34)} ${String(r.ms ?? 'FAILED').padStart(7)} ms · quiet ${String(r.settledMs).padStart(7)} · redraws ${r.commits}${r.drawnParts ? ` (${r.drawnParts} parts)` : ''} · worst ${r.worstTaskMs}${req.slice(0, 420)}`,
  );
  if (r.split) {
    const f = (o: Record<string, number>) =>
      Object.entries(o)
        .slice(0, 9)
        .map(([k, v]) => `${k} ${v}`)
        .join(', ');
    console.log(`    waited for: ${f(r.split.waitedFor)} · explained ${r.split.explainedPct}%`);
    if (Object.keys(r.split.after).length) console.log(`    then:       ${f(r.split.after)}`);
  }
}

// ---------------------------------------------------------------------------------------------
// Getting into a game

interface Facts {
  me: string;
  turn: number;
  towns: string[];
  armies: { id: string; tile: number }[];
  agents: { id: string; tile: number; kind: string }[];
  fleets: { id: string; tile: number }[];
  wars: string[];
  owners: Record<string, string>;
  armyOwners: Record<string, { owner: string; tile: number }>;
}
const meta = JSON.parse(readFileSync(join(ROOT, 'data/map/tiles.meta.json'), 'utf8')) as {
  cols?: number;
  settlements?: Record<string, { col: number; row: number }>;
};
const COLS = meta.cols ?? 1440;
/** The towns where a wonder stands or may be built. */
const monumentTowns = readdirSync(join(ROOT, 'data/monuments'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) =>
    (
      JSON.parse(readFileSync(join(ROOT, 'data/monuments', f), 'utf8')) as { settlement: string }[]
    ).map((m) => m.settlement),
  );

function facts(file: string): Facts {
  const s = JSON.parse(strFromU8(gunzipSync(readFileSync(file)))) as {
    state: {
      meta: { turn: number };
      players: { factionId: string }[];
      settlements: Record<string, { owner: string; population: number; siege: unknown }>;
      armies: Record<string, { owner: string; tile: number; landed?: boolean; aboard?: unknown }>;
      agents: Record<string, { owner: string; tile: number; kind: string }>;
      fleets: Record<string, { owner: string; tile: number }>;
      wars: string[];
    };
  };
  const st = s.state;
  const me = st.players[0]!.factionId;
  const mine = <X extends { owner: string }>(o: Record<string, X>) =>
    Object.entries(o)
      .filter(([, x]) => x.owner === me)
      .map(([id, x]) => ({ id, ...x }));
  return {
    me,
    turn: st.meta.turn,
    towns: mine(st.settlements)
      .filter((t) => !t.siege)
      .sort((a, b) => b.population - a.population)
      .map((t) => t.id),
    armies: mine(st.armies),
    agents: mine(st.agents),
    fleets: mine(st.fleets),
    wars: st.wars.filter((w) => w.split('|').includes(me)),
    owners: Object.fromEntries(Object.entries(st.settlements).map(([id, t]) => [id, t.owner])),
    armyOwners: Object.fromEntries(
      Object.entries(st.armies).map(([id, a]) => [id, { owner: a.owner, tile: a.tile }]),
    ),
  };
}

const ready = (page: Page) =>
  page.waitForFunction(
    () => Boolean((window as unknown as { __anno?: unknown }).__anno),
    undefined,
    { timeout: 90_000 },
  );

/** Closes every card that lies over the map. */
async function clearCards(page: Page) {
  for (let i = 0; i < 25; i++) {
    const hit = await page.evaluate(() => {
      const q = (id: string) => document.querySelector(`[data-testid="${id}"]`);
      const later = [...document.querySelectorAll('button')].find((x) =>
        /^(Decide later|Later)$/.test((x.textContent ?? '').trim()),
      );
      if (later) {
        later.click();
        return 'later';
      }
      for (const id of ['wonder-moment-close', 'offer-later', 'opening-close', 'notices-dismiss'])
        if (q(id)) {
          (q(id) as HTMLElement).click();
          return id;
        }
      return (
        [
          'cinematic',
          'war-alerts',
          'offer-alerts',
          'realm-fallen',
          'attack-alerts',
          'battle-report',
          'turn-summary',
          'opening-card',
        ].find((id) => q(id)) ?? null
      );
    });
    if (!hit) return;
    if (/^(cinematic|war-|offer-alerts|realm|attack|battle|turn-s|opening-card)/.test(hit))
      await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
  }
}

/** Opens the game from the title screen: a save file, or a new game as Byzantium. */
async function enter(page: Page): Promise<Facts | null> {
  await page.goto(URL0);
  await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
  await ready(page);
  await throttle(page);
  if (saveFile) {
    const f = facts(saveFile);
    await page.getByTestId('title-load').click();
    await page.getByTestId('import-file').setInputFiles(saveFile);
    await page.waitForFunction(`${text('turn')}.startsWith('Turn ${f.turn}')`, undefined, {
      timeout: 120_000,
    });
    await page.waitForTimeout(2500);
    await clearCards(page);
    await page.waitForTimeout(1200);
    return f;
  }
  await page.getByTestId('title-new').click();
  await page.getByTestId('realm-byzantium').click();
  await page
    .getByTestId('chooser-seed')
    .fill('101')
    .catch(() => {});
  await page.getByTestId('chooser-start').click();
  await page
    .getByTestId('tour-skip')
    .click({ timeout: 8000 })
    .catch(() => {});
  await page.waitForFunction(`${text('turn')}.startsWith('Turn 0')`, undefined, {
    timeout: 60_000,
  });
  await page.waitForTimeout(2500);
  await clearCards(page);
  await page.waitForTimeout(800);
  return null;
}

const centre = async (page: Page, col: number, row: number, ppt?: number) => {
  await page.evaluate(
    ([c, r, p]) =>
      (
        window as unknown as {
          __anno: { view: { centerOn(c: number, r: number, p?: number): void } };
        }
      ).__anno.view.centerOn(c!, r!, p || undefined),
    [col, row, ppt ?? 0] as const,
  );
  await page.waitForTimeout(700);
};
const at = (page: Page, fn: string, ...a: (string | number)[]) =>
  page.evaluate(
    ([f, x]) =>
      (
        window as unknown as {
          __anno: Record<string, (...a: unknown[]) => { x: number; y: number }>;
        }
      ).__anno[f as string]!(...(x as unknown[])),
    [fn, a] as const,
  );
const placeOf = (id: string) => meta.settlements?.[id];

const deselect = async (page: Page) => {
  for (let i = 0; i < 4; i++) {
    const open = await page.evaluate(
      () =>
        !!document.querySelector(
          '[data-testid="settlement-panel"],[data-testid="army-panel"],[data-testid="agent-panel"],[data-testid="fleet-panel"]',
        ),
    );
    if (!open) return;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
  }
};

/** Selects a town by clicking it on the map (timed), and says whether its window opened. */
async function clickTown(page: Page, id: string, name: string, round = 0) {
  const p = placeOf(id)!;
  await centre(page, p.col, p.row, 24);
  const s = await at(page, 'screenPositionOf', id);
  return wait(page, name, here('settlement-panel'), () => page.mouse.click(s.x, s.y), {
    on: 'pointerup',
    limit: 8000,
    round,
  });
}

// ---------------------------------------------------------------------------------------------
// The parts

async function partSelect(page: Page, f: Facts | null) {
  const own = f ? f.towns.slice(0, 3) : ['constantinople', 'thessalonike', 'nicaea'];
  const foreign = f
    ? Object.keys(f.owners)
        .filter((id) => f.owners[id] !== f.me && f.owners[id] !== 'independent' && placeOf(id))
        .sort((a, b) => dist2(a, own[0]!) - dist2(b, own[0]!))[0]!
    : 'sredets';
  for (let r = 0; r < rounds; r++) {
    await clickTown(page, own[r % own.length]!, 'select an own town', r);
    // Straight on to another town, with the window open.
    const p = placeOf(own[(r + 1) % own.length]!)!;
    await centre(page, p.col, p.row, 24);
    const s = await at(page, 'screenPositionOf', own[(r + 1) % own.length]!);
    const before = await page.evaluate(text('settlement-panel'));
    await wait(
      page,
      'switch to another town',
      `${text('settlement-panel')} !== ${JSON.stringify(before)}`,
      () => page.mouse.click(s.x, s.y),
      { on: 'pointerup', limit: 8000, round: r },
    );
    await wait(
      page,
      'close the town window',
      gone('settlement-panel'),
      () => page.keyboard.press('Escape'),
      {
        on: 'keydown',
        round: r,
        limit: 8000,
      },
    );
    await clickTown(page, foreign, 'select a foreign town', r);
    await deselect(page);
  }
  // Hovering: the pointer crosses 60 squares of land with nothing selected.
  const p = placeOf(own[0]!)!;
  await centre(page, p.col, p.row, 14);
  const hover = async (name: string) => {
    await page.mouse.move(300, 300);
    await page.waitForTimeout(400);
    await page.evaluate(() => (window as unknown as Win).__s4.reset());
    if (trace) await browser.startTracing(page, { categories: CATEGORIES });
    await page.evaluate(() => performance.mark('s4a:hover'));
    const t0 = Date.now();
    for (let i = 0; i < 60; i++) await page.mouse.move(300 + i * 13, 300 + (i % 9) * 28);
    const ms = Date.now() - t0;
    await page.evaluate(() => performance.mark('s4b:hover'));
    const g = await frameStats(page);
    let split: Row['split'];
    if (trace) {
      const t = readTrace(await browser.stopTracing(), dist, 'page');
      const w = t.waits.find((x) => x.name === 'hover');
      if (w) {
        split = withoutName(w);
      }
    }
    const row: Row = {
      part,
      game: gameName,
      name,
      round: 0,
      ms,
      settledMs: null,
      extra: g,
      ...(split ? { split } : {}),
    };
    rows.push(row);
    console.log(`${name.padEnd(34)} ${ms} ms for 60 moves · ${JSON.stringify(g)}`);
    if (split)
      console.log(
        '    page:',
        JSON.stringify(split.page),
        JSON.stringify(split.pageTop.slice(0, 12)),
      );
  };
  await hover('hover over land, nothing chosen');
  if (f?.armies.length) {
    const a = f.armies[0]!;
    await pickFromList(page, 'army', a.id, 'choose an army in the list');
    await centre(page, a.tile % COLS, Math.floor(a.tile / COLS), 14);
    await hover('hover with an army chosen');
    await deselect(page);
  }
  if (f?.fleets.length) {
    const a = f.fleets[0]!;
    await pickFromList(page, 'fleet', a.id, 'choose a fleet in the list');
    await centre(page, a.tile % COLS, Math.floor(a.tile / COLS), 14);
    await hover('hover with a fleet chosen');
    await deselect(page);
  }
  if (f?.agents.length) {
    const a = f.agents[0]!;
    await pickFromList(page, 'agent', a.id, 'choose an agent in the list');
    await centre(page, a.tile % COLS, Math.floor(a.tile / COLS), 14);
    await hover('hover with an agent chosen');
    await deselect(page);
  }
}
function dist2(a: string, b: string) {
  const x = placeOf(a)!;
  const y = placeOf(b)!;
  return (x.col - y.col) ** 2 + (x.row - y.row) ** 2;
}

/** Chooses an army, fleet or agent from the list of the realm (opened if needed). */
async function pickFromList(page: Page, kind: string, id: string, name: string, round = 0) {
  if (!(await page.getByTestId('outliner').isVisible())) {
    await page.keyboard.press('o');
    await page.waitForTimeout(600);
  }
  const b = page.getByTestId(`outliner-${kind}-${id}`);
  await b.scrollIntoViewIfNeeded().catch(() => {});
  return wait(page, name, here(`${kind}-panel`), () => b.click(), { limit: 8000, round });
}

async function frameStats(page: Page) {
  return page.evaluate(() => {
    const S = (window as unknown as Win).__s4;
    const f = S.frames.slice(1);
    const gaps: number[] = [];
    for (let i = 1; i < f.length; i++) gaps.push(f[i]![0] - f[i - 1]![0]);
    const sg = [...gaps].sort((a, b) => a - b);
    const w = f.map((x) => x[1]).sort((a, b) => a - b);
    const r = (x: number | undefined) => Math.round((x ?? 0) * 10) / 10;
    const total = gaps.reduce((a, b) => a + b, 0);
    const g = S.glFrames.slice(1);
    const mean = (k: string) =>
      g.length ? Math.round(g.reduce((a, x) => a + (x[k] ?? 0), 0) / g.length) : undefined;
    return {
      pictures: f.length,
      perSecond: r((gaps.length * 1000) / Math.max(1, total)),
      middleMs: r(sg[Math.floor(sg.length / 2)]),
      p95Ms: r(sg[Math.floor(sg.length * 0.95)]),
      worstMs: r(sg[sg.length - 1]),
      over25: gaps.filter((x) => x > 25).length,
      over50: gaps.filter((x) => x > 50).length,
      workMs: r(w.reduce((a, b) => a + b, 0) / Math.max(1, w.length)),
      workWorstMs: r(w[w.length - 1]),
      redraws: S.commits.length,
      asks: S.req.length,
      // Image points per screen point of the 3D map (0: drawn straight onto the screen).
      sharp:
        Math.round(
          (S.imageWidth /
            (document.querySelector('canvas[aria-label="World map"]')?.clientWidth || 1)) *
            100,
        ) / 100,
      ...(g.length
        ? {
            draws: mean('draws'),
            triangles: mean('tris'),
            uniforms: mean('uniforms'),
            programs: mean('programs'),
            uploadsKb: Math.round((mean('uploadBytes') ?? 0) / 1024),
          }
        : {}),
    };
  });
}

/** What the browser's processes cost over `ms`: percent of one processor core each. */
async function heat(ms: number): Promise<Record<string, number>> {
  const s: CDPSession = await browser.newBrowserCDPSession();
  const read = async () => {
    const r = (await s.send('SystemInfo.getProcessInfo')) as {
      processInfo: { type: string; id: number; cpuTime: number }[];
    };
    return r.processInfo;
  };
  const a = await read();
  await new Promise((r) => setTimeout(r, ms));
  const b = await read();
  await s.detach();
  const o: Record<string, number> = {};
  for (const p of b) {
    const q = a.find((x) => x.id === p.id);
    if (!q) continue;
    o[p.type] = (o[p.type] ?? 0) + ((p.cpuTime - q.cpuTime) * 100_000) / ms;
  }
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)]));
}

async function partOrders(page: Page, f: Facts | null) {
  const me = f?.me ?? 'byzantium';
  const towns = f ? f.towns : ['constantinople', 'thessalonike', 'nicaea', 'adrianople'];
  const panel = T('settlement-panel');
  const want = (n: string) => !only || only.split(',').some((x) => n.includes(x));
  if (want('town'))
    for (let r = 0; r < rounds; r++) {
      const town = towns[r % towns.length]!;
      await clickTown(page, town, 'select an own town', r);
      const pick = await page.evaluate((p) => {
        const b = [...document.querySelectorAll(`${p} [data-testid^="tax-"]`)].find(
          (x) => x.getAttribute('aria-pressed') !== 'true',
        );
        return b?.getAttribute('data-testid') ?? null;
      }, panel);
      if (pick)
        await wait(
          page,
          'order: tax',
          `document.querySelector('${panel} ${T(pick)}')?.getAttribute('aria-pressed') === 'true'`,
          () => page.locator(`${panel} ${T(pick)}`).click(),
          { round: r },
        );
      const build = await page.evaluate((p) => {
        const b = [
          ...document.querySelectorAll<HTMLButtonElement>(`${p} button[data-testid^="build-"]`),
        ].find((x) => !x.disabled && x.getAttribute('aria-disabled') !== 'true');
        return b?.getAttribute('data-testid') ?? null;
      }, panel);
      if (build) {
        const n = `document.querySelectorAll('${panel} [data-testid^="queued-build-"]').length`;
        const had = (await page.evaluate(n)) as number;
        await wait(
          page,
          'order: build',
          `${n} > ${had}`,
          () => page.locator(`${panel} ${T(build)}`).click(),
          { round: r },
        );
        await wait(
          page,
          'order: stop building',
          `${n} <= ${had}`,
          () => page.locator(`${panel} [data-testid^="queued-build-"]`).last().click(),
          { round: r },
        );
      } else console.log('   (nothing to build here)');
      const unit = await page.evaluate((p) => {
        const b = [
          ...document.querySelectorAll<HTMLButtonElement>(`${p} button[data-testid^="recruit-"]`),
        ].find(
          (x) =>
            !x.disabled &&
            x.getAttribute('aria-disabled') !== 'true' &&
            !/recruit-agent/.test(x.dataset['testid'] ?? ''),
        );
        return b?.getAttribute('data-testid') ?? null;
      }, panel);
      if (unit) {
        const before = await page.evaluate(
          `document.querySelector('${panel} ${T('training-row')}')?.textContent ?? ''`,
        );
        await wait(
          page,
          'order: recruit',
          `(document.querySelector('${panel} ${T('training-row')}')?.textContent ?? '') !== ${JSON.stringify(before)}`,
          () => page.locator(`${panel} ${T(unit)}`).click(),
          { round: r },
        );
      } else console.log('   (nobody to recruit here)');
      // An army marches out.
      if (
        await page
          .locator(`${panel} ${T('pick-all')}`)
          .isVisible()
          .catch(() => false)
      ) {
        await page.locator(`${panel} ${T('pick-all')}`).click();
        await page.waitForTimeout(300);
        // (Since 30 December 2026 there is no button for it: a right-click on the town itself.)
        const p = placeOf(town)!;
        const spot = (await page.evaluate(
          `window.__anno.screenPositionOfTile(${p.col}, ${p.row})`,
        )) as { x: number; y: number };
        await wait(
          page,
          'order: form an army',
          here('army-panel'),
          () => page.mouse.click(spot.x, spot.y, { button: 'right' }),
          {
            round: r,
            limit: 10_000,
          },
        );
        await moveBy(page, 'army-panel', 'order: march', p.col, p.row, r);
      }
      await deselect(page);
    }
  if (want('army') && f?.armies.length)
    for (let r = 0; r < rounds; r++) {
      const a = f.armies[r % f.armies.length]!;
      await pickFromList(page, 'army', a.id, 'choose an army in the list', r);
      await moveBy(page, 'army-panel', 'order: march', a.tile % COLS, Math.floor(a.tile / COLS), r);
      await deselect(page);
    }
  if (want('fleet') && f?.fleets.length)
    for (let r = 0; r < Math.min(rounds, f.fleets.length); r++) {
      const a = f.fleets[r]!;
      await pickFromList(page, 'fleet', a.id, 'choose a fleet in the list', r);
      await moveBy(page, 'fleet-panel', 'order: sail', a.tile % COLS, Math.floor(a.tile / COLS), r);
      await deselect(page);
    }
  if (want('agent') && f?.agents.length)
    for (let r = 0; r < Math.min(rounds, f.agents.length); r++) {
      const a = f.agents[r]!;
      await pickFromList(page, 'agent', a.id, 'choose an agent in the list', r);
      await moveBy(
        page,
        'agent-panel',
        'order: send an agent',
        a.tile % COLS,
        Math.floor(a.tile / COLS),
        r,
      );
      await deselect(page);
    }
  // Orders given the way the windows give them.
  const send = async (name: string, cmds: object[], r: number) => {
    for (const cmd of cmds) {
      const row = await wait(
        page,
        name,
        'window.__s4sent !== undefined',
        {
          js: `window.__s4sent = undefined; window.__anno.send(${JSON.stringify(cmd)}).then((x) => (window.__s4sent = x === null ? 'no' : 'yes'), () => (window.__s4sent = 'no'))`,
        },
        { round: r },
      );
      if ((await page.evaluate('window.__s4sent')) === 'yes') return;
      rows.splice(rows.indexOf(row), 1);
      console.log(`   (refused: ${JSON.stringify(cmd).slice(0, 110)})`);
    }
  };
  const met = f ? neighbours(f) : ['fatimids', 'hre', 'venice'];
  for (let r = 0; r < rounds; r++) {
    if (want('policy'))
      await send(
        'order: town policy',
        [
          {
            type: 'SetPolicy',
            factionId: me,
            settlementId: towns[r + 3],
            policy: r % 2 ? null : 'grow',
          },
        ],
        r,
      );
    if (want('wonder')) {
      const sites = monumentTowns.filter((id) => (f ? f.owners[id] === me : towns.includes(id)));
      const at0 = sites[(r * 3) % Math.max(1, sites.length)];
      const order = (action: string, id: string) => ({
        type: 'WorkOnMonument',
        factionId: me,
        settlementId: id,
        action,
      });
      if (at0) {
        const list = [...sites.slice(sites.indexOf(at0)), ...sites].slice(0, 10);
        await send(
          'order: wonder',
          list.flatMap((id) => [order('build', id), order('repair', id)]),
          r,
        );
      }
    }
    if (want('deal'))
      await send(
        'order: offer a deal',
        met.map((target) => ({
          type: 'ProposeDeal',
          factionId: me,
          target,
          items: [{ kind: 'mapInfo' }],
        })),
        r,
      );
    if (want('faith'))
      await send(
        'order: religious choice',
        [
          ...['donate', 'endow', 'rite', 'relic', 'invite', 'bishops'].flatMap((action) =>
            towns
              .slice(r, r + 3)
              .map((target) => ({ type: 'FaithAction', factionId: me, action, target })),
          ),
        ],
        r,
      );
  }
}

async function moveBy(
  page: Page,
  panel: string,
  name: string,
  col: number,
  row: number,
  round: number,
) {
  for (const [dc, dr] of [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
    [3, 2],
    [-3, -2],
    [5, 0],
    [0, 5],
  ] as const) {
    await centre(page, col, row, 24);
    const s = await at(page, 'screenPositionOfTile', col + dc, row + dr);
    const before = await page.evaluate(text(panel));
    const r = await wait(
      page,
      name,
      `${text(panel)} !== ${JSON.stringify(before)}`,
      () => page.mouse.click(s.x, s.y, { button: 'right' }),
      { on: 'pointerup', limit: 2500, round },
    );
    if (r.ms !== null) return;
    rows.splice(rows.indexOf(r), 1);
    if (await page.getByTestId('battle-dialog').isVisible()) await page.keyboard.press('Escape');
  }
}
/** Realms nearest to the player's largest town. */
function neighbours(f: Facts): string[] {
  const home = f.towns[0]!;
  return [
    ...new Set(
      Object.keys(f.owners)
        .filter((id) => f.owners[id] !== f.me && f.owners[id] !== 'independent' && placeOf(id))
        .sort((a, b) => dist2(a, home) - dist2(b, home))
        .map((id) => f.owners[id]!),
    ),
  ].slice(0, 8);
}

const WINDOWS: [string, string, string][] = [
  ['family', 'family-button', 'family-tree'],
  ['technology', 'tech-button', 'tech'],
  ['ambitions', 'ambitions-button', 'ambitions'],
  ['religion', 'religion-button', 'religion'],
  ['wonders', 'wonders-button', 'wonders'],
  ['ledger', 'ledger-button', 'ledger'],
  ['chronicle', 'chronicle-button', 'chronicle'],
  ['diplomacy', 'diplomacy-button', 'diplomacy'],
  ['encyclopedia', 'encyclopedia-button', 'encyclopedia'],
  ['settings', 'settings-button', 'settings'],
];

async function partWindows(page: Page) {
  for (const [name, button, win] of WINDOWS) {
    if (only && !only.split(',').includes(name)) continue;
    for (let r = 0; r < rounds; r++) {
      const b = page.getByTestId(button);
      if (!(await b.isVisible().catch(() => false))) {
        console.log(`   (no ${button})`);
        break;
      }
      await wait(page, `open ${name}${r === 0 ? ' (first)' : ''}`, here(win), () => b.click(), {
        round: r,
        limit: 20_000,
      });
      if (r === 0) {
        // Scrolling, with the wheel, for a second and a half.
        const box = await page.getByTestId(win).boundingBox();
        if (box) {
          await page.mouse.move(box.x + box.width / 2, box.y + Math.min(box.height / 2, 400));
          await page.waitForTimeout(300);
          await page.evaluate(() => (window as unknown as Win).__s4.reset());
          for (let i = 0; i < 30; i++) {
            await page.mouse.wheel(0, 180);
            await page.waitForTimeout(30);
          }
          const g = await frameStats(page);
          const nodes = await page.evaluate(
            (w) => document.querySelector(w)?.getElementsByTagName('*').length ?? 0,
            T(win),
          );
          rows.push({
            part,
            game: gameName,
            name: `scroll ${name}`,
            round: 0,
            ms: null,
            settledMs: null,
            extra: { ...g, nodes },
          });
          console.log(`  scroll ${name}: ${JSON.stringify({ ...g, nodes })}`);
        }
      }
      await wait(page, `close ${name}`, gone(win), () => page.keyboard.press('Escape'), {
        on: 'keydown',
        round: r,
        limit: 10_000,
      });
      await deselect(page);
      await clearCards(page);
    }
  }
  if (!only || only.includes('list')) {
    for (let r = 0; r < rounds; r++) {
      const open = await page.getByTestId('outliner').isVisible();
      if (open) await page.keyboard.press('o');
      await page.waitForTimeout(400);
      await wait(page, 'open the realm list', here('outliner'), () => page.keyboard.press('o'), {
        on: 'keydown',
        round: r,
        limit: 8000,
      });
    }
  }
}

async function partEndTurn(page: Page) {
  const f = saveFile ? facts(saveFile) : null;
  const me = f?.me ?? 'byzantium';
  const townOfMine = f?.towns[0] ?? 'constantinople';
  for (let i = 0; i < turns; i++) {
    await clearCards(page);
    await deselect(page);
    const before = await page.evaluate(text('turn'));
    // --pause: every other turn is played with the map standing still (needs the readable build).
    const paused = has('pause') && i % 2 === 1;
    await page.evaluate((on) => ((window as unknown as Win).__s4.pauseMap = on), paused);
    if (has('pause')) await page.waitForTimeout(3000);
    // --quick: an order and End turn in the same moment, so that no turn can have been prepared.
    // --slow: five seconds of looking about before each End turn, as a player would.
    if (has('slow')) await page.waitForTimeout(5000);
    const atOnce = `
      const a = window.__anno;
      void a.send({ type: 'SetTaxRate', factionId: ${JSON.stringify(me)}, settlementId: ${JSON.stringify(townOfMine)}, rate: ${i % 3} });
      document.querySelector('[data-testid="end-turn"]').click();
    `;
    const r = await wait(
      page,
      paused ? 'end turn, map paused' : 'end turn: next turn shows',
      `${text('turn')} !== ${JSON.stringify(before)}`,
      has('quick') ? { js: atOnce } : () => page.getByTestId('end-turn').click(),
      { round: i, limit: 120_000, quiet: 500 },
    );
    const again = await page.evaluate(() => {
      const S = (window as unknown as Win).__s4 as S4 & { again?: number };
      return S.again ?? null;
    });
    r.extra = { again, frames: await frameStats(page) };
    console.log(
      `    button free after ${again === null ? '?' : Math.round(again)} ms · pictures ${JSON.stringify(r.extra['frames'])}`,
    );
  }
}

/** Notes when the End turn button can be pressed again. */
async function watchButton(page: Page) {
  await page.evaluate(() => {
    const S = (window as unknown as Win).__s4 as S4 & { again?: number };
    let was = false;
    const look = () => {
      const b = document.querySelector<HTMLButtonElement>('[data-testid="end-turn"]');
      const off = !b || b.disabled;
      if (off) was = true;
      else if (was) {
        was = false;
        S.again = performance.now() - S.t0;
      }
      requestAnimationFrame(look);
    };
    look();
  });
}

/** Opening the page: the first time, and again with the offline store filled. */
async function partOpen() {
  for (let r = 0; r < rounds; r++) {
    const c = await newContext();
    const page = await c.newPage();
    if (has('net')) {
      // An ordinary home connection: so many megabits a second, 40 ms there and back.
      const cdp = await c.newCDPSession(page);
      await cdp.send('Network.enable');
      const bytes = (Number(arg('net', '20')) * 1e6) / 8;
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false,
        latency: 40,
        downloadThroughput: bytes,
        uploadThroughput: bytes / 4,
      });
    }
    for (const which of has('net') ? ['first time'] : ['first time', 'again', 'again']) {
      if (trace) await browser.startTracing(page, { categories: CATEGORIES });
      const t0 = Date.now();
      await page.goto(URL0, { waitUntil: 'commit' });
      await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
      const title = await page.evaluate(
        () => new Promise<number>((ok) => requestAnimationFrame(() => ok(performance.now()))),
      );
      await ready(page);
      const mapReady = await page.evaluate(() => performance.now());
      const quiet = await page.evaluate(async () => {
        const S = (window as unknown as Win).__s4;
        S.t0 = 0;
        const q = await S.settled(500, 30_000);
        return q;
      });
      const info = await page.evaluate(() => {
        const S = (window as unknown as Win).__s4;
        const net = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        return {
          long: S.long.map(([a, d]) => `${a}+${d}`).slice(0, 25),
          asks: S.req.map((q) => `${q.name} ${Math.round(q.at)}→${Math.round(q.got ?? 0)}`),
          files: net
            .map((e) => ({
              file: e.name.split('/').pop(),
              start: Math.round(e.startTime),
              end: Math.round(e.responseEnd),
              kb: Math.round((e.transferSize || e.encodedBodySize) / 1024),
            }))
            .slice(0, 60),
        };
      });
      const row: Row = {
        part,
        game: '-',
        name: `open the game, ${which}`,
        round: r,
        ms: Math.round(title),
        settledMs: Math.round(quiet),
        extra: { mapReady: Math.round(mapReady), clock: Date.now() - t0, ...info },
      };
      if (trace) {
        const buf = await browser.stopTracing();
        if (has('keep'))
          writeFileSync(
            join(dirname(out || '.'), `trace-open-${which.replace(' ', '-')}.json`),
            buf,
          );
        const t = readTrace(buf, dist, 'page');
        const nav = t.events
          .filter((e) => e.name === 'navigationStart')
          .sort((x, y) => x.ts - y.ts)
          .pop();
        if (nav) {
          const a = nav.ts;
          const b = a + title * 1000;
          const z = a + quiet * 1000;
          row.split = {
            ms: title,
            settledMs: quiet,
            waitedFor: t.waitedFor(a, b),
            after: t.waitedFor(b, z),
            page: t.sum(t.clip(t.page.segs, a, b)),
            worker: t.sum(t.clip(t.worker.segs, a, b)),
            explainedPct: 0,
            workerTree: t.tree(t.worker, a, z, 1.5),
            pageTop: t.inclusive(t.page, a, z, 70),
            workerTop: t.inclusive(t.worker, a, z, 40),
          };
        }
      }
      rows.push(row);
      console.log(
        `${row.name.padEnd(30)} title ${row.ms} ms · map ready ${Math.round(mapReady)} · quiet ${row.settledMs}`,
      );
      if (row.split) {
        console.log('    to the title:', JSON.stringify(row.split.waitedFor));
        console.log('    after it:    ', JSON.stringify(row.split.after));
      }
      if (which === 'first time')
        await page.waitForFunction(
          () => navigator.serviceWorker.controller?.state === 'activated',
          undefined,
          { timeout: 120_000 },
        );
    }
    await c.close();
  }
}

/** Starting a new game from the title screen. */
async function partNewGame() {
  for (let r = 0; r < rounds; r++) {
    const c = await newContext();
    const page = await c.newPage();
    await page.goto(URL0);
    await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
    await ready(page);
    await throttle(page);
    await page.waitForTimeout(1500);
    await wait(
      page,
      'title: New game → realms',
      here('realm-chooser'),
      () => page.getByTestId('title-new').click(),
      { round: r, quiet: 500 },
    );
    await wait(
      page,
      'choose a realm',
      `${text('realm-card')}.includes('Byzant')`,
      () => page.getByTestId('realm-byzantium').click(),
      { round: r, quiet: 500 },
    );
    await wait(
      page,
      'start the new game (until its opening film)',
      `${here('tour')} || ${text('turn')}.startsWith('Turn 0')`,
      () => page.getByTestId('chooser-start').click(),
      { round: r, quiet: 700 },
    );
    if (
      await page
        .getByTestId('tour-skip')
        .isVisible()
        .catch(() => false)
    )
      await wait(
        page,
        'skip the opening film',
        `${text('turn')}.startsWith('Turn 0')`,
        () => page.getByTestId('tour-skip').click(),
        { round: r, quiet: 700 },
      );
    await c.close();
  }
}

/** Loading a save: from a file, and with Continue on the title screen. */
async function partLoad() {
  if (!saveFile) throw new Error('--save');
  const f = facts(saveFile);
  for (let r = 0; r < rounds; r++) {
    const c = await newContext();
    const page = await c.newPage();
    await page.goto(URL0);
    await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
    await ready(page);
    await throttle(page);
    await page.waitForTimeout(1500);
    await page.getByTestId('title-load').click();
    const input = page.getByTestId('import-file');
    await wait(
      page,
      'load a save',
      `${text('turn')}.startsWith('Turn ${f.turn}')`,
      async () => {
        // (Choosing a file has no click inside the page: the wait starts with the file.)
        await page.evaluate(() => {
          document
            .querySelector('[data-testid="import-file"]')!
            .addEventListener('change', () => window.dispatchEvent(new KeyboardEvent('keydown')), {
              capture: true,
              once: true,
            });
        });
        await input.setInputFiles(saveFile);
      },
      { on: 'keydown', round: r, limit: 120_000, quiet: 700 },
    );
    // One turn, so that an autosave of this game exists; then Continue from the title screen.
    await clearCards(page);
    await page.waitForTimeout(500);
    const before = await page.evaluate(text('turn'));
    await page.getByTestId('end-turn').click();
    await page.waitForFunction(`${text('turn')} !== ${JSON.stringify(before)}`, undefined, {
      timeout: 120_000,
    });
    await page.waitForTimeout(3500);
    const now = (await page.evaluate(text('turn'))) as string;
    await page.goto(URL0);
    await page.getByTestId('title-screen').waitFor({ timeout: 60_000 });
    await ready(page);
    await throttle(page);
    await page.waitForTimeout(1500);
    await wait(
      page,
      'Continue from the title',
      `${text('turn')}.startsWith(${JSON.stringify(now.split(' · ')[0])})`,
      () => page.getByTestId('title-continue').click(),
      {
        round: r,
        limit: 120_000,
        quiet: 700,
      },
    );
    await c.close();
  }
}

/** A stretch of time on the map: pictures a second, the work for each, processor use, and the split. */
async function stretch(page: Page, name: string, act: () => Promise<void>, ms: number) {
  await page.evaluate(() => (window as unknown as Win).__s4.reset());
  if (trace) await browser.startTracing(page, { categories: CATEGORIES });
  await page.evaluate(() => performance.mark('s4a:stretch'));
  const h = trace ? null : heat(ms);
  await act();
  await page.evaluate(() => performance.mark('s4b:stretch'));
  const g = await frameStats(page);
  const load = await h;
  const row: Row = {
    part,
    game: gameName,
    name,
    round: 0,
    ms: null,
    settledMs: null,
    extra: { ...g, ...(load ? { heat: load } : {}), map: mapKind, graphics },
  };
  if (trace) {
    const t = readTrace(await browser.stopTracing(), dist, 'page');
    const w = t.waits.find((x) => x.name === 'stretch');
    if (w) {
      row.split = withoutName(w);
    }
  }
  rows.push(row);
  console.log(
    `${name.padEnd(30)} ${JSON.stringify(g)}${load ? ` heat ${JSON.stringify(load)}` : ''}`,
  );
  if (row.split) {
    const per = (v: number) => Math.round((v * 100) / Math.max(1, g.pictures)) / 100;
    console.log(
      `    page, ms a picture: ${Object.entries(row.split.page)
        .slice(0, 9)
        .map(([k, v]) => `${k} ${per(v)}`)
        .join(', ')}`,
    );
    console.log(
      `    ${row.split.pageTop
        .slice(0, 26)
        .map(([k, v]) => `${k} ${per(v)}`)
        .join(' · ')}`,
    );
  }
}

/** Moving the map: panning, zooming, turning and standing still. */
async function partMap(page: Page, f: Facts | null) {
  const home = f ? placeOf(f.towns[0]!)! : placeOf('constantinople')!;
  const canvas = page.locator('canvas[aria-label="World map"]');
  const measure = (name: string, act: () => Promise<void>, ms = 4000) =>
    stretch(page, name, act, ms);
  const hold =
    (key: string, ms = 4000) =>
    async () => {
      await canvas.focus();
      await page.keyboard.down(key);
      await page.waitForTimeout(ms);
      await page.keyboard.up(key);
    };
  const zoomBoth = async () => {
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, i < 20 ? -160 : 160);
      await page.waitForTimeout(90);
    }
  };
  const zooms: [string, number][] = [
    ['far', 4],
    ['middle', 10],
    ['near', 24],
    ['close', 45],
  ];
  for (const [z, p] of zooms) {
    if (only && !only.split(',').includes(z)) continue;
    await centre(page, home.col, home.row, p);
    await page.waitForTimeout(2000);
    await measure(`still, ${z}`, () => page.waitForTimeout(4000));
    await measure(`move, ${z}`, hold('a'));
    await centre(page, home.col, home.row, p);
    await page.waitForTimeout(800);
    await measure(`turn, ${z}`, hold(']'));
  }
  if (!only || only.includes('zoom')) {
    await centre(page, home.col, home.row, 4);
    await page.waitForTimeout(800);
    await page.mouse.move(720, 450);
    await measure('zoom in and out', zoomBoth);
  }
  if (!only || only.includes('views'))
    for (const [v, key] of [
      ['political', 'p'],
      ['faith', 'q'],
      ['trade', 'r'],
    ] as const) {
      await centre(page, home.col, home.row, 10);
      await canvas.focus();
      await wait(
        page,
        `switch to the ${v} view`,
        'performance.now() - window.__s4.t0 > 30',
        () => page.keyboard.press(key),
        { on: 'keydown', quiet: 400, limit: 15_000 },
      );
      await measure(`${v} view: still`, () => page.waitForTimeout(4000));
      await measure(`${v} view: move`, hold('a'));
      if (v === 'trade') {
        await centre(page, home.col, home.row, 4);
        await page.waitForTimeout(800);
        await page.mouse.move(720, 450);
        await measure('trade view: zoom in and out', zoomBoth);
        await canvas.focus();
      }
      await page.keyboard.press(key);
      await page.waitForTimeout(500);
    }
}

/** What standing still costs: with the map open, behind a window, and with the tab hidden. */
async function partStill(page: Page, f: Facts | null) {
  const home = f ? placeOf(f.towns[0]!)! : placeOf('constantinople')!;
  const show = (name: string) =>
    stretch(page, name, () => page.waitForTimeout(trace ? 4000 : 8000), trace ? 4000 : 8000);
  await centre(page, home.col, home.row, 10);
  await page.waitForTimeout(2500);
  await show('still, middle distance');
  await centre(page, home.col, home.row, 30);
  await page.waitForTimeout(2500);
  await show('still, close');
  await page.getByTestId('encyclopedia-button').click();
  await page.waitForTimeout(1500);
  await show('a window covers the map');
  await page.keyboard.press('Escape');
}

/** Two players on one computer: the hand-over and the next player's view. */
async function partHotseat() {
  const c = await newContext();
  const page = await c.newPage();
  await page.goto(`${URL0}?notitle=1`);
  await page.getByTestId('start-game').waitFor({ timeout: 60_000 });
  await ready(page);
  await throttle(page);
  await page.getByTestId('faction-byzantium').check();
  await page.getByTestId('humans').selectOption('2');
  await page.getByTestId('hotseat-2').selectOption('fatimids');
  await page.getByTestId('start-game').click();
  await page.waitForFunction(`${text('turn')}.startsWith('Turn 0')`, undefined, {
    timeout: 60_000,
  });
  await page.waitForTimeout(3000);
  for (let r = 0; r < rounds; r++)
    for (const who of ['first', 'second']) {
      await clearCards(page);
      await wait(
        page,
        `hand over after the ${who} player`,
        here('handover'),
        () => page.getByTestId('end-turn').click(),
        { round: r, limit: 60_000, quiet: 500 },
      );
      await wait(
        page,
        'next player takes over',
        gone('handover'),
        () => page.getByTestId('handover-ready').click(),
        { round: r, quiet: 500 },
      );
    }
  await c.close();
}

/** Two players online, through the stand-in relay on this computer. */
async function partOnline() {
  const relayPort = 8793;
  const relay = spawn('npx', ['tsx', 'tools/relay-local.ts'], {
    cwd: ROOT,
    env: { ...process.env, RELAY_PORT: String(relayPort) },
    stdio: 'ignore',
    detached: true,
  });
  try {
    await new Promise((r) => setTimeout(r, 2500));
    const base = `${URL0}?relay=${encodeURIComponent(`ws://localhost:${relayPort}`)}`;
    const hc = await newContext();
    const host = await hc.newPage();
    await host.goto(base);
    await host.getByTestId('title-screen').waitFor({ timeout: 60_000 });
    await ready(host);
    await host.getByTestId('title-multiplayer').click();
    await host.getByTestId('mp-host').click();
    await host.getByTestId('mp-host-name').fill('Ada');
    await host.getByTestId('mp-host-go').click();
    const code = (await host
      .getByTestId('mp-invite-code')
      .textContent({ timeout: 30_000 }))!.trim();
    const gc = await newContext();
    const guest = await gc.newPage();
    await guest.goto(`${base}&join=${code}`);
    await ready(guest);
    await guest.getByTestId('mp-name').fill('Bea');
    await guest.getByTestId('mp-join-go').click();
    await guest.getByTestId('mp-lobby').waitFor({ timeout: 30_000 });
    await host.getByTestId('realm-byzantium').click();
    await guest.getByTestId('realm-fatimids').click();
    await host.waitForTimeout(800);
    await wait(
      host,
      'online: start the game',
      `${text('turn')}.startsWith('Turn 0')`,
      () => host.getByTestId('chooser-start').click(),
      { quiet: 700 },
    );
    await guest.waitForFunction(`${text('turn')}.startsWith('Turn 0')`, undefined, {
      timeout: 60_000,
    });
    await host.waitForTimeout(2000);
    for (let r = 0; r < rounds; r++) {
      await clearCards(host);
      await clearCards(guest);
      const before = await host.evaluate(text('turn'));
      await guest.getByTestId('end-turn').click();
      await host.waitForTimeout(600);
      await wait(
        host,
        'online: last player ends the turn',
        `${text('turn')} !== ${JSON.stringify(before)}`,
        () => host.getByTestId('end-turn').click(),
        { round: r, quiet: 900 },
      );
      await host.waitForTimeout(1500);
    }
    // The guest loses the page and comes back by the invitation: opening the page, then the game.
    for (let r = 0; r < Math.min(2, rounds); r++) {
      const t0 = Date.now();
      await guest.goto(`${base}&join=${code}`);
      await ready(guest);
      await guest.getByTestId('mp-name').fill('Bea');
      console.log(`the guest's page is ready again after ${Date.now() - t0} ms`);
      await wait(
        guest,
        'online: come back into the game',
        `${text('turn')}.startsWith('Turn')`,
        () => guest.getByTestId('mp-join-go').click(),
        { round: r, limit: 60_000, quiet: 900 },
      );
      await guest.waitForTimeout(800);
    }
    await hc.close();
    await gc.close();
  } finally {
    if (relay.pid) process.kill(-relay.pid);
  }
}

/** Battle preview, battle page, event cards and film scenes. */
async function partBattle(page: Page, f: Facts | null) {
  const ids = (
    JSON.parse(readFileSync(join(ROOT, 'data/crises/crises.json'), 'utf8')) as { id: string }[]
  ).map((x) => x.id);
  for (let i = 0, shown = 0; i < ids.length && shown < rounds; i++) {
    const row = await wait(
      page,
      'event card',
      here('story'),
      { js: `window.__anno.crisis(${JSON.stringify(ids[i])})` },
      { round: shown, limit: 1500 },
    );
    if (row.ms === null) rows.splice(rows.indexOf(row), 1);
    else shown++;
    await clearCards(page);
    await deselect(page);
  }
  for (let r = 0; r < rounds; r++) {
    await wait(
      page,
      'wonder card',
      here('wonder-moment'),
      { js: `window.__anno.wonder('hagia_sophia')` },
      { round: r, limit: 10_000 },
    );
    await clearCards(page);
  }
  // The battle page, of a made-up battle (the shape of tools/battle-shots.ts).
  for (let r = 0; r < rounds; r++) {
    const me = f?.me ?? 'byzantium';
    const unit = (u: string, men: number, lost: number) => ({ unit: u, men, lost });
    const rec = {
      type: 'Battle',
      tile: 123 * 1440 + 816,
      attacker: 'bulgaria',
      defender: me,
      attackerArmy: null,
      defenderArmy: null,
      settlement: null,
      kind: 'field',
      winner: 'defender',
      decisive: true,
      rounds: 5,
      attackerUnits: [
        unit('sc_levy_spearmen', 1200, 610),
        unit('sc_archers', 400, 150),
        unit('sc_druzhina_cavalry', 500, 260),
      ],
      defenderUnits: [
        unit('bc_skoutatoi', 1000, 220),
        unit('bc_toxotai', 400, 40),
        unit('bc_kataphraktoi', 300, 60),
      ],
      strength: [
        [21000, 24000],
        [18500, 22800],
        [15600, 21500],
        [12100, 20600],
        [8200, 19900],
        [0, 19400],
      ].map(([attacker, defender]) => ({ attacker, defender })),
      events: [
        { kind: 'volleys', side: 'defender', round: 1 },
        { kind: 'rout', side: 'attacker', round: 5 },
      ],
      outcome: 'retreat',
    };
    await wait(
      page,
      'battle page',
      here('battle-report'),
      { js: `window.__anno.showBattle(${JSON.stringify(rec)}, '${me}', 14)` },
      { round: r, limit: 6000, quiet: 1500 },
    );
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
  }
  // A film scene: the camera flies to the place while the caption shows.
  for (let r = 0; r < rounds; r++) {
    const place = f ? f.towns[r + 4]! : ['thessalonike', 'nicaea', 'antioch'][r]!;
    const me = f?.me ?? 'byzantium';
    await wait(
      page,
      'film scene shows',
      here('cinematic'),
      {
        js: `window.__anno.cinematic([{ type: 'TierUp', settlementId: '${place}', owner: '${me}', tier: 5 }])`,
      },
      { round: r, limit: 6000, quiet: 3500 },
    );
    await clearCards(page);
    await page.waitForTimeout(600);
  }
  // An attack: the realm goes to war with a neighbour and an army beside one of its towns looks at it.
  if (f) {
    const target = Object.keys(f.owners).filter(
      (id) => f.owners[id] !== f.me && f.owners[id] !== 'independent' && placeOf(id),
    );
    const pairs = f.armies
      .flatMap((a) =>
        target.map((id) => {
          const p = placeOf(id);
          return p
            ? {
                a,
                id,
                d: Math.max(
                  Math.abs((a.tile % COLS) - p.col),
                  Math.abs(Math.floor(a.tile / COLS) - p.row),
                ),
              }
            : null;
        }),
      )
      .filter((x) => x !== null)
      .sort((x, y) => x.d - y.d)
      .slice(0, 6);
    console.log('nearest enemy towns:', pairs.map((x) => `${x.a.id}→${x.id} ${x.d}`).join(', '));
    for (const [r, x] of pairs.entries()) {
      if (r >= rounds) break;
      const p = placeOf(x.id)!;
      await page.evaluate(
        (cmd) =>
          (window as unknown as { __anno: { send(c: object): Promise<unknown> } }).__anno.send(cmd),
        { type: 'DeclareWar', factionId: f.me, target: f.owners[x.id]! },
      );
      await page.waitForTimeout(700);
      await clearCards(page);
      await pickFromList(page, 'army', x.a.id, 'choose an army in the list', r);
      await centre(page, p.col, p.row, 24);
      const s = await at(page, 'screenPositionOf', x.id);
      await wait(
        page,
        'battle preview',
        here('battle-dialog'),
        () => page.mouse.click(s.x, s.y, { button: 'right' }),
        { on: 'pointerup', round: r, limit: 6000 },
      );
      if (
        await page
          .getByTestId('battle-go')
          .isEnabled({ timeout: 1000 })
          .catch(() => false)
      ) {
        await wait(
          page,
          'battle: give the order',
          gone('battle-dialog'),
          () => page.getByTestId('battle-go').click(),
          { round: r, limit: 15_000 },
        );
      }
      await clearCards(page);
      await deselect(page);
    }
  }
}

/**
 * The memory of the game's worker after a clean-up: what it uses, and what the browser holds ready
 * for it. (A worker cannot tell itself; Chrome's own protocol can.)
 */
async function workerHeap(
  page: Page,
): Promise<{ workerMb: number | null; workerHeldMb: number | null }> {
  const none = { workerMb: null, workerHeldMb: null };
  const s = await page.context().newCDPSession(page);
  try {
    // (The page has small workers besides, for unpacking: the game's is the largest.)
    const ids: string[] = [];
    s.on('Target.attachedToTarget', (e) => {
      if (e.targetInfo.type === 'worker') ids.push(e.sessionId);
    });
    await s.send('Target.setAutoAttach', {
      autoAttach: true,
      waitForDebuggerOnStart: false,
      flatten: false,
    });
    await page.waitForTimeout(300);
    let n = 0;
    const waiting = new Map<number, (r: { usedSize?: number; totalSize?: number }) => void>();
    s.on('Target.receivedMessageFromTarget', (e) => {
      const m = JSON.parse(e.message) as { id?: number; result?: { usedSize?: number } };
      waiting.get(m.id ?? 0)?.(m.result ?? {});
    });
    const ask = (id: string, method: string) =>
      new Promise<{ usedSize?: number; totalSize?: number }>((ok, no) => {
        const k = ++n;
        waiting.set(k, ok);
        setTimeout(() => no(new Error(`${method}: no answer`)), 15_000);
        void s.send('Target.sendMessageToTarget', {
          sessionId: id,
          message: JSON.stringify({ id: k, method }),
        });
      });
    let best = none as { workerMb: number | null; workerHeldMb: number | null };
    const mb = (x: number | undefined) => Math.round((x ?? 0) / 1048576);
    for (const id of ids) {
      await ask(id, 'HeapProfiler.collectGarbage');
      const u = await ask(id, 'Runtime.getHeapUsage');
      if (mb(u.usedSize) >= (best.workerMb ?? 0))
        best = { workerMb: mb(u.usedSize), workerHeldMb: mb(u.totalSize) };
    }
    return best;
  } catch {
    return none;
  } finally {
    await s.detach().catch(() => {});
  }
}

/** A long session: does memory grow, is the map slower at the end? */
async function partSession(page: Page, f: Facts | null) {
  const home = f ? placeOf(f.towns[0]!)! : placeOf('constantinople')!;
  const snap = async (name: string) => {
    await centre(page, home.col, home.row, 14);
    await page.waitForTimeout(1500);
    const mem = await page.evaluate(() => {
      (globalThis as { gc?: () => void }).gc?.();
      const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      const S = (window as unknown as Win).__s4;
      return {
        pageMb: Math.round((m?.usedJSHeapSize ?? 0) / 1048576),
        nodes: document.getElementsByTagName('*').length,
        sentToChipMb: Math.round(S.bufferBytes / 1048576),
      };
    });
    const { workerMb, workerHeldMb } = await workerHeap(page);
    const s = await browser.newBrowserCDPSession();
    const info = (await s.send('SystemInfo.getProcessInfo')) as {
      processInfo: { type: string; id: number }[];
    };
    await s.detach();
    const { execSync } = await import('node:child_process');
    const rss: Record<string, number> = {};
    for (const p of info.processInfo) {
      try {
        rss[p.type] = Math.max(
          rss[p.type] ?? 0,
          Math.round(Number(execSync(`ps -o rss= -p ${p.id}`).toString()) / 1024),
        );
      } catch {
        /* gone */
      }
    }
    await page.evaluate(() => (window as unknown as Win).__s4.reset());
    await page.locator('canvas[aria-label="World map"]').focus();
    await page.keyboard.down('a');
    await page.waitForTimeout(3000);
    await page.keyboard.up('a');
    const g = await frameStats(page);
    rows.push({
      part,
      game: gameName,
      name,
      round: 0,
      ms: null,
      settledMs: null,
      extra: { ...mem, workerMb, workerHeldMb, rss, ...g },
    });
    console.log(
      `${name.padEnd(26)} ${JSON.stringify({ ...mem, workerMb, workerHeldMb, rss })} · map ${JSON.stringify(g)}`,
    );
  };
  await snap('at the start');
  // (`--every 4`: look at the memory after every fourth turn.)
  const every = Number(arg('every', '15'));
  const times: number[] = [];
  for (let i = 1; i <= turns; i++) {
    await clearCards(page);
    const before = await page.evaluate(text('turn'));
    const t0 = Date.now();
    await page.getByTestId('end-turn').click();
    await page.waitForFunction(
      `${text('turn')} !== ${JSON.stringify(before)} && !document.querySelector('${T('end-turn')}')?.disabled`,
      undefined,
      { timeout: 120_000, polling: 'raf' },
    );
    times.push(Date.now() - t0);
    await page.waitForTimeout(500);
    // Something to look at between turns: a window and a flight over the map.
    if (i % 3 === 0) {
      const [, button] = WINDOWS[(i / 3) % WINDOWS.length]!;
      await clearCards(page);
      await page
        .getByTestId(button)
        .click({ timeout: 3000 })
        .catch(() => {});
      await page.waitForTimeout(300);
      await page.keyboard.press('Escape');
      const p = placeOf((f?.towns ?? ['constantinople'])[i % (f?.towns.length ?? 1)]!)!;
      await centre(page, p.col, p.row, 20);
    }
    if (i % every === 0) {
      await clearCards(page);
      await snap(`after ${i} turns`);
      console.log(`   turns: ${times.slice(-every).join(' ')}`);
    }
  }
}

// ---------------------------------------------------------------------------------------------

async function inGame(run: (page: Page, f: Facts | null) => Promise<void>, settings = {}) {
  const c = await newContext(settings);
  const page = await c.newPage();
  page.setDefaultTimeout(6000);
  page.on('pageerror', (e) => console.log('page error:', e.message));
  const f = await enter(page);
  if (f)
    console.log(
      `${f.me}: turn ${f.turn}, ${f.towns.length} towns, ${f.armies.length} armies, ${f.agents.length} agents, ${f.fleets.length} fleets`,
    );
  await watchButton(page);
  await run(page, f);
  await c.close();
}

if (!existsSync(join(dist, 'index.html'))) throw new Error(`no build in ${dist}`);
await launch();
try {
  if (part === 'open') await partOpen();
  else if (part === 'newgame') await partNewGame();
  else if (part === 'load') await partLoad();
  else if (part === 'select') await inGame(partSelect);
  else if (part === 'orders') await inGame(partOrders);
  else if (part === 'windows') await inGame(partWindows);
  else if (part === 'endturn') await inGame(partEndTurn);
  else if (part === 'map') await inGame(partMap);
  else if (part === 'still') await inGame(partStill);
  else if (part === 'battle') await inGame(partBattle);
  else if (part === 'hotseat') await partHotseat();
  else if (part === 'online') await partOnline();
  else if (part === 'session') await inGame(partSession);
  else throw new Error(`unknown part ${part}`);
} finally {
  if (out) {
    mkdirSync(dirname(resolve(out)), { recursive: true });
    writeFileSync(out, JSON.stringify(rows, null, 1));
  }
  // The middle of the rounds, wait by wait.
  const names = [...new Set(rows.filter((r) => r.ms !== null).map((r) => r.name))];
  console.log(
    `\n${part} · ${gameName} · ${mapKind} · ${graphics}${cpu > 1 ? ` · processor ÷${cpu}` : ''}${trace ? ' · recorded (slower than life)' : ''}`,
  );
  for (const n of names) {
    const of = rows.filter((r) => r.name === n && r.ms !== null);
    const s = (k: 'ms' | 'settledMs') => of.map((r) => r[k] ?? 0).sort((a, b) => a - b);
    const m = s('ms');
    const q = s('settledMs');
    console.log(
      `  ${n.padEnd(36)} ${Math.round(m[Math.floor(m.length / 2)]!)} ms (${Math.round(m[0]!)}–${Math.round(m[m.length - 1]!)}) · quiet ${Math.round(q[Math.floor(q.length / 2)]!)} · ×${of.length}`,
    );
  }
  await browser.close();
  server.httpServer.close();
}
process.exit(0);
