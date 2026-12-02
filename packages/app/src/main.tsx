import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Comlink from 'comlink';
import { LoadingVignette, t } from '@anno/ui';
import { App, pickVignette } from './App.tsx';
import { loadMap } from './mapData.ts';
import type { WorkerApi } from './worker.ts';
import { loadSettings } from './settings.ts';
import './global.css';

// Phase 12a: the chosen look applies before anything is drawn.
document.documentElement.dataset.theme = loadSettings().theme;
const rootEl = document.getElementById('root')!;
const root = createRoot(rootEl);
// Phase 11: a picture from a museum collection with a short note while the world loads.
root.render(<LoadingVignette v={pickVignette()} message={t('app.loading')} />);

const worker = Comlink.wrap<WorkerApi>(
  new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
);

loadMap()
  .then(async (map) => {
    await worker.init({
      terrain: map.terrain,
      flags: map.flags,
      region: map.region,
      snowTier: map.snowTier,
      distLand: map.distLand,
      openOceanTens: map.openOceanTens,
    });
    return map;
  })
  .then((map) =>
    root.render(
      <StrictMode>
        <App map={map} worker={worker} />
      </StrictMode>,
    ),
  )
  .catch((e: unknown) => {
    console.error(e);
    root.render(
      <div className="splash">
        {t('app.loadFailed', { reason: e instanceof Error ? e.message : String(e) })}
      </div>,
    );
  });
