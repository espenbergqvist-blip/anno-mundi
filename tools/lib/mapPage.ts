/**
 * For the tools that take pictures of the 3D map: opens the built game in a silent, headless
 * browser, starts a game, and waits until a picture is whole (all land, woods, towns, roads and
 * photographs there) instead of for a fixed time.
 */
import { chromium, type Browser, type Page } from '@playwright/test';
import { createServer, preview } from 'vite';
import { join } from 'node:path';
import { ROOT } from './loadData.ts';

/** Tile column and row from longitude and latitude (0.25° tiles from 72° N). */
export const tileAt = (lon: number, lat: number): [number, number] => [
  (lon + 180) * 4,
  (72 - lat) * 4,
];

/** The size of the page (CSS pixels); the map's angle of view (`FOV` in mapView3d.ts). */
export const SCREEN = { width: 1600, height: 900 };
const FOV = 38;
/** Screen pixels per tile at a camera distance, as `centerOn` wants them. */
export const pptAt = (dist: number) => SCREEN.height / (2 * dist * Math.tan((FOV * Math.PI) / 360));

/** What the tools ask of the map view. */
export interface ShotView {
  centerOn(c: number, r: number, p: number): void;
  settled(covered: boolean): Promise<void>;
  debugGfx(o: Record<string, unknown>): void;
  debugTowns(): { waiting: number; standing: number };
  setMarkers(l: unknown[]): void;
  setSeason(s: string | null): void;
  setSnow(l: { north: number; south: number }): void;
  screenPositionOfTile(c: number, r: number): { x: number; y: number };
  getCamera(): { cx: number; cy: number; ppt: number };
}
export type ShotWindow = { __anno: { view: ShotView } };

/** Where the strength of a weather front is worked out (`SEASON_GLSL` in seasons.ts). */
const FRONTS = 'float weatherAt(vec2 xz, float lat, float dry) {';

export interface MapPages {
  /** A page of its own with a game under way. */
  open(o: {
    settings?: Record<string, unknown>;
    /** Picture points per screen point, as on a sharp screen. */
    sharp?: number;
    bare?: boolean;
    realm?: string | null;
    /**
     * false: no weather fronts. They grey and darken the land below them, so a stain in a picture
     * could be weather or a fault of the ground. (Taken out of the shader as it is served, so that it
     * works the same on every build, old ones too.)
     */
    fronts?: boolean;
  }): Promise<Page>;
  browser: Browser;
  close(): Promise<void>;
}

/**
 * Serves a build (`dist` unless another is named; `dev`: the source as it is now, for quick looks
 * while working on it) and starts the browser.
 */
export async function mapPages(port: number, dist: string | null): Promise<MapPages> {
  const configFile = join(ROOT, 'packages/app/vite.config.ts');
  const server =
    dist === 'dev'
      ? // (A quiet one: a file saved meanwhile must not reload the page under the camera.)
        await createServer({
          configFile,
          server: { port, strictPort: true, hmr: false, watch: null },
        })
      : await preview({
          configFile,
          preview: { port, strictPort: true },
          ...(dist ? { build: { outDir: dist } } : {}),
        });
  if ('listen' in server) await server.listen();
  const browser = await chromium.launch({
    channel: 'chromium',
    args: ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'],
  });
  return {
    browser,
    async open({ settings = {}, sharp = 1, bare = false, realm = null, fronts = true }) {
      const page = await browser.newPage({ viewport: SCREEN, deviceScaleFactor: sharp });
      let calmed = 0;
      if (!fronts)
        await page.route(/\.[jt]s(\?|$)/, async (route) => {
          const answer = await route.fetch();
          const body = await answer.text();
          const calm = body.replaceAll(FRONTS, `${FRONTS}\nreturn 0.0;`);
          if (calm !== body) calmed++;
          await route.fulfill({ response: answer, body: calm });
        });
      page.on('pageerror', (e) => console.error('page error:', e.message));
      page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
      await page.addInitScript(
        (s) => localStorage.setItem('anno-mundi.settings', JSON.stringify(s)),
        settings,
      );
      await page.goto(`http://localhost:${port}/?notitle=1`);
      await page.waitForFunction(() => Boolean((window as unknown as { __anno?: unknown }).__anno));
      if (realm) await page.getByTestId(`faction-${realm}`).check();
      await page.getByTestId('start-game').click();
      await page.waitForSelector('[data-testid="start-game"]', { state: 'detached' });
      await page.waitForTimeout(2500);
      if (bare)
        await page.addStyleTag({
          content:
            'body *{visibility:hidden!important} canvas[aria-label="World map"]{visibility:visible!important}',
        });
      // (The photographs of trees and ground come on their own, after the map.)
      await page.waitForLoadState('networkidle', { timeout: 30_000 }).catch(() => undefined);
      if (!fronts && !calmed) throw new Error('the weather fronts were not found in this build');
      return page;
    },
    async close() {
      await browser.close();
      await ('listen' in server ? server.close() : server.httpServer.close());
    },
  };
}

/**
 * Waits until nothing is missing in the picture any more. The map itself stops waiting after
 * 2.5 seconds and lets any picture do, so it is asked again until the answer comes sooner.
 */
export async function whole(page: Page, limitMs = 40_000): Promise<boolean> {
  return page.evaluate(async (limit) => {
    const v = (window as unknown as ShotWindow).__anno.view;
    const until = performance.now() + limit;
    // First in big pieces, as behind a loading picture, then what was put off meanwhile. (No named
    // function in here: the tool's translator would add a helper that the page does not have.)
    for (const covered of [true, false])
      for (let took = Infinity; took >= 2400;) {
        const from = performance.now();
        if (from > until) return false;
        await v.settled(covered);
        took = performance.now() - from;
      }
    return v.debugTowns().waiting === 0;
  }, limitMs);
}

/** Two more pictures of the map are drawn. */
export const twoPictures = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((done) => {
        const view = (window as unknown as ShotWindow).__anno.view;
        view.debugGfx({});
        requestAnimationFrame(() => {
          view.debugGfx({});
          requestAnimationFrame(() => requestAnimationFrame(() => done()));
        });
      }),
  );
