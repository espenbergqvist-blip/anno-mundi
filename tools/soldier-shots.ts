/**
 * npx tsx tools/soldier-shots.ts --dist <build> --out <folder> [--do pictures,moves,feet,counts]
 *   [--set ranks,rosters,parade,places,crowds,states,agents] [--only name,name…] [--port n]
 * Pictures, movement sheets and counts by which the soldiers on the map are judged
 * (`docs/SOLDIERS_PROMPT.md`, step 1). Works on any finished build, old or new, and always shows the
 * same armies at the same second (`lib/soldierScenes.ts`, `lib/soldierPage.ts`).
 *
 *   pictures  one JPEG of 1600 x 900 for each scene, drawn at twice as many points, as on the
 *             owner's screen, so a soldier is as large in it as he is on that screen
 *   moves     contact sheets of 30 stills round the army, at true size (dust and tracks: at half)
 *   feet      how far feet slide over the ground: `feet.json`, and the soles as seen from below
 *   counts    triangles, drawing calls, bytes and building time of armies: `counts.json`
 *
 * --graphics high|medium|low   --colour-blind   --calm (less motion asked for)   --names (names and
 * borders drawn)   --no-signs (no flags, plates and emblems: for the naming test)   --prefix text
 * --turn degrees (armies face this way instead of east: -90 is towards the camera)   --large (save all
 * the points of a sharp screen: twice as wide)
 * --list (only names the scenes)   --prove (feet: the figures are nailed down, so none may slide)
 *
 * What the tool expects of the figures, now and later: an army's own group stands at its place in the
 * scene; its flag is `userData.flag`, and whatever else tells its owner apart (plates are sprites)
 * has `userData.sign`. Things on the ground that are not feet are transparent or have
 * `userData.notFeet`.
 */
import type { Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { ArmyMarker } from '@anno/render';
import { ROOT } from './lib/loadData.ts';
import { mapPages, pptAt, SCREEN, twoPictures, whole } from './lib/mapPage.ts';
import { hookInto, hooks, type Counts, type Track } from './lib/soldierPage.ts';
import {
  COUNTS,
  MOVES,
  RANKS,
  ROSTERS,
  SHOTS,
  townMarkers,
  WALK_FROM,
  WALKS,
  type Army,
  type Move,
  type Shot,
  type Winter,
} from './lib/soldierScenes.ts';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : null;
};
const given = (name: string) => process.argv.includes(`--${name}`);
const DIST = arg('dist');
const OUT = resolve(arg('out') ?? join(ROOT, 'test-results/soldiers'));
const DO = arg('do')?.split(',') ?? ['pictures', 'moves', 'feet', 'counts'];
const SETS = arg('set')?.split(',');
const ONLY = arg('only')?.split(',');
const PREFIX = arg('prefix') ?? '';
const wanted = (name: string) => !ONLY || ONLY.some((o) => name === o || name.startsWith(`${o}_`));

interface View {
  centerOn(c: number, r: number, p: number): void;
  debugGfx(o: Record<string, unknown>): void;
  debugArmies(): { id: string; x: number; z: number }[];
  setArmies(l: object[]): void;
  setAgents(l: object[]): void;
  setMarkers(l: object[]): void;
  setSelectedArmy(id: string | null): void;
  setSeason(s: string): void;
  setSnow(l: { north: number; south: number }): void;
}
type Win = { __anno: { view: View } };

/** Scenes have their own second, 100 apart, so that what goes by the clock is the same every time. */
const secondOf = (i: number) => 1000 + i * 100;
const ids = (armies: readonly Army[]) => armies.map((a, i) => ({ id: `shot_army_${i}`, ...a }));
const TOWNS = townMarkers();

/** The scene: season, towns, armies. What is not mentioned is taken away. */
interface Stage {
  armies: readonly object[];
  agents?: readonly object[];
  winter?: Winter | undefined;
  siege?: string | undefined;
  bare?: boolean | undefined;
  selected?: number | undefined;
  /** Clouds, water and cloth stand still at second 100. */
  still: boolean;
}
let towns: 'none' | 'all' | '' = '';
const gfxOf = (still: boolean) => ({
  fog: false,
  clouds: false,
  still: still ? 100 : null,
  ...(given('names') ? {} : { names: false, borders: false }),
});

async function look(page: Page, col: number, row: number, dist: number): Promise<void> {
  await page.evaluate(
    ([c, r, p]) => (window as unknown as Win).__anno.view.centerOn(c - 0.5, r - 0.5, p),
    [col, row, pptAt(dist)] as const,
  );
}

async function stage(page: Page, s: Stage): Promise<void> {
  const want = s.bare ? 'none' : 'all';
  if (towns !== want) {
    await page.evaluate(
      (l) => (window as unknown as Win).__anno.view.setMarkers(l),
      want === 'all' ? TOWNS : [],
    );
    towns = want;
  }
  await page.evaluate(
    ([s, gfx]) => {
      const v = (window as unknown as Win).__anno.view;
      v.setSeason(s.winter ? 'winter' : 'summer');
      v.setSnow(
        s.winter ? { north: s.winter === 'cold' ? 20 : 10, south: -1 } : { north: -1, south: 10 },
      );
      v.debugGfx({ siege: s.siege ?? null, siegeWorks: 80 });
      v.setArmies([...s.armies]);
      v.setAgents([...(s.agents ?? [])]);
      v.setSelectedArmy(s.selected === undefined ? null : `shot_army_${s.selected}`);
      v.debugGfx(gfx);
    },
    [s, gfxOf(s.still)] as const,
  );
}

let unfinished = 0;
const began = Date.now();
const clock = () => `${Math.round((Date.now() - began) / 1000)} s`;
/** Waits for the whole picture, and stops the clock at the scene's own second. */
async function settle(page: Page, name: string, second: number, still: boolean): Promise<void> {
  if (!(await whole(page)) && !(await whole(page))) {
    unfinished++;
    console.error(`NOT WHOLE: ${name}`);
  }
  // (Ways and ships are set out about once a second.)
  await page.waitForTimeout(1100);
  await whole(page);
  const at = await hooks(page).hold(second * 1000);
  if (at !== second * 1000) console.error(`LATE: ${name} at ${(at / 1000).toFixed(1)} s`);
  await page.evaluate((g) => (window as unknown as Win).__anno.view.debugGfx(g), gfxOf(still));
  if (given('no-signs')) await hooks(page).signs(false);
  await twoPictures(page);
  await twoPictures(page);
}

// ---- pictures ----

async function pictures(page: Page, list: readonly Shot[]): Promise<void> {
  // (Everything comes for the first time in the first, and takes its time.)
  const first = list[0];
  if (first) {
    await look(page, first.at[0], first.at[1], first.dist);
    await stage(page, { ...first, armies: ids(first.armies), still: true });
    await whole(page);
  }
  for (const s of list) {
    await look(page, s.at[0], s.at[1], s.dist);
    await stage(page, { ...s, armies: ids(s.armies), still: true });
    await whole(page);
    if (arg('turn')) await hooks(page).turn(Number(arg('turn')));
    await settle(
      page,
      s.name,
      s.set === 'ranks'
        ? 100 + RANKS.indexOf(s) * 20
        : s.set === 'rosters'
          ? 200 + ROSTERS.indexOf(s) * 20
          : secondOf(SHOTS.indexOf(s)),
      true,
    );
    await page.screenshot({
      path: join(OUT, `${PREFIX}${s.name}.jpg`),
      scale: given('large') ? 'device' : 'css',
      type: 'jpeg',
      quality: 90,
    });
    await hooks(page).release();
    console.log(`${clock()} ${s.name}`);
  }
}

// ---- movement ----

const STEPS = 30;
/** What is cut out round the army, at true size, and how the stills lie on a sheet. */
const CUT = { width: 480, height: 270 };
const COLS = 5;

/** Lays stills out on a sheet, in a page of its own. */
async function sheet(desk: Page, stills: { data: Buffer; text: string }[], file: string) {
  const made = await desk.evaluate(
    async ([stills, cut, cols]) => {
      const c = new OffscreenCanvas(cut.width * cols, cut.height * Math.ceil(stills.length / cols));
      const ctx = c.getContext('2d')!;
      ctx.font = '600 14px sans-serif';
      for (const [i, s] of stills.entries()) {
        const img = new Image();
        img.src = `data:image/png;base64,${s.data}`;
        await img.decode();
        const [x, y] = [(i % cols) * cut.width, Math.floor(i / cols) * cut.height];
        ctx.drawImage(img, x, y, cut.width, cut.height);
        ctx.fillStyle = '#000a';
        ctx.fillRect(x, y, ctx.measureText(s.text).width + 12, 21);
        ctx.fillStyle = '#fff';
        ctx.fillText(s.text, x + 6, y + 15);
        ctx.strokeStyle = '#111';
        ctx.strokeRect(x + 0.5, y + 0.5, cut.width - 1, cut.height - 1);
      }
      const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.88 });
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let text = '';
      for (const b of bytes) text += String.fromCharCode(b);
      return btoa(text);
    },
    [stills.map((s) => ({ data: s.data.toString('base64'), text: s.text })), CUT, COLS] as const,
  );
  writeFileSync(file, Buffer.from(made, 'base64'));
}

const where = (page: Page, id: string) =>
  page.evaluate(
    (i) => (window as unknown as Win).__anno.view.debugArmies().find((a) => a.id === i)!,
    id,
  );
/** Sends an army that stands at `from` over these squares, by the order the game would give. */
const march = (page: Page, a: Partial<ArmyMarker>, from: number[], route: readonly number[][]) =>
  page.evaluate(
    ([a, trail]) => {
      const end = trail.at(-1)!;
      (window as unknown as Win).__anno.view.setArmies([
        {
          ...a,
          id: 'shot_army_0',
          col: end[0],
          row: end[1],
          trail: trail.map(([col, row]) => ({ col, row })),
        },
      ]);
    },
    [a, [from, ...route]] as const,
  );

async function film(page: Page, desk: Page, m: Move): Promise<void> {
  const h = hooks(page);
  const at = m.camera === 'with' ? m.from : m.camera;
  await look(page, at[0] + 0.5, at[1] + 0.5, m.dist);
  await stage(page, {
    armies: [{ ...m.army, id: 'shot_army_0', col: m.from[0], row: m.from[1] }],
    winter: m.winter,
    bare: true,
    still: m.zoomTo !== undefined,
  });
  await settle(page, m.name, secondOf(SHOTS.length + MOVES.indexOf(m)), m.zoomTo !== undefined);
  if (m.route.length) await march(page, m.army, m.from, m.route);
  // (Dust and tracks come from every picture of a march, so none of it is skipped.)
  const play = async (sec: number) => {
    for (let t = 0; t < sec - 1e-6; t += 1 / 30) await h.advance(1000 * Math.min(1 / 30, sec - t));
  };
  await play(m.begin);
  const wide = m.wide ? 2 : 1;
  const stills: { data: Buffer; text: string }[] = [];
  for (let i = 0; i < STEPS; i++) {
    if (i) await play(m.step);
    let dist = m.dist;
    if (m.zoomTo) {
      dist = m.dist * (m.zoomTo / m.dist) ** (i / (STEPS - 1));
      await look(page, at[0] + 0.5, at[1] + 0.5, dist);
    } else if (m.camera === 'with') {
      const p = await where(page, 'shot_army_0');
      await look(page, p.x, p.z, dist);
    }
    // (With the clock stopped everything that is missing is built in the next pictures.)
    await twoPictures(page);
    for (let k = 0; k < (m.zoomTo ? 6 : 2); k++) await twoPictures(page);
    const data = await page.screenshot({
      scale: 'css',
      clip: {
        x: (SCREEN.width - CUT.width * wide) / 2,
        y: (SCREEN.height - CUT.height * wide) / 2 - (m.zoomTo ? 0 : 12),
        width: CUT.width * wide,
        height: CUT.height * wide,
      },
    });
    const t = m.begin + i * m.step;
    stills.push({ data, text: m.zoomTo ? `distance ${dist.toFixed(1)}` : `${t.toFixed(2)} s` });
  }
  await sheet(desk, stills, join(OUT, `${PREFIX}move_${m.name}.jpg`));
  await h.release();
  console.log(`${clock()} move_${m.name}`);
}

// ---- feet ----

const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;
const share = (l: number[], k: number) =>
  [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(l.length * k))] ?? 0;
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
/** Armies are twice their own size this near, and a person is 0.092 tall. */
const NEAR = { dist: 5, scale: 2 };
const PERSON = 0.092 * NEAR.scale;

async function feet(page: Page): Promise<void> {
  const h = hooks(page);
  const lines: object[] = [];
  const list = WALKS.filter((w) => wanted(w.name));
  for (const w of list) {
    const route = Array.from({ length: w.tiles }, (_, i) => [WALK_FROM[0] + i + 1, WALK_FROM[1]]);
    await look(page, WALK_FROM[0] + 0.5, WALK_FROM[1] + 0.5, NEAR.dist);
    await stage(page, {
      armies: [{ ...w.army, id: 'shot_army_0', col: WALK_FROM[0], row: WALK_FROM[1] }],
      bare: true,
      still: false,
    });
    const k = SHOTS.length + MOVES.length + WALKS.indexOf(w);
    await settle(page, `feet ${w.name}`, secondOf(k), false);
    await march(page, w.army, [...WALK_FROM], route);
    // From the middle of the march on, where it is steady: a second of it, in steps of 1/240.
    const sec = Math.min(4, Math.max(1, w.tiles * 0.32));
    const lead = sec * 0.25;
    for (let t = 0; t < lead; t += 1 / 30) await h.advance(1000 / 30);
    const steps = Math.round(Math.min(1, sec * 0.5) * 240);
    const f = await h.feet('shot_army_0', steps, 1000 / 240, NEAR.scale, given('prove'));
    await h.release();
    // A foot is down when it stays so for a moment.
    const downs = f.tracks.filter((t: Track) => t.sec >= 0.03);
    const slid = downs.map((t) => t.slid / PERSON);
    const line = {
      walk: w.name,
      tilesPerSecond: round(f.speed),
      // 1: whatever touches the ground goes along with the army, as with statues. 0: no sliding.
      slide: round(f.slide),
      timesDown: downs.length,
      secondsDown: round(median(downs.map((t) => t.sec)), 3),
      // In heights of a soldier.
      slidMedian: round(median(slid)),
      slidWorst10th: round(share(slid, 0.9)),
      groundRose: round(f.ground[1] - f.ground[0], 3),
      soles: Math.round(f.area),
    };
    lines.push(line);
    console.log(JSON.stringify(line));
    f.pictures
      .slice(0, 1)
      .forEach((p) =>
        writeFileSync(
          join(OUT, `${PREFIX}soles_${w.name}.png`),
          Buffer.from(p.slice(p.indexOf(',') + 1), 'base64'),
        ),
      );
  }
  writeFileSync(join(OUT, `${PREFIX}feet.json`), `${JSON.stringify(lines, null, 1)}\n`);
}

// ---- counts ----

async function counts(page: Page): Promise<void> {
  const h = hooks(page);
  const lines: object[] = [];
  const set = (armies: readonly object[]) =>
    page.evaluate((l) => (window as unknown as Win).__anno.view.setArmies([...l]), armies);
  const list = COUNTS.filter((c) => !ONLY || ONLY.some((o) => c.name.includes(o)));
  for (const c of list) {
    await look(page, c.at[0], c.at[1], c.dist);
    await stage(page, { armies: [], still: true });
    await settle(
      page,
      c.name,
      secondOf(SHOTS.length + MOVES.length + WALKS.length + COUNTS.indexOf(c)),
      true,
    );
    const without: Counts = await h.counts();
    // With the clock stopped everything in reach is built in one picture, which is timed: once with
    // colours never seen before, and once more with what may have been kept from the time before.
    const builds: { first: number; again: number }[] = [];
    const quiet: number[] = [];
    for (let n = 0; n < 7; n++) {
      await set([]);
      await twoPictures(page);
      await twoPictures(page);
      await h.work();
      await twoPictures(page);
      quiet.push(...(await h.work()).filter((x) => x > 0.2));
      const tint = (hex: string) =>
        `#${((parseInt(hex.slice(1), 16) ^ ((n + 1) * 0x010201)) >>> 0).toString(16).padStart(6, '0').slice(-6)}`;
      const time = async (tag: string) => {
        await set([]);
        await twoPictures(page);
        await h.work();
        await set(
          c.armies.map((a, i) => ({ ...a, id: `count_${tag}_${i}`, color: tint(a.color!) })),
        );
        await twoPictures(page);
        await twoPictures(page);
        return Math.max(...(await h.work()));
      };
      builds.push({ first: await time(`a${n}`), again: await time(`b${n}`) });
    }
    await set(ids(c.armies));
    await twoPictures(page);
    await twoPictures(page);
    const withThem: Counts = await h.counts();
    await h.release();
    const more = Object.fromEntries(
      (Object.keys(without) as (keyof Counts)[]).map((k) => [k, withThem[k] - without[k]]),
    ) as unknown as Counts;
    const still = median(quiet);
    const line = {
      scene: c.name,
      armies: c.armies.length,
      triangles: more.trianglesPlain,
      trianglesWithShadows: more.triangles,
      calls: more.callsPlain,
      callsWithShadows: more.calls,
      shapeKB: Math.round(more.shapeBytes / 1024),
      textureKB: Math.round(more.textureBytes / 1024),
      shapes: more.shapes,
      textures: more.textures,
      buildMs: round(Math.min(...builds.map((b) => b.first)) - still, 1),
      buildAgainMs: round(Math.min(...builds.map((b) => b.again)) - still, 1),
      wholePicture: { triangles: withThem.triangles, calls: withThem.calls },
    };
    lines.push(line);
    console.log(JSON.stringify(line));
  }
  writeFileSync(join(OUT, `${PREFIX}counts.json`), `${JSON.stringify(lines, null, 1)}\n`);
}

// ---- all of it ----

const shots = [
  ...(SETS?.includes('ranks') || ONLY ? RANKS : []),
  ...(SETS?.includes('rosters') || ONLY ? ROSTERS : []),
  ...SHOTS,
].filter((s) => (!SETS || SETS.includes(s.set)) && wanted(s.name));
const moves = MOVES.filter((m) => wanted(m.name));
if (given('list')) {
  console.log(shots.map((s) => s.name).join('\n'));
  console.log(moves.map((m) => `move ${m.name}`).join('\n'));
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });
const pages = await mapPages(Number(arg('port') ?? 4460), DIST ? resolve(DIST) : null);
hookInto(pages.browser, given('calm'));
try {
  const desk = await pages.browser.newPage();
  const page = await pages.open({
    sharp: 2,
    bare: !given('names'),
    fronts: false,
    settings: { graphics: arg('graphics') ?? 'high', colourBlind: given('colour-blind') },
  });
  // (The game's own opening can still move the camera and set out its own armies.)
  await page.waitForTimeout(2000);
  if (DO.includes('pictures')) await pictures(page, shots);
  if (DO.includes('moves')) for (const m of moves) await film(page, desk, m);
  if (DO.includes('feet')) await feet(page);
  if (DO.includes('counts')) await counts(page);
} finally {
  await pages.close();
}
if (unfinished) {
  console.error(`${unfinished} scenes were not whole.`);
  process.exitCode = 1;
}
