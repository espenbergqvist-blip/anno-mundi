import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@anno/sim';
import type { WonderNews } from '@anno/ui';
import {
  pickCinematic,
  pickWonders,
  WONDER_AGAIN,
  WONDER_STOPS,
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
    next:
      what === 'finished'
        ? null
        : { action: 'build', stage: stage + 1, cost: 10, credit: 0, turns: 4, ok, why: null },
  });
  const ids = (list: readonly WonderNews[]) => list.map((n) => n.id);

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
    expect(ids(pickWonders(again, told, 5))).toEqual(['a']);
    expect(pickWonders(again, told, 6)).toEqual([]);
    expect(pickWonders(again, told, 5 + WONDER_AGAIN - 1)).toEqual([]);
    expect(ids(pickWonders(again, told, 5 + WONDER_AGAIN))).toEqual(['a']);
    // Its next step is another matter, and so is another realm or an earlier turn loaded again.
    expect(ids(pickWonders([news('a', 'ready', 2)], told, 16))).toEqual(['a']);
    expect(ids(pickWonders(again, told, 16, 'other'))).toEqual(['a']);
    expect(ids(pickWonders(again, told, 15))).toEqual(['a']);
  });

  it('reminds of one waiting wonder at a time, only when there is nothing newer to show', () => {
    const told = new Map<string, number>();
    const list = [news('a', 'waiting', 1), news('b', 'waiting', 2)];
    expect(ids(pickWonders([...list, news('c', 'stage', 1)], told, 1))).toEqual(['c']);
    expect(ids(pickWonders(list, told, 2))).toEqual(['b']);
    expect(ids(pickWonders(list, told, 3))).toEqual(['a']);
    expect(pickWonders(list, told, 4)).toEqual([]);
    expect(ids(pickWonders(list, told, 2 + WONDER_AGAIN))).toEqual(['b']);
  });

  it('a step whose coin was missing when the one before was finished is shown once it is there', () => {
    const told = new Map<string, number>();
    expect(ids(pickWonders([news('a', 'stage', 1, false)], told, 1))).toEqual(['a']);
    expect(ids(pickWonders([news('a', 'ready', 1)], told, 2))).toEqual(['a']);
  });
});
