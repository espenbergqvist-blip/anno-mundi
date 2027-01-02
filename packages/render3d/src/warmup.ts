/**
 * Shaders made ready before they are needed (landscape work, January 2027). The browser makes a shader
 * when something is drawn with it for the first time, and the page stands still meanwhile: up to a
 * fifth of a second for the large ones. Whatever does not stand on the map in its first moments, as
 * towns with a wonder, camps, flags and glowing windows, used to cost that in the middle of a zoom.
 *
 * These are stand-ins: a speck each, of the materials that come later. They are never drawn, only
 * handed to the browser with the shaders of the first picture, behind the loading picture (three.js keeps one shader for all
 * materials that are alike, so the real ones find theirs finished).
 */
import * as THREE from 'three';
import { swayMaterial } from './geometry.ts';
import { nameMaterial } from './names3d.ts';
import { TOWN_MATS } from './townModel.ts';
import { impostorMaterials } from './treeImpostors.ts';

export function laterShaders(): THREE.Object3D {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['uv', 2],
    ['wave', 1],
    ['surf', 1],
  ] as const)
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * size), size));
  const speck = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  speck.colorSpace = THREE.SRGBColorSpace;
  const coloured = new THREE.MeshStandardMaterial({ vertexColors: true });
  const group = new THREE.Group();
  for (const m of [
    ...TOWN_MATS,
    coloured,
    swayMaterial({ vertexColors: true }),
    swayMaterial({ map: speck, transparent: true, alphaTest: 0.35 }),
    impostorMaterials().material,
    nameMaterial(),
    new THREE.MeshBasicMaterial({ vertexColors: true }),
    new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }),
    new THREE.MeshBasicMaterial({ transparent: true, depthTest: false }),
    new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide }),
  ]) {
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  group.add(new THREE.InstancedMesh(g, coloured, 1));
  return group;
}

/**
 * A shader that the browser has finished still has to be asked what it takes, which the page waits
 * for. Done here, before the first picture, and not when each is first drawn with.
 */
export function askShaders(renderer: THREE.WebGLRenderer, things: readonly THREE.Object3D[]): void {
  for (const t of things)
    t.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      for (const one of Array.isArray(m) ? m : m ? [m] : []) {
        const known = renderer.properties.get(one) as {
          programs?: Map<string, { getUniforms(): unknown }>;
        };
        for (const p of known.programs?.values() ?? []) p.getUniforms();
      }
    });
}
