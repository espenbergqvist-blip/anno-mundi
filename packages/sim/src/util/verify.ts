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

/**
 * A cache of values worked out from a state record's contents (who owns what, a realm's reach),
 * remembered by the record object. Every such cache is listed here so that `forgetDerived` can
 * drop a record from all of them at once.
 */
export function derivedCache<K extends object, V>(): WeakMap<K, V> {
  const cache = new WeakMap<K, V>();
  derived.push(cache);
  return cache;
}

/**
 * Call after changing a record's values in place (only ever a private copy that nothing else has
 * seen): everything remembered about it is dropped and worked out afresh when next asked for.
 */
export function forgetDerived(record: object): void {
  for (const cache of derived) cache.delete(record);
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
