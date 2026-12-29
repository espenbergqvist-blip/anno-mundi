/**
 * Speed pass 4: whom the player's realm knows, for the screen. The rules remember how far a realm
 * reaches by the register of towns, so every order in a town (a new register) made the game ask
 * again for every realm in the world, though a tax rate or a queued building changes nobody's
 * reach. Here the last list is kept until something it depends on changes: who owns the towns,
 * what is built there, inventions, faiths, wars, treaties, players, or what is known of the world.
 * Only for the screen: the rules' own memory is part of how a game plays out (ARCHITECTURE §28).
 */
import { contactsOf, stableIds, verifyingCaches, type GameState, type World } from '@anno/sim';

let last: { world: World; state: GameState; me: string; contacts: string[] } | null = null;

/** Every realm `me` is in contact with, sorted (exactly `contactsOf`). */
export function shownContacts(world: World, state: GameState, me: string): string[] {
  if (last && last.world === world && last.me === me && sameReach(last.state, state)) {
    if (verifyingCaches() && contactsOf(world, state, me).join() !== last.contacts.join())
      throw new Error('shownContacts: the list kept differs from a fresh one');
    // (The older state is let go; the newer one takes its place.)
    last.state = state;
  } else last = { world, state, me, contacts: contactsOf(world, state, me) };
  return last.contacts;
}

/** Can no realm's contacts differ between these two states? */
export function sameReach(a: GameState, b: GameState): boolean {
  if (a === b) return true;
  if (
    a.wars !== b.wars ||
    a.relations !== b.relations ||
    a.players !== b.players ||
    a.knowledge !== b.knowledge
  )
    return false;
  if (a.factions !== b.factions) {
    const ids = stableIds(b.factions);
    if (stableIds(a.factions).length !== ids.length) return false;
    for (const id of ids) {
      const f = a.factions[id];
      const g = b.factions[id]!;
      if (f !== g && (!f || f.techs !== g.techs || f.religion !== g.religion)) return false;
    }
  }
  if (a.settlements !== b.settlements)
    for (const id of stableIds(b.settlements)) {
      const s = a.settlements[id];
      const t = b.settlements[id]!;
      if (s !== t && (!s || s.owner !== t.owner || s.buildings !== t.buildings)) return false;
    }
  return true;
}
