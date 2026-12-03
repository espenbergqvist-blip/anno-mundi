import { describe, expect, it } from 'vitest';
import { adjacent, walkedRoute } from './trails.ts';

const C = 10;
const T = (c: number, r: number) => r * C + c;

describe('the route an army walked (Phase 14b)', () => {
  it('follows an order to where the army stopped', () => {
    const path = [T(2, 1), T(3, 1), T(4, 2), T(5, 2)];
    expect(walkedRoute(T(1, 1), T(4, 2), [path], C)).toEqual([T(1, 1), T(2, 1), T(3, 1), T(4, 2)]);
  });
  it('backs up when an order was cut short and the next one starts from there', () => {
    const first = [T(2, 1), T(3, 1), T(4, 1)];
    const second = [T(2, 2), T(2, 3)];
    // It backs up only as far as it must (the army stopped at (3, 1), next to (2, 2)).
    expect(walkedRoute(T(1, 1), T(2, 3), [first, second], C)).toEqual([
      T(1, 1),
      T(2, 1),
      T(3, 1),
      T(2, 2),
      T(2, 3),
    ]);
  });
  it('wraps around the edge of the world', () => {
    expect(adjacent(T(9, 4), T(0, 4), C)).toBe(true);
    expect(walkedRoute(T(9, 4), T(1, 4), [[T(0, 4), T(1, 4)]], C)).toEqual([
      T(9, 4),
      T(0, 4),
      T(1, 4),
    ]);
  });
  it('gives up when the pieces do not join or the army did not move', () => {
    expect(walkedRoute(T(1, 1), T(8, 8), [[T(5, 5), T(8, 8)]], C)).toBeNull();
    expect(walkedRoute(T(1, 1), T(3, 1), [[T(2, 1)]], C)).toBeNull();
    expect(walkedRoute(T(1, 1), T(1, 1), [[T(2, 1)]], C)).toBeNull();
  });
});
