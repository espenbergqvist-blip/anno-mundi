/** Speed pass 5: the towns ordered from the worker, and the finished ones on the map. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import type { LandBase } from './landPiece.ts';
import type { TownShape } from './settlements.ts';
import { TownMaker, type TownMakerNeeds } from './townMaker.ts';
import { Towns, type Town, type TownView, type TownWish } from './towns.ts';
import type { TownAnswer, TownBuilder, TownOrder, TownTask } from './townWorker.ts';

/** A town of so many corners; its first number says for which order it was built. */
const shape = (x: number, corners = 3, years: TownShape['years'] = [-Infinity, Infinity]) =>
  ({
    position: new Float32Array(corners * 3).fill(x),
    normal: new Float32Array(corners * 3),
    color: new Float32Array(corners * 3),
    wave: new Float32Array(corners),
    surf: new Float32Array(corners),
    ball: [0, 0, 0, 1],
    coarse: corners,
    years,
  }) satisfies TownShape;

/** A worker that answers when it is told to. */
class FakeWorker {
  onmessage: ((e: { data: TownAnswer }) => void) | null = null;
  onerror: ((e: { message: string }) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  readonly sent: TownTask[] = [];
  ended = false;
  postMessage(task: TownTask): void {
    this.sent.push(task);
  }
  terminate(): void {
    this.ended = true;
  }
  /** The keys of the towns ordered so far. */
  get keys(): number[] {
    return this.sent.flatMap((t) => ('key' in t ? [t.key] : []));
  }
  answered = 0;
  /** Finishes the next so many orders. */
  finish(n = 1, make = (o: TownOrder) => shape(o.x)): void {
    const orders = this.sent.flatMap((t) => ('key' in t ? [t] : []));
    for (const { key, order } of orders.slice(this.answered, this.answered + n)) {
      this.answered++;
      this.onmessage?.({ data: { key, shape: make(order) } });
    }
  }
}

const base = { rows: 1, per: 1, mount: null } satisfies LandBase;
const orderAt = (x: number) =>
  ({ mark: {}, x, z: 0, setting: {}, land: { top: 0, grids: [] } }) as unknown as TownOrder;

let worker: FakeWorker;
/** The builder of the page. */
let builder: TownBuilder & { land: LandBase[]; built: number[] };
let ready = 0;
let warned: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.useFakeTimers();
  worker = new FakeWorker();
  ready = 0;
  builder = {
    land: [],
    built: [],
    prepare(b) {
      this.land.push(b);
    },
    build(o) {
      this.built.push(o.x);
      if (o.x === 13) throw new Error('thirteen');
      return shape(o.x);
    },
  };
  warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

interface Wish {
  key: number;
}
const needs = (x: Partial<TownMakerNeeds<Wish>> = {}): TownMakerNeeds<Wish> => ({
  start: () => worker as unknown as Worker,
  load: () => Promise.resolve(builder),
  base: () => base,
  order: (w) => orderAt(w.key),
  ready: () => ready++,
  ...x,
});
const wishes = (...keys: number[]): Wish[] => keys.map((key) => ({ key }));
const upTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

describe('ordering towns from the worker', () => {
  it('sends the land first, then the most urgent towns, a few at a time', () => {
    const maker = new TownMaker(needs());
    expect(worker.sent).toEqual([{ base }]);
    maker.want(wishes(...upTo(20)));
    expect(worker.keys).toEqual(upTo(8));
    // (Asked for again in the next picture, none is ordered twice.)
    maker.want(wishes(...upTo(20)));
    expect(worker.keys).toEqual(upTo(8));
    expect([maker.waiting, maker.more, maker.take()]).toEqual([20, false, null]);
    worker.finish(2);
    expect(ready).toBe(2);
    // What waits to be fetched counts among the few: a map that is slow to fetch is not flooded.
    expect(worker.keys).toEqual(upTo(8));
    expect(maker.more).toBe(true);
    const got = maker.take()!;
    expect([got.want.key, got.shape.position[0]]).toEqual([1, 1]);
    expect(worker.keys).toEqual(upTo(9));
    expect(maker.take()!.want.key).toBe(2);
    expect([maker.take(), maker.waiting, maker.more, maker.onPage]).toEqual([
      null,
      18,
      false,
      false,
    ]);
  });

  it('hands out only what is still wanted as it was ordered', () => {
    const maker = new TownMaker(needs());
    maker.want(wishes(1, 2, 3));
    // Town 2 is to look different now (its new look is number 4), before and after it is finished.
    maker.want(wishes(1, 4, 3));
    worker.finish(3);
    maker.want(wishes(5, 4, 3));
    expect(maker.take()!.want.key).toBe(3);
    expect(maker.take()).toBeNull();
    expect(worker.keys).toEqual([1, 2, 3, 4, 5]);
    worker.finish(2);
    expect([maker.take()!.want.key, maker.take()!.want.key, maker.take()]).toEqual([4, 5, null]);
    expect(maker.waiting).toBe(0);
  });

  it('turns to the new place at once when the camera jumps', () => {
    const maker = new TownMaker(needs());
    maker.want(wishes(...upTo(50)));
    worker.finish(3);
    maker.want(wishes(101, 102, 103, 104));
    // (The three finished ones are thrown away, which makes room for three of the new.)
    expect(worker.keys.slice(8)).toEqual([101, 102, 103]);
    expect(maker.more).toBe(false);
    worker.finish(5);
    expect(maker.more).toBe(false);
    expect(worker.keys.slice(8)).toEqual([101, 102, 103, 104]);
    worker.finish(4);
    expect(upTo(4).map(() => maker.take()!.want.key)).toEqual([101, 102, 103, 104]);
  });
});

/** From here on the page builds. */
async function onPage(maker: TownMaker<Wish>): Promise<void> {
  await vi.advanceTimersByTimeAsync(0);
  expect(maker.onPage).toBe(true);
  expect(builder.land).toEqual([base]);
}

describe('towns without a worker', () => {
  it('are built on the page, one at a time, when the worker cannot start', async () => {
    const start = () => {
      throw new Error('no workers here');
    };
    const maker = new TownMaker(needs({ start }));
    maker.want(wishes(7, 8, 9));
    expect([maker.take(), maker.more, maker.waiting]).toEqual([null, false, 3]);
    await onPage(maker);
    expect([ready, maker.more, builder.built]).toEqual([1, true, []]);
    expect(maker.take()!.want.key).toBe(7);
    expect(builder.built).toEqual([7]);
    // (Asked for anew in every picture.)
    maker.want(wishes(9));
    expect(maker.take()!.want.key).toBe(9);
    expect([maker.take(), maker.more, maker.waiting]).toEqual([null, false, 0]);
  });

  const breaks: [string, (w: FakeWorker) => void][] = [
    ['breaks down', (w) => w.onerror!({ message: 'lost' })],
    ['cannot be understood', (w) => w.onmessageerror!()],
    ['fails at a town', (w) => w.onmessage!({ data: { key: 2, error: 'oh' } })],
    ['falls silent', () => vi.advanceTimersByTime(30_000)],
  ];
  for (const [name, breakIt] of breaks)
    it(`are built on the page when the worker ${name}`, async () => {
      const maker = new TownMaker(needs());
      maker.want(wishes(1, 2, 3));
      worker.finish(1);
      breakIt(worker);
      expect(worker.ended).toBe(true);
      expect(warned).toHaveBeenCalledTimes(1);
      await onPage(maker);
      // What the worker had finished is still good; the rest is built here.
      expect(upTo(3).map(() => maker.take()!.want.key)).toEqual([1, 2, 3]);
      expect(builder.built).toEqual([2, 3]);
      // (A late answer changes nothing.)
      worker.finish(2);
      expect([maker.more, maker.take()]).toEqual([false, null]);
    });

  it('has patience with a worker that answers slowly, or has nothing to do', () => {
    const maker = new TownMaker(needs());
    vi.advanceTimersByTime(100_000);
    maker.want(wishes(1, 2, 3));
    for (let i = 0; i < 3; i++) {
      vi.advanceTimersByTime(25_000);
      worker.finish(1);
    }
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(100_000);
    expect([worker.ended, maker.onPage, maker.more]).toEqual([false, false, true]);
  });

  it('has more patience with one whose file has yet to come', async () => {
    const started = vi.fn();
    for (const comes of [true, false]) {
      worker = new FakeWorker();
      const maker = new TownMaker(needs({ started }));
      maker.want(wishes(1));
      vi.advanceTimersByTime(110_000);
      expect([worker.ended, started.mock.calls.length]).toEqual([false, comes ? 0 : 1]);
      if (comes) {
        worker.onmessage!({ data: { ready: true } });
        expect(started).toHaveBeenCalledTimes(1);
        // (Once it is there it has as long as any other.)
        vi.advanceTimersByTime(29_000);
        expect(worker.ended).toBe(false);
        vi.advanceTimersByTime(1_000);
      } else vi.advanceTimersByTime(10_000);
      expect(worker.ended).toBe(true);
      await onPage(maker);
      maker.dispose();
      builder.land = [];
    }
  });

  it('are not waited for while nobody can build them', async () => {
    let there = false;
    const load = () => (there ? Promise.resolve(builder) : Promise.reject(new Error('gone')));
    const maker = new TownMaker(needs({ load }));
    maker.want(wishes(1, 2));
    expect(maker.waiting).toBe(2);
    worker.onerror!({ message: '' });
    await vi.advanceTimersByTimeAsync(0);
    maker.want(wishes(1, 2));
    expect([maker.waiting, maker.more, maker.take()]).toEqual([0, false, null]);
    // The builder has come after all.
    there = true;
    await vi.advanceTimersByTimeAsync(10_000);
    await onPage(maker);
    expect([maker.waiting, maker.take()!.want.key, maker.waiting]).toEqual([2, 1, 1]);
  });

  it('ask for the builder again when it could not be loaded', async () => {
    let n = 0;
    const load = () =>
      ++n < 3 ? Promise.reject(new Error('no network')) : Promise.resolve(builder);
    const maker = new TownMaker(needs({ load }));
    maker.want(wishes(1));
    worker.onerror!({ message: 'lost' });
    await vi.advanceTimersByTimeAsync(9_000);
    expect([n, maker.onPage]).toEqual([1, false]);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(n).toBe(3);
    await onPage(maker);
    expect(maker.take()!.want.key).toBe(1);
  });

  it('do without one that cannot be built, and do not try it for ever', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => {});
    const maker = new TownMaker(needs());
    worker.onerror!({ message: 'lost' });
    await onPage(maker);
    maker.want(wishes(12, 13, 14));
    expect([maker.take()!.want.key, maker.take()!.want.key]).toEqual([12, 14]);
    maker.want(wishes(13));
    expect([maker.take(), maker.more, maker.waiting]).toEqual([null, false, 0]);
    expect(builder.built).toEqual([12, 13, 14]);
    expect(said).toHaveBeenCalledTimes(1);
  });
});

describe('closing the map', () => {
  it('ends the worker and everything that waits', () => {
    const maker = new TownMaker(needs());
    maker.want(wishes(1, 2));
    maker.dispose();
    expect([worker.ended, vi.getTimerCount(), maker.waiting]).toEqual([true, 0, 0]);
    worker.finish(2);
    worker.onerror!({ message: 'late' });
    maker.want(wishes(3));
    expect([ready, maker.take(), warned.mock.calls.length, worker.keys]).toEqual([
      0,
      null,
      0,
      [1, 2],
    ]);
  });

  it('forgets a builder that arrives later, or has to be asked for again', async () => {
    for (const load of [
      () => Promise.resolve(builder),
      () => Promise.reject<TownBuilder>(new Error('no network')),
    ]) {
      const maker = new TownMaker(needs({ load }));
      worker.onerror!({ message: 'lost' });
      maker.dispose();
      await vi.advanceTimersByTimeAsync(20_000);
      expect([maker.onPage, ready, builder.land.length, vi.getTimerCount()]).toEqual([
        false,
        0,
        0,
        0,
      ]);
    }
    const maker = new TownMaker(needs({ load: () => Promise.reject(new Error('no network')) }));
    worker.onerror!({ message: 'lost' });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(vi.getTimerCount()).toBe(1);
    maker.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('towns on the map', () => {
  let ground = 0;
  const make = () =>
    new Towns({
      start: () => worker as unknown as Worker,
      load: () => Promise.resolve(builder),
      base: () => base,
      // (A plain model is ordered as one a hundredth farther on, to be told from the whole one.)
      order: ({ town, far }: TownWish) => orderAt(far ? town.x + 0.01 : town.x),
      ready: () => ready++,
      ground: () => ground,
    });
  const view = (x: Partial<TownView> = {}): TownView => ({
    models: true,
    hidden: false,
    tx: 0,
    tz: 0,
    dist: 30,
    eye: { x: 0, y: 30, z: 0 },
    // (Everything is near enough to be seen whole.)
    points: 1e6,
    selected: null,
    fine: false,
    wrapX: (a) => a,
    timeToBuild: () => true,
    ...x,
  });
  const add = (towns: Towns, x: number): Town => {
    const obj = new THREE.Group();
    obj.position.set(x, 0, 0);
    obj.matrixAutoUpdate = false;
    return towns.add(obj, x, 0, 0);
  };
  /** For which order the model on show was built (rounded to hundredths). */
  const shown = (t: Town): number | null => {
    const now = t.obj.children.filter((c) => c.visible);
    expect(now).toHaveLength(t.obj.children.length ? 1 : 0);
    if (!t.obj.visible) return null;
    const mesh = now[0]!.children[0] as THREE.Mesh;
    const x = (mesh.geometry as THREE.BufferGeometry).getAttribute('position').array[0]!;
    return Math.round(x * 100) / 100;
  };
  beforeEach(() => {
    ground = 0;
  });

  it('are built the nearest first, those with nothing to show before those out of date', () => {
    const towns = make();
    const all = [30, 10, 20].map((x) => add(towns, x));
    expect(towns.place(all, view())).toBe(0);
    expect(all.map((t) => t.obj.visible)).toEqual([false, false, false]);
    expect(worker.sent.flatMap((t) => ('key' in t ? [t.order.x] : []))).toEqual([10, 20, 30]);
    expect(towns.count).toEqual({ waiting: 3, standing: 0 });
    worker.finish(2);
    expect(towns.more).toBe(true);
    expect(towns.place(all, view())).toBe(2);
    expect(all.map(shown)).toEqual([null, 10, 20]);
    expect(towns.count).toEqual({ waiting: 1, standing: 2 });
    // The nearest changes; the one that shows nothing yet still goes first, once it is asked for anew.
    towns.renew(all[1]!);
    towns.renew(all[0]!);
    towns.place(all, view());
    expect(worker.sent.flatMap((t) => ('key' in t ? [t.order.x] : [])).slice(3)).toEqual([30, 10]);
  });

  it('stay as they were until the new model is there, and never show an old answer', () => {
    const towns = make();
    const t = add(towns, 5);
    towns.place([t], view());
    worker.finish(1);
    towns.place([t], view());
    const old = (t.obj.children[0]!.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;
    let freed = 0;
    old.addEventListener('dispose', () => freed++);
    towns.renew(t);
    towns.place([t], view());
    // It changes again while it is being built: that answer is of no use any more.
    towns.renew(t);
    worker.finish(1, () => shape(66));
    towns.place([t], view());
    expect([shown(t), freed]).toEqual([5, 0]);
    worker.finish(1, () => shape(77));
    expect(towns.place([t], view())).toBe(1);
    expect([shown(t), freed, towns.count.standing]).toEqual([77, 1, 1]);
    expect(towns.place([t], view())).toBe(0);
  });

  it('are taken off the map when they are dropped, and built again when they are wanted', () => {
    const towns = make();
    const t = add(towns, 5);
    towns.place([t], view());
    towns.drop(t);
    // (Dropped while it was being built: what comes is not what it is to look like.)
    worker.finish(1);
    expect(towns.place([t], view())).toBe(0);
    worker.finish(1);
    towns.place([t], view());
    expect(shown(t)).toBe(5);
    towns.drop(t);
    expect([t.obj.children.length, towns.count.standing]).toEqual([0, 0]);
    towns.place([t], view());
    expect(t.obj.visible).toBe(false);
    expect(worker.keys).toHaveLength(3);
  });

  it('are built again in another year only if their famous buildings are others then', () => {
    const towns = make();
    const [a, b, c] = [1, 2, 60].map((x) => add(towns, x)) as [Town, Town, Town];
    const all = [a, b, c];
    towns.place(all, view());
    worker.finish(2, (o) => shape(o.x, 3, o.x === 1 ? [1000, 1200] : [1100, 1500]));
    towns.place(all, view());
    const looks = all.map((t) => t.look);
    towns.yearIs(all, 1200);
    expect([a.look, b.look]).toEqual(looks.slice(0, 2));
    towns.yearIs(all, 1201);
    expect([a.look === looks[0], b.look === looks[1]]).toEqual([false, true]);
    towns.yearIs(all, 1099);
    expect(b.look).not.toBe(looks[1]);
    // One still on order was ordered as of another year.
    expect(c.look).not.toBe(looks[2]);
  });

  it('come a few to a picture, so that the graphics chip is not flooded', () => {
    const towns = make();
    const all = upTo(6).map((x) => add(towns, x));
    towns.place(all, view());
    worker.finish(6, (o) => shape(o.x, 20_001));
    expect([towns.place(all, view()), towns.more]).toEqual([3, true]);
    expect([towns.place(all, view()), towns.more]).toEqual([3, false]);
  });

  it('are built on the page only while the picture has time', async () => {
    const towns = make();
    const all = upTo(3).map((x) => add(towns, x));
    towns.place(all, view());
    worker.onerror!({ message: 'lost' });
    await vi.advanceTimersByTimeAsync(0);
    expect(towns.place(all, view({ timeToBuild: () => false }))).toBe(0);
    expect(towns.more).toBe(true);
    while (towns.more) towns.place(all, view());
    expect(all.map(shown)).toEqual([1, 2, 3]);
  });

  it('are neither built nor shown as models from far away, and stand in the world in view', () => {
    const towns = make();
    const [near, far] = [5, 95].map((x) => add(towns, x)) as [Town, Town];
    towns.place([near, far], view());
    worker.finish(1);
    towns.place([near, far], view());
    // (The other is out of reach.)
    expect([shown(near), shown(far), worker.keys.length]).toEqual([5, null, 1]);
    towns.place([near, far], view({ models: false }));
    expect([near.obj.visible, towns.count.waiting]).toEqual([false, 0]);
    // Round the world: seen from the other side, the far one is near.
    towns.place([near, far], view({ tx: -5, wrapX: (a) => (a > 50 ? a - 100 : a) }));
    expect(far.obj.position.x).toBe(-5);
    expect(far.obj.matrix.elements[12]).toBe(-5);
    expect(worker.keys).toHaveLength(2);
  });

  it('are set on the ground as it is when they are built', () => {
    const towns = make();
    const t = add(towns, 5);
    ground = 0.7;
    towns.place([t], view());
    worker.finish(1);
    towns.place([t], view());
    expect([t.y, t.obj.position.y, t.obj.matrix.elements[13]]).toEqual([0.7, 0.7, 0.7]);
  });

  it('draw their finest things only from near by, and free their numbers once they are sent', () => {
    const towns = make();
    const t = add(towns, 5);
    const fine = () =>
      ((t.obj.children[0]!.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry).drawRange
        .count;
    towns.place([t], view());
    worker.finish(1, () => ({ ...shape(5, 9), coarse: 6 }));
    towns.place([t], view());
    expect(fine()).toBe(6);
    towns.place([t], view({ fine: true }));
    expect(fine()).toBe(Infinity);
    const g = (t.obj.children[0]!.children[0] as THREE.Mesh).geometry as THREE.BufferGeometry;
    for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
      a.onUploadCallback();
      expect(a.array).toBeNull();
    }
  });

  it('let go of the farthest when too many stand', () => {
    const towns = make();
    // (A line of great cities; the camera travels along it.)
    const all = upTo(60).map((i) => add(towns, i * 20));
    const big = 200_000;
    // (The corners are counted by one of the arrays; the others may be short here.)
    const wave = new Float32Array(big);
    const city = (o: TownOrder) => ({ ...shape(o.x), wave });
    let most = 0;
    for (let tx = 0; tx <= 1200; tx += 20) {
      const v = view({ tx, dist: 20 });
      for (let i = 0; i < 20; i++) {
        towns.place(all, v);
        worker.finish(8, city);
      }
      most = Math.max(most, towns.count.standing);
      // What is in view always stands.
      for (const t of all) if (Math.abs(t.x - tx) < 44) expect(shown(t)).toBe(t.x);
    }
    // (And nothing heaps up while the camera flies on faster than towns are built.)
    for (let i = 0; i < 400; i++) {
      towns.place(all, view({ tx: (i * 37) % 1200, dist: 20 }));
      worker.finish(2, city);
      most = Math.max(most, towns.count.standing);
    }
    expect(most * big).toBeGreaterThan(5_000_000);
    expect(most * big).toBeLessThan(6_500_000 + 3 * big);
    expect(towns.count.standing).toBe(all.filter((t) => t.whole).length);
  });

  /** What a town at the middle of the map looks like where a tile covers so many points. */
  const seen = (size: number, x: Partial<TownView> = {}) => view({ points: size * 30, ...x });
  const orders = () => worker.sent.flatMap((s) => ('key' in s ? [s.order.x] : []));

  it('are shown plainer from far away; each model stands in for the other until that is there', () => {
    const towns = make();
    const t = add(towns, 0);
    towns.place([t], seen(10));
    worker.finish(1);
    towns.place([t], seen(10));
    expect([orders(), shown(t)]).toEqual([[0.01], 0.01]);
    towns.place([t], seen(60));
    expect([orders(), shown(t), towns.count.waiting]).toEqual([[0.01, 0], 0.01, 1]);
    worker.finish(1);
    towns.place([t], seen(60));
    expect([shown(t), t.obj.children.length]).toEqual([0, 2]);
    // Back and forth again: both are there, and nothing is built twice.
    towns.place([t], seen(10));
    expect(shown(t)).toBe(0.01);
    towns.place([t], seen(60));
    expect([shown(t), orders().length, towns.count]).toEqual([0, 2, { waiting: 0, standing: 1 }]);
  });

  it('change from one model to the other with a margin, so that none flickers at the border', () => {
    const towns = make();
    const t = add(towns, 0);
    for (const far of [10, 60]) {
      towns.place([t], seen(far));
      worker.finish(1);
      towns.place([t], seen(far));
    }
    const plain = (size: number) => {
      towns.place([t], seen(size));
      return shown(t) === 0.01;
    };
    let away = 60;
    while (!plain(away)) away -= 0.25;
    let back = away;
    while (plain(back)) back += 0.25;
    expect(back).toBeGreaterThan(away * 1.1);
    // Between the two it stays what it is, however the camera sways.
    const between = Array.from({ length: 20 }, (_, k) => (k * 7) % 20).map(
      (k) => away + 0.25 + ((back - away - 0.5) * k) / 19,
    );
    for (const start of [away, back]) {
      const was = plain(start);
      expect(was).toBe(start === away);
      for (const size of between) expect(plain(size)).toBe(was);
    }
  });

  it('are always whole when selected, and as they are told for screenshots', () => {
    const towns = make();
    const [a, b] = [0, 1].map((x) => add(towns, x)) as [Town, Town];
    towns.place([a, b], seen(5, { selected: b }));
    expect(orders()).toEqual([0.01, 1]);
    towns.only = 'whole';
    towns.place([a, b], seen(5));
    towns.only = 'plain';
    towns.place([a, b], seen(500));
    // (The plain one of the first is still on order.)
    expect(orders().slice(2)).toEqual([0, 1.01]);
  });

  it('never show a model of an earlier look when there is one of the present', () => {
    const towns = make();
    const t = add(towns, 0);
    for (const far of [10, 60]) {
      towns.place([t], seen(far));
      worker.finish(1);
      towns.place([t], seen(far));
    }
    towns.renew(t);
    towns.place([t], seen(60));
    expect(shown(t)).toBe(0);
    worker.finish(1, () => shape(70));
    towns.place([t], seen(60));
    // (The plain one was of the earlier look: it is gone.)
    expect([shown(t), t.obj.children.length, t.plain]).toEqual([70, 1, null]);
    towns.place([t], seen(10));
    expect([shown(t), towns.count.waiting]).toEqual([70, 1]);
    worker.finish(1, () => shape(71));
    towns.place([t], seen(10));
    expect([shown(t), t.obj.children.length]).toEqual([71, 2]);
    // In another year both are of use, or neither.
    const { look } = t;
    towns.yearIs([t], 1200);
    expect(t.look).toBe(look);
  });

  it('let go first of the models that are not shown at their distance', () => {
    const towns = make();
    const all = upTo(20).map((x) => add(towns, x / 10));
    for (const size of [60, 5])
      for (let i = 0; i < 40; i++) {
        towns.place(all, seen(size));
        worker.finish(8, (o) => shape(o.x, 200_000));
      }
    expect(towns.count).toEqual({ waiting: 0, standing: 20 });
    expect(all.every((t) => t.plain)).toBe(true);
    const whole = all.map((t) => t.whole !== null);
    expect(whole.filter(Boolean).length).toBeLessThan(10);
    // (Those of the nearest are kept the longest.)
    expect(whole).toEqual([...whole].sort((a, b) => Number(b) - Number(a)));
  });

  it('are ended with the map', () => {
    const towns = make();
    const t = add(towns, 5);
    towns.place([t], view());
    towns.dispose();
    expect(worker.ended).toBe(true);
    expect(towns.place([t], view())).toBe(0);
  });
});

describe("the builder's file", () => {
  const URL_OF = './assets/townWorker-1.js';
  /** The file as it is built, but shorter. (Loaded on a page, it leaves its builder there.) */
  const FILE = 'globalThis.annoTownBuilder={prepare(){},build(){}};';
  /** The addresses in the memory of the browser. */
  let made: string[];
  const site = vi.fn<(url: string) => { ok: boolean; text?: string }>();
  /** The page as it has just been opened. */
  async function opened() {
    vi.resetModules();
    return await import('./townMaker.ts');
  }
  beforeEach(() => {
    vi.useRealTimers();
    made = [];
    site.mockReset().mockReturnValue({ ok: true, text: FILE });
    vi.stubGlobal('fetch', async (url: string) => {
      const { ok, text } = site(url);
      return { ok, text: async () => text };
    });
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      made.push((b as Blob).type);
      return `data:text/javascript,${FILE}//${made.length}`;
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete (globalThis as { annoTownBuilder?: unknown }).annoTownBuilder;
  });

  it('is kept, so that a later map does without the website', async () => {
    const page = await opened();
    expect(page.builderFile(URL_OF)).toBe(URL_OF);
    await page.keepBuilder(URL_OF);
    expect(made).toEqual(['text/javascript']);
    expect(page.builderFile(URL_OF)).toMatch(/^data:/);
    await page.keepBuilder(URL_OF);
    expect([site.mock.calls.length, made.length]).toEqual([1, 1]);
    // Nor does a page that has to build for itself need it.
    const builder = await page.builderOf(URL_OF);
    expect(builder).toBe(globalThis.annoTownBuilder);
  });

  it('is not kept when it is not what was asked for, and asked for again next time', async () => {
    const page = await opened();
    for (const answer of [
      { ok: false },
      { ok: true, text: '<!doctype html><title>Sign in to this network</title>' },
      // (While the game is being developed it is in parts, which are found from its own place only.)
      { ok: true, text: `import { h } from '/src/heights.ts';\n${FILE}` },
    ]) {
      site.mockReturnValue(answer);
      await page.keepBuilder(URL_OF);
      expect([page.builderFile(URL_OF), made]).toEqual([URL_OF, []]);
    }
    site.mockReturnValue({ ok: true, text: FILE });
    await page.keepBuilder(URL_OF);
    expect(made.length).toBe(1);
  });

  it('is not waited for longer than usual once it is at hand', async () => {
    const page = await opened();
    await page.keepBuilder(URL_OF);
    vi.useFakeTimers();
    const maker = new page.TownMaker(needs());
    maker.want(wishes(1));
    vi.advanceTimersByTime(30_000);
    expect(worker.ended).toBe(true);
    maker.dispose();
  });
});
