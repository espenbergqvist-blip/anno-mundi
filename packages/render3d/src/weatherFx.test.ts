/** Speed pass 5: rain and snow under the fronts, also after the map has rested without pictures. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Precipitation } from './weatherFx.ts';

const at = { x: 0, y: 0, z: 0 };
const NEAR = 10;

/** What falls: [rain, flakes]. */
const falls = (p: Precipitation) => p.mesh.children.map((o) => o.visible);

function overSnow(): Precipitation {
  const p = new Precipitation(new THREE.Texture(), 64, 32, 16);
  for (let t = 0; t <= 10; t += 0.1) p.update(t, at, NEAR, 2, true);
  expect(falls(p)).toEqual([false, true]);
  return p;
}

describe('rain and snow', () => {
  it('turn into each other softly while pictures are drawn', () => {
    const p = overSnow();
    p.update(10.03, at, NEAR, 0, true);
    expect(falls(p)).toEqual([true, true]);
    for (let t = 10.06; t < 14; t += 0.03) p.update(t, at, NEAR, 0, true);
    expect(falls(p)).toEqual([true, false]);
  });

  it('are at once what the land asks for after a rest without pictures', () => {
    const p = overSnow();
    p.update(16, at, NEAR, 0, true);
    expect(falls(p)).toEqual([true, false]);
  });
});
