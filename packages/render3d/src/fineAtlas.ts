/** The finer relief's light as a texture, worked out beside the page where the browser can. */
import * as THREE from 'three';
import { fineAtlasSteps, type FineAtlas, type FineRelief } from './fineRelief.ts';

export function fineTexture(a: FineAtlas): THREE.DataTexture {
  const t = new THREE.DataTexture(a.full, a.width, a.height, THREE.RGBAFormat);
  t.mipmaps = [
    { data: a.full, width: a.width, height: a.height },
    { data: a.half, width: a.width / 2, height: a.height / 2 },
  ];
  t.generateMipmaps = false;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}

/** A worker that the browser has ended without a word is not waited for longer than this (ms). */
const WORKER_LIMIT_MS = 30_000;

/**
 * Starts the work and gives back how to fetch it. If the browser cannot do it beside the page, it is
 * done on the page, in steps (`inSteps`), when it is fetched. `stop` ends it if it is not wanted.
 */
export function startFineAtlas(
  f: FineRelief,
  inSteps: <T>(work: Generator<void, T>) => Promise<T>,
): { ready: () => Promise<THREE.DataTexture>; stop: () => void } {
  let worker: Worker | null = null;
  const beside = new Promise<FineAtlas | null>((done) => {
    try {
      worker = new Worker(new URL('./fineAtlasWorker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (ev: MessageEvent<FineAtlas>) => done(ev.data);
      worker.onerror = () => done(null);
      worker.onmessageerror = () => done(null);
      worker.postMessage({ cols: f.cols, rows: f.rows, index: f.index, data: f.data });
    } catch {
      done(null);
    }
  });
  const stop = () => {
    worker?.terminate();
    worker = null;
  };
  return {
    ready: async () => {
      const late = new Promise<null>((go) => setTimeout(() => go(null), WORKER_LIMIT_MS));
      const a = (await Promise.race([beside, late])) ?? (await inSteps(fineAtlasSteps(f)));
      stop();
      return fineTexture(a);
    },
    stop,
  };
}
