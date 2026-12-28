/**
 * Shapes shared by the monument models (Phase 19, W10), and what the map can show of any of them:
 * the work under way inside its scaffolding, and damage. Sizes are in a town's model units (a
 * house is about 0.035 long); every model stands on y = 0 with its front towards +z.
 */
import * as THREE from 'three';
import { box, cone, cyl, part, type RGB } from '../geometry.ts';
import { C, type Parts } from '../landmarkKits.ts';
import { named, S } from '../townSurfaces.ts';

export { C, S, named };
export { put } from '../landmarkKits.ts';
export type { Parts };

export const MARBLE: RGB = named([236, 230, 216], S.plaster);
export const LEAF: RGB = [84, 112, 58];
export const TRUNK: RGB = named([112, 86, 58], S.planks);
export const WATER: RGB = [70, 118, 128];

/** A flat plate from triangles given as [x, y, z] corners (anticlockwise from outside). */
export function mesh(tris: readonly (readonly [number, number, number])[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris.flat()), 3));
  g.computeVertexNormals();
  return g;
}

/**
 * An East Asian or Khmer roof over w × d: a ridge along x, slopes that sag inwards, and eaves
 * that lift at the corners. `ridge` is the ridge's share of the width.
 */
export function sweptRoof(
  w: number,
  d: number,
  h: number,
  ridge = 0.55,
  lift = 0.1,
): THREE.BufferGeometry {
  const [N, M] = w > 0.03 ? [6, 5] : [2, 3];
  const rows: [number, number, number][][] = [];
  for (let i = 0; i <= M; i++) {
    const t = i / M;
    const hw = (w / 2) * (1 - t) + ((w * ridge) / 2) * t;
    const hd = (d / 2) * (1 - t);
    const y = h * t ** 1.45;
    const ring: [number, number, number][] = [];
    const up = (s: number) => lift * h * (1 - t) ** 2 * Math.abs(s) ** 3;
    for (let k = 0; k < N; k++) ring.push([hw * ((2 * k) / N - 1), y + up((2 * k) / N - 1), hd]);
    for (let k = 0; k < N; k++) ring.push([hw, y + up((2 * k) / N - 1), hd * (1 - (2 * k) / N)]);
    for (let k = 0; k < N; k++) ring.push([hw * (1 - (2 * k) / N), y + up((2 * k) / N - 1), -hd]);
    for (let k = 0; k < N; k++) ring.push([-hw, y + up((2 * k) / N - 1), hd * ((2 * k) / N - 1)]);
    rows.push(ring);
  }
  const out: [number, number, number][] = [];
  for (let i = 0; i < M; i++)
    for (let k = 0; k < 4 * N; k++) {
      const [a, b] = [rows[i]![k]!, rows[i]![(k + 1) % (4 * N)]!];
      const [c, e] = [rows[i + 1]![(k + 1) % (4 * N)]!, rows[i + 1]![k]!];
      out.push(a, b, c, a, c, e);
      // The underside of the eaves.
      if (i === 0) out.push(b, a, e, b, e, c);
    }
  return mesh(out);
}

/** n posts in a row along x (or z with `along: 'z'`). */
export function posts(
  n: number,
  w: number,
  y: number,
  z: number,
  h: number,
  t: number,
  c: RGB,
  x = 0,
  along: 'x' | 'z' = 'x',
): Parts {
  return Array.from({ length: n }, (_, i) => {
    const s = n === 1 ? 0 : (i / (n - 1) - 0.5) * w;
    return part(box(t, h, t), c, along === 'x' ? [x + s, y, z] : [x, y, z + s]);
  });
}

/** A palm of bent leaves. */
export function palm(x: number, z: number, h: number, turn = 0, y = 0): Parts {
  const out: Parts = [
    part(cyl(h * 0.022, h * 0.04, h, 5), TRUNK, [x, y, z], 0, [1, 1, 1], 0.05, -0.06),
  ];
  const [tx, tz] = [x + h * 0.06, z + h * 0.05];
  for (let i = 0; i < 8; i++) {
    const a = turn + (i / 8) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const l = h * 0.42;
    const k = h * 0.07;
    const p = (r: number, yy: number, side: number): [number, number, number] => [
      tx + c * r - s * side,
      y + h * yy,
      tz + s * r + c * side,
    ];
    const tris: [number, number, number][] = [];
    const [q0, a1, a2, b1, b2, e] = [
      p(0, 1, 0),
      p(l * 0.5, 1.1, k),
      p(l * 0.5, 1.1, -k),
      p(l * 0.82, 1, k * 0.8),
      p(l * 0.82, 1, -k * 0.8),
      p(l, 0.82, 0),
    ];
    tris.push(
      q0,
      a1,
      a2,
      a2,
      a1,
      b1,
      a2,
      b1,
      b2,
      b2,
      b1,
      e,
      q0,
      a2,
      a1,
      a1,
      a2,
      b1,
      a2,
      b2,
      b1,
      b1,
      b2,
      e,
    );
    out.push(part(mesh(tris), LEAF));
  }
  return out;
}

/** A small tree: a trunk and a rounded crown. */
export function treeOf(
  x: number,
  z: number,
  h: number,
  crown: 'round' | 'cypress' = 'round',
  y = 0,
): Parts {
  return crown === 'cypress'
    ? [part(cone(h * 0.15, h, 7), LEAF, [x, y, z])]
    : [
        part(cyl(h * 0.05, h * 0.06, h * 0.5, 5), TRUNK, [x, y, z]),
        part(
          new THREE.IcosahedronGeometry(h * 0.32, 1),
          LEAF,
          [x, y + h * 0.7, z],
          0,
          [1, 0.85, 1],
        ),
      ];
}

/** Broad steps rising towards −z, their foot at z. */
export function stairs(
  w: number,
  z: number,
  h: number,
  run: number,
  n: number,
  c: RGB,
  x = 0,
  y = 0,
): Parts {
  return Array.from({ length: n }, (_, i) =>
    part(box(w, (h * (i + 1)) / n, run / n), c, [x, y, z - (run * (i + 0.5)) / n]),
  );
}

// ---- work under way, and damage ----

/** Cuts every triangle at a height that may vary over the ground; what is above it goes. */
function cutAt(
  g: THREE.BufferGeometry,
  top: (x: number, z: number) => number,
): THREE.BufferGeometry | null {
  const names = Object.keys(g.attributes);
  const src = names.map((k) => g.getAttribute(k) as THREE.BufferAttribute);
  const pos = g.getAttribute('position') as THREE.BufferAttribute;
  const out: number[][] = names.map(() => []);
  const over = (i: number) => pos.getY(i) - top(pos.getX(i), pos.getZ(i));
  const emit = (i: number, j: number, t: number): void => {
    src.forEach((a, k) => {
      for (let c = 0; c < a.itemSize; c++) {
        const u = a.array[i * a.itemSize + c]!;
        out[k]!.push(u + (a.array[j * a.itemSize + c]! - u) * t);
      }
    });
  };
  for (let i = 0; i < pos.count; i += 3) {
    const poly: [number, number, number][] = [];
    for (let k = 0; k < 3; k++) {
      const [p, q] = [i + k, i + ((k + 1) % 3)];
      const [dp, dq] = [over(p), over(q)];
      if (dp <= 0) poly.push([p, p, 0]);
      if (dp <= 0 !== dq <= 0) poly.push([p, q, dp / (dp - dq)]);
    }
    for (let k = 1; k + 1 < poly.length; k++)
      for (const v of [poly[0]!, poly[k]!, poly[k + 1]!]) emit(...v);
  }
  if (!out[names.indexOf('position')]!.length) return null;
  const r = new THREE.BufferGeometry();
  names.forEach((k, n) =>
    r.setAttribute(k, new THREE.BufferAttribute(new Float32Array(out[n]!), src[n]!.itemSize)),
  );
  return r;
}

/** The same faces seen from within, darker: an open building shows its inside. */
function inner(g: THREE.BufferGeometry, k = 0.42): THREE.BufferGeometry {
  const r = g.clone();
  for (const name of Object.keys(r.attributes)) {
    const a = r.getAttribute(name) as THREE.BufferAttribute;
    const n = a.itemSize;
    const v = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3)
      for (let c = 0; c < n; c++) {
        const t = v[(i + 1) * n + c]!;
        v[(i + 1) * n + c] = v[(i + 2) * n + c]!;
        v[(i + 2) * n + c] = t;
      }
    if (name === 'normal') for (let i = 0; i < v.length; i++) v[i] = -v[i]!;
    if (name === 'color') for (let i = 0; i < v.length; i++) v[i] = v[i]! * k;
  }
  return r;
}

/** Whether a part belongs to what is being built (its middle and its size fit the works). */
function onWorks(g: THREE.BufferGeometry, o: Works): boolean {
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const [x, z] = [(b.min.x + b.max.x) / 2 - (o.x ?? 0), (b.min.z + b.max.z) / 2 - (o.z ?? 0)];
  return (
    Math.abs(x) <= o.w * 1.06 &&
    Math.abs(z) <= o.d * 1.06 &&
    b.max.x - b.min.x <= o.w * 2.4 &&
    b.max.z - b.min.z <= o.d * 2.4
  );
}

export interface Works {
  /** The part that rises (half its width and depth, middle and height); the rest is ground works. */
  w: number;
  d: number;
  h: number;
  x?: number;
  z?: number;
  /** Below this height the model is finished from the first stage (moats, terraces, pavements). */
  ground?: number;
  /** Solid masonry (pyramids): the top of the work is a level floor, not open walls. */
  solid?: boolean;
}

const POLE: RGB = named([140, 104, 66], S.planks);
const DECK: RGB = named([168, 132, 88], S.planks);

/** Poles and planks around the work, up to a height. */
function poles(o: Works, top: number): Parts {
  const out: Parts = [];
  const g0 = o.ground ?? 0.002;
  const [cx, cz] = [o.x ?? 0, o.z ?? 0];
  const t = 0.0016;
  const [w, d] = [o.w + 0.006, o.d + 0.006];
  const n = Math.max(2, Math.min(7, Math.round(w / 0.02)));
  const m = Math.max(2, Math.min(7, Math.round(d / 0.02)));
  const ph = top + 0.01;
  for (let i = 0; i <= n; i++)
    for (const s of [-1, 1])
      out.push(
        part(box(t, ph + (i % 2) * 0.006, t), POLE, [cx + ((2 * i) / n - 1) * w, 0, cz + s * d]),
      );
  for (let i = 1; i < m; i++)
    for (const s of [-1, 1])
      out.push(
        part(box(t, ph + (i % 2) * 0.006, t), POLE, [cx + s * w, 0, cz + ((2 * i) / m - 1) * d]),
      );
  for (let y = g0 + 0.014; y <= top + 0.002; y += 0.016)
    for (const s of [-1, 1])
      out.push(
        part(box(2 * w + 0.004, 0.0012, 0.005), DECK, [cx, y, cz + s * (d + 0.001)]),
        part(box(0.005, 0.0012, 2 * d), DECK, [cx + s * (w + 0.001), y, cz]),
      );
  return out;
}

/** A treadwheel crane and the masons' yard. */
function yard(o: Works, top: number): Parts {
  const out: Parts = [];
  const [cx, cz] = [o.x ?? 0, o.z ?? 0];
  const kx = cx + o.w + 0.02;
  const kz = cz + Math.min(o.d, 0.06) * 0.5;
  const reach = Math.min(0.05, o.w + 0.02);
  out.push(
    part(box(0.0034, top + 0.034, 0.0034), POLE, [kx, 0, kz]),
    part(box(reach * 1.5, 0.0026, 0.0026), POLE, [kx - reach * 0.5, top + 0.032, kz]),
    part(box(0.0007, 0.018, 0.0007), C.shade, [kx - reach * 1.2, top + 0.014, kz]),
    part(box(0.006, 0.004, 0.005), C.pale, [kx - reach * 1.2, top + 0.01, kz]),
    part(new THREE.TorusGeometry(0.0085, 0.0014, 4, 14), POLE, [kx, 0.01, kz + 0.004]),
  );
  for (let i = 0; i < 6; i++)
    out.push(
      part(box(0.007, 0.0045, 0.005), C.pale, [
        kx + 0.008 + (i % 3) * 0.009,
        i > 2 ? 0.0045 : 0,
        kz + 0.02 + (i % 2) * 0.004,
      ]),
    );
  return out;
}

/**
 * An old monument not yet restored to its full glory: whole, but weathered, with green at its foot;
 * while it is being worked on, in scaffolding.
 */
export function aged(parts: Parts, o: Works, busy: boolean): Parts {
  const [cx, cz] = [o.x ?? 0, o.z ?? 0];
  const out: Parts = [];
  for (const g of parts) {
    out.push(g);
    if (!onWorks(g, o)) continue;
    const p = g.getAttribute('position');
    const k = g.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(p.getX(i) - cx) > o.w * 1.05 || Math.abs(p.getZ(i) - cz) > o.d * 1.05) continue;
      const v = Math.sin(p.getX(i) * 140 + p.getY(i) * 60) * Math.sin(p.getZ(i) * 120 + 2);
      const s = 0.74 + 0.1 * v;
      const grey = (k.getX(i) + k.getY(i) + k.getZ(i)) / 3;
      const moss = p.getY(i) < o.h * 0.22 ? 0.09 : 0.02;
      k.setXYZ(
        i,
        (k.getX(i) * 0.6 + grey * 0.4) * s,
        (k.getY(i) * 0.6 + grey * 0.4) * (s + moss),
        (k.getZ(i) * 0.6 + grey * 0.4) * s,
      );
    }
  }
  if (busy) {
    const top = (o.ground ?? 0.002) + o.h * 0.55;
    if (!o.solid) out.push(...poles(o, top));
    out.push(...yard(o, top));
  }
  return out;
}

/** A model at a stage of its building: 1 its foundations, 2 most of its walls. */
export function underWay(parts: Parts, o: Works, stage: 1 | 2): Parts {
  const g0 = o.ground ?? 0.002;
  const top = g0 + (o.h - g0) * (stage === 1 ? 0.24 : 0.62);
  const [cx, cz] = [o.x ?? 0, o.z ?? 0];
  const out: Parts = [];
  for (const g of parts) {
    // Trees, lesser buildings and hills beside the work stand as they are.
    if (!onWorks(g, o)) {
      out.push(g);
      continue;
    }
    const c = cutAt(g, () => top);
    if (!c) continue;
    out.push(c);
    if (g.boundingBox!.max.y > top) out.push(inner(c));
  }
  if (o.solid) {
    // The course being laid: a level floor with blocks waiting on it.
    let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const g of out) {
      const p = g.getAttribute('position');
      for (let i = 0; i < p.count; i++)
        if (
          Math.abs(p.getY(i) - top) < 1e-5 &&
          Math.abs(p.getX(i) - cx) <= o.w &&
          Math.abs(p.getZ(i) - cz) <= o.d
        ) {
          x0 = Math.min(x0, p.getX(i));
          x1 = Math.max(x1, p.getX(i));
          z0 = Math.min(z0, p.getZ(i));
          z1 = Math.max(z1, p.getZ(i));
        }
    }
    if (x1 > x0) {
      out.push(
        part(box(x1 - x0, 0.0016, z1 - z0), C.sand, [(x0 + x1) / 2, top - 0.0008, (z0 + z1) / 2]),
      );
      for (let i = 0; i < 7; i++)
        out.push(
          part(
            box(0.007, 0.004, 0.005),
            C.pale,
            [
              x0 + (x1 - x0) * (0.14 + ((i * 37) % 70) / 100),
              top,
              z0 + (z1 - z0) * (0.14 + ((i * 53) % 70) / 100),
            ],
            i,
          ),
        );
    }
    // An earthen ramp up the front.
    const run = o.d * 0.9 + 0.03;
    const zf = o.d * (1 - (top / o.h) * 0.98);
    out.push(
      part(
        mesh([
          [-0.012, 0, zf + run],
          [0.012, 0, zf + run],
          [0.012, top, zf],
          [-0.012, 0, zf + run],
          [0.012, top, zf],
          [-0.012, top, zf],
          [0.012, 0, zf + run],
          [0.02, 0, zf],
          [0.012, top, zf],
          [-0.02, 0, zf],
          [-0.012, 0, zf + run],
          [-0.012, top, zf],
        ]),
        C.earth,
        [cx, 0, cz],
      ),
    );
  } else {
    out.push(...poles(o, top));
  }
  out.push(...yard(o, top));
  return out;
}

/** After a sack: tops broken off, soot, and fallen stone around the foot. */
export function wrecked(parts: Parts, o: Works): Parts {
  const g0 = o.ground ?? 0.002;
  const [cx, cz] = [o.x ?? 0, o.z ?? 0];
  // Broken along a ragged line, lowest at one corner.
  const top = (x: number, z: number) => {
    const u = (x - cx) / o.w;
    const v = (z - cz) / o.d;
    // (Far above everything, not Infinity: a part that straddles the edge is cut between the two.)
    if (Math.abs(u) > 1.05 || Math.abs(v) > 1.05) return 10;
    const jag =
      Math.sin(x * 310) * 0.05 + Math.sin(z * 270 + 1) * 0.05 + Math.sin((x + z) * 130) * 0.06;
    return g0 + (o.h - g0) * (o.solid ? 0.94 + jag : 0.78 - 0.24 * u + 0.16 * v * -1 + jag);
  };
  const out: Parts = [];
  for (const g of parts) {
    if (!onWorks(g, o)) {
      out.push(g);
      continue;
    }
    const c = cutAt(g, top);
    if (!c) continue;
    const p = c.getAttribute('position');
    const k = c.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      if (
        p.getY(i) < g0 ||
        Math.abs(p.getX(i) - cx) > o.w * 1.05 ||
        Math.abs(p.getZ(i) - cz) > o.d * 1.05
      )
        continue;
      const s =
        0.5 + 0.3 * Math.sin(p.getX(i) * 90 + p.getZ(i) * 60) * Math.sin(p.getY(i) * 120 + 1);
      for (let c2 = 0; c2 < 3; c2++) k.array[i * 3 + c2]! *= s;
    }
    out.push(c);
    g.computeBoundingBox();
    if (g.boundingBox!.max.y > o.h * 0.5 && !o.solid) out.push(inner(c, 0.3));
  }
  for (let i = 0; i < 30; i++) {
    const a = i * 2.4;
    const r = 1.02 + ((i * 7) % 10) * 0.018;
    const s = 0.003 + ((i * 5) % 4) * 0.0013;
    out.push(
      part(
        box(s * 1.5, s, s),
        i % 3 ? C.stone : C.dark,
        [
          cx + Math.max(-1, Math.min(1, Math.cos(a) * 1.3)) * o.w * r,
          i % 5 ? 0 : g0,
          cz + Math.max(-1, Math.min(1, Math.sin(a) * 1.3)) * o.d * r,
        ],
        a,
        [1, 1, 1],
        0.3 * (i % 3),
        0.2,
      ),
    );
  }
  return out;
}
