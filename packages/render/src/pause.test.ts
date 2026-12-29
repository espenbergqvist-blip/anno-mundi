/** Speed pass 5: long work on the page gives way, also in a tab that nobody looks at. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { atOnce, pacer, painted, pause } from './pause.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('pauses', () => {
  it('lets what is already waiting run first', async () => {
    const order: string[] = [];
    setImmediate(() => order.push('a click'));
    await pause();
    // (Node answers messages and immediates in turn; one more turn shows both.)
    await pause();
    order.push('the work');
    expect(order).toEqual(['a click', 'the work']);
  });

  it('waits for the painting, and in a hidden tab for nothing', async () => {
    let frame: (() => void) | null = null;
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => {
      frame = f;
      return 1;
    });
    vi.stubGlobal('document', { hidden: false });
    let done = false;
    const shown = painted().then(() => (done = true));
    await pause();
    await pause();
    expect(done).toBe(false);
    frame!();
    await shown;

    frame = null;
    vi.stubGlobal('document', { hidden: true });
    await painted();
    expect(frame).toBeNull();
  });

  it('goes on when the tab is hidden before the picture comes', async () => {
    vi.stubGlobal('requestAnimationFrame', () => 1);
    vi.stubGlobal('document', { hidden: false });
    await painted();
  });

  it('pauses only when the page has been held for a while, and ends unwanted work', async () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    let pauses = 0;
    vi.stubGlobal(
      'MessageChannel',
      class {
        port1 = { onmessage: () => {}, close: () => {} };
        port2 = {
          postMessage: () => {
            pauses++;
            queueMicrotask(() => this.port1.onmessage());
          },
        };
      },
    );
    let wanted = true;
    const { inSteps } = pacer(() => !wanted);
    const done: number[] = [];
    function* work(each: number) {
      for (let i = 0; i < 12; i++) {
        done.push(i);
        now += each;
        yield;
      }
      return done.length;
    }
    // Twelve steps of 4 ms: a pause after every fourth.
    expect(await inSteps(work(4))).toBe(12);
    expect(pauses).toBe(3);
    wanted = false;
    await expect(inSteps(work(30))).rejects.toThrow('no longer wanted');
    expect(done.length).toBe(13);
    expect(atOnce(work(1))).toBe(25);
  });
});
