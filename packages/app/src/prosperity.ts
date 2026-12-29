/**
 * How prosperous a town looks on the 3D map (Phase 14a, display only): 0 troubled, 1 ordinary,
 * 2 growing, 3 thriving. Busier fields, more boats at the quay and more market stalls follow it.
 * Read from the state, never written back.
 */
export interface ProsperityInput {
  type: 'city' | 'castle';
  tier: number;
  population: number;
  rioting: boolean;
  besieged: boolean;
  plague: boolean;
  /** Years since the town was last sacked, if it was. */
  sackedYearsAgo?: number;
}

export function prosperity(
  t: ProsperityInput,
  rules: { cityTierMinPop: readonly number[]; castleTierPopCap: readonly number[] },
): 0 | 1 | 2 | 3 {
  if (t.rioting || t.besieged || t.plague) return 0;
  if (t.sackedYearsAgo !== undefined && t.sackedYearsAgo < 4) return 0;
  // How far the town has grown towards its next size (castles: towards their cap).
  let fill: number;
  if (t.type === 'city') {
    const lo = rules.cityTierMinPop[t.tier - 1] ?? 0;
    const hi = rules.cityTierMinPop[t.tier];
    // The largest size has no next one: twice its minimum counts as full.
    const top = hi ?? lo * 2;
    fill = top > lo ? (t.population - lo) / (top - lo) : 1;
  } else {
    const cap = rules.castleTierPopCap[t.tier - 1] ?? 1;
    fill = t.population / cap;
  }
  if (fill >= 0.8) return 3;
  if (fill >= 0.4) return 2;
  return 1;
}

/**
 * The years since a town's sack as the 3D map is told them (speed pass 5). The map builds a town
 * anew whenever this number changes, and it used to change every turn for ten years, although one
 * turn more or less can hardly be seen. The first two years, when the town still smoulders, stand
 * as they are; then the middle of each two years; and from the eighth year nothing, because the
 * drawn ruin has ended by then (`sackRuin` in settlements.ts).
 */
export function ruinYears(years: number): number | undefined {
  if (years < 2) return years;
  return years < 8 ? years - (years % 2) + 1 : undefined;
}
