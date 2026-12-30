import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Comlink from 'comlink';
import { LoadingVignette, setPseudoLocale, t } from '@anno/ui';
import { App, pickVignette } from './App.tsx';
import { loadMap } from './mapData.ts';
import { setBattleMap } from './military.ts';
import { startServiceWorkerSoon } from './pwa.ts';
import type { WorkerApi } from './worker.ts';
import './global.css';

/**
 * Starts the game (called by entry.ts once the game's data has been read). `workerFailed` tells
 * when the worker could not start; `mayStart` settles once it is sure that no newer version of the
 * game takes over (pwa.ts).
 */
export function start(
  rawWorker: Worker,
  workerFailed: Promise<Error>,
  mayStart: Promise<void>,
): void {
  // Phase 12b: test languages for layout checks: ?pseudo=long (texts 40% longer), ?pseudo=rtl.
  const pseudoMode = new URLSearchParams(window.location.search).get('pseudo');
  if (pseudoMode === 'long' || pseudoMode === 'rtl') setPseudoLocale('long');
  if (pseudoMode === 'rtl') document.documentElement.dir = 'rtl';
  const rootEl = document.getElementById('root')!;
  const root = createRoot(rootEl);
  // Phase 11: a picture from a museum collection with a short note while the world loads.
  root.render(
    <div className="opening">
      <LoadingVignette v={pickVignette()} message={t('app.loading')} />
    </div>,
  );

  const worker = Comlink.wrap<WorkerApi>(rawWorker);

  /** The game cannot start, and the page says why. */
  let over = false;
  const failed = (e: unknown): void => {
    over = true;
    console.error(e);
    startServiceWorkerSoon();
    root.render(
      <div className="splash">
        {t('app.loadFailed', { reason: e instanceof Error ? e.message : String(e) })}
      </div>,
    );
  };
  void workerFailed.then(failed);

  // (Speed pass 5: beside the map's files, so that it costs an ordinary opening nothing.)
  Promise.all([loadMap(), mayStart])
    .then(([map]) => {
      // Speed pass 4: sent, but not waited for. The worker takes calls in the order they are sent,
      // so it has the map before the first game is asked for, and the page can start on its own
      // work.
      worker
        .init({
          terrain: map.terrain,
          flags: map.flags,
          region: map.region,
          snowTier: map.snowTier,
          distLand: map.distLand,
          openOceanTens: map.openOceanTens,
        })
        .catch(failed);
      return map;
    })
    .then((map) => {
      // Phase 13b: battle pages name the ground they were fought on.
      setBattleMap(map);
      return map;
    })
    .then((map) => {
      // (Speed pass 5: the worker may have failed before the map was there. Its message was then
      // painted over by a title from which no game could be started.)
      if (over) return;
      root.render(
        <StrictMode>
          <App map={map} worker={worker} failed={failed} />
        </StrictMode>,
      );
    })
    .catch(failed);
}
