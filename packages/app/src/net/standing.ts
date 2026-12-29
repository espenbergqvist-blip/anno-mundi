/**
 * Speed pass 5 (December 2026): where a laptop stands in an online game, so that a player whose
 * line dropped is sent only the orders they missed, and the whole game only if theirs differs.
 *
 * A game is told completely by the state its turn began with and the orders given since, in their
 * order: the rules are deterministic. So a laptop names the turn, the fingerprint of its beginning
 * (worked out anyway after every turn), how many orders it has, and a fingerprint of those. That
 * is as exact as a fingerprint of the whole game in the middle of a turn, and costs next to nothing.
 */
import { canonicalJson, fnv1a64, type Command } from '@anno/sim';

export interface Standing {
  turn: number;
  /** The fingerprint of the game as the turn began. */
  start: string;
  /** How many orders of this turn the laptop has, and the fingerprint of those. */
  orders: number;
  given: string;
}

/** A laptop without a game, or with one that no longer fits. */
export const NOWHERE: Standing = { turn: -1, start: '', orders: 0, given: '' };

/** The fingerprint of a list of orders. */
export const ordersPrint = (orders: readonly Command[]): string => fnv1a64(canonicalJson(orders));

/**
 * The orders that a laptop standing at `at` has not got yet, out of `orders`, all those of `turn`,
 * which began as `start`; null if it has another game and must be sent the whole one.
 */
export function missingOrders(
  at: Standing,
  here: { turn: number; start: string; orders: readonly Command[] },
): Command[] | null {
  if (at.turn !== here.turn || at.start !== here.start || at.orders > here.orders.length)
    return null;
  if (at.given !== ordersPrint(here.orders.slice(0, at.orders))) return null;
  return here.orders.slice(at.orders);
}
