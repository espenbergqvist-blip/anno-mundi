/** Speed pass 5: a save read in pieces gives what `TextDecoder` and `JSON.parse` give. */
import fc from 'fast-check';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import { runSteps } from '@anno/sim';
import { browserPack, browserUnpack } from './browserPack.ts';
import { packedJson } from './saveBytes.ts';
import { parsedJson, textIn } from './saveText.ts';

/** What comes of it: the value written out again (so with the order of its fields), or the error. */
const outcome = (read: () => unknown): string => {
  try {
    return JSON.stringify(read()) ?? 'undefined';
  } catch (e) {
    return `throws ${(e as Error).name}`;
  }
};
const inPieces = (text: string, lot: number) => outcome(() => runSteps(parsedJson(text, lot)));

/**
 * A field whose name has a backslash in it. Once the engine's own `JSON.parse` (V8 14.6) has read
 * one, it may take others for it that are written with a backslash: after `{"a":0,"\\":0}` it reads
 * `{"a":0,"\"":0}` as if it were the same. No save has such names, nor have the random texts here.
 */
const backslashName = (text: string): boolean =>
  [...text.matchAll(/"((?:[^"\\]|\\[^])*)"(\s*:)?/g)].some(
    ([, name, colon]) => colon !== undefined && name!.includes('\\\\'),
  );

/** Plain data with awkward names and texts: brackets, quotation marks and backslashes in them. */
const awkward = fc.letrec((tie) => ({
  value: fc.oneof(
    { maxDepth: 5 },
    fc.integer(),
    fc.double({ noNaN: true, noDefaultInfinity: true }),
    fc.boolean(),
    fc.constant(null),
    fc.string({ unit: fc.constantFrom('"', '\\', '{', '}', '[', ']', ',', ':', 'a', 'é', '😀') }),
    fc.array(tie('value'), { maxLength: 7 }),
    fc.dictionary(
      fc.oneof(
        fc.constantFrom('a', 'b', '10', '9', '__proto__', 'toString', '},"', '"'),
        fc.string({ maxLength: 5 }).filter((name) => !name.includes('\\')),
      ),
      tie('value'),
      { maxKeys: 7 },
    ),
  ),
})).value;

describe('a text read in pieces', { timeout: 60_000 }, () => {
  it('gives the same data as JSON.parse, wherever it is cut (property)', () => {
    fc.assert(
      fc.property(awkward, fc.integer({ min: 0, max: 60 }), fc.boolean(), (value, lot, spaced) => {
        const text = JSON.stringify(value, null, spaced ? 2 : undefined);
        expect(inPieces(text, lot)).toBe(outcome(() => JSON.parse(text)));
      }),
      { numRuns: 3000 },
    );
  });

  it('takes nothing that JSON.parse refuses, and reads a twice-given field like it (property)', () => {
    // A letter changed, lost, or put in twice, or two texts run together.
    const mark = fc.constantFrom(
      '"',
      '\\',
      '{',
      '}',
      '[',
      ']',
      ',',
      ':',
      ' ',
      '0',
      '-',
      'e',
      '\n',
      'x',
    );
    fc.assert(
      fc.property(
        awkward,
        fc.integer({ min: 0, max: 40 }),
        fc.nat(),
        mark,
        fc.constantFrom('change', 'lose', 'put in', 'twice', 'run on'),
        (value, lot, place, letter, how) => {
          const text = JSON.stringify(value);
          const at = place % (text.length + 1);
          const [before, after] = [text.slice(0, at), text.slice(at)];
          const spoiled = {
            change: before + letter + after.slice(1),
            lose: before + after.slice(1),
            'put in': before + letter + after,
            twice: before + after.slice(0, 9) + after,
            'run on': text + letter + text,
          }[how];
          fc.pre(!backslashName(spoiled));
          expect(inPieces(spoiled, lot)).toBe(outcome(() => JSON.parse(spoiled)));
        },
      ),
      { numRuns: 6000 },
    );
    for (const text of [
      '{"a":1,"b":2,"a":3}',
      '{"a":1,}',
      '[1,]',
      '[,1]',
      '{"a" 1}',
      '{,}',
      '',
      '[',
      '{"q\\\\":[1,2,3],"\\"r":{"s\\\\":["\\\\"]},"t":"\\\\"}',
      '{"q":"\\\\","u\\"v":1}',
    ]) {
      for (const lot of [0, 3, 6])
        expect(inPieces(text, lot)).toBe(outcome(() => JSON.parse(text)));
    }
  });

  it('keeps a field called __proto__ what it is: a field', () => {
    for (const text of [
      '{"a":1,"__proto__":{"b":[1,2,3]},"c":2}',
      '{"\\u005f_proto__":[1,2,3,4,5]}',
    ])
      for (const lot of [0, 4, 9]) {
        const read = runSteps(parsedJson(text, lot)) as object;
        expect(Object.getPrototypeOf(read)).toBe(Object.prototype);
        expect(read).toEqual(JSON.parse(text));
      }
  });

  it('gives way after every lot, inside long records too', () => {
    const towns = Object.fromEntries(Array.from({ length: 9000 }, (_, i) => [`t${i}`, { n: i }]));
    const text = JSON.stringify({ format: 1, state: { towns, turn: 4 }, ledger: [] });
    const steps = parsedJson(text);
    let pieces = 0;
    let r = steps.next();
    while (!r.done) {
      pieces++;
      r = steps.next();
    }
    expect(pieces).toBeGreaterThanOrEqual(Math.floor(text.length / 65536));
    expect(JSON.stringify(r.value)).toBe(text);
  });
});

describe('bytes made into text in pieces', { timeout: 60_000 }, () => {
  it('gives what the decoder gives in one go, wherever a letter is cut in two', () => {
    // (Letters of one to four bytes; the odd length moves every cut to another place in them.)
    for (const shift of ['', '.', '..', '...']) {
      const text = shift + 'Ḥimṣ 長安 😀 é '.repeat(60_000);
      const bytes = strToU8(text);
      expect(bytes.length).toBeGreaterThan(2 * 512 * 1024);
      expect(runSteps(textIn(bytes)) === text).toBe(true);
      const damaged = bytes.map((b, i) => (i % 700_001 === 700_000 ? 0xff : b));
      expect(runSteps(textIn(damaged)) === strFromU8(damaged)).toBe(true);
    }
    expect(runSteps(textIn(new Uint8Array(0)))).toBe('');
  });
});

describe('a file unpacked by the browser', { timeout: 60_000 }, () => {
  const text = JSON.stringify(
    Array.from({ length: 30_000 }, (_, i) => ({
      i,
      name: 'Ḥimṣ 長安 😀',
      r: (i * 7919) % 100_003,
    })),
  );
  const file = gzipSync(strToU8(text));
  const soon = () => new Promise((resolve) => setImmediate(resolve));

  it('gives the text that was packed, whoever packed it, with pauses or without', async () => {
    const files = [
      file,
      runSteps(packedJson(JSON.parse(text), 4)),
      await browserPack([strToU8(text).slice()]),
      gzipSync(strToU8('{}')),
    ];
    let pauses = 0;
    for (const f of files) {
      const plain = strFromU8(gunzipSync(f));
      expect(strFromU8(await browserUnpack(f)) === plain).toBe(true);
      const gently = await browserUnpack(f, () => (pauses++, soon()));
      expect(strFromU8(gently) === plain).toBe(true);
    }
    expect(pauses).toBeGreaterThan(5);
  });

  it('refuses a file that is cut off or damaged, or no file at all', async () => {
    for (const bad of [
      file.slice(0, file.length / 2),
      file.slice(0, -1),
      file.slice(0, -8),
      file.slice(3),
      file.map((b, i) => (i === 90_000 ? b ^ 0x55 : b)),
      // (Only its checksum tells that this one is not what it was.)
      file.map((b, i) => (i === file.length - 6 ? b ^ 1 : b)),
      new Uint8Array(3),
      strToU8('{"saveVersion":30}'),
    ])
      for (const pause of [undefined, soon])
        await expect(browserUnpack(bad, pause)).rejects.toThrow();
  });
});
