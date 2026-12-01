/**
 * What a realm sees, remembered per game state (speed pass, December 2026). Every refresh of the
 * screen asks for it six times (the game view, armies, agents, fleets, the fog itself, the 3D
 * towns); it is a byte per map tile, stamped around every settlement, army, fleet and agent.
 */
import { visibleTiles, type GameState, type World } from '@anno/sim';

const cache = new WeakMap<GameState, Map<string, Uint8Array>>();

/** The tiles `faction` sees now (1 = in sight). Shared: do not change or transfer the result. */
export function seenBy(world: World, s: GameState, faction: string): Uint8Array {
  let byFaction = cache.get(s);
  if (!byFaction) cache.set(s, (byFaction = new Map()));
  let vis = byFaction.get(faction);
  if (!vis) byFaction.set(faction, (vis = visibleTiles(world, s, faction)));
  return vis;
}
