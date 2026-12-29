/**
 * The game worker's first script (speed pass 5): small, so that it listens at once. It reads the
 * game's data, starts the worker proper (worker.ts), and hands on what the page has asked in the
 * meantime. (It does not wait at the top level of the module: browsers have lost messages sent to
 * a worker that was still waiting there.)
 */
import { keepMessages } from './keepMessages.ts';
import { loadGameData } from './loadGameData.ts';

/** What the page is told when the worker cannot start (entry.ts). */
export interface WorkerTrouble {
  loadFailed: string;
}

const handOn = keepMessages(globalThis);
loadGameData(true)
  .then(() => import('./worker.ts'))
  .then(handOn)
  .catch((e: unknown) => {
    const trouble: WorkerTrouble = { loadFailed: e instanceof Error ? e.message : String(e) };
    globalThis.postMessage(trouble);
    // Also as a fault of its own, as it would have been without this script: for the problem
    // reports (errorReport.ts).
    setTimeout(() => {
      throw e;
    });
  });
