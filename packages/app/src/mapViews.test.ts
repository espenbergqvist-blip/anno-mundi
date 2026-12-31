/** The maps of relations and of cultures (owner request, 31 December 2026). */
import { afterEach, describe, expect, it } from 'vitest';
import { knownRealms, newGame, pairKey, withRelation, type GameState } from '@anno/sim';
import { loadWorld } from '../../../tools/lib/world.ts';
import {
  cultureColor,
  culturePattern,
  INDEPENDENT_COLOR,
  setColourBlind,
  TIES,
  tieColor,
  tiePattern,
} from './colors.ts';
import { ALIKE_DELTA_E, worstDeltaE } from './colourVision.ts';
import { settlements } from './staticData.ts';
import { realmTies, relationsView } from './workerDiplomacy.ts';

afterEach(() => setColourBlind(false));

describe('the colours', () => {
  const cultures = [...new Set(settlements.map((s) => s.culture))];
  it('gives every culture that has a town a colour of its own', () => {
    const colours = cultures.map(cultureColor);
    expect(colours).not.toContain(INDEPENDENT_COLOR);
    expect(new Set(colours).size).toBe(colours.length);
  });
  it('tells ties apart by colour or, for colour-blind players, by pattern', () => {
    expect(new Set(TIES.map(tieColor)).size).toBe(TIES.length);
    expect(TIES.every((x) => tiePattern(x) === null)).toBe(true);
    setColourBlind(true);
    for (const a of TIES)
      for (const b of TIES)
        if (a < b && tiePattern(a) === tiePattern(b))
          expect(worstDeltaE(tieColor(a), tieColor(b)), `${a} ${b}`).toBeGreaterThan(ALIKE_DELTA_E);
    expect(cultures.every((c) => culturePattern(c) !== null)).toBe(true);
  });
});

describe('the ties of realms', { timeout: 60_000 }, () => {
  const { world, data } = loadWorld('world_1000');
  const scenario = data.scenarios.find((s) => s.id === 'world_1000')!;
  const start = newGame(world, {
    scenarioId: scenario.id,
    seed: 1,
    pacing: 2,
    startYear: 1000,
    winterSeverityBp: [2500, 5000, 1700, 800],
    players: [{ id: 'p1', factionId: 'byzantium' }],
    startingTreasury: scenario.startingTreasury,
    historicalMaps: true,
  });
  const tie = (s: GameState, from: string, to: string, me: string | null = 'byzantium') =>
    realmTies(world, s, me, from)?.ties[to]?.tie;

  it('says of every realm what the Diplomacy window says', () => {
    const own = realmTies(world, start, 'byzantium', 'byzantium')!;
    expect(own.ties['byzantium']!.tie).toBe('own');
    // (The window also lists a realm met only through the faith's leader, of whose towns nothing is
    // known: it has no land on the map.)
    const known = knownRealms(world, start, 'byzantium')!;
    const rows = relationsView(world, start, 'byzantium')!.rows.filter((r) => known.has(r.id));
    const met = Object.entries(own.ties).filter(([, x]) => x.tie !== 'own' && x.tie !== 'none');
    expect(met.map(([f]) => f).sort()).toEqual(rows.map((r) => r.id).sort());
    for (const r of rows) expect(own.ties[r.id]!.attitude).toBe(r.attitude);
  });

  it('knows war, alliance and which side is the vassal; war goes before a treaty', () => {
    const rows = relationsView(world, start, 'byzantium')!.rows.filter((r) => r.stance !== 'war');
    const [a, b] = [rows[0]!.id, rows[1]!.id];
    let s = withRelation(start, 'byzantium', a, (r) => ({ ...r, stance: 'alliance' }));
    s = withRelation(s, 'byzantium', b, (r) => ({ ...r, stance: 'overlordship', overlord: b }));
    expect(tie(s, 'byzantium', a)).toBe('alliance');
    expect(tie(s, 'byzantium', b)).toBe('overlord');
    expect(tie(s, b, 'byzantium')).toBe('vassal');
    s = { ...s, wars: [...s.wars, pairKey('byzantium', a)].sort() };
    expect(tie(s, 'byzantium', a)).toBe('war');
    expect(tie(s, a, 'byzantium')).toBe('war');
  });

  it('tells of another realm no likes and dislikes, and nothing of one without contact', () => {
    const own = realmTies(world, start, 'byzantium', 'byzantium')!.ties;
    const met = Object.keys(own).find((f) => !['own', 'none'].includes(own[f]!.tie))!;
    const seen = realmTies(world, start, 'byzantium', met)!;
    expect(Object.values(seen.ties).every((x) => x.attitude === null)).toBe(true);
    expect(Object.values(seen.ties).some((x) => ['friendly', 'hostile'].includes(x.tie))).toBe(
      false,
    );
    expect(realmTies(world, start, 'byzantium', 'chichen')).toBeNull();
    expect(realmTies(world, start, null, 'chichen')).not.toBeNull();
    expect(realmTies(world, start, 'byzantium', 'independent')).toBeNull();
  });
});
