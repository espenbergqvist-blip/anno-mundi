/**
 * Determinism (brief §10.1): the same game twice, 100 turns on the regional slice. In a file of its
 * own, so that it runs beside the other long games.
 */
import { expect, it } from 'vitest';
import { withoutChecks } from '../setup/unchecked.ts';
import { run } from './sliceGame.ts';

it('is deterministic over 100 turns (twin run)', () => {
  const a = run(7, 100);
  // Speed pass 5: the first game works out every remembered answer again (verify mode, on for all
  // tests), which takes several times the turn itself; the second runs as players run it. So this
  // also shows that the checks change nothing.
  const b = withoutChecks(() => run(7, 100));
  expect(b.hashes).toEqual(a.hashes);
}, 600000);
