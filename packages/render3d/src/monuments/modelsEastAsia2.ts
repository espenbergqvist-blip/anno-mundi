/** Monument models (Phase 19, W10): east asia, the second half. */
import * as THREE from 'three';
import { box, cone, cyl, gable, part, type RGB } from '../geometry.ts';
import { peak } from '../landmarkKits.ts';
import {
  C,
  LEAF,
  MARBLE,
  S,
  TRUNK,
  WATER,
  mesh,
  named,
  palm,
  posts,
  put,
  stairs,
  treeOf,
  type Parts,
} from './kit.ts';
import {
  GRANITE,
  GREY,
  PLASTER,
  TIMBER,
  TURF,
  VERMILION,
  WOODS,
  boat,
  cliff,
  hallOf,
  irimoya,
  loft,
  ngon,
  pine,
  rect,
  seated,
  skirt,
  spire,
  strip,
  type Ring,
  type V3,
} from './modelsEastAsia1.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;

/** The same parts on each of n sides. */
const around = (n: number, y: number, make: (i: number) => Parts): Parts =>
  Array.from({ length: n }, (_, i) => put(make(i), 0, y, 0, (i * TAU) / n)).flat();

/** A piece of a round base (rx by rz) between two lines z0 and z1, for the banks of a river. */
const bankOf = (rx: number, rz: number, z0: number, z1: number, h: number, c: RGB): Parts => {
  const lo = Math.asin(Math.max(-1, z0 / rz));
  const hi = Math.asin(Math.min(1, z1 / rz));
  const ring: Ring = [
    ...Array.from({ length: 15 }, (_, i) => lo + ((hi - lo) * i) / 14).map(
      (t) => [Math.cos(t) * rx, Math.sin(t) * rz] as const,
    ),
    ...Array.from({ length: 15 }, (_, i) => hi - ((hi - lo) * i) / 14).map(
      (t) => [-Math.cos(t) * rx, Math.sin(t) * rz] as const,
    ),
  ].reverse();
  return [part(loft(ring, ring, 0, h), c)];
};

/** Quanzhou: the long bridge of granite beams on boat-shaped piers across the tidal estuary. */
function luoyangBridge(): Parts {
  const mud: RGB = [168, 152, 122];
  const out: Parts = [
    part(cyl(0.2, 0.202, 0.0014, 44), WATER, [0, 0, 0], 0, [1, 1, 0.56]),
    // Mudflats bared by the tide at both ends and in mid-stream.
    ...bankOf(0.113, 0.201, 0.148, 0.2, 0.0026, mud).map((g) => g.rotateY(Math.PI / 2)),
    ...bankOf(0.113, 0.201, -0.2, -0.152, 0.0026, mud).map((g) => g.rotateY(Math.PI / 2)),
    part(cyl(0.05, 0.054, 0.0024, 22), mud, [-0.012, 0, 0.03], 0.3, [0.72, 1, 1.12]),
    part(cyl(0.024, 0.028, 0.002, 16), mud, [0.084, 0, 0.056], 0.3, [1.5, 1, 0.6]),
    part(cyl(0.024, 0.028, 0.002, 16), mud, [-0.09, 0, -0.056], -0.2, [1.5, 1, 0.6]),
    ...put(
      peak(0.034, 0.03, 4, { rock: [126, 128, 96], foot: WOODS, flat: 0.14 }),
      -0.168,
      0,
      -0.05,
    ),
    ...put(
      peak(0.03, 0.024, 6, { rock: [126, 128, 96], foot: WOODS, flat: 0.14 }),
      0.17,
      0,
      -0.046,
    ),
  ];
  const pier: Ring = [
    [-0.0042, 0.009],
    [0, 0.0185],
    [0.0042, 0.009],
    [0.0042, -0.009],
    [0, -0.0185],
    [-0.0042, -0.009],
  ];
  const crust: Ring = pier.map(([x, z]) => [x * 1.24, z * 1.07] as const);
  const n = 18;
  const step = 0.344 / n;
  const H = 0.0165;
  for (let i = 0; i <= n; i++) {
    const x = -0.172 + i * step;
    out.push(
      part(loft(crust, pier, 0, 0.0045), [120, 116, 104], [x, 0, 0]),
      part(loft(pier, pier, 0.0045, 0.0118), GRANITE, [x, 0, 0]),
    );
    out.push(
      part(box(0.0135, 0.0018, 0.0172), C.pale, [x, 0.0118, 0]),
      part(box(0.017, 0.0016, 0.0172), GRANITE, [x, 0.0134, 0]),
    );
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 5; k++)
      out.push(
        part(box(step - 0.0005, 0.0024, 0.003), k % 2 ? GRANITE : MARBLE, [
          -0.172 + (i + 0.5) * step,
          H - 0.0016,
          (k - 2) * 0.0032,
        ]),
      );
  for (const s of [-1, 1]) {
    out.push(
      ...posts(37, 0.344, H, s * 0.0078, 0.0052, 0.0013, GRANITE),
      part(box(0.346, 0.001, 0.0009), C.pale, [0, H + 0.003, s * 0.0078]),
    );
    // Stone pagodas and guardian figures on the piers' points.
    for (const i of [3, 7, 11, 15]) {
      const x = -0.172 + (i + (s > 0 ? 0 : 1)) * step;
      const t: Parts = [part(box(0.0056, 0.0036, 0.0056), C.pale, [0, 0, 0])];
      for (let k = 0; k < 3; k++)
        t.push(
          part(cyl(0.0021 - k * 0.0004, 0.0023 - k * 0.0004, 0.0042, 6), MARBLE, [
            0,
            0.0036 + k * 0.0056,
            0,
          ]),
          part(cyl(0.001, 0.0038 - k * 0.0007, 0.0016, 6), C.pale, [0, 0.0076 + k * 0.0056, 0]),
        );
      t.push(part(cone(0.0008, 0.005, 5), C.pale, [0, 0.0204, 0]));
      out.push(...put(t, x, 0.0118, s * 0.0132));
    }
    // End gates with a shrine and stone guardians.
    out.push(
      ...put(
        hallOf({
          w: 0.017,
          d: 0.02,
          h: 0.011,
          bays: 1,
          rh: 0.0105,
          eave: 0.0045,
          open: true,
          wall: C.wood,
          lift: 0.003,
        }),
        s * 0.18,
        0.004,
        0,
        Math.PI / 2,
      ),
    );
    out.push(part(box(0.022, 0.0155, 0.028), C.stone, [s * 0.184, -0.011, 0]));
    for (const z of [-1, 1])
      out.push(
        part(cyl(0.0014, 0.0022, 0.009, 7), C.pale, [s * 0.166, H, z * 0.0062]),
        part(new THREE.SphereGeometry(0.0016, 7, 5), C.pale, [s * 0.166, H + 0.0102, z * 0.0062]),
      );
    out.push(...treeOf(s * 0.176, 0.03, 0.026), ...treeOf(s * 0.168, -0.026, 0.024));
  }
  // The pavilion and shrine on the islet where the bridge crosses it.
  out.push(
    part(cyl(0.021, 0.025, 0.008, 14), mud, [-0.0165, 0, -0.012]),
    ...put(
      hallOf({
        w: 0.019,
        d: 0.014,
        h: 0.011,
        bays: 3,
        rh: 0.012,
        eave: 0.005,
        lift: 0.0036,
        step: 0.002,
      }),
      -0.0165,
      0.0075,
      -0.0195,
    ),
    ...treeOf(-0.031, -0.02, 0.022, 'round', 0.005),
    ...treeOf(-0.003, -0.026, 0.02, 'round', 0.005),
  );
  for (const [x, z, r] of [
    [-0.09, 0.05, 0.4],
    [0.05, 0.05, -0.2],
    [0.07, -0.056, 0.9],
  ] as const)
    out.push(...put(boat(0.024, [196, 160, 108]), x, 0.0014, z, r));
  // Oyster beds: rows of stones on the flats.
  for (let i = 0; i < 24; i++)
    out.push(
      part(
        box(0.0024, 0.0034, 0.0014),
        C.dark,
        [-0.036 + (i % 6) * 0.007, 0.001, 0.05 + Math.floor(i / 6) * 0.008],
        i,
      ),
    );
  return out;
}

/** Uji: the Phoenix Hall with its wings spread beside the pond. */
function phoenixHall(): Parts {
  const out: Parts = [
    part(cyl(0.132, 0.134, 0.0016, 40), TURF, [0, 0, 0]),
    part(cyl(0.122, 0.122, 0.0024, 40), WATER, [0, 0, 0.012], 0, [1, 1, 0.8]),
    part(cyl(0.1, 0.104, 0.0044, 36), [222, 210, 180], [0, 0, -0.032], 0, [1.06, 1, 0.52]),
    part(cyl(0.12, 0.12, 0.0034, 40), TURF, [0, 0, -0.07], 0, [1, 1, 0.48]),
  ];
  const Y = 0.0044;
  const roof = named([88, 92, 98], S.tiles);
  // Central hall: a lower eave broken upwards in the middle, a tall hip-and-gable roof above.
  const mid: Parts = [part(box(0.052, 0.0045, 0.046), GRANITE, [0, 0, 0])];
  mid.push(
    part(box(0.034, 0.0165, 0.028), PLASTER, [0, 0.0045, 0]),
    ...posts(6, 0.044, 0.0045, 0.019, 0.012, 0.0018, VERMILION),
    ...posts(6, 0.044, 0.0045, -0.019, 0.012, 0.0018, VERMILION),
    ...posts(4, 0.036, 0.0045, 0, 0.012, 0.0018, VERMILION, 0.022, 'z'),
    ...posts(4, 0.036, 0.0045, 0, 0.012, 0.0018, VERMILION, -0.022, 'z'),
  );
  for (const x of [-1, 0, 1])
    mid.push(
      part(box(0.0082, 0.0128, 0.0012), x ? VERMILION : C.shade, [x * 0.0105, 0.0045, 0.014]),
    );
  mid.push(
    ...put(
      skirt(rect(0.062, 0.054), rect(0.036, 0.029), 0, 0.0065, roof, { lift: 0.002, k: 6 }),
      0,
      0.0165,
      0,
    ),
    ...put(
      skirt(rect(0.0225, 0.056), rect(0.0205, 0.029), 0, 0.0075, roof, { lift: 0.0012 }),
      0,
      0.0195,
      0,
    ),
  );
  mid.push(
    part(box(0.035, 0.0105, 0.028), PLASTER, [0, 0.021, 0]),
    ...posts(4, 0.035, 0.021, 0.0144, 0.0105, 0.0018, VERMILION),
    part(box(0.036, 0.0022, 0.0295), VERMILION, [0, 0.0293, 0]),
  );
  mid.push(...put(irimoya(0.062, 0.054, 0.0215, roof, { lift: 0.0044 }), 0, 0.0315, 0));
  for (const s of [-1, 1]) {
    // The gilded phoenixes on the ridge.
    const b: Parts = [
      part(new THREE.SphereGeometry(0.0022, 7, 5), C.gold, [0, 0.0052, 0], 0, [1.4, 1, 0.8]),
      part(cyl(0.0004, 0.0005, 0.0042, 4), C.gold, [0, 0, 0]),
      part(cone(0.0009, 0.005, 5), C.gold, [0.0026, 0.006, 0], 0, [1, 1, 1], 0, -0.3),
      part(box(0.0014, 0.0068, 0.0005), C.gold, [-0.0034, 0.0044, 0], 0, [1, 1, 1], 0, 0.55),
      part(box(0.0004, 0.0052, 0.003), C.gold, [-0.0002, 0.0066, 0.0016], 0, [1, 1, 1], 0.5),
      part(box(0.0004, 0.0052, 0.003), C.gold, [-0.0002, 0.0066, -0.0016], 0, [1, 1, 1], -0.5),
    ];
    mid.push(...put(b, s * 0.0215, 0.0535, 0, s > 0 ? Math.PI : 0, 1.15));
  }
  out.push(...put(mid, 0, Y, -0.034));
  // Wings: open galleries of two levels on tall posts, turning forward, a turret over each corner.
  for (const s of [-1, 1]) {
    const gallery = (l: number): Parts => [
      ...posts(Math.round(l / 0.0088) + 1, l, 0, 0.0052, 0.0195, 0.0017, VERMILION),
      ...posts(Math.round(l / 0.0088) + 1, l, 0, -0.0052, 0.0195, 0.0017, VERMILION),
      part(box(l + 0.003, 0.0014, 0.013), VERMILION, [0, 0.0112, 0]),
      part(box(l + 0.002, 0.0028, 0.0112), PLASTER, [0, 0.0165, 0]),
      part(gable(l + 0.008, 0.0188, 0.0078), roof, [0, 0.019, 0]),
    ];
    out.push(...put(gallery(0.054), s * 0.053, Y, -0.036));
    out.push(...put(gallery(0.03), s * 0.0835, Y, -0.0185, Math.PI / 2));
    out.push(
      part(box(0.0092, 0.0095, 0.0092), PLASTER, [s * 0.0795, Y + 0.0225, -0.036]),
      ...posts(3, 0.0092, Y + 0.0225, -0.036 + 0.0048, 0.0095, 0.0013, VERMILION, s * 0.0795),
    );
    out.push(
      ...put(spire(4, 0.0098, 0, 0.0105, roof, { lift: 0.0028 }), s * 0.0795, Y + 0.0318, -0.036),
      part(cone(0.0009, 0.005, 5), C.copper, [s * 0.0795, Y + 0.042, -0.036]),
    );
  }
  out.push(
    ...put(
      [
        ...posts(6, 0.05, 0, 0.0052, 0.0125, 0.0016, VERMILION),
        ...posts(6, 0.05, 0, -0.0052, 0.0125, 0.0016, VERMILION),
        part(box(0.05, 0.0095, 0.0075), PLASTER, [0, 0.002, 0]),
        part(gable(0.054, 0.0182, 0.0072), roof, [0, 0.0125, 0]),
      ],
      0,
      Y - 0.001,
      -0.084,
      Math.PI / 2,
    ),
  );
  // A stone lantern, bridges over the pond, lotus and pines.
  out.push(
    part(cyl(0.0012, 0.0018, 0.0058, 6), GRANITE, [0, Y, -0.002]),
    part(cone(0.0034, 0.0032, 6), GRANITE, [0, Y + 0.0058, -0.002]),
  );
  for (let i = 0; i < 9; i++) {
    const t = (i / 8) * 2 - 1;
    out.push(
      part(
        box(0.0052, 0.0014, 0.009),
        VERMILION,
        [0.108 + t * 0.018, 0.0036 + (1 - t * t) * 0.006, -0.018],
        0,
        [1, 1, 1],
        0,
        t * -0.5,
      ),
    );
  }
  for (const [x, z] of [
    [-0.05, 0.05],
    [-0.036, 0.062],
    [0.044, 0.058],
    [0.06, 0.044],
    [0.01, 0.076],
    [-0.07, 0.034],
  ] as const)
    out.push(
      part(cyl(0.0052, 0.0052, 0.0006, 8), LEAF, [x, 0.0024, z]),
      part(cone(0.0018, 0.003, 6), [226, 160, 182], [x + 0.002, 0.003, z]),
    );
  for (const [x, z, h] of [
    [-0.1, -0.075, 0.034],
    [0.1, -0.08, 0.036],
    [-0.06, -0.1, 0.034],
    [0.056, -0.104, 0.032],
    [-0.112, 0.074, 0.028],
    [0.108, 0.078, 0.03],
  ] as const)
    out.push(...pine(x, z, h, 0.001));
  for (const [x, z] of [
    [-0.034, -0.112],
    [0.024, -0.114],
    [-0.09, -0.052],
    [0.086, -0.056],
  ] as const)
    out.push(
      part(cyl(0.0011, 0.0015, 0.014, 5), TRUNK, [x, 0.002, z]),
      part(
        new THREE.IcosahedronGeometry(0.0092, 1),
        [214, 168, 184],
        [x, 0.02, z],
        0,
        [1.1, 0.8, 1.1],
      ),
    );
  return out;
}

/** Nanjing: the white glazed tower of nine storeys, its eaves green and its finial of gold. */
function porcelainTower(): Parts {
  const white: RGB = [240, 242, 238];
  const green: RGB = named([68, 128, 96], S.tiles);
  const amber: RGB = [206, 146, 52];
  const out: Parts = [
    part(box(0.19, 0.0018, 0.2), C.court, [0, 0, 0.008]),
    part(loft(ngon(8, 0.05), ngon(8, 0.05), 0, 0.005), C.pale),
    part(loft(ngon(8, 0.043), ngon(8, 0.042), 0.005, 0.0095), MARBLE),
    ...around(4, 0, () => stairs(0.012, 0.06, 0.0095, 0.02, 6, MARBLE)),
    ...around(8, 0.0095, () => [
      part(box(0.034, 0.0008, 0.0008), MARBLE, [0, 0.0034, 0.0414]),
      ...posts(6, 0.033, 0, 0.0414, 0.0036, 0.0009, MARBLE),
    ]),
  ];
  let y = 0.0095;
  for (let i = 0; i < 9; i++) {
    const a = 0.0265 - i * 0.0016;
    const h = (i ? 0.0156 : 0.0195) - i * 0.0003;
    out.push(part(loft(ngon(8, a), ngon(8, a), y, y + h), white));
    out.push(
      ...around(8, y, (k) => [
        part(box(0.0016, h, 0.0016), green, [a * 0.414, 0, a - 0.0003]),
        part(box(a * 0.8, 0.0016, 0.0009), amber, [0, h * 0.86, a]),
        ...((k + i) % 2
          ? []
          : [
              part(box(a * 0.42, h * 0.6, 0.0008), green, [0, h * 0.04, a]),
              part(
                cyl(a * 0.21, a * 0.21, 0.0008, 12),
                green,
                [0, h * 0.64, a - 0.0004],
                0,
                [1, 1, 1],
                Math.PI / 2,
              ),
              part(box(a * 0.28, h * 0.56, 0.0008), C.shade, [0, h * 0.04, a + 0.0005]),
              part(
                cyl(a * 0.14, a * 0.14, 0.0008, 10),
                C.shade,
                [0, h * 0.6, a + 0.0001],
                0,
                [1, 1, 1],
                Math.PI / 2,
              ),
            ]),
      ]),
    );
    y += h;
    out.push(
      ...skirt(ngon(8, a + 0.0046), ngon(8, a - 0.001), y - 0.0008, 0.003, green, {
        lift: 0.0014,
        k: 2,
        rows: 1,
        under: amber,
      }),
    );
    y += 0.0024;
    if (i < 8)
      out.push(part(loft(ngon(8, a + 0.0018), ngon(8, a + 0.0018), y - 0.001, y + 0.0004), white));
  }
  out.push(
    ...spire(8, 0.0185, y - 0.0026, 0.013, green, { lift: 0.002, k: 2, rows: 3, under: amber }),
  );
  y += 0.0094;
  out.push(part(cyl(0.0034, 0.0048, 0.0026, 10), C.gold, [0, y, 0]));
  for (let i = 0; i < 6; i++)
    out.push(
      part(cyl(0.0034 - i * 0.00036, 0.0034 - i * 0.00036, 0.0013, 10), C.gold, [
        0,
        y + 0.0032 + i * 0.0022,
        0,
      ]),
    );
  out.push(
    part(cyl(0.0012, 0.0012, 0.017, 6), C.gold, [0, y, 0]),
    part(new THREE.SphereGeometry(0.0032, 10, 7), C.gold, [0, y + 0.0195, 0], 0, [1, 1.25, 1]),
    part(cone(0.0012, 0.006, 6), C.gold, [0, y + 0.0225, 0]),
  );
  // Chains hung with bells from the finial to the corners of the roof.
  for (let k = 0; k < 8; k++) {
    const a = (k + 0.5) * (TAU / 8);
    out.push(
      part(
        box(0.0004, 0.0004, 0.022),
        C.gold,
        [Math.sin(a) * 0.0085, y + 0.0035, Math.cos(a) * 0.0085],
        a,
        [1, 1, 1],
        0.95,
      ),
    );
  }
  // The court of the Temple of Gratitude.
  out.push(
    ...put(
      hallOf({
        w: 0.068,
        d: 0.026,
        h: 0.0155,
        step: 0.004,
        rh: 0.0175,
        bays: 7,
        roof: green,
        hip: true,
        wall: [176, 60, 44],
      }),
      0,
      0.0018,
      -0.074,
    ),
    ...put(
      hallOf({
        w: 0.036,
        d: 0.015,
        h: 0.011,
        step: 0.002,
        rh: 0.011,
        bays: 3,
        roof: green,
        wall: [176, 60, 44],
      }),
      0,
      0.0018,
      0.096,
    ),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.076, 0.0075, 0.003), [176, 66, 50], [s * 0.057, 0, 0.1055]),
      part(gable(0.076, 0.0068, 0.003), green, [s * 0.057, 0.0075, 0.1055]),
    );
    out.push(
      ...put(
        hallOf({ w: 0.1, d: 0.011, h: 0.0085, rh: 0.0085, bays: 11, eave: 0.004, roof: GREY }),
        s * 0.085,
        0.0018,
        0.006,
        (-s * Math.PI) / 2,
      ),
    );
    for (const [x, z] of [
      [0.062, 0.062],
      [0.064, -0.042],
      [0.036, 0.082],
    ] as const)
      out.push(...treeOf(s * x, z, 0.026, 'round', 0.0018));
  }
  return out;
}

/** Hangzhou: the stout river pagoda on its hill, timber galleries with wide upturned eaves. */
function sixHarmonies(): Parts {
  const wood: RGB = named([142, 70, 48], S.planks);
  const dark: RGB = named([96, 52, 40], S.planks);
  const tile: RGB = named([70, 76, 84], S.tiles);
  const H = 0.024;
  const zc = -0.03;
  const out: Parts = [
    part(cyl(0.122, 0.124, 0.0012, 40), WATER, [0, 0, 0]),
    ...bankOf(0.123, 0.123, -0.123, 0.054, 0.0028, TURF),
    ...bankOf(0.123, 0.123, 0.106, 0.123, 0.0028, TURF),
    ...put(peak(0.09, H + 0.002, 6, { rock: [136, 134, 108], foot: WOODS, flat: 0.58 }), 0, 0, zc),
    ...put(
      peak(0.062, 0.05, 3, { rock: [112, 122, 88], foot: WOODS, flat: 0.14 }),
      -0.06,
      0,
      -0.088,
    ),
    ...put(
      peak(0.056, 0.042, 9, { rock: [112, 122, 88], foot: WOODS, flat: 0.14 }),
      0.06,
      0,
      -0.09,
    ),
  ];
  const t: Parts = [part(loft(ngon(8, 0.046), ngon(8, 0.045), -0.004, 0.0035), C.stone)];
  let y = 0.0035;
  for (let i = 0; i < 7; i++) {
    const a = 0.0325 - i * 0.0027;
    const h = 0.0152 - i * 0.0005;
    t.push(part(loft(ngon(8, a), ngon(8, a), y, y + h), wood));
    t.push(
      ...around(8, y, () => {
        const w = a * 0.828;
        return [
          ...posts(3, w * 0.94, 0, a + 0.0008, h, 0.0016, dark),
          ...[-1, 1].map((s) =>
            part(box(w * 0.3, h * 0.6, 0.0009), [226, 200, 148], [s * w * 0.24, h * 0.18, a]),
          ),
          part(box(w, 0.0012, 0.0016), dark, [0, h * 0.86, a + 0.0004]),
        ];
      }),
    );
    y += h;
    t.push(
      ...skirt(ngon(8, a + 0.0092 - i * 0.0003), ngon(8, a - 0.0022), y - 0.0014, 0.0046, tile, {
        lift: 0.0036,
        k: 4,
        under: dark,
      }),
    );
    y += 0.0028;
  }
  t.push(
    ...spire(8, 0.0225, y - 0.0032, 0.0165, tile, { lift: 0.0044, under: dark }),
    part(cyl(0.0016, 0.0026, 0.004, 8), C.dark, [0, y + 0.013, 0]),
    part(new THREE.SphereGeometry(0.0026, 8, 6), C.copper, [0, y + 0.019, 0]),
    part(cone(0.0012, 0.009, 6), C.copper, [0, y + 0.02, 0]),
  );
  out.push(...put(t, 0, H, zc));
  out.push(
    ...stairs(0.013, 0.034, H, 0.03, 10, C.pale),
    ...put(
      hallOf({
        w: 0.028,
        d: 0.01,
        h: 0.0095,
        bays: 3,
        rh: 0.0095,
        eave: 0.004,
        wall: [198, 156, 84],
      }),
      0,
      0.0024,
      0.043,
    ),
  );
  out.push(
    ...put(
      hallOf({ w: 0.028, d: 0.013, h: 0.01, bays: 3, rh: 0.01, eave: 0.005, wall: [198, 156, 84] }),
      -0.066,
      0.004,
      0.006,
      0.6,
    ),
  );
  for (const [x, z, h, y0] of [
    [0.056, 0.0, 0.028, 0.014],
    [0.05, -0.05, 0.03, 0.016],
    [-0.046, -0.058, 0.03, 0.016],
    [0.074, 0.018, 0.026, 0.002],
    [-0.076, 0.022, 0.026, 0],
    [0.036, 0.034, 0.022, 0.006],
    [-0.032, 0.036, 0.022, 0.006],
  ] as const)
    out.push(...treeOf(x, z, h, 'round', y0));
  for (const [x, z, r] of [
    [-0.05, 0.076, 0.1],
    [0.045, 0.084, 0.1],
  ] as const)
    out.push(...put(boat(0.026, [204, 176, 128]), x, 0.0012, z, r));
  return out;
}

/** Thăng Long: earthen ramparts and moat, the five-arched gate, the dragon stair and the throne hall. */
function thangLong(): Parts {
  const brick: RGB = named([176, 104, 74], S.brick);
  const deep: RGB = named([146, 82, 60], S.brick);
  const clay: RGB = named([196, 98, 56], S.tiles);
  const post: RGB = [126, 40, 32];
  const [W, D] = [0.29, 0.35];
  const out: Parts = [
    part(box(W + 0.06, 0.0018, D + 0.05), TURF, [0, 0, 0]),
    part(box(W + 0.036, 0.0026, D + 0.036), WATER, [0, 0, 0]),
    part(box(W + 0.008, 0.0042, D + 0.008), TURF, [0, 0, 0]),
  ];
  const Y = 0.0042;
  // Sloping earthen ramparts faced with brick, open at the gate.
  const bank = (l: number) => part(loft(rect(l, 0.02), rect(l - 0.004, 0.008), 0, 0.0125), TURF);
  const crest = (l: number) => part(box(l, 0.0032, 0.0045), brick, [0, 0.0125, 0]);
  for (const s of [-1, 1]) {
    out.push(
      ...put([bank(W * 0.42), crest(W * 0.42)], s * W * 0.29, Y, D / 2 - 0.004),
      ...put([bank(D), crest(D)], s * (W / 2 - 0.004), Y, 0, Math.PI / 2),
    );
  }
  out.push(...put([bank(W), crest(W)], 0, Y, -D / 2 + 0.004));
  /** A low broad hall: heavy clay roof, single swept corners, leaf-shaped ridge ornaments. */
  const hall = (w: number, d: number, h: number, bays: number, two = false): Parts => {
    const p: Parts = [part(box(w * 0.96, h, d * 0.7), [150, 82, 52], [0, 0, 0])];
    for (const z of [-1, 1]) p.push(...posts(bays + 1, w, 0, (z * d) / 2, h, 0.0021, post));
    for (let i = 0; i < bays; i++)
      p.push(
        part(box((w / bays) * 0.6, h * 0.76, 0.001), i === (bays - 1) / 2 ? C.shade : C.wood, [
          ((i + 0.5) / bays - 0.5) * w * 0.96,
          0,
          d * 0.352,
        ]),
      );
    const [rw, rd] = [w + 0.02, d + 0.018];
    let y = h;
    if (two) {
      p.push(
        ...put(
          skirt(rect(rw, rd), rect(w * 0.86, d * 0.66), 0, 0.0085, clay, {
            lift: 0.0042,
            k: 6,
            under: post,
          }),
          0,
          y,
          0,
        ),
        part(box(w * 0.84, 0.007, d * 0.62), [150, 82, 52], [0, y + 0.006, 0]),
      );
      y += 0.0115;
    }
    const k = two ? 0.9 : 1;
    p.push(
      ...put(
        skirt(rect(rw * k, rd * k), rect(rw * k * 0.62, 0.001), 0, d * 0.62, clay, {
          lift: 0.0044,
          k: 6,
          rows: 4,
          sag: 1.2,
          under: post,
        }),
        0,
        y,
        0,
      ),
    );
    const top = y + d * 0.62;
    p.push(part(box(rw * k * 0.64, 0.0026, 0.0028), deep, [0, top - 0.0008, 0]));
    // Leaf-shaped crests of clay along the ridge, dragon heads at its ends.
    for (let i = 0; i < 5; i++)
      p.push(
        part(
          cone(0.0017, 0.0042, 5),
          [214, 124, 76],
          [(i / 4 - 0.5) * rw * k * 0.44, top + 0.0014, 0],
          0,
          [1, 1, 0.5],
        ),
      );
    for (const s of [-1, 1])
      p.push(
        part(
          cone(0.002, 0.0074, 5),
          [214, 124, 76],
          [s * rw * k * 0.32, top + 0.001, 0],
          0,
          [1, 1, 0.6],
          0,
          s * -0.4,
        ),
      );
    return p;
  };
  // The main gate: a brick block with five arched passages under a two-roofed pavilion.
  const zg = 0.092;
  const gh = 0.023;
  const gate: Parts = [
    part(loft(rect(0.104, 0.026), rect(0.1, 0.022), 0, gh), brick),
    part(box(0.103, 0.002, 0.025), deep, [0, gh, 0]),
  ];
  for (const [x, w] of [
    [0, 0.0115],
    [-0.0205, 0.0092],
    [0.0205, 0.0092],
    [-0.0385, 0.0078],
    [0.0385, 0.0078],
  ] as const)
    for (const s of [-1, 1])
      gate.push(
        part(box(w, w * 0.95, 0.001), C.shade, [x, 0, s * 0.0124]),
        part(
          cyl(w / 2, w / 2, 0.001, 14),
          C.shade,
          [x, w * 0.95, s * 0.0121 - 0.0005],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
  gate.push(
    ...posts(20, 0.102, gh + 0.002, 0.0116, 0.0026, 0.0028, brick),
    ...posts(20, 0.102, gh + 0.002, -0.0116, 0.0026, 0.0028, brick),
    ...put(hall(0.05, 0.015, 0.0095, 5, true), 0, gh + 0.002, 0),
  );
  for (const s of [-1, 1])
    gate.push(...put(hall(0.0155, 0.0115, 0.0075, 1), s * 0.0395, gh + 0.002, 0));
  out.push(...put(gate, 0, Y, zg));
  // Inner brick wall from the gate round the palace.
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.058, 0.0115, 0.005), brick, [s * 0.08, Y, zg]),
      part(box(0.06, 0.0014, 0.0064), deep, [s * 0.08, Y + 0.0115, zg]),
    );
    out.push(
      part(box(0.005, 0.0115, 0.228), brick, [s * 0.108, Y, -0.022]),
      part(box(0.0064, 0.0014, 0.23), deep, [s * 0.108, Y + 0.0115, -0.022]),
    );
  }
  out.push(
    part(box(0.22, 0.0115, 0.005), brick, [0, Y, -0.136]),
    part(box(0.222, 0.0014, 0.0064), deep, [0, Y + 0.0115, -0.136]),
  );
  out.push(
    part(box(0.206, 0.0008, 0.222), C.court, [0, Y, -0.022]),
    part(box(0.016, 0.0012, 0.15), [198, 150, 118], [0, Y, 0.1]),
  );
  // The throne hall on its brick platform; the wide stair parted by stone dragons.
  const zh = -0.05;
  const ph = 0.0135;
  out.push(
    part(loft(rect(0.126, 0.07), rect(0.122, 0.066), Y, Y + ph), brick),
    part(box(0.125, 0.0014, 0.069), C.pale, [0, Y + ph - 0.0012, 0]).translate(0, 0, 0),
  );
  for (const g of out.slice(-2)) g.translate(0, 0, zh);
  out.push(...put(hall(0.102, 0.044, 0.0175, 9, true), 0, Y + ph, zh - 0.002));
  const zs = zh + 0.034;
  out.push(...stairs(0.052, zs + 0.026, ph, 0.026, 9, MARBLE, 0, Y));
  for (const x of [-0.027, -0.0095, 0.0095, 0.027]) {
    // Each dragon: a waving body down the stair and a raised head at its foot.
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8;
      out.push(
        part(
          new THREE.SphereGeometry(0.0022, 7, 5),
          C.stone,
          [x, Y + ph * (1 - t) + 0.0032 + Math.sin(i * 1.7) * 0.0009, zs + 0.027 * t],
          0,
          [0.9, 1.1, 1.3],
        ),
      );
    }
    out.push(
      part(
        new THREE.SphereGeometry(0.0031, 8, 6),
        C.stone,
        [x, Y + 0.0044, zs + 0.0295],
        0,
        [0.9, 1, 1.25],
      ),
      part(cone(0.0014, 0.0044, 5), C.stone, [x, Y + 0.0062, zs + 0.028], 0, [1, 1, 1], -0.6),
    );
  }
  // Side halls, rear palace, lotus ponds, palms.
  for (const s of [-1, 1]) {
    out.push(...put(hall(0.062, 0.017, 0.0105, 7), s * 0.084, Y, -0.022, (-s * Math.PI) / 2));
    out.push(
      part(box(0.034, 0.001, 0.026), WATER, [s * 0.052, Y + 0.0005, 0.048]),
      part(box(0.038, 0.0012, 0.03), C.pale, [s * 0.052, Y, 0.048]),
    );
    for (const [x, z] of [
      [0.046, 0.044],
      [0.058, 0.053],
      [0.055, 0.042],
    ] as const)
      out.push(
        part(cyl(0.0034, 0.0034, 0.0005, 7), LEAF, [s * x, Y + 0.0015, z]),
        part(cone(0.0014, 0.0026, 5), [226, 150, 176], [s * x, Y + 0.002, z]),
      );
    for (const [x, z, h] of [
      [0.126, 0.13, 0.044],
      [0.128, 0.05, 0.04],
      [0.124, -0.05, 0.044],
      [0.128, -0.14, 0.04],
      [0.076, 0.128, 0.038],
    ] as const)
      out.push(...palm(s * x, z, h, x * 60 + s, Y));
    out.push(
      ...treeOf(s * 0.052, 0.07, 0.02, 'round', Y),
      ...treeOf(s * 0.092, 0.07, 0.02, 'round', Y),
    );
  }
  out.push(
    ...put(hall(0.07, 0.02, 0.0115, 7), 0, Y, -0.112),
    part(box(0.026, 0.0048, 0.034), C.pale, [0, 0, D / 2 + 0.014]),
  );
  return out;
}

/** Dali: the tall square tower and its two eight-sided companions before the mountains. */
function threePagodas(): Parts {
  const white: RGB = named([238, 232, 216], S.plaster);
  const grey: RGB = [206, 202, 190];
  const lid: RGB = named([142, 140, 132], S.tiles);
  const out: Parts = [
    part(cyl(0.135, 0.137, 0.0016, 40), TURF, [0, 0, 0]),
    ...put(
      peak(0.066, 0.094, 3, { rock: [146, 154, 156], foot: WOODS, flat: 0.08 }),
      -0.06,
      0,
      -0.098,
    ),
    ...put(
      peak(0.07, 0.112, 8, { rock: [146, 154, 156], foot: WOODS, flat: 0.08 }),
      0.012,
      0,
      -0.112,
    ),
    ...put(
      peak(0.06, 0.086, 5, { rock: [146, 154, 156], foot: WOODS, flat: 0.08 }),
      0.078,
      0,
      -0.096,
    ),
  ];
  const main: Parts = [
    part(box(0.074, 0.0055, 0.074), C.stone, [0, 0, 0]),
    part(box(0.054, 0.0055, 0.054), C.pale, [0, 0.0055, 0]),
    ...stairs(0.012, 0.044, 0.011, 0.018, 5, C.pale),
  ];
  let y = 0.011;
  // Sixteen eaves close together over a tall first storey, swelling and closing in.
  const width = (i: number) =>
    0.0172 * (1 - 0.0016 * i * i * 1.0) + 0.0012 * Math.sin((i / 15) * Math.PI);
  for (let i = 0; i < 16; i++) {
    const a = width(i);
    const h = i ? 0.0066 - i * 0.00012 : 0.029;
    main.push(part(loft(ngon(4, a), ngon(4, a * 0.992), y, y + h), white));
    if (i)
      main.push(
        ...around(4, y, () => [part(box(0.0032, h * 0.66, 0.0008), C.shade, [0, h * 0.1, a])]),
      );
    y += h;
    main.push(
      ...skirt(ngon(4, a + 0.0028), ngon(4, a * 0.92), y - 0.0004, 0.0016, grey, {
        lift: 0.0012,
        k: 4,
        rows: 1,
        under: white,
      }),
    );
    y += 0.0008;
  }
  main.push(...around(4, 0.011, () => [part(box(0.007, 0.013, 0.0008), C.shade, [0, 0, 0.0173])]));
  main.push(
    ...spire(4, 0.0128, y, 0.009, lid, { lift: 0.0014 }),
    ...[0, 1, 2, 3].map((i) =>
      part(cyl(0.0025 - i * 0.0004, 0.0025 - i * 0.0004, 0.0012, 9), C.copper, [
        0,
        y + 0.0092 + i * 0.0024,
        0,
      ]),
    ),
    part(cyl(0.0006, 0.0008, 0.016, 5), C.copper, [0, y + 0.006, 0]),
  );
  out.push(...put(main, 0, 0, 0.012));
  for (const s of [-1, 1]) {
    const t: Parts = [part(loft(ngon(8, 0.0215), ngon(8, 0.0205), 0, 0.005), C.pale)];
    let q = 0.005;
    for (let i = 0; i < 10; i++) {
      const a = 0.0112 * (1 - 0.0052 * i * i * 0.9) + 0.0002 * i;
      const h = i ? 0.0074 - i * 0.00012 : 0.0125;
      t.push(part(loft(ngon(8, a), ngon(8, a * 0.99), q, q + h), white));
      t.push(
        ...around(4, q, () => [
          part(box(0.0028, h * 0.56, 0.0007), i % 2 ? grey : C.shade, [0, h * 0.14, a]),
        ]),
      );
      q += h;
      t.push(
        ...skirt(ngon(8, a + 0.0025), ngon(8, a * 0.92), q - 0.0004, 0.0017, i % 2 ? grey : white, {
          lift: 0.0006,
          k: 2,
          rows: 1,
          under: white,
        }),
      );
      q += 0.0007;
    }
    t.push(
      ...spire(8, 0.0072, q, 0.007, lid, { k: 2, rows: 3, lift: 0.0006 }),
      part(cyl(0.0011, 0.0018, 0.0044, 7), C.gold, [0, q + 0.0066, 0]),
      part(new THREE.SphereGeometry(0.0017, 7, 5), C.gold, [0, q + 0.0125, 0]),
    );
    out.push(...put(t, s * 0.054, 0, -0.026));
  }
  // The pool that doubles them, the temple gate, walls and trees.
  out.push(
    part(cyl(0.036, 0.036, 0.0024, 28), WATER, [0, 0, 0.09], 0, [1.3, 1, 0.62]),
    part(cyl(0.0385, 0.0385, 0.0019, 28), C.pale, [0, 0, 0.09], 0, [1.3, 1, 0.66]),
  );
  out.push(
    ...put(hallOf({ w: 0.044, d: 0.018, h: 0.0115, step: 0.0025, rh: 0.012 }), 0, 0.001, -0.05),
  );
  for (const s of [-1, 1]) {
    out.push(
      ...put(
        hallOf({ w: 0.03, d: 0.013, h: 0.0095, step: 0.002, rh: 0.01, bays: 3 }),
        s * 0.082,
        0.001,
        0.03,
        (-s * Math.PI) / 2.4,
      ),
    );
    for (const [x, z, h, k] of [
      [0.05, 0.05, 0.034, 1],
      [0.098, -0.012, 0.036, 1],
      [0.106, 0.06, 0.028, 0],
      [0.034, -0.034, 0.03, 1],
      [0.066, 0.09, 0.024, 0],
    ] as const)
      out.push(...treeOf(s * x, z, h, k ? 'cypress' : 'round', 0.001));
  }
  return out;
}

/** Nara: the immense hall of Tōdai-ji between its two tall pagodas, in its cloister. */
function todaiji(): Parts {
  const tile: RGB = named([78, 84, 92], S.tiles);
  const bay: RGB = [124, 62, 46];
  const out: Parts = [
    part(box(0.36, 0.0016, 0.27), TURF, [0, 0, 0.012]),
    part(box(0.176, 0.0022, 0.15), [220, 208, 180], [0, 0, 0.03]),
    ...put(
      peak(0.07, 0.036, 4, { rock: [118, 130, 88], foot: WOODS, flat: 0.14 }),
      -0.1,
      0,
      -0.108,
    ),
    ...put(peak(0.08, 0.044, 7, { rock: [118, 130, 88], foot: WOODS, flat: 0.14 }), 0.09, 0, -0.11),
  ];
  // The hall: eleven bays, two roofs, gilded owl-tail ornaments.
  const [w, d] = [0.142, 0.08];
  const h: Parts = [
    part(box(w + 0.022, 0.0055, d + 0.022), GRANITE, [0, 0, 0]),
    part(box(w, 0.0235, d), PLASTER, [0, 0.0055, 0]),
  ];
  for (const s of [-1, 1]) {
    h.push(
      ...posts(12, w, 0.0055, (s * d) / 2 + s * 0.0006, 0.0235, 0.0026, VERMILION),
      ...posts(7, d, 0.0055, 0, 0.0235, 0.0026, VERMILION, (s * w) / 2 + s * 0.0006, 'z'),
    );
    for (let i = 0; i < 11; i++)
      h.push(
        part(
          box(0.0092, i > 1 && i < 9 ? 0.0175 : 0.009, 0.001),
          i === 5 ? C.shade : i > 1 && i < 9 ? bay : [86, 116, 88],
          [((i + 0.5) / 11 - 0.5) * w, i > 1 && i < 9 ? 0.0055 : 0.0125, (s * d) / 2],
        ),
      );
  }
  h.push(part(box(w + 0.004, 0.0026, d + 0.004), VERMILION, [0, 0.0262, 0]));
  h.push(
    ...put(
      skirt(rect(w + 0.034, d + 0.034), rect(w * 0.84, d * 0.72), 0, 0.0145, tile, {
        lift: 0.0044,
        k: 8,
        rows: 3,
      }),
      0,
      0.0285,
      0,
    ),
  );
  h.push(
    part(box(w * 0.85, 0.0135, d * 0.72), PLASTER, [0, 0.038, 0]),
    ...posts(10, w * 0.85, 0.041, d * 0.361, 0.0105, 0.0024, VERMILION),
    ...posts(10, w * 0.85, 0.041, -d * 0.361, 0.0105, 0.0024, VERMILION),
    part(box(w * 0.86, 0.0026, d * 0.74), VERMILION, [0, 0.049, 0]),
  );
  h.push(
    ...put(
      skirt(rect(w * 0.85 + 0.034, d * 0.72 + 0.032), rect(w * 0.62, 0.001), 0, 0.0335, tile, {
        lift: 0.0052,
        k: 8,
        rows: 5,
        sag: 1.4,
      }),
      0,
      0.0515,
      0,
    ),
    part(box(w * 0.64, 0.0032, 0.0036), tile, [0, 0.0838, 0]),
  );
  for (const s of [-1, 1])
    h.push(
      part(
        box(0.0034, 0.0088, 0.0026),
        C.gold,
        [s * w * 0.31, 0.0862, 0],
        0,
        [1, 1, 1],
        0,
        s * -0.3,
      ),
      part(
        cone(0.0016, 0.005, 5),
        C.gold,
        [s * (w * 0.31 - 0.0012), 0.094, 0],
        0,
        [1, 1, 1],
        0,
        s * 0.5,
      ),
    );
  h.push(...stairs(0.03, d / 2 + 0.024, 0.0055, 0.014, 4, MARBLE));
  out.push(...put(h, 0, 0.0014, -0.022));
  // The cloister with its middle gate, closing on the hall.
  const run = (l: number): Parts => [
    part(box(l, 0.0088, 0.0016), PLASTER, [0, 0, 0]),
    ...posts(Math.round(l / 0.0165) + 1, l, 0, 0.0048, 0.0088, 0.0015, VERMILION),
    ...posts(Math.round(l / 0.0165) + 1, l, 0, -0.0048, 0.0088, 0.0015, VERMILION),
    part(gable(l + 0.004, 0.0155, 0.0056), tile, [0, 0.0088, 0]),
  ];
  for (const s of [-1, 1])
    out.push(
      ...put(run(0.068), s * 0.053, 0.0018, 0.1),
      ...put(run(0.108), s * 0.088, 0.0018, 0.045, Math.PI / 2),
    );
  out.push(
    ...put(
      hallOf({
        w: 0.036,
        d: 0.017,
        h: 0.0145,
        bays: 5,
        rh: 0.0145,
        step: 0.002,
        eave: 0.007,
        roof: tile,
      }),
      0,
      0.0018,
      0.1,
    ),
    ...put(
      hallOf({
        w: 0.042,
        d: 0.018,
        h: 0.017,
        bays: 5,
        rh: 0.016,
        step: 0.002,
        eave: 0.008,
        roof: tile,
      }),
      0,
      0.001,
      0.138,
    ),
  );
  // A bronze lantern before the hall.
  out.push(
    part(cyl(0.0012, 0.0016, 0.006, 8), C.copper, [0, 0.002, 0.056]),
    part(cyl(0.0032, 0.003, 0.0038, 8), C.gold, [0, 0.008, 0.056]),
    part(cone(0.0046, 0.0032, 8), C.copper, [0, 0.0118, 0.056]),
  );
  // Twin pagodas of seven storeys, each in its own low wall.
  for (const s of [-1, 1]) {
    const t: Parts = [part(box(0.042, 0.0045, 0.042), GRANITE, [0, 0, 0])];
    let y = 0.0045;
    for (let i = 0; i < 7; i++) {
      const a = 0.0122 - i * 0.00075;
      const k = i ? 0.0106 - i * 0.0002 : 0.0138;
      t.push(part(loft(ngon(4, a), ngon(4, a), y, y + k), PLASTER));
      t.push(
        ...around(4, y, () => [
          ...posts(4, a * 1.94, 0, a + 0.0004, k, 0.0014, VERMILION),
          part(box(a * 0.5, k * 0.7, 0.0008), bay, [0, 0, a]),
          part(box(a * 2.06, 0.0012, 0.0014), VERMILION, [0, k * 0.8, a + 0.0004]),
        ]),
      );
      y += k;
      t.push(
        ...skirt(ngon(4, a + 0.0078 - i * 0.0003), ngon(4, a - 0.0014), y - 0.0012, 0.0044, tile, {
          lift: 0.0016,
          k: 3,
          rows: 1,
          under: VERMILION,
        }),
      );
      y += 0.0028;
    }
    t.push(...spire(4, 0.0142, y - 0.0046, 0.0095, tile, { lift: 0.0018, under: VERMILION }));
    t.push(
      part(cyl(0.0006, 0.0009, 0.036, 5), C.gold, [0, y + 0.002, 0]),
      ...[0, 1, 2, 3, 4, 5].map((i) =>
        part(cyl(0.0029 - i * 0.00022, 0.0029 - i * 0.00022, 0.0009, 9), C.gold, [
          0,
          y + 0.0095 + i * 0.0032,
          0,
        ]),
      ),
      part(new THREE.SphereGeometry(0.0015, 7, 5), C.gold, [0, y + 0.038, 0]),
    );
    out.push(...put(t, s * 0.138, 0.0016, 0.062));
    out.push(
      ...put(
        [
          part(box(0.074, 0.0045, 0.0022), PLASTER, [0, 0, 0.037]),
          part(box(0.074, 0.0045, 0.0022), PLASTER, [0, 0, -0.037]),
          part(box(0.0022, 0.0045, 0.074), PLASTER, [0.037, 0, 0]),
          part(box(0.0022, 0.0045, 0.074), PLASTER, [-0.037, 0, 0]),
          part(gable(0.076, 0.005, 0.0024), tile, [0, 0.0045, 0.037]),
          part(gable(0.076, 0.005, 0.0024), tile, [0, 0.0045, -0.037]),
          part(gable(0.076, 0.005, 0.0024), tile, [0.037, 0.0045, 0], Math.PI / 2),
          part(gable(0.076, 0.005, 0.0024), tile, [-0.037, 0.0045, 0], Math.PI / 2),
        ],
        s * 0.138,
        0.0014,
        0.062,
      ),
    );
    for (const [x, z, k] of [
      [0.112, -0.02, 0.034],
      [0.15, -0.03, 0.036],
      [0.164, 0.004, 0.03],
      [0.108, 0.128, 0.03],
      [0.06, 0.132, 0.026],
      [0.128, -0.056, 0.032],
    ] as const)
      out.push(...pine(s * x, z, k, 0.001));
  }
  return out;
}

/** Urasoe: the long ridge ringed by curving walls of coral limestone, royal tombs in its cliff. */
function urasoe(): Parts {
  const coral: RGB = named([204, 198, 182], S.stone);
  const lime: RGB = [186, 178, 158];
  const tile: RGB = named([118, 116, 112], S.tiles);
  const plank: RGB = named([150, 112, 78], S.planks);
  const H = 0.036;
  const jungle: RGB = [78, 116, 62];
  const out: Parts = [
    part(cyl(0.17, 0.172, 0.0014, 44), TURF, [0, 0, 0.004], 0, [1, 1, 0.62]),
    ...cliff(0.3, 0.09, H, lime, 7, jungle).map((g) => g.translate(0, 0, 0.026)),
  ];
  // The hilltop: a level court along the ridge.
  const oval = (rx: number, rz: number, n = 44): Ring =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * TAU;
      // An uneven curve: bulges and hollows as the walls follow the rock.
      const k = 1 + 0.055 * Math.sin(3 * t + 0.6) + 0.04 * Math.sin(5 * t + 2);
      return [Math.sin(t) * rx * k, Math.cos(t) * rz * k] as const;
    });
  const zc = -0.012;
  const [ro, ri] = [oval(0.13, 0.038), oval(0.1255, 0.0335)];
  out.push(
    part(loft(oval(0.136, 0.044), ro, H - 0.012, H + 0.001), jungle, [0, 0, zc]),
    part(loft(ro, ro, H, H + 0.0024), C.court, [0, 0, zc]),
  );
  // The wall: battered outside, open at the gate, rising to horns at the bends.
  const t: V3[] = [];
  const n = ro.length;
  const top = (i: number) => H + 0.0135 + 0.0022 * Math.sin(((i % n) / n) * TAU * 3 + 1);
  for (let i = 0; i < n; i++) {
    if (i === 3 || i === 4) continue;
    const j = (i + 1) % n;
    const at = (q: Ring, k: number, y: number, s = 1): V3 => [q[k]![0] * s, y, q[k]![1] * s];
    const [a, b, c, e] = [
      at(ro, i, H - 0.004, 1.03),
      at(ro, j, H - 0.004, 1.03),
      at(ro, j, top(j)),
      at(ro, i, top(i)),
    ];
    const [f, g, k, l] = [at(ri, i, H), at(ri, j, H), at(ri, j, top(j)), at(ri, i, top(i))];
    t.push(a, b, c, a, c, e, e, c, k, e, k, l, g, f, l, g, l, k);
    if (i === 2) t.push(b, g, k, b, k, c);
    if (i === 5) t.push(f, a, e, f, e, l);
  }
  out.push(part(mesh(t), coral, [0, 0, zc]));
  // An arched gate of cut stone, and a cross wall that parts the courts.
  const [gx, gz] = [ro[4]![0], ro[4]![1] + zc];
  out.push(
    ...put(
      [
        part(box(0.0052, 0.014, 0.009), coral, [-0.0078, 0, 0]),
        part(box(0.0052, 0.014, 0.009), coral, [0.0078, 0, 0]),
        part(box(0.021, 0.005, 0.0092), coral, [0, 0.0128, 0]),
        part(
          cyl(0.0052, 0.0052, 0.0094, 12),
          C.shade,
          [0, 0.0094, -0.0047],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
        part(box(0.0104, 0.0094, 0.0094), C.shade, [0, 0, 0]),
      ],
      gx,
      H,
      gz,
      0.2,
    ),
  );
  out.push(part(box(0.0052, 0.0095, 0.058), coral, [0.046, H, zc]));
  // Low timber halls with grey tiled roofs: the main hall and its fellows.
  const ryu = (w: number, d: number, h: number, bays: number) =>
    hallOf({
      w,
      d,
      h,
      bays,
      rh: d * 0.52,
      eave: 0.006,
      step: 0.003,
      roof: tile,
      hip: true,
      wall: plank,
      post: C.wood,
      door: C.shade,
      lift: 0.001,
    });
  out.push(
    ...put(ryu(0.058, 0.026, 0.012, 7), -0.026, H + 0.002, -0.021),
    ...put(ryu(0.032, 0.016, 0.009, 3), 0.03, H + 0.002, -0.012, -Math.PI / 2 + 0.15),
    ...put(ryu(0.034, 0.016, 0.009, 3), -0.084, H + 0.002, -0.012, 0.35),
    ...put(ryu(0.034, 0.017, 0.0095, 3), 0.082, H + 0.002, -0.016, -0.25),
  );
  // The Yōdore: a walled forecourt at the foot of the cliff, and two arched doorways in the rock.
  const zf = 0.05;
  out.push(
    part(box(0.082, 0.028, 0.02), coral, [-0.022, 0, 0.026]),
    part(box(0.086, 0.0026, 0.036), C.court, [-0.022, 0, zf]),
  );
  for (const x of [-0.042, -0.004])
    out.push(
      part(box(0.017, 0.019, 0.0024), [220, 214, 198], [x, 0.0024, 0.0358]),
      part(box(0.0092, 0.0092, 0.0014), C.shade, [x, 0.0024, 0.0372]),
      part(
        cyl(0.0046, 0.0046, 0.0014, 12),
        C.shade,
        [x, 0.0116, 0.0365],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  const arc: V3[] = [];
  const A = (i: number, r: number, y: number): V3 => {
    const an = -1.62 + (i / 14) * 3.24;
    return [Math.sin(an) * r * 1.02, y, Math.cos(an) * r * 0.76];
  };
  for (let i = 0; i < 14; i++) {
    if (i === 9 || i === 10) continue;
    const [o, q] = [0.046, 0.0418];
    arc.push(
      A(i, o * 1.03, 0),
      A(i + 1, o * 1.03, 0),
      A(i + 1, o, 0.0125),
      A(i, o * 1.03, 0),
      A(i + 1, o, 0.0125),
      A(i, o, 0.0125),
      A(i, o, 0.0125),
      A(i + 1, o, 0.0125),
      A(i + 1, q, 0.0125),
      A(i, o, 0.0125),
      A(i + 1, q, 0.0125),
      A(i, q, 0.0125),
      A(i + 1, q, 0),
      A(i, q, 0),
      A(i, q, 0.0125),
      A(i + 1, q, 0),
      A(i, q, 0.0125),
      A(i + 1, q, 0.0125),
    );
    if (i === 8)
      arc.push(
        A(9, o * 1.03, 0),
        A(9, q, 0),
        A(9, q, 0.0125),
        A(9, o * 1.03, 0),
        A(9, q, 0.0125),
        A(9, o, 0.0125),
      );
    if (i === 11)
      arc.push(
        A(11, q, 0),
        A(11, o * 1.03, 0),
        A(11, o, 0.0125),
        A(11, q, 0),
        A(11, o, 0.0125),
        A(11, q, 0.0125),
      );
  }
  out.push(part(mesh(arc), coral, [-0.022, 0, 0.038]));
  // The path up, a palisade on the lower slope, palms and subtropical trees.
  out.push(
    ...strip(
      [
        [0.034, 0.09, 0.004],
        [0.07, 0.07, 0.004],
        [0.112, 0.062, 0.004],
      ],
      0.003,
      [186, 168, 132],
    ),
    ...stairs(0.013, 0.066, H, 0.05, 13, C.pale, gx + 0.012),
  );
  for (let i = 0; i < 16; i++)
    out.push(part(cone(0.0013, 0.009, 5), plank, [0.092 + i * 0.0032, 0, 0.052 - i * 0.0016]));
  for (const [x, z, h, y] of [
    [-0.11, 0.05, 0.036, 0],
    [-0.126, 0.03, 0.032, 0],
    [0.05, 0.082, 0.036, 0],
    [0.138, 0.054, 0.036, 0],
    [-0.052, 0.004, 0.026, H],
    [0.062, -0.034, 0.028, H],
  ] as const)
    out.push(...palm(x, z, h, x * 70, y));
  for (const [x, z, h] of [
    [-0.088, 0.072, 0.026],
    [0.014, 0.088, 0.024],
    [0.122, 0.072, 0.024],
    [-0.146, 0.01, 0.024],
    [0.152, 0.012, 0.028],
    [0.15, -0.026, 0.036],
    [0.138, -0.044, 0.04],
  ] as const)
    out.push(...treeOf(x, z, h));
  return out;
}

/** Western Xia: a walled mausoleum on the gravel plain, its seven-tiered mound behind the court. */
function westernXia(): Parts {
  const earth: RGB = named([204, 168, 116], S.mud);
  const face: RGB = named([190, 142, 104], S.brick);
  const eave: RGB = named([92, 124, 104], S.tiles);
  const gravel: RGB = [178, 162, 134];
  const [W, D] = [0.18, 0.27];
  const out: Parts = [
    part(cyl(0.19, 0.192, 0.0014, 44), gravel, [0, 0, 0], 0, [0.94, 1, 1]),
    part(box(W, 0.0022, D), [204, 184, 148], [0, 0, 0]),
  ];
  const wall = (x: number, z: number, l: number, along: 'x' | 'z', h = 0.0095) =>
    out.push(
      ...put(
        [
          part(loft(rect(l, 0.0062), rect(l, 0.0042), 0, h), earth),
          part(gable(l + 0.001, 0.008, 0.003), eave, [0, h, 0]),
        ],
        x,
        0.0014,
        z,
        along === 'x' ? 0 : Math.PI / 2,
      ),
    );
  const gate = (x: number, z: number, w: number, rot = 0) =>
    out.push(
      ...put(
        [
          part(loft(rect(w, 0.012), rect(w * 0.94, 0.0105), 0, 0.0065), face),
          ...put(
            hallOf({
              w: w * 0.8,
              d: 0.0085,
              h: 0.0075,
              bays: 3,
              rh: 0.0082,
              eave: 0.0036,
              roof: eave,
            }),
            0,
            0.0065,
            0,
          ),
        ],
        x,
        0.0014,
        z,
        rot,
      ),
    );
  // The outer wall and the twin towers before the south gate.
  for (const s of [-1, 1]) {
    wall(s * (W / 2 - 0.004), 0, D - 0.006, 'z', 0.0062);
    out.push(
      ...put(
        [
          part(loft(rect(0.017, 0.017), rect(0.0125, 0.0125), 0, 0.02), earth),
          part(box(0.014, 0.0018, 0.014), face, [0, 0.02, 0]),
          ...put(
            hallOf({ w: 0.0105, d: 0.0105, h: 0.006, bays: 1, rh: 0.007, eave: 0.003, roof: eave }),
            0,
            0.0218,
            0,
          ),
        ],
        s * 0.05,
        0.0014,
        D / 2 - 0.018,
      ),
    );
    // Pavilions for the carved stones.
    out.push(
      ...put(
        [
          part(loft(rect(0.02, 0.02), rect(0.017, 0.017), 0, 0.004), face),
          ...put(
            hallOf({
              w: 0.0125,
              d: 0.0125,
              h: 0.0085,
              bays: 3,
              rh: 0.0085,
              eave: 0.004,
              roof: eave,
            }),
            0,
            0.004,
            0,
          ),
        ],
        s * 0.042,
        0.0014,
        0.074,
      ),
    );
  }
  wall(0, -D / 2 + 0.004, W - 0.006, 'x', 0.0062);
  // The inner court with its gates and corner turrets.
  const [iw, id, iz] = [0.13, 0.146, -0.042];
  for (const s of [-1, 1]) {
    wall(s * 0.0425, iz + id / 2, 0.043, 'x');
    wall(s * 0.0425, iz - id / 2, 0.043, 'x');
    wall((s * iw) / 2, iz + 0.0415, 0.06, 'z');
    wall((s * iw) / 2, iz - 0.0415, 0.06, 'z');
    gate((s * iw) / 2, iz, 0.024, Math.PI / 2);
    gate(0, iz + (s * id) / 2, 0.04);
    for (const t of [-1, 1])
      out.push(
        part(cyl(0.0055, 0.0068, 0.0125, 8), earth, [(s * iw) / 2, 0.0014, iz + (t * id) / 2]),
        ...put(
          spire(8, 0.0078, 0, 0.0056, eave, { k: 2, rows: 2, lift: 0.0006 }),
          (s * iw) / 2,
          0.0139,
          iz + (t * id) / 2,
        ),
      );
  }
  // The offering hall off the axis, the filled way to the chamber, and the great tiered mound.
  out.push(
    ...put(
      hallOf({ w: 0.034, d: 0.017, h: 0.0105, bays: 5, rh: 0.011, step: 0.003, roof: eave }),
      -0.013,
      0.0022,
      0.006,
    ),
  );
  const [mx, mz] = [-0.0155, -0.068];
  out.push(
    part(
      loft(
        [
          [-0.0035, 0.032],
          [0.0035, 0.032],
          [0.0062, -0.02],
          [-0.0062, -0.02],
        ],
        [
          [-0.0005, 0.03],
          [0.0005, 0.03],
          [0.0008, -0.02],
          [-0.0008, -0.02],
        ],
        0,
        0.0055,
      ),
      earth,
      [mx, 0.002, mz + 0.034],
    ),
  );
  let y = 0.0022;
  out.push(part(loft(ngon(8, 0.0385), ngon(8, 0.038), y, y + 0.003), C.pale, [mx, 0, mz]));
  y += 0.003;
  for (let i = 0; i < 7; i++) {
    const a = 0.034 - i * 0.004;
    const h = 0.0122 - i * 0.0005;
    const g: Parts = [
      part(loft(ngon(8, a), ngon(8, a * 0.95), y, y + h), i % 2 ? earth : face),
      ...skirt(ngon(8, a + 0.0018), ngon(8, a * 0.88), y + h - 0.0006, 0.0024, eave, {
        k: 2,
        rows: 1,
        lift: 0.0008,
        under: C.wood,
      }),
      ...around(8, y, () => [
        part(box(0.0016, h * 0.9, 0.0014), VERMILION, [a * 0.4, 0, a * 0.975]),
      ]),
    ];
    out.push(...put(g, mx, 0, mz));
    y += h + 0.0004;
  }
  out.push(
    ...put(spire(8, 0.0095, y, 0.0082, eave, { k: 2, rows: 3, lift: 0.0008 }), mx, 0, mz),
    part(cone(0.0016, 0.007, 7), C.gold, [mx, y + 0.0076, mz]),
  );
  // Lesser mounds beyond, and bare mountains.
  for (const [x, z, k] of [
    [0.128, 0.03, 1],
    [-0.128, 0.05, 0.8],
    [0.132, -0.05, 0.7],
    [-0.13, -0.03, 0.9],
  ] as const)
    out.push(part(cyl(0.004 * k, 0.012 * k, 0.017 * k, 9), earth, [x, 0.001, z]));
  for (const [x, z, h, s] of [
    [-0.09, -0.156, 0.062, 3],
    [0.01, -0.164, 0.072, 6],
    [0.1, -0.15, 0.056, 9],
  ] as const)
    out.push(...put(peak(0.056, h, s, { rock: [128, 124, 132], flat: 0.08 }), x, 0, z));
  return out;
}

/** Chang'an: the square brick tower of seven storeys on its wide platform. */
function wildGoose(): Parts {
  const brick: RGB = named([204, 168, 122], S.brick);
  const lit: RGB = named([218, 186, 142], S.brick);
  const line: RGB = named([170, 134, 96], S.brick);
  const out: Parts = [
    part(box(0.18, 0.0018, 0.2), C.court, [0, 0, 0.012]),
    part(box(0.088, 0.0095, 0.09), C.pale, [0, 0, 0]),
    part(box(0.092, 0.0018, 0.094), C.stone, [0, 0.0088, 0]),
    ...stairs(0.014, 0.065, 0.0105, 0.018, 6, C.pale),
  ];
  let y = 0.0106;
  for (let i = 0; i < 7; i++) {
    const a = 0.0285 - i * 0.0031;
    const h = 0.0212 - i * 0.0013;
    out.push(part(loft(ngon(4, a), ngon(4, a * 0.975), y, y + h), i % 2 ? lit : brick));
    const bays = i < 2 ? 9 : i < 4 ? 7 : 5;
    out.push(
      ...around(4, y, () => [
        // Flat pilasters and a beam in low relief, one round-arched opening in the middle.
        ...posts(bays + 1, a * 1.88, 0, a * 0.99, h * 0.86, 0.0011, line),
        part(box(a * 1.94, 0.0012, 0.0012), line, [0, h * 0.84, a * 0.978]),
        part(box(a * 0.24, h * 0.42, 0.0014), C.shade, [0, i ? h * 0.1 : 0, a * 0.996]),
        part(
          cyl(a * 0.12, a * 0.12, 0.0014, 12),
          C.shade,
          [0, (i ? h * 0.1 : 0) + h * 0.42, a * 0.996 - 0.0007],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      ]),
    );
    y += h;
    // Corbelled courses stepping out and in again.
    for (let k = 0; k < 6; k++) {
      const e = a * 0.975 + [0.001, 0.0024, 0.0038, 0.0026, 0.001, -0.0004][k]!;
      out.push(part(box(e * 2, 0.00085, e * 2), k % 2 ? lit : line, [0, y + k * 0.0008, 0]));
    }
    y += 0.0044;
  }
  out.push(
    ...spire(4, 0.0098, y - 0.0004, 0.0095, line, { k: 2, rows: 3, lift: 0.0004, under: brick }),
    part(new THREE.SphereGeometry(0.0028, 9, 6), C.copper, [0, y + 0.0112, 0], 0, [1, 1.1, 1]),
    part(cone(0.0014, 0.006, 7), C.copper, [0, y + 0.0135, 0]),
  );
  // The yard of the Temple of Great Compassion.
  out.push(
    ...put(
      hallOf({ w: 0.056, d: 0.02, h: 0.0135, bays: 7, rh: 0.014, step: 0.0025 }),
      0,
      0.0018,
      0.088,
    ),
  );
  for (const s of [-1, 1]) {
    out.push(
      ...put(
        hallOf({ w: 0.066, d: 0.013, h: 0.0095, bays: 7, rh: 0.0095, step: 0.002, eave: 0.005 }),
        s * 0.076,
        0.0018,
        0.008,
        (-s * Math.PI) / 2,
      ),
    );
    out.push(
      ...put(
        hallOf({ w: 0.016, d: 0.016, h: 0.013, bays: 3, rh: 0.0125, step: 0.002, eave: 0.005 }),
        s * 0.054,
        0.0018,
        0.074,
      ),
    );
    out.push(part(box(0.176, 0.006, 0.0026), C.brick, [0, 0.0016, -0.0865]));
    for (const [x, z, h] of [
      [0.058, 0.05, 0.028],
      [0.06, -0.05, 0.03],
      [0.03, -0.068, 0.028],
      [0.08, 0.062, 0.024],
      [0.026, 0.07, 0.022],
    ] as const)
      out.push(...treeOf(s * x, z, h, z < 0 ? 'cypress' : 'round', 0.0018));
  }
  return out;
}

/** A stretch of city wall with a walk and battlements, along x. */
const cityWall = (l: number, h: number, d: number, c: RGB): Parts => [
  part(loft(rect(l, d + 0.008), rect(l, d), 0, h), c),
  part(box(l, 0.0014, d + 0.0016), C.stone, [0, h, 0]),
  ...posts(Math.round(l / 0.0085), l * 0.985, h + 0.0014, d / 2, 0.0042, 0.0036, c),
  part(box(l, 0.002, 0.0016), c, [0, h + 0.0014, -d / 2]),
];

/** Ezhou: Yellow Crane Tower on its crag over the Yangzi, porches and roofs on every side. */
function yellowCrane(): Parts {
  const brick: RGB = named([152, 142, 126], S.brick);
  const tile: RGB = named([92, 116, 104], S.tiles);
  const out: Parts = [
    part(cyl(0.105, 0.107, 0.0014, 40), TURF, [0, 0, -0.004]),
    ...put(peak(0.092, 0.03, 5, { rock: [134, 120, 104], foot: WOODS, flat: 0.62 }), 0, 0, 0),
  ];
  const H = 0.029;
  out.push(...put(cityWall(0.17, 0.017, 0.013, brick), 0, 0.0, -0.05));
  out.push(
    part(loft(rect(0.108, 0.094), rect(0.1, 0.086), H - 0.016, H + 0.004), brick),
    part(box(0.104, 0.0016, 0.09), C.pale, [0, H + 0.0036, 0]),
    part(loft(rect(0.08, 0.072), rect(0.078, 0.07), H + 0.004, H + 0.0085), GRANITE),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.1, 0.003, 0.0014), MARBLE, [0, H + 0.005, s * 0.0438]),
      part(box(0.0014, 0.003, 0.088), MARBLE, [s * 0.051, H + 0.005, 0]),
    );
  const T0 = H + 0.0085;
  const wall = (w: number, d: number, h: number, y: number): Parts => {
    const p: Parts = [part(box(w, h, d), PLASTER, [0, y, 0])];
    for (const s of [-1, 1]) {
      const [n, m] = [Math.max(3, Math.round(w / 0.0085)), Math.max(3, Math.round(d / 0.0085))];
      p.push(
        ...posts(n + 1, w, y, (s * d) / 2, h, 0.0019, VERMILION),
        ...posts(m + 1, d, y, 0, h, 0.0019, VERMILION, (s * w) / 2, 'z'),
      );
      for (let i = 0; i < n; i++)
        p.push(
          part(box((w / n) * 0.62, h * 0.66, d + 0.0014), i % 2 ? [150, 62, 44] : [106, 60, 40], [
            ((i + 0.5) / n - 0.5) * w,
            y,
            0,
          ]),
        );
      for (let i = 0; i < m; i++)
        p.push(
          part(box(w + 0.0014, h * 0.66, (d / m) * 0.62), i % 2 ? [150, 62, 44] : [106, 60, 40], [
            0,
            y,
            ((i + 0.5) / m - 0.5) * d,
          ]),
        );
    }
    p.push(part(box(w + 0.003, h * 0.14, d + 0.003), C.turquoise, [0, y + h * 0.86, 0]));
    return p;
  };
  const roofed = (w: number, d: number, iw: number, id: number, y: number, h: number): Parts =>
    put(
      skirt(rect(w, d), rect(iw, id), 0, h, tile, {
        lift: 0.0068,
        k: 6,
        rows: 3,
        under: VERMILION,
      }),
      0,
      y,
      0,
    );
  /** A porch with its gable turned outwards. */
  const porch = (r: number, y: number, h: number, w: number): Parts =>
    around(4, 0, () => [
      part(box(w, h, 0.012), PLASTER, [0, y, r]),
      ...posts(4, w, y, r + 0.0066, h, 0.0017, VERMILION),
      part(box(w * 0.3, h * 0.74, 0.0136), C.shade, [0, y, r]),
      ...put(
        put(
          irimoya(0.026, w + 0.0125, 0.0125, tile, { lift: 0.0046, gw: 0.8 }),
          0,
          0,
          0,
          Math.PI / 2,
        ),
        0,
        y + h,
        r - 0.001,
      ),
    ]);
  const balcony = (w: number, y: number): Parts => [
    part(box(w, 0.0014, w), TIMBER, [0, y, 0]),
    ...around(4, y, () => [
      part(box(w, 0.0008, 0.0008), VERMILION, [0, 0.0042, w / 2]),
      ...posts(9, w, 0.001, w / 2, 0.0034, 0.0008, VERMILION),
    ]),
  ];
  const t: Parts = [
    ...wall(0.044, 0.044, 0.0165, 0),
    ...porch(0.0255, 0, 0.0118, 0.021),
    ...roofed(0.07, 0.07, 0.036, 0.036, 0.0165, 0.0088),
    ...balcony(0.045, 0.0252),
    ...wall(0.033, 0.033, 0.0138, 0.0262),
    ...porch(0.0192, 0.0262, 0.0098, 0.0165),
    ...roofed(0.057, 0.057, 0.027, 0.027, 0.04, 0.0078),
    ...balcony(0.0345, 0.0478),
    ...wall(0.0245, 0.0245, 0.0115, 0.0488),
    // The crown: two crossing hip-and-gable roofs.
    ...put(irimoya(0.049, 0.044, 0.0225, tile, { lift: 0.0072, gw: 0.62 }), 0, 0.0603, 0),
    ...put(
      irimoya(0.047, 0.034, 0.0185, tile, { lift: 0.0072, gw: 0.62 }),
      0,
      0.0606,
      0,
      Math.PI / 2,
    ),
    part(cone(0.0022, 0.0085, 8), C.gold, [0, 0.0825, 0]),
  ];
  out.push(...put(t, 0, T0, 0));
  out.push(...stairs(0.016, 0.092, H + 0.004, 0.05, 14, C.pale));
  out.push(
    ...put(
      hallOf({
        w: 0.016,
        d: 0.014,
        h: 0.0085,
        bays: 1,
        rh: 0.0085,
        eave: 0.004,
        open: true,
        roof: tile,
      }),
      0.066,
      0.013,
      0.034,
      0.5,
    ),
  );
  for (const [x, z, h, y] of [
    [-0.066, 0.03, 0.03, 0.012],
    [-0.074, -0.014, 0.028, 0.008],
    [0.076, -0.02, 0.03, 0.006],
    [-0.036, 0.066, 0.026, 0.008],
    [0.04, 0.07, 0.024, 0.006],
    [0.082, 0.022, 0.024, 0],
  ] as const)
    out.push(...pine(x, z, h, y));
  return out;
}

/** Yueyang: the lake tower on the sheer city wall, two storeys within a ringed balcony. */
function yueyang(): Parts {
  const brick: RGB = named([146, 140, 132], S.brick);
  const red: RGB = [138, 58, 42];
  const lattice: RGB = [96, 58, 42];
  const H = 0.03;
  const out: Parts = [
    part(box(0.212, 0.0014, 0.1), TURF, [0, 0, -0.026]),
    ...put(cityWall(0.21, 0.022, 0.018, brick), 0, 0, 0),
    // The bastion standing out towards the lake, with a water gate beneath.
    part(loft(rect(0.096, 0.076), rect(0.088, 0.066), 0, H), brick, [0, 0, 0.004]),
    part(box(0.091, 0.0018, 0.069), C.stone, [0, H, 0.004]),
    ...posts(11, 0.0855, H + 0.0018, 0.0365, 0.0046, 0.0042, brick),
    ...[-1, 1].flatMap((s) =>
      posts(7, 0.056, H + 0.0018, 0.004, 0.0046, 0.0042, brick, s * 0.0428, 'z'),
    ),
    part(box(0.013, 0.0095, 0.0012), C.shade, [0, 0, 0.0418]),
    part(cyl(0.0065, 0.0065, 0.0012, 14), C.shade, [0, 0.0095, 0.0402], 0, [1, 1, 1], Math.PI / 2),
  ];
  const screen = (w: number, d: number, h: number, y: number, bays: number): Parts => {
    const p: Parts = [part(box(w * 0.86, h, d * 0.82), [226, 212, 180], [0, y, 0])];
    for (const s of [-1, 1]) {
      p.push(
        ...posts(bays + 1, w, y, (s * d) / 2, h, 0.0021, red),
        ...posts(5, d, y, 0, h, 0.0021, red, (s * w) / 2, 'z'),
      );
      for (let i = 0; i < bays; i++)
        p.push(
          part(box(((w * 0.86) / bays) * 0.8, h * 0.66, d * 0.82 + 0.0014), lattice, [
            ((i + 0.5) / bays - 0.5) * w * 0.86,
            y,
            0,
          ]),
        );
      p.push(part(box(w * 0.86 + 0.0014, h * 0.66, d * 0.7), lattice, [0, y, 0]));
    }
    return p;
  };
  const t: Parts = [
    part(box(0.07, 0.0035, 0.052), C.pale, [0, 0, 0]),
    ...screen(0.058, 0.04, 0.0165, 0.0035, 5),
    ...put(
      skirt(rect(0.083, 0.065), rect(0.052, 0.034), 0, 0.0085, GREY, {
        lift: 0.006,
        k: 6,
        rows: 3,
        under: red,
      }),
      0,
      0.02,
      0,
    ),
    part(box(0.063, 0.0016, 0.045), TIMBER, [0, 0.0278, 0]),
    ...screen(0.05, 0.032, 0.0145, 0.029, 5),
  ];
  // Railing of the balcony.
  for (const s of [-1, 1])
    t.push(
      part(box(0.063, 0.0009, 0.0009), red, [0, 0.0332, s * 0.0222]),
      part(box(0.0009, 0.0009, 0.045), red, [s * 0.0312, 0.0332, 0]),
      ...posts(11, 0.0625, 0.029, s * 0.0222, 0.0042, 0.0008, red),
      ...posts(8, 0.0445, 0.029, 0, 0.0042, 0.0008, red, s * 0.0312, 'z'),
    );
  // One long hip-and-gable roof, crossed by a front gable over the middle bays.
  t.push(
    ...put(irimoya(0.076, 0.056, 0.025, GREY, { lift: 0.0072, gw: 0.66 }), 0, 0.0435, 0),
    ...put(
      irimoya(0.034, 0.03, 0.0165, GREY, { lift: 0.0044, gw: 0.86 }),
      0,
      0.0442,
      0.0165,
      Math.PI / 2,
    ),
  );
  for (const s of [-1, 1])
    t.push(part(cone(0.0018, 0.0062, 6), GREY, [s * 0.025, 0.0678, 0], 0, [1, 1, 1], 0, s * -0.3));
  out.push(...put(t, 0, H + 0.0018, 0.002));
  out.push(
    ...stairs(0.013, 0.036, 0.022, 0.036, 11, C.pale).map((g) =>
      g.rotateY(Math.PI).translate(0.074, 0, -0.012),
    ),
  );
  // Side pavilions on the wall, landing steps and moored boats.
  for (const s of [-1, 1])
    out.push(
      ...put(
        hallOf({
          w: 0.015,
          d: 0.013,
          h: 0.0095,
          bays: 1,
          rh: 0.01,
          eave: 0.0045,
          open: true,
          wall: TIMBER,
          post: red,
          lift: 0.0034,
        }),
        s * 0.083,
        0.0234,
        0,
      ),
    );
  out.push(
    part(box(0.034, 0.003, 0.012), C.stone, [0, 0, 0.047]),
    part(box(0.026, 0.0016, 0.008), C.pale, [0, 0, 0.056]),
  );
  for (const [x, z, h] of [
    [-0.09, -0.044, 0.028],
    [-0.05, -0.052, 0.03],
    [0.036, -0.05, 0.028],
    [0.096, -0.05, 0.03],
    [-0.016, -0.056, 0.026],
  ] as const)
    out.push(...treeOf(x, z, h));
  out.push(
    ...put(
      hallOf({ w: 0.028, d: 0.012, h: 0.009, bays: 3, rh: 0.009, eave: 0.004 }),
      -0.07,
      0.001,
      -0.062,
    ),
    ...put(
      hallOf({ w: 0.028, d: 0.012, h: 0.009, bays: 3, rh: 0.009, eave: 0.004 }),
      0.066,
      0.001,
      -0.066,
    ),
  );
  return out;
}

/** Yungang: the long tan cliff with giants in its caves, timber halls built against the rock. */
function yungang(): Parts {
  const tan: RGB = [196, 158, 110];
  const st: RGB = [214, 178, 132];
  const H = 0.062;
  const scrub: RGB = [158, 146, 92];
  const out: Parts = [
    part(cyl(0.18, 0.182, 0.0014, 44), [186, 168, 122], [0, 0, 0.012], 0, [1, 1, 0.6]),
    ...strip(
      [
        [-0.142, 0.072, 0.007],
        [-0.08, 0.086, 0.0075],
        [0.02, 0.08, 0.008],
        [0.09, 0.087, 0.0075],
        [0.14, 0.074, 0.007],
      ],
      0.0022,
      WATER,
    ),
    ...cliff(0.34, 0.08, H, tan, 11, scrub).map((g) => g.translate(0, 0, -0.006)),
  ];
  const zf = 0.0095;
  const cave = (x: number, y: number, w: number, h: number, frame = true) => {
    if (frame) out.push(part(box(w * 1.18, h * 1.1, 0.008), st, [x, y, zf - 0.0045]));
    out.push(
      part(box(w, h - w / 2, 0.008), C.shade, [x, y, zf - 0.0036]),
      part(
        cyl(w / 2, w / 2, 0.008, 14),
        C.shade,
        [x, y + h - w / 2, zf - 0.0036 - 0.004],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  };
  // The great open-air figure with its standing companion.
  const giant = (x: number, h: number, w: number) => {
    out.push(
      part(box(w, h * 1.14, 0.007), [150, 112, 76], [x, 0, zf - 0.0055]),
      part(
        cyl(h * 0.3, h * 0.3, 0.0012, 22),
        st,
        [x, h * 0.84, zf - 0.0024],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
      part(box(h * 0.96, 0.004, 0.013), st, [x, 0, zf + 0.005]),
    );
    out.push(...put(seated(h, st, [168, 128, 88]), x, 0.004, zf + 0.0035));
  };
  giant(-0.018, 0.046, 0.05);
  for (const s of [-1, 1])
    out.push(
      ...put(
        [
          part(cyl(0.0032, 0.0046, 0.017, 8), st, [0, 0, 0]),
          part(new THREE.SphereGeometry(0.0038, 8, 6), st, [0, 0.0182, 0], 0, [1.1, 1, 0.8]),
          part(new THREE.SphereGeometry(0.0028, 8, 6), st, [0, 0.0232, 0], 0, [1, 1.2, 1]),
          part(cyl(0.0016, 0.0026, 0.0026, 7), st, [0, 0.0252, 0]),
        ],
        -0.018 + s * 0.029,
        0.001,
        zf + 0.004,
      ),
    );
  // Large caves with giants seen through door and window.
  for (const [x, h] of [
    [-0.072, 0.034],
    [-0.108, 0.03],
    [0.108, 0.032],
  ] as const) {
    cave(x, 0.002, 0.0195, h * 1.2);
    out.push(...put(seated(h * 0.9, st, [168, 128, 88]), x, 0.002, zf + 0.0012, 0, 0.92));
  }
  // Many small niches.
  const spots: [number, number, number][] = [];
  for (let i = 0; i < 70; i++) {
    const r = (k: number) => {
      const v = Math.sin(i * 57.3 + k * 91.1) * 43758.5453;
      return v - Math.floor(v);
    };
    const x = (r(1) - 0.5) * 0.27;
    const y = 0.006 + r(2) * 0.038;
    const w = 0.0028 + r(3) * 0.0034;
    if (
      Math.abs(x + 0.018) < 0.036 ||
      (x > 0.012 && x < 0.094) ||
      [-0.072, -0.108, 0.108].some((c) => Math.abs(c - x) < 0.0145) ||
      spots.some(([a, b, c]) => Math.abs(a - x) < (c + w) * 0.7 && Math.abs(b - y) < (c + w) * 0.9)
    )
      continue;
    spots.push([x, y, w]);
    out.push(
      part(box(w * 1.3, w * 1.5, 0.006), st, [x, y, zf - 0.0042 - y * 0.05]),
      part(box(w, w * 1.3, 0.006), C.shade, [x, y + w * 0.05, zf - 0.0036 - y * 0.05]),
    );
  }
  // Two temple fronts of timber against the rock: four storeys, and three.
  const frontage = (x: number, w: number, n: number) => {
    const p: Parts = [part(box(w + 0.008, 0.003, 0.03), C.stone, [0, 0, 0])];
    let y = 0.003;
    for (let i = 0; i < n; i++) {
      const [ww, d, h] = [w - i * 0.0032, 0.021 - i * 0.0028, 0.0125 - i * 0.0006];
      p.push(
        part(box(ww, h, d), [164, 74, 50], [0, y, 0]),
        ...posts(6, ww, y, d / 2, h, 0.0018, VERMILION),
      );
      for (let k = 0; k < 5; k++)
        p.push(
          part(box((ww / 5) * 0.62, h * 0.7, 0.0009), k === 2 ? C.shade : [222, 182, 120], [
            ((k + 0.5) / 5 - 0.5) * ww,
            y,
            d / 2,
          ]),
        );
      y += h;
      if (i < n - 1)
        p.push(
          ...put(
            skirt(rect(ww + 0.011, d + 0.012), rect(ww * 0.92, d * 0.8), 0, 0.0046, GREY, {
              lift: 0.0018,
              k: 5,
            }),
            0,
            y - 0.0006,
            0,
          ),
          part(box(ww + 0.002, 0.0012, d + 0.003), TIMBER, [0, y + 0.0036, 0]),
        );
      else
        p.push(
          ...put(irimoya(ww + 0.012, d + 0.014, 0.0145, GREY, { lift: 0.003 }), 0, y - 0.0006, 0),
        );
      y += 0.0046;
    }
    out.push(...put(p, x, 0.0014, zf + 0.0095));
  };
  frontage(0.034, 0.036, 4);
  frontage(0.077, 0.032, 3);
  // The temple court below: a gate, low walls, a small tower on the cliff, thin trees.
  out.push(
    ...put(
      hallOf({ w: 0.03, d: 0.013, h: 0.01, bays: 3, rh: 0.0105, step: 0.002, wall: [176, 72, 50] }),
      0.054,
      0.0012,
      0.06,
    ),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.034, 0.0058, 0.0026), [176, 72, 50], [0.054 + s * 0.032, 0.0012, 0.06]),
      part(gable(0.034, 0.0055, 0.0024), GREY, [0.054 + s * 0.032, 0.007, 0.06]),
    );
  out.push(
    part(cyl(0.0052, 0.0062, 0.015, 8), [190, 150, 104], [-0.06, H * 1.02, -0.034]),
    ...put(
      spire(8, 0.0074, 0, 0.0062, GREY, { k: 2, rows: 2, lift: 0.0006 }),
      -0.06,
      H * 1.02 + 0.015,
      -0.034,
    ),
  );
  for (const [x, z, h] of [
    [-0.09, 0.058, 0.026],
    [-0.05, 0.066, 0.024],
    [0.004, 0.06, 0.024],
    [0.12, 0.06, 0.026],
    [-0.13, 0.05, 0.024],
  ] as const)
    out.push(
      part(cyl(0.0009, 0.0013, h * 0.5, 5), TRUNK, [x, 0.001, z]),
      part(
        new THREE.IcosahedronGeometry(h * 0.26, 1),
        [148, 150, 78],
        [x, h * 0.66, z],
        0,
        [0.8, 1.35, 0.8],
      ),
    );
  return out;
}

export const EAST_ASIA2_MODELS: Readonly<Record<string, MonumentModel>> = {
  luoyang_bridge: {
    at: 'outside',
    r: 0.19,
    base: { round: [168, 152, 122], k: 0.9 },
    works: { w: 0.178, d: 0.019, h: 0.026, ground: 0.0024 },
    build: luoyangBridge,
  },
  phoenix_hall: {
    at: 'outside',
    r: 0.13,
    works: { w: 0.09, d: 0.05, h: 0.058, ground: 0.0046, z: -0.038 },
    build: phoenixHall,
  },
  porcelain_tower: {
    at: 'outside',
    r: 0.115,
    works: { w: 0.036, d: 0.036, h: 0.185, ground: 0.0095 },
    build: porcelainTower,
  },
  six_harmonies_pagoda: {
    at: 'outside',
    r: 0.12,
    works: { w: 0.047, d: 0.047, h: 0.158, ground: 0.0275, z: -0.03 },
    build: sixHarmonies,
    replaces: [0],
  },
  thang_long_citadel: {
    at: 'centre',
    r: 0.19,
    works: { w: 0.112, d: 0.125, h: 0.056, ground: 0.0052, z: -0.02 },
    build: thangLong,
  },
  three_pagodas: {
    at: 'outside',
    r: 0.135,
    works: { w: 0.07, d: 0.04, h: 0.155, ground: 0.0024, z: -0.006 },
    build: threePagodas,
    replaces: [0],
  },
  todaiji: {
    at: 'outside',
    r: 0.18,
    works: { w: 0.09, d: 0.056, h: 0.092, ground: 0.0068, z: -0.022 },
    build: todaiji,
    replaces: [0],
  },
  urasoe_castle: {
    at: 'inside',
    r: 0.165,
    works: { w: 0.136, d: 0.044, h: 0.066, ground: 0.0385, z: -0.012 },
    build: urasoe,
  },
  western_xia_tombs: {
    at: 'outside',
    r: 0.175,
    base: { round: [178, 162, 134] },
    works: { w: 0.039, d: 0.039, h: 0.09, ground: 0.0052, x: -0.0155, z: -0.068, solid: true },
    build: westernXia,
  },
  wild_goose_pagoda: {
    at: 'outside',
    r: 0.105,
    works: { w: 0.033, d: 0.033, h: 0.165, ground: 0.0107 },
    build: wildGoose,
    replaces: [0],
  },
  yellow_crane_tower: {
    at: 'shore',
    r: 0.125,
    works: { w: 0.041, d: 0.041, h: 0.118, ground: 0.0376, z: -0.06 },
    // Set back so that the crag's foot, not its middle, meets the river.
    build: () => put(yellowCrane(), 0, 0, -0.06),
  },
  yueyang_tower: {
    at: 'shore',
    r: 0.105,
    works: { w: 0.043, d: 0.034, h: 0.1, ground: 0.032, z: -0.028 },
    build: () => put(yueyang(), 0, 0, -0.03),
  },
  yungang_grottoes: {
    at: 'outside',
    r: 0.17,
    base: { round: [186, 168, 122] },
    works: { w: 0.03, d: 0.022, h: 0.075, ground: 0.003, x: 0.04, z: 0.018 },
    build: yungang,
  },
};
