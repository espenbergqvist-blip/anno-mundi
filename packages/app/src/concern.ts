/**
 * Speed pass 5 (December 2026): whether another player's order concerns the player here.
 *
 * Online, the page is drawn once for all the orders that other players gave in the last quarter of
 * a second. What touches the player's own realm is shown at once all the same: an offer to them or
 * an answer, war and peace, their towns, armies, fleets, agents and people, and whatever asks them
 * for a decision. An order leaves everything it does not touch as the very same object, so the
 * comparison costs next to nothing.
 */
import type { GameState } from '@anno/sim';

/** Whether an entry that was or is `mine` has changed, come or gone. */
function touched<T>(
  a: Readonly<Record<string, T>>,
  b: Readonly<Record<string, T>>,
  mine: (x: T, id: string) => boolean,
): boolean {
  if (a === b) return false;
  for (const id of Object.keys(b)) {
    const was = a[id];
    const now = b[id]!;
    if (was !== now && (mine(now, id) || (was !== undefined && mine(was, id)))) return true;
  }
  return Object.keys(a).some((id) => !(id in b) && mine(a[id]!, id));
}

/** The same for a list. */
function relisted<T>(a: readonly T[], b: readonly T[], mine: (x: T) => boolean): boolean {
  if (a === b) return false;
  const was = a.filter(mine);
  const now = b.filter(mine);
  return was.length !== now.length || was.some((x, i) => x !== now[i]);
}

export function concerns(before: GameState, after: GameState, me: string | null): boolean {
  if (me === null || before === after) return false;
  const ours = (x: { owner: string }) => x.owner === me;
  const withUs = (pair: string) => pair.startsWith(`${me}|`) || pair.endsWith(`|${me}`);
  const f = before.faith;
  const g = after.faith;
  return (
    relisted(before.offers, after.offers, (o) => o.to === me || o.from === me) ||
    relisted(before.wars, after.wars, withUs) ||
    touched(before.relations, after.relations, (_, pair) => withUs(pair)) ||
    touched(before.settlements, after.settlements, ours) ||
    touched(before.armies, after.armies, ours) ||
    touched(before.fleets, after.fleets, ours) ||
    touched(before.agents, after.agents, ours) ||
    touched(before.characters, after.characters, (c) => c.faction === me) ||
    before.factions[me] !== after.factions[me] ||
    before.courts[me] !== after.courts[me] ||
    // The cards that ask the player something: realm events, calls to a holy war, crises, faith.
    relisted(before.story?.pending ?? [], after.story?.pending ?? [], (p) => p.faction === me) ||
    before.sanctionedWars !== after.sanctionedWars ||
    touched(
      before.crises ?? {},
      after.crises ?? {},
      (_, id) =>
        before.crises?.[id]?.stage !== after.crises?.[id]?.stage ||
        before.crises?.[id]?.prepared[me] !== after.crises?.[id]?.prepared[me],
    ) ||
    (f !== g &&
      (f.realms[me] !== g.realms[me] ||
        f.leaders !== g.leaders ||
        f.figures !== g.figures ||
        f.movements !== g.movements ||
        f.rivals !== g.rivals)) ||
    before.meta.outcome !== after.meta.outcome
  );
}
