/** Monument models (Phase 19, W10): central asia. */
import * as THREE from 'three';
import { box, cone, cyl, dome, lathe, part, type RGB } from '../geometry.ts';
import { peak } from '../landmarkKits.ts';
import {
  C,
  MARBLE,
  S,
  WATER,
  mesh,
  named,
  posts,
  put,
  stairs,
  sweptRoof,
  treeOf,
  type Parts,
} from './kit.ts';
import { around, bank, faceted } from './modelsSoutheastAsia.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
const HALF = Math.PI / 2;
const BUFF: RGB = named([204, 168, 122], S.brick);
const PALE: RGB = named([222, 192, 150], S.brick);
const DEEP: RGB = named([172, 132, 90], S.brick);
const TURQ: RGB = [48, 150, 158];
const AQUA: RGB = [92, 184, 186];
const COBALT: RGB = [48, 80, 148];
const CREAM: RGB = [236, 226, 200];
const GOLD: RGB = [220, 174, 66];
const POPLAR: RGB = [112, 150, 66];
const AUTUMN: RGB = [214, 158, 44];
const STEPPE: RGB = [176, 164, 112];

/** The outline of a pointed arch standing on y = 0. */
function arched<T extends THREE.Path>(s: T, w: number, h: number): T {
  const r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(r, 0);
  s.lineTo(r, h - w * 0.62);
  s.quadraticCurveTo(r, h - w * 0.2, 0, h);
  s.quadraticCurveTo(-r, h - w * 0.2, -r, h - w * 0.62);
  s.closePath();
  return s;
}
/** A pointed arch as a flat plate facing +z. */
const arch = (w: number, h: number, t = 0.001, seg = 4): THREE.BufferGeometry =>
  new THREE.ExtrudeGeometry(arched(new THREE.Shape(), w, h), {
    depth: t,
    bevelEnabled: false,
    curveSegments: seg,
  });
/** A portal: a tall frame with a deep arched opening through it, facing +z. */
function portal(w: number, h: number, t: number, aw: number, ah: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -0.0005);
  s.lineTo(w / 2, -0.0005);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  s.closePath();
  s.holes.push(arched(new THREE.Path(), aw, ah));
  return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
}
/** A tall Timurid dome of radius 1, plain or ribbed. */
function timurid(ribs = 0): THREE.BufferGeometry {
  const seg = ribs ? ribs * 2 : 22;
  const g = lathe(
    [
      [1, 0],
      [1.05, 0.22],
      [1.02, 0.48],
      [0.86, 0.82],
      [0.56, 1.12],
      [0.22, 1.32],
      [0, 1.4],
    ],
    seg,
  );
  if (!ribs) return g;
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++)
    if (Math.floor(i / 7) % 2) {
      p.setX(i, p.getX(i) * 0.88);
      p.setZ(i, p.getZ(i) * 0.88);
    }
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  return f;
}
/** Small things set round a circle, each turned outwards. */
const ring = (n: number, fn: (a: number, i: number) => Parts, from = 0): Parts =>
  Array.from({ length: n }, (_, i) => {
    const a = from + (i / n) * TAU;
    return put(fn(a, i), 0, 0, 0, a);
  }).flat();
/** A snow peak: rock with a white crown. */
function snowPeak(
  r: number,
  h: number,
  seed: number,
  foot: RGB,
  rock: RGB = [122, 124, 134],
): Parts {
  const [g] = peak(r, h, seed, { rock, foot, flat: 0.06 });
  const p = g!.getAttribute('position');
  const c = g!.getAttribute('color') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > h * 0.68) c.setXYZ(i, 0.82, 0.86, 0.92);
  return [g!];
}
/** A lombardy poplar. */
const poplar = (x: number, z: number, h: number, c: RGB = POPLAR, y = 0): Parts => [
  part(cyl(h * 0.02, h * 0.03, h * 0.3, 5), C.wood, [x, y, z]),
  part(
    lathe(
      [
        [0.2, 0],
        [1, 0.3],
        [0.8, 0.65],
        [0, 1],
      ],
      7,
    ),
    c,
    [x, y + h * 0.14, z],
    0,
    [h * 0.12, h * 0.86, h * 0.12],
  ),
];

/** Bamiyan: the cliff with its two giant Buddhas in their niches, cells, fields and snow peaks. */
function bamiyan(): Parts {
  const rock: RGB = named([208, 156, 112], S.mud);
  const soil: RGB = [196, 158, 116];
  const W = 0.33;
  const crest = (x: number): number =>
    0.086 * Math.min(1, (0.5 - Math.abs(x) / W) * 5.5) ** 0.6 +
    (Math.abs(x) < W * 0.42 ? 0.0028 * Math.sin(x * 160) + 0.002 * Math.sin(x * 71 + 1) : 0);
  const [big, small] = [-0.054, 0.066];
  const out: Parts = [
    ...bank(
      W,
      0,
      0.09,
      crest,
      [
        [big, 0.0045, 0.0315, 0.0735],
        [small, 0.0045, 0.0225, 0.052],
      ],
      rock,
      soil,
      0.0175,
    ),
    part(cyl(0.166, 0.17, 0.0016, 40), [150, 160, 92], [0, 0, 0.02], 0, [1.03, 1, 0.8]),
  ];
  // A standing figure in a robe of level folds, head and halo; painted plaster.
  const figure = (x: number, h: number, robe: RGB, vault: RGB): Parts => {
    const skin: RGB = [214, 172, 126];
    const folds: [number, number][] = [
      [0.1, 0.03],
      [0.125, 0.035],
    ];
    for (let i = 0; i < 9; i++) {
      const y = 0.09 + i * 0.066;
      const r = 0.128 + 0.056 * Math.min(1, (y / 0.62) ** 1.6);
      folds.push([r - 0.008, y], [r + 0.006, y + 0.045]);
    }
    folds.push([0.18, 0.7], [0.13, 0.755], [0.052, 0.78], [0, 0.785]);
    return put(
      [
        part(lathe(folds, 16), robe, [0, 0, 0], 0, [h, h, h * 0.62]),
        part(cyl(h * 0.042, h * 0.05, h * 0.06, 10), skin, [0, h * 0.755, 0]),
        part(new THREE.SphereGeometry(1, 14, 10), skin, [0, h * 0.872, 0], 0, [
          h * 0.064,
          h * 0.084,
          h * 0.062,
        ]),
        part(dome(1, 12), [92, 62, 46], [0, h * 0.892, -h * 0.004], 0, [
          h * 0.068,
          h * 0.072,
          h * 0.066,
        ]),
        part(new THREE.SphereGeometry(h * 0.028, 8, 6), [92, 62, 46], [0, h * 0.968, 0]),
        part(box(h * 0.06, h * 0.035, h * 0.1), skin, [-h * 0.05, 0, h * 0.04]),
        part(box(h * 0.06, h * 0.035, h * 0.1), skin, [h * 0.05, 0, h * 0.04]),
        ...[-1, 1].flatMap((s) => [
          part(box(h * 0.05, h * 0.18, h * 0.08), robe, [s * h * 0.16, h * 0.45, h * 0.045]),
          part(box(h * 0.036, h * 0.05, h * 0.05), skin, [s * h * 0.15, h * 0.42, h * 0.075]),
        ]),
        // The painted vault behind: blue, with a gilded ring about the head.
        part(box(h * 0.44, h * 0.44, 0.0008), vault, [0, h * 0.6, -0.0064]),
        part(new THREE.TorusGeometry(h * 0.115, h * 0.012, 5, 22), GOLD, [0, h * 0.875, -0.0054]),
      ],
      x,
      0.0045,
      -0.0088,
    );
  };
  out.push(
    ...figure(big, 0.0665, [176, 74, 58], [56, 98, 150]),
    ...figure(small, 0.0465, [78, 122, 164], [168, 92, 66]),
  );
  // The rock behind the figures; ledges to walk round their feet.
  for (const [x, w, h] of [
    [big, 0.036, 0.077],
    [small, 0.027, 0.055],
  ] as const)
    out.push(
      part(box(w, h, 0.0016), [104, 70, 50], [x, 0.001, -0.0168]),
      part(box(w * 1.2, 0.0045, 0.008), soil, [x, 0, 0.003]),
    );
  // The monks' cells, with stairs cut between them.
  const cell = arch(0.006, 0.0082, 0.0008);
  for (let i = 0; i < 40; i++) {
    const x = -0.142 + ((i * 47) % 40) * 0.0073;
    const y = 0.006 + ((i * 29) % 7) * 0.0094;
    if (Math.abs(x - big) < 0.022 || Math.abs(x - small) < 0.017 || y + 0.012 > crest(x)) continue;
    out.push(part(cell, C.shade, [x, y, 0]));
    if (i % 3 === 0) out.push(part(box(0.0125, 0.001, 0.0024), soil, [x, y - 0.001, 0.0008]));
  }
  // Fields, the river, poplars and the road.
  for (let i = 0; i < 9; i++)
    out.push(
      part(
        box(0.026, 0.0022, 0.02),
        (
          [
            [126, 158, 70],
            [160, 172, 84],
            [104, 142, 66],
          ] as const
        )[i % 3]!,
        [-0.114 + i * 0.0285, 0, 0.036 + (i % 2) * 0.004],
      ),
    );
  out.push(
    part(box(0.284, 0.0024, 0.0115), WATER, [0, 0, 0.0635], 0.02),
    part(box(0.236, 0.0021, 0.008), C.earth, [0, 0, 0.093], -0.02),
    part(box(0.01, 0.0036, 0.02), C.wood, [0.02, 0, 0.0635]),
  );
  for (const [x, z, h] of [
    [-0.13, 0.05, 0.034],
    [-0.118, 0.052, 0.04],
    [-0.106, 0.05, 0.032],
    [0.004, 0.05, 0.034],
    [0.016, 0.051, 0.038],
    [0.11, 0.05, 0.036],
    [0.122, 0.051, 0.042],
    [0.134, 0.049, 0.034],
    [-0.05, 0.078, 0.032],
    [-0.038, 0.079, 0.036],
    [0.074, 0.079, 0.034],
  ] as const)
    out.push(...poplar(x, z, h));
  out.push(
    ...put(snowPeak(0.075, 0.108, 2, soil), -0.072, 0, -0.082),
    ...put(snowPeak(0.082, 0.124, 6, soil), 0.04, 0, -0.094),
    ...put(snowPeak(0.05, 0.08, 9, soil), 0.122, 0, -0.07),
  );
  return out;
}

/** A tiled Timurid minaret with one corbelled balcony. */
function tiledMinaret(h: number, r: number): Parts {
  const out: Parts = [
    part(cyl(r * 1.15, r * 1.3, h * 0.1, 8), PALE, [0, 0, 0]),
    part(cyl(r * 0.72, r, h * 0.68, 12), BUFF, [0, h * 0.1, 0]),
  ];
  for (let i = 0; i < 6; i++) {
    const t = (i + 0.2) / 6;
    const k = 1 - 0.28 * t;
    const y = h * (0.1 + 0.68 * t);
    out.push(
      part(cyl(r * (k + 0.012), r * (k + 0.05), h * 0.064, 12), i % 2 ? TURQ : COBALT, [0, y, 0]),
      part(cyl(r * (k + 0.015), r * (k + 0.06), h * 0.012, 12), CREAM, [0, y + h * 0.064, 0]),
    );
  }
  out.push(
    part(cyl(r * 1.3, r * 0.72, h * 0.045, 12), TURQ, [0, h * 0.78, 0]),
    part(cyl(r * 1.34, r * 1.34, h * 0.018, 12), CREAM, [0, h * 0.825, 0]),
    part(cyl(r * 0.56, r * 0.6, h * 0.1, 12), BUFF, [0, h * 0.84, 0]),
    part(cyl(r * 0.62, r * 0.62, h * 0.03, 12), COBALT, [0, h * 0.89, 0]),
    part(timurid(), TURQ, [0, h * 0.94, 0], 0, [r * 0.62, r * 0.75, r * 0.62]),
  );
  return out;
}

/** Herat: Gawhar Shad's court with its portals and four tiled minarets, and her ribbed blue dome. */
function heratMusalla(): Parts {
  const out: Parts = [
    part(box(0.27, 0.002, 0.18), [148, 160, 96], [0, 0, 0]),
    part(box(0.158, 0.0032, 0.128), C.court, [0.042, 0, -0.008]),
    part(box(0.056, 0.0032, 0.056), C.court, [-0.09, 0, 0.026]),
    part(box(0.012, 0.0026, 0.05), C.court, [0.042, 0, 0.066]),
  ];
  const y = 0.0032;
  const recess = box(0.0076, 0.0098, 0.0008);
  const dark = arch(0.0052, 0.0082, 0.0006, 2);
  /** A two-storeyed range of arches, front towards +z. */
  const range = (w: number, n: number): Parts => {
    const p: Parts = [
      part(box(w, 0.0245, 0.013), BUFF, [0, 0, 0]),
      part(box(w + 0.0008, 0.0018, 0.0138), TURQ, [0, 0.0236, 0]),
      part(box(w - 0.001, 0.0006, 0.0112), C.sand, [0, 0.025, 0]),
    ];
    for (const turn of [0, Math.PI])
      for (let i = 0; i < n; i++)
        for (const yy of [0.001, 0.0124])
          p.push(
            ...put(
              [part(recess, COBALT, [0, 0, 0.0064]), part(dark, C.shade, [0, 0.0002, 0.0067])],
              ((i + 0.5) / n - 0.5) * w,
              yy,
              0,
            ).map((g) => g.rotateY(turn)),
          );
    return p;
  };
  const iwan = (w: number, h: number): Parts => [
    part(portal(w, h, 0.0125, w * 0.6, h * 0.82), PALE, [0, 0, -0.0045]),
    part(portal(w * 0.93, h * 0.955, 0.001, w * 0.64, h * 0.845), COBALT, [0, 0, 0.0078]),
    part(box(w, h * 0.055, 0.0136), TURQ, [0, h, 0.0017]),
    part(box(w * 0.94, h * 0.05, 0.0012), GOLD, [0, h * 0.88, 0.0086]),
    part(box(w * 0.64, h * 0.86, 0.001), TURQ, [0, 0, -0.0044]),
    part(arch(w * 0.28, h * 0.42), C.shade, [0, 0, -0.0036]),
    ...[-1, 1].map((s) => part(box(w * 0.035, h * 0.95, 0.0012), AQUA, [s * w * 0.42, 0, 0.0086])),
  ];
  const [cx, cz, w, d] = [0.042, -0.008, 0.128, 0.098];
  const court: Parts = [];
  for (const s of [-1, 1]) {
    court.push(
      ...put(range(0.045, 5), s * 0.0415, 0, d / 2),
      ...put(range(d - 0.013, 9), (s * w) / 2, 0, 0, HALF),
    );
    court.push(...put(iwan(0.024, 0.032), s * (w / 2 - 0.004), 0, 0, -s * HALF));
    for (const t of [-1, 1])
      court.push(
        ...put(
          tiledMinaret(t > 0 ? 0.134 : 0.128, 0.0076),
          s * (w / 2 + 0.006),
          0,
          t * (d / 2 + 0.005),
        ),
      );
  }
  court.push(
    ...put(range(w, 12), 0, 0, -d / 2),
    ...put(iwan(0.04, 0.05), 0, 0, d / 2 + 0.003),
    ...put(iwan(0.034, 0.04), 0, 0, -d / 2 + 0.006),
    // The prayer hall's dome behind the inner portal, and the pool.
    part(cyl(0.0155, 0.0155, 0.011, 18), BUFF, [0, 0.0245, -d / 2 - 0.004]),
    part(cyl(0.0158, 0.0158, 0.004, 18), COBALT, [0, 0.03, -d / 2 - 0.004]),
    part(timurid(), TURQ, [0, 0.0355, -d / 2 - 0.004], 0, [0.016, 0.0165, 0.016]),
    part(box(0.034, 0.013, 0.02), BUFF, [0, 0.012, -d / 2 - 0.004]),
    part(box(0.022, 0.0016, 0.016), CREAM, [0, 0, 0.004]),
    part(box(0.019, 0.0019, 0.013), WATER, [0, 0, 0.004]),
  );
  out.push(...put(court, cx, y, cz));
  // The queen's tomb.
  const tomb: Parts = [
    part(
      faceted(
        [
          [0.021, 0],
          [0.021, 0.026],
          [0.0216, 0.0262],
          [0.0216, 0.0282],
          [0, 0.0282],
        ],
        8,
      ),
      BUFF,
    ),
    ...around(() => [
      part(box(0.0135, 0.0225, 0.0012), COBALT, [0, 0, 0.0208]),
      part(arch(0.0098, 0.019), C.shade, [0, 0, 0.0208]),
    ]),
    part(cyl(0.0172, 0.0172, 0.003, 22), PALE, [0, 0.0282, 0]),
    part(cyl(0.0136, 0.0136, 0.0145, 22), BUFF, [0, 0.0312, 0]),
    part(cyl(0.0139, 0.0139, 0.0066, 22), COBALT, [0, 0.0352, 0]),
    part(cyl(0.0154, 0.0138, 0.002, 22), CREAM, [0, 0.0446, 0]),
    part(timurid(20), TURQ, [0, 0.0464, 0], 0, [0.0162, 0.0205, 0.0162]),
    part(cyl(0.0004, 0.0005, 0.007, 5), GOLD, [0, 0.0746, 0]),
  ];
  out.push(...put(tomb, -0.09, y, 0.026));
  const blossom: RGB = [238, 196, 206];
  for (const [x, z, h] of [
    [-0.12, 0.066, 0.022],
    [-0.096, 0.074, 0.02],
    [-0.066, 0.07, 0.022],
    [-0.12, -0.02, 0.022],
    [-0.09, -0.03, 0.02],
    [-0.062, -0.02, 0.021],
    [-0.012, 0.072, 0.02],
    [0.078, 0.072, 0.021],
    [0.106, 0.074, 0.02],
  ] as const)
    out.push(
      part(cyl(0.0009, 0.0013, h * 0.5, 5), C.wood, [x, 0.002, z]),
      part(
        new THREE.IcosahedronGeometry(h * 0.34, 1),
        blossom,
        [x, h * 0.72, z],
        x * 90,
        [1, 0.8, 1],
      ),
    );
  for (const [x, z] of [
    [-0.126, -0.066],
    [-0.106, -0.068],
    [-0.086, -0.066],
    [-0.066, -0.068],
  ] as const)
    out.push(...treeOf(x, z, 0.034, 'cypress', 0.002));
  return out;
}

/** Lhasa: the Jokhang, white walls and maroon friezes in tiers about a court, under gilded roofs. */
function jokhang(): Parts {
  const maroon: RGB = [118, 42, 38];
  const out: Parts = [
    part(box(0.186, 0.002, 0.196), C.court, [0, 0, 0.008]),
    part(box(0.112, 0.003, 0.142), C.pale, [0, 0, -0.004]),
  ];
  const y = 0.003;
  /** A storey: white, with a band of maroon twigs at the top and dark-framed windows. */
  const storey = (
    x: number,
    z: number,
    yy: number,
    w: number,
    d: number,
    h: number,
    n: number,
  ): void => {
    out.push(
      part(box(w, h, d), MARBLE, [x, yy, z]),
      part(box(w + 0.0016, h * 0.24, d + 0.0016), maroon, [x, yy + h * 0.76, z]),
      part(box(w + 0.0026, 0.001, d + 0.0026), CREAM, [x, yy + h * 0.74, z]),
      part(box(w + 0.0026, 0.0012, d + 0.0026), CREAM, [x, yy + h, z]),
      part(box(w - 0.004, 0.0008, d - 0.004), C.sand, [x, yy + h + 0.0008, z]),
    );
    for (const [len, off, rot] of [
      [w, d / 2, 0],
      [w, d / 2, Math.PI],
      [d, w / 2, HALF],
      [d, w / 2, -HALF],
    ] as const) {
      const m = Math.max(2, Math.round((n * len) / w));
      const p: Parts = [];
      for (let i = 0; i < m; i++) {
        const u = ((i + 0.5) / m - 0.5) * len * 0.92;
        if (rot === 0 && yy === y && Math.abs(u) < 0.0165) continue;
        p.push(
          part(box(0.0046, h * 0.36, 0.0008), C.shade, [u, h * 0.26, off]),
          part(box(0.0026, h * 0.24, 0.001), GOLD, [u, h * 0.3, off]),
          part(box(0.0056, 0.0011, 0.0022), C.lacquer, [u, h * 0.64, off]),
        );
      }
      out.push(...put(p, x, yy, z, rot));
    }
  };
  // Outer ring of halls, the forecourt, the great chapel storeys in the middle.
  storey(0, -0.012, y, 0.1, 0.104, 0.025, 11);
  storey(0, -0.022, y + 0.0258, 0.078, 0.072, 0.0165, 9);
  for (const s of [-1, 1]) storey(s * 0.034, 0.052, y, 0.03, 0.026, 0.021, 4);
  // Red-pillared porch with its dark awning.
  out.push(
    part(box(0.04, 0.0215, 0.012), [92, 36, 30], [0, y, 0.041]),
    part(box(0.0075, 0.0145, 0.001), C.shade, [0, y, 0.0475]),
    ...posts(6, 0.034, y, 0.0555, 0.0165, 0.0019, C.lacquer),
    part(box(0.0385, 0.0026, 0.012), TURQ, [0, y + 0.0165, 0.0515]),
    part(box(0.0385, 0.0062, 0.0008), [44, 40, 44], [0, y + 0.0108, 0.0572]),
    ...[-0.0125, 0, 0.0125].map((x) =>
      part(box(0.005, 0.002, 0.0005), CREAM, [x, y + 0.013, 0.0578]),
    ),
    part(box(0.0395, 0.0012, 0.0135), GOLD, [0, y + 0.0191, 0.0515]),
  );
  // The gilded roofs.
  const gilded = (x: number, z: number, yy: number, w: number, d: number, rot = 0): void => {
    out.push(
      ...put(
        [
          part(box(w * 0.66, 0.0062, d * 0.62), maroon, [0, 0, 0]),
          part(box(w * 0.68, 0.0012, d * 0.64), GOLD, [0, 0.005, 0]),
          part(sweptRoof(w, d, 0.0108, 0.62, 0.3), GOLD, [0, 0.0058, 0]),
          part(box(w * 0.66, 0.0012, 0.0014), [244, 208, 110], [0, 0.0164, 0]),
          part(cone(0.0013, 0.0056, 6), [244, 208, 110], [0, 0.017, 0]),
          ...[-1, 1].map((s) =>
            part(cone(0.001, 0.004, 6), [244, 208, 110], [s * w * 0.3, 0.017, 0]),
          ),
        ],
        x,
        yy,
        z,
        rot,
      ),
    );
  };
  const top = y + 0.0432;
  gilded(0, -0.038, top, 0.052, 0.027);
  gilded(-0.0275, -0.018, top - 0.001, 0.034, 0.019, HALF);
  gilded(0.0275, -0.018, top - 0.001, 0.034, 0.019, HALF);
  gilded(0, 0.003, top - 0.001, 0.031, 0.017);
  // The wheel between two deer over the porch, gilt banners on the corners.
  const fy = y + 0.026;
  out.push(
    part(new THREE.TorusGeometry(0.0044, 0.0009, 5, 18), GOLD, [0, fy + 0.0062, 0.0385]),
    part(box(0.0084, 0.0008, 0.0008), GOLD, [0, fy + 0.0058, 0.0385]),
    part(box(0.0008, 0.0084, 0.0008), GOLD, [0, fy + 0.002, 0.0385]),
    part(box(0.03, 0.0012, 0.004), GOLD, [0, fy, 0.0385]),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.0054, 0.0028, 0.0022), GOLD, [s * 0.0102, fy + 0.001, 0.0385]),
      part(box(0.0014, 0.0046, 0.0016), GOLD, [s * 0.008, fy + 0.0024, 0.0385]),
      part(box(0.0026, 0.0014, 0.0014), GOLD, [s * 0.0072, fy + 0.0066, 0.0385]),
    );
    for (const z of [-0.06, 0.036])
      out.push(
        part(cyl(0.0021, 0.0021, 0.0076, 8), GOLD, [s * 0.046, fy, z]),
        part(cone(0.0024, 0.003, 8), GOLD, [s * 0.046, fy + 0.0076, z]),
      );
  }
  // The square: prayer pole, treaty pillar in its wall, incense hearth, willows, pilgrims' ring.
  out.push(
    part(cyl(0.0009, 0.0012, 0.058, 6), C.lacquer, [0.04, 0.002, 0.084]),
    part(cone(0.0022, 0.0044, 6), GOLD, [0.04, 0.06, 0.084]),
    ...Array.from({ length: 9 }, (_, i) =>
      part(
        box(0.0066, 0.0038, 0.0005),
        ([[66, 112, 178], CREAM, [184, 60, 46], [70, 138, 92], GOLD] as const)[i % 5]!,
        [0.0438, 0.0145 + i * 0.0048, 0.084],
      ),
    ),
    part(box(0.0145, 0.006, 0.0145), MARBLE, [-0.038, 0.002, 0.082]),
    part(box(0.0118, 0.0062, 0.0118), C.court, [-0.038, 0.002, 0.082]),
    part(box(0.0042, 0.0195, 0.0026), C.stone, [-0.038, 0.002, 0.082]),
    part(cone(0.0044, 0.0036, 4), C.stone, [-0.038, 0.0215, 0.082], Math.PI / 4),
    part(
      lathe(
        [
          [0.0058, 0],
          [0.0062, 0.003],
          [0.004, 0.0072],
          [0.0016, 0.0086],
          [0.0014, 0.0116],
          [0, 0.0116],
        ],
        12,
      ),
      MARBLE,
      [0.012, 0.002, 0.083],
    ),
    ...stairs(0.032, 0.0705, 0.0028, 0.007, 2, C.pale, 0, 0.0004),
  );
  for (const [x, z] of [
    [-0.074, 0.086],
    [0.074, 0.088],
    [-0.076, -0.07],
    [0.078, -0.066],
  ] as const)
    out.push(...treeOf(x, z, 0.03, 'round', 0.002));
  for (const [x, z, w, d] of [
    [-0.08, 0.03, 0.019, 0.03],
    [-0.08, -0.018, 0.019, 0.038],
    [0.08, 0.034, 0.019, 0.034],
    [0.08, -0.016, 0.019, 0.04],
  ] as const)
    out.push(
      part(box(w, 0.0105, d), MARBLE, [x, 0.002, z]),
      part(box(w + 0.001, 0.0026, d + 0.001), maroon, [x, 0.0106, z]),
      part(box(w - 0.001, 0.0006, d - 0.001), C.sand, [x, 0.0131, z]),
      part(box(0.0008, 0.0036, d * 0.7), C.shade, [x - Math.sign(x) * (w / 2), 0.0064, z]),
    );
  return out;
}

/** A tapering brick shaft with raised bands and a net of studs between them. */
function brickShaft(
  y: number,
  h: number,
  r0: number,
  r1: number,
  bands: number,
  glazed: readonly number[],
  studs = 12,
): Parts {
  const out: Parts = [part(cyl(r1, r0, h, 20), BUFF, [0, y, 0])];
  for (let i = 0; i < bands; i++) {
    const t = (i + 0.5) / bands;
    const r = r0 + (r1 - r0) * t;
    const yy = y + h * t;
    const bh = (h / bands) * 0.52;
    if (glazed.includes(i)) {
      out.push(
        part(cyl(r * 1.02, r * 1.05, bh, 20), TURQ, [0, yy - bh / 2, 0]),
        part(cyl(r * 1.05, r * 1.06, bh * 0.26, 20), CREAM, [0, yy - bh * 0.13, 0]),
      );
      continue;
    }
    out.push(
      part(cyl(r * 1.02, r * 1.045, h * 0.011, 20), PALE, [0, yy - (h / bands) * 0.5, 0]),
      ...ring(
        studs,
        () => [
          part(
            box(r * 0.3, bh * 0.86, r * 0.16),
            i % 2 ? PALE : DEEP,
            [0, yy - bh * 0.43, r * 0.985],
            0,
            [1, 1, 1],
            0,
            i % 2 ? 0 : Math.PI / 4,
          ),
        ],
        i * 0.26,
      ),
    );
  }
  return out;
}

/** Bukhara: the great brick minaret with its arched lantern, by the Friday mosque. */
function kalyan(): Parts {
  const out: Parts = [
    part(box(0.18, 0.002, 0.16), [190, 164, 120], [0, 0, 0]),
    part(box(0.112, 0.0028, 0.104), C.court, [-0.026, 0, -0.018]),
  ];
  // The mosque: a court of arcades, prayer hall and dome, portal to the street.
  const door = arch(0.0058, 0.0098, 0.0008);
  const [cx, cz] = [-0.026, -0.018];
  const range = (w: number, n: number): Parts => [
    part(box(w, 0.0165, 0.017), BUFF, [0, 0, 0]),
    part(box(w + 0.001, 0.0016, 0.018), PALE, [0, 0.0158, 0]),
    ...Array.from({ length: n }, (_, i) => ((i + 0.5) / n - 0.5) * w).flatMap((x) => [
      part(door, C.shade, [x, 0.0004, 0.0082]),
      part(door, DEEP, [x, 0.0004, -0.0082], Math.PI),
    ]),
  ];
  for (const s of [-1, 1])
    out.push(
      ...put(range(0.086, 9), cx + s * 0.0465, 0.0028, cz, -s * HALF),
      ...put(range(0.034, 4), cx + s * 0.0345, 0.0028, cz + 0.0435),
    );
  out.push(
    ...put(range(0.11, 11), cx, 0.0028, cz - 0.0435),
    part(portal(0.027, 0.034, 0.014, 0.0165, 0.0275), PALE, [cx, 0.0028, cz + 0.0385]),
    part(box(0.018, 0.029, 0.001), DEEP, [cx, 0.0028, cz + 0.0388]),
    part(arch(0.0082, 0.0155), C.shade, [cx, 0.0028, cz + 0.0394]),
    part(box(0.0274, 0.0028, 0.0146), TURQ, [cx, 0.0356, cz + 0.0455]),
    part(cyl(0.017, 0.017, 0.0075, 18), BUFF, [cx, 0.019, cz - 0.04]),
    part(dome(0.0178, 20), DEEP, [cx, 0.0262, cz - 0.04], 0, [1, 1.05, 1]),
    part(box(0.026, 0.0245, 0.019), PALE, [cx, 0.0028, cz - 0.037]),
    part(arch(0.015, 0.0205), C.shade, [cx, 0.0028, cz - 0.0273]),
  );
  for (let i = 0; i < 16; i++)
    out.push(
      part(dome(0.0052, 8), DEEP, [
        i < 10 ? cx + (i % 2 ? 1 : -1) * 0.0465 : cx + (i - 12.5) * 0.017,
        0.0192,
        i < 10 ? cz - 0.03 + Math.floor(i / 2) * 0.0155 : cz - 0.0465,
      ]),
    );
  // The minaret, and the little bridge from the mosque roof.
  const m: Parts = [
    part(cyl(0.0148, 0.0158, 0.011, 8), DEEP, [0, 0, 0], Math.PI / 8),
    part(cyl(0.0152, 0.0152, 0.0014, 8), PALE, [0, 0.0102, 0], Math.PI / 8),
    ...brickShaft(0.011, 0.105, 0.0132, 0.0084, 10, [9], 14),
    // Stalactite cornice, sixteen arches, crown.
    part(cyl(0.0098, 0.0086, 0.0028, 20), PALE, [0, 0.116, 0]),
    part(cyl(0.0118, 0.0096, 0.0044, 20), BUFF, [0, 0.1188, 0]),
    ...ring(16, () => [part(box(0.0022, 0.0036, 0.0022), PALE, [0, 0.1186, 0.0104])]),
    part(cyl(0.0122, 0.0122, 0.0016, 20), PALE, [0, 0.1232, 0]),
    part(cyl(0.0078, 0.0078, 0.0136, 16), C.shade, [0, 0.1248, 0]),
    ...ring(16, () => [part(box(0.0021, 0.0136, 0.0024), BUFF, [0, 0.1248, 0.0104])]),
    ...ring(16, () => [part(box(0.0024, 0.0026, 0.002), PALE, [0, 0.1348, 0.0106])], Math.PI / 16),
    part(cyl(0.0132, 0.0116, 0.005, 20), BUFF, [0, 0.1376, 0]),
    part(cyl(0.0136, 0.0136, 0.0014, 20), PALE, [0, 0.1426, 0]),
    part(cyl(0.0036, 0.009, 0.0034, 14), DEEP, [0, 0.144, 0]),
    part(cyl(0.003, 0.0036, 0.006, 10), BUFF, [0, 0.147, 0]),
  ];
  out.push(
    ...put(m, 0.058, 0.002, 0.036),
    part(box(0.034, 0.003, 0.0048), DEEP, [0.036, 0.0172, 0.0305], -0.32),
  );
  // Mud houses of the quarter, a pool and mulberries.
  for (const [x, z, w, d, h, r] of [
    [0.074, -0.05, 0.022, 0.026, 0.012, 0.1],
    [0.072, -0.014, 0.018, 0.02, 0.01, -0.1],
    [-0.07, 0.062, 0.026, 0.018, 0.0115, 0],
    [-0.03, 0.066, 0.018, 0.014, 0.0095, 0.1],
  ] as const)
    out.push(
      part(box(w, h, d), C.mud, [x, 0.002, z], r),
      part(dome(w * 0.28, 10), C.mud, [x, h + 0.0016, z]),
    );
  out.push(
    part(box(0.022, 0.0032, 0.018), PALE, [0.004, 0, 0.062]),
    part(box(0.018, 0.0036, 0.014), WATER, [0.004, 0, 0.062]),
    ...treeOf(0.022, 0.07, 0.02, 'round', 0.002),
    ...treeOf(-0.012, 0.072, 0.019, 'round', 0.002),
    ...treeOf(0.08, 0.066, 0.022, 'round', 0.002),
    ...treeOf(0.082, 0.012, 0.02, 'round', 0.002),
  );
  return out;
}

/** Jam: the Ghurid tower in three stages, alone where the rivers meet between bare mountains. */
function minaretOfJam(): Parts {
  const rock: RGB = [146, 126, 106];
  const scree: RGB = [158, 144, 110];
  const out: Parts = [
    part(cyl(0.15, 0.154, 0.0016, 40), scree, [0, 0, 0]),
    ...put(peak(0.082, 0.118, 3, { rock, foot: scree, flat: 0.12 }), -0.094, 0, -0.052),
    ...put(peak(0.078, 0.098, 8, { rock, foot: scree, flat: 0.14 }), 0.094, 0, -0.066),
    ...put(snowPeak(0.06, 0.142, 5, scree, rock), 0.004, 0, -0.112),
    ...put(peak(0.046, 0.05, 6, { rock, foot: scree, flat: 0.2 }), 0.112, 0, 0.034),
    ...put(peak(0.044, 0.042, 1, { rock, foot: scree, flat: 0.2 }), -0.118, 0, 0.044),
  ];
  // Two rivers meeting before the tower, drawn as a broad ribbon.
  const river = (pts: readonly (readonly [number, number, number])[]): void => {
    const tris: [number, number, number][] = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, z0, w0] = pts[i]!;
      const [x1, z1, w1] = pts[i + 1]!;
      const l = Math.hypot(x1 - x0, z1 - z0);
      const [nx, nz] = [-(z1 - z0) / l, (x1 - x0) / l];
      const p = (x: number, z: number, w: number): [number, number, number] => [
        x + nx * w,
        0.0024,
        z + nz * w,
      ];
      const [a, b, c, d] = [p(x0, z0, w0), p(x1, z1, w1), p(x1, z1, -w1), p(x0, z0, -w0)];
      tris.push(a, b, c, a, c, d);
    }
    out.push(part(mesh(tris), WATER));
  };
  river([
    [-0.148, 0.004, 0.007],
    [-0.098, 0.03, 0.008],
    [-0.052, 0.052, 0.009],
    [0, 0.064, 0.011],
    [0.056, 0.064, 0.011],
    [0.1, 0.082, 0.011],
    [0.128, 0.078, 0.011],
  ]);
  river([
    [0.044, -0.07, 0.004],
    [0.046, -0.03, 0.005],
    [0.05, 0.014, 0.006],
    [0.044, 0.046, 0.007],
    [0.03, 0.066, 0.008],
  ]);
  // The tower: eight-sided foot, long first shaft, two lesser ones, balconies and lantern.
  const balcony = (y: number, r: number): Parts => [
    part(cyl(r, r * 0.74, 0.005, 18), DEEP, [0, y, 0]),
    ...ring(12, () => [part(box(0.0016, 0.0046, 0.002), PALE, [0, y, r * 0.86])]),
    part(cyl(r * 1.04, r * 1.04, 0.0022, 18), PALE, [0, y + 0.005, 0]),
  ];
  const t: Parts = [
    part(cyl(0.0158, 0.0168, 0.0115, 8), DEEP, [0, 0, 0], Math.PI / 8),
    part(cyl(0.0162, 0.0162, 0.0014, 8), PALE, [0, 0.0105, 0], Math.PI / 8),
    ...brickShaft(0.0115, 0.073, 0.0126, 0.0088, 7, [6], 10),
    ...balcony(0.0845, 0.0122),
    ...brickShaft(0.0917, 0.025, 0.0062, 0.0052, 3, [2], 8),
    ...balcony(0.1167, 0.0078),
    ...brickShaft(0.1239, 0.0085, 0.0044, 0.004, 1, [], 6),
    part(cyl(0.0048, 0.0044, 0.0014, 12), PALE, [0, 0.1324, 0]),
    ...ring(6, () => [part(box(0.0011, 0.0072, 0.0011), BUFF, [0, 0.1338, 0.0036])]),
    part(cyl(0.0014, 0.0014, 0.0072, 6), DEEP, [0, 0.1338, 0]),
    part(cyl(0.0046, 0.0046, 0.0012, 12), PALE, [0, 0.141, 0]),
    part(dome(0.0042, 12), DEEP, [0, 0.142, 0]),
  ];
  out.push(...put(t, 0, 0.0016, 0.02, 0, 1.06));
  // Ruined watch-towers across the water, stones, poplars turning gold.
  const keep: RGB = named([176, 146, 112], S.mud);
  for (const [x, z, y, h] of [
    [0.104, 0.03, 0.043, 0.017],
    [0.114, 0.038, 0.04, 0.014],
    [0.118, 0.026, 0.041, 0.02],
    [-0.116, 0.044, 0.034, 0.014],
  ] as const)
    out.push(part(cyl(0.0036, 0.0044, h + 0.006, 4), keep, [x, y - 0.006, z], 0.5));
  for (let i = 0; i < 12; i++)
    out.push(
      part(
        new THREE.IcosahedronGeometry(0.0032 + (i % 4) * 0.0012, 0),
        rock,
        [-0.07 + i * 0.0145, 0.0022, 0.046 + ((i * 5) % 7) * 0.006],
        i,
        [1.2, 0.75, 1],
      ),
    );
  for (const [x, z, h] of [
    [-0.052, 0.026, 0.034],
    [-0.043, 0.031, 0.04],
    [-0.034, 0.026, 0.032],
    [0.072, 0.03, 0.036],
    [0.08, 0.036, 0.03],
    [-0.034, 0.09, 0.036],
    [-0.024, 0.093, 0.03],
    [0.04, 0.096, 0.034],
  ] as const)
    out.push(...poplar(x, z, h, AUTUMN, 0.0014));
  return out;
}

/** Mogao: rows of painted caves in the cliff, their galleries and great timber front, dunes above. */
function mogao(): Parts {
  const rock: RGB = named([206, 170, 122], S.mud);
  const dune: RGB = [222, 186, 128];
  const tile: RGB = named([82, 108, 112], S.tiles);
  const red: RGB = [166, 58, 42];
  const W = 0.35;
  const crest = (x: number): number =>
    0.066 * Math.min(1, (0.5 - Math.abs(x) / W) * 6) ** 0.6 +
    (Math.abs(x) < W * 0.42 ? 0.0016 * Math.sin(x * 120) : 0);
  const out: Parts = [
    ...bank(W, 0, 0.13, crest, [], rock, dune, 0.016),
    part(cyl(0.17, 0.174, 0.0016, 40), [204, 178, 124], [0, 0, 0.018], 0, [1.04, 1, 0.76]),
  ];
  // Dunes: a sharp winding crest between a long slope and a steep one.
  const ridge = (x: number, z: number, w: number, d: number, h: number, y: number): void => {
    const N = 12;
    const [a, b, c]: [number, number, number][][] = [[], [], []];
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * 2 - 1;
      const k = Math.max(0, 1 - Math.abs(u) ** 1.7);
      a!.push([x + u * w, y, z + d * k ** 0.6]);
      b!.push([x + u * w, y + h * k, z + Math.sin(u * 2.6) * d * 0.4]);
      c!.push([x + u * w, y, z - d * 0.9 * k ** 0.6]);
    }
    const t: [number, number, number][] = [];
    for (let i = 0; i < N; i++) {
      t.push(a![i]!, a![i + 1]!, b![i + 1]!, a![i]!, b![i + 1]!, b![i]!);
      t.push(b![i]!, b![i + 1]!, c![i + 1]!, b![i]!, c![i + 1]!, c![i]!);
    }
    out.push(part(mesh(t), dune));
  };
  ridge(-0.066, -0.06, 0.07, 0.036, 0.046, 0.044);
  ridge(0.068, -0.062, 0.074, 0.038, 0.056, 0.042);
  ridge(0.002, -0.044, 0.072, 0.022, 0.026, 0.056);
  // Four rows of cave doors with plank walks and small porches.
  const mouth = arch(0.0064, 0.0088, 0.0008);
  for (let row = 0; row < 4; row++) {
    const y = 0.003 + row * 0.0142;
    const span = [0.29, 0.284, 0.27, 0.252][row]!;
    for (const s of [-1, 1]) {
      const [x0, x1] = [0.026, span / 2];
      if (row)
        out.push(
          part(box(x1 - x0, 0.0011, 0.0068), C.wood, [(s * (x0 + x1)) / 2, y - 0.0011, 0.003]),
          part(
            box(x1 - x0, 0.0008, 0.0008),
            [150, 92, 56],
            [(s * (x0 + x1)) / 2, y + 0.0034, 0.0062],
          ),
          ...posts(
            7,
            x1 - x0 - 0.002,
            y - 0.0142,
            0.0062,
            0.0176,
            0.0009,
            [150, 92, 56],
            (s * (x0 + x1)) / 2,
          ),
        );
      const n = 8;
      for (let i = 0; i < n; i++) {
        const x = s * (x0 + ((i + 0.5) / n) * (x1 - x0));
        if ((i + row * 2) % 4 === 1)
          out.push(
            part(box(0.0088, 0.0078, 0.004), red, [x, y, 0.0014]),
            part(box(0.0036, 0.0062, 0.0008), C.shade, [x, y, 0.0036]),
            part(sweptRoof(0.0135, 0.0088, 0.0034, 0.7, 0.2), tile, [x, y + 0.0078, 0.0022]),
          );
        else out.push(part(mouth, (i + row) % 3 ? C.shade : [92, 52, 38], [x, y, 0]));
      }
    }
  }
  // The great front over the tall statue's cave: five storeys, each a little narrower.
  let y = 0.0016;
  out.push(part(box(0.054, 0.0036, 0.026), C.pale, [0, y, 0.008]));
  y += 0.0036;
  for (let i = 0; i < 5; i++) {
    const [w, d, h] = [0.043 - i * 0.0042, 0.0165 - i * 0.0016, 0.0098 - i * 0.0004];
    const z = 0.005 - i * 0.0006;
    out.push(
      part(box(w, h, d), red, [0, y, z]),
      ...posts(i < 2 ? 8 : 6, w - 0.001, y, z + d / 2 + 0.0008, h, 0.0014, [192, 74, 52]),
      part(box(w * 0.92, h * 0.5, 0.0006), i ? [226, 196, 132] : C.shade, [
        0,
        y + h * 0.12,
        z + d / 2,
      ]),
      part(box(w + 0.001, h * 0.16, d + 0.003), TURQ, [0, y + h * 0.84, z]),
      part(
        sweptRoof(w * 1.36, d * 1.9, i === 4 ? 0.0118 : 0.0056, i === 4 ? 0.44 : 0.78, 0.3),
        tile,
        [0, y + h, z],
      ),
    );
    y += h + (i === 4 ? 0.0112 : 0.0034);
  }
  out.push(
    part(cyl(0.0011, 0.0014, 0.004, 6), GOLD, [0, y, 0.0024]),
    part(new THREE.SphereGeometry(0.0018, 8, 6), GOLD, [0, y + 0.0046, 0.0024]),
    ...stairs(0.016, 0.027, 0.0036, 0.007, 3, C.pale, 0, 0.0016),
    part(box(0.011, 0.0022, 0.052), C.pale, [0, 0, 0.052]),
  );
  // The stream with its bridge, poplars in autumn, a gate and monks' huts.
  out.push(
    part(box(0.286, 0.0024, 0.013), WATER, [0, 0, 0.082], 0.03),
    part(box(0.013, 0.0042, 0.02), C.wood, [0, 0, 0.082]),
    ...posts(4, 0.026, 0.0016, 0.056, 0.012, 0.0016, C.lacquer),
    part(sweptRoof(0.036, 0.0105, 0.0052, 0.78, 0.25), tile, [0, 0.0134, 0.056]),
  );
  for (const s of [-1, 1])
    out.push(
      part(box(0.024, 0.0075, 0.013), C.mud, [s * 0.066, 0.0016, 0.052]),
      part(sweptRoof(0.03, 0.019, 0.006, 0.8, 0.1), tile, [s * 0.066, 0.009, 0.052]),
    );
  for (const [x, z, h] of [
    [-0.134, 0.04, 0.036],
    [-0.12, 0.046, 0.042],
    [-0.104, 0.04, 0.034],
    [-0.094, 0.064, 0.038],
    [-0.036, 0.064, 0.03],
    [0.036, 0.064, 0.032],
    [0.098, 0.06, 0.038],
    [0.108, 0.04, 0.034],
    [0.122, 0.047, 0.042],
    [0.136, 0.04, 0.034],
    [-0.06, 0.102, 0.034],
    [-0.046, 0.106, 0.03],
    [0.05, 0.104, 0.036],
    [0.066, 0.1, 0.03],
  ] as const)
    out.push(...poplar(x, z, h * 0.92, (z * 1000) % 3 < 1 ? [226, 178, 62] : AUTUMN, 0.0014));
  return out;
}

/** Samarkand: Ulugh Beg's round observatory on its hill, the meridian arc open to the sky. */
function ulughBeg(): Parts {
  const hill: RGB = [140, 142, 88];
  const top = 0.0195;
  const out: Parts = [
    ...peak(0.118, 0.0175, 4, { rock: STEPPE, foot: hill, flat: 0.78 }),
    part(cyl(0.077, 0.084, 0.008, 36), C.court, [0, top - 0.008, 0]),
    part(cyl(0.069, 0.069, 0.0022, 40), PALE, [0, top, 0]),
  ];
  const [r, y0] = [0.061, top + 0.0022];
  const H = 0.052;
  out.push(part(cyl(r, r, H, 44), BUFF, [0, y0, 0]));
  // Bands of tiles between the storeys, and three rows of arches.
  for (const [y, h, c, k] of [
    [0.0162, 0.0026, TURQ, 1.008],
    [0.0332, 0.0026, TURQ, 1.008],
    [0.0474, 0.0046, COBALT, 1.01],
    [0.0158, 0.0006, CREAM, 1.012],
    [0.0328, 0.0006, CREAM, 1.012],
    [0.0468, 0.0008, CREAM, 1.014],
    [H, 0.0016, PALE, 1.02],
  ] as const)
    out.push(
      part(
        lathe(
          [
            [r * 0.97, 0],
            [r * k, 0],
            [r * k, h],
            [r * 0.97, h],
          ],
          44,
        ),
        c,
        [0, y0 + y, 0],
      ),
    );
  const N = 28;
  for (const [y, h] of [
    [0.001, 0.0142],
    [0.0196, 0.0126],
    [0.0364, 0.0098],
  ] as const) {
    const [blue, dark] = [arch(0.0102, h, 0.0008), arch(0.0068, h * 0.84, 0.0009)];
    out.push(
      ...ring(N, (a) =>
        Math.abs(Math.sin(a)) < 0.2
          ? []
          : [
              part(blue, COBALT, [0, y0 + y, r - 0.0004]),
              part(dark, C.shade, [0, y0 + y, r + 0.0002]),
            ],
      ),
    );
  }
  // The roof, cut open along the meridian: twin marble rails of the arc run down into the dark.
  const yr = y0 + H + 0.0016;
  out.push(
    part(cyl(r * 0.965, r * 0.965, 0.0004, 44), C.sand, [0, yr - 0.0002, 0]),
    part(box(0.019, 0.0008, r * 1.86), PALE, [0, yr, 0]),
    part(box(0.0148, 0.0012, r * 1.8), C.shade, [0, yr, 0]),
  );
  for (const s of [-1, 1]) {
    // The arc climbs from the floor in front to above the roof at the back.
    for (let i = 0; i < 12; i++) {
      const a = 0.12 + (i / 11) * 1.2;
      const [zz, yy] = [r * 0.86 - Math.sin(a) * r * 1.66, (1 - Math.cos(a)) * 0.021];
      out.push(
        part(
          box(0.0024, 0.0024, 0.0112),
          MARBLE,
          [s * 0.0038, yr + yy - 0.0004, zz],
          0,
          [1, 1, 1],
          a * 0.22,
        ),
      );
    }
    out.push(part(box(0.0026, 0.0155, 0.0036), BUFF, [s * 0.0038, yr, -r * 0.78]));
  }
  for (let i = 0; i < 10; i++) {
    const a = 0.16 + (i / 9) * 1.1;
    out.push(
      part(
        box(0.0062, 0.0006, 0.0018),
        [170, 128, 82],
        [0, yr + (1 - Math.cos(a)) * 0.021 + 0.0004, r * 0.86 - Math.sin(a) * r * 1.66],
      ),
    );
  }
  out.push(
    ...ring(36, (a) =>
      Math.abs(Math.sin(a)) < 0.17
        ? []
        : [part(box(0.0048, 0.0034, 0.0016), PALE, [0, yr, r * 0.99])],
    ),
  );
  // Portals at both ends of the meridian.
  for (const q of [0, Math.PI])
    out.push(
      ...put(
        [
          part(portal(0.029, 0.0605, 0.0165, 0.0175, 0.047), PALE, [0, 0, r - 0.0065]),
          part(portal(0.0268, 0.0585, 0.0008, 0.0192, 0.049), COBALT, [0, 0, r + 0.01]),
          part(box(0.0296, 0.0024, 0.0172), TURQ, [0, 0.0605, r + 0.0018]),
          part(box(0.0185, 0.048, 0.001), TURQ, [0, 0, r + 0.0002]),
          part(box(0.0176, 0.0016, 0.0006), CREAM, [0, 0.0235, r + 0.001]),
          part(arch(0.0112, 0.0225), C.shade, [0, 0, r + 0.0004]),
          ...stairs(0.021, r + 0.0165, 0.0022, 0.006, 2, C.pale, 0, -0.0022),
        ],
        0,
        y0,
        0,
        q,
      ),
    );
  // Lesser instruments on the roof: an armillary sphere, a quadrant, a mast.
  out.push(
    part(cyl(0.0008, 0.0022, 0.005, 6), C.copper, [-0.032, yr, 0.012]),
    ...[0, HALF].map((a) =>
      part(new THREE.TorusGeometry(0.0066, 0.0007, 5, 18), GOLD, [-0.032, yr + 0.0112, 0.012], a),
    ),
    part(
      new THREE.TorusGeometry(0.0066, 0.0007, 5, 18),
      GOLD,
      [-0.032, yr + 0.0112, 0.012],
      0,
      [1, 1, 1],
      HALF + 0.4,
    ),
    part(
      new THREE.TorusGeometry(0.0095, 0.0009, 5, 12, HALF),
      GOLD,
      [0.026, yr + 0.003, 0.01],
      0.4,
    ),
    part(box(0.0012, 0.0135, 0.0012), C.copper, [0.026, yr, 0.01]),
    part(box(0.0105, 0.0011, 0.0011), C.copper, [0.0308, yr + 0.0024, 0.008], 0.4),
  );
  out.push(part(box(0.014, 0.0016, 0.05), C.court, [0, 0.0135, 0.094], 0, [1, 1, 1], 0.3));
  for (let i = 0; i < 14; i++) {
    const a = 0.5 + (i / 13) * (TAU - 1);
    out.push(
      ...treeOf(
        Math.sin(a) * 0.094,
        Math.cos(a) * 0.094,
        0.026 + (i % 3) * 0.003,
        i % 3 ? 'cypress' : 'round',
        0.009,
      ),
    );
  }
  return out;
}

/** Türkistan: Timur's shrine for Ahmed Yasawi: raw portal between towers, tiled flanks, two domes. */
function yasawi(): Parts {
  const out: Parts = [
    part(box(0.2, 0.002, 0.23), STEPPE, [0, 0, 0.008]),
    part(box(0.128, 0.0034, 0.17), C.court, [0, 0, -0.002]),
  ];
  const y = 0.0034;
  const [w, d, h] = [0.094, 0.128, 0.046];
  const b: Parts = [
    part(box(w, h, d), BUFF, [0, 0, 0]),
    part(box(w + 0.0012, 0.0034, d + 0.0012), C.pale, [0, 0, 0]),
    part(box(w + 0.0012, 0.0052, d + 0.0012), COBALT, [0, h - 0.0062, 0]),
    part(box(w + 0.0018, 0.0012, d + 0.0018), CREAM, [0, h - 0.0068, 0]),
    part(box(w + 0.002, 0.0014, d + 0.002), TURQ, [0, h - 0.0006, 0]),
    part(box(w - 0.002, 0.0006, d - 0.002), C.sand, [0, h + 0.0004, 0]),
  ];
  // Glazed-brick nets on the flanks and back, with blind arches between.
  const wall = (len: number, off: number, n: number, rot: number): void => {
    const p: Parts = [];
    const step = len / n;
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5) * step - len / 2;
      if (i % 2)
        p.push(
          part(arch(step * 0.72, 0.032, 0.0012), TURQ, [x, 0.0044, off]),
          part(arch(step * 0.54, 0.028, 0.0015), COBALT, [x, 0.0044, off]),
          part(arch(step * 0.24, 0.0105, 0.0019), C.shade, [x, 0.0044, off]),
        );
      else
        for (let j = 0; j < 4; j++)
          for (const s of [-1, 1])
            p.push(
              part(
                box(step * 0.98, 0.0015, 0.001),
                j % 2 ? COBALT : TURQ,
                [x + s * 0.0002, 0.0078 + j * 0.0088, off + 0.0003 + s * 0.0001],
                0,
                [1, 1, 1],
                0,
                s * 0.62,
              ),
            );
    }
    b.push(...put(p, 0, 0, 0, rot));
  };
  wall(d * 0.95, w / 2, 9, HALF);
  wall(d * 0.95, w / 2, 9, -HALF);
  wall(w * 0.95, d / 2, 7, Math.PI);
  // The great central dome, and the ribbed one over the tomb on its tall drum.
  b.push(
    part(cyl(0.0305, 0.032, 0.0052, 8), BUFF, [0, h, 0.004], Math.PI / 8),
    part(cyl(0.0265, 0.0265, 0.0115, 26), BUFF, [0, h + 0.005, 0.004]),
    part(cyl(0.0269, 0.0269, 0.0058, 26), COBALT, [0, h + 0.0095, 0.004]),
    part(timurid(), TURQ, [0, h + 0.0165, 0.004], 0, [0.0272, 0.0265, 0.0272]),
    part(cyl(0.0004, 0.0005, 0.008, 5), GOLD, [0, h + 0.0532, 0.004]),
    part(cyl(0.0148, 0.0148, 0.0185, 24), BUFF, [0, h, -0.0455]),
    part(cyl(0.0152, 0.0152, 0.0095, 24), COBALT, [0, h + 0.0062, -0.0455]),
    part(cyl(0.0154, 0.0154, 0.0011, 24), CREAM, [0, h + 0.0056, -0.0455]),
    part(cyl(0.0172, 0.0152, 0.0026, 24), AQUA, [0, h + 0.0168, -0.0455]),
    part(timurid(22), TURQ, [0, h + 0.0192, -0.0455], 0, [0.0182, 0.0205, 0.0182]),
    part(cyl(0.0004, 0.0005, 0.007, 5), GOLD, [0, h + 0.0478, -0.0455]),
  );
  // The portal, left in bare brick, timbers still in its wall.
  const zf = d / 2;
  const top = 0.0735;
  b.push(
    part(portal(w * 0.86, top, 0.021, 0.041, 0.0625), BUFF, [0, 0, zf - 0.0045]),
    part(box(0.0432, 0.0645, 0.001), DEEP, [0, 0, zf + 0.0002]),
    part(portal(0.0255, 0.0335, 0.0012, 0.0128, 0.0245), COBALT, [0, 0, zf + 0.0008]),
    part(box(0.0255, 0.0024, 0.0016), TURQ, [0, 0.0335, zf + 0.0014]),
    part(arch(0.013, 0.025), C.shade, [0, 0, zf + 0.0011]),
    // Unfinished courses along the top.
    ...[-0.032, -0.019, -0.004, 0.012, 0.027].map((x, i) =>
      part(box(0.011 - (i % 2) * 0.003, 0.0026 + (i % 3) * 0.0014, 0.018), DEEP, [
        x,
        top,
        zf + 0.006,
      ]),
    ),
  );
  for (const s of [-1, 1]) {
    b.push(
      part(cyl(0.0098, 0.0122, 0.062, 16), BUFF, [s * (w / 2 - 0.0012), 0, zf + 0.0062]),
      part(cyl(0.0106, 0.01, 0.0028, 16), PALE, [s * (w / 2 - 0.0012), 0.062, zf + 0.0062]),
      part(cyl(0.0074, 0.0078, 0.0105, 14), DEEP, [s * (w / 2 - 0.0012), 0.0648, zf + 0.0062]),
      ...[0.016, 0.031, 0.046].map((yy) =>
        part(cyl(0.0119 - yy * 0.036, 0.0121 - yy * 0.036, 0.0012, 16), PALE, [
          s * (w / 2 - 0.0012),
          yy,
          zf + 0.0062,
        ]),
      ),
    );
    for (let i = 0; i < 6; i++)
      b.push(
        part(box(0.0015, 0.0015, 0.007), C.wood, [
          s * (0.0245 + (i % 2) * 0.006),
          0.018 + i * 0.0082,
          zf + 0.0185,
        ]),
      );
  }
  out.push(...put(b, 0, y, -0.008));
  // Snow-white yurts of pilgrims, a wall of mud brick, thin trees.
  const yurt = (x: number, z: number, r: number): void => {
    out.push(
      part(cyl(r, r, r * 0.8, 14), C.cream, [x, 0.002, z]),
      part(cyl(r * 1.02, r * 1.02, r * 0.16, 14), C.lacquer, [x, 0.002 + r * 0.62, z]),
      part(cone(r * 1.1, r * 0.62, 14), C.lime, [x, 0.002 + r * 0.8, z]),
      part(box(r * 0.5, r * 0.6, 0.001), C.wood, [x, 0.002, z + r]),
    );
  };
  yurt(-0.078, 0.088, 0.0105);
  yurt(-0.052, 0.104, 0.009);
  yurt(0.076, 0.092, 0.011);
  yurt(0.082, 0.056, 0.009);
  out.push(part(box(0.0145, 0.0026, 0.042), C.court, [0, 0, 0.1]));
  for (const [x, z, k] of [
    [-0.084, -0.066, 0.034],
    [-0.086, -0.03, 0.03],
    [0.086, -0.07, 0.032],
    [0.084, -0.036, 0.034],
    [-0.084, 0.012, 0.03],
    [0.034, 0.108, 0.026],
  ] as const)
    out.push(...poplar(x, z, k, POPLAR, 0.002));
  return out;
}

export const CENTRAL_ASIA_MODELS: Readonly<Record<string, MonumentModel>> = {
  bamiyan_buddhas: {
    base: { round: [150, 160, 92], k: 0.8 },
    at: 'outside',
    r: 0.165,
    works: { w: 0.092, d: 0.011, h: 0.072, ground: 0.0046, x: 0.004, z: -0.004 },
    build: bamiyan,
    replaces: [0],
  },
  herat_musalla: {
    at: 'outside',
    r: 0.14,
    works: { w: 0.082, d: 0.064, h: 0.124, ground: 0.0033, x: 0.042, z: -0.008 },
    build: heratMusalla,
  },
  jokhang: {
    at: 'centre',
    r: 0.105,
    works: { w: 0.054, d: 0.07, h: 0.066, ground: 0.0031, z: -0.004 },
    build: jokhang,
    replaces: [0],
  },
  kalyan_minaret: {
    at: 'centre',
    r: 0.1,
    works: { w: 0.0165, d: 0.0165, h: 0.154, ground: 0.0024, x: 0.058, z: 0.036 },
    build: kalyan,
    replaces: [0],
  },
  minaret_of_jam: {
    base: { round: STEPPE },
    at: 'outside',
    r: 0.15,
    works: { w: 0.019, d: 0.019, h: 0.15, ground: 0.0024, z: 0.02 },
    build: minaretOfJam,
  },
  mogao_caves: {
    base: { round: [204, 178, 124], k: 0.78 },
    at: 'outside',
    r: 0.17,
    works: { w: 0.032, d: 0.0165, h: 0.077, ground: 0.0052, z: 0.006 },
    build: mogao,
    replaces: [0],
  },
  ulugh_beg_observatory: {
    base: { round: [140, 142, 88] },
    at: 'outside',
    r: 0.12,
    works: { w: 0.068, d: 0.068, h: 0.082, ground: 0.0218 },
    build: ulughBeg,
  },
  yasawi_mausoleum: {
    at: 'outside',
    r: 0.115,
    works: { w: 0.06, d: 0.078, h: 0.098, ground: 0.0035, z: -0.004 },
    build: yasawi,
  },
};
