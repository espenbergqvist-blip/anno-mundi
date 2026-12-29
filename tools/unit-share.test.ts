import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARES, shareOf } from './unit-share.ts';

const CI = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
/** One job as the workflow of every push has it. */
const job = (name: string): string =>
  new RegExp(`\\n  ${name}:\\n([\\s\\S]*?)(?=\\n  [a-z0-9_-]+:\\n|$)`).exec(CI)![1]!;
/** The numbers of the machines it starts. */
const machines = (name: string): number[] =>
  /\n +share: \[([\d, ]+)\]/.exec(job(name))![1]!.split(',').map(Number);
const upTo = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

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
    for (const f of ['packages/ui/src/a.test.ts', 'tools/b.test.ts', 'tests/sim/slice.test.ts'])
      expect(machines('test')).toContain(shareOf(f));
  });

  // (A share that no machine runs would be missed by nobody: each checks only its own list.)
  it('has a machine for each share at every push, for the browser tests too', () => {
    expect(machines('test')).toEqual(upTo(SHARES));
    const parts = /tools\/e2e-share\.ts \$\{\{ matrix\.share \}\}\/(\d+)/.exec(job('e2e'))!;
    expect(machines('e2e')).toEqual(upTo(Number(parts[1])));
  });
});
