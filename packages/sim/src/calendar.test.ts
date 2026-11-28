import { describe, expect, it } from 'vitest';
import { dateOfTurn, turnsInCampaign } from './calendar.ts';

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
});
