import { describe, expect, it } from 'vitest';
import {
  hallEntry,
  hallId,
  hallOutcome,
  hallView,
  outcomeArrived,
  type HallFacts,
} from './hall.ts';

const facts: HallFacts = {
  realm: 'byzantium',
  realmName: 'Byzantine Empire',
  scenario: 'world_1000',
  seed: 7,
  difficulty: 'hard',
  startYear: 1000,
  year: 1187,
  turn: 375,
  towns: 41,
  treasury: 12_000,
  ambitionsDone: 3,
};
const ranking = [
  { faction: 'song', score: 12_000 },
  { faction: 'byzantium', score: 9_140 },
];

describe('the Hall of Chronicles (Phase 16b)', () => {
  it('keeps one entry per game and realm', () => {
    expect(hallId(facts)).toBe('world_1000-7-byzantium');
    expect(hallId({ ...facts, realm: 'venice' })).not.toBe(hallId(facts));
    expect(hallId({ ...facts, seed: 8 })).not.toBe(hallId(facts));
  });

  it("names the realm's own outcome", () => {
    expect(hallOutcome('byzantium', null)).toBe('unfinished');
    expect(hallOutcome('byzantium', { kind: 'victory', faction: 'byzantium', ranking })).toBe(
      'victory',
    );
    expect(hallOutcome('byzantium', { kind: 'victory', faction: 'song', ranking })).toBe('ended');
    expect(hallOutcome('byzantium', { kind: 'defeat', faction: 'byzantium', ranking })).toBe(
      'defeat',
    );
    expect(hallOutcome('byzantium', { kind: 'ended', faction: null, ranking })).toBe('ended');
  });

  it('records the numbers, the place in the ranking, the picture and the Chronicle', () => {
    const e = hallEntry(
      facts,
      { kind: 'ended', faction: null, ranking },
      'data:image/jpeg;base64,xx',
      '<html>…</html>',
      '2026-12-03T12:00:00Z',
    );
    expect(e).toMatchObject({
      id: 'world_1000-7-byzantium',
      outcome: 'ended',
      startYear: 1000,
      endYear: 1187,
      turns: 375,
      towns: 41,
      ambitionsDone: 3,
      rank: 2,
      score: 9_140,
      picture: 'data:image/jpeg;base64,xx',
      chronicleHtml: '<html>…</html>',
    });
    expect(hallEntry(facts, null, '', '', '')).toMatchObject({
      outcome: 'unfinished',
      rank: null,
      score: null,
    });
  });

  it('a campaign enters by itself only on the turn its outcome arrives', () => {
    expect(outcomeArrived(null, { kind: 'ended' })).toBe(true);
    expect(outcomeArrived({ kind: 'ended' }, { kind: 'ended' })).toBe(false);
    expect(outcomeArrived(null, null)).toBe(false);
  });

  it('the picture shows the realm with a margin, 2:1, inside the map', () => {
    const v = hallView(
      [
        [100, 50],
        [140, 60],
      ],
      720,
      360,
    );
    expect(v.w / v.h).toBeCloseTo(2);
    expect(v.w).toBeGreaterThanOrEqual(180);
    expect(v.col).toBeLessThanOrEqual(100);
    expect(v.col + v.w).toBeGreaterThanOrEqual(141);
    expect(v.row).toBeGreaterThanOrEqual(0);
    expect(v.row + v.h).toBeLessThanOrEqual(360);
    // A realm at the map's edge stays inside it; no towns shows the whole world.
    const edge = hallView([[2, 1]], 720, 360);
    expect(edge.col).toBe(0);
    expect(edge.row).toBe(0);
    expect(hallView([], 720, 360)).toEqual({ col: 0, row: 0, w: 720, h: 360 });
  });
});
