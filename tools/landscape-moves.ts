/**
 * npx tsx tools/landscape-moves.ts --out dir [--dist build] [--only a,b] [--pages 2] [--port n]
 *   [--stills dir] [--clouds] [--fronts] [--prove] [--names]
 * Reviewers can look at pictures but not at films: this moves the camera along fixed zooms and
 * pans, 30 steps each, and lays the pictures out as contact sheets, with a second sheet of the
 * differences between neighbours. Each difference is measured at the same places on the ground (the
 * map says where they are in both pictures), so the movement itself counts for nothing, and a place
 * that changes its looks from one step to the next stands out. Such jumps are flagged as pops, and so
 * is a step in which the picture changes twice as much as in the steps beside it.
 *
 * Every picture is whole before it is taken and the clock stands still, so this finds what changes
 * with the camera (distances at which something is switched). What appears late because it is still
 * being built while a player moves fast is not in it.
 *
 * Clouds and weather fronts are left out unless asked for. A step in which nothing at all changes means
 * that the camera did not move: that is a fault of the film, and counts as one.
 *
 * --prove: switches the trees off in one step of the first move, to show that the check sees it.
 */
import type { Page } from '@playwright/test';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './lib/loadData.ts';
import {
  mapPages,
  pptAt,
  SCREEN,
  tileAt,
  twoPictures,
  whole,
  type ShotWindow,
} from './lib/mapPage.ts';

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1]! : null;
};
const given = (name: string) => process.argv.includes(`--${name}`);
const OUT = arg('out') ?? join(ROOT, 'test-results/moves');
const STILLS = arg('stills');
const ONLY = arg('only')?.split(',');
const PAGES = Number(arg('pages') ?? 1);
const PROVE = given('prove');
const PROVE_STEP = 12;

/** A move: from one place and camera distance to another (longitude, latitude, distance). */
interface Move {
  name: string;
  from: [number, number, number];
  to: [number, number, number];
  winter?: boolean;
  /** Its steps are too long to tell a pop from a gradual change: to look at only. */
  overview?: boolean;
}
const STEPS = 30;
const MOVES: Move[] = [
  { name: 'zoom_rhine_8_330', from: [8.3, 47.6, 8], to: [8.3, 47.6, 330], overview: true },
  // (The open lands: dunes, gullies and fields fade into their own colours on the way up.)
  { name: 'zoom_sahara_8_45', from: [7, 27.5, 8], to: [7, 27.5, 45] },
  { name: 'zoom_sahara_40_130', from: [7, 27.5, 40], to: [7, 27.5, 130] },
  { name: 'zoom_steppe_8_45', from: [75, 50, 8], to: [75, 50, 45] },
  { name: 'zoom_steppe_40_130', from: [75, 50, 40], to: [75, 50, 130] },
  { name: 'zoom_china_8_45', from: [114.3, 34.2, 8], to: [114.3, 34.2, 45] },
  { name: 'zoom_china_40_130', from: [114.3, 34.2, 40], to: [114.3, 34.2, 130] },
  // (Trees change from single ones to woods in here.)
  { name: 'zoom_rhine_8_45', from: [8.3, 47.6, 8], to: [8.3, 47.6, 45] },
  { name: 'zoom_rhine_winter_8_45', from: [8.3, 47.6, 8], to: [8.3, 47.6, 45], winter: true },
  { name: 'zoom_rhine_40_130', from: [8.3, 47.6, 40], to: [8.3, 47.6, 130] },
  { name: 'zoom_amazon_40_130', from: [-66, -7, 40], to: [-66, -7, 130] },
  { name: 'zoom_norway_40_130', from: [14, 61.5, 40], to: [14, 61.5, 130] },
  { name: 'zoom_java_40_130', from: [110.5, -7.3, 40], to: [110.5, -7.3, 130] },
  { name: 'zoom_rhine_winter_40_130', from: [8.3, 47.6, 40], to: [8.3, 47.6, 130], winter: true },
  { name: 'zoom_europe_200_330', from: [14, 46, 200], to: [14, 46, 330] },
  { name: 'zoom_asia_200_330', from: [100, 32, 200], to: [100, 32, 330] },
  { name: 'pan_alps_20', from: [5.5, 46.8, 20], to: [12.5, 46.8, 20] },
  { name: 'pan_alps_winter_20', from: [5.5, 46.8, 20], to: [12.5, 46.8, 20], winter: true },
  { name: 'pan_germany_50', from: [5, 50.5, 50], to: [25, 50.5, 50] },
  { name: 'pan_amazon_65', from: [-72, -6, 65], to: [-56, -6, 65] },
  { name: 'pan_amazon_north_100', from: [-63, -14, 100], to: [-63, 2, 100] },
];

/** The places on the ground that are compared: a grid in front of the camera. */
const GRID = { across: 120, down: 80, cellAcross: 10, cellDown: 10 };

const ease = (m: Move, k: number) => {
  const mix = (a: number, b: number) => a + (b - a) * k;
  return {
    at: tileAt(mix(m.from[0], m.to[0]), mix(m.from[1], m.to[1])),
    dist: m.from[2] * (m.to[2] / m.from[2]) ** k,
  };
};
/** Column and row of every place compared between step `i - 1` and step `i`. */
function places(m: Move, i: number): [number, number][] {
  const { at, dist } = ease(m, (i - 0.5) / (STEPS - 1));
  return Array.from({ length: GRID.across * GRID.down }, (_, n) => [
    at[0] + ((n % GRID.across) / (GRID.across - 1) - 0.5) * 1.6 * dist,
    at[1] + (Math.floor(n / GRID.across) / (GRID.down - 1) - 0.62) * 1.3 * dist,
  ]);
}

interface Step {
  dist: number;
  picture: string;
  /** Where the places compared with the step before, and with the step after, are on the screen. */
  before: number[];
  after: number[];
  whole: boolean;
}

/** Screen places, rounded to whole points (x0, y0, x1, y1 …). */
const onScreen = (page: Page, list: [number, number][]) =>
  page.evaluate((l) => {
    const v = (window as unknown as ShotWindow).__anno.view;
    return l.flatMap(([c, r]) => {
      const p = v.screenPositionOfTile(c - 0.5, r - 0.5);
      return [Math.round(p.x), Math.round(p.y)];
    });
  }, list);

async function film(page: Page, m: Move, prove: boolean): Promise<Step[]> {
  const steps: Step[] = [];
  await page.evaluate((winter) => {
    const v = (window as unknown as ShotWindow).__anno.view;
    v.setSeason(winter ? 'winter' : 'summer');
    v.setSnow(winter ? { north: 10, south: -1 } : { north: -1, south: 10 });
  }, m.winter === true);
  for (let i = 0; i < STEPS; i++) {
    const { at, dist } = ease(m, i / (STEPS - 1));
    const look = {
      still: 100,
      fog: false,
      clouds: given('clouds'),
      trees: !(prove && i >= PROVE_STEP),
      ...(given('names') ? {} : { names: false, borders: false }),
    };
    await page.evaluate(
      ([c, r, p, g]) => {
        const v = (window as unknown as ShotWindow).__anno.view;
        v.centerOn(c - 0.5, r - 0.5, p);
        v.debugGfx(g);
      },
      [...at, pptAt(dist), look] as const,
    );
    let ok = await whole(page);
    if (i === 0) {
      // (The game's own opening can still move the camera: it is placed again, and looked after.)
      for (let n = 0; n < 20; n++) {
        const off = await page.evaluate(
          ([c, r, p]) => {
            const v = (window as unknown as ShotWindow).__anno.view;
            const now = v.getCamera();
            const away = Math.hypot(now.cx - c, now.cy - r) + Math.abs(now.ppt / p - 1);
            if (away > 0.6) v.centerOn(c - 0.5, r - 0.5, p);
            return away;
          },
          [...at, pptAt(dist)] as const,
        );
        if (off <= 0.6) break;
        if (n === 19) throw new Error(`${m.name}: the camera does not reach the start`);
        await page.waitForTimeout(500);
        ok = await whole(page);
      }
      // (Ways and ships are set out about once a second.)
      await page.waitForTimeout(1500);
      ok = (await whole(page)) && ok;
    }
    await page.evaluate((g) => (window as unknown as ShotWindow).__anno.view.debugGfx(g), look);
    await twoPictures(page);
    const jpeg = await page.screenshot({ type: 'jpeg', quality: 84, scale: 'css' });
    if (STILLS) {
      const n = String(i + 1).padStart(2, '0');
      writeFileSync(join(STILLS, `${m.name}_${n}_at${Math.round(dist)}.jpg`), jpeg);
    }
    steps.push({
      dist,
      picture: `data:image/jpeg;base64,${jpeg.toString('base64')}`,
      before: i ? await onScreen(page, places(m, i)) : [],
      after: i < STEPS - 1 ? await onScreen(page, places(m, i + 1)) : [],
      whole: ok,
    });
  }
  return steps;
}

interface Jump {
  step: number;
  dist: number;
  /** Mean difference of the picture, and of the place that differs most (0–255). */
  mean: number;
  most: number;
  /** Where that place is, in the picture of the later step. */
  at: [number, number];
  pop: boolean;
}
/**
 * A place has popped if it changes by so much, and by so many times what is usual in the four steps
 * before and after. (Compared with the whole move, a slow fade would count where it is fastest.)
 */
const AROUND = 4;
const LEAST = 5;
const TIMES = 2.2;
/** So large a change is a pop in any case. */
const ALWAYS = 14;
/** And the picture as a whole, which many small things that change at once add up in. */
const LEAST_MEAN = 1.5;
const TIMES_MEAN = 1.5;
/**
 * A step that changes twice as much as the steps right beside it: much of the picture changes its
 * detail at one distance, though each place may change only a little. (Smaller changes than these
 * are not seen.)
 */
const TWICE = 2;
const LEAST_BESIDE = 4;
const LEAST_MEAN_BESIDE = 1;

const median = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1] ?? 0;

/** Measures the differences in a page of its own, and lays out both sheets. */
async function judge(desk: Page, m: Move, steps: Step[]): Promise<Jump[]> {
  const measured = await desk.evaluate(
    async ([steps, grid, screen]) => {
      const W = 400;
      const H = 225;
      const looks: { data: Uint8ClampedArray; img: HTMLImageElement }[] = [];
      for (const s of steps) {
        const img = new Image();
        img.src = s.picture;
        await img.decode();
        const c = new OffscreenCanvas(W, H).getContext('2d', { willReadFrequently: true })!;
        c.imageSmoothingQuality = 'high';
        // Softened, so that a tree that shifts by a hair is no difference.
        c.filter = 'blur(1.5px)';
        c.drawImage(img, 0, 0, W, H);
        looks.push({ data: c.getImageData(0, 0, W, H).data, img });
      }
      (window as unknown as { looks: unknown }).looks = looks;
      const diffs: { x: number; y: number; d: number }[][] = [[]];
      const out: { mean: number; most: number; at: [number, number] }[] = [];
      for (let i = 1; i < steps.length; i++) {
        const a = steps[i - 1]!.after;
        const b = steps[i]!.before;
        const A = looks[i - 1]!.data;
        const B = looks[i]!.data;
        const cells = new Map<number, { n: number; sum: number; x: number; y: number }>();
        const shown: { x: number; y: number; d: number }[] = [];
        let sum = 0;
        for (let n = 0; n < a.length / 2; n++) {
          const pts = [a[n * 2]!, a[n * 2 + 1]!, b[n * 2]!, b[n * 2 + 1]!];
          const inside = [0, 2].every(
            (k) =>
              pts[k]! > 12 &&
              pts[k]! < screen.width - 12 &&
              pts[k + 1]! > 12 &&
              pts[k + 1]! < screen.height - 12,
          );
          if (!inside) continue;
          const pa =
            (Math.floor((pts[1]! * H) / screen.height) * W +
              Math.floor((pts[0]! * W) / screen.width)) *
            4;
          const pb =
            (Math.floor((pts[3]! * H) / screen.height) * W +
              Math.floor((pts[2]! * W) / screen.width)) *
            4;
          const d =
            (Math.abs(A[pa]! - B[pb]!) +
              Math.abs(A[pa + 1]! - B[pb + 1]!) +
              Math.abs(A[pa + 2]! - B[pb + 2]!)) /
            3;
          sum += d;
          shown.push({ x: pts[2]!, y: pts[3]!, d });
          const key =
            Math.floor(Math.floor(n / grid.across) / grid.cellDown) * 1000 +
            Math.floor((n % grid.across) / grid.cellAcross);
          const cell = cells.get(key) ?? { n: 0, sum: 0, x: 0, y: 0 };
          cell.n++;
          cell.sum += d;
          cell.x += pts[2]!;
          cell.y += pts[3]!;
          cells.set(key, cell);
        }
        diffs.push(shown);
        let most = { most: 0, at: [0, 0] as [number, number] };
        for (const c of cells.values())
          if (c.n >= 40 && c.sum / c.n > most.most)
            most = { most: c.sum / c.n, at: [Math.round(c.x / c.n), Math.round(c.y / c.n)] };
        out.push({ mean: sum / Math.max(1, shown.length), ...most });
      }
      (window as unknown as { diffs: unknown }).diffs = diffs;
      return out;
    },
    [
      steps.map((s) => ({ picture: s.picture, before: s.before, after: s.after })),
      GRID,
      SCREEN,
    ] as const,
  );
  const usual = (i: number, of: 'most' | 'mean') =>
    median(
      measured
        .slice(Math.max(0, i - AROUND), i + AROUND + 1)
        .filter((d) => d !== measured[i])
        .map((d) => d[of]),
    );
  const beside = (i: number, of: 'most' | 'mean') => {
    const [a, b] = [measured[i - 1], measured[i + 1]];
    return a && b ? (a[of] + b[of]) / 2 : Infinity;
  };
  const jumps = measured.map((d, i): Jump => ({
    step: i + 2,
    dist: Math.round(steps[i + 1]!.dist * 10) / 10,
    mean: Math.round(d.mean * 100) / 100,
    most: Math.round(d.most * 100) / 100,
    at: d.at,
    pop:
      !m.overview &&
      (d.most > ALWAYS ||
        (d.most > LEAST && d.most > TIMES * Math.max(1, usual(i, 'most'))) ||
        (d.most > LEAST_BESIDE && d.most >= TWICE * beside(i, 'most')) ||
        (d.mean > LEAST_MEAN_BESIDE && d.mean >= TWICE * beside(i, 'mean')) ||
        (d.mean > LEAST_MEAN && d.mean > TIMES_MEAN * Math.max(0.3, usual(i, 'mean')))),
  }));
  for (const kind of ['pictures', 'differences'] as const) {
    const url = await desk.evaluate(
      async ([kind, jumps, dists]) => {
        const w = window as unknown as {
          looks: { img: HTMLImageElement }[];
          diffs: { x: number; y: number; d: number }[][];
        };
        const [TW, TH, COLS] = [384, 216, 5];
        const sheet = new OffscreenCanvas(TW * COLS, TH * Math.ceil(dists.length / COLS));
        const c = sheet.getContext('2d')!;
        c.imageSmoothingQuality = 'high';
        c.font = '600 15px sans-serif';
        for (let i = 0; i < dists.length; i++) {
          const [x, y] = [(i % COLS) * TW, Math.floor(i / COLS) * TH];
          if (kind === 'pictures') c.drawImage(w.looks[i]!.img, x, y, TW, TH);
          else {
            c.fillStyle = '#000';
            c.fillRect(x, y, TW, TH);
            // Black: no change; through red to yellow and white: a change of 30 or more.
            for (const p of w.diffs[i]!) {
              const k = Math.min(1, p.d / 30);
              c.fillStyle = `rgb(${Math.min(255, k * 510)},${Math.max(0, k * 510 - 200)},${Math.max(0, k * 765 - 510)})`;
              c.fillRect(x + (p.x * TW) / 1600 - 2, y + (p.y * TH) / 900 - 2, 5, 5);
            }
          }
          const j = jumps.find((j) => j.step === i + 1);
          const text = `${i + 1}   distance ${dists[i]!.toFixed(0)}${j ? `   change ${j.most.toFixed(1)}` : ''}${j?.pop ? '   POP' : ''}`;
          c.fillStyle = j?.pop ? '#b00020' : '#000a';
          c.fillRect(x, y, c.measureText(text).width + 14, 23);
          c.fillStyle = '#fff';
          c.fillText(text, x + 7, y + 17);
          c.strokeStyle = j?.pop ? '#ff2040' : '#111';
          c.lineWidth = j?.pop ? 5 : 2;
          c.strokeRect(x + 1, y + 1, TW - 2, TH - 2);
        }
        const blob = await sheet.convertToBlob({ type: 'image/jpeg', quality: 0.8 });
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let text = '';
        for (const b of bytes) text += String.fromCharCode(b);
        return btoa(text);
      },
      [kind, jumps, steps.map((s) => s.dist)] as const,
    );
    writeFileSync(join(OUT, `${m.name}_${kind}.jpg`), Buffer.from(url, 'base64'));
  }
  return jumps;
}

mkdirSync(OUT, { recursive: true });
if (STILLS) mkdirSync(STILLS, { recursive: true });
const wanted = MOVES.filter((m) => !ONLY || ONLY.includes(m.name)).slice(0, PROVE ? 1 : undefined);
const pages = await mapPages(Number(arg('port') ?? 4433), arg('dist'));
const desk = await pages.browser.newPage();
// (The tool's translator marks functions with this helper, which a page does not have.)
await desk.evaluate('globalThis.__name = (f) => f');
let pops = 0;
let unfinished = 0;
let stuck = 0;
try {
  const queue = [...wanted];
  await Promise.all(
    Array.from({ length: Math.min(PAGES, wanted.length) }, async () => {
      const page = await pages.open({
        sharp: 1.5,
        bare: true,
        settings: { graphics: 'high' },
        fronts: given('fronts'),
      });
      for (let m = queue.shift(); m; m = queue.shift()) {
        const steps = await film(page, m, PROVE);
        const jumps = await judge(desk, m, steps);
        const late = steps.filter((s) => !s.whole).length;
        unfinished += late;
        const found = jumps.filter((j) => j.pop);
        pops += found.length;
        const same = jumps.filter((j) => j.mean === 0);
        stuck += same.length;
        writeFileSync(
          join(OUT, `${m.name}.json`),
          `${JSON.stringify({ move: m, notWhole: late, jumps }, null, 1)}\n`,
        );
        console.log(
          `${m.name}: usual change ${median(jumps.map((j) => j.most)).toFixed(1)}, largest ${Math.max(...jumps.map((j) => j.most)).toFixed(1)}; ` +
            (found.length
              ? `${found.length} pops: ${found.map((j) => `step ${j.step} (distance ${j.dist}, change ${j.most} at ${j.at.join(',')})`).join('; ')}`
              : m.overview
                ? 'an overview, not checked for pops'
                : 'no pops') +
            (same.length
              ? `; the camera STOOD STILL at step ${same.map((j) => j.step).join(', ')}`
              : '') +
            (late ? `; ${late} pictures NOT WHOLE` : ''),
        );
      }
      await page.close();
    }),
  );
} finally {
  await pages.close();
}
const sheets = readdirSync(OUT).filter((f) => f.endsWith('.jpg'));
const size = sheets.reduce((n, f) => n + readFileSync(join(OUT, f)).length, 0);
console.log(
  `${pops} pops in ${wanted.length} moves; ${sheets.length} sheets, ${(size / 1e6).toFixed(1)} MB in ${OUT}`,
);
if (PROVE) process.exitCode = pops ? 0 : 1;
else if (unfinished || stuck) process.exitCode = 1;
