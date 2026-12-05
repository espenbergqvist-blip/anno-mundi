/**
 * The length of a turn: 1 = one turn a year, 2 = two turns a year (summer and winter), '18m' = a
 * turn of a year and a half (owner request, Phase 17d: the short campaign), whose turns still
 * alternate summer and winter (summer 1000, winter 1001, summer 1003 …).
 *
 * Everything that turns years into turns, or splits a yearly amount or chance over turns, asks the
 * helpers below; for one and two turns a year they give exactly the old results.
 */
export type Pacing = 1 | 2 | '18m';
export type Season = 'summer' | 'winter' | null;

/** All the turn lengths, for schemas and menus. */
export const PACINGS: readonly Pacing[] = [1, 2, '18m'];

export interface CalendarDate {
  year: number;
  /** null in 1-turn-per-year mode. */
  season: Season;
}

/** Half-years in one turn: 2 (a year), 1 (a season), 3 (a year and a half). */
export function halfYearsPerTurn(pacing: Pacing): 1 | 2 | 3 {
  return pacing === '18m' ? 3 : pacing === 1 ? 2 : 1;
}

/** Turn 0 is the start year (Summer in 2-turn mode). */
export function dateOfTurn(turn: number, pacing: Pacing, startYear: number): CalendarDate {
  if (!Number.isSafeInteger(turn) || turn < 0) throw new Error(`bad turn ${turn}`);
  if (pacing === 1) return { year: startYear + turn, season: null };
  const halves = turn * halfYearsPerTurn(pacing);
  return {
    year: startYear + Math.trunc(halves / 2),
    season: halves % 2 === 0 ? 'summer' : 'winter',
  };
}

/** Calendar years that begin during the turn after `turn` (0, 1 or 2): New Years to celebrate. */
export function newYearsAfter(turn: number, pacing: Pacing, startYear: number): number {
  return dateOfTurn(turn + 1, pacing, startYear).year - dateOfTurn(turn, pacing, startYear).year;
}

/** Does this turn open a new calendar year (or is it the first turn)? */
export function opensYear(turn: number, pacing: Pacing): boolean {
  if (turn === 0) return true;
  return dateOfTurn(turn, pacing, 0).year !== dateOfTurn(turn - 1, pacing, 0).year;
}

/**
 * Turns that a span of whole years lasts (a ceasefire, a siege's conquest unrest, a cooldown).
 * One or two turns a year: years × pacing, as always; a year and a half: rounded up.
 */
export function turnsForYears(years: number, pacing: Pacing): number {
  if (pacing === '18m') return Math.trunc((years * 2 + 2) / 3);
  return years * pacing;
}

/** Whole years that `turns` turns last (rounded down). */
export function yearsOfTurns(turns: number, pacing: Pacing): number {
  if (pacing === '18m') return Math.trunc((turns * 3) / 2);
  return Math.trunc(turns / pacing);
}

/** A yearly amount (income, a chance in basis points) for one turn's length, rounded down. */
export function yearlyPerTurn(yearly: number, pacing: Pacing): number {
  if (pacing === '18m') return Math.trunc((yearly * 3) / 2);
  return Math.trunc(yearly / pacing);
}

/** A per-turn amount (the last turn's income) as a yearly one, rounded down. */
export function perTurnToYearly(amount: number, pacing: Pacing): number {
  if (pacing === '18m') return Math.trunc((amount * 2) / 3);
  return amount * pacing;
}

/** Number of turns in a campaign from startYear to endYear inclusive of the start. */
export function turnsInCampaign(pacing: Pacing, startYear: number, endYear: number): number {
  return turnsForYears(endYear - startYear, pacing);
}
