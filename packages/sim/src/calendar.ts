export type Pacing = 1 | 2;
export type Season = 'summer' | 'winter' | null;

export interface CalendarDate {
  year: number;
  /** null in 1-turn-per-year mode. */
  season: Season;
}

/** Turn 0 is the start year (Summer in 2-turn mode). */
export function dateOfTurn(turn: number, pacing: Pacing, startYear: number): CalendarDate {
  if (!Number.isSafeInteger(turn) || turn < 0) throw new Error(`bad turn ${turn}`);
  if (pacing === 1) return { year: startYear + turn, season: null };
  return {
    year: startYear + Math.trunc(turn / 2),
    season: turn % 2 === 0 ? 'summer' : 'winter',
  };
}

/** Number of turns in a campaign from startYear to endYear inclusive of the start. */
export function turnsInCampaign(pacing: Pacing, startYear: number, endYear: number): number {
  return (endYear - startYear) * pacing;
}
