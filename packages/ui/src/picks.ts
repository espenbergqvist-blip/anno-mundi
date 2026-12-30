/**
 * Owner request (30 December 2026): the troops highlighted in a town's garrison. A right-click on
 * the map sends them off; no more can be highlighted at once than one army holds.
 */
export interface PickedTroops {
  /** The settlement whose garrison they belong to. */
  town: string;
  /** Their places in the garrison, in order. */
  units: readonly number[];
}

/** Highlights a unit, or lets go of it. With as many highlighted as may march, no more join them. */
export function togglePick(
  units: readonly number[],
  unit: number,
  most: number,
): readonly number[] {
  if (units.includes(unit)) return units.filter((u) => u !== unit);
  if (units.length >= most) return units;
  return [...units, unit].sort((a, b) => a - b);
}

/**
 * Highlights the whole garrison, or as many of it as may march together (those highlighted already
 * stay, the first ones of the others join them). If that many are highlighted, lets go of them all.
 */
export function pickMany(
  units: readonly number[],
  garrison: number,
  most: number,
): readonly number[] {
  const want = Math.min(garrison, most);
  if (units.length >= want) return [];
  const out = new Set(units);
  for (let i = 0; i < garrison && out.size < want; i++) out.add(i);
  return [...out].sort((a, b) => a - b);
}
