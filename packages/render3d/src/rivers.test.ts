import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import { buildHeights } from './heights.ts';
import { riverLines, riverMesh, smoothLine } from './rivers.ts';

/** A small plain with one river: east along row 10 for 8 tiles, then a step south, then east. */
function riverMap(): MapInput {
  const cols = 32;
  const rows = 32;
  const flags = new Uint8Array(cols * rows);
  for (let c = 2; c < 10; c++) flags[9 * cols + c] = 2; // south edges of row 9 = the line z = 10
  flags[10 * cols + 9] = 1; // east edge of (9, 10): the step from z = 10 to z = 11
  for (let c = 10; c < 16; c++) flags[10 * cols + c] = 2; // the line z = 11
  return {
    cols,
    rows,
    terrain: new Uint8Array(cols * rows).fill(4),
    flags,
    distLand: new Uint8Array(cols * rows),
    terrainKeys: ['deep_ocean', 'shallow_sea', 'coastal_water', 'lake', 'plains'],
    openOceanTens: 10,
    flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
    snowTier: new Uint8Array(cols * rows),
    noSnow: 255,
    equatorRow: 200,
    region: new Uint16Array(cols * rows),
  };
}

describe('rivers on the 3D map', () => {
  it('joins the edges of a river into one line from end to end', () => {
    const lines = riverLines(riverMap(), 0, 0, 32);
    expect(lines).toHaveLength(1);
    const line = lines[0]!;
    expect(line).toHaveLength(16);
    expect([line[0], line[line.length - 1]]).toEqual([
      [2, 10],
      [16, 11],
    ]);
  });

  it('rounds the corners but keeps the ends', () => {
    const line: [number, number][] = [
      [0, 0],
      [1, 0],
      [1, 1],
    ];
    const smooth = smoothLine(line, 2);
    expect(smooth[0]).toEqual([0, 0]);
    expect(smooth[smooth.length - 1]).toEqual([1, 1]);
    expect(smooth).not.toContainEqual([1, 0]);
  });

  it('faces up, so it is seen from above', () => {
    const map = riverMap();
    const mesh = riverMesh(map, buildHeights(map), 0, 0, 32)!;
    const normals = mesh.geometry.getAttribute('normal');
    for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBeGreaterThan(0.9);
  });
});
