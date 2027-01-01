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

/**
 * The map shows. Until then a page without a graphics chip is busy with it for many seconds, and
 * hears little of what other pages do. Twice on 1 January 2027, in some hundreds of openings on a
 * busy machine, no map came at all, and nobody knows why yet: so what the page was doing is told.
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
      await new Promise((go) => setTimeout(go, 2000));
      return {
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
    throw new Error(`the map does not show: ${JSON.stringify(state)}`, { cause: e });
  }
}
