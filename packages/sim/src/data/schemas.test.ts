import { describe, expect, it } from 'vitest';
import { BalanceSchema, ProvenanceSchema, SettlementSchema } from './schemas.ts';

const est = { status: 'estimated', sourceIds: [], note: 'model knowledge — needs verification' };
const settlement = {
  id: 'zabid',
  name: 'Zabid',
  localNames: [{ lang: 'ar', name: 'Zabīd', script: 'Latn' }],
  modernName: 'Zabid, Yemen',
  lat: 14.2,
  lon: 43.32,
  regionName: 'Tihama',
  type: 'city',
  tier: 2,
  owner1000: 'independent',
  localPolityName: 'Ziyadids of Zabid',
  isPort: false,
  onRiver: false,
  isCapital: true,
  greatCity: false,
  foundedYear: 820,
  provenance: est,
  fieldProvenance: { owner1000: est, foundedYear: est, localNames: est },
};

describe('data schemas', () => {
  it('accepts a valid settlement', () => {
    expect(SettlementSchema.safeParse(settlement).success).toBe(true);
  });

  it('requires a local polity name for independent settlements', () => {
    expect(SettlementSchema.safeParse({ ...settlement, localPolityName: null }).success).toBe(
      false,
    );
  });

  it('requires sources for documented provenance', () => {
    expect(ProvenanceSchema.safeParse({ ...est, status: 'documented' }).success).toBe(false);
    expect(
      ProvenanceSchema.safeParse({ ...est, status: 'documented', sourceIds: ['x'] }).success,
    ).toBe(true);
  });

  it('balance entries are integers with a reason', () => {
    expect(
      BalanceSchema.safeParse({ 'map.openOceanKm': { value: 400, why: 'Spike result, brief §4.' } })
        .success,
    ).toBe(true);
    expect(
      BalanceSchema.safeParse({
        'map.openOceanKm': { value: 400.5, why: 'Spike result, brief §4.' },
      }).success,
    ).toBe(false);
    expect(BalanceSchema.safeParse({ 'map.openOceanKm': { value: 400, why: '' } }).success).toBe(
      false,
    );
  });
});
