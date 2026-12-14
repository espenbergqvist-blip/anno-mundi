import { describe, expect, it } from 'vitest';
import { verdictPart } from './EndScreen.tsx';

const zero = { settlements: 0, people: 0, treasury: 0, learning: 0, standing: 0, buildings: 0 };

describe('end-screen verdict', () => {
  it('names the part the realm is remembered for, weighing the different scales', () => {
    expect(verdictPart({ ...zero, settlements: 3000, people: 400 })).toBe('settlements');
    expect(verdictPart({ ...zero, settlements: 1000, treasury: 900 })).toBe('treasury');
    expect(verdictPart({ ...zero, settlements: 500, standing: 20 })).toBe('standing');
    expect(verdictPart(zero)).toBe('settlements');
  });
});
