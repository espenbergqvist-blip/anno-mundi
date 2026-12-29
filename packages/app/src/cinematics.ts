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
/** Wonders whose works nobody has begun are shown now and then: one in so many turns at most… */
export const WONDER_NEW_GAP = 5;
/** …and the same one not again for so many. */
export const WONDER_NEW_AGAIN = 40;

/** One step of one wonder of a realm, in the notes on what has been shown. */
const stepKey = (realm: string, n: WonderNews): string =>
  `${realm}|${n.id}|${n.next?.action ?? ''}|${n.next?.stage ?? n.stage}`;
/** The last visit to a wonder that nobody has begun, in the same notes. */
const newKey = (realm: string): string => `${realm}|new`;
/** Smaller comes first: finished, a step done with the next to order, a step now possible, the rest. */
const wonderRank = (n: WonderNews) =>
  n.what === 'finished' ? 0 : n.what === 'ready' ? 2 : n.next?.ok ? 1 : 3;

/**
 * The wonders the camera visits at the start of a turn, in the order of the visit (owner, 29
 * December 2026: "make it easier to stay on top of the wonders and build them at a steady rate").
 * What was completed this turn is always shown, and a step that has become possible, once. When
 * there is nothing else to show, one wonder that waits for an order: one that was begun, or now and
 * then one that nobody has begun. Finished ones come last, for their own card follows. `told` holds
 * the turn each step was last shown to a realm (see `noteShown`).
 */
export function pickWonders(
  news: readonly WonderNews[],
  told: ReadonlyMap<string, number>,
  turn: number,
  realm = '',
): WonderNews[] {
  // (Shown in a later turn than this one: an earlier turn of the game was loaded again.)
  const since = (key: string) => {
    const last = told.get(key);
    return last === undefined || last > turn ? Infinity : turn - last;
  };
  const sinceShown = (n: WonderNews) => since(stepKey(realm, n));
  const byWeight = (a: WonderNews, b: WonderNews) =>
    wonderRank(a) - wonderRank(b) || b.stage - a.stage || (a.id < b.id ? -1 : 1);
  const fresh = news
    .filter((n) => n.what !== 'waiting' && (n.what !== 'ready' || sinceShown(n) >= WONDER_AGAIN))
    .sort(byWeight)
    .slice(0, WONDER_STOPS);
  if (fresh.length)
    return [
      ...fresh.filter((n) => n.what !== 'finished'),
      ...fresh.filter((n) => n.what === 'finished'),
    ];
  const waiting = news.filter((n) => n.what === 'waiting');
  const begun = waiting.filter((n) => n.begun && sinceShown(n) >= WONDER_AGAIN).sort(byWeight);
  if (begun[0]) return [begun[0]];
  if (since(newKey(realm)) < WONDER_NEW_GAP) return [];
  // (Not always from the first: the notes are lost with the page, and it would come every time.)
  const rest = waiting.filter((n) => !n.begun && sinceShown(n) >= WONDER_NEW_AGAIN);
  const one = rest[turn % rest.length];
  return one ? [one] : [];
}

/** A visit made only for an order is worth it as long as there is the coin for it. */
export const worthVisit = (n: WonderNews, coin: number): boolean =>
  (n.what !== 'ready' && n.what !== 'waiting') || (!!n.next && coin >= n.next.cost);

/** Notes a visit as the camera sets out: one that is dropped before may be shown another time. */
export function noteShown(
  told: Map<string, number>,
  turn: number,
  realm: string,
  n: WonderNews,
): void {
  if (n.next?.ok) told.set(stepKey(realm, n), turn);
  if (n.what === 'waiting' && !n.begun) told.set(newKey(realm), turn);
}
