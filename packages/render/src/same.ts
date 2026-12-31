/**
 * Speed pass 4: after every order the maps are told everything again. These tell whether anything is
 * new, so that an order which changes nothing on the map costs next to nothing there.
 */

/** Whether both hold the same bytes (a map layer has 737,280: compared four at a time). */
export function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  let i = 0;
  if (a.byteOffset % 4 === 0 && b.byteOffset % 4 === 0) {
    const n = a.length >> 2;
    const x = new Uint32Array(a.buffer, a.byteOffset, n);
    const y = new Uint32Array(b.buffer, b.byteOffset, n);
    for (let k = 0; k < n; k++) if (x[k] !== y[k]) return false;
    i = n << 2;
  }
  for (; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Whether the never-known ground (2) is the same in both layers of sight. */
export function sameUnknown(a: Uint8Array, b: Uint8Array): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if ((a[i] === 2) !== (b[i] === 2)) return false;
  return true;
}

/**
 * Whether ground that was known is so no longer: another player looks at the map now. (Within one
 * player's game what is known only grows.)
 */
export function forgets(before: Uint8Array | null, now: Uint8Array | null): boolean {
  if (!now) return false;
  for (let i = 0; i < now.length; i++) if (now[i] === 2 && before?.[i] !== 2) return true;
  return false;
}

/** Whether both lists hold the same flat records (every field equal) in the same order. */
export function sameRows<T extends object>(a: readonly T[], b: readonly T[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] as Record<string, unknown>;
    const y = b[i] as Record<string, unknown>;
    const keys = Object.keys(x);
    if (keys.length !== Object.keys(y).length) return false;
    for (const k of keys) if (x[k] !== y[k]) return false;
  }
  return true;
}

/**
 * Whether both hold the same plain data, however deep (speed pass 5): two answers of the worker,
 * before the newer one is taken, or what the map was told, armies with the way they walked and
 * routes with their squares. After each order everything comes anew, and mostly nothing has changed.
 */
export function sameData(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  const names = Object.keys(x);
  if (names.length !== Object.keys(y).length) return false;
  // (Anything but plain lists and records, such as a Map, counts as changed.)
  if (!Array.isArray(a) && Object.getPrototypeOf(a) !== Object.prototype) return false;
  return names.every((name) => Object.hasOwn(y, name) && sameData(x[name], y[name]));
}
