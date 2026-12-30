/** Speed pass 5: a 2D map that is given up while it is being built leaves nothing behind. */
import { afterEach, expect, it, vi } from 'vitest';
import type { MapInput } from './types.ts';

/** The pictures made from a canvas, and those let go again. */
const pictures = vi.hoisted(() => ({ made: 0, gone: 0 }));
// (Of the drawing library only the pictures matter here: all else is there and does nothing.)
vi.mock('pixi.js', () => {
  const thing = (): object =>
    new Proxy(function () {}, {
      get: (_, k) => (k === 'then' ? undefined : thing()),
      apply: thing,
      construct: thing,
    });
  const names = ['Application', 'BitmapFont', 'BitmapText', 'Container', 'Graphics', 'Sprite'];
  const more = ['GraphicsContext', 'BufferImageSource', 'CanvasSource', 'Geometry', 'Mesh'];
  return {
    ...Object.fromEntries([...names, ...more, 'Shader', 'UniformGroup'].map((n) => [n, thing()])),
    Texture: {
      from: () => {
        pictures.made++;
        return { source: {}, destroy: () => pictures.gone++ };
      },
    },
  };
});
vi.mock('./chunkPainter.ts', () => ({ paintChunk: () => ({}) }));
const { createMapView } = await import('./mapView.ts');

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('gives back the pieces painted so far', async () => {
  // (Every piece seems to last long, so every pause is taken, and asks whether to go on.)
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (clock += 20));
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  const [cols, rows] = [640, 320];
  const map = { cols, rows } as MapInput;
  const host = { clientWidth: 800, clientHeight: 600, appendChild() {} } as unknown as HTMLElement;
  const stopped = () => pictures.made === 7;
  await expect(createMapView(host, { map, stopped })).rejects.toThrow('no longer wanted');
  expect(pictures).toEqual({ made: 7, gone: 7 });
});
