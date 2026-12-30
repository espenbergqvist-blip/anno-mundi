/**
 * Owner request (30 December 2026): the troops highlighted in a town's garrison. A right-click on
 * the map sends them off; no more can be highlighted at once than one army holds.
 */
export interface PickedTroops {
  /** The settlement whose garrison they belong to. */
  town: string;
  /** Their places in the garrison, in order. */
  units: readonly number[];
  /** What stands at those places. The order carries it, so that it never sends off others. */
  seen: readonly PickedUnit[];
}

export interface PickedUnit {
  unit: string;
  men: number;
}

/** The troops at these places of a garrison, or null for nobody. */
export function pickedAt(
  town: string,
  units: readonly number[],
  garrison: readonly PickedUnit[],
): PickedTroops | null {
  const seen = units.flatMap((i) => {
    const g = garrison[i];
    return g ? [{ unit: g.unit, men: g.men }] : [];
  });
  return seen.length && seen.length === units.length ? { town, units, seen } : null;
}

/**
 * The garrison has changed while some of it was highlighted: the same troops as they are now, or
 * null if one of them has gone. New units come last, so the others keep their places (and may have
 * been brought up to strength); when a unit goes, those behind it move up.
 */
export function pickedStill(
  picked: PickedTroops,
  before: readonly PickedUnit[],
  now: readonly PickedUnit[],
): PickedTroops | null {
  const allThere = before.every((g, i) => now[i]?.unit === g.unit);
  const same = picked.units.every((i, k) => {
    const was = picked.seen[k]!;
    const is = now[i];
    return is?.unit === was.unit && (allThere || is.men === was.men);
  });
  return same ? pickedAt(picked.town, picked.units, now) : null;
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
