/**
 * Test helpers only (never imported by the game): make-believe screens, browsers and graphics chips,
 * to see how the 3D map judges them (speed pass 5). The chip needs some time for each picture. The
 * browser hands out refreshes of the screen, but holds them back while the page is at work or too
 * many pictures wait for the chip.
 */
import { Rhythm } from '../rhythm.ts';
import { Sharpness } from '../sharpness.ts';

export interface Computer {
  /** Refreshes a second. */
  hz?: number;
  /** The browser's energy saver: at most 30 refreshes a second. */
  saver?: (ms: number) => boolean;
  /** How long the chip needs for a picture this sharp. */
  chip: (sharpness: number, ms: number) => number;
  /** How long the page works on picture number `n`. */
  page?: (n: number, ms: number) => number;
  /** Pictures that may wait for the chip. With 1, every refresh waits until the last one is done. */
  queue?: number;
  /** Whether the player's hand is on the map (left out: always). */
  hand?: (ms: number) => boolean;
}

export interface Run {
  /** Each change of the sharpness, and when it came. */
  steps: { ms: number; value: number }[];
  /** When each picture was drawn. */
  pictures: number[];
  /** Refreshes without a picture. */
  leftOut: number;
}

/** A chip that needs so many ms for the sharpest picture (2), and less for a duller one. */
export const chip = (msAtTwo: number) => (sharpness: number) =>
  1 + ((msAtTwo - 1) * sharpness * sharpness) / 4;

/** The sharpness at this time of a run. */
export const valueAt = (r: Run, ms: number): number =>
  r.steps.filter((s) => s.ms <= ms).at(-1)!.value;

/** Pictures drawn between two times. */
export const between = (r: Run, from: number, to: number): number =>
  r.pictures.filter((ms) => ms >= from && ms < to).length;

/** Plays the start of the map's frame loop (mapView3d.ts) on this computer for so long. */
export function simulate(c: Computer, forMs: number, by: 'now' | 'before' = 'now'): Run {
  const tick = 1000 / (c.hz ?? 60);
  const old = by === 'before' ? new Before(0.7, 2, 1.5) : null;
  const sharpness = new Sharpness(0.7, 2, 1.5);
  const rhythm = new Rhythm(0);
  const value = () => (old ?? sharpness).value;
  const run: Run = { steps: [{ ms: 0, value: 1.5 }], pictures: [], leftOut: 0 };
  let now = 0;
  let refreshed = -tick;
  let last = -tick;
  let work = 0;
  let chipFree = 0;
  let waiting: number[] = [];
  while (now < forMs) {
    let changed: boolean;
    let draw = true;
    if (old) changed = old.picture(now - last, work);
    else {
      changed = sharpness.refresh(now - refreshed, rhythm.resting);
      if (c.hand?.(now) ?? true) rhythm.touch();
      if (sharpness.listening) rhythm.passOver();
      draw = !sharpness.listening && rhythm.draws(now, false, sharpness.settling);
      if (draw && rhythm.steady && !rhythm.resting && sharpness.picture(now - last, work))
        changed = true;
    }
    refreshed = now;
    let busy = 0;
    if (draw) {
      last = now;
      work = busy = c.page?.(run.pictures.length, now) ?? 2;
      chipFree = Math.max(now + work, chipFree) + c.chip(value(), now);
      waiting.push(chipFree);
      run.pictures.push(now);
    } else run.leftOut++;
    if (changed) run.steps.push({ ms: now, value: value() });
    // The next refresh for which the browser, the page and the chip are ready.
    const least = c.saver?.(now) ? 1000 / 30 : tick;
    for (let n = Math.round(now / tick) + 1; ; n++) {
      const next = n * tick;
      if (next < now + least - 1 || next < now + busy) continue;
      waiting = waiting.filter((done) => done > next);
      if (waiting.length >= (c.queue ?? 2)) continue;
      now = next;
      break;
    }
  }
  return run;
}

/** How the map judged pictures before speed pass 5 (it knew only screens of 60 a second). */
class Before {
  private ceiling: number;
  private pictures = 0;
  private time = 0;
  private late = 0;
  private lateBefore = false;
  private quick = 0;
  private wait = 12;
  private held = 40;

  constructor(
    private readonly least: number,
    private readonly most: number,
    public value: number,
  ) {
    this.ceiling = most;
  }

  picture(gapMs: number, workMs: number): boolean {
    this.pictures++;
    this.time += gapMs;
    if (gapMs > 25 && workMs < 10) this.late++;
    if (this.pictures < 45) return false;
    const average = this.time / this.pictures;
    const late = this.late >= 2;
    const tooMuch = average > 18.5 || (late && (this.lateBefore || this.held < 40));
    this.pictures = this.time = this.late = 0;
    this.lateBefore = late;
    if (++this.held === 40) this.wait = 12;
    if (tooMuch) {
      this.quick = 0;
      if (this.value <= this.least) return false;
      if (this.held < 40) this.wait = Math.min(96, this.wait * 2);
      this.held = 40;
      this.value = Math.max(this.least, this.value - 0.125);
      this.ceiling = this.value;
      return true;
    }
    this.quick = average < 17.3 && !late ? this.quick + 1 : 0;
    const known = this.value < this.ceiling;
    if (this.value >= this.most || this.quick < (known ? 6 : this.wait)) return false;
    this.quick = 0;
    if (!known) this.held = 0;
    this.value = Math.min(this.most, this.value + 0.125);
    this.ceiling = Math.max(this.ceiling, this.value);
    return true;
  }
}
