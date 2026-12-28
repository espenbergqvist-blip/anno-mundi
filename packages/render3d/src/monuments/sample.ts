/** The first six monument models (the style sample of Phase 19). */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, hip, lathe, part, type RGB } from '../geometry.ts';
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
  type Works,
} from './kit.ts';

export interface MonumentModel {
  /** Where it stands: in the town, before its gates, or on the shore. */
  at: 'centre' | 'inside' | 'outside' | 'shore';
  /** Half the room it needs. */
  r: number;
  works: Works;
  build: () => Parts;
  /** What fills the slope beneath it: a square terrace unless told otherwise. */
  base?: { round: RGB; k?: number };
  /** Stands out in the water, not on the bank. */
  sea?: boolean;
  /** Which of the town's old famous buildings (by their order in landmarks.ts) it stands in for. */
  replaces?: readonly number[];
}

const TAU = Math.PI * 2;

/** Pisa: eight storeys of marble arcades, leaning, on their sunken pavement. */
function leaningTower(): Parts {
  const t: Parts = [];
  const shade: RGB = [120, 108, 92];
  const ring = (y: number, r: number, h: number, c: RGB = MARBLE) =>
    t.push(part(cyl(r, r, h, 24), c, [0, y, 0]));
  ring(0, 0.0205, 0.003, C.pale);
  ring(0.003, 0.0178, 0.022);
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * TAU;
    t.push(
      part(
        box(0.0042, 0.013, 0.002),
        shade,
        [Math.sin(a) * 0.0172, 0.005, Math.cos(a) * 0.0172],
        a,
      ),
    );
    t.push(
      part(cyl(0.0009, 0.0011, 0.019, 5), MARBLE, [
        Math.sin(a + 0.21) * 0.0186,
        0.003,
        Math.cos(a + 0.21) * 0.0186,
      ]),
    );
  }
  t.push(part(box(0.0052, 0.0105, 0.002), C.wood, [0, 0.003, 0.0174]));
  ring(0.025, 0.0202, 0.0022);
  for (let k = 0; k < 6; k++) {
    const y = 0.0272 + k * 0.0142;
    ring(y, 0.0142, 0.0126, C.cream);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      t.push(
        part(cyl(0.0008, 0.0009, 0.0092, 5), MARBLE, [
          Math.sin(a) * 0.0184,
          y,
          Math.cos(a) * 0.0184,
        ]),
      );
      if (i % 2)
        t.push(
          part(
            box(0.0024, 0.006, 0.0012),
            shade,
            [Math.sin(a) * 0.0139, y, Math.cos(a) * 0.0139],
            a,
          ),
        );
    }
    ring(y + 0.0092, 0.0193, 0.0026);
    ring(y + 0.0118, 0.0204, 0.0022, k % 2 ? MARBLE : C.pale);
  }
  const yb = 0.1124;
  ring(yb, 0.0142, 0.0178);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    t.push(
      part(
        box(0.0056, 0.0112, 0.0016),
        C.shade,
        [Math.sin(a) * 0.0136, yb + 0.002, Math.cos(a) * 0.0136],
        a,
      ),
    );
    t.push(
      part(cyl(0.0009, 0.0011, 0.015, 5), MARBLE, [
        Math.sin(a + 0.39) * 0.0146,
        yb,
        Math.cos(a + 0.39) * 0.0146,
      ]),
    );
  }
  ring(yb + 0.0178, 0.0156, 0.0022);
  ring(yb + 0.02, 0.0128, 0.0016, C.pale);
  t.push(
    part(cyl(0.0004, 0.0005, 0.018, 4), C.wood, [0, yb + 0.021, 0]),
    part(box(0.009, 0.005, 0.0005), C.lacquer, [0.0046, yb + 0.033, 0]),
  );
  const lean = new THREE.Matrix4().makeRotationZ(-0.094);
  for (const g of t) g.applyMatrix4(lean);
  return [
    part(cyl(0.05, 0.05, 0.0016, 28), C.grass, [0, 0, 0]),
    part(cyl(0.029, 0.03, 0.0026, 28), C.court, [0, 0, 0]),
    part(box(0.012, 0.0022, 0.03), C.court, [0, 0, 0.036]),
    ...t,
    ...treeOf(-0.036, -0.018, 0.026, 'cypress'),
    ...treeOf(-0.04, 0.004, 0.022, 'cypress'),
    ...treeOf(0.038, -0.02, 0.024, 'cypress'),
  ];
}

/** Giza: the Great Pyramid in its casing, its temple and causeway, its fellows and the Sphinx. */
function greatPyramid(): Parts {
  const casing: RGB = [222, 206, 170];
  const old: RGB = named([206, 176, 124], S.stone);
  const out: Parts = [
    part(cyl(0.2, 0.206, 0.0018, 36), [200, 172, 126], [0, 0, 0.014], 0, [1.06, 1, 0.86]),
  ];
  // Smooth casing in courses; each stands a hair behind the one below, so the joints catch light.
  const pyr = (w: number, h: number, n: number, c: RGB, x: number, z: number) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [1 - i / n, 1 - (i + 1) / n + 0.006];
      const g = new THREE.CylinderGeometry(b * Math.SQRT1_2, a * Math.SQRT1_2, 1, 4, 1);
      g.rotateY(Math.PI / 4);
      g.translate(0, 0.5, 0);
      out.push(
        part(
          g,
          i % 2 ? c : ([c[0] - 7, c[1] - 8, c[2] - 10] as const),
          [x, 0.0016 + (h * i) / n, z],
          0,
          [w, h / n, w],
        ),
      );
    }
  };
  pyr(0.2, 0.127, 20, casing, 0, 0);
  out.push(part(hip(0.0106, 0.0106, 0.0068), C.gold, [0, 0.1216, 0]));
  pyr(0.09, 0.057, 9, old, -0.146, -0.088);
  pyr(0.052, 0.034, 6, old, -0.168, 0.012);
  // The queens' small pyramids and the rows of tombs.
  for (let i = 0; i < 3; i++) pyr(0.026, 0.016, 4, old, 0.134, -0.045 + i * 0.034);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      out.push(
        part(box(0.013, 0.005, 0.0075), old, [0.142 + (j % 3) * 0.018, 0.0018, 0.058 + i * 0.012]),
      );
  // The wall around it, the temple and the long causeway.
  for (const s of [-1, 1])
    out.push(
      part(box(0.224, 0.005, 0.0026), C.pale, [0, 0.0018, s * 0.112]),
      part(box(0.0026, 0.005, 0.224), C.pale, [s * 0.112, 0.0018, 0]),
    );
  out.push(
    part(box(0.034, 0.008, 0.02), C.pale, [0.02, 0.0018, 0.124]),
    part(box(0.026, 0.0004, 0.012), C.shade, [0.02, 0.0099, 0.124]),
  );
  out.push(part(box(0.008, 0.0034, 0.04), C.pale, [0.02, 0.0018, 0.15]));
  // The Sphinx, looking east.
  const lion: RGB = named([196, 160, 112], S.stone);
  out.push(
    part(box(0.038, 0.009, 0.012), lion, [-0.075, 0.0018, 0.142]),
    part(box(0.02, 0.0042, 0.0036), lion, [-0.05, 0.0018, 0.1378]),
    part(box(0.02, 0.0042, 0.0036), lion, [-0.05, 0.0018, 0.1462]),
    part(box(0.009, 0.013, 0.0095), lion, [-0.06, 0.009, 0.142]),
    part(cone(0.0088, 0.009, 4), lion, [-0.0605, 0.0128, 0.142], Math.PI / 4),
  );
  return out;
}

/** Lalibela: the cross-shaped church standing in its pit, cut from the hill's red rock. */
function lalibela(): Parts {
  const rock: RGB = [142, 98, 78];
  const cut: RGB = named([154, 104, 82], S.stone);
  const lit: RGB = [188, 136, 110];
  const out: Parts = [];
  const H = 0.034;
  const [a, b] = [0.066, 0.108];
  // The hill: a rough, sloping mass around a square pit.
  const N = 32;
  const edge = (i: number): [number, number] => {
    const t = (i / N) * TAU;
    const k = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t)));
    return [Math.cos(t) * k, Math.sin(t) * k];
  };
  const top: [number, number, number][] = [];
  const slope: [number, number, number][] = [];
  const pit: [number, number, number][] = [];
  const P = (i: number, r: number, y: number): [number, number, number] => {
    const [x, z] = edge(i % N);
    return [x * r, y, z * r];
  };
  const far = (i: number): [number, number, number] => {
    const t = ((i % N) / N) * TAU;
    const r = 0.166 + 0.01 * Math.sin((i % N) * 1.2) + 0.005 * Math.sin((i % N) * 2.9);
    return [Math.cos(t) * r, 0, Math.sin(t) * r];
  };
  const mid = (i: number): [number, number, number] => {
    const t = ((i % N) / N) * TAU;
    const r = b + 0.005 * Math.sin((i % N) * 1.3);
    return [Math.cos(t) * r, H - 0.007 + 0.002 * Math.sin((i % N) * 1.7), Math.sin(t) * r];
  };
  for (let i = 0; i < N; i++) {
    top.push(P(i, a, H), mid(i + 1), mid(i), P(i, a, H), P(i + 1, a, H), mid(i + 1));
    slope.push(mid(i), mid(i + 1), far(i + 1), mid(i), far(i + 1), far(i));
    pit.push(
      P(i, a, H),
      P(i, a * 0.92, 0.002),
      P(i + 1, a * 0.92, 0.002),
      P(i, a, H),
      P(i + 1, a * 0.92, 0.002),
      P(i + 1, a, H),
    );
  }
  out.push(part(mesh(top), [150, 118, 90]), part(mesh(slope), rock), part(mesh(pit), cut));
  out.push(part(box(a * 2, 0.002, a * 2), [164, 122, 98], [0, 0, 0]));
  // The way down: a trench through the front of the hill.
  out.push(
    part(box(0.012, 0.016, 0.0012), C.shade, [-0.036, 0.002, a * 0.935]),
    ...stairs(0.012, 0.128, 0.0135, 0.052, 9, lit, -0.036, H - 0.0125),
  );
  // The church, a hair higher than the rim so its cross reads from afar.
  const h = H + 0.01;
  const [L1, W1] = [0.064, 0.027];
  const cross = (k: number, y: number, hh: number, c: RGB, dy = 0) => {
    out.push(
      part(box(L1 * k + dy, hh, W1 * k + dy), c, [0, y, 0]),
      part(box(W1 * k + dy, hh, L1 * k + dy), c, [0, y, 0]),
    );
  };
  cross(1, 0.002, 0.003, lit, 0.012);
  cross(1, 0.005, 0.003, cut, 0.006);
  cross(1, 0.008, h - 0.008, cut);
  for (const y of [0.0185, 0.031]) cross(1, y, 0.0014, lit, 0.0014);
  cross(1.02, h, 0.0016, lit);
  cross(0.88, h + 0.0002, 0.0018, rock);
  cross(0.72, h + 0.0016, 0.0016, lit);
  cross(0.54, h + 0.002, 0.0016, rock);
  cross(0.36, h + 0.0032, 0.0014, lit);
  // Windows and the door on every face of the four arms.
  for (let q = 0; q < 4; q++) {
    const r = (q * Math.PI) / 2;
    const face: Parts = [];
    for (const s of [-1, 1]) {
      face.push(
        part(box(0.0046, 0.0075, 0.001), C.shade, [s * 0.0066, 0.0215, L1 / 2]),
        part(box(0.004, 0.0055, 0.001), C.shade, [s * 0.0066, 0.0345, L1 / 2]),
      );
      for (const z of [0.0205])
        face.push(
          part(box(0.001, 0.0075, 0.0046), C.shade, [s * (W1 / 2), 0.0208, z]),
          part(box(0.001, 0.0055, 0.004), C.shade, [s * (W1 / 2), 0.0345, z]),
        );
    }
    if (q !== 2)
      face.push(
        part(box(0.0062, 0.0098, 0.0012), C.shade, [0, 0.008, L1 / 2]),
        ...stairs(0.012, L1 / 2 + 0.013, 0.006, 0.013, 3, lit, 0, 0.002),
      );
    out.push(...put(face, 0, 0, 0, r));
  }
  out.push(
    ...treeOf(-0.086, -0.05, 0.03, 'cypress', H - 0.007),
    ...treeOf(0.09, -0.03, 0.026, 'round', H - 0.008),
    ...treeOf(0.076, 0.062, 0.028, 'cypress', H - 0.007),
    ...treeOf(-0.092, 0.03, 0.022, 'round', H - 0.008),
  );
  return out;
}

const LOTUS = (() => {
  // A lotus-bud tower: crowned tiers that swell and close.
  const pts: [number, number][] = [[0, 0]];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const r = Math.sqrt(1 - t ** 2.1);
    pts.push([r, t], [r * 1.07, t + 0.026], [r * 0.93, t + 0.05]);
  }
  pts.push([0.16, 1], [0.05, 1.05], [0.03, 1.16], [0, 1.18]);
  return lathe(pts, 14);
})();

/** Angkor Wat: moat, causeway, three galleried terraces and five lotus towers. */
function angkorWat(): Parts {
  const st: RGB = named([176, 158, 128], S.stone);
  const lt: RGB = named([198, 180, 148], S.stone);
  const roof: RGB = named([138, 126, 108], S.stone);
  const laterite: RGB = named([150, 108, 84], S.stone);
  const out: Parts = [];
  // Bank, moat, island.
  out.push(
    part(box(0.47, 0.003, 0.41), laterite, [0, 0, 0]),
    part(box(0.452, 0.0036, 0.392), WATER, [0, 0, 0]),
  );
  out.push(
    part(box(0.372, 0.006, 0.312), laterite, [0, 0, 0]),
    part(box(0.366, 0.0066, 0.306), C.grass, [0, 0, 0]),
  );
  const gallery = (
    w: number,
    d: number,
    y: number,
    h: number,
    cz: number,
    posters: number,
  ): void => {
    for (const s of [-1, 1]) {
      for (const [along, len, off] of [
        ['x', w, d],
        ['z', d, w],
      ] as const) {
        const at = (u: number, v: number): [number, number, number] =>
          along === 'x' ? [u, y, cz + v] : [v, y, cz + u];
        const rot = along === 'x' ? 0 : Math.PI / 2;
        out.push(part(box(len, h, 0.004), C.shade, at(0, (s * off) / 2 - s * 0.003), rot));
        out.push(
          part(
            gable(len + 0.012, 0.0145, 0.0062),
            roof,
            [
              at(0, 0)[0] + (along === 'z' ? (s * off) / 2 : 0),
              y + h,
              cz + (along === 'x' ? (s * off) / 2 : 0),
            ],
            rot,
          ),
        );
        const n = Math.round((posters * len) / w);
        for (let i = 0; i < n; i++) {
          const p = at(((i + 0.5) / n - 0.5) * len, (s * off) / 2 + s * 0.0045);
          out.push(part(box(0.0022, h, 0.0022), lt, p));
        }
      }
    }
  };
  const lotus = (x: number, z: number, y: number, r: number, h: number): void => {
    out.push(
      part(box(r * 2.1, h * 0.16, r * 2.1), st, [x, y, z]),
      part(box(r * 2.9, h * 0.12, r * 1.1), st, [x, y, z]),
      part(box(r * 1.1, h * 0.12, r * 2.9), st, [x, y, z]),
    );
    for (let q = 0; q < 4; q++) {
      const a = (q * Math.PI) / 2;
      out.push(
        part(
          gable(r * 0.8, r * 1.1, h * 0.09),
          lt,
          [x + Math.sin(a) * r * 1.08, y + h * 0.12, z + Math.cos(a) * r * 1.08],
          a + Math.PI / 2,
        ),
      );
      out.push(
        part(
          box(r * 0.5, h * 0.1, 0.001),
          C.shade,
          [x + Math.sin(a) * r * 1.46, y, z + Math.cos(a) * r * 1.46],
          a,
        ),
      );
    }
    out.push(
      part(LOTUS, st, [x, y + h * 0.14, z], 0, [r, h * 0.76, r]),
      part(cone(r * 0.12, h * 0.08, 6), C.gold, [x, y + h * 0.99, z]),
    );
  };
  const cz = -0.03;
  const wall = 0.0066;
  out.push(part(box(0.232, 0.007, 0.194), laterite, [0, wall, cz]));
  gallery(0.214, 0.176, wall + 0.007, 0.0115, cz, 34);
  out.push(part(box(0.146, 0.021, 0.126), st, [0, wall, cz - 0.008]));
  gallery(0.132, 0.112, wall + 0.021, 0.0105, cz - 0.008, 22);
  // The steep third terrace.
  for (let i = 0; i < 4; i++)
    out.push(
      part(box(0.092 - i * 0.004, 0.0085, 0.092 - i * 0.004), i % 2 ? lt : st, [
        0,
        wall + 0.021 + i * 0.0085,
        cz - 0.01,
      ]),
    );
  for (let q = 0; q < 4; q++)
    out.push(
      ...put(
        stairs(0.012, 0.056, 0.033, 0.014, 8, lt, 0, wall + 0.021),
        0,
        0,
        cz - 0.01,
        (q * Math.PI) / 2,
      ),
    );
  const y3 = wall + 0.055;
  gallery(0.07, 0.07, y3, 0.009, cz - 0.01, 13);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) lotus(sx * 0.035, cz - 0.01 + sz * 0.035, y3, 0.0112, 0.05);
  out.push(part(box(0.03, 0.012, 0.03), st, [0, y3, cz - 0.01]));
  lotus(0, cz - 0.01, y3 + 0.01, 0.0165, 0.082);
  // Corner towers and gates of the lower galleries.
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      lotus(sx * 0.066, cz - 0.008 + sz * 0.056, wall + 0.021, 0.0072, 0.03);
      out.push(
        part(box(0.018, 0.017, 0.018), st, [sx * 0.107, wall + 0.007, cz + sz * 0.088]),
        part(hip(0.02, 0.02, 0.01), roof, [sx * 0.107, wall + 0.024, cz + sz * 0.088]),
      );
    }
  const front = cz + 0.088;
  out.push(
    part(box(0.022, 0.02, 0.022), st, [0, wall + 0.007, front]),
    part(gable(0.026, 0.024, 0.009), lt, [0, wall + 0.027, front], Math.PI / 2),
    part(box(0.008, 0.014, 0.001), C.shade, [0, wall + 0.007, front + 0.0114]),
  );
  out.push(...stairs(0.02, front + 0.024, 0.0075, 0.014, 4, lt, 0, wall));
  // The outer wall with its western gate, the causeway over the moat, libraries and pools.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.35, 0.0075, 0.004), laterite, [0, wall, s * 0.145]),
      part(box(0.004, 0.0075, 0.29), laterite, [s * 0.175, wall, 0]),
    );
    out.push(
      part(box(0.018, 0.011, 0.011), st, [s * 0.05, wall, 0.1]),
      part(gable(0.02, 0.013, 0.006), roof, [s * 0.05, wall + 0.011, 0.1]),
    );
    out.push(part(box(0.032, 0.0008, 0.018), WATER, [s * 0.045, wall, 0.122]));
    lotus(s * 0.028, 0.145, wall, 0.008, 0.026);
  }
  lotus(0, 0.145, wall, 0.0098, 0.034);
  out.push(
    part(box(0.084, 0.012, 0.012), st, [0, wall, 0.145]),
    part(gable(0.088, 0.016, 0.007), roof, [0, wall + 0.012, 0.145]),
  );
  out.push(part(box(0.0135, 0.0095, 0.17), lt, [0, 0, 0.135]));
  for (const s of [-1, 1])
    for (let i = 0; i < 16; i++)
      out.push(part(box(0.0014, 0.0036, 0.0014), st, [s * 0.0062, 0.0095, 0.056 + i * 0.0105]));
  for (const [x, z, h] of [
    [-0.14, 0.1, 0.05],
    [-0.15, 0.06, 0.044],
    [0.142, 0.106, 0.052],
    [0.152, 0.05, 0.046],
    [-0.152, -0.11, 0.05],
    [0.15, -0.1, 0.048],
    [0.12, 0.12, 0.04],
    [-0.12, 0.124, 0.042],
  ] as const)
    out.push(...palm(x, z, h, x * 40, wall));
  return out;
}

/** Beijing: the walled palace in its moat, its halls in line on marble terraces. */
function forbiddenCity(): Parts {
  const gold: RGB = named([214, 158, 48], S.tiles);
  const red: RGB = [158, 46, 36];
  const wallRed: RGB = [150, 62, 48];
  const post: RGB = [176, 50, 38];
  const brick: RGB = named([150, 142, 130], S.brick);
  const out: Parts = [];
  const [W, D] = [0.27, 0.37];
  out.push(
    part(box(W + 0.066, 0.003, D + 0.066), C.court, [0, 0, 0]),
    part(box(W + 0.054, 0.0036, D + 0.054), WATER, [0, 0, 0]),
    part(box(W + 0.016, 0.0056, D + 0.016), brick, [0, 0, 0]),
    part(box(W - 0.008, 0.0062, D - 0.008), C.court, [0, 0, 0]),
  );
  const y0 = 0.0056;
  const hall = (
    x: number,
    z: number,
    y: number,
    w: number,
    d: number,
    h: number,
    o: { two?: boolean; bays?: number; rot?: number } = {},
  ): void => {
    const p: Parts = [part(box(w, h, d), red, [0, 0, 0])];
    const n = o.bays ?? Math.max(3, Math.round(w / 0.008));
    for (const s of [-1, 1]) {
      p.push(...posts(n + 1, w, 0, s * (d / 2 + 0.0016), h, 0.0018, post));
      for (let i = 0; i < n; i++)
        p.push(
          part(box((w / n) * 0.62, h * 0.72, 0.0008), i === (n - 1) / 2 ? C.shade : C.wood, [
            ((i + 0.5) / n - 0.5) * w,
            0,
            s * (d / 2 + 0.0004),
          ]),
        );
    }
    p.push(part(box(w + 0.003, h * 0.1, d + 0.005), C.turquoise, [0, h * 0.9, 0]));
    if (o.two) {
      p.push(
        part(sweptRoof(w * 1.2, d * 1.5, h * 0.42, 0.8, 0.5), gold, [0, h, 0]),
        part(box(w * 0.88, h * 0.38, d * 0.78), red, [0, h * 1.12, 0]),
        part(box(w * 0.89, h * 0.1, d * 0.82), C.turquoise, [0, h * 1.42, 0]),
      );
      p.push(
        part(sweptRoof(w * 1.08, d * 1.24, h * 0.92, 0.62, 0.24), gold, [0, h * 1.5, 0]),
        part(box(w * 0.68, h * 0.07, 0.0022), C.gold, [0, h * 2.38, 0]),
      );
    } else
      p.push(
        part(sweptRoof(w * 1.18, d * 1.46, h * 0.86, 0.66, 0.24), gold, [0, h, 0]),
        part(box(w * 0.8, h * 0.08, 0.002), C.gold, [0, h * 1.82, 0]),
      );
    out.push(...put(p, x, y, z, o.rot ?? 0));
  };
  // Walls, corner towers, gates.
  const wh = 0.0165;
  for (const s of [-1, 1]) {
    out.push(
      part(box(W, wh, 0.009), wallRed, [0, y0, (s * D) / 2]),
      part(box(0.009, wh, D), wallRed, [(s * W) / 2, y0, 0]),
    );
    out.push(
      part(box(W, 0.0018, 0.0102), brick, [0, y0 + wh, (s * D) / 2]),
      part(box(0.0102, 0.0018, D), brick, [(s * W) / 2, y0 + wh, 0]),
    );
    for (const t of [-1, 1]) {
      const [x, z] = [(s * W) / 2, (t * D) / 2];
      out.push(part(box(0.017, wh + 0.003, 0.017), brick, [x, y0, z]));
      hall(x, z, y0 + wh + 0.003, 0.0125, 0.0125, 0.007, { two: true, bays: 3 });
      out.push(part(cone(0.0012, 0.004, 6), C.gold, [x, y0 + wh + 0.0195, z]));
    }
    // East and west gates.
    out.push(part(box(0.016, wh + 0.002, 0.03), brick, [(s * W) / 2, y0, 0.11]));
    hall((s * W) / 2, 0.11, y0 + wh + 0.002, 0.024, 0.012, 0.008, { bays: 5, rot: Math.PI / 2 });
  }
  // The Meridian Gate: a U of high wall with five pavilions.
  const zg = D / 2;
  out.push(
    part(box(0.086, 0.021, 0.02), wallRed, [0, y0, zg]),
    part(box(0.088, 0.0018, 0.022), brick, [0, y0 + 0.021, zg]),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.017, 0.021, 0.05), wallRed, [s * 0.036, y0, zg + 0.028]),
      part(box(0.019, 0.0018, 0.052), brick, [s * 0.036, y0 + 0.021, zg + 0.028]),
    );
    for (const z of [0, 0.046])
      hall(s * 0.036, zg + z, y0 + 0.0228, 0.0125, 0.0125, 0.0065, { two: true, bays: 3 });
  }
  hall(0, zg, y0 + 0.0228, 0.046, 0.0145, 0.0095, { two: true, bays: 9 });
  for (const x of [-0.013, 0, 0.013])
    out.push(part(box(0.0065, 0.0125, 0.0212), C.shade, [x, y0, zg]));
  out.push(part(box(0.016, 0.004, 0.036), C.lime, [0, 0, zg + 0.026]));
  // Golden Water stream and its five bridges, then the Gate of Supreme Harmony.
  out.push(part(box(W * 0.8, 0.0008, 0.006), WATER, [0, y0 + 0.0004, 0.145]));
  for (let i = -2; i <= 2; i++)
    out.push(part(box(0.0048, 0.0022, 0.011), C.lime, [i * 0.0105, y0, 0.145]));
  out.push(part(box(0.07, 0.004, 0.024), C.lime, [0, y0, 0.112]));
  hall(0, 0.112, y0 + 0.004, 0.056, 0.0145, 0.0095, { two: true, bays: 9 });
  // Three marble terraces, waisted, with the three great halls.
  for (let i = 0; i < 3; i++) {
    const k = i * 0.0075;
    out.push(
      part(box(0.104 - k * 2, 0.0052, 0.058 - k), C.lime, [0, y0 + i * 0.0052, 0.036]),
      part(box(0.066 - k * 2, 0.0052, 0.13 - k), C.lime, [0, y0 + i * 0.0052, -0.012]),
      part(box(0.088 - k * 2, 0.0052, 0.034 - k), C.lime, [0, y0 + i * 0.0052, -0.062]),
    );
    out.push(
      part(box(0.1044 - k * 2, 0.0009, 0.0584 - k), C.stone, [0, y0 + i * 0.0052 + 0.0032, 0.036]),
    );
  }
  const y1 = y0 + 0.0156;
  for (const x of [-0.021, 0, 0.021])
    out.push(...stairs(x ? 0.0085 : 0.0125, 0.077, 0.0156, 0.013, 9, MARBLE, x, y0));
  hall(0, 0.033, y1, 0.073, 0.029, 0.0155, { two: true, bays: 11 });
  hall(0, -0.018, y1, 0.02, 0.02, 0.0105, { bays: 5 });
  hall(0, -0.062, y1, 0.054, 0.0185, 0.0125, { two: true, bays: 9 });
  // The inner court and the emperor's garden.
  out.push(part(box(0.05, 0.004, 0.056), C.lime, [0, y0, -0.122]));
  hall(0, -0.106, y0 + 0.004, 0.036, 0.0145, 0.009, { two: true, bays: 7 });
  hall(0, -0.138, y0 + 0.004, 0.032, 0.0125, 0.008, { two: true, bays: 7 });
  for (const s of [-1, 1]) {
    // Long side halls and the many courts of the east and west palaces.
    for (const z of [0.108, 0.07])
      hall(s * 0.082, z - 0.02, y0 + 0.001, 0.034, 0.0105, 0.0085, { rot: Math.PI / 2, bays: 7 });
    for (let i = 0; i < 4; i++)
      for (const x of [0.058, 0.092])
        hall(s * x, -0.066 - i * 0.027, y0, 0.023, 0.0095, 0.0066, { bays: 5 });
    out.push(
      part(box(0.0022, 0.0078, 0.18), wallRed, [s * 0.112, y0, -0.07]),
      part(box(0.0022, 0.0078, 0.09), wallRed, [s * 0.04, y0, -0.12]),
    );
    for (const [x, z] of [
      [0.02, -0.164],
      [0.044, -0.168],
      [0.07, -0.166],
    ] as const)
      out.push(...treeOf(s * x, z, 0.015, 'round', y0));
  }
  hall(0, -D / 2, y0 + wh + 0.0018, 0.03, 0.011, 0.0085, { two: true, bays: 7 });
  return out;
}

/** Nan Madol: islets walled with basalt logs on the reef, canals between them, the royal tomb. */
function nanMadol(): Parts {
  const tones: RGB[] = [
    [96, 100, 108],
    [112, 116, 122],
    [82, 86, 95],
    [104, 104, 106],
  ];
  const coral: RGB = [206, 194, 160];
  const thatch: RGB = named([172, 140, 88], S.thatch);
  const out: Parts = [];
  const logGeo = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1);
  logGeo.rotateZ(Math.PI / 2);
  let n = 0;
  const log = (
    x: number,
    y: number,
    z: number,
    len: number,
    t: number,
    along: 'x' | 'z',
    tilt = 0,
  ) => {
    n++;
    out.push(
      part(
        logGeo,
        tones[(n * 7) % 4]!,
        [x, y + t / 2, z],
        along === 'x' ? 0 : Math.PI / 2,
        [len, t, t],
        0,
        tilt,
      ),
    );
  };
  /** A wall of crossed logs: stretchers along it, headers across; the ends rise. */
  const wall = (
    x: number,
    z: number,
    len: number,
    rows: number,
    along: 'x' | 'z',
    t = 0.0044,
    sweep = 0,
  ) => {
    for (let i = 0; i < rows; i++) {
      const y = i * t * 0.94;
      if (i % 2 === 0) {
        const k = Math.max(1, Math.round(len / 0.036));
        for (let j = 0; j < k; j++) {
          const u = ((j + 0.5) / k - 0.5) * len;
          for (const s of [-1, 1])
            log(
              along === 'x' ? x + u : x + s * t * 0.5,
              y,
              along === 'x' ? z + s * t * 0.5 : z + u,
              len / k,
              t,
              along,
            );
        }
      } else {
        const k = Math.max(2, Math.round(len / (t * 1.5)));
        for (let j = 0; j < k; j++) {
          const u = ((j + 0.5) / k - 0.5) * len;
          n++;
          out.push(
            part(
              box(along === 'x' ? t : t * 2.2, t, along === 'x' ? t * 2.2 : t),
              tones[(n * 7) % 4]!,
              [along === 'x' ? x + u : x, y, along === 'x' ? z : z + u],
            ),
          );
        }
      }
    }
    for (let i = 0; i < sweep; i++)
      for (const s of [-1, 1]) {
        const l = len * (0.3 - i * 0.055);
        const u = s * (len / 2 - l / 2 + 0.002 * i);
        for (const q of [-0.5, 0.5])
          log(
            along === 'x' ? x + u : x + q * t,
            (rows + i) * t * 0.94,
            along === 'x' ? z + q * t : z + u,
            l,
            t,
            along,
            along === 'x' ? s * 0.07 : 0,
          );
      }
  };
  const islet = (x: number, z: number, w: number, d: number, rows = 3) => {
    const h = rows * 0.0041;
    out.push(part(box(w, h + 0.0006, d), coral, [x, 0, z]));
    wall(x, z + d / 2, w + 0.006, rows, 'x');
    wall(x, z - d / 2, w + 0.006, rows, 'x');
    wall(x - w / 2, z, d, rows, 'z');
    wall(x + w / 2, z, d, rows, 'z');
    return h;
  };
  const house = (x: number, z: number, y: number, w: number, rot = 0) =>
    out.push(
      ...put(
        [
          ...posts(4, w * 0.9, 0, 0.008, 0.007, 0.0014, C.wood),
          ...posts(4, w * 0.9, 0, -0.008, 0.007, 0.0014, C.wood),
          part(box(w * 0.8, 0.006, 0.011), C.wood, [0, 0, 0]),
          part(sweptRoof(w * 1.24, 0.03, 0.0175, 0.92, 0.35), thatch, [0, 0.0065, 0]),
        ],
        x,
        y,
        z,
        rot,
      ),
    );
  // Lagoon over the reef, paler near the walls.
  out.push(
    part(cyl(0.2, 0.202, 0.0014, 40), coral, [0, 0, 0], 0, [1.08, 1, 0.84]),
    part(cyl(0.194, 0.194, 0.002, 40), WATER, [0, 0, 0], 0, [1.08, 1, 0.84]),
    part(box(0.17, 0.0024, 0.15), [92, 146, 146], [0, 0, 0]),
  );
  // The royal tomb islet: high outer walls with sweeping corners, an inner wall and the crypt.
  const y = islet(0, 0, 0.142, 0.122);
  const base = out.length;
  const [w, d] = [0.112, 0.094];
  for (const s of [-1, 1]) wall(s * (w / 4 + 0.007), d / 2, w / 2 - 0.014, 7, 'x', 0.0044, 0);
  wall(0, -d / 2, w, 7, 'x', 0.0044, 3);
  wall(-w / 2, 0, d, 7, 'z', 0.0044, 3);
  wall(w / 2, 0, d, 7, 'z', 0.0044, 3);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      log(
        s * (w / 2 - 0.013 + i * 0.002),
        (7 + i) * 0.00414,
        d / 2,
        0.026 - i * 0.004,
        0.0044,
        'x',
        s * 0.07,
      );
  const [iw, id] = [0.056, 0.046];
  for (const s of [-1, 1]) wall(s * (iw / 4 + 0.005), id / 2, iw / 2 - 0.01, 4, 'x', 0.0038);
  wall(0, -id / 2, iw, 4, 'x', 0.0038);
  wall(-iw / 2, 0, id, 4, 'z', 0.0038);
  wall(iw / 2, 0, id, 4, 'z', 0.0038);
  for (let i = 0; i < 6; i++) log(0, 0.0065, -0.009 + i * 0.0036, 0.024, 0.004, 'x');
  for (const s of [-1, 1]) wall(s * 0.0105, 0, 0.022, 2, 'z', 0.0034);
  for (let i = base; i < out.length; i++) out[i]!.translate(0, y, 0);
  out.push(...stairs(0.02, 0.078, y, 0.018, 3, tones[1]!, 0, 0));
  // The lesser islets with their houses, and the canals left between them.
  for (const [x, z, iwid, idep] of [
    [-0.128, -0.05, 0.064, 0.05],
    [-0.13, 0.034, 0.056, 0.06],
    [0.128, -0.056, 0.06, 0.046],
    [0.132, 0.022, 0.058, 0.066],
    [-0.046, -0.108, 0.066, 0.04],
    [0.05, -0.108, 0.07, 0.038],
    [-0.066, 0.112, 0.062, 0.04],
    [0.072, 0.114, 0.066, 0.038],
  ] as const) {
    const top = islet(x, z, iwid, idep, 2);
    house(x + iwid * 0.1, z, top, 0.032, idep > iwid ? Math.PI / 2 : 0);
    out.push(
      ...palm(
        x - iwid * 0.36,
        z + idep * 0.26,
        0.04 + ((Math.abs(x * 1000) * 7) % 10) * 0.001,
        x * 50,
        top,
      ),
      ...palm(x + iwid * 0.4, z - idep * 0.3, 0.036, z * 40, top),
    );
  }
  // Canoes.
  for (const [x, z, r] of [
    [0.02, 0.092, 0.2],
    [-0.087, 0.0, 1.5],
    [0.006, 0.142, -0.3],
  ] as const)
    out.push(
      ...put(
        [
          part(
            new THREE.SphereGeometry(1, 8, 4, 0, TAU, Math.PI / 2, Math.PI / 2),
            C.wood,
            [0, 0.0042, 0],
            0,
            [0.012, 0.0028, 0.0022],
          ),
          part(box(0.012, 0.0008, 0.0008), C.wood, [0, 0.003, 0.0065]),
          part(box(0.0007, 0.0007, 0.0068), C.wood, [0.004, 0.0042, 0.0034]),
          part(box(0.0007, 0.0007, 0.0068), C.wood, [-0.004, 0.0042, 0.0034]),
        ],
        x,
        0,
        z,
        r,
      ),
    );
  return out;
}

export const SAMPLE_MODELS: Readonly<Record<string, MonumentModel>> = {
  leaning_tower: {
    at: 'inside',
    r: 0.05,
    works: { w: 0.024, d: 0.024, h: 0.134, ground: 0.004, x: 0.006 },
    build: leaningTower,
    replaces: [1],
  },
  great_pyramid: {
    base: { round: [200, 172, 126], k: 0.86 },
    at: 'outside',
    r: 0.2,
    works: { w: 0.1, d: 0.1, h: 0.128, solid: true },
    build: greatPyramid,
    replaces: [3],
  },
  lalibela: {
    base: { round: [142, 98, 78] },
    at: 'outside',
    r: 0.16,
    works: { w: 0.034, d: 0.034, h: 0.05, ground: 0.0025 },
    build: lalibela,
  },
  angkor_wat: {
    at: 'outside',
    r: 0.235,
    works: { w: 0.118, d: 0.1, h: 0.15, ground: 0.0136, z: -0.03 },
    build: angkorWat,
    replaces: [1],
  },
  forbidden_city: {
    at: 'centre',
    r: 0.21,
    works: { w: 0.14, d: 0.19, h: 0.052, ground: 0.0062 },
    build: forbiddenCity,
  },
  nan_madol: {
    base: { round: [206, 194, 160], k: 0.84 },
    sea: true,
    at: 'shore',
    r: 0.19,
    works: { w: 0.062, d: 0.053, h: 0.054, ground: 0.013 },
    build: nanMadol,
    replaces: [0],
  },
};
void dome;
