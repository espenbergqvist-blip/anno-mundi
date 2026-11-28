/**
 * The only sanctioned way to iterate a record in sim/ai. Returns keys in
 * code-unit order, which is identical on every JavaScript engine.
 */
export function sortedIds(record: Readonly<Record<string, unknown>>): string[] {
  return Object.keys(record).sort(compareIds);
}

export function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
