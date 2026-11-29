/**
 * Diplomatic reach (owner request, Phase 6b): realms deal only with realms they are in contact
 * with. Contact comes from geography and development:
 * - by land, a settlement reaches settlements within `reachKm` (straight line), plus
 *   `reachKmPerRoad` per road level and `reachKmPerMarket` per market level;
 * - by sea, a harbour reaches ports along sea lanes up to `reachSeaTiles` × (1 + harbour level)
 *   tiles long; lanes across open ocean count only for deep-water cultures (brief §5.8);
 * - realms at war, with a treaty or a marriage, or sharing a faith with a religious authority,
 *   stay in contact.
 * Contact is mutual: either side's reach is enough.
 */
import { canSailDeep, type World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { sortedIds } from '../util/sortedIds.ts';
import { pairKey } from './relations.ts';

/**
 * Integer distance in km between two settlements: octile distance in tiles, east–west scaled by
 * the map's row width (no trigonometry in the simulation), 1 tile of latitude = 27.8 km.
 */
export function distanceKm(world: World, a: string, b: string): number {
  const map = world.map;
  const ta = world.settlementTile[a];
  const tb = world.settlementTile[b];
  if (!map || ta === undefined || tb === undefined) return Number.MAX_SAFE_INTEGER;
  const ra = Math.floor(ta / map.cols);
  const rb = Math.floor(tb / map.cols);
  const dcRaw = Math.abs((ta % map.cols) - (tb % map.cols));
  const dc = Math.min(dcRaw, map.cols - dcRaw);
  const width = map.rowWidthPct[Math.trunc((ra + rb) / 2)] ?? 100;
  const dx = Math.trunc((dc * width) / 100);
  const dy = Math.abs(ra - rb);
  const tiles = Math.max(dx, dy) + Math.trunc((Math.min(dx, dy) * 41) / 100);
  return Math.trunc((tiles * 278) / 10);
}

const cache = new WeakMap<object, Map<string, Set<string>>>();

/** Realms that `faction`'s own settlements reach (one direction). */
function reachedBy(world: World, state: GameState, faction: string): Set<string> {
  const byState = cache.get(state.settlements) ?? new Map<string, Set<string>>();
  cache.set(state.settlements, byState);
  const hit = byState.get(faction);
  if (hit) return hit;
  const out = new Set<string>();
  const r = world.diplomacy;
  const deep = canSailDeep(world, faction, state);
  const ownerOf = (sid: string) => state.settlements[sid]?.owner;
  for (const sid of sortedIds(state.settlements)) {
    const st = state.settlements[sid]!;
    if (st.owner !== faction) continue;
    const km =
      r.reachKm +
      (st.buildings['roads'] ?? 0) * r.reachKmPerRoad +
      (st.buildings['markets'] ?? 0) * r.reachKmPerMarket;
    for (const other of sortedIds(state.settlements)) {
      const o = ownerOf(other);
      if (!o || o === faction || out.has(o)) continue;
      if (distanceKm(world, sid, other) <= km) out.add(o);
    }
    const harbour = st.buildings['ports'] ?? 0;
    if (harbour < 1) continue;
    const seaTiles = r.reachSeaTiles * (1 + harbour);
    for (const lane of world.seaLanes[sid] ?? []) {
      if (lane.tiles > seaTiles || (lane.deep && !deep)) continue;
      const o = ownerOf(lane.to);
      if (o) out.add(o);
    }
  }
  out.delete(faction);
  out.delete('independent');
  byState.set(faction, out);
  return out;
}

/** Are these two realms in contact (may they see and deal with each other)? */
export function inContact(world: World, state: GameState, a: string, b: string): boolean {
  if (a === b) return true;
  const key = pairKey(a, b);
  if (state.wars.includes(key)) return true;
  const rel = state.relations[key];
  if (rel && (rel.stance !== 'neutral' || rel.marriages > 0)) return true;
  for (const auth of world.authorities)
    if (
      (auth.holder === a && world.factions[b]?.religion === auth.religion) ||
      (auth.holder === b && world.factions[a]?.religion === auth.religion)
    )
      return true;
  return reachedBy(world, state, a).has(b) || reachedBy(world, state, b).has(a);
}

/** Every realm `faction` is in contact with, sorted. */
export function contactsOf(world: World, state: GameState, faction: string): string[] {
  return sortedIds(state.factions).filter(
    (f) => f !== faction && inContact(world, state, faction, f),
  );
}
