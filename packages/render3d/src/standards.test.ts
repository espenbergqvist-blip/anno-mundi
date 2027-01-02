import { describe, expect, it } from 'vitest';
import { signAt, type Sign } from './standards.ts';

/** A flag 40 wide and 26 high with its plate under it, its upper left corner at (x, y). */
const sign = (x: number, y: number, depth: number): Sign => ({
  flag: [x, y, x + 40, y + 26],
  plate: [x + 1, y + 29, x + 25, y + 45],
  depth,
});

describe('clicking on flags and numbers (January 2027)', () => {
  it('a flag and its plate are its army, the land round them is nobody', () => {
    const one = [sign(100, 100, 50)];
    expect(signAt(one, 120, 110)).toEqual({ index: 0, plate: false });
    expect(signAt(one, 110, 137)).toEqual({ index: 0, plate: true });
    for (const [x, y] of [
      [95, 110],
      [145, 110],
      [120, 95],
      [135, 137], // beside the plate, under the flag
      [110, 150],
    ] as const)
      expect(signAt(one, x, y).index).toBe(-1);
    expect(signAt([], 1, 1)).toEqual({ index: -1, plate: false });
  });

  it('of overlapping flags the one in front wins, in whatever order they come', () => {
    const near = sign(100, 100, 40);
    const far = sign(115, 88, 60);
    expect(signAt([near, far], 130, 105).index).toBe(0);
    expect(signAt([far, near], 130, 105).index).toBe(1);
    // Where the one in front does not reach, the other is still there.
    expect(signAt([near, far], 150, 92).index).toBe(1);
  });

  it('a plate is in front of every flag, as it is drawn; of two plates the nearer one', () => {
    const near = sign(100, 130, 40);
    const far = sign(105, 100, 60);
    // (The number of the far army lies over the flag of the near one.)
    expect(signAt([near, far], 115, 135)).toEqual({ index: 1, plate: true });
    expect(signAt([far, near], 115, 135)).toEqual({ index: 0, plate: true });
    const beside = sign(110, 105, 30);
    expect(signAt([far, beside], 120, 140)).toEqual({ index: 1, plate: true });
    expect(signAt([beside, far], 120, 140)).toEqual({ index: 0, plate: true });
  });
});
