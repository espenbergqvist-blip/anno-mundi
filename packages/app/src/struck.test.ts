import { describe, expect, it } from 'vitest';
import type { GameEvent } from '@anno/sim';
import { struckBy } from './military.ts';

describe('the weather shown over the player’s forces (Phase 18e)', () => {
  const events = [
    { type: 'FleetStorm', owner: 'venice', fleetId: 'f1' },
    { type: 'FleetStorm', owner: 'fatimids', fleetId: 'f2' },
    { type: 'WeatherLoss', owner: 'venice', armyId: 'a1', kind: 'cold' },
    { type: 'WeatherLoss', owner: 'fatimids', armyId: 'a2', kind: 'sand' },
  ] as unknown as GameEvent[];
  it('marks only the player’s own armies and fleets', () => {
    expect(struckBy(events, 'venice')).toEqual({ f1: 'storm', a1: 'cold' });
    expect(struckBy(events, null)).toEqual({});
  });
});
