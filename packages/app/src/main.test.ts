/** Speed pass 5: what the page shows when the game's worker cannot start (main.tsx). */
import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { start } from './main.tsx';

const page = vi.hoisted(() => ({
  shown: [] as ReactElement<{ className?: string; children?: unknown }>[],
  mapArrives: () => {},
  storeSoon: vi.fn(),
}));
vi.mock('react-dom/client', () => ({
  createRoot: () => ({ render: (what: (typeof page.shown)[number]) => page.shown.push(what) }),
}));
vi.mock('@anno/ui', () => ({
  LoadingVignette: () => null,
  setPseudoLocale: () => {},
  t: (key: string, params?: { reason: string }) => `${key}: ${params?.reason}`,
}));
vi.mock('./App.tsx', () => ({ App: () => null, pickVignette: () => null }));
vi.mock('./mapData.ts', () => ({
  loadMap: () => new Promise((ok) => (page.mapArrives = () => ok({}))),
}));
vi.mock('./military.ts', () => ({ setBattleMap: () => {} }));
vi.mock('./pwa.ts', () => ({ startServiceWorkerSoon: page.storeSoon }));
vi.mock('./global.css', () => ({}));

beforeEach(() => {
  page.shown = [];
  page.storeSoon.mockClear();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('window', { location: { search: '' } });
  vi.stubGlobal('document', { getElementById: () => ({}), documentElement: {} });
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Starts the game; `workerFails` and `page.mapArrives` say what comes when. */
function starting() {
  let workerFails = (_: Error) => {};
  const failure = new Promise<Error>((tell) => (workerFails = tell));
  // A worker that takes everything and answers nothing.
  const worker = {
    addEventListener: () => {},
    removeEventListener: () => {},
    postMessage: () => {},
  };
  start(worker as unknown as Worker, failure, Promise.resolve());
  return { workerFails };
}
const passed = () => new Promise((r) => setTimeout(r, 5));
const last = () => page.shown.at(-1)!.props;
const reason = 'app.loadFailed: HTTP 404 for game data';

it('the game comes when the map is there', async () => {
  starting();
  expect(page.shown).toHaveLength(1);
  page.mapArrives();
  await passed();
  expect(page.shown).toHaveLength(2);
  expect(last().className).toBeUndefined();
  expect(page.storeSoon).not.toHaveBeenCalled();
});

it.each(['before', 'after'])(
  'a worker that fails %s the map is there: the page says so, and it stays',
  async (when) => {
    const { workerFails } = starting();
    if (when === 'after') page.mapArrives();
    await passed();
    workerFails(new Error('HTTP 404 for game data'));
    await passed();
    expect(last()).toEqual({ className: 'splash', children: reason });
    page.mapArrives();
    await passed();
    expect(last()).toEqual({ className: 'splash', children: reason });
    // Nothing more is loaded: what can be stored for the next visit is stored now.
    expect(page.storeSoon).toHaveBeenCalledTimes(1);
  },
);
