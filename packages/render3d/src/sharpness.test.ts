import { describe, expect, it } from 'vitest';
import { Sharpness } from './sharpness.ts';
import { between, chip, simulate, valueAt, type Computer } from './testing/screen.ts';

/** One look: 45 pictures, of which so many come late. */
function look(s: Sharpness, late: number, workMs = 3): void {
  for (let i = 0; i < 45; i++) s.picture(i < late ? 33.3 : 16.7, workMs);
}
/** A graphics chip that leaves out three pictures in 45 above a certain sharpness. */
function play(s: Sharpness, looks: number, limit: number): { late: number; tries: number } {
  let late = 0;
  let tries = 0;
  for (let i = 0; i < looks; i++) {
    const before = s.value;
    const slow = before > limit;
    look(s, slow ? 3 : 0);
    if (slow) late += 3;
    if (before <= limit && s.value > limit) tries++;
  }
  return { late, tries };
}

describe('the sharpness of the 3D map (graphics pass, speed pass 4)', () => {
  it('goes down at once when pictures are slow, but not below the least', () => {
    const s = new Sharpness(0.7, 2, 1);
    for (let i = 0; i < 45; i++) s.picture(i % 3 ? 16.7 : 33.3, 3);
    expect(s.value).toBe(0.875);
    for (let k = 0; k < 5; k++) for (let i = 0; i < 45; i++) s.picture(i % 3 ? 33.3 : 16.7, 3);
    expect(s.value).toBe(0.7);
  });

  it('goes down when the graphics chip keeps leaving out a few pictures', () => {
    const s = new Sharpness(0.7, 2, 2);
    look(s, 3);
    expect(s.value).toBe(2); // (Once may be chance.)
    look(s, 3);
    expect(s.value).toBe(1.875);
    look(s, 3);
    expect(s.value).toBe(1.75);
    look(s, 0);
    look(s, 1);
    expect(s.value).toBe(1.75);
  });

  it('stays when the page itself was busy: a duller image would not help', () => {
    const s = new Sharpness(0.7, 2, 2);
    for (let i = 0; i < 6; i++) look(s, 3, 20);
    expect(s.value).toBe(2);
  });

  it('goes up step by step while pictures come quickly', () => {
    const s = new Sharpness(0.7, 2, 1.5);
    for (let i = 0; i < 6; i++) look(s, 0);
    expect(s.value).toBe(1.625);
    for (let i = 0; i < 18; i++) look(s, 1);
    expect(s.value).toBe(2);
    for (let i = 0; i < 30; i++) look(s, 0);
    expect(s.value).toBe(2);
  });

  it('tries what was too much less and less often', () => {
    const s = new Sharpness(0.7, 2, 1.5);
    play(s, 60, 1.75);
    expect(s.value).toBeLessThanOrEqual(1.875);
    // Ten minutes: 800 looks of 45 pictures. At most one short try in 70 seconds.
    const r = play(s, 800, 1.75);
    expect(r.tries).toBeGreaterThan(5);
    expect(r.tries).toBeLessThanOrEqual(10);
    expect(r.late).toBeLessThanOrEqual(3 * 10);
  });

  it('comes back to full sharpness when the chip has cooled down', () => {
    const s = new Sharpness(0.7, 2, 2);
    play(s, 400, 1.25);
    expect(s.value).toBeLessThanOrEqual(1.375);
    play(s, 400, 2);
    expect(s.value).toBe(2);
  });

  it('starts afresh when the player chooses other graphics', () => {
    const s = new Sharpness(0.7, 2, 2);
    play(s, 200, 1);
    s.reset(1.5);
    expect(s.value).toBe(1.5);
    for (let i = 0; i < 6; i++) look(s, 0);
    expect(s.value).toBe(1.625);
  });
});

describe('the sharpness on make-believe computers (speed pass 5)', () => {
  const MINUTE = 60_000;
  const always = () => true;

  it('judges ordinary screens and chips just as before', () => {
    for (const hz of [60, 120])
      for (const ms of [8, 15, 18, 25, 32, 40, 60]) {
        const c = { hz, chip: chip(ms) };
        const now = simulate(c, 2 * MINUTE);
        const before = simulate(c, 2 * MINUTE, 'before');
        expect(now.steps.map((s) => s.value)).toEqual(before.steps.map((s) => s.value));
        now.steps.forEach((s, i) => expect(s.ms - before.steps[i]!.ms).toBeLessThan(100));
        expect(now.leftOut).toBeLessThanOrEqual(1);
      }
  });

  it('is no slower than before where every refresh waits for the chip', () => {
    // (There a weak chip looks just like a slow screen, so the screen is asked: a picture each time.)
    for (const ms of [15, 18, 25, 32, 40, 60, 100, 160]) {
      const c = { chip: chip(ms), queue: 1 };
      const now = simulate(c, 2 * MINUTE);
      const before = simulate(c, 2 * MINUTE, 'before');
      expect(now.steps.map((s) => s.value)).toEqual(before.steps.map((s) => s.value));
      now.steps.forEach((s, i) => expect(s.ms - before.steps[i]!.ms).toBeLessThan(400));
      expect(now.leftOut).toBeLessThanOrEqual(5);
      expect(now.pictures.length).toBeGreaterThan(before.pictures.length * 0.997);
    }
  });

  it('is no slower than before on 60 computers with uneven chips', () => {
    let seed = 11;
    const chance = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
    let now = 0;
    let before = 0;
    for (let i = 0; i < 60; i++) {
      const need = chip(5 + chance() * 120);
      const uneven = chance() * 0.3;
      const c: Computer = {
        hz: i % 3 ? 60 : 120,
        queue: 1 + (i % 2),
        // The same unevenness for both, by the time.
        chip: (s, ms) => need(s) * (1 + uneven * (Math.abs(Math.sin(ms * 12.9898)) - 0.5)),
      };
      now += simulate(c, 2 * MINUTE).pictures.length;
      before += simulate(c, 2 * MINUTE, 'before').pictures.length;
    }
    expect(now).toBeGreaterThan(before * 0.995);
  });

  it("stays sharp in a browser's energy saver", () => {
    for (const hz of [60, 120])
      for (const queue of [1, 2])
        for (const ms of [8, 15, 25]) {
          const c = { hz, queue, chip: chip(ms), saver: always };
          expect(simulate(c, MINUTE, 'before').steps.at(-1)!.value).toBe(0.7);
          const now = simulate(c, MINUTE);
          // One short stop to listen, and no step down at all.
          expect(Math.min(...now.steps.map((s) => s.value))).toBe(1.5);
          expect(now.leftOut).toBeLessThanOrEqual(6);
          expect(valueAt(now, 45_000)).toBe(2);
        }
  });

  it('comes to rest in the energy saver where a weak chip can hold it', () => {
    for (const queue of [1, 2])
      for (const [ms, holds] of [
        [45, 1.625],
        [60, 1.375],
        [100, 1],
        [160, 0.75],
      ] as const) {
        const c = { queue, chip: chip(ms), saver: always };
        const r = simulate(c, 5 * MINUTE);
        const late = r.steps.filter((s) => s.ms > MINUTE);
        // (With 1.25 of the pictures waiting a chip holds a little more.)
        expect(Math.min(...late.map((s) => s.value))).toBeGreaterThanOrEqual(holds);
        expect(Math.max(...late.map((s) => s.value))).toBeLessThanOrEqual(holds + 0.375);
        // Four minutes: a try above it now and then, none of them for long.
        expect(late.length).toBeLessThanOrEqual(8);
        expect(between(r, MINUTE, 5 * MINUTE)).toBeGreaterThan(240 * 30 * 0.97);
      }
  });

  it('notices when the energy saver comes and goes', () => {
    for (const queue of [1, 2]) {
      const comes = { queue, chip: chip(10), saver: (ms: number) => ms > 40_000 };
      expect(valueAt(simulate(comes, MINUTE), 40_000)).toBe(2);
      expect(valueAt(simulate(comes, MINUTE), 45_000)).toBe(2);
      // A chip that can do much more at 30 a second than at 60, with a player who sometimes rests.
      const goes = {
        queue,
        chip: chip(50),
        saver: (ms: number) => ms < MINUTE,
        hand: (ms: number) => ms % 10_000 < 5000,
      };
      const r = simulate(goes, 3 * MINUTE);
      expect(valueAt(r, 59_000)).toBeGreaterThanOrEqual(1.5);
      expect(valueAt(r, 80_000)).toBeLessThanOrEqual(1.25);
      // (Five seconds of play, second by second at 60 pictures.)
      expect(between(r, 170_000, 175_000)).toBeGreaterThan(290);
      // Even if the map is never at rest it is noticed in the end.
      const busy = simulate({ ...goes, hand: always }, 3 * MINUTE);
      expect(between(busy, 170_000, 175_000)).toBeGreaterThan(290);
    }
  });

  it('takes a slow screen as it is, but 20 pictures a second for no screen', () => {
    for (const hz of [50, 30, 24]) {
      const r = simulate({ hz, chip: chip(12) }, MINUTE);
      expect(Math.min(...r.steps.map((s) => s.value))).toBe(1.5);
      expect(r.steps.at(-1)!.value).toBe(2);
    }
    expect(simulate({ hz: 15, chip: chip(12) }, MINUTE).steps.at(-1)!.value).toBe(0.7);
  });

  it('does not hold a few busy pictures against the chip, but most of them as before', () => {
    // Towns are built for three seconds after a save has opened: every third picture is held up.
    const opening = {
      chip: chip(8),
      page: (n: number, ms: number) => (ms < 3000 && n % 3 === 0 ? 45 : 3),
    };
    expect(Math.min(...simulate(opening, MINUTE, 'before').steps.map((s) => s.value))).toBe(1.125);
    expect(Math.min(...simulate(opening, MINUTE).steps.map((s) => s.value))).toBe(1.5);
    expect(
      Math.min(...simulate({ ...opening, saver: always }, MINUTE).steps.map((s) => s.value)),
    ).toBe(1.5);
    // A slow computer, on which most pictures are like that.
    const slow = { chip: chip(8), page: (n: number) => (n % 3 ? 30 : 3) };
    const now = simulate(slow, MINUTE).steps;
    const before = simulate(slow, MINUTE, 'before').steps;
    expect(now.map((s) => s.value)).toEqual(before.map((s) => s.value));
    now.forEach((s, i) => expect(s.ms - before[i]!.ms).toBeLessThan(50));
    expect(now.at(-1)!.value).toBe(0.7);
    // A weak chip is not excused by a few busy pictures.
    const weak = simulate({ ...opening, chip: chip(60) }, MINUTE);
    expect(weak.steps.at(-1)!.value).toBeLessThanOrEqual(1.125);
  });

  it('does not take a hidden tab for a slow chip', () => {
    const s = new Sharpness(0.7, 2, 2);
    for (let k = 0; k < 4; k++) {
      look(s, 0);
      s.refresh(600_000, false);
      s.picture(600_000, 3);
    }
    look(s, 0);
    expect(s.value).toBe(2);
    expect(s.listening).toBe(false);
    // Nor when it is hidden just while the map listens: it listens again after the next slow look.
    for (let k = 0; k < 2; k++) {
      for (let i = 0; i < 45; i++) s.picture(33.3, 3);
      expect(s.listening).toBe(true);
      s.refresh(33.3, false);
      s.refresh(600_000, false);
      expect(s.listening).toBe(false);
      expect(s.value).toBe(2);
    }
  });

  it('tries what was too much from time to time while the map rests, as before', () => {
    // Ten minutes in which the player looks at the map more than moving it.
    const c = { chip: chip(25), queue: 1 };
    const tries = (steps: { ms: number; value: number }[]) =>
      steps.filter((s, i) => s.ms > MINUTE && s.value > steps[i - 1]!.value).length;
    const before = tries(simulate(c, 11 * MINUTE, 'before').steps);
    const now = simulate({ ...c, hand: (ms: number) => ms % 20_000 < 4000 }, 11 * MINUTE);
    expect(tries(now.steps)).toBeGreaterThanOrEqual(before * 0.6);
    expect(tries(now.steps)).toBeLessThanOrEqual(before + 1);
    // And for a chip that was too warm for two minutes the map becomes sharp again by itself.
    const warm = {
      chip: (s: number, ms: number) => chip(10)(s) * (ms > MINUTE && ms < 3 * MINUTE ? 3 : 1),
      hand: (ms: number) => ms < 3 * MINUTE,
    };
    const r = simulate(warm, 6 * MINUTE);
    expect(valueAt(r, 3 * MINUTE)).toBeLessThan(1.75);
    expect(r.steps.at(-1)!.value).toBe(2);
  });

  /** A map that is touched for a moment every so often, and rests in between. */
  const clicked = (every: number, need: (ms: number) => number, holdsUp = 0): Computer => {
    let click = -1;
    let n = 0;
    return {
      queue: 1,
      chip: (s, ms) => {
        if (Math.floor(ms / every) !== click) n = 0;
        click = Math.floor(ms / every);
        // (The third picture after the click and the next are shown once more: 33 ms instead of 17.)
        return ++n >= 3 && n < 3 + holdsUp ? 29 : chip(need(ms))(s);
      },
      hand: (ms) => ms % every < 100,
    };
  };

  it('does not add up what every click holds up on a quick chip', () => {
    for (const every of [5000, 8000, 15_000, 30_000]) {
      const r = simulate(
        clicked(every, () => 8, 2),
        5 * MINUTE,
      );
      expect(Math.min(...r.steps.map((s) => s.value))).toBe(1.5);
      expect(r.steps.at(-1)!.value).toBe(2);
    }
  });

  it('sees that a chip has become too slow although the map is only clicked now and then', () => {
    for (const every of [5000, 15_000])
      for (const need of [30, 60, 100]) {
        const c = clicked(every, (ms) => (ms < MINUTE ? 8 : need));
        const now = simulate(c, 5 * MINUTE);
        expect(valueAt(now, MINUTE)).toBe(2);
        const before = simulate(c, 5 * MINUTE, 'before');
        expect(now.steps.at(-1)!.value).toBe(before.steps.at(-1)!.value);
      }
  });

  it('puts a slow look down to the chip when the app cannot wait for the answer', () => {
    const s = new Sharpness(0.7, 2, 1.5);
    for (let i = 0; i < 45; i++) s.picture(33.3, 3);
    expect(s.listening).toBe(true);
    expect(s.unheard()).toBe(true);
    expect(s.listening).toBe(false);
    expect(s.value).toBe(1.375);
    // Asked again after a while: it was the screen, and what was taken away is given back.
    for (let k = 0; k < 5; k++) for (let i = 0; i < 45; i++) s.picture(33.3, 3);
    expect(s.listening).toBe(true);
    for (let i = 0; i < 6; i++) s.refresh(33.3, false);
    expect(s.listening).toBe(false);
    expect(s.value).toBe(1.5);
  });
});
