/**
 * The page's first script (speed pass 5): small, so that it runs at once. It catches faults from
 * the first moment, reads the game's data while the large script (main.tsx) is still on its way,
 * starts the worker and then the game. (Not by waiting at the top level of a module: Safari's
 * engine has known faults there.)
 */
import { DATA_FILES } from './dataFiles.ts';
import { catchErrors, catchWorkerErrors } from './errorReport.ts';
import { loadGameData } from './loadGameData.ts';
import { applyLook } from './look.ts';
import { registerPwa, startServiceWorkerSoon } from './pwa.ts';
import type { WorkerTrouble } from './workerEntry.ts';

// Phase 16a: errors are caught from the start; they are offered as a report only if the player
// opted in (Settings).
catchErrors();
const update = registerPwa();
applyLook();

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

loadGameData(false)
  // A newer version is taking over: nothing is started, not even a picture is asked for (requests
  // under way hold the change up). When it is not known yet whether there is one, the game goes on;
  // main.tsx asks again before the map is built.
  .then(() => (update.found ? update.start : undefined))
  .then(async () => {
    // The worker's name carries the chosen scenario (its own address has no ?scenario=).
    const worker = new Worker(new URL('./workerEntry.ts', import.meta.url), {
      type: 'module',
      name: new URLSearchParams(window.location.search).get('scenario') ?? '',
    });
    catchWorkerErrors(worker);
    const workerFailed = new Promise<Error>((tell) => {
      worker.addEventListener('message', (ev: MessageEvent<Partial<WorkerTrouble> | null>) => {
        if (ev.data?.loadFailed !== undefined) tell(new Error(ev.data.loadFailed));
      });
      // If not even its first script comes, only the browser says so, with an event that is no
      // ErrorEvent (which a fault in the running worker is). Nobody would answer the page then, and a
      // loading picture would stay for ever.
      worker.addEventListener('error', (ev) => {
        if (!(ev instanceof ErrorEvent)) tell(new Error('Failed to fetch workerEntry.js'));
      });
    });
    const { start } = await import('./main.tsx');
    start(worker, workerFailed, update.start);
  })
  .catch((e: unknown) => {
    // The same words as for a map that cannot be loaded (main.tsx), which need none of the game's
    // texts: those are in the script that could not start.
    console.error(e);
    const splash = document.createElement('div');
    splash.className = 'splash';
    splash.textContent = (DATA_FILES?.failed ?? '{reason}').replace('{reason}', reason(e));
    document.getElementById('root')!.replaceChildren(splash);
    startServiceWorkerSoon();
  });
