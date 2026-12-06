import { describe, expect, it } from 'vitest';
import { FLAG } from '@anno/sim';
import { extendRiverMouths } from './riverMouths.ts';

// A 20×6 strip: land in columns 0–7, sea in columns 8–9, mountains in 10–19 (the map wraps
// east–west, so the mountains keep column 0 away from the sea).
const COLS = 20;
const ROWS = 6;
const STEPS = { joinSteps: 2, maxSteps: 8, lakeSeaSteps: 1 };
function world(kinds?: (c: number, r: number) => number) {
  const kind = new Uint8Array(COLS * ROWS);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      kind[r * COLS + c] = c >= 10 ? 3 : kinds ? kinds(c, r) : c >= 8 ? 1 : 0;
  return { kind, flags: new Uint8Array(COLS * ROWS) };
}
/** The edge from corner (ci, cj) to (ci + 1, cj) is riverSouth on tile (ci, cj − 1). */
const east = (flags: Uint8Array, ci: number, cj: number) => {
  flags[(cj - 1) * COLS + ci]! |= FLAG.riverSouth;
};
const edgeCount = (flags: Uint8Array) =>
  [...flags].reduce((n, f) => n + (f & FLAG.riverEast ? 1 : 0) + (f & FLAG.riverSouth ? 1 : 0), 0);

describe('extendRiverMouths', () => {
  it('carries a river that stops short to the coast', () => {
    const { kind, flags } = world();
    for (let c = 1; c < 5; c++) east(flags, c, 3); // corners 1..5 on row 3; sea starts at corner 8
    const r = extendRiverMouths(flags, kind, COLS, ROWS, STEPS, () => false);
    expect(r.fixed).toEqual([{ from: [5, 3], steps: 3, to: 'sea' }]);
    expect(edgeCount(flags)).toBe(7);
    const again = extendRiverMouths(flags, kind, COLS, ROWS, STEPS, () => false);
    expect(again.fixed).toEqual([]);
    expect(again.reachedSea).toBe(1);
  });

  it('joins a broken-off stretch to its river instead of making a second mouth', () => {
    const { kind, flags } = world();
    for (let c = 3; c < 8; c++) east(flags, c, 3); // reaches the sea at corner 8
    east(flags, 0, 3); // a stretch 2 edges short of the river
    const r = extendRiverMouths(flags, kind, COLS, ROWS, STEPS, () => false);
    expect(r.joined).toBe(1);
    expect(r.systems).toBe(1);
    expect(r.fixed).toEqual([]);
    expect(edgeCount(flags)).toBe(8);
  });

  it('leaves rivers far from any water, and skipped systems, as they are', () => {
    const { kind, flags } = world((c) => (c === 9 ? 1 : 0));
    east(flags, 0, 3); // 8 edges from the coast at corner 9 is beyond maxSteps 7
    const r = extendRiverMouths(flags, kind, COLS, ROWS, { ...STEPS, maxSteps: 7 }, () => false);
    expect(r.inland.length).toBe(1);
    const skipped = extendRiverMouths(flags, kind, COLS, ROWS, STEPS, () => true);
    expect(skipped.left).toBe(1);
    expect(edgeCount(flags)).toBe(1);
  });

  it('never crosses between two mountain tiles', () => {
    // Mountains fill rows 0–5 of columns 5–7: no way to the sea.
    const { kind, flags } = world((c) => (c >= 8 ? 1 : c >= 5 ? 3 : 0));
    for (let c = 1; c < 4; c++) east(flags, c, 3);
    const r = extendRiverMouths(flags, kind, COLS, ROWS, STEPS, () => false);
    expect(r.fixed).toEqual([]);
    expect(r.inland.length).toBe(1);
  });
});
