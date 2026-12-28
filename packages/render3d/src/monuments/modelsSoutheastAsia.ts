/** Monument models (Phase 19, W10): southeast asia. */
import * as THREE from 'three';
import { box, cone, cyl, gable, lathe, part, type RGB } from '../geometry.ts';
import { peak } from '../landmarkKits.ts';
import {
  C,
  MARBLE,
  S,
  WATER,
  mesh,
  named,
  palm,
  posts,
  put,
  stairs,
  sweptRoof,
  treeOf,
  type Parts,
} from './kit.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
const GOLD: RGB = [216, 168, 62];
const SAND: RGB = named([186, 166, 138], S.stone);
const SANDLIT: RGB = named([208, 190, 160], S.stone);
const BRICK: RGB = named([166, 98, 72], S.brick);
const BRICKLIT: RGB = named([190, 124, 94], S.brick);
const JUNGLE: RGB = [84, 116, 62];
const SOIL: RGB = [128, 134, 84];

export type Prof = [number, number][];
/** Storeys on a four- or eight-sided plan from a profile of [half width, height], flat faced. */
export function faceted(prof: Prof, sides: 4 | 8 = 4): THREE.BufferGeometry {
  const k = 1 / Math.cos(Math.PI / sides);
  const g = lathe(
    prof.map(([r, h]) => [r * k, h]),
    sides,
  ).toNonIndexed();
  g.rotateY(Math.PI / sides);
  g.computeVertexNormals();
  return g;
}
/** The same thing done on all four sides. */
export const around = (side: (q: number) => Parts): Parts =>
  [0, 1, 2, 3].flatMap((q) => put(side(q), 0, 0, 0, q * HALF));
/** A gabled front facing +z. */
export const front = (w: number, h: number, t: number, c: RGB, x: number, y: number, z: number) =>
  part(gable(t, w, h), c, [x, y, z], HALF);

const BELL = lathe(
  [
    [0, 0],
    [1, 0],
    [1, 0.16],
    [0.84, 0.2],
    [0.76, 0.6],
    [0.52, 0.94],
    [0.3, 1.04],
    [0.24, 1.3],
    [0.06, 2],
    [0, 2.05],
  ],
  8,
);
/** A small bell-shaped shrine. */
const bell = (x: number, y: number, z: number, r: number, c: RGB, tall = 1): THREE.BufferGeometry =>
  part(BELL, c, [x, y, z], 0, [r, r * 1.25 * tall, r]);

/** A bank of earth or rock with a sheer front: its crest, openings in the face, slope behind. */
export function bank(
  w: number,
  zf: number,
  run: number,
  crest: (x: number) => number,
  holes: readonly (readonly [x: number, y: number, w: number, h: number])[],
  face: RGB,
  top: RGB,
  thick = 0.014,
): Parts {
  const N = 28;
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -0.004);
  for (let i = N; i >= 0; i--) s.lineTo((0.5 - i / N) * w * -1, -0.004);
  for (let i = 0; i <= N; i++) s.lineTo((0.5 - i / N) * w, crest((0.5 - i / N) * w));
  for (const [x, y, hw, h] of holes) {
    const p = new THREE.Path();
    p.moveTo(x - hw / 2, y);
    p.lineTo(x - hw / 2, y + h - hw / 2);
    p.absarc(x, y + h - hw / 2, hw / 2, Math.PI, 0, true);
    p.lineTo(x + hw / 2, y);
    p.closePath();
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 5 });
  g.translate(0, 0, zf - thick);
  const M = 6;
  const P = (i: number, k: number): [number, number, number] => {
    const [x, v] = [(i / N - 0.5) * w, k / M];
    const rough = 1 + 0.05 * Math.sin(i * 2.7 + k * 4.1) * v;
    const narrow = Math.sqrt(Math.max(0.05, 1 - (Math.abs(x) / (w / 2)) ** 3));
    return [x, crest(x) * (1 - v ** 1.7) * rough, zf - thick * 0.5 - v * run * narrow];
  };
  const tris: [number, number, number][] = [];
  for (let i = 0; i < N; i++)
    for (let k = 0; k < M; k++) {
      const [a, b, c, d] = [P(i, k), P(i + 1, k), P(i + 1, k + 1), P(i, k + 1)];
      tris.push(a, b, c, a, c, d);
    }
  return [part(g, face), part(mesh(tris), top)];
}

/** Bagan: the white cross of halls and terraces under its mitre tower, in its walled court. */
function ananda(): Parts {
  const white = MARBLE;
  const shade: RGB = [92, 78, 68];
  const out: Parts = [
    part(box(0.176, 0.0022, 0.176), [172, 150, 108], [0, 0, 0]),
    part(box(0.094, 0.0024, 0.094), C.court, [0, 0, 0]),
    part(box(0.012, 0.0024, 0.172), C.court, [0, 0, 0]),
    part(box(0.172, 0.0024, 0.012), C.court, [0, 0, 0]),
    part(box(0.068, 0.029, 0.068), white, [0, 0.0024, 0]),
  ];
  out.push(
    ...around(() => {
      const p: Parts = [
        // The hall of each arm, its porch and gables.
        part(box(0.03, 0.023, 0.036), white, [0, 0.0024, 0.05]),
        part(gable(0.038, 0.032, 0.009), white, [0, 0.0254, 0.05], HALF),
        front(0.035, 0.0155, 0.003, white, 0, 0.0245, 0.0685),
        part(box(0.02, 0.018, 0.008), white, [0, 0.0024, 0.071]),
        front(0.023, 0.012, 0.0026, MARBLE, 0, 0.0195, 0.0755),
        part(box(0.0085, 0.0145, 0.001), C.shade, [0, 0.0024, 0.0753]),
        part(box(0.0055, 0.011, 0.0012), GOLD, [0, 0.0024, 0.0754]),
        ...stairs(0.013, 0.082, 0.0024, 0.007, 2, C.pale),
        part(box(0.0705, 0.0016, 0.0705), white, [0, 0.0166, 0]),
        // The court wall and its gate.
        part(box(0.07, 0.007, 0.0028), white, [0.049, 0.0024, 0.0855]),
        part(box(0.07, 0.007, 0.0028), white, [-0.049, 0.0024, 0.0855]),
        part(box(0.017, 0.012, 0.007), white, [0, 0.0024, 0.0855]),
        front(0.02, 0.01, 0.0075, white, 0, 0.0144, 0.0855),
        part(box(0.0075, 0.0095, 0.0078), C.shade, [0, 0.0024, 0.0855]),
      ];
      for (const s of [-1, 1]) {
        for (const x of [0.02, 0.0285])
          for (const [y, h] of [
            [0.006, 0.0075],
            [0.02, 0.0055],
          ] as const)
            p.push(
              part(box(0.0036, h, 0.001), shade, [s * x, y, 0.0342]),
              front(0.0062, 0.0036, 0.0016, white, s * x, y + h, 0.0345),
            );
        for (const z of [0.041, 0.05, 0.059])
          p.push(part(box(0.001, 0.009, 0.0036), shade, [s * 0.0152, 0.0075, z]));
        p.push(bell(s * 0.0125, 0.0254, 0.0655, 0.0024, white));
      }
      return p;
    }),
  );
  // Six terraces with a small shrine on every corner.
  let [y, w] = [0.0314, 0.034];
  for (const [dw, h] of [
    [0.0035, 0.0052],
    [0.0045, 0.0052],
    [0.0045, 0.0044],
    [0.0036, 0.0042],
    [0.003, 0.0038],
    [0.0024, 0.0036],
  ] as const) {
    for (const [a, b] of [
      [1, 1],
      [-1, 1],
      [1, -1],
      [-1, -1],
    ] as const)
      out.push(bell(a * (w - 0.002), y, b * (w - 0.002), 0.0013 + w * 0.05, white, 1.1));
    w -= dw;
    out.push(
      part(box(w * 2, h, w * 2), white, [0, y, 0]),
      part(box(w * 2 + 0.0012, 0.001, w * 2 + 0.0012), C.pale, [0, y + h - 0.001, 0]),
    );
    y += h;
  }
  out.push(
    part(
      faceted([
        [0.0105, 0],
        [0.0108, 0.008],
        [0.0102, 0.016],
        [0.0088, 0.024],
        [0.0066, 0.03],
        [0.0044, 0.033],
      ]),
      white,
      [0, y, 0],
    ),
    ...around(() => [
      part(box(0.0052, 0.028, 0.0024), white, [0, y, 0.0098], 0, [1, 1, 1], -0.09),
      front(0.0085, 0.0085, 0.0026, white, 0, y + 0.003, 0.0115),
    ]),
    part(BELL, white, [0, y + 0.032, 0], 0, [0.0052, 0.009, 0.0052]),
    part(cone(0.0013, 0.0125, 6), C.gold, [0, y + 0.047, 0]),
  );
  // Brick shrines of the plain and palms outside the wall.
  out.push(
    part(box(0.014, 0.005, 0.014), BRICK, [-0.104, 0, 0.05]),
    bell(-0.104, 0.005, 0.05, 0.0062, BRICK),
    part(box(0.012, 0.004, 0.012), BRICK, [0.106, 0, -0.045]),
    bell(0.106, 0.004, -0.045, 0.0052, BRICK),
    ...palm(0.106, 0.052, 0.042, 1),
    ...palm(-0.104, -0.03, 0.04, 2),
    ...palm(-0.1, 0.086, 0.034, 3),
  );
  return out;
}

/** Borobudur: five bayed galleries, three round terraces of openwork stupas, the great stupa. */
function borobudur(): Parts {
  const tones: RGB[] = [
    named([138, 132, 122], S.stone),
    named([156, 149, 137], S.stone),
    named([170, 163, 150], S.stone),
  ];
  const dark: RGB = [58, 52, 48];
  const out: Parts = [
    part(cyl(0.158, 0.162, 0.002, 36), C.grass, [0, 0, 0]),
    part(box(0.222, 0.0036, 0.222), tones[0]!, [0, 0.0016, 0]),
    part(box(0.2, 0.0056, 0.236), tones[0]!, [0, 0.0016, 0]),
    part(box(0.236, 0.0056, 0.2), tones[0]!, [0, 0.0016, 0]),
  ];
  let y = 0.0072;
  const h = 0.0094;
  for (let i = 0; i < 5; i++) {
    const w = 0.1 - i * 0.0108;
    // Each gallery steps forward twice towards the middle of its sides.
    for (const [a, b, c] of [
      [w * 0.9, w * 0.9, 0],
      [w * 0.76, w * 0.965, 1],
      [w * 0.965, w * 0.76, 1],
      [w * 0.5, w, 2],
      [w, w * 0.5, 2],
    ] as const)
      out.push(part(box(a * 2, h, b * 2), tones[c]!, [0, y, 0]));
    const lip = y + h - 0.0014;
    out.push(
      part(box(w * 1.0 + 0.0012, 0.0014, w * 2 + 0.0018), tones[1]!, [0, lip, 0]),
      part(box(w * 2 + 0.0018, 0.0014, w * 1.0 + 0.0012), tones[1]!, [0, lip, 0]),
    );
    const n = 13 - i;
    out.push(
      ...around(() => {
        const p: Parts = [];
        for (let j = 0; j < n; j++) {
          const x = ((j + 0.5) / n - 0.5) * w * 1.76;
          const a = Math.abs(x);
          if (a < 0.0075) continue;
          const z = a < w * 0.5 ? w : a < w * 0.76 ? w * 0.965 : w * 0.9;
          p.push(
            part(box(0.0042, 0.0052, 0.001), dark, [x, y + 0.0018, z]),
            part(cone(0.0021, 0.0055, 5), tones[2]!, [x, y + h, z - 0.002]),
          );
        }
        return p;
      }),
    );
    y += h;
  }
  const STUPA: Prof = [
    [0.94, 0],
    [1, 0.16],
    [0.92, 0.7],
    [0.5, 1.15],
    [0.22, 1.25],
    [0.12, 1.9],
  ];
  const small = lathe(STUPA, 7);
  for (const [r, n, s] of [
    [0.049, 32, 0.0041],
    [0.037, 24, 0.0041],
    [0.0255, 16, 0.0041],
  ] as const) {
    out.push(part(cyl(r + 0.0055, r + 0.0055, 0.0046, 32), tones[1]!, [0, y, 0]));
    y += 0.0046;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * TAU;
      out.push(
        part(small, i % 2 ? tones[2]! : tones[1]!, [Math.sin(a) * r, y, Math.cos(a) * r], 0, [
          s,
          s * 1.05,
          s,
        ]),
      );
    }
  }
  out.push(
    part(cyl(0.0178, 0.0186, 0.004, 20), tones[1]!, [0, y, 0]),
    part(
      lathe([...STUPA, [0, 1.95]], 18),
      tones[2]!,
      [0, y + 0.004, 0],
      0,
      [0.0164, 0.021, 0.0164],
    ),
  );
  // The four stairs with their gates.
  out.push(
    ...around(() => {
      const p: Parts = [...stairs(0.0105, 0.126, 0.0072, 0.013, 4, SANDLIT)];
      for (let i = 0; i < 5; i++) {
        const [w, yy] = [0.1 - i * 0.0108, 0.0072 + i * h];
        p.push(
          ...stairs(0.0105, w + 0.0072, h, 0.0078, 5, SANDLIT, 0, yy),
          part(box(0.003, 0.012, 0.004), tones[2]!, [-0.0068, yy + h * 0.4, w - 0.002]),
          part(box(0.003, 0.012, 0.004), tones[2]!, [0.0068, yy + h * 0.4, w - 0.002]),
          front(0.0165, 0.0062, 0.0044, tones[2]!, 0, yy + h * 0.4 + 0.0115, w - 0.002),
        );
      }
      return p;
    }),
  );
  for (const [x, z, s] of [
    [-0.13, 0.085, 0.046],
    [0.128, 0.09, 0.05],
    [-0.128, -0.08, 0.044],
    [0.13, -0.076, 0.042],
  ] as const)
    out.push(...palm(x, z, s, x * 60, 0.002));
  out.push(
    ...treeOf(0.144, 0.02, 0.026),
    ...treeOf(-0.146, 0.012, 0.024),
    ...treeOf(-0.03, -0.142, 0.026),
  );
  return out;
}

/** A hall of the northern Thai towns: white walls under three sweeping layers of roof. */
function wiharn(w: number, d: number): Parts {
  const roof: RGB = named([150, 78, 50], S.tiles);
  const lit: RGB = named([176, 96, 60], S.tiles);
  return [
    part(box(w, 0.003, d), C.pale, [0, 0, 0]),
    part(box(w * 0.78, 0.0105, d * 0.86), MARBLE, [0, 0.003, 0]),
    part(box(w * 0.2, 0.009, 0.001), C.lacquer, [0, 0.003, d * 0.432]),
    ...posts(4, w * 0.7, 0.003, d * 0.47, 0.0105, 0.0014, C.lacquer),
    part(gable(d * 1.02, w * 1.1, w * 0.3), roof, [0, 0.0125, 0], HALF),
    part(gable(d * 0.9, w * 0.8, w * 0.44), lit, [0, 0.0145, 0], HALF),
    part(gable(d * 0.66, w * 0.58, w * 0.5), roof, [0, 0.0185, 0], HALF),
    front(w * 0.5, w * 0.32, 0.001, GOLD, 0, 0.0165, d * 0.452),
    part(cone(0.0007, 0.007, 4), GOLD, [0, 0.0185 + w * 0.48, d * 0.32]),
  ];
}

/** Phrae: the gilded eight-sided chedi of Cho Hae, wound with cloth, on its wooded hill. */
function choHae(): Parts {
  const top = 0.023;
  const out: Parts = [
    ...peak(0.118, 0.022, 2, { rock: SOIL, foot: JUNGLE, flat: 0.84 }),
    part(cyl(0.07, 0.076, 0.012, 8), C.court, [0, top - 0.0124, 0], Math.PI / 8),
    part(box(0.074, 0.0034, 0.074), MARBLE, [0, top - 0.001, 0]),
  ];
  const y = top + 0.0024;
  out.push(
    part(
      faceted([
        [0.0265, 0],
        [0.0265, 0.004],
        [0.0238, 0.005],
        [0.0238, 0.0105],
        [0.0255, 0.012],
        [0.0215, 0.013],
        [0.0215, 0.0185],
        [0.0232, 0.02],
        [0.018, 0.021],
        [0, 0.021],
      ]),
      GOLD,
      [0, y, 0],
    ),
    ...around(() => [part(box(0.03, 0.02, 0.0028), GOLD, [0, y, 0.0242])]),
    part(
      faceted(
        [
          [0.0172, 0],
          [0.0172, 0.0045],
          [0.0184, 0.0058],
          [0.0152, 0.0066],
          [0.0152, 0.0108],
          [0.0164, 0.012],
          [0.0132, 0.0128],
          [0.0132, 0.0168],
          [0.0144, 0.018],
          [0.012, 0.0186],
          [0, 0.0186],
        ],
        8,
      ),
      GOLD,
      [0, y + 0.021, 0],
    ),
    part(
      lathe(
        [
          [0.0118, 0],
          [0.0112, 0.007],
          [0.0094, 0.0128],
          [0.0058, 0.0164],
          [0.0058, 0.0196],
          [0.0044, 0.0202],
          [0.0036, 0.028],
          [0.002, 0.041],
          [0.0006, 0.056],
          [0, 0.057],
        ],
        16,
      ),
      GOLD,
      [0, y + 0.0396, 0],
    ),
    part(cone(0.0032, 0.0032, 8), [238, 204, 110], [0, y + 0.087, 0]),
  );
  // The cloth, wound round its shoulders.
  const cloth: RGB = [214, 104, 40];
  out.push(
    part(cyl(0.0177, 0.0184, 0.0044, 8), cloth, [0, y + 0.0222, 0], Math.PI / 8),
    part(cyl(0.0157, 0.0164, 0.003, 8), [230, 178, 66], [0, y + 0.0285, 0], Math.PI / 8),
  );
  // Rail, corner pavilions, halls, the serpent stairs.
  out.push(
    ...around(() => [
      ...posts(9, 0.066, top + 0.0024, 0.0355, 0.0044, 0.0011, GOLD),
      part(box(0.068, 0.0008, 0.001), GOLD, [0, top + 0.0066, 0.0355]),
      ...posts(2, 0.007, top + 0.0024, 0.0345, 0.0085, 0.0012, C.lacquer, 0.031),
      part(cone(0.008, 0.006, 4), GOLD, [0.031, top + 0.0105, 0.031], Math.PI / 4),
      part(cone(0.0052, 0.0085, 4), GOLD, [0.031, top + 0.0145, 0.031], Math.PI / 4),
    ]),
    ...put(wiharn(0.034, 0.044), -0.057, top - 0.0006, 0.014, 0.35),
    ...put(wiharn(0.026, 0.034), 0.058, top - 0.0006, -0.012, -0.4),
    ...stairs(0.013, 0.137, top, 0.066, 14, C.pale),
  );
  const serpent: RGB = [86, 142, 96];
  for (const s of [-1, 1])
    out.push(
      part(box(0.0034, 0.0044, 0.071), serpent, [s * 0.0086, 0.0145, 0.104], 0, [1, 1, 1], 0.335),
      part(cone(0.0044, 0.011, 6), serpent, [s * 0.0086, 0.001, 0.139]),
    );
  for (const [x, z, h] of [
    [-0.09, -0.03, 0.036],
    [-0.066, -0.066, 0.04],
    [-0.03, -0.086, 0.036],
    [0.03, -0.084, 0.04],
    [0.07, -0.062, 0.036],
    [0.094, -0.02, 0.034],
    [0.09, 0.044, 0.032],
    [0.05, 0.084, 0.03],
    [-0.052, 0.082, 0.032],
    [-0.094, 0.04, 0.03],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', 0.0125));
  return out;
}

/** Gunung Kawi: five royal shrines standing in niches of the rock, above the river. */
function gunungKawi(): Parts {
  const rock: RGB = named([128, 124, 104], S.stone);
  const lit: RGB = named([172, 168, 144], S.stone);
  const [W, zf] = [0.27, -0.004];
  const crest = (x: number): number =>
    0.074 * Math.min(1, (0.5 - Math.abs(x) / W) * 5.2) ** 0.7 +
    (0.003 * Math.sin(x * 90) + 0.002 * Math.sin(x * 210)) * (Math.abs(x) < W * 0.42 ? 1 : 0);
  const xs = [-0.076, -0.038, 0, 0.038, 0.076];
  const tall = (x: number) => 0.056 - Math.abs(x) * 0.055;
  const out: Parts = bank(
    W,
    zf,
    0.1,
    crest,
    xs.map((x) => [x, 0.0095, 0.03, tall(x)] as const),
    rock,
    JUNGLE,
    0.017,
  );
  // The dark back of the niches, and the ledge before them.
  out.push(
    part(
      mesh(
        [
          [0.115, 0.004],
          [0.115, 0.03],
          [0.09, 0.061],
          [-0.09, 0.061],
          [-0.115, 0.03],
        ].flatMap(([x, y], i, all) => {
          const [x1, y1] = all[i + 1] ?? [-0.115, 0.004];
          return [
            [-0.115, 0.004, 0],
            [x!, y!, 0],
            [x1!, y1!, 0],
          ] as [number, number, number][];
        }),
      ),
      [66, 66, 54],
      [0, 0, zf - 0.0155],
    ),
    part(box(0.212, 0.0095, 0.016), lit, [0, 0, zf + 0.007]),
    part(box(0.216, 0.0018, 0.018), rock, [0, 0.0032, zf + 0.007]),
  );
  const shrine: Prof = [
    [0.94, 0],
    [0.94, 0.07],
    [0.8, 0.09],
    [0.8, 0.13],
    [0.92, 0.15],
    [0.66, 0.17],
    [0.66, 0.46],
    [0.78, 0.49],
    [0.9, 0.53],
    [0.62, 0.54],
    [0.62, 0.61],
    [0.74, 0.65],
    [0.48, 0.66],
    [0.48, 0.73],
    [0.6, 0.77],
    [0.34, 0.78],
    [0.34, 0.85],
    [0.44, 0.89],
    [0.2, 0.9],
    [0.02, 1],
    [0, 1],
  ];
  const g = faceted(shrine);
  for (const x of xs) {
    const [h, z] = [tall(x) * 0.88, zf - 0.008];
    out.push(
      part(g, lit, [x, 0.0095, z], 0, [0.0118, h, 0.0118]),
      part(box(0.0062, h * 0.24, 0.001), C.shade, [x, 0.0095 + h * 0.17, z + 0.0082]),
    );
    for (const s of [-1, 1])
      for (const [r, v] of [
        [0.88, 0.53],
        [0.72, 0.65],
        [0.58, 0.77],
      ] as const)
        out.push(
          part(cone(0.0017, h * 0.12, 5), lit, [
            x + s * 0.0118 * (r - 0.1),
            0.0095 + h * v,
            z + 0.0118 * (r - 0.1),
          ]),
        );
  }
  // The river with its stones, and rice in steps on the near bank.
  out.push(
    part(cyl(0.135, 0.138, 0.0016, 36), SOIL, [0, 0, 0.012], 0, [1.06, 1, 0.86]),
    part(box(0.256, 0.0024, 0.026), WATER, [0, 0, 0.032]),
    part(box(0.012, 0.0042, 0.034), lit, [0.016, 0, 0.032]),
  );
  for (let i = 0; i < 11; i++)
    out.push(
      part(
        new THREE.IcosahedronGeometry(0.0034 + (i % 3) * 0.0012, 0),
        rock,
        [-0.118 + i * 0.0236, 0.002, 0.022 + ((i * 7) % 5) * 0.005],
        i,
        [1.2, 0.7, 1],
      ),
    );
  for (let i = 0; i < 4; i++)
    for (const s of [-1, 1]) {
      const [w, z] = [0.094 - i * 0.012, 0.056 + i * 0.0145];
      out.push(
        part(box(w, 0.0034 + i * 0.0026, 0.0142), [104, 122, 72], [s * (w / 2 + 0.013), 0, z]),
        part(box(w - 0.003, 0.004 + i * 0.0026, 0.0112), i % 2 ? [146, 172, 78] : [124, 158, 74], [
          s * (w / 2 + 0.013),
          0,
          z,
        ]),
      );
    }
  out.push(part(box(0.012, 0.003, 0.07), C.pale, [0.0, 0, 0.082]));
  // Woods on the height, palms by the water, a falling stream.
  for (const [x, z, h] of [
    [-0.09, -0.024, 0.03],
    [-0.06, -0.036, 0.034],
    [-0.026, -0.026, 0.03],
    [0.012, -0.04, 0.036],
    [0.044, -0.026, 0.03],
    [0.078, -0.034, 0.032],
    [-0.04, -0.062, 0.03],
    [0.04, -0.066, 0.03],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', crest(x) * (1 - ((-z - 0.012) / 0.1) ** 1.7) - 0.004));
  out.push(
    part(box(0.008, 0.047, 0.003), [206, 224, 220], [0.106, 0, zf + 0.0006]),
    part(box(0.012, 0.0028, 0.03), [150, 186, 186], [0.106, 0, zf + 0.016]),
    ...palm(-0.112, 0.052, 0.05, 1),
    ...palm(0.116, 0.056, 0.046, 2),
    ...palm(-0.106, 0.014, 0.042, 3),
  );
  return out;
}

/** Muaro Jambi: brick sanctuaries with tiered dark roofs in a walled court beside the river. */
function muaroJambi(): Parts {
  const fibre: RGB = named([88, 70, 54], S.thatch);
  const temple = (s: number, tiers: number): Parts => {
    const p: Parts = [
      part(
        faceted([
          [0.036, 0],
          [0.036, 0.0028],
          [0.0335, 0.0032],
          [0.0335, 0.0075],
          [0.035, 0.0088],
          [0.0265, 0.009],
          [0.0265, 0.0142],
          [0.028, 0.0156],
          [0.0195, 0.0158],
          [0.0195, 0.0204],
          [0.021, 0.0218],
          [0, 0.0218],
        ]),
        BRICK,
      ),
      part(box(0.02, 0.0115, 0.02), BRICKLIT, [0, 0.0218, 0]),
      ...around(() => [part(box(0.0052, 0.0085, 0.001), C.shade, [0, 0.0218, 0.0101])]),
      ...stairs(0.011, 0.0445, 0.0218, 0.0265, 10, BRICKLIT),
    ];
    let y = 0.0322;
    for (let i = 0; i < tiers; i++) {
      const w = 0.039 - i * 0.0095;
      p.push(part(sweptRoof(w, w, 0.0125, 0.3, 0.1), fibre, [0, y, 0]));
      y += 0.0098;
      if (i + 1 < tiers) p.push(part(box(w * 0.4, 0.006, w * 0.4), C.wood, [0, y - 0.001, 0]));
      y += 0.0028;
    }
    p.push(part(cone(0.0034, 0.0075, 6), GOLD, [0, y - 0.0016, 0]));
    return put(p, 0, 0, 0, 0, s);
  };
  const out: Parts = [
    part(box(0.27, 0.002, 0.19), JUNGLE, [0, 0, -0.012]),
    part(box(0.27, 0.0014, 0.05), WATER, [0, 0, 0.106]),
    part(box(0.19, 0.0028, 0.122), C.grass, [0, 0, -0.012]),
    ...put(temple(1.28, 3), 0, 0.0028, -0.012),
    ...put(temple(0.74, 2), -0.066, 0.0028, -0.004),
    ...put(temple(0.74, 2), 0.066, 0.0028, -0.004),
    ...put(temple(0.5, 2), -0.056, 0.0028, -0.054),
    ...put(temple(0.5, 2), 0.056, 0.0028, -0.054),
  ];
  // The precinct wall, its gate, the landing stage and boats.
  for (const s of [-1, 1])
    out.push(
      part(box(0.003, 0.0075, 0.122), BRICK, [s * 0.095, 0.002, -0.012]),
      part(box(0.086, 0.0075, 0.003), BRICK, [s * 0.052, 0.002, 0.049]),
      part(
        faceted([
          [0.0038, 0],
          [0.0038, 0.011],
          [0.0048, 0.0125],
          [0.003, 0.0135],
          [0.003, 0.0165],
          [0, 0.021],
        ]),
        BRICKLIT,
        [s * 0.0095, 0.002, 0.049],
      ),
    );
  out.push(
    part(box(0.19, 0.0075, 0.003), BRICK, [0, 0.002, -0.073]),
    part(box(0.012, 0.0012, 0.036), BRICKLIT, [0, 0.002, 0.066]),
    part(box(0.014, 0.0012, 0.03), C.wood, [0, 0.0042, 0.094]),
    ...posts(3, 0.024, 0, 0.094, 0.0046, 0.0012, C.wood, -0.006, 'z'),
    ...posts(3, 0.024, 0, 0.094, 0.0046, 0.0012, C.wood, 0.006, 'z'),
  );
  const hull = new THREE.SphereGeometry(1, 10, 4, 0, TAU, HALF, HALF);
  for (const [x, z, r, s] of [
    [0.062, 0.108, 0.12, 1],
    [-0.074, 0.112, -0.16, 0.7],
  ] as const)
    out.push(
      ...put(
        [
          part(hull, C.wood, [0, 0.0072, 0], 0, [0.021, 0.0068, 0.0068]),
          part(box(0.036, 0.001, 0.009), C.wood, [0, 0.0062, 0]),
          part(box(0.013, 0.005, 0.0076), named([164, 136, 92], S.thatch), [-0.007, 0.007, 0]),
          part(cyl(0.0006, 0.0007, 0.03, 5), C.wood, [0.004, 0.007, 0]),
          part(
            box(0.018, 0.018, 0.0008),
            [214, 192, 148],
            [0.006, 0.016, 0.001],
            0.5,
            [1, 1, 1],
            0,
            0.24,
          ),
        ],
        x,
        0,
        z,
        r,
        s,
      ),
    );
  for (let i = 0; i < 13; i++) {
    const x = -0.124 + (i % 7) * 0.041 + (i > 6 ? 0.02 : 0);
    out.push(...treeOf(x, i > 6 ? -0.098 : -0.086, 0.034 + ((i * 5) % 4) * 0.003, 'round', 0.002));
  }
  for (const s of [-1, 1])
    out.push(
      ...treeOf(s * 0.114, -0.05, 0.036, 'round', 0.002),
      ...treeOf(s * 0.116, -0.012, 0.032, 'round', 0.002),
      ...palm(s * 0.112, 0.026, 0.05, s, 0.002),
      ...palm(s * 0.12, 0.062, 0.044, s * 3, 0.002),
      ...palm(s * 0.034, 0.068, 0.036, s * 2, 0.002),
    );
  return out;
}

/** My Son: towers of the Cham kings in red brick, their halls, a stream and the ring of mountains. */
function mySon(): Parts {
  const pale: RGB = named([214, 198, 170], S.stone);
  const kalan = (s: number, porch = true): Parts => {
    const p: Parts = [
      part(
        faceted([
          [0.0165, 0],
          [0.0165, 0.004],
          [0.0148, 0.0052],
          [0.0136, 0.006],
          [0.0136, 0.03],
          [0.0148, 0.0316],
          [0.0162, 0.034],
          [0.0162, 0.036],
          [0, 0.036],
        ]),
        BRICK,
      ),
    ];
    const tiers: [number, number, number][] = [
      [0.0118, 0.036, 0.0125],
      [0.0088, 0.0485, 0.0105],
      [0.006, 0.059, 0.0085],
    ];
    for (const [w, y, h] of tiers) {
      p.push(
        part(
          faceted([
            [w, 0],
            [w, h * 0.68],
            [w * 1.1, h * 0.8],
            [w * 1.2, h],
            [0, h],
          ]),
          BRICK,
          [0, y, 0],
        ),
        ...around(() => [
          front(w * 0.9, h * 0.62, 0.003, BRICKLIT, 0, y + h * 0.16, w),
          part(box(w * 0.3, h * 0.4, 0.0036), C.shade, [0, y, w]),
          part(cone(0.0019, h * 0.72, 5), BRICKLIT, [w * 1.14, y, w * 1.14]),
        ]),
      );
    }
    p.push(
      part(
        faceted([
          [0.0048, 0],
          [0.0054, 0.0024],
          [0.0036, 0.008],
          [0, 0.014],
        ]),
        pale,
        [0, 0.0675, 0],
      ),
    );
    // Pilasters, false doors, and the deep porch to the front.
    p.push(
      ...around((q) => {
        const f: Parts = [-0.0112, -0.0068, 0.0068, 0.0112].map((x) =>
          part(box(0.002, 0.024, 0.0016), BRICKLIT, [x, 0.006, 0.0138]),
        );
        const deep = q === 0 && porch;
        f.push(
          part(box(0.011, 0.0225, deep ? 0.016 : 0.004), BRICKLIT, [0, 0, deep ? 0.019 : 0.015]),
          front(0.0145, 0.0115, deep ? 0.0168 : 0.0048, BRICKLIT, 0, 0.0215, deep ? 0.019 : 0.015),
          part(box(0.005, 0.0165, 0.0008), C.shade, [0, 0, deep ? 0.0272 : 0.0172]),
        );
        if (deep)
          f.push(
            part(box(0.0016, 0.019, 0.0016), pale, [-0.004, 0, 0.0274]),
            part(box(0.0016, 0.019, 0.0016), pale, [0.004, 0, 0.0274]),
            part(box(0.011, 0.0022, 0.0022), pale, [0, 0.019, 0.0274]),
            ...stairs(0.012, 0.035, 0.003, 0.007, 3, pale),
          );
        return f;
      }),
    );
    return put(p, 0, 0, 0, 0, s);
  };
  const hall = (w: number): Parts => [
    part(box(w, 0.013, 0.02), BRICK, [0, 0, 0]),
    part(box(w + 0.003, 0.0018, 0.023), BRICKLIT, [0, 0.0125, 0]),
    part(sweptRoof(w * 1.02, 0.021, 0.0125, 0.98, 0.2), BRICK, [0, 0.014, 0]),
    ...[-0.3, 0, 0.3].map((u) => part(box(0.0044, 0.008, 0.001), C.shade, [u * w, 0.002, 0.0102])),
  ];
  const out: Parts = [
    part(cyl(0.142, 0.146, 0.0018, 36), JUNGLE, [0, 0, 0], 0, [1, 1, 0.94]),
    part(box(0.148, 0.003, 0.088), C.court, [0, 0, 0.012]),
    ...put(kalan(1.32), 0, 0.003, 0.004),
    ...put(kalan(0.84), -0.049, 0.003, -0.012),
    ...put(kalan(0.84), 0.049, 0.003, -0.012),
    ...put(kalan(0.52, false), -0.026, 0.003, -0.022),
    ...put(kalan(0.52, false), 0.026, 0.003, -0.022),
    ...put(hall(0.044), -0.047, 0.003, 0.038, 0.12),
    ...put(hall(0.038), 0.05, 0.003, 0.038, -0.12),
    part(box(0.004, 0.009, 0.002), pale, [-0.018, 0.003, 0.05]),
    part(box(0.004, 0.008, 0.002), pale, [0.019, 0.003, 0.049]),
    part(box(0.012, 0.0012, 0.05), C.pale, [0, 0.0022, 0.08]),
    part(box(0.112, 0.0012, 0.012), WATER, [-0.052, 0.0012, 0.094], 0.16),
    part(box(0.116, 0.0012, 0.012), WATER, [0.054, 0.0012, 0.092], -0.13),
  ];
  // The mountains about the valley, the bent tooth of the holy one among them.
  for (const [x, z, r, h, seed] of [
    [-0.088, -0.088, 0.05, 0.06, 1],
    [0.006, -0.102, 0.056, 0.092, 4],
    [0.09, -0.086, 0.052, 0.064, 7],
    [-0.128, -0.02, 0.034, 0.036, 3],
    [0.13, -0.018, 0.034, 0.04, 5],
  ] as const)
    out.push(
      ...put(peak(r, h, seed, { rock: [104, 116, 98], foot: JUNGLE, flat: 0.09 }), x, 0.001, z),
    );
  for (const [x, z, h] of [
    [-0.1, 0.04, 0.03],
    [-0.09, 0.07, 0.028],
    [0.1, 0.044, 0.03],
    [0.086, 0.074, 0.026],
    [-0.05, 0.078, 0.024],
    [0.046, 0.112, 0.026],
    [-0.02, 0.116, 0.024],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', 0.0015));
  return out;
}

/** Lopburi: three prangs of laterite and stucco in a row, joined by low vaulted passages. */
function prangSamYot(): Parts {
  const st: RGB = named([212, 192, 156], S.plaster);
  const lit: RGB = named([228, 210, 176], S.plaster);
  const lat: RGB = named([166, 108, 80], S.stone);
  // A corn-cob of seven crowned tiers over a tall cell.
  const prof: Prof = [
    [1.2, 0],
    [1.2, 0.05],
    [1.06, 0.065],
    [1.06, 0.095],
    [1.16, 0.11],
    [0.92, 0.12],
    [0.92, 0.345],
    [1, 0.36],
    [1.08, 0.39],
  ];
  const n = 7;
  let y = 0.39;
  for (let i = 0; i < n; i++) {
    const r = Math.sqrt(1 - (i / n) ** 2.5);
    const h = 0.094 - i * 0.0072;
    prof.push([r * 0.9, y + 0.004], [r * 0.9, y + h * 0.55], [r * 1.04, y + h * 0.82], [r, y + h]);
    y += h;
  }
  prof.push([0.28, y + 0.002], [0.34, y + 0.018], [0.12, y + 0.05], [0.03, y + 0.1], [0, y + 0.1]);
  const cob = faceted(prof);
  const prang = (x: number, h: number): Parts => {
    const r = 0.0128 * (h / 0.105);
    // Three crossed bodies make the many-angled plan.
    const p: Parts = [
      part(cob, st, [0, 0, 0], 0, [r * 1.12, h * 0.985, r * 0.74]),
      part(cob, st, [0, 0, 0], 0, [r * 0.74, h * 0.985, r * 1.12]),
      part(cob, lit, [0, 0, 0], 0, [r * 0.96, h, r * 0.96]),
    ];
    p.push(
      ...around(() => {
        const f: Parts = [
          part(box(r * 1.05, h * 0.26, r * 1.1), lit, [0, 0, r * 1.05]),
          front(r * 1.36, h * 0.12, r * 1.2, lit, 0, h * 0.25, r * 1.05),
          front(r * 0.9, h * 0.08, r * 0.2, lat, 0, h * 0.252, r * 1.6),
          part(box(r * 0.46, h * 0.19, 0.0008), C.shade, [0, h * 0.02, r * 1.61]),
        ];
        // Leaf-shaped stones on the corners of the tiers.
        for (let i = 0; i < 5; i++) {
          const w = Math.sqrt(1 - (i / n) ** 2.5) * r;
          for (const s of [-1, 1])
            f.push(
              part(cone(r * 0.15, h * 0.062, 4), lit, [
                s * w * 0.72,
                h * (0.4 + i * 0.079),
                w * 0.98,
              ]),
            );
        }
        return f;
      }),
    );
    return put(p, x, 0.0085, 0);
  };
  const out: Parts = [
    part(box(0.186, 0.002, 0.112), C.court, [0, 0, 0.006]),
    part(box(0.15, 0.0042, 0.05), lat, [0, 0.002, 0]),
    part(box(0.144, 0.0066, 0.044), lat, [0, 0.002, 0]),
    ...prang(-0.048, 0.092),
    ...prang(0, 0.112),
    ...prang(0.048, 0.092),
  ];
  for (const s of [-1, 1])
    out.push(
      part(box(0.022, 0.019, 0.014), st, [s * 0.0245, 0.0085, 0]),
      part(
        new THREE.CylinderGeometry(0.0082, 0.0082, 0.022, 10, 1, false, 0, Math.PI),
        lat,
        [s * 0.0245, 0.0268, 0],
        0,
        [1, 0.85, 1],
        0,
        HALF,
      ),
      part(box(0.0045, 0.0095, 0.0146), C.shade, [s * 0.0245, 0.0105, 0]),
    );
  for (const x of [-0.048, 0, 0.048])
    out.push(...stairs(0.012, 0.0345, 0.0066, 0.011, 4, SANDLIT, x, 0.002));
  // A low wall, a pair of open timber halls, trees.
  for (const s of [-1, 1])
    out.push(
      part(box(0.0024, 0.006, 0.112), lat, [s * 0.092, 0.002, 0.006]),
      part(box(0.076, 0.006, 0.0024), lat, [s * 0.054, 0.002, 0.061]),
      ...put(
        [
          ...posts(4, 0.024, 0, 0.006, 0.008, 0.0013, C.wood),
          ...posts(4, 0.024, 0, -0.006, 0.008, 0.0013, C.wood),
          part(sweptRoof(0.034, 0.021, 0.0105, 0.7, 0.12), C.tile, [0, 0.0078, 0]),
        ],
        s * 0.064,
        0.002,
        0.044,
      ),
      ...palm(s * 0.082, -0.03, 0.05, s, 0.002),
      ...treeOf(s * 0.082, 0.026, 0.026, 'round', 0.002),
    );
  out.push(
    part(box(0.184, 0.006, 0.0024), lat, [0, 0.002, -0.049]),
    ...treeOf(-0.024, -0.04, 0.028, 'round', 0.002),
    ...treeOf(0.03, -0.04, 0.026, 'round', 0.002),
  );
  return out;
}

/** Dagon: the golden Shwedagon on its hill, ringed with small stupas, covered stairs on four sides. */
function shwedagon(): Parts {
  const g: RGB = [226, 172, 58];
  const roof: RGB = named([150, 66, 44], S.tiles);
  const top = 0.0255;
  const out: Parts = [
    ...peak(0.122, 0.02, 1, { rock: SOIL, foot: JUNGLE, flat: 0.88 }),
    part(cyl(0.083, 0.09, 0.0135, 8), C.pale, [0, top - 0.0135, 0], Math.PI / 8),
    part(cyl(0.079, 0.079, 0.001, 8), C.court, [0, top, 0], Math.PI / 8),
    part(
      faceted([
        [0.041, 0],
        [0.041, 0.005],
        [0.0385, 0.0058],
        [0.0385, 0.01],
        [0.0355, 0.0108],
        [0.0355, 0.0148],
        [0, 0.0148],
      ]),
      g,
      [0, top, 0],
    ),
    part(
      faceted(
        [
          [0.0345, 0],
          [0.0345, 0.0034],
          [0.0312, 0.004],
          [0.0312, 0.0078],
          [0.0282, 0.0084],
          [0.0282, 0.0122],
          [0.0254, 0.0128],
          [0.0254, 0.016],
          [0, 0.016],
        ],
        8,
      ),
      g,
      [0, top + 0.0148, 0],
    ),
    part(
      lathe(
        [
          [0.0236, 0],
          [0.0236, 0.003],
          [0.0208, 0.006],
          [0.0192, 0.013],
          [0.0176, 0.0205],
          [0.0142, 0.027],
          [0.0098, 0.0308],
          [0.0084, 0.0326],
          [0.0084, 0.0362],
          [0.0068, 0.0368],
          [0.0068, 0.0404],
          [0.0054, 0.041],
          [0.0054, 0.0446],
          [0.0064, 0.047],
          [0.0044, 0.0486],
          [0.0052, 0.0512],
          [0.0032, 0.0536],
          [0.0037, 0.06],
          [0.0026, 0.0676],
          [0.001, 0.0776],
          [0, 0.078],
        ],
        20,
      ),
      g,
      [0, top + 0.0308, 0],
    ),
    part(cone(0.0036, 0.0036, 10), [244, 214, 120], [0, top + 0.105, 0]),
    part(cone(0.0026, 0.0034, 10), [244, 214, 120], [0, top + 0.1084, 0]),
    part(cyl(0.0004, 0.0005, 0.0085, 5), [244, 214, 120], [0, top + 0.111, 0]),
  ];
  // Sixty-four small stupas, larger ones at the middles and corners.
  out.push(
    ...around(() => {
      const p: Parts = [];
      for (let i = 0; i < 12; i++)
        p.push(bell((i / 11 - 0.5) * 0.086, top + 0.001, 0.0462, 0.0027, g, 1.05));
      p.push(
        bell(0, top + 0.001, 0.0475, 0.0052, g, 1.15),
        bell(0.0455, top + 0.001, 0.0455, 0.005, g, 1.15),
      );
      // A pavilion of many roofs, and the long covered stair below it.
      p.push(part(box(0.017, 0.009, 0.0125), C.lacquer, [0, top + 0.001, 0.0645]));
      for (let i = 0; i < 4; i++)
        p.push(
          part(
            sweptRoof(0.026 - i * 0.0056, 0.02 - i * 0.0043, 0.0056, 0.5, 0.2),
            i % 2 ? GOLD : roof,
            [0, top + 0.0092 + i * 0.0042, 0.0645],
          ),
        );
      p.push(part(cone(0.0016, 0.0095, 6), g, [0, top + 0.0255, 0.0645]));
      for (let i = 0; i < 5; i++)
        p.push(
          part(box(0.0105, 0.0065, 0.0112), C.lime, [0, 0.0185 - i * 0.0046, 0.0815 + i * 0.0098]),
          part(
            gable(0.0116, 0.0155, 0.0058),
            roof,
            [0, 0.025 - i * 0.0046, 0.0815 + i * 0.0098],
            HALF,
          ),
        );
      p.push(part(box(0.0054, 0.0064, 0.001), C.shade, [0, 0.0005, 0.1266]));
      return p;
    }),
  );
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26;
    const [x, z] = [Math.sin(a) * 0.099, Math.cos(a) * 0.099];
    if (i % 3 === 1) out.push(...palm(x, z, 0.036, i, 0.008));
    else out.push(...treeOf(x, z, 0.024, 'round', 0.008));
  }
  return out;
}

/** Trowulan: split gate and roofed gate of red brick, a palace court, and the great walled pool. */
function trowulan(): Parts {
  const roof: RGB = named([112, 82, 60], S.tiles);
  const half: Prof = [
    [0.021, 0],
    [0.021, 0.0045],
    [0.0185, 0.0055],
    [0.0185, 0.01],
    [0.0148, 0.013],
    [0.0148, 0.036],
    [0.0165, 0.038],
    [0.0182, 0.041],
    [0.014, 0.043],
    [0.014, 0.0485],
    [0.0155, 0.051],
    [0.0108, 0.0525],
    [0.0108, 0.0575],
    [0.0122, 0.06],
    [0.0072, 0.0615],
    [0.0072, 0.066],
    [0.0084, 0.0685],
    [0.004, 0.07],
    [0.003, 0.0755],
    [0, 0.0755],
  ];
  /** A stepped tower cut down the middle, its sheer face towards the way. */
  const cut = (dir: 1 | -1): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    for (const [r, y] of half) s.lineTo(r, y);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.021, bevelEnabled: false });
    g.translate(0, 0, -0.0105);
    if (dir < 0) g.rotateY(Math.PI);
    return g;
  };
  const out: Parts = [
    part(box(0.3, 0.002, 0.23), C.grass, [0, 0, 0.004]),
    part(box(0.29, 0.0026, 0.104), C.court, [0, 0, -0.052]),
  ];
  // The front wall with both gates in it.
  const zw = 0.004;
  const wall = (x0: number, x1: number, z = zw): void => {
    out.push(
      part(box(x1 - x0, 0.0135, 0.0056), BRICK, [(x0 + x1) / 2, 0.002, z]),
      part(box(x1 - x0, 0.002, 0.0078), BRICKLIT, [(x0 + x1) / 2, 0.0155, z]),
    );
  };
  wall(-0.145, -0.088);
  wall(-0.032, 0.046);
  wall(0.096, 0.145);
  wall(-0.145, 0.145, -0.103);
  for (const s of [-1, 1])
    out.push(
      part(box(0.0056, 0.0135, 0.107), BRICK, [s * 0.145, 0.002, -0.05]),
      part(box(0.0078, 0.002, 0.107), BRICKLIT, [s * 0.145, 0.0155, -0.05]),
    );
  for (const s of [-1, 1] as const) {
    out.push(part(cut(s), BRICK, [-0.06 + s * 0.0068, 0.002, zw], 0, [1.12, 1.24, 1]));
    // Raised frames on front and back, and a thinner second skin that steps the plan.
    for (const z of [-1, 1])
      out.push(
        part(cut(s), BRICKLIT, [-0.06 + s * 0.0068, 0.002, zw + z * 0.0068], 0, [0.8, 1.16, 0.62]),
        part(box(0.0075, 0.021, 0.0012), BRICK, [-0.06 + s * 0.0145, 0.022, zw + z * 0.0136]),
      );
  }
  out.push(...stairs(0.0125, zw + 0.024, 0.0045, 0.012, 3, BRICKLIT, -0.06, 0.002));
  // The slender roofed gate between its wings.
  const gx = 0.071;
  const body: Prof = [
    [0.0135, 0],
    [0.0135, 0.0042],
    [0.0118, 0.0052],
    [0.0118, 0.0085],
    [0.0092, 0.011],
    [0.0092, 0.0375],
    [0.0106, 0.039],
    [0.0128, 0.0425],
    [0.0128, 0.0445],
    [0.0106, 0.0455],
    [0.0106, 0.0485],
    [0.0118, 0.0505],
    [0.0088, 0.0515],
    [0.0088, 0.0545],
    [0.01, 0.0565],
    [0.007, 0.0575],
    [0.007, 0.0605],
    [0.0082, 0.0625],
    [0.0052, 0.0635],
    [0.0052, 0.0665],
    [0.0062, 0.0685],
    [0.0034, 0.0695],
    [0.0034, 0.073],
    [0.0008, 0.079],
    [0, 0.079],
  ];
  out.push(
    part(faceted(body), BRICK, [gx, 0.002, zw], 0, [1.18, 1.1, 1]),
    part(faceted(body), BRICKLIT, [gx, 0.002, zw], 0, [0.8, 1.08, 1.2]),
    part(box(0.0066, 0.0255, 0.0232), C.shade, [gx, 0.0035, zw]),
    ...stairs(0.01, zw + 0.026, 0.0045, 0.011, 3, BRICKLIT, gx, 0.002),
  );
  for (const s of [-1, 1])
    for (const z of [-1, 1])
      for (let i = 0; i < 4; i++)
        out.push(
          part(cone(0.0016, 0.0052, 4), BRICKLIT, [
            gx + s * (0.013 - i * 0.0022),
            0.051 + i * 0.0066,
            zw + z * (0.0114 - i * 0.0019),
          ]),
        );
  for (const s of [-1, 1])
    out.push(
      part(
        faceted([
          [0.0058, 0],
          [0.0058, 0.018],
          [0.007, 0.02],
          [0.0044, 0.021],
          [0.0044, 0.0245],
          [0, 0.028],
        ]),
        BRICK,
        [gx + s * 0.02, 0.002, zw],
      ),
    );
  // Open halls of the court under shingled roofs.
  const pendopo = (x: number, z: number, w: number, d: number): void => {
    out.push(
      part(box(w, 0.0032, d), BRICKLIT, [x, 0.002, z]),
      ...posts(4, w * 0.8, 0.0052, z + d * 0.38, 0.009, 0.0014, C.wood, x),
      ...posts(4, w * 0.8, 0.0052, z - d * 0.38, 0.009, 0.0014, C.wood, x),
      part(sweptRoof(w * 1.12, d * 1.16, 0.008, 0.8, 0.05), roof, [x, 0.014, z]),
      part(sweptRoof(w * 0.62, d * 0.6, 0.013, 0.6, 0.05), roof, [x, 0.018, z]),
    );
  };
  pendopo(0, -0.062, 0.052, 0.038);
  pendopo(-0.076, -0.052, 0.036, 0.028);
  pendopo(0.08, -0.056, 0.036, 0.028);
  pendopo(-0.11, -0.084, 0.026, 0.018);
  pendopo(0.112, -0.084, 0.026, 0.018);
  // The great pool: brick rim, steps, still water.
  out.push(
    part(box(0.232, 0.0046, 0.072), BRICK, [0, 0, 0.076]),
    part(box(0.222, 0.0049, 0.062), WATER, [0, 0, 0.076]),
    part(box(0.03, 0.0056, 0.0062), BRICKLIT, [0, 0, 0.0425]),
  );
  for (const [x, z, h] of [
    [-0.13, 0.03, 0.046],
    [0.132, 0.032, 0.05],
    [-0.132, 0.104, 0.044],
    [0.13, 0.106, 0.046],
    [0.02, 0.026, 0.038],
    [-0.126, -0.02, 0.042],
    [0.03, -0.09, 0.044],
  ] as const)
    out.push(...palm(x, z, h, x * 70, 0.002));
  out.push(
    ...treeOf(-0.036, -0.09, 0.028, 'round', 0.002),
    ...treeOf(0.116, -0.02, 0.026, 'round', 0.002),
  );
  return out;
}

/** Vat Phou: reservoirs, twin palaces, stair and terraces rising to the shrine under Phou Kao. */
function vatPhou(): Parts {
  const roof: RGB = named([146, 120, 100], S.stone);
  const rock: RGB = [122, 116, 108];
  const out: Parts = [part(box(0.27, 0.002, 0.34), C.grass, [0, 0, 0.018])];
  // The mountain, with the natural pillar on its brow.
  out.push(
    ...put(peak(0.13, 0.125, 5, { rock, foot: JUNGLE, flat: 0.1 }), 0, 0, -0.152),
    ...put(peak(0.066, 0.06, 2, { rock, foot: JUNGLE, flat: 0.1 }), -0.096, 0, -0.124),
    ...put(peak(0.066, 0.064, 8, { rock, foot: JUNGLE, flat: 0.1 }), 0.098, 0, -0.128),
    part(cyl(0.0052, 0.0082, 0.022, 8), rock, [0, 0.112, -0.152]),
    part(new THREE.SphereGeometry(0.0054, 8, 6), rock, [0, 0.134, -0.152]),
  );
  // Seven terraces up the slope and the stair through them.
  const steps = 7;
  const [z0, dz, dy] = [0.026, 0.0118, 0.0066];
  for (let i = 0; i < steps; i++)
    out.push(
      part(box(0.13 - i * 0.009, dy * (i + 1), 0.02), i % 2 ? SAND : C.pale, [
        0,
        0.002,
        z0 - i * dz - 0.01,
      ]),
      part(box(0.128 - i * 0.009, dy * (i + 1) + 0.0006, 0.0104), C.grass, [
        0,
        0.002,
        z0 - i * dz - 0.0072,
      ]),
      part(box(0.0145, dy * (i + 1) + 0.0012, 0.0118), SANDLIT, [0, 0.002, z0 - i * dz - 0.0055]),
      ...stairs(0.0145, z0 - i * dz + 0.0045, dy, 0.0085, 4, SANDLIT, 0, 0.002 + i * dy),
    );
  const [ys, zs] = [0.002 + steps * dy, z0 - steps * dz - 0.016];
  out.push(
    part(box(0.07, ys, 0.045), SAND, [0, 0, zs]),
    part(box(0.034, 0.0165, 0.018), SAND, [0, ys, zs]),
    part(gable(0.038, 0.021, 0.0088), roof, [0, ys + 0.0165, zs]),
    part(box(0.012, 0.0185, 0.009), SANDLIT, [0, ys, zs + 0.012]),
    front(0.0165, 0.0115, 0.0098, SANDLIT, 0, ys + 0.018, zs + 0.012),
    part(box(0.0052, 0.0125, 0.001), C.shade, [0, ys, zs + 0.0167]),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.0038, 0.0095, 0.001), C.shade, [s * 0.0115, ys, zs + 0.0093]),
      front(0.0075, 0.0055, 0.0018, SANDLIT, s * 0.0115, ys + 0.0095, zs + 0.0094),
      ...treeOf(s * 0.028, zs + 0.012, 0.02, 'round', ys),
      ...treeOf(s * 0.019, z0 - 0.026, 0.017, 'round', 0.018),
      ...treeOf(s * 0.021, z0 - 0.052, 0.016, 'round', 0.032),
    );
  // The two palaces: galleries round a court, gabled gates on each side.
  for (const s of [-1, 1]) {
    const [x, z, w, d] = [s * 0.0625, 0.062, 0.088, 0.05];
    out.push(
      part(box(w + 0.012, 0.0036, d + 0.012), named([156, 118, 94], S.stone), [x, 0.002, z]),
    );
    for (const q of [-1, 1]) {
      const zz = z + (q * d) / 2;
      const xx = x + (q * w) / 2;
      out.push(
        part(box(w, 0.0125, 0.0085), SAND, [x, 0.0056, zz]),
        part(gable(w + 0.004, 0.0115, 0.0058), roof, [x, 0.018, zz]),
        part(box(0.0085, 0.0125, d), SAND, [xx, 0.0056, z]),
        part(gable(d + 0.004, 0.0115, 0.0058), roof, [xx, 0.018, z], HALF),
        part(box(0.0145, 0.017, 0.0135), SANDLIT, [x, 0.0056, zz]),
        front(0.019, 0.0115, 0.0145, SANDLIT, x, 0.0222, zz),
        part(box(0.0052, 0.0115, 0.0142), C.shade, [x, 0.0056, zz]),
        part(box(0.0135, 0.017, 0.0145), SANDLIT, [xx, 0.0056, z]),
        part(gable(0.0145, 0.019, 0.0115), SANDLIT, [xx, 0.0222, z]),
        part(box(0.0142, 0.0115, 0.0052), C.shade, [xx, 0.0056, z]),
      );
      for (let i = 0; i < 8; i++) {
        const u = ((i + 0.5) / 8 - 0.5) * w * 0.94;
        if (Math.abs(u) > 0.009)
          out.push(part(box(0.0046, 0.0062, 0.0092), C.shade, [x + u, 0.0084, zz]));
      }
    }
  }
  // The way between stone posts, and the reservoirs.
  out.push(part(box(0.0125, 0.0034, 0.14), SANDLIT, [0, 0, 0.106]));
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1])
      out.push(
        part(box(0.002, 0.0055, 0.002), SAND, [s * 0.0076, 0.002, 0.048 + i * 0.0145]),
        part(cone(0.0016, 0.0032, 5), SANDLIT, [s * 0.0076, 0.0075, 0.048 + i * 0.0145]),
      );
  for (const s of [-1, 1])
    out.push(
      part(box(0.112, 0.0036, 0.062), named([156, 118, 94], S.stone), [s * 0.067, 0, 0.142]),
      part(box(0.106, 0.004, 0.056), WATER, [s * 0.067, 0, 0.142]),
      ...palm(s * 0.122, 0.098, 0.044, s, 0.002),
      ...palm(s * 0.124, 0.176, 0.042, s * 2, 0.002),
      ...treeOf(s * 0.118, 0.028, 0.03, 'round', 0.002),
      ...treeOf(s * 0.096, 0.008, 0.032, 'round', 0.002),
    );
  return out;
}

export const SOUTHEAST_ASIA_MODELS: Readonly<Record<string, MonumentModel>> = {
  ananda_temple: {
    at: 'outside',
    r: 0.105,
    works: { w: 0.076, d: 0.076, h: 0.112, ground: 0.0026 },
    build: ananda,
    replaces: [2],
  },
  borobudur: {
    base: { round: [122, 124, 82] },
    at: 'outside',
    r: 0.155,
    works: { w: 0.118, d: 0.118, h: 0.106, solid: true, ground: 0.0022 },
    build: borobudur,
    replaces: [1],
  },
  cho_hae: {
    base: { round: [84, 116, 62] },
    at: 'outside',
    r: 0.125,
    works: { w: 0.034, d: 0.034, h: 0.1, ground: 0.0256 },
    build: choHae,
  },
  gunung_kawi: {
    base: { round: [128, 134, 84], k: 0.86 },
    at: 'outside',
    r: 0.14,
    works: { w: 0.094, d: 0.014, h: 0.06, ground: 0.0096, z: -0.004 },
    build: gunungKawi,
  },
  muaro_jambi: {
    at: 'outside',
    r: 0.14,
    works: { w: 0.094, d: 0.062, h: 0.092, ground: 0.0029, z: -0.012 },
    build: muaroJambi,
  },
  my_son: {
    base: { round: [84, 116, 62], k: 0.94 },
    at: 'outside',
    r: 0.145,
    works: { w: 0.074, d: 0.044, h: 0.11, ground: 0.0031, z: 0.012 },
    build: mySon,
  },
  prang_sam_yot: {
    at: 'centre',
    r: 0.1,
    works: { w: 0.072, d: 0.026, h: 0.12, ground: 0.0087 },
    build: prangSamYot,
  },
  shwedagon: {
    base: { round: [84, 116, 62] },
    at: 'centre',
    r: 0.125,
    works: { w: 0.05, d: 0.05, h: 0.118, ground: 0.0266 },
    build: shwedagon,
    replaces: [0],
  },
  trowulan: {
    at: 'outside',
    r: 0.155,
    works: { w: 0.096, d: 0.03, h: 0.096, ground: 0.0027, x: 0.004, z: 0.004 },
    build: trowulan,
  },
  vat_phou: {
    at: 'outside',
    r: 0.185,
    works: { w: 0.112, d: 0.096, h: 0.078, ground: 0.004, z: 0.004 },
    build: vatPhou,
  },
};
