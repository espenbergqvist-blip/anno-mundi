/** Speed pass 4 (December 2026): saves packed in pieces are the same files as before. */
import fc from 'fast-check';
import { gunzipSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { runSteps } from '@anno/sim';
import { jsonPieces, packedJson } from './saveBytes.ts';

describe('the text of a save in pieces', () => {
  it('is JSON.stringify, character for character, for any plain data (property)', () => {
    fc.assert(
      fc.property(fc.jsonValue(), fc.integer({ min: 0, max: 4 }), (value, depth) => {
        expect([...jsonPieces(value, depth)].join('')).toBe(JSON.stringify(value));
      }),
      { numRuns: 500 },
    );
  });

  it('leaves out fields without a value, and writes them as null in lists', () => {
    const value = { a: undefined, b: { c: undefined, d: 1 }, e: [undefined, 2], f: [[undefined]] };
    expect([...jsonPieces(value)].join('')).toBe(JSON.stringify(value));
  });

  it('cuts long records and lists without changing them', () => {
    const many = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [`k${i}`, { n: i }]));
    const list = Array.from({ length: 101 }, (_, i) => ({ i, t: 'é"\\' }));
    const value = { state: { many, list }, log: [list, [], list], empty: {}, none: [] };
    const pieces = [...jsonPieces(value)];
    expect(pieces.length).toBeGreaterThan(500);
    expect(pieces.join('')).toBe(JSON.stringify(value));
  });
});

describe('a save packed in pieces', () => {
  it('unpacks to the same text', () => {
    const words = ['Kyiv', 'Ḥimṣ', '長安', '😀', 'Tollan'];
    const value = Object.fromEntries(
      Array.from({ length: 9000 }, (_, i) => [`town_${i}`, { name: words[i % 5], people: i * 7 }]),
    );
    const bytes = runSteps(packedJson({ value }, 4));
    expect(strFromU8(gunzipSync(bytes))).toBe(JSON.stringify({ value }));
    expect(strFromU8(gunzipSync(runSteps(packedJson({}, 4))))).toBe('{}');
  });
});
