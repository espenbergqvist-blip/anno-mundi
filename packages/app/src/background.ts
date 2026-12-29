/**
 * Work done in small bites (speed pass 4, December 2026). The game's worker answers the page one
 * question after another, so a long job makes everything asked after it wait. A job here is a
 * generator (`Steps`): it works for a few milliseconds, gives way to whatever the page has asked
 * meanwhile, and goes on. Saving after a turn and working out the next turn while the player is
 * still thinking are done this way.
 *
 * Only *when* the work is done depends on the clock, never what comes out of it: a job is given
 * everything it needs at the start and nothing it reads is changed in place.
 */
import type { Steps } from '@anno/sim';

/** How long one bite lasts (one piece of a job may take longer than this). */
const BITE_MS = 8;

/** One job: it can be worked on in bites, finished at once, or simply forgotten. */
export class Job<T> {
  private outcome: { value: T } | { error: unknown } | null = null;
  private waiting: ((o: { value: T } | { error: unknown }) => void)[] = [];

  constructor(private steps: Steps<T> | null) {}

  /** It threw; `finish` throws the same again. */
  get failed(): boolean {
    return this.outcome !== null && 'error' in this.outcome;
  }

  /** Works for about `ms`; true when nothing is left to do. */
  work(ms: number): boolean {
    const until = performance.now() + ms;
    while (!this.outcome && this.steps) {
      try {
        const r = this.steps.next();
        if (r.done) this.settle({ value: r.value });
      } catch (error) {
        this.settle({ error });
      }
      if (performance.now() >= until) break;
    }
    return this.outcome !== null;
  }

  /** The result, doing at once whatever is left. Throws what the job threw. */
  finish(): T {
    while (!this.outcome) this.work(Infinity);
    if ('error' in this.outcome) throw this.outcome.error;
    return this.outcome.value;
  }

  /** The result, once the bites have got there. */
  result(): Promise<T> {
    return new Promise((resolve, reject) => {
      const tell = (o: { value: T } | { error: unknown }) =>
        'error' in o
          ? reject(o.error instanceof Error ? o.error : new Error(String(o.error)))
          : resolve(o.value);
      if (this.outcome) tell(this.outcome);
      else this.waiting.push(tell);
    });
  }

  private settle(o: { value: T } | { error: unknown }): void {
    this.outcome = o;
    this.steps = null; // (it would hold on to everything it worked with)
    for (const tell of this.waiting) tell(o);
    this.waiting = [];
  }
}

/** Calls back once whatever has been asked meanwhile is answered. */
export type Soon = (fn: () => void) => void;

const byTimer: Soon = (fn) => void setTimeout(fn, 0);

/**
 * The same by a message to itself, for a real worker. Browsers hold timers back for 4 ms or more
 * when they follow each other; besides the time lost, such a stop-and-go worker is taken for a
 * light one and put on a slow core of the processor, where a turn that must be worked out at once
 * took two to three times as long (measured on an M4).
 */
export function byMessage(channel = new MessageChannel()): Soon {
  let next: (() => void) | null = null;
  channel.port1.onmessage = () => {
    const fn = next;
    next = null;
    fn?.();
  };
  return (fn) => {
    next = fn;
    channel.port2.postMessage(null);
  };
}

/** Anything that can be worked on in bites. */
type Work = Pick<Job<unknown>, 'work'>;

/** The jobs waiting for quiet moments: the urgent ones first, each kind in the order it came. */
export class Background {
  private readonly urgent: Work[] = [];
  private readonly rest: Work[] = [];
  private waking = false;

  constructor(private readonly soon: Soon = byTimer) {}

  add<T extends Work>(job: T, urgent = false): T {
    (urgent ? this.urgent : this.rest).push(job);
    this.wake();
    return job;
  }

  /** Something urgent is still to be done. */
  get urgentWaiting(): boolean {
    return this.urgent.length > 0;
  }

  /** Does at once whatever urgent work still waits, in its order. */
  finishUrgent(): void {
    while (this.urgent.length) {
      const job = this.urgent[0]!;
      while (!job.work(Infinity));
      this.drop(job);
    }
  }

  /** Forgets a job that is no longer wanted. */
  drop(job: Work): void {
    for (const list of [this.urgent, this.rest]) {
      const i = list.indexOf(job);
      if (i >= 0) list.splice(i, 1);
    }
  }

  private wake(): void {
    if (this.waking || (!this.urgent.length && !this.rest.length)) return;
    this.waking = true;
    // Between two bites the worker answers whatever has been asked.
    this.soon(() => {
      this.waking = false;
      const list = this.urgent.length ? this.urgent : this.rest;
      const job = list[0];
      if (job?.work(BITE_MS)) this.drop(job);
      this.wake();
    });
  }
}
