/**
 * The only sanctioned way to iterate a record in sim/ai. Returns keys in
 * code-unit order, which is identical on every JavaScript engine.
 *
 * Phase 9 (performance): the sorted keys of each record object are remembered. A cached result is
 * reused only when the record's keys are exactly the same, in the same insertion order, as when it
 * was cached, so a record changed in place is always re-sorted. Callers get a fresh copy.
 */
import { noteChange, sameList, verifyingCaches } from './verify.ts';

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
  const sorted = inOrder(keys.slice());
  if (keys.length > 8) cache.set(record, { keys, sorted });
  return sorted.slice();
}

/**
 * Speed pass (December 2026): the same sorted keys as `sortedIds`, for records that are never
 * changed in place once they have been read here: the fields of a game state the simulation was
 * handed (state is replaced, not edited) and the world's static data. The answer is remembered by
 * the record object alone, so asking again costs almost nothing; `sortedIds` has to list all the
 * keys again to check them, which for the world's 1,500 settlements, asked for thousands of times
 * a turn, was a fifth of a turn's time.
 *
 * Never use this on a record a function is still building (adding or deleting keys): use
 * `sortedIds` there. With `setVerifyCaches(true)` (on in the test suite) the record is sealed when
 * it is first read, so adding or deleting a key afterwards throws at the place that does it, and
 * every remembered answer is checked against the record's keys.
 *
 * The result is shared and frozen: iterate it, do not sort, push to or otherwise change it.
 */
const stable = new WeakMap<object, readonly string[]>();

export function stableIds(record: Readonly<Record<string, unknown>>): readonly string[] {
  const hit = stable.get(record);
  if (hit !== undefined) {
    if (verifyingCaches() && !sameList(hit, Object.keys(record).sort(compareIds)))
      throw new Error('stableIds: a record was changed in place after it was first read');
    return hit;
  }
  const sorted = Object.freeze(inOrder(Object.keys(record)));
  stable.set(record, sorted);
  // Tests: from now on adding or deleting a key of this record throws where it happens.
  if (verifyingCaches()) Object.seal(record);
  return sorted;
}

/**
 * Tells `stableIds` that `copy` has exactly the keys of `original` (a copy with one value
 * replaced), so the copy's keys need not be listed and checked again. With the checks on, the
 * claim is verified.
 */
export function sameKeysAs<T extends object>(copy: T, original: object): T {
  const hit = stable.get(original);
  if (hit !== undefined && !stable.has(copy)) {
    if (verifyingCaches()) {
      if (!sameList(hit, Object.keys(copy).sort(compareIds)))
        throw new Error('sameKeysAs: the copy does not have the keys of the original');
      Object.seal(copy);
    }
    stable.set(copy, hit);
  }
  return copy;
}

/**
 * Speed pass 3: `sameKeysAs` for a copy in which exactly one existing entry, `id`, was replaced.
 * Lookups worked out from `original` can then be carried over to the copy by looking at that one
 * entry (see `rememberedIndex` in indexes.ts) instead of every entry.
 */
export function replacedOne<T extends object>(copy: T, original: object, id: string): T {
  sameKeysAs(copy, original);
  if (Object.prototype.hasOwnProperty.call(original, id)) noteChange(copy, original, [id]);
  return copy;
}

/**
 * Speed pass 5: `replacedOne` for a copy in which a few existing entries, `ids`, were replaced (all
 * of them: a lookup looks at no other).
 */
export function replacedSome<T extends object>(
  copy: T,
  original: object,
  ids: readonly string[],
): T {
  sameKeysAs(copy, original);
  noteChange(copy, original, ids);
  return copy;
}

/**
 * Speed pass 4: `sameKeysAs` for a copy in which the entries `ids` were replaced or added (none
 * removed): the new ones are put in their places instead of sorting all the keys again.
 */
export function keysWith<T extends object>(copy: T, original: object, ids: readonly string[]): T {
  const hit = stable.get(original);
  if (hit === undefined || stable.has(copy)) return copy;
  const list = hit.slice();
  for (const id of ids) {
    let lo = 0;
    let hi = list.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid]! < id) lo = mid + 1;
      else hi = mid;
    }
    if (list[lo] !== id) list.splice(lo, 0, id);
  }
  if (verifyingCaches()) {
    if (!sameList(list, Object.keys(copy).sort(compareIds)))
      throw new Error('keysWith: the copy has other keys than the original and the new ones');
    Object.seal(copy);
  }
  stable.set(copy, Object.freeze(list));
  return copy;
}

/** What records with the same fields, added in the same order, have in common (see `Shapes`). */
export interface Shape<T> {
  /** The sorted names, each by its place among the record's fields as they were added. */
  readonly order: readonly number[];
  /** What the reader keeps for these fields. */
  readonly made: T;
}

/** Records with more fields than this are lists of things by id, each unlike the others. */
const SHAPE_FIELDS = 32;
/** So many shapes that begin with the same field are remembered; a rarely met one gives way. */
const SHAPES_PER_FIELD = 8;

/**
 * Speed pass 5: the sorted names of small records that are alike, put in order once. For a reader
 * of every record of a whole state (the fingerprint): it meets the same few fields tens of
 * thousands of times, once for each person and each unit. What is remembered is only names of
 * fields; the records themselves are always read afresh, so changing one in place does no harm.
 */
export class Shapes<T> {
  private readonly met = new Map<string, { keys: string[]; shape: Shape<T> | null }[]>();

  /** `make` is given the sorted names of a new shape. */
  constructor(private readonly make: (names: readonly string[]) => T) {}

  clear(): void {
    this.met.clear();
  }

  /**
   * The shape of `record`, or null when none like it was met lately: read it by `sortedIds` then.
   * (Most of the rare shapes are met only once, so the names are put in order the second time.)
   */
  of(record: Readonly<Record<string, unknown>>): Shape<T> | null {
    const keys = Object.keys(record);
    const n = keys.length;
    if (n === 0 || n > SHAPE_FIELDS) return null;
    let list = this.met.get(keys[0]!);
    if (list === undefined) this.met.set(keys[0]!, (list = []));
    for (let at = 0; at < list.length; at++) {
      const hit = list[at]!;
      if (hit.keys.length !== n) continue;
      let i = 1;
      while (i < n && hit.keys[i] === keys[i]) i++;
      if (i < n) continue;
      if (at > 0) {
        // One place forward, so that the common ones are found first and stay.
        list[at] = list[at - 1]!;
        list[at - 1] = hit;
      }
      if (hit.shape === null) {
        const order = keys.map((_, k) => k).sort((a, b) => compareIds(keys[a]!, keys[b]!));
        hit.shape = { order, made: this.make(order.map((k) => keys[k]!)) };
      }
      return hit.shape;
    }
    if (list.length >= SHAPES_PER_FIELD) list.pop();
    list.push({ keys, shape: null });
    return null;
  }
}

/** The values of a record's fields as they were added, for the `order` of its `Shape` only. */
export function valuesAsAdded(record: Readonly<Record<string, unknown>>): readonly unknown[] {
  return Object.values(record);
}

/**
 * Speed pass 5: a long record cut into records of at most `size` entries, all in the order in which
 * they were added: for making a copy of it bit by bit that is in the same order as one made in one
 * go. Never for rules, which go through a record by `sortedIds`.
 */
export function* recordLots<T>(
  record: Readonly<Record<string, T>>,
  size: number,
): Generator<Record<string, T>, void, void> {
  const keys = Object.keys(record);
  for (let from = 0; from < keys.length; from += size) {
    const lot: Record<string, T> = {};
    for (const key of keys.slice(from, from + size)) lot[key] = record[key]!;
    yield lot;
  }
}

/**
 * The key with the largest value; among equal values the smallest key (so the answer is the same
 * as walking the sorted keys and keeping the first maximum, without sorting). '' when empty.
 */
export function maxKey(record: Readonly<Record<string, number>>): string {
  let best = '';
  let bestValue = 0;
  let any = false;
  for (const key in record) {
    const value = record[key]!;
    if (!any || value > bestValue || (value === bestValue && key < best)) {
      best = key;
      bestValue = value;
      any = true;
    }
  }
  return best;
}

/**
 * Speed pass 5: whether two lists of whole numbers have the same keys, in the same order, with the
 * same values: what comparing their JSON texts told, without writing the texts. The order counts
 * because a save writes the keys in it.
 */
export function sameEntries(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
): boolean {
  const keys = Object.keys(b);
  let i = 0;
  for (const key in a) if (key !== keys[i++] || a[key] !== b[key]) return false;
  return i === keys.length;
}

/** Speed pass 5: whether two lists of whole numbers have the same values, in whatever order. */
export function sameNumbers(
  a: Readonly<Record<string, number>>,
  b: Readonly<Record<string, number>>,
): boolean {
  for (const key in a) if (a[key] !== b[key]) return false;
  for (const key in b) if (a[key] !== b[key]) return false;
  return true;
}

/**
 * Sorts keys in place, skipping the sort when they already are in order: a record copied from one
 * that was built in id order (most state records are) keeps that order.
 */
function inOrder(keys: string[]): string[] {
  for (let i = 1; i < keys.length; i++) if (keys[i - 1]! > keys[i]!) return keys.sort(compareIds);
  return keys;
}

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
