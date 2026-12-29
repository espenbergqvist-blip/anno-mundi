import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@anno/sim';
import type { WonderNews } from '@anno/ui';
import {
  noteShown,
  pickCinematic,
  pickWonders,
  WONDER_AGAIN,
  WONDER_STOPS,
  worthVisit,
  type CinematicContext,
} from './cinematics.ts';

const ctx: CinematicContext = {
  me: 'byz',
  capitalsBefore: new Set(['constantinople', 'preslav']),
  myCapital: 'constantinople',
  capitalOf: (f) => (f === 'mongols' ? 'karakorum' : null),
  yearBefore: 1065,
  yearAfter: 1065,
  skyEvents: [{ id: 'halley_1066', kind: 'comet', year: 1066 }],
  worldPlaces: new Map([['schism_1054', 'constantinople']]),
  greatCityTier: 5,
};
const captured = (id: string, from: string, to: string): GameEvent => ({
  type: 'SettlementCaptured',
  settlementId: id,
  from,
  to,
  sacked: false,
  coin: 0,
});

describe('event cinematics (Phase 14b)', () => {
  it('the most important moment of the turn wins', () => {
    const events: GameEvent[] = [
      { type: 'TierUp', settlementId: 'thessaloniki', owner: 'byz', tier: 5 },
      captured('preslav', 'bulgaria', 'byz'),
      captured('constantinople', 'byz', 'fatimids'),
    ];
    expect(pickCinematic(events, ctx)).toMatchObject({
      kind: 'capitalLost',
      place: 'constantinople',
      realm: 'fatimids',
    });
    expect(pickCinematic(events.slice(0, 2), ctx)).toMatchObject({
      kind: 'capitalTaken',
      place: 'preslav',
    });
    expect(pickCinematic(events.slice(0, 1), ctx)).toMatchObject({
      kind: 'greatCity',
      place: 'thessaloniki',
    });
  });
  it('a new ruler of my realm, not the first one and not another realm', () => {
    const succession = (faction: string, from: string | null): GameEvent => ({
      type: 'Succession',
      faction,
      from,
      to: 'romanos',
      law: 'primogeniture',
      disputed: false,
    });
    expect(pickCinematic([succession('byz', 'basil')], ctx)).toMatchObject({
      kind: 'coronation',
      place: 'constantinople',
      character: 'romanos',
    });
    expect(pickCinematic([succession('bulgaria', 'samuel')], ctx)).toBeNull();
    expect(pickCinematic([succession('byz', null)], ctx)).toBeNull();
  });
  it('world events go to their place, their realm or the place in the data', () => {
    const world = (event: string, faction: string | null): GameEvent => ({
      type: 'WorldEvent',
      event,
      faction,
      settlement: null,
    });
    expect(pickCinematic([world('schism_1054', null)], ctx)?.place).toBe('constantinople');
    expect(pickCinematic([world('rise_of_mongols', 'mongols')], ctx)?.place).toBe('karakorum');
    expect(pickCinematic([world('little_ice_age', null)], ctx)).toBeNull();
  });
  it('a comet on the first turn of its year only', () => {
    expect(pickCinematic([], { ...ctx, yearAfter: 1066 })).toMatchObject({
      kind: 'sky',
      sky: 'comet',
      event: 'halley_1066',
    });
    expect(pickCinematic([], { ...ctx, yearBefore: 1066, yearAfter: 1066 })).toBeNull();
  });
  it('cinematics for my realm need a realm (an observer sees only the world)', () => {
    expect(
      pickCinematic([captured('constantinople', 'byz', 'x')], { ...ctx, me: null }),
    ).toBeNull();
  });
});

describe('which wonders the camera visits at the start of a turn (29 December 2026)', () => {
  const news = (id: string, what: WonderNews['what'], stage: number, ok = true): WonderNews => ({
    what,
    id,
    name: id,
    rank: 'local',
    standing: false,
    town: `town_${id}`,
    townName: id,
    stage,
    begun: stage > 0,
    next:
      what === 'finished'
        ? null
        : { action: 'build', stage: stage + 1, cost: 10, credit: 0, turns: 4, ok, why: null },
  });
  const ids = (list: readonly WonderNews[]) => list.map((n) => n.id);
  /** The visits of one turn, all of them shown. */
  const visit = (
    list: readonly WonderNews[],
    told: Map<string, number>,
    turn: number,
    realm = 'song',
  ) => {
    const stops = pickWonders(list, told, turn, realm);
    for (const n of stops) noteShown(told, turn, realm, n);
    return ids(stops);
  };

  it('steps with an order to give come first and finished wonders last, for their card follows', () => {
    const list = [
      news('a', 'finished', 3),
      news('b', 'ready', 0),
      news('c', 'stage', 1),
      news('d', 'waiting', 1),
    ];
    expect(ids(pickWonders(list, new Map(), 5))).toEqual(['c', 'b', 'a']);
  });

  it('visits three at most, what was completed before what has merely become possible', () => {
    const list = [
      news('a', 'ready', 0),
      news('b', 'ready', 2),
      news('c', 'stage', 1, false),
      news('d', 'stage', 1),
      news('e', 'finished', 3),
    ];
    expect(WONDER_STOPS).toBe(3);
    expect(ids(pickWonders(list, new Map(), 5))).toEqual(['d', 'b', 'e']);
  });

  it('does not show the same step again while the coin for it comes and goes', () => {
    const told = new Map<string, number>();
    const again = [news('a', 'ready', 1)];
    expect(visit(again, told, 5)).toEqual(['a']);
    expect(visit(again, told, 5)).toEqual([]);
    expect(visit(again, told, 5 + WONDER_AGAIN - 1)).toEqual([]);
    expect(visit(again, told, 5 + WONDER_AGAIN)).toEqual(['a']);
    // Its next step is another matter, and so is another realm or an earlier turn loaded again.
    expect(visit([news('a', 'ready', 2)], told, 16)).toEqual(['a']);
    expect(visit(again, told, 16, 'other')).toEqual(['a']);
    expect(visit(again, told, 14)).toEqual(['a']);
  });

  it('a visit that was chosen but not shown is not counted', () => {
    const told = new Map<string, number>();
    const list = [news('a', 'ready', 1)];
    expect(ids(pickWonders(list, told, 5, 'song'))).toEqual(['a']);
    expect(told.size).toBe(0);
    expect(visit([news('a', 'waiting', 1)], told, 6)).toEqual(['a']);
  });

  it('reminds of one waiting wonder at a time, only when there is nothing newer to show', () => {
    const told = new Map<string, number>();
    const list = [news('a', 'waiting', 1), news('b', 'waiting', 2)];
    expect(visit([...list, news('c', 'stage', 1)], told, 1)).toEqual(['c']);
    expect(visit(list, told, 2)).toEqual(['b']);
    expect(visit(list, told, 3)).toEqual(['a']);
    expect(visit(list, told, 4)).toEqual([]);
    expect(visit(list, told, 2 + WONDER_AGAIN)).toEqual(['b']);
  });

  it('shows wonders that nobody has begun now and then, each once in a long while', () => {
    const told = new Map<string, number>();
    const list = ['a', 'b', 'c'].map((id) => news(id, 'waiting', 0));
    const seen: Record<number, string> = {};
    for (let turn = 1; turn <= 60; turn++) {
      const v = visit(list, told, turn);
      expect(v.length).toBeLessThanOrEqual(1);
      if (v[0]) seen[turn] = v[0];
    }
    // The first at once, the others after five turns each; then a pause until the first comes again.
    const turns = Object.keys(seen).map(Number);
    expect(turns).toEqual([1, 6, 11, 41, 46, 51]);
    expect(new Set(turns.slice(0, 3).map((x) => seen[x])).size).toBe(3);
    // One that was begun goes before them, and does not use up their turn.
    const both = [news('a', 'waiting', 0), news('z', 'waiting', 1)];
    const fresh = new Map<string, number>();
    expect(visit(both, fresh, 1)).toEqual(['z']);
    expect(visit(both, fresh, 2)).toEqual(['a']);
  });

  it('after loading a game the first of them is not always the same', () => {
    const list = ['a', 'b', 'c', 'd'].map((id) => news(id, 'waiting', 0));
    const first = [100, 101, 102, 103].map((turn) => visit(list, new Map(), turn)[0]);
    expect(new Set(first).size).toBe(4);
  });

  it('leaves out a visit whose order can no longer be paid for, but not what was completed', () => {
    expect(worthVisit(news('a', 'ready', 1), 10)).toBe(true);
    expect(worthVisit(news('a', 'ready', 1), 9)).toBe(false);
    expect(worthVisit(news('a', 'waiting', 0), 9)).toBe(false);
    expect(worthVisit(news('a', 'stage', 1), 0)).toBe(true);
    expect(worthVisit(news('a', 'finished', 3), 0)).toBe(true);
  });

  it('a step whose coin was missing when the one before was finished is shown once it is there', () => {
    const told = new Map<string, number>();
    expect(visit([news('a', 'stage', 1, false)], told, 1)).toEqual(['a']);
    expect(visit([news('a', 'ready', 1)], told, 2)).toEqual(['a']);
  });
});
