/**
 * Works the finer relief's light out beside the page (fineAtlas.ts asks for it), so that opening the
 * map does not wait for it on a slow computer.
 */
import { fineAtlasSteps, type FineRelief } from './fineRelief.ts';

self.onmessage = (ev: MessageEvent<Pick<FineRelief, 'cols' | 'rows' | 'index' | 'data'>>) => {
  const work = fineAtlasSteps(ev.data);
  let step = work.next();
  while (!step.done) step = work.next();
  const a = step.value;
  self.postMessage(a, { transfer: [a.full.buffer, a.half.buffer] });
};
