/**
 * How sharply the 3D map is drawn (image points per screen point) with automatic graphics. It
 * follows the graphics chip: down when pictures come late, up again when they have come quickly for
 * a while, so that moving the map stays smooth on any computer (graphics pass).
 *
 * Speed pass 4 (December 2026): it used to rest at a sharpness where the chip left out two to four
 * pictures in 45, a stutter several times a second. That is now too sharp as well, and what was too
 * sharp once is tried again less and less often.
 */

/** Pictures looked at together, and the size of a step. */
const LOOK = 45;
const STEP = 0.125;
/** Average time between two pictures, in ms: above, too slow; below, quick. (60 a second: 16.7.) */
const SLOW_MS = 18.5;
const QUICK_MS = 17.3;
/** A picture this late means that a 60 Hz screen had to show the one before twice. */
const LATE_MS = 25;
/** The chip is to blame for a late picture if the page itself worked less than this on it. */
const LITTLE_WORK_MS = 10;
/** Quick looks in a row before a step up. */
const CALM = 6;
/** The same above a sharpness that was too much before: at first, and at most (about 70 s). */
const FIRST_WAIT = 12;
const LONGEST_WAIT = 96;
/** A step up has proved itself after this many looks (about 30 s). */
const HELD = 40;

export class Sharpness {
  value: number;
  /** The sharpest that has not been too much. */
  private ceiling: number;
  private pictures = 0;
  private time = 0;
  private late = 0;
  private lateBefore = false;
  private quick = 0;
  private wait = FIRST_WAIT;
  /** Looks since a step above the ceiling was tried (`HELD` and more: none is being tried). */
  private held = HELD;

  constructor(
    private readonly least: number,
    private readonly most: number,
    start: number,
  ) {
    this.value = start;
    this.ceiling = most;
  }

  /** Starts afresh from this sharpness (the player chose other graphics). */
  reset(value: number): void {
    this.value = value;
    this.ceiling = this.most;
    this.pictures = this.time = this.late = this.quick = 0;
    this.lateBefore = false;
    this.wait = FIRST_WAIT;
    this.held = HELD;
  }

  /**
   * One picture: how long after the one before it came, and how long the page had worked on that
   * one. True when the sharpness has changed.
   */
  picture(gapMs: number, workMs: number): boolean {
    this.pictures++;
    this.time += gapMs;
    if (gapMs > LATE_MS && workMs < LITTLE_WORK_MS) this.late++;
    if (this.pictures < LOOK) return false;
    const average = this.time / this.pictures;
    const late = this.late >= 2;
    const tooMuch = average > SLOW_MS || (late && (this.lateBefore || this.held < HELD));
    this.pictures = this.time = this.late = 0;
    this.lateBefore = late;
    if (++this.held === HELD) this.wait = FIRST_WAIT;
    if (tooMuch) {
      this.quick = 0;
      if (this.value <= this.least) return false;
      if (this.held < HELD) this.wait = Math.min(LONGEST_WAIT, this.wait * 2);
      this.held = HELD;
      this.value = Math.max(this.least, this.value - STEP);
      this.ceiling = this.value;
      return true;
    }
    this.quick = average < QUICK_MS && !late ? this.quick + 1 : 0;
    const known = this.value < this.ceiling;
    if (this.value >= this.most || this.quick < (known ? CALM : this.wait)) return false;
    this.quick = 0;
    if (!known) this.held = 0;
    this.value = Math.min(this.most, this.value + STEP);
    this.ceiling = Math.max(this.ceiling, this.value);
    return true;
  }
}
