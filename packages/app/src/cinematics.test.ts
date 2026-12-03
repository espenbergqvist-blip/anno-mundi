import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@anno/sim';
import { pickCinematic, type CinematicContext } from './cinematics.ts';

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
