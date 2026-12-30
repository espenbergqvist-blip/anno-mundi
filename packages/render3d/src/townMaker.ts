/**
 * Speed pass 5: has the towns built that the map wants, in a worker beside the page (townWorker.ts).
 *
 * The map says for every picture which towns it lacks, the most urgent first (`want`), and takes the
 * finished ones (`take`). Only a few are under way at a time, so that the worker is never busy with
 * places the camera has long left; what is finished but no longer wanted is thrown away.
 *
 * If the worker cannot start, breaks down or falls silent, the page loads the same builder and works
 * the towns out itself, one for each `take`, as it did before.
 */
import { pieceBuffers, type LandBase } from './landPiece.ts';
import type { TownShape } from './settlements.ts';
import type { TownAnswer, TownBuilder, TownOrder, TownTask } from './townWorker.ts';

/** Orders under way and towns waiting to be fetched, together. */
const AHEAD = 8;
/** A worker that has not answered for so many beats (half a second each) will not. */
const SILENT = 60;
/**
 * The same until it has been heard of at all: on a slow line its file, asked for together with the big
 * photographs of the ground, may take more than half a minute, and begun again it would take longer.
 */
const SILENT_AT_FIRST = 240;
const BEAT_MS = 500;
/** The builder could not be loaded on the page (the connection failed): try again after this. */
const AGAIN_MS = 10_000;

/**
 * The address of the worker's file in the memory of the browser, once a worker has started from it.
 * A tab may play on while a new version of the game takes the place of its own: neither the website nor
 * the store has its files then, and the next 3D map of that tab had no towns.
 */
let kept: string | null = null;

/** Keeps the worker's file for the 3D maps that this page will make later. */
export async function keepBuilder(url: string): Promise<void> {
  if (kept) return;
  // (The browser has it at hand: a worker has just been started from it. Its name says what is in it, so
  // it is never out of date.)
  const answer = await fetch(url, { cache: 'force-cache', priority: 'low' });
  const text = answer.ok ? await answer.text() : '';
  // (While the game is being developed the file asks for others, which it could not from memory.)
  if (kept || !text.includes('annoTownBuilder') || /\bimport\b/.test(text)) return;
  kept = URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
}

/** Where a worker is started from. */
export const builderFile = (url: string): string => kept ?? url;

let tries = 0;
/** Loads the worker's own file on the page, for its builder. */
export async function builderOf(url: string): Promise<TownBuilder> {
  const load = (from: string): Promise<unknown> => import(/* @vite-ignore */ from);
  // (A browser may remember that a script did not come and never ask for it again: under another
  // "#" it does.)
  const again = () => load(`${url}#${++tries}`);
  if (!globalThis.annoTownBuilder) await (kept ? load(kept).catch(again) : again());
  if (!globalThis.annoTownBuilder) throw new Error(`no builder in ${url}`);
  return globalThis.annoTownBuilder;
}

export interface TownMakerNeeds<W> {
  /** Starts the worker, and loads the same builder for the page. */
  start(): Worker;
  load(): Promise<TownBuilder>;
  /** Called when the worker has started: its file has come. */
  started?(): void;
  base(): LandBase;
  /** Everything a wanted town is built from, as it is now. */
  order(w: W): TownOrder;
  /** Called when a town can be fetched, or when for now none can be built (`lacking`). */
  ready(): void;
}

/** `key` names one look of one town: a town that must look different is wanted under another key. */
export class TownMaker<W extends { readonly key: number }> {
  private readonly needs: TownMakerNeeds<W>;
  private worker: Worker | null = null;
  /** The builder on the page, when there is no worker. */
  private own: TownBuilder | null = null;
  /** What the map lacks, in order of urgency. */
  private wanted = new Map<number, W>();
  private readonly underWay = new Set<number>();
  private finished: { key: number; shape: TownShape }[] = [];
  /** Towns whose building fails: not tried again until they are to look different. */
  private readonly hopeless = new Set<number>();
  private beat: ReturnType<typeof setInterval> | undefined;
  private silent = 0;
  /** The worker has been heard of (or its file is at hand: nothing to be patient with). */
  private there = kept !== null;
  /** Neither the worker nor the page has the builder, for now. */
  lacking = false;
  private again: ReturnType<typeof setTimeout> | undefined;
  private over = false;

  constructor(needs: TownMakerNeeds<W>) {
    this.needs = needs;
    try {
      const worker = needs.start();
      this.worker = worker;
      worker.onmessage = ({ data }: MessageEvent<TownAnswer>) => {
        if (this.worker === worker) this.answered(data);
      };
      // (Of a script that did not come there is no message.)
      worker.onerror = (e) => this.giveUp(worker, e.message || 'the worker did not load');
      worker.onmessageerror = () => this.giveUp(worker, 'unreadable answer');
      const base = needs.base();
      this.send({ base }, base.mount ? [base.mount.buffer] : []);
    } catch (e) {
      this.giveUp(this.worker, e);
    }
  }

  /** What the map lacks now, the most urgent first. */
  want(list: readonly W[]): void {
    this.wanted = new Map();
    for (const w of list) if (!this.hopeless.has(w.key)) this.wanted.set(w.key, w);
    // (What was finished in the meantime and is wanted no more makes room.)
    this.finished = this.finished.filter((f) => this.wanted.has(f.key));
    this.feed();
  }

  /** A finished town that is wanted, or null. On a page without a worker it is built just now. */
  take(): { want: W; shape: TownShape } | null {
    const next = this.finished.shift();
    if (next) {
      const want = this.wanted.get(next.key);
      this.wanted.delete(next.key);
      this.feed();
      return want ? { want, shape: next.shape } : this.take();
    }
    if (!this.own) return null;
    for (const [key, want] of this.wanted) {
      this.wanted.delete(key);
      try {
        return { want, shape: this.own.build(this.needs.order(want)) };
      } catch (e) {
        this.hopeless.add(key);
        console.error('a town cannot be built', e);
      }
    }
    return null;
  }

  /** Whether `take` has another town at once. */
  get more(): boolean {
    return this.finished.length > 0 || (this.own !== null && this.wanted.size > 0);
  }
  /** Whether towns are built on the page itself, so that each `take` costs it time. */
  get onPage(): boolean {
    return this.own !== null;
  }
  /** Towns wanted and not yet fetched. (None that a loading picture could wait for in vain.) */
  get waiting(): number {
    return this.lacking ? 0 : this.wanted.size;
  }

  dispose(): void {
    this.over = true;
    this.worker?.terminate();
    this.worker = null;
    this.own = null;
    this.wanted.clear();
    this.finished = [];
    clearInterval(this.beat);
    clearTimeout(this.again);
  }

  private send(task: TownTask, hand: ArrayBuffer[]): void {
    this.worker!.postMessage(task, hand);
  }

  /** Orders the most urgent towns, as many as may be under way. */
  private feed(): void {
    if (!this.worker) return;
    const worker = this.worker;
    try {
      for (const [key, want] of this.wanted) {
        if (this.underWay.size + this.finished.length >= AHEAD) break;
        if (this.underWay.has(key) || this.finished.some((f) => f.key === key)) continue;
        const order = this.needs.order(want);
        this.send({ key, order }, pieceBuffers(order.land));
        this.underWay.add(key);
      }
    } catch (e) {
      return this.giveUp(worker, e);
    }
    if (this.underWay.size && this.beat === undefined) {
      this.silent = 0;
      // (Counted in beats, not by the clock: a computer that sleeps has not been waiting.)
      this.beat = setInterval(() => {
        if (++this.silent >= (this.there ? SILENT : SILENT_AT_FIRST))
          this.giveUp(worker, 'no answer');
      }, BEAT_MS);
    }
  }

  private answered(a: TownAnswer): void {
    this.silent = 0;
    this.there = true;
    if ('ready' in a) return this.needs.started?.();
    this.underWay.delete(a.key);
    if (!this.underWay.size) {
      clearInterval(this.beat);
      this.beat = undefined;
    }
    if ('error' in a) return this.giveUp(this.worker, a.error);
    if (this.wanted.has(a.key)) this.finished.push({ key: a.key, shape: a.shape });
    this.feed();
    this.needs.ready();
  }

  /** The worker is of no use (any more): from here on the page builds. */
  private giveUp(worker: Worker | null, why: unknown): void {
    if (this.over || worker !== this.worker) return;
    console.warn('towns are built on the page from now on:', why);
    worker?.terminate();
    this.worker = null;
    this.underWay.clear();
    clearInterval(this.beat);
    this.beat = undefined;
    this.loadOwn();
  }

  private loadOwn(): void {
    this.needs
      .load()
      .then((builder) => {
        if (this.over) return;
        this.lacking = false;
        builder.prepare(this.needs.base());
        this.own = builder;
        this.needs.ready();
      })
      .catch((e: unknown) => {
        if (this.over) return;
        console.warn('the builder of towns was not loaded', e);
        this.again = setTimeout(() => this.loadOwn(), AGAIN_MS);
        if (this.lacking) return;
        this.lacking = true;
        this.needs.ready();
      });
  }
}
