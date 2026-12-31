/** Monument models (Phase 19, W10): Europe, first half. */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, part, type RGB } from '../geometry.ts';
import { C, S, WATER, mesh, named, put, treeOf, type Parts } from './kit.ts';
import type { MonumentModel } from './sample.ts';

type V3 = readonly [number, number, number];
type Head = 'round' | 'point' | 'flat' | 'disc' | 'lozenge';

const PANES = new Map<string, THREE.BufferGeometry>();
/** A flat opening facing +z, its foot in the middle at 0. */
function pane(head: Head): THREE.BufferGeometry {
  const hit = PANES.get(head);
  if (hit) return hit;
  const s = new THREE.Shape();
  if (head === 'disc') s.absarc(0, 0.5, 0.5, 0, Math.PI * 2);
  else if (head === 'lozenge') {
    s.moveTo(0, 0).lineTo(0.5, 0.5).lineTo(0, 1).lineTo(-0.5, 0.5);
    s.closePath();
  } else {
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    const k = head === 'flat' ? 1 : 0.68;
    s.lineTo(0.5, k);
    if (head === 'round') s.lineTo(0.36, 0.9).lineTo(0, 1).lineTo(-0.36, 0.9);
    if (head === 'point') s.lineTo(0.3, 0.87).lineTo(0, 1).lineTo(-0.3, 0.87);
    s.lineTo(-0.5, k);
    s.closePath();
  }
  const g = new THREE.ShapeGeometry(s, 5);
  PANES.set(head, g);
  return g;
}

/** A row of openings: n of them w wide and h high, their feet at y. */
interface Row {
  n: number;
  w: number;
  h: number;
  y: number;
  head?: Head;
  col?: RGB;
  /** Share of the wall they are spread over. */
  over?: number;
}

const GLASS: RGB = [52, 50, 62];
const DEEP: RGB = [74, 56, 46];

/** A builder that takes true metres and sets them down at the model's scale. */
class Yard {
  readonly out: Parts = [];
  constructor(readonly k: number) {}

  add(
    g: THREE.BufferGeometry,
    c: RGB,
    x: number,
    y: number,
    z: number,
    rot = 0,
    s: V3 = [1, 1, 1],
  ) {
    const k = this.k;
    this.out.push(part(g, c, [x * k, y * k, z * k], rot, [s[0] * k, s[1] * k, s[2] * k]));
  }
  box(c: RGB, x: number, y: number, z: number, w: number, h: number, d: number, rot = 0): void {
    this.add(UNIT, c, x, y, z, rot, [w, h, d]);
  }
  /** A gable roof w wide (x) and d deep (z), its ridge along x or z. */
  ridge(c: RGB, x: number, y: number, z: number, w: number, d: number, h: number, axis: 'x' | 'z') {
    if (axis === 'x') this.add(GABLE, c, x, y, z, 0, [w, h, d]);
    else this.add(GABLE, c, x, y, z, Math.PI / 2, [d, h, w]);
  }
  /** A prism, drum or spire on n sides, a flat side to the front. */
  prism(c: RGB, x: number, y: number, z: number, r0: number, r1: number, h: number, n = 8): void {
    this.add(r1 ? cyl(r1, r0, h, n) : cone(r0, h, n), c, x, y, z, Math.PI / n);
  }
  /** A pyramid over a square w wide. */
  peak(c: RGB, x: number, y: number, z: number, w: number, h: number): void {
    this.prism(c, x, y, z, w * Math.SQRT1_2, 0, h, 4);
  }
  dome(c: RGB, x: number, y: number, z: number, r: number, h: number, seg = 16): void {
    this.add(dome(1, seg), c, x, y, z, 0, [r, h, r]);
  }
  /** Openings along a wall len long with its middle at (x, z), facing `rot` (0: +z, π/2: +x). */
  row(o: Row, x: number, z: number, len: number, rot: number): void {
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    for (let i = 0; i < o.n; i++) {
      const u = ((i + 0.5) / o.n - 0.5) * len * (o.over ?? 1);
      const e = 0.0005 / this.k;
      this.add(
        pane(o.head ?? 'round'),
        o.col ?? GLASS,
        x + u * c + s * e,
        o.y,
        z - u * s + c * e,
        rot,
        [o.w, o.h, 1],
      );
    }
  }
  /** The same openings on all four walls of a tower w × d. */
  round4(rows: readonly Row[], x: number, z: number, w: number, d = w, sides = [0, 1, 2, 3]): void {
    for (const q of sides) {
      const rot = (q * Math.PI) / 2;
      const [len, off] = q % 2 ? [d, w / 2] : [w, d / 2];
      for (const o of rows) this.row(o, x + Math.sin(rot) * off, z + Math.cos(rot) * off, len, rot);
    }
  }
  /** Openings on each face of a prism r wide on n sides. */
  ring(o: Omit<Row, 'n' | 'over'>, x: number, z: number, r: number, n: number, half = false): void {
    const a = r * Math.cos(Math.PI / n);
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2;
      if (half && Math.cos(t) > 0.1) continue;
      this.row({ ...o, n: 1 }, x + Math.sin(t) * a, z + Math.cos(t) * a, 1, t);
    }
  }
  /** Battlements around the top of a block. */
  teeth(c: RGB, x: number, y: number, z: number, w: number, d: number, s: number): void {
    for (const [len, off, along] of [
      [w, d / 2 - s * 0.35, true],
      [d, w / 2 - s * 0.35, false],
    ] as const) {
      const n = Math.max(2, Math.round(len / (s * 2.1)));
      for (const e of [-1, 1])
        for (let i = 0; i < n; i++) {
          const u = ((i + 0.5) / n - 0.5) * len;
          if (along) this.box(c, x + u, y, z + e * off, s, s, s * 0.7);
          else this.box(c, x + e * off, y, z + u, s * 0.7, s, s);
        }
    }
  }
  /** All of it turned so that the west end looks right (1) or left (-1), its long side in front. */
  turned(q: 1 | -1): Parts {
    return put(this.out, 0, 0, 0, (q * Math.PI) / 2);
  }
  cross(x: number, y: number, z: number, h: number, c: RGB = C.gold): void {
    this.box(c, x, y, z, h * 0.12, h, h * 0.12);
    this.box(c, x, y + h * 0.6, z, h * 0.62, h * 0.12, h * 0.12);
  }
}

const UNIT = box(1, 1, 1);
const GABLE = gable(1, 1, 1);

interface Church {
  /** West end (towards the viewer) and east end of the straight part, and its bays. */
  z0: number;
  z1: number;
  n: number;
  /** Half widths of the high middle and of the whole; heights: aisles, high wall, roof. */
  hw: number;
  aw: number;
  ha: number;
  hn: number;
  rise: number;
  wall: RGB;
  roof: RGB;
  head: Head;
  /** Flying arches with pinnacles, or plain strips. */
  fly?: boolean;
}

/** A church's long body: aisles, high middle, roofs, rows of windows and buttresses. */
function body(m: Yard, o: Church): void {
  const [len, zm] = [o.z0 - o.z1, (o.z0 + o.z1) / 2];
  const lean = Math.min(o.hn - o.ha, 6);
  m.box(o.wall, 0, 0, zm, 2 * o.aw, o.ha, len);
  m.box(o.wall, 0, 0, zm, 2 * o.hw, o.hn, len);
  m.ridge(o.roof, 0, o.hn, zm, 2 * o.hw + 2, len, o.rise, 'z');
  const w = (len / o.n) * 0.42;
  const slope = Math.atan2(lean, o.aw - o.hw);
  for (const s of [-1, 1]) {
    m.out.push(
      part(
        box(1, 1, 1),
        o.roof,
        [((s * (o.aw + o.hw)) / 2) * m.k, (o.ha + lean / 2 - 0.4) * m.k, zm * m.k],
        0,
        [Math.hypot(lean, o.aw - o.hw) * 1.06 * m.k, 0.9 * m.k, len * m.k],
        0,
        -s * slope,
      ),
    );
    const rot = (s * Math.PI) / 2;
    m.row({ n: o.n, w, h: o.ha * 0.6, y: o.ha * 0.26, head: o.head }, s * o.aw, zm, len, rot);
    const y = o.ha + lean;
    m.row({ n: o.n, w, h: (o.hn - y) * 0.86, y, head: o.head }, s * o.hw, zm, len, rot);
    for (let i = 0; i <= o.n; i++) butt(m, o, s * o.aw, o.z1 + (len * i) / o.n, s, 0);
  }
}

/** One buttress standing out along (dx, dz), with its flying arch. */
function butt(m: Yard, o: Church, x: number, z: number, dx: number, dz: number): void {
  const rot = Math.atan2(dx, dz);
  if (!o.fly) {
    m.box(o.wall, x + dx * 0.5, 0, z + dz * 0.5, 1.8, o.ha, 1.6, rot);
    return;
  }
  const top = o.ha + (o.hn - o.ha) * 0.4;
  m.box(o.wall, x + dx * 1.4, 0, z + dz * 1.4, 2, top, 4, rot);
  m.peak(o.wall, x + dx * 1.4, top, z + dz * 1.4, 2.8, 7);
  const run = o.aw - o.hw + 1;
  const up = o.hn - 3 - top;
  const l = Math.hypot(run, up);
  const g = box(1.2, 1.5, l);
  g.rotateX(Math.atan2(up, run));
  m.add(g, o.wall, x - dx * (run / 2 - 1), top + up / 2 - 1.4, z - dz * (run / 2 - 1), rot);
}

/** The rounded east end at z: low ring, high ring, half-cone roof, buttresses around it. */
function apse(m: Yard, o: Church, z: number, n = 12): void {
  m.prism(o.wall, 0, 0, z, o.aw, o.aw, o.ha, n);
  m.prism(o.roof, 0, o.ha, z, o.aw + 0.4, o.hw, 5, n);
  m.prism(o.wall, 0, 0, z, o.hw, o.hw, o.hn, n);
  m.prism(o.roof, 0, o.hn, z, o.hw + 1, 0, o.rise, n);
  const [a, b] = [o.aw * 0.24, o.hw * 0.26];
  m.ring({ w: a, h: o.ha * 0.6, y: o.ha * 0.26, head: o.head }, 0, z, o.aw, n, true);
  m.ring({ w: b, h: o.hn - o.ha - 8, y: o.ha + 6, head: o.head }, 0, z, o.hw, n, true);
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * Math.PI * 2;
    if (Math.cos(t) < 0)
      butt(m, o, Math.sin(t) * o.aw, z + Math.cos(t) * o.aw, Math.sin(t), Math.cos(t));
  }
}

const corners: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/** Chartres: two unequal west towers, transept porches, flying buttresses, a lead roof. */
function chartres(): Parts {
  const m = new Yard(0.0015);
  const wall: RGB = named([222, 210, 178], S.stone);
  const lead: RGB = [122, 138, 142];
  const o: Church = {
    z0: 50,
    z1: -34,
    n: 9,
    hw: 9,
    aw: 18,
    ha: 15,
    hn: 37,
    rise: 14,
    wall,
    roof: lead,
    head: 'point',
    fly: true,
  };
  m.box(C.court, 0, 0, 0, 92, 1.2, 156);
  body(m, o);
  apse(m, { ...o, aw: 22 }, -38);
  m.box(wall, 0, 0, -10, 64, 37, 16);
  m.ridge(lead, 0, 37, -10, 65, 17, 14, 'x');
  const blue: RGB = [54, 70, 124];
  for (const s of [-1, 1]) {
    const rot = (s * Math.PI) / 2;
    m.row({ n: 1, w: 11, h: 11, y: 23, head: 'disc', col: blue }, s * 32, -10, 1, rot);
    m.row({ n: 5, w: 1.6, h: 8, y: 13, head: 'point', col: blue }, s * 32, -10, 12, rot);
    m.box(wall, s * 35, 0, -10, 6, 8, 18);
    for (const z of [-16, -10, -4]) {
      m.ridge(lead, s * 35, 8, z, 6.4, 6, 4, 'x');
      m.row({ n: 1, w: 3.6, h: 7, y: 0, head: 'point', col: DEEP }, s * 38, z, 1, rot);
    }
    for (const z of [-18, -2]) {
      m.box(wall, s * 31, 0, z, 4, 42, 4);
      m.peak(wall, s * 31, 42, z, 4.6, 9);
    }
  }
  // The west front between its towers.
  m.box(wall, 0, 0, 56, 18, 46, 14);
  m.row({ n: 1, w: 12, h: 12, y: 26, head: 'disc', col: blue }, 0, 63, 1, 0);
  m.row({ n: 3, w: 2.6, h: 10, y: 12.5, head: 'point', col: blue }, 0, 63, 13, 0);
  m.row({ n: 3, w: 3.8, h: 8, y: 1, head: 'point', col: DEEP }, 0, 63, 15, 0);
  for (const [x, h] of [
    [16, 47],
    [-16, 52],
  ] as const) {
    m.box(wall, x, 0, 56, 16, h, 16);
    for (const y of [20, 34]) m.box(wall, x, y, 56, 17, 1.2, 17);
    m.round4(
      [
        { n: 2, w: 3, h: 10, y: 8, head: 'point', over: 0.8 },
        { n: 2, w: 3, h: 9, y: 23, head: 'point', over: 0.8 },
        { n: 2, w: 3.6, h: h - 38, y: 36.4, head: 'point', over: 0.8 },
      ],
      x,
      56,
      16,
    );
    for (const [a, b] of corners) m.peak(wall, x + a * 6.8, h, 56 + b * 6.8, 3, 11);
  }
  m.prism(wall, 16, 47, 56, 7.4, 7, 9, 8);
  m.ring({ w: 2.4, h: 7, y: 48, head: 'point' }, 16, 56, 7.4, 8);
  m.prism(wall, 16, 56, 56, 7.8, 0, 50, 8);
  m.prism(lead, -16, 52, 56, 9, 0, 27, 4);
  m.cross(16, 105, 56, 6);
  m.cross(-16, 78, 56, 5);
  return m.turned(1);
}

/** Durham: three square battlemented towers, round arches, the Galilee chapel and the cloister. */
function durham(): Parts {
  const m = new Yard(0.0014);
  const wall: RGB = named([190, 158, 112], S.stone);
  const lead: RGB = [108, 118, 126];
  const o: Church = {
    z0: 56,
    z1: -62,
    n: 14,
    hw: 7,
    aw: 13,
    ha: 13,
    hn: 24,
    rise: 6,
    wall,
    roof: lead,
    head: 'round',
  };
  m.box(C.grass, 8, 0, 0, 100, 1.4, 168);
  body(m, o);
  // The eastern chapel across the end, the transept.
  m.box(wall, 0, 0, -66, 42, 24, 11);
  m.ridge(lead, 0, 24, -66, 43, 12, 4, 'x');
  m.round4([{ n: 6, w: 2.8, h: 14, y: 4, head: 'point' }], 0, -66, 42, 11, [2]);
  m.box(wall, 0, 0, -10, 56, 24, 14);
  m.ridge(lead, 0, 24, -10, 57, 15, 6, 'x');
  m.round4(
    [
      { n: 2, w: 2.6, h: 6, y: 4 },
      { n: 2, w: 3, h: 9, y: 13 },
    ],
    0,
    -10,
    56,
    14,
    [1, 3],
  );
  const tower = (x: number, z: number, w: number, h: number, rows: readonly Row[], s: number) => {
    m.box(wall, x, 0, z, w, h, w);
    m.round4(rows, x, z, w);
    for (const r of rows) m.box(wall, x, r.y + r.h + 1, z, w + 1, 1, w + 1);
    m.teeth(wall, x, h, z, w + 1, w + 1, s);
    for (const [a, b] of corners) m.peak(wall, x + (a * w) / 2, h, z + (b * w) / 2, 2.6, 7);
  };
  tower(
    0,
    -10,
    16,
    66,
    [
      { n: 2, w: 3.6, h: 12, y: 32, over: 0.8 },
      { n: 2, w: 3.6, h: 13, y: 49, over: 0.8 },
    ],
    2.4,
  );
  for (const s of [-1, 1])
    tower(
      s * 14,
      54,
      13,
      43,
      [
        { n: 2, w: 2.2, h: 5, y: 5 },
        { n: 3, w: 2, h: 5, y: 14 },
        { n: 3, w: 2, h: 5, y: 22.6 },
        { n: 2, w: 3.2, h: 9, y: 30.4, over: 0.8 },
      ],
      2.2,
    );
  m.row({ n: 1, w: 8, h: 12, y: 10.5, head: 'point' }, 0, 56, 1, 0);
  m.box(wall, 0, 0, 67, 30, 9, 14);
  m.box(lead, 0, 9, 67, 29, 0.6, 13);
  m.teeth(wall, 0, 9, 67, 30, 14, 1.8);
  m.round4([{ n: 5, w: 2.4, h: 5.4, y: 2, head: 'point' }], 0, 67, 30, 14, [0, 1, 3]);
  // The monks' cloister on the south side.
  for (const [x, z, w, d] of [
    [35, 12, 44, 5],
    [35, 52, 44, 8],
    [55, 32, 8, 46],
  ] as const) {
    m.box(wall, x, 0, z, w, 9, d);
    m.ridge(lead, x, 9, z, w + 1, d + 1, 4, w > d ? 'x' : 'z');
  }
  m.row({ n: 8, w: 2.4, h: 5, y: 2 }, 35, 14.5, 38, 0);
  return [
    ...m.turned(1),
    ...treeOf(0.05, 0.05, 0.026),
    ...treeOf(-0.02, 0.054, 0.03),
    ...treeOf(-0.08, 0.05, 0.024),
  ];
}

/** Lincoln: the broad arcaded screen, three lead spires, the middle one the tallest of its time. */
function lincoln(): Parts {
  const m = new Yard(0.00112);
  const wall: RGB = named([228, 214, 182], S.stone);
  const lead: RGB = [118, 130, 142];
  const o: Church = {
    z0: 62,
    z1: -80,
    n: 14,
    hw: 7,
    aw: 14,
    ha: 13,
    hn: 25,
    rise: 10,
    wall,
    roof: lead,
    head: 'point',
    fly: true,
  };
  m.box(C.court, 0, 0, 0, 84, 1.2, 182);
  body(m, o);
  m.row({ n: 1, w: 8, h: 17, y: 5, head: 'point' }, 0, -80, 1, Math.PI);
  for (const [z, w, d] of [
    [-4, 68, 17],
    [-48, 50, 11],
  ] as const) {
    m.box(wall, 0, 0, z, w, 25, d);
    m.ridge(lead, 0, 25, z, w + 1, d + 1, 10, 'x');
    m.round4([{ n: 3, w: 2.2, h: 15, y: 5, head: 'point' }], 0, z, w, d, [1, 3]);
  }
  const spire = (x: number, z: number, w: number, h: number, sh: number, rows: readonly Row[]) => {
    m.box(wall, x, 0, z, w, h, w);
    m.round4(rows, x, z, w);
    m.box(wall, x, h, z, w + 1.2, 1.6, w + 1.2);
    m.box(wall, x, rows[0]!.y - 2.6, z, w + 1, 1.2, w + 1);
    m.prism(lead, x, h + 1.6, z, w * 0.52, 0, sh, 8);
    for (const [a, b] of corners) {
      m.prism(wall, x + (a * w) / 2, h - 5, z + (b * w) / 2, 1.8, 1.8, 10, 6);
      m.prism(lead, x + (a * w) / 2, h + 5, z + (b * w) / 2, 2.2, 0, 13, 6);
    }
    m.cross(x, h + sh, z, 8);
  };
  spire(0, -4, 18, 82, 76, [
    { n: 2, w: 4, h: 25, y: 53, head: 'point', over: 0.8 },
    { n: 3, w: 2.6, h: 9, y: 38, head: 'point' },
  ]);
  for (const s of [-1, 1])
    spire(s * 14, 62, 13, 61, 34, [
      { n: 2, w: 3, h: 18, y: 40, head: 'point', over: 0.8 },
      { n: 2, w: 2, h: 7, y: 29, head: 'point' },
    ]);
  // The screen, its three great recesses and rows of blind arches.
  m.box(wall, 0, 0, 75, 54, 28, 8);
  m.box(lead, 0, 28, 74, 53, 0.8, 7);
  m.ridge(lead, 0, 28, 74, 13, 9, 11, 'z');
  const f = 79;
  m.row({ n: 1, w: 9.6, h: 25, y: 1, head: 'point', col: DEEP }, 0, f, 1, 0);
  for (const s of [-1, 1]) {
    m.row({ n: 1, w: 5.4, h: 17, y: 1, col: DEEP }, s * 9.6, f, 1, 0);
    for (const y of [3, 9.6, 16]) m.row({ n: 6, w: 1.4, h: 5, y, col: DEEP }, s * 19.6, f, 13, 0);
    m.prism(wall, s * 27, 0, 75, 4.4, 4.4, 32, 8);
    m.prism(lead, s * 27, 32, 75, 4.8, 0, 14, 8);
  }
  m.row({ n: 16, w: 1.5, h: 4, y: 22.6, col: DEEP }, 0, f, 34, 0);
  // The ten-sided chapter house.
  m.prism(wall, -34, 0, -34, 11, 11, 16, 10);
  m.ring({ w: 3, h: 10, y: 4, head: 'point' }, -34, -34, 11, 10);
  m.prism(lead, -34, 16, -34, 12, 0, 20, 10);
  return m.turned(1);
}

/** Cologne: the high choir alone, the low nave, and the great tower's stump with its crane. */
function cologne(): Parts {
  const m = new Yard(0.00145);
  const wall: RGB = named([158, 148, 140], S.stone);
  const slate: RGB = named([84, 92, 106], S.slate);
  const o: Church = {
    z0: -8,
    z1: -44,
    n: 5,
    hw: 8,
    aw: 21,
    ha: 18,
    hn: 45,
    rise: 17,
    wall,
    roof: slate,
    head: 'point',
    fly: true,
  };
  m.box(C.court, 0, 0, 0, 86, 1.2, 160);
  body(m, o);
  apse(m, o, -46, 14);
  // The wall that closed the choir, a ridge turret, the unfinished transept.
  m.box(wall, 0, 0, -5, 19, 52, 5);
  m.ridge(wall, 0, 52, -5, 19, 5, 11, 'z');
  m.prism(slate, 0, 58, -28, 2, 2, 7, 6);
  m.prism(slate, 0, 65, -28, 2.6, 0, 16, 6);
  m.cross(0, 60, -46, 9);
  m.box(wall, 0, 0, -1, 64, 24, 14);
  for (const s of [-1, 1])
    m.row({ n: 1, w: 6, h: 18, y: 4, head: 'point' }, s * 32, -1, 1, (s * Math.PI) / 2);
  m.row({ n: 2, w: 4, h: 14, y: 6, head: 'point', over: 1 }, 0, 6, 50, 0);
  // The nave, roofed over low down until its vaults should be built.
  const nave = 52;
  m.box(wall, 0, 0, 31, nave - 8, 14, 50);
  for (const x of [-15, 0, 15]) m.ridge(C.tile, x, 14, 31, 15, 50, 8, 'z');
  for (const s of [-1, 1])
    m.row({ n: 6, w: 3.6, h: 9, y: 3, head: 'point' }, s * 22, 31, 48, (s * Math.PI) / 2);
  // The south tower, 56 m, and the start of its northern twin.
  m.box(wall, -20, 0, 62, 26, 9, 26);
  m.round4([{ n: 2, w: 5, h: 7, y: 1, head: 'point', col: DEEP }], -20, 62, 26, 26, [0, 3]);
  m.box(wall, 20, 0, 62, 28, 56, 28);
  m.round4(
    [
      { n: 2, w: 6.4, h: 19, y: 3, head: 'point', over: 0.86 },
      { n: 2, w: 6.4, h: 24, y: 27, head: 'point', over: 0.86 },
    ],
    20,
    62,
    28,
  );
  for (const y of [23.6, 53.4]) m.box(wall, 20, y, 62, 30, 1.8, 30);
  for (let q = 0; q < 4; q++)
    for (const u of [-14, 0, 14]) {
      const t = (q * Math.PI) / 2;
      const [x, z] = [
        20 + Math.sin(t) * 15 + Math.cos(t) * u,
        62 + Math.cos(t) * 15 - Math.sin(t) * u,
      ];
      m.box(wall, x, 0, z, 3.4, 52, 3.4);
      m.peak(wall, x, 52, z, 4, 10);
    }
  m.box(wall, 0, 0, 72, 14, 12, 4);
  m.row({ n: 1, w: 8, h: 10, y: 1, head: 'point', col: DEEP }, 0, 74, 1, 0);
  // The crane.
  m.box(C.wood, 20, 56, 62, 9, 11, 9);
  m.peak(slate, 20, 67, 62, 13, 13);
  const arm = box(2.4, 2.4, 40);
  arm.rotateX(-0.62);
  m.add(arm, C.wood, 4, 72, 62, -Math.PI / 2);
  m.box(C.wood, -12, 48, 62, 0.9, 35, 0.9);
  m.box(C.pale, -12, 44, 62, 5, 4, 4);
  return m.turned(-1);
}

/** Florence: the ribbed red dome on its drum, three tribunes, the bell tower and the baptistery. */
function florence(): Parts {
  const m = new Yard(0.00128);
  const wall: RGB = named([232, 224, 206], S.plaster);
  const tile: RGB = named([180, 88, 56], S.tiles);
  const green: RGB = [92, 120, 102];
  const pink: RGB = [206, 154, 140];
  m.box(C.court, 0, 0, 2, 104, 1, 206);
  // Nave and aisles with panels of green marble.
  m.box(wall, 0, 0, 34, 41, 24, 84);
  m.box(wall, 0, 0, 34, 20, 40, 84);
  m.ridge(tile, 0, 40, 34, 22, 84, 6, 'z');
  m.ridge(tile, 0, 24, 34, 43, 84, 12, 'z');
  const lattice = (
    x: number,
    z: number,
    len: number,
    h: number,
    y: number,
    n: number,
    rot: number,
  ) => {
    m.row({ n, w: (len / n) * 0.74, h, y, head: 'flat', col: green }, x, z, len, rot);
    const e = 0.4;
    m.row(
      { n, w: (len / n) * 0.54, h: h - 2.4, y: y + 1.2, head: 'flat', col: wall },
      x + Math.sin(rot) * e,
      z + Math.cos(rot) * e,
      len,
      rot,
    );
  };
  for (const s of [-1, 1]) {
    const rot = (s * Math.PI) / 2;
    lattice(s * 20.5, 34, 82, 18, 3, 12, rot);
    m.row({ n: 4, w: 3, h: 14, y: 5, head: 'point' }, s * 21.4, 34, 82, rot);
    m.row({ n: 4, w: 5, h: 5, y: 33.4, head: 'disc' }, s * 10, 34, 82, rot);
  }
  m.box(wall, 0, 0, 77, 42, 26, 3);
  m.box(wall, 0, 26, 77, 21, 16, 3);
  m.ridge(wall, 0, 42, 77, 21, 3, 5, 'z');
  lattice(0, 78.5, 40, 20, 2, 6, 0);
  m.row({ n: 3, w: 4.6, h: 12, y: 1, head: 'point', col: DEEP }, 0, 79.6, 32, 0);
  m.row({ n: 1, w: 9, h: 9, y: 29, head: 'disc' }, 0, 78.6, 1, 0);
  // Tribunes to the south, east and north, with half domes.
  const zc = -36;
  for (const [x, z] of [
    [26, 0],
    [-26, 0],
    [0, -26],
  ] as const) {
    m.prism(wall, x, 0, zc + z, 19, 19, 27, 8);
    m.ring({ w: 10, h: 21, y: 3, head: 'flat', col: green }, x, zc + z, 19, 8);
    m.ring({ w: 7.4, h: 18, y: 4.4, head: 'flat', col: wall }, x, zc + z, 19.5, 8);
    m.ring({ w: 3, h: 15, y: 5.6, head: 'point' }, x, zc + z, 20, 8);
    m.prism(pink, x, 26.4, zc + z, 20, 20, 1.6, 8);
    m.prism(tile, x, 28, zc + z, 18.4, 13, 8, 8);
    m.prism(tile, x, 36, zc + z, 13, 0, 5, 8);
  }
  m.prism(wall, 0, 0, zc, 28, 28, 54, 8);
  m.ring({ w: 17, h: 13, y: 39.6, head: 'flat', col: green }, 0, zc, 28, 8);
  m.ring({ w: 14.4, h: 10.6, y: 40.8, head: 'flat', col: wall }, 0, zc, 28.4, 8);
  m.ring({ w: 8.4, h: 8.4, y: 41.8, head: 'disc' }, 0, zc, 29, 8);
  m.prism(pink, 0, 53.4, zc, 29.4, 29.4, 2, 8);
  // The dome, a little taller than wide, and its white ribs.
  const R = (u: number): number => 27.4 * Math.sqrt(1 - Math.min(1, u) ** 1.95);
  const N = 9;
  const H = 36;
  for (let i = 0; i < N; i++)
    m.prism(tile, 0, 55.4 + (H * i) / N, zc, R(i / N), Math.max(5, R((i + 1) / N)), H / N, 8);
  for (let q = 0; q < 8; q++) {
    const t = ((q + 0.5) / 8) * Math.PI * 2;
    for (let i = 0; i < N; i++) {
      const [r0, r1] = [R(i / N), Math.max(5, R((i + 1) / N))];
      const dy = H / N;
      const g = box(1.7, Math.hypot(r0 - r1, dy) * 1.05, 1.4);
      g.rotateX(-Math.atan2(r0 - r1, dy));
      m.add(g, C.lime, Math.sin(t) * r0, 55.4 + dy * i, zc + Math.cos(t) * r0, t);
    }
  }
  m.prism(wall, 0, 90.6, zc, 6.4, 6.4, 1.8, 8);
  m.prism(wall, 0, 92, zc, 4, 4, 11, 8);
  m.ring({ w: 1.8, h: 8.6, y: 93.4 }, 0, zc, 4, 8);
  m.prism(wall, 0, 103, zc, 5, 0, 9, 8);
  m.add(new THREE.IcosahedronGeometry(1.8, 1), C.gold, 0, 113, zc);
  m.cross(0, 114, zc, 6);
  // Giotto's bell tower.
  const [bx, bz] = [32, 70];
  m.box(wall, bx, 0, bz, 14.6, 84, 14.6);
  const storey = (y: number, h: number, win?: Row): void => {
    m.round4([{ n: 1, w: 12.6, h, y, head: 'flat', col: green }], bx, bz, 14.6);
    m.round4([{ n: 1, w: 10.8, h: h - 1.8, y: y + 0.9, head: 'flat', col: wall }], bx, bz, 15.2);
    if (win) m.round4([win], bx, bz, 15.8);
    m.box(pink, bx, y + h + 0.2, bz, 15.8, 1.4, 15.8);
  };
  storey(1.4, 10);
  storey(13.4, 10);
  storey(26, 14, { n: 2, w: 2.4, h: 10, y: 27.6, head: 'point', over: 0.6 });
  storey(42.4, 14, { n: 2, w: 2.4, h: 10, y: 44, head: 'point', over: 0.6 });
  storey(58.6, 22, { n: 3, w: 2.4, h: 16, y: 61, head: 'point', over: 0.7 });
  m.box(wall, bx, 82, bz, 17.6, 3, 17.6);
  m.peak(tile, bx, 85, bz, 14, 4);
  // The baptistery before the doors.
  m.prism(wall, -6, 0, 98, 15, 15, 20, 8);
  m.ring({ w: 9.4, h: 7, y: 2, head: 'flat', col: green }, -6, 98, 15, 8);
  m.ring({ w: 7.8, h: 5.6, y: 2.7, head: 'flat', col: wall }, -6, 98, 15.4, 8);
  m.ring({ w: 9.4, h: 7, y: 11, head: 'flat', col: green }, -6, 98, 15, 8);
  m.ring({ w: 7.8, h: 5.6, y: 11.7, head: 'flat', col: wall }, -6, 98, 15.4, 8);
  m.prism(C.lime, -6, 20, 98, 15, 0, 12, 8);
  m.prism(wall, -6, 30, 98, 2, 2, 5, 8);
  return m.turned(-1);
}

/** A turned shape with clear edges, from [radius, height] points. */
function turnedShape(
  pts: readonly (readonly [number, number])[],
  seg: number,
): THREE.BufferGeometry {
  const g = new THREE.LatheGeometry(
    pts.map(([x, y]) => new THREE.Vector2(x, y)),
    seg,
  ).toNonIndexed();
  g.computeVertexNormals();
  return g;
}

/**
 * Hagia Sophia: the great dome between two half domes, its buttresses, the arcaded court. As a mosque
 * it has no cross, and the brick minaret at its south-east corner, the one that is usually given to
 * the years soon after 1453 ([U] model knowledge - needs verification; the other three are later).
 */
function hagiaSophia(mosque = false): Parts {
  const m = new Yard(0.00172);
  const wall: RGB = named([212, 170, 146], S.plaster);
  const rose: RGB = named([190, 138, 114], S.plaster);
  const lead: RGB = [132, 144, 158];
  m.box(C.court, -22, 0, 0, 168, 1.2, 92);
  m.box(wall, 0, 0, 0, 78, 23, 72);
  m.box(lead, 0, 23, 0, 79, 1, 73);
  m.round4(
    [
      { n: 11, w: 3, h: 7, y: 3 },
      { n: 11, w: 3, h: 6, y: 14 },
    ],
    0,
    0,
    78,
    72,
  );
  m.prism(wall, 41, 0, 0, 9, 9, 22, 6);
  m.prism(lead, 41, 22, 0, 9.6, 0, 5, 6);
  // The high block with a great windowed arch north and south.
  m.box(wall, 0, 23, 0, 40, 21, 42);
  m.box(lead, 0, 44, 0, 41, 0.8, 43);
  for (const s of [-1, 1]) {
    const rot = s > 0 ? 0 : Math.PI;
    m.row({ n: 1, w: 25, h: 18, y: 24.6, col: C.lime }, 0, s * 21, 1, rot);
    m.row({ n: 1, w: 23, h: 16.6, y: 24.8, col: rose }, 0, s * 21.4, 1, rot);
    m.row({ n: 7, w: 1.9, h: 5, y: 26 }, 0, s * 21.8, 22, rot);
    m.row({ n: 5, w: 1.9, h: 5, y: 33 }, 0, s * 21.8, 15, rot);
    for (const x of [-21, 21]) {
      m.box(rose, x, 0, s * 28, 10, 38, 20);
      m.ridge(lead, x, 38, s * 28, 11, 21, 3.4, 'z');
      m.row({ n: 1, w: 2.6, h: 7, y: 26 }, x, s * 38, 1, rot);
      m.row({ n: 1, w: 2.6, h: 7, y: 12 }, x, s * 38, 1, rot);
    }
    // Half domes east and west with their smaller companions.
    m.prism(wall, s * 20, 23, 0, 17.4, 17.4, 8, 18);
    m.ring({ w: 2.4, h: 5, y: 25 }, s * 20, 0, 17.4, 18);
    m.dome(lead, s * 20, 31, 0, 17, 13, 22);
    for (const z of [-14, 14]) {
      m.prism(wall, s * 32, 23, z, 8, 8, 3, 14);
      m.dome(lead, s * 32, 26, z, 8, 6.4, 14);
    }
  }
  m.prism(wall, 0, 44, 0, 19.4, 18.6, 7, 28);
  m.ring({ w: 2, h: 4.6, y: 45.4 }, 0, 0, 19.2, 28);
  m.prism(lead, 0, 51, 0, 19.2, 18.2, 0.8, 28);
  m.dome(lead, 0, 51.6, 0, 18, 12.4, 28);
  if (mosque) {
    m.prism(C.gold, 0, 63.4, 0, 0.7, 0.2, 5, 6);
    m.box(rose, 41, 0, 41, 9, 24, 9);
    m.prism(rose, 41, 24, 41, 3.6, 3.1, 30, 12);
    m.prism(rose, 41, 46, 41, 5, 5, 1.8, 12);
    m.prism(lead, 41, 54, 41, 3.8, 0, 13, 12);
  } else m.cross(0, 63.4, 0, 9);
  // The narthex, the court before it, and Justinian's column with its rider.
  m.box(wall, -45, 0, 0, 12, 15, 70);
  m.box(lead, -45, 15, 0, 13, 0.8, 71);
  m.box(wall, -103, 0, 0, 6, 9, 62);
  m.row({ n: 9, w: 4, h: 6.6, y: 1.2, col: DEEP }, -106, 0, 60, -Math.PI / 2);
  for (const s of [-1, 1]) {
    m.box(wall, -78, 0, s * 28, 54, 9, 6);
    m.ridge(C.tile, -78, 9, s * 28, 54, 7, 2.4, 'x');
    m.row({ n: 8, w: 4, h: 6.6, y: 1.2, col: DEEP }, -78, s * 31, 52, s > 0 ? 0 : Math.PI);
    m.row({ n: 8, w: 4, h: 6.6, y: 1.2, col: DEEP }, -78, s * 25, 48, s > 0 ? Math.PI : 0);
  }
  m.ridge(C.tile, -103, 9, 0, 7, 62, 2.4, 'z');
  m.prism(C.pale, -78, 1, 0, 6, 6, 2, 8);
  for (let i = 0; i < 3; i++) m.box(C.pale, -52, i * 2.4, 42, 15 - i * 3.6, 2.4, 15 - i * 3.6);
  m.prism(C.red, -52, 7, 42, 2.7, 2.4, 42, 10);
  m.box(C.pale, -52, 49, 42, 7, 2.4, 7);
  m.box(C.copper, -52, 54, 42, 7, 3, 2.4);
  for (const x of [-55, -49]) m.box(C.copper, x, 51.4, 42, 1.2, 3.4, 1.6);
  m.box(C.copper, -48.4, 56, 42, 1.6, 4, 1.4);
  m.box(C.copper, -52, 57, 42, 1.8, 5, 2);
  return m.out;
}

/** Córdoba: nineteen long roofs side by side, the court of orange trees, the square minaret. */
function cordoba(): Parts {
  const m = new Yard(0.00108);
  const wall: RGB = named([206, 176, 128], S.stone);
  const pale: RGB = named([228, 206, 164], S.stone);
  const red: RGB = [176, 74, 52];
  const tile: RGB = named([166, 104, 76], S.tiles);
  const [W, Z0, Z1, Zc] = [130, 90, 32, -88];
  m.box(C.court, 0, 0, 1, W + 14, 1.4, 192);
  // The prayer hall under its roofs, and the open arches towards the court.
  const mid = (Z1 + Zc) / 2;
  m.box(wall, 0, 0, mid, W, 13, Z1 - Zc);
  const step = W / 19;
  for (let i = 0; i < 19; i++)
    m.ridge(tile, (i - 9) * step, 13, mid, step * 0.94, Z1 - Zc - 3, 4.6, 'z');
  m.row({ n: 19, w: 5.8, h: 10.6, y: 1.2, col: red }, 0, Z1, W, 0);
  m.row({ n: 19, w: 4.6, h: 9.2, y: 1.2, col: pale }, 0, Z1 + 0.4, W, 0);
  m.row({ n: 19, w: 3.6, h: 8, y: 1.2 }, 0, Z1 + 0.8, W, 0);
  // Buttressed outer walls with stepped battlements and striped gates.
  for (const s of [-1, 1]) {
    const rot = (s * Math.PI) / 2;
    m.box(wall, (s * W) / 2, 0, 1, 4, 16, Z0 - Zc + 4);
    for (let i = 0; i < 12; i++) m.box(pale, s * (W / 2 + 2.6), 0, Zc + 6 + i * 15.2, 4, 17, 4);
    for (let i = 0; i < 6; i++) {
      const z = Zc + 13.6 + i * 15.2 * (i > 3 ? 1.2 : 1);
      m.row({ n: 1, w: 7, h: 11, y: 1, col: red }, s * (W / 2 + 2), z, 1, rot);
      m.row({ n: 1, w: 5.4, h: 9.4, y: 1, col: pale }, s * (W / 2 + 2.4), z, 1, rot);
      m.row({ n: 1, w: 3.6, h: 7.4, y: 1, col: DEEP }, s * (W / 2 + 2.8), z, 1, rot);
    }
    m.box(wall, 0, 0, s > 0 ? Z0 : Zc, W, 16, 4);
  }
  m.teeth(pale, 0, 16, 1, W + 4, Z0 - Zc + 4, 3);
  for (let i = 0; i < 10; i++) if (i !== 6) m.box(pale, (i - 4.5) * 14, 0, Z0 + 2.4, 4, 17, 4);
  // Arcades on the other sides of the court.
  m.box(wall, 0, 0, Z0 - 6, W - 4, 11, 9);
  m.ridge(tile, 0, 11, Z0 - 6, W - 4, 10, 3, 'x');
  m.row({ n: 17, w: 4.6, h: 8, y: 1.2 }, 0, Z0 - 10.5, W - 20, Math.PI);
  for (const s of [-1, 1]) {
    m.box(wall, s * (W / 2 - 6), 0, 61, 9, 11, 58);
    m.ridge(tile, s * (W / 2 - 6), 11, 61, 10, 58, 3, 'z');
    m.row({ n: 8, w: 4.6, h: 8, y: 1.2 }, s * (W / 2 - 10.5), 59, 46, (-s * Math.PI) / 2);
  }
  // Lantern domes over the bays before the mihrab.
  for (const [x, z, r] of [
    [27, -78, 6.6],
    [14, -78, 5],
    [40, -78, 5],
    [27, -34, 6],
  ] as const) {
    m.prism(pale, x, 12, z, r, r, 10, 8);
    m.ring({ w: r * 0.4, h: 4, y: 17 }, x, z, r, 8);
    m.prism(tile, x, 22, z, r * 1.16, 0, 5.4, 8);
  }
  // The minaret, its upper stage and gilded balls.
  const [tx, tz] = [21, 88];
  const horse: Row = { n: 2, w: 2.6, h: 6, y: 0, over: 0.8 };
  m.box(wall, tx, 0, tz, 14, 46, 14);
  m.round4(
    [12, 24, 35].map((y) => ({ ...horse, w: 4, h: 7.4, y, col: red })),
    tx,
    tz,
    14,
  );
  m.round4(
    [12, 24, 35].map((y) => ({ ...horse, y: y + 0.2 })),
    tx,
    tz,
    14.8,
  );
  m.box(pale, tx, 21, tz, 14.8, 1.2, 14.8);
  m.box(pale, tx, 45, tz, 15.4, 1.6, 15.4);
  m.teeth(pale, tx, 46.6, tz, 15, 15, 2.4);
  m.box(wall, tx, 46, tz, 8, 13, 8);
  m.round4([{ n: 1, w: 3, h: 7, y: 49 }], tx, tz, 8);
  m.dome(pale, tx, 59, tz, 4, 4, 10);
  for (const [y, q] of [
    [65, 2.2],
    [69, 1.7],
    [72, 1.2],
  ] as const)
    m.add(new THREE.IcosahedronGeometry(q, 1), C.gold, tx, y, tz);
  // Orange trees in rows and the basin.
  m.prism(C.pale, -16, 1, 58, 8, 8, 2, 8);
  m.prism(WATER, -16, 1.2, 58, 6.6, 6.6, 2.2, 8);
  const trees: Parts = [];
  for (let i = 0; i < 6; i++)
    for (let k = 0; k < 2; k++) trees.push(...treeOf((i - 2.5) * 0.0178, 0.047 + k * 0.028, 0.015));
  return [...m.out, ...trees];
}

/** Seville: the brick minaret with its lattice panels and four gilded spheres, by its mosque. */
function giralda(): Parts {
  const m = new Yard(0.0018);
  const brick: RGB = named([196, 142, 98], S.brick);
  const pale: RGB = [226, 196, 150];
  const dark: RGB = [142, 92, 62];
  const tile: RGB = named([162, 100, 76], S.tiles);
  m.box(C.court, 0, 0, -18, 122, 1, 82);
  // The mosque behind: hall with many roofs to the left, its court to the right.
  m.box(brick, -30, 0, -26, 56, 11, 56);
  for (let i = 0; i < 7; i++) m.ridge(tile, -30, 11, -50 + i * 8, 55, 7.6, 3.6, 'x');
  for (const [x, z, w, d] of [
    [29, 0, 58, 5],
    [29, -52, 58, 5],
    [57, -26, 5, 56],
  ] as const) {
    m.box(brick, x, 0, z, w, 10, d);
    m.teeth(pale, x, 10, z, w, d, 1.7);
  }
  for (const z of [2.5, -2.5])
    m.row({ n: 7, w: 4, h: 7, y: 1, col: DEEP }, 32, z, 48, z > 0 ? 0 : Math.PI);
  m.row({ n: 6, w: 4, h: 7, y: 1, col: DEEP }, 59.5, -26, 50, Math.PI / 2);
  m.teeth(pale, -30, 11, -26, 57, 57, 1.7);
  m.row({ n: 6, w: 3.4, h: 7, y: 1, col: DEEP }, -33, 2, 44, 0);
  m.prism(C.pale, 30, 0.6, -26, 5, 5, 1.6, 8);
  m.prism(WATER, 30, 0.8, -26, 4, 4, 1.7, 8);
  // The shaft: 13.6 m wide, 51 m to the walk.
  const [z, w] = [8, 14.6];
  m.box(brick, 0, 0, z, w, 51, w);
  for (const [y0, h] of [
    [16, 14],
    [31.4, 14],
  ] as const)
    for (let q = 0; q < 4; q++) {
      const t = (q * Math.PI) / 2;
      const [sx, sz] = [Math.sin(t), Math.cos(t)];
      for (const u of [-4.9, 4.9]) {
        const [x, zz] = [sx * (w / 2) + sz * u, z + sz * (w / 2) - sx * u];
        m.row({ n: 1, w: 4, h, y: y0, head: 'flat', col: pale }, x, zz, 1, t);
        for (let i = 0; i < 5; i++)
          m.row(
            { n: 2, w: 1.7, h: 2.5, y: y0 + 0.4 + i * 2.7, head: 'lozenge', col: dark },
            x + sx * 0.3,
            zz + sz * 0.3,
            4,
            t,
          );
      }
    }
  m.round4(
    [
      ...[17, 24.4, 32.4, 39.6].flatMap((y): Row[] => [{ n: 1, w: 4.2, h: 5.8, y, col: pale }]),
      { n: 1, w: 2, h: 4, y: 6 },
      { n: 7, w: 1.5, h: 3.2, y: 46.4, col: dark },
    ],
    0,
    z,
    w,
  );
  m.round4(
    [17, 24.4, 32.4, 39.6].map((y) => ({ n: 2, w: 1.4, h: 4.6, y: y + 0.4, over: 0.26 })),
    0,
    z,
    w + 0.6,
  );
  for (const y of [14.4, 30.2, 50]) m.box(pale, 0, y, z, w + 0.8, 1, w + 0.8);
  m.teeth(pale, 0, 51, z, w + 0.6, w + 0.6, 2);
  // The lantern and the spheres.
  m.box(brick, 0, 51, z, 7.8, 14, 7.8);
  m.round4(
    [
      { n: 1, w: 2.4, h: 5, y: 52 },
      { n: 3, w: 1.6, h: 4.4, y: 59, col: dark },
    ],
    0,
    z,
    7.8,
  );
  m.box(pale, 0, 64.4, z, 8.6, 0.8, 8.6);
  m.teeth(pale, 0, 65, z, 8.4, 8.4, 1.4);
  m.dome(brick, 0, 65, z, 3.4, 3.6, 12);
  let y = 70.4;
  for (const q of [3, 2.5, 1.9, 1.3]) {
    m.add(new THREE.IcosahedronGeometry(q, 2), C.gold, 0, y, z);
    y += q * 1.72;
  }
  m.box(C.gold, 0, y - 1, z, 0.4, 3, 0.4);
  const trees: Parts = [];
  for (const [x, zz] of [
    [0.03, -0.022],
    [0.03, -0.07],
    [0.078, -0.022],
    [0.078, -0.07],
  ] as const)
    trees.push(...treeOf(x, zz, 0.018));
  return [...m.out, ...trees];
}

/** Bruges: the tall bell tower rising from the middle of its market hall. */
function belfry(): Parts {
  const m = new Yard(0.0016);
  const brick: RGB = named([176, 116, 78], S.brick);
  const pale: RGB = named([222, 200, 158], S.stone);
  const slate: RGB = named([88, 96, 110], S.slate);
  m.box(C.court, 0, 0, 4, 104, 1, 84);
  // Four wings round a yard.
  for (const [x, z, w, d] of [
    [0, 14, 84, 11],
    [0, -26, 84, 10],
    [-37, -6, 10, 40],
    [37, -6, 10, 40],
  ] as const) {
    m.box(brick, x, 0, z, w, 15, d);
    m.ridge(slate, x, 15, z, w + 1, d + 1, 8, w > d ? 'x' : 'z');
  }
  m.round4(
    [
      { n: 10, w: 3, h: 5.4, y: 8, head: 'point' },
      { n: 10, w: 4, h: 6, y: 1, head: 'point', col: DEEP },
    ],
    0,
    -5.75,
    84,
    50.5,
  );
  for (const [a, b] of corners) {
    m.prism(brick, a * 42, 0, -5.75 + b * 25, 2.6, 2.6, 19, 6);
    m.prism(slate, a * 42, 19, -5.75 + b * 25, 3.2, 0, 9, 6);
  }
  const z = 12;
  const lift = (y: number, h: number, w: number, rows: readonly Row[], cap: number) => {
    m.box(brick, 0, y, z, w, h, w);
    m.round4(rows, 0, z, w);
    m.box(pale, 0, y + h, z, w + 1.4, 1.4, w + 1.4);
    m.teeth(pale, 0, y + h + 1.4, z, w + 1.4, w + 1.4, 1.7);
    for (const [a, b] of corners) {
      m.prism(brick, (a * w) / 2, y + h - 7, z + (b * w) / 2, 2, 2, 12, 6);
      m.prism(slate, (a * w) / 2, y + h + 5, z + (b * w) / 2, 2.6, 0, cap, 6);
    }
  };
  lift(
    0,
    33,
    18,
    [
      { n: 1, w: 5.4, h: 8, y: 1, head: 'point', col: DEEP },
      { n: 2, w: 3.6, h: 11, y: 12.6, head: 'point', over: 0.8 },
      { n: 3, w: 2.4, h: 5, y: 26, head: 'point' },
    ],
    8,
  );
  lift(33, 20, 14, [{ n: 2, w: 3.4, h: 13, y: 37, head: 'point', over: 0.84 }], 8);
  m.box(pale, 0, 11, z, 19, 1, 19);
  // The eight-sided top of the 1480s and its spire.
  m.prism(pale, 0, 54, z, 6.6, 6.6, 27, 8);
  m.ring({ w: 3, h: 21, y: 56.6, head: 'point' }, 0, z, 6.6, 8);
  m.prism(pale, 0, 80.6, z, 7.4, 7.4, 1.6, 8);
  for (let i = 0; i < 8; i++) {
    const t = ((i + 0.5) / 8) * Math.PI * 2;
    m.peak(pale, Math.sin(t) * 6.9, 82, z + Math.cos(t) * 6.9, 1.8, 6);
  }
  m.prism(slate, 0, 82, z, 5.4, 0, 19, 8);
  m.cross(0, 100, z, 6);
  // Market stalls before the hall.
  const cloth: RGB[] = [C.lacquer, [58, 86, 140], [200, 164, 84], [84, 118, 76]];
  for (let i = 0; i < 7; i++) {
    const x = -36 + i * 12;
    if (i === 3) continue;
    const zz = 33 + (i % 2) * 6;
    m.box(C.wood, x, 1, zz, 7, 3, 3.4);
    m.ridge(cloth[i % 4]!, x, 6, zz, 8.4, 6, 2.4, 'x');
    for (const s of [-1, 1]) m.box(C.wood, x + s * 3.6, 1, zz, 0.5, 5, 0.5);
  }
  return m.out;
}

/** Palermo: the royal chapel with its dome and gilded porch, within the Norman palace. */
function cappella(): Parts {
  const m = new Yard(0.0016);
  const wall: RGB = named([212, 178, 122], S.stone);
  const pale: RGB = named([228, 202, 152], S.stone);
  const tile: RGB = named([168, 104, 74], S.tiles);
  m.box(C.court, 0, 0, 0, 112, 1.2, 78);
  // The palace: two towers and wings, with tall interlaced blind arches.
  const blind = (x: number, z: number, w: number, d: number, h: number, n: number, k: number) => {
    m.box(wall, x, 0, z, w, h, d);
    m.teeth(pale, x, h, z, w, d, 1.9);
    m.box(pale, x, h - 1.2, z, w + 0.8, 1.2, d + 0.8);
    m.round4([{ n, w: (w / n) * 0.74, h: h - 9, y: 5, head: 'point', col: pale }], x, z, w, d);
    m.round4(
      [{ n, w: (w / n) * 0.46, h: h - 13, y: 6, head: 'point', col: [134, 104, 68] }],
      x,
      z,
      w + k,
      d + k,
    );
  };
  blind(0, -27, 80, 16, 27, 10, 0.6);
  blind(44, -24, 22, 24, 42, 3, 0.6);
  blind(-44, -24, 20, 24, 35, 3, 0.6);
  blind(-46, 10, 13, 46, 20, 3, 0.6);
  m.ridge(tile, 0, 27.4, -27, 74, 11, 4, 'x');
  // The chapel: nave and aisles, sanctuary with the dome, three apses to the east.
  const [cz, H] = [8, 15];
  m.box(pale, 2, 0, cz, 46, 11, 26);
  m.ridge(tile, 2, 11, cz, 46, 27, 7, 'x');
  m.box(pale, 2, 0, cz, 46, H + 3, 11);
  m.ridge(tile, 2, H + 3, cz, 47, 12.4, 4, 'x');
  for (const s of [-1, 1]) {
    m.row(
      { n: 6, w: 2.2, h: 4.6, y: H - 2, head: 'point' },
      -4,
      cz + s * 5.5,
      32,
      s > 0 ? 0 : Math.PI,
    );
    m.prism(pale, 28, 0, cz + s * 8.6, 4, 4, 10, 10);
    m.prism(tile, 28, 10, cz + s * 8.6, 4.4, 0, 2.6, 10);
  }
  m.prism(pale, 29, 0, cz, 5.6, 5.6, 14, 12);
  m.prism(tile, 29, 14, cz, 6, 0, 3.4, 12);
  m.box(pale, 17, 0, cz, 16, 22, 16);
  m.round4([{ n: 1, w: 4, h: 4, y: 17, head: 'round' }], 17, cz, 16);
  m.prism(pale, 17, 22, cz, 7, 7, 6, 8);
  m.ring({ w: 2.4, h: 4.4, y: 22.8 }, 17, cz, 7, 8);
  m.dome([200, 122, 96], 17, 28, cz, 7, 7.4, 16);
  m.cross(17, 35, cz, 5);
  // The porch on its columns, its wall bright with mosaic.
  const front = cz + 13;
  m.row({ n: 7, w: 5.6, h: 7.4, y: 2, head: 'flat', col: C.gold }, 0, front, 42, 0);
  m.row({ n: 6, w: 2.4, h: 4.6, y: 3.4, col: [66, 96, 132] }, 0, front + 0.4, 36, 0);
  m.box(tile, 2, 10.4, front + 3.6, 47, 1, 8.4);
  m.box(pale, 2, 8.8, front + 6.6, 46, 1.6, 1.6);
  for (let i = 0; i < 8; i++) m.prism(C.lime, -19 + i * 6, 1, front + 6.6, 0.9, 0.8, 7.8, 6);
  return [
    ...m.out,
    ...treeOf(0.066, 0.036, 0.034, 'cypress'),
    ...treeOf(0.076, 0.02, 0.03, 'cypress'),
    ...treeOf(0.07, 0.004, 0.02),
    ...treeOf(-0.044, 0.05, 0.02),
  ];
}

/** Rome: the amphitheatre with its whole outer wall, tiers within, the arch beside it. */
function colosseum(): Parts {
  const m = new Yard(0.0011);
  const stone: RGB = named([214, 190, 146], S.stone);
  const seat: RGB = named([198, 176, 138], S.stone);
  const N = 40;
  const [A, B] = [94, 78];
  const oval: V3 = [A, 1, B];
  m.add(cyl(1.32, 1.34, 1.4, 40), C.court, 0, 0, 0, 0, oval);
  const H = 56;
  const storey = 14.4;
  const wall: [number, number][] = [
    [0.99, 0],
    [1, 0],
  ];
  for (let i = 1; i <= 3; i++)
    wall.push(
      [1, i * storey - 1.6],
      [1.025, i * storey - 1.4],
      [1.025, i * storey - 0.2],
      [1, i * storey],
    );
  wall.push([1, H - 1.8], [1.03, H - 1.6], [1.03, H], [0.95, H], [0.95, 42]);
  m.add(turnedShape(wall, N), stone, 0, 0, 0, 0, oval);
  const inside: [number, number][] = [
    [0.95, 42],
    [0.86, 38],
    [0.86, 33],
    [0.8, 28],
    [0.74, 24],
    [0.74, 20],
    [0.66, 15],
    [0.6, 11],
    [0.6, 8],
    [0.5, 4],
    [0.5, 2],
  ];
  for (let i = 0; i + 1 < inside.length; i++)
    m.add(turnedShape([inside[i]!, inside[i + 1]!], N), i % 2 ? stone : seat, 0, 0, 0, 0, oval);
  m.add(cyl(0.5, 0.5, 2.2, N), [214, 184, 132], 0, 0, 0, 0, oval);
  // Three storeys of arches between half columns, small windows above.
  for (let i = 0; i < N; i++) {
    const t = ((i + 0.5) / N) * Math.PI * 2;
    const at = (a: number, k: number): [number, number] => [
      Math.sin(a) * A * k,
      Math.cos(a) * B * k,
    ];
    const e = Math.cos(Math.PI / N);
    const [x, z] = at(t, e);
    const [p, q] = [at((i / N) * Math.PI * 2, 1), at(((i + 1) / N) * Math.PI * 2, 1)];
    const rot = Math.atan2(p[1] - q[1], q[0] - p[0]);
    for (let k = 0; k < 3; k++)
      m.row({ n: 1, w: 8, h: 10.4, y: 1.4 + k * storey, col: DEEP }, x, z, 1, rot);
    if (i % 2) m.row({ n: 1, w: 3, h: 3.4, y: 47, head: 'flat', col: DEEP }, x, z, 1, rot);
    m.box([224, 204, 164], p[0] * 1.005, 0, p[1] * 1.005, 2.2, H - 1, 2.2, (i / N) * Math.PI * 2);
    if (i % 2) m.box(C.wood, p[0] * 1.03, H - 6, p[1] * 1.03, 0.9, 13, 0.9);
  }
  // The Arch of Constantine and umbrella pines.
  const [ax, az] = [-104, 74];
  m.box(C.pale, ax, 0, az, 28, 20, 10);
  m.box(stone, ax, 20, az, 30, 7, 11);
  for (const s of [0, Math.PI]) {
    const zz = az + (s ? -5 : 5);
    m.row({ n: 1, w: 7, h: 14, y: 1, col: DEEP }, ax, zz, 1, s);
    for (const dx of [-9.4, 9.4]) m.row({ n: 1, w: 4, h: 8.6, y: 1, col: DEEP }, ax + dx, zz, 1, s);
  }
  const pines: Parts = [];
  for (const [x, z, h] of [
    [104, 74, 30],
    [118, 58, 25],
    [-120, 40, 26],
    [112, -70, 28],
  ] as const) {
    const y = new Yard(0.0011);
    y.prism(C.wood, x, 0, z, 1.5, 1, h * 0.8, 6);
    y.add(new THREE.IcosahedronGeometry(1, 1), [76, 102, 54], x, h * 0.92, z, 0, [
      h * 0.42,
      h * 0.15,
      h * 0.42,
    ]);
    pines.push(...y.out);
  }
  return [...m.out, ...pines];
}

/** A galley along z: hull, castle, mast with a striped sail, oars when afloat. */
function galley(m: Yard, x: number, z: number, s: number, afloat: boolean, y = 0): void {
  const hull = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  m.add(hull, C.wood, x, y + 4.4 * s, z, 0, [3.4 * s, 4 * s, 21 * s]);
  m.add(cyl(1, 1, 0.12, 12), [176, 128, 84], x, y + 4.3 * s, z, 0, [3.3 * s, 4 * s, 20.6 * s]);
  m.box([190, 142, 76], x, y + 3.6 * s, z + 24 * s, 0.9 * s, 0.9 * s, 9 * s);
  m.ridge(C.lacquer, x, y + 5.4 * s, z - 15 * s, 5 * s, 8 * s, 2.6 * s, 'z');
  m.prism(C.wood, x, y + 4 * s, z + 2 * s, 0.5 * s, 0.4 * s, 20 * s, 5);
  if (!afloat) return;
  const sail = (a: number, b: number, c: RGB): void => {
    const P = (t: number): V3 => [0, (7 + 17 * t) * s, (15 - 26 * t) * s];
    const Q = (t: number): V3 => [0, 7 * s, (15 - 22 * t) * s];
    const [p, q, u, w] = [P(a), P(b), Q(b), Q(a)].map((g): V3 => [
      Math.sin((g[1] / s) * 0.16) * 1.6 * s,
      g[1],
      g[2],
    ]);
    m.add(mesh([p!, q!, u!, p!, u!, w!, q!, p!, u!, u!, p!, w!]), c, x, y, z);
  };
  for (let i = 0; i < 6; i++) sail(i / 6, (i + 1) / 6, i % 2 ? C.lacquer : C.lime);
  for (const e of [-1, 1])
    for (let i = 0; i < 9; i++) {
      const oar = box(8 * s, 0.3 * s, 0.5 * s);
      oar.rotateZ(-e * 0.34);
      m.add(oar, [206, 176, 128], x + e * 6 * s, y + 2.4 * s, z + (i * 3 - 13) * s);
    }
}

/** Barcelona: eight gabled halls side by side, open to the sea, between two towers. */
function drassanes(): Parts {
  const m = new Yard(0.002);
  const stone: RGB = named([212, 178, 122], S.stone);
  const pale: RGB = named([232, 208, 160], S.stone);
  const tile: RGB = named([178, 100, 68], S.tiles);
  m.box(C.court, 0, 0, -9, 112, 0.8, 80);
  m.box(C.sand, 0, 0, 38, 112, 0.6, 18);
  const w = 10.8;
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * w;
    m.ridge(tile, x, 15, -16, w * 0.98, 56, 6, 'z');
    m.ridge(pale, x, 15, 12.4, w, 1.6, 6.4, 'z');
    // The hall stands open: side piers, a wall over the arch, darkness behind.
    m.row({ n: 1, w: 9.4, h: 13.6, y: 0.8, col: pale }, x, 13, 1, 0);
    m.row({ n: 1, w: 7.8, h: 12, y: 0.8, col: DEEP }, x, 13.4, 1, 0);
    m.row({ n: 1, w: 2.2, h: 2.2, y: 16, head: 'disc' }, x, 13.3, 1, 0);
    m.box(C.wood, x, 0.6, 26, 3.4, 0.5, 28);
    if (i % 3 !== 1) galley(m, x, 27, 0.62, false, 0.6);
  }
  m.box(stone, 0, 0, -16, 8 * w, 15, 57.6);
  for (const s of [-1, 1]) {
    m.row({ n: 7, w: 3, h: 7, y: 4 }, s * 4 * w, -16, 54, (s * Math.PI) / 2);
    for (const z of [6, -42]) {
      const x = s * (4 * w + 4);
      m.box(stone, x, 0, z, 10, 27, 10);
      m.box(pale, x, 26, z, 11.4, 2, 11.4);
      m.teeth(pale, x, 28, z, 11, 11, 2);
      m.round4(
        [
          { n: 1, w: 1.8, h: 4, y: 17 },
          { n: 1, w: 1.8, h: 4, y: 7 },
        ],
        x,
        z,
        10,
      );
      if (z > 0) {
        m.box(C.wood, x, 28, z, 0.6, 14, 0.6);
        m.box([222, 178, 66], x + 4, 36, z, 7.6, 5.6, 0.4);
        for (const y of [36.8, 38.8, 40.6]) m.box(C.lacquer, x + 4, y, z, 7.7, 0.8, 0.5);
      }
    }
  }
  galley(m, -30, 62, 0.86, true, -1.4);
  galley(m, 22, 66, 0.86, true, -1.4);
  return m.out;
}

/** Prague: sixteen arches of sandstone over the river, a gate tower at either end. */
function charlesBridge(): Parts {
  const m = new Yard(0.00068);
  const sand: RGB = named([190, 160, 118], S.stone);
  const pale: RGB = named([214, 188, 144], S.stone);
  const slate: RGB = named([82, 90, 104], S.slate);
  const [n, span, W, D] = [16, 30, 22, 34];
  const half = (n * span) / 2;
  m.add(cyl(1, 1, 2, 40), WATER, 0, 0, 0, 0, [150, 1, half + 10]);
  // One bay: the wall over a round arch, as a flat shape drawn out to the bridge's width.
  const s = new THREE.Shape();
  const r = span * 0.4;
  s.moveTo(-span / 2, 0);
  s.lineTo(-r, 0);
  for (let i = 0; i <= 8; i++) {
    const t = Math.PI * (1 - i / 8);
    s.lineTo(Math.cos(t) * r, 13 + Math.sin(t) * r);
  }
  s.lineTo(r, 0);
  s.lineTo(span / 2, 0);
  s.lineTo(span / 2, D);
  s.lineTo(-span / 2, D);
  s.closePath();
  const bay = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false });
  bay.translate(0, 0, -W / 2);
  bay.rotateY(Math.PI / 2);
  for (let i = 0; i < n; i++) {
    const z = -half + span * (i + 0.5);
    m.add(bay, sand, 0, 0, z);
    if (!i) continue;
    // Piers with pointed cutwaters up and down the stream.
    for (const e of [-1, 1]) {
      m.add(cyl(4.6, 4.6, 17, 4), pale, e * (W / 2 + 1), 0, z - span / 2);
      m.add(cone(5, 5, 4), pale, e * (W / 2 + 1), 17, z - span / 2);
    }
  }
  for (const e of [-1, 1]) m.box(pale, e * (W / 2 - 0.8), D, 0, 1.6, 4, 2 * half);
  m.box(C.court, 0, D, 0, W - 3, 0.6, 2 * half);
  m.box(C.wood, W / 2 - 1, D, 30, 1.6, 17, 1.6);
  m.box(C.wood, W / 2 - 1, D + 11, 30, 1.6, 1.6, 9);
  // The towers: a wedge roof between four corner turrets.
  const tower = (z: number, w: number, h: number, roof: number): void => {
    m.box(sand, 0, 0, z, w, h, w * 0.86);
    for (const f of [0, Math.PI])
      m.row(
        { n: 1, w: 12, h: 21, y: D, head: 'point', col: DEEP },
        0,
        z + (f ? -1 : 1) * w * 0.43,
        1,
        f,
      );
    m.round4(
      [
        { n: 2, w: 4, h: 12, y: h - 36, head: 'point', over: 0.8 },
        { n: 5, w: 2.6, h: 7, y: h - 14, col: DEEP },
      ],
      0,
      z,
      w,
      w * 0.86,
    );
    m.box(pale, 0, h - 18, z, w + 1.6, 1.6, w * 0.86 + 1.6);
    m.box(pale, 0, h, z, w + 3, 3, w * 0.86 + 3);
    m.teeth(pale, 0, h + 3, z, w + 3, w * 0.86 + 3, 3);
    m.prism(slate, 0, h + 3, z, w * 0.62, w * 0.2, roof, 4);
    m.ridge(slate, 0, h + 3 + roof, z, w * 0.3, w * 0.3, 6, 'x');
    for (const [a, b] of corners) {
      m.prism(sand, (a * w) / 2, h - 7, z + b * w * 0.43, 3.4, 3.4, 18, 8);
      m.prism(slate, (a * w) / 2, h + 11, z + b * w * 0.43, 4.2, 0, 17, 8);
      m.box(C.gold, (a * w) / 2, h + 27, z + b * w * 0.43, 0.9, 4, 0.9);
    }
  };
  tower(-half - 6, 30, 88, 32);
  tower(half + 4, 24, 72, 24);
  for (const e of [-1, 1]) {
    m.box(C.pale, 0, 0, e * (half + 6), 60, 5, 34);
    m.box(sand, 0, 0, e * (half + 16), W, D, 20);
  }
  return m.out;
}

/** A hill with a level top: rough slopes between an outer and an inner oval. */
function hill(m: Yard, rx: number, rz: number, h: number, slope: RGB, top: RGB): void {
  const n = 40;
  const ring = (k: number, y: number, rough: number): V3[] =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * Math.PI * 2;
      const w = k * (1 + rough * (Math.sin(i * 1.7) + 0.7 * Math.sin(i * 2.9 + 1)));
      return [Math.sin(t) * rx * w, y, Math.cos(t) * rz * w];
    });
  const rings = [
    ring(1, 0, 0.03),
    ring(0.93, h * 0.42, 0.02),
    ring(0.86, h * 0.86, 0.012),
    ring(0.81, h, 0),
  ];
  const side: V3[] = [];
  const cap: V3[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    for (let k = 0; k < 3; k++) {
      const [a, b, c, d] = [rings[k]![i]!, rings[k]![j]!, rings[k + 1]![j]!, rings[k + 1]![i]!];
      side.push(a, b, c, a, c, d);
    }
    cap.push(rings[3]![i]!, rings[3]![j]!, [0, h, 0]);
  }
  m.add(mesh(side), slope, 0, 0, 0);
  m.add(mesh(cap), top, 0, 0, 0);
}

/** Granada: red walls and towers along a wooded ridge, palaces around their courts and pools. */
function alhambra(): Parts {
  const m = new Yard(0.00086);
  const clay: RGB = named([186, 104, 70], S.mud);
  const lit: RGB = [204, 128, 90];
  const tile: RGB = named([158, 106, 78], S.tiles);
  const cream: RGB = named([226, 200, 160], S.plaster);
  const H = 34;
  hill(m, 212, 118, H, [150, 104, 72], [172, 140, 96]);
  const wall = (x0: number, z0: number, x1: number, z1: number, h: number): void => {
    const l = Math.hypot(x1 - x0, z1 - z0);
    const rot = Math.atan2(z0 - z1, x1 - x0);
    const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
    m.box(clay, x, H - 10, z, l, h + 10, 5, rot);
    const n = Math.round(l / 7);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      m.box(lit, x0 + (x1 - x0) * u, H + h, z0 + (z1 - z0) * u, 3.4, 3, 5, rot);
    }
  };
  const tower = (x: number, z: number, w: number, h: number, rows: readonly Row[] = []): void => {
    m.box(clay, x, H - 14, z, w, h + 14, w);
    m.teeth(lit, x, H + h, z, w, w, 3.2);
    m.round4(
      rows.map((q) => ({ ...q, y: H + q.y })),
      x,
      z,
      w,
    );
  };
  const slit = (y: number): Row => ({ n: 1, w: 3, h: 6, y });
  // The ring of walls, closest along the northern edge.
  const line: [number, number][] = [
    [-164, 34],
    [-104, 60],
    [-40, 70],
    [30, 70],
    [92, 60],
    [160, 30],
    [168, -8],
    [120, -52],
    [40, -72],
    [-60, -72],
    [-130, -52],
    [-168, -10],
  ];
  line.forEach(([x, z], i) => {
    const [x1, z1] = line[(i + 1) % line.length]!;
    wall(x, z, x1, z1, 17);
    if (i !== 2) tower(x, z, i % 2 ? 15 : 18, i % 3 ? 29 : 34, [slit(15)]);
  });
  // The Comares tower and the palace courts with their pools behind it.
  tower(-40, 68, 34, 62, [
    { n: 3, w: 6, h: 13, y: 14 },
    { n: 5, w: 2.6, h: 6, y: 34 },
  ]);
  const wing = (x: number, z: number, w: number, d: number, h: number): void => {
    m.box(cream, x, H, z, w, h, d);
    m.ridge(tile, x, H + h, z, w + 3, d + 3, 6, w > d ? 'x' : 'z');
  };
  const court = (x: number, z: number, w: number, d: number, h: number): void => {
    wing(x, z + d / 2, w + 12, 12, h);
    wing(x, z - d / 2, w + 12, 12, h);
    wing(x - w / 2 - 3, z, 11, d, h - 2);
    wing(x + w / 2 + 3, z, 11, d, h - 2);
    m.box(C.court, x, H, z, w, 1, d);
    for (const s of [-1, 1])
      m.row({ n: 5, w: 3.6, h: 9, y: H + 1.4 }, x, z - s * (d / 2 - 6), w - 8, s > 0 ? 0 : Math.PI);
  };
  court(-40, 22, 34, 46, 17);
  m.box(WATER, -40, H + 0.4, 22, 9, 1.2, 28);
  court(-92, 6, 44, 34, 15);
  m.prism(C.lime, -92, H + 1, 6, 4.4, 4.4, 3, 10);
  m.prism(WATER, -92, H + 1.4, 6, 3.4, 3.4, 3, 10);
  m.box(WATER, -92, H + 0.4, 6, 40, 1, 1.4);
  m.prism(cream, -92, H, 32, 10, 10, 26, 8);
  m.ring({ w: 3, h: 6, y: H + 18 }, -92, 32, 10, 8);
  m.prism(tile, -92, H + 26, 32, 12, 0, 9, 8);
  // The fortress at the western point: inner walls, the keep and the watch tower.
  for (const [x0, z0, x1, z1] of [
    [84, 40, 146, 20],
    [146, 20, 140, -24],
    [140, -24, 84, -34],
    [84, -34, 84, 40],
  ] as const)
    wall(x0, z0, x1, z1, 24);
  tower(142, -2, 28, 58, [slit(20), slit(40)]);
  tower(84, 38, 20, 50, [slit(34)]);
  tower(84, -34, 18, 42, [slit(28)]);
  // Gardens, and the woods on the slopes.
  m.box(C.leaf, 26, H, 14, 44, 1.2, 54);
  m.box(WATER, 26, H + 0.6, 14, 8, 1.2, 40);
  m.box(C.leaf, -20, H, -40, 90, 1.2, 26);
  const k = 0.00086;
  const trees: Parts = [];
  for (let i = 0; i < 26; i++) {
    const t = (i / 26) * Math.PI * 2 + 0.1;
    trees.push(
      ...treeOf(
        Math.sin(t) * 190 * k,
        Math.cos(t) * 107 * k,
        0.018 + (i % 4) * 0.002,
        i % 3 ? 'round' : 'cypress',
        0.012,
      ),
    );
  }
  for (const [x, z] of [
    [12, -6],
    [40, -6],
    [12, 34],
    [40, 34],
    [-50, -40],
    [-20, -42],
    [10, -40],
  ] as const)
    trees.push(...treeOf(x * k, z * k, 0.024, 'cypress', H * k));
  return [...m.out, ...trees];
}

/** Malbork: three brick castles in line within their moat, steep tiled roofs, the high tower. */
function malbork(): Parts {
  const m = new Yard(0.00094);
  const brick: RGB = named([152, 80, 62], S.brick);
  const pale: RGB = [222, 190, 160];
  const tile: RGB = named([190, 104, 72], S.tiles);
  m.box(WATER, 0, 0, 0, 316, 2.2, 190);
  m.box(C.grass, 0, 0, 0, 286, 4, 160);
  const y0 = 4;
  const lancet = (n: number, y: number, h: number, w = 3): Row => ({
    n,
    w,
    h,
    y: y + y0,
    head: 'point',
  });
  const house = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    rise: number,
    rows: readonly Row[],
  ): void => {
    m.box(brick, x, y0, z, w, h, d);
    const axis = w > d ? 'x' : 'z';
    m.ridge(tile, x, y0 + h, z, w + (axis === 'z' ? 3 : 0), d + (axis === 'x' ? 3 : 0), rise, axis);
    m.round4(rows, x, z, w, d);
    // Stepped gables stand proud of the roof.
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const g = (axis === 'x' ? d : w) * (1 - i * 0.25);
        const y = y0 + h + (rise * i) / 4;
        if (axis === 'x') m.box(brick, x + (s * w) / 2, y, z, 2, rise / 4 + 1.6, g);
        else m.box(brick, x, y, z + (s * d) / 2, g, rise / 4 + 1.6, 2);
      }
  };
  // The High Castle: four wings round a yard, the church and the great tower.
  const hx = 84;
  house(hx, 34, 84, 20, 36, 22, [lancet(9, 20, 11), lancet(9, 6, 6)]);
  house(hx, -34, 104, 20, 36, 22, [lancet(9, 20, 11)]);
  house(hx - 34, 0, 20, 68, 36, 20, [lancet(7, 20, 11), lancet(7, 6, 6)]);
  house(hx + 34, 0, 20, 68, 36, 20, [lancet(7, 20, 11), lancet(7, 6, 6)]);
  m.box(C.court, hx, y0, 0, 48, 1, 48);
  const [tx, tz] = [42, -34];
  m.box(brick, tx, y0, tz, 19, 84, 19);
  m.round4([lancet(2, 62, 14, 4), lancet(2, 44, 10, 3)], tx, tz, 19);
  m.box(brick, tx, y0 + 83, tz, 21.6, 5, 21.6);
  m.teeth(brick, tx, y0 + 88, tz, 21.6, 21.6, 3);
  m.peak(tile, tx, y0 + 88, tz, 16, 13);
  for (const [a, b] of corners) {
    const [x, z] = [hx + a * 43, b * 43];
    m.box(brick, x, y0, z, 9, 50, 9);
    m.peak(tile, x, y0 + 50, z, 10.6, 18);
  }
  // The Middle Castle, open towards the high one, and the Grand Master's palace on the river side.
  house(-66, -38, 126, 20, 27, 20, [lancet(12, 9, 13, 4)]);
  house(-124, 6, 20, 84, 27, 20, [lancet(8, 9, 13, 4)]);
  house(-66, 40, 76, 20, 27, 20, [lancet(8, 9, 13, 5)]);
  const px = 0;
  m.box(brick, px, y0, 46, 44, 46, 38);
  m.round4(
    [
      { n: 5, w: 6, h: 36, y: y0 + 6, head: 'flat', col: [134, 54, 40] },
      { n: 5, w: 4.2, h: 9, y: y0 + 10, head: 'flat', col: pale },
      { n: 5, w: 4.2, h: 12, y: y0 + 26, head: 'flat', col: pale },
    ],
    px,
    46,
    44,
    38,
  );
  m.round4(
    [
      { n: 5, w: 3, h: 7.6, y: y0 + 10.6, head: 'flat' },
      { n: 5, w: 3, h: 10.6, y: y0 + 26.6, head: 'flat' },
    ],
    px,
    46,
    44.8,
    38.8,
  );
  m.box(brick, px, y0 + 44, 46, 48, 6, 42);
  m.teeth(brick, px, y0 + 50, 46, 48, 42, 3.4);
  m.prism(tile, px, y0 + 50, 46, 27, 8, 20, 4);
  for (const s of [-1, 1]) {
    m.prism(brick, px + s * 22, y0 + 38, 65, 3.6, 3.6, 18, 8);
    m.prism(tile, px + s * 22, y0 + 56, 65, 4.6, 0, 12, 8);
  }
  // The outer wall with its towers and the river gate between two round ones.
  for (const s of [-1, 1]) {
    m.box(brick, 0, 2, s * 76, 280, 14, 4);
    m.teeth(brick, 0, 16, s * 76, 280, 4, 3);
    m.box(brick, s * 139, 2, 0, 4, 14, 152);
    for (const x of [-139, -88, 60, 139]) {
      m.box(brick, x, 2, s * 76, 12, 24, 12);
      m.peak(tile, x, 26, s * 76, 14, 13);
    }
  }
  const gx = -44;
  for (const s of [-1, 1]) {
    m.prism(brick, gx + s * 13, 0, 80, 9, 9, 30, 12);
    m.prism(tile, gx + s * 13, 30, 80, 10.6, 0, 19, 12);
  }
  m.box(brick, gx, 0, 80, 18, 24, 8);
  m.row({ n: 1, w: 9, h: 15, y: 3, head: 'point', col: DEEP }, gx, 84, 1, 0);
  m.box(C.wood, gx, 2.4, 92, 9, 1.4, 18);
  return m.out;
}

export const EUROPE1_MODELS: Readonly<Record<string, MonumentModel>> = {
  alhambra: {
    at: 'outside',
    r: 0.17,
    works: { w: 0.15, d: 0.068, h: 0.084, ground: 0.0294 },
    build: alhambra,
  },
  belfry_bruges: {
    at: 'inside',
    r: 0.085,
    works: { w: 0.07, d: 0.046, h: 0.165, ground: 0.0016, z: -0.009 },
    build: belfry,
  },
  cappella_palatina: {
    at: 'inside',
    r: 0.092,
    works: { w: 0.09, d: 0.058, h: 0.07, ground: 0.0018 },
    build: cappella,
  },
  charles_bridge: {
    sea: true,
    at: 'shore',
    r: 0.18,
    works: { w: 0.014, d: 0.176, h: 0.084, ground: 0.0014 },
    build: charlesBridge,
  },
  chartres_cathedral: {
    at: 'centre',
    r: 0.12,
    works: { w: 0.1, d: 0.056, h: 0.158, ground: 0.0018 },
    build: chartres,
  },
  cologne_cathedral: {
    at: 'centre',
    r: 0.125,
    works: { w: 0.114, d: 0.054, h: 0.12, ground: 0.0018 },
    build: cologne,
  },
  colosseum: {
    at: 'inside',
    r: 0.13,
    works: { w: 0.106, d: 0.088, h: 0.063, ground: 0.0016 },
    build: colosseum,
  },
  drassanes: {
    at: 'shore',
    r: 0.14,
    works: { w: 0.108, d: 0.062, h: 0.062, ground: 0.0012, z: -0.032 },
    build: drassanes,
  },
  durham_cathedral: {
    at: 'centre',
    r: 0.12,
    works: { w: 0.108, d: 0.042, h: 0.096, ground: 0.002 },
    build: durham,
  },
  florence_dome: {
    at: 'centre',
    r: 0.135,
    works: { w: 0.112, d: 0.062, h: 0.15, ground: 0.0014 },
    build: florence,
  },
  giralda: {
    at: 'centre',
    r: 0.11,
    works: { w: 0.0145, d: 0.0145, h: 0.145, ground: 0.001, z: 0.0144 },
    build: giralda,
  },
  great_mosque_cordoba: {
    at: 'centre',
    r: 0.125,
    works: { w: 0.075, d: 0.1, h: 0.08, ground: 0.0016 },
    build: cordoba,
  },
  hagia_sophia: {
    at: 'centre',
    r: 0.145,
    works: { w: 0.084, d: 0.068, h: 0.118, ground: 0.0022 },
    build: () => hagiaSophia(),
    asMosque: () => hagiaSophia(true),
  },
  lincoln_cathedral: {
    at: 'centre',
    r: 0.11,
    works: { w: 0.096, d: 0.044, h: 0.176, ground: 0.0014 },
    build: lincoln,
  },
  malbork_castle: {
    at: 'outside',
    r: 0.17,
    works: { w: 0.136, d: 0.084, h: 0.1, ground: 0.0048 },
    build: malbork,
  },
};
