import { describe, expect, it } from 'vitest';
import {
  decodeMap,
  encodeMap,
  MAP_COLS,
  MAP_TILES,
  TERRAIN_ID,
  TERRAIN_KEYS,
  tileIndex,
  wrapCol,
} from './mapFormat.ts';

describe('map format', () => {
  it('round-trips all layers including u16 regions', () => {
    const layers = {
      terrain: new Uint8Array(MAP_TILES).map((_, i) => i % 16),
      climate: new Uint8Array(MAP_TILES).map((_, i) => i % 31),
      flags: new Uint8Array(MAP_TILES).map((_, i) => i % 64),
      distLand: new Uint8Array(MAP_TILES).map((_, i) => i % 256),
      region: new Uint16Array(MAP_TILES).map((_, i) => (i * 7) % 65536),
    };
    expect(decodeMap(encodeMap(layers))).toEqual(layers);
  });

  it('rejects data of the wrong size', () => {
    expect(() => decodeMap(new Uint8Array(10))).toThrow();
  });

  it('wraps columns and indexes tiles row-major', () => {
    expect(wrapCol(-1)).toBe(MAP_COLS - 1);
    expect(wrapCol(MAP_COLS)).toBe(0);
    expect(tileIndex(5, 2)).toBe(2 * MAP_COLS + 5);
    expect(TERRAIN_ID.ice).toBe(TERRAIN_KEYS.length - 1);
  });
});
