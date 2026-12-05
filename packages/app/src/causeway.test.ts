import { describe, expect, it } from 'vitest';
import { causewaySegments } from './causeway.ts';

describe('causewaySegments (Phase 17a, M5)', () => {
  it('runs straight across the narrowest gap', () => {
    // Land west and east of (5,5), and also on the north-west/south-east diagonal.
    const land = new Set(['4,5', '6,5', '4,4', '6,6']);
    const segs = causewaySegments([[5, 5]], (c, r) => land.has(`${c},${r}`));
    expect(segs).toEqual([
      [4.5, 5.5, 5.5, 5.5],
      [5.5, 5.5, 6.5, 5.5],
    ]);
  });

  it('joins neighbouring bridge tiles and draws nothing where no shore lies opposite', () => {
    const land = new Set(['3,5', '6,5']);
    const isLand = (c: number, r: number) => land.has(`${c},${r}`);
    expect(
      causewaySegments(
        [
          [4, 5],
          [5, 5],
        ],
        isLand,
      ),
    ).toHaveLength(4);
    expect(causewaySegments([[9, 9]], isLand)).toEqual([]);
  });
});
