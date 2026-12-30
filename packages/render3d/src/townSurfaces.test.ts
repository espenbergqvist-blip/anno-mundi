import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { S, surfaceFor } from './surfaces.ts';
import { LAYERS } from './townSurfaces.ts';

describe('town surfaces', () => {
  it('reads palette colours as the surfaces they stand for', () => {
    expect(surfaceFor('wall', [236, 230, 214])).toBe(S.plaster);
    expect(surfaceFor('wall', [70, 48, 32])).toBe(S.planks);
    expect(surfaceFor('wall', [176, 120, 78])).toBe(S.mud);
    expect(surfaceFor('roof', [172, 82, 52])).toBe(S.tiles);
    expect(surfaceFor('roof', [86, 92, 104])).toBe(S.slate);
    expect(surfaceFor('roof', [160, 132, 78])).toBe(S.thatch);
    expect(surfaceFor('roof', [92, 110, 64])).toBe(S.none); // turf
    expect(surfaceFor('roof', [70, 120, 90])).toBe(S.tiles); // glazed green tiles
    expect(surfaceFor('stone', [160, 92, 66])).toBe(S.brick);
    expect(surfaceFor('stone', [150, 146, 138])).toBe(S.stone);
    expect(surfaceFor('wood', [112, 78, 48])).toBe(S.planks);
    expect(surfaceFor('other', [40, 60, 140])).toBe(S.none);
  });
  it('has a photograph for every layer', () => {
    const names = ['plaster', 'tiles', 'thatch', 'stone', 'planks', 'mud', 'slate', 'brick'];
    expect(LAYERS).toBe(names.length);
    names.forEach((n, i) =>
      expect(existsSync(join(__dirname, '../assets/town', `${i}_${n}.jpg`)), n).toBe(true),
    );
  });
});
