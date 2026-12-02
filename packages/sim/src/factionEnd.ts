/**
 * Owner request (Phase 6a): a realm that holds no settlement at the end of a turn is destroyed.
 * Its armies, agents and fleets disband, its court and treaties end, and a human player who led it
 * becomes an observer. Religious authorities are exempt (an office, not a realm).
 * Fleets of any realm that no longer exists (also one whose dynasty ended this turn) disband here
 * too, with any army aboard.
 */
import type { World } from './economy/world.ts';
import type { GameEvent } from './events.ts';
import type { GameState } from './state.ts';
import { sortedIds, stableIds } from './util/sortedIds.ts';

export function destroyLandless(
  world: World,
  state: GameState,
): { state: GameState; events: GameEvent[] } {
  const held = new Set<string>();
  for (const sid of stableIds(state.settlements)) held.add(state.settlements[sid]!.owner);
  const gone = sortedIds(state.factions).filter(
    (f) => !held.has(f) && world.factions[f]?.tier !== 'religious_authority',
  );
  const dead = new Set(gone);
  const fleetGone = (owner: string) => dead.has(owner) || !state.factions[owner];
  const orphanFleets = sortedIds(state.fleets).some((id) => fleetGone(state.fleets[id]!.owner));
  if (!gone.length && !orphanFleets) return { state, events: [] };
  const fleets: GameState['fleets'] = {};
  for (const id of sortedIds(state.fleets))
    if (!fleetGone(state.fleets[id]!.owner)) fleets[id] = state.fleets[id]!;
  if (!gone.length) return { state: { ...state, fleets }, events: [] };
  const touches = (key: string) => key.split('|').some((f) => dead.has(f));
  const factions = { ...state.factions };
  const courts = { ...state.courts };
  const reputation = { ...state.reputation };
  const intel = { ...state.intel };
  for (const f of gone) {
    delete factions[f];
    delete courts[f];
    delete reputation[f];
    delete intel[f];
  }
  const armies: GameState['armies'] = {};
  for (const id of sortedIds(state.armies))
    if (!dead.has(state.armies[id]!.owner)) armies[id] = state.armies[id]!;
  const agents: GameState['agents'] = {};
  for (const id of sortedIds(state.agents))
    if (!dead.has(state.agents[id]!.owner)) agents[id] = state.agents[id]!;
  const settlements: GameState['settlements'] = {};
  for (const id of stableIds(state.settlements)) {
    const st = state.settlements[id]!;
    settlements[id] = st.siege && dead.has(st.siege.by) ? { ...st, siege: null } : st;
  }
  const relations: GameState['relations'] = {};
  for (const key of sortedIds(state.relations))
    if (!touches(key)) relations[key] = state.relations[key]!;
  const warInfo: GameState['warInfo'] = {};
  for (const key of sortedIds(state.warInfo)) if (!touches(key)) warInfo[key] = state.warInfo[key]!;
  return {
    state: {
      ...state,
      factions,
      courts,
      reputation,
      intel,
      armies,
      agents,
      fleets,
      settlements,
      relations,
      warInfo,
      wars: state.wars.filter((w) => !touches(w)),
      offers: state.offers.filter((o) => !dead.has(o.from) && !dead.has(o.to)),
      sanctionedWars: state.sanctionedWars.map((w) =>
        w.joiners.some((j) => dead.has(j))
          ? { ...w, joiners: w.joiners.filter((j) => !dead.has(j)) }
          : w,
      ),
      players: state.players.map((p) =>
        p.factionId && dead.has(p.factionId) ? { ...p, factionId: null } : p,
      ),
    },
    events: gone.map((f) => ({
      type: 'FactionDestroyed' as const,
      faction: f,
      reason: 'landless' as const,
    })),
  };
}
