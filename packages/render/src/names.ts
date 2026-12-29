/**
 * Which town names are shown (Phase 9, denser world): a name that would overlap a more important
 * one is left out until the player zooms in. Speed pass 5: decided here, before anything on the map
 * is touched, so that only the names whose answer has changed are shown or hidden: every one that
 * is makes Pixi build its list of things to draw anew.
 */

/** A name that asks for its place: where it would be drawn, and how important it is. */
export interface NameWish {
  /** The middle of the name's upper edge, in pixels. */
  x: number;
  y: number;
  /** Its size as drawn, in pixels. */
  width: number;
  height: number;
  /** The higher goes first; among equals the earlier in the list. */
  prio: number;
}

/** The side of a cell of the table that finds a name's neighbours, in pixels. */
const CELL = 64;

/**
 * One byte per name: 1 = shown. The table of 64-pixel cells keeps this linear in the names (each is
 * held only against those beside it).
 */
export function namesThatFit(wishes: readonly NameWish[]): Uint8Array {
  const shown = new Uint8Array(wishes.length);
  const order = wishes.map((_, i) => i).sort((a, b) => wishes[b]!.prio - wishes[a]!.prio || a - b);
  const cells = new Map<number, { x0: number; y0: number; x1: number; y1: number }[]>();
  const key = (cx: number, cy: number) => cx * 100003 + cy;
  for (const i of order) {
    const { x, y, width, height } = wishes[i]!;
    const half = width / 2 + 2;
    const box = { x0: x - half, y0: y - 1, x1: x + half, y1: y + height + 1 };
    const cx0 = Math.floor(box.x0 / CELL);
    const cx1 = Math.floor(box.x1 / CELL);
    const cy0 = Math.floor(box.y0 / CELL);
    const cy1 = Math.floor(box.y1 / CELL);
    let free = true;
    for (let cx = cx0; cx <= cx1 && free; cx++)
      for (let cy = cy0; cy <= cy1 && free; cy++)
        for (const o of cells.get(key(cx, cy)) ?? [])
          if (box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0) {
            free = false;
            break;
          }
    if (!free) continue;
    shown[i] = 1;
    for (let cx = cx0; cx <= cx1; cx++)
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = key(cx, cy);
        const there = cells.get(k);
        if (there) there.push(box);
        else cells.set(k, [box]);
      }
  }
  return shown;
}
