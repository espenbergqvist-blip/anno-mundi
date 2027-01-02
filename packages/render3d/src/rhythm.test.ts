import { describe, expect, it } from 'vitest';
import { Rhythm, Turns, wakeOnCalls, workTime } from './rhythm.ts';
import { between, chip, simulate } from './testing/screen.ts';

/** Refreshes of a screen from `from` to `to`; the times at which a picture was drawn. */
function watch(
  r: Rhythm,
  from: number,
  to: number,
  hz = 60,
  o: { working?: (ms: number) => boolean; moving?: (ms: number) => boolean } = {},
): number[] {
  const drawn: number[] = [];
  for (let n = Math.ceil((from * hz) / 1000); (n * 1000) / hz < to; n++) {
    const now = (n * 1000) / hz;
    if (r.draws(now, o.working?.(now) ?? false, o.moving?.(now) ?? false)) drawn.push(now);
  }
  return drawn;
}

describe('how often the 3D map is drawn (speed pass 5)', () => {
  it('rests a second after the last touch, at 30 pictures a second on any screen', () => {
    for (const [hz, awake] of [
      [60, 60],
      [120, 120],
      [144, 144],
      [30, 30],
    ] as const) {
      const r = new Rhythm(0);
      expect(watch(r, 0, 1000, hz).length).toBe(awake);
      expect(r.resting).toBe(false);
      const rest = watch(r, 2000, 12_000, hz).length;
      expect(rest).toBeGreaterThanOrEqual(295);
      expect(rest).toBeLessThanOrEqual(301);
      expect(r.resting).toBe(true);
    }
  });

  it('draws the very next picture when it is touched, called or given work', () => {
    const wakers: ((r: Rhythm) => void)[] = [(r) => r.touch(), (r) => r.call()];
    for (const wake of wakers)
      for (let offset = 0; offset < 4; offset++) {
        const r = new Rhythm(0);
        watch(r, 0, 5000 + offset * 17);
        wake(r);
        const from = 5000 + offset * 17;
        const next = watch(r, from, from + 100);
        expect(next[0]! - from).toBeLessThan(1000 / 60);
        expect(next.length).toBe(6); // (and all the pictures after it)
      }
    const r = new Rhythm(0);
    watch(r, 0, 5000);
    expect(watch(r, 5000, 6000, 60, { working: (ms) => ms < 5100 }).length).toBe(60);
    expect(watch(r, 10_000, 11_000, 60, { moving: () => true }).length).toBe(60);
  });

  it('rests longer for a test that asks for it, and still answers at once', () => {
    const r = new Rhythm(200, 1000);
    watch(r, 0, 5000);
    expect(watch(r, 5000, 15_000).length).toBe(10);
    r.touch();
    const next = watch(r, 15_500, 16_500);
    expect(next[0]! - 15_500).toBeLessThan(1000 / 60);
    expect(next.length).toBe(6); // (that one, and then five a second)
  });

  it('draws 15 pictures a second behind a veil, and all while a hand is on the map', () => {
    const r = new Rhythm(0);
    watch(r, 0, 500);
    r.covered = 'veil';
    r.call();
    const veiled = watch(r, 500, 10_500);
    expect(veiled.length).toBeGreaterThanOrEqual(149);
    expect(veiled.length).toBeLessThanOrEqual(152);
    // A camera flight or a march behind it stays smooth enough to follow.
    const flight = watch(r, 20_000, 30_000, 60, { moving: () => true }).length;
    expect(flight).toBeGreaterThanOrEqual(299);
    expect(flight).toBeLessThanOrEqual(301);
    // What the app changes is seen at once, without waking the map for longer.
    watch(r, 30_000, 40_000);
    r.call();
    expect(watch(r, 40_000, 40_200).length).toBeLessThanOrEqual(4);
    // (Whatever the app says lies over the map: a hand on it must feel it move.)
    r.touch();
    expect(watch(r, 41_000, 42_000).length).toBe(60);
  });

  it('draws nothing under a card but each new thing once, and the next picture when it goes', () => {
    const r = new Rhythm(0);
    watch(r, 0, 500);
    r.covered = 'all';
    r.call();
    expect(watch(r, 500, 30_000, 60, { moving: () => true }).length).toBe(1);
    r.call();
    expect(watch(r, 30_000, 40_000).length).toBe(1);
    // Work that takes many pictures is done at full pace.
    expect(watch(r, 40_000, 50_000, 60, { working: (ms) => ms < 42_000 }).length).toBe(120);
    r.covered = 'no';
    r.call();
    expect(watch(r, 50_000, 50_016)).toEqual([50_000]);
    expect(watch(r, 50_016, 50_900).length).toBeGreaterThan(50);
  });

  it('knows which pictures tell how quick the computer is', () => {
    const r = new Rhythm(0);
    const steady: boolean[] = [];
    const go = (from: number, to: number, hz = 60) => {
      steady.length = 0;
      for (let n = Math.ceil((from * hz) / 1000); (n * 1000) / hz < to; n++)
        if (r.draws((n * 1000) / hz, false, false)) steady.push(r.steady);
      return steady;
    };
    expect(go(0, 900)[0]).toBe(false); // (nothing before it)
    expect(steady.slice(1).every(Boolean)).toBe(true);
    go(900, 2000);
    expect(go(2000, 4000).some(Boolean)).toBe(false);
    // The first picture after one that was left out tells nothing, the next one does.
    let n = 240;
    while (r.draws((n * 1000) / 60, false, false)) n++;
    r.touch();
    expect(r.draws(((n + 1) * 1000) / 60, false, false)).toBe(true);
    expect(r.steady).toBe(false);
    expect(r.draws(((n + 2) * 1000) / 60, false, false)).toBe(true);
    expect(r.steady).toBe(true);
    // In a browser's energy saver a resting map gets every refresh there is.
    expect(go(10_000, 20_000, 30).slice(2).every(Boolean)).toBe(true);
    expect(r.resting).toBe(true);
    r.passOver();
    go(20_000, 20_030, 30);
    expect(steady).toEqual([false]);
  });

  it("keeps the tests' own cap as it was", () => {
    for (const [cap, hz] of [
      [60, 120],
      [60, 1000],
      [25, 60],
      [1, 60],
    ] as const) {
      const least = 1000 / cap;
      const r = new Rhythm(least);
      let due = 0;
      let seed = 3;
      for (let n = 2000; n < 9000; n++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const now = (n * 1000) / hz + (seed % 1000) / 1000;
        r.touch();
        const before = now >= due - 2;
        if (before) due = Math.max(due + least, now);
        expect(r.draws(now, false, false)).toBe(before);
        if (before && n > 4000) expect(r.steady).toBe(true);
      }
    }
  });

  it('goes on when a tool stops the clock, or sets it back', () => {
    const r = new Rhythm(0);
    watch(r, 0, 5000);
    for (let i = 0; i < 5; i++) r.draws(5_000_000, false, false);
    expect(r.draws(5_000_000, false, false)).toBe(false);
    r.call();
    for (let i = 0; i < 5; i++) expect(r.draws(5_000_000, false, false)).toBe(true);
    expect(r.draws(5_001_000, false, false)).toBe(true);
    expect(watch(r, 10_000, 20_000).length).toBeGreaterThanOrEqual(299);
  });

  it('says when nothing has changed but what moves by itself', () => {
    const r = new Rhythm(0);
    r.draws(0, false, false);
    expect(r.still).toBe(false); // (the first call)
    r.draws(20, false, false);
    expect(r.still).toBe(true);
    r.touch();
    r.draws(40, false, false);
    expect(r.still).toBe(true); // (a pointer moving over the map changes nothing on it)
    r.draws(60, true, false);
    expect(r.still).toBe(false);
    r.draws(80, false, true);
    expect(r.still).toBe(false);
  });

  it('leaves the sharpness alone while the map rests, whatever the computer', () => {
    // Two seconds of play in every ten.
    const hand = (ms: number) => ms % 10_000 < 2000;
    for (const saver of [() => false, () => true])
      for (const queue of [1, 2]) {
        const r = simulate({ chip: chip(10), queue, saver, hand }, 120_000);
        expect(Math.min(...r.steps.map((s) => s.value))).toBe(1.5);
        expect(r.steps.at(-1)!.value).toBe(2);
        // From the eighth second of each ten on it has rested for long.
        const rest = between(r, 118_000, 120_000);
        expect(rest).toBeGreaterThanOrEqual(56);
        expect(rest).toBeLessThanOrEqual(61);
      }
  });
});

describe('waking the map at every call (speed pass 5)', () => {
  it('wakes at all methods but the questions, also at one added later', () => {
    let woken = 0;
    const seen: unknown[] = [];
    const view = {
      name: 'map',
      setThing(a: number, b?: string) {
        seen.push([a, b, this.name]);
        return a * 2;
      },
      position() {
        return 7;
      },
      addedLater() {
        return this.setThing(1);
      },
    };
    wakeOnCalls(view, ['position'], () => woken++);
    expect(view.position()).toBe(7);
    expect(woken).toBe(0);
    expect(view.setThing(4, 'x')).toBe(8);
    expect(woken).toBe(1);
    expect(seen).toEqual([[4, 'x', 'map']]);
    expect(view.addedLater()).toBe(2);
    expect(woken).toBe(3);
    expect(view.name).toBe('map');
  });
});

describe('work that is spread over pictures', () => {
  /** Real time until `workMs` of work is done, on a computer whose pictures take `pictureMs`. */
  const doneAfter = (workMs: number, pictureMs: number, share: number): number => {
    let ms = 0;
    for (let left = workMs; left > 0;) {
      const part = Math.min(left, workTime(pictureMs, share));
      left -= part;
      ms += pictureMs + part;
    }
    return ms;
  };

  it('is ready within seconds however slowly the map is drawn', () => {
    // GitHub's machines without a graphics chip: two seconds a picture. With 15 ms in each, the
    // names (0.8 s of work there) took 107 s to come.
    expect(doneAfter(800, 2000, 0.3)).toBeLessThan(10_000);
    expect(doneAfter(800, 300, 0.3)).toBeLessThan(5_000);
    expect(doneAfter(200, 1000 / 60, 0.3)).toBeLessThan(1_000);
  });

  it('takes little from a quick computer, and never holds the page for long', () => {
    expect(workTime(1000 / 60, 0.15)).toBe(3);
    expect(workTime(1000 / 120, 0.25)).toBe(3);
    expect(workTime(60_000, 0.3)).toBe(250);
  });
});

describe('an open map without a graphics chip leaves room for other pages', () => {
  const gl = {
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117 as const,
    SYNC_STATUS: 0x9114 as const,
    UNSIGNALED: 0x9118 as const,
    done: false,
    marks: 0,
    fenceSync(): WebGLSync {
      this.marks++;
      return {} as WebGLSync;
    },
    getSyncParameter(): number {
      return this.done ? 0x9119 : this.UNSIGNALED;
    },
    deleteSync(): void {
      this.marks--;
    },
    flush: () => {},
  };

  it('waits until its picture is finished, and as long again', () => {
    gl.done = false;
    const t = new Turns(gl);
    expect(t.next(0)).toBe(null);
    t.ordered(100);
    expect(t.next(400)).toBe(Infinity);
    gl.done = true;
    expect(t.next(700)).toBe(1300);
    expect(t.next(800)).toBe(null);
    expect(gl.marks).toBe(0);
  });

  it('does not wait for ever for an answer that never comes', () => {
    gl.done = false;
    const t = new Turns(gl);
    t.ordered(0);
    expect(t.next(4999)).toBe(Infinity);
    expect(t.next(5000)).toBe(10_000);
    expect(gl.marks).toBe(0);
  });

  it('never keeps back what is new, nor a hand on the map', () => {
    const r = new Rhythm(0);
    watch(r, 0, 2000);
    r.notBefore = Infinity;
    expect(watch(r, 2000, 3000)).toEqual([]);
    expect(watch(r, 2000, 3000, 60, { moving: () => true })).toEqual([]);
    expect(watch(r, 3000, 4000, 60, { working: () => true }).length).toBe(60);
    r.call();
    expect(watch(r, 4000, 5000).length).toBe(1);
    r.touch();
    expect(watch(r, 5000, 5900).length).toBeGreaterThan(50);
  });
});
