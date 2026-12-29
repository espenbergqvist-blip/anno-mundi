import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MONUMENT_ART } from './art.ts';
import {
  monumentCardSvg,
  registerMonumentArt,
  stateMark,
  type CardState,
  type MonumentRank,
} from './card.ts';
import { cardState } from './Wonder.tsx';
import {
  WONDERS_KEPT,
  WONDER_LETTERS,
  keptWonder,
  wonderPicture,
  wondersKept,
} from './pictures.ts';

/** Speed pass 5: a kept wonder picture is the one that would be drawn now, and few are kept. */
const dir = join(import.meta.dirname, '../../../../data/monuments');
const all = readdirSync(dir).flatMap(
  (f) => JSON.parse(readFileSync(join(dir, f), 'utf8')) as { id: string; rank: MonumentRank }[],
);
/** Every state a card can show: whatever its stage, its damage, its age and the work on it. */
const STATES = [
  ...new Map(
    [0, 1, 2, 3].flatMap((stage) =>
      [false, true].flatMap((damaged) =>
        [false, true].flatMap((standing) =>
          [null, 'build', 'repair'].map((kind) => {
            const works = kind && { kind, left: 1, total: 2, halted: false, undo: false };
            const s = cardState({ stage, damaged, standing, works } as never);
            return [JSON.stringify(s), s] as const;
          }),
        ),
      ),
    ),
  ).values(),
];
const fresh = (id: string, rank: MonumentRank, s: CardState) =>
  `data:image/svg+xml,${encodeURIComponent(monumentCardSvg(id, rank, s))}`;

describe('wonder pictures kept once drawn', () => {
  it('nothing is kept while the art of a wonder is not loaded', () => {
    expect(wonderPicture('colosseum', 'realm', { stage: 3 })).toBeNull();
    expect(wondersKept()).toEqual({ count: 0, letters: 0 });
    registerMonumentArt(MONUMENT_ART);
    expect(wonderPicture('colosseum', 'realm', { stage: 3 })).toMatch(
      /^data:image\/svg\+xml,%3Csvg/,
    );
  });

  it('a kept picture is the one that would be drawn now, for all 150 in every state', () => {
    expect(all).toHaveLength(150);
    expect(STATES).toHaveLength(28);
    expect(new Set(STATES.map(stateMark)).size).toBe(28);
    const read = new Set<string>();
    for (const m of all)
      // Seven states are drawn, then all seven looked up: none may stand in for another.
      for (let i = 0; i < STATES.length; i += 7) {
        const some = STATES.slice(i, i + 7);
        for (const s of some)
          wonderPicture(
            m.id,
            m.rank,
            new Proxy(s, {
              get: (o, k) => {
                read.add(String(k));
                return Reflect.get(o, k) as unknown;
              },
            }),
          );
        for (const s of some) {
          const kept = keptWonder(m.id, m.rank, s);
          // (Compared by hand: half a million letters are no use in a message.)
          expect(kept === fresh(m.id, m.rank, s), `${m.id} ${stateMark(s)}`).toBe(true);
        }
      }
    // Whatever the drawing reads of a state is in the key it is kept by.
    expect([...read].sort()).toEqual(['busy', 'damaged', 'old', 'stage']);
    // The same wonder in another rank has another frame.
    expect(wonderPicture('colosseum', 'local', { stage: 3 })).not.toBe(
      wonderPicture('colosseum', 'realm', { stage: 3 }),
    );
  }, 240_000);

  it('keeps those seen last, and no more than the two limits allow', () => {
    const look = (i: number, s: CardState) => wonderPicture(all[i]!.id, all[i]!.rank, s);
    const has = (i: number, s: CardState) => keptWonder(all[i]!.id, all[i]!.rank, s) !== null;
    for (let i = 0; i < WONDERS_KEPT; i++) look(i, { stage: 3 });
    expect(wondersKept().count).toBe(WONDERS_KEPT);
    // The first is seen again; so the next to go is the second.
    expect(has(0, { stage: 3 })).toBe(true);
    look(WONDERS_KEPT, { stage: 3 });
    expect(has(0, { stage: 3 })).toBe(true);
    expect(has(1, { stage: 3 })).toBe(false);
    expect(has(2, { stage: 3 })).toBe(true);

    // The longest texts: the limit on letters is reached before the one on their number.
    const long = all
      .map((m, i) => ({ i, n: fresh(m.id, m.rank, { stage: 1, damaged: true }).length }))
      .sort((a, b) => b.n - a.n)
      .slice(0, WONDERS_KEPT);
    expect(long.reduce((n, x) => n + x.n, 0)).toBeGreaterThan(WONDER_LETTERS);
    for (const x of long) {
      look(x.i, { stage: 1, damaged: true });
      const k = wondersKept();
      expect(k.letters).toBeLessThanOrEqual(WONDER_LETTERS);
      expect(k.count).toBeLessThanOrEqual(WONDERS_KEPT);
      expect(has(x.i, { stage: 1, damaged: true })).toBe(true);
    }
    const left = long.filter((x) => has(x.i, { stage: 1, damaged: true }));
    expect(left.length).toBe(wondersKept().count);
    expect(left.reduce((n, x) => n + x.n, 0)).toBe(wondersKept().letters);
  }, 60_000);
});
