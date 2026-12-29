import { describe, expect, it } from 'vitest';
import { surplus } from './pieces.ts';

const names = (n: number) => Array.from({ length: n }, (_, i) => `piece ${i}`);

describe('the flat map’s store of painted ground', () => {
  it('lets go of the pieces used longest ago, down to the limit', () => {
    const order = names(20);
    expect(surplus(order, 16, () => false)).toEqual(names(4));
    expect(order).toEqual(names(20).slice(4));
    expect(surplus(order, 16, () => false)).toEqual([]);
  });

  it('keeps what is needed now, however long ago it was last asked for', () => {
    const order = names(20);
    const needed = new Set(['piece 0', 'piece 2', 'piece 5']);
    expect(surplus(order, 16, (k) => needed.has(k))).toEqual([
      'piece 1',
      'piece 3',
      'piece 4',
      'piece 6',
    ]);
    for (const k of needed) expect(order).toContain(k);
  });

  // Close to the ground 16 are kept as a rule; a window of 2560 × 1440 may need 18, a 4K one 28.
  it('holds more than the limit when a big screen needs them all, and never drops the newest', () => {
    const order: string[] = [];
    const shown = new Set<string>();
    for (const k of names(28)) {
      order.push(k);
      expect(surplus(order, 16, (x) => shown.has(x))).toEqual([]);
      shown.add(k); // (a piece is shown once it is painted)
    }
    expect(order).toEqual(names(28));
    // The view has moved on: the store goes back to its limit with the next new piece.
    order.push('elsewhere');
    expect(surplus(order, 16, () => false)).toEqual(names(13));
    expect(order.at(-1)).toBe('elsewhere');
    expect(order).toHaveLength(16);
  });
});
