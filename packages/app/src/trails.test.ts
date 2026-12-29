import { describe, expect, it } from 'vitest';
import { adjacent, joinWalks, walkedRoute } from './trails.ts';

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

describe('walks added up between two looks at the map (speed pass 5)', () => {
  it('joins what an army walked in several orders, and keeps what it walked before', () => {
    const joined = joinWalks({ a: [1, 2, 3], b: [7, 8] }, { a: [3, 4], c: [5, 6] }, (id) =>
      id === 'b' ? 8 : undefined,
    );
    expect(joined).toEqual({ a: [1, 2, 3, 4], b: [7, 8], c: [5, 6] });
  });
  it('lets an army walk there and back', () => {
    expect(joinWalks({ a: [1, 2] }, { a: [2, 1] }, () => 1)).toEqual({ a: [1, 2, 1] });
  });
  it('drops a walk that does not lead to where the army stands now', () => {
    // (Moved without a known route in between: the map puts it in its place.)
    expect(joinWalks({ a: [1, 2] }, {}, () => 9)).toEqual({});
    expect(joinWalks({ a: [1, 2] }, {}, () => undefined)).toEqual({});
    expect(joinWalks({ a: [1, 2] }, { a: [5, 6] }, () => 6)).toEqual({ a: [5, 6] });
  });
});
