import { describe, expect, it } from 'vitest';
import { handClock } from '../../../../tests/multiplayer/clock.ts';
import { Retry, RETRY_WAITS_MS } from './retry.ts';

/** A line that opens only when `open` is set; notes when each try came. */
function line() {
  const clock = handClock();
  const l = {
    clock,
    open: false,
    tries: [] as number[],
    /** How many had failed before each try, as it was told. */
    failed: [] as number[],
    givenUp: 0,
    /** Set: the next try hangs until it is let go. */
    hang: null as Promise<void> | null,
    retry: null as unknown as Retry,
  };
  l.retry = new Retry({
    clock,
    attempt: async (failed) => {
      l.tries.push(clock.now());
      l.failed.push(failed);
      if (l.hang) await l.hang;
      return l.open;
    },
    givenUp: () => void l.givenUp++,
  });
  return l;
}

describe('opening a lost line again (speed pass 5)', () => {
  it('tries at once, then after growing waits, for about five minutes', async () => {
    const l = line();
    l.retry.start();
    expect(l.tries).toEqual([0]);
    l.retry.start(); // (the old line and the new both said it is lost: one series is enough)
    await l.clock.advance(15_000);
    expect(l.tries).toEqual([0, 1000, 3000, 7000, 15_000]);
    await l.clock.advance(600_000);
    expect(l.tries).toHaveLength(RETRY_WAITS_MS.length);
    expect(l.tries.at(-1)).toBeGreaterThanOrEqual(290_000);
    expect(l.givenUp).toBe(1);
    expect(l.clock.waiting()).toBe(0);
  });

  it('rests once the line is open', async () => {
    const l = line();
    l.retry.start();
    await l.clock.advance(1500);
    l.open = true;
    await l.clock.advance(60_000);
    expect(l.tries).toEqual([0, 1000, 3000]);
    l.retry.again(); // The page is shown again: nothing is lost, nothing is tried.
    await l.clock.advance(60_000);
    expect(l.tries).toHaveLength(3);
    expect(l.givenUp).toBe(0);
  });

  it('tries at once when the network may be back, also after giving up', async () => {
    const l = line();
    l.retry.start();
    await l.clock.advance(20_000); // the next try would come at 30 s
    l.retry.again();
    expect(l.tries.at(-1)).toBe(20_000);
    await l.clock.advance(1000); // and the waits are short again
    expect(l.tries.at(-1)).toBe(21_000);
    expect(l.failed).toEqual([0, 1, 2, 3, 4, 0, 1]);
    await l.clock.advance(900_000);
    expect(l.givenUp).toBe(1);
    const n = l.tries.length;
    l.open = true;
    l.retry.again();
    await l.clock.advance(0);
    expect(l.tries).toHaveLength(n + 1);
    await l.clock.advance(60_000);
    expect(l.tries).toHaveLength(n + 1);
  });

  it('does not run two tries at a time, and does not wait after one that was overtaken', async () => {
    const l = line();
    let letGo = () => {};
    l.hang = new Promise((done) => (letGo = done));
    l.retry.start();
    l.retry.again();
    await l.clock.advance(4000);
    expect(l.tries).toEqual([0]);
    l.hang = null;
    letGo();
    await l.clock.advance(0);
    expect(l.tries).toEqual([0, 4000]);
  });

  it('is over when the game is left, whatever a try still under way comes to', async () => {
    const l = line();
    let letGo = () => {};
    l.hang = new Promise((done) => (letGo = done));
    l.retry.start();
    l.retry.stop();
    // Another game is played now, and its line is lost while the old try still hangs.
    l.retry.start();
    l.hang = null;
    l.open = true;
    letGo();
    await l.clock.advance(0);
    expect(l.tries).toHaveLength(2);
    l.retry.stop();
    await l.clock.advance(600_000);
    expect(l.tries).toHaveLength(2);
    expect(l.givenUp).toBe(0);
  });
});
