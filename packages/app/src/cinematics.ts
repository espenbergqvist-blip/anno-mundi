/**
 * Event cinematics (Phase 14b, owner decision 3a): after a turn, the camera may fly to one great
 * moment touching the player's realm, or to a world event, for 3–5 seconds. The player can skip
 * it (Escape or a click), and Settings can switch cinematics off. Display only.
 *
 * At most one per turn, the most important first: the player's capital taken, a capital the
 * player took, a new ruler of the player's realm, the player's town grown into a great city, a
 * world event with a place, then a comet or a new star in the sky. After it, the player's own
 * wonders that want an order or are finished (`pickWonders`).
 */
import type { GameEvent } from '@anno/sim';
import type { WonderNews } from '@anno/ui';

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

/** So many wonders at most are visited at the start of a turn; the turn report names the others. */
export const WONDER_STOPS = 3;
/** The same step is not shown again for so many turns, however often the coin for it comes and goes. */
export const WONDER_AGAIN = 10;

/** One step of one wonder of a realm, in the notes on what has been shown. */
export const stepKey = (realm: string, n: WonderNews): string =>
  `${realm}|${n.id}|${n.next?.action ?? ''}|${n.next?.stage ?? n.stage}`;
/** Smaller comes first: finished, a step done with the next to order, a step now possible, the rest. */
const wonderRank = (n: WonderNews) =>
  n.what === 'finished' ? 0 : n.what === 'ready' ? 2 : n.next?.ok ? 1 : 3;

/**
 * The wonders the camera visits at the start of a turn, in the order of the visit (owner, 29
 * December 2026: "make it easier to stay on top of the wonders and build them at a steady rate").
 * What was completed this turn is always shown; a step that has become possible, once; and when
 * there is nothing else to show, one wonder that was begun and lies waiting for an order. Finished
 * ones come last, for their own card follows. `told` holds the turn each step was last shown to a
 * realm, and is brought up to date.
 */
export function pickWonders(
  news: readonly WonderNews[],
  told: Map<string, number>,
  turn: number,
  realm = '',
): WonderNews[] {
  const lately = (n: WonderNews) => {
    const last = told.get(stepKey(realm, n));
    return last !== undefined && turn > last && turn - last < WONDER_AGAIN;
  };
  const byWeight = (a: WonderNews, b: WonderNews) =>
    wonderRank(a) - wonderRank(b) || b.stage - a.stage || (a.id < b.id ? -1 : 1);
  const fresh = news
    .filter((n) => n.what !== 'waiting' && (n.what !== 'ready' || !lately(n)))
    .sort(byWeight)
    .slice(0, WONDER_STOPS);
  const stops = fresh.length
    ? [...fresh.filter((n) => n.what !== 'finished'), ...fresh.filter((n) => n.what === 'finished')]
    : news
        .filter((n) => n.what === 'waiting' && !lately(n))
        .sort(byWeight)
        .slice(0, 1);
  for (const n of stops) if (n.next?.ok) told.set(stepKey(realm, n), turn);
  return stops;
}
