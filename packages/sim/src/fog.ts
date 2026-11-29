/**
 * Fog of war (ARCHITECTURE §9, owner decision for Phase 4). What a faction
 * sees is computed on demand from its settlements, armies, fleets and agents (spies
 * see farther; an infiltrated settlement is revealed). Terrain is always
 * known. Players also remember the last owner they saw of every settlement
 * (`state.intel`), which is all the memory the fog needs.
 */
import type { Balance } from './data/schemas.ts';
import type { World } from './economy/world.ts';
import type { GameState } from './state.ts';
import { sortedIds } from './util/sortedIds.ts';
import { sharesMap } from './diplomacy/relations.ts';

export interface FogRules {
  /** Sight radius in tiles: [settlement, army, agent, spy, fleet]. */
  sight: readonly number[];
}
export const DEFAULT_FOG_RULES: FogRules = { sight: [10, 8, 6, 12, 10] };

export function fogRulesFrom(balance: Balance): FogRules {
  const e = balance['fog.sightTiles'];
  if (!e || !Array.isArray(e.value)) throw new Error('balance.json is missing fog.sightTiles');
  return { sight: e.value };
}

/** One byte per tile: 1 = seen this turn. */
export function visibleTiles(world: World, state: GameState, faction: string): Uint8Array {
  const map = world.map;
  if (!map) return new Uint8Array(0);
  const vis = new Uint8Array(map.cols * map.rows);
  const [town = 10, army = 8, agentR = 6, spyR = 12, fleetR = 10] = world.fog.sight;
  const stamp = (tile: number, r: number) => {
    const c0 = tile % map.cols;
    const r0 = Math.floor(tile / map.cols);
    const rr = r * r;
    for (let dr = -r; dr <= r; dr++) {
      const row = r0 + dr;
      if (row < 0 || row >= map.rows) continue;
      for (let dc = -r; dc <= r; dc++) {
        if (dr * dr + dc * dc > rr) continue;
        vis[row * map.cols + ((((c0 + dc) % map.cols) + map.cols) % map.cols)] = 1;
      }
    }
  };
  // Shared map information (and alliances) let a faction see what its partners see (brief §5.10).
  const sees = (owner: string) => owner === faction || sharesMap(state, faction, owner);
  for (const id of sortedIds(state.settlements)) {
    const st = state.settlements[id]!;
    const tile = world.settlementTile[id];
    if (tile === undefined) continue;
    if (sees(st.owner)) stamp(tile, town);
    else if (st.infiltrated?.by === faction && st.infiltrated.untilTurn >= state.meta.turn)
      stamp(tile, 3);
  }
  for (const id of sortedIds(state.armies)) {
    const a = state.armies[id]!;
    if (sees(a.owner)) stamp(a.tile, army);
  }
  // Fleets lift the fog at sea too (owner request, Phase 8).
  const fleets = state.fleets ?? {};
  for (const id of sortedIds(fleets)) {
    const f = fleets[id]!;
    if (sees(f.owner)) stamp(f.tile, fleetR);
  }
  for (const id of sortedIds(state.agents)) {
    const a = state.agents[id]!;
    if (sees(a.owner)) stamp(a.tile, a.kind === 'spy' ? spyR : agentR);
  }
  return vis;
}

/** The owner a faction believes holds each settlement: the true owner when in sight, else the last one seen. */
export function knownOwners(
  world: World,
  state: GameState,
  faction: string,
  vis: Uint8Array = visibleTiles(world, state, faction),
): Record<string, string> {
  const memory = state.intel[faction] ?? {};
  const out: Record<string, string> = {};
  for (const id of sortedIds(state.settlements)) {
    const tile = world.settlementTile[id];
    const seen = tile !== undefined && vis[tile] === 1;
    out[id] = seen
      ? state.settlements[id]!.owner
      : (memory[id] ?? world.settlements[id]?.owner1000 ?? state.settlements[id]!.owner);
  }
  return out;
}

/** Records what every human player's faction can see now (called after commands and at the end of a turn). */
export function updateIntel(world: World, state: GameState): GameState {
  if (!world.map) return state;
  let intel = state.intel;
  for (const p of state.players) {
    const f = p.factionId;
    if (!f || !state.factions[f]) continue;
    const vis = visibleTiles(world, state, f);
    const before = intel[f] ?? {};
    let changed = false;
    const next: Record<string, string> = { ...before };
    for (const id of sortedIds(state.settlements)) {
      const tile = world.settlementTile[id];
      if (tile === undefined || vis[tile] !== 1) continue;
      const owner = state.settlements[id]!.owner;
      if (next[id] !== owner) {
        next[id] = owner;
        changed = true;
      }
    }
    if (changed || !intel[f]) intel = { ...intel, [f]: next };
  }
  return intel === state.intel ? state : { ...state, intel };
}

/** True when the faction can see the tile now. */
export function canSee(world: World, state: GameState, faction: string, tile: number): boolean {
  return visibleTiles(world, state, faction)[tile] === 1;
}
