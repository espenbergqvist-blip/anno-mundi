/**
 * A clock moved on by hand, for the multiplayer tests (speed pass 5, December 2026): any number of
 * timers, run in the order they fall due. Between two of them the real messages on the wire get
 * the time to arrive, so that what one laptop asks can be answered before it looks again.
 */
import type { Clock } from '../../packages/app/src/net/session.ts';

export interface HandClock extends Clock {
  /** Moves the clock on by `ms`, running whatever falls due on the way. */
  advance(ms: number): Promise<void>;
  /** How many timers wait. */
  waiting(): number;
}

/** `settleMs`: real time left to the wire after each timer (0: nothing goes over a wire). */
export function handClock(settleMs = 0): HandClock {
  let t = 0;
  let next = 1;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const settle = async () => {
    await new Promise<void>((done) => setTimeout(done, settleMs));
    // However busy the computer is: enough rounds of the event loop for a question to go to the
    // relay and on to the other laptop, and for the answer to come back the same way.
    if (settleMs)
      for (let i = 0; i < 20; i++) await new Promise<void>((done) => setImmediate(done));
  };
  return {
    now: () => t,
    later(fn, ms) {
      timers.set(next, { at: t + ms, fn });
      return next++;
    },
    cancel(handle) {
      timers.delete(handle as number);
    },
    async advance(ms) {
      const until = t + ms;
      await settle(); // (what has just been begun may still set timers of its own)
      for (;;) {
        const due = [...timers].filter(([, x]) => x.at <= until);
        if (!due.length) break;
        const [id, timer] = due.reduce((a, b) => (b[1].at < a[1].at ? b : a));
        timers.delete(id);
        t = Math.max(t, timer.at);
        timer.fn();
        await settle();
      }
      t = until;
      await settle();
    },
    waiting: () => timers.size,
  };
}
