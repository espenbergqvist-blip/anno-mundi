/** Monument pictures (Phase 19, W11): south asia. */
import { elephant, horse, ship } from '../illustrations/kit.ts';
import type { MonumentArt } from './card.ts';
import {
  B,
  INK,
  L,
  R,
  T,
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
  moon,
  peaks,
  poly,
  reflect,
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

const GOLD = '#dcae48';
const MONK = { cloth: '#d98a2e', trim: '#c4701f', head: 'hair' } as const;
const WHITE_ROBE = { cloth: '#f1ead8', trim: '#e2d6b8' } as const;
type Prof = readonly (readonly [half: number, height: number])[];

/** Square storeys seen from the front: an outline of half widths and heights, shaded to the right. */
function sided(a: Art, x: number, y: number, prof: Prof, col: string, shade = 0.26): string {
  const side = (s: number): Pt[] => prof.map(([r, h]) => [x + s * r, y - h]);
  const dark = [...prof.map(([r, h]): Pt => [x + r * 0.52, y - h]), ...side(1).reverse()];
  return (
    poly(a, [...side(-1), ...side(1).reverse()], col, { line: 0.5 }) +
    `<path d="M${dark.map(([u, v]) => `${f(u)} ${f(v)}`).join('L')}Z" fill="#24140c" opacity="${shade}"/>` +
    strokes(
      a,
      prof.slice(1, -1).map(([r, h]) => [x - r, y - h, x + r, y - h] as const),
      darken(col, 0.5),
      0.4,
      0.6,
    )
  );
}

/** The gilded pot that crowns a temple tower. */
function pot(a: Art, x: number, y: number, s: number, col = GOLD): string {
  return (
    a.p.line(`M${f(x)} ${f(y)}v${f(-s * 2.6)}`, darken(col, 0.2), 0.8) +
    a.p.shape(
      `M${f(x - s * 0.5)} ${f(y)}h${f(s)}l${f(-s * 0.2)} ${f(-s * 0.4)}q${f(s * 0.7)} ${f(-s * 0.7)} 0 ${f(-s * 1.1)}h${f(-s * 0.6)}q${f(-s * 0.7)} ${f(s * 0.4)} 0 ${f(s * 1.1)}z`,
      col,
      { line: 0.4 },
    )
  );
}

function pennant(a: Art, x: number, y: number, h: number, col = '#c23a2c'): string {
  return (
    a.p.line(`M${f(x)} ${f(y)}v${f(-h)}`, '#6a4a2a', 0.7) +
    a.p.shape(
      `M${f(x)} ${f(y - h)}q${f(h * 0.4)} ${f(h * 0.05)} ${f(h * 0.95)} ${f(h * 0.18)}q${f(-h * 0.5)} ${f(h * 0.12)} ${f(-h * 0.95)} ${f(h * 0.2)}z`,
      col,
      { line: 0.35 },
    )
  );
}

/** Half width of a curved northern tower at height t: `orissa` stays upright and closes late. */
const curve = (t: number, orissa: boolean): number =>
  orissa ? 0.4 + 0.6 * (1 - t ** 3.6) ** 0.85 : 0.2 + 0.8 * (1 - t ** 1.75) ** 0.95;

/** A curved northern tower: upright ribs, level bands, a ribbed stone disc and a gilded pot. */
function spire(
  a: Art,
  x: number,
  y: number,
  r: number,
  h: number,
  col: string,
  o: { orissa?: boolean; bands?: number; flag?: string; crown?: number; pot?: string } = {},
): string {
  const n = 12;
  const K = (t: number) => curve(t, o.orissa ?? false);
  const run = (u: number): string =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n;
      return `${f(x + u * r * K(t))} ${f(y - h * t)}`;
    }).join('L');
  const back = (u: number): string =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = 1 - i / n;
      return `${f(x + u * r * K(t))} ${f(y - h * t)}`;
    }).join('L');
  const strip = (u: number, v: number, c: string, op = 1, line: number | false = false): string =>
    a.p.shape(`M${run(u)}L${back(v)}Z`, c, { line, op });
  let out = strip(-1, 1, col, 1, 0.6);
  out += strip(-0.86, -0.5, lighten(col, 0.16)) + strip(-0.26, 0.26, lighten(col, 0.24));
  out += strip(0.5, 0.86, darken(col, 0.2)) + strip(0.26, 0.5, darken(col, 0.38));
  out += strip(-0.5, -0.26, darken(col, 0.24)) + strip(0.86, 1, darken(col, 0.42));
  const bands = o.bands ?? Math.max(4, Math.round(h / 6));
  const lines: [number, number, number, number][] = [];
  for (let i = 1; i < bands; i++) {
    const t = i / bands;
    const w = r * K(t);
    const yy = y - h * t;
    lines.push([x - w, yy, x - w * 0.5, yy], [x + w * 0.5, yy, x + w, yy]);
    if (i % 2) lines.push([x - w * 0.26, yy, x + w * 0.26, yy]);
  }
  out += strokes(a, lines, darken(col, 0.55), 0.45, 0.65);
  const c = (o.crown ?? 1) * r * K(1);
  const top = y - h;
  if (o.crown !== 0) {
    out += `<ellipse cx="${f(x)}" cy="${f(top - c * 0.18)}" rx="${f(c * 0.72)}" ry="${f(c * 0.2)}" fill="${darken(col, 0.3)}"/>`;
    out += a.p.shape(
      `M${f(x - c * 1.06)} ${f(top - c * 0.56)}q0 ${f(-c * 0.36)} ${f(c * 0.5)} ${f(-c * 0.36)}h${f(c * 1.12)}q${f(c * 0.5)} 0 ${f(c * 0.5)} ${f(c * 0.36)}q0 ${f(c * 0.36)} ${f(-c * 0.5)} ${f(c * 0.36)}h${f(-c * 1.12)}q${f(-c * 0.5)} 0 ${f(-c * 0.5)} ${f(-c * 0.36)}z`,
      lighten(col, 0.1),
      { line: 0.5 },
    );
    out += strokes(
      a,
      [-0.7, -0.35, 0, 0.35, 0.7].map(
        (u) => [x + u * c, top - c * 0.86, x + u * c, top - c * 0.26] as const,
      ),
      darken(col, 0.5),
      0.4,
      0.7,
    );
    out += pot(a, x, top - c * 0.9, c * 0.44, o.pot ?? GOLD);
  }
  if (o.flag) out += pennant(a, x + 0.5, top - c * 1.4, c * 2.2, o.flag);
  return out;
}

/** A stepped pyramid of level slabs, with a ribbed crown (hall roofs of the north and east). */
function slabs(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  col: string,
  o: { top?: number; crown?: boolean; gaps?: readonly number[] } = {},
): string {
  const top = o.top ?? 0.24;
  const prof: [number, number][] = [];
  let out = '';
  for (let i = 0; i < n; i++) {
    const k = (w / 2) * (1 - (i / n) * (1 - top));
    const gap = o.gaps?.includes(i) ? 0.76 : 0.93;
    const [y0, y1] = [(h * i) / n, (h * (i + 1)) / n];
    prof.push([k, y0], [k, y0 + (y1 - y0) * 0.55], [k * gap, y0 + (y1 - y0) * 0.6], [k * gap, y1]);
  }
  out += sided(a, x, y, prof, col, 0.24);
  if (o.crown !== false) {
    const c = (w / 2) * top * 0.9;
    const t = y - h;
    out += a.p.shape(
      `M${f(x - c * 0.8)} ${f(t)}Q${f(x - c * 1.4)} ${f(t - c * 0.7)} ${f(x - c * 0.5)} ${f(t - c * 0.95)}H${f(x + c * 0.5)}Q${f(x + c * 1.4)} ${f(t - c * 0.7)} ${f(x + c * 0.8)} ${f(t)}Z`,
      lighten(col, 0.08),
      { line: 0.45 },
    );
    out += pot(a, x, t - c * 0.95, Math.max(1.6, c * 0.4));
  }
  return out;
}

/** Tiers of a southern tower, each set with a row of small domed shrines, narrowing to `top`. */
function storeys(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  col: string,
  o: { top?: number; cells?: number; tones?: readonly string[] } = {},
): string {
  const top = o.top ?? 0.3;
  let out = '';
  for (let i = 0; i < n; i++) {
    const k = (w / 2) * (1 - (i / n) * (1 - top));
    const y0 = y - (h * i) / n;
    const hh = h / n;
    const c = o.tones ? o.tones[i % o.tones.length]! : col;
    out += sided(
      a,
      x,
      y0,
      [
        [k * 0.93, 0],
        [k * 0.93, hh * 0.5],
        [k, hh * 0.56],
        [k * 0.98, hh * 0.72],
        [k * 0.9, hh * 0.78],
        [k * 0.9, hh],
      ],
      c,
      0.28,
    );
    // The little shrines: domed at the corners, long and barrel-roofed in the middle.
    const m = Math.max(3, (o.cells ?? 7) - Math.floor((i / n) * 3));
    let d = '';
    let holes = '';
    for (let j = 0; j < m; j++) {
      const cx = x - k + (2 * k * (j + 0.5)) / m;
      const s = (k / m) * (j === (m - 1) / 2 ? 1.02 : 0.74);
      const b = y0 - hh * 0.72;
      d += `M${f(cx - s)} ${f(b)}q${f(-s * 0.1)} ${f(-hh * 0.44)} ${f(s)} ${f(-hh * 0.52)}q${f(s * 1.1)} ${f(hh * 0.08)} ${f(s)} ${f(hh * 0.52)}z`;
      holes += `M${f(cx - s * 0.36)} ${f(y0)}v${f(-hh * 0.4)}h${f(s * 0.72)}v${f(hh * 0.4)}z`;
    }
    out += `<path d="${holes}" fill="${darken(c, 0.55)}" opacity="0.75"/>`;
    out += a.p.shape(d, lighten(c, 0.16), { line: 0.35 });
  }
  return out;
}

/** A wall broken into projecting piers with small roofed niches, plinth and cornice. */
function piers(
  a: Art,
  x0: number,
  x1: number,
  y: number,
  h: number,
  n: number,
  col: string,
  niches = true,
): string {
  const w = x1 - x0;
  const x = (x0 + x1) / 2;
  let out = sided(
    a,
    x,
    y,
    [
      [w / 2 + 3, 0],
      [w / 2 + 3, h * 0.08],
      [w / 2 + 0.6, h * 0.16],
      [w / 2 + 1.6, h * 0.2],
      [w / 2, h * 0.25],
      [w / 2, h * 0.86],
      [w / 2 + 3.4, h * 0.9],
      [w / 2 + 1, h],
    ],
    col,
    0.2,
  );
  const step = w / n;
  let light = '';
  let dark = '';
  let roof = '';
  for (let i = 0; i < n; i++) {
    const cx = x0 + step * (i + 0.5);
    light += `M${f(cx - step * 0.36)} ${f(y - h * 0.25)}h${f(step * 0.72)}V${f(y - h * 0.86)}h${f(-step * 0.72)}z`;
    if (!niches) continue;
    dark += archPath(cx, y - h * 0.28, step * 0.34, h * 0.32, 'round');
    roof += `M${f(cx - step * 0.28)} ${f(y - h * 0.62)}l${f(step * 0.1)} ${f(-h * 0.05)}l${f(step * 0.08)} ${f(-h * 0.1)}h${f(step * 0.2)}l${f(step * 0.08)} ${f(h * 0.1)}l${f(step * 0.1)} ${f(h * 0.05)}z`;
  }
  out += a.p.shape(light, lighten(col, 0.1), { line: 0.35 });
  if (niches)
    out +=
      `<path d="${dark}" fill="${darken(col, 0.6)}"/>` +
      a.p.shape(roof, lighten(col, 0.24), { line: 0.3 });
  return out;
}

/** Turned temple pillars: square foot, slim waist, round cushion and a broad bracket. */
function pillars(
  a: Art,
  x0: number,
  x1: number,
  y: number,
  h: number,
  n: number,
  w: number,
  col: string,
): string {
  let d = '';
  let hi = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
    const p = (u: number, t: number) => `${f(x + u * w)} ${f(y - h * t)}`;
    const half = [
      [0.62, 0],
      [0.62, 0.3],
      [0.42, 0.34],
      [0.36, 0.52],
      [0.58, 0.6],
      [0.36, 0.68],
      [0.34, 0.76],
      [0.66, 0.82],
      [0.5, 0.88],
      [1, 0.94],
      [1, 1],
    ] as const;
    d += `M${half.map(([u, t]) => p(-u, t)).join('L')}L${[...half]
      .reverse()
      .map(([u, t]) => p(u, t))
      .join('L')}Z`;
    hi += `M${p(-0.24, 0.04)}L${p(-0.2, 0.74)}`;
  }
  return a.p.shape(d, col, { line: 0.4 }) + a.p.line(hi, lighten(col, 0.45), w * 0.18, 0.6);
}

/** A seated ox of stone or bronze, facing right (`flip`: left). */
function nandi(a: Art, x: number, y: number, s: number, col: string, flip = false): string {
  const d = flip ? -1 : 1;
  const q = (u: number, v: number) => `${f(x + d * u * s)} ${f(y - v * s)}`;
  return (
    a.p.shape(
      `M${q(-15, 0)}Q${q(-18, 8)} ${q(-11, 11)}Q${q(-2, 12)} ${q(1, 14)}Q${q(4, 17)} ${q(6, 13)}L${q(9, 18)}Q${q(12, 21)} ${q(15, 18)}L${q(19, 13)}Q${q(20, 11)} ${q(17, 10.4)}L${q(13, 11)}Q${q(12, 6)} ${q(12, 3)}L${q(16, 2.6)}L${q(16, 0)}Z`,
      col,
      { line: 0.5 },
    ) +
    a.p.line(
      `M${q(10, 19)}Q${q(8, 23)} ${q(11, 25)}M${q(12.6, 19.6)}Q${q(13.4, 23)} ${q(16, 24)}M${q(-10, 2.4)}Q${q(-2, 6)} ${q(3, 2.4)}M${q(5, 13)}Q${q(8, 8)} ${q(12, 9)}`,
      darken(col, 0.45),
      0.8 * s ** 0.5,
    )
  );
}

/** Far fields and trees between two heights, in soft strips. */
function fields(a: Art, y0: number, y1: number, cols: readonly string[]): string {
  let out = '';
  const n = cols.length;
  for (let i = 0; i < n; i++) {
    const [ya, yb] = [y0 + ((y1 - y0) * i) / n, y0 + ((y1 - y0) * (i + 1)) / n];
    out += `<path d="M${L} ${f(ya + rnd(a, -1, 1))}Q${f(rnd(a, 120, 300))} ${f(ya - rnd(a, 1, 3))} ${R} ${f(ya)}V${f(yb + 3)}H${L}Z" fill="${cols[i]!}"/>`;
  }
  return out;
}

/** Lakkundi: Attimabbe's Jain temple from the side, in early light, with her copyists at work. */
const brahmaJinalaya: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#8fa093';
    const back =
      sky(a, ['#6f9cc4', '#c3d6cf', '#f7e2ae'], 168) +
      sunDisc(a, 372, 132, 9) +
      clouds(a, 52, 4, '#fff4dc', 0.7, 30) +
      ridge(a, 166, '#a9b59a', 8, 5) +
      fields(a, 166, 186, ['#a3a765', '#8f9a55', '#a99a5c']) +
      thicket(a, L, 60, 172, 9, '#5f7f43') +
      thicket(a, 340, R, 170, 8, '#6a8748') +
      ground(a, 184, '#a08a5c');
    let m = shadow(a, 200, 206, 250, 30, 0.2);
    m += block(a, 196, 207, 268, 7, 0, darken(st, 0.12)) + block(a, 196, 200, 258, 5, 0, st);
    // The sanctuary and its square, stepped tower.
    m +=
      piers(a, 84, 148, 195, 44, 5, st) +
      storeys(a, 116, 151, 70, 62, 4, st, { top: 0.5, cells: 5 });
    m += sided(
      a,
      116,
      89,
      [
        [13, 0],
        [12, 6],
        [20, 9],
        [19, 14],
        [14, 20],
        [6, 24],
        [3, 25],
      ],
      lighten(st, 0.06),
    );
    m += pot(a, 116, 64, 4.4);
    // The projection over the vestibule, then the closed hall.
    m += sided(
      a,
      157,
      151,
      [
        [10, 0],
        [10, 24],
        [7, 34],
        [2, 40],
      ],
      darken(st, 0.06),
    );
    m += piers(a, 148, 226, 195, 40, 7, lighten(st, 0.04));
    const eave = (x0: number, x1: number, y: number, k = 1): string =>
      poly(
        a,
        [
          [x0 + 5, y - 5 * k],
          [x1 - 5, y - 5 * k],
          [x1 + 5, y + 4 * k],
          [x0 - 5, y + 4 * k],
        ],
        darken(st, 0.16),
      ) + strokes(a, [[x0 - 1, y, x1 + 1, y]], darken(st, 0.5), 0.5);
    m += merlonsOf(a, 150, 224, 155, st) + eave(150, 226, 158);
    // The open hall: turned pillars, stone seats around it, a deep sloping eave.
    m += `<rect x="232" y="164" width="92" height="31" fill="#2f2c24"/>`;
    m += pillars(a, 246, 310, 195, 31, 4, 3.4, darken(st, 0.25));
    m += pillars(a, 236, 322, 195, 33, 5, 5, lighten(st, 0.12));
    m +=
      poly(
        a,
        [
          [227, 195],
          [331, 195],
          [335, 182],
          [223, 182],
        ],
        lighten(st, 0.06),
      ) + arcade(a, 279, 193, 100, 8, 14, { fill: darken(st, 0.35), gap: 0.5 });
    m +=
      `<rect x="268" y="164" width="22" height="31" fill="#211f19"/>` +
      pillars(a, 268, 290, 195, 32, 2, 4.4, lighten(st, 0.2));
    m +=
      block(a, 279, 162, 104, 6, 0, st) +
      merlonsOf(a, 230, 328, 152, st) +
      eave(228, 330, 160, 1.3);
    m += steps(a, 279, 208, 30, 13, 5, lighten(st, 0.16), 0.8);
    // The free-standing pillar of a Jain court.
    const back2 =
      block(a, 374, 192, 16, 5, 0, st) +
      drum(a, 374, 187, 3.4, 66, st, { rxTop: 2.6 }) +
      block(a, 374, 121, 11, 3, 0, st) +
      arcade(a, 374, 118, 11, 8, 2, { fill: '#4a4a40' }) +
      slabs(a, 374, 110, 13, 6, 2, st, { top: 0.4 });
    const front =
      folk(a, [
        [64, 226, 28, 0, { ...WHITE_ROBE, pose: 'sit' }],
        [88, 229, 28, 1, { pose: 'sit', cloth: '#d99a3a', flip: true }],
        [112, 226, 27, 2, { ...WHITE_ROBE, pose: 'sit' }],
        [
          150,
          225,
          29,
          3,
          { cloth: '#a8352b', trim: '#e2b84a', head: 'veil', pose: 'offer', flip: true },
        ],
        [236, 222, 25, 4, { pose: 'carry' }],
        [330, 224, 26, 0, { pose: 'offer', flip: true }],
      ]) +
      leafBooks(a, 76, 231) +
      leafBooks(a, 101, 233) +
      leafBooks(a, 126, 230) +
      grove(a, [
        [30, 222, 92, 'round'],
        [394, 212, 58, 'palm'],
      ]);
    return { back: back + back2, main: m, front, box: [76, 56, 336, 208] };
  },
};

/** The low parapet of small shrines along a temple's flat roof. */
function merlonsOf(a: Art, x0: number, x1: number, y: number, col: string): string {
  const n = Math.round((x1 - x0) / 9);
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / n;
    d += `M${f(x - 3.4)} ${f(y)}v-3q0 -4 3.4 -5q3.4 1 3.4 5v3z`;
  }
  return a.p.shape(d, lighten(col, 0.14), { line: 0.35 });
}

/** A pile of palm-leaf books tied with cord. */
function leafBooks(a: Art, x: number, y: number): string {
  return (
    a.p.shape(`M${x - 7} ${y}h14v-2.4h-14zM${x - 6} ${y - 2.6}h13v-2.2h-13z`, '#e0c78c', {
      line: 0.4,
    }) + a.p.line(`M${x - 2} ${y}v-4.8M${x + 3} ${y}v-4.8`, '#a8352b', 0.7)
  );
}

/** Thanjavur: the great granite tower rising over its court at the end of the day. */
const brihadisvara: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#c99f6e';
    let back =
      sky(a, ['#5a6a9c', '#c98f86', '#f4b46a', '#fbdc92'], 178) +
      glow(a, 300, 150, 120, '#ffe0a0', 0.7) +
      clouds(a, 70, 5, '#f8c79a', 0.55, 50) +
      thicket(a, L, R, 172, 12, '#6a7040');
    // The two-storeyed cloister round the court, with resting bulls on its roof.
    for (const [x, w] of [
      [66, 116],
      [354, 116],
    ] as const) {
      back +=
        block(a, x, 184, w, 24, 0, '#b58a60') +
        arcade(a, x, 184, w - 4, 16, 9, { kind: 'flat', fill: '#4a2e20' }) +
        strokes(a, [[x - w / 2, 164, x + w / 2, 164]], '#5a3a26', 0.8);
      for (let i = 0; i < 6; i++)
        back += nandi(a, x - w / 2 + 12 + i * 19, 160, 0.36, '#c99f6e', x > 200);
    }
    back += ground(a, 182, '#cfa36c', 'none');
    const paving: [number, number, number, number][] = [];
    for (let i = 0; i < 8; i++) paving.push([L, 186 + i ** 1.6 * 2.3, R, 186 + i ** 1.6 * 2.3]);
    for (let i = -8; i <= 8; i++) paving.push([210 + i * 26, 184, 210 + i * 56, B]);
    back += strokes(a, paving, '#8a6440', 0.5, 0.45);
    // Two storeys of wall, thirteen of tower, the great round capstone.
    let m = shadow(a, 214, 192, 130, 120, 0.24);
    m += block(a, 210, 193, 136, 8, 0, darken(st, 0.14));
    m += piers(a, 150, 270, 185, 25, 9, st) + piers(a, 152, 268, 160, 21, 9, lighten(st, 0.06));
    m += storeys(a, 210, 139, 112, 84, 13, st, { top: 0.27, cells: 9 });
    m += sided(
      a,
      210,
      55,
      [
        [12, 0],
        [10, 3],
        [17, 5],
        [19, 10],
        [15, 16],
        [7, 20],
        [3, 21],
      ],
      lighten(st, 0.12),
    );
    m += a.p.shape('M205 46q5 -8 10 0z', lighten(st, 0.3), { line: 0.4 }) + pot(a, 210, 34.5, 4.6);
    // The hall and stairs before the tower.
    m += piers(a, 176, 244, 196, 27, 4, lighten(st, 0.1), false);
    m +=
      `<path d="${archPath(210, 196, 13, 21, 'flat')}" fill="#2a160e"/>` +
      glow(a, 210, 188, 13, '#ffcf7a', 0.75);
    m += merlonsOf(a, 176, 244, 170, st) + pillars(a, 199, 221, 196, 25, 2, 5, lighten(st, 0.2));
    for (const s of [-1, 1])
      m += poly(
        a,
        [
          [210 + s * 36, 197],
          [210 + s * 60, 211],
          [210 + s * 48, 211],
          [210 + s * 24, 197],
        ],
        lighten(st, 0.14),
      );
    m += steps(a, 210, 211, 48, 14, 6, lighten(st, 0.2), 0.7);
    const front =
      block(a, 84, 222, 66, 9, 0, darken(st, 0.1)) +
      block(a, 84, 213, 58, 3, 0, st) +
      nandi(a, 82, 210, 1.5, '#7d6552') +
      elephant(a.p, 342, 232, 34) +
      folk(a, [
        [166, 224, 23, 0, { pose: 'offer' }],
        [178, 228, 24, 1, { ...WHITE_ROBE, pose: 'offer' }],
        [250, 226, 24, 2, { pose: 'carry', flip: true }],
        [264, 230, 25, 3, { pose: 'lantern', flip: true }],
        [130, 226, 24, 4, { ...WHITE_ROBE, pose: 'bow', flip: true }],
        [300, 233, 26, 1, { pose: 'staff', flip: true }],
      ]) +
      grove(a, [
        [26, 192, 66, 'palm'],
        [396, 194, 72, 'palm'],
      ]);
    return { back, main: m, front, box: [140, 28, 280, 194] };
  },
};

/** A seated Buddha image cut in rock, in meditation: outline and a few folds only. */
function seated(a: Art, x: number, y: number, s: number, col: string): string {
  const q = (u: number, v: number) => `${f(x + u * s)} ${f(y - v * s)}`;
  return (
    a.p.shape(
      `M${q(-30, 0)}Q${q(-36, 7)} ${q(-24, 12)}L${q(-20, 16)}Q${q(-25, 30)} ${q(-17, 44)}Q${q(-12, 49)} ${q(-5, 50)}L${q(5, 50)}Q${q(12, 49)} ${q(17, 44)}Q${q(25, 30)} ${q(20, 16)}L${q(24, 12)}Q${q(36, 7)} ${q(30, 0)}Z`,
      col,
      { line: 0.6 },
    ) +
    a.p.line(
      `M${q(-14, 42)}Q${q(-15, 26)} ${q(-13, 14)}M${q(14, 42)}Q${q(15, 26)} ${q(13, 14)}M${q(-26, 10)}Q${q(0, 2)} ${q(26, 10)}M${q(-8, 13)}Q${q(0, 17)} ${q(8, 13)}Q${q(0, 10)} ${q(-8, 13)}M${q(12, 47)}Q${q(2, 34)} ${q(-12, 26)}M${q(9, 48)}Q${q(0, 38)} ${q(-13, 32)}M${q(-22, 4)}Q${q(0, -1)} ${q(22, 4)}`,
      darken(col, 0.42),
      0.6,
      0.8,
    ) +
    calmHead(a, x, y - 50 * s, s, col)
  );
}

/** The head of a carved image: closed eyes, long ears, the hair in rows. */
function calmHead(a: Art, x: number, y: number, s: number, col: string): string {
  const q = (u: number, v: number) => `${f(x + u * s)} ${f(y - v * s)}`;
  return (
    a.p.shape(
      `M${q(-4, -1)}L${q(-4, 3)}Q${q(-9, 6)} ${q(-9, 13)}Q${q(-9, 22)} ${q(-3, 23)}Q${q(0, 28)} ${q(3, 23)}Q${q(9, 22)} ${q(9, 13)}Q${q(9, 6)} ${q(4, 3)}L${q(4, -1)}Z`,
      lighten(col, 0.08),
      { line: 0.5 },
    ) +
    a.p.shape(
      `M${q(-9, 14)}Q${q(-9, 22)} ${q(-3, 23)}Q${q(0, 28)} ${q(3, 23)}Q${q(9, 22)} ${q(9, 14)}Q${q(5, 19)} ${q(0, 19)}Q${q(-5, 19)} ${q(-9, 14)}Z`,
      darken(col, 0.2),
      { line: 0.35 },
    ) +
    a.p.line(
      `M${q(-6, 12)}Q${q(-3.6, 10.8)} ${q(-1.6, 12)}M${q(1.6, 12)}Q${q(3.6, 10.8)} ${q(6, 12)}M${q(-2, 6.4)}Q${q(0, 5.6)} ${q(2, 6.4)}`,
      darken(col, 0.5),
      0.5,
    )
  );
}

/** Polonnaruwa: four images in one long face of banded rock, in a forest clearing after rain. */
const galVihara: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const rock = '#9d9284';
    const im = '#b7a78f';
    const back =
      sky(a, ['#a9c8c4', '#dfe8cf', '#f3eecb'], 110) +
      thicket(a, L - 10, R + 10, 74, 42, '#6f9a6a') +
      thicket(a, L - 10, R + 10, 92, 34, '#4c7a45') +
      mist(a, 62, 44, '#fbf8e2', 0.55) +
      ground(a, 190, '#8fa05a');
    let m = a.p.shape(
      'M18 204L16 132Q22 92 60 84Q96 66 150 72Q190 60 236 66Q300 72 346 92Q396 102 402 150L404 204Z',
      rock,
      { line: 0.7 },
    );
    m += a.p.shape(
      'M18 204L16 132Q22 92 60 84Q96 66 150 72Q190 60 236 66Q300 72 346 92Q392 101 401 140Q330 104 236 96Q120 90 40 108Q26 118 24 204Z',
      lighten(rock, 0.24),
      { line: false },
    );
    // The bands that run through the stone.
    let veins = '';
    for (let i = 0; i < 9; i++) {
      const y = 104 + i * 11;
      veins += `M22 ${f(y + 6)}Q${f(rnd(a, 80, 140))} ${f(y - rnd(a, 4, 12))} 210 ${f(y - 4)}T400 ${f(y + rnd(a, 4, 12))}`;
    }
    m += a.p.line(veins, darken(rock, 0.32), 0.9, 0.4) + a.p.line(veins, '#e6dcc6', 0.5, 0.4);
    // First seated image in its shallow bay, on a carved throne.
    m += a.p.shape('M38 200V126Q40 98 78 96Q116 98 118 126V200Z', darken(rock, 0.24), {
      line: 0.5,
    });
    m += a.p.line('M48 186V130Q50 108 78 106Q106 108 108 130V186', lighten(rock, 0.2), 1.1, 0.8);
    m +=
      block(a, 78, 200, 74, 14, 0, im) + arcade(a, 78, 198, 70, 8, 7, { fill: darken(im, 0.35) });
    m += seated(a, 78, 186, 1.06, im);
    // The small shrine cut into the rock, behind pillars.
    m += `<path d="${archPath(160, 198, 54, 68, 'flat')}" fill="#33291f"/>`;
    m +=
      `<ellipse cx="160" cy="158" rx="19" ry="24" fill="#5c4c3a"/>` +
      block(a, 160, 194, 40, 8, 0, darken(im, 0.24)) +
      seated(a, 160, 186, 0.62, darken(im, 0.06));
    m += pillars(a, 136, 184, 198, 68, 2, 5, lighten(rock, 0.12));
    // The standing image, arms folded, and the long reclining one beside it.
    const S = (u: number, v: number) => `${f(218 + u)} ${f(200 - v)}`;
    m += a.p.shape(
      `M${S(-20, 0)}V${f(200 - 108)}Q${S(0, 132)} ${S(20, 108)}V200Z`,
      darken(rock, 0.2),
      { line: 0.4 },
    );
    m += `<ellipse cx="218" cy="200" rx="17" ry="4" fill="${im}" stroke="${INK}" stroke-width="0.5"/>`;
    m += a.p.shape(
      `M${S(-8, 1)}L${S(-10, 40)}Q${S(-13, 60)} ${S(-14, 74)}Q${S(-13, 84)} ${S(-4, 86)}H${f(222)}Q${S(13, 84)} ${S(14, 74)}Q${S(13, 60)} ${S(10, 40)}L${S(8, 1)}Z`,
      im,
      { line: 0.6 },
    );
    m += a.p.line(
      `M${S(-12, 66)}Q${S(0, 72)} ${S(11, 62)}M${S(12, 66)}Q${S(0, 60)} ${S(-10, 60)}M${S(-9, 50)}Q${S(0, 44)} ${S(9, 50)}M${S(-9, 38)}Q${S(0, 32)} ${S(9, 38)}M${S(-8, 26)}Q${S(0, 20)} ${S(8, 26)}M${S(-8, 14)}Q${S(0, 8)} ${S(8, 14)}`,
      darken(im, 0.42),
      0.6,
      0.8,
    );
    m += calmHead(a, 218, 114, 0.94, im);
    m += a.p.shape('M246 204V198H398V204Z', darken(im, 0.14), { line: 0.5 });
    m += a.p.shape(
      'M272 198Q268 184 276 178Q288 170 300 174Q330 176 352 184Q378 188 394 189Q398 190 397 198Z',
      im,
      { line: 0.6 },
    );
    m += a.p.line(
      'M286 176Q300 188 298 198M300 175Q318 186 318 197M322 178Q338 188 338 197M344 183Q356 190 357 197M284 194Q320 184 392 193',
      darken(im, 0.42),
      0.6,
      0.8,
    );
    m += a.p.shape('M246 198Q244 188 252 187H272Q278 192 274 198Z', lighten(im, 0.1), {
      line: 0.5,
    });
    m += `<g transform="translate(276 180) rotate(-83)">${calmHead(a, 0, 0, 1, im)}</g>`;
    m += a.p.line('M250 193h16', darken(im, 0.4), 0.6, 0.6);
    let front = thicket(a, L, 44, 206, 9, '#4f7a3a') + thicket(a, 380, R, 208, 10, '#4f7a3a');
    front += `<ellipse cx="196" cy="226" rx="62" ry="5" fill="#a9c4b4" opacity="0.7"/>`;
    front +=
      folk(a, [
        [104, 220, 26, 0, { ...MONK, pose: 'bow', flip: true }],
        [118, 224, 26, 1, { ...MONK, pose: 'offer', flip: true }],
        [248, 222, 25, 2, { ...WHITE_ROBE, pose: 'offer', flip: true }],
        [262, 226, 26, 3, { ...WHITE_ROBE, pose: 'offer' }],
        [326, 222, 25, 4, { ...MONK, pose: 'sit' }],
        [344, 225, 25, 5, { ...MONK, pose: 'sit' }],
      ]) +
      grove(a, [
        [22, 214, 128, 'palm'],
        [398, 216, 112, 'round', '#46733a'],
      ]);
    return {
      back,
      main: m,
      front,
      box: [18, 66, 402, 204],
      tear: [150, 66, 330, 190],
      uncracked: true,
    };
  },
};

/** Shravanabelagola: the standing figure over its hilltop cloister, far off, before sunrise. */
const gommateshwara: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const hill = '#6b6674';
    const back =
      sky(a, ['#3d4d80', '#8f86a8', '#f0a98a', '#fbdca4'], 176) +
      stars(a, 14, 50) +
      glow(a, 214, 92, 130, '#ffe9bc', 0.95) +
      clouds(a, 110, 4, '#f7c3a4', 0.5, 30) +
      ridge(a, 178, '#a493a4', 10, 5) +
      ridge(a, 184, '#7f7a86', 7, 8);
    let h = a.p.shape(
      'M24 204Q58 188 86 160Q112 130 150 123Q214 114 276 124Q318 134 344 166Q366 192 400 204Z',
      hill,
      { line: 0.6 },
    );
    h += a.p.shape(
      'M24 204Q58 188 86 160Q112 130 150 123Q176 119 200 119Q150 140 132 168Q118 190 112 204Z',
      lighten(hill, 0.2),
      { line: false },
    );
    h += a.p.line(
      'M120 150q16 14 10 40M160 134q8 24 -4 60M268 130q-6 30 14 62M306 142q4 24 24 44M240 128q8 30 0 70',
      darken(hill, 0.35),
      0.8,
      0.6,
    );
    // Hundreds of steps cut in the rock.
    const stair: [number, number, number, number][] = [];
    for (let i = 0; i < 30; i++) {
      const t = i / 29;
      const x = 196 + 18 * Math.sin(t * 2.6) * (1 - t) + 12 * t;
      stair.push([x - 5 + t * 2, 204 - 82 * t, x + 5 - t * 2, 204 - 82 * t]);
    }
    h += strokes(a, stair, '#d9cbbb', 1.5, 0.85);
    h += thicket(a, 40, 96, 202, 9, '#4d5a4a') + thicket(a, 322, 392, 203, 9, '#4d5a4a');
    // The colossus: a still outline of pale granite, creepers about the arms and legs.
    const g = '#8d8088';
    const body =
      'M200 126Q199 106 202 92Q199 82 200 73Q196 85 195.4 101Q193.6 105 191.4 101Q190 82 194 66Q196 59.6 205 58L209 56.4V52.6Q206.6 50 206 46Q204 45 204.4 41.6L205.6 42Q205.6 35 210 33.4Q213 29.6 216 33.4Q220.4 35 220.4 42L221.6 41.6Q222 45 220 46Q219.4 50 217 52.6V56.4L221 58Q230 59.6 232 66Q236 82 234.6 101Q232.4 105 230.6 101Q230 85 226 73Q227 82 224 92Q227 106 226 126Z';
    let m = glow(a, 213, 76, 62, '#fff3d0', 0.8) + a.p.shape(body, g, { line: 0.6 });
    // First light along its left side.
    m += a.p.line(
      'M201 124Q200 106 203 92M192.4 98Q191.4 82 195 67Q197 61 205 59.4M206.8 42Q206.6 36.4 210.6 34.6',
      '#ffe6c0',
      1.3,
      0.9,
    );
    m += a.p.line('M213 96V126M206 72Q213 76 220 72', darken(g, 0.35), 0.6, 0.6);
    m += a.p.line(
      'M202 122q9 -3 9 -8q-9 -2 -9 -8q8 -3 10 -9M224 122q-9 -3 -9 -8q9 -2 9 -8q-8 -3 -10 -9M193 92q4 -3 4 -7q-4 -3 -2 -8q4 -2 5 -5M233 92q-4 -3 -4 -7q4 -3 2 -8q-4 -2 -5 -5',
      '#55624a',
      0.9,
      0.9,
    );
    // The cloister that hides its feet, with a gate.
    const wall = '#bba694';
    m += block(a, 213, 132, 116, 18, 0, wall) + courses(a, 155, 271, 132, 18, 4, wall, 0.4);
    m += merlonsOf(a, 156, 270, 114, wall);
    for (const x of [160, 266]) m += slabs(a, x, 114, 15, 11, 3, wall, { top: 0.3 });
    m +=
      block(a, 213, 133, 26, 22, 0, lighten(wall, 0.12)) +
      slabs(a, 213, 111, 28, 8, 2, wall, { top: 0.5, crown: false });
    m += `<path d="${archPath(213, 133, 9, 15, 'flat')}" fill="#33232a"/>`;
    const pond = waters(a, 206, B, '#7f86a2', 214);
    const front =
      steps(a, 210, 212, 398, 8, 3, '#a8968c', 1) +
      folk(a, [
        [70, 222, 26, 0, { ...WHITE_ROBE, pose: 'offer' }],
        [84, 225, 26, 1, { ...WHITE_ROBE, head: 'veil', pose: 'offer' }],
        [98, 222, 25, 2, { cloth: '#d99a3a', pose: 'raise' }],
        [330, 223, 26, 3, { ...WHITE_ROBE, pose: 'staff', flip: true }],
        [344, 226, 27, 4, { cloth: '#b5533a', head: 'veil', pose: 'offer', flip: true }],
      ]) +
      grove(a, [
        [30, 214, 66, 'palm'],
        [388, 214, 72, 'palm'],
        [372, 212, 50, 'palm'],
      ]);
    return {
      back: back + h + pond + reflect(h, 206, 0.24),
      main: m,
      front,
      box: [152, 28, 274, 134],
    };
  },
};

/** Gwalior: the long cliff with its walls, and Man Singh's tiled palace catching the last sun. */
const gwalior: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const cliff = '#b98458';
    const st = '#d8a668';
    const tile = '#2f7f9a';
    const back =
      sky(a, ['#4f86b4', '#a9cbd0', '#f6d99c'], 190) +
      clouds(a, 40, 5, '#fff0d2', 0.8, 30) +
      ridge(a, 186, '#b7a88a', 12, 5) +
      ground(a, 196, '#a79a58');
    let m = '';
    // The rock itself, in upright buttresses.
    const top = (x: number) => 128 - 5 * Math.sin(x / 47) - (x > 220 ? (x - 220) * 0.03 : 0);
    const edge: Pt[] = [];
    for (let x = L - 4; x <= R + 4; x += 14) edge.push([x, top(x)]);
    m += poly(a, [[L - 4, 206], ...edge, [R + 4, 206]], cliff, { line: 0.6 });
    let dark = '';
    let lit = '';
    for (let x = L; x < R; x += rnd(a, 13, 22)) {
      const w = rnd(a, 6, 12);
      const y0 = top(x);
      const y1 = rnd(a, 178, 194);
      dark += `M${f(x)} ${f(y0)}l${f(w)} 1L${f(x + w * 0.8)} ${f(y1)}l${f(-w * 0.5)} 3z`;
      lit += `M${f(x - w * 0.8)} ${f(y0 + 2)}L${f(x)} ${f(y0 + 2)}L${f(x - w * 0.2)} ${f(y1 - 10)}z`;
    }
    m += `<path d="${dark}" fill="${darken(cliff, 0.35)}" opacity="0.6"/><path d="${lit}" fill="${lighten(cliff, 0.4)}" opacity="0.5"/>`;
    m += thicket(a, L - 4, R + 4, 206, 13, '#6f7f3f');
    // Ramparts along the brink, with round bastions.
    const wall: Pt[] = edge.map(([x, y]) => [x, y - 13]);
    m += poly(a, [...edge, ...[...wall].reverse()], darken(st, 0.08));
    for (let i = 0; i < edge.length - 1; i++)
      m += merlons(a, edge[i]![0], edge[i + 1]![0], wall[i]![1] + 0.6, 3, st);
    for (const x of [44, 132, 196])
      m +=
        drum(a, x, top(x) + 4, 9, 22, st, { k: 0.2 }) +
        merlons(a, x - 9, x + 9, top(x) - 17, 3.4, st);
    // The tall oil-merchants' temple with its barrel roof.
    m += sided(
      a,
      88,
      114,
      [
        [17, 0],
        [17, 20],
        [15, 24],
        [14, 38],
        [11, 42],
        [11, 48],
      ],
      '#c59660',
    );
    m +=
      a.p.shape('M76 67q0 -11 12 -12q12 1 12 12z', '#d2a872', { line: 0.5 }) +
      `<path d="${archPath(88, 114, 9, 20, 'round')}${archPath(88, 84, 7, 9, 'round')}" fill="#4a2c1a"/>`;
    m += spire(a, 160, 114, 9, 26, '#c59660', { crown: 0.9 });
    // Man Singh's palace: six round towers, blue tiles, gilded domes.
    const [p0, p1] = [232, 384];
    m +=
      block(a, (p0 + p1) / 2, 158, p1 - p0, 78, 0, st) + courses(a, p0, p1, 158, 78, 13, st, 0.3);
    const band = (y: number, h: number, kind: 'duck' | 'leaf' | 'plain'): string => {
      let d = '';
      for (let x = p0 + 5; x < p1 - 3; x += kind === 'leaf' ? 9 : 6.4)
        d +=
          kind === 'leaf'
            ? `M${f(x)} ${f(y - 1)}v${f(-h + 3)}m-2.6 ${f(h * 0.3)}l2.6 -2l2.6 2`
            : `M${f(x)} ${f(y - h * 0.3)}q1.6 ${f(-h * 0.5)} 3.4 0`;
      return (
        `<rect x="${p0}" y="${f(y - h)}" width="${p1 - p0}" height="${h}" fill="${tile}" stroke="${INK}" stroke-width="0.4"/>` +
        (kind === 'plain' ? '' : a.p.line(d, kind === 'leaf' ? '#7ec07a' : '#f3d27a', 1))
      );
    };
    m += band(96, 6, 'duck') + band(116, 10, 'leaf') + band(130, 3, 'plain');
    m += arcade(a, 308, 109, 146, 8, 24, { kind: 'ogee', fill: '#4a2c1a' });
    m += arcade(a, 308, 146, 146, 10, 12, { kind: 'ogee', fill: '#5a351f' });
    m += merlons(a, p0, p1, 80, 4, st, 'point');
    for (let i = 0; i < 6; i++) {
      const x = p0 + ((p1 - p0) * i) / 5;
      m += drum(a, x, 164, 8, 88, st, { rxTop: 6.8, k: 0.2 });
      for (const [y, h, c] of [
        [98, 5, tile],
        [117, 8, tile],
        [131, 3, '#e3b04a'],
      ] as const)
        m += `<path d="M${f(x - 7.4)} ${y}q7.4 3 14.8 0v${-h}q-7.4 3 -14.8 0z" fill="${c}" stroke="${INK}" stroke-width="0.35"/>`;
      m +=
        columns(a, x - 5, x + 5, 75, 9, 4, 1.3, lighten(st, 0.2), false) +
        cupola(a, x, 66, 7.4, 9, '#d9a440', 'half', { ribs: 3 });
    }
    // The road climbing to the gate.
    m += poly(
      a,
      [
        [120, 206],
        [168, 206],
        [236, 158],
        [228, 152],
      ],
      '#cfae7c',
    );
    m +=
      block(a, 224, 160, 20, 24, 0, lighten(st, 0.08)) +
      `<path d="${archPath(224, 160, 9, 16, 'ogee')}" fill="#3a2214"/>` +
      merlons(a, 214, 234, 136, 3.4, st);
    const front =
      thicket(a, L, 96, 214, 10, '#5f7a38') +
      thicket(a, 300, R, 216, 11, '#5f7a38') +
      horse(a.p, 206, 231, 22, '#7a4a2c', { cloth: '#a8352b' }) +
      folk(a, [
        [150, 214, 15, 0, { pose: 'staff' }],
        [168, 206, 13, 1, { pose: 'carry' }],
        [120, 230, 25, 2, { pose: 'carry' }],
        [192, 233, 26, 3, { head: 'turban', pose: 'staff', flip: true }],
        [262, 230, 25, 4, { head: 'turban', pose: 'spear' }],
      ]) +
      grove(a, [
        [32, 226, 52, 'round'],
        [384, 228, 58, 'round'],
        [360, 224, 40, 'round'],
      ]);
    return { back, main: m, front, box: [18, 54, 402, 200], tear: [230, 54, 392, 170] };
  },
};

/** Halebidu: the twin star-shaped temple in dark soapstone, washed by the monsoon. */
const hoysaleswara: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#6d7370';
    const back =
      sky(a, ['#47586a', '#7d919a', '#c0cbbf'], 176) +
      clouds(a, 34, 6, '#3c4a5a', 0.6, 26) +
      clouds(a, 62, 5, '#5b6b78', 0.55, 30) +
      ridge(a, 172, '#6f8a80', 14, 5) +
      thicket(a, L, R, 178, 14, '#3f6a45') +
      ground(a, 182, '#6d8a4e');
    // A star-shaped body: narrow facets, light and dark in turn.
    const facets = (
      x: number,
      y: number,
      w0: number,
      w1: number,
      h: number,
      n: number,
      c: string,
    ) => {
      let d = '';
      let e = '';
      for (let i = 0; i < n; i++) {
        const u = (t: number) => Math.sin(((t / n) * 2 - 1) * 1.35) / Math.sin(1.35);
        const [p, q, r] = [u(i), u(i + 0.5), u(i + 1)];
        d += `M${f(x + p * w0)} ${f(y)}L${f(x + q * w0)} ${f(y + 1.6)}L${f(x + q * w1)} ${f(y - h + 1)}L${f(x + p * w1)} ${f(y - h)}Z`;
        e += `M${f(x + q * w0)} ${f(y + 1.6)}L${f(x + r * w0)} ${f(y)}L${f(x + r * w1)} ${f(y - h)}L${f(x + q * w1)} ${f(y - h + 1)}Z`;
      }
      return (
        a.p.shape(d, lighten(c, 0.18), { line: 0.35 }) +
        a.p.shape(e, darken(c, 0.28), { line: 0.35 })
      );
    };
    // The bands of carving: elephants, lions, scrolls, riders.
    const bands = (x0: number, x1: number, y: number, h: number, c: string) => {
      const n = 6;
      let out = `<rect x="${f(x0)}" y="${f(y - h)}" width="${f(x1 - x0)}" height="${f(h)}" fill="${c}" stroke="${INK}" stroke-width="0.5"/>`;
      const hh = h / n;
      for (let i = 0; i < n; i++) {
        const yy = y - i * hh;
        let d = '';
        for (let x = x0 + 2; x < x1 - 4; x += i === 0 ? 7 : 5)
          d +=
            i === 0
              ? `M${f(x)} ${f(yy)}v-2q0 -2.4 2.4 -2.4h1.6q1.6 0 1.7 1.8v2.6h-1v-1.6h-2.4v1.6z`
              : i % 2
                ? `M${f(x)} ${f(yy - hh * 0.3)}q1.2 ${f(-hh * 0.6)} 2.4 0t2.4 0l-0.2 0.9h-4.4z`
                : `M${f(x)} ${f(yy - 0.5)}l1.6 ${f(-hh * 0.7)}l1.6 ${f(hh * 0.7)}z`;
        out += `<path d="${d}" fill="${lighten(c, 0.36)}" opacity="0.9"/>`;
        out += strokes(a, [[x0, yy - hh, x1, yy - hh]], darken(c, 0.55), 0.6, 0.8);
      }
      return out;
    };
    let m = block(a, 210, 208, 350, 9, 0, darken(st, 0.2)) + block(a, 210, 199, 338, 6, 0, st);
    // The long pillared hall between the two shrines, its stone screens and deep eaves.
    m += bands(104, 316, 193, 22, st) + block(a, 210, 171, 208, 26, 0, '#262a29');
    let mesh = '';
    for (let i = 0; i < 14; i++)
      for (let j = 0; j < 5; j++)
        if (i < 5 || i > 8) mesh += `M${f(114 + i * 14)} ${f(151 + j * 4)}h7`;
    m += a.p.line(mesh, lighten(st, 0.2), 1.6, 0.8);
    m += pillars(a, 109, 311, 171, 26, 15, 4.4, lighten(st, 0.16));
    m += poly(
      a,
      [
        [102, 140],
        [318, 140],
        [328, 151],
        [92, 151],
      ],
      darken(st, 0.1),
    );
    m += strokes(
      a,
      Array.from({ length: 36 }, (_, i) => [104 + i * 6, 141, 98 + i * 6.4, 150] as const),
      darken(st, 0.5),
      0.4,
      0.7,
    );
    m += merlonsOf(a, 106, 314, 140, st);
    // The two shrines with their stepped star towers.
    for (const x of [84, 336]) {
      m += facets(x, 193, 45, 45, 4, 13, darken(st, 0.1));
      m += bands(x - 43, x + 43, 190, 20, darken(st, 0.06));
      m += facets(x, 170, 40, 39, 32, 13, st);
      let gods = '';
      for (let i = 0; i < 7; i++) gods += archPath(x - 33 + i * 11, 166, 5, 14, 'round');
      m += `<path d="${gods}" fill="${darken(st, 0.6)}" opacity="0.8"/>`;
      m += sided(
        a,
        x,
        139,
        [
          [45, 0],
          [40, 5],
          [36, 6],
        ],
        darken(st, 0.06),
      );
      for (let i = 0; i < 5; i++) {
        const k = 37 * (1 - i * 0.145);
        const y = 133 - i * 11.4;
        m +=
          facets(x, y, k, k * 0.96, 8, 11 - i, st) +
          sided(
            a,
            x,
            y - 7.6,
            [
              [k * 1.05, 0],
              [k * 0.9, 3],
              [k * 0.86, 3.8],
            ],
            lighten(st, 0.12),
            0.3,
          );
      }
      m +=
        sided(
          a,
          x,
          76,
          [
            [11, 0],
            [17, 3],
            [15, 8],
            [7, 12],
            [4, 13],
          ],
          lighten(st, 0.1),
        ) + pot(a, x, 63, 4);
    }
    for (const x of [172, 248])
      m +=
        block(a, x, 199, 20, 26, 0, lighten(st, 0.06)) +
        slabs(a, x, 173, 24, 14, 4, st, { top: 0.3 }) +
        `<path d="${archPath(x, 199, 9, 18, 'flat')}" fill="#1c1f1e"/>` +
        steps(a, x, 209, 24, 10, 4, lighten(st, 0.24), 0.8);
    m += nandi(a, 210, 193, 0.95, darken(st, 0.24));
    // Rain, puddles, and carvers sheltering beside their work.
    let rain = '';
    for (let i = 0; i < 150; i++)
      rain += `M${f(rnd(a, L, R))} ${f(rnd(a, T, B))}l-2.2 ${f(rnd(a, 6, 12))}`;
    let front = '';
    for (const [x, y, w] of [
      [96, 224, 40],
      [210, 230, 60],
      [330, 222, 44],
    ] as const)
      front += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4.4" fill="#b9c8c4" opacity="0.55"/>`;
    front +=
      a.p.shape('M286 212L292 192L352 188L362 208Z', '#b98a4a', { line: 0.5 }) +
      a.p.line('M290 211v20M358 208v22', '#5a3f24', 1.4);
    front +=
      block(a, 330, 230, 13, 12, 4, st) +
      folk(a, [
        [312, 230, 25, 0, { pose: 'tool' }],
        [346, 231, 25, 1, { ...WHITE_ROBE, pose: 'tool', flip: true }],
        [126, 226, 25, 2, { pose: 'carry' }],
        [142, 229, 26, 3, { cloth: '#a8352b', head: 'veil', pose: 'offer' }],
        [214, 226, 25, 4, { ...WHITE_ROBE, pose: 'bow' }],
      ]) +
      grove(a, [
        [30, 226, 74, 'palm'],
        [394, 214, 60, 'round', '#3f6a3a'],
      ]);
    front += a.p.line(rain, '#e4eef0', 0.55, 0.45);
    return { back, main: m, front, box: [38, 58, 382, 208], tear: [286, 58, 384, 190] };
  },
};

/** Anuradhapura: the vast whitewashed dome under a full moon, lamps along the reservoir. */
const jetavana: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const white = '#c9d0e4';
    const back =
      sky(a, ['#101a3e', '#26386c', '#5a6a98'], 182) +
      stars(a, 80, 130) +
      moon(a, 70, 54, 14) +
      clouds(a, 92, 3, '#7f8cb4', 0.35, 30) +
      thicket(a, L, R, 180, 17, '#1f3a3a') +
      ground(a, 182, '#3f5648');
    let m = `<ellipse cx="222" cy="190" rx="150" ry="9" fill="#0f1a24" opacity="0.4"/>`;
    m +=
      block(a, 218, 192, 300, 8, 0, '#8d8f9c') +
      arcade(a, 218, 191, 296, 5, 40, { fill: '#5b5d70', gap: 0.5 });
    // Three basal rings, then the dome.
    for (const [r, y, h] of [
      [118, 184, 6],
      [111, 178, 6],
      [104, 172, 6],
    ] as const)
      m += drum(a, 218, y, r, h, white, { k: 0.07 });
    m += cupola(a, 218, 166, 98, 98, white, 'half', { finial: false });
    m += a.p.line(
      'M122 158Q218 172 314 158M127 140Q218 153 309 140M137 121Q218 133 299 121',
      '#9aa0b8',
      0.5,
      0.55,
    );
    // Old brick showing where the plaster has worn.
    m += a.p.shape(
      'M262 128q8 -3 13 1q5 5 -1 8q-9 3 -13 -2zM160 146q7 -2 10 2q-2 5 -9 4z',
      '#a8705c',
      { line: 0.3, op: 0.75 },
    );
    // The square railing above, and the ringed spire.
    m +=
      block(a, 218, 72, 34, 15, 6, white) +
      strokes(
        a,
        [
          [201, 67, 235, 67],
          [201, 62, 235, 62],
        ],
        '#8b90a6',
        0.7,
      );
    m += columns(a, 203, 233, 72, 14, 7, 1.4, '#c4c8d6', false);
    m += drum(a, 220, 56, 10, 7, white, { k: 0.2 });
    let rings = '';
    for (let i = 0; i < 9; i++)
      rings += `M${f(211.6 + i * 0.86)} ${f(48 - i * 2.9)}q${f(8.4 - i * 0.86)} 2.4 ${f(16.8 - i * 1.72)} 0`;
    m +=
      poly(
        a,
        [
          [211, 50],
          [229, 50],
          [221.6, 21],
          [218.4, 21],
        ],
        '#cfd3e0',
      ) + a.p.line(rings, '#7f859c', 0.8);
    m += pot(a, 220, 21, 2.6);
    // Altars facing the quarters, with stairs.
    for (const [x, s] of [
      [218, 1],
      [112, 0.62],
      [324, 0.62],
    ] as const) {
      m +=
        piers(a, x - 17 * s, x + 17 * s, 185, 30 * s, 3, '#cfd2dd') +
        slabs(a, x, 185 - 30 * s, 30 * s, 9 * s, 3, '#cfd2dd', { top: 0.5, crown: false });
    }
    m += steps(a, 218, 197, 44, 9, 4, '#b7bac8', 0.8);
    const water = waters(a, 199, B, '#24406a', 74);
    let life = '';
    for (let i = 0; i < 23; i++) {
      const x = 30 + i * 16.4;
      life +=
        glow(a, x, 196, 7, '#ffb45a', 0.95) +
        `<path d="M${f(x)} 197q-1.6 -2.4 0 -5q1.6 2.6 0 5z" fill="#ffe0a0"/>` +
        `<path d="M${f(x - 1)} 205h2v12h-2z" fill="#ffc070" opacity="0.35"/>`;
    }
    life += glow(a, 218, 176, 26, '#ffb45a', 0.55);
    const front =
      steps(a, 210, 201, 398, 5, 2, '#6d7484', 1) +
      folk(a, [
        [150, 200, 19, 0, { ...MONK, pose: 'lantern' }],
        [164, 200, 19, 1, { ...MONK, pose: 'bow' }],
        [252, 200, 19, 2, { ...WHITE_ROBE, pose: 'lantern', flip: true }],
        [264, 200, 18, 3, { ...WHITE_ROBE, head: 'veil', pose: 'offer', flip: true }],
        [292, 200, 19, 4, { ...MONK, pose: 'lantern', flip: true }],
        [96, 200, 18, 5, { ...WHITE_ROBE, pose: 'offer' }],
      ]) +
      grove(a, [
        [26, 200, 92, 'palm', '#24463e'],
        [48, 199, 64, 'palm', '#24463e'],
        [396, 200, 100, 'palm', '#24463e'],
      ]) +
      reedsOf(a, 340, 236) +
      reedsOf(a, 60, 238);
    return {
      back: back + water,
      main: reflect(m, 199, 0.26) + m,
      front,
      life,
      box: [98, 22, 338, 192],
      tear: [180, 22, 316, 160],
    };
  },
};

/** Lotus leaves and flowers on still water. */
function reedsOf(a: Art, x: number, y: number, col = '#e6a5bd'): string {
  let out = '';
  for (const [dx, dy, s] of [
    [-14, 0, 1],
    [3, -3, 0.8],
    [18, 1, 1.1],
  ] as const)
    out += `<ellipse cx="${x + dx}" cy="${y + dy}" rx="${8 * s}" ry="${2.2 * s}" fill="#3d6a4c"/>`;
  return (
    out +
    a.p.shape(`M${x} ${y - 2}q-6 -2 -6 -6q3 0 4 2q-1 -5 2 -8q3 3 2 8q1 -2 4 -2q0 4 -6 6z`, col, {
      line: 0.4,
    })
  );
}

/** Ellora: a whole temple standing in the pit from which it was cut, noon light falling in. */
const kailasa: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const rock = '#86725f';
    const st = '#b39a80';
    let back = sky(a, ['#3f82ba', '#a5cdd8', '#eef0dc'], 80) + clouds(a, 30, 4, '#ffffff', 0.9, 16);
    // The hill, rising to the right, green after the rains; the cut faces below it.
    back += poly(
      a,
      [
        [L, 96],
        [L, 74],
        [70, 62],
        [180, 50],
        [300, 38],
        [R, 34],
        [R, 96],
      ],
      '#7f9a4a',
      { line: 0.5 },
    );
    back += thicket(a, 20, 150, 66, 8, '#5f8240') + thicket(a, 250, R, 46, 10, '#5f8240');
    back += poly(
      a,
      [
        [L, 88],
        [60, 80],
        [360, 52],
        [R, 50],
        [R, 214],
        [L, 214],
      ],
      darken(rock, 0.24),
      { line: 0.7 },
    );
    let cuts = '';
    for (let i = 0; i < 34; i++) {
      const x = 40 + i * 10.6 + rnd(a, -3, 3);
      cuts += `M${f(x)} ${f(84 - (x - 60) * 0.09 + rnd(a, 0, 8))}l${f(rnd(a, -1.4, 1.4))} ${f(rnd(a, 24, 70))}`;
    }
    back += a.p.line(cuts, darken(rock, 0.52), 0.7, 0.6);
    // Pillared galleries hollowed into the cliff.
    for (const [x, y, w, n] of [
      [106, 190, 150, 9],
      [300, 188, 150, 9],
      [206, 106, 106, 7],
    ] as const) {
      back +=
        `<rect x="${x - w / 2}" y="${y - 28}" width="${w}" height="28" fill="#2a1f19"/>` +
        pillars(a, x - w / 2 + 5, x + w / 2 - 5, y, 28, n, 6, darken(rock, 0.02)) +
        strokes(a, [[x - w / 2 - 3, y - 29, x + w / 2 + 3, y - 29]], lighten(rock, 0.3), 1.8, 0.9);
    }
    back += poly(
      a,
      [
        [L, 208],
        [R, 204],
        [R, B],
        [L, B],
      ],
      '#a8937a',
      { line: false },
    );
    // Light falling slantwise into the court.
    back += `<path d="M150 72L250 60L340 206L200 208Z" fill="#fff3cc" opacity="0.2"/>`;
    // The gate screen, the bull's pavilion, the hall and the tower, joined by bridges of rock.
    let m = `<ellipse cx="214" cy="209" rx="176" ry="6" fill="#241810" opacity="0.4"/>`;
    m +=
      piers(a, 44, 84, 207, 34, 4, st) +
      piers(a, 46, 82, 173, 26, 4, lighten(st, 0.06)) +
      merlonsOf(a, 44, 84, 147, st);
    m += `<path d="${archPath(64, 207, 10, 24, 'flat')}" fill="#241810"/>`;
    m += block(a, 98, 166, 34, 5, 0, st) + block(a, 158, 166, 30, 5, 0, st);
    m +=
      block(a, 128, 207, 44, 40, 0, st) +
      courses(a, 106, 150, 207, 40, 6, st, 0.5) +
      stoneElephant(a, 128, 203, 26, lighten(st, 0.12)) +
      piers(a, 108, 148, 167, 25, 4, lighten(st, 0.08)) +
      slabs(a, 128, 142, 46, 8, 3, st, { top: 0.6, crown: false }) +
      merlonsOf(a, 108, 148, 141, st);
    // The high base carried by elephants.
    m += sided(
      a,
      266,
      207,
      [
        [104, 0],
        [104, 5],
        [99, 8],
        [99, 34],
        [104, 37],
        [104, 42],
      ],
      darken(st, 0.06),
      0.14,
    );
    for (let i = 0; i < 9; i++) m += stoneElephant(a, 178 + i * 22, 201, 21, lighten(st, 0.12));
    m +=
      piers(a, 172, 268, 165, 32, 7, st) +
      slabs(a, 220, 133, 104, 9, 3, st, { top: 0.74, crown: false }) +
      merlonsOf(a, 178, 262, 126, st);
    m += sided(
      a,
      220,
      124,
      [
        [15, 0],
        [14, 3],
        [8, 6],
        [2, 7],
      ],
      lighten(st, 0.2),
    );
    m +=
      piers(a, 274, 352, 165, 36, 6, lighten(st, 0.04)) +
      storeys(a, 313, 129, 82, 48, 3, st, { top: 0.5, cells: 7 });
    m +=
      sided(
        a,
        313,
        81,
        [
          [15, 0],
          [14, 3],
          [22, 6],
          [20, 13],
          [12, 18],
          [4, 20],
        ],
        lighten(st, 0.14),
      ) + pot(a, 313, 61, 4);
    // Whitewash still clings to the upper walls.
    m += `<path d="M276 160V136h20v10h16v-9h22v16h16v8z" fill="#f4ecdc" opacity="0.3"/><path d="M176 160v-20h30v12h26v-11h30v18z" fill="#f4ecdc" opacity="0.22"/>`;
    // The tall free-standing pillar of the court.
    m +=
      block(a, 98, 210, 15, 14, 0, st) +
      sided(
        a,
        98,
        196,
        [
          [5, 0],
          [5, 26],
          [4, 28],
          [4, 58],
          [6, 61],
          [6, 66],
          [3.4, 68],
        ],
        lighten(st, 0.1),
      ) +
      pot(a, 98, 128, 2.6);
    const front =
      poly(
        a,
        [
          [L, B],
          [L, 226],
          [80, 231],
          [170, 228],
          [260, 234],
          [350, 227],
          [R, 222],
          [R, B],
        ],
        darken(rock, 0.5),
      ) +
      thicket(a, L, 60, 238, 9, '#4f6a34') +
      thicket(a, 340, R, 238, 10, '#4f6a34') +
      folk(a, [
        [148, 218, 20, 0, { ...WHITE_ROBE, pose: 'offer' }],
        [160, 220, 20, 1, { cloth: '#b5432f', head: 'veil', pose: 'offer' }],
        [238, 219, 20, 2, { pose: 'tool' }],
        [300, 219, 20, 3, { ...WHITE_ROBE, pose: 'staff', flip: true }],
        [314, 221, 20, 4, { pose: 'carry', flip: true }],
      ]);
    return { back, main: m, front, box: [42, 56, 372, 208], tear: [262, 56, 372, 170] };
  },
};

/** An elephant's head and shoulders carved out of a wall, facing the viewer. */
function stoneElephant(a: Art, x: number, y: number, s: number, col: string): string {
  const q = (u: number, v: number) => `${f(x + u * s)} ${f(y - v * s)}`;
  return (
    a.p.shape(
      `M${q(-0.46, 0)}V${f(y - s * 0.7)}Q${q(-0.4, 1.05)} ${q(0, 1.08)}Q${q(0.4, 1.05)} ${q(0.46, 0.7)}V${f(y)}Z`,
      darken(col, 0.24),
      { line: 0.4 },
    ) +
    a.p.shape(
      `M${q(-0.2, 0.9)}Q${q(-0.5, 0.95)} ${q(-0.44, 0.55)}Q${q(-0.3, 0.36)} ${q(-0.2, 0.5)}L${q(-0.09, 0.4)}L${q(-0.07, 0.02)}H${f(x + s * 0.07)}L${q(0.09, 0.4)}L${q(0.2, 0.5)}Q${q(0.3, 0.36)} ${q(0.44, 0.55)}Q${q(0.5, 0.95)} ${q(0.2, 0.9)}Q${q(0, 1.04)} ${q(-0.2, 0.9)}Z`,
      col,
      { line: 0.4 },
    ) +
    a.p.line(
      `M${q(-0.07, 0.3)}h${f(s * 0.14)}M${q(-0.06, 0.18)}h${f(s * 0.12)}`,
      darken(col, 0.4),
      0.4,
    )
  );
}

/** Khajuraho: porch, halls and spires climbing like foothills to one peak, in rosy evening light. */
const kandariya: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#d9a873';
    const back =
      sky(a, ['#6d6fa6', '#c98fa6', '#f3b79a', '#fbdcae'], 180) +
      clouds(a, 48, 5, '#e9a9a4', 0.55, 40) +
      ridge(a, 178, '#a58a98', 9, 6) +
      thicket(a, L, R, 182, 13, '#7a8450') +
      ground(a, 184, '#a9a25c') +
      spire(a, 44, 180, 11, 40, '#c08e6e') +
      block(a, 28, 181, 20, 14, 0, '#c08e6e') +
      slabs(a, 28, 167, 22, 9, 3, '#c08e6e');
    let m = shadow(a, 210, 203, 280, 60, 0.22);
    m +=
      block(a, 212, 205, 316, 13, 0, darken(st, 0.16)) + courses(a, 54, 370, 205, 13, 3, st, 0.5);
    m += steps(a, 66, 206, 40, 14, 6, lighten(st, 0.2), 0.8);
    // The tall moulded base under everything.
    const base: [number, number][] = [];
    for (let i = 0; i < 6; i++)
      base.push([122 - i * 1.2, i * 4], [122 - i * 1.2, i * 4 + 2.6], [119 - i * 1.2, i * 4 + 3]);
    m += sided(a, 218, 192, base, lighten(st, 0.04), 0.16);
    const wall = (x0: number, x1: number, h: number, n: number) => piers(a, x0, x1, 168, h, n, st);
    // Balconies open to light and air between the carved walls.
    const balcony = (x: number, w: number, h: number) =>
      `<rect x="${f(x - w / 2)}" y="${f(168 - h)}" width="${f(w)}" height="${f(h - 3)}" fill="#3a2018"/>` +
      pillars(a, x - w / 2 + 2, x + w / 2 - 2, 165, h - 3, 3, 3.6, lighten(st, 0.2)) +
      poly(
        a,
        [
          [x - w / 2 - 1, 168],
          [x + w / 2 + 1, 168],
          [x + w / 2 + 4, 158],
          [x - w / 2 - 4, 158],
        ],
        lighten(st, 0.12),
      ) +
      poly(
        a,
        [
          [x - w / 2 + 1, 168 - h - 4],
          [x + w / 2 - 1, 168 - h - 4],
          [x + w / 2 + 6, 168 - h + 4],
          [x - w / 2 - 6, 168 - h + 4],
        ],
        darken(st, 0.12),
      );
    m +=
      wall(102, 134, 22, 3) +
      balcony(116, 24, 23) +
      slabs(a, 117, 141, 38, 20, 5, st, { top: 0.2 });
    m +=
      wall(134, 176, 27, 4) +
      balcony(156, 24, 27) +
      slabs(a, 155, 136, 50, 32, 7, st, { top: 0.18 });
    m +=
      wall(176, 236, 32, 5) +
      balcony(206, 28, 32) +
      slabs(a, 206, 131, 68, 48, 9, st, { top: 0.16 });
    m += wall(236, 340, 36, 9) + balcony(288, 26, 34);
    // The great tower: spire upon spire.
    const y = 131;
    m += spire(a, 288, y - 6, 40, 92, darken(st, 0.02), { bands: 18 });
    const minis: [number, number, number, number][] = [
      [262, 0, 15, 62],
      [314, 0, 15, 62],
      [288, 0, 24, 70],
      [252, 2, 11, 46],
      [324, 2, 11, 46],
      [272, 2, 13, 50],
      [304, 2, 13, 50],
      [288, 2, 15, 48],
      [244, 4, 8, 32],
      [332, 4, 8, 32],
      [260, 4, 9, 34],
      [316, 4, 9, 34],
      [276, 4, 9, 32],
      [300, 4, 9, 32],
      [240, 5, 6, 18],
      [252, 5, 6, 19],
      [264, 5, 6, 19],
      [276, 5, 6, 18],
      [288, 5, 7, 24],
      [300, 5, 6, 18],
      [312, 5, 6, 19],
      [324, 5, 6, 19],
      [336, 5, 6, 18],
    ];
    minis.forEach(([x, d, r, h], i) => {
      m += spire(a, x, y + d, r, h, i % 2 ? st : lighten(st, 0.08), {
        bands: Math.max(4, Math.round(h / 7)),
        crown: 0.9,
      });
    });
    m += pennant(a, 289, 24, 11, '#e8823a');
    const front =
      waters(a, 219, B, '#a98a98', 300) +
      `<path d="M${L} 221Q210 215 ${R} 221V216Q210 212 ${L} 216Z" fill="#8f8a4c"/>` +
      reedsOf(a, 120, 230) +
      reedsOf(a, 330, 233, '#f0dce4') +
      reedsOf(a, 212, 236) +
      folk(a, [
        [30, 214, 22, 0, { ...WHITE_ROBE, pose: 'offer' }],
        [84, 215, 22, 1, { cloth: '#b5432f', head: 'veil', pose: 'offer', flip: true }],
        [150, 215, 21, 2, { pose: 'staff', flip: true }],
        [246, 215, 22, 3, { ...WHITE_ROBE, pose: 'offer' }],
        [260, 216, 22, 4, { cloth: '#2a6a5a', head: 'veil', pose: 'carry' }],
      ]) +
      grove(a, [
        [392, 214, 74, 'round', '#5f7a3c'],
        [372, 212, 46, 'round', '#6d8444'],
      ]);
    return { back, main: m, front, box: [56, 26, 370, 206], tear: [246, 26, 342, 170] };
  },
};

/** Konark: the sun god's stone chariot on the shore, its wheels and horses, as the sun comes up. */
const konark: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#a8735a';
    const back =
      sky(a, ['#5d8ec0', '#a8c6cf', '#fbe0a6', '#ffc985'], 162) +
      sunDisc(a, 52, 142, 14, '#ffd985') +
      clouds(a, 56, 4, '#fff0d4', 0.7, 34) +
      waters(a, 160, 200, '#3f86a0', 52) +
      ship(a.c, 'indian', 96, 166, 34, {}) +
      ship(a.c, 'indian', 26, 172, 24, { flip: true }) +
      ground(a, 190, '#dcbf8a', 'sand');
    const wheel = (x: number, y: number, r: number): string => {
      let sp = '';
      let beads = '';
      for (let i = 0; i < 16; i++) {
        const t = (i / 16) * Math.PI * 2;
        const [c, s] = [Math.cos(t), Math.sin(t)];
        if (i % 2 === 0)
          sp += `M${f(x + c * r * 0.2)} ${f(y + s * r * 0.2)}L${f(x + c * r * 0.8)} ${f(y + s * r * 0.8)}`;
        beads += `M${f(x + c * r * 0.9)} ${f(y + s * r * 0.9)}h0.01`;
      }
      const c = lighten(st, 0.3);
      return (
        `<circle cx="${x}" cy="${y}" r="${r}" fill="${darken(st, 0.42)}"/>` +
        a.p.line(sp, INK, 3) +
        a.p.line(sp, c, 1.9) +
        `<circle cx="${x}" cy="${y}" r="${f(r * 0.9)}" fill="none" stroke="${INK}" stroke-width="${f(r * 0.28)}"/><circle cx="${x}" cy="${y}" r="${f(r * 0.9)}" fill="none" stroke="${c}" stroke-width="${f(r * 0.2)}"/>` +
        a.p.line(beads, darken(st, 0.35), 1.1) +
        `<circle cx="${x}" cy="${y}" r="${f(r * 0.24)}" fill="${lighten(st, 0.4)}" stroke="${INK}" stroke-width="0.6"/>`
      );
    };
    let m = shadow(a, 240, 206, 280, 60, 0.22);
    // The plinth: the body of the chariot.
    m += sided(
      a,
      254,
      208,
      [
        [134, 0],
        [134, 4],
        [131, 6],
        [131, 28],
        [134, 31],
        [134, 37],
      ],
      darken(st, 0.04),
      0.14,
    );
    m += arcade(a, 254, 200, 258, 14, 44, { kind: 'round', fill: darken(st, 0.4), gap: 0.5 });
    // The great tower at the back.
    m +=
      piers(a, 294, 380, 172, 34, 7, st) +
      spire(a, 337, 139, 42, 102, st, { orissa: true, bands: 22, flag: '#e8a13a', crown: 0.94 });
    for (const x of [306, 368])
      m += spire(a, x, 139, 11, 40, lighten(st, 0.08), { orissa: true, bands: 8 });
    m += spire(a, 337, 139, 15, 54, lighten(st, 0.1), { orissa: true, bands: 10 });
    // The hall of audience with its three-staged pyramid roof.
    m += piers(a, 150, 280, 172, 36, 11, lighten(st, 0.03));
    m += slabs(a, 216, 137, 142, 62, 14, st, { top: 0.3, gaps: [4, 9] });
    m +=
      `<path d="${archPath(216, 172, 20, 32, 'flat')}" fill="#25120d"/>` +
      strokes(
        a,
        [
          [205, 172, 205, 139],
          [227, 172, 227, 139],
        ],
        lighten(st, 0.35),
        2,
      );
    m += steps(a, 216, 209, 34, 38, 12, lighten(st, 0.16), 0.8);
    for (const x of [138, 172, 260, 298, 336, 374]) m += wheel(x, 193, 14.5);
    // The horses straining ahead of it.
    for (let i = 2; i >= 0; i--)
      m += chariotHorse(a, 92 - i * 24, 208 - i * 3, 34, lighten(st, 0.12 - i * 0.05));
    m += a.p.line('M122 190H96', darken(st, 0.4), 1.6);
    const front =
      folk(a, [
        [176, 228, 24, 0, { ...WHITE_ROBE, pose: 'raise', flip: true }],
        [190, 231, 25, 1, { cloth: '#d99a3a', pose: 'raise', flip: true }],
        [250, 228, 24, 2, { ...WHITE_ROBE, head: 'veil', pose: 'offer', flip: true }],
        [264, 231, 25, 3, { cloth: '#b5432f', head: 'veil', pose: 'offer', flip: true }],
        [330, 229, 25, 4, { pose: 'carry', flip: true }],
      ]) + grove(a, [[394, 218, 88, 'palm']]);
    return { back, main: m, front, box: [40, 26, 390, 210], tear: [286, 26, 392, 172] };
  },
};

/** A rearing stone horse in harness, facing left. */
function chariotHorse(a: Art, x: number, y: number, s: number, col: string): string {
  const q = (u: number, v: number) => `${f(x - u * s)} ${f(y - v * s)}`;
  return (
    a.p.shape(
      `M${q(-0.42, 0)}L${q(-0.4, 0.34)}Q${q(-0.52, 0.5)} ${q(-0.38, 0.72)}Q${q(-0.1, 0.8)} ${q(0.12, 0.84)}L${q(0.28, 1.18)}L${q(0.34, 1.3)}L${q(0.4, 1.2)}Q${q(0.56, 1.1)} ${q(0.64, 0.96)}L${q(0.56, 0.9)}L${q(0.42, 0.98)}Q${q(0.42, 0.74)} ${q(0.38, 0.6)}L${q(0.62, 0.56)}L${q(0.6, 0.36)}L${q(0.53, 0.36)}L${q(0.53, 0.47)}L${q(0.32, 0.44)}L${q(0.5, 0.36)}L${q(0.44, 0.16)}L${q(0.37, 0.18)}L${q(0.4, 0.31)}L${q(0.16, 0.38)}Q${q(-0.1, 0.36)} ${q(-0.2, 0.36)}L${q(-0.26, 0.2)}L${q(-0.24, 0)}L${q(-0.32, 0)}L${q(-0.35, 0.18)}L${q(-0.35, 0)}Z`,
      col,
      { line: 0.6 },
    ) +
    a.p.line(
      `M${q(0.12, 0.84)}Q${q(0.3, 0.7)} ${q(0.3, 0.46)}M${q(0.4, 1.12)}L${q(0.52, 0.93)}M${q(-0.2, 0.76)}L${q(-0.16, 0.38)}M${q(0.1, 0.88)}L${q(0.26, 1.2)}`,
      darken(col, 0.45),
      0.8,
    ) +
    a.p.line(`M${q(-0.42, 0.68)}Q${q(-0.62, 0.6)} ${q(-0.56, 0.3)}`, darken(col, 0.25), 1.8)
  );
}

/** Bhubaneswar: the tall ribbed tower and its line of halls, seen across the bathing tank. */
const lingaraja: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#b0906c';
    const back =
      sky(a, ['#3a7fbf', '#8fc3dc', '#e4efe2'], 170) +
      clouds(a, 58, 4, '#ffffff', 0.95, 50) +
      clouds(a, 104, 5, '#ffffff', 0.7, 24) +
      thicket(a, L, R, 166, 18, '#4f8a42') +
      ground(a, 166, '#7fa650');
    let m = '';
    const small = (x: number, y: number, s: number, c = darken(st, 0.06)) =>
      block(a, x, y, 13 * s, 10 * s, 0, c) +
      `<path d="${archPath(x, y, 4 * s, 7 * s, 'flat')}" fill="#3a2418"/>` +
      spire(a, x, y - 10 * s, 6.4 * s, 24 * s, c, { orissa: true, bands: 5 });
    for (const [x, s] of [
      [62, 0.9],
      [84, 1.15],
      [342, 1.2],
      [364, 0.9],
      [320, 0.8],
    ] as const)
      m += small(x, 172, s, darken(st, 0.14));
    // The tower, ribbed from foot to crown.
    m += piers(a, 104, 176, 176, 34, 7, st) + piers(a, 107, 173, 144, 6, 9, st, false);
    m += spire(a, 140, 138, 35, 98, st, { orissa: true, bands: 26, crown: 1, flag: '#c2333f' });
    for (const [x, r, h] of [
      [118, 6, 30],
      [162, 6, 30],
      [140, 9, 44],
    ] as const)
      m += spire(a, x, 138, r, h, lighten(st, 0.14), { orissa: true, bands: 7, crown: 0.9 });
    // A leaping lion of stone juts from the middle rib.
    m += a.p.shape(
      'M134 84q-2 -7 3 -9q3 -4 7 -1q5 2 3 6l3 6h-3l-2 -3h-5l-1 4z',
      lighten(st, 0.26),
      { line: 0.45 },
    );
    // The hall of audience, the dance hall and the hall of offerings.
    m +=
      piers(a, 176, 232, 176, 28, 6, lighten(st, 0.05)) +
      slabs(a, 204, 148, 66, 50, 12, st, { top: 0.26, gaps: [5] });
    m +=
      piers(a, 234, 274, 176, 20, 4, st, false) +
      arcade(a, 254, 176, 36, 14, 4, { kind: 'flat', fill: '#3f281a', gap: 0.4 }) +
      slabs(a, 254, 156, 46, 9, 3, st, { top: 0.8, crown: false });
    m +=
      piers(a, 276, 316, 176, 25, 4, lighten(st, 0.05)) +
      slabs(a, 296, 151, 48, 36, 9, st, { top: 0.26 });
    // The thick wall round the court and its gate.
    const wall = '#a3795a';
    m +=
      block(a, 208, 186, 330, 16, 0, wall) +
      courses(a, 43, 373, 186, 16, 3, wall, 0.5) +
      merlons(a, 43, 373, 170.5, 4, lighten(wall, 0.14), 'point');
    for (const [x, s] of [
      [70, 0.8],
      [104, 0.72],
      [250, 0.72],
      [352, 0.8],
    ] as const)
      m += small(x, 188, s, lighten(st, 0.06));
    m +=
      block(a, 190, 188, 32, 24, 0, lighten(st, 0.1)) +
      slabs(a, 190, 164, 38, 16, 5, st, { top: 0.3 }) +
      `<path d="${archPath(190, 188, 12, 18, 'flat')}" fill="#2f1a10"/>`;
    for (const x of [171, 209])
      m += a.p.shape(`M${x - 5} 188v-5q-1 -6 3 -7q1 -5 5 -3q3 3 1 6l1 9z`, lighten(st, 0.24), {
        line: 0.4,
      });
    const tank = waters(a, 204, B, '#3f8a8a', undefined);
    let front = steps(a, 210, 208, 398, 20, 7, '#c4a27c', 1);
    // The little island shrine, bathers and boats.
    front +=
      block(a, 318, 222, 46, 5, 0, '#b89672') +
      small(318, 217, 0.85) +
      `<ellipse cx="318" cy="223" rx="27" ry="2.4" fill="#1f4a4a" opacity="0.4"/>`;
    front +=
      folk(a, [
        [56, 200, 20, 0, { ...WHITE_ROBE, pose: 'offer' }],
        [76, 206, 21, 1, { cloth: '#d99a3a', pose: 'offer' }],
        [130, 204, 21, 2, { cloth: '#b5432f', head: 'veil', pose: 'carry' }],
        [146, 199, 20, 3, { cloth: '#2a6a5a', head: 'veil', pose: 'offer', flip: true }],
        [232, 203, 21, 4, { ...WHITE_ROBE, pose: 'staff' }],
        [250, 206, 21, 0, { pose: 'carry', flip: true }],
        [360, 202, 21, 1, { ...WHITE_ROBE, pose: 'bow', flip: true }],
      ]) +
      reedsOf(a, 70, 230) +
      reedsOf(a, 176, 226, '#f0dce4') +
      reedsOf(a, 236, 233) +
      grove(a, [
        [24, 206, 98, 'palm'],
        [40, 200, 62, 'palm'],
        [398, 204, 94, 'palm'],
      ]);
    return {
      back: back + tank + reflect(m, 206, 0.18),
      main: m,
      front,
      box: [44, 24, 374, 188],
      tear: [106, 24, 232, 150],
    };
  },
};

/** Martand: the sun shrine and its colonnade of grey limestone, under Kashmir's winter peaks. */
const martand: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#a9a79f';
    const snow = '#f6f7f8';
    const back =
      sky(a, ['#7fa3c4', '#c3d5de', '#f4ecdc'], 150) +
      peaks(
        a,
        152,
        '#8d9fb6',
        [
          [50, 84, 92],
          [138, 62, 80],
          [262, 96, 110],
          [372, 78, 96],
          [200, 50, 70],
        ],
        true,
      ) +
      ridge(a, 154, '#c9d3da', 14, 6) +
      thicket(a, L, 90, 160, 9, '#6f8078') +
      thicket(a, 320, R, 160, 9, '#6f8078') +
      `<path d="M${L} 156Q210 150 ${R} 156V${B}H${L}Z" fill="#e9eef1"/>`;
    // A steep gable over a three-lobed arch.
    const trefoil = (x: number, y: number, w: number, h: number) =>
      `M${f(x - w * 0.3)} ${f(y)}V${f(y - h * 0.56)}Q${f(x - w * 0.52)} ${f(y - h * 0.62)} ${f(x - w * 0.42)} ${f(y - h * 0.76)}Q${f(x - w * 0.34)} ${f(y - h * 0.82)} ${f(x - w * 0.26)} ${f(y - h * 0.8)}Q${f(x - w * 0.22)} ${f(y - h)} ${f(x)} ${f(y - h)}Q${f(x + w * 0.22)} ${f(y - h)} ${f(x + w * 0.26)} ${f(y - h * 0.8)}Q${f(x + w * 0.34)} ${f(y - h * 0.82)} ${f(x + w * 0.42)} ${f(y - h * 0.76)}Q${f(x + w * 0.52)} ${f(y - h * 0.62)} ${f(x + w * 0.3)} ${f(y - h * 0.56)}V${f(y)}Z`;
    const gablet = (x: number, y: number, w: number, h: number, peak: number, c: string) =>
      poly(
        a,
        [
          [x - w / 2, y],
          [x + w / 2, y],
          [x + w / 2, y - h],
          [x, y - h - peak],
          [x - w / 2, y - h],
        ],
        c,
      ) +
      `<path d="${trefoil(x, y, w * 0.72, h + peak * 0.36)}" fill="#3b3a40"/>` +
      a.p.line(trefoil(x, y, w * 0.72, h + peak * 0.36), lighten(c, 0.4), 0.9) +
      a.p.line(
        `M${f(x - w / 2 - 1.5)} ${f(y - h + 1)}L${f(x)} ${f(y - h - peak)}L${f(x + w / 2 + 1.5)} ${f(y - h + 1)}`,
        snow,
        2.2,
      );
    const roof = (x: number, y: number, w: number, top: number, h: number) =>
      sided(
        a,
        x,
        y,
        [
          [w / 2, 0],
          [w / 2, 2],
          [top / 2, h],
        ],
        darken(st, 0.06),
      ) +
      a.p.shape(
        `M${f(x - w / 2)} ${f(y - 2)}L${f(x - top / 2)} ${f(y - h)}H${f(x + top / 2)}L${f(x + w / 2)} ${f(y - 2)}q${f(-w * 0.12)} ${f(-h * 0.3)} ${f(-w * 0.2)} ${f(-h * 0.16)}q${f(-w * 0.1)} ${f(-h * 0.34)} ${f(-w * 0.22)} ${f(-h * 0.1)}q${f(-w * 0.14)} ${f(-h * 0.4)} ${f(-w * 0.26)} ${f(-h * 0.06)}q${f(-w * 0.12)} ${f(-h * 0.2)} ${f(-w * 0.32)} ${f(h * 0.3)}z`,
        snow,
        { line: 0.35 },
      );
    let m = '';
    // The far side of the colonnade.
    for (let i = 0; i < 17; i++)
      if (Math.abs(i - 8) > 2) m += gablet(82 + i * 16, 166, 14, 14, 8, darken(st, 0.14));
    // The tall shrine: a shrine-shaped mass under a double pyramid of stone.
    m +=
      block(a, 210, 184, 124, 16, 0, st) +
      courses(a, 148, 272, 184, 16, 3, st, 0.5) +
      a.p.line('M148 168H272', snow, 2);
    m += block(a, 210, 167, 92, 58, 0, st) + courses(a, 164, 256, 167, 58, 8, st, 0.4);
    for (const x of [177, 243]) m += gablet(x, 166, 22, 26, 13, lighten(st, 0.08));
    m +=
      roof(210, 109, 106, 58, 26) +
      block(a, 210, 84, 54, 9, 0, st) +
      arcade(a, 210, 83, 50, 6, 7, { fill: '#55545a' }) +
      roof(210, 76, 66, 5, 42) +
      pot(a, 210, 34, 3);
    m +=
      columns(a, 189, 231, 168, 42, 2, 5, lighten(st, 0.14)) +
      gablet(210, 168, 44, 44, 26, lighten(st, 0.1));
    m += steps(a, 210, 191, 40, 24, 8, lighten(st, 0.24), 0.8);
    // The near colonnade, its cells and fluted columns, parted at the gate.
    for (const s of [-1, 1]) {
      const [x0, x1] = s < 0 ? [38, 168] : [252, 382];
      m += block(a, (x0 + x1) / 2, 206, x1 - x0 + 6, 5, 0, st);
      for (let i = 0; i < 6; i++) {
        const x = x0 + 11 + (i * (x1 - x0 - 22)) / 5;
        m += gablet(x, 201, 18, 19, 11, i % 2 ? st : lighten(st, 0.06));
      }
      m +=
        pillars(a, x0, x1, 202, 27, 7, 4, lighten(st, 0.2)) +
        a.p.line(`M${x0 - 3} 174H${x1 + 3}`, darken(st, 0.1), 3) +
        a.p.line(`M${x0 - 3} 172H${x1 + 3}`, snow, 1.6);
    }
    let flakes = '';
    for (let i = 0; i < 90; i++) flakes += `M${f(rnd(a, L, R))} ${f(rnd(a, T, B))}h0.01`;
    const wool = { head: 'hood', cloth: '#8a5a3c', trim: '#c9a878' } as const;
    const front =
      way(a, 210, 208, 16, 210, 44, '#d3d8da') +
      folk(a, [
        [196, 222, 24, 0, { ...wool, pose: 'staff' }],
        [222, 226, 25, 1, { ...wool, cloth: '#6a4a5c', pose: 'offer', flip: true }],
        [236, 223, 24, 2, { ...wool, cloth: '#3f5a6a', flip: true }],
        [128, 226, 25, 3, { ...wool, cloth: '#a8352b', pose: 'lantern' }],
        [312, 224, 24, 4, { ...wool, pose: 'carry', flip: true }],
      ]) +
      grove(a, [
        [24, 220, 92, 'cypress', '#4f6e64'],
        [44, 224, 60, 'cypress', '#5d7c70'],
        [398, 222, 100, 'cypress', '#4f6e64'],
        [378, 226, 62, 'cypress', '#5d7c70'],
      ]) +
      a.p.line(flakes, '#ffffff', 1.6, 0.8);
    return { back, main: m, front, box: [34, 30, 386, 206], tear: [160, 30, 276, 166] };
  },
};

/** A gate tower of the far south: many narrowing storeys and a barrel roof with pots in a row. */
function gateTower(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  col: string,
  tones: readonly string[],
): string {
  const base = h * 0.2;
  let out = piers(a, x - w / 2, x + w / 2, y, base, 6, col, false);
  out += `<path d="${archPath(x, y, w * 0.17, base * 0.86, 'flat')}" fill="#24130e"/>`;
  out += storeys(a, x, y - base, w * 0.98, h * 0.64, n, col, { top: 0.56, cells: 7, tones });
  const yy = y - h * 0.84;
  const r = w * 0.28;
  const q = (u: number, v: number) => `${f(x + u * r)} ${f(yy - v * h * 0.12)}`;
  out += block(a, x, yy + 1, r * 1.7, h * 0.02, 0, col);
  out += a.p.shape(
    `M${q(-0.92, 0)}Q${q(-1.2, 0.9)} ${q(-0.96, 1)}Q${q(0, 1.12)} ${q(0.96, 1)}Q${q(1.2, 0.9)} ${q(0.92, 0)}Z`,
    tones[0]!,
    { line: 0.5 },
  );
  out += a.p.shape(
    `M${q(-0.8, 0)}Q${q(-0.98, 1)} ${q(-1.12, 1.5)}Q${q(-1.34, 0.8)} ${q(-1.06, 0)}ZM${q(0.8, 0)}Q${q(0.98, 1)} ${q(1.12, 1.5)}Q${q(1.34, 0.8)} ${q(1.06, 0)}Z`,
    lighten(col, 0.2),
    { line: 0.45 },
  );
  for (let i = 0; i < 5; i++)
    out += pot(a, x + (i - 2) * r * 0.38, yy - h * 0.12, Math.max(1.4, w * 0.026));
  return out;
}

/** Madurai: gate towers above the pool of the golden lilies, lamps lit at nightfall. */
const meenakshi: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const plaster = '#c99a78';
    const tones = ['#b9654a', '#cfa56a', '#5f8f8a'] as const;
    const back =
      sky(a, ['#1f3d63', '#3f7488', '#e09a6a', '#f6cf8a'], 164) +
      stars(a, 30, 60) +
      clouds(a, 96, 4, '#d88a78', 0.45, 34) +
      thicket(a, L, R, 162, 12, '#33564a') +
      ground(a, 162, '#8f7a5c', 'none');
    let m =
      gateTower(a, 146, 150, 40, 62, 6, darken(plaster, 0.16), tones) +
      gateTower(a, 268, 150, 40, 62, 6, darken(plaster, 0.16), tones);
    m += block(a, 210, 158, 372, 18, 0, darken(plaster, 0.08));
    // The gilded roofs of the two inner shrines.
    for (const [x, s] of [
      [188, 1.05],
      [230, 0.85],
    ] as const) {
      m +=
        piers(a, x - 13 * s, x + 13 * s, 146, 17 * s, 4, plaster, false) +
        storeys(a, x, 146 - 17 * s, 26 * s, 13 * s, 2, GOLD, { top: 0.7, cells: 5 });
      m += cupola(a, x, 146 - 30 * s, 9 * s, 11 * s, '#e6b84a', 'ribbed', { finial: GOLD });
    }
    m +=
      gateTower(a, 82, 174, 82, 148, 9, plaster, tones) +
      gateTower(a, 338, 174, 82, 138, 9, plaster, tones);
    // The pillared walk around the pool.
    m +=
      block(a, 210, 186, 366, 28, 0, '#b98f6a') +
      `<rect x="30" y="163" width="360" height="22" fill="#3a2119"/>`;
    m +=
      pillars(a, 34, 386, 185, 24, 23, 5, '#d3ab84') +
      block(a, 210, 163, 376, 5, 0, '#d8b48c') +
      merlonsOf(a, 26, 394, 158, '#d8b48c');
    const water = waters(a, 200, B, '#2f6272', 210);
    let life = '';
    for (let i = 0; i < 22; i++) {
      const x = 42 + i * 16;
      life +=
        glow(a, x, 176, 7, '#ffb04a', 0.85) +
        `<path d="M${f(x)} 178q-1.5 -2.4 0 -5q1.5 2.6 0 5z" fill="#ffe6a8"/>`;
    }
    // The golden lily and floating lamps.
    let front = steps(a, 210, 204, 392, 18, 6, '#c09a74', 1);
    front +=
      a.p.shape(
        'M196 226q14 -5 28 0q-14 7 -28 0zM210 222q-9 -4 -9 -11q5 0 7 4q-2 -7 2 -12q5 5 3 12q2 -4 7 -4q0 7 -10 11z',
        '#f0c24a',
        { line: 0.6 },
      ) + glow(a, 210, 214, 26, '#ffd98a', 0.4);
    front +=
      reedsOf(a, 92, 226) + reedsOf(a, 146, 234) + reedsOf(a, 288, 232) + reedsOf(a, 342, 224);
    front += folk(a, [
      [54, 200, 20, 0, { cloth: '#b5432f', head: 'veil', pose: 'offer' }],
      [72, 203, 21, 1, { ...WHITE_ROBE, pose: 'bow' }],
      [128, 200, 20, 2, { pose: 'carry' }],
      [142, 203, 21, 3, { cloth: '#2a6a5a', head: 'veil', pose: 'offer' }],
      [262, 202, 21, 4, { ...WHITE_ROBE, pose: 'offer', flip: true }],
      [282, 199, 20, 0, { cloth: '#d99a3a', pose: 'lantern', flip: true }],
      [350, 203, 21, 1, { cloth: '#8a3f5c', head: 'veil', pose: 'carry', flip: true }],
    ]);
    return {
      back: back + water,
      main: reflect(m, 203, 0.22) + m,
      front,
      life,
      box: [30, 24, 390, 186],
      tear: [292, 34, 386, 150],
    };
  },
};

/** Nalanda: brick temple and monasteries round a teaching court, on a hazy morning. */
const nalanda: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const br = '#b5694a';
    const back =
      sky(a, ['#a8c0c4', '#eadfb8', '#f8e0a4'], 176) +
      sunDisc(a, 330, 66, 12, '#fff0b8') +
      ridge(a, 172, '#b9b594', 14, 4) +
      thicket(a, L, R, 178, 15, '#7f9a5c') +
      mist(a, 168, 30, '#fff4d4', 0.6) +
      ground(a, 182, '#b7a060');
    let m = '';
    // A distant row of temples and courts.
    for (const x of [214, 246])
      m +=
        storeys(a, x, 176, 26, 40, 4, lighten(br, 0.2), { top: 0.34, cells: 3 }) +
        pot(a, x, 136, 2.4);
    // The monastery: four floors of cells behind verandas.
    m += block(a, 324, 200, 136, 70, 14, br) + courses(a, 256, 392, 200, 70, 18, br, 0.5);
    for (let k = 0; k < 4; k++) {
      const y = 199 - k * 17;
      m += `<rect x="260" y="${y - 13}" width="128" height="12.5" fill="#432118"/>`;
      for (let i = 0; i < 9; i++)
        m += `<path d="${archPath(268 + i * 14, y - 0.5, 5, 9, 'round')}" fill="${i % 4 === 1 ? '#e8b45a' : '#1f0f0b'}"/>`;
      m +=
        pillars(a, 262, 386, y, 13, 10, 2.8, '#c98a5e') +
        block(a, 324, y - 13, 138, 4, 0, lighten(br, 0.2));
    }
    m += merlonsOf(a, 258, 390, 130, br);
    // The great temple with corner towers, enlarged seven times.
    m +=
      sided(
        a,
        120,
        204,
        [
          [92, 0],
          [92, 8],
          [88, 10],
          [88, 26],
          [84, 28],
          [84, 30],
        ],
        br,
        0.2,
      ) + courses(a, 34, 206, 200, 24, 5, br, 0.5);
    m += arcade(a, 120, 194, 160, 12, 15, {
      kind: 'round',
      fill: darken(br, 0.45),
      rim: lighten(br, 0.4),
    });
    m +=
      sided(
        a,
        120,
        174,
        [
          [66, 0],
          [66, 5],
          [62, 7],
          [62, 24],
          [58, 27],
        ],
        lighten(br, 0.06),
        0.2,
      ) +
      arcade(a, 120, 168, 112, 13, 11, {
        kind: 'round',
        fill: darken(br, 0.45),
        rim: lighten(br, 0.4),
      });
    const tower = (x: number, y: number, s: number) =>
      piers(a, x - 11 * s, x + 11 * s, y, 26 * s, 3, lighten(br, 0.1)) +
      storeys(a, x, y - 26 * s, 22 * s, 20 * s, 3, lighten(br, 0.1), { top: 0.5, cells: 3 }) +
      cupola(a, x, y - 46 * s, 6 * s, 7 * s, '#d9c7a0', 'half', { finial: GOLD });
    for (const x of [66, 174]) m += tower(x, 148, 0.8);
    m +=
      piers(a, 88, 152, 147, 26, 5, br) +
      storeys(a, 120, 121, 66, 60, 6, br, { top: 0.36, cells: 5 });
    m +=
      cupola(a, 120, 61, 12, 12, '#e3d2aa', 'half', { finial: false }) +
      block(a, 120, 50, 7, 4, 0, '#e3d2aa') +
      pot(a, 120, 46, 4);
    for (const x of [40, 200]) m += tower(x, 196, 1);
    m +=
      steps(a, 120, 208, 46, 62, 17, lighten(br, 0.24), 0.62) +
      `<path d="${archPath(120, 147, 11, 18, 'round')}" fill="#2c140d"/>`;
    // The teacher and his hearers, with their books.
    const front =
      grove(a, [[232, 218, 104, 'round', '#5f8a3f']]) +
      block(a, 234, 224, 34, 7, 0, '#c9a878') +
      folk(a, [
        [234, 218, 27, 0, { ...MONK, pose: 'sit' }],
        [270, 224, 23, 1, { ...MONK, pose: 'sit', flip: true }],
        [288, 220, 22, 2, { cloth: '#7a5a8a', head: 'black_cap', pose: 'sit', flip: true }],
        [292, 233, 24, 3, { ...MONK, pose: 'sit', flip: true }],
        [312, 227, 23, 4, { cloth: '#c9b48a', head: 'hood', pose: 'sit', flip: true }],
        [330, 221, 22, 5, { ...MONK, pose: 'sit', flip: true }],
        [186, 226, 24, 1, { ...MONK, pose: 'book' }],
        [168, 222, 24, 2, { cloth: '#3f6a7a', head: 'black_cap', pose: 'staff' }],
        [372, 226, 25, 3, { ...MONK, pose: 'book', flip: true }],
      ]) +
      leafBooks(a, 254, 233) +
      leafBooks(a, 346, 230) +
      leafBooks(a, 212, 232) +
      grove(a, [[24, 216, 70, 'palm']]);
    return { back, main: m, front, box: [28, 40, 404, 206], tear: [84, 40, 212, 170] };
  },
};

/** Delhi: the fluted red tower with its balconies, beside the great arches, on a clear hot day. */
const qutbMinar: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const red = '#b8573c';
    const buff = '#d9b184';
    const back =
      sky(a, ['#2f7cc0', '#8cc4de', '#f0e6c6'], 184) +
      clouds(a, 74, 3, '#ffffff', 0.8, 60) +
      ridge(a, 182, '#c1b48c', 7, 6) +
      thicket(a, L, R, 188, 10, '#7f9a50') +
      ground(a, 190, '#c4a56c', 'sand');
    // The mosque's screen of tall pointed arches and the court's reused columns.
    let far = '';
    const arch = (x: number, w: number, h: number) => {
      const y = 198;
      return (
        block(a, x, y, w, h, 0, buff) +
        a.p.line(
          `M${f(x - w * 0.4)} ${y}V${f(y - h * 0.9)}H${f(x + w * 0.4)}V${y}`,
          red,
          2.2,
          0.8,
        ) +
        a.p.line(
          `M${f(x - w * 0.44)} ${y}V${f(y - h * 0.94)}H${f(x + w * 0.44)}V${y}`,
          darken(buff, 0.4),
          0.6,
          0.8,
        ) +
        `<path d="${archPath(x, y, w * 0.54, h * 0.8, 'ogee')}" fill="#9ccbdc"/>` +
        `<path d="M${f(x - w * 0.27)} ${y}V188H${f(x + w * 0.27)}V${y}Z" fill="#c4a56c"/>` +
        a.p.line(archPath(x, y, w * 0.54, h * 0.8, 'ogee'), INK, 0.6) +
        a.p.line(archPath(x, y + 1, w * 0.64, h * 0.86, 'ogee'), darken(buff, 0.45), 0.9, 0.8)
      );
    };
    far += arch(36, 40, 64) + arch(76, 40, 64) + arch(130, 68, 106) + arch(184, 40, 64);
    far +=
      block(a, 352, 198, 104, 6, 0, darken(buff, 0.1)) +
      `<rect x="304" y="168" width="96" height="26" fill="#5a3524"/>` +
      pillars(a, 306, 398, 193, 26, 9, 5, '#c08a62') +
      block(a, 352, 168, 106, 6, 0, buff);
    // Five storeys, each narrower: sharp and rounded ribs, balconies on hanging cells.
    const x = 262;
    let m = shadow(a, x, 208, 52, 96, 0.25);
    m += drum(a, x, 208, 31, 5, darken(red, 0.1), { k: 0.18 });
    const storey = (
      y: number,
      r0: number,
      r1: number,
      h: number,
      kind: 'both' | 'round' | 'sharp' | 'plain',
      c: string,
    ) => {
      let o = drum(a, x, y, r0, h, c, { rxTop: r1, k: 0.16 });
      const n = kind === 'plain' ? 0 : 13;
      let light = '';
      let dark = '';
      for (let i = 0; i < n; i++) {
        const at = (t: number) => Math.sin(((t / n) * 2 - 1) * 1.45) / Math.sin(1.45);
        const [u, v, w] = [at(i + 0.1), at(i + 0.55), at(i + 1)];
        const sag = (q: number, r: number) => r * 0.16 * Math.sqrt(Math.max(0, 1 - q * q));
        const P = (q: number, r: number, yy: number) => `${f(x + q * r)} ${f(yy + sag(q, r))}`;
        light += `M${P(u, r0, y)}L${P(v, r0, y)}L${P(v, r1, y - h)}L${P(u, r1, y - h)}Z`;
        dark += `M${P(v, r0, y)}L${P(w, r0, y)}L${P(w, r1, y - h)}L${P(v, r1, y - h)}Z`;
      }
      if (n)
        o += `<path d="${light}" fill="${lighten(c, 0.24)}" opacity="${kind === 'sharp' ? 0.7 : 0.5}"/><path d="${dark}" fill="${darken(c, 0.5)}" opacity="${kind === 'round' ? 0.4 : 0.6}"/>`;
      return o;
    };
    const belt = (y: number, r: number, h: number, c: string) => {
      let marks = '';
      for (let i = 0; i < 13; i++) {
        const q = (i / 12) * 1.8 - 0.9;
        marks += `M${f(x + q * r)} ${f(y - h * 0.3 + r * 0.16 * Math.sqrt(1 - q * q))}q0.8 ${f(-h * 0.5)} 1.8 0`;
      }
      return (
        `<path d="M${f(x - r)} ${f(y)}A${f(r)} ${f(r * 0.16)} 0 0 0 ${f(x + r)} ${f(y)}V${f(y - h)}A${f(r)} ${f(r * 0.16)} 0 0 1 ${f(x - r)} ${f(y - h)}Z" fill="${c}" stroke="${INK}" stroke-width="0.4"/>` +
        a.p.line(marks, darken(c, 0.5), 0.7)
      );
    };
    const balcony = (y: number, r: number) => {
      let hang = '';
      for (let i = 0; i < 11; i++)
        hang += `M${f(x - r + (2 * r * i) / 10)} ${f(y)}q${f(r * 0.1)} -4 ${f(r * 0.2)} 0`;
      return (
        drum(a, x, y, r * 0.98, 5, darken(red, 0.12), { rxTop: r * 1.22, k: 0.16 }) +
        a.p.line(hang, '#f0cfa0', 0.7, 0.9) +
        drum(a, x, y - 5, r * 1.24, 3.4, buff, { k: 0.16 })
      );
    };
    m +=
      storey(204, 28, 22.6, 62, 'both', red) +
      belt(190, 26.8, 5, buff) +
      belt(172, 25.3, 5, buff) +
      belt(154, 23.8, 4, buff) +
      `<path d="${archPath(x - 4, 207, 9, 16, 'point')}" fill="#2a1410"/>` +
      balcony(142, 22);
    m += storey(133.6, 20.4, 17, 38, 'round', red) + belt(118, 19, 4.4, buff) + balcony(95.6, 16.4);
    m += storey(87.2, 15, 12.6, 26, 'sharp', red) + belt(76, 14, 3.6, buff) + balcony(61, 12);
    m +=
      storey(52.6, 11, 9.4, 13, 'plain', '#ece2d0') +
      belt(48, 10.6, 3, red) +
      balcony(39.6, 8.8) +
      storey(31.4, 7.8, 6.6, 7, 'plain', '#ece2d0');
    m +=
      columns(a, x - 5, x + 5, 24.6, 4, 4, 1, buff, false) +
      cupola(a, x, 20.4, 6, 5, red, 'half', { finial: GOLD });
    // The ancient iron pillar in the court.
    const front =
      drum(a, 130, 206, 2.6, 40, '#4a4c52', { rxTop: 2.1 }) +
      drum(a, 130, 166, 4, 3, '#5a5c62') +
      drum(a, 130, 163, 2.4, 4, '#4a4c52') +
      folk(a, [
        [110, 216, 24, 0, { head: 'turban', cloth: '#f1ead8', trim: '#2f6a5a', pose: 'raise' }],
        [148, 220, 25, 1, { head: 'turban', pose: 'book', flip: true }],
        [204, 224, 25, 2, { head: 'turban', cloth: '#2f4f8a', trim: '#e2b84a', pose: 'staff' }],
        [220, 227, 26, 3, { head: 'turban', cloth: '#f1ead8', trim: '#a8352b' }],
        [
          324,
          222,
          25,
          4,
          { head: 'turban', cloth: '#3f6b4a', trim: '#e2d6b8', pose: 'raise', flip: true },
        ],
        [342, 226, 25, 5, { head: 'veil', cloth: '#8a5a7a', flip: true }],
      ]) +
      grove(a, [
        [34, 222, 48, 'round', '#6d8a44'],
        [388, 220, 62, 'round', '#6d8a44'],
      ]);
    return { back: back + far, main: m, front, box: [230, 14, 294, 208] };
  },
};

/** Patan: looking down the queen's stepwell, its pillared storeys sinking towards cool water. */
const raniKiVav: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#d6ab72';
    const back =
      sky(a, ['#5fa0cc', '#cfe2dc', '#fbe8b4'], 66) +
      sunDisc(a, 340, 34, 9, '#fff2c0') +
      ridge(a, 64, '#c6b88c', 5, 6) +
      thicket(a, L, 130, 68, 9, '#7f9a4c') +
      thicket(a, 292, R, 68, 9, '#7f9a4c') +
      ground(a, 66, '#cdb06a', 'sand');
    // One-point view: levels of wall draw in from the near edge to the far pavilion.
    const [nx, fx] = [186, 74];
    const cx = 210;
    const yn = (t: number) => 84 + t * 176; // near edge, by depth 0..1
    const yf = (t: number) => 74 + t * 112; // far edge
    let m = poly(
      a,
      [
        [cx - nx, yn(0)],
        [cx - fx, yf(0)],
        [cx + fx, yf(0)],
        [cx + nx, yn(0)],
        [cx + nx, B],
        [cx - nx, B],
      ],
      darken(st, 0.34),
      { line: 0.8 },
    );
    m += courses(a, cx - nx, cx + nx, B, 150, 13, darken(st, 0.4), 0.5);
    const levels = 5;
    for (const s of [-1, 1]) {
      const c = s < 0 ? darken(st, 0.24) : lighten(st, 0.1);
      for (let k = levels - 1; k >= 0; k--) {
        const [t0, t1] = [k / levels, (k + 1) / levels];
        const step = 9 * k;
        const P = (u: number, t: number): Pt => [
          cx + s * ((nx - step * 1.5) * (1 - u) + (fx - step * 0.34) * u),
          yn(t) * (1 - u) + yf(t) * u,
        ];
        m += poly(a, [P(0, t0), P(1, t0), P(1, t1), P(0, t1)], k % 2 ? c : lighten(c, 0.08), {
          line: 0.5,
        });
        // Ledge, a band of scrolls, and niches with standing carved figures kept to outlines.
        const q = (u: number, v: number): string => {
          const [x, y] = P(u, t0 + (t1 - t0) * v);
          return `${f(x)} ${f(y)}`;
        };
        m +=
          a.p.line(`M${q(0, 0.04)}L${q(1, 0.04)}`, lighten(c, 0.5), 2.2) +
          a.p.line(
            `M${q(0, 0.14)}L${q(1, 0.14)}M${q(0, 0.9)}L${q(1, 0.9)}`,
            darken(c, 0.5),
            0.6,
            0.8,
          );
        let niche = '';
        let fig = '';
        for (let i = 0; i < 9; i++) {
          const u0 = 1 - (1 - i / 9) ** 1.25;
          const w = (1 - (1 - (i + 1) / 9) ** 1.25 - u0) * 0.62;
          niche += `M${q(u0 + 0.01, 0.84)}L${q(u0 + 0.01, 0.34)}L${q(u0 + 0.01 + w / 2, 0.2)}L${q(u0 + 0.01 + w, 0.34)}L${q(u0 + 0.01 + w, 0.84)}Z`;
          fig += `M${q(u0 + 0.01 + w * 0.3, 0.84)}L${q(u0 + 0.01 + w * 0.34, 0.5)}L${q(u0 + 0.01 + w * 0.5, 0.34)}L${q(u0 + 0.01 + w * 0.66, 0.5)}L${q(u0 + 0.01 + w * 0.7, 0.84)}Z`;
        }
        m +=
          `<path d="${niche}" fill="${darken(c, 0.55)}"/>` +
          a.p.shape(fig, lighten(c, 0.2), { line: 0.25 });
      }
    }
    // The pavilion spanning the shaft: four pillared storeys, water glinting beyond.
    m += `<rect x="${cx - fx}" y="74" width="${fx * 2}" height="116" fill="#2b1c14"/>`;
    m +=
      `<rect x="${cx - fx + 14}" y="172" width="${fx * 2 - 28}" height="18" fill="#2f7a82"/>` +
      a.p.line(`M170 178h22M204 183h26M186 187h16M236 178h14`, '#a8dcd8', 0.9);
    for (let k = 0; k < 4; k++) {
      const y = 101 + k * 28;
      const w = fx - k * 5;
      m += pillars(
        a,
        cx - w + 5,
        cx + w - 5,
        y,
        24,
        7 - (k > 2 ? 2 : 0),
        6,
        k % 2 ? st : lighten(st, 0.12),
      );
      m +=
        block(a, cx, y - 23, w * 2 + 2, 6, 0, lighten(st, 0.16)) +
        arcade(a, cx, y - 23.5, w * 2 - 2, 4, 18, { fill: darken(st, 0.4), gap: 0.45 });
    }
    m += merlonsOf(a, cx - fx, cx + fx, 73, st);
    // The broad flights of steps down.
    let fl = '';
    for (let i = 0; i < 15; i++) {
      const t = i / 14;
      const y = 191 + t ** 1.5 * (B - 191);
      const w = 56 + t ** 1.4 * 74;
      const w2 = 56 + ((i + 1) / 14) ** 1.4 * 74;
      const y2 = 191 + ((i + 1) / 14) ** 1.5 * (B - 191);
      fl += poly(
        a,
        [
          [cx - w, y],
          [cx + w, y],
          [cx + w2, y2],
          [cx - w2, y2],
        ],
        i % 2 ? lighten(st, 0.22) : darken(st, 0.06),
        { line: 0.4 },
      );
    }
    m += fl;
    const front =
      folk(a, [
        [188, 206, 19, 0, { cloth: '#b5432f', head: 'veil', pose: 'carry' }],
        [232, 212, 21, 1, { cloth: '#2a6a5a', head: 'veil', pose: 'carry', flip: true }],
        [168, 224, 25, 2, { cloth: '#d99a3a', head: 'veil', pose: 'offer' }],
        [256, 230, 27, 3, { cloth: '#7a4a7a', head: 'veil', pose: 'carry', flip: true }],
        [208, 200, 17, 4, { ...WHITE_ROBE, pose: 'bow' }],
        [40, 82, 17, 5, { cloth: '#b5432f', head: 'veil', pose: 'carry' }],
        [54, 82, 17, 1, { pose: 'staff' }],
        [372, 82, 17, 2, { ...WHITE_ROBE, flip: true }],
      ]) +
      grove(a, [
        [22, 82, 44, 'round'],
        [398, 80, 40, 'round'],
      ]);
    return { back, main: m, front, box: [60, 66, 360, 236], tear: [150, 66, 330, 190] };
  },
};

/** Multan: the eight-sided brick tomb, blue-tiled and white-domed, in the dust of a red dusk. */
const ruknEAlam: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const br = '#b9694a';
    const blue = '#2f79a6';
    const white = '#f0e9da';
    const back =
      sky(a, ['#6a5a86', '#c9777a', '#f0a566', '#f9d28c'], 182) +
      sunDisc(a, 356, 152, 15, '#ffc070') +
      clouds(a, 60, 4, '#e9a08a', 0.5, 40) +
      ridge(a, 182, '#c08a68', 6, 6);
    // The roofs and palms of the city below the citadel.
    let town = '';
    for (let i = 0; i < 16; i++) {
      const x = 20 + i * 26;
      town += block(a, x, 190, 24, rnd(a, 8, 17), 4, i % 2 ? '#b98560' : '#c79670');
    }
    const gr = ground(a, 188, '#c49564', 'sand');
    let m = shadow(a, 206, 208, 190, 40, 0.2);
    m += poly(
      a,
      [
        [98, 209],
        [314, 209],
        [326, 214],
        [86, 214],
      ],
      '#cda07a',
    );
    // Visible sides of the lower eight-sided storey: left, front, right.
    const face = (
      x0: number,
      x1: number,
      y0l: number,
      y0r: number,
      hl: number,
      hr: number,
      c: string,
      n: number,
    ) => {
      const P = (u: number, v: number): Pt => [
        x0 + (x1 - x0) * u,
        y0l + (y0r - y0l) * u - v * (hl + (hr - hl) * u),
      ];
      const band = (v0: number, v1: number, col: string) =>
        poly(a, [P(0, v0), P(1, v0), P(1, v1), P(0, v1)], col, { line: 0.35 });
      let o = band(0, 1, c);
      const line: [number, number, number, number][] = [];
      for (let i = 1; i < 14; i++)
        line.push([...P(0, i / 14), ...P(1, i / 14)] as [number, number, number, number]);
      o += strokes(a, line, darken(c, 0.4), 0.35, 0.4);
      // Bands of glazed tile and carved brick, with timber ties between them.
      o +=
        band(0.2, 0.23, '#6b4028') +
        band(0.5, 0.53, '#6b4028') +
        band(0.64, 0.7, blue) +
        band(0.9, 0.96, blue) +
        band(0.78, 0.81, white);
      let star = '';
      for (let i = 0; i < n * 5; i++) {
        const [x, y] = P((i + 0.5) / (n * 5), 0.67);
        const [x2, y2] = P((i + 0.5) / (n * 5), 0.93);
        star += `M${f(x)} ${f(y - 2)}l1.5 2l-1.5 2l-1.5 -2zM${f(x2)} ${f(y2 - 2)}l1.5 2l-1.5 2l-1.5 -2z`;
      }
      return o + `<path d="${star}" fill="${white}"/>`;
    };
    m +=
      face(124, 158, 203, 207, 76, 80, lighten(br, 0.14), 1) +
      face(158, 254, 207, 207, 80, 80, br, 3) +
      face(254, 288, 207, 203, 80, 76, darken(br, 0.3), 1);
    // The deep doorway and its blind companions.
    m +=
      block(a, 206, 207, 34, 52, 0, lighten(br, 0.1)) +
      strokes(
        a,
        [
          [191, 207, 191, 157],
          [221, 207, 221, 157],
          [191, 157, 221, 157],
        ],
        blue,
        2.4,
        1,
      );
    m +=
      `<path d="${archPath(206, 207, 21, 41, 'point')}" fill="#4a261a"/>` +
      `<path d="${archPath(206, 207, 11, 24, 'point')}" fill="#1f0f0b"/>` +
      a.p.line(archPath(206, 207, 21, 41, 'point'), white, 1);
    for (const x of [172, 240])
      m +=
        `<path d="${archPath(x, 180, 11, 24, 'point')}" fill="#5a2f1f"/>` +
        strokes(
          a,
          [
            [x - 4, 176, x + 4, 176],
            [x - 4, 170, x + 4, 170],
            [x - 4, 164, x + 4, 164],
          ],
          '#d69a70',
          0.8,
        );
    // Leaning buttress towers with little domes at every corner.
    const horn = (x: number, y: number, h: number, dir: number, s = 1) => {
      let o = poly(
        a,
        [
          [x - 9 * s + dir * 5, y],
          [x + 9 * s + dir * 5, y],
          [x + 4.6 * s, y - h],
          [x - 4.6 * s, y - h],
        ],
        dir > 0 ? darken(br, 0.16) : lighten(br, 0.12),
      );
      o += `<path d="M${f(x + dir * 5 + 2 * s)} ${f(y)}L${f(x + dir * 5 + 9 * s)} ${f(y)}L${f(x + 4.6 * s)} ${f(y - h)}L${f(x + 1)} ${f(y - h)}Z" fill="#2a120c" opacity="0.28"/>`;
      for (const t of [0.3, 0.52, 0.7, 0.88]) {
        const w = 9 * s - 4.4 * s * t;
        const cx = x + dir * 5 * (1 - t);
        o += `<rect x="${f(cx - w)}" y="${f(y - h * t - 3)}" width="${f(w * 2)}" height="3" fill="${t === 0.52 ? white : blue}" stroke="${INK}" stroke-width="0.3"/>`;
      }
      return o + cupola(a, x, y - h, 5.6 * s, 9 * s, br, 'half', { finial: GOLD });
    };
    m +=
      horn(122, 206, 92, -1) +
      horn(158, 209, 96, -0.4) +
      horn(254, 209, 96, 0.4) +
      horn(290, 206, 92, 1);
    // The second eight-sided storey, then the great dome.
    m +=
      poly(
        a,
        [
          [146, 124],
          [172, 127],
          [172, 95],
          [150, 95],
        ],
        lighten(br, 0.14),
      ) +
      poly(
        a,
        [
          [172, 127],
          [240, 127],
          [240, 95],
          [172, 95],
        ],
        br,
      ) +
      poly(
        a,
        [
          [240, 127],
          [266, 124],
          [262, 95],
          [240, 95],
        ],
        darken(br, 0.3),
      );
    for (const [x, w] of [
      [159, 8],
      [189, 12],
      [206, 12],
      [223, 12],
      [252, 8],
    ] as const)
      m +=
        `<path d="${archPath(x, 120, w, 18, 'point')}" fill="#4a261a"/>` +
        a.p.line(archPath(x, 120, w, 18, 'point'), blue, 1);
    m +=
      block(a, 206, 97, 114, 4, 0, white) +
      block(a, 206, 101, 114, 3.4, 0, blue) +
      merlons(a, 150, 262, 93, 4, lighten(br, 0.1), 'point');
    m += cupola(a, 206, 92, 53, 56, white, 'tall', { finial: false });
    m +=
      a.p.line('M160 70Q206 80 252 70', '#b9ad98', 0.6, 0.6) +
      drum(a, 206, 37, 4, 4, white) +
      cupola(a, 206, 33, 4.4, 6, white, 'half', { finial: GOLD });
    let birds = '';
    for (const [x, y] of [
      [86, 66],
      [98, 58],
      [104, 74],
      [118, 64],
      [318, 70],
      [330, 62],
      [342, 76],
    ] as const)
      birds += `M${x - 4} ${y - 1.5}q2.4 -2 4 1.4q1.6 -3.4 4 -1.4`;
    const front =
      a.p.line(birds, '#4a2f3a', 0.9) +
      grove(a, [
        [36, 210, 76, 'palm', '#5f6a38'],
        [58, 206, 52, 'palm', '#5f6a38'],
        [384, 212, 84, 'palm', '#5f6a38'],
      ]) +
      folk(a, [
        [140, 224, 25, 0, { head: 'turban', cloth: '#f1ead8', trim: '#2f6a5a', pose: 'offer' }],
        [156, 228, 26, 1, { head: 'turban', cloth: '#3f6b4a', trim: '#e2d6b8', pose: 'staff' }],
        [236, 226, 25, 2, { head: 'veil', cloth: '#7a3f5c', pose: 'offer', flip: true }],
        [
          252,
          229,
          26,
          3,
          { head: 'turban', cloth: '#2f4f8a', trim: '#e2b84a', pose: 'bow', flip: true },
        ],
        [
          300,
          226,
          25,
          4,
          { head: 'cap', cloth: '#f1ead8', trim: '#c9a878', pose: 'carry', flip: true },
        ],
      ]) +
      mist(a, 196, 26, '#f7c890', 0.35);
    return {
      back: back + town + gr,
      main: m,
      front,
      box: [108, 26, 304, 212],
      tear: [150, 26, 270, 150],
    };
  },
};

/** Sanchi: the great mound behind its carved gateway, on its green hill in the morning. */
const sanchi: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#d8b88a';
    const back =
      sky(a, ['#86b6cf', '#d9e4cf', '#fbeebb'], 170) +
      sunDisc(a, 60, 62, 10, '#fff0b0') +
      ridge(a, 166, '#a9bd9a', 12, 5) +
      ridge(a, 172, '#8fae78', 7, 7) +
      thicket(a, L, 110, 180, 20, '#6b9a4c') +
      thicket(a, 312, R, 180, 22, '#6b9a4c') +
      ground(a, 182, '#94ab52');
    let m = `<ellipse cx="210" cy="203" rx="166" ry="9" fill="#3a3018" opacity="0.3"/>`;
    m += cupola(a, 210, 150, 118, 102, '#c0a280', 'half', { finial: false });
    let courseLines = '';
    for (let i = 1; i < 11; i++) {
      const y = 150 - i * 9;
      const w = 118 * Math.sqrt(1 - ((i * 9) / 104) ** 2.1);
      courseLines += `M${f(210 - w)} ${y}Q210 ${y + 9} ${f(210 + w)} ${y}`;
    }
    m += a.p.line(courseLines, darken(st, 0.4), 0.45, 0.4);
    // The square rail and three stone parasols at the top.
    const rail = (x0: number, x1: number, y: number, h: number, step: number, c: string) => {
      let post = '';
      for (let x = x0; x <= x1 + 0.1; x += step) post += `M${f(x)} ${f(y)}v${f(-h)}`;
      let bars = '';
      for (const t of [0.24, 0.5, 0.76]) bars += `M${f(x0)} ${f(y - h * t)}H${f(x1)}`;
      return (
        a.p.line(bars, darken(c, 0.35), h * 0.15) +
        a.p.line(post, INK, step * 0.36 + 0.7) +
        a.p.line(post, c, step * 0.36) +
        a.p.line(`M${f(x0 - 1)} ${f(y - h)}H${f(x1 + 1)}`, INK, h * 0.2 + 0.8) +
        a.p.line(`M${f(x0 - 1)} ${f(y - h)}H${f(x1 + 1)}`, lighten(c, 0.16), h * 0.2)
      );
    };
    m +=
      block(a, 210, 53, 22, 4, 0, st) +
      a.p.line('M210 50V18', darken(st, 0.3), 2) +
      rail(192, 228, 52, 13, 6, st);
    for (const [y, w] of [
      [34, 15],
      [27, 11],
      [20.5, 7.4],
    ] as const)
      m += a.p.shape(
        `M${210 - w} ${y}Q210 ${y - 8} ${210 + w} ${y}Q210 ${y + 3} ${210 - w} ${y}Z`,
        lighten(st, 0.14),
        { line: 0.5 },
      );
    // The raised walk, its double stair, and the great rail round the foot.
    m +=
      drum(a, 210, 184, 138, 32, st, { rxTop: 132, k: 0.06 }) +
      rail(80, 340, 154, 11, 9, lighten(st, 0.06));
    for (const s of [-1, 1])
      m +=
        poly(
          a,
          [
            [210 + s * 12, 184],
            [210 + s * 86, 184],
            [210 + s * 34, 152],
            [210 + s * 12, 152],
          ],
          lighten(st, 0.1),
        ) +
        strokes(
          a,
          Array.from(
            { length: 9 },
            (_, i) =>
              [210 + s * (34 + i * 5.8), 153 + i * 3.5, 210 + s * 12, 153 + i * 3.5] as const,
          ),
          darken(st, 0.4),
          0.5,
          0.6,
        );
    m += rail(54, 176, 202, 25, 11, st) + rail(244, 366, 202, 25, 11, st);
    // The gateway: two posts, elephants' heads, three curling beams.
    const g = lighten(st, 0.2);
    const beam = (y: number, w: number) =>
      a.p.shape(
        `M${210 - w} ${y}q-7 0 -7 -5.4q0 -5 5 -5q4 0 4 3.6Q210 ${y - 13} ${212 + w} ${y - 6.8}q0 -3.6 4 -3.6q5 0 5 5q0 5.4 -7 5.4Q210 ${y - 5} ${210 - w} ${y}Z`,
        g,
        { line: 0.6 },
      );
    for (const x of [184, 236]) {
      m +=
        block(a, x, 210, 12, 86, 3, g) +
        strokes(
          a,
          [150, 168, 186, 204].map((y) => [x - 6, y, x + 6, y] as const),
          darken(g, 0.45),
          0.8,
          0.8,
        );
      let panel = '';
      for (const y of [148, 166, 184, 202])
        panel += `M${x - 3.6} ${y}q3.6 -10 7.2 0zM${x - 3} ${y - 9}h6`;
      m += a.p.line(panel, darken(g, 0.4), 0.7, 0.8) + stoneElephant(a, x, 124, 14, g);
    }
    for (const [y, w] of [
      [112, 48],
      [95, 47],
      [78, 46],
    ] as const) {
      m += beam(y, w);
      let carve = '';
      for (let i = -6; i <= 6; i++)
        carve += `M${210 + i * 6.4} ${f(y - 4.4 - (36 - i * i) * 0.05)}q1.6 -3.4 3.2 0`;
      m += a.p.line(carve, darken(g, 0.42), 0.8, 0.9);
    }
    for (const y of [99.6, 82.6])
      for (const x of [184, 200, 220, 236])
        m += block(a, x, y + 3, x === 184 || x === 236 ? 9 : 5, 10, 0, darken(g, 0.06));
    // The wheel of the law and the three-pointed emblems above.
    m +=
      `<circle cx="210" cy="62" r="7.4" fill="none" stroke="${INK}" stroke-width="3"/><circle cx="210" cy="62" r="7.4" fill="none" stroke="${g}" stroke-width="2"/>` +
      a.p.line('M210 55v14M203 62h14M205 57l10 10M215 57l-10 10', g, 1);
    for (const x of [186, 234]) {
      const d = `M${x - 4.6} 56q-1.4 5.6 2.6 7q1.8 0.4 2 -4.4q0.2 4.8 2 4.4q4 -1.4 2.6 -7`;
      m += a.p.line(d, INK, 3) + a.p.line(d, g, 1.9);
      m += `<circle cx="${x}" cy="67" r="3.2" fill="${g}" stroke="${INK}" stroke-width="0.6"/>`;
    }
    const front =
      way(a, 210, 211, 20, 210, 46, '#d9c08c') +
      folk(a, [
        [196, 226, 25, 0, { ...MONK, pose: 'offer' }],
        [214, 229, 26, 1, { ...MONK, pose: 'staff' }],
        [146, 222, 24, 2, { ...WHITE_ROBE, pose: 'offer' }],
        [130, 226, 25, 3, { cloth: '#b5432f', head: 'veil', pose: 'offer' }],
        [276, 223, 24, 4, { ...WHITE_ROBE, pose: 'bow', flip: true }],
        [292, 227, 25, 5, { ...MONK, flip: true, pose: 'offer' }],
      ]) +
      grove(a, [
        [32, 220, 104, 'round', '#5f8f40'],
        [392, 222, 92, 'round', '#5f8f40'],
        [366, 214, 54, 'round', '#74a04c'],
      ]);
    return { back, main: m, front, box: [54, 18, 366, 210], tear: [206, 18, 330, 150] };
  },
};

/** Somapura: the vast square of cells round its cross-shaped temple, among flooded fields. */
const somapura: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const br = '#b8694a';
    const back =
      sky(a, ['#5f7f9c', '#a9bfc2', '#e9e2c0'], 72) +
      clouds(a, 34, 5, '#f4f0e4', 0.8, 24) +
      clouds(a, 20, 4, '#5b6f84', 0.5, 10) +
      thicket(a, L, R, 74, 7, '#5f8a52') +
      fields(a, 72, B, ['#7fae5a', '#94bd62', '#6fa050', '#8ab85c', '#5f9448', '#7cae54']);
    // Water standing in the rice fields, and the river.
    let wet = `<path d="M${L} 86Q80 78 150 84T300 80T${R} 88V94Q330 88 280 88T150 92T${L} 96Z" fill="#b9d3d6"/>`;
    for (const [x, y, w, h] of [
      [22, 118, 40, 9],
      [14, 140, 34, 10],
      [366, 112, 38, 8],
      [380, 134, 28, 10],
      [20, 206, 40, 13],
      [356, 208, 50, 13],
    ] as const)
      wet += poly(
        a,
        [
          [x, y + h],
          [x + w, y + h],
          [x + w - 4, y],
          [x + 5, y],
        ],
        '#a9cdd0',
        { line: 0.35 },
      );
    // The square seen from above, in perspective: far side y 100, near side y 214.
    const P = (u: number, v: number, h = 0): Pt => {
      const t = (v + 1) / 2;
      const y = 104 + t ** 1.18 * 108;
      const w = 120 + t * 58;
      return [210 + u * w, y - h * (0.72 + 0.5 * t)];
    };
    const quad = (
      u0: number,
      v0: number,
      u1: number,
      v1: number,
      h: number,
      c: string,
      line: number | false = 0.4,
    ) => poly(a, [P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)], c, { line });
    const box = (
      u0: number,
      v0: number,
      u1: number,
      v1: number,
      h0: number,
      h1: number,
      c: string,
    ): string => {
      let o = '';
      if (u0 > 0)
        o += poly(a, [P(u0, v0, h0), P(u0, v1, h0), P(u0, v1, h1), P(u0, v0, h1)], darken(c, 0.3), {
          line: 0.4,
        });
      if (u1 < 0)
        o += poly(
          a,
          [P(u1, v0, h0), P(u1, v1, h0), P(u1, v1, h1), P(u1, v0, h1)],
          lighten(c, 0.12),
          { line: 0.4 },
        );
      o += poly(a, [P(u0, v1, h0), P(u1, v1, h0), P(u1, v1, h1), P(u0, v1, h1)], c, { line: 0.45 });
      return o + quad(u0, v0, u1, v1, h1, lighten(c, 0.24));
    };
    let m = quad(-1, -1, 1, 1, 0, '#94b45c');
    // Rows of cells: roofs, verandas and doors on the far, left and right sides.
    const doors = (from: Pt, to: Pt, n: number, h: number) => {
      let d = '';
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        d += archPath(
          from[0] + (to[0] - from[0]) * t,
          from[1] + (to[1] - from[1]) * t,
          3,
          h,
          'round',
        );
      }
      return `<path d="${d}" fill="#2f1610"/>`;
    };
    m += box(-1, -1, 1, -0.86, 0, 12, br) + doors(P(-0.84, -0.86), P(0.84, -0.86), 30, 6.4);
    m +=
      block(a, 210, 108, 34, 20, 0, lighten(br, 0.06)) +
      slabs(a, 210, 88, 38, 10, 4, br, { top: 0.4 }) +
      `<path d="${archPath(210, 108, 9, 14, 'round')}" fill="#2f1610"/>`;
    m +=
      box(-1, -0.86, -0.87, 0.88, 0, 12, br) +
      doors(P(-0.87, -0.8), P(-0.87, 0.8), 24, 6.6) +
      box(0.87, -0.86, 1, 0.88, 0, 12, br) +
      doors(P(0.87, -0.8), P(0.87, 0.8), 24, 6.6);
    m += quad(-0.86, -0.85, 0.86, 0.88, 0, '#9cba62', false);
    for (const [u, v] of [
      [-0.6, -0.55],
      [0.62, -0.5],
      [-0.62, 0.5],
      [0.58, 0.55],
      [0.66, 0.05],
      [-0.66, -0.05],
    ] as const) {
      const [x, y] = P(u, v);
      m +=
        u > 0
          ? block(a, x, y, 13, 6, 3, br) + cupola(a, x, y - 6, 4.6, 6, '#dcc49a', 'half', {})
          : `<ellipse cx="${f(x)}" cy="${f(y)}" rx="11" ry="3.4" fill="#8fb9bb" stroke="${INK}" stroke-width="0.4"/>`;
    }
    // The cross-shaped terraces.
    const cross = (k: number, arm: number, h0: number, h1: number, c: string) =>
      box(-arm, -k * 1.04, arm, -k * 0.4, h0, h1, c) +
      box(-k, -arm, k, arm, h0, h1, c) +
      box(-arm * 1.5, -arm * 1.4, arm * 1.5, arm * 1.4, h0, h1, c) +
      box(-arm, k * 0.2, arm, k * 1.04, h0, h1, c);
    m += cross(0.58, 0.2, 0, 13, br);
    const plaque = (k: number, arm: number, h: number, n: number) => {
      let d = '';
      for (const [u0, u1, v] of [
        [-arm, arm, k * 1.04],
        [-k, -arm * 1.5, arm],
        [arm * 1.5, k, arm],
      ] as const) {
        const [p, q] = [P(u0, v, h), P(u1, v, h)];
        const m2 = Math.max(3, Math.round((n * Math.abs(u1 - u0)) / k));
        for (let i = 0; i < m2; i++)
          d += `M${f(p[0] + ((q[0] - p[0]) * (i + 0.2)) / m2)} ${f(p[1])}h${f(((q[0] - p[0]) * 0.6) / m2)}v3.4h${f((-(q[0] - p[0]) * 0.6) / m2)}z`;
      }
      return `<path d="${d}" fill="#e9b98c" stroke="${INK}" stroke-width="0.25"/>`;
    };
    m +=
      plaque(0.58, 0.2, 10, 9) +
      cross(0.42, 0.155, 13, 28, lighten(br, 0.06)) +
      plaque(0.42, 0.155, 25, 8) +
      cross(0.27, 0.115, 28, 42, br) +
      plaque(0.27, 0.115, 39, 6);
    m += box(-0.12, -0.13, 0.12, 0.13, 42, 58, lighten(br, 0.1));
    const [tx, ty] = P(0, 0.06, 58);
    m +=
      `<path d="${archPath(P(0, 0.13, 42)[0], P(0, 0.13, 42)[1], 9, 13, 'round')}" fill="#2f1610"/>` +
      slabs(a, tx, ty + 2, 40, 13, 4, br, { top: 0.6, crown: false }) +
      cupola(a, tx, ty - 11, 11, 13, '#e0cba4', 'half', { finial: false }) +
      block(a, tx, ty - 23, 6, 4, 0, '#e0cba4') +
      pot(a, tx, ty - 27, 3.4);
    // The long stair on the near side, and the front range of cells.
    const [sa, sb, sc, sd] = [P(-0.07, 0.8), P(0.07, 0.8), P(0.06, 0.4, 28), P(-0.06, 0.4, 28)];
    m +=
      poly(a, [sa, sb, sc, sd], lighten(br, 0.3)) +
      strokes(
        a,
        Array.from({ length: 13 }, (_, i) => {
          const t = (i + 1) / 14;
          return [
            sa[0] + (sd[0] - sa[0]) * t,
            sa[1] + (sd[1] - sa[1]) * t,
            sb[0] + (sc[0] - sb[0]) * t,
            sb[1] + (sc[1] - sb[1]) * t,
          ] as const;
        }),
        darken(br, 0.4),
        0.5,
        0.7,
      );
    m += box(-1, 0.87, 1, 1, 0, 12, br) + courses(a, 32, 388, 212, 13, 4, br, 0.5);
    const front =
      thicket(a, L, 40, 226, 8, '#4f8240') +
      folk(a, [
        [92, 230, 20, 0, { ...MONK, pose: 'book' }],
        [104, 232, 20, 1, { ...MONK, pose: 'staff' }],
        [300, 231, 20, 2, { cloth: '#d9c9a0', pose: 'tool' }],
        [320, 233, 20, 3, { cloth: '#2a6a5a', pose: 'carry', flip: true }],
      ]) +
      grove(a, [
        [28, 228, 62, 'palm'],
        [394, 230, 66, 'palm'],
        [378, 226, 40, 'palm'],
        [16, 108, 26, 'palm'],
        [396, 106, 28, 'palm'],
      ]);
    return { back: back + wet, main: m, front, box: [32, 52, 388, 212], tear: [150, 52, 290, 170] };
  },
};

/** Swayambhu: the white dome and gilded spire on its wooded hill, snow peaks glowing behind. */
const swayambhu: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const white = '#f3efe4';
    let back = sky(a, ['#4a6aa6', '#a9a8cc', '#f6c4b4', '#fbe0c0'], 168);
    back += peaks(
      a,
      162,
      '#b98fa4',
      [
        [40, 92, 100],
        [122, 70, 84],
        [300, 108, 120],
        [384, 84, 90],
        [214, 60, 90],
      ],
      true,
    );
    back +=
      ridge(a, 164, '#8f8aa8', 14, 6) +
      ridge(a, 174, '#6f8088', 10, 7) +
      mist(a, 170, 26, '#fbe6d6', 0.6);
    // The hill and its woods.
    back += a.p.shape(
      `M${L} 214Q60 200 104 178Q150 158 212 156Q280 158 322 180Q364 202 ${R} 212V${B}H${L}Z`,
      '#5f8049',
      { line: 0.5 },
    );
    back +=
      thicket(a, L, 150, 212, 17, '#4a7340') +
      thicket(a, 272, R, 212, 17, '#4a7340') +
      thicket(a, 90, 160, 188, 13, '#557f45') +
      thicket(a, 262, 332, 190, 13, '#557f45');
    let m = `<ellipse cx="212" cy="178" rx="112" ry="9" fill="#cdb898" stroke="${INK}" stroke-width="0.6"/>`;
    m += drum(a, 212, 176, 92, 5, '#d8cbb0', { k: 0.09 });
    m += cupola(a, 212, 171, 82, 52, white, 'half', { finial: false });
    // Saffron poured over the dome in petal arcs.
    let arcs = '';
    for (let i = 0; i < 8; i++)
      arcs += `M${f(146 + i * 16.6)} ${f(150 - Math.sin(((i + 0.5) / 8) * Math.PI) * 4)}q8.3 -13 16.6 0`;
    m +=
      a.p.line(arcs, '#dda23a', 1.5, 0.85) +
      a.p.line('M132 163Q212 178 292 163', '#cfc4ac', 0.6, 0.8);
    // Gilded niches round the foot.
    for (const [x, s] of [
      [150, 0.7],
      [212, 1],
      [274, 0.7],
    ] as const) {
      const y = 178 - Math.abs(x - 212) * 0.05;
      m +=
        block(a, x, y, 22 * s, 20 * s, 0, '#c9963a') +
        `<path d="${archPath(x, y, 11 * s, 15 * s, 'ogee')}" fill="#3a1f12"/>` +
        slabs(a, x, y - 20 * s, 28 * s, 12 * s, 3, GOLD, { top: 0.3 });
    }
    // The square with its watching eyes, a gilded shield on each face.
    m += block(a, 212, 121, 48, 25, 7, '#e2b244');
    m += a.p.shape('M188 96h48l-5 -9q-19 -10 -38 0z', '#eec25a', { line: 0.5 });
    const eye = (x: number, s: number) =>
      a.p.shape(
        `M${x - 8 * s} 110q${7 * s} -8 ${16 * s} -1.4q${-8 * s} 6.6 ${-16 * s} 1.4z`,
        '#fbf6ea',
        { line: 0.6 },
      ) +
      `<circle cx="${x + 0.4 * s}" cy="109" r="2.9" fill="#2f5f9a"/><circle cx="${x + 0.4 * s}" cy="109" r="1.4" fill="#141018"/>` +
      a.p.line(`M${x - 9 * s} 104.4q${8 * s} -7 ${18 * s} -0.6`, '#26304f', 1.4);
    m +=
      eye(201, 1) +
      eye(223, -1) +
      a.p.line('M212 111q-3 2.4 0 3.6q3 1.6 0.4 3.2q-2.4 0.8 -2 -1', '#a8352b', 1);
    // Thirteen gilded rings, the parasol and the finial.
    let y = 87;
    for (let i = 0; i < 13; i++) {
      const r = 15.5 - i * 0.92;
      m += drum(a, 212, y, r, 2.9, i % 2 ? '#d9a637' : '#efc85e', { k: 0.18, line: 0.35 });
      y -= 3.7;
    }
    m +=
      a.p.line('M197 41V32M227 41V32', '#a8762a', 0.8) +
      a.p.shape('M196 36q16 -12 32 0q-16 5 -32 0z', '#f0cb62', { line: 0.5 }) +
      pot(a, 212, 30, 4.6);
    // Prayer flags.
    let flags = '';
    const tint = ['#2f5f9a', '#f4efe2', '#b5342b', '#3f7d4a', '#e2b23a'];
    for (const [ex, ey] of [
      [70, 172],
      [352, 176],
    ] as const) {
      flags += a.p.line(
        `M212 40Q${(212 + ex) / 2} ${(40 + ey) / 2 + 22} ${ex} ${ey}`,
        '#5a4a3a',
        0.5,
      );
      for (let i = 1; i < 15; i++) {
        const t = i / 15;
        const x = (1 - t) ** 2 * 212 + 2 * t * (1 - t) * ((212 + ex) / 2) + t * t * ex;
        const yy = (1 - t) ** 2 * 40 + 2 * t * (1 - t) * ((40 + ey) / 2 + 22) + t * t * ey;
        flags += poly(
          a,
          [
            [x - 2.6, yy],
            [x + 2.6, yy],
            [x + 2.2, yy + 6],
            [x - 2.8, yy + 6],
          ],
          tint[i % 5]!,
          { line: 0.3 },
        );
      }
    }
    // Small votive shrines and the long eastern stair.
    let front = '';
    for (const [x, yy, s] of [
      [112, 186, 1],
      [128, 190, 0.8],
      [306, 186, 1],
      [292, 191, 0.8],
    ] as const)
      front +=
        block(a, x, yy, 13 * s, 6 * s, 0, '#cdb898') +
        cupola(a, x, yy - 6 * s, 6 * s, 7 * s, white, 'half', { finial: false }) +
        block(a, x, yy - 13 * s, 5 * s, 3 * s, 0, GOLD) +
        a.p.shape(`M${x - 2.4 * s} ${yy - 16 * s}h${4.8 * s}l${-2.4 * s} ${-8 * s}z`, GOLD, {
          line: 0.4,
        });
    front += steps(a, 212, B, 74, 53, 24, '#c9b594', 0.4);
    for (const s of [-1, 1])
      front += poly(
        a,
        [
          [212 + s * 15, 186],
          [212 + s * 19, 186],
          [212 + s * 45, B],
          [212 + s * 37, B],
        ],
        '#b39d7a',
        { line: 0.5 },
      );
    front +=
      folk(a, [
        [205, 208, 18, 0, { cloth: '#8a2f35', trim: '#d98a2e', head: 'hair', pose: 'offer' }],
        [222, 222, 22, 1, { cloth: '#8a2f35', trim: '#d98a2e', head: 'hair', pose: 'staff' }],
        [198, 232, 25, 2, { ...WHITE_ROBE, pose: 'carry' }],
        [162, 190, 18, 3, { cloth: '#b5432f', head: 'veil', pose: 'lantern' }],
        [258, 190, 18, 4, { cloth: '#2f4f6a', pose: 'offer', flip: true }],
      ]) +
      grove(a, [
        [36, 230, 70, 'round', '#3f6a3a'],
        [390, 232, 82, 'round', '#3f6a3a'],
        [66, 226, 44, 'round', '#4d7a42'],
      ]);
    return {
      back,
      main: m,
      front: flags + front,
      box: [104, 20, 320, 184],
      tear: [184, 20, 296, 150],
    };
  },
};

/** Chittor: the nine-storeyed tower of victory, sunlit against a departing storm. */
const vijayaStambha: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const st = '#dcb878';
    const back =
      sky(a, ['#2f3f5c', '#56697f', '#9fa9a0', '#e9d9a4'], 180) +
      clouds(a, 40, 5, '#25324a', 0.6, 40) +
      clouds(a, 80, 4, '#3f5068', 0.5, 30) +
      ridge(a, 176, '#7f8a6a', 12, 5) +
      ridge(a, 182, '#6f7f4e', 7, 6) +
      ground(a, 186, '#a09a52');
    // The fort wall, the palace and a spired temple behind.
    const w2 = '#a88a64';
    let far = block(a, 210, 192, 398, 12, 0, w2) + merlons(a, L, R, 180.5, 5, w2, 'point');
    for (const x of [40, 386])
      far +=
        drum(a, x, 196, 12, 24, w2, { k: 0.2 }) + merlons(a, x - 12, x + 12, 172, 4, w2, 'point');
    far +=
      block(a, 318, 188, 70, 26, 0, darken(st, 0.24)) +
      arcade(a, 318, 184, 66, 13, 6, { kind: 'ogee', fill: '#4a3420' }) +
      cupola(a, 292, 162, 8, 9, darken(st, 0.16)) +
      cupola(a, 344, 162, 8, 9, darken(st, 0.16));
    far +=
      piers(a, 76, 106, 192, 24, 4, darken(st, 0.24)) +
      spire(a, 91, 168, 15, 56, darken(st, 0.2), { flag: '#e8a13a' }) +
      slabs(a, 118, 184, 28, 20, 6, darken(st, 0.22)) +
      block(a, 118, 193, 24, 10, 0, darken(st, 0.26));
    // Nine storeys: waisted in the middle, spreading again near the top.
    const cx = 204;
    let m = shadow(a, cx, 210, 60, 110, 0.3);
    m +=
      block(a, cx, 211, 104, 8, 0, darken(st, 0.1)) +
      block(a, cx, 203, 92, 7, 0, st) +
      courses(a, 152, 256, 211, 15, 3, st, 0.4) +
      steps(a, cx, 213, 28, 17, 6, lighten(st, 0.2), 0.8);
    m += pillars(a, 154, 160, 196, 1, 2, 1, st);
    const plan: readonly (readonly [w: number, h: number])[] = [
      [29, 24],
      [26, 21],
      [24, 20],
      [22.6, 19],
      [21.8, 18],
      [21.6, 17],
      [22.4, 16],
      [25.4, 15],
      [23, 14],
    ];
    let y = 196;
    plan.forEach(([w, h], i) => {
      const s = lighten(st, i % 2 ? 0.05 : 0);
      m +=
        sided(
          a,
          cx,
          y,
          [
            [w + 1.6, 0],
            [w + 1.6, h * 0.1],
            [w, h * 0.16],
            [w, h * 0.84],
          ],
          s,
          0.3,
        ) + courses(a, cx - w, cx + w, y - h * 0.16, h * 0.68, 4, s, 0.35);
      // Carved piers at the corners, a pillared balcony window in the middle.
      let panel = '';
      for (const u of [-0.84, -0.6, 0.6, 0.84])
        panel += archPath(cx + u * w, y - h * 0.24, w * 0.15, h * 0.5, 'round');
      m += `<path d="${panel}" fill="${darken(s, 0.5)}" opacity="0.8"/>`;
      if (i < 7) {
        const bw = w * 0.42;
        m +=
          `<rect x="${f(cx - bw)}" y="${f(y - h * 0.78)}" width="${f(bw * 2)}" height="${f(h * 0.56)}" fill="#33210f"/>` +
          pillars(a, cx - bw, cx + bw, y - h * 0.24, h * 0.52, 4, 2.2, lighten(st, 0.3));
        m +=
          block(a, cx, y - h * 0.18, bw * 2.3, h * 0.12, 0, lighten(st, 0.24)) +
          poly(
            a,
            [
              [cx - bw, y - h * 0.86],
              [cx + bw, y - h * 0.86],
              [cx + bw * 1.36, y - h * 0.72],
              [cx - bw * 1.36, y - h * 0.72],
            ],
            darken(st, 0.1),
            { line: 0.4 },
          );
      } else
        m +=
          `<rect x="${f(cx - w * 0.92)}" y="${f(y - h * 0.8)}" width="${f(w * 1.84)}" height="${f(h * 0.6)}" fill="#33210f"/>` +
          pillars(a, cx - w * 0.9, cx + w * 0.9, y - h * 0.2, h * 0.6, 7, 2.6, lighten(st, 0.24));
      // The eave over each storey.
      const k = i === 6 || i === 7 ? 6.4 : 3.6;
      m += poly(
        a,
        [
          [cx - w, y - h],
          [cx + w, y - h],
          [cx + w + k, y - h * 0.84],
          [cx - w - k, y - h * 0.84],
        ],
        lighten(st, 0.12),
        { line: 0.45 },
      );
      y -= h;
    });
    m +=
      block(a, cx, y + 1, 42, 3, 0, st) +
      cupola(a, cx, y - 1, 15, 14, lighten(st, 0.12), 'ribbed', { finial: false }) +
      pot(a, cx, y - 15, 3) +
      pennant(a, cx + 0.5, y - 14, 0.1, st);
    const front =
      horse(a.p, 300, 226, 25, '#e8e0d0', { cloth: '#c2333f' }) +
      folk(a, [
        [
          142,
          226,
          25,
          0,
          { head: 'turban', cloth: '#c2333f', trim: '#e2b84a', pose: 'banner', flag: '#e8a13a' },
        ],
        [158, 229, 26, 1, { head: 'turban', cloth: '#e8a13a', trim: '#c2333f', pose: 'raise' }],
        [
          246,
          226,
          25,
          2,
          { head: 'turban', cloth: '#f1ead8', trim: '#c2333f', pose: 'raise', flip: true },
        ],
        [
          262,
          229,
          26,
          3,
          { head: 'turban', cloth: '#2a6a5a', trim: '#e2b84a', pose: 'spear', flip: true },
        ],
        [
          324,
          229,
          26,
          4,
          { head: 'turban', cloth: '#e8a13a', trim: '#7a2a2a', pose: 'staff', flip: true },
        ],
        [112, 230, 26, 5, { cloth: '#b5432f', head: 'veil', pose: 'offer' }],
      ]) +
      grove(a, [
        [30, 224, 58, 'round', '#6f8a3e'],
        [394, 226, 66, 'round', '#6f8a3e'],
      ]);
    return {
      back: back + far,
      main: m,
      front,
      box: [150, 16, 258, 211],
      tear: [172, 16, 236, 150],
    };
  },
};

/** Dilwara: inside the marble hall of Mount Abu, under the great ringed ceiling. */
const vimalaVasahi: MonumentArt = {
  setting: 'south_asia',
  draw: (a) => {
    const mb = '#ece7dc';
    const shade = '#b9b2ac';
    // The court beyond: rows of small cells, soft daylight.
    let back = `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="#8f8a92"/>`;
    back +=
      `<rect x="${L}" y="96" width="${R - L}" height="96" fill="#cfd6d8"/>` +
      glow(a, 210, 150, 130, '#fff6dc', 0.9);
    back +=
      block(a, 210, 192, 398, 66, 0, '#d8d3ca') +
      arcade(a, 210, 191, 392, 40, 15, {
        kind: 'round',
        fill: '#8b8590',
        rim: '#f6f2e8',
        gap: 0.42,
      });
    back += strokes(
      a,
      [
        [L, 132, R, 132],
        [L, 128, R, 128],
      ],
      '#a39c98',
      0.9,
      0.9,
    );
    back += poly(
      a,
      [
        [L, 192],
        [R, 192],
        [R, B],
        [L, B],
      ],
      '#d3ccc0',
      { line: false },
    );
    const floor: [number, number, number, number][] = [];
    for (let i = 0; i < 7; i++) floor.push([L, 194 + i ** 1.5 * 3.2, R, 194 + i ** 1.5 * 3.2]);
    for (let i = -9; i <= 9; i++) floor.push([210 + i * 20, 192, 210 + i * 46, B]);
    back += strokes(a, floor, '#a69e94', 0.6, 0.6);
    // The ceiling: rings of carving closing on a hanging lotus.
    const [cx, cy] = [210, 58];
    let m = `<path d="M${L - 4} 108V${T - 4}H${R + 4}V108Z" fill="#b3aaa6"/>`;
    m += strokes(
      a,
      [
        [L, 24, R, 24],
        [L, 96, R, 96],
        [62, T, 34, 106],
        [358, T, 386, 106],
      ],
      '#8d8482',
      1.4,
      0.8,
    );
    const ring = (rx: number, ry: number, dy: number, c: string, n: number, petal: number) => {
      let d = '';
      for (let i = 0; i < n; i++) {
        const t = (i / n) * Math.PI * 2;
        const t2 = ((i + 0.5) / n) * Math.PI * 2;
        const t3 = ((i + 1) / n) * Math.PI * 2;
        d += `M${f(cx + Math.cos(t) * rx)} ${f(cy + dy + Math.sin(t) * ry)}Q${f(cx + Math.cos(t2) * rx * (1 - petal * 1.7))} ${f(cy + dy + Math.sin(t2) * ry * (1 - petal * 1.7))} ${f(cx + Math.cos(t3) * rx)} ${f(cy + dy + Math.sin(t3) * ry)}`;
      }
      return (
        `<ellipse cx="${cx}" cy="${cy + dy}" rx="${rx}" ry="${ry}" fill="${c}" stroke="${INK}" stroke-width="0.5"/>` +
        a.p.line(d, darken(c, 0.42), 0.65, 0.8)
      );
    };
    // Lesser ceilings of the side bays.
    for (const x of [16, 404])
      for (const [rx, c] of [
        [34, '#d5cec6'],
        [24, '#eae4d8'],
        [13, '#cbc3bc'],
      ] as const)
        m += `<ellipse cx="${x}" cy="60" rx="${rx}" ry="${f(rx * 0.8)}" fill="${c}" stroke="${INK}" stroke-width="0.4"/>`;
    const tone = ['#cfc8c4', '#e6e0d6', '#bdb5b4', '#f0ebe0', '#c8c0bc', '#f4f0e6', '#d2cac4'];
    for (let i = 0; i < 7; i++)
      m += ring(138 - i * 18, 40 - i * 5.1, -i * 1.6, tone[i]!, 32 - i * 3, 0.1 + i * 0.02);
    // Sixteen brackets under the ring, kept to slender leaf shapes.
    for (let i = 0; i < 16; i++) {
      const t = ((i + 0.5) / 16) * Math.PI * 2;
      const [x, y] = [cx + Math.cos(t) * 104, cy - 3 + Math.sin(t) * 29.5];
      m += a.p.shape(
        `M${f(x - 2.6)} ${f(y + 5)}Q${f(x - 4)} ${f(y - 3)} ${f(x)} ${f(y - 7)}Q${f(x + 4)} ${f(y - 3)} ${f(x + 2.6)} ${f(y + 5)}Z`,
        '#faf6ec',
        { line: 0.4 },
      );
    }
    for (const [w, y0, y1, c] of [
      [17, 46, 62, '#fbf8ef'],
      [11.5, 56, 72, '#ece6da'],
      [6.5, 66, 84, '#fbf8ef'],
    ] as const) {
      let petal = `M${cx - w} ${y0}`;
      for (let i = 0; i < 5; i++)
        petal += `Q${f(cx - w + (w * 2 * (i + 0.1)) / 5)} ${f(y1 - Math.abs(i - 2) * 3)} ${f(cx - w + (w * 2 * (i + 0.5)) / 5)} ${f(y1 - Math.abs(i - 2) * 2.4)}Q${f(cx - w + (w * 2 * (i + 0.9)) / 5)} ${f(y1 - Math.abs(i - 2) * 3)} ${f(cx - w + (w * 2 * (i + 1)) / 5)} ${f(y0 + 3)}`;
      m += a.p.shape(`${petal}V${y0}Q${cx} ${y0 - 7} ${cx - w} ${y0}Z`, c, { line: 0.55 });
    }
    // The beam and its carved arches, then the crowd of pillars.
    m += block(a, 210, 113, 410, 13, 0, mb);
    let vine = '';
    for (let i = 0; i < 41; i++) vine += `M${12 + i * 9.8} 106q2.4 -5 4.9 0t4.9 0`;
    m += a.p.line(vine, shade, 1);
    const col = (x: number, y: number, h: number, w: number, c: string) => {
      const q = (u: number, t: number) => `${f(x + u * w)} ${f(y - t * h)}`;
      const half = [
        [0.95, 0],
        [0.95, 0.05],
        [0.72, 0.07],
        [0.78, 0.13],
        [0.5, 0.16],
        [0.52, 0.3],
        [0.66, 0.33],
        [0.46, 0.36],
        [0.46, 0.5],
        [0.62, 0.53],
        [0.42, 0.56],
        [0.42, 0.7],
        [0.74, 0.74],
        [0.5, 0.78],
        [0.46, 0.84],
        [1, 0.9],
        [1.3, 0.94],
        [1.3, 1],
      ] as const;
      let o = a.p.shape(
        `M${half.map(([u, t]) => q(-u, t)).join('L')}L${[...half]
          .reverse()
          .map(([u, t]) => q(u, t))
          .join('L')}Z`,
        c,
        { line: 0.55 },
      );
      let fig = '';
      for (const t of [0.17, 0.37, 0.57])
        for (const u of [-0.22, 0.22])
          fig += archPath(x + u * w, y - t * h, w * 0.3, h * 0.11, 'round');
      o += `<path d="${fig}" fill="${darken(c, 0.34)}"/>`;
      return (
        o +
        strokes(
          a,
          [0.05, 0.13, 0.31, 0.34, 0.51, 0.54, 0.72, 0.76, 0.9].map(
            (t) => [x - w * 0.6, y - h * t, x + w * 0.6, y - h * t] as const,
          ),
          darken(c, 0.4),
          0.45,
          0.7,
        )
      );
    };
    // Curling marble arches spring from pillar to pillar.
    const wave = (x0: number, x1: number, y: number) => {
      const d = (x1 - x0) / 6;
      let p = `M${f(x0)} ${f(y)}`;
      for (let i = 0; i < 6; i++)
        p += `q${f(d / 2)} ${f(i < 3 ? -11 : -3)} ${f(d)} ${f([-7, -5, -2, 2, 5, 7][i]!)}`;
      return a.p.line(p, INK, 4) + a.p.line(p, '#f7f3e8', 3);
    };
    for (const x of [96, 146, 274, 324]) m += col(x, 194, 82, 8, darken(mb, 0.1));
    m +=
      `<rect x="186" y="126" width="48" height="66" fill="#6a5a50"/>` +
      glow(a, 210, 170, 30, '#ffc870', 0.9) +
      strokes(
        a,
        [
          [186, 192, 186, 126],
          [234, 192, 234, 126],
          [186, 126, 234, 126],
        ],
        '#faf6ec',
        3,
        1,
      );
    m += wave(62, 150, 146) + wave(158, 262, 142) + wave(270, 358, 146);
    for (const x of [54, 154, 266, 366]) m += col(x, 216, 103, 13, mb);
    m += steps(a, 210, 202, 72, 9, 3, '#f4f0e6', 0.8);
    const life =
      a.p.line('M210 84v22', '#a8762a', 0.7) +
      glow(a, 210, 112, 20, '#ffc060', 0.9) +
      a.p.shape('M205 108h10l-2 5h-6z', GOLD, { line: 0.4 });
    const front = folk(a, [
      [184, 216, 25, 0, { ...WHITE_ROBE, head: 'hair', pose: 'offer' }],
      [232, 218, 25, 1, { ...WHITE_ROBE, head: 'veil', pose: 'offer', flip: true }],
      [108, 226, 27, 2, { cloth: '#d99a3a', trim: '#a8352b', head: 'turban', pose: 'raise' }],
      [122, 229, 27, 3, { cloth: '#8a3f5c', head: 'veil', pose: 'offer' }],
      [314, 228, 27, 4, { ...WHITE_ROBE, pose: 'book', flip: true }],
    ]);
    return { back, main: m, front, life, box: [44, 20, 376, 216], tear: [220, 20, 376, 130] };
  },
};

export const SOUTH_ASIA_ART: Readonly<Record<string, MonumentArt>> = {
  brahma_jinalaya: brahmaJinalaya,
  brihadisvara,
  gal_vihara: galVihara,
  gommateshwara,
  gwalior_fort: gwalior,
  hoysaleswara,
  jetavana,
  kailasa,
  kandariya,
  konark,
  lingaraja,
  martand,
  meenakshi,
  nalanda_mahavihara: nalanda,
  qutb_minar: qutbMinar,
  rani_ki_vav: raniKiVav,
  rukn_e_alam: ruknEAlam,
  sanchi_stupa: sanchi,
  somapura_mahavihara: somapura,
  swayambhu,
  vijaya_stambha: vijayaStambha,
  vimala_vasahi: vimalaVasahi,
};
