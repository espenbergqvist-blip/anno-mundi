/** Speed pass (December 2026): the remembered key lists and lookups, and the checks that guard them. */
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import {
  armiesOf,
  buildingEffects,
  charactersOf,
  merchantTiles,
  postsOf,
  settlementsOf,
  withPeople,
} from '../indexes.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import {
  compareIds,
  maxKey,
  replacedOne,
  replacedSome,
  sortedIds,
  stableIds,
} from './sortedIds.ts';
import { CARRY_BACK, changeOf, forgetDerived, setVerifyCaches } from './verify.ts';

afterEach(() => setVerifyCaches(true));

describe('stableIds', () => {
  it('gives the keys in code-unit order, the same list each time, frozen', () => {
    const record = { b: 1, a: 2, Z: 3, '10': 4, '9': 5 };
    const ids = stableIds(record);
    expect([...ids]).toEqual(['10', '9', 'Z', 'a', 'b']);
    expect([...ids]).toEqual(sortedIds(record));
    expect(stableIds(record)).toBe(ids);
    expect(Object.isFrozen(ids)).toBe(true);
  });

  it('with the checks on, a record that has been read cannot gain or lose a key', () => {
    const record: Record<string, number> = { a: 1, b: 2 };
    stableIds(record);
    expect(() => {
      record['c'] = 3;
    }).toThrow();
    expect(() => {
      delete record['a'];
    }).toThrow();
    // Replacing a value is allowed: the keys are what was remembered.
    record['a'] = 5;
    expect([...stableIds(record)]).toEqual(['a', 'b']);
  });

  it('with the checks on, a stale answer is caught', () => {
    setVerifyCaches(false);
    const record: Record<string, number> = { a: 1 };
    stableIds(record);
    record['b'] = 2; // not sealed: the checks were off when it was first read
    setVerifyCaches(true);
    expect(() => stableIds(record)).toThrow(/changed in place/);
  });
});

describe('maxKey', () => {
  it('is the first of the largest values in id order (the walk over sorted keys it replaced)', () => {
    const reference = (shares: Record<string, number>) => {
      let best = '';
      for (const id of sortedIds(shares)) if (best === '' || shares[id]! > shares[best]!) best = id;
      return best;
    };
    fc.assert(
      fc.property(
        fc.dictionary(fc.stringMatching(/^[a-z_]{1,6}$/), fc.integer({ min: 0, max: 10000 })),
        (shares) => maxKey(shares) === reference(shares),
      ),
    );
    expect(maxKey({})).toBe('');
    expect(maxKey({ sunni: 5000, shia: 5000 })).toBe('shia');
  });
});

describe('lookups by state record', () => {
  const world = testWorld();
  const s = testGame(world, 1, null);

  it('list a realm’s settlements and armies in id order', () => {
    for (const f of sortedIds(s.factions)) {
      const held = sortedIds(s.settlements).filter((id) => s.settlements[id]!.owner === f);
      expect([...settlementsOf(s.settlements, f)]).toEqual(held);
      const armies = sortedIds(s.armies).filter((id) => s.armies[id]!.owner === f);
      expect([...armiesOf(s.armies, f)]).toEqual(armies);
    }
    expect(settlementsOf(s.settlements, 'no_such_realm')).toEqual([]);
  });

  it('follow a new record, and an edited private copy once it is forgotten', () => {
    const [first, second] = sortedIds(s.factions).filter((f) => f !== 'independent');
    const town = settlementsOf(s.settlements, first!)[0]!;
    const moved = { ...s.settlements, [town]: { ...s.settlements[town]!, owner: second! } };
    expect(settlementsOf(moved, second!)).toContain(town);
    expect(settlementsOf(s.settlements, first!)).toContain(town);
    // The same copy edited in place: the lookup must be dropped, or the checks throw.
    moved[town] = { ...moved[town]!, owner: first! };
    expect(() => settlementsOf(moved, first!)).toThrow(/changed in place/);
    forgetDerived(moved);
    expect(settlementsOf(moved, first!)).toContain(town);
  });

  it('find posts as the walk over armies, then settlements, did', () => {
    const posts = postsOf(s.armies, s.settlements);
    for (const id of sortedIds(s.characters)) {
      const army = sortedIds(s.armies).find((a) => s.armies[a]!.general === id);
      const town = sortedIds(s.settlements).find((t) => s.settlements[t]!.governor === id);
      const expected = army
        ? { kind: 'general', armyId: army }
        : town
          ? { kind: 'governor', settlementId: town }
          : undefined;
      expect(posts.get(id)).toEqual(expected);
    }
  });

  it('keep who serves whom when a few people change or join (speed pass 4)', () => {
    // (With the checks on, every answer below is also compared with one worked out afresh.)
    const [f, g] = sortedIds(s.factions).filter((x) => charactersOf(s.characters, x).length > 1);
    const [a, b] = charactersOf(s.characters, f!);
    const born = { ...s.characters[a!]!, id: 'ch_10x', faction: g! };
    const last = { ...born, id: 'zz' };
    const now = withPeople(s.characters, {
      [b!]: { ...s.characters[b!]!, faction: g! },
      ch_10x: born,
      zz: last,
    });
    expect([...stableIds(now)]).toEqual(sortedIds(now));
    for (const x of sortedIds(s.factions))
      expect([...charactersOf(now, x)]).toEqual(
        sortedIds(now).filter((id) => now[id]!.faction === x),
      );
    // The register it was made from is as it was.
    expect(charactersOf(s.characters, f!)).toContain(b!);
    expect(s.characters['ch_10x']).toBeUndefined();
    // A second change, on top of the first.
    const then = withPeople(now, { ch_10x: { ...born, faction: f! } });
    expect(charactersOf(then, f!)).toContain('ch_10x');
    expect(charactersOf(then, g!)).not.toContain('ch_10x');
  });

  it('count the merchants on each square as they come and go (speed pass 4)', () => {
    const at = (kind: string, tile: number) => ({ kind, tile });
    let agents: Record<string, { kind: string; tile: number }> = {
      a: at('merchant', 7),
      b: at('merchant', 7),
      c: at('spy', 9),
      d: at('merchant', 8),
    };
    const step = (id: string, tile: number) => {
      merchantTiles(agents);
      agents = replacedOne({ ...agents, [id]: { ...agents[id]!, tile } }, agents, id);
      return sortedIds(Object.fromEntries([...merchantTiles(agents)].map(([t]) => [t, 1])));
    };
    expect(step('a', 12)).toEqual(['12', '7', '8']);
    expect(step('b', 12)).toEqual(['12', '8']);
    expect(step('c', 8)).toEqual(['12', '8']);
    expect(step('d', 1)).toEqual(['1', '12']);
    expect(merchantTiles(agents).get(12)).toBe(2);
  });

  it('carry over a copy with several entries replaced, and forget copies long past (speed pass 5)', () => {
    // (With the checks on, a lookup carried over is also compared with one worked out afresh.)
    const held = (r: typeof s.settlements, x: string) =>
      sortedIds(r).filter((id) => r[id]!.owner === x);
    const [a, b] = settlementsOf(s.settlements, 'alpha') as [string, string];
    const [c] = settlementsOf(s.settlements, 'beta') as [string];
    const others = settlementsOf(s.settlements, 'independent');
    const next = { ...s.settlements };
    next[a] = { ...next[a]!, owner: 'beta' };
    next[b] = { ...next[b]!, population: 5 };
    next[c] = { ...next[c]!, owner: 'alpha' };
    const copy = replacedSome(next, s.settlements, [a, b, c]);
    expect(settlementsOf(copy, 'alpha')).toEqual(held(next, 'alpha'));
    expect(settlementsOf(copy, 'beta')).toEqual(held(next, 'beta'));
    expect(settlementsOf(copy, 'beta')).toContain(a);
    expect(settlementsOf(copy, 'independent')).toBe(others);
    expect(stableIds(copy)).toBe(stableIds(s.settlements));

    // A turn makes hundreds of copies: only as many are held on to as a lookup looks back.
    let last: typeof s.settlements = copy;
    for (let i = 0; i < 40; i++) {
      const id = i % 2 ? a : c;
      last = replacedOne({ ...last, [id]: { ...last[id]!, population: i } }, last, id);
    }
    let back = 0;
    for (let at = changeOf(last); at; at = changeOf(at.from)) back++;
    expect(back).toBe(CARRY_BACK + 1);
    expect(settlementsOf(last, 'beta')).toEqual(held(last, 'beta'));
  });

  it('add up a town’s building effects by kind', () => {
    for (const id of sortedIds(s.settlements)) {
      const st = s.settlements[id]!;
      const totals: Record<string, number> = {};
      for (const chain of sortedIds(st.buildings).sort(compareIds)) {
        const lv = world.buildings[chain]?.levels[st.buildings[chain]! - 1];
        for (const e of lv?.effects ?? []) totals[e.kind] = (totals[e.kind] ?? 0) + e.value;
      }
      expect(Object.fromEntries(buildingEffects(world, st.buildings))).toEqual(totals);
    }
  });
});
