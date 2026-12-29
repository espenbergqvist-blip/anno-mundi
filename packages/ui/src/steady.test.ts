import { describe, expect, it } from 'vitest';
import { sameData, steadyProps, watched } from './steady.ts';

describe('parts drawn only when what they show has changed', () => {
  it('get the same handler every time, and it calls the latest one', () => {
    const told: string[] = [];
    const first = { rows: [1], onPick: (id: string) => told.push(`first ${id}`) };
    const second = { rows: first.rows, onPick: (id: string) => told.push(`second ${id}`) };
    const latest = { current: first as Record<string, unknown> };
    const calls = new Map();
    const a = steadyProps(first, latest, calls);
    const b = steadyProps(second, latest, calls);
    expect(b['onPick']).toBe(a['onPick']);
    expect(b['rows']).toBe(first.rows);
    (a['onPick'] as (id: string) => void)('rome');
    latest.current = second;
    // Also the handler handed out at the first drawing acts on today's values.
    (a['onPick'] as (id: string) => void)('rome');
    expect(told).toEqual(['first rome', 'second rome']);
  });

  it('see at once that a handler came or went, and any other function that changed', () => {
    const latest = { current: {} as Record<string, unknown> };
    const calls = new Map();
    const with1 = steadyProps({ onTrade: () => 1, nameOf: () => 'a' }, latest, calls);
    const without = steadyProps({ onTrade: undefined, nameOf: () => 'b' }, latest, calls);
    expect(with1['onTrade']).toBeTypeOf('function');
    expect(without['onTrade']).toBeUndefined();
    expect(without['nameOf']).not.toBe(with1['nameOf']);
    // A late call of a handler that is gone does nothing.
    expect((with1['onTrade'] as () => unknown)()).toBeUndefined();
  });
});

describe('two answers of the worker', () => {
  const answer = () => ({
    towns: [
      { id: 'rome', people: 30_000, order: null, idle: true },
      { id: 'ostia', people: 900, order: 'walls', idle: false },
    ],
    year: 1000,
  });

  it('say the same when every value in them is the same', () => {
    expect(sameData(answer(), answer())).toBe(true);
    expect(sameData([], [])).toBe(true);
    expect(sameData(null, null)).toBe(true);
    expect(sameData(Number.NaN, Number.NaN)).toBe(true);
  });

  it('differ by one value, one more or one less, another order or another kind', () => {
    const changed = (f: (a: ReturnType<typeof answer>) => void) => {
      const a = answer();
      f(a);
      return a;
    };
    for (const other of [
      changed((a) => (a.towns[1]!.people = 901)),
      changed((a) => (a.towns[1]!.order = null)),
      changed((a) => a.towns.pop()),
      changed((a) => a.towns.reverse()),
      { ...answer(), more: undefined },
      { towns: answer().towns },
      { towns: answer().towns, month: 1000 },
      null,
      [],
    ])
      expect(sameData(answer(), other)).toBe(false);
    expect(sameData([], {})).toBe(false);
    expect(sameData(0, '0')).toBe(false);
    expect(sameData(null, undefined)).toBe(false);
  });

  it('count as different when they hold anything but plain lists and records', () => {
    // Its contents cannot be seen this way, so the part is rather drawn once too often.
    expect(sameData(new Map([['a', 1]]), new Map([['a', 1]]))).toBe(false);
    expect(sameData(new Uint8Array([1]), new Uint8Array([1]))).toBe(false);
  });
});

describe('a watched value', () => {
  it('tells its watchers of a change only, and no longer once they stopped', () => {
    const w = watched(0);
    let told = 0;
    const stop = w.watch(() => told++);
    w.set(0);
    expect(told).toBe(0);
    w.set(3);
    expect([told, w.get()]).toEqual([1, 3]);
    stop();
    w.set(4);
    expect([told, w.get()]).toEqual([1, 4]);
  });
});
