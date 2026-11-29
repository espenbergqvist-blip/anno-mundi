/**
 * The only sanctioned way to iterate a record in sim/ai. Returns keys in
 * code-unit order, which is identical on every JavaScript engine.
 *
 * Phase 9 (performance): the sorted keys of each record object are remembered. A cached result is
 * reused only when the record's keys are exactly the same, in the same insertion order, as when it
 * was cached, so a record changed in place is always re-sorted. Callers get a fresh copy.
 */
const cache = new WeakMap<object, { keys: string[]; sorted: string[] }>();

export function sortedIds(record: Readonly<Record<string, unknown>>): string[] {
  const keys = Object.keys(record);
  const hit = cache.get(record);
  if (hit && hit.keys.length === keys.length) {
    let same = true;
    for (let i = 0; i < keys.length; i++)
      if (hit.keys[i] !== keys[i]) {
        same = false;
        break;
      }
    if (same) return hit.sorted.slice();
  }
  const sorted = keys.slice().sort(compareIds);
  if (keys.length > 8) cache.set(record, { keys, sorted });
  return sorted.slice();
}

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
