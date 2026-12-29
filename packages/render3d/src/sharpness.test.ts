import { describe, expect, it } from 'vitest';
import { Sharpness } from './sharpness.ts';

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
    for (let i = 0; i < 45; i++) s.picture(20, 3);
    expect(s.value).toBe(0.875);
    for (let k = 0; k < 5; k++) for (let i = 0; i < 45; i++) s.picture(30, 3);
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
