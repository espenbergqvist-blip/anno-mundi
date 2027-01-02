/**
 * Towns as the map shows them (Phases 10, 14a and 18c). What a town is built of is worked out in
 * settlements.ts as plain numbers, since speed pass 5 in a worker (towns.ts); here they become a
 * shape in the towns' own material.
 */
import * as THREE from 'three';
import { swayMaterial } from './geometry.ts';
import { withTownSurfaces } from './townSurfaces.ts';
import { TOWN_SCALE } from './townSize.ts';
import type { TownShape } from './settlements.ts';

const material = (wonder: boolean): THREE.MeshStandardMaterial => {
  const m = swayMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 }, true);
  withTownSurfaces(m, TOWN_SCALE, wonder);
  return m;
};
const TOWN_MAT = material(false);
/** Towns with a wonder or a hill also draw the ground there (the others need not pay for that). */
const WONDER_MAT = material(true);
export const TOWN_MATS: readonly THREE.Material[] = [TOWN_MAT, WONDER_MAT];

/** A town as an object for the map, of the numbers it was worked out to. */
export function townObject(s: TownShape): THREE.Object3D {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3));
  g.setAttribute('color', new THREE.BufferAttribute(s.color, 3));
  g.setAttribute('wave', new THREE.BufferAttribute(s.wave, 1));
  g.setAttribute('surf', new THREE.BufferAttribute(s.surf, 1));
  const [x, y, z, radius] = s.ball;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), radius);
  const mesh = new THREE.Mesh(g, s.wonder || s.grounded ? WONDER_MAT : TOWN_MAT);
  if ('wonder' in s) mesh.userData['wonder'] = s.wonder;
  mesh.userData['coarse'] = s.coarse;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.scale.setScalar(TOWN_SCALE);
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

/**
 * Draws a town with or without its finest things (windows, battlements, fences, garden trees):
 * from far away they are smaller than a pixel and would only cost time.
 */
export function townDetail(town: THREE.Object3D, near: boolean): void {
  for (const m of town.children)
    if (m instanceof THREE.Mesh && typeof m.userData['coarse'] === 'number')
      (m.geometry as THREE.BufferGeometry).setDrawRange(0, near ? Infinity : m.userData['coarse']);
}

/** A pulsing ring for sieges (red) and captures (the new owner's colour). */
export function siegeRing(color: number): THREE.Group {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 40),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
      side: THREE.DoubleSide,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.renderOrder = 4;
  g.add(ring);
  return g;
}
