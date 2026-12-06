/**
 * Speed pass 2: the code-made notes of the music, worked out off the page's main thread so that
 * making them never delays a click or a frame of the map. The same `renderNote` as before, so the
 * samples are exactly the same; the buffer is handed back, not copied.
 */
import { renderNote, type InstrumentId } from './instruments.ts';

interface Job {
  key: string;
  inst: InstrumentId;
  freq: number;
  len: number;
}

self.onmessage = (e: MessageEvent<Job>) => {
  const { key, inst, freq, len } = e.data;
  const samples = renderNote(inst, freq, len);
  (self as unknown as Worker).postMessage({ key, samples }, [samples.buffer]);
};
