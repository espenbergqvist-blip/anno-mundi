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

/**
 * Which photographed surface a colour stands for (Phase 14a): 0 none, 1–8 the layers of the
 * town textures (see townSurfaces.ts). Keyed by the colour array itself, so a palette slot can
 * carry its own surface; colours not registered get none.
 */
export const SURFACE = new WeakMap<object, number>();

/**
 * Sends the first `n` entries of a list to the graphics chip, and nothing when none are drawn
 * (speed pass 4: travellers, herds, boats and wakes sent their whole lists, 192 KB, for every
 * picture, also with nobody in sight).
 */
export function sendUsed(list: THREE.BufferAttribute, n: number): void {
  if (n <= 0) return;
  list.clearUpdateRanges();
  list.addUpdateRange(0, n * list.itemSize);
  list.needsUpdate = true;
}

/**
 * Speed pass 4: a shape that covers the whole world (roads, borders, smoke) is drawn twice, side by
 * side, so that the map joins up at the date line. With this ball around each copy, and its share
 * of the land beyond the edge, three.js leaves out the copy that cannot be in the picture (roads
 * alone are over a million triangles). A line laid across the edge reaches up to 66 tiles over it.
 */
export function wholeWorldBall(o: THREE.Object3D, cols: number, rows: number): void {
  const g = (o as THREE.Mesh).geometry;
  g.boundingSphere = new THREE.Sphere(
    new THREE.Vector3(cols / 2, 0, rows / 2),
    Math.hypot(cols / 2 + 80, rows / 2 + 20, 20),
  );
  o.frustumCulled = true;
}

/** A coloured, placed copy of a geometry (non-indexed: position, normal, colour, wave, surface). */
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
  // How far each vertex sways in the wind (0: not at all; cloth gets more, see `cloth`).
  g.setAttribute('wave', new THREE.BufferAttribute(new Float32Array(n), 1));
  g.setAttribute(
    'surf',
    new THREE.BufferAttribute(new Float32Array(n).fill(SURFACE.get(color) ?? 0), 1),
  );
  for (const k of Object.keys(g.attributes))
    if (!['position', 'normal', 'color', 'wave', 'surf'].includes(k)) g.deleteAttribute(k);
  if (g.groups.length) g.clearGroups();
  return g;
}

/**
 * A flag or banner (graphics pass): like `part`, for a cloth hanging from a pole along its local
 * z axis (the pole at the smallest z). Its free end sways in the wind (see `swayMaterial`).
 */
export function cloth(
  geom: THREE.BufferGeometry,
  color: RGB,
  pos: readonly [number, number, number],
  rotY = 0,
): THREE.BufferGeometry {
  const src = geom.index ? geom.toNonIndexed() : geom.clone();
  src.computeBoundingBox();
  const z0 = src.boundingBox!.min.z;
  const span = Math.max(1e-6, src.boundingBox!.max.z - z0);
  const local = src.getAttribute('position');
  const weights = new Float32Array(local.count);
  for (let i = 0; i < local.count; i++) weights[i] = (local.getZ(i) - z0) / span;
  const g = part(src, color, pos, rotY);
  g.setAttribute('wave', new THREE.BufferAttribute(weights, 1));
  return g;
}

/** Time for swaying cloth, in seconds (advanced by the map's frame loop). */
export const swayTime = { value: 0 };

/**
 * A model material whose cloth (vertices with a `wave` weight) ripples in the wind: a travelling
 * wave along the flag, growing toward its free end. Scale is the model's scale (towns are drawn
 * larger), so the ripple keeps its size on screen.
 */
export function swayMaterial(
  params: THREE.MeshStandardMaterialParameters,
  /** Weathered surfaces (towns): stone and plaster vary in tone, roofs show rows of tiles. */
  weathered = false,
): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (shader) => {
    shader.uniforms['uSway'] = swayTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float wave;\nuniform float uSway;\nvarying vec3 vWP;\nvarying vec3 vWN;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if (wave > 0.0) {
  float ph = uSway * 4.2 - transformed.z * 70.0 + transformed.y * 25.0;
  transformed.x += sin(ph) * wave * 0.008;
  transformed.y += sin(ph * 0.7 + 1.3) * wave * 0.002;
}`,
      )
      .replace(
        '#include <fog_vertex>',
        '#include <fog_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWN = normalize(mat3(modelMatrix) * objectNormal);',
      );
    if (!weathered) return;
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWP;
varying vec3 vWN;
float wh(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
// Smooth value noise in 3D (trilinear between hashed lattice points).
float wn(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(wh(i), wh(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(wh(i + vec3(0.0, 1.0, 0.0)), wh(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(wh(i + vec3(0.0, 0.0, 1.0)), wh(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(wh(i + vec3(0.0, 1.0, 1.0)), wh(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  // Close in only (the detail would only shimmer far away).
  float near = 1.0 - smoothstep(0.004, 0.012, length(fwidth(vWP)));
  if (near > 0.0) {
    // Blotches of weathering and repair on walls and roofs.
    float w = wn(vWP * 60.0) * 0.55 + wn(vWP * 160.0) * 0.45;
    diffuseColor.rgb *= mix(1.0, 0.9 + 0.16 * w, near);
    // Grime gathers low on the walls.
    diffuseColor.rgb *= mix(1.0, 0.94, near * (1.0 - smoothstep(0.85, 1.0, abs(vWN.y))) * wn(vWP * 25.0));
    // Roofs (sloping, facing up): rows of tiles running across the slope.
    float roof = smoothstep(0.25, 0.4, vWN.y) * (1.0 - smoothstep(0.93, 0.99, vWN.y));
    float rows = smoothstep(0.35, 0.5, abs(fract(vWP.y * 140.0) - 0.5));
    diffuseColor.rgb *= 1.0 - roof * near * 0.22 * rows;
  }
}`,
      );
  };
  return m;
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
