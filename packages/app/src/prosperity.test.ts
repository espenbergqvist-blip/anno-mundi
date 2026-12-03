import { describe, expect, it } from 'vitest';
import { prosperity } from './prosperity.ts';

const rules = { cityTierMinPop: [0, 400, 2000, 6000, 12000, 24000], castleTierPopCap: [600, 1500] };
const town = { type: 'city' as const, tier: 3, rioting: false, besieged: false, plague: false };

describe('how prosperous a town looks (Phase 14a)', () => {
  it('grows with the town towards its next size', () => {
    expect(prosperity({ ...town, population: 2100 }, rules)).toBe(1);
    expect(prosperity({ ...town, population: 4000 }, rules)).toBe(2);
    expect(prosperity({ ...town, population: 5800 }, rules)).toBe(3);
    // The largest size: twice its minimum counts as full.
    expect(prosperity({ ...town, tier: 6, population: 45000 }, rules)).toBe(3);
    expect(prosperity({ ...town, type: 'castle', tier: 2, population: 700 }, rules)).toBe(2);
  });
  it('is troubled by riots, sieges, plague and a recent sack', () => {
    const rich = { ...town, population: 5800 };
    expect(prosperity({ ...rich, rioting: true }, rules)).toBe(0);
    expect(prosperity({ ...rich, besieged: true }, rules)).toBe(0);
    expect(prosperity({ ...rich, plague: true }, rules)).toBe(0);
    expect(prosperity({ ...rich, sackedYearsAgo: 2 }, rules)).toBe(0);
    expect(prosperity({ ...rich, sackedYearsAgo: 6 }, rules)).toBe(3);
  });
});
