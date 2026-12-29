/** Speed pass 5: saves packed by a small worker of their own, and what happens when it fails. */
import { gunzipSync, strFromU8 } from 'fflate';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Background, Job } from './background.ts';
import { browserPack } from './browserPack.ts';
import type { PackRequest } from './packer.ts';
import { SavePacking, type PackerWorker } from './packing.ts';

const text = (bytes: Uint8Array) => strFromU8(gunzipSync(bytes));
/** Gzip files of the game's own packer carry the time, those of the browser's packer none. */
const byTheBrowser = (bytes: Uint8Array) => bytes.slice(4, 8).every((b) => b === 0);

/** A save's worth of data: several lots of text, not only plain letters. */
const save = (turn: number) => ({
  turn,
  towns: Object.fromEntries(
    Array.from({ length: 4000 }, (_, i) => [
      `town_${i}`,
      { name: 'Ḥimṣ 長安 😀', people: i * turn },
    ]),
  ),
});

/** Stands in for the small worker; it answers when it is told to. */
class StandIn implements PackerWorker {
  onmessage: PackerWorker['onmessage'] = null;
  onerror: PackerWorker['onerror'] = null;
  onmessageerror: PackerWorker['onmessageerror'] = null;
  ended = false;
  readonly asked: PackRequest[] = [];

  postMessage(request: PackRequest, handedOver?: unknown): void {
    this.asked.push(structuredClone(request, { transfer: handedOver as Transferable[] }));
  }
  terminate(): void {
    this.ended = true;
  }
  tell(data: unknown): void {
    this.onmessage?.call(this as unknown as Worker, { data } as MessageEvent);
  }
  async answer(place = this.asked.length - 1): Promise<void> {
    const { id, lots } = this.asked[place]!;
    this.tell({ id, bytes: await browserPack(lots) });
  }
  breaks(): boolean {
    let prevented = false;
    const e = { preventDefault: () => (prevented = true) } as unknown as ErrorEvent;
    this.onerror?.call(this as unknown as Worker, e);
    return prevented;
  }
}

/** The packing with its stand-ins, and a save asked for in the background. */
function office(open?: () => PackerWorker) {
  const workers: StandIn[] = [];
  const background = new Background();
  const packing = new SavePacking(
    open ??
      (() => {
        const w = new StandIn();
        workers.push(w);
        return w;
      }),
  );
  const ask = (value: unknown) => {
    const saved: { bytes?: Uint8Array } = {};
    const done = background
      .add(new Job(packing.steps(value)), true)
      .result()
      .then((packed) => packed)
      .then((bytes) => (saved.bytes = bytes));
    return { saved, done };
  };
  return { workers, background, packing, ask };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  // A clock by which every bite is one piece of work, however fast the computer is.
  let ms = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => (ms += 10));
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('packing with the browser’s own packer', () => {
  it('makes files that every version of the game can read', async () => {
    const lots = ['{"a":"', 'Ḥimṣ 長安 😀', '', '"}'].map((s) => new TextEncoder().encode(s));
    const bytes = await browserPack(lots);
    expect(text(bytes)).toBe('{"a":"Ḥimṣ 長安 😀"}');
    expect(byTheBrowser(bytes)).toBe(true);
    expect(text(await browserPack([]))).toBe('');
  });

  it('refuses a file that does not unpack to the same length, or not at all', async () => {
    const lots = [new TextEncoder().encode('x'.repeat(5000))];
    const real = globalThis.CompressionStream;
    /** The browser's packer, with something done to what goes in or comes out. */
    const spoiled = (into: (b: Uint8Array) => Uint8Array, out: (b: Uint8Array) => Uint8Array) =>
      class {
        readonly readable: ReadableStream;
        readonly writable: WritableStream;
        constructor() {
          const change = (f: (b: Uint8Array) => Uint8Array) =>
            new TransformStream<Uint8Array, Uint8Array>({
              transform: (part, c) => c.enqueue(f(part)),
            });
          const first = change(into);
          this.writable = first.writable;
          this.readable = first.readable
            .pipeThrough(new real('gzip') as unknown as TransformStream<Uint8Array, Uint8Array>)
            .pipeThrough(change(out));
        }
      };
    const same = (b: Uint8Array) => b;
    try {
      vi.stubGlobal('CompressionStream', spoiled(same, same));
      expect(text(await browserPack(lots))).toHaveLength(5000);
      // It forgets the end of the text, and says nothing.
      vi.stubGlobal(
        'CompressionStream',
        spoiled((b) => b.slice(0, 4000), same),
      );
      await expect(browserPack(lots)).rejects.toThrow('packed 5000 bytes, but 4000 come out');
      // It gives out something damaged.
      vi.stubGlobal(
        'CompressionStream',
        spoiled(same, (b) => b.map((v, i) => (i === 12 ? v ^ 0xff : v))),
      );
      await expect(browserPack(lots)).rejects.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('saves packed by a small worker', () => {
  it('writes the text here and takes the file from the small worker', async () => {
    const { workers, ask } = office();
    const { saved, done } = ask(save(1));
    vi.runAllTicks();
    vi.advanceTimersByTime(1000);
    expect(workers).toHaveLength(1);
    expect(workers[0]!.asked).toHaveLength(1);
    expect(workers[0]!.asked[0]!.lots.length).toBeGreaterThan(2);
    await Promise.resolve();
    expect(saved.bytes).toBeUndefined();
    await workers[0]!.answer();
    await done;
    expect(byTheBrowser(saved.bytes!)).toBe(true);
    expect(text(saved.bytes!)).toBe(JSON.stringify(save(1)));
    // The same worker packs the next one, and nothing is left waiting for it.
    const next = ask(save(2));
    vi.advanceTimersByTime(1000);
    expect(workers).toHaveLength(1);
    await workers[0]!.answer();
    await next.done;
    expect(text(next.saved.bytes!)).toBe(JSON.stringify(save(2)));
    vi.advanceTimersByTime(60_000);
    expect(workers[0]!.ended).toBe(false);
  });

  it('has the save ready when a turn is ended, however far it is', async () => {
    for (const when of ['before the first bite', 'in the middle', 'being packed'] as const) {
      const { workers, background, packing, ask } = office();
      const { saved, done } = ask(save(3));
      if (when === 'in the middle') for (let i = 0; i < 3; i++) vi.advanceTimersToNextTimer();
      if (when === 'being packed') vi.advanceTimersByTime(1000);
      expect(workers).toHaveLength(when === 'before the first bite' ? 0 : 1);
      const sent = workers[0]?.asked.length ?? 0;
      expect(sent).toBe(when === 'being packed' ? 1 : 0);
      packing.finishNow(background);
      // Ready at once: nothing but the promise's own steps lies between.
      for (let i = 0; i < 10; i++) await Promise.resolve();
      expect(text(saved.bytes!)).toBe(JSON.stringify(save(3)));
      expect(byTheBrowser(saved.bytes!)).toBe(false);
      await done;
      // The small worker's answer comes too late and is not taken.
      const before = saved.bytes;
      if (sent) await workers[0]!.answer();
      expect(saved.bytes).toBe(before);

      // Ending turn after turn: packed here, in pieces, as nothing would be ready in time.
      for (const turn of [4, 5]) {
        const racing = ask(save(turn));
        vi.advanceTimersToNextTimer();
        packing.finishNow(background);
        await racing.done;
        expect(text(racing.saved.bytes!)).toBe(JSON.stringify(save(turn)));
      }
      expect(workers[0]?.asked.length ?? 0).toBe(sent);
      // Once the player takes time again, the save after that goes to the small worker.
      const calm = ask(save(6));
      vi.advanceTimersByTime(1000);
      await calm.done;
      expect(byTheBrowser(calm.saved.bytes!)).toBe(false);
      const after = ask(save(7));
      vi.advanceTimersByTime(1000);
      await workers[0]!.answer();
      await after.done;
      expect(byTheBrowser(after.saved.bytes!)).toBe(true);
      expect(text(after.saved.bytes!)).toBe(JSON.stringify(save(7)));
    }
  });

  it('does nothing when a turn is ended and every save is ready', async () => {
    const { workers, background, packing, ask } = office();
    const first = ask(save(1));
    vi.advanceTimersByTime(1000);
    await workers[0]!.answer();
    await first.done;
    packing.finishNow(background);
    const second = ask(save(2));
    vi.advanceTimersByTime(1000);
    expect(workers[0]!.asked).toHaveLength(2);
    await workers[0]!.answer();
    await second.done;
    expect(byTheBrowser(second.saved.bytes!)).toBe(true);
  });

  it('keeps two saves apart and in their order', async () => {
    const { workers, background, packing, ask } = office();
    const order: number[] = [];
    const one = ask(save(1));
    const two = ask(save(2));
    void one.done.then(() => order.push(1));
    void two.done.then(() => order.push(2));
    vi.advanceTimersByTime(2000);
    expect(workers[0]!.asked).toHaveLength(2);
    packing.finishNow(background);
    await two.done;
    expect(order).toEqual([1, 2]);
    expect(text(one.saved.bytes!)).toBe(JSON.stringify(save(1)));
    expect(text(two.saved.bytes!)).toBe(JSON.stringify(save(2)));
  });

  const failures: [string, (w: StandIn) => void | Promise<void>][] = [
    ['an error in it', (w) => expect(w.breaks()).toBe(true)],
    ['an answer that it cannot', (w) => w.tell({ id: w.asked[0]!.id, problem: 'no memory' })],
    ['something that is no file', (w) => w.tell({ id: w.asked[0]!.id, bytes: new Uint8Array(40) })],
    ['nothing at all', (w) => w.tell({ id: w.asked[0]!.id, bytes: new Uint8Array(0) })],
    [
      'a file of another length',
      async (w) => {
        const { id, lots } = w.asked[0]!;
        w.tell({ id, bytes: await browserPack(lots.slice(1)) });
      },
    ],
    ['an answer that cannot be read', (w) => w.onmessageerror?.call(null as never, null as never)],
    ['no answer for ten seconds', () => void vi.advanceTimersByTime(10_000)],
  ];
  it.each(failures)('packs the save here after %s, and all that follow', async (_, fail) => {
    const { workers, ask } = office();
    const first = ask(save(1));
    vi.advanceTimersByTime(1000);
    expect(workers[0]!.asked).toHaveLength(1);
    await fail(workers[0]!);
    await first.done;
    expect(text(first.saved.bytes!)).toBe(JSON.stringify(save(1)));
    expect(byTheBrowser(first.saved.bytes!)).toBe(false);
    expect(workers[0]!.ended).toBe(true);
    const second = ask(save(2));
    vi.advanceTimersByTime(1000);
    await second.done;
    expect(text(second.saved.bytes!)).toBe(JSON.stringify(save(2)));
    expect(workers).toHaveLength(1);
  });

  it('packs here when the small worker breaks while the text is still being written', async () => {
    const { workers, ask } = office();
    const { saved, done } = ask(save(1));
    vi.advanceTimersToNextTimer();
    workers[0]!.breaks();
    vi.advanceTimersByTime(1000);
    await done;
    expect(workers[0]!.asked).toHaveLength(0);
    expect(text(saved.bytes!)).toBe(JSON.stringify(save(1)));
  });

  it('packs here where there is no small worker, or it does not start, or takes no parcel', async () => {
    let tries = 0;
    const refuses = () => {
      tries++;
      throw new Error('no workers here');
    };
    const deaf = new StandIn();
    deaf.postMessage = () => {
      throw new Error('cannot be sent');
    };
    for (const packing of [null, refuses, () => deaf].map((open) => new SavePacking(open))) {
      const background = new Background();
      for (const turn of [1, 2]) {
        const job = background.add(new Job(packing.steps(save(turn))), true);
        vi.advanceTimersByTime(1000);
        const bytes = await await job.result();
        expect(text(bytes)).toBe(JSON.stringify(save(turn)));
        expect(byTheBrowser(bytes)).toBe(false);
      }
    }
    expect(tries).toBe(1);
    expect(deaf.ended).toBe(true);
  });
});
