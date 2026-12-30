/**
 * Speed pass 5: behind a loading picture the roads in sight come before all others, and nothing is
 * lost by it: in the end the same roads lie on the map as when nobody had been in a hurry.
 */
import type * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { MapInput, RoadView } from '@anno/render';
import type { HeightField } from './heights.ts';
import { RoadNetwork } from './roads.ts';

const COLS = 200;
const ROWS = 40;
const map = {
  cols: COLS,
  rows: ROWS,
  terrain: new Uint8Array(COLS * ROWS),
  terrainKeys: ['plains'],
} as unknown as MapInput;
const flat = {
  w: COLS,
  h: ROWS,
  per: 1,
  y: new Float32Array(COLS * ROWS),
} as unknown as HeightField;

/** Towns ten squares apart, each joined to the next one to the east. */
const roads: RoadView[] = Array.from({ length: 15 }, (_, i) => ({
  a: `t${String(i).padStart(2, '0')}`,
  b: `t${String(i + 1).padStart(2, '0')}`,
  from: { col: 10 + i * 10, row: 20 },
  to: { col: 20 + i * 10, row: 20 },
  level: 0,
}));

/** The columns with a road on them, as the first of the two copies is drawn. */
function drawn(net: RoadNetwork): number[] {
  const mesh = net.group.children[0] as THREE.Mesh | undefined;
  if (!mesh) return [];
  const at = mesh.geometry.getAttribute('position');
  return [...new Set(Array.from({ length: at.count }, (_, i) => Math.floor(at.getX(i))))].sort(
    (a, b) => a - b,
  );
}
const network = (): RoadNetwork => {
  const net = new RoadNetwork(map, flat);
  net.setRoads(roads);
  return net;
};
const finish = (net: RoadNetwork): RoadNetwork => {
  for (let i = 0; i < 1000 && net.work(1000); i++);
  return net;
};
const west = (x: number) => x < 45;

describe('the roads in sight', () => {
  it('are laid first, whatever little time there is', () => {
    const net = network();
    // (A clock that runs on by one at every look: each call has time for one road, on any computer.)
    let clock = 0;
    const now = vi.spyOn(performance, 'now').mockImplementation(() => clock++);
    let calls = 0;
    while (net.hurry(west, 2)) if (++calls > 1000) throw new Error('never done');
    now.mockRestore();
    expect(calls).toBeGreaterThan(3);
    const cols = drawn(net);
    expect(cols[0]).toBe(10);
    // (The road to t04 begins in sight and is followed to its end; the next one is not begun.)
    expect(cols.at(-1)).toBeLessThanOrEqual(50);
    expect(cols.at(-1)).toBeGreaterThanOrEqual(45);
    // Nothing more is waited for, and the others follow.
    expect(net.hurry(() => true, 1000)).toBeNull();
    expect(drawn(finish(net))).toEqual(drawn(finish(network())));
  });

  it('keep the sea routes waiting, which nobody sees', () => {
    const net = network();
    const [a, b] = [roads[0]!, roads[1]!];
    net.seaPath(a.a, b.b, a.from, b.to);
    const route = vi.spyOn(net as unknown as { route: () => unknown }, 'route');
    while (net.hurry(west, 1000));
    expect(route.mock.calls.length).toBe(roads.filter((r) => west(r.from.col)).length);
    finish(net);
    expect(route.mock.calls.length).toBe(roads.length + 1);
  });

  it('are not waited for where there are none', () => {
    const net = network();
    // (The first call finds that there is nothing to lay.)
    net.hurry(() => false, 1000);
    expect(net.hurry(() => false, 1000)).toBeNull();
    expect(drawn(net)).toEqual([]);
    expect(drawn(finish(net)).length).toBeGreaterThan(100);
  });
});
