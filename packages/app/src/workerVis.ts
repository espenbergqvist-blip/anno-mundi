/**
 * What a realm sees, remembered per game state (speed pass, December 2026). Every refresh of the
 * screen asks for it six times (the game view, armies, agents, fleets, the fog itself, the 3D
 * towns); it is a byte per map tile, stamped around every settlement, army, fleet and agent.
 */
import {
  knownTiles,
  knowsSettlement,
  visibleTiles,
  type GameState,
  type World,
} from '@anno/sim';

const cache = new WeakMap<GameState, Map<string, Uint8Array>>();

/** The tiles `faction` sees now (1 = in sight). Shared: do not change or transfer the result. */
export function seenBy(world: World, s: GameState, faction: string): Uint8Array {
  let byFaction = cache.get(s);
  if (!byFaction) cache.set(s, (byFaction = new Map()));
  let vis = byFaction.get(faction);
  if (!vis) byFaction.set(faction, (vis = visibleTiles(world, s, faction)));
  return vis;
}

const knownCache = new WeakMap<object, Uint8Array | null>();
/**
 * Phase 17c-3 (J3): what the player's realm knows of the map, per tile: 1 seen now, 0 known but out
 * of sight, 2 never known (hidden completely). Without starting maps nothing is unknown.
 */
export function mapKnowledge(world: World, s: GameState, faction: string): Uint8Array {
  const seen = seenBy(world, s, faction);
  const k = s.knowledge?.[faction];
  let known: Uint8Array | null = null;
  if (k) {
    if (!knownCache.has(k)) knownCache.set(k, knownTiles(world, s, faction));
    known = knownCache.get(k) ?? null;
  }
  const out = new Uint8Array(seen.length);
  for (let i = 0; i < out.length; i++) out[i] = seen[i] ? 1 : known && !known[i] ? 2 : 0;
  return out;
}

/** Phase 17c-3: does the player's realm know this town (known land, or in sight now)? */
export function knowsTown(world: World, s: GameState, faction: string, sid: string): boolean {
  const t = world.settlementTile[sid];
  if (t === undefined || !s.knowledge?.[faction]) return true;
  return seenBy(world, s, faction)[t] === 1 || knowsSettlement(world, s, faction, sid);
}
