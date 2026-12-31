/**
 * The iconic religious building of a town, drawn from a short text (display only). `sacredPlaces.ts`
 * holds one such text for each building: the kind first, then what sets it apart, as in
 * `ch L18 g t rose w2f19 xn30 #red ^lead` (a gothic church 0.18 long with a transept, a rose window,
 * two flat-topped west towers, a needle over the crossing, red walls and a lead roof). Sizes are in
 * hundredths of a town's model units; `#` colours the walls, `^` the roofs, `*` domes and tops.
 * Holy persons are never shown, also where a statue is the famous thing: its hall or cliff stands.
 */
import * as THREE from 'three';
import { box, cone, cyl, dome, eaveRoof, gable, hip, part, PRANG, STUPA } from './geometry.ts';
import type { RGB } from './geometry.ts';
import {
  barrows,
  C,
  candi,
  caveCliff,
  church,
  domed,
  ghats,
  gompa,
  gopuram,
  grove,
  hall,
  marae,
  minaret,
  mosque,
  mound,
  nagara,
  pagoda,
  peak,
  precinct,
  put,
  pyramid,
  shrine,
  stupa,
  templeCourt,
  torii,
  vimana,
  type Minaret,
  type Parts,
} from './landmarkKits.ts';

const TINT: Readonly<Record<string, RGB>> = {
  ...C,
  white: C.lime,
  black: C.dark,
  basalt: C.dark,
  rose: [206, 156, 140],
  green: C.greenTile,
  blue: [70, 116, 156],
  iron: [104, 84, 66],
  ochre: C.mud,
  rust: [150, 84, 62],
  honey: C.sand,
};

/** What a text says after the kind of building. */
class Text {
  readonly kind: string;
  readonly words: readonly string[];
  constructor(text: string) {
    [this.kind = '', ...this.words] = text.split(' ');
  }
  has(w: string): boolean {
    return this.words.includes(w);
  }
  /** The number after a letter, as it stands. */
  n(k: string, otherwise: number): number {
    const w = this.words.find((x) => x.startsWith(k) && /^-?[\d.]+$/.test(x.slice(k.length)));
    return w ? Number(w.slice(k.length)) : otherwise;
  }
  /** The same as a length. */
  m(k: string, otherwise: number): number {
    return this.n(k, otherwise) / 100;
  }
  tint(k: '#' | '^' | '*', otherwise: RGB): RGB {
    const w = this.words.find((x) => x[0] === k);
    return (w && TINT[w.slice(1)]) || otherwise;
  }
}

const QUARTERS = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
] as const;

// ---- churches ----

type Top = 'f' | 'n' | 'h' | 'k' | 'd' | 'b' | 'o' | 's';
/** A church tower: flat with pinnacles, needle, tiled cap, stone cone, dome, battlements, lantern, spire. */
function tower(
  x: number,
  z: number,
  w: number,
  h: number,
  top: Top,
  wall: RGB,
  roof: RGB,
  sides = 4,
): Parts {
  const out: Parts = [];
  const [r, turn] = sides === 4 ? [Math.SQRT1_2, Math.PI / 4] : [0.54, Math.PI / sides];
  const drum = (k: number, hh: number, y: number, c: RGB) =>
    part(cyl(w * r * k, w * r * k, hh, sides), c, [x, y, z], turn);
  out.push(
    drum(1, h, 0, wall),
    drum(1.1, 0.0025, h * 0.6, wall),
    drum(1.1, 0.0025, h * 0.82, wall),
  );
  const faces = sides > 8 ? 8 : 4;
  for (let i = 0; i < faces; i++) {
    const a = (i / faces) * Math.PI * 2;
    for (const [y, k] of [
      [0.66, 0.14],
      [0.36, 0.09],
    ] as const)
      out.push(
        part(
          box(w * 0.34, h * k, 0.0014),
          C.shade,
          [x + Math.sin(a) * w * 0.501, h * y, z + Math.cos(a) * w * 0.501],
          a,
        ),
      );
  }
  const cap = (g: THREE.BufferGeometry, c: RGB, y = h) => out.push(part(g, c, [x, y, z], turn));
  if (top === 'n') cap(cone(w * 0.62, h * 0.72, 8), roof);
  else if (top === 's') cap(cone(w * 0.7, w * 2.2, sides), roof);
  else if (top === 'h') cap(cone(w * r * 1.12, w * 0.7, sides), roof);
  else if (top === 'k') cap(cone(w * 0.58, w * 1.25, 12), wall);
  else if (top === 'd') cap(dome(w * 0.5, 14), roof);
  else if (top === 'o') {
    cap(cyl(w * 0.36, w * 0.4, w * 0.95, 8), wall);
    for (const [a, b] of QUARTERS)
      out.push(part(cone(w * 0.1, w * 0.7, 4), wall, [x + a * w * 0.42, h, z + b * w * 0.42]));
    cap(cone(w * 0.42, w * 0.85, 8), roof, h + w * 0.95);
  } else {
    out.push(drum(1.1, 0.004, h, wall));
    if (sides === 4)
      for (const [a, b] of QUARTERS)
        out.push(
          top === 'b'
            ? part(box(w * 0.26, w * 0.2, w * 0.26), wall, [x + a * w * 0.4, h, z + b * w * 0.4])
            : part(cone(w * 0.1, w * 0.42, 4), wall, [x + a * w * 0.46, h, z + b * w * 0.46]),
        );
  }
  return out;
}

/**
 * A long church, its door to the east (+x) as the older kit has it. Towers: `w2` a pair at the front,
 * `w1` one before it, `s1` one at a corner, `x` over the crossing (`xo` eight-sided), `e2` a pair by
 * the choir, `t2` at the transept's ends, `c` apart (`cr` round); then the top and the height in tenths
 * of the nave's.
 */
function longChurch(t: Text): Parts {
  const g = t.has('g');
  const [L, W, H] = [t.m('L', 14), t.m('W', g ? 6.4 : 5.6), t.m('H', g ? 6 : 4.2)];
  const wall = t.tint('#', C.pale);
  const roof = t.tint('^', C.tile);
  const top = t.tint('*', C.lead);
  const out: Parts = [];
  if (t.has('hall')) {
    // One broad roof over nave and aisles, or a nearly flat one.
    out.push(part(box(L, H, W), wall));
    out.push(part(gable(L * 1.01, W * 1.05, t.has('flat') ? W * 0.12 : W * 0.62), roof, [0, H, 0]));
    out.push(part(cyl(W * 0.42, W * 0.42, H * 0.96, 8), wall, [-L / 2, 0, 0]));
    out.push(
      part(cone(W * 0.46, W * (t.has('flat') ? 0.12 : 0.5), 8), roof, [-L / 2, H * 0.96, 0]),
    );
    const n = Math.max(4, Math.round(L / 0.022));
    for (const s of [1, -1])
      for (let i = 0; i <= n; i++) {
        const x = (i / n - 0.5) * L * 0.96;
        out.push(part(box(0.0036, H * 0.94, 0.008), wall, [x, 0, s * (W / 2 + 0.003)]));
        if (i < n)
          out.push(
            part(box(0.0042, H * 0.56, 0.0016), C.shade, [
              x + (L * 0.48) / n,
              H * 0.24,
              s * (W / 2 + 0.0008),
            ]),
          );
      }
    out.push(part(box(0.0018, H * 0.4, W * 0.2), C.shade, [L / 2 + 0.0006, 0, 0]));
  } else
    out.push(
      ...church({
        L,
        W,
        H,
        wall,
        roof,
        gothic: g,
        transept: t.has('t'),
        atrium: t.has('atr'),
        towers: 'none',
      }),
    );
  const nave = W * 0.46;
  if (t.has('front')) {
    // A broad show front, higher than the aisles.
    out.push(part(box(0.005, H * 1.12, W * 1.04), wall, [L / 2 + 0.002, 0, 0]));
    out.push(part(gable(0.005, W * 0.7, W * 0.24), wall, [L / 2 + 0.002, H * 1.12, 0]));
    for (const z of [-0.3, 0, 0.3])
      out.push(part(box(0.0016, H * 0.42, W * 0.13), C.shade, [L / 2 + 0.005, 0, z * W]));
  }
  if (t.has('rose')) {
    const x = L / 2 + (t.has('front') ? 0.0052 : 0.0014);
    out.push(
      part(cyl(W * 0.1, W * 0.1, 0.002, 16), wall, [x, H * 0.78, 0], 0, [1, 1, 1], 0, -Math.PI / 2),
      part(
        cyl(W * 0.078, W * 0.078, 0.0024, 16),
        [70, 84, 110],
        [x, H * 0.78, 0],
        0,
        [1, 1, 1],
        0,
        -Math.PI / 2,
      ),
    );
  }
  if (t.has('str'))
    for (let i = 1; i < 6; i++) {
      const y = (i / 6) * H;
      const w = y < H * 0.55 ? W : nave;
      out.push(part(box(L * 1.004, 0.0022, w * 1.012), C.dark, [0, y, 0]));
      if (t.has('front'))
        out.push(part(box(0.0054, 0.0022, W * 1.044), C.dark, [L / 2 + 0.0022, y, 0]));
    }
  if (t.has('two')) {
    // A second choir in the west.
    out.push(part(cyl(nave * 0.46, nave * 0.46, H * 0.72, 12), wall, [L / 2, 0, 0]));
    out.push(part(cone(nave * 0.5, H * 0.3, 12), roof, [L / 2, H * 0.72, 0]));
  }
  if (t.has('aps3'))
    for (const s of [1, -1]) {
      out.push(part(cyl(W * 0.13, W * 0.13, H * 0.44, 10), wall, [-L / 2, 0, s * W * 0.34]));
      out.push(part(cone(W * 0.14, H * 0.2, 10), roof, [-L / 2, H * 0.44, s * W * 0.34]));
    }
  if (t.has('bat'))
    for (const s of [1, -1])
      for (let i = 0; i < 12; i++)
        out.push(
          part(box(L * 0.045, H * 0.1, 0.003), wall, [
            ((i + 0.5) / 12 - 0.5) * L,
            H * 0.55,
            (s * W) / 2,
          ]),
          part(box(L * 0.045, H * 0.1, 0.003), wall, [
            ((i + 0.5) / 12 - 0.5) * L,
            H,
            (s * nave) / 2,
          ]),
        );
  if (t.has('clo')) {
    const q = W * 0.95;
    out.push(...put(precinct(q, q, H * 0.32, wall, q * 0.16, q * 0.1), 0, 0, W / 2 + q * 0.52));
    out.push(part(box(q * 0.66, 0.002, q * 0.66), C.grass, [0, 0, W / 2 + q * 0.52]));
  }
  // Domes: `dom12` one over the crossing of that radius (in thousandths), `row3` so many in a row.
  const r = t.n('dom', 0) / 1000;
  if (r) {
    const row = t.n('row', 1);
    for (let i = 0; i < row; i++) {
      const x = row === 1 ? -L * 0.16 : ((i + 0.5) / row - 0.5) * L * 0.86;
      out.push(part(cyl(r, r, r * 0.7, 14), wall, [x, H, 0]));
      out.push(
        part(dome(r * 1.06, 16), top, [x, H + r * 0.7, 0], 0, [1, t.has('pt') ? 1.3 : 0.9, 1]),
      );
      out.push(part(box(0.001, r * 0.5, 0.001), C.gold, [x, H + r * 1.6, 0]));
    }
  }
  const cap = t.words.some((w) => w[0] === '*') ? top : roof;
  for (const w of t.words) {
    const m = /^(w2|w1|s1|xo|x|e2|t2|cr|c)([fnhkdbos])(\d+)(?:\/(\d+))?$/.exec(w);
    if (!m) continue;
    const [, at, to, tall, wide] = m;
    const h = (Number(tall) / 10) * H;
    const tw = (k: number) => W * (wide ? Number(wide) / 100 : k);
    const one = (x: number, z: number, k: number, sides = 4) =>
      out.push(...tower(x, z, tw(k), h, to as Top, wall, cap, sides));
    if (at === 'w2') for (const s of [1, -1]) one(L / 2 - W * 0.1, s * W * 0.36, 0.3);
    else if (at === 'w1') one(L / 2 + W * 0.1, 0, 0.36);
    else if (at === 's1') one(L / 2 - W * 0.08, W * 0.42, 0.32);
    else if (at === 'x') one(-L * 0.16, 0, 0.47);
    else if (at === 'xo') one(-L * 0.16, 0, 0.46, 8);
    else if (at === 'e2') for (const s of [1, -1]) one(-L * 0.36, s * W * 0.4, 0.24);
    else if (at === 't2') for (const s of [1, -1]) one(-L * 0.16, s * W * 0.72, 0.36);
    else if (at === 'c') one(L * 0.34, W * 0.98, 0.3);
    else one(L * 0.3, W * 0.95, 0.27, 14);
  }
  return out;
}

/** A round or many-sided church: a drum, a lower ring round it, a roof, perhaps a tower. */
function roundChurch(t: Text): Parts {
  const [r, h, s] = [t.m('r', 3), t.m('h', 3), t.n('s', 20)];
  const wall = t.tint('#', C.pale);
  const roof = t.tint('^', C.tile);
  const cap = t.tint('*', roof);
  const out: Parts = [];
  const ring = t.has('ring');
  const k = ring ? 0.64 : 1;
  const H = ring ? h * 1.7 : h;
  if (ring)
    out.push(
      part(cyl(r, r, h, s), wall, [0, 0, 0], Math.PI / s),
      part(cone(r * 1.06, h * 0.36, s), roof, [0, h, 0], Math.PI / s),
    );
  out.push(part(cyl(r * k, r * k, H, s), wall, [0, 0, 0], Math.PI / s));
  if (t.has('dome')) out.push(part(dome(r * k * 1.02, 20), cap, [0, H, 0], 0, [1, 0.62, 1]));
  else
    out.push(
      part(cone(r * k * 1.08, r * t.n('k', 55) * 0.01 * 1.1, s), cap, [0, H, 0], Math.PI / s),
    );
  if (t.has('lan')) out.push(part(cyl(r * 0.12, r * 0.12, r * 0.4, 8), wall, [0, H + r * 0.4, 0]));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    out.push(
      part(
        box(r * 0.14, H * 0.2, 0.0014),
        C.shade,
        [
          Math.sin(a) * r * k * (s < 10 ? 0.94 : 1),
          H * 0.7,
          Math.cos(a) * r * k * (s < 10 ? 0.94 : 1),
        ],
        a,
      ),
    );
  }
  if (t.has('str'))
    for (let i = 1; i < 5; i++)
      out.push(
        part(
          cyl(r * k * 1.01, r * k * 1.01, 0.002, s),
          C.greenTile,
          [0, (H * i) / 5, 0],
          Math.PI / s,
        ),
      );
  out.push(part(cyl(r * 0.36, r * 0.36, h * 0.66, 10), wall, [-r * 0.95, 0, 0]));
  out.push(part(cone(r * 0.4, h * 0.24, 10), roof, [-r * 0.95, h * 0.66, 0]));
  out.push(part(box(r * 0.5, h * 0.6, r * 0.7), wall, [r * 0.95, 0, 0]));
  const tall = t.m('bell', 0);
  if (tall) out.push(...tower(r * 1.45, r * 0.7, 0.017, tall, 'h', wall, roof));
  return out;
}

/** Churches of the East: the older kit with a bell tower, bands of brick or a porch as told. */
function eastern(t: Text): Parts {
  const [W, H] = [t.m('W', 5.6), t.m('H', 4)];
  const wall = t.tint('#', C.brick);
  const roof = t.tint('*', t.has('cone') ? wall : C.lead);
  const domes = t.has('n13') ? 13 : t.has('n5') ? 5 : 1;
  const out = domed({ W, H, wall, dome: roof, domes, onion: t.has('onion'), cone: t.has('cone') });
  if (t.has('n3')) {
    // Three domes in a row, the side ones by the porch.
    for (const s of [1, -1])
      out.push(
        part(cyl(W * 0.11, W * 0.11, H * 0.5, 12), wall, [W * 0.36, H * 0.72, s * W * 0.34]),
        part(dome(W * 0.12, 12), roof, [W * 0.36, H * 1.22, s * W * 0.34]),
      );
  }
  if (t.has('str'))
    for (let i = 1; i < 5; i++)
      out.push(part(box(W * 1.01, 0.002, W * 1.01), C.cream, [0, (H * 0.7 * i) / 5, 0]));
  if (t.has('porch'))
    out.push(
      part(box(W * 0.3, H * 0.55, W * 0.92), wall, [W * 0.64, 0, 0]),
      part(gable(W * 0.95, W * 0.36, H * 0.2), C.tile, [W * 0.64, H * 0.55, 0], Math.PI / 2),
    );
  const bell = t.m('bell', 0);
  if (bell) out.push(...tower(W * 0.8, W * 0.74, W * 0.24, bell, 'h', wall, C.tile));
  return out;
}

/** A small timber church with steep roofs, one above the other. */
function timber(t: Text): Parts {
  const s = t.n('S', 100) / 100;
  const wood = t.tint('#', C.wood);
  const roof = t.tint('^', C.wood);
  const out: Parts = [
    part(box(0.06, 0.018, 0.036), wood),
    part(gable(0.066, 0.046, 0.024), roof, [0, 0.018, 0]),
    part(box(0.05, 0.036, 0.018), wood),
    part(gable(0.054, 0.024, 0.02), roof, [0, 0.036, 0]),
    part(box(0.022, 0.02, 0.018), wood, [-0.04, 0, 0]),
    part(gable(0.025, 0.024, 0.016), roof, [-0.04, 0.02, 0]),
    part(box(0.012, 0.018, 0.012), wood, [0, 0.05, 0]),
    part(cone(0.011, 0.02, 4), roof, [0, 0.068, 0], Math.PI / 4),
    part(box(0.0016, 0.011, 0.007), C.shade, [0.0306, 0, 0]),
  ];
  if (t.has('turf')) out.push(...put(precinct(0.09, 0.07, 0.006, C.grass, 0.006), 0, 0, 0));
  return put(out, 0, 0, 0, 0, s);
}

/** An Irish round tower beside a small stone church, with high crosses. */
function irish(t: Text): Parts {
  const h = t.m('h', 8.6);
  const wall = t.tint('#', C.stone);
  const out = put(
    church({ L: 0.055, W: 0.028, H: 0.024, towers: 'none', wall, roof: C.stone }),
    0,
    0,
    -0.01,
  );
  if (!t.has('bare'))
    out.push(
      part(cyl(h * 0.075, h * 0.1, h, 12), wall, [0.012, 0, 0.032]),
      part(cone(h * 0.088, h * 0.15, 12), wall, [0.012, h, 0.032]),
    );
  for (const [x, z] of t.has('cross')
    ? ([
        [-0.03, 0.03],
        [0.045, 0.014],
        [-0.012, 0.045],
      ] as const)
    : [])
    out.push(
      part(box(0.0024, 0.016, 0.0018), wall, [x, 0, z]),
      part(box(0.0078, 0.0024, 0.0018), wall, [x, 0.0105, z]),
      part(cyl(0.003, 0.003, 0.0014, 12), wall, [x, 0.0117, z - 0.0007], 0, [1, 1, 1], Math.PI / 2),
    );
  return out;
}

// ---- mosques, tombs and minarets ----

const MINARETS: Readonly<Record<string, Minaret>> = {
  q: 'square',
  r: 'round',
  s: 'stout',
  p: 'spiral',
  g: 'ringed',
};
/** A minaret: `t` a slim Ottoman one, `o` eight-sided, `m` of mud with stakes, the rest as in the older kit. */
function spire(kind: string, h: number, wall: RGB, top: RGB): Parts {
  const w = h * 0.13;
  if (kind === 't')
    return [
      part(box(w * 0.9, h * 0.16, w * 0.9), wall),
      part(cyl(w * 0.3, w * 0.36, h * 0.66, 12), wall, [0, h * 0.14, 0]),
      part(cyl(w * 0.54, w * 0.34, h * 0.03, 12), wall, [0, h * 0.62, 0]),
      part(cone(w * 0.36, h * 0.22, 12), C.lead, [0, h * 0.8, 0]),
    ];
  if (kind === 'o')
    return [
      part(box(w * 1.2, h * 0.36, w * 1.2), wall),
      part(cyl(w * 0.52, w * 0.56, h * 0.44, 8), wall, [0, h * 0.36, 0]),
      part(cyl(w * 0.72, w * 0.56, h * 0.03, 8), wall, [0, h * 0.78, 0]),
      part(cyl(w * 0.3, w * 0.34, h * 0.1, 8), wall, [0, h * 0.81, 0]),
      part(dome(w * 0.36, 10), top, [0, h * 0.91, 0]),
    ];
  if (kind === 'm') {
    const out: Parts = [
      part(cyl(w * 0.7, w * 1.5, h * 0.92, 4), wall, [0, 0, 0], Math.PI / 4),
      part(cone(w * 0.55, h * 0.12, 8), wall, [0, h * 0.92, 0]),
    ];
    for (let k = 1; k < 7; k++)
      for (const r of [0, Math.PI / 2])
        out.push(part(box(w * (3 - k * 0.24), 0.0014, 0.0014), C.wood, [0, (h * k) / 7.4, 0], r));
    return out;
  }
  return minaret(MINARETS[kind] ?? 'round', h, wall, top);
}
const WHERE: Readonly<Record<string, readonly (readonly [number, number])[]>> = {
  f: [[0, 0.46]],
  b: [[0, -0.46]],
  fl: [[-0.46, 0.46]],
  fr: [[0.46, 0.46]],
  bl: [[-0.46, -0.46]],
  br: [[0.46, -0.46]],
  l: [[-0.6, 0.1]],
  r: [[0.6, 0.1]],
  ff: [
    [-0.47, 0.47],
    [0.47, 0.47],
  ],
  pp: [
    [-0.16, 0.06],
    [0.16, 0.06],
  ],
  bb: [
    [-0.47, -0.2],
    [0.47, -0.2],
  ],
  q: [
    [-0.47, 0.47],
    [0.47, 0.47],
    [-0.47, -0.47],
    [0.47, -0.47],
  ],
};
/** Minarets as `mq9@fr`: kind, height, place (`ff` a pair in front, `pp` on the portal, `q` all corners). */
function minarets(t: Text, W: number, D: number, wall: RGB, top: RGB): Parts {
  const out: Parts = [];
  for (const w of t.words) {
    const m = /^m([a-z])([\d.]+)@([a-z]+)$/.exec(w);
    for (const [x, z] of m ? (WHERE[m[3]!] ?? []) : [])
      out.push(...put(spire(m![1]!, Number(m![2]) / 100, wall, top), x * W, 0, z * D));
  }
  return out;
}

function courtMosque(t: Text): Parts {
  const [W, D, H] = [t.m('W', 12), t.m('D', 12), t.m('H', 2.5)];
  const wall = t.tint('#', C.cream);
  const top = t.tint('*', wall);
  const domes = t.n('d', 1);
  const grid = t.has('grid');
  const out = mosque({
    W,
    D,
    H,
    wall,
    roof: t.tint('^', C.tile),
    dome: top,
    domes: grid ? 0 : domes,
    ridges: t.n('R', 0),
    iwan: t.has('iwan'),
  });
  if (grid) {
    // A roof of many small domes.
    const n = Math.max(3, Math.round(W / 0.026));
    const hall = D * 0.46;
    const rows = Math.max(2, Math.round(hall / 0.026));
    for (let i = 0; i < n; i++)
      for (let j = 0; j < rows; j++)
        out.push(
          part(dome((W / n) * 0.42, 10), top, [
            ((i + 0.5) / n - 0.5) * W,
            H,
            -D / 2 + ((j + 0.5) / rows) * hall,
          ]),
        );
  }
  if (t.has('gable')) {
    // Damascus and its followers: a high cross roof through the middle of the hall.
    out.push(
      part(box(W * 0.2, H * 1.35, D * 0.47), wall, [0, 0, -D * 0.27]),
      part(gable(D * 0.47, W * 0.21, H * 0.4), C.lead, [0, H * 1.35, -D * 0.27], Math.PI / 2),
    );
  }
  if (t.has('fort')) {
    out.push(...precinct(W * 1.04, D * 1.04, H * 1.2, wall, 0.007));
    for (const [a, b] of QUARTERS)
      out.push(part(cyl(0.011, 0.012, H * 1.45, 12), wall, [a * W * 0.52, 0, b * D * 0.52]));
  }
  const portal = t.m('P', 0);
  if (portal) {
    // The great arch of Persia and of Central Asia.
    const z = -D * 0.03;
    out.push(
      part(box(W * 0.34, portal, D * 0.1), wall, [0, 0, z]),
      part(box(W * 0.3, portal * 0.9, 0.002), top, [0, portal * 0.04, z + D * 0.051]),
      part(box(W * 0.2, portal * 0.72, 0.0026), C.shade, [0, 0, z + D * 0.051]),
      part(
        cyl(W * 0.1, W * 0.1, 0.0026, 12),
        C.shade,
        [0, portal * 0.72, z + D * 0.051],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  }
  out.push(...minarets(t, W, D, wall, top));
  return out;
}

/** A domed mosque of the Ottomans: the great dome, half domes, a domed porch, slim minarets. */
function ottoman(t: Text): Parts {
  const [W, H] = [t.m('W', 7), t.m('H', 4)];
  const wall = t.tint('#', C.pale);
  const out: Parts = [part(box(W, H, W), wall)];
  const n = t.n('d', 1);
  if (n > 1)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const at = (k: number) => ((k + 0.5) / n - 0.5) * W * 0.94;
        out.push(
          part(cyl(W * (0.4 / n), W * (0.4 / n), H * 0.16, 12), wall, [at(i), H, at(j)]),
          part(dome(W * (0.42 / n), 14), C.lead, [at(i), H * 1.16, at(j)]),
        );
      }
  else {
    out.push(part(cyl(W * 0.42, W * 0.43, H * 0.3, 20), wall, [0, H, 0]));
    out.push(part(dome(W * 0.43, 22), C.lead, [0, H * 1.3, 0], 0, [1, 0.86, 1]));
  }
  for (const s of [1, -1])
    for (let i = 0; i < 5; i++)
      for (const y of [0.18, 0.6])
        out.push(
          part(box(W * 0.07, H * 0.2, 0.0016), C.shade, [
            (i / 4 - 0.5) * W * 0.8,
            H * y,
            s * (W / 2 + 0.0008),
          ]),
        );
  for (let i = 0; i < 5; i++) {
    const x = (i / 4 - 0.5) * W * 0.84;
    out.push(part(box(W * 0.03, H * 0.5, W * 0.03), wall, [x, 0, W * 0.68]));
    out.push(part(dome(W * 0.1, 10), C.lead, [x, H * 0.54, W * 0.59]));
  }
  out.push(part(box(W, H * 0.06, W * 0.2), wall, [0, H * 0.48, W * 0.6]));
  if (t.has('court')) {
    out.push(...put(precinct(W, W * 0.8, H * 0.42, wall, W * 0.1), 0, 0, W * 1.08));
    out.push(part(cyl(W * 0.08, W * 0.08, H * 0.2, 8), wall, [0, 0, W * 1.08]));
  }
  out.push(...minarets(t, W * 1.1, W * 1.1, wall, C.lead));
  return out;
}

/** A tomb: a cube (`oct` an eight-sided drum) under a dome, with what is told round it. */
function tomb(t: Text): Parts {
  const w = t.m('w', 3.6);
  const tall = t.n('T', 100) / 100;
  const wall = t.tint('#', C.brick);
  const top = t.tint('*', wall);
  const out: Parts = [];
  if (t.has('oct')) {
    const h = w * 0.95 * tall;
    out.push(
      part(cyl(w * 0.56, w * 0.66, h, 8), wall, [0, 0, 0], Math.PI / 8),
      part(cyl(w * 0.48, w * 0.5, h * 0.42, 8), wall, [0, h, 0], Math.PI / 8),
      part(cyl(w * 0.6, w * 0.6, 0.003, 8), top, [0, h * 0.94, 0], Math.PI / 8),
      part(dome(w * 0.49, 20), t.has('cap') ? C.lime : top, [0, h * 1.42, 0], 0, [1, 1.05, 1]),
      part(cyl(0.0008, 0.0008, w * 0.24, 4), C.gold, [0, h * 1.42 + w * 0.5, 0]),
    );
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push(
        part(
          box(w * 0.2, h * 0.5, 0.0016),
          C.shade,
          [Math.sin(a) * w * 0.58, 0, Math.cos(a) * w * 0.58],
          a,
        ),
        part(cyl(w * 0.05, w * 0.075, h * 1.14, 8), wall, [
          Math.sin(a + Math.PI / 8) * w * 0.64,
          0,
          Math.cos(a + Math.PI / 8) * w * 0.64,
        ]),
        part(dome(w * 0.055, 8), top, [
          Math.sin(a + Math.PI / 8) * w * 0.64,
          h * 1.14,
          Math.cos(a + Math.PI / 8) * w * 0.64,
        ]),
      );
    }
  } else out.push(...shrine(w, wall, top, tall));
  if (t.has('arch')) {
    const h = w * 1.25 * tall;
    out.push(
      part(box(w * 1.16, h, w * 0.26), wall, [0, 0, w * 0.56]),
      part(box(w * 0.62, h * 0.82, 0.002), top, [0, 0, w * 0.69]),
      part(box(w * 0.4, h * 0.62, 0.0024), C.shade, [0, 0, w * 0.69]),
    );
  }
  if (t.has('four'))
    for (const [a, b] of QUARTERS)
      out.push(part(dome(w * 0.1, 8), top, [a * w * 0.38, w * 0.8 * tall, b * w * 0.38]));
  if (t.has('ribs')) {
    // A tall fluted dome on its drum, in place of the plain one.
    const [y, r] = [w * 0.8 * tall, w * 0.4];
    out.push(part(cyl(r * 0.92, r * 0.92, w * 0.62, 20), wall, [0, y, 0]));
    out.push(part(dome(r * 1.02, 20), top, [0, y + w * 0.62, 0], 0, [1, 1.35, 1]));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      out.push(
        part(
          dome(r * 0.2, 6),
          top,
          [Math.sin(a) * r * 0.9, y + w * 0.62, Math.cos(a) * r * 0.9],
          0,
          [1, 3.4, 1],
        ),
      );
    }
  }
  const row = t.n('row', 1);
  for (let i = 1; i < row; i++)
    out.push(
      ...put(
        shrine(w * (0.94 - i * 0.07), wall, i % 2 ? top : wall, tall * (i % 2 ? 1.2 : 0.9)),
        w * 1.16 * i,
        0,
        0,
      ),
    );
  if (row > 1) put(out, (-w * 1.16 * (row - 1)) / 2, 0, 0);
  if (t.has('yard')) out.push(...precinct(w * 2.8, w * 2.8, w * 0.38, wall, 0.004));
  out.push(...minarets(t, w * 2.4, w * 2.4, wall, top));
  return out;
}

/** A tomb tower: round, square or many-sided, ribbed or plain, under a cone or a dome. */
function tombTower(t: Text): Parts {
  const [r, h, s] = [t.m('r', 1.8), t.m('h', 7), t.n('s', 16)];
  const wall = t.tint('#', C.brick);
  const top = t.tint('*', wall);
  const out: Parts = [];
  if (t.has('rib'))
    for (let i = 0; i < 6; i++)
      out.push(part(box(r * 1.62, h, r * 1.62), wall, [0, 0, 0], (i / 6) * (Math.PI / 2)));
  else out.push(part(cyl(r, r * 1.04, h, s), wall, [0, 0, 0], Math.PI / s));
  out.push(part(cyl(r * 1.1, r * 1.1, h * 0.04, s), top, [0, h * 0.94, 0], Math.PI / s));
  if (t.has('band'))
    for (const y of [0.3, 0.62])
      out.push(part(cyl(r * 1.06, r * 1.06, h * 0.05, s), top, [0, h * y, 0], Math.PI / s));
  out.push(
    t.has('dome')
      ? part(dome(r * 1.02, 18), top, [0, h, 0])
      : part(cone(r * 1.14, r * t.n('k', 160) * 0.01, s), top, [0, h, 0], Math.PI / s),
    part(box(r * 0.6, h * 0.3, r * 0.3), wall, [0, 0, r]),
    part(box(r * 0.36, h * 0.24, 0.0016), C.shade, [0, 0, r * 1.16]),
  );
  return out;
}

/** The mud mosques of the Sahel: thick walls, pointed towers, timbers sticking out. */
function mudMosque(t: Text): Parts {
  const [W, D] = [t.m('W', 10), t.m('D', 7)];
  const c = t.tint('#', C.mud);
  const out: Parts = [part(box(W, 0.02, D), c)];
  for (let i = 0; i <= 10; i++)
    for (const s of [1, -1])
      out.push(
        part(box(0.004, 0.024, 0.004), c, [(i / 10 - 0.5) * W, 0, (s * D) / 2]),
        part(cone(0.0032, 0.007, 5), c, [(i / 10 - 0.5) * W, 0.024, (s * D) / 2]),
      );
  out.push(part(box(W * 0.56, 0.0204, D * 0.36), C.earth, [0, 0, D * 0.24]));
  out.push(...put(spire('m', t.m('h', 6), c, c), t.has('side') ? W * 0.42 : 0, 0, -D * 0.2));
  if (t.has('n2')) out.push(...put(spire('m', t.m('h', 6) * 0.7, c, c), -W * 0.36, 0, D * 0.3));
  return out;
}

/** A mosque of the islands: walls of timber under two or more pyramid roofs. */
function tieredMosque(t: Text): Parts {
  const w = t.m('w', 6);
  const roof = t.tint('^', C.thatch);
  const out: Parts = [
    part(box(w * 1.3, 0.005, w * 1.3), C.stone),
    part(box(w, w * 0.3, w), C.wood, [0, 0.005, 0]),
    part(box(w * 0.2, w * 0.22, 0.0016), C.shade, [0, 0.005, w * 0.501]),
  ];
  const n = t.n('n', 3);
  for (let i = 0; i < n; i++) {
    const k = 1.4 - (i * 1) / n;
    out.push(part(hip(w * k, w * k, w * 0.36), roof, [0, 0.005 + w * (0.28 + i * 0.27), 0]));
  }
  return out;
}

// ---- South Asia ----

function northernTemple(t: Text): Parts {
  const h = t.m('h', 9);
  const c = t.tint('#', C.sand);
  const halls = t.n('p', 1);
  const out = nagara(h, c, halls, t.has('mini'));
  const more = t.n('n', 1);
  for (let i = 1; i < more; i++) {
    const s = i % 2 ? 1 : -1;
    const far = Math.ceil(i / 2) * h * 0.72;
    out.push(...put(nagara(h * (0.72 - i * 0.04), c, Math.min(1, halls)), 0, 0, s * far));
  }
  return put(out, -h * 0.15 * halls, 0, 0);
}

/** Temples of the Deccan: a star or stepped tower of dark stone, low halls of pillars before it. */
function deccanTemple(t: Text): Parts {
  const h = t.m('h', 6);
  const c = t.tint('#', C.stone);
  const w = h * 0.7;
  const out: Parts = [part(box(w * 3.4, h * 0.09, w * 1.8), c, [w * 0.5, 0, 0])];
  const one = (x: number, z: number, k: number, rot: number) => {
    for (const r of t.has('star') ? [0, Math.PI / 6, Math.PI / 3] : [0]) {
      out.push(part(box(w * k, h * 0.34, w * k), c, [x, h * 0.09, z], rot + r));
      if (!t.has('low'))
        for (let i = 0; i < 5; i++)
          out.push(
            part(
              box(w * k * (0.94 - i * 0.16), h * 0.1, w * k * (0.94 - i * 0.16)),
              c,
              [x, h * (0.43 + i * 0.1), z],
              rot + r,
            ),
          );
    }
    if (!t.has('low')) out.push(part(dome(w * k * 0.16, 10), c, [x, h * 0.93, z]));
  };
  if (t.has('three'))
    for (const a of [0, 1, 2])
      one(-Math.cos(a * 1.57 - 1.57) * w * 0.7, Math.sin(a * 1.57 - 1.57) * w * 0.95, 0.72, 0);
  else if (t.has('twin')) for (const s of [1, -1]) one(-w * 0.3, s * w * 0.56, 0.8, 0);
  else one(-w * 0.5, 0, 1, 0);
  // The open hall of pillars.
  out.push(part(box(w * 1.5, h * 0.05, w * 1.5), c, [w * 1.1, h * 0.36, 0]));
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 4; j++)
      out.push(
        part(cyl(w * 0.035, w * 0.045, h * 0.27, 7), c, [
          w * (0.46 + i * 0.32),
          h * 0.09,
          (j / 3 - 0.5) * w * 1.3,
        ]),
      );
  return out;
}

/** Temples of Kerala: round or square shrines under steep tiled roofs, in a low walled court. */
function keralaTemple(t: Text): Parts {
  const roof = t.tint('^', C.tile);
  const w = t.m('w', 5);
  const out: Parts = [
    ...precinct(w * 2.5, w * 2.2, 0.012, C.red, 0.006, w * 0.4),
    part(gable(w * 0.8, 0.026, 0.016), roof, [0, 0.014, w * 1.1]),
  ];
  const n = t.has('one') ? 1 : 2;
  for (let i = 0; i < n; i++) {
    const x = n === 1 ? 0 : (i - 0.5) * w * 1.15;
    const s = i || t.has('sq') ? 4 : 18;
    out.push(
      part(cyl(w * 0.34, w * 0.34, w * 0.26, s), C.lime, [x, 0, -w * 0.15], Math.PI / 4),
      part(cone(w * 0.56, w * 0.42, s), roof, [x, w * 0.24, -w * 0.15], Math.PI / 4),
      part(cyl(w * 0.18, w * 0.18, w * 0.2, s), C.wood, [x, w * 0.44, -w * 0.15], Math.PI / 4),
      part(cone(w * 0.32, w * 0.34, s), roof, [x, w * 0.58, -w * 0.15], Math.PI / 4),
      part(cone(w * 0.03, w * 0.1, 6), C.gold, [x, w * 0.92, -w * 0.15]),
    );
  }
  if (t.has('mast')) out.push(part(cyl(0.0012, 0.0016, w * 1.3, 6), C.gold, [0, 0, w * 0.6]));
  return out;
}

/** A Jain temple: white domes and a spire within a ring of cells. */
function jainTemple(t: Text): Parts {
  const w = t.m('w', 6);
  const c = t.tint('#', C.lime);
  const out: Parts = [
    part(box(w * 1.5, 0.004, w), c),
    ...precinct(w * 1.6, w * 1.1, w * 0.2, c, w * 0.12),
  ];
  out.push(...put(nagara(w * 1.05, c, 0), -w * 0.42, 0, 0));
  out.push(
    part(box(w * 0.5, w * 0.26, w * 0.5), c, [w * 0.12, 0, 0]),
    part(dome(w * 0.24, 16), c, [w * 0.12, w * 0.26, 0], 0, [1, 0.8, 1]),
    part(dome(w * 0.12, 12), c, [w * 0.52, w * 0.2, 0]),
  );
  for (let i = 0; i < 9; i++)
    for (const s of [1, -1])
      out.push(
        part(cone(w * 0.045, w * 0.12, 6), c, [(i / 8 - 0.5) * w * 1.5, w * 0.2, s * w * 0.55]),
      );
  return out;
}

/** A brick monastery round a square court, its temple in the middle. */
function vihara(t: Text): Parts {
  const w = t.m('w', 13);
  const c = t.tint('#', C.brick);
  const out: Parts = [...precinct(w, w, 0.014, c, w * 0.09, w * 0.12)];
  for (const r of [0, Math.PI / 2])
    for (let i = 0; i < 2; i++)
      out.push(
        part(box(w * (0.44 - i * 0.12), 0.009, w * (0.2 - i * 0.03)), c, [0, i * 0.009, 0], r),
      );
  if (t.has('low')) out.push(part(box(w * 0.16, 0.026, w * 0.16), c));
  else out.push(...put(stupa(w * 0.075, 'dome', t.tint('*', C.sand), 1), 0, 0.018, 0));
  return out;
}

/** A sanctuary cut into a rock face. */
const caves = (t: Text): Parts => caveCliff(t.m('w', 15));

// ---- Southeast Asia ----

/** Khmer towers, one or three, in a walled court with its gates. */
function khmer(t: Text): Parts {
  const h = t.m('h', 8);
  const c = t.tint('#', C.sand);
  const n = t.n('n', 1);
  const w = h * 0.42;
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const z = (i - (n - 1) / 2) * w * 1.25;
    const k = n > 1 && i !== (n - 1) / 2 ? 0.86 : 1;
    out.push(
      part(box(w * k, h * 0.36 * k, w * k), c, [0, 0, z]),
      part(PRANG, c, [0, h * 0.36 * k, z], Math.PI / 8, [
        w * 0.5 * k,
        (h * 0.64 * k) / 1.8,
        w * 0.5 * k,
      ]),
      part(box(w * 0.9, h * 0.2 * k, w * 0.5 * k), c, [w * 0.8, 0, z]),
      part(gable(w * 0.92, w * 0.56 * k, h * 0.09), c, [w * 0.8, h * 0.2 * k, z]),
      part(box(0.0016, h * 0.15, w * 0.2), C.shade, [w * 1.252, 0, z]),
    );
  }
  if (n > 1) out.push(part(box(w * 0.5, h * 0.18, w * 1.25 * (n - 1)), c));
  if (!t.has('open')) {
    const [a, b] = [w * 3.6, w * (2.6 + n * 0.7)];
    out.push(...put(precinct(a, b, h * 0.1, c, h * 0.05, w * 0.4), 0, 0, 0, Math.PI / 2));
  }
  return out;
}

/** Brick towers of the Cham: straight walls, then tiers that step in, each with corner spikes. */
function chamTowers(t: Text): Parts {
  const c = t.tint('#', [176, 98, 70]);
  const n = t.n('n', 1);
  const tall = t.m('h', 8);
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const h = tall * [1, 0.76, 0.62, 0.5, 0.46][i]!;
    const w = h * 0.34;
    const [x, z] = [
      [0, 0],
      [tall * 0.52, tall * 0.1],
      [-tall * 0.5, tall * 0.16],
      [tall * 0.2, tall * 0.52],
      [-tall * 0.28, tall * 0.56],
    ][i] as [number, number];
    out.push(
      part(box(w * 1.16, h * 0.05, w * 1.16), c, [x, 0, z]),
      part(box(w, h * 0.46, w), c, [x, 0, z]),
      part(box(w * 0.4, h * 0.34, w * 0.4), c, [x, 0, z + w * 0.6]),
      part(box(w * 0.2, h * 0.22, 0.0016), C.shade, [x, 0, z + w * 0.802]),
    );
    for (let k = 0; k < 3; k++) {
      const s = 0.86 - k * 0.22;
      const y = h * (0.46 + k * 0.15);
      out.push(part(box(w * (s + 0.16), h * 0.02, w * (s + 0.16)), c, [x, y, z]));
      out.push(part(box(w * s, h * 0.15, w * s), c, [x, y, z]));
      for (const [a, b] of QUARTERS)
        out.push(
          part(cone(w * 0.09, h * 0.08, 4), c, [
            x + a * w * s * 0.52,
            y + h * 0.02,
            z + b * w * s * 0.52,
          ]),
        );
    }
    out.push(part(cone(w * 0.24, h * 0.11, 4), c, [x, h * 0.9, z], Math.PI / 4));
  }
  return out;
}

/** Gates of brick, one split in two, by a bathing pool (Java and Bali). */
function splitGate(t: Text): Parts {
  const c = t.tint('#', [170, 92, 66]);
  const out: Parts = [];
  for (const s of [1, -1])
    for (let i = 0; i < 6; i++)
      out.push(
        part(box(0.018 - i * 0.0026, 0.009, 0.018), c, [
          s * (0.0135 - i * 0.0013),
          i * 0.009,
          0.04,
        ]),
      );
  out.push(...put(candi(0.07, c), 0, 0, -0.03));
  out.push(
    part(box(0.044, 0.003, 0.03), c, [0.055, 0, 0]),
    part(box(0.036, 0.0034, 0.022), C.water, [0.055, 0, 0]),
  );
  out.push(...precinct(0.15, 0.1, 0.01, c, 0.005, 0.05));
  return out;
}

/** A stupa: `bell` or `chorten`, else a dome; `tall` a slim one, `col` a straight pillar of brick. */
function stupas(t: Text): Parts {
  const r = t.m('r', 2.8);
  const c = t.tint('#', C.lime);
  const kind = t.has('bell') ? 'bell' : t.has('chorten') ? 'chorten' : 'dome';
  const out: Parts = [];
  if (t.has('col')) {
    out.push(
      part(cyl(r * 0.8, r * 0.92, r * 2.6, 20), c, [0, r * 0.3, 0]),
      part(dome(r * 0.8, 18), c, [0, r * 2.9, 0], 0, [1, 0.8, 1]),
      part(cyl(r * 1.4, r * 1.5, r * 0.3, 20), c),
      part(cone(r * 0.16, r * 0.7, 8), C.gold, [0, r * 3.5, 0]),
    );
    return out;
  }
  out.push(...stupa(r, kind, c, t.n('n', 2)));
  if (t.has('gold'))
    out.push(part(cone(r * 0.2, r * 0.9, 10), C.gold, [0, r * (kind === 'dome' ? 1.25 : 1.6), 0]));
  if (t.has('gates'))
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const g: Parts = [-1, 1].map((s) =>
        part(box(r * 0.09, r * 0.8, r * 0.09), C.sand, [s * r * 0.24, 0, 0]),
      );
      for (const y of [0.6, 0.72, 0.84])
        g.push(part(box(r * 0.8, r * 0.05, r * 0.07), C.sand, [0, r * y, 0]));
      out.push(...put(g, Math.sin(a) * r * 1.62, 0, Math.cos(a) * r * 1.62, a));
    }
  for (let i = 0; i < t.n('ring', 0); i++) {
    const a = (i / t.n('ring', 1)) * Math.PI * 2;
    out.push(
      part(STUPA, c, [Math.sin(a) * r * 1.75, 0, Math.cos(a) * r * 1.75], 0, [
        r * 0.22,
        r * 0.4,
        r * 0.22,
      ]),
    );
  }
  return out;
}

// ---- East Asia ----

function pagodas(t: Text): Parts {
  const square = t.has('sq');
  const dense = t.has('dense');
  const h = t.m('h', 12);
  const wall = t.tint('#', C.brick);
  const roof = t.tint('^', dense ? wall : C.greyTile);
  const make = (k: number) =>
    pagoda({
      h: h * k,
      tiers: t.n('n', dense ? 13 : 7),
      sides: square ? 4 : 8,
      w: t.m('w', dense ? 3.6 : 4.2) * (k < 1 ? k * 1.08 : 1),
      wall,
      roof,
      taper: t.n('t', dense ? 30 : 40) / 100,
      eave: t.n('e', dense ? 122 : 150) / 100,
      ...(t.has('mast') ? { mast: 0.28 } : {}),
    });
  const out = make(1);
  if (t.has('two')) {
    const d = h * 0.34;
    put(out, -d, 0, 0);
    const other = make(0.96);
    out.push(...put(other, d, 0, 0));
  }
  if (t.has('hall'))
    out.push(...put(hall(h * 0.5, h * 0.24, { roof: C.greyTile }), 0, 0, -h * 0.48));
  return out;
}

/** A hall; `tall` a pavilion of several roofs, `court` with its gate, side halls and wall. */
function halls(t: Text): Parts {
  const [w, d] = [t.m('w', 7.6), t.m('d', 3.6)];
  const roof = t.tint('^', C.greyTile);
  const wood = t.tint('#', C.lacquer);
  const out: Parts = [];
  const tiers = t.n('n', 0);
  if (tiers) {
    // A pavilion: storeys that step in, each with its own eaves.
    out.push(part(box(w * 1.3, 0.008, d * 1.6), C.pale));
    const h = t.m('h', 9) / tiers;
    for (let i = 0; i < tiers; i++) {
      const k = 1 - i * 0.16;
      const y = 0.008 + i * h;
      out.push(part(box(w * k, h, d * k), i % 2 ? wood : C.lime, [0, y, 0]));
      for (let c = 0; c <= 6; c++)
        for (const s of [1, -1])
          out.push(
            part(cyl(0.0013, 0.0013, h, 5), wood, [
              (c / 6 - 0.5) * w * k * 1.04,
              y,
              s * d * k * 0.54,
            ]),
          );
      out.push(
        part(eaveRoof(w * k * 1.24, d * k * 1.4, h * (i === tiers - 1 ? 0.95 : 0.42)), roof, [
          0,
          y + h * 0.82,
          0,
        ]),
      );
    }
  } else out.push(...hall(w, d, { roof, wood, terraces: t.n('b', 1), double: t.has('dbl') }));
  if (t.has('court')) {
    for (const s of [1, -1])
      out.push(
        ...put(hall(w * 0.6, d * 0.5, { roof, wood }), s * w * 0.86, 0, d * 0.9, Math.PI / 2),
      );
    out.push(...put(hall(w * 0.5, d * 0.5, { roof, wood }), 0, 0, d * 2.3));
    const wall = precinct(
      w * 2.1,
      d * 4,
      0.01,
      wood === C.lacquer ? C.red : C.lime,
      0.004,
      w * 0.5,
    );
    out.push(...put(wall, 0, 0, d * 0.5));
  }
  if (t.has('min'))
    out.push(
      ...put(pagoda({ h: 0.05, tiers: 2, sides: 8, w: 0.02, wall: C.brick, roof }), 0, 0, d * 1.5),
    );
  return out;
}

/** A shrine of Japan: the gate, a hall under a thatched roof with crossed beams, a small grove. */
function shinto(t: Text): Parts {
  const s = t.n('S', 100) / 100;
  const wood = t.tint('#', C.wood);
  const roof = t.tint('^', C.thatch);
  const w = 0.042;
  const out: Parts = [
    part(box(w * 1.3, 0.005, w * 1.05), C.stone),
    part(box(w, 0.014, w * 0.66), wood, [0, 0.007, 0]),
    part(gable(w * 1.3, w * 1.12, w * 0.52), roof, [0, 0.02, 0]),
    part(box(w * 1.3, 0.0025, 0.003), C.wood, [0, 0.02 + w * 0.5, 0]),
  ];
  for (const x of [-1, 1])
    for (const a of [0.7, -0.7])
      out.push(
        part(
          box(0.0014, 0.014, 0.0014),
          C.wood,
          [x * w * 0.6, 0.018 + w * 0.5, 0],
          0,
          [1, 1, 1],
          a,
        ),
      );
  if (t.has('long')) out.push(...put(hall(0.05, 0.018, { roof, wood }), 0, 0, 0.036));
  if (t.has('posts'))
    for (const [a, b] of QUARTERS)
      out.push(part(cyl(0.0016, 0.0022, 0.06, 6), C.wood, [a * 0.042, 0, b * 0.036]));
  if (t.has('bridge'))
    out.push(
      part(
        cyl(0.017, 0.017, 0.008, 14),
        C.lacquer,
        [-0.004, -0.009, 0.078],
        0,
        [1, 1, 1],
        0,
        -Math.PI / 2,
      ),
    );
  out.push(...put(torii(t.m('g', 2.6)), 0, 0, 0.066));
  if (!t.has('bare'))
    out.push(
      ...grove(0.062, t.has('deep') ? 13 : 7, t.n('v', 3)).filter((g) => {
        g.computeBoundingBox();
        // (The way in stays open.)
        const b = g.boundingBox!;
        return (b.min.z + b.max.z) / 2 < 0.03 || Math.abs(b.min.x + b.max.x) / 2 > 0.03;
      }),
    );
  return put(out, 0, 0, 0, 0, s);
}

// ---- the Americas, Africa and Oceania ----

function steps(t: Text): Parts {
  const temple = t.words.some((w) => w[0] === '*') ? t.tint('*', C.lime) : null;
  const out = pyramid({
    w: t.m('w', 9),
    h: t.m('h', 4),
    steps: t.n('n', 4),
    c: t.tint('#', C.pale),
    stairs: t.has('four') ? 4 : 1,
    temple,
    top: t.n('t', 40) / 100,
    d: t.n('d', 100) / 100,
    ...(t.has('thatch') ? { roof: C.thatch } : {}),
  });
  const ramp = t.m('ramp', 0);
  if (ramp)
    for (let i = 0; i < 6; i++)
      out.push(
        part(
          box(t.m('w', 9) * 0.22, (t.m('h', 4) * (6 - i)) / 7, ramp / 6 + 0.001),
          t.tint('#', C.pale),
          [0, 0, (t.m('w', 9) * t.n('d', 100)) / 200 + (ramp * (i + 0.5)) / 6],
        ),
      );
  return out;
}

/** Round thatched temples, or platforms in a row (`n`). */
function roundHouse(t: Text): Parts {
  const [r, h, n] = [t.m('r', 2.6), t.m('h', 2.2), t.n('n', 1)];
  const wall = t.tint('#', C.wood);
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const k = 1 - i * 0.24;
    const x = i ? (i % 2 ? 1 : -1) * r * (1.7 + i * 0.1) : 0;
    const z = i ? r * 0.5 : 0;
    out.push(
      part(cyl(r * k * 1.3, r * k * 1.36, 0.004, 20), C.stone, [x, 0, z]),
      part(cyl(r * k, r * k, h * k, 18), wall, [x, 0.004, z]),
      part(cone(r * k * 1.42, r * k * t.n('k', 130) * 0.01, 18), t.tint('^', C.thatch), [
        x,
        h * k,
        z,
      ]),
      part(box(r * 0.36 * k, h * 0.7 * k, 0.0016), C.shade, [x, 0.004, z + r * k]),
    );
  }
  return out;
}

/** Platforms of stone, square or round (`disc`), `n` of them, perhaps with upright stones. */
function platforms(t: Text): Parts {
  const [w, h, n] = [t.m('w', 6), t.m('h', 1.2), t.n('n', 1)];
  const c = t.tint('#', C.stone);
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.2;
    const k = i ? 0.62 : 1;
    const [x, z] = i ? [Math.cos(a) * w * 1.1, Math.sin(a) * w * 1.1] : [0, 0];
    for (let j = 0; j < 2; j++) {
      const q = k * (1 - j * 0.22);
      out.push(
        t.has('disc')
          ? part(cyl((w / 2) * q, (w / 2) * q * 1.04, h * 0.5, 22), c, [x, j * h * 0.5, z])
          : part(box(w * q, h * 0.5, w * q * 0.76), c, [x, j * h * 0.5, z]),
      );
    }
    if (t.has('hut')) out.push(...put(roundHouse(new Text('rh r1.3 h1 #mud')), x, h, z, 0, k));
  }
  for (let i = 0; i < t.n('up', 0); i++)
    out.push(
      part(box(0.004, 0.018 + (i % 3) * 0.004, 0.004), c, [
        (i / Math.max(1, t.n('up', 1) - 1) - 0.5) * w * 1.1,
        0,
        w * 0.6,
      ]),
    );
  return out;
}

/** Sunken round chambers of the American south-west; `great` beside a small great house. */
function kivas(t: Text): Parts {
  const c: RGB = C.sand;
  const out: Parts = [];
  for (const [x, z, r] of [
    [0, 0, t.m('r', 3)],
    [0.05, 0.022, 0.014],
    [-0.046, 0.026, 0.012],
  ] as const)
    out.push(
      part(cyl(r, r, 0.007, 22), c, [x, 0, z]),
      part(cyl(r * 0.84, r * 0.84, 0.0074, 22), [104, 82, 58], [x, 0, z]),
      part(box(r * 0.2, 0.0085, r * 0.2), c, [x, 0, z]),
    );
  if (t.has('great'))
    for (let i = 0; i < 6; i++)
      out.push(
        part(box(0.017, 0.014 + ((i * 3) % 4) * 0.004, 0.018), c, [(i - 2.5) * 0.0165, 0, -0.045]),
      );
  return out;
}

/** A ring of standing stones. */
function ring(t: Text): Parts {
  const [r, n, h] = [t.m('r', 3.4), t.n('n', 14), t.m('h', 1.6)];
  const c = t.tint('#', C.stone);
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push(
      part(cyl(h * 0.17, h * 0.2, h * (0.8 + ((i * 5) % 4) * 0.1), 8), c, [
        Math.sin(a) * r,
        0,
        Math.cos(a) * r,
      ]),
    );
  }
  if (t.has('two'))
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      out.push(
        part(cyl(h * 0.15, h * 0.18, h * 0.8, 8), c, [
          r * 1.75 + Math.sin(a) * r * 0.6,
          0,
          r + Math.cos(a) * r * 0.6,
        ]),
      );
    }
  return out;
}

/** Twin temples on one pyramid, the double stair between them. */
function twinPyramid(t: Text): Parts {
  const w = t.m('w', 11);
  const h = t.m('h', 5);
  const out = pyramid({ w, h, steps: 4, c: C.lime, stairs: 1, top: 0.5 });
  for (const [s, c] of [
    [-1, [70, 110, 150] as RGB],
    [1, C.lacquer],
  ] as const)
    out.push(
      part(box(w * 0.17, w * 0.13, w * 0.16), C.lime, [s * w * 0.12, h, -w * 0.05]),
      part(box(w * 0.18, w * 0.11, w * 0.17), c, [s * w * 0.12, h + w * 0.13, -w * 0.05]),
      part(box(w * 0.07, w * 0.09, 0.0016), C.shade, [s * w * 0.12, h, w * 0.032]),
    );
  return out;
}

/** The kinds of building, by the first word of a text. */
const KINDS: Readonly<Record<string, (t: Text) => Parts>> = {
  ch: longChurch,
  ro: roundChurch,
  do: eastern,
  tb: timber,
  ir: irish,
  mo: courtMosque,
  ot: ottoman,
  to: tomb,
  tt: tombTower,
  mi: (t) => spire(t.words[0]!, t.m('h', 11), t.tint('#', C.brick), t.tint('*', C.brick)),
  mu: mudMosque,
  tj: tieredMosque,
  na: northernTemple,
  de: deccanTemple,
  ke: keralaTemple,
  ja: jainTemple,
  vh: vihara,
  cv: caves,
  vi: (t) => vimana(t.m('h', 8), t.tint('#', C.sand), t.tint('*', C.gold)),
  tc: (t) =>
    templeCourt(
      t.m('w', 9),
      t.m('h', 7),
      t.tint('#', C.sand),
      t.n('n', 1),
      t.tint('^', C.cream),
      t.tint('*', C.sand),
    ),
  gp: (t) => gopuram(t.m('h', 8), t.tint('#', C.cream)),
  gh: (t) => ghats(t.m('w', 9)),
  kh: khmer,
  cm: chamTowers,
  sg: splitGate,
  cd: (t) => {
    const n = t.n('n', 1);
    const h = t.m('h', 7);
    return Array.from({ length: n }, (_, i) =>
      put(
        candi(h * (i === (n - 1) / 2 ? 1 : 0.8), t.tint('#', C.dark)),
        (i - (n - 1) / 2) * h * 0.85,
        0,
        0,
      ),
    ).flat();
  },
  st: stupas,
  pa: pagodas,
  ha: halls,
  sn: shinto,
  gm: (t) => gompa(t.m('w', 6), t.m('h', 4.6), t.n('n', 2)),
  py: steps,
  tw: twinPyramid,
  mb: (t) => mound(t.m('w', 10), t.m('h', 3), t.n('n', 1), !t.has('bare')),
  ma: (t) => marae(t.m('w', 10)),
  rh: roundHouse,
  pf: platforms,
  kv: kivas,
  rg: ring,
  ba: (t) => barrows(t.n('n', 3), t.m('r', 2)),
  sl: (t) => [part(box(t.m('h', 5) * 0.16, t.m('h', 5), t.m('h', 5) * 0.06), t.tint('#', C.stone))],
};

/** What stands round a building or carries it: words that begin with `+`. */
function setting(parts: Parts, t: Text): Parts {
  let out = parts;
  /** The hill it stands on: how far its foot and its level top reach, and how high it is. */
  let hill: { foot: number; top: number; h: number } | undefined;
  const size = (): { r: number; b: THREE.Box3 } => {
    const b = new THREE.Box3();
    for (const g of out) {
      g.computeBoundingBox();
      b.union(g.boundingBox!);
    }
    return { b, r: Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) };
  };
  for (const w of t.words) {
    if (w[0] !== '+') continue;
    const { r, b } = size();
    const n = Number(/[\d.]+$/.exec(w)?.[0] ?? 0) / 100;
    const what = w.slice(1).replace(/[\d.]+$/, '');
    if (what === 'hill') {
      const h = n || 0.03;
      put(out, 0, h * 0.86, 0);
      const flat = 0.72;
      hill = { foot: (r * 1.28) / flat, top: r * 1.12, h };
      out.push(...peak((r * 1.28) / flat, h, 3, { rock: C.rock, foot: C.grass, flat }));
    } else if (what === 'rock') {
      const h = n || 0.03;
      put(out, 0, h * 0.86, 0);
      out.push(...peak(r * 1.5, h, 5, { rock: C.rock, flat: 0.86 }));
    } else if (what === 'wall')
      out.push(
        ...put(
          precinct(
            (b.max.x - b.min.x) * 1.24,
            (b.max.z - b.min.z) * 1.24,
            n || 0.011,
            t.tint('#', C.pale),
            0.0045,
          ),
          (b.max.x + b.min.x) / 2,
          0,
          (b.max.z + b.min.z) / 2,
        ),
      );
    else if (what === 'grove') out.push(...grove(r * 1.25, 9, 4));
    else if (what === 'tank') {
      const s = n || 0.034;
      out.push(
        part(box(s * 1.3, 0.004, s), C.sand, [0, 0, b.max.z + s * 0.72]),
        part(box(s * 1.05, 0.0046, s * 0.76), C.water, [0, 0, b.max.z + s * 0.72]),
      );
    } else if (what === 'stair' && hill) {
      // Up the front of the hill to its level top, its steps deep enough for sloping land.
      const { foot, top, h } = hill;
      const [n, z0, z1] = [9, top * 0.96, foot * 1.02];
      for (let i = 0; i < n; i++) {
        const y = h * 0.95 * (1 - i / n);
        const d = (z1 - z0) / n;
        out.push(
          part(box(0.017, y + 0.08, d * 1.05), C.pale, [
            (b.max.x + b.min.x) / 2,
            -0.08,
            z0 + (i + 0.5) * d,
          ]),
        );
      }
    } else if (what === 'stair')
      for (let i = 0; i < 7; i++)
        out.push(
          part(box(0.016, 0.0022 * (7 - i), 0.006), C.pale, [
            (b.max.x + b.min.x) / 2,
            0,
            b.max.z + 0.003 + i * 0.006,
          ]),
        );
    else if (what === 'gate')
      out.push(...put(gopuram(n || 0.045, t.tint('^', C.cream)), 0, 0, b.max.z + 0.02));
    else if (what === 'torii') out.push(...put(torii(n || 0.03), 0, 0, b.max.z + 0.02));
    else if (what === 'min') {
      out.push(
        ...put(
          spire('q', n || 0.08, t.tint('#', C.pale), C.lead),
          b.max.x + 0.008,
          0,
          b.min.z + 0.012,
        ),
      );
    } else throw new Error(`no such setting: ${w}`);
  }
  out = out.filter((g) => g.getAttribute('position').count > 0);
  return out;
}

/** Draws the building a text tells of. */
export function drawSacred(text: string): Parts {
  const t = new Text(text);
  const make = KINDS[t.kind];
  if (!make) throw new Error(`no such building: ${text}`);
  return put(setting(make(t), t), 0, 0, 0, 0, t.n('X', 100) / 100);
}
