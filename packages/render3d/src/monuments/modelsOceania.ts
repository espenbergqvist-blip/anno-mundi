/** Monument models (Phase 19, W10): oceania. */
import * as THREE from 'three';
import { box, cone, cyl, part, type RGB } from '../geometry.ts';
import {
  C,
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

export type V3 = readonly [number, number, number];
const TAU = Math.PI * 2;
const THATCH: RGB = named([172, 140, 88], S.thatch);
const CORAL: RGB = named([206, 194, 162], S.land);
const SAND: RGB = [222, 206, 166];
const TURF: RGB = [126, 134, 78];
const BASALT: readonly RGB[] = [
  named([96, 94, 94], S.stone),
  named([112, 108, 106], S.stone),
  named([82, 80, 82], S.stone),
  named([124, 118, 112], S.stone),
];

/** A block that narrows upwards: w × d at the foot, drawn in by ix and iz on every side. */
export function battered(
  w: number,
  d: number,
  h: number,
  ix: number,
  iz = ix,
): THREE.BufferGeometry {
  const [x, z, X, Z] = [w / 2, d / 2, w / 2 - ix, d / 2 - iz];
  const [a, b, c, e]: V3[] = [[-x, 0, z], [x, 0, z], [x, 0, -z], [-x, 0, -z]]; // prettier-ignore
  const [A, D, F, G]: V3[] = [[-X, h, Z], [X, h, Z], [X, h, -Z], [-X, h, -Z]]; // prettier-ignore
  const q = (p: V3, r: V3, s: V3, t: V3) => [p, r, s, p, s, t];
  return mesh([
    ...q(a!, b!, D!, A!),
    ...q(b!, c!, F!, D!),
    ...q(c!, e!, G!, F!),
    ...q(e!, a!, A!, G!),
    ...q(A!, D!, F!, G!),
  ]);
}

/** A house on low posts under a deep thatched roof. */
function house(w: number, d: number, h: number, ridge = 0.6, lift = 0.1): Parts {
  return [
    ...posts(4, w * 0.86, 0, d * 0.36, h * 0.34, w * 0.045, C.wood),
    ...posts(4, w * 0.86, 0, -d * 0.36, h * 0.34, w * 0.045, C.wood),
    part(box(w * 0.78, h * 0.3, d * 0.6), C.shade, [0, 0, 0]),
    part(sweptRoof(w, d, h * 0.7, ridge, lift), THATCH, [0, h * 0.28, 0]),
  ];
}

/** An even, repeatable scatter between 0 and 1. */
export const mixed = (i: number, k = 0): number => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** A wall of dry stone along x, block by block, its face at z = 0 and its thickness behind. */
export function blocks(
  len: number,
  h: number,
  t: number,
  rows: number,
  size: number,
  seed: number,
  tones: readonly RGB[] = BASALT,
): Parts {
  const out: Parts = [];
  for (let r = 0; r < rows; r++) {
    let x = -len / 2;
    for (let i = 0; x < len / 2 - 1e-5; i++) {
      const w = Math.min(size * (0.7 + 0.7 * mixed(i, seed + r)), len / 2 - x);
      const g = 0.0012 * mixed(i, seed + r + 9);
      out.push(
        part(
          box(w - 0.0006, h / rows, t + g),
          tones[Math.floor(mixed(i, seed + r + 5) * tones.length)]!,
          [x + w / 2, (r * h) / rows, -t / 2 + g / 2],
        ),
      );
      x += w;
    }
  }
  return out;
}

/** ʻAnakena: seven ancestors on their stone platform, four with crowns of red scoria. */
function ahuNauNau(): Parts {
  const tuff: RGB = named([146, 134, 112], S.mud);
  const light: RGB = [170, 158, 136];
  const red: RGB = named([158, 78, 58], S.mud);
  const out: Parts = [
    part(cyl(0.132, 0.136, 0.0018, 36), SAND, [0, 0, 0], 0, [1, 1, 0.74]),
    part(cyl(0.12, 0.122, 0.0024, 36), TURF, [0, 0, 0.016], 0, [1, 1, 0.62]),
  ];
  // Platform with its lower wings and the sloping ramp of rolled stones.
  const [W, H, zf] = [0.186, 0.0145, -0.012];
  out.push(...put(blocks(W, H, 0.03, 3, 0.013, 1), 0, 0.0018, zf));
  out.push(part(box(W + 0.003, 0.0014, 0.032), BASALT[3]!, [0, H + 0.0014, zf - 0.015]));
  for (const s of [-1, 1])
    out.push(...put(blocks(0.024, 0.0085, 0.024, 2, 0.01, 7 + s), s * (W / 2 + 0.012), 0.0018, zf));
  const [y0, z1] = [0.0095, zf + 0.034];
  out.push(
    part(
      mesh([
        [-W / 2, 0.0022, z1],
        [W / 2, 0.0022, z1],
        [W / 2, y0, zf],
        [-W / 2, 0.0022, z1],
        [W / 2, y0, zf],
        [-W / 2, y0, zf],
        [W / 2, 0.0022, z1],
        [W / 2, 0.0022, zf],
        [W / 2, y0, zf],
        [-W / 2, 0.0022, zf],
        [-W / 2, 0.0022, z1],
        [-W / 2, y0, zf],
      ]),
      BASALT[1]!,
    ),
  );
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 22; i++)
      out.push(
        part(box(0.0056, 0.0018, 0.0036), BASALT[(i + r) % 2 ? 3 : 0]!, [
          ((i + 0.5 + (r % 2) * 0.3) / 22.3 - 0.5) * W,
          0.0022 + ((y0 - 0.0022) * (r + 0.4)) / 4,
          z1 - ((z1 - zf) * (r + 0.5)) / 4,
        ]),
      );
  const statue = (h: number, crown: boolean): Parts => {
    const u = (n: number) => n * h;
    const p: Parts = [
      part(box(u(0.42), u(0.05), u(0.36)), BASALT[3]!, [0, 0, 0]),
      part(battered(u(0.32), u(0.25), u(0.24), u(-0.03), u(-0.005)), tuff, [0, u(0.05), 0]),
      part(battered(u(0.38), u(0.26), u(0.16), u(0.09), u(0.03)), tuff, [0, u(0.29), 0]),
    ];
    // Arms along the sides and hands on the belly.
    for (const s of [-1, 1])
      p.push(
        part(box(u(0.045), u(0.3), u(0.06)), light, [s * u(0.172), u(0.09), u(0.1)], 0, [1, 1, 1], 0, s * 0.06), // prettier-ignore
        part(box(u(0.12), u(0.035), u(0.03)), light, [s * u(0.085), u(0.09), u(0.13)]),
        part(box(u(0.045), u(0.27), u(0.09)), tuff, [s * u(0.148), u(0.52), u(0.02)]),
        part(box(u(0.07), u(0.045), u(0.012)), [240, 234, 216], [s * u(0.068), u(0.77), u(0.158)]),
        part(box(u(0.028), u(0.034), u(0.016)), [110, 44, 32], [s * u(0.066), u(0.775), u(0.159)]),
        part(box(u(0.1), u(0.075), u(0.008)), C.shade, [s * u(0.066), u(0.757), u(0.156)]),
      );
    // The long head: jaw, face, heavy brow, nose and closed lips.
    p.push(
      part(battered(u(0.28), u(0.3), u(0.1), u(-0.004), u(-0.004)), tuff, [0, u(0.45), u(0.015)]),
      part(battered(u(0.27), u(0.29), u(0.4), u(0.018), u(0.02)), tuff, [0, u(0.55), u(0.01)]),
      part(box(u(0.262), u(0.05), u(0.06)), light, [0, u(0.835), u(0.15)]),
      part(battered(u(0.11), u(0.075), u(0.2), u(0.032), u(0.02)), light, [0, u(0.645), u(0.165)]),
      part(box(u(0.14), u(0.022), u(0.03)), light, [0, u(0.59), u(0.155)]),
      part(box(u(0.13), u(0.012), u(0.036)), C.shade, [0, u(0.578), u(0.152)]),
    );
    if (crown)
      p.push(
        part(cyl(u(0.19), u(0.18), u(0.13), 14), red, [0, u(0.95), u(0.03)]),
        part(cyl(u(0.075), u(0.085), u(0.05), 10), red, [0, u(1.08), u(0.03)]),
      );
    return p;
  };
  const tall = [0.054, 0.058, 0.061, 0.059, 0.056, 0.051, 0.047];
  tall.forEach((h, i) => {
    out.push(...put(statue(h, i > 0 && i < 5), (i - 3) * 0.0262, H + 0.0028, zf - 0.015));
  });
  // Boat-shaped houses and palms by the plaza.
  for (const [x, z, r] of [
    [-0.052, 0.05, 0.1],
    [0.046, 0.056, -0.16],
  ] as const)
    out.push(
      ...put(
        [
          part(cyl(0.02, 0.0205, 0.0016, 18), BASALT[3]!, [0, 0, 0], 0, [1, 1, 0.36]),
          part(new THREE.SphereGeometry(1, 14, 5, 0, TAU, 0, Math.PI / 2), THATCH, [0, 0.0012, 0], 0, [0.0185, 0.0085, 0.0058]), // prettier-ignore
          part(box(0.004, 0.0034, 0.004), C.shade, [0, 0.0012, 0.0044]),
        ],
        x,
        0.0022,
        z,
        r,
      ),
    );
  out.push(
    ...palm(-0.112, -0.01, 0.062, 0.3, 0.001),
    ...palm(-0.1, 0.03, 0.05, 1.3, 0.001),
    ...palm(0.112, -0.004, 0.058, 2.1, 0.001),
    ...palm(0.098, 0.036, 0.048, 0.8, 0.001),
  );
  return out;
}

/** Tongatapu: two great uprights of reef limestone with a lintel let into notches in their tops. */
function haamonga(): Parts {
  const rock: RGB = named([176, 166, 140], S.mud);
  const pale: RGB = named([204, 194, 168], S.mud);
  const moss: RGB = [122, 134, 82];
  const out: Parts = [
    part(cyl(0.096, 0.1, 0.0018, 32), C.grass, [0, 0, 0]),
    part(box(0.024, 0.0026, 0.186), SAND, [0, 0, 0]),
  ];
  const H = 0.086;
  const notch = 0.0155;
  for (const s of [-1, 1]) {
    const x = s * 0.0315;
    out.push(
      part(battered(0.031, 0.062, H - notch, 0.0024, 0.0055), rock, [x, 0.0016, 0]),
      part(battered(0.0262, 0.0165, notch, 0.0006, 0.001), rock, [x, H - notch + 0.0016, 0.0172]),
      part(battered(0.0262, 0.0165, notch, 0.0006, 0.001), rock, [x, H - notch + 0.0016, -0.0172]),
      part(battered(0.035, 0.066, 0.006, 0.002), moss, [x, 0.0012, 0]),
    );
    // Beds of the reef show as ledges.
    for (const y of [0.021, 0.043])
      out.push(part(box(0.0302 - y * 0.05, 0.0012, 0.0608 - y * 0.16), pale, [x, y, 0]));
  }
  out.push(part(battered(0.105, 0.0168, 0.0215, 0.001), pale, [0, H - notch + 0.0016, 0]));
  // The leaning stone of the ruler's seat, the royal mound faced with slabs, houses and palms.
  out.push(
    part(battered(0.018, 0.005, 0.032, 0.002, 0.0008), rock, [0.058, 0.001, -0.052], -0.3),
    part(battered(0.052, 0.04, 0.0075, 0.001), pale, [-0.058, 0.0016, -0.048], 0.2),
    part(battered(0.042, 0.03, 0.0065, 0.001), pale, [-0.058, 0.009, -0.048], 0.2),
    part(box(0.037, 0.0008, 0.025), C.grass, [-0.058, 0.0154, -0.048], 0.2),
    ...put(house(0.036, 0.023, 0.021, 0.42, 0), 0.062, 0.0016, 0.044, -0.5),
    ...put(house(0.032, 0.021, 0.019, 0.42, 0), -0.062, 0.0016, 0.05, 0.5),
    ...palm(-0.084, 0.012, 0.07, 0.4),
    ...palm(-0.074, -0.02, 0.058, 1.2),
    ...palm(0.084, 0, 0.066, 2.2),
    ...palm(0.078, -0.03, 0.074, 0.9),
    ...treeOf(0.02, -0.078, 0.032),
    ...treeOf(-0.018, -0.08, 0.026),
  );
  return out;
}

/** Lelu: a walled basalt town on its islet, a canal through it, high-roofed houses and tombs. */
function lelu(): Parts {
  const out: Parts = [
    part(cyl(0.19, 0.192, 0.0014, 40), CORAL, [0, 0, 0], 0, [1.06, 1, 0.82]),
    part(cyl(0.184, 0.184, 0.002, 40), WATER, [0, 0, 0], 0, [1.06, 1, 0.82]),
    part(cyl(0.156, 0.16, 0.0036, 28), BASALT[1]!, [0, 0, 0], 0, [1.08, 1, 0.8]),
    part(cyl(0.154, 0.154, 0.0042, 28), CORAL, [0, 0, 0], 0, [1.08, 1, 0.8]),
    // The canal, open to the lagoon at both ends.
    part(box(0.314, 0.0046, 0.017), WATER, [0, 0, 0.05]),
    part(box(0.302, 0.0052, 0.0024), BASALT[2]!, [0, 0, 0.0405]),
    part(box(0.302, 0.0052, 0.0024), BASALT[2]!, [0, 0, 0.0595]),
  ];
  const y = 0.004;
  /** A walled compound; the wall is a double face of stones, with a doorway to the front. */
  const compound = (x: number, z: number, w: number, d: number, h: number, seed: number) => {
    const rows = Math.max(2, Math.round(h / 0.0058));
    const [t, gate] = [0.0072, 0.013];
    const side = (len: number, dx: number, dz: number, rot: number, k: number) =>
      out.push(...put(blocks(len, h, t, rows, 0.0145, seed + k), x + dx, y, z + dz, rot));
    side((w - gate) / 2, -(gate + (w - gate) / 2) / 2, d / 2, 0, 0);
    side((w - gate) / 2, (gate + (w - gate) / 2) / 2, d / 2, 0, 20);
    side(w, 0, -d / 2, Math.PI, 40);
    side(d - t * 2, -w / 2, 0, -Math.PI / 2, 60);
    side(d - t * 2, w / 2, 0, Math.PI / 2, 80);
    out.push(part(box(gate + 0.008, 0.0034, t + 0.002), BASALT[3]!, [x, y + h * 0.7, z + d / 2 - t / 2])); // prettier-ignore
    // Loose crowning stones break the line of the wall.
    for (let i = 0; i < 12; i++) {
      const u = mixed(i, seed) - 0.5;
      const f = i % 4;
      out.push(
        part(
          box(0.0062, 0.0026, 0.0052),
          BASALT[i % 4]!,
          f < 2
            ? [x + u * w, y + h, z + (f ? 1 : -1) * (d / 2 - t / 2)]
            : [x + (f === 2 ? 1 : -1) * (w / 2 - t / 2), y + h, z + u * d],
          i,
        ),
      );
    }
  };
  const home = (x: number, z: number, w: number, rot = 0) =>
    out.push(...put(house(w, w * 0.62, w * 0.9, 0.94, 0.5), x, y, z, rot));
  // The ruler's compound, highest of all, and those of the great families.
  compound(0, -0.026, 0.116, 0.092, 0.036, 3);
  home(-0.02, -0.036, 0.058);
  home(0.032, -0.016, 0.03, Math.PI / 2);
  out.push(part(box(0.05, 0.002, 0.018), BASALT[3]!, [-0.018, y, -0.006]));
  compound(-0.108, -0.03, 0.074, 0.07, 0.023, 130);
  home(-0.11, -0.034, 0.043);
  compound(0.108, -0.034, 0.072, 0.062, 0.023, 240);
  home(0.106, -0.038, 0.041);
  compound(-0.055, 0.086, 0.08, 0.038, 0.0175, 350);
  home(-0.056, 0.082, 0.035);
  compound(0.052, 0.087, 0.078, 0.036, 0.0175, 460);
  home(0.05, 0.083, 0.034);
  // Royal tombs: low truncated pyramids of coral.
  for (const [x, z, k] of [
    [0.118, 0.022, 1],
    [-0.106, 0.022, 0.8],
  ] as const)
    out.push(
      part(battered(0.034 * k, 0.026 * k, 0.009 * k, 0.005 * k), CORAL, [x, y, z]),
      part(box(0.014 * k, 0.003, 0.008 * k), BASALT[2]!, [x, y + 0.009 * k, z]),
    );
  // Bridges, canoes and palms.
  for (const x of [-0.016, 0.076])
    out.push(part(box(0.011, 0.0022, 0.024), BASALT[3]!, [x, 0.0048, 0.05]));
  for (const [x, z, r] of [
    [-0.07, 0.05, 0],
    [0.035, 0.05, 0.05],
    [0.03, 0.137, 0.1],
  ] as const)
    out.push(
      ...put(
        [
          part(new THREE.SphereGeometry(1, 8, 4, 0, TAU, Math.PI / 2, Math.PI / 2), C.wood, [0, 0.0072, 0], 0, [0.0115, 0.003, 0.0022]), // prettier-ignore
          part(box(0.013, 0.0009, 0.0009), C.wood, [0, 0.0056, 0.0056]),
          part(box(0.0008, 0.0008, 0.006), C.wood, [0.004, 0.0066, 0.003]),
          part(box(0.0008, 0.0008, 0.006), C.wood, [-0.004, 0.0066, 0.003]),
        ],
        x,
        0,
        z,
        r,
      ),
    );
  for (const [x, z, h] of [
    [-0.132, 0.018, 0.05],
    [0.128, 0.006, 0.054],
    [-0.128, 0.064, 0.044],
    [0.124, 0.066, 0.05],
    [-0.068, -0.098, 0.046],
    [0.066, -0.098, 0.046],
    [0, 0.092, 0.04],
    [-0.064, 0.036, 0.04],
    [0.076, 0.026, 0.044],
  ] as const)
    out.push(...palm(x, z, h, x * 60, y));
  return out;
}

/** Hāna: a vast platform of lava stone between two gullies, stepped on its high faces. */
function piilanihale(): Parts {
  const paving: RGB = named([134, 128, 120], S.stone);
  const kapa: RGB = named([238, 230, 210], S.plaster);
  const out: Parts = [part(cyl(0.158, 0.162, 0.0018, 36), C.grass, [0, 0, 0.008], 0, [1, 1, 0.86])];
  const [n, sh, W, D] = [5, 0.0095, 0.222, 0.168];
  // Each great step is faced stone by stone in front and at the sides.
  for (let i = 0; i < n; i++) {
    const [w, d] = [W - i * 0.0125, D - i * 0.0125];
    const y = 0.0014 + i * sh;
    out.push(part(battered(w - 0.004, d - 0.004, sh, 0.0006), paving, [0, y, 0]));
    out.push(...put(blocks(w, sh, 0.004, 2, 0.0115, i * 30), 0, y, d / 2));
    for (const s of [-1, 1])
      out.push(
        ...put(
          blocks(d, sh, 0.004, 2, 0.0145, i * 30 + 7 + s),
          (s * w) / 2,
          y,
          0,
          (s * Math.PI) / 2,
        ),
      );
    out.push(...put(blocks(w, sh, 0.004, 1, 0.022, i * 30 + 15), 0, y, -d / 2, Math.PI));
  }
  const top = 0.0014 + n * sh;
  const [w, d] = [W - 0.05, D - 0.05];
  // Low walls round the court, open where the stair comes up.
  const low = 0.0052;
  for (const s of [-1, 1]) {
    out.push(...put(blocks(0.072, low, 0.0048, 1, 0.009, 200 + s), s * 0.049, top, d / 2 - 0.004));
    out.push(...put(blocks(d - 0.008, low, 0.0048, 1, 0.01, 210 + s), s * (w / 2 - 0.002), top, 0, (s * Math.PI) / 2)); // prettier-ignore
  }
  out.push(...put(blocks(w, low, 0.0048, 1, 0.01, 220), 0, top, -d / 2 + 0.004));
  out.push(...stairs(0.02, D / 2 + 0.011, top - 0.0004, 0.038, 12, paving, 0, 0.0012));
  // Thatched houses and the tall tower wrapped in white barkcloth.
  out.push(
    ...put(house(0.058, 0.034, 0.034, 0.66, 0), -0.034, top, -0.03),
    ...put(house(0.034, 0.024, 0.022, 0.66, 0), 0.06, top, 0.02, Math.PI / 2),
    ...put(house(0.034, 0.024, 0.022, 0.66, 0), -0.06, top, 0.026, Math.PI / 2),
    part(battered(0.017, 0.015, 0.046, 0.0036), kapa, [0.034, top, -0.032]),
  );
  for (let i = 1; i < 5; i++)
    out.push(
      part(box(0.0172 - i * 0.00145, 0.0011, 0.0152 - i * 0.00145), C.wood, [0.034, top + i * 0.0092, -0.032]), // prettier-ignore
    );
  out.push(part(battered(0.022, 0.012, 0.0034, 0.001), BASALT[3]!, [0.006, top, 0.004]));
  for (const [x, z, h] of [
    [-0.136, 0.034, 0.05],
    [-0.128, 0.072, 0.044],
    [0.136, 0.05, 0.054],
    [0.128, 0.084, 0.042],
    [-0.136, -0.05, 0.05],
  ] as const)
    out.push(...palm(x, z, h, x * 50));
  for (const [x, z, h] of [
    [0.138, 0.012, 0.034],
    [0.14, -0.03, 0.038],
    [-0.144, 0, 0.034],
    [0.13, -0.066, 0.034],
    [-0.07, 0.122, 0.026],
    [0.076, 0.126, 0.028],
  ] as const)
    out.push(...treeOf(x, z, h));
  return out;
}

/** Ōpoa: a paved court by the lagoon and its long platform of upright coral slabs. */
function taputapuatea(): Parts {
  const slab: RGB = named([222, 208, 180], S.mud);
  const slab2: RGB = named([204, 188, 160], S.mud);
  const board: RGB = named([132, 82, 54], S.planks);
  const out: Parts = [
    part(cyl(0.126, 0.13, 0.0016, 36), TURF, [0, 0, 0], 0, [1, 1, 0.88]),
    part(box(0.174, 0.0032, 0.142), BASALT[1]!, [0, 0, 0.012]),
  ];
  for (let i = 0; i < 90; i++)
    out.push(
      part(
        box(0.0095, 0.0009, 0.0072),
        BASALT[i % 4]!,
        [(mixed(i) - 0.5) * 0.16, 0.0031, 0.012 + (mixed(i, 3) - 0.5) * 0.128],
        i,
      ),
    );
  // The ahu: tall slabs set on edge, filled with coral and basalt.
  const [L1, D1, z0, y] = [0.156, 0.025, -0.038, 0.003];
  out.push(part(box(L1 - 0.006, 0.0215, D1 - 0.006), BASALT[3]!, [0, y, z0]));
  for (let i = 0; i < 40; i++)
    out.push(
      part(box(0.0075, 0.0022, 0.0065), i % 3 ? CORAL : BASALT[i % 4]!, [(mixed(i, 5) - 0.5) * 0.144, y + 0.0205, z0 + (mixed(i, 7) - 0.5) * 0.015], i), // prettier-ignore
    );
  const row = (len: number, seed: number): Parts => {
    const p: Parts = [];
    let x = -len / 2;
    for (let i = 0; x < len / 2 - 0.002; i++) {
      const w = Math.min(0.0095 + 0.008 * mixed(i, seed), len / 2 - x);
      const h = 0.0225 + 0.009 * mixed(i, seed + 2);
      p.push(
        part(
          battered(w - 0.0008, 0.0046, h, 0.0011, 0.0006),
          i % 2 ? slab : slab2,
          [x + w / 2, 0, -0.0012],
          0,
          [1, 1, 1],
          (mixed(i, seed + 4) - 0.5) * 0.06,
          (mixed(i, seed + 6) - 0.5) * 0.05,
        ),
      );
      x += w;
    }
    return p;
  };
  out.push(
    ...put(row(L1, 1), 0, y, z0 + D1 / 2),
    ...put(row(L1, 11), 0, y, z0 - D1 / 2, Math.PI),
    ...put(row(D1, 21), L1 / 2, y, z0, Math.PI / 2),
    ...put(row(D1, 31), -L1 / 2, y, z0, -Math.PI / 2),
  );
  // Carved boards along its top.
  for (let i = 0; i < 9; i++) {
    const h = [0.021, 0.026, 0.031, 0.027, 0.036, 0.027, 0.031, 0.026, 0.021][i]!;
    const x = (i - 4) * 0.0165;
    const p: Parts = [part(box(0.0062, h * 0.62, 0.0022), board, [0, 0, 0])];
    p.push(
      part(box(0.0034, h * 0.1, 0.0022), board, [0, h * 0.62, 0]),
      part(cone(0.0052, h * 0.3, 4), board, [0, h * 0.7, 0], Math.PI / 4, [1, 1, 0.42]),
    );
    for (let j = 0; j < 3; j++)
      p.push(part(box(0.0022, h * 0.09, 0.0026), C.gold, [0, h * (0.1 + j * 0.17), 0]));
    out.push(...put(p, x, y + 0.0215, z0));
  }
  // Upright stones of the court: seats, and the tall white one where chiefs were invested.
  out.push(part(battered(0.0125, 0.0075, 0.041, 0.0022, 0.0014), C.lime, [0.056, y, 0.026], -0.2));
  for (const [x, z, h] of [
    [-0.056, 0.004, 0.0125],
    [-0.034, 0.012, 0.011],
    [-0.012, 0.006, 0.0135],
    [0.012, 0.012, 0.011],
    [0.034, 0.002, 0.012],
    [-0.062, 0.04, 0.0105],
    [0.012, 0.046, 0.011],
    [-0.026, 0.052, 0.012],
  ] as const)
    out.push(part(battered(0.0066, 0.0034, h, 0.001, 0.0005), BASALT[3]!, [x, y, z], x * 6));
  // Houses for the priests and visitors, and a voyaging canoe drawn up beside the court.
  out.push(
    ...put(house(0.044, 0.026, 0.026, 0.46, 0), -0.098, 0.0014, 0.032, 1.2),
    ...put(house(0.038, 0.024, 0.024, 0.46, 0), 0.1, 0.0014, -0.03, -1.3),
  );
  const canoe: Parts = [];
  for (const s of [-1, 1])
    canoe.push(
      part(new THREE.SphereGeometry(1, 12, 5, 0, TAU, Math.PI / 2, Math.PI / 2), C.wood, [0, 0.0072, s * 0.0062], 0, [0.031, 0.0058, 0.0032]), // prettier-ignore
      part(box(0.0035, 0.009, 0.0016), board, [-0.0295, 0.0055, s * 0.0062], 0, [1, 1, 1], 0, 0.3),
    );
  canoe.push(
    part(box(0.032, 0.0014, 0.0145), THATCH, [0, 0.0074, 0]),
    part(cyl(0.0006, 0.0008, 0.043, 5), C.wood, [0.004, 0.008, 0]),
    part(
      mesh([
        [0.005, 0.01, 0.0002],
        [0.026, 0.047, 0.0002],
        [0.004, 0.05, 0.0002],
        [0.005, 0.01, -0.0002],
        [0.004, 0.05, -0.0002],
        [0.026, 0.047, -0.0002],
      ]),
      named([206, 172, 116], S.thatch),
    ),
  );
  out.push(...put(canoe, -0.012, 0.0016, 0.097, 0.1));
  out.push(
    ...palm(-0.112, -0.02, 0.066, 0.5),
    ...palm(-0.1, -0.056, 0.056, 1.5),
    ...palm(0.112, 0.026, 0.064, 2.4),
    ...palm(-0.066, 0.09, 0.046, 0.9),
    ...treeOf(0.09, -0.07, 0.044),
    ...treeOf(0.05, -0.088, 0.036),
    ...treeOf(-0.04, -0.09, 0.04),
  );
  return out;
}

export const OCEANIA_MODELS: Readonly<Record<string, MonumentModel>> = {
  ahu_nau_nau: {
    base: { round: SAND, k: 0.74 },
    at: 'outside',
    r: 0.13,
    works: { w: 0.097, d: 0.022, h: 0.083, ground: 0.004, z: -0.026 },
    build: ahuNauNau,
  },
  haamonga: {
    base: { round: C.grass },
    at: 'outside',
    r: 0.096,
    works: { w: 0.056, d: 0.034, h: 0.094, ground: 0.003 },
    build: haamonga,
    replaces: [0],
  },
  lelu: {
    base: { round: CORAL, k: 0.8 },
    sea: true,
    at: 'shore',
    r: 0.185,
    works: { w: 0.062, d: 0.047, h: 0.058, ground: 0.0056, z: -0.026 },
    build: lelu,
  },
  piilanihale: {
    base: { round: C.grass, k: 0.86 },
    at: 'outside',
    r: 0.155,
    works: { w: 0.113, d: 0.098, h: 0.053, solid: true },
    build: piilanihale,
  },
  taputapuatea: {
    base: { round: TURF, k: 0.88 },
    at: 'centre',
    r: 0.125,
    works: { w: 0.081, d: 0.017, h: 0.056, ground: 0.0046, z: -0.038 },
    build: taputapuatea,
    replaces: [0],
  },
};
