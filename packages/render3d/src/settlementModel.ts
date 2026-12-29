/**
 * A town worked out and shaped in one go, where it is asked for: for the tests and tools. (The map
 * has its towns worked out in a worker, see towns.ts, and must not carry their builder itself.)
 */
import type * as THREE from 'three';
import type { Marker } from '@anno/render';
import type { HeightField } from './heights.ts';
import { townShape, type TownSetting } from './settlements.ts';
import { townObject } from './townModel.ts';

export function settlementModel(
  m: Marker,
  f: HeightField,
  x: number,
  z: number,
  setting: TownSetting = {},
): THREE.Object3D {
  return townObject(townShape(m, f, x, z, setting));
}
