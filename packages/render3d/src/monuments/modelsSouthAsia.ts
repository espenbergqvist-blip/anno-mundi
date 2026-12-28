/** Monument models (Phase 19, W10): south asia. */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, lathe, part, type RGB } from '../geometry.ts';
import { peak } from '../landmarkKits.ts';
import { C, S, WATER, mesh, named, palm, posts, put, stairs, treeOf, type Parts } from './kit.ts';
import type { MonumentModel } from './sample.ts';

type P3 = [number, number, number];
type Plan = readonly (readonly [x: number, z: number])[];
type Rise = readonly (readonly [scale: number, y: number])[];
const TAU = Math.PI * 2;

/** A body with one ground plan at every height, wider or narrower: towers, bases, terraces. */
function loft(plan: Plan, rise: Rise, cap = true): THREE.BufferGeometry {
  const out: P3[] = [];
  const n = plan.length;
  const at = (i: number, k: number): P3 => {
    const [s, y] = rise[k]!;
    const [x, z] = plan[i % n]!;
    return [x * s, y, z * s];
  };
  for (let k = 0; k + 1 < rise.length; k++)
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)];
      out.push(a, d, c, a, c, b);
    }
  const last = rise.length - 1;
  if (cap)
    for (let i = 0; i < n; i++) out.push([0, rise[last]![1], 0], at(i + 1, last), at(i, last));
  return mesh(out);
}

/** A quarter of a plan turned to all four sides. */
const four = (side: Plan): Plan =>
  [0, 1, 2, 3].flatMap((q) =>
    side.map(([x, z]): [number, number] =>
      q === 0 ? [x, z] : q === 1 ? [-z, x] : q === 2 ? [-x, -z] : [z, -x],
    ),
  );
const SQUARE: Plan = four([[1, 1]]);
/** Temple plans: each face steps forward towards its middle. */
const RATHA: Plan = four([
  [0.76, -0.76],
  [0.76, -0.56],
  [0.88, -0.56],
  [0.88, -0.3],
  [1, -0.3],
  [1, 0.3],
  [0.88, 0.3],
  [0.88, 0.56],
  [0.76, 0.56],
]);
/** The same with one step only, for lesser towers. */
const STEP: Plan = four([
  [0.8, -0.8],
  [0.8, -0.42],
  [1, -0.42],
  [1, 0.42],
  [0.8, 0.42],
]);
const CROSS: Plan = four([
  [0.46, -0.46],
  [0.46, -0.34],
  [1, -0.34],
  [1, 0.34],
  [0.46, 0.34],
]);
const oblong = (k: number): Plan => SQUARE.map(([x, z]) => [x, z * k]);
const ring = (n: number, turn = 0): Plan =>
  Array.from({ length: n }, (_, i) => [
    Math.cos((i / n) * TAU + turn),
    Math.sin((i / n) * TAU + turn),
  ]);
const star = (n: number, inner: number): Plan =>
  ring(n * 2).map(([x, z], i) => (i % 2 ? [x * inner, z * inner] : [x, z]));

/** The ribbed stone disc and gilded pot over a northern tower. */
const CROWN = lathe(
  [
    [0, 0],
    [0.7, 0],
    [0.62, 0.22],
    [1.12, 0.3],
    [1.22, 0.55],
    [1.05, 0.8],
    [0.5, 0.92],
    [0, 0.94],
  ],
  14,
);
const KNOB = lathe(
  [
    [0.6, 0],
    [1.2, 0.45],
    [0.5, 0.95],
    [0.3, 1],
    [0, 2],
  ],
  6,
);
const POT = lathe(
  [
    [0, 0],
    [0.5, 0],
    [0.34, 0.24],
    [0.62, 0.62],
    [0.3, 1],
    [0.12, 1.3],
    [0, 2],
  ],
  8,
);

/** A curved northern tower; `late`: upright for long, closing near the top (Odisha). */
function spire(
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  c: RGB,
  o: { late?: boolean; n?: number; plan?: Plan; small?: boolean } = {},
): Parts {
  const n = o.n ?? 8;
  const rise: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = o.late ? 0.42 + 0.58 * (1 - t ** 3.6) ** 0.85 : 0.24 + 0.76 * (1 - t ** 1.75) ** 0.95;
    rise.push([k, h * 0.88 * t]);
    if (i < n) rise.push([k * 0.94, h * 0.88 * (t + 0.16 / n)]);
  }
  const top = w * rise[rise.length - 1]![0];
  const out: Parts = [
    part(loft(o.plan ?? RATHA, rise), c, [x, y, z], 0, [w, 1, w]),
    part(o.small ? KNOB : CROWN, c, [x, y + h * 0.88, z], 0, [top * 1.05, h * 0.1, top * 1.05]),
  ];
  if (!o.small)
    out.push(part(POT, C.gold, [x, y + h * 0.97, z], 0, [top * 0.6, h * 0.05, top * 0.6]));
  return out;
}

/** Level slabs drawing in to a small crown: the pyramid roof of a temple hall. */
function slabs(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  n: number,
  c: RGB,
  o: { top?: number; crown?: boolean; gaps?: readonly number[] } = {},
): Parts {
  const top = o.top ?? 0.22;
  const rise: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const k = 1 - (i / n) * (1 - top);
    const deep = o.gaps?.includes(i) ? 0.72 : 0.9;
    rise.push(
      [k, (h * i) / n],
      [k, (h * (i + 0.5)) / n],
      [k * deep, (h * (i + 0.55)) / n],
      [k * deep, (h * (i + 1)) / n],
    );
  }
  const out: Parts = [part(loft(SQUARE, rise), c, [x, y, z], 0, [w / 2, 1, d / 2])];
  if (o.crown !== false) {
    const r = (Math.min(w, d) / 2) * top * 1.05;
    if (r < 0.0045) out.push(part(KNOB, c, [x, y + h, z], 0, [r, r * 1.3, r]));
    else
      out.push(
        part(CROWN, c, [x, y + h, z], 0, [r, r * 1.2, r]),
        part(POT, C.gold, [x, y + h + r * 1.1, z], 0, [r * 0.5, r * 0.6, r * 0.5]),
      );
  }
  return out;
}

/** A temple wall in plan `p`: moulded foot, plain body, cornice. */
const wall = (
  p: Plan,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  c: RGB,
): THREE.BufferGeometry =>
  part(
    loft(p, [
      [1.12, 0],
      [1.12, h * 0.08],
      [1.03, h * 0.14],
      [1.06, h * 0.2],
      [1, h * 0.24],
      [1, h * 0.84],
      [1.12, h * 0.88],
      [1.1, h * 0.94],
      [1, h],
    ]),
    c,
    [x, y, z],
    0,
    [w / 2, 1, d / 2],
  );

/** Storeys of a southern tower with their rows of small shrines. */
function storeys(
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  n: number,
  c: RGB,
  o: { top?: number; cells?: number; tones?: readonly RGB[] } = {},
): Parts {
  const out: Parts = [];
  const hh = h / n;
  for (let i = 0; i < n; i++) {
    const k = 1 - (i / n) * (1 - (o.top ?? 0.3));
    const col = o.tones?.[i % o.tones.length] ?? c;
    const [ww, dd] = [w * k, d * k];
    out.push(
      part(
        loft(SQUARE, [
          [0.92, 0],
          [0.92, hh * 0.46],
          [1, hh * 0.54],
          [1, hh * 0.68],
          [0.88, hh * 0.72],
          [0.86, hh],
        ]),
        col,
        [x, y + i * hh, z],
        0,
        [ww / 2, 1, dd / 2],
      ),
    );
    const m = Math.max(3, (o.cells ?? 5) - Math.floor((i / n) * 3));
    for (let j = 0; j < m; j++) {
      const u = ((j + 0.5) / m - 0.5) * 0.98;
      const s = (ww / m) * (j === (m - 1) / 2 ? 0.92 : 0.6);
      for (const q of [-1, 1]) {
        out.push(
          part(box(s, hh * 0.42, hh * 0.34), col, [
            x + u * ww,
            y + (i + 0.68) * hh,
            z + q * dd * 0.47,
          ]),
        );
        if (j > 0 && j < m - 1)
          out.push(
            part(box(hh * 0.34, hh * 0.42, (s * dd) / ww), col, [
              x + q * ww * 0.47,
              y + (i + 0.68) * hh,
              z + u * dd,
            ]),
          );
      }
    }
  }
  return out;
}

/** The domed capstone of a southern tower. */
const cap = (x: number, y: number, z: number, r: number, h: number, c: RGB, seg = 8): Parts => [
  part(
    loft(ring(seg, TAU / seg / 2), [
      [0.72, 0],
      [0.66, h * 0.16],
      [1.02, h * 0.24],
      [1.08, h * 0.42],
      [0.86, h * 0.68],
      [0.46, h * 0.86],
      [0.2, h * 0.9],
    ]),
    c,
    [x, y, z],
    0,
    [r, 1, r],
  ),
  part(POT, C.gold, [x, y + h * 0.88, z], 0, [r * 0.24, h * 0.2, r * 0.24]),
];

/** Turned pillars along x or z. */
function pillars(
  n: number,
  w: number,
  x: number,
  y: number,
  z: number,
  h: number,
  t: number,
  c: RGB,
  along: 'x' | 'z' = 'x',
): Parts {
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const s = n === 1 ? 0 : (i / (n - 1) - 0.5) * w;
    out.push(
      part(
        loft(
          ring(4, TAU / 8),
          [
            [1, 0],
            [1, h * 0.24],
            [0.6, h * 0.34],
            [0.6, h * 0.76],
            [1.1, h * 0.86],
            [1.5, h],
          ],
          false,
        ),
        c,
        along === 'x' ? [x + s, y, z] : [x, y, z + s],
        0,
        [t * 0.7, 1, t * 0.7],
      ),
    );
  }
  return out;
}

/** A sloping stone eave round a flat roof. */
const eave = (
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  out: number,
  c: RGB,
): THREE.BufferGeometry =>
  part(
    loft(
      [
        [w / 2 + out, d / 2 + out],
        [-w / 2 - out, d / 2 + out],
        [-w / 2 - out, -d / 2 - out],
        [w / 2 + out, -d / 2 - out],
      ],
      [
        [1, 0],
        [w / (w + out * 2.4), h],
        [w / (w + out * 2.4), h * 1.5],
      ],
    ),
    c,
    [x, y, z],
  );

/** A dark opening on a face towards +z (or turned). */
const door = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rot = 0,
): THREE.BufferGeometry => part(box(w, h, 0.0012), C.shade, [x, y, z], rot);

/** The resting bull before a temple of Śiva, looking along −z unless turned. */
const bull = (x: number, y: number, z: number, s: number, c: RGB, rot = 0): Parts =>
  put(
    [
      part(new THREE.SphereGeometry(1, 8, 6), c, [0, s * 0.42, 0], 0, [s * 0.4, s * 0.42, s * 0.8]),
      part(new THREE.SphereGeometry(1, 6, 5), c, [0, s * 0.92, -s * 0.22], 0, [
        s * 0.18,
        s * 0.2,
        s * 0.24,
      ]),
      part(box(s * 0.3, s * 0.62, s * 0.3), c, [0, s * 0.42, -s * 0.66], 0, [1, 1, 1], -0.2),
      part(box(s * 0.26, s * 0.24, s * 0.46), c, [0, s * 0.92, -s * 0.9]),
      part(box(s * 0.7, s * 0.16, s * 1.5), c, [0, 0, -s * 0.1]),
    ],
    x,
    y,
    z,
    rot,
  );

/** Flat dark openings with pointed or three-lobed heads, facing +z unless turned. */
const LEAVES = Object.fromEntries(
  (
    [
      [
        'point',
        [
          [-0.5, 0],
          [0.5, 0],
          [0.5, 0.6],
          [0.36, 0.8],
          [0, 1],
          [-0.36, 0.8],
          [-0.5, 0.6],
        ],
      ],
      [
        'round',
        [
          [-0.5, 0],
          [0.5, 0],
          [0.5, 0.72],
          [0.35, 0.92],
          [0, 1],
          [-0.35, 0.92],
          [-0.5, 0.72],
        ],
      ],
      [
        'trefoil',
        [
          [-0.3, 0],
          [0.3, 0],
          [0.3, 0.52],
          [0.5, 0.6],
          [0.48, 0.74],
          [0.27, 0.78],
          [0.2, 0.93],
          [0, 1],
          [-0.2, 0.93],
          [-0.27, 0.78],
          [-0.48, 0.74],
          [-0.5, 0.6],
          [-0.3, 0.52],
        ],
      ],
    ] as [string, [number, number][]][]
  ).map(([k, pts]) => [
    k,
    mesh(
      pts.flatMap(([x, y], i): P3[] => [
        [0, 0.5, 0],
        [x, y, 0],
        [...pts[(i + 1) % pts.length]!, 0] as P3,
      ]),
    ),
  ]),
) as Record<'point' | 'round' | 'trefoil', THREE.BufferGeometry>;
const leaf = (
  kind: keyof typeof LEAVES,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rot = 0,
  c: RGB = C.shade,
): THREE.BufferGeometry => part(LEAVES[kind], c, [x, y, z], rot, [w, h, 1]);

/** Lakkundi: a compact stepped tower, closed hall and open pillared porch in grey-green stone. */
function brahmaJinalaya(): Parts {
  const st: RGB = named([136, 150, 136], S.stone);
  const lt: RGB = named([164, 176, 160], S.stone);
  const out: Parts = [
    part(box(0.2, 0.0024, 0.108), C.court, [0.006, 0, 0]),
    part(box(0.156, 0.0044, 0.07), st, [-0.002, 0.0024, 0]),
    part(box(0.148, 0.003, 0.062), lt, [-0.002, 0.0068, 0]),
  ];
  const y = 0.0098;
  const x = -0.046;
  out.push(
    wall(RATHA, x, y, 0, 0.05, 0.05, 0.0285, st),
    ...storeys(x, y + 0.0285, 0, 0.049, 0.049, 0.034, 4, st, { top: 0.56, cells: 5 }),
  );
  out.push(...cap(x, y + 0.0625, 0, 0.0155, 0.02, lt, 4));
  for (const s of [-1, 1])
    out.push(
      door(x, y + 0.006, s * 0.0254, 0.007, 0.014),
      part(box(0.011, 0.003, 0.003), lt, [x, y + 0.0205, s * 0.026]),
    );
  // The gabled projection over the vestibule.
  out.push(
    part(
      loft(oblong(0.6), [
        [1, 0],
        [1, 0.012],
        [0.8, 0.022],
        [0.3, 0.03],
      ]),
      st,
      [x + 0.026, y + 0.026, 0],
      0,
      [0.011, 1, 0.022],
    ),
  );
  // Closed hall with piers, then the open porch hall under deep eaves.
  out.push(wall(SQUARE, 0.002, y, 0, 0.048, 0.044, 0.0245, st));
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      out.push(part(box(0.0056, 0.015, 0.0016), lt, [-0.016 + i * 0.012, y + 0.0056, s * 0.0226]));
  out.push(
    eave(0.002, y + 0.0205, 0, 0.05, 0.046, 0.003, 0.004, lt),
    part(box(0.04, 0.004, 0.036), st, [0.002, y + 0.0245, 0]),
  );
  const px = 0.0495;
  out.push(
    part(box(0.044, 0.0085, 0.052), st, [px, y, 0]),
    part(box(0.04, 0.02, 0.026), C.shade, [px - 0.006, y, 0]),
  );
  for (const s of [-1, 1])
    out.push(...pillars(5, 0.041, px, y + 0.0075, s * 0.0245, 0.0135, 0.0032, lt));
  out.push(
    ...pillars(5, 0.049, px + 0.0205, y + 0.0075, 0, 0.0135, 0.0032, lt, 'z'),
    eave(px, y + 0.02, 0, 0.044, 0.052, 0.0036, 0.0058, lt),
  );
  for (let i = 0; i < 7; i++)
    for (const s of [-1, 1])
      out.push(
        part(box(0.004, 0.0042, 0.003), lt, [px - 0.018 + i * 0.006, y + 0.0252, s * 0.0236]),
      );
  for (let i = 0; i < 7; i++)
    out.push(part(box(0.003, 0.0042, 0.004), lt, [px + 0.0195, y + 0.0252, -0.021 + i * 0.007]));
  out.push(...put(stairs(0.014, 0.012, y - 0.0024, 0.014, 4, lt), 0.08, 0.0024, 0, Math.PI / 2));
  // The tall free pillar of a Jain court, and trees.
  out.push(
    part(box(0.011, 0.004, 0.011), st, [0.1, 0.0024, 0.03]),
    part(cyl(0.0019, 0.0025, 0.046, 8), lt, [0.1, 0.0064, 0.03]),
    part(box(0.007, 0.002, 0.007), st, [0.1, 0.0524, 0.03]),
    ...posts(2, 0.0045, 0.0544, 0.03, 0.005, 0.0016, lt, 0.1),
    part(cone(0.0055, 0.006, 4), st, [0.1, 0.0594, 0.03], Math.PI / 4),
  );
  return [
    ...out,
    ...treeOf(-0.074, 0.05, 0.044),
    ...palm(0.066, -0.052, 0.05, 1),
    ...palm(-0.02, -0.056, 0.042, 2),
  ];
}

/** Thanjavur: the granite tower of thirteen tiers in its cloistered court, with gate towers. */
function brihadisvara(): Parts {
  const st: RGB = named([200, 162, 116], S.stone);
  const lt: RGB = named([220, 186, 140], S.stone);
  const dk: RGB = named([172, 132, 94], S.stone);
  const [W, D] = [0.19, 0.29];
  const out: Parts = [part(box(W, 0.0024, D), C.court, [0, 0, 0])];
  // The cloister, open towards the court, with bulls along its roof.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0085, 0.014, D), dk, [s * (W / 2 - 0.003), 0, 0]),
      part(box(0.0028, 0.009, D - 0.02), C.shade, [s * (W / 2 - 0.0065), 0.0024, 0]),
    );
    out.push(
      ...posts(26, D - 0.02, 0.0024, 0, 0.0105, 0.0022, lt, s * (W / 2 - 0.0088), 'z'),
      part(box(0.0125, 0.002, D), lt, [s * (W / 2 - 0.0046), 0.0132, 0]),
    );
    for (let i = 0; i < 13; i++)
      out.push(
        part(box(0.0024, 0.0034, 0.0056), st, [
          s * (W / 2 - 0.0036),
          0.0152,
          (i / 12 - 0.5) * (D - 0.03),
        ]),
      );
    if (s < 0)
      out.push(
        part(box(W, 0.014, 0.0085), dk, [0, 0, (s * D) / 2]),
        part(box(W, 0.002, 0.011), lt, [0, 0.0132, (s * D) / 2]),
      );
    else
      for (const q of [-1, 1])
        out.push(
          part(box(W / 2 - 0.02, 0.014, 0.0085), dk, [q * (W / 4 + 0.01), 0, D / 2]),
          part(box(W / 2 - 0.02, 0.002, 0.011), lt, [q * (W / 4 + 0.01), 0.0132, D / 2]),
        );
  }
  // The tower.
  const z = -0.062;
  const y = 0.011;
  out.push(
    part(
      loft(SQUARE, [
        [1, 0],
        [1, 0.0032],
        [0.96, 0.004],
        [0.96, 0.0086],
      ]),
      dk,
      [0, 0.0024, z],
      0,
      [0.046, 1, 0.046],
    ),
  );
  out.push(
    wall(RATHA, 0, y, z, 0.076, 0.076, 0.021, st),
    wall(RATHA, 0, y + 0.021, z, 0.075, 0.075, 0.018, lt),
  );
  for (let q = 0; q < 4; q++)
    for (const yy of [y + 0.005, y + 0.025])
      for (const u of [-0.026, -0.016, 0, 0.016, 0.026]) {
        const a = (q * Math.PI) / 2;
        const r = Math.abs(u) < 0.01 ? 0.0378 : Math.abs(u) < 0.02 ? 0.0333 : 0.0288;
        out.push(
          door(
            Math.sin(a) * r + Math.cos(a) * u,
            yy,
            z + Math.cos(a) * r - Math.sin(a) * u,
            0.004,
            0.0095,
            a,
          ),
        );
      }
  out.push(...storeys(0, y + 0.039, z, 0.072, 0.072, 0.107, 13, st, { top: 0.25, cells: 6 }));
  out.push(...cap(0, y + 0.146, z, 0.0125, 0.023, lt));
  for (const [a, b] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ] as const)
    out.push(part(box(0.003, 0.004, 0.004), st, [a * 0.0085, y + 0.146, z + b * 0.0085]));
  // The long hall and porch, with stairs from the front and sides.
  out.push(
    part(box(0.05, 0.0085, 0.1), dk, [0, 0.0024, 0.018]),
    wall(oblong(1), 0, y, 0.004, 0.046, 0.062, 0.022, st),
    part(box(0.04, 0.003, 0.056), lt, [0, y + 0.022, 0.004]),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++)
      out.push(part(box(0.0016, 0.013, 0.0054), lt, [s * 0.0236, y + 0.005, -0.02 + i * 0.0098]));
  out.push(
    part(box(0.034, 0.014, 0.024), C.shade, [0, y, 0.048]),
    ...pillars(5, 0.034, 0, y, 0.0605, 0.016, 0.0034, lt),
    ...pillars(3, 0.018, 0.018, y, 0.05, 0.016, 0.0034, lt, 'z'),
    ...pillars(3, 0.018, -0.018, y, 0.05, 0.016, 0.0034, lt, 'z'),
    eave(0, y + 0.015, 0.049, 0.038, 0.026, 0.003, 0.004, lt),
  );
  out.push(...stairs(0.026, 0.084, y - 0.0024, 0.018, 5, lt, 0, 0.0024));
  // The bull on its plinth, and two gate towers in line.
  out.push(
    part(box(0.024, 0.006, 0.03), dk, [0, 0.0024, 0.102]),
    ...bull(0, 0.0084, 0.106, 0.0125, C.dark),
  );
  const gate = (zz: number, w: number, h: number): void => {
    out.push(
      wall(oblong(1), 0, 0, zz, w, w * 0.5, h * 0.36, st),
      door(0, 0, zz + w * 0.285, w * 0.2, h * 0.27),
      door(0, 0, zz - w * 0.285, w * 0.2, h * 0.27),
    );
    out.push(
      ...storeys(0, h * 0.36, zz, w * 0.94, w * 0.48, h * 0.42, 3, lt, { top: 0.72, cells: 5 }),
    );
    out.push(...barrel(0, h * 0.78, zz, w * 0.58, w * 0.24, h * 0.18, st));
  };
  gate(D / 2, 0.052, 0.05);
  gate(D / 2 + 0.038, 0.058, 0.062);
  out.push(part(box(0.03, 0.0016, 0.03), C.court, [0, 0, D / 2 + 0.02]));
  // The lesser shrine beside it.
  out.push(
    wall(SQUARE, 0.066, 0.0024, z + 0.012, 0.018, 0.018, 0.012, st),
    ...storeys(0.066, 0.0144, z + 0.012, 0.018, 0.018, 0.011, 3, st, { top: 0.5, cells: 3 }),
    ...cap(0.066, 0.0254, z + 0.012, 0.0056, 0.008, lt),
  );
  return [
    ...out,
    ...palm(-0.072, 0.09, 0.044, 1, 0.002),
    ...palm(0.07, 0.07, 0.05, 3, 0.002),
    ...palm(-0.074, -0.02, 0.046, 2, 0.002),
  ];
}

/** The barrel roof with upturned ends over a southern gate tower, long side along x. */
function barrel(x: number, y: number, z: number, w: number, d: number, h: number, c: RGB): Parts {
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1);
  g.rotateZ(Math.PI / 2);
  const out: Parts = [
    part(box(w * 0.96, h * 0.3, d * 0.8), c, [x, y, z]),
    part(g, c, [x, y + h * 0.52, z], 0, [w, h * 0.42, d * 0.56]),
  ];
  for (const s of [-1, 1])
    out.push(
      part(
        loft(ring(8), [
          [1, 0],
          [0.5, h * 1.1],
        ]),
        c,
        [x + (s * w) / 2, y + h * 0.1, z],
        0,
        [w * 0.04, 1, d * 0.6],
      ),
    );
  for (let i = 0; i < 5; i++)
    out.push(
      part(POT, C.gold, [x + ((i - 2) * w) / 5.4, y + h * 0.9, z], 0, [
        w * 0.03,
        h * 0.18,
        w * 0.03,
      ]),
    );
  return out;
}

/** A smooth rounded body from its half widths and heights, flattened to `flat` of its depth. */
const turned = (
  prof: readonly (readonly [number, number])[],
  s: number,
  flat = 0.6,
): THREE.BufferGeometry => {
  const g = lathe(
    prof.map(([r, y]): [number, number] => [r, y]),
    14,
  );
  g.scale(s, s, s * flat);
  return g;
};
/** A head of a carved image, plainly shaped. */
const head = (x: number, y: number, z: number, r: number, c: RGB): Parts => [
  part(
    turned(
      [
        [0, -0.6],
        [0.5, -0.5],
        [0.52, 0],
        [0.86, 0.4],
        [1, 1.1],
        [0.94, 1.8],
        [0.62, 2.3],
        [0.42, 2.5],
        [0.36, 2.8],
        [0, 2.95],
      ],
      r,
      1,
    ),
    c,
    [x, y, z],
  ),
];
/** A seated image in meditation, plainly shaped, facing +z. */
const seated = (x: number, y: number, z: number, s: number, c: RGB): Parts => [
  part(new THREE.SphereGeometry(1, 14, 8), c, [x, y + s * 0.12, z + s * 0.07], 0, [
    s * 0.54,
    s * 0.13,
    s * 0.3,
  ]),
  part(
    turned(
      [
        [0.34, 0],
        [0.3, 0.16],
        [0.36, 0.42],
        [0.41, 0.54],
        [0.36, 0.64],
        [0.14, 0.7],
        [0, 0.72],
      ],
      s,
      0.58,
    ),
    c,
    [x, y + s * 0.12, z - s * 0.02],
  ),
  part(new THREE.SphereGeometry(1, 10, 6), c, [x, y + s * 0.26, z + s * 0.2], 0, [
    s * 0.22,
    s * 0.06,
    s * 0.1,
  ]),
  ...head(x, y + s * 0.84, z, s * 0.125, c),
];

/** Polonnaruwa: the long rock with its four carved images, in the woods. */
function galVihara(): Parts {
  const rock: RGB = named([150, 140, 126], S.land);
  const cut: RGB = named([170, 158, 140], S.stone);
  const im: RGB = [204, 186, 156];
  const out: Parts = [
    part(cyl(0.13, 0.134, 0.0018, 32), [142, 146, 92], [0, 0, 0.004], 0, [1.1, 1, 0.66]),
  ];
  // The outcrop: a long back sloping to the ground, its face cut upright.
  const N = 22;
  const H = (i: number) =>
    0.05 * Math.sin((Math.PI * (i + 1.6)) / (N + 3)) ** 0.5 +
    0.0025 * Math.sin(i * 1.7) +
    (i > 7 && i < 11 ? 0.006 : 0);
  const X = (i: number) => (i / N - 0.5) * 0.23;
  const rows: P3[][] = [];
  for (let i = 0; i <= N; i++) {
    const h = H(i);
    const w = 0.012 * Math.sin(i * 0.9);
    rows.push([
      [X(i), 0, 0.006],
      [X(i), h * 0.9, 0.003],
      [X(i), h, -0.008],
      [X(i), h * 0.94, -0.03],
      [X(i) * 1.02, h * 0.5, -0.052 + w * 0.3],
      [X(i) * 1.03, 0, -0.07 + w],
    ]);
  }
  const tris: P3[] = [];
  const face: P3[] = [];
  for (let i = 0; i < N; i++)
    for (let k = 0; k < 5; k++) {
      const [a, b, c, d] = [rows[i]![k]!, rows[i + 1]![k]!, rows[i + 1]![k + 1]!, rows[i]![k + 1]!];
      (k < 1 ? face : tris).push(a, b, c, a, c, d);
    }
  for (const [r, flip] of [
    [rows[0]!, false],
    [rows[N]!, true],
  ] as const)
    for (let k = 1; k + 1 < 6; k++)
      tris.push(...(flip ? [r[0]!, r[k + 1]!, r[k]!].reverse() : [r[0]!, r[k + 1]!, r[k]!]));
  out.push(part(mesh(tris), rock), part(mesh(face), cut));
  // The images: seated, in its small cave, standing, reclining.
  const z = 0.012;
  out.push(
    part(box(0.044, 0.007, 0.018), cut, [-0.082, 0, z]),
    part(box(0.046, 0.0014, 0.019), im, [-0.082, 0.007, z]),
    ...seated(-0.082, 0.0084, z, 0.033, im),
  );
  out.push(
    part(box(0.03, 0.034, 0.002), C.shade, [-0.036, 0.001, 0.0066]),
    part(box(0.018, 0.006, 0.008), cut, [-0.036, 0.001, z - 0.001]),
    ...seated(-0.036, 0.007, z - 0.002, 0.02, im),
    ...pillars(2, 0.028, -0.036, 0.001, z + 0.001, 0.032, 0.0034, cut),
    part(box(0.035, 0.0028, 0.008), cut, [-0.036, 0.0332, 0.0095]),
  );
  out.push(
    part(cyl(0.0095, 0.0105, 0.0022, 12), cut, [0.002, 0.001, z]),
    part(
      turned(
        [
          [0.6, 0],
          [0.64, 0.8],
          [0.74, 1.9],
          [0.78, 2.9],
          [0.96, 3.9],
          [1.04, 4.35],
          [0.92, 4.7],
          [0.4, 4.95],
          [0, 5],
        ],
        0.0081,
        0.62,
      ),
      im,
      [0.002, 0.003, z],
    ),
    part(
      new THREE.SphereGeometry(1, 10, 6),
      im,
      [0.002, 0.0305, z + 0.0034],
      0,
      [0.0086, 0.0019, 0.0026],
    ),
    ...head(0.002, 0.0424, z, 0.0046, im),
  );
  out.push(
    part(box(0.092, 0.0034, 0.017), cut, [0.064, 0.001, z]),
    part(box(0.014, 0.0044, 0.0105), cut, [0.0255, 0.0044, z]),
  );
  const lie = turned(
    [
      [0, 0],
      [0.4, 0.05],
      [0.86, 0.35],
      [1, 0.9],
      [0.9, 1.9],
      [0.78, 2.9],
      [0.82, 3.9],
      [0.7, 5.2],
      [0.54, 6.8],
      [0.44, 8],
      [0.5, 8.5],
      [0.3, 8.75],
      [0, 8.8],
    ],
    0.0088,
    0.74,
  );
  out.push(part(lie, im, [0.0335, 0.0108, z], 0, [1, 1, 1], 0, -Math.PI / 2));
  // (the upper arm lies along the body, the lower one under the head)
  out.push(
    part(
      turned(
        [
          [0, 0],
          [0.8, 0.4],
          [1, 1.4],
          [0.8, 5],
          [0.62, 11],
          [0.7, 12.4],
          [0, 13],
        ],
        0.0031,
        0.9,
      ),
      im,
      [0.0375, 0.0186, z + 0.0022],
      0,
      [1, 1, 1],
      0,
      -Math.PI / 2 - 0.09,
    ),
  );
  out.push(
    ...put(
      head(0, 0, 0, 0.0056, im).map((g) => g.rotateZ(Math.PI / 2 - 0.1)),
      0.0345,
      0.0128,
      z,
    ),
  );
  // A paved terrace before them, and the forest.
  out.push(part(box(0.2, 0.002, 0.03), C.court, [0, 0.0008, 0.034]));
  for (const [x, zz, h] of [
    [-0.12, -0.03, 0.05],
    [-0.09, -0.074, 0.056],
    [-0.045, -0.078, 0.062],
    [0.004, -0.08, 0.058],
    [0.05, -0.078, 0.064],
    [0.094, -0.07, 0.054],
    [0.128, -0.026, 0.052],
    [0.126, 0.03, 0.04],
  ] as const)
    out.push(...treeOf(x, zz, h));
  return [...out, ...palm(-0.126, 0.026, 0.05, 1), ...palm(0.028, -0.086, 0.07, 2)];
}

/** Shravanabelagola: the standing colossus above its cloister, on a bare granite hill. */
function gommateshwara(): Parts {
  const g: RGB = [206, 196, 182];
  const st: RGB = named([184, 170, 152], S.stone);
  const vine: RGB = [110, 118, 84];
  const top = 0.05;
  const out: Parts = peak(0.112, top, 7, {
    rock: [164, 154, 138],
    flat: 0.5,
    foot: [128, 128, 84],
  });
  const y = top - 0.004;
  out.push(
    part(
      loft(ring(20), [
        [1, 0],
        [0.96, 0.006],
      ]),
      [176, 166, 150],
      [0, y - 0.002, 0],
      0,
      [0.052, 1, 0.047],
    ),
  );
  const f = y + 0.004;
  // The statue: straight limbs, long arms, a calm outline; vines about the legs and arms.
  const k = 0.0102;
  out.push(
    part(
      turned(
        [
          [0.62, 0],
          [0.6, 0.9],
          [0.72, 2.1],
          [0.82, 3.1],
          [0.74, 3.9],
          [0.8, 4.8],
          [1, 5.6],
          [1.06, 6],
          [0.94, 6.35],
          [0.36, 6.6],
          [0.3, 7],
          [0, 7],
        ],
        k,
        0.6,
      ),
      g,
      [0, f, 0],
    ),
  );
  out.push(part(box(0.0008, 0.03, 0.0006), C.dark, [0, f, k * 0.36]));
  for (const s of [-1, 1]) {
    out.push(
      part(
        turned(
          [
            [0, 0],
            [0.13, 0.15],
            [0.17, 0.6],
            [0.15, 1.2],
            [0.2, 1.9],
            [0.26, 3],
            [0.3, 3.7],
            [0.2, 4],
            [0, 4.08],
          ],
          k,
          1,
        ),
        g,
        [s * k * 1.14, f + k * 2.42, 0],
        0,
        [1, 1, 1],
        0,
        s * 0.045,
      ),
    );
    for (const [y0, r] of [
      [1.3, 0.29],
      [2, 0.34],
      [2.7, 0.38],
    ] as const)
      out.push(
        part(
          new THREE.TorusGeometry(r, 0.035, 4, 12),
          vine,
          [s * k * 0.36, f + k * y0, 0],
          0,
          [k, k, k],
          Math.PI / 2 + 0.25,
          s * 0.3,
        ),
      );
    for (const y0 of [3.8, 4.6, 5.3])
      out.push(
        part(
          new THREE.TorusGeometry(0.25, 0.03, 4, 10),
          vine,
          [s * k * 1.16, f + k * y0, 0],
          0,
          [k, k, k],
          Math.PI / 2 + 0.3,
          s * 0.3,
        ),
      );
  }
  out.push(
    part(
      turned(
        [
          [0, -0.5],
          [0.5, -0.4],
          [0.5, 0],
          [0.84, 0.4],
          [1, 1.1],
          [0.96, 1.7],
          [0.7, 2.3],
          [0, 2.5],
        ],
        k * 0.52,
        1,
      ),
      g,
      [0, f + k * 6.86, 0],
    ),
  );
  // Its cloister, closed all round, with a gate to the front.
  const [w, d] = [0.066, 0.056];
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0085, 0.0155, d), st, [(s * w) / 2, y + 0.002, 0]),
      part(box(0.011, 0.0018, d + 0.004), C.pale, [(s * w) / 2, y + 0.0175, 0]),
    );
    for (let i = 0; i < 6; i++)
      out.push(
        part(box(0.0034, 0.004, 0.0046), C.pale, [(s * w) / 2, y + 0.0193, (i / 5 - 0.5) * d]),
      );
    for (let i = 0; i < 7; i++)
      out.push(
        part(box(0.0046, 0.004, 0.0034), C.pale, [(i / 6 - 0.5) * w, y + 0.0193, (s * d) / 2]),
      );
    out.push(
      part(box(w, 0.0155, 0.0085), st, [0, y + 0.002, (s * d) / 2]),
      part(box(w + 0.004, 0.0018, 0.011), C.pale, [0, y + 0.0175, (s * d) / 2]),
    );
  }
  out.push(
    part(box(0.017, 0.02, 0.012), C.pale, [0, y + 0.002, d / 2 + 0.002]),
    door(0, y + 0.002, d / 2 + 0.0085, 0.007, 0.0135),
    ...slabs(0, y + 0.022, d / 2 + 0.002, 0.018, 0.013, 0.007, 3, st, { top: 0.5, crown: false }),
  );
  // Steps cut up the slope, and a tall pillar at their head.
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    out.push(
      part(box(0.0105, 0.012, 0.0046), C.pale, [
        0.012 * Math.sin(t * 3),
        top * t ** 0.82 - 0.0095,
        0.119 - t * 0.079,
      ]),
    );
  }
  out.push(
    part(cyl(0.0013, 0.0016, 0.026, 6), C.pale, [0.022, y + 0.0015, 0.0425]),
    part(box(0.0042, 0.0014, 0.0042), C.pale, [0.022, y + 0.0275, 0.0425]),
  );
  return [
    ...out,
    ...treeOf(-0.078, 0.058, 0.028, 'round', 0.008),
    ...treeOf(0.084, 0.05, 0.026, 'round', 0.008),
    ...palm(0.07, 0.088, 0.042, 2),
    ...palm(-0.06, 0.098, 0.046, 1),
  ];
}

/** Gwalior: the long walled rock, the palace of round tiled towers, the tall old temple. */
function gwalior(): Parts {
  const rock: RGB = named([186, 142, 104], S.land);
  const st: RGB = named([214, 172, 118], S.stone);
  const lt: RGB = named([232, 196, 144], S.stone);
  const tile: RGB = [48, 126, 156];
  const H = 0.04;
  const N = 40;
  // The brink of the plateau: long, narrow, waisted.
  const rim = (i: number): [number, number] => {
    const a = ((i % N) / N) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    return [
      Math.sign(c) * Math.abs(c) ** 0.7 * 0.172,
      Math.sign(s) *
        Math.abs(s) ** 0.75 *
        (0.058 + 0.012 * Math.cos(a * 2 + 0.6) + 0.004 * Math.sin(a * 5)),
    ];
  };
  const RIM: Plan = Array.from({ length: N }, (_, i) => rim(i));
  const cliff: P3[] = [];
  const talus: P3[] = [];
  const at = (i: number, k: number, y: number, rough: number): P3 => {
    const [x, z] = rim(i);
    const j = i % N;
    const r = k + rough * (((j * 7) % 5) / 5 - 0.4);
    return [x * r, y, z * (1 + (r - 1) * 2)];
  };
  for (let i = 0; i < N; i++) {
    const [a, b, c, d] = [
      at(i, 1.05, 0.013, 0.05),
      at(i + 1, 1.05, 0.013, 0.05),
      at(i + 1, 1.012, H, 0),
      at(i, 1.012, H, 0),
    ];
    cliff.push(a, d, c, a, c, b);
    const [e, g] = [at(i, 1.17, 0, 0.05), at(i + 1, 1.17, 0, 0.05)];
    talus.push(e, a, b, e, b, g);
  }
  const out: Parts = [
    part(mesh(cliff), rock),
    part(mesh(talus), named([150, 142, 90], S.land)),
    part(
      loft(RIM, [
        [1.012, H - 0.001],
        [1.012, H],
      ]),
      [168, 160, 102],
    ),
  ];
  // Ramparts on the brink with their bastions.
  for (let i = 0; i < N; i++) {
    const [x0, z0] = rim(i);
    const [x1, z1] = rim(i + 1);
    const len = Math.hypot(x1 - x0, z1 - z0);
    const rot = -Math.atan2(z1 - z0, x1 - x0);
    out.push(
      part(box(len + 0.001, 0.0105, 0.0036), st, [(x0 + x1) / 2, H - 0.001, (z0 + z1) / 2], rot),
    );
    out.push(
      part(box(len * 0.42, 0.0026, 0.0036), lt, [(x0 + x1) / 2, H + 0.0095, (z0 + z1) / 2], rot),
    );
    if (i % 4 === 1)
      out.push(
        part(cyl(0.0056, 0.0066, 0.0165, 10), st, [x0, H - 0.003, z0]),
        part(cyl(0.0062, 0.0062, 0.0018, 10), lt, [x0, H + 0.0135, z0]),
      );
  }
  // Man Singh's palace on the front brink.
  const [px, pz] = [0.062, 0.049];
  const [pw, ph] = [0.108, 0.034];
  const y = 0.022;
  out.push(part(box(pw, ph + (H - y), 0.036), st, [px, y, pz]));
  for (const [dy, h] of [
    [0.0236, 0.0052],
    [0.0335, 0.0026],
    [0.0135, 0.0022],
  ] as const)
    out.push(part(box(pw + 0.001, h, 0.0368), tile, [px, H + dy - 0.004, pz]));
  for (let i = 0; i < 12; i++)
    out.push(
      door(px + (i / 11 - 0.5) * (pw - 0.014), H + 0.0125, pz + 0.0183, 0.0034, 0.0052),
      part(box(0.0046, 0.0032, 0.0022), lt, [
        px + (i / 11 - 0.5) * (pw - 0.006),
        H + ph,
        pz + 0.017,
      ]),
    );
  const tower = (x: number, z: number): void => {
    out.push(part(cyl(0.0058, 0.0068, ph + (H - y) + 0.006, 12), st, [x, y - 0.002, z]));
    for (const [dy, h] of [
      [0.0196, 0.0052],
      [0.0295, 0.0026],
      [0.0095, 0.0022],
    ] as const)
      out.push(part(cyl(0.0066, 0.0067, h, 12), tile, [x, H + dy, z]));
    out.push(
      ...[0, 1, 2, 3, 4].map((k) =>
        part(box(0.0014, 0.0062, 0.0014), lt, [
          x + Math.cos((k / 5) * TAU) * 0.0044,
          H + ph + 0.0035,
          z + Math.sin((k / 5) * TAU) * 0.0044,
        ]),
      ),
    );
    out.push(
      part(cyl(0.0066, 0.0066, 0.001, 12), lt, [x, H + ph + 0.0097, z]),
      part(dome(0.0056, 12), C.gold, [x, H + ph + 0.0107, z], 0, [1, 1.1, 1]),
      part(cone(0.0009, 0.004, 5), C.gold, [x, H + ph + 0.0165, z]),
    );
  };
  for (let i = 0; i < 6; i++) tower(px + (i / 5 - 0.5) * pw, pz + 0.018);
  for (const s of [-1, 1]) tower(px + (s * pw) / 2, pz - 0.016);
  // The tall temple with the barrel roof, twin spires, a palace court and the great tank.
  out.push(
    wall(oblong(1), -0.056, H, 0.004, 0.03, 0.024, 0.023, st),
    part(
      loft(oblong(0.8), [
        [1, 0],
        [0.92, 0.012],
        [0.74, 0.024],
      ]),
      st,
      [-0.056, H + 0.023, 0.004],
      0,
      [0.0145, 1, 0.0145],
    ),
    ...barrel(-0.056, H + 0.046, 0.004, 0.022, 0.015, 0.012, lt),
    door(-0.056, H + 0.002, 0.0178, 0.0062, 0.015),
  );
  for (const [x, z, h] of [
    [-0.118, 0.006, 0.03],
    [-0.1, 0.012, 0.022],
  ] as const)
    out.push(
      wall(RATHA, x, H, z, 0.013, 0.013, 0.008, st),
      ...spire(x, H + 0.008, z, 0.0062, h - 0.008, lt, { n: 4, plan: STEP, small: true }),
    );
  out.push(
    part(box(0.03, 0.0016, 0.022), st, [0.002, H, -0.024]),
    part(box(0.026, 0.002, 0.018), WATER, [0.002, H, -0.024]),
  );
  for (const [x, z, w, d] of [
    [0.066, -0.004, 0.04, 0.016],
    [0.11, -0.012, 0.024, 0.026],
    [-0.026, 0.03, 0.02, 0.01],
    [-0.088, -0.026, 0.026, 0.012],
  ] as const)
    out.push(
      part(box(w, 0.011, d), st, [x, H, z]),
      part(box(w * 0.94, 0.001, d * 0.9), lt, [x, H + 0.0106, z]),
      part(box(w + 0.001, 0.0016, d * 0.16), tile, [x, H + 0.0088, z + d * 0.44]),
    );
  // The road up to the elephant gate.
  for (let i = 0; i < 24; i++) {
    const t = i / 23;
    out.push(
      part(
        box(0.0088, 0.008, 0.0106),
        [206, 178, 134],
        [-0.13 + t * 0.122, H * t * 0.96 - 0.0076, 0.096 - t * 0.026],
      ),
    );
  }
  out.push(
    part(box(0.0135, 0.018, 0.012), lt, [-0.001, H - 0.004, 0.0665]),
    part(box(0.0012, 0.011, 0.0056), C.shade, [-0.008, H - 0.002, 0.0665]),
    ...[-1, 1].flatMap((s) => [
      part(cyl(0.0032, 0.0036, 0.022, 8), st, [-0.0065, H - 0.005, 0.0665 + s * 0.0072]),
      part(dome(0.0032, 8), C.gold, [-0.0065, H + 0.017, 0.0665 + s * 0.0072]),
    ]),
  );
  for (const [x, z, h] of [
    [-0.14, -0.008, 0.018],
    [-0.034, -0.03, 0.02],
    [0.036, 0.008, 0.017],
    [0.138, 0.01, 0.018],
    [-0.078, 0.034, 0.016],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', H));
  return out;
}

/** Halebidu: two star-shaped shrines on one star-shaped platform, in dark soapstone. */
function hoysaleswara(): Parts {
  const st: RGB = [112, 115, 106];
  const lt: RGB = [140, 142, 131];
  const dk: RGB = [86, 90, 84];
  const out: Parts = [part(cyl(0.128, 0.13, 0.0014, 36), C.grass, [0, 0, 0], 0, [1, 1, 0.82])];
  const sx = 0.053;
  const z = -0.014;
  const STAR = star(16, 0.84);
  // The high platform follows every angle of the walls.
  for (const s of [-1, 1])
    out.push(
      part(
        loft(STAR, [
          [1, 0],
          [1, 0.0036],
          [0.96, 0.0044],
          [0.96, 0.0078],
        ]),
        dk,
        [s * sx, 0.0014, z],
        0,
        [0.046, 1, 0.046],
      ),
    );
  out.push(
    part(box(0.15, 0.0036, 0.09), dk, [0, 0.0014, z + 0.014]),
    part(box(0.146, 0.0034, 0.086), dk, [0, 0.005, z + 0.014]),
  );
  const y = 0.0092;
  // Bands of carving round the foot, walls of many angles, towers that repeat the star.
  const banded: [number, number][] = [];
  for (let i = 0; i < 6; i++)
    banded.push([1.06, i * 0.0022], [1.06, i * 0.0022 + 0.0014], [1, i * 0.0022 + 0.0016]);
  for (const s of [-1, 1]) {
    const x = s * sx;
    out.push(
      part(loft(STAR, banded), st, [x, y, z], 0, [0.034, 1, 0.034]),
      part(
        loft(STAR, [
          [0.98, 0],
          [0.98, 0.0165],
          [1.16, 0.0185],
          [1.12, 0.021],
          [0.96, 0.0225],
        ]),
        lt,
        [x, y + 0.013, z],
        0,
        [0.034, 1, 0.034],
      ),
    );
    const n = 6;
    for (let i = 0; i < n; i++) {
      const k = 1 - i * 0.125;
      out.push(
        part(
          loft(STAR, [
            [k * 0.88, 0],
            [k * 0.88, 0.0036],
            [k, 0.0046],
            [k * 0.97, 0.0062],
            [k * 0.84, 0.0076],
          ]),
          i % 2 ? lt : st,
          [x, y + 0.0355 + i * 0.0074, z],
          0,
          [0.0315, 1, 0.0315],
        ),
      );
    }
    out.push(...cap(x, y + 0.0795, z, 0.0098, 0.0135, lt, 16));
    // The projection of the tower towards the hall, and small shrines at the sides.
    out.push(
      part(
        loft(oblong(1), [
          [1, 0],
          [1, 0.016],
          [0.7, 0.024],
          [0.2, 0.028],
        ]),
        st,
        [x, y + 0.035, z + 0.03],
        0,
        [0.0075, 1, 0.0095],
      ),
    );
    out.push(
      part(box(0.011, 0.012, 0.011), st, [x + s * 0.042, 0.0066, z]),
      ...slabs(x + s * 0.042, 0.0186, z, 0.013, 0.013, 0.008, 4, lt),
    );
  }
  // The joined halls: stone screens, turned pillars, deep eaves.
  const hz = z + 0.034;
  out.push(
    part(box(0.138, 0.0125, 0.042), st, [0, y, hz]),
    part(box(0.128, 0.026, 0.034), C.shade, [0, y, hz]),
  );
  for (let i = 0; i < 5; i++)
    out.push(part(box(0.1395, 0.0011, 0.0435), i % 2 ? dk : lt, [0, y + 0.0014 + i * 0.0023, hz]));
  out.push(...pillars(15, 0.132, 0, y + 0.0125, hz + 0.0185, 0.0145, 0.0034, lt));
  for (const s of [-1, 1])
    out.push(...pillars(4, 0.034, s * 0.0665, y + 0.0125, hz, 0.0145, 0.0034, lt, 'z'));
  out.push(
    eave(0, y + 0.0265, hz, 0.138, 0.042, 0.0036, 0.007, lt),
    part(box(0.128, 0.0036, 0.034), st, [0, y + 0.032, hz]),
  );
  for (let i = 0; i < 16; i++)
    out.push(
      part(box(0.005, 0.0044, 0.0032), lt, [(i / 15 - 0.5) * 0.126, y + 0.0345, hz + 0.016]),
    );
  // Doors with their pairs of little tower shrines, and the two bulls under pillared roofs.
  for (const s of [-1, 1]) {
    out.push(
      door(s * 0.034, y, hz + 0.0225, 0.0105, 0.02),
      ...stairs(0.014, hz + 0.042, 0.008, 0.016, 4, lt, s * 0.034, 0.0014),
    );
    for (const q of [-1, 1])
      out.push(
        part(box(0.0095, 0.009, 0.0095), st, [s * 0.034 + q * 0.0135, 0.0014, hz + 0.036]),
        ...slabs(s * 0.034 + q * 0.0135, 0.0104, hz + 0.036, 0.011, 0.011, 0.0085, 4, lt),
      );
    const bz = hz + 0.066;
    out.push(
      part(box(0.033, 0.0052, 0.03), dk, [s * sx, 0.0014, bz]),
      ...bull(s * sx, 0.0066, bz + 0.001, 0.0086, dk),
    );
    for (const q of [-1, 1])
      out.push(...pillars(4, 0.028, s * sx, 0.0066, bz + q * 0.012, 0.0145, 0.0032, lt));
    out.push(
      eave(s * sx, 0.021, bz, 0.03, 0.027, 0.003, 0.004, lt),
      part(box(0.022, 0.003, 0.019), st, [s * sx, 0.0252, bz]),
    );
  }
  return [
    ...out,
    ...palm(-0.112, 0.05, 0.05, 1),
    ...palm(0.112, 0.034, 0.056, 2),
    ...treeOf(0.104, -0.056, 0.036),
    ...treeOf(-0.1, -0.06, 0.04),
  ];
}

/** Anuradhapura: the vast white dome on its rings, with railing, ringed spire and four altars. */
function jetavana(): Parts {
  const wh: RGB = named([234, 230, 218], S.plaster);
  const old: RGB = named([206, 176, 150], S.brick);
  const st: RGB = named([190, 178, 154], S.stone);
  const br: RGB = named([172, 120, 92], S.brick);
  const out: Parts = [
    part(box(0.27, 0.003, 0.27), C.court, [0, 0, 0]),
    part(box(0.226, 0.0058, 0.226), st, [0, 0, 0]),
    part(box(0.22, 0.0062, 0.22), C.court, [0, 0, 0]),
  ];
  const y = 0.0062;
  for (let i = 0; i < 3; i++)
    out.push(
      part(cyl(0.0895 - i * 0.0045, 0.0905 - i * 0.0045, 0.0052, 48), i === 1 ? old : wh, [
        0,
        y + i * 0.0052,
        0,
      ]),
    );
  const yd = y + 0.0156;
  const r = 0.078;
  const prof: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const t = (i / 12) * (Math.PI / 2) * 0.93;
    prof.push([Math.cos(t) ** 0.86 * r, Math.sin(t) * r * 0.96]);
  }
  out.push(part(lathe(prof, 48), wh, [0, yd, 0]));
  // Where the plaster has weathered, a course of brick shows.
  out.push(part(cyl(r * 0.9885, r * 0.9995, 0.0022, 48), old, [0, yd + 0.0082, 0]));
  const yh = yd + r * 0.945;
  out.push(
    part(box(0.031, 0.0145, 0.031), wh, [0, yh, 0]),
    part(box(0.034, 0.0022, 0.034), st, [0, yh + 0.0135, 0]),
    part(box(0.034, 0.0018, 0.034), st, [0, yh + 0.003, 0]),
  );
  for (let q = 0; q < 4; q++)
    out.push(
      ...put(posts(7, 0.029, yh + 0.0045, 0.0162, 0.009, 0.0017, st), 0, 0, 0, (q * Math.PI) / 2),
    );
  out.push(part(cyl(0.0098, 0.0102, 0.0072, 16), wh, [0, yh + 0.0155, 0]));
  for (let i = 0; i < 9; i++)
    out.push(
      part(cyl(0.0086 - i * 0.0008, 0.0089 - i * 0.0008, 0.0024, 16), i % 2 ? st : wh, [
        0,
        yh + 0.0227 + i * 0.0026,
        0,
      ]),
    );
  out.push(part(POT, C.gold, [0, yh + 0.046, 0], 0, [0.0034, 0.0066, 0.0034]));
  // The four altars, the stairs and gates of the terrace.
  for (let q = 0; q < 4; q++)
    out.push(
      ...put(
        [
          wall(SQUARE, 0, y, 0.093, 0.027, 0.015, 0.021, wh),
          ...slabs(0, y + 0.021, 0.093, 0.024, 0.013, 0.008, 3, st, { top: 0.6, crown: false }),
          ...posts(4, 0.02, y + 0.0045, 0.101, 0.012, 0.002, st),
          ...stairs(0.022, 0.13, 0.006, 0.017, 4, st, 0, 0.0002),
          part(box(0.007, 0.015, 0.009), st, [-0.0175, 0.003, 0.117]),
          part(box(0.007, 0.015, 0.009), st, [0.0175, 0.003, 0.117]),
          ...posts(9, 0.074, 0.0062, 0.1105, 0.0058, 0.0024, wh, 0.066),
          ...posts(9, 0.074, 0.0062, 0.1105, 0.0058, 0.0024, wh, -0.066),
        ],
        0,
        0,
        0,
        (q * Math.PI) / 2,
      ),
    );
  // Monastery houses among the trees.
  for (const [x, z, rot] of [
    [-0.134, 0.066, 0],
    [0.136, 0.05, 1.57],
    [0.13, -0.09, 0],
    [-0.132, -0.072, 1.57],
  ] as const)
    out.push(
      ...put(
        [
          part(box(0.03, 0.0032, 0.022), st, [0, 0, 0]),
          part(box(0.022, 0.01, 0.014), br, [0, 0.0032, 0]),
          ...posts(4, 0.025, 0.0032, 0.0095, 0.0105, 0.002, wh),
          part(gable(0.031, 0.026, 0.0095), C.tile, [0, 0.013, 0]),
        ],
        x,
        0,
        z,
        rot,
      ),
    );
  for (const [x, z, h] of [
    [-0.145, 0.02, 0.046],
    [0.146, 0.002, 0.05],
    [-0.144, -0.12, 0.044],
    [0.144, 0.108, 0.046],
    [-0.14, 0.12, 0.05],
  ] as const)
    out.push(...palm(x, z, h, x * 40));
  return out;
}

/** Ellora: the temple left standing in a pit cut from the hill; bridges join its parts. */
function kailasa(): Parts {
  const hill: RGB = named([132, 142, 84], S.land);
  const rock: RGB = named([132, 112, 94], S.land);
  const cutc: RGB = named([150, 128, 108], S.stone);
  const st: RGB = named([192, 168, 140], S.stone);
  const lt: RGB = named([214, 194, 166], S.stone);
  const [a, zb, zf] = [0.057, -0.092, 0.092];
  const out: Parts = [part(box(a * 2, 0.0024, zf - zb), C.court, [0, 0, 0])];
  // The rim rises from the open front to the high cliff behind.
  const Hh = (z: number) => 0.026 + 0.05 * Math.min(1, Math.max(0, (zf - z) / (zf - zb))) ** 0.8;
  const M = 10;
  const path: [number, number][] = [];
  for (let i = 0; i <= M; i++) path.push([-a, zf + ((zb - zf) * i) / M]);
  for (let i = 1; i <= 6; i++) path.push([-a + (2 * a * i) / 6, zb]);
  for (let i = 1; i <= M; i++) path.push([a, zb + ((zf - zb) * i) / M]);
  const n = path.length;
  const inner: P3[] = [];
  const upper: P3[] = [];
  const lower: P3[] = [];
  const round = (i: number, k: number): [number, number] => {
    const t = ((138 + (264 * i) / (n - 1)) / 180) * Math.PI;
    return [Math.cos(t) * 0.113 * k, Math.sin(t) * 0.126 * k];
  };
  const out1 = (i: number): P3 => {
    const [x, z] = round(i, 1 + 0.05 * Math.sin(i * 1.7));
    return [x, Hh(z) * (0.88 + 0.05 * Math.sin(i * 2.1)), z];
  };
  const out2 = (i: number): P3 => {
    const [x, z] = round(i, 1.36 + 0.05 * Math.sin(i * 1.3));
    return [x, 0, z];
  };
  for (let i = 0; i + 1 < n; i++) {
    const [p, q] = [path[i]!, path[i + 1]!];
    const [t0, t1]: P3[] = [
      [p[0], Hh(p[1]), p[1]],
      [q[0], Hh(q[1]), q[1]],
    ];
    const [b0, b1]: P3[] = [
      [p[0] * 0.97, 0.001, p[1] * 0.985],
      [q[0] * 0.97, 0.001, q[1] * 0.985],
    ];
    inner.push(b0!, b1!, t1!, b0!, t1!, t0!);
    const [m0, m1, l0, l1] = [out1(i), out1(i + 1), out2(i), out2(i + 1)];
    upper.push(t0!, t1!, m1, t0!, m1, m0);
    lower.push(m0, m1, l1, m0, l1, l0);
  }
  // The two flanks of the open front.
  for (const i of [0, n - 1]) {
    const [x, z] = path[i]!;
    const face: P3[] = [[x, 0, z], [x, Hh(z), z], out1(i), out2(i)];
    const tri = [face[0]!, face[2]!, face[1]!, face[0]!, face[3]!, face[2]!];
    lower.push(...(i === 0 ? tri.reverse() : tri));
  }
  out.push(part(mesh(inner), cutc), part(mesh(upper), hill), part(mesh(lower), rock));
  // Pillared galleries hollowed into the three cliffs.
  const gallery = (w: number, x: number, y: number, z: number, rot: number) =>
    out.push(
      ...put(
        [
          part(box(w, 0.013, 0.0016), C.shade, [0, 0, 0]),
          ...posts(Math.round(w / 0.011), w * 0.94, 0, 0.0012, 0.013, 0.003, lt),
          part(box(w + 0.004, 0.0022, 0.005), st, [0, 0.013, 0.001]),
        ],
        x,
        y,
        z,
        rot,
      ),
    );
  for (const s of [-1, 1]) {
    gallery(0.12, s * (a - 0.0022), 0.0024, -0.024, (-s * Math.PI) / 2);
    gallery(0.06, s * (a - 0.0012), 0.026, -0.052, (-s * Math.PI) / 2);
  }
  gallery(0.09, 0, 0.0024, zb + 0.0026, 0);
  // The tall base with its elephants, the hall, the three-tiered tower.
  const zt = -0.05;
  const y = 0.0185;
  out.push(
    part(
      loft(oblong(1), [
        [1.06, 0],
        [1.06, 0.003],
        [1, 0.0044],
        [1, 0.0128],
        [1.06, 0.0142],
        [1.06, 0.0161],
      ]),
      st,
      [0, 0.0024, -0.03],
      0,
      [0.028, 1, 0.049],
    ),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++)
      out.push(
        part(box(0.0052, 0.0092, 0.0066), lt, [s * 0.029, 0.0046, -0.072 + i * 0.012]),
        part(box(0.0024, 0.0072, 0.0022), lt, [s * 0.0322, 0.0036, -0.072 + i * 0.012]),
      );
  out.push(
    wall(RATHA, 0, y, zt, 0.04, 0.038, 0.019, lt),
    ...storeys(0, y + 0.019, zt, 0.0385, 0.0385, 0.0225, 3, st, { top: 0.52, cells: 5 }),
    ...cap(0, y + 0.0415, zt, 0.0115, 0.0155, lt, 8),
  );
  for (const [x, z] of [
    [-0.021, -0.069],
    [0.021, -0.069],
    [-0.022, -0.043],
    [0.022, -0.043],
  ] as const)
    out.push(
      part(box(0.0085, 0.0095, 0.0085), st, [x, y, z]),
      ...slabs(x, y + 0.0095, z, 0.0095, 0.0095, 0.007, 3, lt, { top: 0.4 }),
    );
  out.push(
    wall(SQUARE, 0, y, -0.012, 0.041, 0.037, 0.0165, st),
    ...slabs(0, y + 0.0165, -0.012, 0.037, 0.033, 0.0042, 2, lt, { top: 0.7, crown: false }),
    part(cyl(0.0085, 0.0095, 0.0014, 12), lt, [0, y + 0.0207, -0.012]),
    part(dome(0.0052, 10), lt, [0, y + 0.022, -0.012], 0, [1, 0.5, 1]),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.006, 0.0125, 0.011), st, [s * 0.0225, y, -0.012]),
      door(s * 0.0258, y, -0.012, 0.0062, 0.0095, Math.PI / 2),
      ...put(
        stairs(0.0078, 0.0125, y - 0.0024, 0.014, 6, lt),
        s * 0.022,
        0.0024,
        -0.012 + 0.0001,
        (s * Math.PI) / 2,
      ),
    );
  // The bull's pavilion, the gate screen, and the bridges between them.
  const zn = 0.034;
  out.push(
    part(box(0.024, y - 0.0024, 0.022), st, [0, 0.0024, zn]),
    wall(SQUARE, 0, y, zn, 0.02, 0.019, 0.013, lt),
    ...slabs(0, y + 0.013, zn, 0.021, 0.02, 0.0045, 2, st, { top: 0.7, crown: false }),
    door(0, y, zn + 0.0112, 0.0062, 0.009),
  );
  out.push(
    part(box(0.0125, 0.0028, 0.016), st, [0, y - 0.0028, 0.0145]),
    part(box(0.0125, 0.0028, 0.026), st, [0, y - 0.0028, 0.058]),
  );
  const zg = 0.079;
  out.push(
    part(box(0.112, 0.0165, 0.0055), st, [0, 0, zg]),
    part(box(0.112, 0.0022, 0.0075), lt, [0, 0.0165, zg]),
    wall(oblong(1), 0, 0.001, zg, 0.034, 0.015, 0.0175, st),
    wall(oblong(1), 0, y, zg, 0.028, 0.013, 0.0125, lt),
    ...storeys(0, y + 0.0125, zg, 0.026, 0.012, 0.005, 1, st, { top: 0.8, cells: 5 }),
    door(0, 0.001, zg + 0.0088, 0.0072, 0.0125),
  );
  for (let i = 0; i < 12; i++)
    out.push(part(box(0.0052, 0.0034, 0.0044), lt, [(i / 11 - 0.5) * 0.102, 0.0187, zg]));
  // The two tall pillars and the pair of stone elephants in the court.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0072, 0.0058, 0.0072), st, [s * 0.03, 0.0024, zn]),
      part(box(0.0046, 0.031, 0.0046), lt, [s * 0.03, 0.0082, zn]),
      part(box(0.0064, 0.0024, 0.0064), st, [s * 0.03, 0.0392, zn]),
      part(cone(0.0026, 0.006, 6), lt, [s * 0.03, 0.0416, zn]),
    );
    out.push(
      part(box(0.0066, 0.0084, 0.0115), rock, [s * 0.034, 0.0024, 0.0585]),
      part(box(0.005, 0.0056, 0.0048), rock, [s * 0.034, 0.0058, 0.0665]),
      part(box(0.0018, 0.0062, 0.0018), rock, [s * 0.034, 0.0024, 0.069]),
    );
  }
  return [
    ...out,
    ...treeOf(-0.092, -0.04, 0.026, 'round', 0.05),
    ...treeOf(0.09, -0.06, 0.03, 'round', 0.054),
    ...treeOf(0.03, -0.114, 0.026, 'round', 0.062),
    ...treeOf(-0.044, -0.11, 0.022, 'round', 0.062),
  ];
}

/** Khajuraho: porch and halls climbing to a tower built of many towers, on a high platform. */
function kandariya(): Parts {
  const st: RGB = named([216, 172, 118], S.stone);
  const lt: RGB = named([234, 196, 146], S.stone);
  const dk: RGB = named([188, 144, 98], S.stone);
  const out: Parts = [
    part(box(0.206, 0.008, 0.112), dk, [-0.004, 0, 0]),
    part(box(0.202, 0.0014, 0.108), C.court, [-0.004, 0.008, 0]),
  ];
  const y0 = 0.0094;
  // The tall moulded plinth, widening where the arms stand.
  const foot = (x: number, w: number, d: number, plan: Plan = SQUARE) =>
    out.push(
      part(
        loft(plan, [
          [1, 0],
          [1, 0.0028],
          [0.95, 0.0036],
          [0.95, 0.0064],
          [0.98, 0.0072],
          [0.98, 0.0098],
          [0.92, 0.0106],
          [0.92, 0.0134],
          [0.95, 0.014],
          [0.95, 0.0156],
        ]),
        st,
        [x, y0, 0],
        0,
        [w / 2, 1, d / 2],
      ),
    );
  const X = -0.036;
  foot(X, 0.078, 0.078, STEP);
  foot(0.018, 0.05, 0.056);
  foot(0.052, 0.036, 0.034);
  foot(0.074, 0.022, 0.024);
  const y = y0 + 0.0156;
  // The great tower with its ring upon ring of lesser ones.
  out.push(wall(RATHA, X, y, 0, 0.058, 0.058, 0.023, st));
  const yt = y + 0.0225;
  out.push(...spire(X, yt, 0, 0.0255, 0.094, st, { n: 11 }));
  const rings: readonly (readonly [number, number, number, number, number])[] = [
    [4, 0, 0.0125, 0.0162, 0.066],
    [4, Math.PI / 4, 0.0205, 0.0105, 0.05],
    [4, 0, 0.0195, 0.0125, 0.045],
    [8, Math.PI / 8, 0.0238, 0.0078, 0.033],
    [4, 0, 0.0252, 0.0092, 0.029],
    [4, Math.PI / 4, 0.0305, 0.0068, 0.026],
    [12, Math.PI / 12, 0.0278, 0.0054, 0.018],
  ];
  rings.forEach(([n, turn, r, w, h], k) => {
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * TAU;
      out.push(
        ...spire(X + Math.cos(a) * r, yt - 0.0005, Math.sin(a) * r, w, h, k % 2 ? lt : st, {
          n: k < 1 ? 5 : 3,
          plan: k < 1 ? STEP : SQUARE,
          small: true,
        }),
      );
    }
  });
  // Pillared balconies on three sides, open to the light.
  const balcony = (x: number, z: number, w: number, rot: number) =>
    out.push(
      ...put(
        [
          part(box(w, 0.0185, 0.011), C.shade, [0, 0, 0]),
          part(box(w + 0.002, 0.006, 0.0125), lt, [0, 0, 0]),
          ...pillars(3, w - 0.001, 0, 0.006, 0.0055, 0.0125, 0.003, lt),
          eave(0, 0.0178, 0, w, 0.0115, 0.0028, 0.0034, lt),
          ...slabs(0, 0.0215, -0.001, w, 0.011, 0.0055, 3, st, { crown: false }),
        ],
        x,
        y,
        z,
        rot,
      ),
    );
  balcony(X, 0.0325, 0.0165, 0);
  balcony(X, -0.0325, 0.0165, Math.PI);
  balcony(X - 0.0325, 0, 0.0165, -Math.PI / 2);
  // The halls, each roof lower than the last.
  out.push(
    wall(RATHA, 0.013, y, 0, 0.044, 0.047, 0.0205, st),
    ...slabs(0.012, y + 0.0205, 0, 0.044, 0.044, 0.0335, 9, st, { top: 0.16 }),
  );
  balcony(0.014, 0.026, 0.0145, 0);
  balcony(0.014, -0.026, 0.0145, Math.PI);
  out.push(
    wall(SQUARE, 0.047, y, 0, 0.027, 0.029, 0.017, st),
    ...slabs(0.047, y + 0.017, 0, 0.03, 0.03, 0.022, 7, lt, { top: 0.18 }),
  );
  out.push(
    part(box(0.018, 0.006, 0.021), lt, [0.0705, y, 0]),
    part(box(0.014, 0.0145, 0.015), C.shade, [0.0665, y, 0]),
    ...pillars(2, 0.017, 0.0785, y, 0, 0.0145, 0.0034, lt, 'z'),
    ...pillars(2, 0.017, 0.0645, y, 0, 0.0145, 0.0034, lt, 'z'),
    eave(0.0705, y + 0.0138, 0, 0.018, 0.021, 0.0026, 0.0034, lt),
    ...slabs(0.0705, y + 0.0172, 0, 0.0195, 0.022, 0.0125, 5, st, { top: 0.2 }),
  );
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++)
      out.push(part(box(0.0034, 0.011, 0.0016), lt, [0.038 + i * 0.006, y + 0.0045, s * 0.0152]));
  out.push(
    ...put(stairs(0.014, 0.024, y - y0, 0.0235, 8, lt), 0.0835, y0, 0, Math.PI / 2),
    ...put(stairs(0.03, 0.016, 0.0088, 0.016, 5, lt), 0.099, 0, 0, Math.PI / 2),
  );
  // Corner shrines of the platform and a pool in the shade.
  for (const [x, z] of [
    [-0.094, 0.044],
    [-0.094, -0.044],
    [0.086, -0.044],
  ] as const)
    out.push(
      wall(SQUARE, x, y0, z, 0.012, 0.012, 0.008, st),
      ...spire(x, y0 + 0.008, z, 0.0058, 0.021, lt, { n: 4, plan: STEP, small: true }),
    );
  return [
    ...out,
    ...treeOf(0.09, 0.076, 0.042),
    ...treeOf(-0.1, 0.078, 0.036),
    ...treeOf(-0.088, -0.078, 0.044),
    ...treeOf(0.114, -0.062, 0.034),
  ];
}

/** Konark: the sun god's chariot in stone: twenty-four wheels, seven horses, hall and tower. */
function konark(): Parts {
  const st: RGB = named([178, 122, 96], S.stone);
  const lt: RGB = named([206, 154, 122], S.stone);
  const dk: RGB = named([146, 98, 78], S.stone);
  const out: Parts = [part(box(0.27, 0.0016, 0.15), [212, 188, 140], [0.012, 0, 0])];
  const y0 = 0.0016;
  // The plinth: the body of the car.
  const base = (x: number, w: number, d: number) =>
    out.push(
      part(
        loft(oblong(1), [
          [1.02, 0],
          [1.02, 0.0024],
          [0.98, 0.0036],
          [0.98, 0.0146],
          [1.03, 0.0158],
          [1.03, 0.0186],
        ]),
        st,
        [x, y0, 0],
        0,
        [w / 2, 1, d / 2],
      ),
    );
  base(-0.052, 0.084, 0.078);
  base(0.026, 0.084, 0.072);
  const wheel = (x: number, z: number): void => {
    const s = Math.sign(z);
    out.push(
      part(cyl(0.0102, 0.0102, 0.0012, 18), dk, [x, y0 + 0.0114, z], 0, [1, 1, 1], Math.PI / 2),
      part(new THREE.TorusGeometry(0.0104, 0.0014, 4, 18), lt, [x, y0 + 0.0114, z + s * 0.0014]),
      part(
        cyl(0.0028, 0.0028, 0.0042, 8),
        lt,
        [x, y0 + 0.0114, z - s * 0.0004],
        0,
        [1, 1, 1],
        (s * Math.PI) / 2,
      ),
    );
    for (let i = 0; i < 4; i++)
      out.push(
        part(
          box(0.0014, 0.0196, 0.0014),
          lt,
          [
            x - Math.sin((i * Math.PI) / 4) * -0.0098,
            y0 + 0.0114 - Math.cos((i * Math.PI) / 4) * 0.0098,
            z + s * 0.0013,
          ],
          0,
          [1, 1, 1],
          0,
          (i * Math.PI) / 4,
        ),
      );
  };
  for (const s of [-1, 1]) {
    for (const x of [-0.084, -0.06, -0.036]) wheel(x, s * 0.0408);
    for (const x of [0.0, 0.052]) wheel(x, s * 0.0378);
    wheel(0.0265 - 0.0035, s * 0.0378);
  }
  // Six more wheels stand by the front stair and the rear.
  for (const s of [-1, 1])
    for (const z of [0.018, 0.031])
      out.push(
        ...put(
          [
            part(cyl(0.006, 0.006, 0.0012, 14), dk, [0, 0, 0], 0, [1, 1, 1], Math.PI / 2),
            part(new THREE.TorusGeometry(0.0062, 0.0011, 4, 14), lt, [0, 0, 0.001]),
          ],
          0.0695,
          y0 + 0.0092,
          s * z,
          Math.PI / 2,
        ),
      );
  const y = y0 + 0.0186;
  // The great tower.
  const X = -0.056;
  out.push(
    wall(RATHA, X, y, 0, 0.062, 0.062, 0.0225, st),
    ...spire(X, y + 0.0225, 0, 0.0305, 0.111, st, { late: true, n: 12 }),
  );
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2;
    out.push(
      ...spire(X + Math.cos(a) * 0.0262, y + 0.022, Math.sin(a) * 0.0262, 0.0088, 0.042, lt, {
        late: true,
        n: 5,
        plan: STEP,
        small: true,
      }),
    );
    const b = a + Math.PI / 4;
    out.push(
      ...spire(X + Math.cos(b) * 0.0335, y + 0.022, Math.sin(b) * 0.0335, 0.0062, 0.026, lt, {
        late: true,
        n: 4,
        plan: STEP,
        small: true,
      }),
    );
    out.push(door(X + Math.sin(a) * 0.0315, y + 0.0055, Math.cos(a) * 0.0315, 0.0074, 0.0125, a));
  }
  // The hall under its three-staged roof.
  const XH = 0.024;
  out.push(
    wall(RATHA, XH, y, 0, 0.062, 0.062, 0.0235, lt),
    ...slabs(XH, y + 0.0235, 0, 0.066, 0.066, 0.036, 13, st, { top: 0.32, gaps: [4, 8] }),
  );
  for (const s of [-1, 1])
    out.push(
      door(XH, y, s * 0.0314, 0.0092, 0.0185),
      part(box(0.0125, 0.0024, 0.0024), lt, [XH, y + 0.0185, s * 0.0316]),
      ...put(stairs(0.0155, 0.016, 0.0186, 0.016, 7, lt), XH, y0, s * 0.0374, s > 0 ? 0 : Math.PI),
    );
  out.push(
    door(XH + 0.0314, y, 0, 0.0092, 0.0185, Math.PI / 2),
    ...put(stairs(0.0185, 0.021, 0.0186, 0.021, 8, lt), 0.0688, y0, 0, Math.PI / 2),
  );
  out.push(part(box(0.016, 0.022, 0.03), st, [-0.0125, y, 0]));
  // Seven horses in harness ahead of the car.
  for (let i = 0; i < 7; i++) {
    const s = i < 4 ? -1 : 1;
    const k = i < 4 ? i : i - 4;
    out.push(
      ...put(
        horseOf(lt),
        0.098 + (k % 2) * 0.026,
        y0,
        s * (0.0165 + Math.floor(k / 2) * 0.0155),
        0,
        1.45,
      ),
    );
  }
  out.push(
    part(box(0.052, 0.0016, 0.0016), dk, [0.094, y0 + 0.0125, 0.0225]),
    part(box(0.052, 0.0016, 0.0016), dk, [0.094, y0 + 0.0125, -0.0225]),
  );
  // The court wall, with its small shrine and trees by the shore.
  for (const s of [-1, 1]) out.push(part(box(0.27, 0.0074, 0.0036), dk, [0.012, 0, s * 0.0732]));
  out.push(
    part(box(0.0036, 0.0074, 0.15), dk, [-0.1212, 0, 0]),
    wall(SQUARE, -0.098, y0, 0.056, 0.018, 0.018, 0.0105, st),
    ...slabs(-0.098, y0 + 0.0105, 0.056, 0.019, 0.019, 0.0115, 5, lt),
  );
  return [
    ...out,
    ...palm(-0.03, -0.086, 0.05, 1),
    ...palm(0.138, -0.064, 0.058, 2),
    ...palm(-0.106, -0.056, 0.05, 3),
  ];
}

/** A stone horse stepping forward along +x. */
const horseOf = (c: RGB): Parts => [
  part(new THREE.SphereGeometry(1, 8, 6), c, [0, 0.0098, 0], 0, [0.0078, 0.0036, 0.003]),
  part(box(0.0036, 0.0118, 0.0026), c, [0.0056, 0.0096, 0], 0, [1, 1, 1], 0, -0.32),
  part(box(0.0062, 0.0026, 0.0022), c, [0.0112, 0.0182, 0], 0, [1, 1, 1], 0, -0.6),
  part(box(0.0014, 0.0078, 0.0013), c, [-0.0056, 0, 0.0014]),
  part(box(0.0014, 0.0078, 0.0013), c, [-0.0042, 0, -0.0014]),
  part(box(0.0014, 0.0078, 0.0013), c, [0.005, 0, 0.0014]),
  part(box(0.0064, 0.0014, 0.0013), c, [0.0074, 0.0068, -0.0014], 0, [1, 1, 1], 0, 0.3),
  part(box(0.0012, 0.0066, 0.0012), c, [-0.0082, 0.005, 0], 0, [1, 1, 1], 0, -0.3),
];

/** Bhubaneswar: tall ribbed tower and three halls in a walled court of many shrines, by its tank. */
function lingaraja(): Parts {
  const st: RGB = named([192, 156, 116], S.stone);
  const lt: RGB = named([214, 182, 142], S.stone);
  const wl: RGB = named([172, 122, 92], S.stone);
  const [W, D] = [0.21, 0.124];
  const cz = -0.036;
  const out: Parts = [part(box(W, 0.0024, D), C.court, [0, 0, cz])];
  for (const s of [-1, 1])
    out.push(
      part(box(W, 0.0135, 0.0056), wl, [0, 0, cz + (s * D) / 2]),
      part(box(W, 0.0018, 0.0076), lt, [0, 0.0135, cz + (s * D) / 2]),
      part(box(0.0056, 0.0135, D), wl, [(s * W) / 2, 0, cz]),
      part(box(0.0076, 0.0018, D), lt, [(s * W) / 2, 0.0135, cz]),
    );
  const y = 0.0066;
  const X = -0.052;
  out.push(part(box(0.176, 0.0042, 0.064), wl, [-0.003, 0.0024, cz]));
  // The tower, ribbed all the way up.
  out.push(
    wall(RATHA, X, y, cz, 0.05, 0.05, 0.022, st),
    ...spire(X, y + 0.022, cz, 0.0252, 0.126, st, { late: true, n: 14 }),
  );
  for (let q = 0; q < 4; q++) {
    const a = (q * Math.PI) / 2;
    out.push(
      ...spire(X + Math.cos(a) * 0.0228, y + 0.02, cz + Math.sin(a) * 0.0228, 0.0058, 0.034, lt, {
        late: true,
        n: 4,
        plan: STEP,
        small: true,
      }),
      door(X + Math.sin(a) * 0.0256, y + 0.005, cz + Math.cos(a) * 0.0256, 0.0066, 0.011, a),
    );
    out.push(
      part(box(0.0046, 0.0052, 0.0046), lt, [
        X + Math.cos(a) * 0.0262,
        y + 0.08,
        cz + Math.sin(a) * 0.0262,
      ]),
    );
  }
  // Audience hall, dance hall, hall of offerings.
  const hall = (
    x: number,
    w: number,
    d: number,
    h: number,
    rise: number,
    n: number,
    open = false,
  ): void => {
    out.push(wall(open ? SQUARE : RATHA, x, y, cz, w, d, h, open ? lt : st));
    if (open)
      out.push(...slabs(x, y + h, cz, w * 1.1, d * 1.1, rise, n, st, { top: 0.72, crown: false }));
    else
      out.push(
        ...slabs(x, y + h, cz, w * 1.1, d * 1.1, rise, n, st, {
          top: 0.24,
          gaps: [Math.floor(n / 2)],
        }),
      );
    for (const s of [-1, 1])
      for (const u of open ? [-0.26, 0, 0.26] : [0])
        out.push(door(x + u * w, y, cz + s * (d / 2 + 0.0004), w * (open ? 0.17 : 0.2), h * 0.72));
  };
  hall(-0.005, 0.042, 0.046, 0.0185, 0.0375, 11);
  hall(0.0355, 0.034, 0.036, 0.0145, 0.0062, 3, true);
  hall(0.071, 0.03, 0.036, 0.0165, 0.0265, 8);
  // Shrines given by many hands, all round the court.
  const shrine = (x: number, z: number, s: number): void => {
    out.push(
      part(box(0.0125 * s, 0.0085 * s, 0.0125 * s), st, [x, 0.0024, z]),
      ...spire(x, 0.0024 + 0.0085 * s, z, 0.0064 * s, 0.0235 * s, lt, {
        late: true,
        n: 4,
        plan: s > 0.96 ? STEP : SQUARE,
        small: true,
      }),
      door(x, 0.0024, z + 0.0064 * s, 0.0038 * s, 0.006 * s),
    );
  };
  for (const [x, z, s] of [
    [-0.092, -0.086, 1.1],
    [-0.092, 0.014, 1.2],
    [-0.092, -0.036, 0.9],
    [-0.068, 0.017, 0.8],
    [-0.042, 0.016, 1],
    [-0.014, 0.017, 0.75],
    [0.014, 0.016, 0.9],
    [0.062, 0.017, 0.75],
    [0.09, 0.012, 1.1],
    [0.092, -0.062, 0.85],
    [0.09, -0.086, 1.1],
    [0.05, -0.089, 0.8],
    [0.02, -0.088, 1],
    [-0.014, -0.089, 0.8],
    [-0.05, -0.088, 1.05],
  ] as const)
    shrine(x, z, s);
  // The lion gate towards the tank.
  const zg = cz + D / 2;
  out.push(
    part(box(0.02, 0.0175, 0.0135), lt, [0.038, 0, zg]),
    ...slabs(0.038, 0.0175, zg, 0.023, 0.0165, 0.0115, 5, st),
    door(0.038, 0, zg + 0.0072, 0.0078, 0.0125),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.0046, 0.0058, 0.0066), lt, [0.038 + s * 0.013, 0, zg + 0.0066]),
      part(box(0.0038, 0.0044, 0.0036), lt, [0.038 + s * 0.013, 0.0052, zg + 0.0084]),
    );
  // The great tank with its stepped banks and island shrine.
  const zt = 0.079;
  out.push(
    part(box(0.17, 0.0034, 0.08), wl, [-0.012, 0, zt]),
    part(box(0.16, 0.0042, 0.07), lt, [-0.012, 0, zt]),
    part(box(0.15, 0.0048, 0.06), WATER, [-0.012, 0, zt]),
  );
  out.push(part(box(0.022, 0.0072, 0.018), wl, [-0.03, 0, zt]));
  const n0 = out.length;
  shrine(-0.03, zt, 0.95);
  for (let i = n0; i < out.length; i++) out[i]!.translate(0, 0.0048, 0);
  return [
    ...out,
    ...palm(-0.112, 0.058, 0.05, 1),
    ...palm(0.092, 0.05, 0.054, 2),
    ...palm(0.096, 0.098, 0.046, 3),
    ...treeOf(-0.11, 0.1, 0.034),
  ];
}

/** Martand: the tall grey shrine with its double stone roof, in a colonnaded court of cells. */
function martand(): Parts {
  const st: RGB = named([178, 176, 166], S.stone);
  const lt: RGB = named([206, 204, 194], S.stone);
  const dk: RGB = [146, 145, 140];
  const [W, D] = [0.158, 0.216];
  const out: Parts = [
    part(box(W + 0.022, 0.0036, D + 0.022), dk, [0, 0, 0]),
    part(box(W + 0.014, 0.0044, D + 0.014), [150, 152, 100], [0, 0, 0]),
  ];
  const y = 0.0044;
  // A cell: a gabled front with a three-lobed arch, between fluted columns.
  const cell = (x: number, z: number, rot: number): void => {
    out.push(
      ...put(
        [
          part(box(0.0128, 0.0128, 0.0085), st, [0, 0, 0]),
          part(gable(0.0095, 0.0142, 0.0072), dk, [0, 0.0128, 0], Math.PI / 2),
          leaf('trefoil', 0, 0.0008, 0.0044, 0.0094, 0.0132),
          part(cyl(0.0012, 0.0014, 0.0132, 6), lt, [0.0074, 0, 0.0062]),
          part(box(0.0152, 0.0018, 0.0044), lt, [0, 0.0132, 0.0062]),
        ],
        x,
        y,
        z,
        rot,
      ),
    );
  };
  const nx = 10;
  const nz = 14;
  for (let i = 0; i < nx; i++) {
    const x = ((i + 0.5) / nx - 0.5) * W;
    cell(x, -D / 2 + 0.004, 0);
    if (Math.abs(x) > 0.024) cell(x, D / 2 - 0.004, Math.PI);
  }
  for (let i = 1; i < nz - 1; i++) {
    const z = ((i + 0.5) / nz - 0.5) * D;
    cell(-W / 2 + 0.004, z, Math.PI / 2);
    cell(W / 2 - 0.004, z, -Math.PI / 2);
  }
  // A shrine-shaped body under two stone pyramids, its gables set with three-lobed arches.
  const roofed = (z: number, y0: number, w: number, d: number, h: number, k: number): void => {
    out.push(wall(SQUARE, 0, y0, z, w, d, h, st));
    out.push(
      part(
        loft(SQUARE, [
          [1.14, 0],
          [1.14, h * 0.05],
          [0.62, h * k],
          [0.62, h * k],
        ]),
        dk,
        [0, y0 + h, z],
        0,
        [w / 2, 1, d / 2],
      ),
    );
    out.push(
      part(
        loft(SQUARE, [
          [1, 0],
          [1, h * 0.17],
        ]),
        lt,
        [0, y0 + h * (1 + k), z],
        0,
        [w * 0.29, 1, d * 0.29],
      ),
    );
    out.push(
      part(
        loft(SQUARE, [
          [1.2, 0],
          [1.2, h * 0.05],
          [0.04, h * k * 1.7],
        ]),
        dk,
        [0, y0 + h * (1.17 + k), z],
        0,
        [w * 0.32, 1, d * 0.32],
      ),
    );
  };
  const zc = -0.032;
  out.push(
    part(
      loft(oblong(1), [
        [1, 0],
        [1, 0.003],
        [0.96, 0.004],
        [0.96, 0.0098],
        [1, 0.0108],
        [1, 0.0132],
      ]),
      st,
      [0, y, zc + 0.014],
      0,
      [0.0375, 1, 0.056],
    ),
  );
  const y1 = y + 0.0132;
  roofed(zc, y1, 0.05, 0.05, 0.034, 0.66);
  const porch = (x: number, z: number, rot: number, s: number): void => {
    out.push(
      ...put(
        [
          part(box(0.0245 * s, 0.026 * s, 0.0085), lt, [0, 0, 0]),
          part(gable(0.0095, 0.029 * s, 0.0165 * s), lt, [0, 0.026 * s, 0], Math.PI / 2),
          leaf('trefoil', 0, 0.0004, 0.0051, 0.0205 * s, 0.0325 * s),
          ...pillars(2, 0.0245 * s, 0, 0, 0.0056, 0.0255 * s, 0.0036, st),
        ],
        x,
        y1,
        z,
        rot,
      ),
    );
  };
  porch(0, zc + 0.0275, 0, 1.12);
  porch(0, zc - 0.0275, Math.PI, 1);
  for (const s of [-1, 1]) porch(s * 0.0275, zc, (s * Math.PI) / 2, 1);
  // The two side shrines flanking the antechamber, and the stair.
  for (const s of [-1, 1])
    out.push(
      part(box(0.0155, 0.0185, 0.022), st, [s * 0.0255, y1, zc + 0.0455]),
      part(
        loft(SQUARE, [
          [1.12, 0],
          [0.62, 0.0082],
          [0.62, 0.0106],
          [0.72, 0.0106],
          [0.04, 0.0205],
        ]),
        dk,
        [s * 0.0255, y1 + 0.0185, zc + 0.0455],
        0,
        [0.0078, 1, 0.011],
      ),
      leaf('trefoil', s * 0.0255, y1, zc + 0.0567, 0.0105, 0.0165),
    );
  out.push(...stairs(0.024, zc + 0.0885, 0.0132, 0.019, 7, lt, 0, y));
  // The gatehouse, almost as tall as the shrine, and a stone basin in the court.
  const zg = D / 2 - 0.002;
  out.push(
    part(box(0.034, 0.0245, 0.024), st, [0, y, zg]),
    part(
      loft(SQUARE, [
        [1.1, 0],
        [0.6, 0.0125],
        [0.6, 0.0155],
        [0.7, 0.0155],
        [0.04, 0.0305],
      ]),
      dk,
      [0, y + 0.0245, zg],
      0,
      [0.017, 1, 0.013],
    ),
  );
  for (const s of [-1, 1])
    out.push(
      ...put(
        [
          part(box(0.0175, 0.0205, 0.004), lt, [0, 0, 0]),
          part(gable(0.0046, 0.021, 0.0118), lt, [0, 0.0205, 0], Math.PI / 2),
          leaf('trefoil', 0, 0, 0.0025, 0.0155, 0.0255),
        ],
        0,
        y,
        zg + s * 0.0135,
        s > 0 ? 0 : Math.PI,
      ),
    );
  out.push(
    ...stairs(0.026, zg + 0.031, 0.0044, 0.0125, 3, lt),
    part(box(0.016, 0.0014, 0.012), st, [-0.042, y, 0.045]),
    part(box(0.0125, 0.0018, 0.0085), WATER, [-0.042, y, 0.045]),
  );
  return [
    ...out,
    ...treeOf(-0.104, 0.07, 0.044, 'cypress'),
    ...treeOf(-0.108, 0.036, 0.036, 'cypress'),
    ...treeOf(0.106, 0.084, 0.046, 'cypress'),
    ...treeOf(0.108, -0.07, 0.04, 'cypress'),
    ...treeOf(-0.106, -0.09, 0.034, 'round'),
  ];
}

/** Madurai: tall painted gate towers round the double shrine, a pillared pool beside it. */
function meenakshi(): Parts {
  const st: RGB = named([204, 168, 126], S.stone);
  const pl: RGB = [206, 162, 124];
  const tones: readonly RGB[] = [
    [186, 118, 94],
    [212, 182, 130],
    [122, 152, 144],
  ];
  const wl: RGB = named([190, 142, 108], S.stone);
  const [W, D] = [0.206, 0.224];
  const out: Parts = [part(box(W, 0.0024, D), C.court, [0, 0, 0])];
  const ringWall = (w: number, d: number, h: number, t: number, z = 0): void => {
    for (const s of [-1, 1])
      out.push(
        part(box(w, h, t), wl, [0, 0, z + (s * d) / 2]),
        part(box(w + 0.001, 0.0016, t + 0.0016), st, [0, h, z + (s * d) / 2]),
        part(box(t, h, d), wl, [(s * w) / 2, 0, z]),
        part(box(t + 0.0016, 0.0016, d + 0.001), st, [(s * w) / 2, h, z]),
      );
  };
  ringWall(W, D, 0.0135, 0.0056);
  ringWall(0.112, 0.104, 0.0165, 0.005, -0.034);
  const gate = (x: number, z: number, rot: number, w: number, h: number, n: number): void => {
    const base = h * 0.2;
    out.push(
      ...put(
        [
          wall(oblong(1), 0, 0, 0, w, w * 0.62, base, st),
          door(0, 0, w * 0.348, w * 0.19, base * 0.86),
          door(0, 0, -w * 0.348, w * 0.19, base * 0.86),
          ...storeys(0, base, 0, w * 0.98, w * 0.6, h * 0.62, n, pl, {
            top: 0.52,
            cells: 5,
            tones,
          }),
          ...barrel(0, h * 0.82, 0, w * 0.46, w * 0.26, h * 0.17, tones[0]!),
        ],
        x,
        0,
        z,
        rot,
      ),
    );
  };
  gate(0, D / 2, 0, 0.05, 0.112, 7);
  gate(0, -D / 2, 0, 0.048, 0.104, 7);
  gate(W / 2, 0.004, Math.PI / 2, 0.048, 0.106, 7);
  gate(-W / 2, 0.004, Math.PI / 2, 0.048, 0.1, 7);
  gate(0.02, 0.018, 0, 0.026, 0.05, 4);
  // Roofed halls within the inner wall, and the two shrines with gilded crowns.
  out.push(
    part(box(0.104, 0.0125, 0.094), st, [0, 0.0024, -0.034]),
    part(box(0.1, 0.001, 0.09), C.pale, [0, 0.0149, -0.034]),
  );
  for (const [x, s] of [
    [-0.026, 0.85],
    [0.02, 1.1],
  ] as const) {
    const z = -0.046;
    out.push(
      part(box(0.026 * s, 0.0085, 0.026 * s), st, [x, 0.0149, z]),
      ...storeys(x, 0.0234, z, 0.022 * s, 0.022 * s, 0.0105 * s, 2, C.gold, {
        top: 0.66,
        cells: 3,
      }),
      ...cap(x, 0.0234 + 0.0105 * s, z, 0.0066 * s, 0.0105 * s, C.gold),
    );
  }
  // The pool of the golden lily with its pillared walk.
  const [px, pz] = [-0.054, 0.062];
  out.push(
    part(box(0.068, 0.0036, 0.062), st, [px, 0.0004, pz]),
    part(box(0.05, 0.0044, 0.044), wl, [px, 0.0004, pz]),
    part(box(0.044, 0.0048, 0.038), WATER, [px, 0.0004, pz]),
  );
  for (const s of [-1, 1])
    out.push(
      ...pillars(9, 0.062, px, 0.004, pz + s * 0.0275, 0.0085, 0.0026, st),
      ...pillars(8, 0.055, px + s * 0.031, 0.004, pz, 0.0085, 0.0026, st, 'z'),
      part(box(0.069, 0.0024, 0.0085), C.pale, [px, 0.0125, pz + s * 0.0275]),
      part(box(0.0085, 0.0024, 0.055), C.pale, [px + s * 0.031, 0.0125, pz]),
    );
  out.push(
    part(cyl(0.0008, 0.0008, 0.006, 5), C.gold, [px, 0.005, pz]),
    part(KNOB, C.gold, [px, 0.0105, pz], 0, [0.0034, 0.0026, 0.0034]),
  );
  // A hall of many pillars across the court.
  out.push(
    part(box(0.044, 0.0034, 0.05), st, [0.062, 0.0024, 0.066]),
    part(box(0.034, 0.0085, 0.04), C.shade, [0.062, 0.0058, 0.066]),
    part(box(0.047, 0.0024, 0.053), C.pale, [0.062, 0.0145, 0.066]),
  );
  for (const s of [-1, 1])
    out.push(
      ...pillars(7, 0.041, 0.062, 0.0058, 0.066 + s * 0.0235, 0.0088, 0.0028, st),
      ...pillars(8, 0.047, 0.062 + s * 0.0205, 0.0058, 0.066, 0.0088, 0.0028, st, 'z'),
    );
  return [
    ...out,
    ...palm(-0.076, -0.09, 0.042, 1, 0.002),
    ...palm(0.08, -0.088, 0.046, 2, 0.002),
    ...palm(-0.082, 0.014, 0.04, 3, 0.002),
  ];
}

/** Nalanda: a row of brick monasteries round their courts, facing a row of tall temples. */
function nalanda(): Parts {
  const br: RGB = named([172, 122, 98], S.brick);
  const lb: RGB = named([196, 150, 122], S.brick);
  const db: RGB = named([142, 98, 80], S.brick);
  const pl: RGB = named([222, 206, 174], S.plaster);
  const out: Parts = [
    part(box(0.27, 0.002, 0.2), [170, 156, 104], [0, 0, 0]),
    part(box(0.25, 0.0026, 0.026), C.court, [0, 0, 0.004]),
  ];
  // Monasteries: storeys of cells round a court, with corner towers.
  const vihara = (x: number, z: number): void => {
    const [w, h] = [0.055, 0.0255];
    const p: Parts = [part(box(w * 0.62, 0.0028, w * 0.62), C.court, [0, 0, 0])];
    for (let q = 0; q < 4; q++) {
      const side: Parts = [
        part(box(w, h, 0.0115), br, [0, 0, w / 2 - 0.0058]),
        part(box(w + 0.0014, 0.0016, 0.0136), lb, [0, h, w / 2 - 0.0058]),
        part(box(w * 0.94, 0.0014, 0.0008), lb, [0, h * 0.5, w / 2 + 0.0002]),
      ];
      for (let i = 0; i < 6; i++)
        for (const yy of [0.0044, 0.0162])
          if (q !== 2 || i < 2 || i > 3)
            side.push(
              leaf('round', ((i + 0.5) / 6 - 0.5) * w * 0.84, yy, w / 2 + 0.0004, 0.0036, 0.0064),
            );
      side.push(
        part(box(0.0125, h + 0.0068, 0.0125), lb, [w / 2 - 0.0052, 0, w / 2 - 0.0052]),
        ...slabs(w / 2 - 0.0052, h + 0.0068, w / 2 - 0.0052, 0.0135, 0.0135, 0.0062, 3, db, {
          top: 0.4,
          crown: false,
        }),
      );
      p.push(...put(side, 0, 0, 0, (q * Math.PI) / 2));
    }
    // The gate faces the temples across the way.
    p.push(
      part(box(0.017, h + 0.0034, 0.0075), lb, [0, 0, -w / 2 - 0.0012]),
      leaf('round', 0, 0, -w / 2 - 0.0053, 0.0078, 0.015, Math.PI),
      ...slabs(0, h + 0.0034, -w / 2 - 0.0012, 0.0185, 0.009, 0.0062, 3, db, {
        top: 0.5,
        crown: false,
      }),
    );
    out.push(...put(p, x, 0.002, z));
  };
  for (let i = 0; i < 4; i++) vihara((i - 1.5) * 0.0655, 0.058);
  // Temples: a tower on terraces, a lesser tower at each corner.
  const temple = (x: number, z: number, s: number): void => {
    const p: Parts = [
      part(
        loft(SQUARE, [
          [1, 0],
          [1, 0.0125],
          [0.95, 0.0125],
          [0.95, 0.0145],
        ]),
        br,
        [0, 0, 0],
        0,
        [0.036, 1, 0.036],
      ),
      part(
        loft(SQUARE, [
          [1, 0],
          [1, 0.0135],
          [0.94, 0.0155],
        ]),
        lb,
        [0, 0.0145, 0],
        0,
        [0.0245, 1, 0.0245],
      ),
    ];
    for (let q = 0; q < 4; q++) {
      const side: Parts = [];
      for (let i = 0; i < 7; i++)
        side.push(
          leaf('round', ((i + 0.5) / 7 - 0.5) * 0.064, 0.0034, 0.0363, 0.0056, 0.0076, 0, db),
        );
      for (let i = 0; i < 5; i++)
        side.push(
          leaf('round', ((i + 0.5) / 5 - 0.5) * 0.045, 0.0172, 0.0248, 0.0054, 0.0082, 0, db),
        );
      side.push(
        part(box(0.0125, 0.012, 0.0125), lb, [0.0285, 0.0145, 0.0285]),
        ...slabs(0.0285, 0.0265, 0.0285, 0.0135, 0.0135, 0.0105, 3, br, { top: 0.5, crown: false }),
        part(dome(0.0034, 8), pl, [0.0285, 0.037, 0.0285], 0, [1, 1.1, 1]),
        part(cone(0.0009, 0.004, 5), C.gold, [0.0285, 0.0402, 0.0285]),
      );
      p.push(...put(side, 0, 0, 0, (q * Math.PI) / 2));
    }
    p.push(
      wall(RATHA, 0, 0.03, 0, 0.028, 0.028, 0.0145, br),
      ...storeys(0, 0.0445, 0, 0.0275, 0.0275, 0.033, 6, lb, { top: 0.42, cells: 3 }),
      part(dome(0.0066, 12), pl, [0, 0.0775, 0], 0, [1, 0.95, 1]),
      part(box(0.0042, 0.0026, 0.0042), pl, [0, 0.0835, 0]),
      part(cone(0.0018, 0.0095, 8), C.gold, [0, 0.0861, 0]),
    );
    p.push(door(0, 0.03, 0.0152, 0.0062, 0.0098), ...stairs(0.0145, 0.052, 0.03, 0.037, 11, pl));
    out.push(...put(p, x, 0.002, z, 0, s));
  };
  temple(-0.07, -0.05, 1.12);
  temple(0.026, -0.054, 0.8);
  temple(0.097, -0.054, 0.72);
  // Small memorial stupas, a pool, and trees that shade the lessons.
  for (const [x, z, s] of [
    [-0.022, -0.028, 1],
    [-0.014, -0.048, 0.8],
    [-0.018, -0.076, 1.1],
    [0.062, -0.03, 0.8],
    [0.064, -0.078, 1],
  ] as const)
    out.push(
      part(cyl(0.0052 * s, 0.0056 * s, 0.0036 * s, 12), br, [x, 0.002, z]),
      part(dome(0.0046 * s, 10), pl, [x, 0.002 + 0.0036 * s, z]),
      part(cone(0.0013 * s, 0.006 * s, 6), C.gold, [x, 0.002 + 0.0078 * s, z]),
    );
  out.push(
    part(box(0.03, 0.0024, 0.016), br, [0.115, 0.001, -0.004]),
    part(box(0.026, 0.0028, 0.012), WATER, [0.115, 0.001, -0.004]),
  );
  return [
    ...out,
    ...treeOf(-0.122, -0.01, 0.034),
    ...treeOf(-0.124, -0.084, 0.03),
    ...treeOf(0.128, -0.084, 0.034),
    ...palm(0.128, 0.022, 0.044, 1),
    ...treeOf(-0.016, 0.006, 0.026),
  ];
}

/** Delhi: the fluted red tower and the great arched screen of the mosque it called to prayer. */
function qutbMinar(): Parts {
  const red: RGB = named([188, 98, 72], S.stone);
  const lred: RGB = named([208, 128, 98], S.stone);
  const buff: RGB = named([222, 190, 148], S.stone);
  const wh: RGB = named([238, 230, 214], S.plaster);
  const out: Parts = [part(box(0.156, 0.003, 0.128), C.court, [-0.018, 0, -0.012])];
  const X = 0.036;
  const Z = 0.026;
  const N = 24;
  const flute = (kind: 'both' | 'round' | 'sharp' | 'plain'): Plan =>
    kind === 'plain'
      ? ring(24)
      : Array.from({ length: N * 2 }, (_, i): [number, number] => {
          const a = (i / (N * 2)) * TAU;
          const r = i % 2 ? 0.89 : kind === 'both' && i % 4 === 0 ? 1.035 : 1;
          return [Math.cos(a) * r, Math.sin(a) * r];
        });
  let y = 0.003;
  out.push(part(cyl(0.0225, 0.0235, 0.0034, 24), buff, [X, y, Z]));
  y += 0.0034;
  const storey = (
    kind: 'both' | 'round' | 'sharp' | 'plain',
    r0: number,
    r1: number,
    h: number,
    c: RGB,
    belts: number,
  ): void => {
    out.push(
      part(
        loft(
          flute(kind),
          [
            [r0, 0],
            [r1, h],
          ],
          false,
        ),
        c,
        [X, y, Z],
      ),
    );
    for (let i = 0; i < belts; i++) {
      const t = (i + 0.7) / (belts + 0.4);
      const r = r0 + (r1 - r0) * t;
      out.push(
        part(cyl(r * 1.05, r * 1.055, h * 0.055, 24), c === wh ? lred : buff, [X, y + h * t, Z]),
      );
    }
    y += h;
    // The balcony on its honeycomb brackets.
    out.push(
      part(cyl(r1 * 1.36, r1 * 1.02, 0.0036, 24), lred, [X, y - 0.0012, Z]),
      part(cyl(r1 * 1.4, r1 * 1.4, 0.0028, 24), buff, [X, y + 0.0024, Z]),
    );
    y += 0.0052;
  };
  storey('both', 0.0192, 0.0152, 0.0465, red, 3);
  storey('round', 0.0138, 0.0114, 0.0315, red, 2);
  storey('sharp', 0.0104, 0.0086, 0.0235, red, 1);
  storey('plain', 0.0078, 0.0066, 0.0155, wh, 1);
  storey('plain', 0.0058, 0.0048, 0.0105, wh, 0);
  for (let i = 0; i < 6; i++)
    out.push(
      part(box(0.0012, 0.0046, 0.0012), buff, [
        X + Math.cos((i / 6) * TAU) * 0.0038,
        y,
        Z + Math.sin((i / 6) * TAU) * 0.0038,
      ]),
    );
  out.push(
    part(cyl(0.0052, 0.0052, 0.0009, 14), lred, [X, y + 0.0046, Z]),
    part(dome(0.0046, 12), red, [X, y + 0.0055, Z], 0, [1, 1.1, 1]),
    part(cone(0.0008, 0.004, 5), C.gold, [X, y + 0.0103, Z]),
    door(X, 0.0064, Z + 0.0186, 0.0072, 0.0125),
  );
  // The mosque: its screen of five pointed arches, the open court, rows of old columns.
  const zs = -0.066;
  const archWall = (x: number, w: number, h: number, ow: number, oh: number): void => {
    const s = new THREE.Shape([
      new THREE.Vector2(-w / 2, 0),
      new THREE.Vector2(-ow / 2, 0),
      new THREE.Vector2(-ow / 2, oh * 0.62),
      new THREE.Vector2(-ow * 0.36, oh * 0.82),
      new THREE.Vector2(0, oh),
      new THREE.Vector2(ow * 0.36, oh * 0.82),
      new THREE.Vector2(ow / 2, oh * 0.62),
      new THREE.Vector2(ow / 2, 0),
      new THREE.Vector2(w / 2, 0),
      new THREE.Vector2(w / 2, h),
      new THREE.Vector2(-w / 2, h),
    ]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: false });
    out.push(
      part(g, buff, [x, 0.003, zs]),
      part(box(w, 0.0016, 0.0074), lred, [x, 0.003 + h, zs + 0.003]),
    );
    for (const q of [-1, 1])
      out.push(
        part(box(0.0018, h * 0.94, 0.0008), lred, [x + q * (w / 2 - 0.0026), 0.003, zs + 0.0063]),
      );
    out.push(part(box(w - 0.004, 0.0018, 0.0008), lred, [x, 0.003 + h * 0.93, zs + 0.0063]));
  };
  archWall(-0.028, 0.034, 0.056, 0.018, 0.045);
  for (const s of [-1, 1]) {
    archWall(-0.028 + s * 0.0275, 0.021, 0.034, 0.0115, 0.026);
    archWall(-0.028 + s * 0.0485, 0.021, 0.034, 0.0115, 0.026);
  }
  for (const s of [-1, 1]) {
    out.push(
      ...pillars(9, 0.1, -0.028 + s * 0.055, 0.003, -0.008, 0.0125, 0.0032, buff, 'z'),
      ...pillars(9, 0.1, -0.028 + s * 0.045, 0.003, -0.008, 0.0125, 0.0032, buff, 'z'),
    );
    out.push(part(box(0.0145, 0.0026, 0.107), lred, [-0.028 + s * 0.05, 0.0155, -0.008]));
    out.push(part(dome(0.0062, 10), buff, [-0.028 + s * 0.05, 0.0181, 0.04], 0, [1, 0.8, 1]));
  }
  out.push(
    ...pillars(5, 0.034, -0.052, 0.003, 0.041, 0.0125, 0.0032, buff),
    ...pillars(3, 0.016, 0.002, 0.003, 0.041, 0.0125, 0.0032, buff),
    part(box(0.044, 0.0026, 0.0135), lred, [-0.054, 0.0155, 0.04]),
    part(box(0.024, 0.0026, 0.0135), lred, [0.0, 0.0155, 0.04]),
    part(box(0.012, 0.0205, 0.0155), lred, [-0.022, 0.003, 0.0405]),
    leaf('point', -0.022, 0.003, 0.0484, 0.0066, 0.015),
    part(dome(0.006, 10), buff, [-0.022, 0.0235, 0.0405]),
  );
  // The ancient iron pillar in the court.
  out.push(
    part(cyl(0.0013, 0.0016, 0.023, 8), [70, 72, 78], [-0.028, 0.003, -0.036]),
    part(cyl(0.0021, 0.0018, 0.0024, 8), [70, 72, 78], [-0.028, 0.026, -0.036]),
  );
  return [
    ...out,
    ...treeOf(0.066, -0.052, 0.032),
    ...treeOf(0.052, -0.068, 0.024),
    ...treeOf(-0.102, 0.05, 0.03),
    ...treeOf(0.072, 0.052, 0.024),
  ];
}

/** Patan: the queen's stepwell, a long stair between carved terraces down to a round shaft. */
function raniKiVav(): Parts {
  const land: RGB = named([158, 156, 98], S.land);
  const st: RGB = named([214, 176, 124], S.stone);
  const lt: RGB = named([234, 202, 154], S.stone);
  const dk: RGB = named([184, 144, 100], S.stone);
  const H = 0.038;
  const [a, zb, zf] = [0.045, -0.088, 0.116];
  const out: Parts = [];
  // The raised ground, with a trench through it and a gentle bank all round.
  const N = 40;
  const rim: [number, number][] = [];
  const M = N / 4;
  for (let i = 0; i < M; i++) rim.push([a - (2 * a * i) / M, zf]);
  for (let i = 0; i < M; i++) rim.push([-a, zf + ((zb - zf) * i) / M]);
  for (let i = 0; i < M; i++) rim.push([-a + (2 * a * i) / M, zb]);
  for (let i = 0; i < M; i++) rim.push([a, zb + ((zf - zb) * i) / M]);
  const bank = (i: number, k: number, y: number): P3 => {
    const [x, z] = rim[i % N]!;
    const t = Math.atan2(z / 0.13, x / 0.08);
    const r = k * (1 + 0.025 * Math.sin((i % N) * 1.9));
    return [Math.cos(t) * 0.108 * r, y, Math.sin(t) * 0.15 * r];
  };
  const top: P3[] = [];
  const slope: P3[] = [];
  for (let i = 0; i < N; i++) {
    const [p, q] = [rim[i]!, rim[(i + 1) % N]!];
    const [b0, b1, c0, c1] = [
      bank(i, 1, H - 0.006),
      bank(i + 1, 1, H - 0.006),
      bank(i, 1.42, 0),
      bank(i + 1, 1.42, 0),
    ];
    const [p0, q0]: P3[] = [
      [p[0], H, p[1]],
      [q[0], H, q[1]],
    ];
    top.push(p0!, q0!, b1, p0!, b1, b0);
    slope.push(b0, b1, c1, b0, c1, c0);
  }
  out.push(part(mesh(top), land), part(mesh(slope), named([140, 148, 86], S.land)));
  // The trench: terraced side walls set with pale carved bands.
  const L4 = zf - zb;
  const zc = (zf + zb) / 2;
  const T = 4;
  for (let k = 0; k < T; k++) {
    const y0 = (H * k) / T;
    const inset = 0.0052 * (T - 1 - k);
    for (const s of [-1, 1]) {
      out.push(
        part(box(0.0065 + inset, H / T, L4), k % 2 ? st : dk, [
          s * (a + 0.0032 - inset / 2),
          y0,
          zc,
        ]),
      );
      out.push(
        part(box(0.0028, 0.0022, L4), lt, [s * (a - inset - 0.0006), y0 + H / T - 0.0022, zc]),
      );
      for (let i = 0; i < 17; i++)
        out.push(
          leaf(
            'round',
            s * (a - inset - 0.0002),
            y0 + 0.0018,
            zb + 0.01 + (i * (L4 - 0.02)) / 16,
            0.0052,
            0.0078,
            (-s * Math.PI) / 2,
            C.shade,
          ),
          part(box(0.0012, 0.0056, 0.0018), lt, [
            s * (a - inset - 0.0004),
            y0 + 0.0022,
            zb + 0.01 + (i * (L4 - 0.02)) / 16,
          ]),
        );
    }
  }
  out.push(
    part(box(a * 2, H, 0.004), st, [0, 0, zb - 0.0018]),
    part(box(a * 2 + 0.012, 0.0034, 0.0056), lt, [0, H - 0.0002, zb - 0.0028]),
  );
  for (const s of [-1, 1])
    out.push(part(box(0.0052, 0.0034, L4 + 0.008), lt, [s * (a + 0.0044), H - 0.0002, zc]));
  // Stairs from the front down to the pool.
  const n = 22;
  const run = 0.128;
  for (let i = 0; i < n; i++) {
    const h = H - (i * (H - 0.005)) / n;
    const w = a * 2 - 0.0104 * Math.min(3, Math.max(0, Math.floor((H - h) / (H / T))));
    out.push(
      part(box(w, h, run / n + 0.0002), i % 2 ? lt : st, [0, 0, zf - (run * (i + 0.5)) / n]),
    );
  }
  out.push(part(box(a * 2, 0.0042, L4 - run), WATER, [0, 0, zb + (L4 - run) / 2]));
  // Pillared pavilions across the stair, each with more storeys as the way goes deeper.
  for (const [z, storeysN] of [
    [0.05, 1],
    [-0.002, 3],
    [-0.052, 4],
  ] as const) {
    const sh = H / 4;
    for (let k = 0; k < storeysN; k++) {
      const y1 = H - (k + 1) * sh;
      const w = (a - 0.0052 * Math.min(3, k) - 0.001) * 2;
      for (const q of [-1, 1])
        out.push(
          ...pillars(k < 2 ? 6 : 5, w - 0.005, 0, y1, z + q * 0.0042, sh - 0.0022, 0.0036, lt),
        );
      out.push(part(box(w, 0.0024, 0.0125), k ? st : lt, [0, y1 + sh - 0.0024, z]));
    }
    out.push(part(box(a * 2 + 0.004, 0.0016, 0.0148), st, [0, H, z]));
    for (let i = 0; i < 9; i++)
      for (const q of [-1, 1])
        out.push(
          part(box(0.0044, 0.0036, 0.0026), lt, [
            (i / 8 - 0.5) * 0.082,
            H + 0.0016,
            z + q * 0.0058,
          ]),
        );
  }
  // The round shaft behind, ringed with brackets, and a well-frame.
  const shaft = lathe(
    [
      [0.0165, 0],
      [0.0165, 0.0056],
      [0.0128, 0.0056],
      [0.0128, 0.0006],
    ],
    20,
  );
  out.push(
    part(shaft, lt, [0, H - 0.0012, zb - 0.027]),
    part(cyl(0.013, 0.013, 0.0012, 20), C.shade, [0, H - 0.0002, zb - 0.027]),
  );
  for (const s of [-1, 1])
    out.push(part(box(0.0022, 0.0165, 0.0022), C.wood, [s * 0.0145, H, zb - 0.027]));
  out.push(part(box(0.034, 0.002, 0.002), C.wood, [0, H + 0.0155, zb - 0.027]));
  return [
    ...out,
    ...treeOf(-0.07, -0.07, 0.032, 'round', H - 0.003),
    ...treeOf(0.074, 0.03, 0.03, 'round', H - 0.003),
    ...treeOf(0.066, -0.084, 0.026, 'round', H - 0.003),
    ...palm(-0.072, 0.066, 0.038, 1, H - 0.003),
  ];
}

/** Multan: eight leaning buttresses, blue-banded brick, a second octagon and the great white dome. */
function ruknEAlam(): Parts {
  const br: RGB = named([178, 112, 84], S.brick);
  const lb: RGB = named([202, 140, 108], S.brick);
  const blue: RGB = [54, 124, 160];
  const wh: RGB = named([240, 234, 220], S.plaster);
  const OCT = ring(8, TAU / 16);
  const out: Parts = [
    part(box(0.156, 0.0034, 0.156), C.court, [0, 0, 0]),
    part(
      loft(OCT, [
        [1, 0],
        [1, 0.0064],
      ]),
      lb,
      [0, 0.0034, 0],
      0,
      [0.066, 1, 0.066],
    ),
  ];
  const y = 0.0098;
  const r = 0.0485;
  const h = 0.049;
  const ap = Math.cos(TAU / 16);
  out.push(
    part(
      loft(OCT, [
        [1, 0],
        [0.94, h],
      ]),
      br,
      [0, y, 0],
      0,
      [r, 1, r],
    ),
  );
  for (const [t, hh, c] of [
    [0.3, 0.002, wh],
    [0.56, 0.0042, blue],
    [0.7, 0.0018, wh],
    [0.84, 0.0046, blue],
  ] as const) {
    const k = r * (1 - 0.06 * t) * 1.006;
    out.push(
      part(
        loft(OCT, [
          [1, 0],
          [1, hh],
        ]),
        c,
        [0, y + h * t, 0],
        0,
        [k, 1, k],
      ),
    );
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    // A deep arch on each face, the front one a door framed in tile.
    const f = r * ap;
    const face: Parts = [
      part(box(0.0195, 0.0292, 0.0022), i === 0 ? blue : lb, [0, 0, f - 0.0004]),
      leaf('point', 0, 0.0004, f + 0.0009, 0.0145, 0.0262, 0, i % 2 ? C.wood : C.shade),
    ];
    if (i % 2)
      face.push(
        part(box(0.012, 0.0014, 0.0008), lb, [0, 0.008, f + 0.0009]),
        part(box(0.012, 0.0014, 0.0008), lb, [0, 0.0145, f + 0.0009]),
      );
    face.push(...stairsIf(i === 0, lb, f));
    for (let k = 0; k < 7; k++)
      face.push(
        part(
          box(0.0024, 0.0024, 0.0008),
          wh,
          [(k - 3) * 0.0046, h * 0.57 + 0.0002, f * 0.972],
          0,
          [1, 1, 1],
          0,
          Math.PI / 4,
        ),
      );
    out.push(...put(face, 0, y, 0, a));
    // Round towers at the angles, leaning inwards, each with its own small dome.
    const b = a + TAU / 16;
    const tw: Parts = [];
    const [r0, r1, th] = [0.0088, 0.0052, h + 0.0135];
    tw.push(part(cyl(r1, r0, th, 12), br, [0, 0, 0]));
    for (const [t, hh, c] of [
      [0.24, 0.0022, wh],
      [0.44, 0.0036, blue],
      [0.64, 0.0022, wh],
      [0.86, 0.0036, blue],
    ] as const)
      tw.push(
        part(cyl(r0 + (r1 - r0) * t + 0.0005, r0 + (r1 - r0) * t + 0.0005, hh, 12), c, [
          0,
          th * t,
          0,
        ]),
      );
    tw.push(
      part(cyl(0.006, 0.006, 0.0014, 12), lb, [0, th, 0]),
      part(dome(0.005, 12), wh, [0, th + 0.0014, 0], 0, [1, 1.25, 1]),
      part(cone(0.0008, 0.0032, 5), C.gold, [0, th + 0.0072, 0]),
    );
    const lean = new THREE.Matrix4().makeRotationX(-0.06);
    for (const g of tw) g.applyMatrix4(lean);
    out.push(...put(tw, Math.sin(b) * (r + 0.0012), y, Math.cos(b) * (r + 0.0012), b));
  }
  // The parapet, the second storey with its windows, and the dome.
  out.push(
    part(
      loft(OCT, [
        [1, 0],
        [1, 0.0022],
      ]),
      lb,
      [0, y + h, 0],
      0,
      [r * 0.96, 1, r * 0.96],
    ),
  );
  const y2 = y + h + 0.0022;
  out.push(
    part(
      loft(OCT, [
        [1, 0],
        [0.97, 0.021],
      ]),
      br,
      [0, y2, 0],
      0,
      [0.0378, 1, 0.0378],
    ),
    part(
      loft(OCT, [
        [1, 0],
        [1, 0.0026],
      ]),
      blue,
      [0, y2 + 0.0168, 0],
      0,
      [0.0374, 1, 0.0374],
    ),
    part(
      loft(OCT, [
        [1, 0],
        [1, 0.0018],
      ]),
      wh,
      [0, y2 + 0.0208, 0],
      0,
      [0.0388, 1, 0.0388],
    ),
  );
  for (let i = 0; i < 8; i++)
    out.push(
      ...put(
        [
          part(box(0.0102, 0.0142, 0.0008), blue, [0, 0.0012, 0.0378 * ap - 0.0002]),
          leaf('point', 0, 0.0018, 0.0378 * ap + 0.0004, 0.0076, 0.0122),
        ],
        0,
        y2,
        0,
        (i / 8) * TAU,
      ),
    );
  const y3 = y2 + 0.0226;
  out.push(part(cyl(0.0335, 0.0345, 0.0032, 32), wh, [0, y3, 0]));
  out.push(
    part(
      lathe(
        [
          [0.0332, 0],
          [0.0338, 0.006],
          [0.0318, 0.0148],
          [0.0268, 0.0238],
          [0.0186, 0.0312],
          [0.0096, 0.0362],
          [0.0036, 0.0388],
          [0, 0.0392],
        ],
        32,
      ),
      wh,
      [0, y3 + 0.0032, 0],
    ),
  );
  out.push(
    part(cyl(0.0032, 0.0036, 0.0036, 10), wh, [0, y3 + 0.0414, 0]),
    part(dome(0.0034, 10), wh, [0, y3 + 0.045, 0], 0, [1, 1.2, 1]),
    part(cone(0.0009, 0.0066, 6), C.gold, [0, y3 + 0.0488, 0]),
  );
  // Graves of followers in the court, a low wall, date palms.
  for (const s of [-1, 1])
    out.push(
      part(box(0.156, 0.0088, 0.0032), lb, [0, 0, s * 0.0776]),
      part(box(0.0032, 0.0088, 0.156), lb, [s * 0.0776, 0, 0]),
    );
  out.push(
    part(box(0.0185, 0.0165, 0.0074), br, [0, 0, 0.0776]),
    leaf('point', 0, 0.0034, 0.0815, 0.0092, 0.0112),
    part(box(0.0195, 0.0016, 0.0086), blue, [0, 0.0148, 0.0776]),
  );
  for (let i = 0; i < 6; i++)
    out.push(
      part(box(0.0036, 0.0022, 0.0072), wh, [
        0.054 + (i % 3) * 0.0068,
        0.0034,
        -0.064 + Math.floor(i / 3) * 0.0105,
      ]),
    );
  return [
    ...out,
    ...palm(-0.064, 0.06, 0.05, 1, 0.003),
    ...palm(-0.066, -0.058, 0.044, 2, 0.003),
    ...palm(0.066, 0.058, 0.042, 3, 0.003),
  ];
}
const stairsIf = (yes: boolean, c: RGB, f: number): Parts =>
  yes ? stairs(0.0145, f + 0.026, 0.0064, 0.0125, 4, c, 0, -0.0064) : [];

/** Sanchi: the great mound with its walk and railings, four carved gateways and stone parasols. */
function sanchi(): Parts {
  const st: RGB = named([204, 176, 136], S.stone);
  const lt: RGB = named([228, 204, 164], S.stone);
  const dk: RGB = named([172, 144, 108], S.stone);
  const out: Parts = [
    part(cyl(0.118, 0.122, 0.0018, 40), [150, 152, 98], [0, 0, 0]),
    part(cyl(0.086, 0.087, 0.003, 40), C.court, [0, 0, 0]),
  ];
  const r = 0.0535;
  const y1 = 0.0175;
  // The drum with its raised walk, then the mound itself.
  out.push(
    part(cyl(0.0612, 0.0632, y1 - 0.003, 44), st, [0, 0.003, 0]),
    part(cyl(0.0622, 0.0622, 0.0014, 44), lt, [0, y1 - 0.0004, 0]),
  );
  const prof: [number, number][] = [];
  for (let i = 0; i <= 11; i++) {
    const t = (i / 11) * (Math.PI / 2) * 0.9;
    prof.push([Math.cos(t) * r, Math.sin(t) * r * 0.94]);
  }
  prof.push([0, prof[11]![1]]);
  out.push(part(lathe(prof, 44), st, [0, y1, 0]));
  const rail = (rr: number, y: number, h: number, n: number, gaps: number): void => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const toGate = Math.abs(((a + TAU / 8) % (TAU / 4)) - TAU / 8) * rr;
      if (toGate < gaps) continue;
      out.push(part(box(0.0024, h, 0.0022), lt, [Math.sin(a) * rr, y, Math.cos(a) * rr], a));
      const w = (TAU / n) * rr * 1.04;
      const b = a + TAU / n / 2;
      const nextGate = Math.abs(((a + TAU / n + TAU / 8) % (TAU / 4)) - TAU / 8) * rr;
      if (nextGate < gaps) continue;
      out.push(
        part(box(w, h * 0.2, 0.0026), lt, [Math.sin(b) * rr, y + h * 0.92, Math.cos(b) * rr], b),
        part(box(w, h * 0.14, 0.0012), dk, [Math.sin(b) * rr, y + h * 0.56, Math.cos(b) * rr], b),
        part(box(w, h * 0.14, 0.0012), dk, [Math.sin(b) * rr, y + h * 0.22, Math.cos(b) * rr], b),
      );
    }
  };
  rail(0.0605, y1 + 0.001, 0.006, 48, 0);
  rail(0.0785, 0.003, 0.0118, 56, 0.0115);
  // The double stair on the south side.
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++)
      out.push(
        part(box(0.0046, ((i + 1) / 9) * (y1 - 0.003), 0.0076), i % 2 ? st : lt, [
          s * (0.0405 - i * 0.0043),
          0.003,
          0.0665 - Math.abs(4 - i) * -0.0001,
        ]),
      );
  // The square rail and the three parasols.
  const yt = y1 + r * 0.925;
  out.push(part(box(0.0205, 0.0022, 0.0205), lt, [0, yt - 0.001, 0]));
  for (let q = 0; q < 4; q++)
    out.push(
      ...put(
        [
          ...posts(6, 0.019, 0.001, 0.0095, 0.0066, 0.0018, lt),
          part(box(0.0212, 0.0016, 0.0024), lt, [0, 0.0072, 0.0095]),
          part(box(0.0205, 0.001, 0.0012), dk, [0, 0.0036, 0.0095]),
        ],
        0,
        yt,
        0,
        (q * Math.PI) / 2,
      ),
    );
  out.push(part(cyl(0.0012, 0.0015, 0.0205, 8), dk, [0, yt, 0]));
  for (const [i, w] of [
    [0, 0.0092],
    [1, 0.0068],
    [2, 0.0044],
  ] as const)
    out.push(
      part(
        lathe(
          [
            [0, 0],
            [w, 0],
            [w * 0.94, 0.0014],
            [w * 0.4, 0.0028],
            [0, 0.0032],
          ],
          18,
        ),
        lt,
        [0, yt + 0.0098 + i * 0.0046, 0],
      ),
    );
  // Four gateways: tall posts, three curling beams, wheel and emblems.
  const gate: Parts = [];
  for (const s of [-1, 1]) {
    gate.push(
      part(box(0.0046, 0.0325, 0.0046), lt, [s * 0.0112, 0, 0]),
      part(box(0.0066, 0.0056, 0.0066), st, [s * 0.0112, 0.0268, 0]),
    );
    for (const y of [0.009, 0.0175])
      gate.push(part(box(0.0049, 0.0008, 0.0049), dk, [s * 0.0112, y, 0]));
    for (const y of [0.0352, 0.0432])
      gate.push(
        part(box(0.0036, 0.0052, 0.0034), st, [s * 0.0112, y, 0]),
        part(box(0.0018, 0.0052, 0.0026), st, [s * 0.0038, y, 0]),
      );
    gate.push(
      part(
        new THREE.TorusGeometry(0.0021, 0.0007, 4, 8, Math.PI),
        lt,
        [s * 0.0112, 0.0538, 0],
        0,
        [1, 1, 1],
        0,
        Math.PI,
      ),
      part(box(0.0011, 0.0046, 0.0011), lt, [s * 0.0112, 0.0498, 0]),
    );
  }
  for (const y of [0.0324, 0.0404, 0.0484]) {
    // Each beam bows upward and ends in a spiral.
    for (let i = -3; i <= 3; i++)
      gate.push(
        part(
          box(0.0064, 0.0034, 0.0042),
          lt,
          [i * 0.006, y + 0.0011 - i * i * 0.00012, 0],
          0,
          [1, 1, 1],
          0,
          -i * 0.04,
        ),
      );
    for (const s of [-1, 1])
      gate.push(
        part(
          cyl(0.0027, 0.0027, 0.0044, 10),
          lt,
          [s * 0.0222, y + 0.0022, -0.0022],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
  }
  gate.push(
    part(new THREE.TorusGeometry(0.0031, 0.0009, 5, 12), lt, [0, 0.0562, 0]),
    part(box(0.0058, 0.0009, 0.0009), lt, [0, 0.0558, 0]),
    part(box(0.0009, 0.0058, 0.0009), lt, [0, 0.0533, 0]),
  );
  for (let q = 0; q < 4; q++)
    out.push(
      ...put(
        gate.map((g) => g.clone()),
        Math.sin((q * Math.PI) / 2) * 0.0845,
        0.003,
        Math.cos((q * Math.PI) / 2) * 0.0845,
        (q * Math.PI) / 2,
      ),
    );
  // Two smaller mounds and a pillared hall on the same hill.
  for (const [x, z, s] of [
    [0.096, 0.052, 1],
    [-0.1, 0.044, 0.72],
  ] as const)
    out.push(
      part(cyl(0.0135 * s, 0.014 * s, 0.0042 * s, 20), st, [x, 0.0016, z]),
      part(dome(0.012 * s, 18), st, [x, 0.0016 + 0.0042 * s, z], 0, [1, 0.92, 1]),
      part(box(0.005 * s, 0.0026 * s, 0.005 * s), lt, [x, 0.0016 + 0.0148 * s, z]),
      part(cone(0.0042 * s, 0.0028 * s, 10), lt, [x, 0.0016 + 0.0198 * s, z]),
      part(cyl(0.0007, 0.0007, 0.0036 * s, 5), dk, [x, 0.0016 + 0.0168 * s, z]),
    );
  out.push(
    part(box(0.026, 0.003, 0.018), dk, [-0.078, 0.0014, -0.076]),
    ...pillars(5, 0.022, -0.078, 0.0044, -0.069, 0.0122, 0.003, lt),
    ...pillars(5, 0.022, -0.078, 0.0044, -0.083, 0.0122, 0.003, lt),
    part(box(0.026, 0.002, 0.0175), st, [-0.078, 0.0166, -0.076]),
  );
  return [
    ...out,
    ...treeOf(0.088, -0.06, 0.036, 'round', 0.0014),
    ...treeOf(0.05, -0.1, 0.032, 'round', 0.0014),
    ...treeOf(-0.108, -0.026, 0.034, 'round', 0.0014),
    ...treeOf(-0.06, 0.098, 0.028, 'round', 0.0014),
  ];
}

/** Somapura: the square of a hundred and seventy-seven cells, the cross-shaped temple within. */
function somapura(): Parts {
  const br: RGB = named([176, 122, 96], S.brick);
  const lb: RGB = named([200, 150, 120], S.brick);
  const db: RGB = named([144, 98, 78], S.brick);
  const plaque: RGB = [216, 166, 126];
  const pl: RGB = named([226, 210, 178], S.plaster);
  const W = 0.27;
  const out: Parts = [part(box(W, 0.0026, W), [136, 150, 88], [0, 0, 0])];
  // Four ranges of cells, a veranda along the court side.
  for (let q = 0; q < 4; q++) {
    const side: Parts = [
      part(box(W, 0.0135, 0.0155), br, [0, 0, W / 2 - 0.0078]),
      part(box(W + 0.002, 0.0018, 0.0185), lb, [0, 0.0135, W / 2 - 0.0084]),
      part(box(W - 0.03, 0.0032, 0.008), db, [0, 0, W / 2 - 0.0192]),
      part(box(W - 0.03, 0.0014, 0.0088), lb, [0, 0.0118, W / 2 - 0.0196]),
    ];
    for (let i = 0; i < 26; i++)
      side.push(
        leaf(
          'round',
          ((i + 0.5) / 26 - 0.5) * (W - 0.036),
          0.0032,
          W / 2 - 0.0158,
          0.0044,
          0.0074,
          Math.PI,
        ),
      );
    for (let i = 0; i < 14; i++)
      side.push(
        part(box(0.0015, 0.0088, 0.0015), lb, [
          (i / 13 - 0.5) * (W - 0.034),
          0.0032,
          W / 2 - 0.0228,
        ]),
      );
    // Projections in the middle of each range; the front one is the gate.
    side.push(part(box(0.044, 0.0165, 0.0135), lb, [0, 0, W / 2 + (q ? 0 : 0.0052)]));
    if (q === 0)
      side.push(
        part(box(0.028, 0.0225, 0.0225), br, [0, 0, W / 2 + 0.0045]),
        leaf('round', 0, 0, W / 2 + 0.0162, 0.0092, 0.015),
        ...slabs(0, 0.0225, W / 2 + 0.0045, 0.03, 0.0245, 0.0078, 3, lb, {
          top: 0.5,
          crown: false,
        }),
        ...stairs(0.0225, W / 2 + 0.026, 0.0026, 0.0095, 3, pl),
      );
    out.push(...put(side, 0, 0, 0, (q * Math.PI) / 2));
  }
  // The temple: a cross drawn in over three terraces, each wall set with rows of plaques.
  const y0 = 0.0026;
  const TIERS = [
    [0.056, 0, 0.0155],
    [0.0445, 0.0155, 0.0165],
    [0.0315, 0.032, 0.0155],
  ] as const;
  for (const [r, y, h] of TIERS) {
    out.push(
      part(
        loft(CROSS, [
          [1.04, 0],
          [1.04, h * 0.14],
          [1, h * 0.2],
          [1, h * 0.86],
          [1.05, h * 0.9],
          [1.05, h],
        ]),
        y === 0.0155 ? lb : br,
        [0, y0 + y, 0],
        0,
        [r, 1, r],
      ),
    );
    for (let q = 0; q < 4; q++) {
      const p: Parts = [];
      const n = Math.max(3, Math.round(r * 110));
      for (let i = 0; i < n; i++)
        p.push(
          part(box((r * 0.68 * 0.62) / n, h * 0.24, 0.0008), plaque, [
            ((i + 0.5) / n - 0.5) * r * 0.66,
            h * 0.5,
            r * 1.001,
          ]),
        );
      for (const s of [-1, 1])
        for (let i = 0; i < n; i++)
          p.push(
            part(box(0.0008, h * 0.24, (r * 0.5 * 0.62) / n), plaque, [
              s * r * 0.341,
              h * 0.5,
              r * (0.5 + (0.47 * (i + 0.5)) / n),
            ]),
          );
      out.push(...put(p, 0, y0 + y, 0, (q * Math.PI) / 2));
    }
  }
  const yt = y0 + 0.0475;
  out.push(
    wall(SQUARE, 0, yt, 0, 0.024, 0.024, 0.0135, lb),
    ...slabs(0, yt + 0.0135, 0, 0.027, 0.027, 0.0095, 4, br, { top: 0.52, crown: false }),
    part(dome(0.0068, 14), pl, [0, yt + 0.023, 0], 0, [1, 0.95, 1]),
    part(box(0.0046, 0.0026, 0.0046), pl, [0, yt + 0.0292, 0]),
    part(cone(0.0022, 0.0096, 8), C.gold, [0, yt + 0.0316, 0]),
  );
  for (let q = 0; q < 4; q++)
    out.push(
      leaf(
        'round',
        Math.sin((q * Math.PI) / 2) * 0.0124,
        yt + 0.0032,
        Math.cos((q * Math.PI) / 2) * 0.0124,
        0.0062,
        0.0088,
        (q * Math.PI) / 2,
      ),
    );
  // The grand stair on the front arm.
  out.push(
    ...stairs(0.0145, 0.0855, 0.032, 0.041, 12, pl, 0, y0),
    part(box(0.0145, 0.0165, 0.013), br, [0, y0 + 0.0155, 0.038]),
  );
  // Votive stupas, kitchens, wells and pools in the court.
  for (const [x, z, s] of [
    [-0.075, 0.075, 1.2],
    [-0.092, 0.05, 0.8],
    [0.08, 0.082, 1],
    [0.092, 0.058, 0.8],
    [0.072, -0.082, 1.1],
    [-0.086, -0.074, 0.9],
  ] as const)
    out.push(
      part(cyl(0.0074 * s, 0.0078 * s, 0.004 * s, 12), br, [x, y0, z]),
      part(dome(0.0062 * s, 12), pl, [x, y0 + 0.004 * s, z]),
      part(cone(0.0016 * s, 0.0066 * s, 6), C.gold, [x, y0 + 0.0095 * s, z]),
    );
  for (const [x, z, w, d] of [
    [0.088, -0.01, 0.026, 0.018],
    [-0.09, -0.024, 0.018, 0.026],
  ] as const)
    out.push(
      part(box(w, 0.0012, d), br, [x, y0, z]),
      part(box(w - 0.004, 0.0016, d - 0.004), WATER, [x, y0, z]),
    );
  out.push(
    part(box(0.034, 0.0085, 0.0125), lb, [0.078, y0, -0.055]),
    part(gable(0.036, 0.0155, 0.0062), C.thatch, [0.078, y0 + 0.0085, -0.055]),
  );
  return [
    ...out,
    ...palm(0.05, 0.1, 0.034, 1, y0),
    ...palm(-0.052, -0.1, 0.036, 2, y0),
    ...treeOf(-0.1, 0.1, 0.022, 'round', y0),
    ...treeOf(0.1, -0.1, 0.024, 'round', y0),
  ];
}

/** Swayambhu: white dome, gilded square with painted eyes and thirteen rings, on its wooded hill. */
function swayambhu(): Parts {
  const wh: RGB = named([242, 238, 226], S.plaster);
  const gold: RGB = [212, 164, 70];
  const dkg: RGB = [174, 128, 52];
  const st: RGB = named([196, 180, 152], S.stone);
  const top = 0.052;
  const out: Parts = peak(0.122, top, 4, { rock: [126, 122, 92], flat: 0.5, foot: [98, 124, 68] });
  const y = top - 0.0035;
  out.push(part(cyl(0.058, 0.06, 0.005, 36), st, [0, y - 0.003, 0]));
  const f = y + 0.002;
  out.push(
    part(cyl(0.0425, 0.0435, 0.0036, 36), st, [0, f, 0]),
    part(cyl(0.0385, 0.0395, 0.0034, 36), wh, [0, f + 0.0036, 0]),
  );
  const yd = f + 0.007;
  out.push(
    part(
      lathe(
        [
          [0.0372, 0],
          [0.0376, 0.005],
          [0.0352, 0.0125],
          [0.0292, 0.0195],
          [0.0202, 0.0238],
          [0.0118, 0.0254],
          [0, 0.0256],
        ],
        36,
      ),
      wh,
      [0, yd, 0],
    ),
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    out.push(
      part(
        new THREE.TorusGeometry(0.0058, 0.0006, 4, 8, Math.PI),
        gold,
        [Math.sin(a) * 0.0344, yd + 0.0112, Math.cos(a) * 0.0344],
        a,
        [1, 1, 1],
        0,
        0,
      ),
    );
  }
  // Gilded niches round the base.
  for (let i = 0; i < 8; i++) {
    const big = i % 2 === 0 ? 1.2 : 0.85;
    out.push(
      ...put(
        [
          part(box(0.0095 * big, 0.0088 * big, 0.0056), dkg, [0, 0, 0.0392]),
          leaf('point', 0, 0.0006, 0.0421, 0.0052 * big, 0.0072 * big),
          ...slabs(0, 0.0088 * big, 0.0392, 0.0122 * big, 0.0076, 0.0056 * big, 3, gold, {
            top: 0.3,
            crown: false,
          }),
          part(cone(0.0009, 0.0036, 5), gold, [0, 0.0142 * big, 0.0392]),
        ],
        0,
        f + 0.0036,
        0,
        (i / 8) * TAU,
      ),
    );
  }
  // The square with watching eyes on all four sides.
  const yh = yd + 0.0244;
  out.push(
    part(box(0.0205, 0.0128, 0.0205), gold, [0, yh, 0]),
    part(box(0.0225, 0.0016, 0.0225), dkg, [0, yh + 0.0128, 0]),
  );
  const eye = mesh([
    [-0.0034, 0, 0],
    [0, -0.0016, 0],
    [0.0034, 0, 0],
    [-0.0034, 0, 0],
    [0.0034, 0, 0],
    [0, 0.0019, 0],
  ]);
  for (let q = 0; q < 4; q++) {
    const face: Parts = [];
    for (const s of [-1, 1])
      face.push(
        part(eye, [246, 242, 232], [s * 0.0046, 0.0066, 0.0104]),
        part(box(0.002, 0.0026, 0.0004), [40, 84, 142], [s * 0.0046, 0.0054, 0.0104]),
        part(
          box(0.0074, 0.0011, 0.0005),
          [36, 44, 74],
          [s * 0.0046, 0.0098, 0.0104],
          0,
          [1, 1, 1],
          0,
          -s * 0.1,
        ),
      );
    face.push(part(box(0.0011, 0.0028, 0.0006), [176, 58, 46], [0, 0.0022, 0.0104]));
    // The arched gilt shield above each face.
    face.push(
      part(cyl(0.0098, 0.0098, 0.0012, 16), gold, [0, 0.0144, 0.0092], 0, [1, 1, 1.0], Math.PI / 2),
      part(cyl(0.0062, 0.0062, 0.0008, 12), dkg, [0, 0.0168, 0.0104], 0, [1, 1, 1], Math.PI / 2),
    );
    out.push(...put(face, 0, yh, 0, (q * Math.PI) / 2));
  }
  // Thirteen rings, the parasol and its finial.
  let yr = yh + 0.0144;
  for (let i = 0; i < 13; i++) {
    const r = 0.0082 - i * 0.00048;
    out.push(part(cyl(r * 0.94, r, 0.0026, 16), i % 2 ? dkg : gold, [0, yr, 0]));
    yr += 0.0025;
  }
  out.push(
    part(cyl(0.0012, 0.0016, 0.0056, 6), dkg, [0, yr, 0]),
    part(
      lathe(
        [
          [0, 0],
          [0.0076, 0],
          [0.0074, 0.0009],
          [0.003, 0.0028],
          [0, 0.0034],
        ],
        16,
      ),
      gold,
      [0, yr + 0.004, 0],
    ),
    part(POT, gold, [0, yr + 0.0068, 0], 0, [0.0024, 0.0036, 0.0024]),
  );
  // Votive shrines, rest-houses with sweeping roofs, prayer flags.
  for (const [x, z, s] of [
    [-0.046, 0.022, 1],
    [0.047, 0.02, 1],
    [-0.048, -0.014, 0.8],
    [0.03, -0.043, 0.9],
    [-0.026, -0.045, 0.8],
  ] as const)
    out.push(
      part(box(0.0076 * s, 0.0034 * s, 0.0076 * s), st, [x, f, z]),
      part(dome(0.0034 * s, 10), wh, [x, f + 0.0034 * s, z]),
      part(cone(0.0014 * s, 0.0056 * s, 6), gold, [x, f + 0.0064 * s, z]),
    );
  const flagTint: readonly RGB[] = [
    [60, 96, 150],
    [240, 236, 224],
    [178, 62, 50],
    [74, 124, 78],
    [216, 174, 70],
  ];
  for (const [ax, az] of [
    [0.062, 0.048],
    [-0.066, 0.042],
    [0.05, -0.06],
    [-0.052, -0.062],
  ] as const) {
    out.push(part(cyl(0.0007, 0.0009, 0.018, 5), C.wood, [ax, y - 0.008, az]));
    for (let i = 1; i < 12; i++) {
      const t = i / 12;
      const yy = yr + (y + 0.009 - yr) * t - 0.018 * t * (1 - t) * 2;
      out.push(
        part(
          box(0.0032, 0.0034, 0.0005),
          flagTint[i % 5]!,
          [ax * t, yy, az * t],
          -Math.atan2(az, ax),
        ),
      );
    }
  }
  // The long straight stair up the eastern side.
  for (let i = 0; i < 30; i++) {
    const t = i / 29;
    out.push(
      part(box(0.0125, 0.012, 0.0044), i % 2 ? st : C.pale, [
        0,
        top * t ** 0.84 - 0.0112,
        0.131 - t * 0.075,
      ]),
    );
  }
  for (const s of [-1, 1]) out.push(part(box(0.0052, 0.0058, 0.0066), gold, [s * 0.0092, 0, 0.13]));
  const trees: readonly (readonly [number, number, number, number])[] = [
    [-0.062, 0.062, 0.026, 0.024],
    [0.06, 0.066, 0.028, 0.022],
    [-0.092, 0.03, 0.03, 0.014],
    [0.094, 0.02, 0.03, 0.014],
    [0.088, -0.034, 0.028, 0.016],
    [-0.084, -0.04, 0.03, 0.018],
    [-0.03, -0.088, 0.03, 0.018],
    [0.032, -0.09, 0.028, 0.016],
    [-0.034, 0.092, 0.028, 0.012],
    [0.032, 0.096, 0.026, 0.01],
    [-0.07, 0.008, 0.024, 0.034],
    [0.07, -0.006, 0.024, 0.034],
  ];
  for (const [x, z, h, yy] of trees) out.push(...treeOf(x, z, h, 'round', yy));
  return out;
}

/** Chittor: nine openwork storeys, drawn in at the middle, spreading again under the dome. */
function vijayaStambha(): Parts {
  const st: RGB = named([214, 182, 128], S.stone);
  const lt: RGB = named([234, 208, 160], S.stone);
  const dk: RGB = named([176, 142, 98], S.stone);
  const out: Parts = [
    part(box(0.112, 0.0022, 0.1), C.court, [0, 0, 0]),
    part(box(0.056, 0.005, 0.056), dk, [0, 0.0022, 0]),
    part(box(0.05, 0.0046, 0.05), st, [0, 0.0072, 0]),
  ];
  let y = 0.0118;
  out.push(...stairs(0.0145, 0.041, 0.0096, 0.0155, 5, lt, 0, 0.0022));
  const plan: readonly (readonly [w: number, h: number])[] = [
    [0.0172, 0.0232],
    [0.0156, 0.0196],
    [0.0146, 0.0184],
    [0.0138, 0.0174],
    [0.0133, 0.0166],
    [0.0132, 0.0158],
    [0.0136, 0.0148],
    [0.0158, 0.0142],
    [0.0144, 0.0138],
  ];
  plan.forEach(([w, h], i) => {
    const open = i > 6;
    if (!open) {
      out.push(
        part(
          loft(STEP, [
            [1.1, 0],
            [1.1, h * 0.08],
            [1, h * 0.14],
            [1, h * 0.84],
            [1.05, h * 0.86],
            [1.24, h * 0.9],
            [1.08, h],
          ]),
          i % 2 ? lt : st,
          [0, y, 0],
          0,
          [w, 1, w],
        ),
      );
      for (let q = 0; q < 4; q++)
        out.push(
          ...put(
            [
              part(box(w * 0.86, h * 0.52, 0.0014), C.shade, [0, h * 0.24, w]),
              ...pillars(3, w * 0.78, 0, h * 0.26, w + 0.0022, h * 0.48, 0.0025, lt),
              part(box(w * 1.02, h * 0.13, 0.0048), lt, [0, h * 0.18, w + 0.0014]),
              eave(0, h * 0.74, w + 0.0012, w * 0.9, 0.0042, h * 0.08, 0.0018, dk),
              leaf('round', w * 0.62, h * 0.24, w * 0.8 + 0.0005, w * 0.18, h * 0.42, 0, dk),
              leaf('round', -w * 0.62, h * 0.24, w * 0.8 + 0.0005, w * 0.18, h * 0.42, 0, dk),
            ],
            0,
            y,
            0,
            (q * Math.PI) / 2,
          ),
        );
    } else {
      out.push(
        part(
          loft(SQUARE, [
            [1.12, 0],
            [1.12, h * 0.16],
            [1, h * 0.2],
          ]),
          lt,
          [0, y, 0],
          0,
          [w, 1, w],
        ),
        part(box(w * 1.1, h, w * 1.1), C.shade, [0, y, 0]),
      );
      for (let q = 0; q < 4; q++)
        out.push(
          ...put(
            pillars(5, w * 1.82, 0, h * 0.18, w * 0.92, h * 0.66, 0.0028, lt),
            0,
            y,
            0,
            (q * Math.PI) / 2,
          ),
        );
      out.push(
        part(
          loft(SQUARE, [
            [1, 0],
            [1.34, h * 0.03],
            [1.1, h * 0.16],
            [1.02, h * 0.17],
          ]),
          st,
          [0, y + h * 0.83, 0],
          0,
          [w, 1, w],
        ),
      );
    }
    y += h;
  });
  out.push(
    part(cyl(0.0112, 0.0122, 0.003, 16), st, [0, y, 0]),
    part(
      lathe(
        [
          [0.0112, 0],
          [0.0114, 0.003],
          [0.0098, 0.0072],
          [0.006, 0.0104],
          [0.002, 0.0118],
          [0, 0.012],
        ],
        16,
      ),
      lt,
      [0, y + 0.003, 0],
    ),
    part(POT, C.gold, [0, y + 0.0148, 0], 0, [0.0022, 0.0034, 0.0022]),
  );
  // A spired temple and a stretch of the fort's wall beside it, with banners.
  out.push(
    wall(RATHA, -0.041, 0.0022, -0.03, 0.021, 0.021, 0.0125, dk),
    ...spire(-0.041, 0.0147, -0.03, 0.0102, 0.042, st, { n: 7, plan: STEP }),
    part(box(0.0155, 0.0115, 0.015), dk, [-0.0235, 0.0022, -0.03]),
    ...slabs(-0.0235, 0.0137, -0.03, 0.0175, 0.017, 0.0115, 5, st),
  );
  out.push(part(box(0.112, 0.0125, 0.0046), dk, [0, 0, -0.0495]));
  for (let i = 0; i < 14; i++)
    out.push(part(box(0.0046, 0.0034, 0.0046), dk, [(i / 13 - 0.5) * 0.107, 0.0125, -0.0495]));
  for (const s of [-1, 1])
    out.push(
      part(cyl(0.0066, 0.0076, 0.0185, 12), dk, [s * 0.056, 0, -0.0495]),
      part(cyl(0.0074, 0.0074, 0.0024, 12), st, [s * 0.056, 0.0185, -0.0495]),
      part(cyl(0.0006, 0.0008, 0.024, 5), C.wood, [s * 0.034, 0.0022, 0.036]),
      part(box(0.0088, 0.0052, 0.0005), [214, 130, 48], [s * 0.034 + 0.0046, 0.0208, 0.036]),
    );
  return [...out, ...treeOf(0.044, -0.024, 0.03), ...treeOf(-0.05, 0.026, 0.026)];
}

/** Dilwara: white marble in a plain walled court on the mountain: many small domes round one hall. */
function vimalaVasahi(): Parts {
  const mb: RGB = named([246, 242, 234], S.plaster);
  const sh: RGB = [206, 202, 196];
  const wl: RGB = named([224, 216, 200], S.plaster);
  const g0 = 0.0135;
  // The shoulder of Mount Abu: a low shelf among great boulders.
  const shelf = ring(30).map(([x, z], i): [number, number] => [
    x * (0.1 + 0.005 * Math.sin(i * 1.9)),
    z * (0.122 + 0.005 * Math.sin(i * 2.7)),
  ]);
  const out: Parts = [
    part(
      loft(shelf, [
        [1.24, 0],
        [1.07, g0 * 0.7],
        [0.98, g0],
      ]),
      named([142, 134, 104], S.land),
      [0, 0, 0],
    ),
  ];
  const [W, D] = [0.108, 0.152];
  out.push(
    part(box(W + 0.008, 0.0036, D + 0.008), C.pale, [0, g0 - 0.001, 0]),
    part(box(W, 0.0014, D), mb, [0, g0 + 0.0022, 0]),
  );
  const y = g0 + 0.0031;
  const h = 0.0148;
  // The plain outer wall; inside, a double colonnade before every cell; over each a small dome.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0118, h, D), wl, [s * (W / 2 - 0.0059), y, 0]),
      part(box(0.0014, h * 0.8, D - 0.03), C.shade, [s * (W / 2 - 0.0121), y, 0]),
      part(box(0.0205, 0.0018, D + 0.002), mb, [s * (W / 2 - 0.0096), y + h, 0]),
    );
    out.push(...pillars(17, D - 0.032, s * (W / 2 - 0.019), y, 0, h, 0.0024, mb, 'z'));
    out.push(
      part(box(W, h, 0.0118), wl, [0, y, s * (D / 2 - 0.0059)]),
      part(box(W, 0.0018, 0.0205), mb, [0, y + h, s * (D / 2 - 0.0096)]),
      part(box(W - 0.03, h * 0.8, 0.0014), C.shade, [0, y, s * (D / 2 - 0.0121)]),
      ...pillars(9, W - 0.04, 0, y, s * (D / 2 - 0.019), h, 0.0024, mb),
    );
    for (let i = 0; i < 13; i++)
      out.push(
        part(
          dome(0.0046, 8),
          mb,
          [s * (W / 2 - 0.0075), y + h + 0.0018, (i / 12 - 0.5) * (D - 0.012)],
          0,
          [1, 0.85, 1],
        ),
        part(cone(0.0008, 0.0026, 4), sh, [
          s * (W / 2 - 0.0075),
          y + h + 0.0054,
          (i / 12 - 0.5) * (D - 0.012),
        ]),
      );
    for (let i = 1; i < 8; i++)
      out.push(
        part(
          dome(0.0046, 8),
          mb,
          [(i / 8 - 0.5) * (W - 0.012), y + h + 0.0018, s * (D / 2 - 0.0075)],
          0,
          [1, 0.85, 1],
        ),
      );
  }
  // The shrine: a low stepped tower, a closed hall, and the great dome on its eight pillars.
  const zs = -0.036;
  out.push(part(box(0.048, 0.0034, 0.088), mb, [0, y, -0.008]));
  const y1 = y + 0.0034;
  out.push(
    wall(RATHA, 0, y1, zs, 0.034, 0.034, 0.0165, mb),
    ...slabs(0, y1 + 0.0165, zs, 0.0365, 0.0365, 0.0175, 6, mb, { top: 0.26 }),
  );
  out.push(
    wall(SQUARE, 0, y1, zs + 0.0285, 0.036, 0.022, 0.0152, mb),
    ...slabs(0, y1 + 0.0152, zs + 0.0285, 0.037, 0.0235, 0.0048, 3, sh, { top: 0.6, crown: false }),
    door(0, y1, zs + 0.0408, 0.0075, 0.0115),
  );
  const zd = 0.021;
  const R8 = 0.0222;
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    out.push(
      part(
        loft(
          ring(8),
          [
            [1, 0],
            [1, 0.0022],
            [0.6, 0.0032],
            [0.6, 0.0078],
            [0.85, 0.0086],
            [0.55, 0.0096],
            [0.55, 0.0138],
            [1.5, 0.0168],
          ],
          false,
        ),
        mb,
        [Math.sin(a) * R8, y + 0.0014, zd + Math.cos(a) * R8],
        0,
        [0.0021, 1, 0.0021],
      ),
    );
  }
  const O8 = ring(8, TAU / 16);
  out.push(
    part(
      loft(O8, [
        [1, 0],
        [1, 0.0034],
        [1.1, 0.0036],
        [1.1, 0.0052],
      ]),
      mb,
      [0, y + 0.0178, zd],
      0,
      [0.0252, 1, 0.0252],
    ),
    part(
      loft(O8, [
        [0.9, 0],
        [0.94, 0.0008],
      ]),
      sh,
      [0, y + 0.0174, zd],
      0,
      [0.0252, 1, 0.0252],
    ),
  );
  out.push(
    part(
      lathe(
        [
          [0.0238, 0],
          [0.0238, 0.0022],
          [0.0222, 0.0026],
          [0.0216, 0.0058],
          [0.0188, 0.0064],
          [0.018, 0.0096],
          [0.0146, 0.0102],
          [0.0132, 0.013],
          [0.0092, 0.0134],
          [0.0078, 0.0158],
          [0.0036, 0.0164],
          [0, 0.0176],
        ],
        28,
      ),
      mb,
      [0, y + 0.023, zd],
    ),
  );
  out.push(
    part(CROWN, sh, [0, y + 0.0398, zd], 0, [0.0034, 0.0036, 0.0034]),
    part(POT, C.gold, [0, y + 0.0428, zd], 0, [0.0024, 0.0034, 0.0024]),
  );
  // Lesser domes in the corners of the court, bridging it to the colonnades.
  for (const s of [-1, 1])
    for (const z of [0.0, 0.043])
      out.push(
        part(box(0.0165, 0.0022, 0.0165), mb, [s * 0.0315, y + h - 0.0002, z]),
        part(dome(0.0068, 12), mb, [s * 0.0315, y + h + 0.002, z], 0, [1, 0.72, 1]),
      );
  // The gate, and the hall of marble elephants before it.
  const zg = D / 2;
  out.push(
    part(box(0.0225, h + 0.0044, 0.0125), mb, [0, y, zg + 0.001]),
    door(0, y, zg + 0.0078, 0.0078, 0.0118),
    ...slabs(0, y + h + 0.0044, zg + 0.001, 0.0245, 0.0145, 0.0056, 3, mb, {
      top: 0.5,
      crown: false,
    }),
  );
  out.push(
    part(box(0.034, 0.0024, 0.0225), C.pale, [0, y - 0.0024, zg + 0.0185]),
    ...pillars(5, 0.031, 0, y, zg + 0.0285, 0.0115, 0.0026, mb),
    part(box(0.035, 0.0018, 0.0185), wl, [0, y + 0.0115, zg + 0.0195]),
    ...stairs(0.0165, zg + 0.044, g0, 0.0148, 6, C.pale, 0, 0),
  );
  // Boulders and hill trees.
  const rock: RGB = named([150, 140, 122], S.land);
  for (const [x, z, s] of [
    [-0.098, 0.07, 0.018],
    [0.1, 0.05, 0.016],
    [0.096, -0.07, 0.021],
    [-0.096, -0.054, 0.016],
    [-0.03, -0.118, 0.019],
    [0.04, -0.116, 0.015],
    [-0.104, 0.02, 0.012],
  ] as const)
    out.push(
      part(new THREE.IcosahedronGeometry(s, 1), rock, [x, s * 0.35, z], x * 30, [1.1, 0.85, 0.9]),
    );
  for (const [x, z, t, yy] of [
    [-0.084, 0.098, 0.034, 0.005],
    [0.088, 0.092, 0.036, 0.004],
    [0.104, 0.004, 0.034, 0.005],
    [-0.1, -0.09, 0.036, 0.003],
    [0.074, -0.108, 0.032, 0.005],
  ] as const)
    out.push(...treeOf(x, z, t, 'round', yy));
  return out;
}

export const SOUTH_ASIA_MODELS: Readonly<Record<string, MonumentModel>> = {
  brahma_jinalaya: {
    at: 'centre',
    r: 0.1,
    works: { w: 0.077, d: 0.034, h: 0.096, ground: 0.0098, x: -0.002 },
    build: brahmaJinalaya,
  },
  brihadisvara: {
    at: 'centre',
    r: 0.16,
    works: { w: 0.047, d: 0.074, h: 0.184, ground: 0.0024, z: -0.036 },
    build: brihadisvara,
    replaces: [0, 1],
  },
  gal_vihara: {
    base: { round: [142, 146, 92], k: 0.66 },
    at: 'outside',
    r: 0.14,
    works: { w: 0.11, d: 0.03, h: 0.056, solid: true, z: -0.01 },
    build: galVihara,
  },
  gommateshwara: {
    base: { round: [150, 142, 112] },
    at: 'outside',
    r: 0.12,
    works: { w: 0.036, d: 0.032, h: 0.137, ground: 0.048, solid: true },
    build: gommateshwara,
    replaces: [0],
  },
  gwalior_fort: {
    base: { round: [150, 142, 90], k: 0.5 },
    at: 'outside',
    r: 0.19,
    works: { w: 0.062, d: 0.028, h: 0.092, ground: 0.034, x: 0.062, z: 0.049 },
    build: gwalior,
  },
  hoysaleswara: {
    base: { round: [122, 124, 82], k: 0.82 },
    at: 'outside',
    r: 0.13,
    works: { w: 0.092, d: 0.05, h: 0.103, ground: 0.0092 },
    build: hoysaleswara,
  },
  jetavana: {
    at: 'outside',
    r: 0.15,
    works: { w: 0.092, d: 0.092, h: 0.148, ground: 0.0062, solid: true },
    build: jetavana,
    replaces: [1],
  },
  kailasa: {
    base: { round: [132, 116, 94] },
    at: 'outside',
    r: 0.16,
    works: { w: 0.034, d: 0.054, h: 0.078, ground: 0.0024, z: -0.03 },
    build: kailasa,
  },
  kandariya: {
    at: 'centre',
    r: 0.11,
    works: { w: 0.08, d: 0.044, h: 0.148, ground: 0.0094 },
    build: kandariya,
    replaces: [0, 1],
  },
  konark: {
    at: 'outside',
    r: 0.14,
    works: { w: 0.084, d: 0.046, h: 0.158, ground: 0.0016, x: -0.015 },
    build: konark,
  },
  lingaraja: {
    at: 'centre',
    r: 0.13,
    works: { w: 0.088, d: 0.032, h: 0.156, ground: 0.0066, x: -0.003, z: -0.036 },
    build: lingaraja,
    replaces: [0, 1],
  },
  martand: {
    base: { round: [150, 152, 100], k: 1.1 },
    at: 'outside',
    r: 0.125,
    works: { w: 0.04, d: 0.052, h: 0.116, ground: 0.0044, z: -0.02 },
    build: martand,
  },
  meenakshi: {
    at: 'centre',
    r: 0.14,
    works: { w: 0.12, d: 0.129, h: 0.112, ground: 0.005 },
    build: meenakshi,
    replaces: [0, 1],
  },
  nalanda_mahavihara: {
    at: 'centre',
    r: 0.14,
    works: { w: 0.114, d: 0.043, h: 0.108, ground: 0.0026, x: 0.004, z: -0.052 },
    build: nalanda,
    replaces: [0],
  },
  qutb_minar: {
    at: 'inside',
    r: 0.1,
    works: { w: 0.024, d: 0.024, h: 0.168, ground: 0.003, x: 0.036, z: 0.026 },
    build: qutbMinar,
  },
  rani_ki_vav: {
    base: { round: [140, 148, 86], k: 1.38 },
    at: 'outside',
    r: 0.17,
    works: { w: 0.048, d: 0.1, h: 0.044, ground: 0.005, z: 0.014 },
    build: raniKiVav,
  },
  rukn_e_alam: {
    at: 'inside',
    r: 0.095,
    works: { w: 0.05, d: 0.05, h: 0.128, ground: 0.0098 },
    build: ruknEAlam,
  },
  sanchi_stupa: {
    base: { round: [150, 152, 98] },
    at: 'outside',
    r: 0.125,
    works: { w: 0.066, d: 0.066, h: 0.086, ground: 0.003, solid: true },
    build: sanchi,
  },
  somapura_mahavihara: {
    at: 'centre',
    r: 0.155,
    works: { w: 0.062, d: 0.062, h: 0.082, ground: 0.0026 },
    build: somapura,
    replaces: [0],
  },
  swayambhu: {
    base: { round: [112, 128, 76] },
    at: 'outside',
    r: 0.13,
    works: { w: 0.04, d: 0.04, h: 0.138, ground: 0.0505 },
    build: swayambhu,
  },
  vijaya_stambha: {
    at: 'inside',
    r: 0.075,
    works: { w: 0.02, d: 0.02, h: 0.152, ground: 0.0118 },
    build: vijayaStambha,
  },
  vimala_vasahi: {
    base: { round: [142, 134, 112], k: 1.1 },
    at: 'outside',
    r: 0.14,
    works: { w: 0.054, d: 0.076, h: 0.068, ground: 0.0166 },
    build: vimalaVasahi,
  },
};
