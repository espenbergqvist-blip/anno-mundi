import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { historyShows, LANDMARKS, landmarksOf } from './landmarks.ts';
import { FAITHS, SACRED_PLACES } from './sacredPlaces.ts';
import { TownPlan, type Family } from './townPlan.ts';

/** The iconic religious building of every town that the research tells of (display only). */
const root = join(import.meta.dirname, '../../..');
const read = (f: string): unknown => JSON.parse(readFileSync(join(root, f), 'utf8'));

interface Told {
  settlement: string;
  name: string;
  from: number | null;
  until: number | null;
}
const research = [
  ...(read('docs/mockups/mapnames/monuments_1.json') as { entries: Told[] }).entries,
  ...(read('docs/mockups/mapnames/monuments_2.json') as { entries: Told[] }).entries,
  ...(read('docs/mockups/mapnames/monuments_3.json') as { monuments: Told[] }).monuments,
];

/** Told of in the research but not drawn, and why. */
const LEFT_OUT: Readonly<Record<string, string>> = {
  // The same building as before, in other hands: it changes with the faith of the town.
  'athens: Parthenon (Latin cathedral)': 'one building',
  'athens: Parthenon (mosque)': 'one building',
  'huesca: Great mosque used as church': 'one building',
  'syracuse: Cathedral in the temple of Athena': 'over before the game begins',
  'itil: Great mosque of Itil': 'over before the game begins',
  // No holy buildings: they stand only where the game raises them as wonders.
  'baghdad: Mustansiriya madrasa': 'a school, and a wonder of the game',
  'baling: Yueyang Tower': 'a tower of the wall, and a wonder of the game',
  'ezhou: Yellow Crane Tower': 'a pleasure tower, and a wonder of the game',
  'great_zimbabwe: Hill Complex and Great Enclosure': 'the hill stands undated; a wonder',
  'mapungubwe: Sacred hill': 'the hill stands undated',
  'chichenitza: El Castillo': 'the game has it standing in 1000 as a wonder',
  // Too little is known to raise anything but the ordinary house of worship.
  'corinth: Columns of the temple of Apollo (ruin)': 'a ruin, no house of worship',
  'dvin: Cathedral of St Gregory': 'fell in 893, rebuilding not confirmed',
  'zaranj: Friday Mosque of Zaranj': 'no form or year known',
  'bhera: Old Friday mosque of Bhera': 'the known mosque is of 1540',
  'darbhanga: Temple of Mithila': 'no single building known',
  'ulik: Cham shrine of the north': 'no single building known',
  'lombok: Bayan Beleq Mosque': 'built after 1500',
  "ternate: Sultan's Mosque": 'built after 1500',
  'baozhou: Dabei Pavilion / Baoding temple': 'no form or year known',
  'jizhou: Jizhou pagoda': 'no form or year known',
  'daming: Daming pagoda': 'no form or year known',
  'xingzhou: Kaiyuan Temple of Xingzhou': 'no form or year known',
  'linyi: Temple of Linyi': 'no single building known',
  'songzhou: Temple of Songzhou': 'no single building known',
  'xingyuan: Temple of Hanzhong': 'no single building known',
  'weichu: Temple of Weichu': 'no single building known',
  'yinsheng: Temple of Yinsheng': 'no single building known',
  'hezhou: Temple of Hezhou': 'no single building known',
  'taozhou: Temple of Taozhou': 'no single building known',
  'yongzhou: Temple of Yongzhou': 'no single building known',
  'penghu: Mazu temple of Penghu': 'first recorded in 1604',
};

describe('the iconic religious buildings', () => {
  it('stand in real towns, in years of the game, for faiths of the game', () => {
    const towns = new Set(
      readdirSync(join(root, 'data/settlements')).flatMap((f) =>
        (read(`data/settlements/${f}`) as { id: string }[]).map((s) => s.id),
      ),
    );
    const faiths = new Set(
      readdirSync(join(root, 'data/settlements')).flatMap((f) =>
        (read(`data/settlements/${f}`) as { religionShares: object }[]).flatMap((s) =>
          Object.keys(s.religionShares),
        ),
      ),
    );
    for (const f of Object.values(FAITHS).flat()) expect(faiths.has(f), f).toBe(true);
    for (const line of SACRED_PLACES) {
      expect(line).toMatch(
        /^\w+\|\d*-\d*~?\|(c|h|o?(n|s)?(e|w)?)\|[^|]+(\|([<@]\w+)?(\|[A-Z]+)?)?$/,
      );
      const [id = '', years = ''] = line.split('|');
      expect(towns.has(id), line).toBe(true);
      const [from, until] = years.replace('~', '').split('-').map(Number);
      expect(from! <= 1500 && (!until || (until >= 1000 && until >= from!)), line).toBe(true);
    }
  });

  it('are all that the research tells of, in the years it gives', () => {
    const missing = research.filter((x) => {
      const its = LANDMARKS[x.settlement] ?? [];
      const drawn = its.some(
        (l) => x.from === null || (x.from <= 1000 ? (l.from ?? 0) <= 1000 : l.from === x.from),
      );
      return !drawn && !LEFT_OUT[`${x.settlement}: ${x.name}`];
    });
    for (const k of Object.keys(LEFT_OUT))
      expect(
        research.some((x) => `${x.settlement}: ${x.name}` === k),
        k,
      ).toBe(true);
    expect(missing.map((x) => `${x.settlement}: ${x.name} ${x.from}`)).toEqual([]);
  });

  it('never show a wonder of the game beside the building that it is', () => {
    for (const [id, list] of Object.entries(LANDMARKS))
      for (const l of list) {
        if (!l.wonder) continue;
        const religion = l.faiths?.[0] ?? 'none';
        for (const year of [1000, l.from ?? 1000, 1500]) {
          for (const stage of [1, 2, 3] as const) {
            const look = { religion, monument: { id: l.wonder, stage } };
            const shown = historyShows(id, year, look);
            const all = landmarksOf(id, year, religion, shown?.id);
            const its = all.filter((x) => x.wonder === l.wonder && x.at === 'centre').length;
            const name = `${id} ${l.wonder} ${year} ${stage}`;
            expect(its, name).toBeLessThanOrEqual(1);
            if (shown)
              expect(
                all.some((x) => x.wonder === l.wonder || x.before === l.wonder),
                name,
              ).toBe(false);
          }
        }
      }
  });

  it('find a place on their own side of any town, clear of what stands there', () => {
    const R = [0.2, 0.26, 0.32, 0.38, 0.44, 0.5];
    for (const family of ['radial', 'street', 'grid', 'yards', 'camp'] as Family[])
      for (let tier = 1; tier <= 6; tier++)
        for (const outside of [false, true])
          for (let k = 0; k < 8; k++) {
            let seed = tier * 97 + k;
            const plan = new TownPlan({
              family,
              R: R[tier - 1]!,
              tier,
              walled: k % 2 === 0,
              r: () => (seed = (seed * 16807) % 2147483647) / 2147483647,
              // Water on one side.
              dry: (x) => x < 0.24,
              roads: [0.4, 2.1, 4],
              core: 0.09,
            });
            const dir = (k / 8) * Math.PI * 2;
            for (const rad of [0.08, 0.06]) {
              const before = [...plan.taken];
              const p = plan.towards(outside, Math.min(rad, R[tier - 1]! * 0.42), dir);
              const name = `${family} ${tier} ${outside} ${k}`;
              expect(p, name).not.toBeNull();
              const r = plan.taken.at(-1)!.r;
              for (const t of before)
                expect(Math.hypot(p!.x - t.x, p!.z - t.z), name).toBeGreaterThan(r + t.r);
              expect(p!.x, name).toBeLessThan(0.24);
            }
          }
  });
});
