import { describe, expect, it } from 'vitest';
import { sameBytes, sameData, sameRows, sameUnknown } from './same.ts';

describe('what is new on the map (speed pass 4)', () => {
  it('tells two layers apart by a single byte, wherever it is', () => {
    const a = Uint8Array.from({ length: 1003 }, (_, i) => i % 3);
    expect(sameBytes(a, a.slice())).toBe(true);
    for (const at of [0, 1, 500, 999, 1000, 1002]) {
      const b = a.slice();
      b[at] = b[at]! + 1;
      expect(sameBytes(a, b)).toBe(false);
    }
    expect(sameBytes(a, a.slice(1))).toBe(false);
    // Also when a layer does not begin on a whole word.
    const room = new Uint8Array(1004);
    room.set(a, 1);
    expect(sameBytes(a, room.subarray(1))).toBe(true);
    room[700] = 9;
    expect(sameBytes(a, room.subarray(1))).toBe(false);
  });

  it('compares only the never-known ground when asked to', () => {
    const a = Uint8Array.from([0, 1, 2, 2, 0]);
    expect(sameUnknown(a, Uint8Array.from([1, 0, 2, 2, 1]))).toBe(true);
    expect(sameUnknown(a, Uint8Array.from([0, 1, 2, 0, 0]))).toBe(false);
    expect(sameUnknown(a, Uint8Array.from([0, 1, 2, 2]))).toBe(false);
  });

  it('compares lists of records field by field and in order', () => {
    const a = [
      { a: 'x', b: 'y', level: 1 },
      { a: 'x', b: 'z', level: 0 },
    ];
    expect(sameRows(a, structuredClone(a))).toBe(true);
    expect(sameRows(a, [a[1]!, a[0]!])).toBe(false);
    expect(sameRows(a, [a[0]!, { ...a[1]!, level: 2 }])).toBe(false);
    expect(sameRows(a, [a[0]!])).toBe(false);
    expect(sameRows<object>([{ a: 1 }], [{ a: 1, b: undefined }])).toBe(false);
  });

  it('compares armies with the way they walked, and routes with their squares', () => {
    const army = () => ({
      id: 'a1',
      col: 5,
      row: 6,
      units: 4,
      spent: false,
      kinds: ['spear', 'archer'],
      trail: [
        { col: 4, row: 6 },
        { col: 5, row: 6 },
      ] as { col: number; row: number }[] | undefined,
    });
    expect(sameData([army(), army()], [army(), army()])).toBe(true);
    for (const change of [
      { col: 6 },
      { spent: true },
      { kinds: ['spear'] },
      { kinds: ['archer', 'spear'] },
      { trail: [{ col: 4, row: 6 }] },
      { trail: undefined },
      { ghost: true },
    ])
      expect(sameData([army()], [{ ...army(), ...change }])).toBe(false);
    expect(sameData([army()], [])).toBe(false);
    expect(sameData(null, { tiles: [] })).toBe(false);
    expect(sameData(null, null)).toBe(true);
    // A field that one has and the other lacks counts, also when it holds nothing.
    expect(sameData({ a: undefined }, { b: 1 })).toBe(false);
    expect(sameData([], {})).toBe(false);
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
