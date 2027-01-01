import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import { buildHeights } from './heights.ts';
import { riverAt } from './landform.ts';
import { buildRivers, riverHalf, TOWN_CLEAR } from './riverNetwork.ts';
import { riverMesh } from './rivers.ts';

const SEA = 0;
const PLAINS = 4;

/**
 * A small plain with the sea along its east side (columns 20 and on) and one river: east along row
 * 10 for 8 tiles, a step south, then east to the sea; a tributary joins from the north at x = 6.
 */
function riverMap(sites: MapInput['sites'] = []): MapInput {
  const cols = 32;
  const rows = 32;
  const flags = new Uint8Array(cols * rows);
  for (let c = 2; c < 10; c++) flags[9 * cols + c] = 2; // south edges of row 9 = the line z = 10
  flags[10 * cols + 9] = 1; // east edge of (9, 10): the step from z = 10 to z = 11
  for (let c = 10; c < 20; c++) flags[10 * cols + c] = 2; // the line z = 11
  for (let r = 7; r < 10; r++) flags[r * cols + 5]! |= 1; // the tributary, x = 6 from z = 7 to 10
  const terrain = new Uint8Array(cols * rows).fill(PLAINS);
  for (let r = 0; r < rows; r++) for (let c = 20; c < cols; c++) terrain[r * cols + c] = SEA;
  return {
    cols,
    rows,
    terrain,
    flags,
    distLand: new Uint8Array(cols * rows),
    terrainKeys: ['deep_ocean', 'shallow_sea', 'coastal_water', 'lake', 'plains'],
    openOceanTens: 10,
    flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
    snowTier: new Uint8Array(cols * rows),
    noSnow: 255,
    equatorRow: 200,
    region: new Uint16Array(cols * rows),
    sites: sites!,
  };
}

describe('rivers on the 3D map', () => {
  it('run from spring to sea as one stream, with tributaries joining it', () => {
    const all = buildRivers(riverMap());
    const rivers = all.filter((r) => !r.brook);
    expect(rivers).toHaveLength(2);
    // And its springs: brooks that run down to where the two rivers begin.
    const brooks = all.filter((r) => r.brook);
    expect(brooks.length).toBeGreaterThan(3);
    for (const b of brooks) expect(b.half[0]!).toBeLessThan(b.half.at(-1)!);
    const [main, side] = [rivers.find((r) => r.mouth)!, rivers.find((r) => !r.mouth)!];
    // Downstream: from the west to the coast at x = 20.
    expect(main.pts[0]).toEqual([2, 10]);
    const [ex, ez] = main.pts.at(-1)!;
    expect(Math.hypot(ex - 20, ez - 11)).toBeLessThan(0.35);
    expect(side.pts[0]).toEqual([6, 7]);
    // The tributary ends on the main stream as it is drawn.
    const [x, z] = side.pts.at(-1)!;
    expect(Math.min(...main.pts.map((p) => Math.hypot(p[0] - x, p[1] - z)))).toBeLessThan(0.02);
  });

  it('grow wider downstream', () => {
    const main = buildRivers(riverMap()).find((r) => r.mouth)!;
    for (let i = 1; i < main.half.length; i++)
      expect(main.half[i]!).toBeGreaterThanOrEqual(main.half[i - 1]! - 1e-9);
    expect(riverHalf(100)).toBeGreaterThan(riverHalf(4));
  });

  it('begin as a thread and carry no needle: no jump in width from point to point', () => {
    for (const r of buildRivers(riverMap())) {
      expect(r.half[0]!).toBeLessThan(0.012);
      for (let i = 1; i < r.half.length; i++) {
        const step = Math.hypot(r.pts[i]![0] - r.pts[i - 1]![0], r.pts[i]![1] - r.pts[i - 1]![1]);
        // (At the sea a river opens like a trumpet, faster than anywhere inland.)
        const sea = r.mouth && i > r.half.length - 16;
        expect(r.half[i]! - r.half[i - 1]!).toBeLessThan(0.004 + step * (sea ? 0.16 : 0.06));
      }
    }
  });

  it('keep outside the walls of a town they pass', () => {
    const site = { col: 13, row: 10 };
    for (const r of buildRivers(riverMap([site])))
      for (const [x, z] of r.pts)
        expect(Math.hypot(x - 13.5, z - 10.5)).toBeGreaterThan(TOWN_CLEAR - 0.05);
  });

  it('lie in a valley and face up, so they are seen from above', () => {
    const map = riverMap();
    const f = buildHeights(map);
    expect(riverAt(f.form!, 5, 10)).toBeGreaterThan(0.6);
    expect(riverAt(f.form!, 5, 14)).toBe(0);
    const mesh = riverMesh(f, 0, 0, 32)!;
    expect(mesh.geometry.getIndex()!.count).toBeGreaterThan(100);
    const side = mesh.geometry.getAttribute('side');
    const flow = mesh.geometry.getAttribute('flow');
    const pos = mesh.geometry.getAttribute('position');
    const idx = mesh.geometry.getIndex()!;
    const at = (k: number): [number, number] => {
      const i = idx.getX(k);
      const w = side.getZ(i) * flow.getX(i);
      return [pos.getX(i) + side.getX(i) * w, pos.getZ(i) + side.getY(i) * w];
    };
    for (let k = 0; k < idx.count; k += 3) {
      const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
      // Counter-clockwise seen from above (x east, z south).
      expect((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])).toBeGreaterThan(-1e-7);
    }
  });
});
