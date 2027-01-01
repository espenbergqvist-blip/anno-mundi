/** Settings that an older version of the game has stored are kept, but for the kind of map. */
import { afterEach, expect, it, vi } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, testDrawing } from './settings.ts';

const KEY = 'anno-mundi.settings';
function storage(stored?: string): Map<string, string> {
  const kept = new Map(stored === undefined ? [] : [[KEY, stored]]);
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => void kept.set(k, v),
    },
  });
  return kept;
}
afterEach(() => vi.unstubAllGlobals());

it.each(['2d', '3d'])('a stored kind of map (%s) means nothing any more', (map) => {
  const kept = storage(
    JSON.stringify({ map, graphics: 'low', uiPct: 130, theme: 'vellum', cinematics: false }),
  );
  const s = loadSettings();
  expect(s).toEqual({
    ...DEFAULT_SETTINGS,
    graphics: 'low',
    uiPct: 130,
    theme: 'vellum',
    cinematics: false,
  });
  expect(s).not.toHaveProperty('map');
  saveSettings(s);
  expect(JSON.parse(kept.get(KEY)!)).not.toHaveProperty('map');
});

it('without any, or with unreadable ones, they are the usual ones', () => {
  storage();
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  storage('{');
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
});

it('the map is drawn in full unless a browser test has stored otherwise', () => {
  const ask = (stored: string | null, search = '') => {
    vi.stubGlobal('window', { localStorage: { getItem: () => stored }, location: { search } });
    return testDrawing();
  };
  for (const other of [null, '', 'true', '{}'])
    expect(ask(other)).toEqual({ maxFps: 0, light: false });
  expect(ask('light', '?maxfps=1')).toEqual({ maxFps: 1, light: true });
});
