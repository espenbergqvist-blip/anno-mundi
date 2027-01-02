/**
 * How often the 3D map is drawn (speed pass 5, December 2026). It used to be drawn at every refresh
 * of the screen, 60 or 120 times a second, for as long as a game was open: 41% of a processor core
 * while only the water moved. Now it rests when nothing has touched it for a second: 30 pictures a
 * second, 15 behind the half-dark veil of a window, and none under something that hides it whole,
 * but for one of everything new.
 *
 * The loop still comes by at every refresh and asks here, so that whatever wakes the map is answered
 * in the very next picture. What moves on the map by itself takes its place from the clock, never
 * from the count of pictures, and so keeps its speed.
 */
import type { MapCover } from '@anno/render';

/** The map rests when nothing has touched it for so long. */
const AWAKE_MS = 1000;
/** The time between two pictures at rest, and behind a window's veil. */
const REST_MS = 1000 / 30;
const VEIL_MS = 1000 / 15;
/** A picture may come this much early (screen timings are uneven). */
const SLACK_MS = 2;

/** What is worked out between pictures gets at least this long in each, and never longer (ms). */
const LEAST_MS = 3;
const MOST_MS = 250;

/**
 * How long a picture may spend on work that is spread over several (borders, names): a share of the
 * time that a picture takes on this computer. Counted in real time, however long: where the browser
 * draws without a graphics chip a picture can take two seconds, and a few milliseconds in each would
 * leave the map without its names for minutes.
 */
export function workTime(pictureMs: number, share: number): number {
  return Math.min(MOST_MS, Math.max(LEAST_MS, pictureMs * share));
}

export class Rhythm {
  /** What lies over the map now. */
  covered: MapCover = 'no';
  /** Pictures are left out on purpose: nothing touches the map, or something lies over it. */
  resting = false;
  /**
   * The picture now to be drawn follows the one before without a rest between them, so the time it
   * took tells how quick the computer is. (The tests' own cap is not a rest.)
   */
  steady = false;
  /** Since the last picture nothing has changed on the map but what moves by itself. */
  still = false;
  /** The app has changed something since the last picture. */
  called = true;
  /**
   * Until then the drawing process is left to others, unless there is something new to show or a
   * hand is on the map (see `Turns`).
   */
  notBefore = -Infinity;
  private touched = false;
  private touchedAt = -Infinity;
  private wokenAt = -Infinity;
  private rested = true;
  /** When the last picture was due. */
  private at = -Infinity;

  /**
   * `cap`: the least time between two pictures that a test asks for (0: none); `idle`: the same at
   * rest.
   */
  constructor(
    private readonly cap: number,
    private readonly idle = 0,
  ) {}

  /** The app has changed what the map shows: that is drawn in the next picture. */
  call(): void {
    this.called = true;
  }

  /** The player's hand is on the map: full pace, whatever is thought to lie over it. */
  touch(): void {
    this.touched = true;
  }

  /** A refresh is passed over for a reason of its own. */
  passOver(): void {
    this.rested = true;
  }

  /**
   * Whether a picture is to be drawn at this refresh of the screen. `working`: something new has
   * still to be built; `moving`: the camera flies, an army marches, a season changes.
   */
  draws(now: number, working: boolean, moving: boolean): boolean {
    const told = this.called || working;
    if (this.touched) this.touchedAt = now;
    if (told || this.touched || moving) this.wokenAt = now;
    let rest = 0;
    if (!told && now - this.touchedAt >= AWAKE_MS) {
      if (this.covered === 'all') rest = Infinity;
      else if (this.covered === 'veil') rest = moving ? REST_MS : VEIL_MS;
      else if (now - this.wokenAt >= AWAKE_MS) rest = REST_MS;
    }
    if (!told && now - this.touchedAt >= AWAKE_MS && now < this.notBefore) return false;
    this.resting = rest > 0;
    const gap = Math.max(this.cap, rest, rest > 0 ? this.idle : 0);
    if (gap > 0) {
      // (A tool that stops the clock may also have set it back.)
      if (this.at > now + AWAKE_MS) this.at = now - gap;
      if (now < this.at + gap - SLACK_MS) {
        if (rest > 0) this.rested = true;
        return false;
      }
    }
    // Kept on a steady schedule: counted from the last picture alone, one that comes a little early
    // would be left out, and the one after it would come late.
    this.at = Math.max(this.at + gap, now - gap);
    this.steady = !this.rested;
    this.still = !told && !moving;
    this.called = this.touched = this.rested = false;
    return true;
  }
}

/** A picture that is not told of as finished after so long is waited for no longer (ms). */
const TURN_LIMIT_MS = 5000;

/**
 * Without a graphics chip the browser draws on the processor, for all its pages in one queue. An open
 * map that only moves by itself kept that queue full, and a second map (an online game on the same
 * computer, GitHub's tests) waited up to a second for each of a hundred answers while it opened
 * (2 January 2027: a page stood still for 79 seconds). Now the next picture waits until the last one
 * is finished, and then as long again as that one took.
 */
export class Turns {
  private mark: WebGLSync | null = null;
  private since = 0;

  constructor(
    private readonly gl: Pick<
      WebGL2RenderingContext,
      | 'fenceSync'
      | 'getSyncParameter'
      | 'deleteSync'
      | 'flush'
      | 'SYNC_GPU_COMMANDS_COMPLETE'
      | 'SYNC_STATUS'
      | 'UNSIGNALED'
    >,
  ) {}

  /** A picture has just been ordered. */
  ordered(now: number): void {
    if (this.mark) this.gl.deleteSync(this.mark);
    this.mark = this.gl.fenceSync(this.gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    this.gl.flush();
    this.since = now;
  }

  /** Until when the next one is to wait, as far as is known now; null: nothing new is known. */
  next(now: number): number | null {
    if (!this.mark) return null;
    const took = now - this.since;
    const open = this.gl.getSyncParameter(this.mark, this.gl.SYNC_STATUS) === this.gl.UNSIGNALED;
    if (open && took < TURN_LIMIT_MS) return Infinity;
    this.gl.deleteSync(this.mark);
    this.mark = null;
    return now + Math.min(took, TURN_LIMIT_MS);
  }
}

/**
 * Wakes the map at every call that may change what it shows: at all of the view's methods but the
 * pure questions named here. A method added later wakes it too, without anyone thinking of it.
 */
export function wakeOnCalls<T extends object>(
  view: T,
  questions: readonly (keyof T)[],
  wake: () => void,
): void {
  for (const name of Object.keys(view) as (keyof T)[]) {
    const method = view[name];
    if (typeof method !== 'function' || questions.includes(name)) continue;
    view[name] = ((...given: unknown[]): unknown => {
      wake();
      return method.apply(view, given);
    }) as T[keyof T];
  }
}
