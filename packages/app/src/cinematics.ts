/**
 * Event cinematics (Phase 14b, owner decision 3a): after a turn, the camera may fly to one great
 * moment touching the player's realm, or to a world event, for 3–5 seconds. The player can skip
 * it (Escape or a click), and Settings can switch cinematics off. Display only.
 *
 * At most one per turn, the most important first: the player's capital taken, a capital the
 * player took, a new ruler of the player's realm, the player's town grown into a great city, a
 * world event with a place, then a comet or a new star in the sky.
 */
import type { GameEvent } from '@anno/sim';

export type CinematicKind =
  'capitalLost' | 'capitalTaken' | 'coronation' | 'greatCity' | 'world' | 'sky';

export interface CinematicPick {
  kind: CinematicKind;
  /** The settlement the camera flies to (null: the player's capital, or stay put). */
  place: string | null;
  /** What the caption names: a realm, a ruler, a world event or a sky event id. */
  realm?: string;
  character?: string;
  event?: string;
  /** For the sky: a comet, or a new star. */
  sky?: 'comet' | 'star';
}

export interface CinematicContext {
  me: string | null;
  /** Capitals before the turn (a capital captured this turn is among them). */
  capitalsBefore: ReadonlySet<string>;
  /** The player's capital after the turn. */
  myCapital: string | null;
  /** The capital of a realm after the turn (world events tied to a realm). */
  capitalOf: (faction: string) => string | null;
  /** Calendar years before and after the turn. */
  yearBefore: number;
  yearAfter: number;
  skyEvents: readonly { id: string; kind: 'comet' | 'star'; year: number }[];
  /** World events without a place of their own: where they are shown. */
  worldPlaces: ReadonlyMap<string, string>;
  /** The size from which a town counts as a great city. */
  greatCityTier: number;
}

/** The one cinematic for this turn's events, or null. */
export function pickCinematic(
  events: readonly GameEvent[],
  c: CinematicContext,
): CinematicPick | null {
  const me = c.me;
  if (me) {
    for (const e of events)
      if (e.type === 'SettlementCaptured' && e.from === me && c.capitalsBefore.has(e.settlementId))
        return { kind: 'capitalLost', place: e.settlementId, realm: e.to };
    for (const e of events)
      if (e.type === 'SettlementCaptured' && e.to === me && c.capitalsBefore.has(e.settlementId))
        return { kind: 'capitalTaken', place: e.settlementId, realm: e.from };
    for (const e of events)
      if (e.type === 'Succession' && e.faction === me && e.from !== null)
        return { kind: 'coronation', place: c.myCapital, realm: me, character: e.to };
    for (const e of events)
      if (e.type === 'TierUp' && e.owner === me && e.tier === c.greatCityTier)
        return { kind: 'greatCity', place: e.settlementId, realm: me };
  }
  for (const e of events)
    if (e.type === 'WorldEvent') {
      const place =
        e.settlement ?? c.worldPlaces.get(e.event) ?? (e.faction ? c.capitalOf(e.faction) : null);
      if (place) return { kind: 'world', place, event: e.event };
    }
  // A comet or a new star: on the first turn of its year.
  if (c.yearAfter > c.yearBefore)
    for (const s of c.skyEvents)
      if (s.year > c.yearBefore && s.year <= c.yearAfter)
        return { kind: 'sky', place: c.myCapital, event: s.id, sky: s.kind };
  return null;
}
