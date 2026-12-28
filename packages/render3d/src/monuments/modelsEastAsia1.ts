/** Monument models (Phase 19, W10): east asia, the first half, and the shapes both halves share. */
import * as THREE from 'three';
import { box, cone, cyl, gable, part, type RGB } from '../geometry.ts';
import { peak } from '../landmarkKits.ts';
import {
  C,
  MARBLE,
  S,
  TRUNK,
  WATER,
  mesh,
  named,
  posts,
  put,
  stairs,
  treeOf,
  type Parts,
} from './kit.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
export type V3 = [number, number, number];
/** An outline over the ground as [x, z], anticlockwise seen from above. */
export type Ring = readonly (readonly [number, number])[];

export const GREY: RGB = named([84, 90, 96], S.tiles);
export const TIMBER: RGB = named([112, 76, 50], S.planks);
export const PLASTER: RGB = named([232, 224, 206], S.plaster);
export const VERMILION: RGB = [178, 58, 40];
export const GRANITE: RGB = named([190, 184, 172], S.stone);
export const WOODS: RGB = [84, 104, 58];
export const TURF: RGB = [126, 138, 84];

/** A regular outline of n sides, `a` from its middle to each side, one side facing +z. */
export const ngon = (n: number, a: number, rot = 0): Ring => {
  const R = a / Math.cos(Math.PI / n);
  return Array.from({ length: n }, (_, i) => {
    const t = rot - Math.PI / n + (i * TAU) / n;
    return [Math.sin(t) * R, Math.cos(t) * R] as const;
  });
};
export const rect = (w: number, d: number): Ring => [
  [-w / 2, d / 2],
  [w / 2, d / 2],
  [w / 2, -d / 2],
  [-w / 2, -d / 2],
];

/** Closed sides between two outlines, with a level top. */
export function loft(a: Ring, b: Ring, y0: number, y1: number, cap = true): THREE.BufferGeometry {
  const t: V3[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p: V3 = [a[i]![0], y0, a[i]![1]];
    const q: V3 = [a[j]![0], y0, a[j]![1]];
    const r: V3 = [b[j]![0], y1, b[j]![1]];
    const s: V3 = [b[i]![0], y1, b[i]![1]];
    t.push(p, q, r, p, r, s);
    if (cap && i > 0 && i < n - 1) t.push([b[0]![0], y1, b[0]![1]], s, r);
  }
  return mesh(t);
}

/** A tiled eave from an outer to an inner outline: it sags, and lifts at the corners. */
export function skirt(
  a: Ring,
  b: Ring,
  y: number,
  h: number,
  c: RGB,
  o: { lift?: number; k?: number; rows?: number; under?: RGB; sag?: number; th?: number } = {},
): Parts {
  const [K, M] = [o.k ?? 4, o.rows ?? 2];
  const lift = o.lift ?? h * 0.4;
  const th = o.th ?? Math.min(0.0016, h * 0.16);
  const [top, low]: [V3[], V3[]] = [[], []];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const P = (k: number, m: number, dy = 0): V3 => {
      const s = k / K;
      const t = m / M;
      const at = (r: Ring, v: 0 | 1) => r[i]![v] + (r[j]![v] - r[i]![v]) * s;
      const up = lift * Math.abs(2 * s - 1) ** 2.6 * (1 - t) ** 2;
      return [
        at(a, 0) * (1 - t) + at(b, 0) * t,
        y + dy + h * t ** (o.sag ?? 1.35) + up,
        at(a, 1) * (1 - t) + at(b, 1) * t,
      ];
    };
    for (let k = 0; k < K; k++) {
      for (let m = 0; m < M; m++)
        top.push(P(k, m), P(k + 1, m), P(k + 1, m + 1), P(k, m), P(k + 1, m + 1), P(k, m + 1));
      const [u, v] = [P(k, 0, -th), P(k + 1, 0, -th)];
      top.push(u, v, P(k + 1, 0), u, P(k + 1, 0), P(k, 0));
      const [x, w] = [P(k, M), P(k + 1, M)];
      x[1] = w[1] = y + h * 0.12;
      low.push(v, u, x, v, x, w);
    }
  }
  return [part(mesh(top), c), part(mesh(low), o.under ?? C.wood)];
}

/** A pointed roof of n sides with a finial knob. */
export const spire = (
  n: number,
  a: number,
  y: number,
  h: number,
  c: RGB,
  o: Parameters<typeof skirt>[5] = {},
): Parts => skirt(ngon(n, a), ngon(n, a * 0.05), y, h, c, { rows: 4, sag: 1.4, ...o });

/** A hip-and-gable roof: a skirt of eaves below, a gable with its ends above; ridge along x. */
export function irimoya(
  w: number,
  d: number,
  h: number,
  c: RGB,
  o: { lift?: number; end?: RGB; ridge?: RGB; gw?: number } = {},
): Parts {
  const [gw, gd] = [w * (o.gw ?? 0.72), d * 0.56];
  const hh = h * 0.4;
  return [
    ...skirt(rect(w, d), rect(gw, gd), 0, hh, c, { lift: o.lift ?? h * 0.16, k: 6 }),
    part(gable(gw, gd * 1.04, h - hh), c, [0, hh * 0.98, 0]),
    part(gable(gw + 0.0008, gd * 0.68, (h - hh) * 0.66), o.end ?? PLASTER, [0, hh, 0]),
    part(box(gw + 0.002, h * 0.09, 0.0024), o.ridge ?? c, [0, h * 0.97, 0]),
  ];
}

export interface Hall {
  w: number;
  d: number;
  h: number;
  roof?: RGB;
  rh?: number;
  /** How far the eaves reach beyond the walls. */
  eave?: number;
  wall?: RGB;
  post?: RGB;
  door?: RGB;
  bays?: number;
  /** Stone step under it. */
  step?: number;
  /** A full hipped roof instead of hip-and-gable. */
  hip?: boolean;
  lift?: number;
  open?: boolean;
}

/** A timber hall of posts and panels, front towards +z. */
export function hallOf(o: Hall): Parts {
  const { w, d, h } = o;
  const s = o.step ?? 0;
  const e = o.eave ?? 0.008;
  const rh = o.rh ?? h * 0.9;
  const bays = o.bays ?? 5;
  const post = o.post ?? VERMILION;
  const out: Parts = [];
  if (s) out.push(part(box(w + e * 1.6, s, d + e * 1.6), C.stone, [0, 0, 0]));
  out.push(part(box(o.open ? w * 0.97 : w, h, o.open ? d * 0.5 : d), o.wall ?? PLASTER, [0, s, 0]));
  for (const z of [-1, 1]) {
    out.push(...posts(bays + 1, w, s, z * (d / 2 + 0.0004), h, 0.0018, post));
    for (let i = 0; i < bays; i++)
      if (!o.open)
        out.push(
          part(
            box((w / bays) * 0.66, h * 0.7, 0.0008),
            i === (bays - 1) / 2 ? C.shade : (o.door ?? C.wood),
            [((i + 0.5) / bays - 0.5) * w, s, z * (d / 2 + 0.0002)],
          ),
        );
  }
  const y = s + h;
  const r = o.roof ?? GREY;
  const top = o.hip
    ? [
        ...skirt(rect(w + 2 * e, d + 2 * e), rect((w + 2 * e) * 0.56, 0.001), 0, rh, r, {
          lift: o.lift ?? rh * 0.2,
          k: 6,
          rows: 4,
        }),
        part(box((w + 2 * e) * 0.58, rh * 0.09, 0.0024), r, [0, rh * 0.97, 0]),
      ]
    : irimoya(w + 2 * e, d + 2 * e, rh, r, { lift: o.lift ?? rh * 0.2 });
  out.push(...put(top, 0, y, 0));
  return out;
}

/** A roofed gallery along x, open to the front. */
export const cloister = (
  w: number,
  d: number,
  h: number,
  roof: RGB = GREY,
  back = PLASTER,
): Parts => [
  part(box(w, h, 0.0016), back, [0, 0, -d * 0.3]),
  ...posts(Math.max(2, Math.round(w / 0.012)), w * 0.98, 0, d * 0.36, h, 0.0015, VERMILION),
  part(gable(w + 0.002, d * 1.45, h * 0.55), roof, [0, h, 0]),
];

/** A pine: a trunk with flat clouds of needles. */
export const pine = (x: number, z: number, h: number, y = 0): Parts => [
  part(cyl(h * 0.025, h * 0.045, h * 0.9, 5), TRUNK, [x, y, z], 0, [1, 1, 1], 0, 0.06),
  ...(
    [
      [-0.08, 0.5, 0.3],
      [0.1, 0.68, 0.25],
      [-0.03, 0.86, 0.19],
    ] as const
  ).map(([dx, dy, r]) =>
    part(
      new THREE.IcosahedronGeometry(h * r, 1),
      WOODS,
      [x + dx * h, y + dy * h, z],
      dx * 9,
      [1, 0.32, 1],
    ),
  ),
];

/** A quiet seated statue, legs crossed, hands in the lap; h its height. */
export function seated(h: number, c: RGB, hair: RGB = c, lap = true): Parts {
  const ball = (r: V3, p: V3, col = c, seg = 12) =>
    part(new THREE.SphereGeometry(1, seg, 8), col, [p[0] * h, p[1] * h, p[2] * h], 0, [
      r[0] * h,
      r[1] * h,
      r[2] * h,
    ]);
  const out: Parts = [
    part(cyl(0.17 * h, 0.2 * h, 0.5 * h, 14), c, [0, 0.12 * h, -0.02 * h], 0, [1, 1, 0.74]),
    ball([0.225, 0.13, 0.145], [0, 0.6, -0.02]),
    part(cyl(0.06 * h, 0.075 * h, 0.1 * h, 8), c, [0, 0.68 * h, 0.01 * h]),
    ball([0.092, 0.12, 0.1], [0, 0.835, 0.025]),
    ball([0.1, 0.085, 0.105], [0, 0.885, 0.005], hair),
    ball([0.045, 0.045, 0.045], [0, 0.965, 0], hair, 8),
  ];
  for (const s of [-1, 1]) {
    out.push(
      ball([0.062, 0.2, 0.075], [s * 0.225, 0.45, 0.01]),
      ball([0.02, 0.06, 0.03], [s * 0.095, 0.8, 0.02], c, 6),
    );
    if (lap)
      out.push(
        ball([0.26, 0.09, 0.15], [s * 0.18, 0.09, 0.12]),
        part(
          cyl(0.045 * h, 0.05 * h, 0.24 * h, 8),
          c,
          [s * 0.23 * h, 0.27 * h, 0.04 * h],
          0,
          [1, 1, 1],
          1.15,
          s * 0.75,
        ),
      );
  }
  if (lap)
    out.push(ball([0.3, 0.1, 0.2], [0, 0.085, 0.09]), ball([0.1, 0.03, 0.06], [0, 0.2, 0.2]));
  return out;
}

/** Bulguksa: the stone terrace with its stair bridges, cloister, two pagodas and halls. */
function bulguksa(): Parts {
  const out: Parts = [];
  const H = 0.018;
  const maple: RGB = [176, 84, 48];
  out.push(
    part(cyl(0.13, 0.132, 0.0016, 36), TURF, [0, 0, 0.008], 0, [1, 1, 0.92]),
    ...put(
      peak(0.088, 0.062, 4, { rock: [122, 126, 92], foot: WOODS, flat: 0.12 }),
      -0.02,
      0,
      -0.098,
    ),
    ...put(
      peak(0.06, 0.04, 7, { rock: [122, 126, 92], foot: WOODS, flat: 0.12 }),
      0.066,
      0,
      -0.092,
    ),
  );
  // The terrace: two courses of dressed stone in a frame of posts and beams.
  out.push(
    part(box(0.206, H * 0.5, 0.144), C.stone, [0, 0, -0.006]),
    part(box(0.2, H, 0.138), GRANITE, [0, 0, -0.006]),
    part(box(0.204, 0.0016, 0.142), C.pale, [0, H - 0.0014, -0.006]),
    part(box(0.196, 0.0006, 0.134), C.court, [0, H, -0.006]),
  );
  for (let i = 0; i <= 16; i++)
    out.push(part(box(0.002, H, 0.002), C.pale, [(i / 16 - 0.5) * 0.2, 0, 0.0634]));
  // The two stair bridges over their arches, with gates above.
  for (const [x, w, run] of [
    [0.032, 0.024, 0.036],
    [-0.066, 0.017, 0.026],
  ] as const) {
    const z = 0.063 + run;
    out.push(...stairs(w, z, H, run, 10, MARBLE, x));
    for (const s of [-1, 1])
      out.push(
        part(
          mesh(
            s > 0
              ? [
                  [0, 0, run],
                  [0, 0, 0],
                  [0, H + 0.004, 0],
                  [0, 0, run],
                  [0, H + 0.004, 0],
                  [0, 0.004, run],
                ]
              : [
                  [0, 0, 0],
                  [0, 0, run],
                  [0, 0.004, run],
                  [0, 0, 0],
                  [0, 0.004, run],
                  [0, H + 0.004, 0],
                ],
          ),
          C.pale,
          [x + s * (w / 2 + 0.0004), 0, 0.063],
        ),
        part(
          cyl(0.0052, 0.0052, 0.0008, 12),
          C.shade,
          [x + s * (w / 2 + 0.0008), 0.0052, 0.071],
          0,
          [1, 1, 1],
          0,
          (s * -Math.PI) / 2,
        ),
        part(box(0.0016, 0.007, 0.0016), C.pale, [x + (s * w) / 2, 0, z]),
      );
    out.push(
      ...put(
        hallOf({ w: w * 1.02, d: 0.013, h: 0.0115, bays: 3, rh: 0.011, eave: 0.006 }),
        x,
        H,
        0.052,
      ),
    );
  }
  // Pavilions standing out over the wall on tall stone pillars.
  for (const [x, w] of [
    [-0.022, 0.018],
    [0.082, 0.02],
  ] as const) {
    out.push(
      part(box(w * 0.86, H, 0.013), GRANITE, [x, 0, 0.069]),
      ...put(
        hallOf({ w, d: 0.017, h: 0.01, bays: 3, rh: 0.0125, eave: 0.006, open: true }),
        x,
        H + 0.001,
        0.069,
      ),
    );
  }
  // Cloister round the court of the two pagodas, and a second one to the west.
  const line = (x: number, z: number, w: number, r: number) =>
    out.push(...put(cloister(w, 0.01, 0.0085), x, H, z, r));
  for (const [x, w] of [
    [-0.09, 0.02],
    [-0.043, 0.022],
    [0.007, 0.022],
    [0.061, 0.026],
  ] as const)
    line(x, 0.052, w, Math.PI);
  line(-0.034, -0.006, 0.108, Math.PI / 2);
  line(0.092, -0.006, 0.108, -Math.PI / 2);
  line(-0.095, 0.004, 0.09, Math.PI / 2);
  line(0.03, -0.066, 0.118, 0);
  out.push(
    ...put(
      hallOf({ w: 0.054, d: 0.03, h: 0.015, step: 0.004, rh: 0.019, eave: 0.009 }),
      0.03,
      H,
      -0.03,
    ),
    ...put(
      hallOf({ w: 0.03, d: 0.02, h: 0.0115, step: 0.003, rh: 0.014, bays: 3 }),
      -0.066,
      H,
      -0.012,
    ),
  );
  // Seokgatap: three plain square roofs of stone.
  const plain: Parts = [
    part(box(0.015, 0.003, 0.015), C.pale, [0, 0, 0]),
    part(box(0.0115, 0.0055, 0.0115), GRANITE, [0, 0.003, 0]),
  ];
  let y = 0.0085;
  for (let i = 0; i < 3; i++) {
    const w = 0.0135 - i * 0.0022;
    plain.push(
      part(box(w * 0.58, 0.0075 - i * 0.0016, w * 0.58), MARBLE, [0, y, 0]),
      ...put(
        skirt(rect(w, w), rect(w * 0.5, w * 0.5), 0, 0.0022, C.pale, {
          k: 2,
          lift: 0.0008,
          under: C.pale,
        }),
        0,
        y + 0.0075 - i * 0.0016,
        0,
      ),
    );
    y += 0.0097 - i * 0.0016;
  }
  plain.push(part(cone(0.0011, 0.009, 6), C.pale, [0, y, 0]));
  out.push(...put(plain, 0.006, H, 0.014, 0, 1.12));
  // Dabotap: stairs on four sides, square and eight-sided storeys, round slabs.
  const many: Parts = [
    part(box(0.014, 0.005, 0.014), C.pale, [0, 0, 0]),
    ...posts(3, 0.0086, 0.005, 0.0043, 0.0062, 0.0017, MARBLE),
    ...posts(3, 0.0086, 0.005, -0.0043, 0.0062, 0.0017, MARBLE),
    part(box(0.005, 0.0062, 0.005), C.stone, [0, 0.005, 0]),
    ...skirt(rect(0.0156, 0.0156), rect(0.01, 0.01), 0.0112, 0.0014, C.pale, {
      k: 2,
      lift: 0.0006,
      under: C.pale,
    }),
    part(loft(ngon(4, 0.0042), ngon(4, 0.0042), 0.0126, 0.0156), MARBLE),
    part(loft(ngon(8, 0.0036), ngon(8, 0.0036), 0.0156, 0.021), MARBLE),
    part(cyl(0.0055, 0.005, 0.0012, 16), C.pale, [0, 0.0178, 0]),
    ...skirt(ngon(8, 0.0072), ngon(8, 0.002), 0.021, 0.0028, C.pale, {
      k: 2,
      lift: 0.0007,
      under: C.pale,
    }),
    part(cyl(0.0012, 0.0016, 0.004, 8), MARBLE, [0, 0.0236, 0]),
    part(cyl(0.0022, 0.0022, 0.0008, 10), C.pale, [0, 0.0262, 0]),
    part(cone(0.0009, 0.008, 6), C.pale, [0, 0.027, 0]),
  ];
  for (let q = 0; q < 4; q++)
    many.push(...put(stairs(0.0046, 0.0122, 0.005, 0.0052, 3, MARBLE), 0, 0, 0, (q * Math.PI) / 2));
  out.push(...put(many, 0.056, H, 0.014, 0, 1.12));
  for (const [x, z, h, m] of [
    [-0.106, 0.08, 0.03, 0],
    [-0.02, 0.1, 0.026, 1],
    [0.072, 0.094, 0.032, 0],
    [0.112, 0.05, 0.028, 1],
    [0.108, 0.078, 0.024, 1],
    [-0.113, 0.03, 0.03, 1],
    [-0.115, -0.02, 0.03, 0],
    [0.113, -0.02, 0.03, 0],
  ] as const)
    if (m)
      out.push(
        part(cyl(0.0012, 0.0016, h * 0.5, 5), TRUNK, [x, 0, z]),
        part(new THREE.IcosahedronGeometry(h * 0.34, 1), maple, [x, h * 0.68, z], 0, [1, 0.8, 1]),
      );
    else out.push(...pine(x, z, h));
  return out;
}

/** Suzhou: the leaning brick pagoda on the rocky crown of Tiger Hill. */
function cloudRock(): Parts {
  const brick: RGB = named([186, 142, 104], S.brick);
  const pale: RGB = named([212, 184, 146], S.brick);
  const dark: RGB = named([132, 92, 68], S.brick);
  const H = 0.026;
  const t: Parts = [part(loft(ngon(8, 0.0245), ngon(8, 0.0235), 0, 0.004), C.stone)];
  let y = 0.004;
  for (let i = 0; i < 7; i++) {
    const a = 0.0192 - i * 0.00135 - (i > 4 ? (i - 4) * 0.0004 : 0);
    const h = 0.0172 - i * 0.0009;
    t.push(part(loft(ngon(8, a), ngon(8, a * 0.985), y, y + h), i % 2 ? pale : brick));
    for (let k = 0; k < 8; k++) {
      const an = (k * TAU) / 8;
      const face: Parts = [
        // Half columns at the corners, a beam, and doors or lattice windows by turns.
        part(cyl(0.0012, 0.0013, h, 6), dark, [a * 0.414, 0, a]),
        part(box(a * 0.82, 0.0011, 0.0012), dark, [0, h * 0.72, a]),
        part(box(a * 0.36, h * 0.42, 0.001), C.shade, [0, h * 0.06, a]),
        part(
          cyl(a * 0.18, a * 0.18, 0.001, 10),
          C.shade,
          [0, h * 0.48, a - 0.0005],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      ];
      t.push(...put(face, 0, y, 0, an));
    }
    t.push(
      ...skirt(ngon(8, a + 0.0072), ngon(8, a * 0.94), y + h - 0.0012, 0.0036, dark, {
        lift: 0.0013,
        k: 2,
        rows: 1,
        under: brick,
      }),
      part(loft(ngon(8, a + 0.0018), ngon(8, a + 0.0026), y + h + 0.0018, y + h + 0.0038), pale),
    );
    y += h + 0.0028;
  }
  t.push(...spire(8, 0.0125, y, 0.0105, dark, { k: 2, rows: 3, lift: 0.0012, under: brick }));
  t.push(part(cyl(0.0008, 0.0012, 0.007, 6), C.dark, [0, y + 0.01, 0]));
  const lean = new THREE.Matrix4().makeRotationZ(0.082);
  for (const g of t) g.applyMatrix4(lean).translate(0.004, H, -0.012);
  const out: Parts = [
    part(cyl(0.1, 0.102, 0.0014, 36), TURF, [0, 0, 0]),
    ...peak(0.084, H + 0.002, 3, { rock: [150, 140, 120], foot: WOODS, flat: 0.5 }),
    part(cyl(0.036, 0.04, 0.003, 20), C.court, [0.002, H - 0.0026, -0.01]),
    ...t,
  ];
  // The way up through the gate, a temple hall, a pool at the foot.
  out.push(
    ...stairs(0.012, 0.086, H, 0.056, 14, C.stone, 0.004),
    ...put(
      hallOf({
        w: 0.024,
        d: 0.012,
        h: 0.009,
        bays: 3,
        rh: 0.009,
        eave: 0.005,
        wall: [196, 150, 76],
      }),
      0.004,
      0,
      0.09,
    ),
    ...put(
      hallOf({ w: 0.026, d: 0.014, h: 0.01, bays: 3, rh: 0.01, eave: 0.005, wall: [196, 150, 76] }),
      -0.046,
      H * 0.62,
      -0.006,
      0.7,
    ),
    part(cyl(0.014, 0.014, 0.0022, 14), WATER, [0.044, 0, 0.074], 0.4, [1.5, 1, 0.7]),
    part(cyl(0.0155, 0.0155, 0.0018, 14), C.stone, [0.044, 0, 0.074], 0.4, [1.5, 1, 0.75]),
  );
  for (const [x, z, h, y0] of [
    [-0.052, 0.034, 0.026, 0.008],
    [0.05, 0.02, 0.028, 0.012],
    [0.062, -0.026, 0.026, 0.004],
    [-0.03, -0.054, 0.028, 0.012],
    [0.028, -0.062, 0.024, 0.008],
    [-0.07, -0.03, 0.026, 0],
    [-0.038, 0.074, 0.024, 0],
    [0.074, 0.05, 0.024, 0],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', y0));
  return out;
}

/** A flat strip along a course of [x, z, half width] points. */
export function strip(
  pts: readonly (readonly [number, number, number])[],
  y: number,
  c: RGB,
): Parts {
  const t: V3[] = [];
  const side = (i: number, s: number): V3 => {
    const [p, q] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    return [pts[i]![0] + nx * pts[i]![2] * s, y, pts[i]![1] + nz * pts[i]![2] * s];
  };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [a, b, d, e] = [side(i, -1), side(i, 1), side(i + 1, -1), side(i + 1, 1)];
    t.push(a, b, e, a, e, d);
  }
  return [part(mesh(t), c)];
}

/** Dujiangyan: the Min parted by its long levee, the spillway, the cut through the hill, the fields. */
function dujiangyan(): Parts {
  const gravel: RGB = named([196, 188, 170], S.stone);
  const out: Parts = [part(cyl(0.2, 0.203, 0.0018, 44), TURF, [0, 0, 0], 0, [1, 1, 0.9])];
  // The river comes down from the back and parts: the outer stream, the inner stream, the canals.
  out.push(
    ...strip(
      [
        [-0.05, -0.178, 0.04],
        [-0.04, -0.13, 0.043],
        [-0.045, -0.08, 0.052],
        [-0.066, -0.02, 0.04],
        [-0.082, 0.05, 0.036],
        [-0.09, 0.1, 0.036],
        [-0.1, 0.134, 0.03],
      ],
      0.0024,
      WATER,
    ),
    ...strip(
      [
        [-0.02, -0.11, 0.03],
        [0.004, -0.06, 0.026],
        [0.018, 0, 0.022],
        [0.03, 0.036, 0.02],
        [0.05, 0.062, 0.0125],
        [0.076, 0.078, 0.012],
        [0.1, 0.092, 0.012],
      ],
      0.0025,
      WATER,
    ),
    ...strip(
      [
        [0.03, 0.03, 0.02],
        [0.005, 0.066, 0.019],
        [-0.03, 0.09, 0.016],
        [-0.06, 0.104, 0.012],
      ],
      0.00245,
      WATER,
    ),
  );
  for (const e of [
    [0.13, 0.13],
    [0.168, 0.088],
    [0.176, 0.03],
  ] as const)
    out.push(
      ...strip(
        [
          [0.094, 0.09, 0.006],
          [(0.094 + e[0]) / 2 + 0.006, (0.09 + e[1]) / 2, 0.005],
          [e[0], e[1], 0.0045],
        ],
        0.0026,
        WATER,
      ),
    );
  // Rice fields between the canals.
  for (const [x, z, k] of [
    [0.147, 0.095, 0],
    [0.142, 0.049, 1],
    [0.112, 0.138, 2],
    [0.08, 0.114, 0],
    [0.074, 0.139, 1],
    [0.044, 0.122, 2],
    [0.04, 0.147, 0],
    [0.008, 0.138, 1],
    [0.002, 0.162, 2],
    [0.158, 0.068, 2],
  ] as const)
    out.push(
      part(
        box(0.03, 0.0028, 0.021),
        (
          [
            [138, 158, 74],
            [116, 148, 80],
            [164, 168, 84],
          ] as RGB[]
        )[k]!,
        [x, 0, z],
        0.35,
      ),
    );
  // The levee: a long bank of stones with a rounded nose upstream (the fish's mouth).
  const levee: [number, number][] = [];
  const course: [number, number, number][] = [
    [-0.024, -0.1, 0.006],
    [-0.021, -0.086, 0.0125],
    [-0.018, -0.06, 0.0155],
    [-0.017, -0.02, 0.0165],
    [-0.016, 0.02, 0.0155],
    [-0.008, 0.05, 0.007],
  ];
  for (const [x, z, w] of course) levee.push([x - w, z]);
  for (const [x, z, w] of [...course].reverse()) levee.push([x + w, z]);
  const inner = levee.map(([x, z]) => [x * 0.86 - 0.0026, z * 0.93 - 0.001] as const);
  out.push(
    part(loft(levee, inner, 0.001, 0.0105), gravel),
    part(
      loft(
        inner.map(([x, z]) => [x * 0.9 - 0.0018, z * 0.97] as const),
        inner.map(([x, z]) => [x * 0.86 - 0.0025, z * 0.95] as const),
        0.01,
        0.0124,
      ),
      [122, 140, 76],
    ),
  );
  // (packed gravel within, seen while the bank is being raised)
  for (const y of [0.0054, 0.0101])
    out.push(
      part(
        loft(
          inner,
          inner.map(([x, z]) => [x * 0.99, z * 0.99] as const),
          y - 0.0008,
          y,
        ),
        C.sand,
      ),
    );
  // Baskets of stones piled along the nose and the low spillway below.
  const roll = new THREE.CylinderGeometry(0.0024, 0.0024, 0.011, 7);
  roll.rotateZ(Math.PI / 2);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (i / 8);
    out.push(
      part(
        roll,
        C.pale,
        [-0.0235 - Math.cos(a) * 0.012, 0.0036, -0.094 - Math.sin(a) * 0.011],
        a + 0.4,
      ),
    );
  }
  for (let i = 0; i < 8; i++)
    for (const k of [0, 1])
      out.push(
        part(
          roll,
          k ? gravel : C.pale,
          [-0.004 + i * 0.0044 - k * 0.002, 0.0032 + k * 0.0034, 0.056 + i * 0.0014 + k * 0.004],
          Math.PI / 2 + 0.2,
        ),
      );
  out.push(
    ...treeOf(-0.018, -0.04, 0.018, 'round', 0.0115),
    ...treeOf(-0.015, 0.006, 0.02, 'round', 0.0115),
    ...treeOf(-0.02, -0.016, 0.016, 'round', 0.0115),
  );
  // The hill cut through for the inner stream: the Precious Bottle Neck.
  const rock: RGB = [152, 122, 98];
  out.push(
    ...put(peak(0.05, 0.05, 2, { rock, foot: WOODS, flat: 0.24 }), 0.085, 0, 0.024),
    ...put(peak(0.02, 0.026, 6, { rock, foot: WOODS, flat: 0.4 }), 0.044, 0, 0.096),
    ...put(
      peak(0.074, 0.074, 5, { rock: [132, 132, 108], foot: WOODS, flat: 0.1 }),
      0.1,
      0,
      -0.096,
    ),
    ...put(
      peak(0.056, 0.092, 1, { rock: [132, 132, 108], foot: WOODS, flat: 0.06 }),
      0.036,
      0,
      -0.146,
    ),
    ...put(
      peak(0.056, 0.07, 9, { rock: [132, 132, 108], foot: WOODS, flat: 0.08 }),
      -0.136,
      0,
      -0.1,
    ),
    ...put(
      peak(0.04, 0.036, 8, { rock: [132, 132, 108], foot: WOODS, flat: 0.1 }),
      -0.156,
      0,
      -0.03,
    ),
  );
  // Temples on the hill, and the rope bridge over the fish's mouth.
  out.push(
    ...put(
      hallOf({ w: 0.022, d: 0.013, h: 0.009, bays: 3, rh: 0.0095, eave: 0.005 }),
      0.086,
      0.047,
      0.028,
      -0.5,
    ),
    ...put(
      hallOf({ w: 0.018, d: 0.011, h: 0.008, bays: 3, rh: 0.0085, eave: 0.005 }),
      0.056,
      0.02,
      0.006,
      -0.8,
    ),
    ...put(
      hallOf({ w: 0.024, d: 0.013, h: 0.009, bays: 3, rh: 0.0095, eave: 0.005 }),
      0.072,
      0.024,
      -0.05,
      -0.7,
    ),
  );
  const [a, b]: V3[] = [
    [-0.1, 0.012, -0.075],
    [0.05, 0.012, -0.075],
  ];
  const span = b![0] - a![0];
  for (let i = 0; i < 24; i++) {
    const t = (i + 0.5) / 24;
    const sag = (0.5 - Math.abs(((t * 2) % 1) - 0.5)) * -0.007;
    out.push(
      part(box(span / 24 + 0.0004, 0.0009, 0.0062), TIMBER, [a![0] + span * t, a![1] + sag, a![2]]),
    );
    if (i % 2)
      for (const s of [-1, 1])
        out.push(
          part(box(0.0007, 0.005, 0.0007), TIMBER, [
            a![0] + span * t,
            a![1] + sag,
            a![2] + s * 0.003,
          ]),
        );
  }
  for (const x of [a![0], -0.025, b![0]])
    out.push(
      ...put(
        hallOf({ w: 0.0085, d: 0.0085, h: 0.016, bays: 1, rh: 0.006, eave: 0.003, wall: TIMBER }),
        x,
        0.002,
        -0.075,
      ),
    );
  return out;
}

/** Yingxian: the great pagoda of timber, five storeys and six broad eaves. */
function fogongPagoda(): Parts {
  const wood: RGB = named([122, 78, 52], S.planks);
  const deep: RGB = named([88, 58, 42], S.planks);
  const out: Parts = [
    part(box(0.17, 0.0018, 0.17), C.court, [0, 0, 0.008]),
    part(box(0.092, 0.006, 0.086), C.stone, [0, 0, 0]),
    part(loft(ngon(8, 0.0475), ngon(8, 0.0468), 0.006, 0.0115), C.pale),
    ...stairs(0.016, 0.066, 0.0115, 0.02, 7, C.pale),
    ...stairs(0.016, 0.066, 0.0115, 0.02, 7, C.pale).map((g) => g.rotateY(Math.PI)),
  ];
  const face = (n: number, make: (i: number) => Parts, y: number) => {
    for (let i = 0; i < n; i++) out.push(...put(make(i), 0, y, 0, (i * TAU) / n));
  };
  let y = 0.0115;
  for (let i = 0; i < 5; i++) {
    const a = 0.0335 - i * 0.0031;
    const h = i ? 0.0142 : 0.0168;
    const side = a * 0.828;
    out.push(part(loft(ngon(8, a), ngon(8, a * 0.99), y, y + h), i ? wood : [170, 74, 52]));
    face(
      8,
      (k) => [
        ...posts(3, side * 0.96, 0, a + 0.0006, h, 0.0017, deep, side * 0.02),
        ...(k % 2 && !i
          ? []
          : [-1, 1].map((s) =>
              part(box(side * 0.28, h * 0.62, 0.0009), i ? [212, 178, 120] : C.shade, [
                s * side * 0.24,
                h * 0.08,
                a,
              ]),
            )),
        // Clusters of brackets under the eaves.
        ...[-0.42, 0, 0.42].map((s) =>
          part(box(0.0042, 0.0034, 0.0064), deep, [s * side, h - 0.0034, a + 0.002]),
        ),
      ],
      y,
    );
    const e = a + (i ? 0.0112 : 0.0142);
    if (!i) {
      // The lowest eave is doubled.
      out.push(
        ...skirt(ngon(8, e), ngon(8, a + 0.002), y + h - 0.0056, 0.0052, GREY, {
          lift: 0.0018,
          under: deep,
        }),
      );
      out.push(part(loft(ngon(8, a + 0.002), ngon(8, a + 0.002), y + h, y + h + 0.0048), wood));
      y += 0.0062;
    }
    out.push(
      ...skirt(
        ngon(8, e - (i ? 0 : 0.002)),
        ngon(8, a - 0.002),
        y + h - 0.0012,
        i < 4 ? 0.0052 : 0.003,
        GREY,
        { lift: 0.0022, under: deep },
      ),
    );
    y += h + 0.0034;
    if (i < 4) {
      // The hidden storey: brackets carrying a railed balcony.
      const b = a - 0.0008;
      out.push(
        part(loft(ngon(8, b - 0.002), ngon(8, b + 0.003), y, y + 0.004), deep),
        part(loft(ngon(8, b + 0.0042), ngon(8, b + 0.0042), y + 0.004, y + 0.0052), wood),
      );
      face(
        8,
        () => [
          part(box((b + 0.004) * 0.83, 0.0008, 0.0008), [176, 84, 56], [0, 0.0034, b + 0.0038]),
          ...posts(4, (b + 0.004) * 0.8, 0, b + 0.0038, 0.0036, 0.0008, [176, 84, 56]),
        ],
        y + 0.0052,
      );
      y += 0.0052;
    }
  }
  out.push(...spire(8, 0.0325, y - 0.003, 0.0205, GREY, { lift: 0.0024, under: deep }));
  y += 0.0148;
  out.push(
    part(cyl(0.0042, 0.005, 0.0035, 10), C.brick, [0, y, 0]),
    part(new THREE.SphereGeometry(0.0034, 8, 6), C.dark, [0, y + 0.0052, 0], 0, [1, 0.8, 1]),
    ...[0, 1, 2, 3, 4].map((i) =>
      part(cyl(0.0026 - i * 0.0003, 0.0026 - i * 0.0003, 0.0011, 8), C.dark, [
        0,
        y + 0.0084 + i * 0.0022,
        0,
      ]),
    ),
    part(cyl(0.0005, 0.0008, 0.025, 5), C.dark, [0, y + 0.004, 0]),
  );
  // The temple gate, side halls and a low wall on the plain.
  out.push(
    ...put(hallOf({ w: 0.036, d: 0.015, h: 0.011, step: 0.002, rh: 0.011 }), 0, 0.0018, 0.092),
  );
  for (const s of [-1, 1]) {
    out.push(
      ...put(
        hallOf({ w: 0.034, d: 0.013, h: 0.009, rh: 0.0095, step: 0.002 }),
        s * 0.07,
        0.0018,
        0.012,
        (-s * Math.PI) / 2,
      ),
      part(box(0.064, 0.006, 0.003), C.brick, [s * 0.052, 0.0018, 0.092]),
      part(box(0.003, 0.006, 0.166), C.brick, [s * 0.0845, 0.0018, 0.009]),
    );
    out.push(
      ...treeOf(s * 0.05, 0.074, 0.022, 'round', 0.0018),
      ...treeOf(s * 0.056, -0.056, 0.026, 'round', 0.0018),
    );
  }
  out.push(part(box(0.172, 0.006, 0.003), C.brick, [0, 0.0018, -0.0745]));
  return out;
}

/** Gaocheng: the brick shadow tower with its two stairs, and the long stone scale before it. */
function gaocheng(): Parts {
  const brick: RGB = named([156, 146, 130], S.brick);
  const edge: RGB = named([124, 116, 106], S.brick);
  const H = 0.05;
  const [a, b] = [0.04, 0.031];
  const out: Parts = [
    part(box(0.17, 0.0018, 0.29), C.court, [0, 0, 0.045]),
    part(box(0.162, 0.0022, 0.282), TURF, [0, 0, 0.045]),
    part(box(0.03, 0.0026, 0.2), C.court, [0, 0, 0.076]),
    part(
      loft(rect(a * 2 + 0.01, a * 2 + 0.01), rect(a * 2 + 0.009, a * 2 + 0.009), 0, 0.004),
      C.stone,
    ),
  ];
  // The tower: a sloping body, open in front by its deep upright groove.
  const g = 0.0062;
  const half = (s: number): Ring =>
    s > 0
      ? [
          [g, a],
          [a, a],
          [a, -a],
          [g, -a],
        ]
      : [
          [-a, a],
          [-g, a],
          [-g, -a],
          [-a, -a],
        ];
  const up = (r: Ring): Ring =>
    r.map(([x, z]) => [Math.abs(x) === g ? x : (x / a) * b, (z / a) * b] as const);
  for (const s of [-1, 1]) out.push(part(loft(half(s), up(half(s)), 0.003, H), brick));
  out.push(
    part(loft(rect(g * 2.02, a * 1.4), rect(g * 2.02, b * 1.4), 0.003, H), edge),
    part(box(b * 2.12, 0.0028, b * 2.12), edge, [0, H, 0]),
    part(box(b * 1.96, 0.0032, b * 1.96), C.court, [0, H, 0]),
  );
  // Two stairs winding up the flanks from the front, with brick parapets.
  for (const s of [-1, 1]) {
    const n = 9;
    const flight = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const [x, z, y] = [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t, y0 + ((y1 - y0) * (i + 1)) / n];
        const along = Math.abs(x1 - x0) > Math.abs(z1 - z0);
        const l = (along ? Math.abs(x1 - x0) : Math.abs(z1 - z0)) / n + 0.0004;
        out.push(part(box(along ? l : 0.0125, y, along ? 0.0125 : l), GRANITE, [x, 0, z]));
        const off = 0.0065;
        out.push(
          part(
            box(along ? l : 0.0018, y + 0.0042, along ? 0.0018 : l),
            edge,
            along ? [x, 0, z + off * Math.sign(z0)] : [x + off * s, 0, z],
          ),
        );
      }
    };
    flight(s * 0.013, 0.0435, s * 0.043, 0.0435, 0.002, 0.016);
    flight(s * 0.0405, 0.045, s * 0.0405, -0.044, 0.016, 0.034);
    flight(s * 0.042, -0.039, s * 0.012, -0.039, 0.034, H);
  }
  // The two small rooms on top and the bar between them.
  for (const s of [-1, 1])
    out.push(
      ...put(
        hallOf({
          w: 0.019,
          d: 0.021,
          h: 0.0105,
          bays: 1,
          rh: 0.0095,
          eave: 0.0034,
          wall: C.brick,
          post: C.brick,
          lift: 0.001,
        }),
        s * 0.0168,
        H + 0.003,
        0.008,
      ),
    );
  out.push(
    part(box(0.016, 0.0014, 0.0014), C.gold, [0, H + 0.009, 0.0185]),
    part(box(0.05, 0.0045, 0.0018), edge, [0, H + 0.0028, 0.0295]),
  );
  // The sky-measuring scale: a long stone table with two runnels of water.
  out.push(
    part(box(0.0118, 0.0062, 0.15), C.stone, [0, 0.002, 0.106]),
    part(box(0.0092, 0.0068, 0.148), GRANITE, [0, 0.002, 0.106]),
  );
  for (const s of [-1, 1])
    out.push(part(box(0.0012, 0.0072, 0.146), WATER, [s * 0.0024, 0.002, 0.106]));
  for (let i = 0; i < 16; i++)
    out.push(part(box(0.0092, 0.0071, 0.0007), C.dark, [0, 0.002, 0.036 + i * 0.0095]));
  // A courtyard wall, a gate hall and old cypresses.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.003, 0.0075, 0.29), C.lime, [s * 0.0835, 0, 0.045]),
      part(gable(0.29, 0.006, 0.003), GREY, [s * 0.0835, 0.0075, 0.045], Math.PI / 2),
    );
    for (const [x, z, h] of [
      [0.055, 0.07, 0.036],
      [0.062, 0.112, 0.032],
      [0.05, 0.15, 0.036],
      [0.066, -0.07, 0.034],
    ] as const)
      out.push(...treeOf(s * x, z, h, 'cypress', 0.002));
    out.push(
      part(box(0.062, 0.0075, 0.003), C.lime, [s * 0.0535, 0, 0.188]),
      part(gable(0.062, 0.006, 0.003), GREY, [s * 0.0535, 0.0075, 0.188]),
    );
  }
  out.push(
    part(box(0.17, 0.0075, 0.003), C.lime, [0, 0, -0.0985]),
    part(gable(0.17, 0.006, 0.003), GREY, [0, 0.0075, -0.0985]),
  );
  out.push(
    ...put(
      hallOf({ w: 0.044, d: 0.018, h: 0.011, step: 0.002, rh: 0.011, bays: 3 }),
      0,
      0.002,
      -0.076,
    ),
  );
  return out;
}

/** Haeinsa: terraces up the mountain, and at the top the long storehouses of the woodblocks. */
function haeinsa(): Parts {
  const old: RGB = named([134, 104, 76], S.planks);
  const out: Parts = [
    part(cyl(0.13, 0.132, 0.0016, 36), TURF, [0, 0, 0]),
    ...put(peak(0.07, 0.1, 2, { rock: [128, 128, 116], foot: WOODS, flat: 0.1 }), -0.03, 0, -0.148),
    ...put(
      peak(0.056, 0.076, 6, { rock: [128, 128, 116], foot: WOODS, flat: 0.1 }),
      0.056,
      0,
      -0.142,
    ),
  ];
  const step = (w: number, z0: number, z1: number, y: number) =>
    out.push(
      part(box(w, y, z0 - z1), C.stone, [0, 0, (z0 + z1) / 2]),
      part(box(w - 0.004, 0.0008, z0 - z1 - 0.004), C.court, [0, y, (z0 + z1) / 2]),
      part(box(w + 0.002, 0.0016, 0.003), C.pale, [0, y - 0.001, z0 - 0.0014]),
    );
  step(0.17, 0.082, 0.03, 0.009);
  step(0.18, 0.031, -0.016, 0.022);
  step(0.19, -0.015, -0.1, 0.037);
  out.push(
    ...stairs(0.02, 0.1, 0.009, 0.018, 4, MARBLE),
    ...stairs(0.02, 0.05, 0.013, 0.02, 6, MARBLE, 0, 0.009),
    ...stairs(0.02, 0.003, 0.015, 0.02, 7, MARBLE, 0, 0.022),
  );
  // The two great storehouses: slatted windows in two rows, large and small by turns.
  const store = (z: number, tall: 'low' | 'high'): Parts => {
    const [w, d, h] = [0.156, 0.022, 0.0172];
    const p: Parts = [
      part(box(w + 0.008, 0.0022, d + 0.008), C.stone, [0, 0, 0]),
      part(box(w, h, d), PLASTER, [0, 0.002, 0]),
      part(box(w + 0.0008, 0.0012, d + 0.0008), old, [0, 0.011, 0]),
      part(box(w + 0.0008, 0.0018, d + 0.0008), old, [0, 0.0175, 0]),
    ];
    for (const s of [-1, 1]) {
      p.push(...posts(16, w, 0.002, s * (d / 2 + 0.0004), h, 0.0018, old));
      for (let i = 0; i < 15; i++) {
        const x = ((i + 0.5) / 15 - 0.5) * w;
        if (i === 7) p.push(part(box(0.0078, 0.012, 0.0012), C.shade, [x, 0.002, s * (d / 2)]));
        else {
          const [a, b] = tall === 'low' ? [0.0066, 0.0034] : [0.0034, 0.0064];
          p.push(
            part(box(0.0062, a, 0.0012), C.shade, [x, 0.0032, s * (d / 2)]),
            part(box(0.0052, Math.min(b, 0.0048), 0.0012), C.shade, [x, 0.0125, s * (d / 2)]),
          );
          for (const k of [-1, 0, 1])
            p.push(
              part(box(0.0007, 0.0066, 0.0016), old, [
                x + k * 0.0018,
                tall === 'low' ? 0.0032 : 0.0118,
                s * (d / 2),
              ]),
            );
        }
      }
    }
    p.push(
      ...put(
        skirt(rect(w + 0.018, d + 0.02), rect(w * 0.9, 0.001), 0, 0.0155, GREY, {
          k: 8,
          rows: 4,
          lift: 0.0022,
          under: old,
        }),
        0,
        h + 0.002,
        0,
      ),
      part(box(w * 0.92, 0.0018, 0.0026), GREY, [0, h + 0.0172, 0]),
    );
    return put(p, 0, 0.037, z);
  };
  out.push(...store(-0.035, 'low'), ...store(-0.079, 'high'));
  for (const s of [-1, 1])
    out.push(
      ...put(
        hallOf({
          w: 0.016,
          d: 0.012,
          h: 0.0115,
          bays: 2,
          rh: 0.009,
          eave: 0.004,
          post: old,
          wall: old,
          step: 0.002,
        }),
        s * 0.076,
        0.037,
        -0.057,
        Math.PI / 2,
      ),
    );
  // Main hall, side halls, stone pagoda and gate below.
  out.push(
    ...put(hallOf({ w: 0.05, d: 0.022, h: 0.014, step: 0.003, rh: 0.015 }), 0, 0.022, 0.0),
    ...put(
      hallOf({ w: 0.036, d: 0.013, h: 0.0095, step: 0.002, rh: 0.01 }),
      -0.062,
      0.022,
      0.012,
      0.3,
    ),
    ...put(
      hallOf({ w: 0.036, d: 0.013, h: 0.0095, step: 0.002, rh: 0.01 }),
      0.062,
      0.022,
      0.012,
      -0.3,
    ),
    ...put(hallOf({ w: 0.042, d: 0.015, h: 0.011, step: 0.002, rh: 0.012 }), 0, 0.009, 0.066),
    ...put(
      hallOf({ w: 0.034, d: 0.013, h: 0.0095, step: 0.002, rh: 0.01, bays: 3 }),
      -0.06,
      0.009,
      0.056,
    ),
    ...put(
      hallOf({ w: 0.034, d: 0.013, h: 0.0095, step: 0.002, rh: 0.01, bays: 3 }),
      0.06,
      0.009,
      0.056,
    ),
  );
  for (let i = 0; i < 3; i++)
    out.push(
      part(box(0.006 - i * 0.001, 0.003, 0.006 - i * 0.001), MARBLE, [
        0.03,
        0.009 + i * 0.0042,
        0.044,
      ]),
      part(box(0.0092 - i * 0.0014, 0.0012, 0.0092 - i * 0.0014), C.pale, [
        0.03,
        0.012 + i * 0.0042,
        0.044,
      ]),
    );
  for (const [x, z, h] of [
    [-0.098, 0.05, 0.036],
    [0.1, 0.044, 0.038],
    [-0.105, 0.012, 0.04],
    [0.108, 0.008, 0.036],
    [-0.108, -0.034, 0.042],
    [0.112, -0.04, 0.04],
    [-0.05, 0.098, 0.032],
    [0.056, 0.1, 0.034],
    [-0.088, 0.08, 0.03],
    [0.09, 0.076, 0.03],
  ] as const)
    out.push(
      part(cyl(0.0012, 0.0018, h * 0.4, 5), TRUNK, [x, 0, z]),
      part(cone(h * 0.24, h * 0.5, 7), WOODS, [x, h * 0.2, z]),
      part(cone(h * 0.18, h * 0.42, 7), WOODS, [x, h * 0.52, z], 0.4),
    );
  return out;
}

/** Kaifeng: the thin thirteen-storeyed tower of glazed brick, dark as iron. */
function ironPagoda(): Parts {
  const iron: RGB = named([104, 70, 54], S.brick);
  const lit: RGB = named([128, 88, 64], S.brick);
  const eave: RGB = named([92, 82, 62], S.tiles);
  const out: Parts = [
    part(box(0.13, 0.0018, 0.13), C.court, [0, 0, 0.004]),
    part(loft(ngon(8, 0.03), ngon(8, 0.029), 0, 0.0045), C.pale),
    ...stairs(0.01, 0.038, 0.0045, 0.01, 3, C.pale),
  ];
  let y = 0.0045;
  for (let i = 0; i < 13; i++) {
    const a = 0.0178 - i * 0.00068;
    const h = 0.0116 - i * 0.00026 + (i ? 0 : 0.003);
    out.push(part(loft(ngon(8, a), ngon(8, a * 0.985), y, y + h), i % 2 ? iron : lit));
    for (let k = 0; k < 8; k++)
      out.push(
        ...put(
          [
            part(box(0.0013, h, 0.0013), eave, [a * 0.414, 0, a - 0.0002]),
            ...((k + i) % 2
              ? []
              : [part(box(a * 0.26, h * 0.5, 0.0009), C.shade, [0, h * 0.14, a])]),
          ],
          0,
          y,
          0,
          (k * TAU) / 8,
        ),
      );
    y += h;
    out.push(
      ...skirt(ngon(8, a + 0.0046), ngon(8, a * 0.95), y - 0.0008, 0.0028, eave, {
        k: 2,
        rows: 1,
        lift: 0.001,
        under: lit,
      }),
    );
    y += 0.0016;
  }
  out.push(
    ...spire(8, 0.0128, y - 0.001, 0.0115, eave, { k: 2, rows: 3, lift: 0.0012, under: iron }),
    part(new THREE.SphereGeometry(0.0028, 8, 6), C.copper, [0, y + 0.0112, 0], 0, [1, 1.3, 1]),
    part(cone(0.0011, 0.007, 6), C.copper, [0, y + 0.0138, 0]),
  );
  out.push(
    ...put(hallOf({ w: 0.046, d: 0.018, h: 0.012, step: 0.0025, rh: 0.0125 }), 0, 0.0018, -0.042),
    ...put(
      hallOf({ w: 0.028, d: 0.012, h: 0.0095, step: 0.002, rh: 0.0095, bays: 3 }),
      0,
      0.0018,
      0.062,
    ),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.05, 0.0068, 0.0028), VERMILION, [s * 0.0395, 0, 0.0645]),
      part(gable(0.052, 0.006, 0.0026), GREY, [s * 0.0395, 0.0068, 0.0645]),
    );
    out.push(
      part(box(0.0028, 0.0068, 0.128), VERMILION, [s * 0.0635, 0, 0.004]),
      part(gable(0.128, 0.006, 0.0026), GREY, [s * 0.0635, 0.0068, 0.004], Math.PI / 2),
    );
    for (const [x, z] of [
      [0.044, 0.04],
      [0.048, -0.004],
      [0.046, -0.044],
    ] as const)
      out.push(...treeOf(s * x, z, 0.025, 'round', 0.0018));
  }
  out.push(
    part(box(0.13, 0.0068, 0.0028), VERMILION, [0, 0, -0.0595]),
    part(gable(0.13, 0.006, 0.0026), GREY, [0, 0.0068, -0.0595]),
  );
  return out;
}

/** Itsukushima: halls and roofed galleries on posts over the tide, and the great gate in the sea. */
function itsukushima(): Parts {
  const bark: RGB = named([112, 84, 62], S.thatch);
  const deck: RGB = named([176, 132, 92], S.planks);
  const out: Parts = [
    part(cyl(0.16, 0.162, 0.0018, 44), [214, 200, 160], [0, 0, 0], 0, [1, 1, 0.92]),
    part(cyl(0.152, 0.152, 0.0024, 44), WATER, [0, 0, 0.006], 0, [1, 1, 0.9]),
    part(cyl(0.11, 0.114, 0.0044, 36), [206, 190, 148], [0, 0, -0.092], 0, [1.18, 1, 0.42]),
    ...put(
      peak(0.105, 0.082, 4, { rock: [118, 122, 92], foot: WOODS, flat: 0.1 }),
      -0.012,
      0,
      -0.118,
    ),
    ...put(peak(0.066, 0.046, 8, { rock: [118, 122, 92], foot: WOODS, flat: 0.12 }), 0.09, 0, -0.1),
  ];
  const Y = 0.0085;
  const plat = (x: number, z: number, w: number, d: number) => {
    out.push(part(box(w, 0.0014, d), deck, [x, Y - 0.0014, z]));
    const [n, m] = [Math.max(2, Math.round(w / 0.014)), Math.max(2, Math.round(d / 0.014))];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++)
        if (!i || !j || i === n - 1 || j === m - 1)
          out.push(
            part(box(0.0016, Y, 0.0016), VERMILION, [
              x + (i / (n - 1) - 0.5) * (w - 0.003),
              0,
              z + (j / (m - 1) - 0.5) * (d - 0.003),
            ]),
          );
  };
  const hall = (x: number, z: number, w: number, d: number, h: number, rh: number) => {
    plat(x, z, w + 0.012, d + 0.012);
    out.push(
      ...put(
        hallOf({
          w,
          d,
          h,
          rh,
          roof: bark,
          eave: 0.008,
          bays: Math.max(3, Math.round(w / 0.011)),
          door: [96, 118, 92],
          lift: 0.0022,
        }),
        x,
        Y,
        z,
      ),
    );
  };
  /** A gallery on posts, open on both sides. */
  const walk = (x: number, z: number, l: number, along: 'x' | 'z') => {
    plat(x, z, along === 'x' ? l : 0.011, along === 'x' ? 0.011 : l);
    const n = Math.max(2, Math.round(l / 0.013));
    const p: Parts = [];
    for (const s of [-1, 1])
      p.push(
        ...posts(n, l - 0.002, 0, s * 0.0044, 0.0085, 0.0015, VERMILION),
        part(box(l, 0.0008, 0.0007), VERMILION, [0, 0.0026, s * 0.0044]),
      );
    p.push(part(gable(l + 0.002, 0.0158, 0.0056), bark, [0, 0.0082, 0]));
    out.push(...put(p, x, Y, z, along === 'x' ? 0 : Math.PI / 2));
  };
  hall(0, -0.052, 0.06, 0.03, 0.0125, 0.02);
  hall(0, -0.018, 0.04, 0.018, 0.0105, 0.0135);
  hall(0.084, -0.024, 0.024, 0.02, 0.0095, 0.013);
  hall(-0.084, -0.05, 0.03, 0.016, 0.0095, 0.012);
  walk(0.054, -0.036, 0.044, 'x');
  walk(0.108, -0.045, 0.034, 'z');
  walk(-0.052, -0.026, 0.05, 'x');
  walk(-0.077, -0.004, 0.044, 'z');
  walk(-0.097, 0.013, 0.03, 'x');
  walk(0.066, 0.002, 0.034, 'z');
  // The open stage before the hall, its tongue of planks towards the gate, stone lanterns.
  plat(0, 0.012, 0.062, 0.028);
  plat(0, 0.034, 0.014, 0.018);
  plat(0, 0.01, 0.018, 0.016);
  out.push(
    part(box(0.018, 0.003, 0.016), VERMILION, [0, Y, 0.011]),
    part(box(0.0172, 0.0032, 0.0152), deck, [0, Y, 0.011]),
  );
  for (const x of [-0.026, -0.016, 0.016, 0.026])
    out.push(
      part(cyl(0.0008, 0.001, 0.0046, 5), C.dark, [x, Y, 0.022]),
      part(cone(0.0022, 0.0022, 6), C.dark, [x, Y + 0.0046, 0.022]),
    );
  // The gate: two great trunks, each held by four-square lesser legs, under a double lintel.
  const g: Parts = [];
  const H = 0.052;
  for (const s of [-1, 1]) {
    g.push(
      part(cyl(0.0026, 0.0034, H, 9), VERMILION, [s * 0.021, 0, 0], 0, [1, 1, 1], 0, s * 0.03),
    );
    for (const z of [-1, 1])
      g.push(
        part(box(0.003, H * 0.62, 0.003), VERMILION, [s * 0.021, 0, z * 0.0125]),
        part(box(0.0046, 0.0012, 0.0046), bark, [s * 0.021, H * 0.62, z * 0.0125]),
      );
    for (const y of [0.24, 0.5])
      g.push(part(box(0.0018, 0.0022, 0.03), VERMILION, [s * 0.021, H * y, 0]));
  }
  g.push(
    part(box(0.054, 0.0028, 0.0022), VERMILION, [0, H * 0.72, 0]),
    part(box(0.0052, H * 0.15, 0.0014), C.gold, [0, H * 0.78, 0]),
  );
  const beam = (w: number, h: number, d: number, up: number): THREE.BufferGeometry => {
    const b = new THREE.BoxGeometry(w, h, d, 8, 1, 1);
    const p = b.getAttribute('position');
    for (let i = 0; i < p.count; i++)
      p.setY(i, p.getY(i) + h / 2 + up * Math.abs((2 * p.getX(i)) / w) ** 2.4);
    b.computeVertexNormals();
    return b;
  };
  g.push(
    part(beam(0.066, 0.0032, 0.0036, 0.0036), VERMILION, [0, H * 0.94, 0]),
    part(beam(0.072, 0.002, 0.0062, 0.0042), bark, [0, H, 0]),
  );
  out.push(...put(g, 0, 0.002, 0.092));
  for (const [x, z, h] of [
    [-0.07, -0.082, 0.034],
    [0.06, -0.078, 0.032],
    [0.116, -0.07, 0.03],
    [-0.118, -0.068, 0.03],
  ] as const)
    out.push(...pine(x, z, h, 0.004));
  return out;
}

/** Izumo: the shrine hall high on nine bundled pillars, its stair running down to the ground. */
function izumo(): Parts {
  const cedar: RGB = named([168, 124, 82], S.planks);
  const dark: RGB = named([120, 86, 58], S.planks);
  const trunk: RGB = named([152, 100, 66], S.planks);
  const thatch: RGB = named([136, 112, 84], S.thatch);
  const H = 0.094;
  const z0 = -0.052;
  const out: Parts = [
    part(cyl(0.135, 0.137, 0.0016, 36), TURF, [0, 0, 0.012], 0, [0.86, 1, 1]),
    part(box(0.1, 0.0026, 0.1), [206, 198, 180], [0, 0, -0.05]),
    part(box(0.016, 0.0024, 0.13), [206, 198, 180], [0, 0, 0.06]),
    ...put(
      peak(0.074, 0.074, 3, { rock: [104, 118, 82], foot: WOODS, flat: 0.12 }),
      -0.046,
      0,
      -0.112,
    ),
    ...put(
      peak(0.066, 0.06, 7, { rock: [104, 118, 82], foot: WOODS, flat: 0.12 }),
      0.052,
      0,
      -0.112,
    ),
  ];
  // Nine pillars, each three trunks bound with iron.
  for (const x of [-1, 0, 1])
    for (const z of [-1, 0, 1]) {
      const [px, pz] = [x * 0.0195, z0 + z * 0.0195];
      for (let k = 0; k < 3; k++) {
        const t = (k * TAU) / 3 + Math.PI;
        out.push(
          part(cyl(0.0015, 0.0017, H, 7), trunk, [
            px + Math.sin(t) * 0.0015,
            0,
            pz + Math.cos(t) * 0.0015,
          ]),
        );
      }
      for (const y of [0.25, 0.6])
        out.push(part(cyl(0.0034, 0.0034, 0.0012, 9), C.shade, [px, H * y, pz]));
    }
  for (const y of [0.4, 0.9])
    for (const s of [-1, 1])
      out.push(
        part(box(0.042, 0.0014, 0.0014), dark, [0, H * y, z0 + s * 0.0195]),
        part(box(0.0014, 0.0014, 0.042), dark, [s * 0.0195, H * y + 0.001, z0]),
      );
  // Veranda, walls, and the thick gabled roof with crossed finials, its gable to the front.
  const top: Parts = [part(box(0.058, 0.0026, 0.058), cedar, [0, 0, 0])];
  for (const s of [-1, 1]) {
    top.push(
      ...posts(9, 0.056, 0.0026, s * 0.028, 0.0052, 0.0009, dark),
      ...posts(9, 0.056, 0.0026, 0, 0.0052, 0.0009, dark, s * 0.028, 'z'),
    );
    top.push(
      part(box(0.057, 0.0009, 0.0011), dark, [0, 0.0076, s * 0.028]),
      part(box(0.0011, 0.0009, 0.057), dark, [s * 0.028, 0.0076, 0]),
    );
  }
  top.push(
    part(box(0.037, 0.0185, 0.037), cedar, [0, 0.0026, 0]),
    ...posts(3, 0.037, 0.0026, 0.0188, 0.0185, 0.0026, dark),
    ...posts(3, 0.037, 0.0026, -0.0188, 0.0185, 0.0026, dark),
    part(box(0.011, 0.0125, 0.001), C.shade, [0.0088, 0.0026, 0.0188]),
  );
  const roof = gable(0.054, 0.058, 0.0275);
  top.push(
    part(roof, thatch, [0, 0.0185, 0], Math.PI / 2),
    part(gable(0.0546, 0.044, 0.0195), PLASTER, [0, 0.019, 0], Math.PI / 2),
    part(box(0.004, 0.0024, 0.056), dark, [0, 0.0455, 0]),
  );
  for (const z of [-1, 1])
    for (const s of [-1, 1])
      top.push(
        part(
          box(0.0016, 0.017, 0.0022),
          dark,
          [s * -0.0036, 0.0425, z * 0.0255],
          0,
          [1, 1, 1],
          0,
          s * -0.6,
        ),
      );
  for (const z of [-0.6, 0, 0.6])
    top.push(
      part(
        cyl(0.0014, 0.0014, 0.012, 7),
        dark,
        [-0.006, 0.0492, z * 0.0255],
        0,
        [1, 1, 1],
        0,
        -Math.PI / 2,
      ),
    );
  out.push(...put(top, 0, H, z0));
  // The hundred-metre stair of the tradition, on its own rows of posts.
  const [za, zb] = [z0 + 0.029, 0.112];
  const n = 34;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    out.push(
      part(box(0.0135, 0.0016, (zb - za) / n + 0.0008), i % 2 ? cedar : dark, [
        0,
        H * (1 - t) + 0.001,
        za + (zb - za) * t,
      ]),
    );
  }
  const slope = Math.atan2(H, zb - za);
  const len = Math.hypot(H, zb - za);
  for (const s of [-1, 1]) {
    out.push(
      part(
        box(0.0012, 0.0014, len),
        dark,
        [s * 0.007, H / 2 + 0.0066, (za + zb) / 2],
        0,
        [1, 1, 1],
        slope,
      ),
    );
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      out.push(
        part(cyl(0.0014, 0.0016, H * (1 - t), 7), trunk, [s * 0.0058, 0, za + (zb - za) * t]),
      );
    }
    for (let i = 0; i < 12; i++)
      out.push(
        part(box(0.0009, 0.0058, 0.0009), dark, [
          s * 0.007,
          H * (1 - (i + 0.5) / 12),
          za + ((zb - za) * (i + 0.5)) / 12,
        ]),
      );
  }
  // Sacred fence, side halls, the gate of approach.
  for (const s of [-1, 1]) {
    out.push(
      ...posts(17, 0.1, 0, -0.0, 0.0068, 0.0013, dark, s * 0.05, 'z').map((g) =>
        g.translate(0, 0, -0.05),
      ),
      part(box(0.0012, 0.0012, 0.1), dark, [s * 0.05, 0.005, -0.05]),
    );
    out.push(
      ...posts(7, 0.036, 0, 0.0, 0.0068, 0.0013, dark, s * 0.032),
      part(box(0.036, 0.0012, 0.0012), dark, [s * 0.032, 0.005, 0]),
    );
    out.push(
      ...put(
        [
          part(box(0.013, 0.008, 0.03), cedar, [0, 0, 0]),
          part(gable(0.034, 0.02, 0.0095), thatch, [0, 0.008, 0], Math.PI / 2),
        ],
        s * 0.075,
        0,
        0.012,
      ),
    );
    out.push(
      ...pine(s * 0.036, 0.05, 0.034),
      ...pine(s * 0.05, 0.084, 0.03),
      ...pine(s * 0.03, 0.112, 0.028),
      part(cyl(0.0014, 0.0017, 0.027, 7), dark, [s * 0.0115, 0, 0.131]),
    );
  }
  out.push(
    part(box(0.034, 0.0022, 0.0026), dark, [0, 0.026, 0.131]),
    part(box(0.026, 0.0016, 0.0016), dark, [0, 0.0205, 0.131]),
  );
  return out;
}

/** Kamakura: the great bronze seated figure within its open-fronted hall. */
function kamakura(): Parts {
  const bronze: RGB = [106, 128, 108];
  const out: Parts = [
    part(cyl(0.13, 0.132, 0.0016, 36), TURF, [0, 0, 0.006]),
    part(box(0.13, 0.002, 0.125), C.court, [0, 0, 0.012]),
    part(box(0.018, 0.0026, 0.05), GRANITE, [0, 0, 0.098]),
    ...put(
      peak(0.062, 0.056, 5, { rock: [110, 120, 84], foot: WOODS, flat: 0.12 }),
      -0.05,
      0,
      -0.118,
    ),
    ...put(
      peak(0.058, 0.046, 2, { rock: [110, 120, 84], foot: WOODS, flat: 0.12 }),
      0.054,
      0,
      -0.116,
    ),
  ];
  const [w, d, h] = [0.116, 0.07, 0.074];
  const zc = -0.012;
  const zf = zc + d / 2;
  out.push(
    part(box(w + 0.016, 0.0055, d + 0.016), GRANITE, [0, 0, zc]),
    ...stairs(0.03, zf + 0.018, 0.0055, 0.01, 3, C.pale),
  );
  out.push(part(box(w, h, 0.002), PLASTER, [0, 0.0055, zc - d / 2]));
  for (const s of [-1, 1]) {
    out.push(part(box(0.002, h, d), PLASTER, [(s * w) / 2, 0.0055, zc]));
    out.push(...posts(5, d, 0.0055, zc, h, 0.0034, VERMILION, (s * w) / 2, 'z'));
    out.push(
      part(cyl(0.0024, 0.0024, h, 9), VERMILION, [s * 0.036, 0.0055, zf]),
      part(box(0.022, 0.0016, 0.0012), VERMILION, [s * 0.047, 0.028, zf]),
      part(box(0.02, 0.0225, 0.0008), C.wood, [s * 0.047, 0.0055, zf - 0.0004]),
    );
    out.push(part(box(0.0024, 0.0024, d), VERMILION, [(s * w) / 2, 0.0055 + h * 0.52, zc]));
  }
  out.push(
    ...posts(7, w, 0.0055, zc - d / 2 - 0.001, h, 0.0032, VERMILION),
    part(box(w + 0.002, 0.0046, 0.0036), VERMILION, [0, 0.0055 + h - 0.004, zf]),
    part(box(w + 0.002, 0.0022, 0.003), C.gold, [0, 0.0055 + h - 0.0064, zf]),
  );
  // Roof: one broad tiled hip-and-gable, high enough to show the figure's face.
  out.push(
    ...put(irimoya(w + 0.026, d + 0.012, 0.042, GREY, { lift: 0.005 }), 0, 0.0055 + h, zc - 0.006),
  );
  out.push(
    part(cyl(0.028, 0.029, 0.0055, 20), GRANITE, [0, 0.0055, zf - 0.014], 0, [1, 1, 0.62]),
    ...put(seated(0.052, bronze, [84, 104, 90]), 0, 0.011, zf - 0.014),
  );
  out.push(part(cyl(0.0022, 0.0016, 0.003, 8), C.copper, [0, 0.0055, zf + 0.006]));
  // A gate, lanterns, trees, a bell house.
  out.push(
    ...put(
      hallOf({ w: 0.03, d: 0.013, h: 0.012, bays: 3, rh: 0.011, step: 0.0015, open: true }),
      0,
      0.0016,
      0.112,
    ),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(cyl(0.0011, 0.0014, 0.007, 6), C.dark, [s * 0.017, 0.002, 0.058]),
      part(cone(0.0034, 0.003, 6), C.dark, [s * 0.017, 0.009, 0.058]),
      part(box(0.046, 0.006, 0.0024), C.lime, [s * 0.0385, 0, 0.112]),
      part(gable(0.046, 0.0055, 0.0024), GREY, [s * 0.0385, 0.006, 0.112]),
    );
    out.push(
      ...pine(s * 0.055, 0.06, 0.032),
      ...pine(s * 0.084, 0.03, 0.034),
      ...pine(s * 0.082, 0.078, 0.028),
      ...treeOf(s * 0.092, -0.024, 0.03),
    );
  }
  return out;
}

/** A cliff face: columns of rough rock along x with a level top, its front at z = 0. */
export function cliff(
  w: number,
  d: number,
  h: number,
  c: RGB,
  seed: number,
  green: RGB = WOODS,
): Parts {
  const [N, M] = [24, 6];
  const noise = (i: number, j: number) => {
    const v = Math.sin(i * 12.9898 + j * 78.233 + seed * 3.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const P = (i: number, j: number): V3 => {
    const t = i / N;
    const u = j / M;
    const end = Math.min(1, Math.min(t, 1 - t) * 7);
    return [
      (t - 0.5) * w * (1 - u * 0.05),
      h * u * (0.55 + 0.45 * end) * (0.94 + 0.08 * noise(i, 9)),
      0.012 * (1 - u) + (noise(i, j) - 0.5) * 0.008 - (1 - end) * d * 0.55,
    ];
  };
  const [face, top]: [V3[], V3[]] = [[], []];
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < M; j++) {
      const [a, b, e, f] = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
      face.push(a, b, e, a, e, f);
    }
    const [a, b] = [P(i, M), P(i + 1, M)];
    const m = (p: V3): V3 => [p[0], p[1] + h * 0.07, p[2] - d * 0.34];
    const q = (p: V3): V3 => [p[0] * 1.06, 0, -d];
    top.push(a, b, m(b), a, m(b), m(a), m(a), m(b), q(b), m(a), q(b), q(a));
  }
  for (const [i, s] of [
    [0, 1],
    [N, -1],
  ] as const)
    for (let j = 0; j < M; j++) {
      const [a, b] = [P(i, j), P(i, j + 1)];
      const e: V3 = [P(i, 0)[0] * 1.06, 0, -d];
      if (s > 0) top.push(a, b, e);
      else top.push(b, a, e);
    }
  const skin = (t: V3[], col: RGB) => {
    const g = part(mesh(t), col);
    const srf = g.getAttribute('surf') as THREE.BufferAttribute;
    (srf.array as Float32Array).fill(S.land);
    return g;
  };
  return [skin(face, c), skin(top, green)];
}

/** Leshan: the giant seated figure in the red river cliff, galleries and a great roof about it. */
function leshan(): Parts {
  const red: RGB = [168, 108, 82];
  const skin: RGB = [186, 136, 106];
  const H = 0.118;
  const out: Parts = [
    part(cyl(0.142, 0.144, 0.0014, 40), TURF, [0, 0, 0.012]),
    part(box(0.25, 0.0022, 0.062), WATER, [0, 0, 0.066]),
    ...cliff(0.1, 0.08, H * 0.96, red, 2).map((g) => g.translate(-0.078, 0, 0)),
    ...cliff(0.1, 0.08, H, red, 5).map((g) => g.translate(0.078, 0, 0)),
    part(box(0.075, H * 0.98, 0.04), red, [0, 0, -0.045]),
    part(box(0.078, 0.004, 0.05), WOODS, [0, H * 0.98, -0.048]),
  ];
  // The figure: feet at the river, hands on its knees, its head level with the clifftop.
  const f: Parts = [];
  const ball = (r: V3, p: V3, c: RGB = skin, seg = 12) =>
    f.push(part(new THREE.SphereGeometry(1, seg, 8), c, p, 0, r));
  f.push(
    part(box(0.052, 0.006, 0.026), red, [0, 0, 0.018]),
    part(box(0.046, 0.044, 0.022), skin, [0, 0.004, -0.012]),
  );
  for (const s of [-1, 1]) {
    f.push(
      part(cyl(0.0078, 0.0064, 0.04, 10), skin, [s * 0.0125, 0.006, 0.013]),
      part(box(0.0092, 0.0036, 0.013), skin, [s * 0.0125, 0.006, 0.019]),
    );
    ball([0.0088, 0.0082, 0.017], [s * 0.0135, 0.046, 0.003]);
    ball([0.0066, 0.0205, 0.0078], [s * 0.0225, 0.066, -0.009]);
    ball([0.0052, 0.0058, 0.0135], [s * 0.0185, 0.0545, 0.004]);
    ball([0.0052, 0.0028, 0.006], [s * 0.0145, 0.0545, 0.015]);
    ball([0.0022, 0.0075, 0.003], [s * 0.0108, 0.0985, -0.006], skin, 6);
  }
  f.push(part(box(0.02, 0.036, 0.008), [164, 116, 90], [0, 0.006, 0.006]));
  f.push(part(cyl(0.0168, 0.019, 0.04, 14), skin, [0, 0.044, -0.01], 0, [1, 1, 0.66]));
  ball([0.0245, 0.014, 0.0135], [0, 0.0815, -0.0105]);
  f.push(part(cyl(0.0068, 0.0078, 0.009, 10), skin, [0, 0.0895, -0.008]));
  ball([0.0108, 0.0142, 0.0114], [0, 0.1025, -0.004]);
  ball([0.0118, 0.0096, 0.0118], [0, 0.1085, -0.0068], [118, 86, 70]);
  ball([0.0056, 0.005, 0.0056], [0, 0.1172, -0.0065], [118, 86, 70], 8);
  out.push(...f);
  // Timber galleries against the rock on both sides, tier over tier, and the roof above the head.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const y = 0.006 + i * 0.0182;
      const w = 0.0155 - i * 0.0004;
      out.push(
        part(box(w, 0.0012, 0.026), TIMBER, [s * 0.0375, y, 0.004]),
        ...posts(3, w * 0.9, y, 0.016, 0.0128, 0.0014, VERMILION, s * 0.0375),
        part(box(w * 0.9, 0.0008, 0.0008), VERMILION, [s * 0.0375, y + 0.0044, 0.0166]),
      );
      out.push(
        ...put(
          skirt(rect(w + 0.0085, 0.036), rect(w * 0.8, 0.016), 0, 0.0046, GREY, {
            lift: 0.0014,
            k: 4,
            rows: 1,
          }),
          s * 0.0375,
          y + 0.0128,
          0.002,
        ),
      );
    }
  }
  out.push(
    part(box(0.09, 0.0028, 0.024), TIMBER, [0, 0.1155, -0.0275]),
    ...posts(9, 0.088, 0.118, -0.0155, 0.0105, 0.0018, VERMILION),
    part(box(0.086, 0.0105, 0.018), PLASTER, [0, 0.118, -0.0275]),
  );
  out.push(
    ...put(irimoya(0.108, 0.036, 0.025, GREY, { lift: 0.0044 }), 0, 0.128, -0.0265),
    part(cone(0.0022, 0.007, 7), C.gold, [0, 0.153, -0.0265]),
  );
  // The temple on the hill, woods, boats on the meeting rivers.
  out.push(
    ...put(
      hallOf({ w: 0.036, d: 0.016, h: 0.011, rh: 0.012, step: 0.002 }),
      0.082,
      H + 0.002,
      -0.028,
    ),
    ...put(
      hallOf({ w: 0.024, d: 0.013, h: 0.009, rh: 0.01, step: 0.002, bays: 3 }),
      -0.074,
      H * 0.965,
      -0.026,
    ),
  );
  for (const [x, z, h] of [
    [-0.1, -0.03, 0.024],
    [-0.05, -0.022, 0.022],
    [0.052, -0.02, 0.022],
    [0.108, -0.03, 0.024],
    [-0.088, -0.016, 0.018],
    [0.112, -0.012, 0.016],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', H * 0.95));
  for (const [x, z, r] of [
    [-0.06, 0.066, 0.2],
    [0.05, 0.078, -0.3],
    [0.094, 0.056, 0.1],
  ] as const)
    out.push(...put(boat(0.022), x, 0.0022, z, r));
  return out;
}

/** A river boat with a mat roof, along x. */
export const boat = (l: number, sail?: RGB): Parts => {
  const hull = loft(
    [
      [-l * 0.36, l * 0.1],
      [l * 0.36, l * 0.1],
      [l * 0.42, 0],
      [l * 0.36, -l * 0.1],
      [-l * 0.36, -l * 0.1],
      [-l * 0.42, 0],
    ],
    [
      [-l * 0.46, l * 0.13],
      [l * 0.44, l * 0.13],
      [l * 0.54, 0],
      [l * 0.44, -l * 0.13],
      [-l * 0.46, -l * 0.13],
      [-l * 0.54, 0],
    ],
    0,
    l * 0.14,
  );
  const out: Parts = [part(hull, C.wood)];
  if (sail)
    out.push(
      part(cyl(l * 0.012, l * 0.018, l * 0.86, 5), C.wood, [0, 0, 0]),
      part(box(l * 0.03, l * 0.62, l * 0.46), sail, [l * 0.03, l * 0.22, 0], 0.5),
    );
  else
    out.push(
      part(
        cyl(l * 0.12, l * 0.12, l * 0.42, 8),
        C.thatch,
        [-l * 0.21, l * 0.14, 0],
        0,
        [1, 1, 1],
        0,
        -Math.PI / 2,
      ),
    );
  return out;
};

/** Longmen: the honeycombed limestone cliff over the Yi, with the great open terrace of figures. */
function longmen(): Parts {
  const lime: RGB = [176, 170, 156];
  const carved: RGB = [208, 198, 176];
  const H = 0.078;
  const out: Parts = [
    part(box(0.31, 0.0016, 0.13), TURF, [0, 0, 0.026]),
    part(box(0.31, 0.0024, 0.046), WATER, [0, 0, 0.064]),
    part(box(0.31, 0.003, 0.012), C.court, [0, 0, 0.034]),
    ...cliff(0.13, 0.08, H * 0.92, lime, 3).map((g) => g.translate(-0.092, 0, 0)),
    ...cliff(0.13, 0.08, H, lime, 8).map((g) => g.translate(0.092, 0, 0)),
    part(box(0.128, H * 0.99, 0.02), lime, [0, 0, -0.056]),
    part(loft(rect(0.13, 0.03), rect(0.08, 0.004), H * 0.99, H * 1.1), WOODS, [0, 0, -0.06]),
  ];
  // Side walls of the open terrace, its floor and the stair up from the river road.
  const yf = 0.02;
  out.push(
    part(box(0.074, yf, 0.056), lime, [0, 0, -0.026]),
    part(box(0.07, 0.0008, 0.05), C.court, [0, yf, -0.026]),
    ...stairs(0.018, 0.026, yf, 0.026, 10, C.pale),
  );
  for (const s of [-1, 1]) out.push(part(box(0.006, H * 0.86, 0.044), lime, [s * 0.038, 0, -0.03]));
  // The great figure before its flame, disciples, bodhisattvas and guardians beside it.
  out.push(
    part(cyl(0.014, 0.0145, 0.0055, 8), carved, [0, yf, -0.037], 0, [1, 1, 0.8]),
    part(
      new THREE.CylinderGeometry(0.0165, 0.0165, 0.0016, 18).rotateX(Math.PI / 2),
      carved,
      [0, yf + 0.038, -0.045],
      0,
      [1, 1.34, 1],
    ),
    ...put(seated(0.043, carved, [150, 142, 126]), 0, yf + 0.0052, -0.036),
  );
  const stand = (x: number, z: number, h: number, crown: boolean, rot: number) =>
    out.push(
      ...put(
        [
          part(cyl(h * 0.17, h * 0.2, h * 0.12, 8), carved, [0, 0, 0]),
          part(cyl(h * 0.1, h * 0.135, h * 0.42, 8), carved, [0, h * 0.1, 0]),
          part(
            new THREE.SphereGeometry(h * 0.13, 8, 6),
            carved,
            [0, h * 0.62, 0],
            0,
            [1.1, 1.3, 0.8],
          ),
          part(new THREE.SphereGeometry(h * 0.08, 8, 6), carved, [0, h * 0.84, 0], 0, [1, 1.2, 1]),
          part(cyl(h * 0.05, h * 0.08, h * (crown ? 0.12 : 0.03), 7), carved, [0, h * 0.9, 0]),
        ],
        x,
        yf,
        z,
        rot,
      ),
    );
  for (const s of [-1, 1]) {
    stand(s * 0.0185, -0.043, 0.027, false, 0);
    stand(s * 0.0262, -0.036, 0.03, true, s * -0.4);
    stand(s * 0.0305, -0.022, 0.029, true, s * -1);
    stand(s * 0.032, -0.011, 0.027, false, s * -1.3);
  }
  // Niches and caves of many sizes on both sides.
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 88; i++) {
    const r = (k: number) => {
      const v = Math.sin(i * 91.7 + k * 47.3) * 43758.5453;
      return v - Math.floor(v);
    };
    const s = i % 2 ? 1 : -1;
    const x = s * (0.047 + r(1) * 0.088);
    const y = 0.005 + r(2) * (H * 0.74) * (Math.abs(x) > 0.12 ? 0.6 : 1);
    const w = i < 10 ? 0.0115 : 0.0032 + r(3) * 0.0044;
    if (
      spots.some(
        ([a, b, c]) => Math.abs(a - x) < (c + w) * 0.62 && Math.abs(b - y) < (c + w) * 0.75,
      )
    )
      continue;
    spots.push([x, y, w]);
    const z = 0.011 * (1 - y / H) + 0.002;
    const tall = w * 1.2;
    out.push(
      part(box(w * 1.22, tall * 1.14, 0.006), carved, [x, y - tall * 0.05, z - 0.0022]),
      part(box(w, tall, 0.006), C.shade, [x, y, z - 0.0016]),
    );
    if (w > 0.0055)
      out.push(
        part(cyl(w * 0.16, w * 0.24, tall * 0.56, 6), carved, [x, y, z + 0.0014]),
        part(new THREE.SphereGeometry(w * 0.13, 6, 5), carved, [x, y + tall * 0.66, z + 0.0014]),
      );
  }
  // Wooden galleries at the foot, trees above, a boat below.
  for (const [x, y, l] of [
    [-0.09, 0.024, 0.056],
    [0.092, 0.03, 0.06],
  ] as const)
    out.push(
      part(box(l, 0.0014, 0.006), TIMBER, [x, y, 0.0135]),
      ...posts(7, l, 0.002, 0.0158, y, 0.0012, TIMBER, x),
      ...posts(9, l, y, 0.0162, 0.0042, 0.0007, TIMBER, x),
      part(box(l, 0.0007, 0.0007), TIMBER, [x, y + 0.004, 0.0162]),
    );
  for (const [x, z, h, y] of [
    [-0.12, -0.03, 0.022, 0.066],
    [-0.09, -0.02, 0.024, 0.071],
    [-0.055, -0.026, 0.022, 0.073],
    [0.06, -0.022, 0.024, 0.078],
    [0.1, -0.026, 0.026, 0.078],
    [0.132, -0.03, 0.02, 0.072],
    [-0.02, -0.058, 0.022, 0.082],
    [0.022, -0.06, 0.022, 0.082],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', y));
  for (const s of [-1, 1]) out.push(...put(boat(0.02), s * 0.07, 0.0024, 0.064, s * 0.15));
  out.push(
    part(cyl(0.0014, 0.0016, 0.02, 5), TRUNK, [-0.14, 0, 0.036]),
    part(cyl(0.0014, 0.0016, 0.02, 5), TRUNK, [0.142, 0, 0.036]),
    part(new THREE.IcosahedronGeometry(0.009, 1), [128, 148, 72], [-0.14, 0.022, 0.036]),
    part(new THREE.IcosahedronGeometry(0.009, 1), [128, 148, 72], [0.142, 0.022, 0.036]),
  );
  return out;
}

export const EAST_ASIA1_MODELS: Readonly<Record<string, MonumentModel>> = {
  bulguksa: {
    at: 'outside',
    r: 0.135,
    works: { w: 0.1, d: 0.075, h: 0.055, ground: 0.0186 },
    build: bulguksa,
  },
  cloud_rock_pagoda: {
    at: 'outside',
    r: 0.1,
    works: { w: 0.031, d: 0.031, h: 0.168, ground: 0.03, x: -0.002, z: -0.012 },
    build: cloudRock,
  },
  dujiangyan: {
    at: 'outside',
    r: 0.19,
    works: { w: 0.04, d: 0.105, h: 0.015, ground: 0.0026, x: -0.018, z: -0.025 },
    build: dujiangyan,
  },
  fogong_pagoda: {
    at: 'inside',
    r: 0.1,
    works: { w: 0.05, d: 0.05, h: 0.17, ground: 0.0115 },
    build: fogongPagoda,
  },
  gaocheng_observatory: {
    at: 'outside',
    r: 0.15,
    works: { w: 0.05, d: 0.054, h: 0.072, ground: 0.0025 },
    build: gaocheng,
  },
  haeinsa: {
    at: 'outside',
    r: 0.135,
    works: { w: 0.094, d: 0.044, h: 0.073, ground: 0.0385, z: -0.057 },
    build: haeinsa,
  },
  iron_pagoda: {
    at: 'inside',
    r: 0.075,
    works: { w: 0.025, d: 0.025, h: 0.18, ground: 0.0045 },
    build: ironPagoda,
    replaces: [2],
  },
  itsukushima_shrine: {
    at: 'shore',
    sea: true,
    r: 0.155,
    base: { round: [214, 200, 160], k: 0.9 },
    works: { w: 0.115, d: 0.05, h: 0.045, ground: 0.0088, z: -0.028 },
    build: itsukushima,
  },
  izumo_taisha: {
    at: 'outside',
    r: 0.135,
    works: { w: 0.034, d: 0.034, h: 0.15, ground: 0.003, z: -0.052 },
    build: izumo,
    replaces: [0, 1],
  },
  kamakura_buddha: {
    at: 'outside',
    r: 0.13,
    works: { w: 0.072, d: 0.05, h: 0.122, ground: 0.0056, z: -0.012 },
    build: kamakura,
  },
  leshan_buddha: {
    at: 'outside',
    r: 0.14,
    works: { w: 0.05, d: 0.026, h: 0.152, ground: 0.0024 },
    build: leshan,
  },
  longmen_grottoes: {
    at: 'outside',
    r: 0.16,
    works: { w: 0.05, d: 0.026, h: 0.07, ground: 0.0205, z: -0.03 },
    build: longmen,
    replaces: [1],
  },
};
