/** Monument models (Phase 19, W10): americas. */
import * as THREE from 'three';
import { box, cone, cyl, hip, part, type RGB } from '../geometry.ts';
import { C, S, WATER, mesh, named, put, stairs, treeOf, type Parts } from './kit.ts';
import { battered, blocks, mixed, type V3 } from './modelsOceania.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
const THATCH: RGB = named([172, 140, 88], S.thatch);
const TURF: RGB = named([118, 134, 74], S.land);
const DRY: RGB = named([176, 158, 100], S.land);
const EARTH: RGB = named([196, 172, 130], S.land);

const quad = (a: V3, b: V3, c: V3, d: V3): V3[] => [a, b, c, a, c, d];

/** A ramp whose foot is at z = run and whose head is at z = 0, h high. */
const wedge = (w: number, run: number, h: number): THREE.BufferGeometry => {
  const x = w / 2;
  return mesh([
    ...quad([-x, 0, run], [x, 0, run], [x, h, 0], [-x, h, 0]),
    [x, 0, run],
    [x, 0, 0],
    [x, h, 0],
    [-x, 0, 0],
    [-x, 0, run],
    [-x, h, 0],
  ]);
};

/** A stair up a stepped face, foot at z + run and head at z, between two smooth borders. */
function flight(
  w: number,
  z: number,
  run: number,
  h: number,
  n: number,
  c: RGB,
  border: RGB,
  edge = 0.16,
): Parts {
  const b = w * edge;
  return [
    ...stairs(w - b * 1.6, z + run, h, run, n, c),
    ...[-1, 1].map((s) =>
      part(wedge(b, run * 1.05, h * 1.045), border, [s * (w / 2 - b / 2), 0, z]),
    ),
  ];
}

/** Things set round a square, one side after the other. */
const round4 = (f: (q: number) => Parts): Parts =>
  [0, 1, 2, 3].flatMap((q) => put(f(q), 0, 0, 0, (q * Math.PI) / 2));

/** Chan Chan: a walled palace of the Chimú with its friezes, courts, stores and burial platform. */
function chanChan(): Parts {
  const mud: RGB = named([206, 168, 116], S.mud);
  const pale: RGB = named([226, 196, 146], S.mud);
  const relief: RGB = [240, 220, 178];
  const floor: RGB = named([214, 184, 136], S.land);
  const out: Parts = [
    part(cyl(0.182, 0.186, 0.0016, 32), EARTH, [0, 0, 0], 0, [1, 1, 1.02]),
    part(box(0.226, 0.0028, 0.29), floor, [0, 0, 0]),
  ];
  const y = 0.0026;
  const [W, D, H, t] = [0.222, 0.284, 0.026, 0.0085];
  /** A wall narrowing upwards, with bands of relief on its outer face. */
  const wall = (len: number, h: number, friezes = true): Parts => {
    const p: Parts = [part(battered(len, t, h, 0.0006, 0.0022), mud, [0, 0, 0])];
    if (!friezes) return p;
    const n = Math.floor(len / 0.0085);
    const face = (v: number) => t / 2 - 0.0022 * (v / h) + 0.0002;
    for (const v of [0.0052, 0.0175])
      p.push(part(box(len - 0.004, 0.0013, 0.0012), pale, [0, v, face(v)]));
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * (len - 0.006);
      // A net of lozenges in the middle, fish along the foot, waves above.
      p.push(
        part(box(0.0052, 0.0052, 0.0011), relief, [x, 0.0084, face(0.012)], 0, [1, 1, 1], 0, 0.785),
        part(box(0.0052, 0.0022, 0.0012), relief, [x, 0.0022, face(0.003)]),
        part(box(0.0038, 0.0024, 0.0012), relief, [x + (i % 2 ? 0.001 : -0.001), 0.0205, face(0.021)]), // prettier-ignore
      );
    }
    return p;
  };
  const gate = 0.02;
  const half = (W - gate) / 2;
  for (const s of [-1, 1]) {
    out.push(...put(wall(half, H), (s * (W + gate)) / 4, y, D / 2));
    out.push(...put(wall(D, H), (s * W) / 2, y, 0, (s * Math.PI) / 2));
    // Tall posts at the gate.
    out.push(part(cyl(0.0014, 0.0016, 0.036, 6), C.wood, [s * 0.0125, y, D / 2 + 0.004]));
    out.push(part(box(0.0075, 0.005, 0.0006), s < 0 ? C.lacquer : C.turquoise, [s * 0.0125 + 0.0042, y + 0.029, D / 2 + 0.004])); // prettier-ignore
  }
  out.push(...put(wall(W, H), 0, y, -D / 2, Math.PI));
  // The great plaza inside the gate, with its long bench and ramp.
  out.push(
    ...put(wall(W - t, 0.018, false), 0, y, 0.028),
    part(battered(0.19, 0.022, 0.0065, 0.0008), pale, [0, y, 0.044]),
    part(wedge(0.02, 0.022, 0.0065), pale, [0, y, 0.055]),
  );
  // Middle sector: courts of store rooms, and the U-shaped offices that watch them.
  out.push(
    ...put(wall(W - t, 0.018, false), 0, y, -0.056),
    ...put(wall(0.084, 0.016, false), -0.01, y, -0.014, Math.PI / 2),
  );
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 6; i++) {
      const [x, z] = [-0.096 + i * 0.0145, 0.012 - r * 0.018];
      out.push(part(box(0.0132, 0.0088, 0.0105), pale, [x, y, z]));
      out.push(part(box(0.0136, 0.0009, 0.011), C.wood, [x, y + 0.0088, z]));
      out.push(part(box(0.0042, 0.0052, 0.001), C.shade, [x, y, z + 0.0053]));
    }
  for (const [x, z] of [
    [0.022, 0.004],
    [0.055, 0.004],
    [0.088, 0.004],
    [0.022, -0.034],
    [0.055, -0.034],
    [0.088, -0.034],
  ] as const)
    out.push(
      part(box(0.021, 0.01, 0.0032), pale, [x, y, z - 0.009]),
      part(box(0.0032, 0.01, 0.018), pale, [x - 0.009, y, z]),
      part(box(0.0032, 0.01, 0.018), pale, [x + 0.009, y, z]),
      part(box(0.021, 0.0012, 0.014), THATCH, [x, y + 0.01, z - 0.003]),
    );
  // The farthest court: the ruler's burial platform, and the walk-in well with its green reeds.
  for (let i = 0; i < 4; i++)
    out.push(
      part(battered(0.094 - i * 0.015, 0.062 - i * 0.011, 0.0082, 0.0012), i % 2 ? pale : mud, [
        0.046,
        y + i * 0.0082,
        -0.1,
      ]),
    );
  out.push(...put(flight(0.018, 0, 0.03, 0.0328, 9, pale, mud), 0.046, y, -0.086));
  out.push(
    part(box(0.056, 0.0012, 0.05), pale, [-0.062, y, -0.1]),
    part(box(0.046, 0.0016, 0.04), WATER, [-0.062, y, -0.1]),
  );
  for (let i = 0; i < 14; i++)
    out.push(part(box(0.0012, 0.0066 + (i % 3) * 0.002, 0.0012), [104, 138, 68], [-0.083 + mixed(i) * 0.042, y + 0.001, -0.118 + mixed(i, 2) * 0.012])); // prettier-ignore
  // A canal and its green plots before the gate.
  out.push(part(box(0.186, 0.0022, 0.006), WATER, [0, 0, 0.158]));
  for (const x of [-0.054, -0.02, 0.02, 0.054])
    out.push(part(box(0.03, 0.0026, 0.011), named([122, 146, 72], S.field), [x, 0, 0.1685]));
  return out;
}

/** Cholula: the widest of pyramids, gone green with grass and bushes, its lowest courts kept. */
function cholulaPyramid(): Parts {
  const adobe: RGB = named([184, 144, 104], S.mud);
  const grass: RGB = named([112, 136, 70], S.land);
  const light: RGB = named([140, 156, 86], S.land);
  const stone: RGB = named([198, 184, 158], S.stone);
  const out: Parts = [part(cyl(0.186, 0.19, 0.0016, 36), TURF, [0, 0, 0.006], 0, [1, 1, 0.94])];
  // Rings of a softened square, tier by tier, worn uneven by weather.
  const N = 60;
  const tiers = 5;
  const ring = (k: number, y: number, seed: number): V3[] =>
    Array.from({ length: N }, (_, i) => {
      const a = (i / N) * TAU;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const r = (k * (0.985 + 0.045 * mixed(i, seed))) / (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (1 / 6); // prettier-ignore
      return [c * r, y + (y > 0.002 ? 0.0024 * (mixed(i, seed + 3) - 0.5) : 0), s * r * 0.9];
    });
  const [slope, ledge, bare]: V3[][] = [[], [], []];
  const H = 0.084;
  let last: V3[] = [];
  for (let t = 0; t < tiers; t++) {
    const k = 0.146 - t * 0.0262;
    const [lo, hi] = [ring(k, 0.0012 + (H * t) / tiers, t * 7), ring(k - 0.0105, 0.0012 + (H * (t + 1)) / tiers, t * 7 + 3)]; // prettier-ignore
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      if (last.length) ledge!.push(...quad(last[j]!, last[i]!, lo[i]!, lo[j]!));
      const patch = mixed(Math.floor(i / 2), t + 40) > 0.84 && t < 4;
      (patch ? bare : slope)!.push(...quad(lo[j]!, lo[i]!, hi[i]!, hi[j]!));
    }
    last = hi;
  }
  const crown: V3 = [0, H + 0.003, 0];
  for (let i = 0; i < N; i++) ledge!.push(last[(i + 1) % N]!, last[i]!, crown);
  out.push(part(mesh(slope!), grass), part(mesh(ledge!), light), part(mesh(bare!), adobe));
  for (let i = 0; i < 46; i++) {
    const t = i % 5;
    const a = mixed(i, 11) * TAU;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = (0.146 - t * 0.0262 - 0.012) / (Math.abs(c) ** 6 + Math.abs(s) ** 6) ** (1 / 6);
    if (Math.abs(c * r) < 0.022 && s > 0) continue;
    const k = 0.0034 + 0.0036 * mixed(i, 12);
    out.push(
      part(new THREE.IcosahedronGeometry(k, 0), i % 3 ? C.leaf : [128, 138, 66], [
        c * r,
        0.0012 + (H * (t + 1)) / tiers + k * 0.5,
        s * r * 0.9,
      ]),
    );
  }
  // The old stair, a path to the summit and a small altar there.
  out.push(...flight(0.036, 0.108, 0.036, 0.0336, 11, stone, C.sand));
  for (let i = 0; i < 9; i++)
    out.push(
      part(
        box(0.0085, 0.0016, 0.009),
        [206, 186, 142],
        [Math.sin(i * 0.9) * 0.011, 0.0345 + i * 0.0061, 0.101 - i * 0.0108],
      ),
    );
  out.push(
    part(battered(0.026, 0.02, 0.006, 0.0014), stone, [0, H + 0.0012, 0]),
    part(box(0.012, 0.0045, 0.009), C.lime, [0, H + 0.007, 0]),
  );
  // Courts with altars at its foot, and a few white houses of the town.
  for (const s of [-1, 1])
    out.push(
      part(box(0.044, 0.0036, 0.022), stone, [s * 0.05, 0.001, 0.148]),
      part(box(0.03, 0.006, 0.0028), C.lime, [s * 0.05, 0.0045, 0.139]),
      part(box(0.009, 0.0052, 0.006), C.lime, [s * 0.05, 0.0045, 0.151]),
      part(box(0.015, 0.009, 0.012), C.lime, [s * 0.12, 0.001, 0.133], s * 0.2),
      part(box(0.0162, 0.0014, 0.0132), C.lacquer, [s * 0.12, 0.01, 0.133], s * 0.2),
    );
  return out;
}

/** Mesa Verde: the stone village in its great alcove, and the mesa above it. */
function cliffPalace(): Parts {
  const rock: RGB = named([204, 158, 112], S.land);
  const deep: RGB = named([138, 98, 70], S.land);
  const wall: RGB = named([222, 180, 128], S.stone);
  const wall2: RGB = named([206, 162, 112], S.stone);
  const flat: RGB = named([172, 132, 92], S.mud);
  const [half, a, zF, yb] = [0.152, 0.118, 0.018, 0.03];
  const N = 44;
  // Slices of the cliff from side to side; each a line from the talus over the ledge, into the
  // hollow, along its roof to the lip, and up to the rim.
  const slice = (i: number): V3[] => {
    const x = -half + (2 * half * i) / N;
    const u = Math.max(0, 1 - (x / a) ** 2) ** 0.5;
    const f = zF + 0.004 * Math.sin(x * 95) + 0.003 * Math.sin(x * 41 + 1);
    const [d, h] = [0.078 * u, 0.074 * u];
    const rim = 0.128 + 0.003 * Math.sin(x * 60);
    const out = 0.03 * (1 - (x / half) ** 2);
    return [
      [x * 1.08, 0, f + 0.062 + out],
      [x, yb - 0.002, f + 0.012 + out],
      [x, yb, f - d],
      [x, yb + h * 0.66, f - d * 0.92],
      [x, yb + h * 0.98 + 0.001, f - d * 0.36],
      [x, yb + h + 0.002, f],
      [x, yb + 0.004 + (rim - yb - 0.004) * 0.86, f + 0.004],
      [x, rim, f - 0.005],
      [x, rim + 0.002, -0.095 + 0.01 * Math.sin(x * 50)],
      [x * 1.05, 0, -0.118],
    ];
  };
  const bands: V3[][] = Array.from({ length: 9 }, () => []);
  for (let i = 0; i < N; i++) {
    const [p, q] = [slice(i), slice(i + 1)];
    for (let k = 0; k < 9; k++) bands[k]!.push(...quad(p[k]!, q[k]!, q[k + 1]!, p[k + 1]!));
  }
  const ends: V3[] = [];
  for (const [p, flip] of [
    [slice(0), false],
    [slice(N), true],
  ] as const)
    for (let k = 1; k + 1 < p.length; k++)
      ends.push(...(flip ? [p[0]!, p[k + 1]!, p[k]!] : [p[0]!, p[k]!, p[k + 1]!]));
  const cols: RGB[] = [EARTH, flat, deep, deep, deep, rock, rock, [150, 144, 92], rock];
  const out: Parts = bands.map((b, i) => part(mesh(b), cols[i]!));
  out.push(part(mesh(ends), rock));
  const rockParts = out.length;
  // The village: rooms set wall to wall, two to four storeys high.
  const room = (x: number, z: number, w: number, d: number, h: number, k: number, y = yb): void => {
    const c = k % 2 ? wall : wall2;
    out.push(
      part(box(w, h, d), c, [x, y, z]),
      part(box(w + 0.0008, 0.0012, d + 0.0008), flat, [x, y + h, z]),
      part(box(w - 0.0036, 0.0008, d - 0.0036), C.shade, [x, y + h + 0.0006, z], 0, [0.4, 1, 0.4]),
    );
    const rows = Math.max(1, Math.round(h / 0.0125));
    for (let r = 0; r < rows; r++)
      for (let i = 0; i < Math.max(1, Math.round(w / 0.013)); i++) {
        const n = Math.max(1, Math.round(w / 0.013));
        const px = x + ((i + 0.5) / n - 0.5) * w;
        out.push(part(box(0.0026, (r + i + k) % 2 ? 0.0056 : 0.0034, 0.0008), C.shade, [px, y + r * 0.0125 + 0.0038, z + d / 2])); // prettier-ignore
      }
    for (let i = 0; i < Math.floor(w / 0.005); i++)
      out.push(part(box(0.0011, 0.0011, 0.0028), C.wood, [x - w / 2 + 0.0025 + i * 0.005, y + h - 0.0026, z + d / 2 + 0.0006])); // prettier-ignore
  };
  const rooms: [number, number, number, number, number][] = [
    [-0.074, -0.012, 0.024, 0.018, 0.017],
    [-0.05, -0.026, 0.026, 0.02, 0.028],
    [-0.025, -0.032, 0.026, 0.02, 0.038],
    [-0.001, -0.032, 0.022, 0.02, 0.03],
    [0.044, -0.03, 0.026, 0.02, 0.036],
    [0.068, -0.018, 0.024, 0.02, 0.024],
    [0.088, -0.002, 0.018, 0.016, 0.014],
    [-0.062, 0.004, 0.022, 0.015, 0.0125],
    [-0.038, -0.007, 0.022, 0.016, 0.02],
    [0.034, -0.01, 0.022, 0.016, 0.022],
    [0.057, 0.001, 0.02, 0.015, 0.0135],
    [0.008, -0.013, 0.018, 0.013, 0.0135],
  ];
  rooms.forEach(([x, z, w, d, h], i) => room(x, z, w, d, h, i));
  room(0.02, -0.026, 0.0155, 0.0155, 0.054, 1);
  // The round tower, narrowing upwards.
  out.push(
    part(cyl(0.0068, 0.0086, 0.034, 14), wall, [-0.014, yb, -0.01]),
    part(cyl(0.007, 0.007, 0.0012, 14), flat, [-0.014, yb + 0.034, -0.01]),
    part(box(0.0026, 0.0045, 0.0008), C.shade, [-0.014, yb + 0.018, -0.0024]),
  );
  // Kivas along the terrace, each with the ladder of its roof hatch.
  for (const [x, z, r] of [
    [-0.066, 0.024, 0.0095],
    [-0.043, 0.027, 0.011],
    [-0.017, 0.03, 0.0115],
    [0.01, 0.03, 0.0115],
    [0.037, 0.028, 0.011],
    [0.062, 0.022, 0.0095],
    [-0.004, 0.012, 0.0085],
  ] as const)
    out.push(
      part(cyl(r, r, 0.0052, 18), wall, [x, yb - 0.0012, z]),
      part(cyl(r * 0.84, r * 0.84, 0.0056, 18), flat, [x, yb - 0.0012, z]),
      part(box(0.0042, 0.006, 0.0036), C.shade, [x, yb - 0.0012, z]),
      part(box(0.0008, 0.0145, 0.0008), C.wood, [x - 0.0011, yb + 0.003, z], 0, [1, 1, 1], -0.25),
      part(box(0.0008, 0.0145, 0.0008), C.wood, [x + 0.0011, yb + 0.003, z], 0, [1, 1, 1], -0.25),
    );
  const k = 1.14;
  out.push(...put(out.splice(rockParts), 0, yb * (1 - k), 0.018 * (1 - k), 0, k));
  for (let i = 0; i < 22; i++) {
    const [x, z] = [(mixed(i) - 0.5) * 0.28, -0.042 - mixed(i, 4) * 0.045];
    out.push(part(cone(0.0055 + mixed(i, 6) * 0.003, 0.013 + mixed(i, 5) * 0.008, 6), [74, 98, 62], [x, 0.128, z])); // prettier-ignore
  }
  for (const [x, z] of [
    [-0.12, 0.082],
    [0.118, 0.078],
    [-0.096, 0.1],
    [0.09, 0.102],
    [0.03, 0.104],
  ] as const)
    out.push(...treeOf(x, z, 0.022, 'cypress', 0));
  return out;
}

/** Chichén Itzá: nine terraces, four stairs and the temple; serpents at the northern stair. */
function elCastillo(): Parts {
  const lime: RGB = named([222, 210, 182], S.plaster);
  const pale: RGB = named([238, 228, 204], S.plaster);
  const panel: RGB = named([190, 174, 144], S.stone);
  const red: RGB = [164, 66, 48];
  const out: Parts = [part(cyl(0.146, 0.15, 0.002, 40), C.court, [0, 0, 0])];
  const [n, W, top, H] = [9, 0.176, 0.062, 0.084];
  const y0 = 0.0018;
  const at = (i: number) => W + ((top - W) * i) / n;
  for (let i = 0; i < n; i++) {
    const w = at(i);
    out.push(part(battered(w, w, H / n, 0.0018), i % 2 ? lime : pale, [0, y0 + (H * i) / n, 0]));
  }
  // Sunken panels on every terrace, either side of the stairs.
  out.push(
    ...round4(() => {
      const p: Parts = [];
      for (let i = 0; i < n; i++) {
        const w = at(i);
        const room = w / 2 - 0.022;
        const m = i > 6 ? 1 : i > 3 ? 2 : 3;
        for (const s of [-1, 1])
          for (let k = 0; k < m; k++)
            p.push(
              part(box((room / m) * 0.62, (H / n) * 0.56, 0.0012), panel, [
                s * (0.0195 + (room * (k + 0.5)) / m),
                y0 + (H * (i + 0.18)) / n,
                w / 2 - 0.0009,
              ]),
            );
      }
      p.push(
        ...put(flight(0.034, top / 2, (W - top) / 2 + 0.007, H, 18, pale, lime, 0.14), 0, y0, 0),
      );
      return p;
    }),
  );
  // Great serpent heads at the foot of the northern stair.
  for (const s of [-1, 1])
    out.push(
      ...put(
        [
          part(battered(0.0112, 0.02, 0.0094, 0.0014, 0.0024), pale, [0, 0, 0]),
          part(box(0.0104, 0.0034, 0.014), pale, [0, 0.0078, 0.0085], 0, [1, 1, 1], -0.24),
          part(box(0.0078, 0.0022, 0.0075), red, [0, 0.005, 0.0082]),
          part(box(0.0122, 0.002, 0.0022), C.shade, [0, 0.0066, 0.0035]),
        ],
        s * 0.0148,
        y0,
        W / 2 + 0.0145,
      ),
    );
  // The temple: three openings to the north between serpent columns, a red band and a crest.
  const yt = y0 + H;
  out.push(
    part(box(0.044, 0.02, 0.04), lime, [0, yt, 0]),
    part(battered(0.048, 0.044, 0.0065, -0.0012), red, [0, yt + 0.0185, 0]),
    part(box(0.05, 0.0018, 0.046), pale, [0, yt + 0.025, 0]),
    part(battered(0.044, 0.04, 0.003, 0.003), lime, [0, yt + 0.0266, 0]),
  );
  for (const x of [-0.013, 0, 0.013])
    out.push(part(box(0.0082, 0.0145, 0.0012), C.shade, [x, yt, 0.0199]));
  for (const x of [-0.0065, 0.0065])
    out.push(part(cyl(0.0019, 0.0021, 0.0148, 8), pale, [x, yt, 0.0205]));
  for (const r of [Math.PI / 2, Math.PI, -Math.PI / 2])
    out.push(...put([part(box(0.008, 0.0135, 0.0012), C.shade, [0, yt, r === Math.PI ? 0.0199 : 0.0219])], 0, 0, 0, r)); // prettier-ignore
  for (let i = 0; i < 8; i++)
    out.push(part(cone(0.0026, 0.0068, 4), pale, [-0.021 + i * 0.006, yt + 0.0266, 0.0205]));
  // Small platforms of the plaza, and the forest's edge.
  for (const [x, z] of [
    [-0.066, 0.108],
    [0.07, 0.106],
  ] as const)
    out.push(
      part(battered(0.026, 0.026, 0.0075, 0.0014), lime, [x, y0, z]),
      ...round4(() => [part(wedge(0.0085, 0.006, 0.0075), pale, [0, 0, 0.0115])]).map((g) =>
        g.translate(x, y0, z),
      ),
    );
  for (let i = 0; i < 9; i++) {
    const a = 2.6 + i * 0.5;
    out.push(...treeOf(Math.cos(a) * 0.137, Math.sin(a) * 0.137 * (Math.sin(a) > 0 ? 0.6 : 1), 0.024 + (i % 3) * 0.004)); // prettier-ignore
  }
  return out;
}

/** Tiwanaku: the gateway of one stone in its court, the terraces of Akapana behind. */
function gateSun(): Parts {
  const grey: RGB = named([152, 150, 154], S.plaster);
  const light: RGB = [196, 194, 194];
  const band: RGB = [122, 120, 126];
  const red: RGB = named([178, 130, 102], S.stone);
  const red2: RGB = named([196, 150, 120], S.stone);
  const out: Parts = [
    part(cyl(0.142, 0.146, 0.0016, 36), DRY, [0, 0, 0], 0, [1, 1, 0.94]),
    part(box(0.214, 0.003, 0.108), C.court, [0, 0, 0.034]),
  ];
  // Akapana: six low terraces of red stone, a sunken court on its summit.
  for (let i = 0; i < 6; i++) {
    const [w, d] = [0.19 - i * 0.015, 0.082 - i * 0.0085];
    out.push(
      part(battered(w, d, 0.0062, 0.0008), i % 2 ? red : red2, [0, 0.0014 + i * 0.0062, -0.076]),
      part(battered(w * 0.56, d + 0.014, 0.0062, 0.0008), i % 2 ? red : red2, [0, 0.0014 + i * 0.0062, -0.076]), // prettier-ignore
    );
  }
  out.push(part(box(0.036, 0.0012, 0.017), WATER, [0, 0.0384, -0.076]));
  // The court of Kalasasaya: tall uprights with fitted stones between them, open to the front.
  const row = (len: number): Parts => {
    const p: Parts = [part(box(len, 0.0125, 0.004), red2, [0, 0, 0])];
    const n = Math.round(len / 0.0145);
    for (let i = 0; i <= n; i++)
      p.push(part(battered(0.0052, 0.0062, 0.0195 + (i % 3) * 0.0012, 0.0006), red, [(i / n - 0.5) * len, 0, 0])); // prettier-ignore
    return p;
  };
  const y = 0.0028;
  out.push(...put(row(0.2), 0, y, -0.016));
  for (const s of [-1, 1]) {
    out.push(...put(row(0.1), s * 0.1, y, 0.035, Math.PI / 2));
    out.push(...put(row(0.072), s * 0.064, y, 0.086));
  }
  out.push(...stairs(0.05, 0.104, 0.0045, 0.012, 3, red2, 0, 0.0012));
  // The gateway itself.
  const [W, H, t, dw, dh, z] = [0.104, 0.08, 0.018, 0.0235, 0.037, 0.03];
  const side = (W - dw) / 2;
  // (Laid in courses so that it reads as solid while it is raised.)
  for (let i = 0; i < 5; i++) {
    for (const s of [-1, 1])
      out.push(part(box(side, dh / 5, t), grey, [(s * (dw + side)) / 2, y + (dh * i) / 5, z]));
    out.push(part(box(W, (H - dh) / 5, t), grey, [0, y + dh + ((H - dh) * i) / 5, z]));
  }
  // Stepped frame of the door, and two tall niches in the back of the stone.
  out.push(
    part(box(dw + 0.01, 0.0022, 0.0014), light, [0, y + dh + 0.0028, z + t / 2]),
    part(box(0.0022, dh + 0.004, 0.0014), light, [-dw / 2 - 0.0042, y, z + t / 2]),
    part(box(0.0022, dh + 0.004, 0.0014), light, [dw / 2 + 0.0042, y, z + t / 2]),
  );
  for (const s of [-1, 1])
    out.push(part(box(0.014, 0.022, 0.0012), C.shade, [s * 0.031, y + 0.006, z - t / 2]));
  // The frieze: attendants in three rows, a border of meanders, the rayed figure in the middle.
  const f = z + t / 2;
  out.push(part(box(W - 0.004, 0.0385, 0.0012), band, [0, y + 0.0395, f]));
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        const [x, v] = [s * (0.0158 + i * 0.0076), y + 0.0478 + r * 0.0096];
        out.push(
          part(box(0.0058, 0.0078, 0.0014), grey, [x, v, f + 0.0003]),
          part(box(0.0022, 0.0044, 0.0022), light, [x - s * 0.0006, v + 0.0006, f + 0.0006]),
          part(box(0.0024, 0.0022, 0.0022), light, [x - s * 0.0008, v + 0.0052, f + 0.0006]),
          part(box(0.002, 0.0034, 0.0018), light, [x + s * 0.0016, v + 0.0026, f + 0.0006], 0, [1, 1, 1], 0, -s * 0.5), // prettier-ignore
        );
      }
  for (let i = 0; i < 15; i++)
    out.push(part(box(0.0042, i % 2 ? 0.0044 : 0.0024, 0.0018), light, [(i - 7) * 0.0066, y + 0.0408, f + 0.0004])); // prettier-ignore
  out.push(
    part(box(0.02, 0.0305, 0.0014), grey, [0, y + 0.0466, f + 0.0004]),
    part(box(0.016, 0.003, 0.003), light, [0, y + 0.047, f + 0.0006]),
    part(box(0.0112, 0.003, 0.003), light, [0, y + 0.05, f + 0.0006]),
    part(battered(0.0092, 0.003, 0.0105, 0.0012, 0), light, [0, y + 0.053, f + 0.001]),
    part(box(0.0072, 0.0076, 0.004), light, [0, y + 0.0638, f + 0.0012]),
    part(box(0.0015, 0.0017, 0.0044), band, [-0.0017, y + 0.0676, f + 0.0012]),
    part(box(0.0015, 0.0017, 0.0044), band, [0.0017, y + 0.0676, f + 0.0012]),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.0014, 0.0155, 0.0028), light, [s * 0.0082, y + 0.051, f + 0.0008]),
      part(box(0.0042, 0.0014, 0.0028), light, [s * 0.006, y + 0.0598, f + 0.0008]),
    );
  for (let i = 0; i < 11; i++) {
    const a = Math.PI * (-0.12 + (1.24 * i) / 10);
    out.push(
      part(
        box(0.0013, 0.0038, 0.0026),
        light,
        [Math.cos(a) * 0.0052, y + 0.0674 + Math.sin(a) * 0.0052, f + 0.0006],
        0,
        [1, 1, 1],
        0,
        a - Math.PI / 2,
      ),
    );
  }
  // Standing stones of the court.
  out.push(
    part(battered(0.0068, 0.0062, 0.025, 0.0004), red, [-0.074, y, 0.056]),
    part(battered(0.0068, 0.0062, 0.021, 0.0004), red, [0.074, y, 0.056]),
  );
  // Raised fields with their water channels.
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++)
      out.push(
        part(box(0.034, 0.0026, 0.0052), named([128, 146, 78], S.field), [s * 0.064, 0, 0.1 + i * 0.0088], s * 0.1), // prettier-ignore
        part(box(0.034, 0.002, 0.0026), WATER, [s * 0.064, 0, 0.1044 + i * 0.0088], s * 0.1),
      );
  return out;
}

/** Mitla: three halls on their platforms round a court, their walls set with stone mosaic. */
function mitlaColumns(): Parts {
  const stucco: RGB = named([222, 208, 178], S.plaster);
  const base: RGB = named([190, 176, 150], S.stone);
  const red: RGB = [150, 54, 42];
  const cream: RGB = [244, 232, 204];
  const roof: RGB = named([196, 180, 150], S.mud);
  const out: Parts = [
    part(cyl(0.139, 0.143, 0.0016, 36), EARTH, [0, 0, 0]),
    part(box(0.15, 0.003, 0.13), C.court, [0, 0, 0.012]),
  ];
  /** A stretch of wall facing +z: stucco frames round three rows of fret. */
  const panels = (len: number, h: number, seed: number): Parts => {
    const p: Parts = [];
    const rh = h * 0.215;
    for (let r = 0; r < 3; r++) {
      const v = h * (0.14 + r * 0.275);
      p.push(part(box(len, rh, 0.0012), red, [0, v, 0.0003]));
      const n = Math.max(1, Math.round(len / 0.0066));
      const w = len / n;
      for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * len;
        if ((r + seed) % 3 === 0)
          // Steps with a hook.
          p.push(
            part(box(w * 0.3, rh * 0.28, 0.0018), cream, [x - w * 0.3, v + rh * 0.08, 0.0006]),
            part(box(w * 0.3, rh * 0.28, 0.0018), cream, [x - w * 0.06, v + rh * 0.36, 0.0006]),
            part(box(w * 0.44, rh * 0.26, 0.0018), cream, [x + w * 0.24, v + rh * 0.66, 0.0006]),
          );
        else if ((r + seed) % 3 === 1)
          // Lozenges.
          p.push(part(box(rh * 0.56, rh * 0.56, 0.0018), cream, [x, v + rh * 0.12, 0.0006], 0, [1, 1, 1], 0, 0.785)); // prettier-ignore
        // Meanders.
        else
          p.push(
            part(box(w * 0.74, rh * 0.2, 0.0018), cream, [x, v + rh * 0.08, 0.0006]),
            part(box(w * 0.2, rh * 0.8, 0.0018), cream, [x + w * 0.27, v + rh * 0.08, 0.0006]),
            part(box(w * 0.4, rh * 0.2, 0.0018), cream, [x, v + rh * 0.66, 0.0006]),
          );
      }
    }
    return p;
  };
  /** A hall on its platform, front to +z, hollow, with columns inside when `cols` is given. */
  const hall = (w: number, d: number, h: number, ph: number, seed: number, cols = 0): Parts => {
    const t = 0.005;
    const [doors, dw, pier] = [3, 0.0092, 0.0048];
    const mid = doors * dw + (doors - 1) * pier;
    const side = (w - mid) / 2;
    const p: Parts = [
      part(battered(w + 0.016, d + 0.018, ph, 0.0016), base, [0, 0, 0]),
      part(box(w - 0.004, 0.0008, d - 0.004), C.shade, [0, ph, 0]),
    ];
    const y = ph;
    p.push(
      part(box(w, h, t), stucco, [0, y, -d / 2 + t / 2]),
      part(box(t, h, d), stucco, [-w / 2 + t / 2, y, 0]),
      part(box(t, h, d), stucco, [w / 2 - t / 2, y, 0]),
      part(box(mid + 0.004, h * 0.34, t), stucco, [0, y + h * 0.66, d / 2 - t / 2]),
      ...put(panels(mid, h * 0.36, seed + 1), 0, y + h * 0.64, d / 2),
    );
    for (const s of [-1, 1]) {
      p.push(part(box(side, h, t), stucco, [(s * (mid + side)) / 2, y, d / 2 - t / 2]));
      p.push(part(box(pier, h * 0.68, t), stucco, [(s * (pier + dw)) / 2, y, d / 2 - t / 2]));
      const n = side > 0.04 ? 2 : 1;
      for (let i = 0; i < n; i++)
        p.push(...put(panels((side / n) * 0.84, h, seed + i), s * (mid / 2 + (side * (i + 0.52)) / n), y, d / 2)); // prettier-ignore
      p.push(...put(panels(d * 0.84, h, seed + 1), (s * w) / 2, y, 0, (s * Math.PI) / 2));
    }
    for (let i = 0; i < cols; i++)
      p.push(part(cyl(0.0026, 0.0032, h, 10), cream, [((i + 0.5) / cols - 0.5) * (w - 0.014), y, 0])); // prettier-ignore
    p.push(
      part(battered(w + 0.004, d + 0.004, 0.0044, -0.001), red, [0, y + h, 0]),
      part(battered(w + 0.002, d + 0.002, 0.0028, 0.002), roof, [0, y + h + 0.0044, 0]),
      ...put(flight(mid + 0.012, 0, 0.012, ph, 4, base, base, 0.08), 0, 0, d / 2 + 0.007),
    );
    return p;
  };
  const y = 0.0014;
  out.push(...put(hall(0.142, 0.038, 0.031, 0.0105, 0, 6), 0, y, -0.052));
  // The inner court behind it, reached by a single low passage.
  out.push(
    part(battered(0.066, 0.05, 0.0105, 0.0014), base, [0, y, -0.094]),
    part(box(0.056, 0.026, 0.042), stucco, [0, y + 0.0105, -0.094]),
    part(box(0.02, 0.0012, 0.014), C.shade, [0, y + 0.0364, -0.094]),
    part(box(0.058, 0.0034, 0.0045), red, [0, y + 0.036, -0.1155]),
  );
  for (const s of [-1, 1]) {
    out.push(...put(panels(0.036, 0.026, 1), s * 0.028, y + 0.0105, -0.094, (s * Math.PI) / 2));
    out.push(
      part(box(0.0045, 0.0034, 0.044), red, [s * 0.027, y + 0.036, -0.094]),
      ...put(hall(0.088, 0.027, 0.021, 0.0075, 2), s * 0.0905, y, 0.02, (-s * Math.PI) / 2),
    );
  }
  // A low altar in the court, and the dry valley's plants.
  out.push(part(battered(0.02, 0.02, 0.0045, 0.0012), C.lime, [0, 0.003, 0.03]));
  for (const [x, z] of [
    [-0.066, 0.098],
    [0.07, 0.1],
    [-0.03, 0.112],
    [0.036, 0.114],
  ] as const)
    for (let i = 0; i < 3; i++)
      out.push(part(cyl(0.0016, 0.0018, 0.012 + ((i * 5) % 3) * 0.003, 6), [92, 124, 82], [x + i * 0.0042, 0.0012, z])); // prettier-ignore
  return out;
}

/** Cahokia: the four-terraced mound of earth, its timber hall, the plaza and the palisade. */
function monksMound(): Parts {
  const sides: RGB = named([112, 130, 66], S.land);
  const tops: RGB = named([144, 154, 86], S.land);
  const logs: RGB = named([176, 140, 90], S.planks);
  const out: Parts = [
    part(cyl(0.19, 0.194, 0.0016, 36), TURF, [0, 0, 0.012], 0, [1, 1, 0.96]),
    part(box(0.2, 0.0024, 0.056), EARTH, [0, 0, 0.144]),
  ];
  const y0 = 0.0012;
  const earth = (x: number, z: number, y: number, w: number, d: number, h: number): void => {
    const s = h * 0.86;
    out.push(
      part(battered(w, d, h, s), sides, [x, y, z]),
      part(box(w - 2 * s - 0.001, 0.0009, d - 2 * s - 0.001), tops, [x, y + h - 0.0003, z]),
    );
  };
  earth(0, 0, y0, 0.28, 0.236, 0.021);
  earth(0, -0.03, y0 + 0.021, 0.244, 0.142, 0.022);
  earth(-0.076, 0.044, y0 + 0.021, 0.07, 0.05, 0.011);
  earth(0.014, -0.042, y0 + 0.043, 0.176, 0.092, 0.012);
  const top = y0 + 0.055;
  /** A house of upright logs under a steep thatch. */
  const house = (x: number, z: number, y: number, w: number, d: number, h: number): Parts => {
    const e = 1.14;
    const [rw, rd, rh] = [(w * e) / 2, (d * e) / 2, h * 1.75];
    const k = w * 0.36;
    return put(
      [
        part(box(w, h, d), logs, [0, 0, 0]),
        part(box(w * 0.13, h * 0.8, 0.0012), C.shade, [0, 0, d / 2]),
        part(
          mesh([
            ...quad([-rw, 0, rd], [rw, 0, rd], [k, rh, 0], [-k, rh, 0]),
            ...quad([rw, 0, -rd], [-rw, 0, -rd], [-k, rh, 0], [k, rh, 0]),
            [rw, 0, rd],
            [rw, 0, -rd],
            [k, rh, 0],
            [-rw, 0, -rd],
            [-rw, 0, rd],
            [-k, rh, 0],
          ]),
          THATCH,
          [0, h * 0.86, 0],
        ),
        part(box(w * 0.74, h * 0.1, 0.0018), C.wood, [0, h * 0.86 + rh - 0.0006, 0]),
      ],
      x,
      y,
      z,
    );
  };
  out.push(...house(0.014, -0.046, top, 0.078, 0.034, 0.0155));
  out.push(
    part(cyl(0.0012, 0.0016, 0.05, 6), C.wood, [-0.036, top, -0.018]),
    part(box(0.012, 0.0062, 0.0008), C.lacquer, [-0.0296, top + 0.042, -0.018]),
  );
  out.push(
    ...house(-0.082, 0.044, y0 + 0.032, 0.022, 0.014, 0.008),
    ...house(0.076, 0.066, y0 + 0.021, 0.026, 0.015, 0.0085),
  );
  // The long stair of logs up the southern face.
  out.push(
    ...put(flight(0.022, 0, 0.026, 0.021, 7, logs, C.wood, 0.1), 0, y0, 0.0995),
    ...put(flight(0.022, 0, 0.028, 0.022, 7, logs, C.wood, 0.1), 0, y0 + 0.021, 0.0225),
    ...put(flight(0.02, 0, 0.0165, 0.012, 4, logs, C.wood, 0.1), 0, y0 + 0.043, -0.0065),
  );
  // Lesser mounds, houses by the plaza, and a pond where earth was dug.
  for (const s of [-1, 1]) {
    earth(s * 0.087, 0.143, 0.0012, 0.042, 0.034, 0.0105);
    out.push(...house(s * 0.087, 0.143, 0.0117, 0.016, 0.0125, 0.0065));
    out.push(...house(s * 0.048, 0.15, 0.0022, 0.014, 0.0115, 0.0065));
  }
  out.push(part(cyl(0.02, 0.02, 0.002, 18), WATER, [-0.158, 0, 0.068], 0, [1, 1, 0.7]));
  // The palisade with its bastions, open in the middle.
  for (let i = 0; i < 70; i++) {
    const a = 0.62 + (i / 69) * 1.9;
    const [x, z] = [Math.cos(a) * 0.186, 0.012 + Math.sin(a) * 0.176];
    if (Math.abs(x) < 0.014) continue;
    out.push(part(cone(0.0022, 0.0135, 5), logs, [x, 0.001, z]));
    out.push(part(cyl(0.0017, 0.0018, 0.0085, 5), logs, [x, 0.001, z]));
    if (i % 14 === 7)
      out.push(part(box(0.0085, 0.014, 0.0085), logs, [x * 1.015, 0.001, z * 1.015], -a));
  }
  for (const [x, z, h] of [
    [0.158, 0.05, 0.028],
    [0.164, 0.024, 0.024],
    [-0.166, 0.02, 0.026],
    [-0.158, -0.04, 0.03],
    [0.156, -0.05, 0.026],
  ] as const)
    out.push(...treeOf(x, z, h));
  return out;
}

/** Chaco Canyon: the great house, a D of rooms stepping down to its plaza of kivas. */
function puebloBonito(): Parts {
  const wall: RGB = named([204, 160, 106], S.brick);
  const wall2: RGB = named([188, 146, 96], S.brick);
  const roof: RGB = named([218, 184, 134], S.mud);
  const inner: RGB = named([170, 128, 84], S.mud);
  const out: Parts = [part(cyl(0.142, 0.146, 0.0016, 40), DRY, [0, 0, -0.01], 0, [1, 1, 0.94])];
  const [R, depth, n, rows, z0] = [0.124, 0.0128, 22, 5, 0.052];
  const pt = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, z0 - Math.sin(a) * r * 0.94]; // prettier-ignore
  out.push(part(cyl(R, R, 0.0022, 40), EARTH, [0, 0, z0 - R * 0.42], 0, [0.9, 1, 0.5]));
  // Rooms in five arcs, highest behind; some stand a storey lower.
  const [w1, w2, tops]: V3[][] = [[], [], []];
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < n; i++) {
      const [a0, a1] = [(Math.PI * i) / n, (Math.PI * (i + 1)) / n];
      const [ro, ri] = [R - k * depth, R - (k + 1) * depth];
      const y = 0.0098 * (rows - k) - ((i * 7 + k * 3) % 5 === 0 ? 0.0048 : 0);
      const w = (i + k) % 3 ? w1! : w2!;
      w.push(
        ...quad(pt(ro, a1, 0), pt(ro, a0, 0), pt(ro, a0, y), pt(ro, a1, y)).reverse(),
        ...quad(pt(ri, a1, 0), pt(ri, a0, 0), pt(ri, a0, y), pt(ri, a1, y)),
        ...quad(pt(ri, a0, 0), pt(ro, a0, 0), pt(ro, a0, y), pt(ri, a0, y)),
        ...quad(pt(ro, a1, 0), pt(ri, a1, 0), pt(ri, a1, y), pt(ro, a1, y)),
      );
      // Low walls round each flat roof.
      const e = 0.0012;
      const [b0, b1] = [a0 + e / ro, a1 - e / ro];
      tops!.push(...quad(pt(ri + e, b1, y), pt(ri + e, b0, y), pt(ro - e, b0, y), pt(ro - e, b1, y))); // prettier-ignore
      w.push(
        ...quad(pt(ri, a1, y), pt(ri, a0, y), pt(ro, a0, y), pt(ro, a1, y)).map(([x, v, z]): V3 => [
          x,
          v - 0.0003,
          z,
        ]),
      );
      const am = (a0 + a1) / 2;
      const turn = am - Math.PI / 2;
      if ((i + k) % 2 === 0)
        out.push(part(box(0.0028, 0.0042, 0.001), C.shade, pt(ri, am, y - 0.0066), turn));
      if (k === 0 && i % 2)
        for (const v of [0.014, 0.0265])
          out.push(part(box(0.0024, 0.003, 0.001), C.shade, pt(ro, am, v), turn));
      for (const s of [-1, 1])
        out.push(part(box(0.001, 0.001, 0.0026), C.wood, pt(ri, am + s * 0.028 * (1 + k * 0.2), y - 0.0018), turn)); // prettier-ignore
      if ((i * 5 + k) % 6 === 2) {
        const [x, , z] = pt((ro + ri) / 2, am, y);
        out.push(
          part(box(0.0034, 0.0006, 0.003), C.shade, [x, y, z], turn),
          part(box(0.0007, 0.0085, 0.0007), C.wood, [x, y, z], turn, [1, 1, 1], 0.3),
          part(box(0.0007, 0.0085, 0.0007), C.wood, [x + 0.0016, y, z], turn, [1, 1, 1], 0.3),
        );
      }
    }
  out.push(part(mesh(w1!), wall), part(mesh(w2!), wall2), part(mesh(tops!), roof));
  // The straight front of low rooms, with its way in, and the wall that parts the plaza.
  for (const s of [-1, 1])
    for (let i = 0; i < 8; i++) {
      const [x, h] = [s * (0.0125 + i * 0.0148), 0.0102 + ((i * 3) % 4) * 0.0012];
      out.push(
        part(box(0.0148, h, 0.0125), i % 2 ? wall : wall2, [x, 0, z0 + 0.004]),
        part(box(0.0124, 0.0006, 0.0101), roof, [x, h, z0 + 0.004]),
      );
      if (i % 2) out.push(part(box(0.0026, 0.0036, 0.001), C.shade, [x, 0.003, z0 + 0.0102]));
    }
  out.push(part(box(0.0052, 0.009, 0.054), wall, [0, 0, z0 - 0.028]));
  // Kivas: round walls, sunken floors or flat roofs with a hatch and ladder.
  const kiva = (x: number, z: number, r: number, great = false): void => {
    out.push(
      part(new THREE.CylinderGeometry(r, r, 0.0062, 22, 1, true).translate(0, 0.0031, 0), wall, [x, 0.002, z]), // prettier-ignore
      part(new THREE.RingGeometry(r * 0.84, r, 22).rotateX(-Math.PI / 2), roof, [x, 0.0082, z]),
    );
    if (great)
      out.push(
        part(cyl(r * 0.85, r * 0.85, 0.0032, 22), inner, [x, 0, z]),
        part(new THREE.CylinderGeometry(r * 0.84, r * 0.84, 0.006, 22, 1, true).scale(-1, 1, 1).translate(0, 0.003, 0), inner, [x, 0.0022, z]), // prettier-ignore
        part(box(r * 0.3, 0.0044, r * 0.3), wall2, [x, 0.0022, z]),
        ...[-1, 1].flatMap((u) =>
          [-1, 1].map(
            (v) =>
            part(cyl(r * 0.07, r * 0.07, 0.011, 6), C.wood, [x + u * r * 0.42, 0.0022, z + v * r * 0.42]), // prettier-ignore
          ),
        ),
      );
    else
      out.push(
        part(cyl(r * 0.85, r * 0.85, 0.0078, 22), roof, [x, 0, z]),
        part(box(r * 0.34, 0.0006, r * 0.3), C.shade, [x, 0.0079, z]),
        part(box(0.0008, 0.0125, 0.0008), C.wood, [x - 0.0009, 0.0074, z], 0, [1, 1, 1], -0.28),
        part(box(0.0008, 0.0125, 0.0008), C.wood, [x + 0.0009, 0.0074, z], 0, [1, 1, 1], -0.28),
      );
  };
  kiva(-0.03, z0 - 0.02, 0.0165, true);
  kiva(0.029, z0 - 0.019, 0.0145, true);
  for (const [x, z, r] of [
    [-0.045, 0.0385, 0.008],
    [-0.022, 0.0475, 0.0075],
    [0.02, 0.0475, 0.0075],
    [0.043, 0.0385, 0.008],
  ] as const)
    kiva(x, z0 - z, r);
  // Low mounds before the front, the road between them, and desert brush.
  for (const s of [-1, 1])
    out.push(part(battered(0.05, 0.016, 0.0042, 0.004), EARTH, [s * 0.044, 0.0012, 0.086]));
  out.push(part(box(0.0125, 0.0022, 0.05), EARTH, [0, 0, 0.088]));
  for (let i = 0; i < 12; i++) {
    const a = 0.35 + (i / 11) * 2.45;
    out.push(part(new THREE.IcosahedronGeometry(0.0034, 0), [136, 144, 100], [Math.cos(a) * 0.13, 0.003, Math.sin(a) * 0.104])); // prettier-ignore
  }
  return out;
}

/** El Tajín: six tiers of niches and the temple, with the fretted borders of its one stair. */
function pyramidNiches(): Parts {
  const red: RGB = named([176, 92, 70], S.plaster);
  const lip: RGB = named([198, 118, 90], S.plaster);
  const back: RGB = named([222, 178, 142], S.plaster);
  const pale: RGB = named([232, 214, 178], S.plaster);
  const dark: RGB = [54, 26, 30];
  const out: Parts = [
    part(cyl(0.12, 0.124, 0.0018, 32), TURF, [0, 0, 0.004]),
    part(box(0.158, 0.0036, 0.158), named([200, 188, 158], S.stone), [0, 0, 0]),
  ];
  const y0 = 0.0034;
  const h = 0.0132;
  const counts = [15, 13, 11, 9, 7, 5];
  // Each tier: a sloping foot, a row of deep niches, and a cornice leaning outwards.
  for (let i = 0; i < 6; i++) {
    const w = 0.14 - i * 0.0188;
    const y = y0 + i * h;
    out.push(
      part(battered(w, w, 0.0036, 0.0028), red, [0, y, 0]),
      part(box(w - 0.0062, 0.0066, w - 0.0062), back, [0, y + 0.0036, 0]),
      part(battered(w - 0.0062, w - 0.0062, 0.0032, -0.0036), lip, [0, y + 0.01, 0]),
    );
    const n = counts[i]!;
    const step = (w - 0.0085) / n;
    out.push(
      ...round4((q) =>
        Array.from({ length: n }, (_, k) => (k + 0.5 - n / 2) * step)
          .filter((x) => q !== 0 || Math.abs(x) > 0.0195)
          .map((x) =>
            part(box(step * 0.66, 0.0052, 0.0009), dark, [x, y + 0.0043, (w - 0.0062) / 2]),
          ),
      ),
    );
  }
  const top = y0 + 6 * h;
  // The temple, the seventh tier.
  out.push(
    part(box(0.0225, 0.012, 0.02), red, [0, top, -0.001]),
    part(box(0.009, 0.0095, 0.001), dark, [0, top, 0.0092]),
    part(battered(0.0225, 0.02, 0.0045, -0.0034), lip, [0, top + 0.012, -0.001]),
    part(box(0.0262, 0.0008, 0.0237), pale, [0, top + 0.0162, -0.001]),
  );
  // The stair, its borders with stepped frets, and small altars up the middle.
  const [run, zs] = [0.062, 0.0135];
  out.push(...put(flight(0.036, 0, run, top - y0, 20, pale, red, 0.2), 0, y0, zs));
  const slope = Math.atan2(top - y0, run);
  for (const s of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const u = (i + 0.4) / 9.4;
      const p: V3 = [s * 0.0144, y0 + (top - y0) * u * 1.03 + 0.0012, zs + run * 1.05 * (1 - u)];
      out.push(
        part(box(0.0046, 0.0011, 0.0016), pale, p, 0, [1, 1, 1], slope - Math.PI / 2),
        part(box(0.0014, 0.0011, 0.0052), pale, [p[0] - s * 0.0016, p[1], p[2]], 0, [1, 1, 1], slope), // prettier-ignore
      );
    }
  for (let i = 0; i < 5; i++) {
    const u = 0.1 + i * 0.185;
    const [y, z] = [y0 + (top - y0) * u, zs + run * (1 - u)];
    out.push(part(box(0.0125, 0.0092, 0.0052), back, [0, y, z]));
    for (const x of [-0.0038, 0, 0.0038])
      out.push(part(box(0.0026, 0.0052, 0.0008), dark, [x, y + 0.0025, z + 0.0026]));
  }
  // The forest close around.
  for (const [i, a] of [-0.36, 0.02, 0.34, 2.8, 3.16, 3.5, 4.36, 4.72, 5.06].entries())
    out.push(...treeOf(Math.cos(a) * 0.108, 0.004 + Math.sin(a) * 0.108, 0.03 + (i % 4) * 0.005));
  return out;
}

/** Cusco: three tiers of zigzag walls of giant stones, and the towers on the hill above. */
function sacsayhuaman(): Parts {
  const tones: RGB[] = [
    named([176, 172, 162], S.plaster),
    named([160, 156, 148], S.plaster),
    named([190, 184, 172], S.plaster),
    named([148, 146, 142], S.plaster),
  ];
  const ashlar: RGB = named([184, 176, 160], S.stone);
  const grass: RGB = named([156, 152, 84], S.land);
  const out: Parts = [part(cyl(0.19, 0.196, 0.0016, 40), grass, [0, 0, 0], 0, [1, 1, 0.76])];
  const [teeth, step, amp] = [12, 0.0248, 0.0066];
  const L = teeth * step;
  /** One terrace: its zigzag wall along the front and the ground it holds behind. */
  const terrace = (z: number, y: number, h: number, w: number, back: number, seed: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= teeth; i++) {
      const x = (i / teeth - 0.5) * L * w;
      // The line bows back at both ends, following the hill.
      pts.push([x, z + (i % 2 ? amp : -amp) - 1.1 * x * x]);
    }
    const shape = new THREE.Shape();
    shape.moveTo(pts[0]![0], -pts[0]![1]);
    for (const [x, v] of pts.slice(1)) shape.lineTo(x, -v);
    shape.lineTo(pts[teeth]![0] * 0.94, back);
    shape.lineTo(pts[0]![0] * 0.94, back);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: h - 0.001, bevelEnabled: false });
    g.rotateX(-Math.PI / 2);
    out.push(part(g, grass, [0, y, 0]));
    for (let i = 0; i < teeth; i++) {
      const [[x0, z1], [x1, z2]] = [pts[i]!, pts[i + 1]!];
      const len = Math.hypot(x1 - x0, z2 - z1) + 0.0012;
      const rot = Math.atan2(-(z2 - z1), x1 - x0);
      const [mx, mz] = [(x0 + x1) / 2, (z1 + z2) / 2];
      // Giants below, smaller stones above.
      out.push(
        ...put(blocks(len, h * 0.62, 0.0055, 1, 0.0135, seed + i * 5, tones), mx, y, mz, rot),
      );
      out.push(...put(blocks(len, h * 0.42, 0.0048, 1, 0.0082, seed + i * 5 + 2, tones), mx, y + h * 0.62, mz, rot)); // prettier-ignore
    }
  };
  terrace(0.082, 0.001, 0.027, 1, 0.1, 3);
  terrace(0.05, 0.027, 0.0205, 0.94, 0.094, 100);
  terrace(0.02, 0.0465, 0.0165, 0.87, 0.086, 200);
  // Gateways through the walls, with their stairs.
  out.push(
    part(battered(0.0095, 0.004, 0.0195, 0.0012, 0), C.shade, [0.0124, 0.001, 0.0852]),
    part(box(0.0135, 0.0038, 0.0062), tones[2]!, [0.0124, 0.0205, 0.0845]),
    part(battered(0.0085, 0.004, 0.0145, 0.001, 0), C.shade, [-0.035, 0.027, 0.0512]),
    part(box(0.012, 0.0034, 0.006), tones[2]!, [-0.035, 0.0415, 0.0508]),
  );
  // The round tower of three rings between two square ones, under thatch.
  const y = 0.062;
  const [cx, cz] = [0, -0.036];
  for (const [r, h, v] of [
    [0.029, 0.012, 0],
    [0.0205, 0.024, 0],
    [0.0125, 0.042, 0],
  ] as const) {
    out.push(
      part(cyl(r - 0.0008, r, h, 22), ashlar, [cx, y + v, cz]),
      part(cyl(r - 0.0016, r - 0.0016, 0.0006, 22), EARTH, [cx, y + v + h, cz]),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      out.push(part(box(0.0024, 0.0042, 0.001), C.shade, [cx + Math.sin(a) * (r - 0.0004), y + h - 0.0075, cz + Math.cos(a) * (r - 0.0004)], a)); // prettier-ignore
    }
  }
  out.push(part(cone(0.0155, 0.016, 16), THATCH, [cx, y + 0.042, cz]));
  for (const s of [-1, 1]) {
    out.push(
      part(battered(0.024, 0.022, 0.034, 0.0012), ashlar, [s * 0.064, y, -0.034]),
      part(hip(0.0275, 0.0255, 0.013), THATCH, [s * 0.064, y + 0.034, -0.034]),
      part(box(0.004, 0.0062, 0.001), C.shade, [s * 0.064, y + 0.017, -0.0232]),
      part(box(0.004, 0.0072, 0.001), C.shade, [s * 0.064, y, -0.0228]),
    );
    // Storehouses.
    for (let i = 0; i < 3; i++)
      out.push(
        part(box(0.013, 0.007, 0.009), ashlar, [s * (0.094 + (i % 2) * 0.004), y, -0.062 + i * 0.0185]), // prettier-ignore
        part(hip(0.0155, 0.0115, 0.0068), THATCH, [s * (0.094 + (i % 2) * 0.004), y + 0.007, -0.062 + i * 0.0185]), // prettier-ignore
      );
  }
  // Boulders on their way up the hill, and thin trees.
  for (const [x, z, k] of [
    [-0.09, 0.116, 0.0085],
    [-0.066, 0.124, 0.0065],
    [0.092, 0.114, 0.0075],
  ] as const)
    out.push(part(battered(k * 1.5, k, k, k * 0.14), tones[1]!, [x, 0.001, z], x * 9));
  for (const [x, z] of [
    [-0.166, 0.03],
    [0.168, 0.026],
    [-0.158, -0.02],
    [0.16, -0.028],
  ] as const)
    out.push(...treeOf(x, z, 0.022));
  return out;
}

/** Tenochtitlan: the twin temple in its walled precinct, on the island in the lake. */
function temploMayor(): Parts {
  const white: RGB = named([236, 226, 204], S.plaster);
  const cream: RGB = named([218, 204, 174], S.plaster);
  const blue: RGB = [52, 128, 170];
  const red: RGB = [172, 54, 42];
  const gold: RGB = [220, 176, 82];
  const out: Parts = [
    part(cyl(0.196, 0.2, 0.0014, 44), named([122, 142, 84], S.land), [0, 0, 0]),
    part(cyl(0.189, 0.189, 0.002, 44), WATER, [0, 0, 0]),
    part(battered(0.27, 0.256, 0.0056, 0.0018), cream, [0, 0, 0]),
    part(box(0.258, 0.0062, 0.244), C.court, [0, 0, 0]),
  ];
  const y = 0.0058;
  // Causeways to three shores; garden plots on the water.
  out.push(
    part(box(0.0155, 0.0046, 0.07), cream, [0, 0, 0.16]),
    part(box(0.065, 0.0046, 0.0145), cream, [-0.16, 0, 0.03]),
    part(box(0.065, 0.0046, 0.0145), cream, [0.16, 0, 0.03]),
  );
  for (let i = 0; i < 14; i++) {
    const a = 0.32 + i * 0.44 + (i % 2) * 0.08;
    const r = i % 2 ? 0.176 : 0.163;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    if (Math.abs(x) < 0.03 || Math.abs(z - 0.03) < 0.02 || Math.max(Math.abs(x), Math.abs(z)) < 0.146) continue; // prettier-ignore
    out.push(
      part(box(0.02, 0.0034, 0.0085), named([116, 144, 70], S.field), [x, 0, z], -a),
      part(cone(0.0022, 0.0085, 5), C.leaf, [x + 0.005, 0.003, z]),
    );
  }
  // The precinct wall with low buttresses, a gate at each causeway.
  const [pw, pd] = [0.246, 0.232];
  const wall = (len: number, x: number, z: number, rot: number) => {
    const p: Parts = [part(box(len, 0.0074, 0.0042), white, [0, 0, 0]), part(box(len, 0.0014, 0.005), red, [0, 0.0066, 0])]; // prettier-ignore
    const n = Math.round(len / 0.012);
    for (let i = 0; i < n; i++)
      p.push(part(box(0.0036, 0.0052, 0.0062), cream, [((i + 0.5) / n - 0.5) * len, 0, 0]));
    out.push(...put(p, x, y, z, rot));
  };
  wall(pw, 0, -pd / 2, 0);
  for (const s of [-1, 1]) {
    wall(pw / 2 - 0.012, s * (pw / 4 + 0.006), pd / 2, 0);
    wall(0.13, (s * pw) / 2, -0.05, Math.PI / 2);
    wall(0.07, (s * pw) / 2, 0.08, Math.PI / 2);
    out.push(
      part(box(0.0062, 0.0125, 0.0085), white, [s * 0.0125, y, pd / 2]),
      part(box(0.0085, 0.0125, 0.0062), white, [(s * pw) / 2, y, 0.0185]),
      part(box(0.0085, 0.0125, 0.0062), white, [(s * pw) / 2, y, 0.0415]),
    );
  }
  // The great pyramid: four broad steps, two stairs side by side.
  const [n, H, W, D, cz] = [4, 0.062, 0.156, 0.124, -0.036];
  for (let i = 0; i < n; i++) {
    const [w, d] = [W - i * 0.0155, D - i * 0.0155];
    const v = y + (H * i) / n;
    out.push(
      part(battered(w, d, H / n, 0.002), white, [0, v, cz]),
      part(box(w - 0.0028, 0.0024, d - 0.0028), i % 2 ? red : gold, [0, v + H / n - 0.0032, cz]),
    );
  }
  const head = cz + (D - 3 * 0.0155) / 2 - 0.007;
  const run = cz + D / 2 - head + 0.0085;
  for (const [x, c] of [
    [-0.0235, blue],
    [0.0235, red],
  ] as const)
    out.push(...put(flight(0.045, 0, run, H, 18, cream, c, 0.13), x, y, head));
  // Serpent heads at the foot of the stairs, and braziers.
  for (const x of [-0.043, 0, 0.043])
    out.push(
      ...put(
        [
          part(battered(0.0092, 0.0115, 0.0072, 0.0014), [84, 152, 128], [0, 0, 0]),
          part(box(0.0024, 0.0024, 0.0016), white, [-0.0026, 0.0044, 0.0052]),
          part(box(0.0024, 0.0024, 0.0016), white, [0.0026, 0.0044, 0.0052]),
          part(box(0.0062, 0.0016, 0.0026), red, [0, 0.0014, 0.0056]),
        ],
        x,
        y,
        cz + D / 2 + 0.0135,
      ),
    );
  for (const x of [-0.058, 0.058])
    out.push(
      part(cyl(0.0042, 0.0028, 0.0072, 10), C.brick, [x, y, cz + D / 2 + 0.013]),
      part(cone(0.0026, 0.0068, 6), [255, 178, 70], [x, y + 0.0068, cz + D / 2 + 0.013]),
    );
  // The two shrines: rain to the north in blue and white, the sun's to the south in red.
  const shrine = (c: RGB, rain: boolean): Parts => {
    const p: Parts = [
      part(box(0.04, 0.0185, 0.036), c, [0, 0, 0]),
      part(box(0.0155, 0.015, 0.0012), C.shade, [0, 0, 0.0181]),
      part(box(0.0032, 0.0165, 0.002), rain ? white : gold, [-0.0098, 0, 0.0183]),
      part(box(0.0032, 0.0165, 0.002), rain ? white : gold, [0.0098, 0, 0.0183]),
      part(box(0.0436, 0.003, 0.0396), white, [0, 0.0185, 0]),
      part(battered(0.0425, 0.038, 0.0265, 0.0042, 0.0062), c, [0, 0.0212, 0]),
      part(box(0.0355, 0.0022, 0.027), white, [0, 0.0474, 0]),
    ];
    const lean = -Math.atan2(0.0062, 0.0265);
    if (rain)
      for (let i = 0; i < 6; i++)
        p.push(part(box(0.0028, 0.021, 0.0012), white, [(i - 2.5) * 0.0058, 0.0232, 0.0186], 0, [1, 1, 1], lean)); // prettier-ignore
    else
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 3; j++)
          p.push(part(box(0.0032, 0.0032, 0.0014), white, [(i - 2) * 0.0066, 0.0245 + j * 0.0068, 0.0184 - j * 0.0016], 0, [1, 1, 1], lean)); // prettier-ignore
    for (let i = 0; i < 6; i++)
      p.push(
        rain
          ? part(cyl(0.0024, 0.0016, 0.0068, 8), [120, 188, 204], [(i - 2.5) * 0.0062, 0.0494, 0.009]) // prettier-ignore
          : part(cone(0.0028, 0.0085, 4), gold, [(i - 2.5) * 0.0062, 0.0494, 0.009]),
      );
    return p;
  };
  const zs = head - 0.0245;
  out.push(
    ...put(shrine(blue, true), -0.0235, y + H, zs),
    ...put(shrine(red, false), 0.0235, y + H, zs),
  );
  // The round temple of the wind facing it, lesser temples, and the ball court.
  for (const [r, h, v] of [
    [0.02, 0.0062, 0],
    [0.0155, 0.0062, 0.0062],
    [0.0098, 0.0115, 0.0124],
  ] as const)
    out.push(part(cyl(r - 0.0006, r, h, 20), white, [-0.03, y + v, 0.084]));
  out.push(
    part(cone(0.0125, 0.0185, 16), THATCH, [-0.03, y + 0.0235, 0.084]),
    part(box(0.0052, 0.0082, 0.0012), C.shade, [-0.03, y + 0.0124, 0.0746]),
  );
  for (const [x, z, c] of [
    [-0.099, -0.066, blue],
    [0.099, -0.066, red],
    [-0.094, 0.082, gold],
  ] as const) {
    for (let i = 0; i < 3; i++)
      out.push(part(battered(0.036 - i * 0.007, 0.036 - i * 0.007, 0.0066, 0.0008), white, [x, y + i * 0.0066, z])); // prettier-ignore
    out.push(
      ...put(flight(0.012, 0, 0.0135, 0.0198, 7, cream, c), x, y, z + 0.0095),
      part(box(0.0165, 0.0095, 0.0125), c, [x, y + 0.0198, z - 0.002]),
      part(box(0.0055, 0.0072, 0.001), C.shade, [x, y + 0.0198, z + 0.0043]),
      part(battered(0.018, 0.014, 0.0085, 0.0032), c, [x, y + 0.0293, z - 0.002]),
      part(box(0.0122, 0.0014, 0.0082), white, [x, y + 0.0374, z - 0.002]),
    );
  }
  for (const s of [-1, 1])
    out.push(
      part(battered(0.046, 0.0105, 0.0074, 0.0004, 0.0024), white, [0.062, y, 0.084 + s * 0.0105]),
      part(box(0.0085, 0.0074, 0.034), white, [0.062 + s * 0.0265, y, 0.084]),
    );
  return out;
}

export const AMERICAS_MODELS: Readonly<Record<string, MonumentModel>> = {
  chan_chan: {
    base: { round: EARTH },
    at: 'centre',
    r: 0.178,
    works: { w: 0.118, d: 0.15, h: 0.04, ground: 0.003 },
    build: chanChan,
  },
  cholula_pyramid: {
    base: { round: TURF, k: 0.94 },
    at: 'outside',
    r: 0.18,
    works: { w: 0.153, d: 0.138, h: 0.085, solid: true },
    build: cholulaPyramid,
    replaces: [0],
  },
  cliff_palace: {
    base: { round: EARTH, k: 0.7 },
    at: 'outside',
    r: 0.16,
    works: { w: 0.114, d: 0.05, h: 0.093, ground: 0.0315, z: -0.004 },
    build: cliffPalace,
  },
  el_castillo: {
    base: { round: C.court },
    at: 'centre',
    r: 0.142,
    works: { w: 0.092, d: 0.092, h: 0.086, solid: true },
    build: elCastillo,
    replaces: [0],
  },
  gate_sun: {
    base: { round: DRY, k: 0.94 },
    at: 'centre',
    r: 0.138,
    works: { w: 0.056, d: 0.015, h: 0.084, ground: 0.0034, z: 0.03 },
    build: gateSun,
    replaces: [0],
  },
  mitla_columns: {
    base: { round: EARTH },
    at: 'centre',
    r: 0.134,
    works: { w: 0.08, d: 0.03, h: 0.05, ground: 0.0125, z: -0.052 },
    build: mitlaColumns,
    replaces: [0],
  },
  monks_mound: {
    base: { round: TURF, k: 0.96 },
    at: 'centre',
    r: 0.182,
    works: { w: 0.146, d: 0.126, h: 0.057, solid: true },
    build: monksMound,
    replaces: [0],
  },
  pueblo_bonito: {
    base: { round: DRY, k: 0.94 },
    at: 'centre',
    r: 0.134,
    works: { w: 0.128, d: 0.07, h: 0.05, ground: 0.0026, z: -0.006 },
    build: puebloBonito,
    replaces: [0],
  },
  pyramid_niches: {
    base: { round: TURF },
    at: 'centre',
    r: 0.118,
    works: { w: 0.078, d: 0.078, h: 0.1, ground: 0.0036 },
    build: pyramidNiches,
    replaces: [0],
  },
  sacsayhuaman: {
    base: { round: named([156, 152, 84], S.land), k: 0.76 },
    at: 'outside',
    r: 0.175,
    works: { w: 0.152, d: 0.098, h: 0.12, ground: 0.0018, z: -0.004 },
    build: sacsayhuaman,
  },
  templo_mayor: {
    base: { round: named([122, 142, 84], S.land) },
    at: 'outside',
    r: 0.19,
    works: { w: 0.082, d: 0.072, h: 0.126, ground: 0.0064, z: -0.032 },
    build: temploMayor,
  },
};
