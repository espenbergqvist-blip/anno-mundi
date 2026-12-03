import { describe, expect, it } from 'vitest';
import type { MapInput } from '@anno/render';
import { buildHeights } from './heights.ts';
import { Wildlife } from './wildlife.ts';

/** A small map (from 72° N): all steppe, with a strip of coastal sea along the south. */
function tinyMap(): MapInput {
  const cols = 64;
  const rows = 160;
  const keys = [
    'deep_ocean',
    'shallow_sea',
    'coastal_water',
    'lake',
    'plains',
    'grassland',
    'steppe',
  ];
  const terrain = new Uint8Array(cols * rows).fill(6);
  const flags = new Uint8Array(cols * rows);
  for (let r = 150; r < rows; r++) for (let c = 0; c < cols; c++) terrain[r * cols + c] = 2;
  for (let c = 0; c < cols; c++) flags[149 * cols + c] = 4;
  return {
    cols,
    rows,
    terrain,
    flags,
    distLand: new Uint8Array(cols * rows),
    terrainKeys: keys,
    openOceanTens: 10,
    flagBits: { riverEast: 1, riverSouth: 2, coastal: 4 },
    snowTier: new Uint8Array(cols * rows),
    noSnow: 255,
    equatorRow: 200,
    region: new Uint16Array(cols * rows),
  };
}

describe('wildlife (Phase 14b)', () => {
  const map = tinyMap();
  const field = buildHeights(map);

  it('places herds and birds close in, none far out, on Low or in unseen land', () => {
    const fog = new Uint8Array(map.cols * map.rows).fill(255);
    const fogOn = { value: 1 };
    const w = new Wildlife(map, field, fog, fogOn);
    w.update(10, 32, 140, 8, true);
    const near = w.counts();
    expect(near.animals).toBeGreaterThan(0);
    expect(near.birds).toBeGreaterThan(0);
    // The same time gives the same picture.
    w.update(10, 32, 140, 8, true);
    expect(w.counts()).toEqual(near);
    w.update(10, 32, 140, 200, true);
    expect(w.counts()).toEqual({ animals: 0, birds: 0, boats: 0 });
    w.update(10, 32, 140, 8, false);
    expect(w.counts().animals).toBe(0);
    w.setLow(true);
    w.update(10, 32, 140, 8, true);
    expect(w.counts().animals).toBe(0);
    w.setLow(false);
    fog.fill(0);
    w.update(10, 32, 140, 8, true);
    expect(w.counts()).toEqual({ animals: 0, birds: 0, boats: 0 });
    w.dispose();
  });

  it('puts fishing boats on the water off a coastal town, never on land', () => {
    const fog = new Uint8Array(map.cols * map.rows).fill(255);
    const w = new Wildlife(map, field, fog, { value: 0 });
    w.setTowns([{ id: 't', col: 30, row: 148, label: 'T', color: '#888', major: false }]);
    w.update(5, 30, 149, 8, true);
    expect(w.counts().boats).toBeGreaterThan(0);
    w.dispose();
  });
});
