import { describe, expect, it } from 'vitest';
import {
  dateOfTurn,
  newYearsAfter,
  opensYear,
  perTurnToYearly,
  turnsForYears,
  turnsInCampaign,
  yearlyPerTurn,
  yearsOfTurns,
} from './calendar.ts';
import { perTurn } from './economy/formulas.ts';

describe('calendar', () => {
  it('1 turn per year advances the year every turn with no season', () => {
    expect(dateOfTurn(0, 1, 1000)).toEqual({ year: 1000, season: null });
    expect(dateOfTurn(10, 1, 1000)).toEqual({ year: 1010, season: null });
  });

  it('2 turns per year alternates Summer and Winter', () => {
    expect(dateOfTurn(0, 2, 1000)).toEqual({ year: 1000, season: 'summer' });
    expect(dateOfTurn(1, 2, 1000)).toEqual({ year: 1000, season: 'winter' });
    expect(dateOfTurn(2, 2, 1000)).toEqual({ year: 1001, season: 'summer' });
    expect(dateOfTurn(20, 2, 1000)).toEqual({ year: 1010, season: 'summer' });
  });

  it('rejects negative or fractional turns', () => {
    expect(() => dateOfTurn(-1, 1, 1000)).toThrow();
    expect(() => dateOfTurn(0.5, 1, 1000)).toThrow();
  });

  it('counts campaign turns per pacing', () => {
    expect(turnsInCampaign(1, 1000, 1500)).toBe(500);
    expect(turnsInCampaign(2, 1000, 1500)).toBe(1000);
  });

  it('18-month turns alternate summer and winter, a year and a half apart (Phase 17d)', () => {
    expect(dateOfTurn(0, '18m', 1000)).toEqual({ year: 1000, season: 'summer' });
    expect(dateOfTurn(1, '18m', 1000)).toEqual({ year: 1001, season: 'winter' });
    expect(dateOfTurn(2, '18m', 1000)).toEqual({ year: 1003, season: 'summer' });
    expect(dateOfTurn(3, '18m', 1000)).toEqual({ year: 1004, season: 'winter' });
    expect(turnsInCampaign('18m', 1000, 1500)).toBe(334);
    expect(dateOfTurn(334, '18m', 1000).year).toBe(1501);
    expect(dateOfTurn(333, '18m', 1000).year).toBe(1499);
  });

  it('counts the New Years each turn crosses: one or two, three every two turns', () => {
    expect([0, 1, 2, 3].map((t) => newYearsAfter(t, '18m', 1000))).toEqual([1, 2, 1, 2]);
    expect([0, 1].map((t) => newYearsAfter(t, 2, 1000))).toEqual([0, 1]);
    expect(newYearsAfter(5, 1, 1000)).toBe(1);
    expect([1, 2, 3].map((t) => opensYear(t, '18m'))).toEqual([true, true, true]);
    expect([1, 2].map((t) => opensYear(t, 2))).toEqual([false, true]);
  });

  it('turns years into turns and back, as before for one and two turns a year', () => {
    expect(turnsForYears(5, 1)).toBe(5);
    expect(turnsForYears(5, 2)).toBe(10);
    expect([1, 2, 3, 4, 10].map((y) => turnsForYears(y, '18m'))).toEqual([1, 2, 2, 3, 7]);
    expect(yearsOfTurns(7, 2)).toBe(3);
    expect(yearsOfTurns(7, '18m')).toBe(10);
    expect(yearlyPerTurn(301, 2)).toBe(150);
    expect(yearlyPerTurn(301, '18m')).toBe(451);
    expect(perTurnToYearly(150, 2)).toBe(300);
    expect(perTurnToYearly(451, '18m')).toBe(300);
  });

  it('pays a yearly amount in full over two 18-month turns (three years)', () => {
    for (const yearly of [0, 1, 7, 100, 999, -45]) {
      const two = perTurn(yearly, '18m', 0) + perTurn(yearly, '18m', 1);
      expect(two).toBe(yearly * 3);
    }
  });
});
