import { expect, it } from 'vitest';
import { packRoads, RoadFile, thinned, type Way } from './roadFile.ts';

const COLS = 1440;
const from = { col: 100, row: 50 };
const to = { col: 110, row: 52 };
const way: Way = [
  [100.5, 50.5],
  [103, 50.1],
  [103.2, 51.7],
  [110.5, 52.5],
];

it('roads come back from the file as they were, either way round', () => {
  const file = new RoadFile(packRoads([{ from, to, way }]));
  const there = file.way(from, to, COLS)!;
  for (const [x, z] of way)
    expect(Math.min(...there.map(([a, b]) => Math.hypot(a - x, b - z)))).toBeLessThan(0.012);
  expect(there[0]).toEqual([100.5, 50.5]);
  expect(there.at(-1)).toEqual([110.5, 52.5]);
  expect(file.way(to, from, COLS)).toEqual([...there].reverse());
});

it('a road over the date line starts at the town it is asked from', () => {
  const east = { col: 1438, row: 9 };
  const west = { col: 2, row: 9 };
  const file = new RoadFile(
    packRoads([
      {
        from: east,
        to: west,
        way: [
          [1438.5, 9.5],
          [1442.5, 9.5],
        ],
      },
    ]),
  );
  expect(file.way(west, east, COLS)![0]).toEqual([2.5, 9.5]);
  expect(file.way(west, east, COLS)!.at(-1)).toEqual([-1.5, 9.5]);
});

it('tells "no road there" from "never heard of it", and survives a missing or broken file', () => {
  const packed = packRoads([{ from, to, way: null }]);
  expect(new RoadFile(packed).way(from, to, COLS)).toBeNull();
  expect(new RoadFile(packed).way(from, { col: 9, row: 9 }, COLS)).toBeUndefined();
  for (const bytes of [undefined, new Uint8Array(0), new Uint8Array([1, 2, 3]), packed.slice(0, 9)])
    expect(new RoadFile(bytes).way(from, to, COLS)).toBeUndefined();
});

it('leaves out what lies on a straight line', () => {
  expect(
    thinned(
      [
        [0, 0],
        [1, 0.001],
        [2, 0],
        [2, 2],
      ],
      0.01,
    ),
  ).toEqual([
    [0, 0],
    [2, 0],
    [2, 2],
  ]);
});

it('keeps the stretch that two roads share only once, and a bridge with the stretch it is on', () => {
  const [a, b, c] = [
    { col: 10, row: 10 },
    { col: 20, row: 6 },
    { col: 20, row: 14 },
  ];
  // Both leave `a` together and part at (15, 10.5).
  const trunk: Way = [
    [10.5, 10.5],
    [13, 11],
    [15, 10.5],
  ];
  const file = new RoadFile(
    packRoads(
      [
        { from: a, to: b, way: [...trunk, [20.5, 6.5]] },
        { from: a, to: c, way: [...trunk, [20.5, 14.5]] },
      ],
      COLS,
      (line) =>
        line.some(([x, z]) => x === 13 && z === 11)
          ? [{ x: 13, z: 11, angle: 0.2, half: 0.05 }]
          : [],
    ),
  );
  const [ab, ac] = [file.parts(a, b)!, file.parts(a, c)!];
  const shared = ab.map((p) => p.on).filter((on) => ac.some((p) => p.on === on));
  expect(shared).toHaveLength(1);
  expect(file.bridges).toHaveLength(1);
  expect(file.bridges[0]!.on).toBe(shared[0]);
  expect(file.bridges[0]!.x).toBeCloseTo(13, 1);
  // And each road is whole for all that.
  expect(file.way(a, b, COLS)!.at(-1)).toEqual([20.5, 6.5]);
  expect(file.way(c, a, COLS)![0]).toEqual([20.5, 14.5]);
});
