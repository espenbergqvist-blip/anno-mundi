import { describe, expect, it } from 'vitest';
import { coneAt, coneHeight, CONES } from './cones.ts';

describe('the great volcanoes', () => {
  it('stand on the map, each by its own name', () => {
    expect(new Set(CONES.map((c) => c.name)).size).toBe(CONES.length);
    for (const c of CONES) {
      const [x, z] = coneAt(c);
      expect(x, c.name).toBeGreaterThan(0);
      expect(x, c.name).toBeLessThan(1440);
      expect(z, c.name).toBeGreaterThan(0);
      expect(z, c.name).toBeLessThan(512);
      expect(c.snow, c.name).toBeLessThan(c.bare);
    }
  });
  it('rise without a step from their foot to the rim, and have a hollow in the top', () => {
    for (const c of CONES) {
      expect(coneHeight(c, 1), c.name).toBe(0);
      for (let u = 0.1; u < 1; u += 0.05)
        expect(coneHeight(c, u), c.name).toBeGreaterThan(coneHeight(c, u + 0.05));
      expect(coneHeight(c, 0), c.name).toBeLessThan(coneHeight(c, 0.085));
    }
  });
});
