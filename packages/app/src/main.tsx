import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Comlink from 'comlink';
import { LoadingVignette, setPseudoLocale, t } from '@anno/ui';
import { App, pickVignette } from './App.tsx';
import { loadMap } from './mapData.ts';
import { setBattleMap } from './military.ts';
import type { WorkerApi } from './worker.ts';
import { loadSettings } from './settings.ts';
import './global.css';
import { registerPwa } from './pwa.ts';
import { catchErrors } from './errorReport.ts';

registerPwa();

// Phase 12a: the chosen look applies before anything is drawn (12b: and the readable font).
const firstSettings = loadSettings();
document.documentElement.dataset.theme = firstSettings.theme;
document.documentElement.dataset.font = firstSettings.readableFont ? 'readable' : 'period';
// Phase 12b: test languages for layout checks: ?pseudo=long (texts 40% longer), ?pseudo=rtl.
const pseudoMode = new URLSearchParams(window.location.search).get('pseudo');
if (pseudoMode === 'long' || pseudoMode === 'rtl') setPseudoLocale('long');
if (pseudoMode === 'rtl') document.documentElement.dir = 'rtl';
const rootEl = document.getElementById('root')!;
const root = createRoot(rootEl);
// Phase 11: a picture from a museum collection with a short note while the world loads.
root.render(<LoadingVignette v={pickVignette()} message={t('app.loading')} />);

// The worker's name carries the chosen scenario (its own address has no ?scenario=).
const rawWorker = new Worker(new URL('./worker.ts', import.meta.url), {
  type: 'module',
  name: new URLSearchParams(window.location.search).get('scenario') ?? '',
});
// Phase 16a: errors are caught from the start; they are offered as a report only if the player
// opted in (Settings).
catchErrors(rawWorker);
const worker = Comlink.wrap<WorkerApi>(rawWorker);

const failed = (e: unknown): void => {
  console.error(e);
  root.render(
    <div className="splash">
      {t('app.loadFailed', { reason: e instanceof Error ? e.message : String(e) })}
    </div>,
  );
};

loadMap()
  .then((map) => {
    // Speed pass 4: sent, but not waited for. The worker takes calls in the order they are sent, so
    // it has the map before the first game is asked for, and the page can start on its own work.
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
  .then((map) =>
    root.render(
      <StrictMode>
        <App map={map} worker={worker} />
      </StrictMode>,
    ),
  )
  .catch(failed);
