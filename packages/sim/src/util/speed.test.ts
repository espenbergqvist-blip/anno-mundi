/** Speed pass (December 2026): the remembered key lists and lookups, and the checks that guard them. */
import fc from 'fast-check';
import { afterEach, describe, expect, it } from 'vitest';
import { armiesOf, buildingEffects, postsOf, settlementsOf } from '../indexes.ts';
import { testGame, testWorld } from '../testing/fixtures.ts';
import { compareIds, maxKey, sortedIds, stableIds } from './sortedIds.ts';
import { forgetDerived, setVerifyCaches } from './verify.ts';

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
