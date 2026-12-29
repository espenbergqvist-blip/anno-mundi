import { readdirSync, readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { canonicalJson, fnv1a64, hashState, hashStateSteps } from './hash.ts';
import { runSteps } from './util/steps.ts';

describe('fnv1a64', () => {
  it('matches published FNV-1a 64-bit test vectors', () => {
    expect(fnv1a64('')).toBe('cbf29ce484222325');
    expect(fnv1a64('a')).toBe('af63dc4c8601ec8c');
    expect(fnv1a64('foobar')).toBe('85944171f73967e8');
  });
});

describe('canonicalJson', () => {
  it('sorts keys and ignores insertion order', () => {
    expect(canonicalJson({ b: 1, a: [true, null, 'x'] })).toBe('{"a":[true,null,"x"],"b":1}');
    expect(hashState({ a: 1, b: 2 })).toBe(hashState({ b: 2, a: 1 }));
  });

  it('skips undefined fields and normalises -0', () => {
    expect(canonicalJson({ a: undefined, b: -0 })).toBe('{"b":0}');
  });

  it('rejects fractions, NaN and unsupported types', () => {
    expect(() => canonicalJson({ a: 1.5 })).toThrow(/non-integer/);
    expect(() => canonicalJson(Number.NaN)).toThrow();
    expect(() => canonicalJson(() => 1)).toThrow(/unsupported/);
  });

  it('is order-independent for any record (property)', () => {
    fc.assert(
      fc.property(fc.dictionary(fc.string(), fc.integer()), (rec) => {
        const reversed = Object.fromEntries(Object.entries(rec).reverse());
        expect(hashState(reversed)).toBe(hashState(rec));
      }),
    );
  });
});

describe('hashState without building the text (speed pass 2)', () => {
  const twoStep = (v: unknown) => fnv1a64(canonicalJson(v));

  it('equals fnv1a64(canonicalJson(value)) on awkward values', () => {
    // eslint-disable-next-line no-sparse-arrays
    const holes = [1, , 3];
    for (const v of [
      null,
      0,
      -0,
      -12,
      Number.MAX_SAFE_INTEGER,
      '',
      'plain',
      'quote " backslash \\ tab \t newline \n',
      'Ḥimṣ, Kraków, 長安, \u0001',
      'lone \ud800 surrogate and pair 😀',
      true,
      false,
      [],
      {},
      holes,
      [[], {}, [null]],
      { b: { d: [1, 'x'], c: undefined }, a: -0, '"k"': 'v', é: 2, '😀': [] },
    ])
      expect(hashState(v)).toBe(twoStep(v));
  });

  it('throws where canonicalJson throws', () => {
    expect(() => hashState({ a: 1.5 })).toThrow(/non-integer/);
    expect(() => hashState([Number.NaN])).toThrow();
    expect(() => hashState({ f: () => 1 })).toThrow(/unsupported/);
    expect(() => hashState([undefined])).toThrow(/unsupported/);
  });

  it('equals the two-step hash, or throws the same error, for any JSON-like value (property)', () => {
    const outcome = (f: () => string) => {
      try {
        return f();
      } catch (e) {
        return `throws ${(e as Error).message}`;
      }
    };
    fc.assert(
      fc.property(
        fc
          .jsonValue()
          .map(
            (v) =>
              JSON.parse(JSON.stringify(v), (_, x: unknown) =>
                typeof x === 'number' && Number.isFinite(x) ? Math.trunc(x) : x,
              ) as unknown,
          ),
        (v) => {
          expect(outcome(() => hashState(v))).toBe(outcome(() => twoStep(v)));
        },
      ),
      { numRuns: 1000 },
    );
  });
});

describe('the fingerprint in pieces (speed pass 4)', () => {
  it('equals hashState for any JSON-like value, also when others are worked out in between', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        const whole = JSON.parse(JSON.stringify(v), (_, x: unknown) =>
          typeof x === 'number' ? Math.trunc(x) % 1_000_000 : x,
        ) as unknown;
        const steps = hashStateSteps({ a: whole, b: undefined, c: { d: whole } });
        let r = steps.next();
        while (!r.done) {
          hashState({ other: 1 });
          r = steps.next();
        }
        expect(r.value).toBe(hashState({ a: whole, c: { d: whole } }));
        expect(runSteps(hashStateSteps(whole))).toBe(hashState(whole));
      }),
      { numRuns: 400 },
    );
  });

  it('reads long records a few entries at a time', () => {
    const towns = Object.fromEntries(
      Array.from({ length: 300 }, (_, i) => [`t${i}`, { n: i, u: undefined }]),
    );
    const steps = hashStateSteps({ towns, turn: 3 });
    let pieces = 0;
    let r = steps.next();
    while (!r.done) {
      pieces++;
      r = steps.next();
    }
    expect(pieces).toBeGreaterThan(4);
    expect(r.value).toBe(hashState({ towns, turn: 3 }));
  });
});

describe('field names put in order once for records that are alike (speed pass 5)', () => {
  const twoStep = (v: unknown) => fnv1a64(canonicalJson(v));
  const same = (v: unknown) => {
    expect(hashState(v)).toBe(twoStep(v));
    expect(runSteps(hashStateSteps(v))).toBe(twoStep(v));
  };

  it('equals the simple form for lists of records with a few shapes in any order (property)', () => {
    // Few names and many records, so that the same fields come again and again, in the same order
    // and in others, with fields missing, undefined or awkward to write.
    const name = fc.constantFrom('id', 'b', 'a', 'é', '"q"', '10', '9', 'long_name_of_a_field');
    const field = fc.oneof(
      fc.constant(undefined),
      fc.constant(-0),
      fc.integer({ min: -12, max: 12 }),
      fc.integer(),
      fc.maxSafeInteger(),
      fc.boolean(),
      fc.string({ unit: 'binary', maxLength: 6 }),
      fc.constant(null),
      fc.constant([]),
      fc.constant({}),
    );
    const record = fc
      .array(fc.tuple(name, field), { maxLength: 6 })
      .map((fields) => Object.fromEntries(fields));
    const nested = fc
      .tuple(fc.array(name, { maxLength: 4 }), record, record)
      .map(([names, one, two]) => Object.fromEntries(names.map((n, i) => [n, i % 2 ? one : two])));
    fc.assert(
      fc.property(fc.array(fc.oneof(record, nested), { maxLength: 40 }), (records) => {
        same({ records, byId: Object.fromEntries(records.map((r, i) => [`r${i}`, r])) });
      }),
      { numRuns: 500 },
    );
  });

  it('equals it with more shapes than are remembered, and for very wide records', () => {
    const records: Record<string, unknown>[] = [];
    // The same first field, then other ones: twelve shapes in turn, three times over.
    for (let round = 0; round < 3; round++)
      for (let k = 0; k < 12; k++) records.push({ id: k, [`f${(k * 7) % 12}`]: round, a: 'x' });
    // The same fields, added in another order.
    records.push({ a: 1, b: 2 }, { b: 2, a: 1 }, { a: 1, b: 2 }, { b: 2, a: 1 });
    for (const width of [31, 32, 33, 60])
      for (let n = 0; n < 3; n++)
        records.push(
          Object.fromEntries(Array.from({ length: width }, (_, i) => [`w${(i * 11) % width}`, i])),
        );
    same({ records });
  });

  it('leaves out undefined fields with their commas, and reads a changed record afresh', () => {
    const alike = [
      { a: 1, b: 2, c: 3 },
      { a: 1, b: 2, c: 3 },
      { a: undefined, b: 2, c: 3 },
      { a: 1, b: undefined, c: 3 },
      { a: 1, b: 2, c: undefined },
      { a: undefined, b: undefined, c: undefined },
      { a: undefined, b: undefined, c: 3 },
    ];
    same(alike);
    expect(hashState([{ a: undefined, b: 2 }])).toBe(hashState([{ b: 2 }]));
    // A record changed in place is read afresh.
    const rec: Record<string, unknown> = { a: 1, b: 2 };
    const before = hashState([rec, rec, rec]);
    rec['c'] = 3;
    delete rec['a'];
    expect(hashState([rec, rec, rec])).not.toBe(before);
    same([rec, rec, rec]);
  });

  it('gives every fixture save the fingerprint written in it when it was made', () => {
    const folder = new URL('../../../tests/fixtures/', import.meta.url);
    const files = readdirSync(folder).filter((f) => /^save_v\d+\.json$/.test(f));
    expect(files.length).toBeGreaterThanOrEqual(29);
    for (const f of files) {
      const save = JSON.parse(readFileSync(new URL(f, folder), 'utf8')) as {
        stateHash: string;
        state: unknown;
      };
      expect([f, hashState(save.state)]).toEqual([f, save.stateHash]);
      expect([f, runSteps(hashStateSteps(save.state))]).toEqual([f, save.stateHash]);
      expect([f, twoStep(save.state)]).toEqual([f, save.stateHash]);
    }
  });
});
