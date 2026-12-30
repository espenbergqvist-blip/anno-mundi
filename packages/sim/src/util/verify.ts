/**
 * Speed pass (December 2026): a switch for the checks that guard the simulation's remembered
 * answers (sorted keys, tables worked out once per world or per state record). The fast paths
 * assume their source is never changed in place after it was first read; with the switch on (the
 * test suite turns it on) every remembered answer is worked out again and compared, and a
 * difference throws. Off in the game, where the checks would cost the time the fast paths save.
 */
let on = false;

export function setVerifyCaches(value: boolean): void {
  on = value;
}

export function verifyingCaches(): boolean {
  return on;
}

/**
 * Remembers `build()` per `key` object. In verify mode a remembered value is rebuilt and compared
 * with `same`; a difference means the key (or what it was built from) was changed in place.
 */
export function remembered<K extends object, V>(
  cache: WeakMap<K, V>,
  key: K,
  build: () => V,
  same: (a: V, b: V) => boolean,
  what: string,
): V {
  const hit = cache.get(key);
  if (hit !== undefined) {
    if (on && !same(hit, build()))
      throw new Error(`${what}: its source was changed in place after it was first read`);
    return hit;
  }
  const value = build();
  cache.set(key, value);
  return value;
}

const derived: WeakMap<object, unknown>[] = [];
const indexes: WeakMap<object, unknown>[] = [];

/**
 * A cache of values worked out from a state record's contents (who owns what, a realm's reach),
 * remembered by the record object. Every such cache is listed here so that `forgetDerived` can
 * drop a record from all of them at once.
 *
 * `kind`: 'index' for a plain lookup that must always match the record (the default); 'keep' for
 * the older reach cache, whose entry has always lived as long as its settlements record, also
 * through the end-of-turn steps that edit that record in place. `forgetIndexes` leaves it alone
 * so that the game plays out exactly as before the speed pass.
 */
export function derivedCache<K extends object, V>(kind: 'index' | 'keep' = 'index'): WeakMap<K, V> {
  const cache = new WeakMap<K, V>();
  derived.push(cache);
  if (kind === 'index') indexes.push(cache);
  return cache;
}

/**
 * Call after changing a record's values in place where a fresh copy used to be made (only ever a
 * private copy that nothing else has seen): everything remembered about it is dropped and worked
 * out afresh when next asked for, exactly as for a new copy.
 */
export function forgetDerived(record: object, keep?: ReadonlySet<object>): void {
  for (const cache of derived) if (!keep?.has(cache)) cache.delete(record);
  changes.delete(record);
}

/**
 * Speed pass 3: copies made by `replacedOne` or `replacedSome` (sortedIds.ts), with the record each
 * was copied from and the entries replaced. Dropped with the record's lookups when it is edited in
 * place.
 */
const changes = new WeakMap<object, { from: object; ids: readonly string[] }>();

/** How many such copies back a lookup is looked for (`rememberedIndex` in indexes.ts). */
export const CARRY_BACK = 8;

export function noteChange(copy: object, from: object, ids: readonly string[]): void {
  if (changes.has(copy)) return;
  changes.set(copy, { from, ids });
  // Speed pass 5: a note keeps the record it points to in memory, and that record's own note the
  // one before: every copy of a turn lived until the turn was over. Beyond the reach of a lookup
  // the chain is cut.
  let back: object | undefined = from;
  for (let i = 0; back && i < CARRY_BACK; i++) back = changes.get(back)?.from;
  if (back) changes.delete(back);
}

/** The record `copy` was made from by `replacedOne` or `replacedSome`, and the entries replaced. */
export function changeOf(copy: object): { from: object; ids: readonly string[] } | undefined {
  return changes.get(copy);
}

/**
 * Call when code that edits a record in place (the end-of-turn steps work on their own copies
 * that way) has finished with it: any lookup worked out while it was still changing is dropped.
 */
export function forgetIndexes(record: object): void {
  for (const cache of indexes) cache.delete(record);
  changes.delete(record);
}

export function sameList(a: ArrayLike<unknown>, b: ArrayLike<unknown>): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function sameMap<K, V>(a: ReadonlyMap<K, V>, b: ReadonlyMap<K, V>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v || !b.has(k)) return false;
  return true;
}
