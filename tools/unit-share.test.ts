import { describe, expect, it } from 'vitest';
import { SHARES, shareOf } from './unit-share.ts';

describe('the unit tests shared over machines', () => {
  it('keeps the long games apart and counts the lines of the rules', () => {
    expect(shareOf('packages/sim/src/hash.test.ts')).toBe(1);
    expect(shareOf('packages/ai/src/ai.test.ts')).toBe(1);
    expect(shareOf('tests/sim/faith.test.ts')).toBe(1);
    expect(shareOf('tests/sim/slice.test.ts')).toBe(2);
    expect(shareOf('tests/sim/trespass.test.ts')).toBe(2);
    expect(shareOf('tests/multiplayer/online.test.ts')).toBe(3);
    expect(shareOf('packages/simple/src/x.test.ts')).toBe(3);
  });

  it('gives every file a share that some machine runs', () => {
    for (const f of ['packages/ui/src/a.test.ts', 'tools/b.test.ts', 'tests/sim/c.test.ts'])
      expect([1, 2, 3].slice(0, SHARES)).toContain(shareOf(f));
  });
});
