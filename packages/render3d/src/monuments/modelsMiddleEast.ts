/** Monument models (Phase 19, W10): middle east. */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, hip, lathe, part, type RGB } from '../geometry.ts';
import { C, MARBLE, S, WATER, mesh, named, palm, put, stairs, treeOf, type Parts } from './kit.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
type P3 = readonly [number, number, number];
type Spot = readonly [x: number, z: number];

/** Finely dressed blocks: smooth from afar. */
const ASHLAR: RGB = named([222, 198, 148], S.plaster);
const ASHLAR_LIT: RGB = named([246, 230, 190], S.plaster);
const SAND: RGB = named([222, 196, 150], S.stone);
const HONEY: RGB = named([226, 200, 150], S.stone);
const LIME: RGB = named([234, 218, 182], S.stone);
const BRICK: RGB = named([206, 162, 112], S.brick);
const BRICK_LIT: RGB = named([222, 180, 128], S.brick);
const GLAZE: RGB = [52, 150, 162];
const DEEP: RGB = [92, 62, 42];

/** A flat panel with a pointed or round head, standing on y = 0 and facing +z. */
function archGeo(w: number, h: number, t: number, round = false): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const r = w / 2;
  const spring = h - (round ? r : w * 0.62);
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, spring);
  const n = 4;
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    if (round) s.lineTo(r * Math.cos(k * HALF), spring + r * Math.sin(k * HALF));
    else s.lineTo(r * (1 - k ** 1.8), spring + (h - spring) * k);
  }
  for (let i = n - 1; i >= 0; i--) {
    const k = i / n;
    if (round) s.lineTo(-r * Math.cos(k * HALF), spring + r * Math.sin(k * HALF));
    else s.lineTo(-r * (1 - k ** 1.8), spring + (h - spring) * k);
  }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  g.translate(0, 0, -t / 2);
  return g;
}

/** An arched panel on a wall: its foot at (x, y, z), turned by `rot`. */
const arch = (
  w: number,
  h: number,
  c: RGB,
  at: P3,
  rot = 0,
  t = 0.0012,
  round = false,
): THREE.BufferGeometry => part(archGeo(w, h, t, round), c, at, rot);

/** n arched openings along a wall from A to B (left to right seen from outside). */
function arches(
  n: number,
  A: Spot,
  B: Spot,
  y: number,
  w: number,
  h: number,
  c: RGB = C.shade,
  t = 0.0012,
  round = false,
): Parts {
  const rot = -Math.atan2(B[1] - A[1], B[0] - A[0]);
  const g = archGeo(w, h, t, round);
  return Array.from({ length: n }, (_, i) => {
    const k = (i + 0.5) / n;
    return part(g, c, [A[0] + (B[0] - A[0]) * k, y, A[1] + (B[1] - A[1]) * k], rot);
  });
}

/** Battlements on a wall top from A to B. */
function crest(A: Spot, B: Spot, y: number, s: number, c: RGB, t = 0.0022): Parts {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const n = Math.max(1, Math.round(l / (s * 2)));
  const rot = -Math.atan2(B[1] - A[1], B[0] - A[0]);
  const g = box((l / n) * 0.55, s, t);
  return Array.from({ length: n }, (_, i) => {
    const k = (i + 0.5) / n;
    return part(g, c, [A[0] + (B[0] - A[0]) * k, y, A[1] + (B[1] - A[1]) * k], rot);
  });
}

/** A straight wall with battlements. */
function rampart(A: Spot, B: Spot, y: number, h: number, t: number, c: RGB, s = 0.0026): Parts {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const rot = -Math.atan2(B[1] - A[1], B[0] - A[0]);
  return [
    part(box(l, h, t), c, [(A[0] + B[0]) / 2, y, (A[1] + B[1]) / 2], rot),
    ...crest(A, B, y + h, s, c, t * 0.5),
  ];
}

/** A round tower with battlements. */
function round(
  x: number,
  z: number,
  y: number,
  r: number,
  h: number,
  c: RGB,
  s = 0.0032,
  foot = r,
): Parts {
  const out: Parts = [
    part(cyl(r, foot, h, 16), c, [x, y, z]),
    part(cyl(r * 0.8, r * 0.8, 0.0006, 16), C.dark, [x, y + h, z]),
  ];
  const n = Math.max(6, Math.round((r * TAU) / (s * 2.1)));
  const g = box(((r * TAU) / n) * 0.56, s, r * 0.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    out.push(part(g, c, [x + Math.sin(a) * r * 0.9, y + h, z + Math.cos(a) * r * 0.9], a));
  }
  return out;
}

/** A square tower with battlements. */
function keep(
  x: number,
  z: number,
  y: number,
  w: number,
  d: number,
  h: number,
  c: RGB,
  s = 0.003,
): Parts {
  const [a, b] = [w / 2 - 0.0008, d / 2 - 0.0008];
  return [
    part(box(w, h, d), c, [x, y, z]),
    ...crest([x - a, z + b], [x + a, z + b], y + h, s, c),
    ...crest([x - a, z - b], [x + a, z - b], y + h, s, c),
    ...crest([x - a, z - b], [x - a, z + b], y + h, s, c),
    ...crest([x + a, z - b], [x + a, z + b], y + h, s, c),
  ];
}

/** A pointed Persian dome of radius 1 and height h. */
const POINTED = (h: number, seg = 24): THREE.BufferGeometry =>
  lathe(
    [0, 0.12, 0.26, 0.4, 0.54, 0.67, 0.78, 0.87, 0.94, 1].map((u): [number, number] => [
      (1 - u ** 2.3) ** 0.72,
      h * u,
    ]),
    seg,
  );

/** Rough rock: rings of points that draw in as they rise, in beds of two colours. */
function crag(
  outline: readonly Spot[],
  h: number,
  cols: readonly RGB[],
  draw: number,
  seed: number,
): Parts {
  const area = outline.reduce((t, p, i) => {
    const q = outline[(i + 1) % outline.length]!;
    return t + p[0] * q[1] - q[0] * p[1];
  }, 0);
  const foot = area > 0 ? outline : [...outline].reverse();
  const n = foot.length;
  const [cx, cz] = [foot.reduce((s, p) => s + p[0], 0) / n, foot.reduce((s, p) => s + p[1], 0) / n];
  const beds = 6;
  const at = (i: number, j: number): [number, number, number] => {
    const [x, z] = foot[i % n]!;
    const k = 1 - draw * (j / beds) + 0.045 * Math.sin((i % n) * 2.3 + j * 1.9 + seed);
    return [
      cx + (x - cx) * k,
      (h * j) / beds + (j === beds ? h * 0.07 * Math.sin((i % n) * 1.7 + seed) : 0),
      cz + (z - cz) * k,
    ];
  };
  const out: Parts = [];
  for (let j = 0; j < beds; j++) {
    const tris: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      tris.push(a, d, c, a, c, b);
      if (j === beds - 1) tris.push([cx, h * 1.03, cz], c, d);
    }
    out.push(part(mesh(tris), cols[j % cols.length]!));
  }
  return out;
}

const loop = (n: number, rx: number, rz: number, cx = 0, cz = 0, turn = 0): Spot[] =>
  Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * TAU;
    return [cx + Math.cos(a) * rx, cz + Math.sin(a) * rz] as const;
  });

/** Aleppo: the stone-faced mound in its moat, the gatehouse and the bridge up to it. */
function aleppoCitadel(): Parts {
  const [face, pale]: RGB[] = [named([206, 182, 132], S.stone), named([216, 194, 146], S.stone)];
  const k = 0.72;
  const H = 0.05;
  const out: Parts = [
    part(cyl(0.186, 0.188, 0.0024, 44), C.court, [0, 0, 0], 0, [1, 1, k + 0.03]),
    part(cyl(0.18, 0.18, 0.0028, 44), WATER, [0, 0, 0], 0, [1, 1, k + 0.02]),
  ];
  // The slope in courses, the lowest the smoothest.
  const slope = (t: number) => 0.166 - 0.054 * t;
  for (let i = 0; i < 5; i++)
    out.push(
      part(
        cyl(slope((i + 1) / 5), slope(i / 5), H / 5, 44),
        i % 2 ? face! : pale!,
        [0, (H * i) / 5, 0],
        0,
        [1, 1, k],
      ),
    );
  out.push(part(cyl(0.107, 0.107, 0.0008, 36), C.earth, [0, H, 0], 0, [1, 1, k]));
  const rim = loop(28, 0.108, 0.108 * k, 0, 0, HALF);
  rim.forEach((p, i) => {
    out.push(...rampart(p, rim[(i + 1) % 28]!, H - 0.002, 0.0125, 0.004, SAND, 0.0024));
    if (i % 3 === 2 && i !== 26 && i !== 2)
      out.push(...keep(p[0], p[1], H - 0.012, 0.0125, 0.0125, 0.03, SAND));
  });
  for (const i of [2, 26])
    out.push(...keep(rim[i]![0], rim[i]![1], H - 0.012, 0.0125, 0.0125, 0.031, SAND));
  // Inside: the palace, the mosque with its minaret, low domed halls, cypresses.
  const y = H;
  out.push(
    part(box(0.046, 0.013, 0.03), HONEY, [0.036, y, -0.022]),
    part(box(0.02, 0.0004, 0.012), C.shade, [0.036, y + 0.013, -0.022]),
    part(cyl(0.007, 0.007, 0.004, 12), HONEY, [0.05, y + 0.013, -0.028]),
    part(dome(0.0074, 12), C.pale, [0.05, y + 0.017, -0.028]),
    part(box(0.036, 0.011, 0.022), HONEY, [-0.046, y, -0.012]),
    part(cyl(0.0078, 0.0078, 0.004, 12), HONEY, [-0.046, y + 0.011, -0.012]),
    part(dome(0.0082, 14), C.pale, [-0.046, y + 0.015, -0.012]),
    part(box(0.0085, 0.036, 0.0085), SAND, [-0.022, y, -0.034]),
    part(box(0.0105, 0.002, 0.0105), C.pale, [-0.022, y + 0.036, -0.034]),
    part(cyl(0.0028, 0.0032, 0.007, 8), SAND, [-0.022, y + 0.038, -0.034]),
    part(dome(0.0034, 8), C.pale, [-0.022, y + 0.045, -0.034]),
  );
  for (const [x, z] of [
    [-0.066, 0.018],
    [-0.05, 0.024],
    [0.06, 0.02],
    [0.046, 0.026],
  ] as const)
    out.push(
      part(box(0.016, 0.008, 0.012), C.cream, [x, y, z]),
      part(dome(0.0046, 10), C.pale, [x, y + 0.008, z]),
    );
  out.push(
    ...treeOf(0.012, 0.012, 0.018, 'cypress', y),
    ...treeOf(-0.012, 0.016, 0.016, 'cypress', y),
  );
  // The gatehouse, taller than all else, standing out from the slope.
  const gz = 0.086;
  out.push(
    ...keep(0, gz, 0.02, 0.042, 0.03, 0.068, HONEY, 0.0036),
    part(box(0.0436, 0.002, 0.0316), C.pale, [0, 0.064, gz]),
    arch(0.018, 0.034, C.sand, [0, 0.033, gz + 0.0152]),
    arch(0.011, 0.02, C.shade, [0, 0.033, gz + 0.0158]),
    ...arches(3, [-0.018, gz + 0.0153], [0.018, gz + 0.0153], 0.069, 0.006, 0.011),
    ...arches(2, [0.0213, gz + 0.013], [0.0213, gz - 0.008], 0.069, 0.006, 0.011),
    ...arches(2, [-0.0213, gz - 0.008], [-0.0213, gz + 0.013], 0.069, 0.006, 0.011),
  );
  // The bridge steps down over its arches to the outer tower.
  const [z0, z1, n] = [gz + 0.015, 0.163, 9];
  for (let i = 0; i < n; i++) {
    const z = z0 + ((z1 - z0) * (i + 0.5)) / n;
    const h = 0.034 - (0.024 * i) / (n - 1);
    out.push(
      part(box(0.0125, 0.0055, (z1 - z0) / n + 0.0004), LIME, [0, h - 0.0055, z]),
      part(box(0.0125, h - 0.0055, 0.0032), C.sand, [0, 0, z0 + ((z1 - z0) * (i + 1)) / n]),
    );
    for (const s of [-1, 1])
      out.push(part(box(0.0012, 0.003, (z1 - z0) / n), SAND, [s * 0.0058, h, z]));
  }
  out.push(
    ...keep(0, z1 + 0.008, 0, 0.026, 0.018, 0.034, HONEY, 0.0034),
    arch(0.01, 0.018, C.shade, [0, 0.001, z1 + 0.0172]),
  );
  return out;
}

/** Ani: the double wall with its close-set round towers and the lion gate. */
function aniWalls(): Parts {
  const [warm, rose]: RGB[] = [named([220, 172, 122], S.stone), named([202, 136, 104], S.stone)];
  const dark: RGB = named([92, 72, 68], S.stone);
  const red: RGB = named([158, 76, 58], S.stone);
  const out: Parts = [
    part(box(0.374, 0.0018, 0.1), C.earth, [0, 0, 0.004]),
    part(box(0.016, 0.0024, 0.07), C.court, [0.004, 0, 0.02]),
  ];
  const zm = -0.014;
  const h = 0.038;
  const wall = (x0: number, x1: number, z: number, hh: number, c: RGB, s: number) => {
    out.push(...rampart([x0, z], [x1, z], 0, hh, 0.008, c, s));
    out.push(part(box(x1 - x0, 0.0024, 0.0086), dark, [(x0 + x1) / 2, hh * 0.72, z]));
  };
  wall(-0.18, -0.008, zm, h, warm!, 0.0032);
  wall(0.016, 0.18, zm, h, warm!, 0.0032);
  const tower = (x: number, z: number, r: number, hh: number, i: number) => {
    const c = i % 2 ? rose! : warm!;
    out.push(...round(x, z, 0, r, hh, c, r > 0.009 ? 0.0036 : 0.0026, r * 1.06));
    if (r < 0.009) return;
    out.push(part(cyl(r * 1.02, r * 1.02, 0.003, 16), dark, [x, hh * 0.8, z]));
    if (i % 3 === 0) out.push(part(cyl(r * 1.05, r * 1.05, 0.0022, 16), red, [x, hh * 0.34, z]));
    else
      out.push(
        part(box(0.0024, 0.013, 0.0014), dark, [x, hh * 0.44, z + r * 1.0]),
        part(box(0.0078, 0.0024, 0.0014), dark, [x, hh * 0.44 + 0.0078, z + r * 1.0]),
      );
  };
  (
    [
      [-0.178, 0.0135, 0.05],
      [-0.146, 0.0115, 0.045],
      [-0.113, 0.0145, 0.058],
      [-0.079, 0.012, 0.047],
      [-0.046, 0.0135, 0.054],
      [0.055, 0.0125, 0.051],
      [0.088, 0.015, 0.061],
      [0.122, 0.0115, 0.046],
      [0.152, 0.0135, 0.055],
      [0.18, 0.012, 0.047],
    ] as const
  ).forEach(([x, r, hh], i) => tower(x, zm + 0.003, r, hh, i));
  // The gate between its two great towers, chequered above, with the lion.
  tower(-0.0155, zm + 0.004, 0.0165, 0.067, 1);
  tower(0.0235, zm + 0.004, 0.0172, 0.071, 4);
  out.push(
    ...rampart([-0.004, zm + 0.002], [0.012, zm + 0.002], 0.018, 0.028, 0.009, warm!, 0.0032),
  );
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 3; j++)
      if ((i + j) % 2)
        out.push(
          part(box(0.0018, 0.0018, 0.001), dark, [
            -0.0005 + i * 0.0018,
            0.034 + j * 0.0018,
            zm + 0.0068,
          ]),
        );
  out.push(
    part(box(0.0062, 0.003, 0.0014), LIME, [0.004, 0.0285, zm + 0.007]),
    part(box(0.0024, 0.0028, 0.0014), LIME, [0.0066, 0.0305, zm + 0.007]),
  );
  // The lower outer wall; its opening stands aside from the gate.
  const zf = 0.026;
  wall(-0.18, 0.026, zf, 0.0165, rose!, 0.0024);
  wall(0.046, 0.18, zf, 0.0165, rose!, 0.0024);
  [
    -0.18, -0.15, -0.12, -0.09, -0.06, -0.03, 0, 0.0265, 0.0455, 0.075, 0.105, 0.135, 0.165, 0.182,
  ].forEach((x, i) => tower(x, zf + 0.002, 0.0074, i === 7 || i === 8 ? 0.028 : 0.022, i));
  // Steps to the wall walk, and the two walls' returns towards the gorges.
  for (const s of [-1, 1]) {
    out.push(...rampart([s * 0.18, zm], [s * 0.187, -0.046], 0, 0.034, 0.007, warm!, 0.003));
    out.push(...round(s * 0.187, -0.046, 0, 0.0105, 0.044, rose!, 0.0034));
  }
  out.push(...stairs(0.012, -0.018, 0.026, 0.02, 6, warm!, 0.07));
  return out;
}

/** A tall carved gate facing +z: frames within frames, a pointed niche, high relief at its sides. */
function carved(w: number, h: number, d: number, c: RGB, lit: RGB): Parts {
  const f = d / 2;
  const [tan, cream]: RGB[] = [
    [188, 152, 98],
    [250, 236, 202],
  ];
  const out: Parts = [
    part(box(w, h, d), c, [0, 0, 0]),
    part(box(w * 1.05, h * 0.035, d * 1.08), lit, [0, h, 0]),
    part(box(w * 0.92, h * 0.95, 0.0008), cream!, [0, 0, f]),
    part(box(w * 0.86, h * 0.92, 0.0014), tan!, [0, 0, f]),
    arch(w * 0.66, h * 0.84, cream!, [0, 0, f], 0, 0.0022),
    arch(w * 0.58, h * 0.79, tan!, [0, 0, f], 0, 0.0028),
    arch(w * 0.46, h * 0.68, cream!, [0, 0, f], 0, 0.0034),
    arch(w * 0.4, h * 0.63, DEEP, [0, 0, f], 0, 0.004),
    arch(w * 0.24, h * 0.36, C.shade, [0, 0, f], 0, 0.0046),
  ];
  const bud = new THREE.OctahedronGeometry(1, 0);
  for (const s of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const r = w * (i % 2 ? 0.05 : 0.066);
      const at: P3 = [s * w * 0.375, h * (0.1 + i * 0.145), f + 0.0006];
      out.push(part(bud, cream!, at, 0, [r, r * 1.3, r * 0.6]));
    }
  for (const x of [-0.24, 0, 0.24])
    out.push(
      part(bud, cream!, [x * w, h * (x ? 0.8 : 0.885), f + 0.0012], 0, [
        w * 0.055,
        w * 0.055,
        w * 0.03,
      ]),
    );
  return out;
}

/** Divriği: one long block, two stone cones, the round minaret and the great carved gates. */
function divrigi(): Parts {
  const lit = ASHLAR_LIT;
  const [W, D, H] = [0.17, 0.076, 0.036];
  const out: Parts = [
    part(box(W + 0.05, 0.004, D + 0.05), C.grass, [0, 0, 0]),
    part(box(W + 0.014, 0.0066, D + 0.014), C.pale, [0, 0, 0]),
  ];
  const y = 0.0066;
  out.push(
    part(box(W, H, D), ASHLAR, [0, y, 0]),
    part(box(W + 0.003, 0.0022, D + 0.003), lit, [0, y + H - 0.0014, 0]),
    part(box(W - 0.004, 0.0008, D - 0.004), named([204, 184, 142], S.plaster), [
      0,
      y + H + 0.0008,
      0,
    ]),
    part(box(W + 0.0015, 0.0012, D + 0.0015), C.sand, [0, y + H * 0.3, 0]),
  );
  const top = y + H;
  // Eight-sided cone over the prayer niche, six-sided over the tomb, and the small lanterns.
  const peak = (x: number, z: number, r: number, n: number, drum: number, h: number) =>
    out.push(
      part(cyl(r, r, drum, n), ASHLAR, [x, top, z], Math.PI / n),
      part(cyl(r * 1.09, r * 1.09, 0.0016, n), lit, [x, top + drum, z], Math.PI / n),
      part(cone(r * 1.08, h, n), lit, [x, top + drum + 0.0016, z], Math.PI / n),
      ...Array.from({ length: n }, (_, i) =>
        part(
          box(r * 0.22, drum * 0.55, 0.001),
          C.shade,
          [
            x + Math.sin((i / n) * TAU) * r * Math.cos(Math.PI / n),
            top + drum * 0.2,
            z + Math.cos((i / n) * TAU) * r * Math.cos(Math.PI / n),
          ],
          (i / n) * TAU,
        ),
      ),
    );
  peak(0.012, -0.012, 0.0165, 8, 0.017, 0.037);
  peak(0.045, -0.02, 0.0125, 6, 0.012, 0.025);
  peak(-0.036, 0.002, 0.0062, 8, 0.004, 0.007);
  peak(0.066, 0.008, 0.0055, 8, 0.004, 0.006);
  // West front: the market gate, the row of windows, the hospital's crown gate.
  out.push(...put(carved(0.024, 0.036, 0.008, ASHLAR, lit), -0.018, y, D / 2 + 0.003));
  out.push(...put(carved(0.031, 0.05, 0.01, ASHLAR, lit), 0.053, y, D / 2 + 0.004));
  out.push(
    ...arches(3, [-0.066, D / 2 + 0.0004], [-0.034, D / 2 + 0.0004], y + 0.017, 0.0034, 0.009),
  );
  out.push(
    ...arches(2, [-0.002, D / 2 + 0.0004], [0.034, D / 2 + 0.0004], y + 0.017, 0.0034, 0.009),
  );
  // The gate of the north side rises far above the roof.
  out.push(...put(carved(0.044, 0.064, 0.012, ASHLAR, lit), -W / 2 - 0.004, y, -0.006, -HALF));
  // Buttress and minaret at the corner.
  const [mx, mz] = [-W / 2 + 0.003, D / 2 - 0.003];
  out.push(
    part(cyl(0.0108, 0.0114, H + 0.004, 18), ASHLAR, [mx, y, mz]),
    part(cyl(0.0114, 0.0108, 0.002, 18), lit, [mx, top + 0.004, mz]),
    part(cyl(0.0044, 0.005, 0.034, 12), ASHLAR, [mx, top + 0.006, mz]),
    part(cyl(0.0072, 0.005, 0.003, 12), lit, [mx, top + 0.037, mz]),
    part(cyl(0.0036, 0.0036, 0.009, 12), ASHLAR, [mx, top + 0.04, mz]),
    part(cone(0.0046, 0.013, 12), C.lead, [mx, top + 0.049, mz]),
  );
  out.push(
    ...treeOf(0.1, 0.05, 0.022),
    ...treeOf(-0.1, 0.052, 0.026),
    ...treeOf(0.098, -0.04, 0.024),
    ...treeOf(-0.104, -0.044, 0.02, 'cypress'),
  );
  // Turned so that the north gate faces the viewer and the west front looks right.
  return put(out, 0, 0, 0, HALF);
}

/** Gelati: three churches of different heights, the bell tower and the academy on a walled hill. */
function gelati(): Parts {
  const roof: RGB = [92, 142, 130];
  const wood: RGB = [150, 112, 52];
  const out: Parts = [
    part(cyl(0.126, 0.15, 0.016, 34), C.grass, [0, 0, 0], 0, [1, 1, 0.82]),
    part(cyl(0.116, 0.12, 0.0024, 34), [150, 142, 88], [0, 0.016, 0], 0, [1, 1, 0.8]),
  ];
  const y = 0.0184;
  const church = (x: number, z: number, s: number) => {
    const p: Parts = [];
    const [w, d, h] = [0.078 * s, 0.036 * s, 0.036 * s];
    const eave = 0.003 * s;
    p.push(part(box(w + 0.004, 0.002, d + 0.022 * s), C.pale, [0, 0, 0]));
    // Long body with aisles, the raised nave, the arm across.
    p.push(
      part(box(w, h * 0.66, d), ASHLAR_LIT, [0, 0, 0]),
      part(gable(w + eave, d + eave, 0.008 * s), roof, [0, h * 0.66, 0]),
    );
    p.push(
      part(box(w * 0.95, h, d * 0.5), ASHLAR_LIT, [0, 0, 0]),
      part(gable(w * 0.95 + eave, d * 0.5 + eave, 0.0085 * s), roof, [0, h, 0]),
    );
    p.push(
      part(box(0.029 * s, h, 0.06 * s), ASHLAR_LIT, [0, 0, 0]),
      part(gable(0.06 * s + eave, 0.029 * s + eave, 0.0105 * s), roof, [0, h, 0], HALF),
    );
    for (const q of [-1, 1]) {
      const r = q > 0 ? 0 : Math.PI;
      const g = named([228, 202, 148], S.plaster);
      // Blind arches, a tall window in the middle.
      for (const [dx, hh] of [
        [-0.0088, 0.62],
        [0, 0.8],
        [0.0088, 0.62],
      ] as const)
        p.push(
          arch(0.0072 * s, h * hh, g, [dx * s, 0.002, q * 0.0301 * s], r, 0.0012, true),
          arch(
            0.0026 * s,
            h * hh * 0.5,
            C.shade,
            [dx * s, h * 0.24, q * 0.0305 * s],
            r,
            0.0014,
            true,
          ),
        );
      for (const e of [-1, 1])
        for (const u of [0.02, 0.032])
          p.push(
            arch(0.008 * s, h * 0.5, g, [e * u * s, 0.002, q * (d / 2 + 0.0002)], r, 0.0012, true),
            arch(
              0.0026 * s,
              h * 0.28,
              C.shade,
              [e * u * s, h * 0.14, q * (d / 2 + 0.0005)],
              r,
              0.0014,
              true,
            ),
          );
      p.push(
        arch(
          0.0036 * s,
          h * 0.42,
          C.shade,
          [q * (w / 2 + 0.0002), h * 0.3, 0],
          q * HALF,
          0.0014,
          true,
        ),
      );
    }
    // Drum and cone.
    const [r, dh] = [0.0128 * s, 0.027 * s];
    p.push(
      part(box(0.028 * s, 0.011 * s, 0.028 * s), ASHLAR_LIT, [0, h, 0]),
      part(cyl(r, r, dh, 16), ASHLAR_LIT, [0, h + 0.01 * s, 0]),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      p.push(
        arch(
          r * 0.36,
          dh * 0.66,
          C.shade,
          [Math.sin(a) * r * 0.985, h + 0.01 * s + dh * 0.2, Math.cos(a) * r * 0.985],
          a,
          0.0012,
          true,
        ),
      );
    }
    p.push(
      part(cyl(r * 1.12, r * 1.05, 0.002 * s, 16), C.pale, [0, h + 0.01 * s + dh, 0]),
      part(cone(r * 1.14, 0.024 * s, 16), roof, [0, h + 0.012 * s + dh, 0]),
    );
    p.push(
      part(box(0.0008, 0.006 * s, 0.0008), C.gold, [0, h + 0.035 * s + dh, 0]),
      part(box(0.0032 * s, 0.0008, 0.0008), C.gold, [0, h + 0.0385 * s + dh, 0]),
    );
    out.push(...put(p, x, y, z));
  };
  church(0.008, -0.004, 1.12);
  church(0.08, 0.012, 0.52);
  church(-0.046, -0.052, 0.5);
  // The bell tower with its open pavilion.
  const [bx, bz] = [0.05, 0.05];
  out.push(
    part(box(0.016, 0.016, 0.016), ASHLAR_LIT, [bx, y, bz]),
    arch(0.008, 0.012, C.shade, [bx, y, bz + 0.0081], 0, 0.001, true),
    part(box(0.018, 0.0016, 0.018), C.pale, [bx, y + 0.016, bz]),
  );
  for (let i = 0; i < 8; i++)
    out.push(
      part(box(0.0018, 0.011, 0.0018), ASHLAR_LIT, [
        bx + Math.sin((i / 8) * TAU) * 0.0066,
        y + 0.0176,
        bz + Math.cos((i / 8) * TAU) * 0.0066,
      ]),
    );
  out.push(
    part(cyl(0.0042, 0.0042, 0.011, 8), C.shade, [bx, y + 0.0176, bz]),
    part(cone(0.0092, 0.012, 8), roof, [bx, y + 0.0286, bz]),
  );
  // The academy: a long hall with a porch.
  const ac: Parts = [
    part(box(0.056, 0.016, 0.021), ASHLAR_LIT, [0, 0, 0]),
    part(gable(0.059, 0.026, 0.011), roof, [0, 0.016, 0]),
    part(box(0.015, 0.012, 0.01), ASHLAR_LIT, [0, 0, 0.014]),
    part(gable(0.012, 0.018, 0.0065), roof, [0, 0.012, 0.0145], HALF),
    arch(0.009, 0.0105, C.shade, [0, 0, 0.0192], 0, 0.001, true),
    ...arches(2, [-0.027, 0.0106], [-0.009, 0.0106], 0.004, 0.0044, 0.0085, C.shade, 0.001, true),
    ...arches(2, [0.009, 0.0106], [0.027, 0.0106], 0.004, 0.0044, 0.0085, C.shade, 0.001, true),
  ];
  out.push(...put(ac, -0.07, y, 0.012, 0.16));
  const ring = loop(22, 0.115, 0.092, 0, 0, HALF);
  ring.forEach(
    (p, i) =>
      i !== 0 &&
      out.push(...rampart(p, ring[(i + 1) % 22]!, 0.015, 0.0075, 0.0026, C.pale, 0.0018)),
  );
  for (const [i, a] of [0.3, 0.8, 1.2, 1.9, 2.3, 2.8, 3.4, 4, 4.4, 5.1, 5.6, 6].entries()) {
    const [x, z] = [Math.cos(a) * 0.134, Math.sin(a) * 0.109];
    if (i % 3 === 0) out.push(...treeOf(x, z, 0.028, 'cypress', 0.006));
    else
      out.push(
        part(cyl(0.0012, 0.0014, 0.012, 5), C.wood, [x, 0.006, z]),
        part(new THREE.IcosahedronGeometry(0.0082, 1), i % 2 ? wood : C.leaf, [x, 0.021, z], a),
      );
  }
  return out;
}

/** The walls of an open court seen from within: tiers of arches on its four sides. */
function courtArches(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  tiers: number,
  th: number,
  nx: number,
  nz: number,
  c: RGB = DEEP,
): Parts {
  const out: Parts = [];
  for (let t = 0; t < tiers; t++) {
    const yy = y + t * th;
    const h = th * 0.82;
    const wx = ((x1 - x0) / nx) * 0.68;
    const wz = ((z1 - z0) / nz) * 0.68;
    out.push(
      ...arches(nx, [x0, z0 + 0.0002], [x1, z0 + 0.0002], yy, wx, h, c),
      ...arches(nx, [x1, z1 - 0.0002], [x0, z1 - 0.0002], yy, wx, h, c),
      ...arches(nz, [x0 + 0.0002, z1], [x0 + 0.0002, z0], yy, wz, h, c),
      ...arches(nz, [x1 - 0.0002, z0], [x1 - 0.0002, z1], yy, wz, h, c),
    );
  }
  return out;
}

/** Four wings round an open court. */
const wings = (
  W: number,
  D: number,
  H: number,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  c: RGB,
  y = 0,
): Parts => [
  part(box(W, H, D / 2 + z0), c, [0, y, (z0 - D / 2) / 2]),
  part(box(W, H, D / 2 - z1), c, [0, y, (z1 + D / 2) / 2]),
  part(box(x0 + W / 2, H, z1 - z0), c, [(x0 - W / 2) / 2, y, (z0 + z1) / 2]),
  part(box(W / 2 - x1, H, z1 - z0), c, [(x1 + W / 2) / 2, y, (z0 + z1) / 2]),
];

/** An iwan facing +z: a high frame round a deep pointed vault. */
const iwan = (w: number, h: number, d: number, c: RGB, trim: RGB): Parts => [
  part(box(w, h, d), c, [0, 0, -d / 2]),
  part(box(w * 1.03, h * 0.04, d * 1.02), c, [0, h * 0.96, -d / 2]),
  part(box(w * 0.94, h * 0.028, 0.0012), trim, [0, h * 0.91, 0]),
  arch(w * 0.76, h * 0.88, trim, [0, 0, 0], 0, 0.0012),
  arch(w * 0.66, h * 0.82, DEEP, [0, 0, 0], 0, 0.002),
  arch(w * 0.28, h * 0.42, C.shade, [0, 0, 0], 0, 0.0028),
];

/** Isfahan: the four-iwan court, the carpet of small domes, a great dome at either end. */
function isfahanMosque(): Parts {
  const roof: RGB = named([172, 130, 88], S.brick);
  const shell: RGB = [216, 176, 126];
  const [W, D, H] = [0.176, 0.212, 0.019];
  const [x0, x1, z0, z1] = [-0.036, 0.036, -0.036, 0.042];
  const out: Parts = [
    part(box(W + 0.012, 0.002, D + 0.012), C.court, [0, 0, 0]),
    ...wings(W, D, H - 0.0006, x0, x1, z0, z1, BRICK),
    ...wings(W - 0.003, D - 0.003, 0.0006, x0, x1, z0, z1, roof, H - 0.0006),
  ];
  const bump = lathe(
    [
      [0.0058, 0],
      [0.0042, 0.0042],
      [0, 0.0062],
    ],
    7,
  );
  const [nx, nz] = [14, 17];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const [x, z] = [((i + 0.5) / nx - 0.5) * (W - 0.006), ((j + 0.5) / nz - 0.5) * (D - 0.006)];
      if (x > x0 - 0.005 && x < x1 + 0.005 && z > z0 - 0.005 && z < z1 + 0.005) continue;
      if (Math.abs(x) < 0.024 && z < z0 + 0.002) continue;
      if (Math.abs(x) < 0.017 && z > z1 - 0.002 && z < 0.062) continue;
      if (Math.abs(x) < 0.017 && z > 0.074) continue;
      if (Math.abs(z - 0.003) < 0.017 && Math.abs(x) < 0.058) continue;
      out.push(part(bump, shell, [x, H, z]));
    }
  out.push(...courtArches(x0, x1, z0, z1, 0.002, 2, 0.0088, 9, 9));
  out.push(
    part(box(0.018, 0.0032, 0.012), C.pale, [0, 0, 0.006]),
    part(box(0.0155, 0.0036, 0.0095), WATER, [0, 0, 0.006]),
  );
  // The iwans, the southern one deepest and highest.
  out.push(...put(iwan(0.036, 0.047, 0.022, BRICK_LIT, GLAZE), 0, 0, z0 + 0.001));
  out.push(...put(iwan(0.028, 0.034, 0.018, BRICK_LIT, GLAZE), 0, 0, z1 - 0.001, Math.PI));
  out.push(...put(iwan(0.028, 0.034, 0.018, BRICK_LIT, GLAZE), x0 + 0.001, 0, 0.003, HALF));
  out.push(...put(iwan(0.028, 0.034, 0.018, BRICK_LIT, GLAZE), x1 - 0.001, 0, 0.003, -HALF));
  const great = (x: number, z: number, w: number, h: number, r: number, dh: number) => {
    out.push(
      part(box(w, H + h, w), BRICK, [x, 0, z]),
      part(cyl(w * 0.48, w * 0.5, h * 0.4, 8), BRICK_LIT, [x, H + h, z], Math.PI / 8),
      part(cyl(r, r, h * 0.32, 20), BRICK, [x, H + h * 1.4, z]),
      part(POINTED(1.22), [206, 156, 100], [x, H + h * 1.72, z], 0, [
        r * 1.02,
        dh / 1.22,
        r * 1.02,
      ]),
      part(cyl(0.0004, 0.0006, 0.007, 5), C.gold, [x, H + h * 1.72 + dh, z]),
    );
    for (let q = 0; q < 4; q++)
      out.push(
        ...put(
          arches(
            3,
            [-w * 0.42, w / 2 + 0.0003],
            [w * 0.42, w / 2 + 0.0003],
            H + h * 0.24,
            w * 0.16,
            h * 0.56,
          ),
          x,
          0,
          z,
          q * HALF,
        ),
      );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      // Ribs over the brick shell.
      out.push(
        part(
          box(r * 0.07, h * 0.16, 0.001),
          C.shade,
          [x + Math.sin(a) * r, H + h * 1.48, z + Math.cos(a) * r],
          a,
        ),
      );
    }
  };
  great(0, -0.08, 0.043, 0.016, 0.0195, 0.03);
  great(0.012, 0.089, 0.025, 0.015, 0.0108, 0.0195);
  // Gates and battlements on the outer walls.
  out.push(
    ...crest([-W / 2, D / 2 - 0.001], [W / 2, D / 2 - 0.001], H, 0.0022, BRICK),
    ...crest([W / 2 - 0.001, D / 2], [W / 2 - 0.001, -D / 2], H, 0.0022, BRICK),
  );
  out.push(
    ...arches(
      11,
      [-W / 2, D / 2 + 0.0003],
      [W / 2, D / 2 + 0.0003],
      0.002,
      0.009,
      0.013,
      named([168, 120, 78], S.brick),
    ),
  );
  out.push(
    ...arches(
      13,
      [W / 2 + 0.0003, D / 2],
      [W / 2 + 0.0003, -D / 2],
      0.002,
      0.009,
      0.013,
      named([168, 120, 78], S.brick),
    ),
  );
  out.push(...put(iwan(0.02, 0.027, 0.006, BRICK_LIT, GLAZE), -0.045, 0, D / 2 + 0.004));
  return out;
}

/** Krak des Chevaliers: the outer ring on its spur, the sloping base and the clustered towers. */
function krak(): Parts {
  const pale: RGB = named([238, 224, 188], S.stone);
  const out: Parts = [
    part(cyl(0.152, 0.172, 0.008, 34), [128, 138, 80], [0, 0, 0], 0, [1.04, 1, 0.8]),
    part(cyl(0.128, 0.15, 0.021, 30), C.grass, [0, 0, 0], 0, [1.06, 1, 0.8]),
  ];
  const y = 0.021;
  const ring: Spot[] = [
    [-0.12, 0.024],
    [-0.104, 0.062],
    [-0.062, 0.076],
    [-0.014, 0.08],
    [0.038, 0.08],
    [0.088, 0.074],
    [0.116, 0.04],
    [0.118, -0.014],
    [0.088, -0.056],
    [0.018, -0.07],
    [-0.062, -0.062],
    [-0.108, -0.026],
  ];
  ring.forEach((p, i) => {
    out.push(...rampart(p, ring[(i + 1) % 12]!, y - 0.006, 0.0255, 0.006, LIME, 0.0028));
    if (i !== 3)
      out.push(...round(p[0], p[1], y - 0.008, i % 3 ? 0.0092 : 0.0105, 0.035, LIME, 0.003));
  });
  // The gate tower of the south wall.
  out.push(
    ...keep(-0.014, 0.082, y - 0.008, 0.021, 0.019, 0.041, LIME, 0.0032),
    arch(0.009, 0.018, C.shade, [-0.014, y - 0.004, 0.0917]),
  );
  // Between the rings: the long basin and a gallery of stables.
  out.push(
    part(box(0.09, 0.0012, 0.014), C.pale, [0.026, y, 0.061]),
    part(box(0.086, 0.0018, 0.01), WATER, [0.026, y, 0.061]),
  );
  // The inner ward on its great smooth slope.
  const [cx, cz, k] = [0.004, -0.004, 0.58];
  const T = 0.047;
  out.push(
    part(cyl(0.066, 0.084, T, 34), pale, [cx, y, cz], 0, [1, 1, k]),
    part(cyl(0.0655, 0.066, 0.0008, 34), C.court, [cx, y + T, cz], 0, [1, 1, k]),
  );
  const lip = loop(16, 0.064, 0.064 * k, cx, cz, 0.2);
  lip.forEach((p, i) =>
    out.push(...rampart(p, lip[(i + 1) % 16]!, y + T - 0.001, 0.019, 0.005, LIME, 0.0028)),
  );
  for (const [x, z, r, h] of [
    [0.004, 0.036, 0.0145, 0.083],
    [-0.031, 0.03, 0.0135, 0.077],
    [0.038, 0.029, 0.013, 0.074],
    [0.063, 0.002, 0.0115, 0.067],
    [-0.058, 0.0, 0.0115, 0.066],
    [0.034, -0.037, 0.0115, 0.066],
    [-0.028, -0.038, 0.0115, 0.066],
  ] as const) {
    // Each tower swells into the slope at its foot.
    out.push(part(cyl(r * 1.02, r * 1.5, T * 0.9, 16), pale, [x, y, z]));
    out.push(...round(x, z, y + T * 0.85, r, h - T * 0.85, LIME, 0.0036));
    for (const a of [-0.7, 0, 0.7])
      out.push(
        part(
          box(0.0014, 0.006, 0.001),
          C.shade,
          [x + Math.sin(a) * r, y + h - 0.012, z + Math.cos(a) * r],
          a,
        ),
      );
  }
  // The hall, the chapel and the keep within.
  const yi = y + T;
  out.push(
    part(box(0.05, 0.016, 0.014), HONEY, [-0.008, yi, -0.014]),
    ...arches(6, [-0.032, -0.0068], [0.016, -0.0068], yi + 0.002, 0.005, 0.011),
    part(box(0.028, 0.013, 0.012), HONEY, [-0.012, yi, 0.008]),
    ...keep(0.03, -0.008, yi, 0.02, 0.02, 0.029, LIME, 0.0034),
    part(cyl(0.0005, 0.0006, 0.018, 4), C.wood, [0.03, yi + 0.029, -0.008]),
    part(box(0.012, 0.0065, 0.0006), C.shade, [0.0362, yi + 0.04, -0.008]),
  );
  // The aqueduct reaches the outer wall from the hill beyond.
  for (let i = 0; i < 5; i++)
    out.push(
      part(box(0.0035, 0.02 + i * 0.0006, 0.005), LIME, [
        0.126 + i * 0.009,
        0.004 + (4 - i) * 0.001,
        -0.03,
      ]),
      part(box(0.0095, 0.0032, 0.005), LIME, [0.1295 + i * 0.009, 0.026, -0.03]),
    );
  for (const [x, z, s] of [
    [-0.142, 0.07, 0.026],
    [-0.15, 0.03, 0.022],
    [0.13, 0.082, 0.024],
    [0.06, 0.115, 0.02],
    [-0.07, 0.112, 0.024],
  ] as const)
    out.push(...treeOf(x, z, s, s > 0.024 ? 'cypress' : 'round', 0.003));
  return out;
}

/** Baghdad: the Mustansiriya, a flat two-storey block round its long court, with the tall gate. */
function mustansiriya(): Parts {
  const [W, D, H] = [0.212, 0.112, 0.024];
  const [x0, x1, z0, z1] = [-0.072, 0.072, -0.03, 0.03];
  const blind: RGB = named([180, 134, 88], S.brick);
  const out: Parts = [
    part(box(W + 0.016, 0.002, D + 0.03), C.court, [0, 0, 0.004]),
    ...wings(W, D, H, x0, x1, z0, z1, BRICK),
    part(box(W - 0.006, 0.0006, (D - 0.066) / 2), C.sand, [0, H, -0.0435]),
    part(box(W - 0.006, 0.0006, (D - 0.066) / 2), C.sand, [0, H, 0.0435]),
  ];
  out.push(...courtArches(x0, x1, z0, z1, 0.002, 2, 0.0106, 17, 7));
  for (const s of [-1, 1]) {
    out.push(
      ...put(
        iwan(0.026, 0.035, 0.014, BRICK_LIT, LIME),
        0,
        0,
        s * (0.03 - 0.0012),
        s > 0 ? Math.PI : 0,
      ),
    );
    out.push(
      ...put(iwan(0.02, 0.034, 0.014, BRICK_LIT, LIME), s * (0.072 - 0.0012), 0, 0, -s * HALF),
    );
    out.push(
      ...crest([-W / 2, s * (D / 2 - 0.001)], [W / 2, s * (D / 2 - 0.001)], H, 0.0024, BRICK),
      ...crest([s * (W / 2 - 0.001), -D / 2], [s * (W / 2 - 0.001), D / 2], H, 0.0024, BRICK),
    );
    out.push(
      ...arches(
        8,
        [s * 0.103, s * (D / 2 + 0.0003)],
        [s * 0.018, s * (D / 2 + 0.0003)],
        0.003,
        0.0076,
        0.014,
        blind,
      ),
    );
    out.push(
      ...arches(
        8,
        [-s * 0.018, s * (D / 2 + 0.0003)],
        [-s * 0.103, s * (D / 2 + 0.0003)],
        0.003,
        0.0076,
        0.014,
        blind,
      ),
    );
    out.push(
      ...arches(
        9,
        [s * (W / 2 + 0.0003), s * 0.053],
        [s * (W / 2 + 0.0003), -s * 0.053],
        0.003,
        0.0076,
        0.014,
        blind,
      ),
    );
  }
  // The band of writing round the walls, and the pool.
  for (const q of [-1, 1])
    out.push(
      part(box(W + 0.0012, 0.0026, 0.0012), LIME, [0, 0.0187, (q * D) / 2]),
      part(box(0.0012, 0.0026, D + 0.0012), LIME, [(q * W) / 2, 0.0187, 0]),
    );
  out.push(
    part(box(0.05, 0.0034, 0.016), C.pale, [0, 0, 0]),
    part(box(0.047, 0.0038, 0.013), WATER, [0, 0, 0]),
  );
  out.push(...palm(-0.046, 0.004, 0.034, 0.4, 0.002), ...palm(0.048, -0.006, 0.032, 1.4, 0.002));
  // The gate, framed and carved, more than twice as high as the walls.
  out.push(...put(carved(0.038, 0.056, 0.014, BRICK_LIT, LIME), 0, 0, D / 2 + 0.005));
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 5 - j; i++)
      out.push(
        part(box(0.0024, 0.003, 0.0014), LIME, [
          (i - (4 - j) / 2) * 0.0031,
          0.0255 + j * 0.0036,
          D / 2 + 0.0145,
        ]),
      );
  out.push(...crest([-0.018, D / 2 + 0.011], [0.018, D / 2 + 0.011], 0.058, 0.0028, BRICK_LIT));
  for (const [x, z, h] of [
    [-0.105, 0.075, 0.05],
    [-0.082, 0.078, 0.04],
    [0.1, 0.076, 0.052],
    [0.115, -0.066, 0.046],
    [-0.118, -0.05, 0.044],
  ] as const)
    out.push(...palm(x, z, h, x * 60));
  return out;
}

/** Persepolis: what stands on the great terrace, slender columns, doorways and the bull gate. */
function persepolis(): Parts {
  const grey: RGB = named([190, 174, 150], S.stone);
  const lit: RGB = named([214, 198, 170], S.stone);
  const ground: RGB = [176, 148, 108];
  const H = 0.017;
  const out: Parts = [
    part(cyl(0.2, 0.205, 0.0016, 36), ground, [0, 0, 0], 0, [1, 1, 0.74]),
    part(box(0.3, H, 0.16), C.stone, [0, 0, -0.018]),
    part(box(0.05, H, 0.03), C.stone, [0.09, 0, 0.07]),
    part(box(0.304, 0.002, 0.164), grey, [0, H - 0.0012, -0.018]),
    part(box(0.052, 0.002, 0.032), grey, [0.09, H - 0.0012, 0.07]),
    part(box(0.29, 0.0009, 0.15), C.earth, [0, H + 0.0006, -0.018]),
  ];
  // Rows of great blocks along the front.
  for (let j = 0; j < 2; j++)
    out.push(part(box(0.3014, 0.0007, 0.1614), C.dark, [0, 0.0055 + j * 0.005, -0.018]));
  const y = H + 0.0012;
  const bull = (): Parts => [
    part(box(0.0042, 0.0032, 0.0032), lit, [0.0036, 0, 0]),
    part(box(0.0026, 0.0042, 0.0026), lit, [0.0066, 0.0012, 0]),
    part(box(0.0024, 0.002, 0.002), lit, [0.0086, 0.0024, 0]),
  ];
  const column = (x: number, z: number, h: number, head = false) => {
    out.push(
      part(cyl(0.0028, 0.0046, 0.0044, 10), lit, [x, y, z]),
      part(cyl(0.0021, 0.0026, h - 0.0044, 9), lit, [x, y + 0.0044, z]),
    );
    if (!head) return;
    out.push(
      part(cyl(0.0034, 0.002, 0.005, 9), grey, [x, y + h, z]),
      part(box(0.0036, 0.005, 0.0036), lit, [x, y + h + 0.004, z]),
    );
    out.push(...put(bull(), x, y + h + 0.008, z), ...put(bull(), x, y + h + 0.008, z, Math.PI));
  };
  // The audience hall: thirteen still upright, the rest bases and stumps.
  const up = new Set([1, 5, 8, 9, 12, 14, 17, 19, 22, 26, 28, 31, 35]);
  out.push(part(box(0.1, 0.0036, 0.082), grey, [0.012, y - 0.001, -0.036]));
  for (let i = 0; i < 36; i++) {
    const [x, z] = [-0.028 + (i % 6) * 0.016, -0.068 + Math.floor(i / 6) * 0.0128];
    if (up.has(i)) column(x, z, 0.062 + ((i * 7) % 3) * 0.005, i % 3 !== 1);
    else if (i % 4 === 2) column(x, z, 0.012 + (i % 5) * 0.004);
    else out.push(part(cyl(0.003, 0.0046, 0.0036, 9), lit, [x, y + 0.0024, z]));
  }
  out.push(...stairs(0.03, 0.015, 0.0036, 0.008, 3, lit, 0.012, y - 0.001));
  // The Gate of All Nations with its winged bulls, two columns within.
  const pier = (x: number, z: number, s: number) => {
    out.push(
      part(box(0.0072, 0.031, 0.017), grey, [x, y, z]),
      part(box(0.0092, 0.0028, 0.019), lit, [x, y + 0.031, z]),
    );
    const zz = z + s * 0.0092;
    out.push(
      part(box(0.0058, 0.012, 0.004), lit, [x, y + 0.004, zz]),
      part(box(0.0016, 0.005, 0.004), lit, [x - 0.0019, y, zz]),
      part(box(0.0016, 0.005, 0.004), lit, [x + 0.0019, y, zz]),
      part(box(0.0044, 0.0075, 0.0048), lit, [x, y + 0.0155, zz + s * 0.0006]),
      part(box(0.0036, 0.0024, 0.0036), grey, [x, y + 0.023, zz]),
    );
    for (const q of [-1, 1])
      out.push(
        part(box(0.0016, 0.013, 0.008), lit, [x + q * 0.004, y + 0.008, z], 0, [1, 1, 1], -s * 0.3),
      );
  };
  for (const x of [-0.098, -0.082]) {
    pier(x, 0.034, 1);
    pier(x, -0.002, -1);
  }
  column(-0.09, 0.009, 0.044, true);
  column(-0.09, 0.024, 0.036);
  // Doorways and windows of the smaller palaces, standing alone.
  const door = (x: number, z: number, w: number, h: number, rot = 0) =>
    out.push(
      ...put(
        [
          part(box(0.0034, h, 0.0055), C.dark, [-w / 2, 0, 0]),
          part(box(0.0034, h, 0.0055), C.dark, [w / 2, 0, 0]),
          part(box(w + 0.006, 0.0032, 0.007), grey, [0, h, 0]),
        ],
        x,
        y,
        z,
        rot,
      ),
    );
  out.push(part(box(0.052, 0.0032, 0.05), grey, [0.104, y - 0.001, 0.028]));
  for (const [x, z, h, r] of [
    [0.088, 0.008, 0.02, 0],
    [0.102, 0.008, 0.023, 0],
    [0.118, 0.008, 0.02, 0],
    [0.084, 0.026, 0.021, HALF],
    [0.124, 0.024, 0.022, HALF],
    [0.09, 0.046, 0.022, 0],
    [0.108, 0.046, 0.024, 0],
    [0.122, 0.044, 0.018, 0],
  ] as const)
    door(x, z, 0.0095, h, r);
  // The hall of a hundred columns: its doors and the rows of bases.
  for (let i = 0; i < 49; i++)
    out.push(
      part(cyl(0.0016, 0.0028, 0.0026, 7), lit, [
        0.08 + (i % 7) * 0.0092,
        y,
        -0.084 + Math.floor(i / 7) * 0.0092,
      ]),
    );
  for (const [x, z, r] of [
    [0.094, -0.092, 0],
    [0.122, -0.092, 0],
    [0.072, -0.07, HALF],
    [0.144, -0.05, HALF],
    [0.094, -0.018, 0],
    [0.122, -0.018, 0],
  ] as const)
    door(x, z, 0.009, 0.022, r);
  // The double stairway: two flights part and meet again at the top.
  const zf = 0.062;
  for (let i = 0; i < 10; i++) {
    const t = (i + 0.5) / 10;
    for (const s of [-1, 1]) {
      out.push(
        part(box(0.0048, H * 0.5 * t, 0.012), i % 2 ? lit : grey, [
          -0.09 + s * (0.004 + 0.046 * t),
          0,
          zf + 0.018,
        ]),
      );
      out.push(
        part(box(0.0048, H * (0.5 + 0.5 * t), 0.012), i % 2 ? grey : lit, [
          -0.09 + s * (0.05 - 0.046 * t),
          0,
          zf + 0.006,
        ]),
      );
    }
  }
  for (const s of [-1, 1])
    out.push(part(box(0.012, H * 0.5, 0.024), grey, [-0.09 + s * 0.056, 0, zf + 0.012]));
  // The bare mountain behind.
  out.push(
    ...crag(
      [
        [-0.07, -0.1],
        [-0.02, -0.108],
        [0.04, -0.104],
        [0.1, -0.108],
        [0.16, -0.1],
        [0.17, -0.128],
        [0.1, -0.15],
        [0.02, -0.152],
        [-0.05, -0.136],
      ],
      0.045,
      [
        [158, 134, 106],
        [146, 122, 98],
      ],
      0.5,
      1,
    ),
  );
  return out;
}

/** Petra: the Treasury cut into its rose cliff, at the end of the gorge. */
function petra(): Parts {
  const rock: RGB[] = [
    [196, 126, 100],
    [208, 142, 112],
    [184, 112, 90],
  ];
  const rose: RGB = [224, 150, 118];
  const lit: RGB = [244, 188, 152];
  const deep: RGB = [118, 58, 44];
  const out: Parts = [
    part(cyl(0.15, 0.155, 0.0018, 30), [206, 158, 118], [0, 0, 0.004], 0, [1, 1, 0.86]),
  ];
  // The cliff in two shoulders and a back, leaving the cut face between them.
  const zf = -0.012;
  out.push(
    ...crag(
      [
        [-0.13, -0.02],
        [-0.082, 0.012],
        [-0.04, 0.006],
        [-0.039, -0.03],
        [-0.045, -0.09],
        [-0.1, -0.096],
        [-0.138, -0.06],
      ],
      0.168,
      rock,
      0.1,
      1,
    ).map((g) => g.translate(-0.011, 0, 0)),
  );
  out.push(
    ...crag(
      [
        [0.039, -0.03],
        [0.04, 0.006],
        [0.076, 0.016],
        [0.128, -0.01],
        [0.14, -0.056],
        [0.1, -0.096],
        [0.045, -0.09],
      ],
      0.176,
      rock,
      0.1,
      4,
    ).map((g) => g.translate(0.011, 0, 0)),
  );
  out.push(part(box(0.112, 0.155, 0.05), rock[0]!, [0, 0, zf - 0.03]));
  out.push(
    ...crag(
      [
        [-0.06, zf - 0.004],
        [0.06, zf - 0.004],
        [0.062, -0.09],
        [-0.06, -0.09],
      ],
      0.034,
      rock,
      0.12,
      2,
    ).map((g) => g.translate(0, 0.152, 0)),
  );
  // The dressed face with its own shadowed depth, then drawn larger to tell from afar.
  const from = out.length;
  out.push(part(box(0.078, 0.127, 0.004), rose, [0, 0, zf - 0.004]));
  const col = (x: number, y: number, h: number, r: number, z = zf + 0.007) =>
    out.push(
      part(cyl(r * 1.35, r * 1.5, h * 0.05, 9), lit, [x, y, z]),
      part(cyl(r * 0.88, r, h * 0.82, 9), lit, [x, y + h * 0.05, z]),
      part(cyl(r * 1.6, r * 0.9, h * 0.13, 9), lit, [x, y + h * 0.87, z]),
    );
  const entab = (x: number, y: number, w: number, h: number, d: number) =>
    out.push(
      part(box(w, h * 0.7, d), rose, [x, y, zf + d / 2 - 0.002]),
      part(box(w + 0.003, h * 0.3, d + 0.003), lit, [x, y + h * 0.7, zf + d / 2 - 0.002]),
    );
  // Lower storey.
  const w = 0.07;
  out.push(...stairs(0.072, zf + 0.022, 0.003, 0.012, 2, lit, 0, 0.001));
  const y0 = 0.004;
  out.push(
    part(box(0.04, 0.044, 0.003), deep, [0, y0, zf - 0.001]),
    part(box(0.012, 0.032, 0.002), C.shade, [0, y0, zf + 0.0012]),
    part(box(0.0145, 0.034, 0.0014), lit, [0, y0, zf + 0.0006]),
  );
  for (const x of [-0.0315, -0.0195, -0.0072, 0.0072, 0.0195, 0.0315]) col(x, y0, 0.0445, 0.0027);
  const y1 = y0 + 0.0445;
  entab(0, y1, w + 0.002, 0.0072, 0.0125);
  out.push(
    part(gable(0.0125, 0.044, 0.0105), lit, [0, y1 + 0.0072, zf + 0.0045], HALF),
    part(gable(0.0128, 0.036, 0.0078), rose, [0, y1 + 0.0078, zf + 0.005], HALF),
  );
  const y2 = y1 + 0.018;
  out.push(
    part(box(w, 0.0108, 0.007), rose, [0, y1 + 0.0072, zf + 0.001]),
    part(box(w + 0.002, 0.0018, 0.0128), lit, [0, y2, zf + 0.004]),
  );
  // Upper storey: the halves of a broken gable and the round pavilion between them.
  const y3 = y2 + 0.0018;
  const h3 = 0.0285;
  for (const s of [-1, 1]) {
    const x = s * 0.0245;
    out.push(
      part(box(0.019, h3, 0.003), deep, [x, y3, zf - 0.001]),
      arch(0.0058, 0.017, C.shade, [x, y3 + 0.001, zf + 0.0004], 0, 0.002, true),
    );
    col(x - 0.0078, y3, h3, 0.0021);
    col(x + 0.0078, y3, h3, 0.0021);
    entab(x, y3 + h3, 0.0205, 0.0052, 0.011);
    const [xi, xo, yb] = [x - s * 0.0102, x + s * 0.0102, y3 + h3 + 0.0052];
    const [za, zb] = [zf - 0.002, zf + 0.0095];
    const f: [number, number, number][] = [
      [xi, yb, zb],
      [xo, yb, zb],
      [xi, yb + 0.0105, zb],
    ];
    const g: [number, number, number][] = [
      [xi, yb + 0.0105, za],
      [xo, yb, za],
      [xi, yb, za],
    ];
    const roof: [number, number, number][] = [
      [xi, yb + 0.0105, zb],
      [xo, yb, zb],
      [xo, yb, za],
      [xi, yb + 0.0105, zb],
      [xo, yb, za],
      [xi, yb + 0.0105, za],
    ];
    const inner: [number, number, number][] = [
      [xi, yb, zb],
      [xi, yb + 0.0105, zb],
      [xi, yb + 0.0105, za],
      [xi, yb, zb],
      [xi, yb + 0.0105, za],
      [xi, yb, za],
    ];
    const all = [...f, ...g, ...roof, ...inner];
    out.push(
      part(
        mesh(
          s > 0 ? all : all.flatMap((_, i) => (i % 3 ? [] : [all[i]!, all[i + 2]!, all[i + 1]!])),
        ),
        lit,
      ),
    );
  }
  out.push(part(box(0.0285, h3 + 0.012, 0.003), deep, [0, y3, zf - 0.001]));
  const zp = zf + 0.004;
  out.push(
    part(cyl(0.0062, 0.0062, h3, 14), rose, [0, y3, zp]),
    arch(0.0052, 0.019, deep, [0, y3 + 0.001, zp + 0.0062], 0, 0.0012, true),
  );
  for (const a of [-1.15, -0.42, 0.42, 1.15])
    col(Math.sin(a) * 0.0092, y3, h3, 0.0019, zp + Math.cos(a) * 0.0092);
  out.push(
    part(cyl(0.0118, 0.0112, 0.0044, 18), rose, [0, y3 + h3, zp]),
    part(cyl(0.0126, 0.0126, 0.0012, 18), lit, [0, y3 + h3 + 0.0044, zp]),
    part(
      lathe(
        [
          [0.0124, 0],
          [0.0086, 0.003],
          [0.005, 0.0062],
          [0.0026, 0.0098],
        ],
        18,
      ),
      lit,
      [0, y3 + h3 + 0.0056, zp],
    ),
    part(
      lathe(
        [
          [0.002, 0],
          [0.0036, 0.0008],
          [0.0014, 0.002],
          [0.0042, 0.0046],
          [0.0038, 0.0072],
          [0.0014, 0.0092],
          [0.0024, 0.0102],
          [0, 0.0112],
        ],
        12,
      ),
      lit,
      [0, y3 + h3 + 0.0152, zp],
    ),
  );
  put(out.slice(from), 0, 0, zf * -0.26, 0, 1.26);
  // The end of the gorge: two leaning walls before the open place.
  out.push(
    ...crag(
      [
        [-0.132, 0.05],
        [-0.092, 0.046],
        [-0.066, 0.058],
        [-0.062, 0.096],
        [-0.084, 0.118],
        [-0.12, 0.108],
      ],
      0.056,
      rock,
      0.24,
      3,
    ),
  );
  out.push(
    ...crag(
      [
        [0.074, 0.06],
        [0.1, 0.05],
        [0.132, 0.05],
        [0.128, 0.1],
        [0.096, 0.116],
        [0.076, 0.098],
      ],
      0.04,
      rock,
      0.26,
      5,
    ),
  );
  // A tomb front begun beside it, and a few desert shrubs.
  out.push(
    part(new THREE.IcosahedronGeometry(0.005, 0), C.leaf, [0.05, 0.004, 0.06]),
    part(new THREE.IcosahedronGeometry(0.004, 0), C.leaf, [-0.044, 0.003, 0.074]),
  );
  return out;
}

/** Ṣanʿāʾ: the low halls round their court, two unequal minarets, tower houses beside. */
function sanaaMosque(): Parts {
  const white: RGB = named([242, 234, 216], S.plaster);
  const dark: RGB = named([112, 106, 104], S.stone);
  const clay: RGB = named([176, 126, 88], S.brick);
  const [W, D, H] = [0.164, 0.128, 0.021];
  const [x0, x1, z0, z1] = [-0.044, 0.044, -0.026, 0.036];
  const out: Parts = [
    part(box(W + 0.014, 0.002, D + 0.014), C.court, [0, 0, 0]),
    ...wings(W + 0.0016, D + 0.0016, H * 0.42, x0, x1, z0, z1, dark),
    ...wings(W, D, H, x0, x1, z0, z1, clay),
  ];
  // A white band where the dark stone gives way to brick.
  for (const q of [-1, 1])
    out.push(
      part(box(W + 0.003, 0.0014, 0.0014), white, [0, H * 0.42, q * (D / 2 + 0.0008)]),
      part(box(0.0014, 0.0014, D + 0.003), white, [q * (W / 2 + 0.0008), H * 0.42, 0]),
    );
  // Roof ridges over the aisles.
  for (let i = 0; i < 4; i++)
    out.push(part(box(W - 0.008, 0.0016, 0.0026), C.mud, [0, H, -0.057 + i * 0.0082]));
  out.push(...courtArches(x0, x1, z0, z1, 0.002, 1, 0.0185, 9, 6, DEEP));
  for (const [A, B, n] of [
    [[-W / 2, D / 2], [W / 2, D / 2], 13],
    [[W / 2, D / 2], [W / 2, -D / 2], 10],
    [[W / 2, -D / 2], [-W / 2, -D / 2], 13],
    [[-W / 2, -D / 2], [-W / 2, D / 2], 10],
  ] as [Spot, Spot, number][]) {
    out.push(...crest(A, B, H, 0.003, white, 0.0016));
    out.push(...arches(n, A, B, H * 0.6, 0.0034, 0.0058, C.shade, 0.0016, true));
  }
  // The south gate.
  out.push(
    part(box(0.018, H + 0.006, 0.005), clay, [0.014, 0, D / 2 + 0.0015]),
    arch(0.011, 0.018, white, [0.014, 0, D / 2 + 0.0042], 0, 0.0012, true),
    arch(0.0084, 0.0155, C.shade, [0.014, 0, D / 2 + 0.0046], 0, 0.0014, true),
    ...crest([0.006, D / 2 + 0.002], [0.022, D / 2 + 0.002], H + 0.006, 0.0026, white),
  );
  // A low basin in the court.
  out.push(
    part(cyl(0.0088, 0.009, 0.0042, 8), C.pale, [0, 0, 0.006]),
    part(cyl(0.0074, 0.0074, 0.0046, 8), WATER, [0, 0, 0.006]),
  );
  const minaret = (x: number, z: number, h: number) => {
    out.push(
      part(box(0.0145, h * 0.36, 0.0145), clay, [x, 0, z]),
      part(box(0.016, 0.0018, 0.016), white, [x, h * 0.36, z]),
    );
    const y1 = h * 0.36 + 0.0018;
    out.push(part(cyl(0.0052, 0.006, h * 0.36, 14), clay, [x, y1, z]));
    for (let i = 0; i < 4; i++)
      out.push(
        part(cyl(0.0061 - i * 0.0002, 0.0061 - i * 0.0002, 0.0014, 14), white, [
          x,
          y1 + h * (0.04 + i * 0.085),
          z,
        ]),
      );
    out.push(
      part(cyl(0.0086, 0.0056, 0.0034, 14), white, [x, y1 + h * 0.36, z]),
      part(cyl(0.0046, 0.0046, h * 0.14, 12), clay, [x, y1 + h * 0.36 + 0.0034, z]),
      part(cyl(0.0054, 0.005, 0.0016, 12), white, [x, y1 + h * 0.5 + 0.0034, z]),
      part(dome(0.005, 12), white, [x, y1 + h * 0.5 + 0.005, z], 0, [1, 1.25, 1]),
      part(cyl(0.0004, 0.0004, 0.006, 4), C.gold, [x, y1 + h * 0.5 + 0.011, z]),
    );
    for (let i = 0; i < 4; i++)
      out.push(
        arch(
          0.0028,
          h * 0.09,
          C.shade,
          [x + Math.sin(i * HALF) * 0.0045, y1 + h * 0.36 + 0.005, z + Math.cos(i * HALF) * 0.0045],
          i * HALF,
          0.001,
          true,
        ),
      );
  };
  minaret(0.058, -0.018, 0.088);
  minaret(-0.058, 0.044, 0.076);
  // Tower houses: storeys told by white bands, windows framed in white.
  const house = (x: number, z: number, w: number, d: number, h: number) => {
    out.push(
      part(box(w, h, d), named([164, 112, 76], S.brick), [x, 0, z]),
      part(box(w * 1.03, 0.001, d * 1.03), white, [x, h, z]),
    );
    const n = Math.round(h / 0.0095);
    for (let j = 1; j < n; j++) {
      const y = (h * j) / n;
      out.push(part(box(w * 1.02, 0.0009, d * 1.02), white, [x, y, z]));
      for (let q = 0; q < 4; q++) {
        const r = q * HALF;
        const [hw, off] = q % 2 ? [d, w] : [w, d];
        for (const s of [-0.25, 0.25])
          out.push(
            part(
              box(hw * 0.2, (h / n) * 0.55, 0.0008),
              C.shade,
              [
                x + Math.sin(r) * (off / 2 + 0.0002) + Math.cos(r) * s * hw,
                y + 0.0022,
                z + Math.cos(r) * (off / 2 + 0.0002) - Math.sin(r) * s * hw,
              ],
              r,
            ),
          );
      }
    }
    out.push(
      ...crest([x - w / 2, z + d / 2], [x + w / 2, z + d / 2], h, 0.002, white, 0.001),
      ...crest([x + w / 2, z + d / 2], [x + w / 2, z - d / 2], h, 0.002, white, 0.001),
    );
  };
  house(-0.102, -0.05, 0.018, 0.018, 0.056);
  house(-0.103, -0.016, 0.016, 0.017, 0.043);
  house(0.103, 0.046, 0.017, 0.018, 0.046);
  house(0.102, -0.056, 0.018, 0.017, 0.059);
  return out;
}

/** Marv: Sultan Sanjar's tomb, a plain cube, an open gallery, a glazed dome. */
function sanjarMausoleum(): Parts {
  const [w, h] = [0.072, 0.054];
  const out: Parts = [
    part(box(0.128, 0.002, 0.128), C.court, [0, 0, 0]),
    part(box(w + 0.01, 0.005, w + 0.01), C.sand, [0, 0, 0]),
  ];
  const y = 0.005;
  out.push(
    part(box(w, h, w), BRICK, [0, y, 0]),
    part(box(w + 0.003, 0.0026, w + 0.003), BRICK_LIT, [0, y + h, 0]),
  );
  const yg = y + h + 0.0026;
  const gh = 0.016;
  // Behind the open gallery the hall draws in to an eight-sided base.
  out.push(
    part(box(w - 0.016, gh, w - 0.016), C.brick, [0, yg, 0]),
    part(box(w + 0.0024, 0.003, w + 0.0024), BRICK_LIT, [0, yg + gh, 0]),
    part(box(w - 0.004, 0.0008, w - 0.004), C.sand, [0, yg + gh + 0.003, 0]),
  );
  for (let q = 0; q < 4; q++) {
    const p: Parts = [];
    const n = 7;
    for (let i = 0; i <= n; i++) {
      const x = (i / n - 0.5) * (w - 0.004);
      p.push(part(box(0.0024, gh, 0.0028), BRICK_LIT, [x, yg, w / 2 - 0.002]));
    }
    // The heads of the arches: little gables of brick between the piers.
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (w - 0.004);
      const s = (w - 0.004) / n / 2;
      const [yt, yb, zz] = [yg + gh, yg + gh * 0.58, w / 2 - 0.0006];
      p.push(
        part(
          mesh([
            [x - s, yb, zz],
            [x, yt - 0.0014, zz],
            [x - s, yt, zz],
            [x - s, yt, zz],
            [x, yt - 0.0014, zz],
            [x + s, yt, zz],
            [x, yt - 0.0014, zz],
            [x + s, yb, zz],
            [x + s, yt, zz],
          ]),
          BRICK_LIT,
        ),
      );
    }
    p.push(
      arch(0.027, 0.041, BRICK_LIT, [0, y, w / 2 + 0.0002], 0, 0.0012),
      arch(0.022, 0.037, named([176, 132, 88], S.brick), [0, y, w / 2 + 0.0004], 0, 0.0016),
      arch(0.0125, 0.026, C.shade, [0, y, w / 2 + 0.0006], 0, 0.002),
      part(box(w * 0.98, 0.002, 0.0012), BRICK_LIT, [0, y + 0.046, w / 2 + 0.0002]),
    );
    out.push(...put(p, 0, 0, 0, q * HALF));
  }
  const yd = yg + gh + 0.0038;
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const [x, z] = [sx * (w / 2 - 0.007), sz * (w / 2 - 0.007)];
      out.push(
        part(cyl(0.005, 0.0052, 0.007, 10), BRICK_LIT, [x, yd, z]),
        part(POINTED(1.25, 12), GLAZE, [x, yd + 0.007, z], 0, [0.0054, 0.0054, 0.0054]),
      );
    }
  out.push(
    part(cyl(0.0275, 0.0285, 0.007, 8), BRICK, [0, yd, 0], Math.PI / 8),
    part(cyl(0.0258, 0.0258, 0.0115, 28), BRICK_LIT, [0, yd + 0.007, 0]),
    part(cyl(0.0264, 0.0264, 0.003, 28), GLAZE, [0, yd + 0.0155, 0]),
  );
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    out.push(
      arch(0.0044, 0.0072, C.shade, [Math.sin(a) * 0.0258, yd + 0.0075, Math.cos(a) * 0.0258], a),
    );
  }
  const yt = yd + 0.0185;
  out.push(
    part(POINTED(1.5, 30), GLAZE, [0, yt, 0], 0, [0.0262, 0.0262, 0.0262]),
    part(cyl(0.0005, 0.0008, 0.011, 5), C.gold, [0, yt + 0.0385, 0]),
    part(new THREE.IcosahedronGeometry(0.0016, 0), C.gold, [0, yt + 0.0425, 0]),
  );
  // Its walled garden.
  const e = 0.062;
  out.push(
    ...rampart([-e, -e], [e, -e], 0, 0.007, 0.003, C.mud, 0.002),
    ...rampart([-e, -e], [-e, e], 0, 0.007, 0.003, C.mud, 0.002),
    ...rampart([e, -e], [e, e], 0, 0.007, 0.003, C.mud, 0.002),
  );
  for (const s of [-1, 1])
    out.push(
      ...rampart([s * 0.012, e], [s * e, e], 0, 0.007, 0.003, C.mud, 0.002),
      ...treeOf(s * 0.052, 0.05, 0.02),
      ...treeOf(s * 0.052, -0.05, 0.022, 'cypress'),
    );
  return out;
}

/** Soltaniyeh: the great octagon, its turquoise dome ringed by eight slender minarets. */
function soltaniyeh(): Parts {
  const [r, h] = [0.05, 0.068];
  const ap = r * Math.cos(Math.PI / 8);
  const side = 2 * r * Math.sin(Math.PI / 8);
  const out: Parts = [
    part(cyl(0.092, 0.094, 0.002, 8), C.court, [0, 0, 0], Math.PI / 8),
    part(cyl(r * 1.08, r * 1.1, 0.0044, 8), C.sand, [0, 0, 0], Math.PI / 8),
    part(cyl(r, r, h, 8), BRICK, [0, 0.0044, 0], Math.PI / 8),
  ];
  const y = 0.0044;
  // The burial chapel on the far side.
  out.push(
    part(box(0.052, 0.036, 0.034), BRICK, [0, 0, -0.058]),
    part(box(0.054, 0.0018, 0.036), BRICK_LIT, [0, 0.036, -0.058]),
  );
  for (let q = 0; q < 8; q++) {
    const p: Parts = [
      arch(side * 0.7, 0.037, BRICK_LIT, [0, y, ap], 0, 0.0012),
      arch(side * 0.62, 0.0345, named([176, 130, 88], S.brick), [0, y, ap], 0, 0.002),
      arch(side * 0.62, 0.0345, GLAZE, [0, y, ap], 0, 0.0016),
      arch(side * 0.28, 0.014, C.shade, [0, y, ap], 0, 0.0028),
      arch(side * 0.18, 0.008, C.shade, [0, y + 0.0185, ap], 0, 0.0028),
      part(box(side * 0.99, 0.0024, 0.0014), GLAZE, [0, y + 0.0405, ap]),
      // The gallery: one broad arch between two narrow.
      arch(side * 0.34, 0.0165, C.shade, [0, y + 0.0465, ap], 0, 0.0014),
      arch(side * 0.2, 0.0135, C.shade, [-side * 0.33, y + 0.0465, ap], 0, 0.0014),
      arch(side * 0.2, 0.0135, C.shade, [side * 0.33, y + 0.0465, ap], 0, 0.0014),
      part(box(side * 0.99, 0.0014, 0.0026), BRICK_LIT, [0, y + 0.0452, ap]),
    ];
    out.push(...put(p, 0, 0, 0, (q * Math.PI) / 4));
  }
  const t = y + h;
  out.push(
    part(cyl(r * 1.07, r, 0.0036, 8), BRICK_LIT, [0, t, 0], Math.PI / 8),
    part(cyl(r * 1.075, r * 1.075, 0.0028, 8), GLAZE, [0, t + 0.0036, 0], Math.PI / 8),
    part(cyl(r * 1.04, r * 1.04, 0.0008, 8), C.sand, [0, t + 0.0064, 0], Math.PI / 8),
  );
  const yr = t + 0.0066;
  out.push(
    part(cyl(0.0355, 0.0358, 0.0085, 32), BRICK_LIT, [0, yr, 0]),
    part(cyl(0.0362, 0.0362, 0.0032, 32), [30, 104, 138], [0, yr + 0.005, 0]),
  );
  out.push(
    part(POINTED(1.34, 34), GLAZE, [0, yr + 0.0085, 0], 0, [0.0362, 0.0362, 0.0362]),
    part(cyl(0.0006, 0.0009, 0.012, 5), C.gold, [0, yr + 0.0565, 0]),
    part(new THREE.IcosahedronGeometry(0.0018, 0), C.gold, [0, yr + 0.061, 0]),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    const [x, z] = [Math.sin(a) * r * 0.955, Math.cos(a) * r * 0.955];
    out.push(part(cyl(0.0034, 0.004, 0.021, 10), BRICK_LIT, [x, yr, z]));
    for (const k of [0.004, 0.0105, 0.017])
      out.push(part(cyl(0.0041, 0.0041, 0.0018, 10), GLAZE, [x, yr + k, z]));
    out.push(
      part(cyl(0.0054, 0.0038, 0.0026, 10), C.cream, [x, yr + 0.021, z]),
      part(cyl(0.0026, 0.0026, 0.0065, 8), BRICK_LIT, [x, yr + 0.0236, z]),
      part(POINTED(1.5, 10), GLAZE, [x, yr + 0.0301, z], 0, [0.0031, 0.0031, 0.0031]),
    );
  }
  for (const [x, z, s] of [
    [0.07, 0.044, 0.022],
    [-0.072, 0.04, 0.02],
    [0.074, -0.04, 0.024],
    [-0.07, -0.046, 0.022],
  ] as const)
    out.push(...treeOf(x, z, s, x > 0 ? 'round' : 'cypress'));
  return out;
}

/** Sultan Han: the marble gate, the court with its raised mosque, the long winter hall. */
function sultanHan(): Parts {
  const lit = ASHLAR_LIT;
  const roof: RGB = named([200, 178, 134], S.plaster);
  const [W, zb, zf, H] = [0.098, 0.004, 0.092, 0.022];
  const out: Parts = [
    part(box(0.13, 0.0016, 0.214), C.earth, [0, 0, 0.002]),
    part(box(W, 0.0022, zf - zb), C.court, [0, 0, (zf + zb) / 2]),
  ];
  // The winter hall: a flat roof stepped up along its middle, the lantern with its pointed cap.
  const [hw, hz, hd, hh] = [0.082, -0.049, 0.104, 0.027];
  out.push(
    part(box(hw, hh, hd), ASHLAR, [0, 0, hz]),
    part(box(hw - 0.004, 0.0008, hd - 0.004), roof, [0, hh, hz]),
    part(box(0.02, 0.0075, hd - 0.002), ASHLAR, [0, hh, hz]),
    part(box(0.018, 0.0008, hd - 0.004), roof, [0, hh + 0.0075, hz]),
  );
  for (let i = 0; i < 8; i++)
    out.push(
      part(box(hw - 0.002, 0.0012, 0.0022), C.pale, [
        0,
        hh + 0.0002,
        hz - hd / 2 + (i + 0.5) * (hd / 8),
      ]),
    );
  const yl = hh + 0.0075;
  out.push(
    part(box(0.024, 0.002, 0.024), lit, [0, yl, hz]),
    part(cyl(0.0108, 0.0112, 0.012, 8), ASHLAR, [0, yl + 0.002, hz], Math.PI / 8),
    part(cyl(0.0122, 0.0118, 0.0014, 8), lit, [0, yl + 0.014, hz], Math.PI / 8),
    part(cone(0.012, 0.018, 8), roof, [0, yl + 0.0154, hz], Math.PI / 8),
  );
  for (let i = 0; i < 4; i++)
    out.push(
      arch(
        0.0036,
        0.007,
        C.shade,
        [Math.sin(i * HALF) * 0.0104, yl + 0.004, hz + Math.cos(i * HALF) * 0.0104],
        i * HALF,
        0.0012,
      ),
    );
  // Buttress towers along the blank walls.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      out.push(
        part(box(0.0066, hh + 0.001, 0.0082), ASHLAR, [
          s * (hw / 2 + 0.0024),
          0,
          hz - 0.037 + i * 0.026,
        ]),
        part(box(0.0072, 0.0014, 0.0088), lit, [
          s * (hw / 2 + 0.0024),
          hh + 0.001,
          hz - 0.037 + i * 0.026,
        ]),
      );
    for (const z of [0.022, 0.046, 0.07])
      out.push(
        part(cyl(0.0056, 0.006, H + 0.002, 8), ASHLAR, [s * (W / 2 + 0.0012), 0, z], Math.PI / 8),
      );
    for (const z of [zf])
      out.push(
        part(cyl(0.0082, 0.0088, H + 0.005, 14), ASHLAR, [s * (W / 2 - 0.001), 0, z]),
        part(cyl(0.0086, 0.0086, 0.0014, 14), lit, [s * (W / 2 - 0.001), H + 0.005, z]),
      );
    out.push(part(cyl(0.0074, 0.0078, hh + 0.003, 8), ASHLAR, [s * hw * 0.5, 0, hz - hd / 2]));
    out.push(
      part(cyl(0.006, 0.0064, H + 0.003, 8), ASHLAR, [s * 0.031, 0, zf + 0.002], Math.PI / 8),
    );
  }
  // The court's walls: open arcade to the right, chambers to the left.
  const cz = (zb + zf) / 2;
  const cd = zf - zb;
  out.push(
    part(box(0.019, H, cd), ASHLAR, [W / 2 - 0.0095, 0, cz]),
    part(box(0.0175, 0.0008, cd), roof, [W / 2 - 0.0095, H, cz]),
    part(box(0.013, H, cd), ASHLAR, [-W / 2 + 0.0065, 0, cz]),
    part(box(0.0115, 0.0008, cd), roof, [-W / 2 + 0.0065, H, cz]),
    part(box(W, H, 0.006), ASHLAR, [0, 0, zf - 0.001]),
    part(box(W, 0.0014, 0.007), lit, [0, H, zf - 0.001]),
  );
  out.push(
    ...arches(
      8,
      [W / 2 - 0.0192, zb + 0.004],
      [W / 2 - 0.0192, zf - 0.006],
      0.002,
      0.0074,
      0.0165,
      DEEP,
    ),
    ...arches(
      6,
      [-W / 2 + 0.0132, zf - 0.006],
      [-W / 2 + 0.0132, zb + 0.004],
      0.002,
      0.0052,
      0.011,
      DEEP,
    ),
  );
  // The gate of the hall within, then the great marble gate.
  out.push(...put(carved(0.026, 0.037, 0.006, lit, ASHLAR), 0, 0, zb + 0.002));
  out.push(...put(carved(0.034, 0.05, 0.012, lit, ASHLAR), 0, 0, zf + 0.005));
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 5 - j; i++)
      out.push(
        part(box(0.0021, 0.0028, 0.0014), lit, [
          (i - (4 - j) / 2) * 0.0028,
          0.0225 + j * 0.0034,
          zf + 0.0128,
        ]),
      );
  // The little mosque on its four arches.
  const [kz, kw] = [0.05, 0.021];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      out.push(
        part(box(0.0058, 0.0115, 0.0058), lit, [
          sx * (kw / 2 - 0.0029),
          0.002,
          kz + sz * (kw / 2 - 0.0029),
        ]),
      );
  out.push(
    part(box(kw, 0.0034, kw), lit, [0, 0.0115, kz]),
    part(box(kw + 0.0015, 0.0012, kw + 0.0015), ASHLAR, [0, 0.0149, kz]),
    part(box(kw - 0.001, 0.016, kw - 0.001), lit, [0, 0.0161, kz]),
    part(box(kw + 0.001, 0.0016, kw + 0.001), ASHLAR, [0, 0.0321, kz]),
    part(hip(kw * 0.9, kw * 0.9, 0.0045), roof, [0, 0.0337, kz]),
  );
  for (let i = 0; i < 4; i++) {
    const [s, c] = [Math.sin(i * HALF), Math.cos(i * HALF)];
    out.push(
      arch(
        0.0092,
        0.0105,
        C.shade,
        [s * (kw / 2 + 0.0001), 0.002, kz + c * (kw / 2 + 0.0001)],
        i * HALF,
        0.0008,
      ),
      arch(
        0.0054,
        0.0105,
        C.shade,
        [s * kw * 0.482, 0.0175, kz + c * kw * 0.482],
        i * HALF,
        0.0012,
      ),
    );
  }
  // Loads and resting places for the caravans, a trough by the road.
  for (const [x, z] of [
    [-0.052, 0.112],
    [-0.04, 0.115],
    [0.056, 0.112],
  ] as const)
    out.push(
      part(box(0.0055, 0.0042, 0.004), C.lacquer, [x, 0.0016, z], x * 30),
      part(box(0.004, 0.0035, 0.0045), C.sand, [x + 0.006, 0.0016, z + 0.003], 0.6),
    );
  out.push(
    part(box(0.014, 0.003, 0.0044), C.pale, [0.034, 0.0016, 0.106]),
    part(box(0.0125, 0.0033, 0.003), WATER, [0.034, 0.0016, 0.106]),
  );
  return out;
}

/** Damascus: the Umayyad Mosque, its marble court, triple roofs, gold front and dome. */
function umayyadMosque(): Parts {
  const lead: RGB = named([142, 154, 162], S.slate);
  const mosaic: RGB = [206, 164, 60];
  const green: RGB = [64, 128, 88];
  const [W, D] = [0.218, 0.146];
  const H = 0.03;
  const out: Parts = [
    part(box(W + 0.01, 0.002, D + 0.01), C.court, [0, 0, 0]),
    part(box(W - 0.02, 0.0028, 0.084), MARBLE, [0, 0, 0.026]),
  ];
  // The prayer hall under three long roofs side by side.
  const [zc, hd] = [-0.045, 0.056];
  const front = zc + hd / 2;
  out.push(part(box(W, H, hd), ASHLAR, [0, 0, zc]));
  for (let i = 0; i < 3; i++)
    out.push(part(gable(W + 0.002, hd / 3, 0.0078), lead, [0, H, zc + (i - 1) * (hd / 3)]));
  out.push(part(box(W, 0.0016, 0.0016), ASHLAR_LIT, [0, H - 0.001, front]));
  for (const s of [-1, 1]) {
    const [A, B]: Spot[] =
      s < 0
        ? [
            [-0.106, front + 0.0003],
            [-0.02, front + 0.0003],
          ]
        : [
            [0.02, front + 0.0003],
            [0.106, front + 0.0003],
          ];
    out.push(
      ...arches(7, A!, B!, 0.0026, 0.0088, 0.017, C.shade, 0.0014, true),
      ...arches(14, A!, B!, 0.0212, 0.0032, 0.0058, DEEP, 0.0014, true),
    );
    out.push(part(box(0.086, 0.0011, 0.0016), mosaic, [s * 0.063, 0.0196, front]));
    // Little trees of green on gold between the arches.
    for (let i = 0; i < 6; i++)
      out.push(
        part(new THREE.OctahedronGeometry(0.0015, 0), green, [
          s * (0.0323 + i * 0.0123),
          0.0166,
          front + 0.0004,
        ]),
      );
  }
  // The transept across them, its gabled front bright with mosaic, and the dome.
  const [tw, th] = [0.036, 0.047];
  const zt = front + 0.004;
  out.push(
    part(box(tw, th, hd + 0.006), ASHLAR, [0, 0, zc + 0.002]),
    part(gable(hd + 0.0085, tw + 0.004, 0.0125), lead, [0, th, zc + 0.002], HALF),
  );
  const tri = (w: number, h: number, y: number, z: number, c: RGB) =>
    out.push(
      part(
        mesh([
          [-w / 2, y, z],
          [w / 2, y, z],
          [0, y + h, z],
        ]),
        c,
      ),
    );
  const zg = zc + 0.002 + (hd + 0.0085) / 2;
  tri(tw + 0.001, 0.0112, th + 0.0003, zg + 0.0002, ASHLAR_LIT);
  tri(tw * 0.8, 0.0086, th + 0.0008, zg + 0.0004, mosaic);
  out.push(
    part(box(tw * 0.94, 0.0225, 0.0014), mosaic, [0, 0.0225, zt + 0.001]),
    arch(tw * 0.74, 0.0208, green, [0, 0.023, zt + 0.001], 0, 0.0022, true),
    arch(tw * 0.66, 0.0194, ASHLAR_LIT, [0, 0.023, zt + 0.001], 0, 0.0028, true),
    arch(0.0066, 0.0155, C.shade, [0, 0.0235, zt + 0.001], 0, 0.0036, true),
    arch(0.0052, 0.0118, C.shade, [-0.0082, 0.0235, zt + 0.001], 0, 0.0036, true),
    arch(0.0052, 0.0118, C.shade, [0.0082, 0.0235, zt + 0.001], 0, 0.0036, true),
    ...arches(
      3,
      [-tw / 2, zt + 0.0012],
      [tw / 2, zt + 0.0012],
      0.0026,
      0.0088,
      0.0178,
      C.shade,
      0.0016,
      true,
    ),
  );
  for (const x of [-1, 1])
    for (const y of [0.028, 0.0385])
      out.push(part(new THREE.OctahedronGeometry(0.0018, 0), green, [x * 0.0148, y, zt + 0.0018]));
  const zd = zc;
  out.push(
    part(box(0.034, 0.009, 0.034), ASHLAR, [0, th + 0.004, zd]),
    part(cyl(0.0172, 0.0176, 0.0125, 8), ASHLAR_LIT, [0, th + 0.013, zd], Math.PI / 8),
    part(cyl(0.0184, 0.0184, 0.0014, 8), ASHLAR, [0, th + 0.0255, zd], Math.PI / 8),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    for (const s of [-0.0034, 0.0034])
      out.push(
        arch(
          0.0038,
          0.0085,
          C.shade,
          [
            Math.sin(a) * 0.0163 + Math.cos(a) * s,
            th + 0.015,
            zd + Math.cos(a) * 0.0163 - Math.sin(a) * s,
          ],
          a,
          0.0012,
          true,
        ),
      );
  }
  out.push(
    part(POINTED(1.08, 26), lead, [0, th + 0.0269, zd], 0, [0.0172, 0.0172, 0.0172]),
    part(cyl(0.0004, 0.0007, 0.0085, 5), C.gold, [0, th + 0.0455, zd]),
  );
  // The court's arcades on three sides.
  const [ah, ad] = [0.0205, 0.0105];
  const z1 = D / 2;
  out.push(
    part(box(W, ah, ad), ASHLAR, [0, 0, z1 - ad / 2]),
    part(box(W, 0.001, ad + 0.001), C.pale, [0, ah, z1 - ad / 2]),
  );
  const [xi, zi] = [W / 2 - ad, z1 - ad];
  for (const s of [-1, 1])
    out.push(
      part(box(ad, ah, z1 - front), ASHLAR, [s * (W / 2 - ad / 2), 0, (z1 + front) / 2]),
      part(box(ad + 0.001, 0.001, z1 - front), C.pale, [
        s * (W / 2 - ad / 2),
        ah,
        (z1 + front) / 2,
      ]),
    );
  out.push(
    ...arches(15, [xi, zi - 0.0002], [-xi, zi - 0.0002], 0.0026, 0.0088, 0.015, DEEP, 0.0012, true),
  );
  out.push(
    ...arches(
      7,
      [-xi + 0.0002, zi],
      [-xi + 0.0002, front],
      0.0026,
      0.0078,
      0.015,
      DEEP,
      0.0012,
      true,
    ),
    ...arches(
      7,
      [xi - 0.0002, front],
      [xi - 0.0002, zi],
      0.0026,
      0.0078,
      0.015,
      DEEP,
      0.0012,
      true,
    ),
  );
  out.push(
    part(box(0.02, ah + 0.005, 0.004), ASHLAR_LIT, [0.036, 0, z1 + 0.0008]),
    arch(0.0105, 0.018, C.shade, [0.036, 0, z1 + 0.003], 0, 0.0012, true),
  );
  // The treasury: a gold eight-sided room on columns; the fountain; two lamp columns.
  const [tx, tz] = [-0.062, 0.028];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    out.push(
      part(cyl(0.0011, 0.0012, 0.0125, 7), C.red, [
        tx + Math.sin(a) * 0.0078,
        0.0028,
        tz + Math.cos(a) * 0.0078,
      ]),
    );
  }
  out.push(
    part(cyl(0.0098, 0.0098, 0.0104, 8), mosaic, [tx, 0.0153, tz], Math.PI / 8),
    part(cyl(0.0104, 0.0104, 0.0014, 8), ASHLAR_LIT, [tx, 0.0148, tz], Math.PI / 8),
    part(dome(0.0102, 16), lead, [tx, 0.0257, tz], 0, [1, 0.72, 1]),
  );
  for (let i = 0; i < 8; i++)
    out.push(
      part(
        new THREE.OctahedronGeometry(0.0021, 0),
        green,
        [tx + Math.sin((i / 8) * TAU) * 0.0092, 0.0204, tz + Math.cos((i / 8) * TAU) * 0.0092],
        0,
        [1, 1.3, 1],
      ),
    );
  const [fx, fz] = [0.02, 0.03];
  out.push(
    part(cyl(0.0098, 0.01, 0.0044, 8), C.pale, [fx, 0, fz]),
    part(cyl(0.0084, 0.0084, 0.0048, 8), WATER, [fx, 0, fz]),
  );
  for (let i = 0; i < 4; i++)
    out.push(
      part(cyl(0.0008, 0.0009, 0.0095, 6), ASHLAR_LIT, [
        fx + Math.sin(i * HALF + 0.785) * 0.0078,
        0.0044,
        fz + Math.cos(i * HALF + 0.785) * 0.0078,
      ]),
    );
  out.push(
    part(hip(0.0165, 0.0165, 0.0028), lead, [fx, 0.0139, fz]),
    part(dome(0.0046, 12), lead, [fx, 0.0156, fz]),
  );
  // Square towers: two at the corners of the hall, one over the north arcade.
  const minaret = (x: number, z: number, h: number, w: number) => {
    out.push(
      part(box(w, h * 0.66, w), ASHLAR, [x, 0, z]),
      part(box(w * 1.22, 0.0024, w * 1.22), ASHLAR_LIT, [x, h * 0.66, z]),
    );
    for (let q = 0; q < 4; q++)
      out.push(
        ...put(
          arches(
            2,
            [-w * 0.4, w / 2 + 0.0002],
            [w * 0.4, w / 2 + 0.0002],
            h * 0.5,
            w * 0.2,
            h * 0.09,
            C.shade,
            0.0012,
            true,
          ),
          x,
          0,
          z,
          q * HALF,
        ),
      );
    out.push(
      ...crest(
        [x - w * 0.58, z + w * 0.58],
        [x + w * 0.58, z + w * 0.58],
        h * 0.66 + 0.0024,
        0.002,
        ASHLAR_LIT,
      ),
      ...crest(
        [x + w * 0.58, z + w * 0.58],
        [x + w * 0.58, z - w * 0.58],
        h * 0.66 + 0.0024,
        0.002,
        ASHLAR_LIT,
      ),
    );
    out.push(
      part(box(w * 0.68, h * 0.22, w * 0.68), ASHLAR, [x, h * 0.66 + 0.0024, z]),
      part(box(w * 0.8, 0.0016, w * 0.8), ASHLAR_LIT, [x, h * 0.88 + 0.0024, z]),
      part(POINTED(1.4, 14), lead, [x, h * 0.88 + 0.004, z], 0, [w * 0.32, w * 0.32, w * 0.32]),
    );
    for (let q = 0; q < 4; q++)
      out.push(
        arch(
          w * 0.28,
          h * 0.15,
          C.shade,
          [x + Math.sin(q * HALF) * w * 0.342, h * 0.68, z + Math.cos(q * HALF) * w * 0.342],
          q * HALF,
          0.001,
          true,
        ),
      );
  };
  minaret(-W / 2 + 0.008, zc - 0.018, 0.092, 0.0165);
  minaret(W / 2 - 0.008, zc - 0.018, 0.086, 0.0165);
  minaret(-0.006, z1 - 0.004, 0.08, 0.0145);
  return out;
}

export const MIDDLE_EAST_MODELS: Readonly<Record<string, MonumentModel>> = {
  aleppo_citadel: {
    at: 'centre',
    r: 0.188,
    base: { round: C.court, k: 0.76 },
    works: { w: 0.112, d: 0.098, h: 0.1, ground: 0.05 },
    build: aleppoCitadel,
  },
  ani_walls: {
    at: 'outside',
    r: 0.19,
    works: { w: 0.19, d: 0.062, h: 0.072, ground: 0.0024 },
    build: aniWalls,
  },
  divrigi_mosque_hospital: {
    at: 'outside',
    r: 0.12,
    works: { w: 0.052, d: 0.097, h: 0.098, ground: 0.0066 },
    build: divrigi,
  },
  gelati_monastery: {
    at: 'outside',
    r: 0.15,
    base: { round: C.grass, k: 0.84 },
    works: { w: 0.052, d: 0.042, h: 0.122, ground: 0.0184, x: 0.008, z: -0.004 },
    build: gelati,
  },
  isfahan_friday_mosque: {
    at: 'centre',
    r: 0.122,
    works: { w: 0.09, d: 0.108, h: 0.074, ground: 0.002 },
    build: isfahanMosque,
    replaces: [0],
  },
  krak_des_chevaliers: {
    at: 'outside',
    r: 0.17,
    base: { round: C.grass, k: 0.8 },
    works: { w: 0.128, d: 0.09, h: 0.108, ground: 0.021 },
    build: krak,
  },
  mustansiriya: {
    at: 'inside',
    r: 0.122,
    works: { w: 0.108, d: 0.066, h: 0.06, ground: 0.002 },
    build: mustansiriya,
  },
  persepolis: {
    at: 'outside',
    r: 0.19,
    base: { round: [176, 148, 108], k: 0.76 },
    works: { w: 0.15, d: 0.084, h: 0.1, ground: 0.0182, z: -0.018 },
    build: persepolis,
  },
  petra: {
    at: 'outside',
    r: 0.15,
    base: { round: [206, 158, 118], k: 0.86 },
    works: { w: 0.052, d: 0.024, h: 0.156, ground: 0.004, z: -0.004 },
    build: petra,
  },
  sanaa_great_mosque: {
    at: 'centre',
    r: 0.115,
    works: { w: 0.084, d: 0.07, h: 0.08, ground: 0.002 },
    build: sanaaMosque,
  },
  sanjar_mausoleum: {
    at: 'centre',
    r: 0.07,
    works: { w: 0.041, d: 0.041, h: 0.138, ground: 0.005 },
    build: sanjarMausoleum,
    replaces: [0],
  },
  soltaniyeh_dome: {
    at: 'outside',
    r: 0.095,
    works: { w: 0.056, d: 0.056, h: 0.136, ground: 0.0044 },
    build: soltaniyeh,
  },
  sultan_han: {
    at: 'outside',
    r: 0.112,
    works: { w: 0.056, d: 0.104, h: 0.066, ground: 0.0022 },
    build: sultanHan,
  },
  umayyad_mosque: {
    at: 'centre',
    r: 0.125,
    works: { w: 0.112, d: 0.078, h: 0.094, ground: 0.0028 },
    build: umayyadMosque,
    replaces: [0],
  },
};
