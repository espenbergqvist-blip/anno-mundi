import type { Pacing } from '../calendar.ts';
import { describe, expect, it } from 'vitest';
import type { World } from '../economy/world.ts';
import { seedRng } from '../rng.ts';
import type { GameState } from '../state.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { processTurn } from '../turn.ts';
import { sortedIds } from '../util/sortedIds.ts';
import {
  ageOf,
  chooseSuccessor,
  expectedHeir,
  isAlive,
  primogenitureOrder,
  yearlyLife,
  type LifeState,
  type SuccessionLaw,
} from './life.ts';
import type { CharacterState } from './state.ts';

const base = testWorld();
const YEAR = 1000;

function withLaw(law: SuccessionLaw, female = false, tier?: 'religious_authority'): World {
  const alpha = base.factions['alpha']!;
  return {
    ...base,
    factions: {
      ...base.factions,
      alpha: {
        ...alpha,
        successionLaw: law,
        femaleRulersAllowed: female,
        tier: tier ?? alpha.tier,
      },
    },
  };
}

let n = 0;
function person(p: Partial<CharacterState> & { id: string }): CharacterState {
  n++;
  return {
    name: p.id,
    faction: 'alpha',
    female: false,
    birthYear: 970,
    deathYear: null,
    lifespan: 90,
    father: null,
    mother: null,
    spouse: null,
    dynasty: 'alpha',
    family: true,
    attrs: { command: 3, administration: 3, piety: 3, influence: 3, renown: 0 },
    traits: {},
    retinue: [],
    adoptable: false,
    ...p,
  };
}

/** Old king (dead), his sons and grandsons:
 *  king ─┬─ elder (dead) ── grandson (b. 990)
 *        ├─ younger (b. 962)
 *        └─ daughter (b. 958, the eldest child)
 *  uncle: the king's brother (b. 935). */
function family(): Record<string, CharacterState> {
  const list = [
    person({ id: 'grandfather', birthYear: 900, deathYear: 960 }),
    person({ id: 'king', birthYear: 930, father: 'grandfather', deathYear: YEAR }),
    person({ id: 'uncle', birthYear: 935, father: 'grandfather' }),
    person({ id: 'daughter', birthYear: 958, father: 'king', female: true }),
    person({ id: 'elder', birthYear: 960, father: 'king', deathYear: 995 }),
    person({ id: 'younger', birthYear: 962, father: 'king' }),
    person({ id: 'grandson', birthYear: 990, father: 'elder' }),
  ];
  return Object.fromEntries(list.map((c) => [c.id, c]));
}

const court = { ruler: 'king', heir: null };

describe('succession laws (brief §5.6)', () => {
  it('primogeniture: the eldest son’s line comes first, so a grandson beats his uncle', () => {
    const people = family();
    expect(primogenitureOrder(people, 'king').map((c) => c.id)).toEqual([
      'elder',
      'grandson',
      'younger',
      'daughter',
      'uncle',
    ]);
    const w = withLaw('primogeniture');
    expect(expectedHeir(w, people, court, 'alpha', YEAR)).toBe('grandson');
    expect(chooseSuccessor(w, people, court, 'alpha', YEAR, seedRng(1)).heir).toBe('grandson');
  });

  it('daughters inherit only where the faction allows female rulers', () => {
    const people = family();
    for (const id of ['grandson', 'younger', 'uncle'])
      people[id] = { ...people[id]!, deathYear: 999 };
    expect(expectedHeir(withLaw('primogeniture'), people, court, 'alpha', YEAR)).toBeNull();
    expect(expectedHeir(withLaw('primogeniture', true), people, court, 'alpha', YEAR)).toBe(
      'daughter',
    );
  });

  it('seniority: the eldest adult man of the dynasty (the uncle)', () => {
    const w = withLaw('seniority');
    expect(chooseSuccessor(w, family(), court, 'alpha', YEAR, seedRng(1)).heir).toBe('uncle');
  });

  it('seniority and election skip children while an adult is available', () => {
    const people = family();
    people['uncle'] = { ...people['uncle']!, deathYear: 999 };
    people['younger'] = { ...people['younger']!, deathYear: 999 };
    people['grandson'] = { ...people['grandson']!, birthYear: 995 }; // aged 5
    people['cousin'] = person({ id: 'cousin', birthYear: 975, father: 'uncle' });
    expect(expectedHeir(withLaw('seniority'), people, court, 'alpha', YEAR)).toBe('cousin');
    expect(expectedHeir(withLaw('elective'), people, court, 'alpha', YEAR)).toBe('cousin');
    // Primogeniture allows a child heir (a regency).
    expect(expectedHeir(withLaw('primogeniture'), people, court, 'alpha', YEAR)).toBe('grandson');
  });

  it('designation: the named heir succeeds unless a low-Influence heir loses a dispute to a stronger rival', () => {
    const w = withLaw('designation');
    const people = family();
    const named = { ruler: 'king', heir: 'younger' };
    people['younger'] = {
      ...people['younger']!,
      attrs: { ...people['younger']!.attrs, influence: 10 },
    };
    // Influence 10: dispute chance 60% − 70% → clamped to 5%.
    let kept = 0;
    for (let seed = 1; seed <= 200; seed++)
      if (chooseSuccessor(w, people, named, 'alpha', YEAR, seedRng(seed)).heir === 'younger')
        kept++;
    expect(kept).toBeGreaterThanOrEqual(180);
    // Influence 0 against a powerful uncle: disputes happen about 60% of the time.
    people['younger'] = {
      ...people['younger']!,
      attrs: { ...people['younger']!.attrs, influence: 0 },
    };
    people['uncle'] = {
      ...people['uncle']!,
      attrs: { ...people['uncle']!.attrs, influence: 9, renown: 4 },
    };
    let disputed = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const r = chooseSuccessor(w, people, named, 'alpha', YEAR, seedRng(seed));
      if (r.disputed) {
        disputed++;
        expect(r.heir).toBe('uncle');
      }
    }
    expect(disputed).toBeGreaterThan(90);
    expect(disputed).toBeLessThan(150);
  });

  it('election: the council favours Influence and Renown, but not always', () => {
    const w = withLaw('elective');
    const people = family();
    people['younger'] = {
      ...people['younger']!,
      attrs: { ...people['younger']!.attrs, influence: 10, renown: 5 },
    };
    const wins: Record<string, number> = {};
    for (let seed = 1; seed <= 400; seed++) {
      const h = chooseSuccessor(w, people, court, 'alpha', YEAR, seedRng(seed)).heir!;
      wins[h] = (wins[h] ?? 0) + 1;
    }
    expect(wins['younger']!).toBeGreaterThan(wins['uncle'] ?? 0);
    expect(wins['uncle'] ?? 0).toBeGreaterThan(0);
  });
});

function lifeOf(s: GameState): LifeState {
  return {
    characters: { ...s.characters },
    courts: { ...s.courts },
    factions: { ...s.factions },
    settlements: Object.fromEntries(
      sortedIds(s.settlements).map((id) => [id, { ...s.settlements[id]! }]),
    ),
    armies: { ...s.armies },
    wars: [...s.wars],
    players: s.players.map((p) => ({ ...p })),
    nextCharacterId: s.meta.nextCharacterId,
  };
}

describe('family life', () => {
  it('every faction starts with a living ruler, a spouse and children (generated when data has none)', () => {
    const s = testGame(base);
    for (const f of ['alpha', 'beta']) {
      const ruler = s.characters[s.courts[f]!.ruler!]!;
      expect(isAlive(ruler)).toBe(true);
      expect(ruler.spouse).not.toBeNull();
      expect(s.courts[f]!.heir).not.toBeNull();
      expect(ruler.lifespan).toBeGreaterThan(ageOf(ruler, 1000));
    }
  });

  it('ageing follows the calendar year, not the turn: deaths fall in the same year at either pacing', () => {
    const deathYear = (pacing: Pacing) => {
      let s = { ...testGame(base), meta: { ...testGame(base).meta, pacing } };
      const id = s.courts['alpha']!.ruler!;
      const c = s.characters[id]!;
      s = { ...s, characters: { ...s.characters, [id]: { ...c, lifespan: ageOf(c, 1003) } } };
      for (let t = 0; t < 10; t++)
        s = processTurn(base, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng).state;
      return s.characters[id]!.deathYear;
    };
    expect(deathYear(1)).toBe(1003);
    expect(deathYear(2)).toBe(1003);
  });

  it('a dead ruler is succeeded and the summary hears of it', () => {
    let s = testGame(base);
    const id = s.courts['alpha']!.ruler!;
    const heir = s.courts['alpha']!.heir!;
    const c = s.characters[id]!;
    s = { ...s, characters: { ...s.characters, [id]: { ...c, lifespan: ageOf(c, 1001) } } };
    const events = [];
    for (let t = 0; t < 2; t++) {
      const r = processTurn(base, s, [{ type: 'EndTurn', playerId: 'p1' }], s.rng);
      s = r.state;
      events.push(...r.events);
    }
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'CharacterDied', characterId: id }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'Succession', faction: 'alpha', from: id, to: heir }),
    );
    expect(s.courts['alpha']!.ruler).toBe(heir);
  });

  it('with no eligible heir the dynasty ends: the faction is destroyed and its settlements become Independent', () => {
    const s = testGame(base);
    const life = lifeOf(s);
    for (const id of sortedIds(life.characters))
      if (life.characters[id]!.dynasty === 'alpha')
        life.characters[id] = { ...life.characters[id]!, lifespan: 0 };
    const { events } = yearlyLife(base, life, 1001, s.rng);
    expect(events).toContainEqual({ type: 'FactionDestroyed', faction: 'alpha' });
    expect(life.factions['alpha']).toBeUndefined();
    expect(life.players[0]!.factionId).toBeNull();
    for (const id of sortedIds(life.settlements))
      expect(life.settlements[id]!.owner).not.toBe('alpha');
  });

  it('an office like the papacy is filled from outside when no relative remains', () => {
    const w = withLaw('elective', false, 'religious_authority');
    const s = testGame(w);
    const life = lifeOf(s);
    for (const id of sortedIds(life.characters))
      if (life.characters[id]!.faction === 'alpha')
        life.characters[id] = { ...life.characters[id]!, lifespan: 0 };
    const { events } = yearlyLife(w, life, 1001, s.rng);
    expect(life.factions['alpha']).toBeDefined();
    const ruler = life.characters[life.courts['alpha']!.ruler!]!;
    expect(isAlive(ruler)).toBe(true);
    expect(events.some((e) => e.type === 'Succession' && e.faction === 'alpha')).toBe(true);
  });

  it('a century of family life: three or more generations, no impossible values, every court ruled', () => {
    const s = testGame(base);
    const life = lifeOf(s);
    let rng = s.rng;
    for (let year = 1001; year <= 1100; year++) {
      rng = yearlyLife(base, life, year, rng).rng;
      for (const f of sortedIds(life.factions)) {
        const ruler = life.characters[life.courts[f]!.ruler!]!;
        expect(isAlive(ruler)).toBe(true);
      }
    }
    const people = Object.values(life.characters);
    for (const c of people) {
      expect(Number.isSafeInteger(c.birthYear)).toBe(true);
      if (c.deathYear !== null) expect(c.deathYear).toBeGreaterThanOrEqual(c.birthYear);
      for (const k of ['command', 'administration', 'piety', 'influence'] as const) {
        expect(c.attrs[k]).toBeGreaterThanOrEqual(0);
        expect(c.attrs[k]).toBeLessThanOrEqual(10);
      }
      if (c.father) expect(life.characters[c.father]!.birthYear).toBeLessThan(c.birthYear);
    }
    const depth = (c: CharacterState): number =>
      c.father && life.characters[c.father] ? 1 + depth(life.characters[c.father]!) : 1;
    expect(Math.max(...people.map(depth))).toBeGreaterThanOrEqual(3);
    void n;
  });

  it('is deterministic', () => {
    const run = () => {
      const s = testGame(base);
      const life = lifeOf(s);
      let rng = s.rng;
      for (let year = 1001; year <= 1050; year++) rng = yearlyLife(base, life, year, rng).rng;
      return life.characters;
    };
    expect(run()).toEqual(run());
  });
});
