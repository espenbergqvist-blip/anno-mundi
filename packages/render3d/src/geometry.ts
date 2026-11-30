/**
 * Small helpers for building models from simple shapes (Phase 10): every part gets a colour and
 * a placement, and parts are merged into one geometry so a whole town is a single draw.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type RGB = readonly [number, number, number];

/** An sRGB colour (0–255 or 0–1) as linear RGB for vertex colours. */
export function lin(c: RGB): [number, number, number] {
  const s = c[0] > 1 || c[1] > 1 || c[2] > 1 ? 255 : 1;
  return [(c[0] / s) ** 2.2, (c[1] / s) ** 2.2, (c[2] / s) ** 2.2];
}

/** A coloured, placed copy of a geometry (non-indexed, with position, normal and colour only). */
export function part(
  geom: THREE.BufferGeometry,
  color: RGB,
  pos: readonly [number, number, number] = [0, 0, 0],
  rotY = 0,
  scale: readonly [number, number, number] = [1, 1, 1],
  rotX = 0,
  rotZ = 0,
): THREE.BufferGeometry {
  const g = geom.index ? geom.toNonIndexed() : geom.clone();
  g.deleteAttribute('uv');
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rotX, rotY, rotZ)),
    new THREE.Vector3(...scale),
  );
  g.applyMatrix4(m);
  const [r, gg, b] = lin(color);
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = r;
    col[i * 3 + 1] = gg;
    col[i * 3 + 2] = b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(g.attributes))
    if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
  if (g.groups.length) g.clearGroups();
  return g;
}

export function mergeParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // A detail that found no place (its position is NaN, e.g. a town hemmed in by water) is left out.
  const ok = parts.filter((p) => {
    const a = p.getAttribute('position');
    return a.count > 0 && Number.isFinite(a.getX(0)) && Number.isFinite(a.getY(0));
  });
  const g = mergeGeometries(ok, false);
  if (!g) throw new Error('mergeParts: incompatible parts');
  g.computeBoundingSphere();
  return g;
}

// ---- shapes (unit-ish sizes, scaled by the caller) ----

/** A triangular prism roof: ridge along x, width w (x), depth d (z), height h, base at y=0. */
export function gable(w: number, d: number, h: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-d / 2, 0);
  s.lineTo(d / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false });
  g.translate(0, 0, -w / 2);
  g.rotateY(Math.PI / 2);
  return g;
}

/** A pyramid (hip) roof on a w × d base. */
export function hip(w: number, d: number, h: number): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1);
  g.rotateY(Math.PI / 4);
  g.scale(w, h, d);
  g.translate(0, h / 2, 0);
  return g;
}

/** An East Asian roof: a flattened hip with wide eaves and slightly upturned corners. */
export function eaveRoof(w: number, d: number, h: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.02, Math.SQRT1_2 * 1.25, 1, 4, 2, false);
  g.rotateY(Math.PI / 4);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    // Upturned corners at the bottom ring.
    if (y < -0.45) p.setY(i, y + 0.12 * (Math.abs(p.getX(i)) + Math.abs(p.getZ(i))));
  }
  g.computeVertexNormals();
  g.scale(w, h, d);
  g.translate(0, h / 2, 0);
  return g;
}

/** A dome (half sphere) of radius r. */
export function dome(r: number, seg = 12): THREE.BufferGeometry {
  return new THREE.SphereGeometry(r, seg, Math.max(4, seg / 2), 0, Math.PI * 2, 0, Math.PI / 2);
}

/** A lathe from a profile of [radius, height] points. */
export function lathe(profile: [number, number][], seg = 12): THREE.BufferGeometry {
  return new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    seg,
  );
}

export const ONION = lathe(
  [
    [0, 0],
    [0.6, 0.05],
    [0.95, 0.35],
    [0.9, 0.6],
    [0.55, 0.85],
    [0.18, 1.05],
    [0.05, 1.25],
    [0, 1.35],
  ],
  12,
);

/** A curvilinear Indian temple tower (shikhara): a ribbed beehive. */
export const SHIKHARA = lathe(
  [
    [0, 0],
    [1, 0],
    [0.98, 0.3],
    [0.85, 0.7],
    [0.6, 1.05],
    [0.32, 1.28],
    [0.38, 1.34],
    [0.2, 1.42],
    [0, 1.5],
  ],
  8,
);

/** A Khmer prang: a corn-cob tower. */
export const PRANG = lathe(
  [
    [0, 0],
    [1, 0],
    [0.95, 0.4],
    [0.8, 0.8],
    [0.55, 1.2],
    [0.3, 1.55],
    [0, 1.8],
  ],
  8,
);

/** A bell-shaped stupa. */
export const STUPA = lathe(
  [
    [0, 0],
    [1, 0],
    [1, 0.12],
    [0.85, 0.15],
    [0.95, 0.45],
    [0.7, 0.8],
    [0.3, 0.92],
    [0.22, 1.0],
    [0.08, 1.5],
    [0, 1.6],
  ],
  12,
);

export const box = (w: number, h: number, d: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  return g;
};
export const cyl = (rt: number, rb: number, h: number, seg = 10) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  g.translate(0, h / 2, 0);
  return g;
};
export const cone = (r: number, h: number, seg = 10) => {
  const g = new THREE.ConeGeometry(r, h, seg);
  g.translate(0, h / 2, 0);
  return g;
};
