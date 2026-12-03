/** Phase 14b: marching armies are ferried where their step crosses a river edge. */
import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import { crossesRiver } from './marching.ts';

const cols = 6;
const rows = 4;
const flags = new Uint8Array(cols * rows);
const E = 1;
const S = 2;
// A river along the east edge of column 2 (rows 0–3), and the south edge of (4, 1).
for (let r = 0; r < rows; r++) flags[r * cols + 2] = E;
flags[1 * cols + 4] = S;
const map = {
  cols,
  rows,
  flags,
  flagBits: { riverEast: E, riverSouth: S, coastal: 4 },
} as unknown as MapInput;
const T = (c: number, r: number) => r * cols + c;

describe('crossing rivers on the march', () => {
  it('finds a river between two tiles side by side, either way', () => {
    expect(crossesRiver(map, T(2, 1), T(3, 1))).toBe(true);
    expect(crossesRiver(map, T(3, 1), T(2, 1))).toBe(true);
    expect(crossesRiver(map, T(1, 1), T(2, 1))).toBe(false);
  });
  it('finds a river between two tiles one above the other', () => {
    expect(crossesRiver(map, T(4, 1), T(4, 2))).toBe(true);
    expect(crossesRiver(map, T(4, 2), T(4, 1))).toBe(true);
    expect(crossesRiver(map, T(4, 0), T(4, 1))).toBe(false);
  });
  it('a diagonal step crosses when both ways round cross', () => {
    expect(crossesRiver(map, T(2, 1), T(3, 2))).toBe(true);
    expect(crossesRiver(map, T(0, 1), T(1, 2))).toBe(false);
  });
});
