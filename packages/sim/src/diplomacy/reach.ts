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
import { deepLaneOpen } from '../military/oceans.ts';
import { knownRealms, type KnownLands } from '../knowledge.ts';
import { canSailDeep, type World } from '../economy/world.ts';
import type { GameState } from '../state.ts';
import { compareIds, stableIds } from '../util/sortedIds.ts';
import { derivedCache, verifyingCaches } from '../util/verify.ts';
import { pairKey } from './relations.ts';
import { settlementsOf } from '../indexes.ts';
import { religionOf } from '../religion/realmReligion.ts';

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

/** The realms one realm reaches, and what it knew of the world when that was worked out. */
interface Reach {
  known: KnownLands | undefined;
  realms: Set<string>;
}
// (Listed among the derived caches: an in-place edit of a settlements record drops its entry.)
const cache = derivedCache<object, Map<string, Reach>>('keep');

/** The other settlements within the farthest possible land reach of one settlement, nearest first. */
interface Near {
  ids: string[];
  km: number[];
}
const nearCache = new WeakMap<World, { capKm: number; by: Map<string, Near> }>();

/**
 * Speed pass (December 2026): settlements never move, so each one's neighbours by distance are
 * worked out once per world (on first use) up to the farthest reach any settlement can have: the
 * base reach plus every road and market level. A realm's reach then looks only at the settlements
 * near its own, not at all 1,500 for each of them.
 */
function nearOf(world: World, sid: string): { capKm: number; near: Near } {
  let w = nearCache.get(world);
  if (!w) {
    const r = world.diplomacy;
    const capKm =
      r.reachKm +
      (world.buildings['roads']?.levels.length ?? 0) * r.reachKmPerRoad +
      (world.buildings['markets']?.levels.length ?? 0) * r.reachKmPerMarket;
    nearCache.set(world, (w = { capKm, by: new Map() }));
  }
  let near = w.by.get(sid);
  if (!near) {
    const found: { id: string; km: number }[] = [];
    for (const other of stableIds(world.settlementTile)) {
      const km = distanceKm(world, sid, other);
      if (km <= w.capKm) found.push({ id: other, km });
    }
    found.sort((x, y) => x.km - y.km || compareIds(x.id, y.id));
    near = { ids: found.map((x) => x.id), km: found.map((x) => x.km) };
    w.by.set(sid, near);
  }
  return { capKm: w.capKm, near };
}

/** Realms that `faction`'s own settlements reach (one direction). */
function reachedBy(world: World, state: GameState, faction: string): Set<string> {
  const byState = cache.get(state.settlements) ?? new Map<string, Reach>();
  cache.set(state.settlements, byState);
  // Speed pass 5: with starting maps the answer also depends on what the realm knows of the world.
  // It used to be kept for as long as the register of towns, so realms heard of in a trade of maps
  // (or seen at the end of a turn) appeared only once something had happened to some town. (The
  // realm's technologies count as well. That is left as it was, so that games without starting maps
  // play out as before: the one that opens the oceans changes the realm's towns at the same time.)
  const known = state.knowledge?.[faction];
  const hit = byState.get(faction);
  if (hit && hit.known === known) return hit.realms;
  const out = computeReach(world, state, faction, true);
  if (verifyingCaches()) {
    const slow = computeReach(world, state, faction, false);
    if (slow.size !== out.size || [...slow].some((f) => !out.has(f)))
      throw new Error(`reach: the neighbour lists disagree with the full scan for ${faction}`);
  }
  byState.set(faction, { known, realms: out });
  return out;
}

function computeReach(world: World, state: GameState, faction: string, fast: boolean): Set<string> {
  const out = new Set<string>();
  const r = world.diplomacy;
  const deep = canSailDeep(world, faction, state);
  const ownerOf = (sid: string) => state.settlements[sid]?.owner;
  // Speed pass 3: the realm's own settlements from the lookup by owner (in id order), not a walk
  // over every settlement in the world.
  for (const sid of settlementsOf(state.settlements, faction)) {
    const st = state.settlements[sid]!;
    const km =
      r.reachKm +
      (st.buildings['roads'] ?? 0) * r.reachKmPerRoad +
      (st.buildings['markets'] ?? 0) * r.reachKmPerMarket;
    const { capKm, near } = nearOf(world, sid);
    if (fast && km <= capKm) {
      // Nearest first: stop at the first settlement beyond this one's reach.
      for (let i = 0; i < near.ids.length && near.km[i]! <= km; i++) {
        const o = ownerOf(near.ids[i]!);
        if (o && o !== faction) out.add(o);
      }
    } else
      for (const other of stableIds(state.settlements)) {
        const o = ownerOf(other);
        if (!o || o === faction || out.has(o)) continue;
        if (distanceKm(world, sid, other) <= km) out.add(o);
      }
    const harbour = st.buildings['ports'] ?? 0;
    if (harbour < 1) continue;
    const seaTiles = r.reachSeaTiles * (1 + harbour);
    for (const lane of world.seaLanes[sid] ?? []) {
      if (lane.tiles > seaTiles || (lane.deep && !deep)) continue;
      // Phase 17c-2 (J4): not across the open Atlantic or Pacific without their key.
      if (lane.deep && !deepLaneOpen(world, state, faction, sid, lane.to)) continue;
      const o = ownerOf(lane.to);
      if (o) out.add(o);
    }
  }
  out.delete(faction);
  out.delete('independent');
  // Phase 17c-3 (J3): no contact with a realm one has never heard of.
  const known = knownRealms(world, state, faction);
  if (known) for (const o of [...out]) if (!known.has(o)) out.delete(o);
  return out;
}

/** Are these two realms in contact (may they see and deal with each other)? */
export function inContact(world: World, state: GameState, a: string, b: string): boolean {
  if (a === b) return true;
  // Owner request (23 December 2026): the players of one game know each other wherever their
  // realms lie, so they can always deal (send coin, make treaties) with one another.
  if (state.players.some((p) => p.factionId === a) && state.players.some((p) => p.factionId === b))
    return true;
  const key = pairKey(a, b);
  if (state.wars.includes(key)) return true;
  const rel = state.relations[key];
  if (rel && (rel.stance !== 'neutral' || rel.marriages > 0)) return true;
  for (const auth of world.authorities)
    if (
      (auth.holder === a && religionOf(world, state, b) === auth.religion) ||
      (auth.holder === b && religionOf(world, state, a) === auth.religion)
    )
      return true;
  return reachedBy(world, state, a).has(b) || reachedBy(world, state, b).has(a);
}

/** Every realm `faction` is in contact with, sorted. */
export function contactsOf(world: World, state: GameState, faction: string): string[] {
  return stableIds(state.factions).filter(
    (f) => f !== faction && inContact(world, state, faction, f),
  );
}
