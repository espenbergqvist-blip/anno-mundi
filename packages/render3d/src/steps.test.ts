/** Speed pass 5: the land is worked out in steps, between which the page goes on (and may change). */
import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import { buildHeights, heightSteps, setRivers } from './heights.ts';
import { buildRivers } from './riverNetwork.ts';

const COLS = 40;
const ROWS = 24;
const EAST = 1;
const SOUTH = 2;

/** Hills in the west, the sea in the east, and a river along one of two rows. */
function landWithRiver(row: number): MapInput {
  const n = COLS * ROWS;
  const terrain = new Uint8Array(n);
  const flags = new Uint8Array(n);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) terrain[r * COLS + c] = c >= 30 ? 1 : c < 8 ? 2 : 0;
  for (let c = 5; c < 30; c++) flags[row * COLS + c]! |= SOUTH;
  return {
    cols: COLS,
    rows: ROWS,
    terrain,
    flags,
    terrainKeys: ['plains', 'coastal_water', 'hills'],
    flagBits: { riverEast: EAST, riverSouth: SOUTH, coastal: 4 },
    snowTier: new Uint8Array(n),
    region: new Uint16Array(n),
    noSnow: 255,
    equatorRow: 0,
  } as unknown as MapInput;
}

describe('the land in steps', () => {
  it('keeps its rivers and their valleys together when a river moves in between', () => {
    const whole = buildHeights(landWithRiver(9));
    // How many steps there are, to try a change of the rivers at each of them.
    let steps = 0;
    for (const work = heightSteps(landWithRiver(9)); !work.next().done;) steps++;
    expect(steps).toBeGreaterThan(8);
    let early = 0;
    let late = 0;
    for (let at = 0; at < steps; at++) {
      const map = landWithRiver(9);
      const work = heightSteps(map);
      let step = work.next();
      for (let i = 0; !step.done; i++) {
        if (i === at) map.flags.set(landWithRiver(15).flags);
        step = work.next();
      }
      const f = step.value;
      // One river or the other, wholly.
      expect(f.rivers).toEqual(buildRivers({ ...map, flags: f.carved! }));
      expect([...f.form!.land]).toEqual([...whole.form!.land]);
      if (f.form!.river.some((v, i) => v !== whole.form!.river[i])) {
        early++;
        // Taken from the river's new course, so there is nothing to do again.
        expect(setRivers(map, f)).toBe(false);
      } else {
        late++;
        // Still the old course: the map notices when it is told of the change.
        expect(setRivers(map, f)).toBe(true);
        expect([...f.form!.river]).toEqual([...buildHeights(map).form!.river]);
      }
    }
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThan(0);
  });
});
