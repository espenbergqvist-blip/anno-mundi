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
import { registerPwa } from './pwa.ts';
import type { WorkerTrouble } from './workerEntry.ts';

// Phase 16a: errors are caught from the start; they are offered as a report only if the player
// opted in (Settings).
catchErrors();
registerPwa();
applyLook();

const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));

loadGameData(false)
  .then(async () => {
    // The worker's name carries the chosen scenario (its own address has no ?scenario=).
    const worker = new Worker(new URL('./workerEntry.ts', import.meta.url), {
      type: 'module',
      name: new URLSearchParams(window.location.search).get('scenario') ?? '',
    });
    catchWorkerErrors(worker);
    const workerFailed = new Promise<Error>((tell) =>
      worker.addEventListener('message', (ev: MessageEvent<Partial<WorkerTrouble> | null>) => {
        if (ev.data?.loadFailed !== undefined) tell(new Error(ev.data.loadFailed));
      }),
    );
    const { start } = await import('./main.tsx');
    start(worker, workerFailed);
  })
  .catch((e: unknown) => {
    // The same words as for a map that cannot be loaded (main.tsx), which need none of the game's
    // texts: those are in the script that could not start.
    console.error(e);
    const splash = document.createElement('div');
    splash.className = 'splash';
    splash.textContent = (DATA_FILES?.failed ?? '{reason}').replace('{reason}', reason(e));
    document.getElementById('root')!.replaceChildren(splash);
  });
