import { describe, expect, it } from 'vitest';
import { DIGEST_TOP_MIN_SCORE, digestScore, rankDigest, type Standing } from './digest.ts';
import type { SummaryLineView } from './views.ts';

const st: Standing = {
  enemies: ['bulgaria'],
  friends: ['rus'],
  neighbours: ['georgia'],
  contacts: ['fatimids'],
};
const line = (
  kind: SummaryLineView['kind'],
  realms: string[],
  global = false,
): SummaryLineView => ({
  kind,
  text: `${kind} ${realms.join(',')}`,
  mine: false,
  realms,
  global,
});

describe('while you waited (Phase 13b)', () => {
  it('puts wars on enemies and friends first, then neighbours, contacts and the rest', () => {
    const ranked = rankDigest(
      [
        line('capture', ['song', 'liao']),
        line('capture', ['fatimids']),
        line('capture', ['georgia', 'independent']),
        line('war', ['rus', 'pechenegs']),
        line('capture', ['bulgaria', 'serbia']),
      ],
      st,
    );
    expect(ranked.map((l) => l.realms![0])).toEqual([
      'bulgaria',
      'rus',
      'georgia',
      'fatimids',
      'song',
    ]);
  });
  it('world events rank above news of distant realms but below an enemy taking a town', () => {
    const world = line('war', [], true);
    expect(digestScore(world, st)).toBeGreaterThan(digestScore(line('war', ['song']), st));
    expect(digestScore(line('capture', ['bulgaria']), st)).toBeGreaterThan(digestScore(world, st));
  });
  it('only news that touches the player is highlighted', () => {
    expect(digestScore(line('capture', ['bulgaria']), st)).toBeGreaterThanOrEqual(
      DIGEST_TOP_MIN_SCORE,
    );
    expect(digestScore(line('capture', ['song']), st)).toBeLessThan(DIGEST_TOP_MIN_SCORE);
  });
  it('keeps the original order among equals', () => {
    const a = line('battle', ['song']);
    const b = line('battle', ['liao']);
    expect(rankDigest([a, b], st)).toEqual([a, b]);
  });
});
