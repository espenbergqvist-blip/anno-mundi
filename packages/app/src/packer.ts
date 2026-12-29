/// <reference lib="webworker" />
/**
 * A small worker of its own that packs saves (speed pass 5). The browser's packer does its work on
 * the thread that feeds it (tried in Chromium, Firefox and WebKit), so in the game's worker it
 * would hold up the page's questions just as the game's own packer does. Here it holds up nobody.
 * `SavePacking` in the game's worker starts it, and does without it wherever it does not work.
 */
import { browserPack } from './browserPack.ts';

/** The text of one save, in parts (they are handed over, not copied). */
export interface PackRequest {
  id: number;
  lots: Uint8Array<ArrayBuffer>[];
}
export type PackAnswer =
  { id: number; bytes: Uint8Array<ArrayBuffer> } | { id: number; problem: string };

const scope = globalThis as unknown as DedicatedWorkerGlobalScope;
/** One save after the other: the answers come in the order of the questions. */
let last: Promise<void> = Promise.resolve();
scope.onmessage = ({ data }: MessageEvent<PackRequest>) => {
  last = last.then(async () => {
    try {
      const bytes = await browserPack(data.lots);
      scope.postMessage({ id: data.id, bytes } satisfies PackAnswer, [bytes.buffer]);
    } catch (e) {
      scope.postMessage({ id: data.id, problem: String(e) } satisfies PackAnswer);
    }
  });
};
