/**
 * How sharply the 3D map is drawn (image points per screen point) with automatic graphics. It
 * follows the graphics chip: down when pictures come late, up again when they have come quickly for
 * a while, so that moving the map stays smooth on any computer (graphics pass).
 *
 * Speed pass 4 (December 2026): it used to rest at a sharpness where the chip left out two to four
 * pictures in 45, a stutter several times a second. That is now too sharp as well, and what was too
 * sharp once is tried again less and less often.
 *
 * Speed pass 5: it knew only screens that show 60 pictures a second. A browser's energy saver shows
 * 30, whatever is drawn; the map took that for a weak chip and made itself as dull as it could, for
 * nothing. Now, when not one picture comes in time, the map leaves out a few and listens: with
 * nothing to draw a weak chip's screen is quick again, and a slow screen is not. Pictures in which
 * the page itself was busy (building towns just after a save has opened) no longer count against
 * the chip while they are few. And a map at rest shows nothing of the chip: it is not judged.
 */

/** Pictures looked at together, and the size of a step. */
const LOOK = 45;
const STEP = 0.125;
/** The time between two pictures when the screen shows 60 a second (or more: that is enough). */
const NORMAL_MS = 1000 / 60;
/** Average time between two pictures, by the screen's pace: above, too slow; below, quick. */
const SLOW = 18.5 / NORMAL_MS;
const QUICK = 17.3 / NORMAL_MS;
/** A picture this much later than the pace: the screen had to show the one before once more. */
const LATE_MS = 25 - NORMAL_MS;
/** The chip is to blame for a late picture if the page itself worked less than this on it. */
const LITTLE_WORK_MS = 10;
/** Quick looks in a row before a step up. */
const CALM = 6;
/** The same above a sharpness that was too much before: at first, and at most (about 70 s). */
const FIRST_WAIT = 12;
const LONGEST_WAIT = 96;
/** A step up has proved itself after this many looks (about 30 s); after so few it seems to hold. */
const HELD = 40;
const TRIED = 3;
/** So many looks without a step: this is the right sharpness for now. */
const SETTLED = 16;
/** No picture takes this long: the tab was hidden, or the computer slept. */
const AWAY_MS = 1000;

/** Listening: refreshes that may still wait for the last pictures, and those that must agree. */
const DRAIN = 3;
const AGREE = 3;
/** They agree when they differ by less than this; a pace is quicker when it comes so much sooner. */
const ALIKE = 0.15;
/** The slowest pace a screen is believed to have (20 pictures a second). */
const SLOWEST_MS = 50;
/** Listening ends without an answer after so many refreshes. */
const LISTEN = 12;
/** So many pictures of a look may come in time by chance although the screen is slow. */
const CHANCE = 2;
/** Looks before the screen is asked again: at first, and at most (doubled each time). */
const ASK_AGAIN = 5;
const ASK_SELDOM = 160;
/** So many quicker refreshes within a look, and a slow pace is over. */
const QUICKER = 3;
/** Refreshes until a slow pace is checked again: at rest, and while the map moves (10 and 40 s). */
const CHECK = 300;
const CHECK_MOVING = 1200;

export class Sharpness {
  value: number;
  /** The sharpest that has not been too much. */
  private ceiling: number;
  private pictures = 0;
  private time = 0;
  private late = 0;
  private lateBefore = false;
  /** Late pictures on which the page itself had worked long, and the time they took. */
  private busy = 0;
  private busyTime = 0;
  /** Pictures of this look that came in time. */
  private inTime = 0;
  private quick = 0;
  private wait = FIRST_WAIT;
  /** Looks since a step above the ceiling was tried (`HELD` and more: none is being tried). */
  private held = HELD;
  /** Looks since the last change, and whether the last one was too slow. */
  private since = 0;
  private tooSlow = false;
  /** How long the map has rested since that last counted like a quick look. */
  private rested = 0;

  /** The screen's own pace: the time between two pictures when nothing is too slow. */
  private pace = NORMAL_MS;
  /** The sharpest that the chip has not been found too weak for: a slow screen takes none of it. */
  private good: number;
  /** While listening: how long each refresh took to come. */
  private heard: number[] | null = null;
  /** A slow look waits for what is heard. */
  private accused = false;
  /** Looks until the screen may be asked, and the wait after that. */
  private ask = 0;
  private patience = ASK_AGAIN;
  /** Refreshes at a slow pace since it was checked, and how many of the last came sooner. */
  private refreshes = 0;
  private sooner = 0;

  constructor(
    private readonly least: number,
    private readonly most: number,
    start: number,
  ) {
    this.value = this.good = start;
    this.ceiling = most;
  }

  /** Starts afresh from this sharpness (the player chose other graphics). */
  reset(value: number): void {
    this.value = this.good = value;
    this.afresh();
  }

  /** Forgets everything but the sharpness and the screen's pace. */
  private afresh(): void {
    this.newLook();
    this.ceiling = this.most;
    this.quick = this.since = this.rested = this.ask = this.refreshes = this.sooner = 0;
    this.lateBefore = this.tooSlow = this.accused = false;
    this.wait = FIRST_WAIT;
    this.held = HELD;
    this.patience = ASK_AGAIN;
    this.heard = null;
  }

  private newLook(): void {
    this.pictures = this.time = this.late = this.busy = this.busyTime = this.inTime = 0;
  }

  /** Quick looks needed for a step up from here. */
  private get needed(): number {
    return this.value < this.ceiling ? CALM : this.wait;
  }

  /** Pictures are to be left out for now (a fifth of a second): the screen is asked for its pace. */
  get listening(): boolean {
    return this.heard !== null;
  }

  /**
   * It is on its way to another sharpness, or due to try one: the map should draw at full pace
   * although nothing moves, for a map at rest cannot be judged.
   */
  get settling(): boolean {
    if (this.value < this.most && this.quick >= this.needed - 1) return true;
    if (this.since >= SETTLED) return false;
    if (this.tooSlow) return this.value > this.least;
    return this.value < Math.min(this.most, this.ceiling) || this.held < TRIED;
  }

  /** At its sharpest for good: pictures with less in them (fewer shadows) cannot mislead it. */
  get proved(): boolean {
    return this.value >= this.most && this.held >= HELD;
  }

  /**
   * One refresh of the screen, whether a picture is drawn for it or not: how long after the one
   * before it came, and whether the map is at rest. True when the sharpness has changed.
   */
  refresh(gapMs: number, resting: boolean): boolean {
    if (this.heard) return this.hear(this.heard, gapMs);
    if (gapMs > AWAY_MS) return false;
    if (resting) this.rest(gapMs);
    if (this.pace === NORMAL_MS) return false;
    // A slow pace is believed until the screen is quicker again.
    if (++this.refreshes % LOOK === 0) this.sooner = 0;
    if (gapMs < this.pace * (1 - ALIKE) && ++this.sooner >= QUICKER) return this.believe(NORMAL_MS);
    // (A chip that holds up every single refresh would hide that: now and then one picture is
    // left out to see.)
    if (this.refreshes >= (resting ? CHECK : CHECK_MOVING)) {
      this.refreshes = this.sooner = 0;
      this.heard = [];
    }
    return false;
  }

  /**
   * Rest passes for quick looks, so that a map mostly looked at is tried as often as before; but the
   * last one before a step up, and the first ones after it, must be seen (`settling`).
   */
  private rest(gapMs: number): void {
    // Late pictures of two looks in a row are the chip's fault; but a click holds up a picture or two, and
    // on a map that rests between clicks every look has one. So a rest ends the row. (A chip that is too
    // slow shows in how long its pictures take, and that is added up over a rest: a click wakes the map
    // for less than one look on it.)
    this.late = 0;
    this.lateBefore = false;
    this.rested += gapMs;
    if (this.rested < LOOK * this.pace) return;
    this.rested = 0;
    if (this.quick < this.needed - 1) this.quick++;
    if (this.held >= TRIED) this.hold();
  }

  /** The last step up has held for one more look. */
  private hold(): void {
    if (++this.held === HELD) this.wait = FIRST_WAIT;
  }

  /** A refresh for which no picture had to be drawn (at first one may still wait for the last). */
  private hear(heard: number[], gapMs: number): boolean {
    heard.push(gapMs);
    if (this.pace > NORMAL_MS && gapMs < this.pace * (1 - ALIKE)) return this.believe(NORMAL_MS);
    // (A tab that was hidden meanwhile, or a computer that slept, says nothing: the next slow look
    // asks again.)
    if (gapMs > AWAY_MS) this.accused = false;
    // The screen keeps its pace with nothing to draw: it was the chip.
    if (!this.accused || gapMs < this.pace * SLOW) return this.unheard();
    if (heard.length < DRAIN + AGREE) return false;
    const last = heard.slice(-AGREE);
    const pace = last.reduce((sum, ms) => sum + ms, 0) / AGREE;
    if (last.every((ms) => Math.abs(ms - pace) < pace * ALIKE))
      return pace > SLOWEST_MS ? this.unheard() : this.believe(pace);
    return heard.length < LISTEN ? false : this.unheard();
  }

  /**
   * No more listening: a slow look is put down to the chip. (Also when the app cannot wait,
   * because something on the map has changed.) True when the sharpness has changed.
   */
  unheard(): boolean {
    this.heard = null;
    if (!this.accused) return false;
    this.accused = false;
    this.ask = this.patience;
    this.patience = Math.min(ASK_SELDOM, this.patience * 2);
    return this.stepDown();
  }

  /** From now on pictures are judged by this pace. */
  private believe(pace: number): boolean {
    this.pace = pace;
    this.afresh();
    if (pace === NORMAL_MS || this.value >= this.good) return false;
    // What was taken away since the screen became slow is given back.
    this.value = this.good;
    return true;
  }

  private stepDown(): boolean {
    this.quick = 0;
    if (this.value <= this.least) return false;
    if (this.held < HELD) this.wait = Math.min(LONGEST_WAIT, this.wait * 2);
    this.held = HELD;
    this.value = Math.max(this.least, this.value - STEP);
    this.ceiling = this.value;
    this.since = 0;
    return true;
  }

  /**
   * One picture: how long after the one before it came, and how long the page had worked on that
   * one. (Not those of a map at rest, nor the first after a pause: they come late on purpose.)
   * True when the sharpness has changed.
   */
  picture(gapMs: number, workMs: number): boolean {
    if (gapMs > AWAY_MS) return false;
    this.pictures++;
    this.time += gapMs;
    if (gapMs < this.pace * SLOW) this.inTime++;
    if (gapMs > this.pace + LATE_MS) {
      if (workMs < LITTLE_WORK_MS) this.late++;
      else {
        this.busy++;
        this.busyTime += gapMs;
      }
    }
    if (this.pictures < LOOK) return false;
    // A page that is busy now and then says nothing of the chip. One that is busy most of the time
    // is on a slow computer, and there a duller image has always been the answer.
    const few = this.busy * 2 < LOOK;
    const average = few
      ? (this.time - this.busyTime) / (this.pictures - this.busy)
      : this.time / this.pictures;
    const slow = average > this.pace * SLOW;
    const late = this.late >= 2;
    const inTime = this.inTime;
    this.newLook();
    this.tooSlow = slow || (late && (this.lateBefore || this.held < HELD));
    this.lateBefore = late;
    this.since++;
    this.hold();
    if (this.ask > 0) this.ask--;
    if (this.tooSlow) {
      if (slow && average <= SLOWEST_MS && inTime <= CHANCE && this.ask === 0) {
        // Hardly one came in time: is it the chip, or the screen?
        this.accused = true;
        this.heard = [];
        return false;
      }
      const changed = this.stepDown();
      // (No screen is as slow as that.)
      if (average > SLOWEST_MS) this.good = this.value;
      return changed;
    }
    this.good = this.value;
    this.ask = 0;
    this.patience = ASK_AGAIN;
    this.quick = average < this.pace * QUICK && !late ? this.quick + 1 : 0;
    if (this.value >= this.most || this.quick < this.needed) return false;
    if (this.value >= this.ceiling) this.held = 0;
    this.quick = this.since = 0;
    this.value = Math.min(this.most, this.value + STEP);
    this.ceiling = Math.max(this.ceiling, this.value);
    return true;
  }
}
