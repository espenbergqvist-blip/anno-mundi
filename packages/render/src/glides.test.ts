import { describe, expect, it } from 'vitest';
import { Glides } from './glides.ts';

const row = (...cols: number[]) => cols.map((col) => ({ col, row: 5 }));

describe('armies and agents on the 2D map', () => {
  it('glide along the way they have gone, at an even pace', () => {
    const g = new Glides(100);
    g.start('a', { col: 10, row: 5 }, row(10, 11, 12, 13, 14), 1000);
    expect(g.at('a', 1000)).toEqual({ col: 10, row: 5 });
    expect(g.at('a', 1375)).toEqual({ col: 11.5, row: 5 });
    expect(g.at('a', 1999)!.col).toBeCloseTo(14, 1);
    expect(g.at('a', 2000)).toBeNull();
    expect(g.at('nobody', 1000)).toBeNull();
  });

  it('go the short way across the seam of the map', () => {
    const g = new Glides(100);
    g.start('a', { col: 99, row: 5 }, row(99, 0, 1), 0);
    expect(g.at('a', 150)).toEqual({ col: 99.5, row: 5 });
    expect(g.at('a', 450)).toEqual({ col: 0.5, row: 5 });
  });

  it('do so only from where they were last seen, and once for the same order', () => {
    const g = new Glides(100);
    g.start('a', undefined, row(10, 11), 0);
    g.start('b', { col: 9, row: 5 }, row(10, 11), 0);
    g.start('c', { col: 10, row: 5 }, row(10), 0);
    expect(['a', 'b', 'c'].map((id) => g.on(id, 0))).toEqual([false, false, false]);
    g.start('d', { col: 10, row: 5 }, row(10, 11), 0);
    g.start('d', { col: 10, row: 5 }, row(10, 11), 300);
    expect(g.at('d', 300)).toEqual({ col: 10.5, row: 5 });
    expect(g.on('d', 600)).toBe(false);
  });

  it('go on from where they are when they are ordered on, by way of what is left', () => {
    const g = new Glides(100);
    g.start('a', { col: 10, row: 5 }, row(10, 11, 12, 13, 14), 0);
    const before = g.at('a', 375)!;
    expect(before).toEqual({ col: 11.5, row: 5 });
    // (The game has them at 14 already; from there they are sent south.)
    const south = [14, 15, 16].map((r) => ({ col: 14, row: r - 9 }));
    g.start('a', { col: 14, row: 5 }, south, 375);
    expect(g.at('a', 375)).toEqual(before);
    // No step is a leap, and the corner is not cut.
    let was = before;
    const seen: string[] = [];
    for (let now = 375; g.on('a', now); now += 10) {
      const at = g.at('a', now)!;
      expect(Math.hypot(at.col - was.col, at.row - was.row)).toBeLessThan(0.1);
      expect(at.row === 5 || at.col === 14).toBe(true);
      seen.push(`${Math.round(at.col)},${Math.round(at.row)}`);
      was = at;
    }
    expect([...new Set(seen)]).toEqual(['12,5', '13,5', '14,5', '14,6', '14,7']);
  });

  it('start afresh when they have been put elsewhere meanwhile', () => {
    const g = new Glides(100);
    g.start('a', { col: 10, row: 5 }, row(10, 11, 12, 13, 14), 0);
    g.start('a', { col: 40, row: 5 }, row(40, 41, 42), 375);
    expect(g.at('a', 375)).toEqual({ col: 40, row: 5 });
    g.start('b', { col: 1, row: 5 }, row(1, 2, 3), 375);
    g.drop('a');
    expect([g.on('a', 400), g.on('b', 400)]).toEqual([false, true]);
    g.clear();
    expect(g.on('b', 400)).toBe(false);
  });

  it('have yet to come to the squares still before them, not to those behind', () => {
    const g = new Glides(100);
    g.start('a', { col: 10, row: 5 }, row(10, 11, 12, 13, 14), 0);
    const to = (col: number) => g.nears('a', { col, row: 5 }, 600); // (between 12 and 13)
    expect([10, 12, 13, 14, 15].map(to)).toEqual([false, false, true, true, false]);
    expect(g.nears('a', { col: 14, row: 5 }, 1000)).toBe(false);
    expect(g.nears('nobody', { col: 14, row: 5 }, 600)).toBe(false);
  });
});
