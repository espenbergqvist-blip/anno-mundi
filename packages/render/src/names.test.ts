import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clampCamera, viewLeft, type Camera } from './camera.ts';
import { namesThatFit, type NameWish } from './names.ts';

const DATA = join(import.meta.dirname, '../../../data');
const read = (...path: string[]) => JSON.parse(readFileSync(join(DATA, ...path), 'utf8'));
const meta = read('map', 'tiles.meta.json') as {
  cols: number;
  rows: number;
  settlements: Record<string, { col: number; row: number }>;
};
/** The 1,516 towns of the game, with their real places, names and sizes. */
const towns = readdirSync(join(DATA, 'settlements'))
  .sort()
  .flatMap(
    (f) =>
      read('settlements', f) as {
        id: string;
        name: string;
        tier: number;
        isCapital?: boolean;
        greatCity?: boolean;
      }[],
  )
  .map((s) => ({
    ...meta.settlements[s.id]!,
    id: s.id,
    label: s.name,
    major: Boolean(s.isCapital || s.greatCity),
    rank: s.tier,
  }));

/**
 * The names that ask for a place at a camera, as the map lays them out: every town whose column is
 * within the area laid out, once for each copy of the world.
 */
function wishesAt(cam: Camera, selected: string | null = null): NameWish[] {
  const margin = cam.ppt >= 12 ? 32 : 64;
  const left = Math.floor((viewLeft(cam) - margin) / 64) * 64;
  const right = Math.ceil((viewLeft(cam) + cam.screenW / cam.ppt + margin) / 64) * 64;
  const originX = Math.floor(left / meta.cols) * meta.cols;
  const step = Math.min(4, Math.floor(cam.ppt / 16));
  const out: NameWish[] = [];
  for (const m of towns) {
    const isSel = m.id === selected;
    if (cam.ppt < 9 && !isSel && !m.major) continue;
    const x = m.col + 0.5;
    for (let wx = x + Math.ceil((left - x) / meta.cols) * meta.cols; wx < right; wx += meta.cols)
      out.push({
        x: (wx - originX) * cam.ppt,
        y: (m.row + 0.5) * cam.ppt + (m.major ? 6 : 4.5) + step + 2,
        // (There is no font here: letters of 6.4 pixels, about what the map's take.)
        width: m.label.length * 6.4,
        height: 15,
        prio: (isSel ? 1000 : 0) + (m.major ? 100 : 0) + m.rank,
      });
  }
  return out;
}

/** The choice as the map made it until speed pass 5, word for word, on names that can be hidden. */
function asBefore(wishes: readonly NameWish[]): boolean[] {
  const labels = wishes.map((w) => ({ ...w, visible: false }));
  const list = labels.map((l, order) => ({ ms: { label: l }, prio: l.prio, order }));
  const LABEL_CELL = 64;
  list.sort((a, b) => b.prio - a.prio || a.order - b.order);
  const cells = new Map<number, { x0: number; y0: number; x1: number; y1: number }[]>();
  const key = (cx: number, cy: number) => cx * 100003 + cy;
  for (const w of list) {
    const l = w.ms.label;
    const half = l.width / 2 + 2;
    const box = { x0: l.x - half, y0: l.y - 1, x1: l.x + half, y1: l.y + l.height + 1 };
    const cx0 = Math.floor(box.x0 / LABEL_CELL);
    const cx1 = Math.floor(box.x1 / LABEL_CELL);
    const cy0 = Math.floor(box.y0 / LABEL_CELL);
    const cy1 = Math.floor(box.y1 / LABEL_CELL);
    let free = true;
    for (let cx = cx0; cx <= cx1 && free; cx++)
      for (let cy = cy0; cy <= cy1 && free; cy++)
        for (const o of cells.get(key(cx, cy)) ?? [])
          if (box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0) {
            free = false;
            break;
          }
    if (!free) continue;
    l.visible = true;
    for (let cx = cx0; cx <= cx1; cx++)
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = key(cx, cy);
        const arr = cells.get(k);
        if (arr) arr.push(box);
        else cells.set(k, [box]);
      }
  }
  return labels.map((l) => l.visible);
}

const world = { cols: meta.cols, rows: meta.rows };
const camera = (town: string, ppt: number, screenW = 1440, screenH = 900): Camera => {
  const at = meta.settlements[town]!;
  return clampCamera({ cx: at.col + 0.5, cy: at.row + 0.5, ppt, screenW, screenH }, world);
};
const FIXED: [string, Camera, string | null][] = [
  ['the opening view', camera('constantinople', 10), null],
  ['the opening view with a town chosen', camera('constantinople', 10), 'nicaea'],
  ['Italy, just near enough for every name', camera('rome', 9), null],
  ['France, closer', camera('paris', 16, 1920, 1080), null],
  ['Kannauj on the Ganges, closer still', camera('kannauj', 22, 1920, 1080), null],
  ['China', camera('kaifeng', 13.7, 1920, 1080), 'kaifeng'],
  ['the whole world, capitals only', camera('baghdad', 2.2, 1920, 1080), null],
  ['a chosen village among the capitals', camera('baghdad', 2.2, 1920, 1080), 'abakan'],
  // Where the world begins again, and on a screen so wide that towns are in view twice.
  ['the Pacific, across the seam', { ...camera('rome', 9), cx: 3 }, null],
  ['a very wide screen', { ...camera('rome', 1, 3440, 500), cx: 20 }, null],
];

describe('the names shown on the 2D map (speed pass 5)', () => {
  for (const [what, cam, selected] of FIXED)
    it(`are the same as before: ${what}`, () => {
      const wishes = wishesAt(cam, selected);
      const shown = [...namesThatFit(wishes)].map(Boolean);
      expect(wishes.length).toBeGreaterThan(20);
      expect(shown.some(Boolean)).toBe(true);
      expect(shown.some((s) => !s)).toBe(true);
      expect(shown).toEqual(asBefore(wishes));
    });

  it('are the same as before for a thousand towns anywhere, also left of and above the start', () => {
    let seed = 7;
    const dice = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 20; round++) {
      const wishes = Array.from({ length: 1000 }, () => ({
        x: dice(40000) / 10 - 1000,
        y: dice(20000) / 10 - 500,
        width: 10 + dice(140),
        height: 12 + dice(6),
        prio: dice(8),
      }));
      expect([...namesThatFit(wishes)].map(Boolean)).toEqual(asBefore(wishes));
    }
  });

  it('never overlap, and the more important name wins its place', () => {
    const at = (x: number, prio: number): NameWish => ({ x, y: 0, width: 50, height: 15, prio });
    // Side by side, touching at the edge of their margins: both fit.
    expect([...namesThatFit([at(0, 1), at(54, 1)])]).toEqual([1, 1]);
    expect([...namesThatFit([at(0, 1), at(53, 1)])]).toEqual([1, 0]);
    expect([...namesThatFit([at(0, 1), at(53, 2)])]).toEqual([0, 1]);
    // A name left out keeps no place of its own.
    expect([...namesThatFit([at(0, 3), at(40, 2), at(80, 1)])]).toEqual([1, 0, 1]);
    expect(namesThatFit([])).toHaveLength(0);
  });
});
