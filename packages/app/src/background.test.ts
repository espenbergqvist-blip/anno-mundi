/** Speed pass 4 (December 2026): work done in small bites between the page's questions. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Steps } from '@anno/sim';
import { Background, Job, byMessage } from './background.ts';

/** Counts to `n`, one piece at a time. */
function* counting(n: number, seen: number[] = [], name = 0): Steps<number> {
  for (let i = 0; i < n; i++) {
    seen.push(name * 100 + i);
    // (As long as a bite: every piece is a bite of its own.)
    const until = performance.now() + 9;
    while (performance.now() < until);
    yield;
  }
  return n;
}

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
afterEach(() => vi.useRealTimers());

describe('a job', () => {
  it('can be done in bites and finished at once', () => {
    const seen: number[] = [];
    const job = new Job(counting(4, seen));
    expect(job.work(1)).toBe(false);
    expect(seen).toEqual([0]);
    expect(job.finish()).toBe(4);
    expect(seen).toEqual([0, 1, 2, 3]);
    expect(job.finish()).toBe(4);
    expect(job.failed).toBe(false);
  });

  it('hands on what went wrong', async () => {
    const job = new Job<number>(
      (function* (): Steps<number> {
        yield;
        throw new Error('no');
      })(),
    );
    const told = job.result().catch((e: Error) => e.message);
    expect(job.work(1000)).toBe(true);
    expect(job.failed).toBe(true);
    expect(() => job.finish()).toThrow('no');
    expect(await told).toBe('no');
  });
});

describe('the background', () => {
  it('works through the urgent jobs first, one bite per quiet moment', async () => {
    const seen: number[] = [];
    const background = new Background();
    const turn = background.add(new Job(counting(3, seen, 1)));
    vi.advanceTimersToNextTimer();
    expect(seen).toEqual([100]);
    const save = background.add(new Job(counting(2, seen, 2)), true);
    const saved = save.result();
    vi.runAllTimers();
    expect(seen).toEqual([100, 200, 201, 101, 102]);
    expect(await saved).toBe(2);
    expect(await turn.result()).toBe(3);
  });

  it('finishes the urgent jobs at once, in their order, and leaves the rest waiting', async () => {
    const seen: number[] = [];
    const background = new Background();
    const turn = background.add(new Job(counting(2, seen, 1)));
    const first = background.add(new Job(counting(2, seen, 2)), true);
    const second = background.add(new Job(counting(1, seen, 3)), true);
    vi.advanceTimersToNextTimer();
    expect(seen).toEqual([200]);
    background.finishUrgent();
    expect(seen).toEqual([200, 201, 300]);
    expect([await first.result(), await second.result()]).toEqual([2, 1]);
    background.finishUrgent();
    vi.runAllTimers();
    expect(seen).toEqual([200, 201, 300, 100, 101]);
    expect(await turn.result()).toBe(2);
  });

  it('goes on by messages in a real worker, answering in between', async () => {
    const channel = new MessageChannel();
    const seen: number[] = [];
    const background = new Background(byMessage(channel));
    const turn = background.add(new Job(counting(2, seen, 1)));
    const save = background.add(new Job(counting(2, seen, 2)), true);
    expect(seen).toEqual([]);
    expect(await save.result()).toBe(2);
    expect(seen).toEqual([200, 201]);
    expect(await turn.result()).toBe(2);
    expect(seen).toEqual([200, 201, 100, 101]);
    channel.port1.close();
  });

  it('forgets a job that is no longer wanted', () => {
    const seen: number[] = [];
    const background = new Background();
    const job = background.add(new Job(counting(50, seen)));
    vi.advanceTimersToNextTimer();
    background.drop(job);
    vi.runAllTimers();
    expect(seen).toEqual([0]);
  });
});
