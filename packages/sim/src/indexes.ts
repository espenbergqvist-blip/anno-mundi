/**
 * Lookups worked out once per state record (speed pass, December 2026). The simulation asks "which
 * settlements does this realm hold?" and "what do this town's buildings add up to?" thousands of
 * times a turn; each used to walk all 1,500 settlements or sort a town's building list again.
 * These answers are remembered by the record object they were worked out from. State records are
 * replaced, never edited, so a remembered answer stays true; code that does edit a private copy in
 * place calls `forgetDerived` on it (util/verify.ts), and the test suite re-checks every answer.
 */
import type { SettlementState } from './economy/state.ts';
import type { World } from './economy/world.ts';
import type { ArmyState } from './military/state.ts';
import type { CharacterState } from './characters/state.ts';
import type { CommandBatch } from './commands.ts';
import { keysWith, replacedOne, stableIds } from './util/sortedIds.ts';
import {
  CARRY_BACK,
  changeOf,
  derivedCache,
  forgetDerived,
  remembered,
  sameList,
  sameMap,
  verifyingCaches,
} from './util/verify.ts';

type Settlements = Readonly<Record<string, SettlementState>>;
type Armies = Readonly<Record<string, ArmyState>>;
const NONE: readonly string[] = Object.freeze([]);

function sameIndex(
  a: ReadonlyMap<string | null, readonly string[]>,
  b: ReadonlyMap<string | null, readonly string[]>,
): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) {
    const w = b.get(k);
    if (!w || !sameList(v, w)) return false;
  }
  return true;
}

/**
 * Speed pass 2: the last lookup worked out for one kind of index, with what it was worked out from
 * (each entry's id and the one value the lookup depends on, such as its owner).
 */
interface Carried<V> {
  ids: readonly string[];
  keys: unknown[];
  value: V;
}

/**
 * `remembered`, for an index that depends on one value of each entry (`keyOf`). A record not seen
 * before often differs from the last one only in things the index ignores (an army moved but no
 * army changed hands): when it has the same ids and the same values, the last index is the answer.
 * In verify mode the index is worked out afresh as well and must be equal.
 */
function rememberedIndex<R extends object, E, V>(
  cache: WeakMap<object, V>,
  last: { c?: Carried<V> },
  record: R,
  entries: Readonly<Record<string, E>>,
  keyOf: (entry: E) => unknown,
  build: () => V,
  same: (a: V, b: V) => boolean,
  what: string,
  /** Speed pass 3: the index with one entry's value moved from `before` to `after`. */
  patch?: (index: V, id: string, before: unknown, after: unknown) => V,
): V {
  if (!kinds.has(cache)) kinds.set(cache, { keyOf: keyOf as (e: unknown) => unknown, patch });
  return remembered(
    cache,
    record,
    () => {
      // Speed pass 3: a copy with one entry replaced (`replacedOne`; or a few, `replacedSome`) of a
      // record whose index is known: look at those entries only.
      const carried = carriedOver(cache, entries, keyOf, patch, CARRY_BACK);
      if (carried !== undefined) {
        if (verifyingCaches() && !same(carried, build()))
          throw new Error(
            `${what}: an index carried over a replaced entry differs from a fresh one`,
          );
        return carried;
      }
      const ids = stableIds(entries);
      const prev = last.c;
      if (prev && (prev.ids === ids || sameList(prev.ids, ids))) {
        let ok = true;
        for (let i = 0; i < ids.length; i++)
          if (keyOf(entries[ids[i]!]!) !== prev.keys[i]) {
            ok = false;
            break;
          }
        if (ok) {
          if (verifyingCaches() && !same(prev.value, build()))
            throw new Error(`${what}: a carried index differs from a fresh one`);
          return prev.value;
        }
      }
      const value = build();
      const keys = new Array<unknown>(ids.length);
      for (let i = 0; i < ids.length; i++) keys[i] = keyOf(entries[ids[i]!]!);
      last.c = { ids, keys, value };
      return value;
    },
    same,
    what,
  );
}

/** Each id-list index's key function and patch, by its cache (filled on first use). */
const kinds = new Map<
  WeakMap<object, unknown>,
  {
    keyOf: (e: unknown) => unknown;
    patch: ((index: never, id: string, before: unknown, after: unknown) => unknown) | undefined;
  }
>();

/**
 * Speed pass 3: `forgetDerived` for a record in which one entry, `id`, was just replaced in place
 * (a command batch's own copy). The lookups that do not depend on what changed are kept, and those
 * that can be patched are; everything else worked out from the record is dropped as before.
 */
export function replacedInPlace(record: object, id: string, before: unknown): void {
  const after = (record as Record<string, unknown>)[id];
  const keep = new Set<object>();
  for (const [cache, kind] of kinds) {
    const index = cache.get(record);
    if (index === undefined) continue;
    const kb = kind.keyOf(before);
    const ka = kind.keyOf(after);
    if (kb === ka) keep.add(cache);
    else if (kind.patch) {
      cache.set(record, kind.patch(index as never, id, kb, ka));
      keep.add(cache);
    }
  }
  forgetDerived(record, keep);
}

/**
 * `record` with its (existing) entry `id` replaced by `value` (speed pass 5): a copy that says what
 * changed in it, which from then on belongs to the caller's batch; or, when `record` already is the
 * batch's own, `record` itself, written into. A batch is only handed in by a caller that alone
 * holds the states in between (see `CommandBatch` in commands.ts), so nobody else can be looking.
 */
export function withEntry<T>(
  record: Readonly<Record<string, T>>,
  id: string,
  value: NoInfer<T>,
  batch?: CommandBatch,
): Record<string, T> {
  if (batch?.own.has(record)) {
    const before = record[id];
    (record as Record<string, T>)[id] = value;
    replacedInPlace(record, id, before);
    return record;
  }
  const copy = replacedOne({ ...record, [id]: value }, record, id);
  batch?.own.add(copy);
  return copy;
}

/**
 * The index of `entries` from the index of the record it was copied from with a few entries replaced
 * (following up to `depth` such copies back to one whose index is remembered), or undefined.
 */
function carriedOver<E, V>(
  cache: WeakMap<object, V>,
  entries: Readonly<Record<string, E>>,
  keyOf: (entry: E) => unknown,
  patch: ((index: V, id: string, before: unknown, after: unknown) => V) | undefined,
  depth: number,
): V | undefined {
  const change = changeOf(entries);
  if (!change) return undefined;
  const from = change.from as Readonly<Record<string, E>>;
  let prev = cache.get(from);
  if (prev === undefined) {
    if (depth <= 0) return undefined;
    prev = carriedOver(cache, from, keyOf, patch, depth - 1);
    if (prev === undefined) return undefined;
    cache.set(from, prev);
  }
  let index: V = prev;
  for (const id of change.ids) {
    const before = keyOf(from[id]!);
    const after = keyOf(entries[id]!);
    if (before === after) continue;
    if (!patch) return undefined;
    index = patch(index, id, before, after);
  }
  return index;
}

/** An id-list index with one id moved from the list under `before` to the list under `after`. */
function moveId<K>(
  index: ReadonlyMap<K, readonly string[]>,
  id: string,
  before: unknown,
  after: unknown,
): Map<K, readonly string[]> {
  const out = new Map(index);
  const from = index.get(before as K) ?? NONE;
  const rest = from.filter((x) => x !== id);
  if (rest.length) out.set(before as K, Object.freeze(rest));
  else out.delete(before as K);
  const to = index.get(after as K);
  if (!to) out.set(after as K, Object.freeze([id]));
  else {
    let i = 0;
    while (i < to.length && to[i]! < id) i++;
    out.set(after as K, Object.freeze([...to.slice(0, i), id, ...to.slice(i)]));
  }
  return out;
}

const ownerOf = (e: { owner: string }) => e.owner;

function byOwner(
  record: Readonly<Record<string, { owner: string }>>,
): Map<string, readonly string[]> {
  const out = new Map<string, string[]>();
  for (const id of stableIds(record)) {
    const owner = record[id]!.owner;
    const list = out.get(owner);
    if (list) list.push(id);
    else out.set(owner, [id]);
  }
  for (const list of out.values()) Object.freeze(list);
  return out;
}

const settlementOwners = derivedCache<object, Map<string, readonly string[]>>();
const settlementOwnersLast: { c?: Carried<Map<string, readonly string[]>> } = {};

/** The settlements a realm holds, in id order (shared and frozen: do not change it). */
export function settlementsOf(settlements: Settlements, faction: string): readonly string[] {
  return settlementsByOwner(settlements).get(faction) ?? NONE;
}

const armyOwners = derivedCache<object, Map<string, readonly string[]>>();
const armyOwnersLast: { c?: Carried<Map<string, readonly string[]>> } = {};

/** A realm's armies, in id order (shared and frozen). Only for an armies record that is complete. */
export function armiesOf(armies: Armies, faction: string): readonly string[] {
  return armiesByOwner(armies).get(faction) ?? NONE;
}

/** Every realm's armies (see `armiesOf`), by owner. */
export function armiesByOwner(armies: Armies): ReadonlyMap<string, readonly string[]> {
  return rememberedIndex(
    armyOwners,
    armyOwnersLast,
    armies,
    armies,
    ownerOf,
    () => byOwner(armies),
    sameIndex,
    'armies by owner',
    moveId,
  );
}

/** Every realm's settlements (see `settlementsOf`), by owner. */
export function settlementsByOwner(
  settlements: Settlements,
): ReadonlyMap<string, readonly string[]> {
  return rememberedIndex(
    settlementOwners,
    settlementOwnersLast,
    settlements,
    settlements,
    ownerOf,
    () => byOwner(settlements),
    sameIndex,
    'settlements by owner',
    moveId,
  );
}

const armyTileIndex = derivedCache<object, Map<number, readonly string[]>>();
const armyTileLast: { c?: Carried<Map<number, readonly string[]>> } = {};

/**
 * The armies standing on each tile, in id order (shared and frozen). Only for an armies record
 * that is complete (a state the caller was handed), never one still being edited.
 */
export function armiesByTile(armies: Armies): ReadonlyMap<number, readonly string[]> {
  return rememberedIndex(
    armyTileIndex,
    armyTileLast,
    armies,
    armies,
    (a) => a.tile,
    () => {
      const out = new Map<number, string[]>();
      for (const id of stableIds(armies)) {
        const tile = armies[id]!.tile;
        const list = out.get(tile);
        if (list) list.push(id);
        else out.set(tile, [id]);
      }
      for (const list of out.values()) Object.freeze(list);
      return out as Map<number, readonly string[]>;
    },
    (a, b) => a.size === b.size && [...a].every(([k, v]) => !!b.get(k) && sameList(v, b.get(k)!)),
    'armies by tile',
    moveId,
  );
}

const characterFactions = derivedCache<object, Map<string, readonly string[]>>();
const characterFactionsLast: { c?: Carried<Map<string, readonly string[]>> } = {};

/** The characters (living and dead) who serve a realm, in id order (shared and frozen). */
export function charactersOf(
  characters: Readonly<Record<string, { faction: string }>>,
  faction: string,
): readonly string[] {
  return (
    rememberedIndex(
      characterFactions,
      characterFactionsLast,
      characters,
      characters,
      (c) => c.faction,
      () => {
        const out = new Map<string, string[]>();
        for (const id of stableIds(characters)) {
          const f = characters[id]!.faction;
          const list = out.get(f);
          if (list) list.push(id);
          else out.set(f, [id]);
        }
        for (const list of out.values()) Object.freeze(list);
        return out as Map<string, readonly string[]>;
      },
      sameIndex,
      'characters by faction',
      moveId,
    ).get(faction) ?? NONE
  );
}

/**
 * The register of people with a few of them replaced or added (speed pass 4). The dead stay in the
 * register, so in a long campaign it holds many thousands; a battle, a marriage or a story changes
 * one or two. The copy keeps what is known of the register: its sorted ids and who serves whom.
 */
export function withPeople(
  characters: Readonly<Record<string, CharacterState>>,
  changed: Readonly<Record<string, CharacterState>>,
): Record<string, CharacterState> {
  const copy = { ...characters, ...changed };
  const ids = stableIds(changed);
  keysWith(copy, characters, ids);
  let index = characterFactions.get(characters);
  if (index) {
    for (const id of ids) {
      const before = characters[id]?.faction;
      const after = changed[id]!.faction;
      if (before !== after) index = moveId(index, id, before, after);
    }
    characterFactions.set(copy, index);
  }
  return copy;
}

const agentOwners = derivedCache<object, Map<string, readonly string[]>>();
const agentOwnersLast: { c?: Carried<Map<string, readonly string[]>> } = {};

/** A realm's agents, in id order (shared and frozen). */
export function agentsOf(
  agents: Readonly<Record<string, { owner: string }>>,
  owner: string,
): readonly string[] {
  return (
    rememberedIndex(
      agentOwners,
      agentOwnersLast,
      agents,
      agents,
      ownerOf,
      () => byOwner(agents),
      sameIndex,
      'agents by owner',
      moveId,
    ).get(owner) ?? NONE
  );
}

const merchantTileSets = derivedCache<object, Map<number, number>>();
const merchantTilesLast: { c?: Carried<Map<number, number>> } = {};

/**
 * The tiles a merchant (of any realm) stands on, with how many. (Speed pass 4: counted, so that
 * one merchant's step changes two entries instead of going through every agent again.)
 */
export function merchantTiles(
  agents: Readonly<Record<string, { kind: string; tile: number }>>,
): ReadonlyMap<number, number> {
  return rememberedIndex(
    merchantTileSets,
    merchantTilesLast,
    agents,
    agents,
    (a) => (a.kind === 'merchant' ? a.tile : -1),
    () => {
      const out = new Map<number, number>();
      for (const id of stableIds(agents)) {
        const a = agents[id]!;
        if (a.kind === 'merchant') out.set(a.tile, (out.get(a.tile) ?? 0) + 1);
      }
      return out;
    },
    sameMap,
    'merchant tiles',
    (index, _id, before, after) => {
      const out = new Map(index);
      const left = (out.get(before as number) ?? 0) - 1;
      if (left > 0) out.set(before as number, left);
      else out.delete(before as number);
      if (after !== -1) out.set(after as number, (out.get(after as number) ?? 0) + 1);
      return out;
    },
  );
}

export type Post = { kind: 'general'; armyId: string } | { kind: 'governor'; settlementId: string };
const armyGenerals = derivedCache<object, Map<string | null, readonly string[]>>();
const armyGeneralsLast: { c?: Carried<Map<string | null, readonly string[]>> } = {};
const townGovernors = derivedCache<object, Map<string | null, readonly string[]>>();
const townGovernorsLast: { c?: Carried<Map<string | null, readonly string[]>> } = {};

function idsBy<E>(
  record: Readonly<Record<string, E>>,
  keyOf: (e: E) => string | null,
): Map<string | null, readonly string[]> {
  const out = new Map<string | null, string[]>();
  for (const id of stableIds(record)) {
    const key = keyOf(record[id]!);
    const list = out.get(key);
    if (list) list.push(id);
    else out.set(key, [id]);
  }
  for (const list of out.values()) Object.freeze(list);
  return out;
}
const generalOf = (a: ArmyState) => a.general ?? null;
const governorOf = (s: SettlementState) => s.governor ?? null;

/**
 * Where each character serves: the first army (in id order) they lead, else the first settlement
 * they govern. (Speed pass 4: who leads and who governs are remembered apart, so that an army's
 * new general does not make the game ask all 1,516 towns again who governs them.)
 */
export function postsOf(
  armies: Armies,
  settlements: Settlements,
): { get(id: string): Post | undefined } {
  const led = rememberedIndex(
    armyGenerals,
    armyGeneralsLast,
    armies,
    armies,
    generalOf,
    () => idsBy(armies, generalOf),
    sameIndex,
    'armies by general',
    moveId,
  );
  const governed = rememberedIndex(
    townGovernors,
    townGovernorsLast,
    settlements,
    settlements,
    governorOf,
    () => idsBy(settlements, governorOf),
    sameIndex,
    'settlements by governor',
    moveId,
  );
  return {
    get(id) {
      const armyId = led.get(id)?.[0];
      if (armyId !== undefined) return { kind: 'general', armyId };
      const settlementId = governed.get(id)?.[0];
      return settlementId === undefined ? undefined : { kind: 'governor', settlementId };
    },
  };
}

const effectTotals = derivedCache<object, WeakMap<World, Map<string, number>>>();

/**
 * Every effect of a settlement's buildings, summed by kind (each chain counts its current level
 * only). Remembered by the settlement's `buildings` record, per world.
 */
export function buildingEffects(
  world: World,
  buildings: SettlementState['buildings'],
): ReadonlyMap<string, number> {
  let byWorld = effectTotals.get(buildings);
  if (!byWorld) effectTotals.set(buildings, (byWorld = new WeakMap()));
  return remembered(
    byWorld,
    world,
    () => {
      const totals = new Map<string, number>();
      for (const chainId of stableIds(buildings)) {
        const lv = world.buildings[chainId]?.levels[buildings[chainId]! - 1];
        if (!lv) continue;
        for (const e of lv.effects) totals.set(e.kind, (totals.get(e.kind) ?? 0) + e.value);
      }
      return totals;
    },
    (a, b) => a.size === b.size && [...a].every(([k, v]) => b.get(k) === v),
    'building effects',
  );
}

/** A place of worship: the faith it serves, its level, and its listed order (basis points). */
export interface Worship {
  faith: string;
  level: number;
  value: number;
}
const worshipLists = derivedCache<object, WeakMap<World, readonly Worship[]>>();

/**
 * The places of worship among a town's buildings, in id order (shared and frozen). Speed pass 5:
 * remembered like `buildingEffects`; the order of every town is added up twice a turn, and sorted
 * the town's buildings anew each time only to find these.
 */
export function worshipIn(
  world: World,
  buildings: SettlementState['buildings'],
): readonly Worship[] {
  let byWorld = worshipLists.get(buildings);
  if (!byWorld) worshipLists.set(buildings, (byWorld = new WeakMap()));
  return remembered(
    byWorld,
    world,
    () => {
      const out: Worship[] = [];
      for (const chain of stableIds(buildings)) {
        const b = world.buildings[chain];
        if (b?.category !== 'religion' || !b.requiresReligion) continue;
        const level = buildings[chain]!;
        let value = 0;
        for (const e of b.levels[level - 1]?.effects ?? [])
          if (e.kind === 'orderBp') value += e.value;
        out.push(Object.freeze({ faith: b.requiresReligion, level, value }));
      }
      return Object.freeze(out);
    },
    (a, b) =>
      a.length === b.length &&
      a.every((x, i) => {
        const y = b[i]!;
        return x.faith === y.faith && x.level === y.level && x.value === y.value;
      }),
    'places of worship',
  );
}
