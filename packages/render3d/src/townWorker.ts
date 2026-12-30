/**
 * Speed pass 5: the builder of towns, a script of its own. Working out one town takes 3 to 19
 * thousandths of a second, which was felt as small stops when moving close over new land; so it runs
 * in a worker beside the page (townMaker.ts gives the orders).
 *
 * The same file serves when the browser gives no worker: the page then loads it as an ordinary script
 * and lets its builder work there. So the builder, a large part of the 3D map's code, is shipped once,
 * and only those who need it on the page load it there.
 */
import { NarrowLand, PIECE_REACH, type LandBase, type LandPiece } from './landPiece.ts';
import {
  townShape,
  type TownMark,
  type TownSetting,
  type TownShape,
  shapeBuffers,
} from './settlements.ts';

/** One town to be built: how it is to look, and the land it is to stand on. */
export interface TownOrder {
  mark: TownMark;
  x: number;
  z: number;
  setting: TownSetting;
  land: LandPiece;
}
/** What the page sends: first what is the same for all towns, then its orders. */
export type TownTask = { base: LandBase } | { key: number; order: TownOrder };
/** What comes back: first that it is there, then for each order the finished town, or what went wrong. */
export type TownAnswer =
  { ready: true } | { key: number; shape: TownShape } | { key: number; error: string };

export interface TownBuilder {
  /** Told once, before the first town. */
  prepare(base: LandBase): void;
  build(o: TownOrder): TownShape;
}

let land: NarrowLand | null = null;
const builder: TownBuilder = {
  prepare(base) {
    land = new NarrowLand(base);
  },
  build(o) {
    if (!land) throw new Error('towns: no land yet');
    return townShape(o.mark, land.lay(o.land), o.x, o.z, { ...o.setting, reach: PIECE_REACH });
  },
};

declare global {
  /** Where a page that loads this file finds the builder (packing a worker's file drops its exports). */
  var annoTownBuilder: TownBuilder | undefined;
}

if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  self.onmessage = ({ data }: MessageEvent<TownTask>) => {
    if ('base' in data) return builder.prepare(data.base);
    let answer: TownAnswer;
    let hand: ArrayBuffer[] = [];
    try {
      const shape = builder.build(data.order);
      answer = { key: data.key, shape };
      // (Handed over, not copied: a great city is 3 MB.)
      hand = shapeBuffers(shape);
    } catch (e) {
      answer = { key: data.key, error: String(e) };
    }
    self.postMessage(answer, { transfer: hand });
  };
  self.postMessage({ ready: true } satisfies TownAnswer);
} else globalThis.annoTownBuilder = builder;
