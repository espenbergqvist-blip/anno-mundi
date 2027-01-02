import { readdirSync, readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

/**
 * The map in the browser tests. GitHub's machines have no graphics chip: there a picture of the map
 * in a big window takes seconds, and the page waits for it at every click. So the map is drawn
 * lightly in all tests that are not about its look: with a sixteenth of the points, without woods,
 * and seldom while nothing happens. The page, places on the map and clicks stay as they are.
 * (`testDrawing` in packages/app/src/settings.ts; a player's browser has no such entry.)
 */
export const LIGHT_DRAWING = { name: 'anno-mundi.testDrawing', value: 'light' };

const USUAL = { scrollPct: 100, uiPct: 100, colourBlind: false, pacing: 2 };

/** The settings that go with it. */
export const settings = (own: object = {}) => ({
  name: 'anno-mundi.settings',
  value: JSON.stringify({ ...USUAL, ...own }),
});

/**
 * Without the camera's flights to great moments, which a player can switch off too: they would lie
 * over what a test wants to click.
 */
export const LIGHT = [settings({ cinematics: false }), LIGHT_DRAWING];

/** The script that brings the map, by its address (its name changes with its contents). */
export function mapScript(): RegExp {
  const names = readdirSync('dist/assets').filter(
    (f) => f.endsWith('.js') && readFileSync(`dist/assets/${f}`, 'utf8').includes('WebGLRenderer'),
  );
  if (names.length !== 1) throw new Error(`the map's script is one of: ${names.join(', ')}`);
  return new RegExp(`/assets/${names[0]!.replaceAll('.', '\\.')}$`);
}

/** What is left of the machine's memory (GitHub's Linux machines): without any, all stands still. */
function memory(): string {
  try {
    const lines = ['/proc/meminfo', '/proc/vmstat']
      .flatMap((f) => readFileSync(f, 'utf8').split('\n'))
      .filter((l) =>
        /^(MemTotal|MemAvailable|SwapTotal|SwapFree|pswpin|pswpout|pgmajfault)/.test(l),
      );
    return lines.map((l) => l.replace(/\s+/g, ' ')).join(', ');
  } catch {
    return 'not told';
  }
}

/**
 * The map shows. Until then a page without a graphics chip is busy with it for many seconds, and
 * hears little of what other pages do. Now and then, on a very busy machine, that took longer than
 * 90 seconds (1 January 2027): what the page was doing then is told.
 */
export async function mapShows(page: Page, timeout = 120_000): Promise<void> {
  try {
    await expect(page.locator('.mapHost[data-map]')).toBeVisible({ timeout });
  } catch (e) {
    const state = await page.evaluate(async () => {
      let pictures = 0;
      const count = () => {
        pictures++;
        requestAnimationFrame(count);
      };
      requestAnimationFrame(count);
      // (What held the page up, and how many pictures of its own the map has drawn: whether it is
      // slow or waits for something.)
      const held: [number, number][] = [];
      new PerformanceObserver((list) => {
        for (const t of list.getEntries())
          held.push([Math.round(t.startTime), Math.round(t.duration)]);
      }).observe({ type: 'longtask', buffered: true });
      const drawn = () =>
        (
          window as unknown as { __anno?: { view: { getStats(): { frames: number } } } }
        ).__anno?.view.getStats().frames;
      const before = drawn();
      await new Promise((go) => setTimeout(go, 2000));
      return {
        drawn: [before, drawn()],
        now: Math.round(performance.now()),
        longest: held.sort((a, b) => b[1] - a[1]).slice(0, 8),
        map: document.querySelector<HTMLElement>('.mapHost')?.dataset['map'],
        pictures,
        built: '__anno' in window,
        canvases: document.querySelectorAll('.mapHost canvas').length,
        hidden: document.hidden,
        loaded: performance
          .getEntriesByType('resource')
          .slice(-6)
          .map((r) => r.name.split('/').pop()),
      };
    });
    throw new Error(`the map does not show: ${JSON.stringify({ ...state, machine: memory() })}`, {
      cause: e,
    });
  }
}
