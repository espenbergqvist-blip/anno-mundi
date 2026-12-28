import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { MONUMENT_ART } from './art.ts';
import { monumentCardSvg, registerMonumentArt, type CardState, type MonumentRank } from './card.ts';
import { loadMonumentArt } from './load.ts';

/** Phase 19 (W11): every monument has a picture of its own, in every state. */
const dir = join(import.meta.dirname, '../../../../data/monuments');
const all = readdirSync(dir).flatMap(
  (f) =>
    JSON.parse(readFileSync(join(dir, f), 'utf8')) as {
      id: string;
      region: string;
      rank: MonumentRank;
    }[],
);
const STATES: CardState[] = [
  { stage: 0 },
  { stage: 1 },
  { stage: 2 },
  { stage: 3 },
  { stage: 3, damaged: true },
  { stage: 1, old: true, busy: true },
];

describe('monument cards', () => {
  it('each loads with its own region only', async () => {
    for (const m of all) expect(await loadMonumentArt(m.id, m.region), m.id).toBe(true);
  });

  describe('drawn', () => {
    beforeAll(() => registerMonumentArt(MONUMENT_ART));

    it('there is one for every monument and none for any other id', () => {
      expect(Object.keys(MONUMENT_ART).sort()).toEqual(all.map((m) => m.id).sort());
    });

    it('each is sound and the same every time, its states differ, and no two are alike', () => {
      const seen = new Set<string>();
      for (const m of all) {
        const states = STATES.map((s) => monumentCardSvg(m.id, m.rank, s));
        for (const svg of states) {
          expect(svg.length, m.id).toBeGreaterThan(2000);
          expect(svg, m.id).not.toMatch(/NaN|undefined|Infinity/);
        }
        expect(new Set(states).size, m.id).toBe(STATES.length);
        expect(monumentCardSvg(m.id, m.rank, STATES[3]!)).toBe(states[3]);
        // Without its own ids and colours, so that a recoloured copy counts as the same picture.
        const bare = states[3]!.replace(/mo[0-9a-z]+/g, '').replace(/#[0-9a-f]{3,8}/gi, '');
        expect(seen.has(bare), m.id).toBe(false);
        seen.add(bare);
      }
    }, 60_000);
  });
});
