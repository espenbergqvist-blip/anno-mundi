/**
 * Phase 18d (R11): the faith a realm's crown follows now. The data gives the faith it began with;
 * a ruler who changes faith leaves the new one on the realm (`FactionState.religion`).
 */
export function religionOf(
  world: { factions: Readonly<Record<string, { religion: string } | undefined>> },
  s: { factions: Readonly<Record<string, { religion?: string | undefined } | undefined>> },
  f: string,
): string | undefined {
  return s.factions[f]?.religion ?? world.factions[f]?.religion;
}
