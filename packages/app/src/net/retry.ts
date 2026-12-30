/**
 * Speed pass 5 (December 2026): opening a lost line again. Before, the first new try came after
 * 1.5 seconds, each next one a second later still, and after ten of them the game gave up. Now the
 * first comes at once and the next after growing waits, for about five minutes; and when the
 * browser says it is online again, or the page is shown again, the tries begin anew at once, also
 * after they had been given up.
 */
import type { Clock } from './session.ts';

/** The wait before each try, in ms (a sleeping laptop runs no timers, so it uses up no tries). */
export const RETRY_WAITS_MS: readonly number[] = [
  0,
  1000,
  2000,
  4000,
  8000,
  ...new Array<number>(19).fill(15_000),
];

export interface RetryOptions {
  clock: Clock;
  /** One try, after so many that have failed; true when there is nothing left to try. */
  attempt: (failed: number) => Promise<boolean>;
  /** Every try has failed (it goes on when `again` is called). */
  givenUp: () => void;
}

export class Retry {
  private state: 'resting' | 'trying' | 'givenUp' = 'resting';
  private step = 0;
  private timer: unknown = null;
  /** A try is under way: the next one waits for it to end. */
  private busy = false;
  /** `again` was called during a try: if that fails, the next comes at once. */
  private hurry = false;
  /** Goes up with every `stop`: a try begun before that says nothing about the line of today. */
  private run = 0;

  constructor(private readonly o: RetryOptions) {}

  /** The line is lost: begins to try, unless it is trying already. */
  start(): void {
    if (this.state !== 'trying') this.begin();
  }

  /** The network may be back: tries at once if the line is still lost. */
  again(): void {
    if (this.state !== 'resting') this.begin();
  }

  /** The line is no longer wanted. */
  stop(): void {
    this.state = 'resting';
    this.run++;
    this.wait(null);
  }

  private begin(): void {
    this.state = 'trying';
    this.step = 0;
    if (this.busy) this.hurry = true;
    else this.wait(RETRY_WAITS_MS[0]!);
  }

  private wait(ms: number | null): void {
    if (this.timer !== null) this.o.clock.cancel(this.timer);
    this.timer = null;
    if (ms === 0) void this.go();
    else if (ms !== null) this.timer = this.o.clock.later(() => void this.go(), ms);
  }

  private async go(): Promise<void> {
    const run = this.run;
    this.timer = null;
    this.busy = true;
    this.hurry = false;
    const done = await this.o.attempt(this.step).catch(() => false);
    this.busy = false;
    if (this.state !== 'trying') return;
    if (done && run === this.run) {
      this.state = 'resting';
      return;
    }
    this.step = this.hurry || run !== this.run ? 0 : this.step + 1;
    const next = RETRY_WAITS_MS[this.step];
    if (next !== undefined) return this.wait(next);
    this.state = 'givenUp';
    this.o.givenUp();
  }
}
