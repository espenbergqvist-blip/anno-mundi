import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { MapInput, TradeRouteView } from '@anno/render';
import { buildHeights } from './heights.ts';
import { lineShape, TradeLines, tradeWiden } from './trade.ts';

/** The tube that three.js makes of the same points, ring by ring and corner by corner. */
function tube(pts: number[], radius: number): { rings: number; length: number; at: Float32Array } {
  const points: THREE.Vector3[] = [];
  for (let i = 0; i < pts.length; i += 3)
    points.push(new THREE.Vector3(pts[i], pts[i + 1], pts[i + 2]));
  const curve = new THREE.CatmullRomCurve3(points);
  const length = curve.getLength();
  const pieces = Math.max(12, Math.round(length * 4));
  const shape = new THREE.TubeGeometry(curve, pieces, radius, 6, false);
  return {
    rings: pieces + 1,
    length,
    at: shape.getAttribute('position').array as Float32Array,
  };
}

const line = (n: number, f: (t: number) => [number, number, number]): number[] =>
  Array.from({ length: n + 1 }, (_, i) => f(i / n)).flat();

const WAYS: Record<string, number[]> = {
  'an arc over the sea': line(40, (t) => [
    800 + 19 * t,
    0.2 + Math.sin(t * Math.PI) * 1.6,
    300 - 7 * t,
  ]),
  'a winding road': line(33, (t) => [
    12 + 11 * t + Math.sin(t * 9) * 0.6,
    0.3 + 0.4 * Math.abs(Math.sin(t * 14)),
    70 + 6 * Math.sin(t * 4),
  ]),
  'a road of two points': [3, 0.1, 4, 5, 0.2, 9],
  'three points and a sharp turn': [0, 0, 0, 3, 0.5, 0, 0.2, 0, 0.4],
  'straight along the x axis': line(8, (t) => [100 - 9 * t, 0, 50]),
  'straight along the z axis': line(8, (t) => [100, 0, 50 + 4 * t]),
  'uneven steps': line(20, (t) => [30 * t * t, t * t * t, 8 * Math.sqrt(t)]),
};

describe('the shape of a trade line (speed pass 4)', () => {
  for (const [name, pts] of Object.entries(WAYS))
    it(`is that of three.js: ${name}`, () => {
      const radius = 0.08;
      const want = tube(pts, radius);
      const got = lineShape(pts);
      expect(got.rings).toBe(want.rings);
      expect(got.length).toBeCloseTo(want.length, 6);
      let worst = 0;
      for (let r = 0; r < got.rings; r++)
        for (let j = 0; j < 6; j++) {
          const v = (j / 6) * Math.PI * 2;
          for (let k = 0; k < 3; k++) {
            const o = r * 3 + k;
            const at =
              got.middle[o]! +
              radius * (-Math.cos(v) * got.normal[o]! + Math.sin(v) * got.binormal[o]!);
            worst = Math.max(worst, Math.abs(at - want.at[(r * 7 + j) * 3 + k]!));
          }
        }
      expect(worst).toBeLessThan(0.0005);
    });
});

const COLS = 128;
const ROWS = 64;
const PLAINS = 4;
const map: MapInput = {
  cols: COLS,
  rows: ROWS,
  terrain: new Uint8Array(COLS * ROWS).fill(PLAINS),
  flags: new Uint8Array(COLS * ROWS),
  distLand: new Uint8Array(COLS * ROWS),
  terrainKeys: ['deep_ocean', 'shallow_sea', 'coastal_water', 'lake', 'plains'],
  openOceanTens: 20,
  flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
  snowTier: new Uint8Array(COLS * ROWS),
  noSnow: 255,
  equatorRow: ROWS - 1,
  region: new Uint16Array(COLS * ROWS),
};

const route = (a: [number, number], b: [number, number], more: Partial<TradeRouteView> = {}) =>
  ({
    from: { col: a[0], row: a[1] },
    to: { col: b[0], row: b[1] },
    kind: 'land',
    value: 100,
    fromId: a.join(),
    toId: b.join(),
    mine: true,
    ...more,
  }) as TradeRouteView;

describe('the trade lines on the map (speed pass 4)', () => {
  const make = (road: () => [number, number][] | null = () => null) =>
    new TradeLines(buildHeights(map), COLS, road);
  const meshes = (l: TradeLines) => l.group.children as THREE.Mesh[];
  const all = (l: TradeLines) => {
    let made = 0;
    while (l.work(0)) made++;
    return made;
  };

  it('joins the lines of each part of the world, those near the camera first', () => {
    const lines = make();
    lines.set(
      [route([100, 40], [106, 42]), route([4, 5], [9, 7]), route([6, 9], [12, 9], { kind: 'sea' })],
      8,
      8,
    );
    expect(meshes(lines)).toHaveLength(0);
    expect(lines.work(0)).toBe(true);
    expect(meshes(lines)).toHaveLength(1);
    const ball = meshes(lines)[0]!.geometry.boundingSphere!;
    expect(ball.center.x).toBeLessThan(20);
    expect(all(lines)).toBe(1);
    expect(meshes(lines)).toHaveLength(2);
  });

  it('makes again only the parts that have changed', () => {
    const lines = make();
    const west = route([4, 5], [9, 7]);
    const east = route([100, 40], [106, 42]);
    lines.set([west, east], 8, 8);
    all(lines);
    lines.set([{ ...west }, { ...east }], 8, 8);
    expect(all(lines)).toBe(0);
    lines.set([west, { ...east, value: 900 }], 8, 8);
    expect(all(lines)).toBe(1);
    expect(meshes(lines)).toHaveLength(2);
    lines.set([west], 8, 8);
    expect(all(lines)).toBe(0);
    expect(meshes(lines)).toHaveLength(1);
    lines.set(null, 8, 8);
    expect(meshes(lines)).toHaveLength(0);
  });

  it('follows a road once there is one, and the ground when it moves', () => {
    let road: [number, number][] | null = null;
    const lines = make(() => road);
    lines.set([route([4, 5], [9, 7]), route([100, 40], [106, 42], { kind: 'sea' })], 8, 8);
    all(lines);
    lines.roadsChanged();
    expect(all(lines)).toBe(0);
    road = [
      [4.5, 5.5],
      [7, 9],
      [9.5, 7.5],
    ];
    lines.roadsChanged();
    expect(all(lines)).toBe(1);
    // (The same road in a new list is no change.)
    road = [...road];
    lines.roadsChanged();
    expect(all(lines)).toBe(0);
    lines.groundChanged();
    expect(all(lines)).toBe(2);
  });

  it('runs the short way round the world and shows in the copy nearest the camera', () => {
    const lines = make();
    lines.set([route([COLS - 3, 20], [3, 20], { kind: 'sea' })], 0, 20);
    all(lines);
    const mesh = meshes(lines)[0]!;
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox!;
    expect(box.max.x - box.min.x).toBeLessThan(8);
    lines.place(1, (x) => x - COLS);
    expect(mesh.position.x).toBe(-COLS);
    expect(mesh.matrix.elements[12]).toBe(-COLS);
  });

  it('is thicker from afar, in steps', () => {
    expect([1, 18, 25, 26, 70, 420].map(tradeWiden)).toEqual([1, 1, 1, 2, 4, 32]);
  });
});
