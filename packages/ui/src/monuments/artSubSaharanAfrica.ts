/** Monument pictures (Phase 19, W11): sub saharan africa. */
import { horse, ox, ship } from '../illustrations/kit.ts';
import type { MonumentArt } from './card.ts';
import {
  B,
  INK,
  L,
  R,
  arcade,
  archPath,
  block,
  clouds,
  columns,
  courses,
  cupola,
  darken,
  drum,
  f,
  folk,
  glow,
  ground,
  grove,
  lighten,
  merlons,
  mist,
  peaks,
  poly,
  ridge,
  rnd,
  shadow,
  sky,
  stars,
  steps,
  strokes,
  sunDisc,
  thicket,
  waters,
  way,
  type Art,
  type Pt,
} from './kit.ts';

const TAU = Math.PI * 2;

/** A point on a flattened circle; angle 0 is nearest the viewer, growing to the right. */
const onRing = (cx: number, cy: number, rx: number, ry: number, t: number): Pt => [
  cx + Math.sin(t) * rx,
  cy + Math.cos(t) * ry,
];

/** The band between two flattened circles from angle t0 to t1. */
function band(
  a: Art,
  p: readonly [number, number, number, number],
  q: readonly [number, number, number, number],
  t0: number,
  t1: number,
  col: string,
  line: number | false = 0.5,
): string {
  const n = Math.max(6, Math.round(Math.abs(t1 - t0) * 9));
  const at = (e: typeof p, i: number) => onRing(e[0], e[1], e[2], e[3], t0 + ((t1 - t0) * i) / n);
  const pts: Pt[] = [];
  for (let i = 0; i <= n; i++) pts.push(at(p, i));
  for (let i = n; i >= 0; i--) pts.push(at(q, i));
  return poly(a, pts, col, { line });
}

/** Wooden beam ends standing out of an earthen wall, each with its shadow below. */
function toron(a: Art, pts: readonly Pt[], len = 4): string {
  const at = (k: number) =>
    pts.map(([x, y]) => `M${f(x)} ${f(y)}l${f(-0.2 * k)} ${f(0.45 * k)}`).join('');
  return (
    a.p.line(
      pts.map(([x, y]) => `M${f(x + 0.6)} ${f(y + 1.2)}l1 ${f(len)}`).join(''),
      '#2e1a10',
      1.3,
      0.35,
    ) +
    a.p.line(at(len * 0.5), '#3f2816', 2.3) +
    a.p.line(at(len * 0.5), '#8f673c', 1.2)
  );
}

/** Loaded camels in file, walking to the right. */
function camels(
  a: Art,
  list: readonly (readonly [x: number, y: number, s: number, load: string])[],
): string {
  let out = '';
  for (const [x, y, s, load] of list) {
    const k = (n: number) => f(n * s);
    out +=
      `<ellipse cx="${f(x + 12 * s)}" cy="${f(y + 0.6)}" rx="${k(14)}" ry="${k(1.6)}" fill="#1c1206" opacity="0.3"/>` +
      a.p.shape(
        `M${f(x)} ${f(y)}l${k(1)} ${k(-9)}q${k(-2)} ${k(-5)} ${k(3)} ${k(-6)}q${k(4)} ${k(-7)} ${k(8)} ${k(-1)}q${k(5)} ${k(-1)} ${k(8)} ${k(1)}l${k(4)} ${k(-6)}q0 ${k(-4)} ${k(3)} ${k(-4)}l${k(4)} ${k(1.4)}l${k(-1)} ${k(2.2)}h${k(-3)}l${k(-3)} ${k(8)}q${k(-1)} ${k(4)} ${k(-4)} ${k(4)}l${k(1)} ${k(9.4)}h${k(-1.6)}l${k(-2)} ${k(-9)}h${k(-9)}l${k(-1.4)} ${k(9)}h${k(-1.6)}v${k(-9)}l${k(-2.4)} ${k(9)}z`,
        '#a87a48',
        { line: 0.45 },
      ) +
      a.p.shape(`M${f(x + 4 * s)} ${f(y - 14.5 * s)}h${k(8)}l${k(1)} ${k(6)}h${k(-10)}z`, load, {
        line: 0.4,
      });
  }
  return out;
}

/** A tapering pilaster of earth that ends in a rounded cone above the wall. */
function spike(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  tip: number,
  col: string,
): string {
  const t = w * 0.36;
  return a.p.shape(
    `M${f(x - w / 2)} ${f(y)}L${f(x - t)} ${f(y - h)}Q${f(x - t * 0.9)} ${f(y - h - tip * 0.7)} ${f(x)} ${f(y - h - tip)}Q${f(x + t * 0.9)} ${f(y - h - tip * 0.7)} ${f(x + t)} ${f(y - h)}L${f(x + w / 2)} ${f(y)}Z`,
    col,
    { line: 0.45 },
  );
}

/** A wall front that leans inwards as it rises. */
const lean = (a: Art, x: number, y: number, w: number, h: number, k: number, col: string): string =>
  poly(
    a,
    [
      [x - w / 2, y],
      [x + w / 2, y],
      [x + (w / 2) * k, y - h],
      [x - (w / 2) * k, y - h],
    ],
    col,
  );

/** Benin: the ring of moat and rampart in the forest, the courts of the city within. */
const beninIya: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const red = '#b0593a';
    const cx = 210;
    let back = sky(a, ['#5f8f9c', '#a9cbc0', '#f2e8c0'], 60) + clouds(a, 28, 4, '#fbf6e2', 0.7, 14);
    back +=
      ridge(a, 58, '#7fa58c', 8, 6) +
      thicket(a, L, R, 62, 10, '#4d7a52') +
      mist(a, 58, 20, '#fdf8e2', 0.7);
    back += ground(a, 62, '#6f9444') + thicket(a, L, R, 70, 11, '#3f6b3a');
    // The moat, with green water lying in it, and the bank of its outer edge.
    back += `<ellipse cx="${cx}" cy="142" rx="199" ry="86" fill="#8fae55"/><ellipse cx="${cx}" cy="142" rx="194" ry="81" fill="${darken(red, 0.46)}" stroke="${INK}" stroke-width="0.7"/>`;
    back += `<ellipse cx="${cx}" cy="146" rx="189" ry="75.500" fill="#4f8a86"/>`;
    // The ground of the city and its avenue.
    back += `<ellipse cx="${cx}" cy="116" rx="160" ry="54" fill="#c98a5c"/>`;
    back += poly(
      a,
      [
        [203, 172],
        [217, 172],
        [213.5, 92],
        [206.5, 92],
      ],
      '#e0b07f',
      { line: false },
    );
    // Houses round a court: ribbed red walls and deep thatch, open to the sky in the middle.
    const court = (x: number, y: number, w: number): string => {
      const [d, h] = [w * 0.42, w * 0.2];
      const [k, up] = [0.88, w * 0.17];
      const e: Pt[] = [
        [x - w * 0.56, y - h * 0.8],
        [x + w * 0.56, y - h * 0.8],
        [x + w * 0.56 * k, y - h - d],
        [x - w * 0.56 * k, y - h - d],
      ];
      const o: Pt[] = [
        [x - w * 0.2, y - h - d * 0.42 - up],
        [x + w * 0.2, y - h - d * 0.42 - up],
        [x + w * 0.18, y - h - d * 0.74 - up],
        [x - w * 0.18, y - h - d * 0.74 - up],
      ];
      let s =
        shadow(a, x, y, w, 6, 0.2) +
        block(a, x, y, w, h, 0, red) +
        courses(a, x - w / 2, x + w / 2, y, h, 4, red, 0.6);
      s += `<path d="${archPath(x, y, w * 0.12, h * 0.82, 'flat')}" fill="#2a120b"/>`;
      const th = '#b9924f';
      s +=
        poly(a, [e[2]!, e[3]!, o[3]!, o[2]!], darken(th, 0.2)) +
        poly(a, [e[3]!, e[0]!, o[0]!, o[3]!], lighten(th, 0.1)) +
        poly(a, [e[1]!, e[2]!, o[2]!, o[1]!], darken(th, 0.3));
      s += poly(a, o, '#4a2a1a') + poly(a, [e[0]!, e[1]!, o[1]!, o[0]!], th);
      return (
        s +
        strokes(
          a,
          Array.from({ length: 9 }, (_, i) => {
            const t = (i + 0.5) / 9;
            return [
              x - w * 0.54 + w * 1.08 * t,
              y - h * 0.84,
              x - w * 0.2 + w * 0.4 * t,
              o[0]![1] + 0.6,
            ] as const;
          }),
          darken(th, 0.4),
          0.4,
          0.6,
        )
      );
    };
    for (const [x, y, w] of [
      [150, 92, 24],
      [268, 92, 24],
      [116, 104, 26],
      [304, 104, 26],
      [180, 98, 22],
      [240, 98, 22],
      [88, 122, 28],
      [332, 122, 28],
      [132, 124, 30],
      [288, 124, 30],
      [112, 146, 32],
      [308, 146, 32],
      [156, 154, 34],
      [264, 154, 34],
    ] as const)
      back += court(x, y, w);
    // The palace: long courts under steep roofs, a tall turret over its gate.
    back += court(188, 130, 36) + court(232, 130, 36) + court(210, 116, 50);
    back +=
      block(a, 210, 117, 13, 19, 0, red) +
      courses(a, 203.5, 216.5, 117, 19, 6, red, 0.6) +
      `<path d="${archPath(210, 117, 5, 11, 'flat')}" fill="#2a120b"/>`;
    back +=
      poly(
        a,
        [
          [199, 100],
          [210, 102],
          [221, 100],
          [211.5, 72],
          [208.5, 72],
        ],
        '#a67f40',
      ) +
      strokes(
        a,
        [-4, -2, 0, 2, 4].map((i) => [210 + i * 2, 101, 210 + i * 0.3, 74] as const),
        '#5a4020',
        0.4,
        0.7,
      );
    back += grove(a, [
      [70, 134, 26, 'palm'],
      [348, 138, 28, 'palm'],
      [174, 92, 18, 'round'],
      [246, 90, 18, 'round'],
      [140, 108, 20, 'palm'],
      [276, 110, 20, 'palm'],
    ]);
    // The rampart: far side seen from within, near side from without.
    const [foot, crest, walk, toe] = [
      [cx, 139, 180, 70],
      [cx, 111, 170, 58],
      [cx, 111, 163, 54.5],
      [cx, 122, 155, 50],
    ] as const;
    const marks: [number, number, number, number][] = [];
    for (let i = 0; i < 46; i++) {
      const t = 1.4 + (i / 45) * (TAU - 2.8);
      const [p, q] = [onRing(...walk, t), onRing(...toe, t)];
      marks.push([p[0], p[1] + 1, q[0], q[1]]);
    }
    let m =
      band(a, walk, toe, 1, TAU - 1, lighten(red, 0.04)) +
      strokes(a, marks, darken(red, 0.4), 0.5, 0.45);
    m += band(a, crest, walk, 0, TAU, '#dba673') + band(a, crest, foot, -1.57, 1.57, red);
    const face: [number, number, number, number][] = [];
    for (let i = 0; i < 74; i++) {
      const t = -1.56 + (i / 73) * 3.12 + rnd(a, -0.012, 0.012);
      const [p, q] = [onRing(...crest, t), onRing(...foot, t)];
      const [u, v] = [rnd(a, 0.02, 0.3), rnd(a, 0.6, 1)];
      face.push([
        p[0] + (q[0] - p[0]) * u,
        p[1] + (q[1] - p[1]) * u,
        p[0] + (q[0] - p[0]) * v,
        p[1] + (q[1] - p[1]) * v,
      ]);
    }
    m += strokes(a, face, darken(red, 0.45), 0.7, 0.5);
    // Grass along the foot.
    let tufts = '';
    for (let i = 0; i < 60; i++) {
      const [x, y] = onRing(cx, 138, 180, 70, -1.5 + (i / 59) * 3);
      tufts += `M${f(x)} ${f(y)}l-1.4 -4m1.4 4l0.4 -5m-0.4 5l2 -3.6`;
    }
    m += a.p.line(tufts, '#6f9444', 0.9);
    // The gate: a causeway over the moat and a deep-thatched house in the gap.
    m +=
      poly(
        a,
        [
          [196, 236],
          [224, 236],
          [220, 170],
          [200, 170],
        ],
        '#d09a6a',
      ) +
      strokes(
        a,
        [
          [196, 236, 200, 172],
          [224, 236, 220, 172],
        ],
        darken(red, 0.4),
        0.9,
        0.9,
      );
    m +=
      block(a, 193, 206, 15, 42, 0, lighten(red, 0.08)) +
      block(a, 227, 206, 15, 42, 0, lighten(red, 0.02)) +
      courses(a, 185.5, 200.5, 206, 42, 11, red, 0.6) +
      courses(a, 219.5, 234.5, 206, 42, 11, red, 0.6);
    m +=
      `<rect x="200.500" y="166" width="19" height="40" fill="#3a1a10"/>` +
      poly(
        a,
        [
          [202, 205],
          [218, 205],
          [216, 172],
          [204, 172],
        ],
        '#d9a878',
        { line: false },
      );
    m += a.p.line('M202.500 206V166M217.500 206V166M200 172H220', '#6a4526', 2);
    m +=
      poly(
        a,
        [
          [176, 168],
          [244, 168],
          [229, 141],
          [191, 141],
        ],
        '#b08a48',
      ) +
      strokes(
        a,
        Array.from({ length: 15 }, (_, i) => [178 + i * 4.6, 167.4, 192 + i * 2.6, 142] as const),
        '#5a4020',
        0.5,
        0.7,
      ) +
      a.p.line('M190 141H230', '#e0c07c', 2);
    const front =
      folk(a, [
        [206, 222, 20, 0, { pose: 'staff' }],
        [217, 230, 22, 3, { pose: 'carry', flip: true }],
        [204, 236, 22, 1, { pose: 'carry' }],
        [186, 162, 14, 2, { pose: 'spear' }],
        [92, 157, 13, 3, { pose: 'spear' }],
        [328, 158, 13, 1, { pose: 'spear', flip: true }],
      ]) +
      thicket(a, L, 74, 240, 15, '#3a6a38') +
      thicket(a, 350, R, 240, 16, '#3a6a38') +
      grove(a, [
        [28, 226, 66, 'palm'],
        [394, 226, 72, 'palm'],
        [52, 236, 48, 'palm'],
        [372, 238, 50, 'palm'],
      ]);
    return {
      back,
      main: m,
      front,
      ramp: true,
      box: [30, 112, 390, 209],
      tear: [150, 104, 392, 212],
    };
  },
};

/** Djenné: the earthen mosque on its platform, two broad towers, on market day. */
const djenneMosque: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const mud = '#c8935c';
    let back =
      sky(a, ['#3f78b4', '#8fbcd6', '#f6e2b4'], 160) + clouds(a, 40, 4, '#fdf4e0', 0.7, 30);
    // Flat-roofed houses of the town on either hand.
    for (const [x, y, w, h] of [
      [34, 174, 52, 36],
      [76, 170, 40, 26],
      [386, 174, 54, 40],
      [346, 170, 42, 28],
    ] as const) {
      back +=
        block(a, x, y, w, h, 0, '#b98452') +
        strokes(a, [[x - w / 2, y - h + 5, x + w / 2, y - h + 5]], '#7a5232', 0.5, 0.6);
      for (let i = 0; i < 4; i++)
        back += spike(a, x - w / 2 + 4 + (i * (w - 8)) / 3, y - h + 5, 5, 4, 7, '#bd8856');
      back += `<path d="${archPath(x, y, 7, 13, 'flat')}${archPath(x - 13, y - 16, 4, 5, 'flat')}${archPath(x + 13, y - 16, 4, 5, 'flat')}" fill="#3a2214"/>`;
    }
    back += ground(a, 172, '#d6aa70', 'sand');
    let m = shadow(a, 226, 197, 270, 44, 0.24);
    // The raised platform with its broad stair.
    m +=
      block(a, 210, 197, 288, 17, 0, darken(mud, 0.08)) +
      block(a, 210, 181, 276, 4, 0, lighten(mud, 0.2));
    m += strokes(
      a,
      [
        [68, 190, 352, 190],
        [70, 185, 350, 185],
      ],
      darken(mud, 0.35),
      0.5,
      0.5,
    );
    // Prayer hall: a high wall ribbed with pilasters that end in cones.
    m += lean(a, 210, 178, 236, 70, 0.985, mud);
    const beams: Pt[] = [];
    for (let i = 0; i < 13; i++) {
      const x = 116 + i * 15.7;
      if (Math.abs(x - 210) > 12) m += spike(a, x, 178, 8, 70, 15, i % 2 ? '#cf9c66' : '#c58f58');
      for (const y of [124, 146]) beams.push([x + 7.8, y]);
    }
    for (let i = 0; i < 12; i++)
      m += `<path d="${archPath(123.8 + i * 15.7, 172, 4.6, 12, 'point')}${archPath(123.8 + i * 15.7, 139, 3.4, 6, 'flat')}" fill="#4a2a18"/>`;
    m += toron(
      a,
      beams.filter(([x]) => Math.abs(x - 210) > 16),
    );
    // The door between two heavier ribs.
    m +=
      lean(a, 210, 178, 34, 82, 0.9, lighten(mud, 0.08)) +
      spike(a, 194, 178, 9, 80, 16, '#d6a46e') +
      spike(a, 226, 178, 9, 80, 16, '#d6a46e') +
      spike(a, 210, 98, 8, 2, 13, '#d6a46e');
    m +=
      `<path d="${archPath(210, 178, 15, 34, 'point')}" fill="#6a4226"/><path d="${archPath(210, 178, 10, 28, 'point')}" fill="#2a160c"/>` +
      toron(a, [
        [203, 134],
        [210, 134],
        [217, 134],
        [203, 118],
        [210, 118],
        [217, 118],
      ]);
    // Two massive towers at the corners.
    for (const [x, col] of [
      [97, lighten(mud, 0.08)],
      [323, darken(mud, 0.02)],
    ] as const) {
      m += lean(a, x, 179, 48, 86, 0.8, col);
      for (const dx of [-20, -7, 7, 20])
        m += spike(a, x + dx * 0.98, 179, 8.4, 88, 9, lighten(col, 0.08));
      m += lean(a, x, 92, 30, 24, 0.78, lighten(col, 0.06));
      for (const dx of [-12, 0, 12]) m += spike(a, x + dx * 0.95, 92, 7, 25, 8, lighten(col, 0.12));
      m +=
        spike(a, x, 68, 11, 5, 15, lighten(col, 0.16)) +
        `<ellipse cx="${x}" cy="48" rx="2.6" ry="3.2" fill="#fbf3e0" stroke="${INK}" stroke-width="0.4"/>`;
      m +=
        toron(
          a,
          [104, 120, 136, 152].flatMap((y) => [-13, 0, 13].map((dx): Pt => [x + dx, y])),
          5,
        ) +
        toron(a, [
          [x - 6, 82],
          [x + 6, 82],
        ]);
      m += `<path d="${archPath(x, 178, 7, 15, 'point')}" fill="#3a2012"/>`;
    }
    m += steps(a, 210, 198, 60, 20, 7, lighten(mud, 0.16), 0.8);
    // The market: awnings, pots, sacks.
    const awning = (x: number, y: number, w: number, col: string): string =>
      a.p.line(
        `M${x - w / 2} ${y}v-15M${x + w / 2} ${y}v-15M${x - w / 2 + 5} ${y - 4}v-15M${x + w / 2 + 5} ${y - 4}v-15`,
        '#6a4526',
        1.1,
      ) +
      poly(
        a,
        [
          [x - w / 2 - 3, y - 14],
          [x + w / 2 - 1, y - 14],
          [x + w / 2 + 7, y - 21],
          [x - w / 2 + 4, y - 21],
        ],
        col,
      ) +
      a.p.shape(`M${x - w / 2} ${y}h${w}v-4h${-w}z`, '#d9b27a', { line: 0.4 });
    const pot = (x: number, y: number, s: number, col: string) =>
      a.p.shape(
        `M${x - s * 0.4} ${y - s}h${s * 0.8}q${s * 0.7} ${s * 0.7} 0 ${s}h${-s * 0.8}q${-s * 0.7} ${-s * 0.3} 0 ${-s}z`,
        col,
        { line: 0.4 },
      );
    const front =
      folk(a, [
        [54, 214, 23, 0],
        [92, 216, 24, 3, { flip: true }],
        [150, 212, 22, 1, { pose: 'carry' }],
        [200, 212, 21, 2, { pose: 'staff' }],
        [232, 216, 23, 4, { pose: 'carry', flip: true }],
        [270, 214, 22, 1],
        [330, 214, 23, 0, { flip: true }],
        [366, 216, 24, 3],
      ]) +
      awning(72, 226, 46, '#2a4f7a') +
      awning(300, 226, 50, '#a8352b') +
      awning(362, 232, 40, '#d9a441') +
      [
        pot(58, 222, 5, '#a5532f'),
        pot(68, 222, 6, '#8a4326'),
        pot(80, 222, 5, '#b86a3a'),
        pot(292, 222, 5, '#e9dcc0'),
        pot(304, 222, 5, '#c9762e'),
        pot(314, 222, 5, '#6f8a45'),
        pot(122, 230, 9, '#a5532f'),
        pot(136, 232, 8, '#8a4326'),
        pot(252, 232, 8, '#b86a3a'),
      ].join('') +
      folk(a, [
        [170, 234, 27, 3, { pose: 'carry' }],
        [212, 236, 28, 0, { flip: true, pose: 'offer' }],
        [24, 234, 26, 1],
        [396, 236, 27, 2, { flip: true, pose: 'staff' }],
      ]);
    return { back, main: m, front, box: [66, 46, 354, 198] };
  },
};

/** Timbuktu: the Djinguereber mosque at nightfall, its tapering minaret over low earthen halls. */
const djinguereber: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const mud = '#b99a7c';
    let back =
      sky(a, ['#1f2a5c', '#5f4f8a', '#d9788a', '#f8c47e'], 158) +
      stars(a, 40, 66) +
      sunDisc(a, 72, 152, 11, '#ffc27a') +
      clouds(a, 104, 4, '#e89a94', 0.5, 22);
    back +=
      ridge(a, 160, '#b98a72', 12, 4) +
      ridge(a, 166, '#c99a70', 7, 3) +
      ground(a, 166, '#d6a874', 'sand');
    for (const [x, w, h] of [
      [24, 30, 16],
      [54, 26, 12],
      [392, 36, 18],
      [366, 22, 12],
    ] as const)
      back +=
        block(a, x, 172, w, h, 0, '#a07c60') +
        `<path d="${archPath(x, 172, 5, 8, 'flat')}" fill="#2a1a14"/>`;
    let m = shadow(a, 228, 201, 280, 40, 0.28);
    const lit = lighten(mud, 0.12);
    // The great tower rises from the hall behind the front wall.
    const tower = (
      x: number,
      y: number,
      w: number,
      h: number,
      k: number,
      rows: number,
      n: number,
    ): string => {
      let t = a.p.shape(
        `M${f(x - w / 2)} ${f(y)}Q${f(x - (w / 2) * (0.5 + k * 0.55))} ${f(y - h * 0.5)} ${f(x - (w / 2) * k)} ${f(y - h * 0.93)}Q${f(x)} ${f(y - h * 1.03)} ${f(x + (w / 2) * k)} ${f(y - h * 0.93)}Q${f(x + (w / 2) * (0.5 + k * 0.55))} ${f(y - h * 0.5)} ${f(x + w / 2)} ${f(y)}Z`,
        lit,
      );
      t += `<path d="M${f(x + w * 0.12)} ${f(y)}Q${f(x + w * 0.1)} ${f(y - h * 0.5)} ${f(x + w * 0.05)} ${f(y - h * 0.96)}L${f(x + (w / 2) * k)} ${f(y - h * 0.93)}Q${f(x + (w / 2) * (0.5 + k * 0.55))} ${f(y - h * 0.5)} ${f(x + w / 2)} ${f(y)}Z" fill="#3a2436" opacity="0.34"/>`;
      const b: Pt[] = [];
      for (let i = 0; i < rows; i++) {
        const u = (i + 0.8) / (rows + 0.6);
        const half = (w / 2) * (1 - u * (1 - k) * 1.12) * 0.8;
        for (let j = 0; j < n; j++)
          b.push([x - half + (2 * half * (j + 0.5)) / n, y - h * u * 0.92]);
      }
      return t + toron(a, b, 6);
    };
    m +=
      tower(148, 164, 66, 116, 0.42, 7, 5) +
      spike(a, 148, 57, 17, 5, 13, lit) +
      `<path d="${archPath(148, 74, 6, 9, 'point')}" fill="#2a1822"/>` +
      a.p.line('M148 39v-7', '#6a4526', 1);
    m += tower(300, 160, 26, 52, 0.34, 4, 3);
    // Roofs of the many-pillared halls, stepping back, with their low parapets.
    m +=
      block(a, 218, 172, 236, 26, 0, darken(mud, 0.12)) +
      `<rect x="100" y="146" width="236" height="5" fill="${lighten(mud, 0.22)}" stroke="${INK}" stroke-width="0.45"/>`;
    for (let i = 0; i < 9; i++) m += spike(a, 112 + i * 27, 151, 6, 5, 7, lit);
    // The front wall with its buttresses, small doors and beam ends.
    m +=
      lean(a, 214, 201, 292, 34, 0.985, mud) +
      strokes(a, [[72, 171.5, 356, 171.5]], darken(mud, 0.4), 0.7, 0.6);
    for (let i = 0; i < 16; i++)
      m += spike(
        a,
        74 + i * 18.7,
        201,
        8,
        34,
        i % 5 === 0 ? 13 : 7,
        i % 2 ? lit : lighten(mud, 0.05),
      );
    for (let i = 0; i < 15; i++)
      if (i % 2)
        m += `<path d="${archPath(83.3 + i * 18.7, 201, 8, 19, 'point')}" fill="#33201c"/>`;
    m += toron(
      a,
      Array.from({ length: 15 }, (_, i): Pt => [84 + i * 18.7, 177]),
    );
    // The older wing before the tower, with a broad doorway.
    m +=
      lean(a, 148, 206, 72, 46, 0.96, lit) +
      spike(a, 114, 206, 10, 48, 12, lighten(lit, 0.08)) +
      spike(a, 182, 206, 10, 48, 12, lighten(lit, 0.08)) +
      spike(a, 148, 160, 8, 2, 11, lighten(lit, 0.08));
    m +=
      `<path d="${archPath(148, 206, 21, 34, 'point')}" fill="#8a6a52"/><path d="${archPath(148, 206, 14, 28, 'point')}" fill="#24141a"/>` +
      toron(
        a,
        [128, 137, 159, 168].map((x): Pt => [x, 172]),
      );
    const door = (x: number, y: number, r: number) => glow(a, x, y, r, '#ffb760', 0.85);
    const life =
      door(148, 194, 24) +
      door(214, 192, 13) +
      door(289, 192, 13) +
      door(148, 70, 12) +
      folk(a, [
        [143, 208, 16, 1, { cloth: '#efe6d2', trim: '#efe6d2' }],
        [154, 209, 16, 0, { pose: 'book', flip: true }],
      ]);
    const front =
      grove(a, [
        [384, 204, 62, 'palm'],
        [400, 208, 46, 'palm'],
        [28, 206, 40, 'palm'],
      ]) +
      camels(a, [
        [202, 226, 0.95, '#efe2c6'],
        [240, 227, 0.95, '#a8352b'],
        [278, 226, 0.95, '#efe2c6'],
        [318, 228, 1, '#2a4f7a'],
      ]) +
      folk(a, [
        [354, 229, 20, 0, { pose: 'staff' }],
        [194, 227, 19, 3],
        [84, 222, 20, 1, { pose: 'book' }],
        [96, 224, 20, 2, { flip: true }],
        [68, 226, 21, 4],
      ]);
    return { back, main: m, front, life, box: [66, 34, 362, 202], tear: [66, 36, 206, 176] };
  },
};

/** Old Dongola: the kings' tall white hall on its rock above the Nile, at noon. */
const dongolaThroneHall: MonumentArt = {
  setting: 'nubia',
  draw: (a) => {
    const wall = '#ecdfc4';
    let back =
      sky(a, ['#2f72b0', '#7fb6d8', '#e6ecd8'], 150) + clouds(a, 34, 3, '#ffffff', 0.6, 16);
    back += ridge(a, 150, '#e0c08a', 10, 4) + ridge(a, 158, '#d3a868', 8, 3);
    // The cathedral of the city, far off on the shore.
    back +=
      block(a, 56, 158, 52, 13, 0, '#e4d3b0') +
      block(a, 56, 146, 24, 11, 0, '#ecdcbc') +
      `<path d="M46 135q10 -13 20 0z" fill="#d9c49c" stroke="${INK}" stroke-width="0.5"/>` +
      a.p.line('M56 128v-7M53.500 124h5', '#8a6a30', 1);
    for (const [x, w, h] of [
      [92, 18, 8],
      [18, 16, 9],
      [370, 24, 10],
      [396, 22, 13],
    ] as const)
      back += block(a, x, 159, w, h, 0, '#cfae7c');
    back +=
      thicket(a, L, 130, 163, 6, '#6f9444') +
      thicket(a, 336, R, 163, 7, '#6f9444') +
      waters(a, 163, B, '#2f78a0');
    // The rock.
    const rock = '#a8794e';
    back += poly(
      a,
      [
        [70, 224],
        [84, 204],
        [104, 196],
        [116, 176],
        [140, 171],
        [300, 170],
        [322, 178],
        [332, 194],
        [352, 204],
        [368, 226],
        [300, 236],
        [120, 235],
      ],
      rock,
    );
    back += poly(
      a,
      [
        [116, 176],
        [140, 171],
        [300, 170],
        [322, 178],
        [296, 188],
        [136, 188],
      ],
      lighten(rock, 0.3),
      { line: 0.4 },
    );
    for (const [i, q] of (
      [
        [
          [84, 204],
          [104, 196],
          [116, 176],
          [136, 188],
          [122, 234],
          [70, 224],
        ],
        [
          [168, 189],
          [214, 189],
          [206, 206],
          [218, 235],
          [160, 235],
        ],
        [
          [262, 189],
          [296, 188],
          [306, 206],
          [300, 236],
          [272, 235],
        ],
      ] as Pt[][]
    ).entries())
      back += poly(a, q, i ? darken(rock, 0.12 * i) : lighten(rock, 0.12), { line: 0.4 });
    back += strokes(
      a,
      [
        [136, 188, 122, 226],
        [168, 190, 160, 233],
        [214, 192, 220, 234],
        [262, 190, 272, 234],
        [296, 188, 318, 228],
        [104, 196, 98, 230],
        [332, 194, 346, 226],
        [150, 208, 158, 212],
        [240, 210, 252, 214],
      ],
      darken(rock, 0.45),
      0.9,
      0.6,
    );
    // The hall: a tall plain ground storey of stone, a brick storey of state above.
    let m =
      shadow(a, 232, 184, 140, 34, 0.26) +
      block(a, 200, 184, 132, 50, 44, darken(wall, 0.05)) +
      block(a, 200, 134, 130, 54, 43, wall);
    m +=
      courses(a, 134, 266, 184, 28, 4, wall, 0.5) +
      strokes(
        a,
        [
          [135, 134, 265, 134],
          [265, 134, 308, 119.4],
        ],
        darken(wall, 0.5),
        1.1,
        0.7,
      );
    // Small windows below; tall arched ones with grilles above.
    for (let i = 0; i < 6; i++)
      m += `<path d="${archPath(147 + i * 21.2, 160, 4.6, 8, 'flat')}" fill="#4a3426"/>`;
    for (const i of [0, 1, 3, 4])
      m +=
        `<path d="${archPath(148 + i * 26, 122, 11, 25)}" fill="#4a3426"/>` +
        a.p.line(archPath(148 + i * 26, 122, 14, 27.5), '#b0563a', 1.1) +
        strokes(
          a,
          [
            [148 + i * 26, 98, 148 + i * 26, 121],
            [143 + i * 26, 112, 153 + i * 26, 112],
          ],
          '#d9c49c',
          0.7,
          0.9,
        );
    // The balcony of audience over the door, painted, with its canopy vault.
    m +=
      block(a, 200, 126, 25, 5, 0, '#8a5f36') +
      a.p.line('M190 131v5M200 131v5M210 131v5', '#6a4526', 2) +
      `<path d="${archPath(200, 121, 16, 31)}" fill="#3a2418"/>` +
      a.p.line(archPath(200, 121, 20, 34), '#b0563a', 1.8) +
      a.p.line(archPath(200, 121, 23.5, 36), '#2a4a7a', 0.9);
    m += a.p.line(
      'M188 121v-6h24v6M192 121v-6M196 121v-6M200 121v-6M204 121v-6M208 121v-6',
      '#8a5f36',
      1,
    );
    // Side windows seen aslant.
    for (let i = 0; i < 3; i++) {
      const x = 275 + i * 12;
      const y = 131 - i * 4.1;
      m +=
        poly(
          a,
          [
            [x - 2.6, y - 8],
            [x + 2.6, y - 9.8],
            [x + 2.6, y - 31],
            [x, y - 34],
            [x - 2.6, y - 29.2],
          ],
          '#3a281e',
          { line: 0.4 },
        ) +
        poly(
          a,
          [
            [x - 1.8, y + 24],
            [x + 1.8, y + 22.8],
            [x + 1.8, y + 16],
            [x - 1.8, y + 17.2],
          ],
          '#3a281e',
          { line: false },
        );
    }
    // Cornice, low parapet and the vault of the stair house on the roof.
    m +=
      `<path d="M133 84h134l44 -15" fill="none" stroke="#b0563a" stroke-width="2"/>` +
      block(a, 200, 82, 134, 6, 44, lighten(wall, 0.1), { top: '#d8c49c' });
    m +=
      block(a, 176, 70, 26, 9, 14, wall) +
      a.p.shape('M163 61q13 -11 26 0z', lighten(wall, 0.1)) +
      a.p.shape(
        'M176 55.500q3 -2 14 -4.500q10 2 13 5.200l-14 4.800q-5 -5 -13 -5.500z',
        darken(wall, 0.12),
        { line: 0.4 },
      );
    m +=
      `<path d="${archPath(200, 184, 13, 21)}" fill="#4a2f1c"/>` +
      a.p.line(archPath(200, 184, 17, 24), '#cdb68c', 1.6) +
      a.p.line('M200 165v19', '#8a6a3a', 0.8);
    m += steps(a, 200, 196, 44, 12, 5, '#d9bd8c', 0.62);
    const front =
      folk(a, [
        [186, 206, 20, 0, { pose: 'staff', cloth: '#f1e8d4', trim: '#a8352b' }],
        [214, 206, 20, 2, { flip: true, pose: 'offer' }],
        [226, 209, 20, 1, { flip: true, pose: 'offer' }],
        [160, 203, 19, 3, { pose: 'spear' }],
        [250, 204, 19, 4, { pose: 'spear', flip: true }],
      ]) +
      ship(a.c, 'dhow', 66, 222, 62, { crew: 3 }) +
      ship(a.c, 'dhow', 366, 206, 40, { flip: true, crew: 2 }) +
      grove(a, [
        [104, 206, 48, 'palm'],
        [92, 210, 36, 'palm'],
        [336, 206, 44, 'palm'],
      ]) +
      thicket(a, 330, R, 239, 9, '#5f8a3c') +
      thicket(a, L, 40, 239, 8, '#5f8a3c');
    const life = folk(a, [
      [200, 121.5, 15, 0, { cloth: '#e2b84a', trim: '#a8352b', head: 'crown' }],
    ]);
    return { back, main: m, front, life, box: [132, 50, 312, 186] };
  },
};

/** Aksum: King Ezana's stele, carved like a house of many storeys, in the field of the kings. */
const ezanaStele: MonumentArt = {
  setting: 'nubia',
  draw: (a) => {
    const st = '#9aa08f';
    let back =
      sky(a, ['#7f9fc0', '#c5d3d8', '#f6d9c0', '#fbe9c8'], 168) +
      sunDisc(a, 330, 118, 10, '#ffe2b0');
    back +=
      peaks(a, 166, '#8b9fb0', [
        [52, 58, 52],
        [112, 74, 38],
        [160, 44, 48],
        [290, 50, 56],
        [372, 70, 44],
      ]) + mist(a, 158, 30, '#fff1dc', 0.8);
    back +=
      ridge(a, 170, '#7f9b6b', 16, 4) +
      mist(a, 170, 16, '#fff1dc', 0.6) +
      ground(a, 176, '#86a052');
    // The old cathedral and the round houses of the town.
    back +=
      block(a, 74, 180, 54, 20, 0, '#c4a988') +
      strokes(
        a,
        [
          [47, 175, 101, 175],
          [47, 169, 101, 169],
          [47, 164, 101, 164],
        ],
        '#6a4a30',
        1,
        0.8,
      ) +
      block(a, 74, 160, 46, 4, 0, '#d8c4a0');
    for (const x of [58, 74, 90])
      back += `<path d="${archPath(x, 179, 6, 10, 'flat')}" fill="#3a2418"/>`;
    for (const [x, s] of [
      [118, 1],
      [136, 0.8],
      [28, 0.9],
      [312, 0.9],
      [334, 1.1],
      [386, 1],
    ] as const)
      back +=
        block(a, x, 182, 15 * s, 8 * s, 0, '#b89a78') +
        a.p.shape(
          `M${x - 11 * s} ${182 - 7 * s}L${x} ${182 - 19 * s}L${x + 11 * s} ${182 - 7 * s}Q${x} ${182 - 4 * s} ${x - 11 * s} ${182 - 7 * s}z`,
          '#a98a52',
        );
    // Rough stelae of older times.
    for (const [x, y, w, h, t] of [
      [150, 196, 12, 42, -3],
      [172, 192, 10, 30, 4],
      [276, 192, 11, 36, 3],
      [304, 200, 13, 48, -4],
      [348, 196, 11, 28, 6],
      [128, 202, 11, 26, 7],
    ] as const)
      back += `<g transform="rotate(${t} ${x} ${y})">${shadow(a, x, y, w, 10, 0.2)}${a.p.shape(`M${x - w / 2} ${y}L${x - w * 0.42} ${y - h * 0.86}Q${x - w * 0.1} ${y - h * 1.08} ${x + w * 0.36} ${y - h * 0.9}L${x + w / 2} ${y}z`, lighten(st, 0.1))}</g>`;
    // The stele: narrowing storeys with rows of beam ends, windows, a false door, a rounded head.
    const [X, Y, H] = [222, 212, 158];
    const hw = (y: number) => 17.5 - 4.6 * ((Y - y) / H);
    let m = `<path d="M${X - 18} ${Y}h44l74 13h-46z" fill="#1c1206" opacity="0.24"/>`;
    m += block(a, X + 1, 218, 74, 8, 12, '#b7ad94') + block(a, X + 1, 211, 58, 5, 9, '#c6bca2');
    const top = Y - H;
    const shaft = `M${f(X - hw(Y))} ${Y}L${f(X - hw(top))} ${top}A${f(hw(top))} 15 0 0 1 ${f(X + hw(top))} ${top}L${f(X + hw(Y))} ${Y}z`;
    for (let i = 5; i > 0; i--)
      m += `<path d="${shaft}" transform="translate(${f(i * 1.5)} ${f(-i * 0.6)})" fill="${darken(st, 0.4)}"${i === 5 ? ` stroke="${INK}" stroke-width="0.600"` : ''}/>`;
    m += a.p.shape(shaft, st);
    // Sunk bays between raised strips of wall.
    for (const s of [-1, 1])
      m += poly(
        a,
        [
          [X + s * 5, Y],
          [X + s * 11.5, Y],
          [X + s * 8.6, top + 2],
          [X + s * 3.6, top + 2],
        ],
        darken(st, 0.22),
        { line: 0.35 },
      );
    const n = 9;
    const storey = (H - 30) / n;
    for (let i = 0; i < n; i++) {
      const y = Y - 28 - i * storey;
      const w = hw(y);
      m += `<rect x="${f(X - w)}" y="${f(y - 2.2)}" width="${f(2 * w)}" height="3.600" fill="${lighten(st, 0.2)}" stroke="${INK}" stroke-width="0.35"/>`;
      for (let j = 0; j < 6; j++)
        m += `<circle cx="${f(X - w + ((j + 0.5) * 2 * w) / 6)}" cy="${f(y - 0.4)}" r="1.500" fill="${lighten(st, 0.36)}" stroke="${INK}" stroke-width="0.3"/>`;
      if (i === n - 1) continue;
      for (const s of [-1, 1]) {
        const x = X + s * w * 0.47;
        m += `<rect x="${f(x - 2.7)}" y="${f(y - 11.4)}" width="5.400" height="7" fill="#33352e" stroke="${lighten(st, 0.3)}" stroke-width="0.7"/><path d="M${f(x)} ${f(y - 11.4)}v7M${f(x - 2.7)} ${f(y - 8)}h5.400" stroke="${lighten(st, 0.2)}" stroke-width="0.7"/>`;
      }
    }
    // The false door with its ring, and the plaque in the head.
    m +=
      `<rect x="${X - 7.5}" y="${Y - 24}" width="15" height="24" fill="${lighten(st, 0.24)}" stroke="${INK}" stroke-width="0.5"/><rect x="${X - 5}" y="${Y - 20}" width="10" height="20" fill="${darken(st, 0.4)}" stroke="${INK}" stroke-width="0.4"/>` +
      a.p.line(`M${X} ${Y - 20}v20`, lighten(st, 0.1), 0.6) +
      `<circle cx="${X + 2.5}" cy="${Y - 9}" r="1.700" fill="none" stroke="${lighten(st, 0.4)}" stroke-width="0.8"/>`;
    m += `<path d="${archPath(X, top - 1, 15, 10)}" fill="${darken(st, 0.24)}" stroke="${INK}" stroke-width="0.4"/>`;
    // The greatest stele of all, long fallen and broken.
    let front = '';
    const lying = (x: number, y: number, w: number, h: number, t: number, k: number): string => {
      let s = block(a, x, y, w, h, 10, darken(st, 0.06), { rise: 0.6 });
      for (let i = 0; i < k; i++) {
        const u = x - w / 2 + (w * (i + 0.5)) / k;
        s +=
          strokes(a, [[u + w / k / 2, y, u + w / k / 2, y - h]], lighten(st, 0.4), 1.3, 0.9) +
          `<rect x="${f(u - 2.4)}" y="${f(y - h * 0.8)}" width="4.800" height="3.800" fill="#3a3c34"/><rect x="${f(u - 2.4)}" y="${f(y - h * 0.38)}" width="4.800" height="3.800" fill="#3a3c34"/>`;
      }
      return `<ellipse cx="${x + 4}" cy="${y + 1}" rx="${w * 0.56}" ry="3" fill="#1c1206" opacity="0.3"/><g transform="rotate(${t} ${x} ${y})">${s}</g>`;
    };
    front +=
      lying(48, 214, 54, 17, -3, 4) +
      lying(104, 220, 40, 16, 5, 3) +
      lying(146, 229, 28, 15, 13, 2);
    const white = '#f3ecdc';
    const w = { cloth: white, trim: white } as const;
    front += folk(a, [
      [190, 226, 22, 0, { ...w, pose: 'staff', head: 'wrap' }],
      [264, 224, 21, 1, { ...w, head: 'veil', flip: true }],
      [276, 228, 22, 2, { ...w, head: 'wrap', pose: 'raise', flip: true }],
      [
        318,
        226,
        21,
        3,
        { cloth: '#2a4a7a', trim: '#e2b84a', head: 'wrap', pose: 'book', flip: true },
      ],
    ]);
    front +=
      ox(a.p, 366, 228, 24, true) +
      grove(a, [
        [392, 212, 56, 'round', '#56723c'],
        [20, 208, 44, 'cypress'],
        [32, 204, 34, 'cypress'],
      ]) +
      thicket(a, 340, R, 240, 7, '#5f7f3a');
    return { back, main: m, front, box: [186, 38, 262, 214], tear: [196, 38, 252, 210] };
  },
};

/** Mogadishu: Fakhr al-Dīn's small mosque by the bright ocean, coral, marble and two cones. */
const fakhrAlDin: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const [coral, marble] = ['#efe6d2', '#fbf8ef'];
    let back =
      sky(a, ['#2f86c4', '#8accd8', '#e4f0dc'], 118) +
      clouds(a, 44, 5, '#ffffff', 0.9, 34) +
      waters(a, 116, 176, '#1f9aa6');
    back += a.p.line(
      'M20 150q30 -5 62 0t60 -2M260 146q40 -5 80 0t68 -1M11 162q40 -4 70 1M330 160q40 -5 78 0',
      '#f4fbf4',
      1.6,
      0.8,
    );
    back +=
      ship(a.c, 'dhow', 66, 142, 62, { crew: 3 }) +
      ship(a.c, 'dhow', 382, 132, 38, { flip: true, crew: 2 }) +
      ship(a.c, 'dhow', 128, 124, 22);
    back +=
      `<path d="M${L} 176Q90 166 210 170T${R} 164V${B}H${L}Z" fill="#f0dcae"/>` +
      ground(a, 184, '#e4c890', 'sand');
    // Coral houses of the quarter, crowded behind.
    for (const [x, y, w, h] of [
      [352, 184, 46, 50],
      [396, 188, 40, 38],
      [322, 180, 30, 34],
    ] as const) {
      back +=
        block(a, x, y, w, h, 0, '#e2d3b4') + a.p.line(`M${x - w / 2} ${y - h}h${w}`, '#fbf3e0', 2);
      for (let i = 0; i < 2; i++)
        back += `<path d="${archPath(x - w / 5 + (i * w) / 2.5, y - h * 0.5, 5, 10, 'flat')}" fill="#5a4030"/>`;
      back += `<path d="${archPath(x, y, 9, 17, 'point')}" fill="#5a3a24"/>`;
    }
    // The prayer hall, with its pointed cresting.
    let m =
      shadow(a, 214, 206, 210, 40, 0.22) +
      block(a, 206, 188, 178, 62, 30, coral) +
      courses(a, 117, 295, 188, 62, 8, coral, 0.35) +
      merlons(a, 117, 295, 126, 6, marble, 'point');
    // Two conical domes on many-sided drums.
    const conic = (x: number, y: number, r: number, h: number): string => {
      let s =
        drum(a, x, y, r, 11, marble, { k: 0.22 }) +
        cupola(a, x, y - 11, r * 0.96, h, '#f3ead6', 'cone', { finial: '#c9a24a' }) +
        strokes(
          a,
          [-0.72, -0.42, -0.12, 0.2, 0.5, 0.78].map(
            (u) => [x + u * r * 0.96, y - 11 + (1 - u * u) * r * 0.12, x, y - 11 - h] as const,
          ),
          '#8f8068',
          0.5,
          0.7,
        );
      for (let i = -2; i <= 2; i++)
        s += `<path d="${archPath(x + i * r * 0.36, y + 1 + (2 - Math.abs(i)) * 0.7, 3, 7, 'point')}" fill="#8f8068"/>`;
      return s;
    };
    m += conic(258, 121, 22, 34) + conic(168, 124, 29, 48);
    // The porch: pointed arches on slim round columns, shade behind.
    m +=
      `<rect x="122" y="142" width="168" height="46" fill="${lighten(coral, 0.2)}" stroke="${INK}" stroke-width="0.5"/>` +
      arcade(a, 206, 188, 162, 38, 5, {
        kind: 'point',
        fill: '#6f5a48',
        gap: 0.22,
        rim: '#c7b491',
      });
    m +=
      columns(a, 125, 287, 188, 24, 6, 4.4, marble) +
      `<path d="${archPath(206, 187, 13, 25, 'point')}" fill="#33221a"/>` +
      a.p.line(archPath(206, 187, 17, 29, 'point'), '#e9e2d0', 1.8);
    // The court wall with the tall carved marble doorway.
    const [y, h] = [214, 17];
    m +=
      poly(
        a,
        [
          [108, y - h],
          [304, y - h],
          [298, 189],
          [116, 189],
        ],
        '#f4ebd6',
        { line: 0.4 },
      ) +
      strokes(
        a,
        [
          [136, 189, 130, y - h],
          [160, 189, 158, y - h],
          [252, 189, 256, y - h],
          [276, 189, 284, y - h],
        ],
        '#c2b190',
        0.5,
        0.7,
      );
    m += `<ellipse cx="172" cy="196" rx="9" ry="2.200" fill="#3f9aa6" stroke="${marble}" stroke-width="1.600"/>`;
    m +=
      block(a, 146, y, 78, h, 0, coral) +
      block(a, 268, y, 74, h, 0, coral) +
      poly(
        a,
        [
          [305, y],
          [336, y - 11],
          [336, y - 11 - h],
          [305, y - h],
        ],
        darken(coral, 0.24),
      );
    m +=
      merlons(a, 107, 185, y - h, 4, marble, 'point') +
      merlons(a, 231, 305, y - h, 4, marble, 'point');
    m +=
      block(a, 208, y + 1, 48, 37, 7, marble) +
      `<rect x="189" y="${y - 31}" width="38" height="32" fill="none" stroke="#b9a988" stroke-width="1.400"/><rect x="192.500" y="${y - 28}" width="31" height="29" fill="none" stroke="#b9a988" stroke-width="0.700"/>`;
    m +=
      `<path d="${archPath(208, y + 1, 18, 25, 'point')}" fill="#6a4426" stroke="${INK}" stroke-width="0.500"/>` +
      a.p.line(`M208 ${y + 1}v-24M203 ${y - 3}v-10M213 ${y - 3}v-10`, '#3a2214', 0.8);
    let carving = '';
    for (let i = 0; i < 9; i++) carving += `M${191 + i * 4.2} ${y - 32.5}l2 -2l2 2l-2 2z`;
    m += a.p.line(carving, '#a08e6c', 0.6) + merlons(a, 184, 232, y - 36, 5, marble, 'point');
    const front =
      folk(a, [
        [196, 222, 21, 0, { cloth: '#f4ecd8', pose: 'book' }],
        [220, 224, 22, 1, { flip: true, cloth: '#f4ecd8' }],
        [146, 226, 22, 2, { pose: 'staff' }],
        [278, 226, 23, 3, { pose: 'carry', flip: true }],
        [300, 230, 24, 4, { flip: true }],
        [92, 222, 21, 1, { pose: 'carry' }],
      ]) +
      grove(a, [
        [34, 226, 92, 'palm'],
        [58, 232, 70, 'palm'],
        [388, 230, 84, 'palm'],
        [18, 236, 58, 'palm'],
        [366, 236, 56, 'palm'],
      ]) +
      thicket(a, 340, R, 241, 8, '#6f9444');
    return { back, main: m, front, box: [106, 58, 336, 215], tear: [130, 60, 322, 180] };
  },
};

/** Gedi: the palace gate and a pillar tomb of the coral town, sun slanting through the forest. */
const gedi: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const [coral, pale] = ['#cfc3a4', '#e9dfc4'];
    let back =
      sky(a, ['#7fae9a', '#c8dca8', '#f6ecb8'], 130) +
      thicket(a, L, R, 96, 26, '#5f8a4c') +
      thicket(a, L, R, 122, 24, '#4a7a40');
    back +=
      grove(a, [
        [150, 134, 92, 'baobab'],
        [318, 140, 100, 'baobab'],
        [372, 132, 90, 'palm'],
        [40, 132, 86, 'palm'],
        [214, 120, 70, 'round', '#44703a'],
      ]) + thicket(a, L, R, 140, 16, '#3f6b38');
    back += ground(a, 158, '#b8a468', 'sand');
    // Flat-roofed coral houses behind the palace wall.
    let m = '';
    for (const [x, y, w, h] of [
      [64, 158, 64, 44],
      [128, 154, 50, 34],
      [186, 152, 56, 50],
      [252, 152, 58, 36],
      [312, 156, 52, 48],
      [364, 160, 58, 36],
    ] as const) {
      m += block(a, x, y, w, h, 8, pale) + a.p.line(`M${x - w / 2} ${y - h}h${w}`, '#fbf6e4', 1.8);
      for (let i = 0; i < 3; i++)
        m += `<path d="${archPath(x - w / 3 + (i * w) / 3, y - h * 0.44, 5, 10, i === 1 ? 'point' : 'flat')}" fill="#4a3a2a"/>`;
    }
    // The palace wall and its gate: a pointed arch within a tall sunk frame.
    m +=
      block(a, 224, 200, 238, 44, 0, coral) +
      courses(a, 105, 343, 200, 44, 9, coral, 0.5) +
      a.p.line('M105 156H343', '#f6eed6', 2.4);
    let bits = '';
    for (let i = 0; i < 90; i++) {
      const x = rnd(a, 108, 338);
      if (Math.abs(x - 232) > 34) bits += `M${f(x)} ${f(rnd(a, 162, 198))}h${f(rnd(a, 2, 5))}`;
    }
    m += a.p.line(bits, '#8f8262', 0.7, 0.8);
    for (const x of [124, 148, 306, 328])
      m += `<path d="${archPath(x, 184, 7, 13, 'point')}" fill="#7a6a4e" stroke="#f3ead2" stroke-width="0.800"/>`;
    m +=
      block(a, 232, 202, 70, 78, 8, pale) +
      courses(a, 197, 267, 202, 78, 13, pale, 0.4) +
      `<rect x="205" y="133" width="54" height="69" fill="${darken(pale, 0.1)}" stroke="${INK}" stroke-width="0.500"/>`;
    m +=
      `<path d="${archPath(232, 202, 42, 62, 'point')}" fill="${lighten(coral, 0.3)}" stroke="${INK}" stroke-width="0.500"/><path d="${archPath(232, 202, 28, 50, 'point')}" fill="#3a3220"/>` +
      poly(
        a,
        [
          [222, 202],
          [242, 202],
          [238, 176],
          [226, 176],
        ],
        '#b8a468',
        { line: false },
      ) +
      `<path d="${archPath(232, 178, 10, 17, 'point')}" fill="#d8d68c"/>`;
    for (const x of [211, 253])
      m += `<circle cx="${x}" cy="145" r="3.600" fill="#9fc0b8" stroke="#8a7c5c" stroke-width="1"/>`;
    m += block(a, 232, 125, 76, 4, 9, '#f6eed6');
    for (const s of [-1, 1]) m += block(a, 232 + s * 27, 204, 12, 9, 0, lighten(coral, 0.12));
    // A pillar tomb: panelled wall and tall fluted pillar with a glazed bowl in its head.
    m +=
      shadow(a, 74, 215, 64, 20, 0.24) +
      block(a, 72, 214, 72, 25, 14, pale) +
      block(a, 72, 189, 76, 3.5, 15, '#f8f0da');
    for (let i = 0; i < 4; i++)
      m += `<rect x="${41 + i * 16.2}" y="193" width="13" height="16" fill="${darken(pale, 0.16)}" stroke="${INK}" stroke-width="0.400"/><path d="${archPath(47.5 + i * 16.2, 208, 6, 11, 'point')}" fill="#8a7a5a"/>`;
    m += drum(a, 76, 186, 12, 98, pale, { rxTop: 9.5, k: 0.24 });
    m +=
      strokes(
        a,
        [-0.8, -0.5, -0.16, 0.18, 0.52, 0.82].map(
          (u) => [76 + u * 12, 187.5, 76 + u * 9.5, 90] as const,
        ),
        '#8f8262',
        0.9,
        0.8,
      ) +
      drum(a, 76, 90, 11.5, 4, '#f8f0da', { k: 0.24 }) +
      drum(a, 76, 86, 7.5, 7, pale, { k: 0.24 }) +
      `<ellipse cx="76" cy="83" rx="3" ry="3.400" fill="#8fc0b4" stroke="${INK}" stroke-width="0.400"/>`;
    // The carved door of a great house on the right, with its bench of stone.
    m +=
      block(a, 366, 214, 76, 64, 0, pale) +
      courses(a, 328, 404, 214, 64, 9, pale, 0.4) +
      block(a, 366, 151, 80, 4, 0, '#fbf6e4') +
      `<rect x="353" y="172" width="26" height="42" fill="#5a3820" stroke="${INK}" stroke-width="0.600"/>` +
      a.p.line('M366 176v38M356 175h20M356.500 176v38M375.500 176v38', '#a8743e', 1.3);
    for (const x of [340, 392])
      m += `<path d="${archPath(x, 190, 8, 15, 'point')}" fill="#7a6a4e"/>`;
    m +=
      block(a, 342, 216, 20, 7, 0, lighten(coral, 0.2)) +
      block(a, 391, 216, 22, 7, 0, lighten(coral, 0.2));
    const beams = [
      [120, 60],
      [196, 40],
      [292, 66],
    ]
      .map(
        ([x, w]) =>
          `<path d="M${x! + 90} ${11}h${w! * 0.5}L${x! + w! - 50} ${B}h${-w!}z" fill="#fff6c0" opacity="0.13"/>`,
      )
      .join('');
    const front =
      folk(a, [
        [224, 210, 21, 0, { pose: 'staff' }],
        [244, 212, 22, 1, { cloth: '#f1e8d4', flip: true }],
        [150, 220, 23, 3, { pose: 'carry' }],
        [174, 224, 24, 2, { pose: 'carry' }],
        [292, 222, 23, 4, { flip: true, pose: 'offer' }],
        [276, 224, 24, 1, { cloth: '#f1e8d4' }],
        [391, 214, 21, 2, { pose: 'sit', flip: true }],
      ]) +
      drum(a, 122, 232, 13, 9, coral, { k: 0.3, top: '#2f4a4a' }) +
      folk(a, [[106, 233, 23, 4, { pose: 'offer' }]]) +
      beams +
      thicket(a, L, 62, 241, 14, '#3f7a3c') +
      thicket(a, 338, R, 241, 11, '#3f7a3c') +
      grove(a, [
        [24, 234, 62, 'palm'],
        [398, 238, 50, 'palm'],
      ]);
    return { back, main: m, front, box: [32, 76, 404, 216], tear: [150, 104, 404, 204] };
  },
};

/** Great Zimbabwe: the great curved wall of dry granite, its cone of stone, early in the day. */
const greatEnclosure: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const st = '#a59c88';
    let back =
      sky(a, ['#5f97c4', '#bcd6d4', '#fbe2ae', '#fdd08a'], 140) +
      sunDisc(a, 58, 116, 11, '#ffdc98') +
      clouds(a, 44, 4, '#fff2da', 0.8, 30);
    back += ridge(a, 134, '#a9b48c', 14, 6);
    // The hill with its older walls between the boulders.
    back += a.p.shape(
      'M236 148Q262 116 286 104Q300 88 318 84Q344 74 362 86Q388 100 409 128V150H236z',
      '#8f8a70',
      { line: 0.4 },
    );
    for (const [x, y, rx, ry] of [
      [318, 90, 17, 10],
      [345, 84, 15, 11],
      [366, 96, 16, 10],
      [296, 108, 15, 9],
      [388, 118, 15, 10],
      [332, 104, 16, 8],
    ] as const)
      back += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#b0a58c" stroke="${INK}" stroke-width="0.400"/><ellipse cx="${x - 3}" cy="${y - 3}" rx="${rx * 0.6}" ry="${ry * 0.44}" fill="#d9ccaa" opacity="0.700"/>`;
    back +=
      block(a, 330, 98, 34, 9, 0, '#a09680') +
      courses(a, 313, 347, 98, 9, 3, st, 0.7) +
      thicket(a, 250, R, 140, 9, '#6f8a45') +
      ground(a, 140, '#a9ad5c') +
      thicket(a, L, 110, 144, 8, '#7a9048');
    const [foot, crest, inner] = [
      [210, 178, 180, 27],
      [210, 124, 173, 21],
      [210, 124, 163, 16.5],
    ] as const;
    // Within: far wall, huts, a tree, inner walls and the great cone.
    const top = lighten(st, 0.42);
    let m =
      band(a, [210, 121, 163, 16.5], [210, 150, 160, 16], 1.2, TAU - 1.2, darken(st, 0.26)) +
      band(a, crest, inner, 1.4, TAU - 1.4, top, false);
    m += a.p.line('M37 124A173 21 0 0 1 383 124M47 124A163 16.500 0 0 1 373 124', INK, 0.5);
    m += `<ellipse cx="210" cy="136" rx="158" ry="14" fill="#c9a874"/>`;
    m += grove(a, [
      [118, 130, 54, 'round', '#5f7f3a'],
      [250, 126, 40, 'round', '#6f8a40'],
    ]);
    m +=
      band(a, [204, 128, 128, 10], [204, 138, 128, 10], 2, 4.2, darken(st, 0.06)) +
      band(a, [204, 128, 128, 10], [204, 128, 121, 8], 2, 4.2, top);
    const hut = (x: number, y: number, s: number): string =>
      drum(a, x, y, 11 * s, 10 * s, '#c08a5c', { k: 0.2 }) +
      a.p.shape(
        `M${x - 17 * s} ${y - 8 * s}Q${x - 6 * s} ${y - 17 * s} ${x} ${y - 29 * s}Q${x + 6 * s} ${y - 17 * s} ${x + 17 * s} ${y - 8 * s}Q${x} ${y - 3 * s} ${x - 17 * s} ${y - 8 * s}z`,
        '#b8934e',
      ) +
      strokes(
        a,
        [-12, -7, -2, 3, 8, 13].map(
          (d) => [x + d * s, y - 6.5 * s, x + d * 0.12 * s, y - 26 * s] as const,
        ),
        '#6a4f28',
        0.4,
        0.7,
      );
    m += hut(160, 134, 1.05) + hut(202, 129, 0.9) + hut(330, 133, 1) + hut(84, 136, 0.9);
    const cone = (x: number, y: number, r: number, h: number, k: number): string => {
      let s = drum(a, x, y, r, h, st, { rxTop: r * k, k: 0.2 });
      for (let i = 1; i < 17; i++) {
        const t = i / 17;
        const rr = r * (1 - t * (1 - k));
        s += a.p.line(
          `M${f(x - rr)} ${f(y - h * t)}A${f(rr)} ${f(rr * 0.2)} 0 0 0 ${f(x + rr)} ${f(y - h * t)}`,
          darken(st, 0.45),
          0.45,
          0.6,
        );
        let j = '';
        for (let q = -3; q <= 3; q++)
          j += `M${f(x + rr * Math.sin(q * 0.4 + (i % 2) * 0.2))} ${f(y - h * t + rr * 0.2 * Math.cos(q * 0.4))}v${f(-h / 17)}`;
        s += a.p.line(j, darken(st, 0.45), 0.4, 0.5);
      }
      return s;
    };
    m += cone(274, 142, 27, 84, 0.46) + cone(308, 142, 9, 26, 0.5);
    // The outer wall, its courses and joints.
    m +=
      band(a, crest, foot, -1.57, 1.57, st) +
      band(a, crest, inner, -1.58, 1.58, top, false) +
      a.p.line('M37 124A173 21 0 0 0 383 124M47 124A163 16.500 0 0 0 373 124', INK, 0.5);
    const at = (t: number, u: number): Pt => {
      const [p, q] = [onRing(...crest, t), onRing(...foot, t)];
      return [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
    };
    const rows = 17;
    const shades = ['#b9ae96', '#988f7c', '#c4b89e', '#8d8674'];
    const lots: string[] = ['', '', '', ''];
    let joints = '';
    for (let i = 0; i < rows; i++) {
      for (let k = 0; k < 24; k++) {
        const [p, q] = [
          at(-1.55 + (k / 24) * 3.1, i / rows),
          at(-1.55 + ((k + 1) / 24) * 3.1, i / rows),
        ];
        joints += `${k ? 'L' : 'M'}${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`;
      }
      for (let k = 0; k < 46; k++) {
        const t = -1.5 + ((k + (i % 2) * 0.5) / 46) * 3.03;
        const [p, q] = [at(t, i / rows), at(t, (i + 1) / rows)];
        joints += `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`;
        if (a.r() < 0.34) {
          const [e, g] = [at(t + 0.066, (i + 1) / rows), at(t + 0.066, i / rows)];
          const s = Math.floor(a.r() * 4);
          lots[s] +=
            `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}L${f(e[0])} ${f(e[1])}L${f(g[0])} ${f(g[1])}Z`;
        }
      }
    }
    m +=
      lots.map((d, i) => `<path d="${d}" fill="${shades[i]}" opacity="0.600"/>`).join('') +
      a.p.line(joints, '#4f4638', 0.45, 0.6);
    // The chevron band under the crest, and slim stones standing on it.
    let zig = '';
    for (let i = 0; i <= 44; i++) {
      const p = at(0.1 + i * 0.03, i % 2 ? 0.05 : 0.13);
      zig += `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`;
    }
    m += a.p.line(zig, '#3f372c', 2.6) + a.p.line(zig, '#efe4c6', 1.3);
    for (let i = 0; i < 9; i++) {
      const p = onRing(210, 124, 168, 18.5, 0.1 + i * 0.16);
      m += a.p.shape(`M${f(p[0] - 1.6)} ${f(p[1])}l0.500 -11h2.200l0.500 11z`, '#8d8674', {
        line: 0.4,
      });
    }
    // The doorway, its sides rounded.
    m +=
      a.p.shape(
        'M102 199.500L104 156Q106 150.500 113 151.600Q120 152.500 121 158L122 202.500Q112 201.500 102 199.500z',
        '#2c241c',
      ) +
      a.p.shape('M97 199L99 154Q104 148 107 156L106.500 200z', lighten(st, 0.24)) +
      a.p.shape('M118 202L117.500 158Q120 150 126 156L128 203z', st);
    const front =
      folk(a, [
        [112, 209, 20, 0, { pose: 'staff' }],
        [140, 214, 21, 3, { pose: 'carry' }],
        [152, 217, 22, 1, { pose: 'carry' }],
        [226, 220, 23, 2, { pose: 'staff', flip: true }],
        [62, 214, 21, 4, { flip: true, pose: 'spear' }],
      ]) +
      ox(a.p, 262, 222, 26, true) +
      ox(a.p, 296, 226, 27, true) +
      ox(a.p, 336, 222, 26, true) +
      ox(a.p, 316, 234, 28, true) +
      aloe(a, 34, 226, 22) +
      aloe(a, 386, 230, 26) +
      aloe(a, 48, 236, 15) +
      thicket(a, 352, R, 241, 7, '#8a9a4a');
    return { back, main: m, front, box: [34, 56, 386, 206], tear: [150, 56, 392, 200] };
  },
};

/** An aloe: a stem, a crown of long leaves and its red flowers. */
function aloe(a: Art, x: number, y: number, h: number): string {
  let d = '';
  for (let i = 0; i < 9; i++) {
    const t = -1.5 + (i / 8) * 3;
    d += `M${f(x - 1)} ${f(y - h * 0.4)}Q${f(x + Math.sin(t) * h * 0.5)} ${f(y - h * 0.5 - Math.cos(t) * h * 0.4)} ${f(x + Math.sin(t) * h * 0.74)} ${f(y - h * 0.42 - Math.cos(t) * h * 0.2)}Q${f(x + Math.sin(t) * h * 0.4)} ${f(y - h * 0.44 - Math.cos(t) * h * 0.24)} ${f(x + 1)} ${f(y - h * 0.36)}Z`;
  }
  return (
    a.p.line(`M${x} ${y}V${f(y - h * 0.4)}`, '#7a5f42', h * 0.13) +
    a.p.line(
      `M${x} ${f(y - h * 0.4)}v${f(-h * 0.6)}M${f(x - 1)} ${f(y - h * 0.6)}l${f(-h * 0.2)} ${f(-h * 0.24)}`,
      '#7a5f42',
      0.8,
    ) +
    a.p.line(
      `M${x} ${f(y - h * 0.84)}v${f(-h * 0.24)}M${f(x - h * 0.21)} ${f(y - h * 0.8)}v${f(-h * 0.16)}`,
      '#d8502c',
      2.4,
    ) +
    a.p.shape(d, '#6f8f62', { line: 0.35 })
  );
}

/** Kano: the thick earthen wall and one of its gates in the dust haze of the dry season. */
const kanoWalls: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const mud = '#c58a5a';
    let back = sky(a, ['#c9a37c', '#e8c79a', '#f8e4bd'], 170) + sunDisc(a, 346, 50, 11, '#fff3d0');
    // Dala hill beyond the roofs.
    back +=
      a.p.shape('M20 160Q78 62 112 54Q150 48 176 56Q206 66 262 160z', '#bd9370', { line: false }) +
      a.p.shape('M150 51Q168 52 176 56Q206 66 262 160H196Q176 96 150 51z', '#a87e60', {
        line: false,
      }) +
      mist(a, 146, 40, '#f8e4bd', 0.7);
    const house = (x: number, y: number, w: number, h: number, col: string): string => {
      let s = block(a, x, y, w, h, 6, col);
      for (const u of [-1, -0.33, 0.33, 1])
        s += spike(a, x + (u * (w - 5)) / 2, y - h + 1, 4.4, 2, 7, lighten(col, 0.1));
      return s + `<path d="${archPath(x - w * 0.2, y - h * 0.5, 3.6, 6, 'flat')}" fill="#5a3420"/>`;
    };
    for (let i = 0; i < 9; i++)
      back += house(
        30 + i * 47,
        128 + (i % 3) * 5,
        30 + (i % 2) * 8,
        22 + (i % 3) * 6,
        i % 2 ? '#c99a6c' : '#bd8a5c',
      );
    back +=
      grove(a, [
        [92, 124, 34, 'palm'],
        [208, 120, 30, 'palm'],
        [388, 122, 40, 'palm'],
        [160, 126, 32, 'round', '#7a8a4a'],
      ]) +
      mist(a, 116, 34, '#f8e4bd', 0.45) +
      ground(a, 176, '#d9ac72', 'sand');
    // The wall comes from the left, large, and goes away to the right past the gate.
    const run = (
      x0: number,
      x1: number,
      y0: number,
      y1: number,
      t0: number,
      t1: number,
      col: string,
    ): string => {
      const bx = [x0, x1, x1, x0];
      let s =
        poly(
          a,
          [
            [bx[0]! - 4, y0],
            [bx[1]!, y1],
            [bx[2]! - 1, t1],
            [bx[3]!, t0],
          ],
          col,
        ) +
        poly(
          a,
          [
            [x0, t0],
            [x1, t1],
            [x1 + 2, t1 - 8],
            [x0 + 4, t0 - 9],
          ],
          lighten(col, 0.24),
          { line: 0.4 },
        );
      // Rounded merlons on the outer edge.
      const n = Math.round((x1 - x0) / 13);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n;
        const [x, y, k] = [x0 + (x1 - x0) * u, t0 + (t1 - t0) * u, 0.8 + 0.5 * (1 - u)];
        s += a.p.shape(
          `M${f(x - 4.6 * k)} ${f(y + 2)}v${f(-7 * k)}q${f(4.6 * k)} ${f(-7 * k)} ${f(9.2 * k)} 0v${f(7 * k)}z`,
          lighten(col, 0.12),
          { line: 0.45 },
        );
      }
      // Rain marks and the hand-laid courses.
      const l: [number, number, number, number][] = [];
      for (let i = 0; i < (x1 - x0) / 5; i++) {
        const u = a.r();
        const x = x0 + (x1 - x0) * u;
        const [p, q] = [t0 + (t1 - t0) * u, y0 + (y1 - y0) * u];
        const v = rnd(a, 0.06, 0.4);
        l.push([x, p + (q - p) * v, x - 1, p + (q - p) * (v + rnd(a, 0.1, 0.4))]);
      }
      for (let i = 1; i < 7; i++)
        l.push([x0 - 3, t0 + ((y0 - t0) * i) / 7, x1 - 1, t1 + ((y1 - t1) * i) / 7]);
      return s + strokes(a, l, darken(col, 0.4), 0.6, 0.42);
    };
    let m =
      run(318, R + 6, 194, 184, 122, 136, darken(mud, 0.1)) +
      run(L - 6, 216, 214, 202, 88, 112, mud);
    // Shallow buttresses.
    for (const [x, t, y, w] of [
      [62, 95, 211, 20],
      [150, 105, 206, 17],
    ] as const)
      m += a.p.shape(
        `M${x - w * 0.8} ${y + 2}L${x - w * 0.42} ${t}Q${x} ${t - 10} ${x + w * 0.42} ${t}L${x + w * 0.8} ${y}z`,
        lighten(mud, 0.12),
      );
    // The gate: two leaning towers, a deep passage, iron-plated doors thrown open.
    m +=
      lean(a, 268, 206, 108, 122, 0.88, lighten(mud, 0.06)) +
      courses(a, 218, 318, 206, 116, 11, mud, 0.35);
    for (const x of [225, 311]) {
      m += a.p.shape(
        `M${x - 17} 209L${x - 11} 80Q${x} 68 ${x + 11} 80L${x + 17} 209z`,
        lighten(mud, 0.16),
      );
      m +=
        spike(a, x - 7, 79, 6, 3, 10, lighten(mud, 0.24)) +
        spike(a, x + 7, 79, 6, 3, 10, lighten(mud, 0.24)) +
        `<path d="${archPath(x, 130, 4.5, 10, 'flat')}${archPath(x, 108, 4.5, 10, 'flat')}" fill="#4a2a18"/>` +
        toron(a, [
          [x - 7, 94],
          [x, 94],
          [x + 7, 94],
        ]);
    }
    for (let i = 0; i < 5; i++)
      m += a.p.shape(`M${243 + i * 11} 86v-7q3.500 -7 7 0v7z`, lighten(mud, 0.2), { line: 0.45 });
    // Raised patterns in the plaster over the arch.
    m +=
      `<rect x="246" y="98" width="44" height="22" fill="${lighten(mud, 0.22)}" stroke="${INK}" stroke-width="0.500"/>` +
      a.p.line(
        'M250 109l5.500 -7l5.500 7l-5.500 7zM262.500 109l5.500 -7l5.500 7l-5.500 7zM275 109l5.500 -7l5.500 7l-5.500 7z',
        '#8a5230',
        1.4,
      ) +
      toron(
        a,
        [250, 259, 268, 277, 286].map((x): Pt => [x, 93]),
      );
    m +=
      `<path d="${archPath(268, 207, 46, 78, 'point')}" fill="${lighten(mud, 0.3)}" stroke="${INK}" stroke-width="0.600"/><path d="${archPath(268, 207, 38, 71, 'point')}" fill="#3a2012"/>` +
      poly(
        a,
        [
          [256, 207],
          [280, 207],
          [277, 164],
          [260, 164],
        ],
        '#e8c48c',
        { line: false },
      ) +
      block(a, 268.5, 172, 17, 12, 0, '#c99a6c');
    m +=
      poly(
        a,
        [
          [249, 208],
          [258, 204],
          [258, 154],
          [249, 148],
        ],
        '#6f675e',
      ) +
      poly(
        a,
        [
          [287, 208],
          [278, 204],
          [278, 154],
          [287, 148],
        ],
        '#5a534c',
      ) +
      strokes(
        a,
        [
          [249, 164, 258, 167],
          [249, 178, 258, 179],
          [249, 192, 258, 191],
          [278, 167, 287, 164],
          [278, 179, 287, 178],
          [278, 191, 287, 192],
        ],
        '#a8a096',
        0.9,
        0.9,
      );
    const rider = (cloth: string, trim: string, skin: string) => ({
      cloth,
      trim,
      skin,
      head: 'wrap' as const,
      pose: 'spear' as const,
    });
    const front =
      way(a, 268, 208, 17, 236, 62, '#e6bd84') +
      folk(a, [
        [230, 214, 22, 0, { pose: 'spear' }],
        [308, 214, 22, 2, { pose: 'spear', flip: true }],
      ]) +
      horse(a.p, 254, 226, 25, '#5a3a26', {
        flip: true,
        rider: rider('#f1e8d4', '#2a4f7a', '#6a4430'),
        cloth: '#a8352b',
      }) +
      horse(a.p, 196, 232, 27, '#d8cbb4', {
        flip: true,
        rider: rider('#2a4f7a', '#e2b84a', '#5a3826'),
        cloth: '#d9a441',
      }) +
      horse(a.p, 138, 234, 28, '#7a4a2c', {
        flip: true,
        rider: rider('#3f6b3a', '#f1e8d4', '#6a4430'),
        cloth: '#2a4f7a',
      }) +
      folk(a, [
        [340, 218, 23, 1, { pose: 'carry', flip: true }],
        [354, 222, 24, 3, { pose: 'carry', flip: true }],
      ]) +
      camels(a, [[366, 226, 0.95, '#efe2c6']]) +
      grove(a, [[34, 226, 66, 'baobab']]) +
      mist(a, 224, 30, '#f8e4bd', 0.25);
    return { back, main: m, front, box: [L, 70, R, 210], tear: [120, 70, 400, 200] };
  },
};

/** Kilwa: the great mosque of coral stone at dawn, rows of domes and vaults beside the creek. */
const kilwaGreatMosque: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const coral = '#ecdcc4';
    let back =
      sky(a, ['#4a6aa0', '#b48ab0', '#f6a88c', '#fde0a8'], 112) +
      sunDisc(a, 350, 106, 10, '#ffe0a0') +
      clouds(a, 48, 5, '#f8bca6', 0.65, 34) +
      waters(a, 110, 150, '#6f8fae', 350);
    back +=
      thicket(a, L, 120, 114, 7, '#4f6f5a') +
      ship(a.c, 'dhow', 300, 134, 50, { crew: 3 }) +
      ship(a.c, 'dhow', 388, 142, 60, { flip: true, crew: 3 }) +
      ship(a.c, 'dhow', 244, 120, 26);
    back +=
      `<path d="M${L} 132Q90 126 190 138T${R} 156V${B}H${L}Z" fill="#d8bf8c"/>` +
      ground(a, 160, '#c9b077', 'sand');
    // The roof in rows from front to back; u along the front, v into the depth.
    const [W, D] = [214, 74];
    const [x0, y0, h] = [62, 206, 46];
    const P = (u: number, v: number, z: number): Pt => [
      x0 + u * W + v * D * 0.86,
      y0 - v * D * 0.72 - z,
    ];
    let m = shadow(a, 180, 207, 240, 60, 0.22);
    m +=
      poly(a, [P(1, 0, 0), P(1, 1, 0), P(1, 1, h), P(1, 0, h)], darken(coral, 0.28)) +
      poly(a, [P(0, 0, h), P(1, 0, h), P(1, 1, h), P(0, 1, h)], lighten(coral, 0.16));
    const [nu, nv] = [7, 4];
    for (let j = nv - 1; j >= 0; j--)
      for (let i = 0; i < nu; i++) {
        if (i < 2 && j < 2) continue;
        const c = P((i + 0.5) / nu, (j + 0.3) / nv, h);
        if ((i + j) % 2 === 0)
          m +=
            drum(a, c[0], c[1] + 1, 12, 3, lighten(coral, 0.06), { k: 0.34 }) +
            cupola(a, c[0], c[1] - 1, 11.5, j === 1 && i === 3 ? 15 : 11.5, '#f4e8d4', 'half', {
              ribs: i % 4 === 1 ? 6 : 0,
              finial: false,
            });
        else {
          // A barrel vault running back.
          const [p, q] = [
            P((i + 0.1) / nu, (j + 0.08) / nv, h),
            P((i + 0.9) / nu, (j + 0.08) / nv, h),
          ];
          const [dx, dy] = [(D * 0.86 * 0.84) / nv, (-D * 0.72 * 0.84) / nv];
          const r = (q[0] - p[0]) / 2;
          m +=
            a.p.shape(
              `M${f(p[0])} ${f(p[1])}A${f(r)} 9 0 0 1 ${f(q[0])} ${f(q[1])}l${f(dx)} ${f(dy)}A${f(r)} 9 0 0 0 ${f(p[0] + dx)} ${f(p[1] + dy)}z`,
              '#e2cfb2',
              { line: 0.45 },
            ) +
            a.p.shape(`M${f(p[0])} ${f(p[1])}A${f(r)} 9 0 0 1 ${f(q[0])} ${f(q[1])}z`, '#f6ecd8', {
              line: 0.45,
            });
        }
      }
    // The great dome of the sultan's chamber.
    const g = P(1 / nu, 0.24, h);
    m +=
      drum(a, g[0], g[1] + 5, 30, 9, coral, { k: 0.3 }) +
      cupola(a, g[0], g[1] - 4, 28.5, 32, '#f8eeda', 'tall', { ribs: 9, finial: '#c9a24a' });
    // The front: pointed arches on eight-sided piers, dark aisles behind; coral blocks.
    m +=
      poly(a, [P(0, 0, 0), P(1, 0, 0), P(1, 0, h), P(0, 0, h)], coral) +
      courses(a, x0, x0 + W, y0, h, 7, coral, 0.35) +
      a.p.line(`M${x0} ${y0 - h}h${W}l${f(D * 0.86)} ${f(-D * 0.72)}`, '#fffaf0', 2);
    m +=
      arcade(a, x0 + W * 0.64, y0, W * 0.7, 35, 7, {
        kind: 'point',
        fill: '#5a4650',
        gap: 0.24,
        rim: '#fbf3e2',
      }) +
      arcade(a, x0 + W * 0.64, y0 - 1, W * 0.7 - 6, 24, 14, {
        kind: 'point',
        fill: '#33242c',
        gap: 0.5,
      });
    m += `<path d="${archPath(x0 + 31, y0, 19, 33, 'point')}" fill="#fbf3e2" stroke="${INK}" stroke-width="0.500"/><path d="${archPath(x0 + 31, y0, 12, 27, 'point')}" fill="#4a2f22"/>`;
    for (const dx of [14, 48])
      m += `<circle cx="${x0 + dx}" cy="${y0 - 29}" r="3.400" fill="#7fb0b0" stroke="#fbf3e2" stroke-width="1.200"/>`;
    for (let i = 0; i < 4; i++) {
      const [p, q] = [P(1, (i + 0.28) / 4, 0), P(1, (i + 0.72) / 4, 0)];
      m += a.p.shape(
        `M${f(p[0])} ${f(p[1])}V${f(p[1] - 22)}Q${f(p[0] + 1)} ${f(p[1] - 33)} ${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2 - 36)}Q${f(q[0])} ${f(q[1] - 31)} ${f(q[0])} ${f(q[1] - 22)}V${f(q[1])}z`,
        '#4a3840',
        { line: 0.4 },
      );
    }
    // The well and washing place before the door.
    const white = '#f6efe0';
    const front =
      drum(a, 84, 228, 11, 7, coral, { k: 0.3, top: '#4a7a8a' }) +
      folk(a, [
        [92, 214, 20, 0, { cloth: white }],
        [104, 230, 23, 1, { cloth: white, flip: true, pose: 'offer' }],
        [168, 216, 21, 2, { cloth: white, pose: 'book' }],
        [188, 220, 22, 3, { pose: 'staff', flip: true }],
        [238, 218, 22, 4, { cloth: white, flip: true }],
        [286, 224, 23, 0, { pose: 'carry', flip: true }],
        [306, 220, 22, 1, { pose: 'carry', flip: true }],
      ]) +
      grove(a, [
        [28, 218, 88, 'palm'],
        [44, 232, 60, 'palm'],
        [376, 214, 80, 'palm'],
        [396, 226, 96, 'palm'],
        [350, 236, 52, 'palm'],
      ]) +
      thicket(a, 330, R, 241, 9, '#5f7f45');
    return { back, main: m, front, box: [60, 104, 342, 207] };
  },
};

/** Loropéni: high red stone walls in the wooded savanna at sundown, evening fires within. */
const loropeni: MonumentArt = {
  setting: 'sahel',
  draw: (a) => {
    const st = '#a8623f';
    let back =
      sky(a, ['#4a3a62', '#b4506a', '#f0824e', '#fbc46a'], 96) +
      sunDisc(a, 316, 84, 13, '#ffb45a') +
      clouds(a, 40, 4, '#e8806a', 0.55, 24);
    back +=
      ridge(a, 94, '#7a5a5a', 9, 5) +
      thicket(a, L, R, 98, 10, '#5f6a3a') +
      ground(a, 96, '#8f8a44') +
      grove(a, [
        [36, 116, 48, 'baobab'],
        [84, 104, 26, 'round', '#5a6a34'],
        [378, 112, 40, 'round', '#5f6f38'],
        [340, 104, 24, 'round', '#5a6a34'],
        [402, 118, 34, 'round', '#54642f'],
      ]);
    // A square court with rounded corners, seen from above.
    const N = 64;
    const plan = Array.from({ length: N }, (_, i): Pt => {
      const t = (i / N) * TAU;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      const k = (Math.abs(c) ** 5 + Math.abs(s) ** 5) ** -0.2;
      return [s * k, c * k];
    });
    const H = 34;
    const P = (u: number, v: number, z = 0): Pt => [208 + u * (128 + v * 22), 157 + v * 46 - z];
    const wave = (i: number) => H + 1.1 * Math.sin(i * 1.18) + 1.3 * Math.sin(i * 0.49);
    let m = poly(
      a,
      plan.map(([u, v]) => P(u, v)),
      '#c08a54',
    );
    const wall = (i: number, k: number, up = true): Pt => {
      const [u, v] = plan[i % N]!;
      return P(u * k, v * k, up ? wave(i % N) : 0);
    };
    const marks = ['', ''];
    const stones = (k: 0 | 1, p: Pt, q: Pt, r: Pt, s: Pt) => {
      for (let j = 0; j < 8; j++) {
        const [v, u] = [(j + 0.5) / 8, a.r()];
        const [x, y] = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
        const [x2, y2] = [s[0] + (r[0] - s[0]) * u, s[1] + (r[1] - s[1]) * u];
        marks[k] +=
          `M${f(x + (x2 - x) * v)} ${f(y + (y2 - y) * v)}l${f((q[0] - p[0]) * 0.5)} ${f((q[1] - p[1]) * 0.5)}`;
      }
    };
    const far: string[] = [];
    const near: string[] = [];
    for (let i = 0; i < N; i++) {
      const v = (plan[i]![1] + plan[(i + 1) % N]![1]) / 2;
      const j = i + 1;
      if (v < 0.86) {
        const [p, q, r, s] = [
          wall(i, 0.94),
          wall(j, 0.94),
          wall(j, 0.94, false),
          wall(i, 0.94, false),
        ];
        if (q[0] < p[0] - 0.4 || v < 0)
          far.push(poly(a, [p, q, r, s], darken(st, 0.28 + 0.1 * plan[i]![0]), { line: false }));
        if (q[0] < p[0] - 0.4) stones(0, p, q, r, s);
      }
      if (v > -0.8) {
        const [p, q, r, s] = [wall(i, 1), wall(j, 1), wall(j, 1, false), wall(i, 1, false)];
        if (q[0] > p[0] + 0.1) {
          near.push(
            poly(
              a,
              [p, q, [r[0], r[1] + 1], [s[0], s[1] + 1]],
              plan[i]![0] > 0.75 ? darken(st, 0.2) : st,
              { line: false },
            ),
          );
          stones(1, p, q, r, s);
          stones(1, p, q, r, s);
        }
      }
    }
    m += far.join('') + a.p.line(marks[0]!, darken(st, 0.5), 0.7, 0.5);
    // Inner walls, mud houses and stores.
    const cross = (u0: number, v0: number, u1: number, v1: number): string => {
      const [p, q] = [P(u0, v0), P(u1, v1)];
      const up = (c: Pt, z: number): Pt => [c[0], c[1] - z];
      return (
        poly(a, [p, q, up(q, 22), up(p, 22)], darken(st, 0.06)) +
        poly(
          a,
          [up(p, 22), up(q, 22), [q[0] + 5, q[1] - 25], [p[0] + 5, p[1] - 25]],
          lighten(st, 0.24),
          { line: 0.4 },
        ) +
        courses(
          a,
          Math.min(p[0], q[0]),
          Math.max(p[0], q[0]),
          Math.max(p[1], q[1]),
          20,
          v0 === v1 ? 5 : 0,
          st,
          0.6,
        )
      );
    };
    const house = (u: number, v: number, w: number): string => {
      const [x, y] = P(u, v);
      return (
        block(a, x, y, w, 12, 8, '#c98f5e') + `<path d="${archPath(x, y, 5, 9)}" fill="#3a1e12"/>`
      );
    };
    const hut = (u: number, v: number): string => {
      const [x, y] = P(u, v);
      return (
        drum(a, x, y, 8, 9, '#c08656', { k: 0.26 }) +
        cupola(a, x, y - 8, 11.5, 13, '#a98446', 'cone', { ribs: 6, finial: false }) +
        `<path d="${archPath(x, y + 2, 4, 7)}" fill="#3a1e12"/>`
      );
    };
    m +=
      cross(-0.9, -0.12, 0.2, -0.12) +
      house(-0.6, -0.42, 26) +
      hut(-0.2, -0.4) +
      house(0.45, -0.5, 30) +
      hut(0.78, -0.42) +
      hut(0.12, -0.55) +
      grove(a, [[P(0.62, -0.12)[0], P(0.62, -0.12)[1], 32, 'round', '#5f7a3a']]);
    m +=
      house(0.5, 0.18, 28) +
      hut(-0.72, 0.24) +
      house(-0.4, 0.3, 26) +
      hut(0.1, 0.22) +
      hut(0.84, 0.28);
    m +=
      near.join('') +
      a.p.line(marks[1]!, darken(st, 0.5), 0.8, 0.6) +
      a.p.line(marks[1]!, lighten(st, 0.4), 0.4, 0.4);
    const rim = (k: number) => plan.map((_, i) => wall(i, k));
    const outer = rim(1);
    const inn = rim(0.94).reverse();
    m += `<path d="M${outer.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}ZM${inn.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z" fill="${lighten(st, 0.32)}" stroke="${INK}" stroke-width="0.500"/>`;
    // The narrow way in.
    const [gx, gy] = P(-0.14, 1);
    m +=
      a.p.shape(`M${gx - 8} ${gy + 2}l1 -38h14l1 38z`, '#3a1c12') +
      poly(
        a,
        [
          [gx - 5, gy + 2],
          [gx + 5, gy + 2],
          [gx + 4, gy - 14],
          [gx - 4, gy - 14],
        ],
        '#c08a54',
        { line: false },
      );
    const fire = (x: number, y: number, s: number) =>
      glow(a, x, y - 4, 22 * s, '#ffb04a', 0.9) +
      a.p.shape(
        `M${x - 3 * s} ${y}q${-2 * s} ${-5 * s} ${2 * s} ${-9 * s}q${0.5 * s} ${3 * s} ${2 * s} ${3 * s}q${3 * s} ${3 * s} ${1 * s} ${6 * s}z`,
        '#ffcf5a',
        { line: 0.3 },
      );
    const life =
      fire(196, 152, 1) +
      fire(290, 164, 0.9) +
      fire(118, 150, 0.7) +
      folk(a, [
        [182, 156, 14, 0, { pose: 'sit' }],
        [208, 157, 14, 3, { pose: 'sit', flip: true }],
        [300, 170, 14, 1],
        [250, 158, 14, 2, { pose: 'carry' }],
      ]);
    const front =
      folk(a, [
        [178, 216, 21, 0, { pose: 'spear' }],
        [204, 218, 22, 3, { pose: 'carry', flip: true }],
        [222, 222, 23, 1, { pose: 'carry', flip: true }],
        [246, 226, 23, 4, { pose: 'staff', flip: true }],
        [112, 224, 22, 2, { pose: 'carry' }],
      ]) +
      grove(a, [
        [28, 226, 74, 'baobab'],
        [392, 228, 58, 'round', '#54642f'],
        [366, 236, 36, 'round', '#5f6f38'],
        [64, 236, 32, 'round', '#5f6f38'],
      ]) +
      thicket(a, L, 96, 242, 9, '#6a7238') +
      thicket(a, 300, R, 242, 9, '#6a7238');
    return { back, main: m, front, life, box: [58, 76, 360, 206], tear: [170, 76, 360, 206] };
  },
};

export const SUB_SAHARAN_AFRICA_ART: Readonly<Record<string, MonumentArt>> = {
  benin_iya: beninIya,
  djenne_mosque: djenneMosque,
  djinguereber,
  dongola_throne_hall: dongolaThroneHall,
  ezana_stele: ezanaStele,
  fakhr_al_din: fakhrAlDin,
  gedi,
  great_enclosure: greatEnclosure,
  kano_walls: kanoWalls,
  kilwa_great_mosque: kilwaGreatMosque,
  loropeni,
};
