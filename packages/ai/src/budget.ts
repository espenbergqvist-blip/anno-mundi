/**
 * Deterministic AI work budget (brief §3 rule 4, §5.15): effort is counted in
 * work units, never in milliseconds. `onWork` lets tests inject artificial
 * delay to prove decisions never depend on time.
 */
export class Budget {
  private used = 0;
  private readonly cap: number;
  private readonly onWork: (() => void) | undefined;

  constructor(cap: number, onWork: (() => void) | undefined = undefined) {
    this.cap = cap;
    this.onWork = onWork;
  }

  /** Spends n units; returns false once the cap is reached (switch to fallback rules). */
  spend(n = 1): boolean {
    if (this.used + n > this.cap) return false;
    this.used += n;
    this.onWork?.();
    return true;
  }

  get exhausted(): boolean {
    return this.used >= this.cap;
  }

  get spent(): number {
    return this.used;
  }
}
