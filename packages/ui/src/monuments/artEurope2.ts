/** Monument pictures (Phase 19, W11): Europe, second half (Milan to the White Tower). */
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
  gableFront,
  gableRoof,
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
  type ArchKind,
  type Art,
  type Pt,
} from './kit.ts';

// ---------------------------------------------------------------------------
// Buildings seen from a corner

type V3 = readonly [number, number, number];
interface Holes {
  y: number;
  h: number;
  w: number;
  kind?: ArchKind;
  fill?: string;
  rim?: string;
}

/**
 * A view of a building measured in metres: x along its front, y up, z towards the viewer. It is
 * turned by `yaw` (above 0 its left side shows, below 0 its right side) and seen `k` from above;
 * (cx, cy) is where its middle stands on the picture.
 */
function view(a: Art, cx: number, cy: number, s: number, yaw: number, k: number) {
  const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
  const left = n > 0;
  const P = (x: number, y: number, z: number): Pt => [
    cx + s * (x * c + z * n),
    cy - s * y + s * k * (z * c - x * n),
  ];
  const quad = (pts: readonly V3[], col: string, line: number | false = 0.45): string =>
    poly(
      a,
      pts.map((p) => P(...p)),
      col,
      { line },
    );
  const sideOf = (col: string) => (left ? lighten(col, 0.12) : darken(col, 0.24));
  /** A flat drawing laid on an upright face through a point, running along (ex, ez). */
  const on = (x: number, y: number, z: number, ex: number, ez: number, body: string): string => {
    const [X, Y] = P(x, y, z);
    return `<g transform="matrix(${f4(ex * c + ez * n)} ${f4(k * (ez * c - ex * n))} 0 1 ${f(X)} ${f(Y)})">${body}</g>`;
  };
  const fz = (x: number, y: number, z: number, body: string) => on(x, y, z, 1, 0, body);
  const fx = (x: number, y: number, z: number, body: string) => on(x, y, z, 0, left ? 1 : -1, body);
  const box = (
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    z0: number,
    z1: number,
    col: string,
    top = lighten(col, 0.16),
  ): string => {
    const xs = left ? x0 : x1;
    return (
      quad(
        [
          [x0, y1, z0],
          [x1, y1, z0],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        top,
      ) +
      quad(
        [
          [xs, y0, z0],
          [xs, y0, z1],
          [xs, y1, z1],
          [xs, y1, z0],
        ],
        sideOf(col),
      ) +
      quad(
        [
          [x0, y0, z1],
          [x1, y0, z1],
          [x1, y1, z1],
          [x0, y1, z1],
        ],
        col,
      )
    );
  };
  /** Ridge roofs along the front (x) or away from the viewer (z); `wall` colours the gable. */
  const roofX = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    h: number,
    col: string,
    wall = col,
  ): string => {
    const m = (z0 + z1) / 2;
    const xs = left ? x0 : x1;
    const rows = Array.from({ length: Math.round((x1 - x0) / 3.4) }, (_, i) => {
      const x = x0 + (i + 0.5) * 3.4;
      return [...P(x, y, z1), ...P(x, y + h, m)] as const;
    });
    return (
      quad(
        [
          [x0, y, z0],
          [x1, y, z0],
          [x1, y + h, m],
          [x0, y + h, m],
        ],
        lighten(col, 0.1),
      ) +
      quad(
        [
          [xs, y, z0],
          [xs, y, z1],
          [xs, y + h, m],
        ],
        sideOf(wall),
      ) +
      quad(
        [
          [x0, y, z1],
          [x1, y, z1],
          [x1, y + h, m],
          [x0, y + h, m],
        ],
        col,
      ) +
      strokes(a, rows, darken(col, 0.4), 0.4, 0.4)
    );
  };
  const roofZ = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    y: number,
    h: number,
    col: string,
    wall = col,
  ): string => {
    const m = (x0 + x1) / 2;
    const [xs, xf] = left ? [x0, x1] : [x1, x0];
    const rows = Array.from({ length: Math.round((z1 - z0) / 3.4) }, (_, i) => {
      const z = z0 + (i + 0.5) * 3.4;
      return [...P(xs, y, z), ...P(m, y + h, z)] as const;
    });
    return (
      quad(
        [
          [xf, y, z0],
          [xf, y, z1],
          [m, y + h, z1],
          [m, y + h, z0],
        ],
        col,
      ) +
      quad(
        [
          [xs, y, z0],
          [xs, y, z1],
          [m, y + h, z1],
          [m, y + h, z0],
        ],
        left ? lighten(col, 0.1) : darken(col, 0.12),
      ) +
      strokes(a, rows, darken(col, 0.4), 0.4, 0.4) +
      quad(
        [
          [x0, y, z1],
          [x1, y, z1],
          [m, y + h, z1],
        ],
        wall,
      )
    );
  };
  /** An n-sided tower, or a spire where `r1` is 0. */
  const prism = (
    x: number,
    z: number,
    r: number,
    y0: number,
    y1: number,
    m: number,
    col: string,
    o: { r1?: number; win?: Holes | Holes[]; line?: number; cap?: boolean } = {},
  ): string => {
    const r1 = o.r1 ?? r;
    const at = (i: number, q: number, y: number): V3 => {
      const t = ((i + 0.5) / m) * Math.PI * 2;
      return [x + Math.sin(t) * q, y, z + Math.cos(t) * q];
    };
    const faces = Array.from({ length: m }, (_, i) => {
      const t = (i / m) * Math.PI * 2;
      const [nx, nz] = [Math.sin(t), Math.cos(t)];
      return { i, near: nz * c - nx * n, lit: nx * c + nz * n };
    }).sort((p, q) => p.near - q.near);
    let out = '';
    for (const { i, near, lit } of faces) {
      if (near < -0.05 && r1 > 0) continue;
      const tone = lit < 0 ? lighten(col, -lit * 0.2) : darken(col, lit * 0.34);
      const pts = [at(i - 1, r, y0), at(i, r, y0), at(i, r1, y1), at(i - 1, r1, y1)];
      out += quad(r1 > 0 ? pts : pts.slice(0, 3), tone, o.line ?? 0.4);
      if (near < 0.12) continue;
      const [p, q] = [pts[0]!, pts[1]!];
      const len = Math.hypot(q[0] - p[0], q[2] - p[2]);
      for (const w of o.win ? [o.win].flat() : []) {
        const u = (w.y - y0) / (y1 - y0);
        const b = r + (r1 - r) * u;
        const [p2, q2] = [at(i - 1, b, w.y), at(i, b, w.y)];
        const d = archPath(0, 0, w.w * s, w.h * s, w.kind);
        out += on(
          (p2[0] + q2[0]) / 2,
          w.y,
          (p2[2] + q2[2]) / 2,
          (q[0] - p[0]) / len,
          (q[2] - p[2]) / len,
          `<path d="${d}" fill="${w.fill ?? '#3a2c28'}"/>` + (w.rim ? a.p.line(d, w.rim, 0.6) : ''),
        );
      }
    }
    if (r1 > 0 && o.cap !== false)
      out += quad(
        Array.from({ length: m }, (_, i) => at(i, r1, y1)),
        lighten(col, 0.2),
        o.line ?? 0.4,
      );
    return out;
  };
  const pin = (x: number, y: number, z: number, h: number, col: string, w = 1): string =>
    pinnacle(a, ...P(x, y, z), h, col, w);
  return { s, k, P, quad, on, fz, fx, box, roofX, roofZ, prism, pin };
}
const f4 = (x: number) => x.toFixed(4);

/** A slender pinnacle h high on a point of the picture. */
function pinnacle(a: Art, x: number, y: number, h: number, col: string, w = 1): string {
  const t = h * 0.12 * w;
  return (
    a.p.shape(
      `M${f(x - t)} ${f(y)}V${f(y - h * 0.42)}L${f(x)} ${f(y - h)}L${f(x + t)} ${f(y - h * 0.42)}V${f(y)}Z`,
      col,
      { line: 0.35 },
    ) +
    `<path d="M${f(x + t * 0.2)} ${f(y)}V${f(y - h * 0.42)}L${f(x)} ${f(y - h)}L${f(x + t)} ${f(y - h * 0.42)}V${f(y)}Z" fill="#241712" opacity="0.28"/>`
  );
}

/** A tall pointed window with tracery of `n` lights. */
function lancet(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  rim: string,
  n = 2,
): string {
  const d = archPath(x, y, w, h, 'point');
  let bars = '';
  for (let i = 1; i < n; i++)
    bars += `M${f(x - w / 2 + (w * i) / n)} ${f(y)}V${f(y - h + w * 0.62)}`;
  if (w > 5 && n > 1)
    bars += `M${f(x - w * 0.2)} ${f(y - h + w * 0.56)}a${f(w * 0.2)} ${f(w * 0.2)} 0 1 0 ${f(w * 0.4)} 0a${f(w * 0.2)} ${f(w * 0.2)} 0 1 0 ${f(-w * 0.4)} 0`;
  return (
    `<path d="${d}" fill="${fill}"/>` +
    a.p.line(bars, rim, Math.min(1, w * 0.11)) +
    a.p.line(d, rim, 0.7)
  );
}

/** A rose window. */
function rose(a: Art, x: number, y: number, r: number, n: number, fill: string, rim: string) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    d += `M${f(x + c * r * 0.26)} ${f(y + s * r * 0.26)}L${f(x + c * r * 0.94)} ${f(y + s * r * 0.94)}`;
  }
  const ring = (q: number, w: number) =>
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * q)}" fill="none" stroke="${rim}" stroke-width="${f(w)}"/>`;
  return (
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 1.12)}" fill="${rim}" stroke="${INK}" stroke-width="0.5"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}"/>` +
    a.p.line(d, rim, Math.max(0.5, r * 0.06)) +
    ring(0.24, r * 0.09) +
    ring(0.62, r * 0.07)
  );
}

/** A stepped doorway: arches one within the other, the door in the innermost. */
function portal(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  kind: ArchKind = 'point',
  n = 4,
): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const k = 1 - (i / n) * 0.5;
    out += a.p.shape(
      archPath(x, y, w * k, h * (1 - (i / n) * 0.3), kind),
      i === n - 1 ? '#4a2f20' : i % 2 ? darken(col, 0.3) : lighten(col, 0.1),
      { line: 0.4 },
    );
  }
  return out + strokes(a, [[x, y, x, y - h * 0.58]], INK, 0.5, 0.9);
}

/** Plain rectangle on a face, foot at y. */
const plate = (a: Art, x: number, y: number, w: number, h: number, col: string, line = 0.35) =>
  block(a, x, y, w, h, 0, col, { line });

/** A house with a tall gable to the street; `beams` shows its timber frame. */
function house(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  peak: number,
  wall: string,
  roof: string,
  beams?: string,
): string {
  let out =
    gableRoof(a, x, y - h, w * 1.12, peak * 1.06, w * 0.5, roof) +
    gableFront(a, x, y, w, h, peak, wall);
  if (beams) {
    const seg: (readonly [number, number, number, number])[] = [
      [x - w / 2, y - h, x + w / 2, y - h],
      [x - w / 2, y - h * 0.5, x + w / 2, y - h * 0.5],
      [x - w * 0.25, y - h - peak * 0.5, x + w * 0.25, y - h - peak * 0.5],
      [x, y - h, x, y - h - peak],
    ];
    for (let i = 0; i <= 4; i++)
      seg.push([x - w / 2 + (w * i) / 4, y, x - w / 2 + (w * i) / 4, y - h]);
    seg.push(
      [x - w / 2, y - h * 0.5, x - w / 4, y - h],
      [x + w / 2, y - h * 0.5, x + w / 4, y - h],
    );
    out += strokes(a, seg, beams, Math.max(0.7, w * 0.035), 0.95);
  }
  out += a.p.line(
    `M${f(x - w * 0.57)} ${f(y - h + 1)}L${f(x)} ${f(y - h - peak * 1.06)}L${f(x + w * 0.57)} ${f(y - h + 1)}`,
    darken(roof, 0.35),
    1.4,
  );
  for (const dx of [-0.24, 0.24])
    out += `<rect x="${f(x + dx * w - w * 0.07)}" y="${f(y - h * 0.86)}" width="${f(w * 0.14)}" height="${f(h * 0.26)}" fill="#3a2a22"/>`;
  return out;
}

// ---------------------------------------------------------------------------

/** Milan: the marble choir and apse of the unfinished cathedral, barges bringing stone, winter haze. */
const milanCathedral: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [mar, glass, rim] = ['#ecdcd2', '#5a5668', '#fbf1ea'];
    let back =
      sky(a, ['#93a9c4', '#d8c8cc', '#f6dcc4'], 180) + glow(a, 70, 128, 90, '#ffe9cf', 0.8);
    back += peaks(
      a,
      172,
      '#c9b9c6',
      [
        [40, 44, 70],
        [122, 58, 78],
        [330, 62, 80],
        [396, 46, 60],
        [250, 40, 70],
      ],
      true,
    );
    back += mist(a, 168, 40, '#f7e6d8', 0.9) + ground(a, 186, '#a9a487', 'stone');
    for (const [x, w, h] of [
      [24, 26, 18],
      [50, 24, 22],
      [78, 26, 16],
      [350, 26, 20],
      [376, 24, 16],
      [400, 26, 22],
    ] as const)
      back += house(a, x, 200, w, h, 11, '#d9b896', '#b0705a');
    const v = view(a, 200, 208, 2.32, -0.3, 0.13);
    const pins = (xs: readonly number[], y: number, z: number, h: number) =>
      xs.map((x) => v.pin(x, y, z, h, rim, 0.9)).join('');
    const span = (x0: number, x1: number, n: number) =>
      Array.from({ length: n }, (_, i) => x0 + ((x1 - x0) * i) / (n - 1));
    let m = shadow(a, 230, 204, 150, 60, 0.18);
    // The nave behind, its roofs stepping up; then the crossing with its low lantern.
    m += v.box(-33, 33, 0, 26, -140, -70, mar) + v.box(-20, 20, 26, 35, -140, -70, mar);
    m += v.box(-9, 9, 35, 44, -140, -70, mar) + pins(span(-33, 33, 7), 26, -100, 12);
    for (const z of [-132, -118, -104, -90])
      m += v.fx(33, 4, z, lancet(a, 0, 0, 14, 40, glass, rim, 2)) + v.pin(33, 26, z + 7, 24, rim);
    m += v.box(-46, 46, 0, 36, -74, -46, mar);
    for (const z of [-67, -53]) m += v.fx(46, 4, z, lancet(a, 0, 0, 16, 62, glass, rim, 3));
    m += v.pin(46, 37, -60, 26, rim) + v.pin(46, 37, -73, 26, rim);
    for (const x of [-38, -29, 29, 38]) m += v.fz(x, 4, -46, lancet(a, 0, 0, 9, 50, glass, rim, 3));
    m += v.box(-46, 46, 36, 37.6, -74, -46, rim) + pins(span(-46, 46, 10), 37, -46, 15);
    m += v.prism(0, -60, 11, 38, 54, 8, mar, {
      win: { y: 42, h: 9, w: 3, kind: 'point', fill: glass, rim },
    });
    m += v.prism(0, -60, 11.6, 54, 61, 8, '#d9c6bd', { r1: 0 });
    for (const x of [-10, 10]) m += v.pin(x, 52, -56, 18, rim, 0.8);
    // The choir with its flying buttresses.
    m += v.box(-28, 28, 0, 26, -46, -12, mar) + v.box(-11, 11, 26, 43, -46, -14, mar);
    for (const z of [-40, -28, -16])
      for (const s of [-1, 1]) {
        m += a.p.line(
          `M${v
            .P(s * 11, 39, z)
            .map(f)
            .join(' ')}Q${v
            .P(s * 18, 37, z)
            .map(f)
            .join(' ')} ${v
            .P(s * 26, 28, z)
            .map(f)
            .join(' ')}`,
          darken(mar, 0.3),
          2.6,
        );
        m += a.p.line(
          `M${v
            .P(s * 11, 39, z)
            .map(f)
            .join(' ')}Q${v
            .P(s * 18, 37, z)
            .map(f)
            .join(' ')} ${v
            .P(s * 26, 28, z)
            .map(f)
            .join(' ')}`,
          rim,
          1.6,
        );
        m += v.pin(s * 26, 25, z, 21, rim, 0.8);
      }
    // The two sacristies and the great three-sided apse.
    for (const s of [-1, 1]) {
      const [x0, x1] = s < 0 ? [-33, -16] : [16, 33];
      m += v.box(x0, x1, 0, 25, -22, -4, mar);
      if (s > 0) m += v.fx(33, 3, -13, lancet(a, 0, 0, 12, 40, glass, rim, 2));
      m += v.fz((x0 + x1) / 2, 3, -4, lancet(a, 0, 0, 11, 34, glass, rim, 3));
      m +=
        v.fz((x0 + x1) / 2, 25, -4, plate(a, 0, 0, 33, 3, rim)) + pins(span(x0, x1, 3), 25, -4, 16);
    }
    m += v.prism(0, -8, 18.5, 0, 42, 8, mar, {
      win: { y: 5, h: 31, w: 9.6, kind: 'point', fill: glass, rim },
    });
    // Tracery of the great windows, with a wheel of light in each head.
    for (let i = -1; i <= 1; i++) {
      const t = (i * Math.PI) / 4;
      const r = 18.5 * Math.cos(Math.PI / 8);
      const s = v.s;
      let g = strokes(
        a,
        [-0.34, -0.17, 0, 0.17, 0.34].map((q) => [q * 9.6 * s, 0, q * 9.6 * s, -21 * s] as const),
        rim,
        0.9,
        1,
      );
      g += strokes(a, [[-4.8 * s, -11 * s, 4.8 * s, -11 * s]], rim, 0.9, 1);
      g += rose(a, 0, -24.6 * s, 3 * s, 8, '#7a6f8c', rim);
      m += v.on(Math.sin(t) * r, 5, -8 + Math.cos(t) * r, Math.cos(t), -Math.sin(t), g);
    }
    m += v.prism(0, -8, 18.9, 42, 44, 8, rim);
    for (let i = -2; i <= 1; i++) {
      const t = ((i + 0.5) * Math.PI) / 4;
      const [x, z] = [Math.sin(t) * 19, -8 + Math.cos(t) * 19];
      m +=
        v.box(x - 1.2, x + 1.2, 0, 44, z - 1, z + 1.4, lighten(mar, 0.1)) +
        v.pin(x, 43, z, 24, rim);
    }
    for (const x of [-9, 0, 9]) m += v.pin(x, 44, 8, 13, rim, 0.8);
    m += v.box(-34, 34, 0, 2.4, -4, 12, '#d8c9bd');
    // The canal and a barge with marble from the lake.
    const front =
      poly(
        a,
        [
          [L, 214],
          [R, 212],
          [R, 219],
          [L, 221],
        ],
        '#b9ab96',
      ) +
      waters(a, 220, B, '#7d93a4', 80) +
      a.p.shape('M92 226H178q6 0 8 -5l-3 11q-2 3 -8 3H100q-7 0 -11 -9z', '#7a5232') +
      block(a, 122, 226, 20, 8, 5, '#f3e6de') +
      block(a, 148, 226, 18, 6, 5, '#ecd9d0') +
      block(a, 134, 217, 14, 5, 4, '#f6ece6') +
      folk(a, [
        [172, 227, 20, 3, { pose: 'staff' }],
        [262, 214, 19, 0, { pose: 'raise' }],
        [274, 216, 20, 1],
        [314, 214, 19, 4, { pose: 'tool', flip: true }],
        [330, 215, 19, 2, { pose: 'carry', flip: true }],
        [62, 214, 18, 5, { pose: 'staff' }],
      ]) +
      block(a, 300, 215, 12, 7, 4, '#f3e6de') +
      mist(a, 206, 26, '#fbeee2', 0.35);
    return { back, main: m, front, box: [104, 36, 326, 208], tear: [160, 40, 326, 206] };
  },
};

/** Nidaros: the northern cathedral over Saint Olav's shrine, in snow under the northern lights. */
const nidarosCathedral: MonumentArt = {
  setting: 'norse',
  draw: (a) => {
    const [st, snow, win] = ['#7f8f96', '#e4edf4', '#26303a'];
    let back = sky(a, ['#0d1838', '#1d3560', '#40688a'], 180) + stars(a, 70, 130);
    // Curtains of light: rays hanging along a winding line.
    for (const [y0, amp, k, col, h] of [
      [96, 20, 0.021, '#72eeb0', 62],
      [62, 16, 0.027, '#a4f7cf', 44],
      [118, 14, 0.017, '#7fa8f0', 56],
    ] as const) {
      const id = a.p.id('au');
      a.p.defs.push(
        `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0"/><stop offset="0.8" stop-color="${col}" stop-opacity="1"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`,
      );
      for (let x = L; x < R; x += 4) {
        const y = y0 + Math.sin(x * k + y0) * amp + Math.sin(x * k * 2.7) * amp * 0.3;
        const hh = h * rnd(a, 0.7, 1.15);
        const op = 0.2 + 0.26 * Math.max(0, Math.sin(x * k * 1.6 + y0 * 2));
        back += `<rect x="${x}" y="${f(y - hh)}" width="4.4" height="${f(hh)}" fill="url(#${id})" opacity="${f(op)}"/>`;
      }
    }
    back += ridge(a, 176, '#5b7a94', 26, 4) + ridge(a, 182, '#9db4c6', 10, 6);
    back += ground(a, 184, '#c4d4e2', 'none') + thicket(a, L, 74, 188, 10, '#33505a');
    for (const [x, w] of [
      [26, 24],
      [52, 22],
      [384, 26],
    ] as const)
      back += house(a, x, 200, w, 10, 12, '#6a4a34', snow);
    const v = view(a, 212, 203, 2.16, 0.26, 0.14);
    let m = shadow(a, 214, 202, 220, 26, 0.2);
    const bays = (
      x0: number,
      x1: number,
      n: number,
      y: number,
      z: number,
      h: number,
      w: number,
    ) => {
      let o = '';
      for (let i = 0; i < n; i++)
        o += v.fz(
          x0 + ((x1 - x0) * (i + 0.5)) / n,
          y,
          z,
          lancet(a, 0, 0, w, h, win, lighten(st, 0.3), 2),
        );
      return o;
    };
    // The octagon over the shrine, at the east end.
    m += v.prism(45, 0, 11, 0, 11, 8, st, {
      win: { y: 3, h: 6.4, w: 2.4, kind: 'point', fill: win },
    });
    m += v.prism(45, 0, 11.6, 11, 15, 8, snow, { r1: 7 });
    m += v.prism(45, 0, 6.6, 14, 25, 8, st, {
      win: { y: 16, h: 6, w: 2, kind: 'point', fill: win },
    });
    m += v.prism(45, 0, 7.4, 25, 38, 8, snow, { r1: 0 });
    // Choir and nave: aisles, the taller middle, snow on every roof.
    for (const [x0, x1, n] of [
      [12, 38, 5],
      [-48, 0, 8],
    ] as const) {
      m += v.box(x0, x1, 0, 20, -6, 6, st);
      m += v.roofX(x0, x1, -7, 7, 20, 9, snow, st);
      m += v.box(x0, x1, 0, 10, 6, 14, st);
      m += v.quad(
        [
          [x0, 10, 14.6],
          [x1, 10, 14.6],
          [x1, 13.6, 6],
          [x0, 13.6, 6],
        ],
        snow,
      );
      m += bays(x0, x1, n, 14.4, 6, 10, 4.6) + bays(x0, x1, n, 3, 14, 12, 4.4);
      for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        m +=
          v.box(x - 0.7, x + 0.7, 0, 10.4, 14, 15.6, lighten(st, 0.1), snow) +
          v.pin(x, 10.4, 15, 8, st);
      }
    }
    // The crossing tower and its spire, then the south transept before it.
    m += v.box(-1, 13, 20, 38, -7, 7, st);
    for (const x of [2.6, 6, 9.4])
      m += v.fz(x, 27, 7, lancet(a, 0, 0, 4.6, 17, win, lighten(st, 0.3), 1));
    for (const z of [-3, 3])
      m += v.fx(-1, 27, z, lancet(a, 0, 0, 4.6, 17, win, lighten(st, 0.3), 1));
    m += v.prism(6, 0, 8.4, 38, 74, 8, '#6f9a8c', { r1: 0 });
    for (const [x, z] of [
      [-1, -7],
      [13, -7],
      [-1, 7],
      [13, 7],
    ] as const)
      m += v.pin(x, 37, z, 20, st, 1.1);
    m += a.p.line(`M${v.P(6, 74, 0).map(f).join(' ')}v-7m-2.4 2.4h4.8`, '#d8b45c', 1);
    m += v.box(-1, 13, 0, 20, 6, 25, st) + v.roofZ(-1.6, 13.6, 6, 25, 20, 9, snow, st);
    m += v.fz(6, 0, 25, portal(a, 0, 0, 14, 18, st, 'round'));
    for (const x of [2.5, 6, 9.5])
      m += v.fz(x, 11, 25, lancet(a, 0, 0, 4, 15, win, lighten(st, 0.3), 1));
    m += v.fz(6, 22.6, 25, rose(a, 0, 0, 3.4, 8, win, lighten(st, 0.3)));
    for (const z of [11, 17, 22])
      m += v.fx(-1, 5, z, lancet(a, 0, 0, 5, 20, win, lighten(st, 0.3), 1));
    m += v.pin(-1, 20, 25, 16, st, 1.1) + v.pin(13, 20, 25, 16, st, 1.1);
    // The broad west front with its two towers.
    m += v.box(-54, -48, 0, 23, -17, 17, st);
    for (const z of [-14, 14]) {
      m += v.box(-55, -47, 23, 33, z - 4, z + 4, st);
      m += v.prism(-51, z, 6, 33, 43, 4, snow, { r1: 0 });
      m += v.fz(-51, 25, z + 4, lancet(a, 0, 0, 5, 14, win, lighten(st, 0.3), 1));
      m += v.fx(-55, 25, z, lancet(a, 0, 0, 5, 14, win, lighten(st, 0.3), 1));
    }
    m +=
      v.fx(-54, 0, 0, portal(a, 0, 0, 16, 20, st)) +
      v.fx(-54, 17, 0, rose(a, 0, 0, 8, 10, win, lighten(st, 0.3)));
    m += v.fz(-51, 3, 17, lancet(a, 0, 0, 7, 24, win, lighten(st, 0.3), 2));
    // Light in the windows once the church is whole.
    let life = '';
    for (const [x, y, z] of [
      [-42, 6, 14],
      [-30, 6, 14],
      [-18, 6, 14],
      [-6, 6, 14],
      [20, 6, 14],
      [30, 6, 14],
      [6, 14, 25],
      [45, 6, 10],
    ] as const)
      life += glow(a, ...v.P(x, y, z), 12, '#ffb84e', 0.75);
    let front = waters(a, 214, B, '#2c4a6c');
    front += poly(
      a,
      [
        [L, 212],
        [120, 213],
        [190, 219],
        [300, 215],
        [R, 212],
        [R, 206],
        [L, 206],
      ],
      '#dfe9f2',
      { line: false },
    );
    for (const [x, y, w] of [
      [96, 230, 34],
      [190, 234, 40],
      [300, 228, 30],
      [360, 235, 34],
    ] as const)
      front += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="3.4" fill="#dbe8f2" opacity="0.92"/>`;
    for (const [x, y, h] of [
      [30, 214, 44],
      [48, 217, 34],
      [394, 214, 48],
      [374, 218, 34],
    ] as const)
      front += snowFir(a, x, y, h);
    front += folk(a, [
      [138, 214, 19, 0, { pose: 'staff', head: 'hood' }],
      [150, 216, 19, 3, { pose: 'staff', head: 'hood' }],
      [162, 215, 18, 1, { head: 'veil' }],
      [296, 212, 18, 2, { pose: 'staff', head: 'hood', flip: true }],
      [308, 213, 18, 4, { head: 'hood', flip: true }],
    ]);
    for (let i = 0; i < 46; i++)
      front += `<circle cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, T, B))}" r="${f(rnd(a, 0.5, 1.2))}" fill="#ffffff" opacity="0.75"/>`;
    life += glow(a, 144, 200, 14, '#ffc266', 0.6);
    return { back, main: m, front, life, box: [84, 40, 330, 204], tear: [140, 62, 270, 204] };
  },
};

/** A fir under snow. */
function snowFir(a: Art, x: number, y: number, h: number): string {
  let out = a.p.line(`M${x} ${y}v${f(-h * 0.2)}`, '#4a3626', 2.4);
  for (let i = 0; i < 4; i++) {
    const w = h * (0.3 - i * 0.06);
    const yy = y - h * (0.12 + i * 0.2);
    out += a.p.shape(
      `M${f(x - w)} ${f(yy)}Q${f(x)} ${f(yy + 3)} ${f(x + w)} ${f(yy)}L${f(x)} ${f(yy - h * 0.32)}Z`,
      '#2c4c4a',
      { line: 0.4 },
    );
    out += `<path d="M${f(x - w * 0.62)} ${f(yy - h * 0.09)}L${f(x)} ${f(yy - h * 0.32)}L${f(x + w * 0.5)} ${f(yy - h * 0.13)}Q${f(x)} ${f(yy - h * 0.12)} ${f(x - w * 0.62)} ${f(yy - h * 0.09)}Z" fill="#eaf2f8"/>`;
  }
  return out;
}

/** Notre-Dame: twin towers, rose and flying buttresses on its island in the Seine, summer light. */
const notreDame: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [st, lead, glass] = ['#e2d4b4', '#8794a2', '#3d3a4c'];
    const rim = lighten(st, 0.35);
    let back =
      sky(a, ['#4f86c0', '#9cc6e0', '#f5e6c2'], 180) +
      clouds(a, 58, 5, '#ffffff', 0.85, 50) +
      ridge(a, 180, '#9fb59a', 14, 5) +
      ground(a, 184, '#c9b993', 'stone');
    for (let i = 0; i < 12; i++) {
      const x = 22 + i * 35;
      back += house(
        a,
        x,
        199 - (i % 2) * 4,
        25,
        17 + ((i * 7) % 9),
        13,
        ['#dccba6', '#cdb591', '#e6d8b8'][i % 3]!,
        ['#6f7f92', '#a35e48', '#7c6a5c'][i % 3]!,
        i % 3 === 1 ? '#6b4a32' : undefined,
      );
    }
    const v = view(a, 134, 207, 2.14, -0.62, 0.13);
    const s = v.s;
    let m = '';
    // Choir end, nave and roof.
    m += v.prism(0, -112, 21, 0, 10, 12, st, {
      win: { y: 2, h: 6, w: 3, kind: 'point', fill: glass },
    });
    m +=
      v.prism(0, -112, 14, 10, 19, 12, st) +
      v.prism(0, -112, 7.4, 19, 32, 10, st, {
        win: { y: 21, h: 9, w: 2, kind: 'point', fill: glass },
      });
    m += v.prism(0, -112, 7.6, 32, 42, 10, lead, { r1: 0 });
    m += v.box(-7, 7, 0, 32, -112, -10, st) + v.roofZ(-7.6, 7.6, -112, -10, 32, 10.5, lead, st);
    // The slender spire over the crossing.
    m +=
      v.prism(0, -62, 2.6, 40, 50, 8, darken(lead, 0.1)) +
      v.prism(0, -62, 2.8, 50, 78, 8, lead, { r1: 0 });
    m += a.p.line(`M${v.P(0, 78, -62).map(f).join(' ')}v-5m-1.6 1.6h3.2`, '#d9b050', 0.9);
    const bay = (z: number) => {
      let o = v.fx(7, 21, z + 3.4, lancet(a, 0, 0, 8, 22, glass, rim, 2));
      for (const [y0, y1] of [
        [30, 21.5],
        [24.4, 17],
      ] as const)
        o += v.quad(
          [
            [7, y0, z],
            [13, y0 - 1.6, z],
            [20, y1, z],
            [20, y1 - 2, z],
            [13, y0 - 5, z],
            [7, y0 - 4.6, z],
          ],
          lighten(st, 0.12),
          0.35,
        );
      o +=
        v.box(18.6, 23, 0, 21, z - 1.2, z + 1.2, st) +
        v.pin(20.8, 21, z, 21, lighten(st, 0.1), 0.95);
      return o;
    };
    const aisle = (z0: number, z1: number) =>
      v.box(-20, 14, 0, 18, z0, z1, st, lead) + v.box(-20, 21.4, 0, 10, z0, z1, st, lead);
    const chapel = (z: number) => v.fx(21.4, 2, z, lancet(a, 0, 0, 9, 15, glass, rim, 2));
    m += aisle(-112, -72);
    for (let z = -108; z <= -76; z += 8) m += chapel(z + 4) + bay(z);
    // The south transept with its rose.
    m += v.box(-23, 23, 0, 32, -71, -56, st) + v.roofX(-23, 23, -71.6, -55.4, 32, 10, lead, st);
    m += v.fx(23, 0, -63.5, portal(a, 0, 0, 13, 20, st));
    m += v.fx(23, 21, -63.5, rose(a, 0, 0, 5.8 * s, 12, '#5b3f6e', rim));
    m += v.fx(23, 11, -63.5, arcade(a, 0, 0, 24, 9, 6, { kind: 'point', fill: glass }));
    m += v.pin(23, 32, -56, 24, st, 1.1) + v.pin(23, 32, -71, 24, st, 1.1);
    m += aisle(-55, -12);
    for (let z = -51; z <= -16; z += 8.4) m += chapel(z + 4) + bay(z);
    // The west front: portals, gallery of kings, rose, open gallery, two square towers.
    m += v.box(-20.6, 20.6, 0, 43, -13, 0, st);
    const louvre = (x: number) => lancet(a, x, 0, 3.4 * s, 21 * s, '#3a2f2c', rim, 1);
    for (const x of [-13.4, 13.4]) {
      m += v.box(x - 7.2, x + 7.2, 43, 69, -13, 0, st);
      m += v.fz(x, 45, 0, louvre(-3.1 * s) + louvre(3.1 * s));
      m += v.fx(x + 7.2, 45, -6.5, louvre(-3 * s) + louvre(3 * s));
      m += v.box(x - 7.6, x + 7.6, 69, 71, -13.4, 0.4, rim);
      m += v.fz(x, 66.6, 0, strokes(a, [[-14, 0, 14, 0]], darken(st, 0.4), 0.7));
    }
    m +=
      v.fx(20.6, 25, -6.5, lancet(a, 0, 0, 9, 26, glass, rim, 2)) +
      v.fx(20.6, 3, -6.5, lancet(a, 0, 0, 8, 26, glass, rim, 2));
    const W = 20.6 * s;
    let w = '';
    for (const x of [-13.4, 0, 13.4])
      w += portal(a, x * s, 0, 8.6 * s, (x ? 11.4 : 12.6) * s, st, 'point', 5);
    w += plate(a, 0, -15 * s, 2 * W, 4.6 * s, darken(st, 0.08));
    w += arcade(a, 0, -15.4 * s, 2 * W - 4, 3.8 * s, 24, { fill: '#6f604a', gap: 0.3, rim });
    w += rose(a, 0, -28.4 * s, 5.3 * s, 16, '#5b3f6e', rim);
    for (const x of [-13.4, 13.4]) {
      w += a.p.line(archPath(x * s, -21 * s, 10.6 * s, 14.4 * s, 'point'), darken(st, 0.35), 0.8);
      for (const d of [-2.5, 2.5])
        w += lancet(a, (x + d) * s, -21.6 * s, 3.8 * s, 10 * s, glass, rim, 1);
    }
    w += arcade(a, 0, -36.4 * s, 2 * W - 2, 6 * s, 20, {
      kind: 'point',
      fill: '#5a4c3e',
      gap: 0.3,
      rim,
    });
    for (const y of [15, 19.6, 36, 43])
      w += strokes(a, [[-W, -y * s, W, -y * s]], darken(st, 0.45), 0.8, 0.9);
    m += v.fz(0, 0, 0, w);
    for (const x of [-20.4, -6.6, 6.6, 20.4])
      m += v.fz(x, 0, 0.6, plate(a, 0, 0, 2.6 * s, 43 * s, lighten(st, 0.12)));
    m += `<path d="M${v.P(20.6, 0, 0).map(f).join(' ')}L${v.P(23, 0, -112).map(f).join(' ')}l26 9L${f(v.P(20.6, 0, 0)[0] + 30)} ${f(v.P(20.6, 0, 0)[1] + 8)}Z" fill="#1c1206" opacity="0.2"/>`;
    // The quay, the river and its boats.
    let front = '';
    const quay: Pt[] = [
      [L, 217],
      [R, 214],
      [R, 224],
      [L, 227],
    ];
    front += waters(a, 222, B, '#4f86a6', 100) + poly(a, quay, '#c4b48e');
    front += strokes(
      a,
      [
        [L, 220.4, R, 217.4],
        [L, 223.7, R, 220.7],
      ],
      '#7d6d50',
      0.5,
    );
    front += grove(a, [
      [30, 214, 38, 'round'],
      [52, 216, 30, 'round'],
      [372, 212, 36, 'round'],
      [396, 214, 44, 'round'],
    ]);
    front += folk(a, [
      [78, 215, 19, 0, { pose: 'raise' }],
      [92, 216, 20, 1],
      [126, 215, 19, 2, { pose: 'book' }],
      [139, 216, 19, 4, { pose: 'book', flip: true }],
      [182, 216, 19, 3, { pose: 'staff' }],
      [240, 214, 18, 5, { flip: true }],
      [252, 215, 18, 1, { flip: true }],
      [330, 213, 18, 0, { pose: 'staff', flip: true }],
    ]);
    front += a.p.shape('M222 231H286q7 0 9 -5l-3 9q-2 3 -8 3H232q-8 0 -10 -7z', '#7a4c2c');
    front +=
      block(a, 246, 231, 14, 6, 4, '#c9a25a') + folk(a, [[272, 232, 17, 3, { pose: 'staff' }]]);
    return { back, main: m, front, box: [99, 34, 318, 208], tear: [110, 44, 318, 204] };
  },
};

/** Strasbourg: the single openwork spire of red sandstone, sunlit before a storm. */
const strasbourgMinster: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [st, dark, roof] = ['#d08a72', '#4a2620', '#6d8577'];
    const rim = lighten(st, 0.36);
    let back = sky(a, ['#2b3a55', '#5a6f8a', '#c7cdc6'], 190);
    back += clouds(a, 44, 5, '#3c4a63', 0.9, 40) + clouds(a, 96, 5, '#7787a0', 0.7, 40);
    back += strokes(
      a,
      Array.from({ length: 30 }, () => {
        const [x, y] = [rnd(a, 270, R), rnd(a, 60, 150)];
        return [x, y, x - 9, y + 30] as const;
      }),
      '#b8c4d2',
      0.5,
      0.4,
    );
    back +=
      ridge(a, 184, '#7f93a0', 22, 4) +
      ridge(a, 190, '#7d9470', 8, 6) +
      ground(a, 192, '#b9a684', 'stone');
    const v = view(a, 186, 219, 1.38, -0.34, 0.1);
    const s = v.s;
    let m = '';
    // The nave behind, its roof of green copper; the choir's low tower.
    m += v.prism(0, -98, 10, 30, 42, 8, st) + v.prism(0, -98, 10.6, 42, 54, 8, roof, { r1: 0 });
    m += v.box(-9, 9, 0, 32, -100, -14, st) + v.roofZ(-9.6, 9.6, -100, -14, 32, 12, roof, st);
    m += v.box(-20, 20, 0, 15, -100, -14, st, roof);
    for (let z = -92; z < -16; z += 11) {
      m +=
        v.fx(9, 18, z + 5, lancet(a, 0, 0, 10, 18, dark, rim, 2)) +
        v.fx(20, 3, z + 5, lancet(a, 0, 0, 9, 14, dark, rim, 2));
      m += v.quad(
        [
          [9, 29, z],
          [20, 21, z],
          [20, 18.6, z],
          [9, 25, z],
        ],
        rim,
        0.35,
      );
      m += v.box(18.6, 21.6, 0, 20, z - 1, z + 1, st) + v.pin(20, 20, z, 14, rim);
    }
    // The west front up to its platform.
    m += v.box(-25.5, 25.5, 0, 66, -14, 0, st);
    const W = 25.5 * s;
    let w = '';
    const harp: (readonly [number, number, number, number])[] = [];
    for (let x = -W + 3; x < W; x += 2.6) harp.push([x, -20 * s, x, -63 * s]);
    w += strokes(a, harp, rim, 0.55, 0.75);
    for (const x of [-17, 0, 17]) {
      const h = x ? 15 : 18;
      w += a.p.shape(
        `M${f((x - 6.4) * s)} ${f(-h * 0.72 * s)}L${f(x * s)} ${f(-(h + 9) * s)}L${f((x + 6.4) * s)} ${f(-h * 0.72 * s)}Z`,
        rim,
        { line: 0.4 },
      );
      w += portal(a, x * s, 0, 10.6 * s, h * s, st, 'point', 5);
    }
    w +=
      plate(a, 0, -24.6 * s, 16.4 * s, 16.4 * s, darken(st, 0.24)) +
      rose(a, 0, -32.8 * s, 7 * s, 16, '#5a3350', rim);
    for (const x of [-17, 17]) {
      w += lancet(a, x * s, -25 * s, 8 * s, 17 * s, dark, rim, 3);
      w += lancet(a, x * s, -46 * s, 8 * s, 17 * s, dark, rim, 3);
    }
    for (const x of [-4.4, 0, 4.4]) w += lancet(a, x * s, -46 * s, 3.4 * s, 15 * s, dark, rim, 1);
    for (const y of [22, 43.6, 64.6]) w += plate(a, 0, -y * s, 2 * W, 1.6 * s, rim);
    m += v.fz(0, 0, 0, w);
    for (const z of [-7])
      for (const y of [5, 25, 46]) m += v.fx(25.5, y, z, lancet(a, 0, 0, 7, 22, dark, rim, 2));
    for (const x of [-25, -9.6, 9.6, 25]) {
      m += v.fz(x, 0, 0.8, plate(a, 0, 0, 2.9 * s, 60 * s, lighten(st, 0.14)));
      for (const y of [21, 42, 62]) m += v.pin(x, y, 1, 15, rim, 0.9);
    }
    // One tower only: the tall open octagon, its four winding stairs, the stepped spire.
    const X = -16.4;
    const Z = -7;
    const air = '#8a97ab';
    for (const [dx, dz] of [
      [-7, -6],
      [7, -6],
    ] as const)
      m += v.prism(X + dx, Z + dz, 2.1, 66, 97, 6, st);
    m += v.prism(X, Z, 7.6, 66, 100, 8, st, {
      win: [
        { y: 69, h: 18, w: 3.4, kind: 'point', fill: air, rim },
        { y: 89, h: 8, w: 3.2, kind: 'point', fill: air, rim },
      ],
    });
    for (const [dx, dz] of [
      [-7, 6],
      [7, 6],
    ] as const) {
      m += v.prism(X + dx, Z + dz, 2.1, 66, 97, 6, lighten(st, 0.06), {
        win: [70, 77, 84, 91].map((y) => ({
          y,
          h: 4.6,
          w: 1.1,
          kind: 'flat' as const,
          fill: dark,
        })),
      });
      m += v.prism(X + dx, Z + dz, 2.3, 97, 102, 6, rim, { r1: 0 });
    }
    m += v.prism(X, Z, 8.3, 100, 101.4, 8, rim);
    for (let i = 0; i < 7; i++) {
      const [r0, r1] = [7.6 - i * 0.98, 7.6 - (i + 1) * 0.98];
      const y = 101.4 + i * 5;
      m += v.prism(X, Z, r0, y, y + 5, 8, i % 2 ? st : lighten(st, 0.1), {
        r1: r1 + 0.35,
        win: { y: y + 0.8, h: 3.2, w: r0 * 0.42, kind: 'point', fill: air },
      });
      for (const q of [-1, 1]) m += v.pin(X + q * r0 * 0.9, y, Z + 1, 7.4, rim, 0.8);
    }
    m +=
      v.prism(X, Z, 1.5, 136.4, 140, 8, rim) +
      a.p.line(`M${v.P(X, 140, Z).map(f).join(' ')}v-9m-2.6 3h5.2`, '#e4c26a', 1.1);
    // Old houses of the square, and storks.
    let front = '';
    for (const [x, y, w2, h, p, c, r] of [
      [32, 232, 44, 40, 34, '#efe0c0', '#a4563c'],
      [84, 228, 38, 30, 28, '#e3c79c', '#934a36'],
      [308, 226, 36, 28, 26, '#ecdcb8', '#934a36'],
      [350, 230, 42, 38, 32, '#e9cfa6', '#a4563c'],
      [396, 234, 44, 34, 34, '#f0e2c6', '#8a4634'],
    ] as const)
      front += house(a, x, y, w2, h, p, c, r, '#5d3a28');
    front += a.p.shape('M340 162h12l-2 5h-8z', '#8a6a42', { line: 0.4 });
    front +=
      a.p.line('M346 162v-6', '#c8462e', 1) +
      a.p.shape('M341 157q0 -4 5 -4l12 4q-9 4 -17 0z', '#f7f3ea', { line: 0.4 }) +
      a.p.line('M342 156q-2 -4 -1 -8', '#f7f3ea', 2) +
      a.p.line('M340.6 147.6l-6 1.6', '#c8462e', 1.2);
    front += folk(a, [
      [136, 230, 23, 0, { pose: 'raise' }],
      [150, 233, 24, 1],
      [196, 234, 24, 3, { pose: 'tool' }],
      [212, 232, 23, 5, { pose: 'carry', flip: true }],
      [252, 231, 23, 2, { pose: 'staff', flip: true }],
      [266, 234, 24, 4],
    ]);
    front += block(a, 228, 236, 13, 8, 5, st) + block(a, 176, 234, 10, 6, 4, rim);
    return { back, main: m, front, box: [146, 26, 266, 218], tear: [110, 44, 200, 200] };
  },
};

/** Aachen: Charlemagne's eight-sided chapel and its tall western porch, at a coronation evening. */
const palatineChapel: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [st, lead, win] = ['#cbb998', '#7f8b98', '#2f2a30'];
    const rim = lighten(st, 0.3);
    let back = sky(a, ['#22305c', '#51649a', '#c99aa0', '#f0c08c'], 186) + stars(a, 26, 70);
    back += clouds(a, 118, 4, '#b98a9c', 0.55, 30);
    back +=
      ridge(a, 182, '#5f6a8a', 20, 5) +
      thicket(a, L, R, 190, 13, '#4c5344') +
      ground(a, 190, '#a3936f', 'stone');
    const v = view(a, 236, 212, 3.7, -0.82, 0.17);
    const s = v.s;
    // The palace gallery running off to the king's hall.
    back +=
      v.box(16, 60, 0, 9, -8, -2, darken(st, 0.12), '#94604c') +
      v.roofX(16, 60, -8.6, -1.4, 9, 4, '#94604c');
    for (let x = 22; x < 60; x += 5)
      back += v.fz(x, 0, -2, `<path d="${archPath(0, 0, 9, 22)}" fill="${win}"/>`);
    let m = shadow(a, 260, 212, 130, 50, 0.22);
    // The sixteen-sided ring, the octagon above it, its eight-sided roof.
    m += v.prism(0, 0, 16.4, 0, 15, 16, st, {
      win: [
        { y: 2.4, h: 4, w: 1.9, fill: win, rim },
        { y: 8.6, h: 4.4, w: 1.9, fill: win, rim },
      ],
    });
    m +=
      v.prism(0, 0, 16.7, 7.2, 7.8, 16, rim, { cap: false }) + v.prism(0, 0, 17, 15, 15.7, 16, rim);
    m += v.prism(0, 0, 16.8, 15.7, 20, 16, lead, { r1: 9 });
    m += v.prism(0, 0, 8.6, 18.4, 29, 8, st, { win: { y: 21.4, h: 5, w: 2.3, fill: win, rim } });
    m += v.prism(0, 0, 9, 29, 30, 8, rim) + v.prism(0, 0, 9.2, 30, 39.5, 8, lead, { r1: 0 });
    const [bx, by] = v.P(0, 39.5, 0);
    m +=
      `<circle cx="${f(bx)}" cy="${f(by - 2)}" r="3.4" fill="#e3b94e" stroke="${INK}" stroke-width="0.5"/>` +
      a.p.line(`M${f(bx)} ${f(by - 5)}v-9m-3 3.4h6`, '#e3b94e', 1.2);
    // The porch: a high arched niche between two round stair towers.
    m += v.box(-5.4, 5.4, 0, 27, 12, 21, st) + v.roofZ(-6, 6, 12, 21.6, 27, 6, lead, st);
    const turret = (x: number) => {
      const [X, Y] = v.P(x, 0, 20);
      let o = drum(a, X, Y, 3 * s, 29 * s, st, { k: 0.17 });
      o += courses(a, X - 3 * s, X + 3 * s, Y, 29 * s, 14, st, 0.25);
      for (const y of [6, 14, 22])
        o += `<rect x="${f(X - 1.4)}" y="${f(Y - y * s)}" width="2.8" height="9" fill="${win}"/>`;
      return o + cupola(a, X, Y - 29 * s, 3.4 * s, 6 * s, lead, 'cone', { finial: '#e3b94e' });
    };
    m += turret(-7.6);
    m += v.fz(
      0,
      0,
      21,
      portal(a, 0, 0, 8.4 * s, 22 * s, st, 'round', 2) +
        `<path d="${archPath(0, 0, 6.6 * s, 20 * s)}" fill="#4d4238"/>` +
        `<path d="${archPath(0, 0, 4 * s, 8 * s)}" fill="#6f5a34" stroke="${INK}" stroke-width="0.5"/>` +
        strokes(
          a,
          [
            [0, 0, 0, -7.6 * s],
            [-7, -4 * s, 7, -4 * s],
          ],
          '#3a2c18',
          0.7,
          0.9,
        ) +
        strokes(a, [[-3.3 * s, -10.4 * s, 3.3 * s, -10.4 * s]], rim, 1.6, 1) +
        arcade(a, 0, -11 * s, 5 * s, 6 * s, 3, { fill: win, rim }),
    );
    m += turret(7.6);
    let life = '';
    for (const [x, y, z] of [
      [-6.4, 24, 6],
      [0, 24, 9],
      [0, 4, 21],
      [0, 13, 21],
    ] as const)
      life += glow(a, ...v.P(x, y, z), 17, '#ffbe5a', 0.75);
    // The way to the porch, with banners and torches.
    const [dx, dy] = v.P(0, 0, 21);
    let front = poly(
      a,
      [
        [dx - 11, dy + 2],
        [dx + 13, dy + 3],
        [176, B],
        [84, B],
      ],
      '#c9b48a',
      { line: false },
    );
    const P2 = (t: number, d: number): Pt => [dx - (dx - 130) * t + d, dy + 4 + (B - dy - 8) * t];
    for (const [t, d, h, i, o] of [
      [0.3, -22, 21, 2, { pose: 'banner', flag: '#d9a62e' }],
      [0.3, 26, 21, 1, { pose: 'banner', flag: '#d9a62e', flip: true }],
      [0.62, -34, 24, 0, { pose: 'staff' }],
      [0.62, 38, 24, 3, { pose: 'staff', flip: true }],
      [0.45, 2, 22, 4, { pose: 'book', cloth: '#f1e9d6', trim: '#d9b050' }],
      [0.86, 4, 28, 0, { pose: 'offer', cloth: '#7a1f3a', trim: '#e2b84c', head: 'crown' }],
    ] as const)
      front += folk(a, [[...P2(t, d), h, i, o]]);
    for (const [x, y] of [
      [70, 232],
      [206, 234],
    ] as const) {
      front += a.p.line(`M${x} ${y}v-28`, '#5a3e22', 1.8);
      life +=
        glow(a, x, y - 32, 26, '#ffb347', 0.85) +
        a.p.shape(`M${x - 3} ${y - 28}q-2 -6 3 -12q5 6 3 12z`, '#ffd873', { line: false });
    }
    front += folk(a, [
      [40, 226, 23, 1],
      [54, 229, 24, 5, { pose: 'raise' }],
      [240, 230, 24, 2, { flip: true }],
      [256, 227, 23, 4, { pose: 'raise', flip: true }],
      [326, 224, 22, 3],
      [340, 226, 22, 0],
    ]);
    front += grove(a, [
      [388, 226, 56, 'round', '#a8703a'],
      [24, 220, 50, 'round', '#b8843a'],
    ]);
    return { back, main: m, front, life, box: [134, 56, 300, 222], tear: [170, 56, 300, 210] };
  },
};

/** Kyiv: Saint Sophia rising in steps to its thirteen domes, at sunrise. */
const saintSophiaKyiv: MonumentArt = {
  setting: 'slavic',
  draw: (a) => {
    const [st, lead, win] = ['#dba98e', '#8796a0', '#3c2824'];
    const rim = '#f3dcc6';
    let back =
      sky(a, ['#5a6fa6', '#d99a9c', '#fbd09a', '#fdebc0'], 182) +
      sunDisc(a, 322, 140, 12, '#ffdf94');
    back +=
      clouds(a, 60, 5, '#f8c6b4', 0.7, 44) +
      ridge(a, 178, '#a99ca4', 14, 5) +
      ridge(a, 186, '#7f9468', 9, 7);
    back +=
      ground(a, 188, '#8fa458') +
      thicket(a, L, 90, 194, 12, '#5a7a42') +
      thicket(a, 336, R, 194, 12, '#5a7a42');
    const v = view(a, 206, 211, 3.42, 0.34, 0.15);
    const s = v.s;
    let m = shadow(a, 216, 210, 190, 46, 0.2);
    /** A drum of windows under a low dome with a gilded cross. */
    const cap = (x: number, z: number, r: number, y0: number, h: number, gold = false) => {
      const o = v.prism(x, z, r, y0, y0 + h, 12, st, {
        win: { y: y0 + h * 0.24, h: h * 0.6, w: r * 0.26, fill: win },
      });
      const [X, Y] = v.P(x, y0 + h, z);
      return (
        o +
        drum(a, X, Y, r * s * 1.06, 1.4, rim, { k: v.k }) +
        cupola(a, X, Y - 1.4, r * s * 1.06, r * s * 0.94, gold ? '#dba83c' : lead, 'half', {
          ribs: 5,
          finial: false,
        }) +
        a.p.line(`M${f(X)} ${f(Y - 1 - r * s * 0.94)}v-7m-2 2.4h4`, '#e8bd55', 1)
      );
    };
    /** Bands of thin brick, and round-headed niches in two steps. */
    const wall = (w: number, h: number, n: number, gap = 0.4) => {
      let o = courses(a, (-w * s) / 2, (w * s) / 2, 0, h * s, Math.round(h * 1.1), st, 0.32);
      o += arcade(a, 0, -h * s * 0.12, w * s, h * s * 0.72, n, {
        fill: darken(st, 0.2),
        gap: gap * 0.6,
        rim,
      });
      return o + arcade(a, 0, -h * s * 0.2, w * s, h * s * 0.5, n, { fill: win, gap: gap + 0.26 });
    };
    // The core, then two lower rings of galleries; far domes first.
    m += v.box(-27, 27, 0, 8, -24, 24, st, '#8d99a0');
    m += v.box(-21, 21, 8, 15, -20, 18, st, '#8d99a0');
    for (const [x, z] of [
      [-16, -15],
      [16, -15],
    ] as const)
      m += cap(x, z, 2.7, 15, 5);
    m += v.box(-14, 14, 15, 20, -16, 12, st, '#8d99a0');
    m += cap(-9.5, -11, 3.1, 20, 5.4) + cap(9.5, -11, 3.1, 20, 5.4);
    m += cap(0, -1, 5.4, 20, 11.5, true);
    m += cap(-9.5, 7, 3.3, 20, 5) + cap(9.5, 7, 3.3, 20, 5);
    for (const [x, z] of [
      [-17.6, -3],
      [17.6, -3],
    ] as const)
      m += cap(x, z, 2.7, 15, 4.8);
    m += v.fz(0, 15, 12, wall(26, 5, 5));
    for (const x of [-17.4, 17.4]) m += cap(x, 13, 2.8, 15, 4.6);
    for (const x of [-6, 6]) m += cap(x, 14.6, 2.8, 15, 4.6);
    m += v.fz(0, 8, 18, wall(41, 7, 9)) + v.fx(-21, 8, -1, wall(37, 7, 7));
    m += v.fx(-27, 0, 0, wall(47, 8, 9, 0.2)) + v.fz(0, 0, 24, wall(53, 8, 11, 0.2));
    for (const [x, z, y] of [
      [0, 24, 8],
      [0, 18, 15],
      [0, 12, 20],
    ] as const) {
      const w = y === 8 ? 27.4 : y === 15 ? 21.4 : 14.4;
      m += v.fz(x, y, z, plate(a, 0, 0, w * 2 * s, 2, rim, 0.3));
    }
    // Two stair towers at the western corners.
    for (const x of [-23, 23]) {
      const [X, Y] = v.P(x, 0, 25);
      m +=
        drum(a, X, Y, 4 * s, 19 * s, st, { k: v.k }) +
        courses(a, X - 4 * s, X + 4 * s, Y + 1, 19 * s, 16, st, 0.26);
      for (const y of [5, 11]) m += arcade(a, X, Y - y * s, 6 * s, 3 * s, 3, { fill: win, rim });
      m +=
        drum(a, X, Y - 19 * s, 4.2 * s, 2, rim, { k: v.k }) +
        cupola(a, X, Y - 19 * s - 2, 4.2 * s, 4.4 * s, lead, 'half', {
          ribs: 5,
          finial: '#e8bd55',
        });
    }
    m += v.fz(0, 0, 24, portal(a, 0, 0, 7 * s, 7.4 * s, rim, 'round', 4));
    let life = '';
    for (const [x, y, z] of [
      [0, 25, 4],
      [-6, 17, 16],
      [6, 17, 16],
      [0, 3, 24],
    ] as const)
      life += glow(a, ...v.P(x, y, z), 14, '#ffcf66', 0.7);
    let front = way(a, v.P(0, 0, 24)[0], v.P(0, 0, 24)[1] + 1, 12, 214, 34, '#d9c08e');
    front += folk(a, [
      [186, 232, 23, 0, { pose: 'book', head: 'hood', cloth: '#3a3430', trim: '#3a3430' }],
      [202, 234, 24, 1, { pose: 'book', head: 'hood', cloth: '#3a3430', trim: '#3a3430' }],
      [250, 231, 23, 0, { pose: 'offer', flip: true }],
      [264, 233, 24, 2, { head: 'veil', flip: true }],
      [96, 224, 21, 3, { pose: 'staff' }],
      [110, 226, 21, 4, { head: 'veil' }],
      [330, 224, 21, 1, { pose: 'carry', flip: true }],
    ]);
    front += grove(a, [
      [32, 224, 74, 'birch', '#7a9a48'],
      [54, 230, 60, 'birch', '#86a550'],
      [392, 226, 78, 'birch', '#7a9a48'],
      [370, 232, 58, 'birch', '#86a550'],
    ]);
    front += mist(a, 206, 26, '#ffe6c8', 0.4);
    return { back, main: m, front, life, box: [106, 82, 318, 214], tear: [170, 82, 318, 206] };
  },
};

/** Santiago: the granite pilgrim church in the rain, its towers and crossing over wet stones. */
const santiagoCathedral: MonumentArt = {
  setting: 'iberia',
  draw: (a) => {
    const [st, tile, win] = ['#b7a786', '#a0654a', '#2f2a26'];
    const rim = lighten(st, 0.24);
    let back = sky(a, ['#6e7f90', '#98a7b0', '#cfd3c8', '#ecdcb0'], 186);
    back += clouds(a, 42, 6, '#5d6c7c', 0.75, 40) + clouds(a, 84, 5, '#8493a0', 0.7, 40);
    // A break in the clouds, with its rainbow.
    back += glow(a, 372, 150, 90, '#fff0c0', 0.6);
    for (const [i, c] of ['#d9705c', '#e8b45a', '#d8d86a', '#7fbf84', '#6f9ccc'].entries())
      back += `<circle cx="330" cy="262" r="${168 - i * 3}" fill="none" stroke="${c}" stroke-width="3" opacity="0.34"/>`;
    back +=
      ridge(a, 178, '#7f9a86', 24, 4) +
      ridge(a, 186, '#648a58', 12, 6) +
      ground(a, 190, '#a89f8c', 'none');
    for (const [x, w, h] of [
      [30, 34, 26],
      [66, 30, 20],
      [386, 36, 24],
    ] as const)
      back += house(a, x, 206, w, h, 12, '#cdbf9f', '#a5644a');
    const v = view(a, 258, 210, 3.1, 0.62, 0.15);
    const s = v.s;
    const slit = (x: number, y: number, w = 5, h = 14) =>
      `<path d="${archPath(x, y, w, h)}" fill="${win}" stroke="${rim}" stroke-width="0.7"/>`;
    let m = '';
    // Round chapels at the east end, choir, nave.
    m += v.prism(0, -86, 12, 0, 12, 14, st, { win: { y: 4, h: 5, w: 2, fill: win } });
    m += v.box(-6, 6, 0, 21, -86, -4, st) + v.box(-13, 13, 0, 14, -82, -4, st);
    m += v.quad(
      [
        [-13.4, 14, -82],
        [-13.4, 14, -4],
        [-6, 18, -4],
        [-6, 18, -82],
      ],
      tile,
    );
    m += v.roofZ(-6.6, 6.6, -86, -4, 21, 6, tile, st);
    // Crossing tower with its eight sides, and the transept.
    m += v.box(-7.6, 7.6, 21, 26, -60, -46, st);
    m += v.prism(0, -53, 7.4, 26, 35, 8, st, { win: { y: 28, h: 5, w: 2, fill: win, rim } });
    m += v.prism(0, -53, 8, 35, 42, 8, tile, { r1: 0 });
    m += v.box(-31, 13, 0, 20, -60, -46, st) + v.roofX(-31.6, 0, -60.6, -45.4, 20, 6, tile, st);
    m += v.fx(
      -31,
      0,
      -53,
      portal(a, -3.4 * s, 0, 5 * s, 9 * s, st, 'round', 3) +
        portal(a, 3.4 * s, 0, 5 * s, 9 * s, st, 'round', 3) +
        slit(-3.4 * s, -12 * s, 8, 18) +
        slit(3.4 * s, -12 * s, 8, 18) +
        strokes(a, [[-7 * s, -10.6 * s, 7 * s, -10.6 * s]], rim, 1.4, 1),
    );
    for (const x of [-26, -19]) m += v.fz(x, 9, -46, slit(0, 0, 6, 18));
    // The western nave stands before the transept.
    m += v.box(-6, 6, 0, 21, -46, -4, st) + v.box(-13, 13, 0, 13, -46, -4, st);
    m += v.quad(
      [
        [-13.6, 13, -46],
        [-13.6, 13, -4],
        [-6, 17.4, -4],
        [-6, 17.4, -46],
      ],
      tile,
    );
    m += v.roofZ(-6.6, 6.6, -46, -4, 21, 6, tile, st);
    for (let z = -42; z < -8; z += 6.6) {
      m +=
        v.fx(-13, 3, z + 3, slit(0, 0, 5, 13)) +
        v.fx(-13, 9, z + 3, slit(0, 0, 4, 9)) +
        v.fx(-6, 18, z + 3, slit(0, 0, 3, 6));
      m += v.box(-14.4, -13, 0, 14, z - 0.8, z + 0.8, rim);
    }
    // The west front: broad stairs, the great porch, a rose, two square towers.
    const W = 17;
    m += v.box(-7, 7, 0, 22, -6, 3, st) + v.roofZ(-7.6, 7.6, -6, 3.4, 22, 6, tile, st);
    const tower = (x: number) => {
      let o =
        v.box(x - 5, x + 5, 0, 34, -7, 3, st) + v.box(x - 5.4, x + 5.4, 34, 35, -7.4, 3.4, rim);
      o += v.prism(x, -2, 7.2, 35, 41, 4, tile, { r1: 0 });
      for (const y of [12, 22])
        o +=
          v.fz(x, y, 3, plate(a, 0, 0, 10 * s, 2.4, rim, 0.3)) +
          v.fx(x - 5, y, -2, plate(a, 0, 0, 10 * s, 2.4, rim, 0.3));
      for (const d of [-2.2, 2.2]) {
        o += v.fz(x + d, 25, 3, slit(0, 0, 7, 18)) + v.fx(x - 5, 25, -2 + d, slit(0, 0, 7, 18));
        o += v.fz(x + d, 14.4, 3, slit(0, 0, 4, 13));
      }
      return (
        o +
        v.fz(x, 4, 3, slit(0, 0, 6, 16)) +
        v.fx(x - 5, 5, -2, slit(0, 0, 6, 16)) +
        v.fx(x - 5, 14.4, -2, slit(0, 0, 5, 13))
      );
    };
    m += tower(12);
    m += v.fz(
      0,
      0,
      3,
      portal(a, 0, 0, 10 * s, 12 * s, rim, 'round', 5) +
        rose(a, 0, -17 * s, 3.4 * s, 10, win, rim) +
        plate(a, 0, -12.6 * s, 14 * s, 2.4, rim, 0.3),
    );
    m += tower(-12);
    m += v.box(-W, W, 0, 1.4, 3, 6, rim) + v.box(-W + 2, W - 2, -1.4, 0.4, 6, 9, rim);
    const main = v.box(-W - 1, W + 1, -2, 0, -4, 6, darken(st, 0.1)) + m;
    // Wet flagstones, puddles, rain, and pilgrims at the end of their road.
    let front = '';
    for (const [x, y, w] of [
      [96, 226, 40],
      [206, 233, 46],
      [318, 226, 40],
      [370, 236, 30],
    ] as const)
      front += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="4" fill="#b9c8cc" opacity="0.75"/><ellipse cx="${x - 6}" cy="${y - 0.6}" rx="${w * 0.6}" ry="1.8" fill="#f3e8c8" opacity="0.6"/>`;
    const grey = { head: 'hood', pose: 'staff' } as const;
    front += folk(a, [
      [60, 228, 25, 0, { ...grey, cloth: '#7a5f42', trim: '#5e4830' }],
      [78, 231, 26, 1, { ...grey, cloth: '#6a6250', trim: '#4c4638' }],
      [98, 229, 24, 2, { head: 'veil' }],
      [138, 230, 25, 3, { pose: 'raise' }],
      [262, 230, 25, 4, { ...grey, flip: true, cloth: '#8a6a4a', trim: '#5e4830' }],
      [280, 233, 26, 0, { pose: 'bow', flip: true }],
      [346, 226, 23, 1, { ...grey, flip: true }],
    ]);
    front += strokes(
      a,
      Array.from({ length: 90 }, () => {
        const [x, y] = [rnd(a, L, R + 20), rnd(a, T, B)];
        return [x, y, x - 4, y + 13] as const;
      }),
      '#e6eef2',
      0.5,
      0.5,
    );
    return { back, main, front, box: [82, 72, 328, 214], tear: [190, 72, 328, 208] };
  },
};

/** Coimbra: the old cathedral, battlements above a deep doorway, on its steep street in hot sun. */
const seVelha: MonumentArt = {
  setting: 'iberia',
  draw: (a) => {
    const [st, win] = ['#e3bd7c', '#3a2618'];
    const rim = lighten(st, 0.3);
    let back = sky(a, ['#2f7fc0', '#74bbdc', '#d6ead8'], 180);
    back +=
      ridge(a, 176, '#a9bfae', 18, 4) +
      ridge(a, 186, '#a9a860', 14, 5) +
      ground(a, 192, '#cda96c', 'stone');
    for (const [x, y, w, h] of [
      [30, 180, 40, 26],
      [70, 190, 38, 28],
      [364, 178, 40, 24],
      [398, 192, 36, 30],
      [334, 184, 30, 22],
    ] as const)
      back += house(a, x, y + 16, w, h, 11, '#f3ead6', '#c06a44');
    const v = view(a, 190, 216, 4.75, -0.46, 0.13);
    const s = v.s;
    let m = `<path d="M${v.P(13.5, 0, 0).map(f).join(' ')}L${v.P(13.5, 0, -48).map(f).join(' ')}l34 6L${f(v.P(13.5, 0, 0)[0] + 46)} ${f(v.P(13.5, 0, 0)[1] + 8)}Z" fill="#2a1606" opacity="0.28"/>`;
    const battle = (x0: number, x1: number, z0: number, z1: number, y: number, c = st) =>
      v.fz(
        (x0 + x1) / 2,
        y,
        z1,
        merlons(a, (-(x1 - x0) / 2) * s, ((x1 - x0) / 2) * s, 0, 5.4, c, 'point'),
      ) +
      v.fx(
        x1,
        y,
        (z0 + z1) / 2,
        merlons(a, (-(z1 - z0) / 2) * s, ((z1 - z0) / 2) * s, 0, 5.4, darken(c, 0.2), 'point'),
      );
    const hole = (w: number, h: number, y = 0) =>
      `<path d="${archPath(0, y, w, h)}" fill="${win}" stroke="${rim}" stroke-width="0.8"/>`;
    // The body of the church, the crossing lantern, the higher nave.
    m += v.box(-13.5, 13.5, 0, 17, -46, 0, st, '#c98f5a');
    m += v.fx(13.5, 17, -23, merlons(a, -23 * s, 23 * s, 0, 5.4, darken(st, 0.2), 'point'));
    m +=
      v.box(-6, 6, 17, 21.4, -46, 0, st, '#c98f5a') +
      v.fx(6, 21.4, -23, merlons(a, -23 * s, 23 * s, 0, 5, darken(st, 0.2), 'point'));
    m += v.box(-5.4, 5.4, 21.4, 26, -36, -26, st, rim);
    for (const x of [-2.6, 0, 2.6]) m += v.fz(x, 22.6, -26, hole(5, 11));
    for (const z of [-33.4, -31, -28.6]) m += v.fx(5.4, 22.6, z, hole(5, 11));
    m +=
      v.prism(0, -31, 7.8, 26, 29.4, 4, '#c06a44', { r1: 0 }) +
      a.p.line(`M${v.P(0, 29.4, -31).map(f).join(' ')}v-8m-2.4 2.6h4.8`, '#e0b85a', 1.1);
    // The south wall: transept, tall blind arches, narrow windows.
    m +=
      v.box(13.5, 16, 0, 19, -36, -26, st, rim) +
      v.fx(16, 19, -31, merlons(a, -5 * s, 5 * s, 0, 5.4, darken(st, 0.2), 'point'));
    m += v.fx(16, 8, -31, hole(7, 26));
    for (const z of [-42, -20, -13, -6]) {
      m += v.fx(
        13.5,
        3,
        z,
        `<path d="${archPath(0, 0, 21, 56)}" fill="${darken(st, 0.36)}"/>` + hole(4.6, 22, -20),
      );
    }
    m += v.fx(13.5, 0, -23, courses(a, -23 * s, 23 * s, 0, 17 * s, 13, darken(st, 0.2), 0.3));
    // The west front: corner buttresses, and the deep porch with a window as great as the door.
    m +=
      v.fz(0, 0, 0, courses(a, -13.5 * s, 13.5 * s, 0, 17 * s, 13, st, 0.35)) +
      battle(-13.5, 13.5, -0.1, 0, 17);
    for (const x of [-9, 9]) m += v.fz(x, 9, 0, hole(5, 21));
    for (const x of [-12.2, 12.2])
      m +=
        v.box(x - 1.6, x + 1.6, 0, 18.6, -1.6, 1.4, lighten(st, 0.06), rim) +
        v.fz(x, 18.6, 1.4, merlons(a, -1.6 * s, 1.6 * s, 0, 5, st, 'point'));
    m +=
      v.box(-6, 6, 0, 21.4, -1, 3.4, lighten(st, 0.08), rim) +
      battle(-6, 6, -1, 3.4, 21.4, lighten(st, 0.08));
    m += v.fz(
      0,
      0,
      3.4,
      courses(a, -6 * s, 6 * s, 0, 21 * s, 16, st, 0.35) +
        portal(a, 0, 0, 8.6 * s, 9.8 * s, rim, 'round', 6) +
        strokes(a, [[-6 * s, -10.6 * s, 6 * s, -10.6 * s]], darken(st, 0.4), 1.2, 0.9) +
        portal(a, 0, -11.2 * s, 8 * s, 8.6 * s, rim, 'round', 5) +
        `<path d="${archPath(0, -11.2 * s, 4 * s, 6 * s)}" fill="${win}"/>`,
    );
    // Stairs down the steep street, orange trees, washing in the sun.
    const [dx, dy] = v.P(0, 0, 3.4);
    let front = steps(a, dx - 6, B, 108, B - dy, 6, '#e6cda0', 0.62);
    front += grove(a, [
      [30, 226, 44, 'cypress'],
      [48, 232, 54, 'cypress'],
      [352, 232, 36, 'round', '#4f7a34'],
      [388, 236, 40, 'round', '#4f7a34'],
    ]);
    for (const [x, y] of [
      [348, 206],
      [356, 211],
      [384, 207],
      [392, 212],
      [380, 214],
    ] as const)
      front += `<circle cx="${x}" cy="${y}" r="1.9" fill="#ee8f2c" stroke="${INK}" stroke-width="0.3"/>`;
    front += folk(a, [
      [120, 229, 24, 0, { pose: 'spear', head: 'helmet' }],
      [212, 229, 24, 1, { pose: 'spear', head: 'helmet', flip: true }],
      [156, 236, 25, 2, { pose: 'raise' }],
      [172, 234, 25, 3, { head: 'veil' }],
      [262, 226, 23, 4, { pose: 'carry', flip: true }],
      [280, 229, 23, 1, { head: 'veil', flip: true }],
      [84, 228, 23, 3, { pose: 'staff' }],
    ]);
    return { back, main: m, front, box: [116, 68, 322, 218], tear: [180, 72, 322, 214] };
  },
};

/** Venice: Saint Mark's, five domes over five gilded doors, doubled in the flooded square at dusk. */
const stMarks: MonumentArt = {
  setting: 'byzantine',
  draw: (a) => {
    const [st, lead, gold, win] = ['#ead9c0', '#8f9fae', '#e6b542', '#43323a'];
    const hz = 196;
    let back = sky(a, ['#3a4a86', '#a06a9a', '#f09a72', '#fbd394'], hz);
    back += clouds(a, 56, 5, '#f0a48a', 0.6, 44) + glow(a, 60, 178, 80, '#ffd890', 0.8);
    // The doge's palace on the right, the bell tower's brick shaft on the left.
    back +=
      block(a, 366, hz, 92, 74, 0, '#e8b8a0') +
      arcade(a, 366, hz, 92, 17, 8, { kind: 'point', fill: '#5a3a44', rim: '#f8e8d8' });
    back +=
      arcade(a, 366, hz - 20, 92, 16, 14, {
        kind: 'ogee',
        fill: '#5a3a44',
        gap: 0.24,
        rim: '#f8e8d8',
      }) +
      arcade(a, 366, hz - 46, 88, 16, 4, {
        kind: 'point',
        fill: '#5a3a44',
        gap: 0.62,
        rim: '#f8e8d8',
      });
    back += merlons(a, 320, 412, hz - 74, 5, '#f8e8d8', 'point');
    back +=
      block(a, 42, hz, 28, 128, 0, '#b8674c') +
      arcade(a, 42, hz - 106, 24, 17, 4, { fill: '#4a2a2a', rim: '#f0dcc4' });
    for (const x of [33, 42, 51])
      back += strokes(a, [[x, hz - 2, x, hz - 100]], '#7f3f30', 0.8, 0.7);
    back += poly(
      a,
      [
        [26, hz - 128],
        [58, hz - 128],
        [42, hz - 172],
      ],
      '#6f9484',
    );
    const X = 194;
    const cap = (x: number, y: number, r: number, h: number) =>
      drum(a, x, y, r * 0.94, 8, st, { k: 0.16 }) +
      arcade(a, x, y - 0.6, r * 1.7, 6.4, 8, { fill: win, gap: 0.4 }) +
      cupola(a, x, y - 8, r, h, lead, 'half', { ribs: 7, finial: false }) +
      drum(a, x, y - 7 - h, r * 0.2, 4, lead, { k: 0.2 }) +
      cupola(a, x, y - 11 - h, r * 0.25, 7, lead, 'onion', { finial: false }) +
      a.p.line(`M${f(x)} ${f(y - 17 - h)}v-9m-3.4 3.4h6.8`, gold, 1.2);
    let m = cap(X, 92, 23, 24) + cap(X - 56, 98, 21, 23) + cap(X + 56, 98, 21, 23);
    m += block(a, X, 122, 196, 24, 0, darken(st, 0.14)) + cap(X, 116, 27, 27);
    // Upper storey: five great lunettes under ogee crowns with their small spires.
    m += block(a, X, 148, 206, 36, 0, st) + courses(a, X - 103, X + 103, 148, 36, 5, st, 0.25);
    const bays = [
      [-82, 34],
      [-43, 34],
      [0, 42],
      [43, 34],
      [82, 34],
    ] as const;
    for (const [dx, w] of bays) {
      const x = X + dx;
      const h = dx ? 34 : 42;
      m += a.p.shape(archPath(x, 147, w, h + 9, 'ogee'), '#f8eedc', { line: 0.5 });
      m += `<path d="${archPath(x, 147, w * 0.76, h * 0.9)}" fill="${dx ? gold : win}" stroke="${INK}" stroke-width="0.4"/>`;
      if (dx) {
        // Mosaic: gold with a few quiet patterns of colour.
        m +=
          a.p.line(`M${f(x - 8)} 138h16M${f(x - 6)} 131h12M${f(x)} 143v-18`, '#a8452f', 1.3, 0.8) +
          a.p.line(`M${f(x - 9)} 141h18M${f(x - 7)} 134.5h14`, '#3f5fa0', 1.3, 0.8);
      } else m += arcade(a, x, 147, 28, 24, 4, { fill: '#6f5a66', rim: '#f8eedc' });
      const top = 147 - h - 9;
      m += a.p.line(`M${f(x)} ${f(top)}v-6`, gold, 1.4);
      for (let i = 0; i < 4; i++)
        for (const q of [-1, 1])
          m += `<circle cx="${f(x + q * w * (0.42 - i * 0.1))}" cy="${f(top + 25 - i * 6.4)}" r="1.7" fill="#f8eedc" stroke="${INK}" stroke-width="0.3"/>`;
    }
    for (const dx of [-101, -62, -23, 23, 62, 101]) {
      m +=
        block(a, X + dx, 118, 5, 14, 0, '#f8eedc') + pinnacle(a, X + dx, 104, 19, '#f8eedc', 1.2);
    }
    // The gallery with its four bronze horses.
    m +=
      block(a, X, 151, 214, 4, 0, '#f8eedc') +
      a.p.line(
        Array.from({ length: 53 }, (_, i) => `M${f(X - 105 + i * 4.04)} 147v-4`).join(''),
        '#f8eedc',
        1,
      ) +
      a.p.line(`M${X - 106} 143H${X + 106}`, '#f8eedc', 1.1);
    for (const dx of [-14, -5, 5, 14]) m += bronzeHorse(a, X + dx, 147, dx < 0 ? -1 : 1);
    // Lower storey: five deep doorways lined with rows of marble columns.
    m += block(a, X, hz, 210, 45, 0, st);
    for (const [dx, w] of bays) {
      const x = X + dx;
      const h = dx ? 38 : 45;
      m += a.p.shape(archPath(x, hz, w, h), '#f5e6cc', { line: 0.5 });
      m += `<path d="${archPath(x, hz, w * 0.86, h * 0.92)}" fill="#8a6a5c"/><path d="${archPath(x, hz - h * 0.46, w * 0.7, h * 0.38)}" fill="${gold}" stroke="${INK}" stroke-width="0.4"/>`;
      m += a.p.line(
        `M${f(x - w * 0.24)} ${f(hz - h * 0.56)}h${f(w * 0.48)}M${f(x)} ${f(hz - h * 0.5)}v${f(-h * 0.26)}`,
        '#a8452f',
        1.2,
        0.7,
      );
      m += `<path d="${archPath(x, hz, w * 0.3, h * 0.4, 'flat')}" fill="#4a3020"/>`;
      for (const q of [-1, 1])
        m +=
          columns(
            a,
            x + q * w * 0.22,
            x + q * w * 0.42,
            hz - 1,
            h * 0.4,
            3,
            2,
            q > 0 ? '#7fa08c' : '#c98a7a',
            false,
          ) + columns(a, x + q * w * 0.47, x + q * w * 0.47, hz - 1, h * 0.46, 1, 2.6, '#f8eedc');
    }
    // The flooded square.
    let water = waters(a, hz + 1, B, '#7a5f86', 74);
    water += reflect(m, hz + 1, 0.36);
    let life = '';
    for (const [dx] of bays)
      life += glow(a, X + dx, 176, 15, '#ffd36a', 0.7) + glow(a, X + dx, 136, 13, '#ffd36a', 0.45);
    let front =
      poly(
        a,
        [
          [128, 226],
          [306, 220],
          [308, 223],
          [130, 229.4],
        ],
        '#a87a4e',
      ) +
      strokes(
        a,
        [
          [150, 228, 150, 233],
          [206, 226, 206, 231],
          [262, 224, 262, 229],
        ],
        '#5a3a24',
        1.6,
        1,
      );
    front += folk(a, [
      [146, 226, 23, 0, { pose: 'raise' }],
      [172, 225, 23, 2],
      [204, 224, 23, 4, { head: 'veil' }],
      [240, 223, 22, 1, { pose: 'book', flip: true }],
      [282, 221, 22, 3, { pose: 'staff', flip: true }],
    ]);
    front +=
      a.p.shape('M44 216q4 12 18 13H98q12 0 18 -15q-5 7 -14 8H60q-10 0 -16 -6z', '#2f2428') +
      folk(a, [
        [60, 226, 24, 1, { pose: 'staff' }],
        [88, 226, 17, 0, { pose: 'sit' }],
      ]);
    return {
      back: back + water,
      main: m,
      front,
      life,
      box: [86, 56, 302, 197],
      tear: [180, 60, 302, 197],
    };
  },
};

/** One of the four bronze horses. */
function bronzeHorse(a: Art, x: number, y: number, d: number): string {
  return a.p.shape(
    `M${f(x - 3 * d)} ${f(y)}l${0.6 * d} -5l${-0.6 * d} -3q${d} -1.6 ${3 * d} -1.4l${2 * d} -3.4l${2.4 * d} 1.2l${-0.6 * d} 1.6l${-1.4 * d} 0.2l${-0.4 * d} 4l${0.2 * d} 5.4h${-1.2 * d}l${-0.4 * d} -4h${-1.8 * d}l${-0.6 * d} 4.4z`,
    '#c9923a',
    { line: 0.4 },
  );
}

/** Novgorod: the red brick citadel on the Volkhov round the white domes of Holy Wisdom, autumn. */
const novgorodDetinets: MonumentArt = {
  setting: 'slavic',
  draw: (a) => {
    const [brick, white, lead, wood] = ['#b4614a', '#f2ece0', '#7f8f9c', '#7c5a40'];
    let back =
      sky(a, ['#6fa4cc', '#b8d8e2', '#f3efd8'], 178) + clouds(a, 48, 6, '#ffffff', 0.9, 44);
    back +=
      ridge(a, 176, '#9db08c', 7, 7) +
      thicket(a, L, R, 184, 13, '#b98a3a') +
      ground(a, 184, '#9aa35a');
    let m = '';
    const helm = (x: number, y: number, r: number, col: string) =>
      a.p.shape(
        `M${f(x - r * 0.92)} ${f(y)}C${f(x - r * 1.14)} ${f(y - r * 0.9)} ${f(x - r * 0.5)} ${f(y - r * 1.25)} ${f(x)} ${f(y - r * 1.9)}C${f(x + r * 0.5)} ${f(y - r * 1.25)} ${f(x + r * 1.14)} ${f(y - r * 0.9)} ${f(x + r * 0.92)} ${f(y)}Z`,
        col,
      ) +
      `<path d="M${f(x - r * 0.62)} ${f(y - r * 0.3)}Q${f(x - r * 0.7)} ${f(y - r * 0.9)} ${f(x - r * 0.12)} ${f(y - r * 1.5)}Q${f(x - r * 0.4)} ${f(y - r * 0.8)} ${f(x - r * 0.36)} ${f(y - r * 0.3)}Z" fill="#ffffff" opacity="0.4"/>` +
      a.p.line(`M${f(x)} ${f(y - r * 1.9)}v-10m-3 3.4h6m-4.4 3h3`, '#dcae48', 1.1);
    const neck = (x: number, y: number, r: number, h: number) =>
      drum(a, x, y, r, h, white, { k: 0.14 }) +
      arcade(a, x, y - h * 0.16, r * 1.5, h * 0.64, 4, { fill: '#4a4a55', gap: 0.62 });
    // The cathedral: tall plain white walls, five helmet domes and one over its stair tower.
    const cx = 224;
    m +=
      neck(cx - 25, 96, 9, 20) +
      helm(cx - 25, 76, 10.6, lead) +
      neck(cx + 25, 96, 9, 20) +
      helm(cx + 25, 76, 10.6, lead);
    m += neck(cx, 98, 14, 32) + helm(cx, 66, 16, '#e0ad3e');
    m +=
      neck(cx - 34, 102, 9.4, 19) +
      helm(cx - 34, 83, 11, lead) +
      neck(cx + 34, 102, 9.4, 19) +
      helm(cx + 34, 83, 11, lead);
    m += block(a, cx, 186, 98, 82, 14, white);
    for (let i = 0; i < 4; i++) {
      const x = cx - 36.8 + i * 24.5;
      m +=
        a.p.shape(archPath(x, 112, 24.5, 17), white, { line: 0.5 }) +
        a.p.line(archPath(x, 110, 17, 11), '#b9b0a0', 0.8);
      for (const y of [128, 152]) m += `<path d="${archPath(x, y, 5, 15)}" fill="#4a4a55"/>`;
      m += a.p.line(`M${f(x - 12.2)} 186V110`, '#c9c0b0', 2);
    }
    m +=
      block(a, cx - 64, 186, 24, 70, 0, white) +
      arcade(a, cx - 64, 132, 14, 12, 2, { fill: '#4a4a55', gap: 0.6 });
    m += neck(cx - 64, 117, 8, 13) + helm(cx - 64, 104, 9.6, lead);
    // The bell wall, and the roofs of the archbishop's court.
    m +=
      block(a, 332, 186, 44, 40, 6, white) +
      arcade(a, 332, 164, 38, 15, 4, { fill: '#5a5660', gap: 0.44 });
    for (const x of [317.8, 327.2, 336.8, 346.2])
      m += cupola(a, x, 163, 2.8, 5, '#a8843a', 'bell', { finial: false });
    m +=
      gableRoof(a, 332, 146, 48, 9, 6, wood, 'side') +
      block(a, 106, 186, 56, 30, 8, white) +
      gableRoof(a, 106, 156, 60, 15, 8, wood, 'side');
    m += arcade(a, 106, 176, 48, 10, 5, { fill: '#5a5660', gap: 0.6 });
    // The long wall and its towers.
    const wall = (x0: number, x1: number, y: number) => {
      const w = x1 - x0;
      let o =
        block(a, (x0 + x1) / 2, y, w, 27, 0, brick) + courses(a, x0, x1, y, 27, 6, brick, 0.4);
      o += arcade(a, (x0 + x1) / 2, y - 4, w, 12, Math.max(2, Math.round(w / 13)), {
        fill: darken(brick, 0.24),
        gap: 0.3,
      });
      o += strokes(a, [[x0, y - 20, x1, y - 20]], '#ead8c0', 1.1, 0.9);
      let d = '';
      const n = Math.round(w / 7.4);
      for (let i = 0; i < n; i++) {
        const x = x0 + (w * (i + 0.5)) / n;
        d += `M${f(x - 2.4)} ${f(y - 27)}v-7l1.2 -1.8l1.2 1.8l1.2 -1.8l1.2 1.8v7z`;
      }
      return o + a.p.shape(d, brick, { line: 0.4 });
    };
    const tower = (x: number, y: number, w: number, h: number, round = false, gate = false) => {
      let o = round
        ? drum(a, x, y, w / 2, h, brick, { k: 0.14 }) +
          drum(a, x, y - h, w / 2 + 2, 7, brick, { k: 0.14 })
        : block(a, x, y, w, h, 7, brick) + block(a, x, y - h, w + 4, 7, 7, brick);
      o += courses(a, x - w / 2, x + w / 2, y, h, Math.round(h / 5), brick, 0.32);
      for (const u of [0.42, 0.7])
        o += arcade(a, x, y - h * u, w * 0.8, 7, 2, { fill: '#3a201a', gap: 0.7 });
      o += merlons(a, x - w / 2 - 2, x + w / 2 + 2, y - h - 7, 3.4, brick);
      const c = round ? 0 : 3;
      o += cupola(a, x + c, y - h - 9, w * 0.62, h * 0.56, wood, 'cone', {
        ribs: 5,
        finial: false,
      });
      o +=
        block(a, x + c, y - h * 1.47 - 9, 4, 5, 0, wood) +
        a.p.line(`M${f(x + c)} ${f(y - h * 1.47 - 14)}v-9`, INK, 0.9) +
        a.p.shape(`M${f(x + c)} ${f(y - h * 1.47 - 23)}l9 2l-9 3z`, '#b8352b', { line: 0.4 });
      if (gate)
        o +=
          a.p.shape(archPath(x, y, w * 0.5, 20), lighten(brick, 0.3), { line: 0.5 }) +
          `<path d="${archPath(x, y, w * 0.36, 16)}" fill="#3a201a"/>`;
      return o;
    };
    m += wall(38, 170, 202) + wall(170, 294, 203) + wall(294, 384, 202);
    m +=
      tower(40, 205, 25, 44, true) +
      tower(110, 204, 24, 42) +
      tower(180, 206, 28, 46, false, true) +
      tower(280, 206, 24, 42) +
      tower(382, 205, 26, 46, true);
    // The river with its boats, and birches turning gold.
    let front = poly(
      a,
      [
        [L, 203],
        [R, 203],
        [R, 217],
        [L, 215],
      ],
      '#a89a58',
      { line: false },
    );
    front += way(a, 180, 205, 7, 196, 20, '#cbb88a') + waters(a, 215, B, '#4a7a98', 300);
    front +=
      poly(
        a,
        [
          [178, 214],
          [192, 214],
          [198, 230],
          [178, 230],
        ],
        '#a57a4c',
      ) +
      strokes(
        a,
        [
          [179, 218, 193, 218],
          [178, 222, 195, 222],
          [178, 226, 196, 226],
        ],
        '#5a3c22',
        0.6,
        0.9,
      );
    const boat = (x: number, y: number, sail: string) =>
      a.p.line(`M${x} ${y}v-34`, '#5a3c22', 1.5) +
      a.p.shape(`M${x - 14} ${y - 31}h28q4 11 -1 20h-26q-4 -9 -1 -20z`, sail) +
      a.p.line(
        `M${x - 5} ${y - 31}q-2 10 0 20M${x + 5} ${y - 31}q2 10 0 20`,
        darken(sail, 0.35),
        0.6,
      ) +
      a.p.shape(
        `M${x - 28} ${y - 10}q4 10 12 11h32q9 -1 12 -11q-5 5 -14 5h-28q-9 0 -14 -5z`,
        '#7a5030',
      );
    front += boat(92, 232, '#efe3c6') + boat(318, 230, '#c8705a');
    for (const [x, y, h] of [
      [70, 214, 34],
      [352, 214, 34],
      [22, 219, 66],
      [396, 219, 72],
    ] as const)
      front += goldenBirch(a, x, y, h);
    front += folk(a, [
      [186, 226, 20, 0, { pose: 'carry' }],
      [206, 214, 19, 1, { pose: 'raise', flip: true }],
      [168, 213, 19, 2],
      [146, 213, 19, 3, { pose: 'spear', head: 'helmet' }],
      [256, 214, 19, 4, { pose: 'carry', flip: true }],
    ]);
    return { back, main: m, front, box: [28, 36, 396, 205], tear: [160, 36, 320, 180] };
  },
};

/** A birch in October. */
function goldenBirch(a: Art, x: number, y: number, h: number): string {
  let out = a.p.line(
    `M${x} ${y}q${f(h * 0.03)} ${f(-h * 0.4)} 0 ${f(-h * 0.86)}`,
    '#f1ece0',
    h * 0.05,
  );
  out += a.p.line(
    [0.12, 0.24, 0.35].map((t) => `M${f(x - h * 0.02)} ${f(y - h * t)}h${f(h * 0.03)}`).join(''),
    '#3a332c',
    0.8,
  );
  for (let i = 0; i < 34; i++) {
    const t = rnd(a, 0, 1);
    const w = h * 0.23 * Math.sin(Math.PI * (0.14 + t * 0.78));
    const c = ['#e3b23c', '#c98a28', '#f0cc62', '#d9a032'][i % 4]!;
    out += `<ellipse cx="${f(x + rnd(a, -w, w))}" cy="${f(y - h * (0.36 + t * 0.62))}" rx="${f(h * rnd(a, 0.05, 0.09))}" ry="${f(h * rnd(a, 0.035, 0.06))}" fill="${c}"/>`;
  }
  return out;
}

/** The columns, steps, beam and gables of a Doric temple whose front lies at z = 0. */
function doric(
  a: Art,
  v: ReturnType<typeof view>,
  o: {
    w: number;
    l: number;
    n: number;
    m: number;
    h: number;
    st: string;
    roof: string;
    blocks: string;
  },
): { cella: string; shell: string } {
  const { w, l, n, m, h, st } = o;
  const hw = w / 2;
  const d = (w / n) * 0.42;
  const s = v.s;
  let base = '';
  for (let i = 0; i < 3; i++) {
    const e = 2.4 - i * 0.8;
    base += v.box(-hw - e, hw + e, i * 0.55 - 1.65, i * 0.55 - 1.1, -l - e, e, lighten(st, 0.06));
  }
  const col = (x: number, z: number) => {
    const [X, Y] = v.P(x, 0, z);
    const [r, t] = [(d * s) / 2, (d * s * 0.78) / 2];
    const H = h * s;
    let out = a.p.shape(
      `M${f(X - r)} ${f(Y)}L${f(X - t)} ${f(Y - H * 0.93)}H${f(X + t)}L${f(X + r)} ${f(Y)}Z`,
      st,
      { line: 0.4 },
    );
    out += `<path d="M${f(X + r * 0.25)} ${f(Y)}L${f(X + t * 0.25)} ${f(Y - H * 0.93)}H${f(X + t)}L${f(X + r)} ${f(Y)}Z" fill="#2a1a10" opacity="0.26"/>`;
    out += a.p.line(
      [-0.55, -0.12, 0.3, 0.68]
        .map((q) => `M${f(X + r * q)} ${f(Y - 1)}L${f(X + t * q)} ${f(Y - H * 0.92)}`)
        .join(''),
      darken(st, 0.4),
      0.45,
      0.6,
    );
    out += a.p.shape(
      `M${f(X - t)} ${f(Y - H * 0.93)}L${f(X - r * 1.24)} ${f(Y - H * 0.97)}H${f(X + r * 1.24)}L${f(X + t)} ${f(Y - H * 0.93)}Z`,
      st,
      { line: 0.35 },
    );
    return (
      out +
      `<rect x="${f(X - r * 1.3)}" y="${f(Y - H)}" width="${f(r * 2.6)}" height="${f(H * 0.03)}" fill="${lighten(st, 0.2)}" stroke="${INK}" stroke-width="0.35"/>`
    );
  };
  // The walls within, seen between the columns.
  const cella = base + v.box(-hw * 0.64, hw * 0.64, 0, h, -l + 7, -6.4, darken(st, 0.34));
  let c = '';
  const zs = Array.from({ length: m }, (_, i) => -l + d * 0.6 + ((l - d * 1.2) * i) / (m - 1));
  for (const z of zs) c += col(hw - d * 0.6, z);
  for (let i = 0; i < n; i++) c += col(-hw + d * 0.6 + ((w - d * 1.2) * i) / (n - 1), -d * 0.6);
  // Beam, frieze of three-grooved blocks, cornice, roof and gable.
  const beam = h * 0.31;
  c += v.box(-hw, hw, h, h + beam, -l, 0, st);
  const frieze = (len: number, k: number) => {
    let g = plate(a, 0, (-beam * s) / 2, len * s, (beam * s) / 2, o.blocks, 0.3);
    let t = '';
    for (let i = 0; i <= k; i++) {
      const x = (i / k - 0.5) * (len - 0.9) * s;
      g += plate(
        a,
        x,
        (-beam * s) / 2,
        len * s * (0.36 / k),
        (beam * s) / 2,
        lighten(st, 0.12),
        0.25,
      );
      t += `M${f(x)} ${f(-beam * s * 0.52)}v${f(-beam * s * 0.4)}`;
    }
    return g + a.p.line(t, darken(st, 0.5), 0.6, 0.8);
  };
  c += v.fz(0, h, 0, frieze(w, (n - 1) * 2)) + v.fx(hw, h, -l / 2, frieze(l, (m - 1) * 2));
  const y1 = h + beam;
  c += v.roofZ(-hw - 0.7, hw + 0.7, -l - 0.6, 0.6, y1 + 0.5, w * 0.125, o.roof, st);
  c += v.fz(0, y1, 0.7, plate(a, 0, 0, (w + 1.6) * s, 0.5 * s, lighten(st, 0.2)));
  c += v.fx(hw + 0.7, y1, -l / 2, plate(a, 0, 0, (l + 1.2) * s, 0.5 * s, lighten(st, 0.12)));
  return { cella, shell: c };
}

/** Athens: the Parthenon as a church of the Virgin, its marble roof whole, high noon over the sea. */
const parthenon: MonumentArt = {
  setting: 'byzantine',
  draw: (a) => {
    const [st, roof] = ['#f1e4c6', '#c98a63'];
    let back =
      sky(a, ['#1f66b4', '#5aa6d8', '#cfe9ec'], 158) + clouds(a, 40, 3, '#ffffff', 0.85, 20);
    back += peaks(a, 160, '#8fa6bf', [
      [44, 30, 70],
      [120, 20, 60],
      [380, 34, 80],
    ]);
    back +=
      waters(a, 156, 190, '#2f7fb4') +
      ridge(a, 178, '#a9ab7c', 9, 5) +
      ground(a, 184, '#d8c396', 'stone');
    // The small temple with its porch across the rock.
    back +=
      block(a, 42, 190, 38, 22, 10, '#eadcbc') +
      gableRoof(a, 42, 168, 42, 7, 10, roof, 'side') +
      columns(a, 26, 58, 190, 18, 5, 2.4, '#f6ecd6');
    const v = view(a, 144, 209, 4.05, -0.52, 0.13);
    const t = doric(a, v, { w: 31, l: 68, n: 8, m: 17, h: 11, st, roof, blocks: '#a8c0c8' });
    let m = shadow(a, 230, 206, 200, 40, 0.2) + t.cella;
    // The church door behind the columns, with a lamp within.
    m += v.fz(
      0,
      0,
      -6.4,
      a.p.shape(archPath(0, 0, 5.6 * v.s, 9 * v.s, 'flat'), '#5a3a22') +
        a.p.line(archPath(0, 0, 6.4 * v.s, 9.5 * v.s, 'flat'), '#f5ead0', 1.6),
    );
    m += t.shell;
    // Worn carving in the gable, and the cross of the church above it.
    let g = '';
    for (let i = -6; i <= 6; i++) {
      const h = (6.8 - Math.abs(i)) * 1.55;
      if (h < 1.6 || i === 0) continue;
      g += a.p.shape(
        `M${f(i * 6.4 - 2)} 0q-1 ${f(-h * 0.6)} 1 ${f(-h)}q2.6 -1 3 ${f(h * 0.5)}l0.6 ${f(h * 0.5)}z`,
        '#fbf3df',
        { line: 0.35 },
      );
    }
    m += v.fz(0, 15.1, 0.8, g);
    m += a.p.line(`M${v.P(0, 19, 0.6).map(f).join(' ')}v-11m-3.4 3.6h6.8`, '#d8a83c', 1.5);
    const life = glow(a, ...v.P(0, 5, -6), 16, '#ffc865', 0.6);
    // Bare rock, fallen drums, olives and visitors come far to pray.
    let front = '';
    for (const [x, y, r] of [
      [52, 224, 8],
      [68, 229, 7],
      [330, 222, 8],
    ] as const)
      front += drum(a, x, y, r, 7, st, { k: 0.34 });
    front += olive(a, 26, 224, 40) + olive(a, 388, 222, 46) + olive(a, 362, 230, 34);
    front += folk(a, [
      [112, 226, 23, 0, { pose: 'staff', cloth: '#6a2050', trim: '#e0b84c', head: 'crown' }],
      [96, 224, 21, 1, { pose: 'spear', head: 'helmet' }],
      [82, 226, 21, 2, { pose: 'spear', head: 'helmet' }],
      [
        138,
        222,
        20,
        3,
        { pose: 'offer', flip: true, head: 'hood', cloth: '#3a3430', trim: '#3a3430' },
      ],
      [224, 226, 21, 4, { head: 'veil' }],
      [240, 228, 21, 1, { pose: 'raise', flip: true }],
      [296, 226, 20, 3, { pose: 'staff', flip: true }],
    ]);
    return { back, main: m, front, life, box: [84, 96, 344, 214], tear: [170, 96, 344, 212] };
  },
};

/** An old olive tree: a knotted trunk under grey-green leaves. */
function olive(a: Art, x: number, y: number, h: number, leaf = '#7d8f62'): string {
  let out = a.p.shape(
    `M${f(x - h * 0.09)} ${f(y)}q${f(h * 0.05)} ${f(-h * 0.2)} ${f(-h * 0.06)} ${f(-h * 0.42)}l${f(h * 0.1)} ${f(-h * 0.02)}l${f(h * 0.05)} ${f(h * 0.12)}l${f(h * 0.07)} ${f(-h * 0.2)}l${f(h * 0.09)} ${f(h * 0.02)}q${f(-h * 0.1)} ${f(h * 0.26)} ${f(-h * 0.03)} ${f(h * 0.5)}z`,
    '#6f5a44',
    { line: 0.5 },
  );
  for (const [dx, dy, r] of [
    [-0.24, 0.52, 0.2],
    [0.22, 0.55, 0.22],
    [-0.02, 0.72, 0.25],
    [-0.18, 0.74, 0.17],
    [0.2, 0.78, 0.17],
  ] as const) {
    out += `<ellipse cx="${f(x + dx * h)}" cy="${f(y - dy * h)}" rx="${f(r * h)}" ry="${f(r * h * 0.72)}" fill="${darken(leaf, 0.12)}" stroke="${INK}" stroke-width="0.4"/><ellipse cx="${f(x + dx * h - r * h * 0.24)}" cy="${f(y - dy * h - r * h * 0.24)}" rx="${f(r * h * 0.55)}" ry="${f(r * h * 0.32)}" fill="${lighten(leaf, 0.26)}" opacity="0.8"/>`;
  }
  return out;
}

/** Agrigento: the golden temple on its ridge above the sea, almond trees in flower, early morning. */
const templeOfConcord: MonumentArt = {
  setting: 'byzantine',
  draw: (a) => {
    const st = '#dfa35c';
    let back =
      sky(a, ['#8fb4d8', '#d8dce4', '#fbdcc0', '#fdeccb'], 172) +
      sunDisc(a, 74, 128, 11, '#ffe2a0');
    back += clouds(a, 62, 4, '#fff1e2', 0.8, 34) + waters(a, 164, 196, '#6aa4bc', 74);
    back +=
      ridge(a, 184, '#a9b07a', 7, 5) + ridge(a, 196, '#b7a765', 8, 4) + ground(a, 204, '#c49f5a');
    // The ridge of soft yellow rock.
    const rock =
      a.p.shape('M46 208l26 -9l50 -4h200l40 6l28 9l12 14l-20 8H46l-22 -12z', '#cfa05e', {
        line: 0.6,
      }) +
      strokes(
        a,
        [
          [84, 212, 150, 208],
          [120, 222, 210, 217],
          [240, 212, 330, 216],
          [260, 224, 360, 222],
          [190, 209, 216, 226],
          [300, 206, 312, 224],
        ],
        '#8f6530',
        0.8,
        0.7,
      );
    const v = view(a, 160, 203, 7.7, -0.42, 0.1);
    const t = doric(a, v, {
      w: 17,
      l: 39.4,
      n: 6,
      m: 13,
      h: 6.8,
      st,
      roof: '#b9794c',
      blocks: '#cf9450',
    });
    let m = t.cella;
    // The arches the church builders cut through the walls within.
    for (const z of [-30, -26, -22, -18, -14, -10])
      m += v.fx(17 * 0.32, 0.4, z, `<path d="${archPath(0, 0, 11, 28)}" fill="#6a4020"/>`);
    m += v.fz(0, 0, -6.4, `<path d="${archPath(0, 0, 24, 38, 'flat')}" fill="#4a2c18"/>`);
    m += t.shell;
    let front = '';
    for (const [x, y, h] of [
      [40, 230, 74],
      [82, 236, 46],
      [382, 230, 82],
      [336, 236, 48],
    ] as const)
      front += almond(a, x, y, h);
    front += thicket(a, 150, 214, 236, 7, '#7f9450') + thicket(a, 262, 306, 237, 6, '#8a9c56');
    front += folk(a, [
      [232, 230, 22, 0, { pose: 'raise', flip: true }],
      [246, 232, 22, 1, { head: 'veil', flip: true }],
      [120, 229, 21, 3, { pose: 'staff' }],
    ]);
    // Goats on the slope.
    for (const [x, y, d] of [
      [172, 226, 1],
      [188, 230, -1],
      [276, 228, 1],
    ] as const)
      front += goat(a, x, y, d);
    return {
      back: back + rock,
      main: m,
      front,
      box: [88, 96, 336, 206],
      tear: [180, 96, 336, 206],
    };
  },
};

/** An almond tree in blossom. */
function almond(a: Art, x: number, y: number, h: number): string {
  let out = a.p.line(
    `M${x} ${y}q${f(h * 0.06)} ${f(-h * 0.3)} ${f(-h * 0.02)} ${f(-h * 0.5)}M${f(x + h * 0.03)} ${f(y - h * 0.32)}q${f(h * 0.1)} ${f(-h * 0.14)} ${f(h * 0.2)} ${f(-h * 0.22)}M${f(x)} ${f(y - h * 0.44)}q${f(-h * 0.1)} ${f(-h * 0.1)} ${f(-h * 0.22)} ${f(-h * 0.14)}`,
    '#5a4034',
    h * 0.045,
  );
  for (let i = 0; i < 26; i++) {
    const t = a.r() * Math.PI * 2;
    const q = Math.sqrt(a.r()) * h * 0.34;
    const r = h * rnd(a, 0.05, 0.09);
    out += `<circle cx="${f(x + Math.cos(t) * q * 1.05)}" cy="${f(y - h * 0.68 + Math.sin(t) * q * 0.8)}" r="${f(r)}" fill="${['#fbe6ea', '#f6cfd8', '#fff6f4', '#eeb4c4'][i % 4]}" stroke="#a86a7c" stroke-width="0.3"/>`;
  }
  return out;
}

function goat(a: Art, x: number, y: number, d: number): string {
  return a.p.shape(
    `M${x - 6 * d} ${y}v-6q${-1 * d} -4 ${2 * d} -4.4h${6 * d}l${2 * d} -3.6l${-0.6 * d} -2.6l${1.6 * d} 1.6l${2.4 * d} 1.6l${-0.4 * d} 1.6l${-1.8 * d} 0.2l${-1 * d} 4.4v7.2h${-1.2 * d}v-5h${-5 * d}v5z`,
    '#efe6d6',
    { line: 0.45 },
  );
}

/** Stonehenge: the ancient ring on its plain, low winter sun between the stones, sheep and frost. */
const stonehenge: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const hz = 166;
    let back =
      sky(a, ['#4a5a8c', '#a9809c', '#f2a272', '#fcd98e'], hz) +
      sunDisc(a, 246, 148, 13, '#ffe49a');
    back += clouds(a, 58, 5, '#d98f86', 0.6, 40) + clouds(a, 104, 4, '#f6b884', 0.7, 24);
    back += ridge(a, hz + 1, '#8f7f86', 6, 4) + ground(a, hz + 2, '#8f9a5e');
    for (const [x, w, h] of [
      [58, 24, 9],
      [92, 18, 7],
      [356, 26, 10],
    ] as const)
      back += a.p.shape(
        `M${x - w} ${hz + 3}Q${x} ${hz + 3 - h * 2} ${x + w} ${hz + 3}Z`,
        '#7f8458',
        { line: false },
      );
    // The round bank and ditch.
    back += `<ellipse cx="212" cy="202" rx="226" ry="34" fill="#a3ac74"/><ellipse cx="212" cy="203" rx="212" ry="30" fill="#7d874e"/><ellipse cx="212" cy="203" rx="203" ry="28" fill="#99a364"/>`;
    const [cx, cy, X, Y] = [212, 200, 124, 17];
    const col = ['#8d8a88', '#9c958c', '#83827f', '#a39a8e'];
    /** One standing stone: rough sides, lit rim towards the sun, a long shadow to the viewer. */
    const stone = (x: number, y: number, w: number, h: number, i: number, lean = 0) => {
      const j = (q: number) => rnd(a, -q, q);
      const c = col[i % 4]!;
      const [l, r] = [x - w / 2, x + w / 2];
      const pts: Pt[] = [
        [l + j(0.8), y],
        [l - 0.6 + j(0.8) + lean * 0.4, y - h * 0.4],
        [l + 0.8 + j(0.6) + lean, y - h * 0.96],
        [l + w * 0.4 + lean, y - h - 0.6],
        [r - 1 + j(0.6) + lean, y - h * 0.97],
        [r + 0.4 + j(0.8) + lean * 0.4, y - h * 0.5],
        [r + j(0.8), y + 0.8],
      ];
      const sx = (x - 246) * 0.32;
      let out = poly(
        a,
        [
          [l, y],
          [r, y],
          [r + sx + 2, y + h * 0.36],
          [l + sx - 2, y + h * 0.36],
        ],
        '#2f2a2c',
        { line: false, op: 0.24 },
      );
      out += poly(a, pts, c, { line: 0.6 });
      out += poly(
        a,
        x < 246
          ? [pts[4]!, pts[5]!, pts[6]!, [r - w * 0.24, y], [r - w * 0.2 + lean, y - h * 0.96]]
          : [pts[2]!, pts[1]!, pts[0]!, [l + w * 0.24, y], [l + w * 0.2 + lean, y - h * 0.96]],
        '#f3b987',
        { line: false, op: 0.6 },
      );
      out += strokes(
        a,
        Array.from({ length: 4 }, () => {
          const [px, py] = [x + j(w * 0.3), y - h * rnd(a, 0.15, 0.85)];
          return [px, py, px + j(2), py + h * 0.11] as const;
        }),
        '#3a3436',
        0.6,
        0.6,
      );
      return out + `<path d="M${f(l)} ${f(y + 0.6)}q${f(w / 2)} -4 ${f(w)} 0z" fill="#7f8a4c"/>`;
    };
    const slab = (x0: number, y0: number, x1: number, y1: number, h: number, i: number) => {
      const pts: Pt[] = [
        [x0 - 3, y0 - 0.4],
        [x1 + 3, y1 - 0.2],
        [x1 + 2.4, y1 - h],
        [(x0 + x1) / 2, (y0 + y1) / 2 - h - 0.8],
        [x0 - 2.6, y0 - h + 0.4],
      ];
      return (
        poly(a, pts, col[(i + 1) % 4]!, { line: 0.6 }) +
        strokes(a, [[x0 - 1.6, y0 - h + 1.2, x1 + 1.6, y1 - h + 1.2]], '#f6cda0', 1.1, 0.8)
      );
    };
    const ring = (deg: number): Pt => [
      cx + Math.sin((deg * Math.PI) / 180) * X,
      cy - Math.cos((deg * Math.PI) / 180) * Y,
    ];
    let m = '';
    // The far side of the outer ring, broken by gaps.
    const far: (readonly [number, number, boolean])[] = [
      [-84, 40, false],
      [-70, 41, true],
      [-57, 41, false],
      [-32, 36, false],
      [-20, 39, true],
      [-8, 39, false],
      [30, 38, true],
      [43, 38, true],
      [56, 39, false],
      [82, 30, false],
    ];
    const at = (t: number, h: number): Pt => [ring(t)[0], ring(t)[1] - h];
    far.forEach(([t, h], i) => (m += stone(...ring(t), 13, h, i, i === 9 ? 3 : 0)));
    far.forEach(([t, h, lintel], i) => {
      if (lintel)
        m += slab(
          at(t, h)[0] - 5,
          at(t, h)[1],
          at(far[i + 1]![0], h)[0] + 5,
          at(far[i + 1]![0], far[i + 1]![1])[1],
          7,
          i,
        );
    });
    // The bluestones, small and upright, before the five great gateways.
    for (const [x, y, h] of [
      [150, 200, 13],
      [184, 197, 14],
      [212, 196, 15],
      [240, 197, 13],
      [276, 200, 14],
    ] as const)
      m += stone(x, y, 6, h, Math.round(x));
    const gate = (x: number, y: number, h: number, i: number, gap = 18) =>
      stone(x - gap / 2 - 3, y, 14, h, i) +
      stone(x + gap / 2 + 3, y, 14, h, i + 1) +
      slab(x - gap / 2 - 8, y - h, x + gap / 2 + 8, y - h, 9, i);
    m += gate(172, 203, 58, 1) + gate(300, 203, 56, 3, 16);
    m += stone(236 - 12, 201, 15, 72, 0) + stone(236 + 34, 202, 13, 30, 2, 9);
    // Near side: a few standing, others long fallen in the grass.
    for (const [x, y, w, h, i] of [
      [102, 211, 16, 48, 2],
      [128, 215, 16, 49, 0],
      [328, 212, 16, 47, 1],
    ] as const)
      m += stone(x, y, w, h, i);
    m += slab(98, 163, 131, 166, 8, 1);
    for (const [x, y, w, i] of [
      [198, 217, 42, 0],
      [266, 214, 38, 2],
      [358, 208, 30, 3],
    ] as const)
      m +=
        a.p.shape(
          `M${x - w / 2} ${y}q2 -9 9 -9.6h${w * 0.56}q9 1 10 7.6l-3 4h${-w * 0.84}z`,
          col[i]!,
          { line: 0.6 },
        ) + strokes(a, [[x - w * 0.3, y - 8.4, x + w * 0.3, y - 8.4]], '#f3b987', 1.3, 0.7);
    // Sheep, their shepherd, and two travellers wondering.
    let front = '';
    for (const [x, y, d] of [
      [60, 224, 1],
      [76, 229, 1],
      [92, 223, -1],
      [112, 231, 1],
      [48, 233, -1],
      [286, 229, -1],
      [304, 233, 1],
    ] as const)
      front += sheep(a, x, y, d);
    front += folk(a, [
      [32, 228, 25, 5, { pose: 'staff' }],
      [352, 228, 25, 0, { pose: 'raise', flip: true }],
      [368, 230, 25, 1, { pose: 'staff', flip: true }],
    ]);
    front += mist(a, 188, 16, '#ffdcb4', 0.22);
    m = `<g transform="translate(-55.1 -56.2) scale(1.26)">${m}</g>`;
    return { back, main: m, front, box: [52, 92, 384, 218], tear: [160, 96, 384, 214] };
  },
};

function sheep(a: Art, x: number, y: number, d: number): string {
  return (
    a.p.line(
      `M${x - 4} ${y}v-4M${x - 1.6} ${y}v-4M${x + 3} ${y}v-4M${x + 5} ${y}v-4`,
      '#2f2824',
      1.1,
    ) +
    a.p.shape(
      `M${x - 7} ${y - 6}q-1 -5 4 -5.4q3 -2.4 6 0q5 0 4.4 5q0 4 -4 3.8h-7q-3.4 0.2 -3.4 -3.4z`,
      '#f1e9da',
      { line: 0.45 },
    ) +
    a.p.shape(
      `M${x + 6 * d} ${y - 10}q${4 * d} -0.6 ${5 * d} 3q${-1 * d} 2.4 ${-4 * d} 1.4z`,
      '#3f3630',
      { line: 0.35 },
    )
  );
}

/** Kraków: Wawel's brick palace, walls and cathedral towers on their white cliff, by moonlight. */
const wawelCastle: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [brick, stone, tile, cop, win] = ['#a85f4a', '#cfc6b4', '#8a4438', '#5f8f80', '#2a2028'];
    let back =
      sky(a, ['#101a3c', '#26376a', '#5a6a98', '#a99bb0'], 190) +
      stars(a, 80, 120) +
      moon(a, 74, 52, 15);
    back +=
      clouds(a, 92, 4, '#6a78a4', 0.5, 30) +
      ridge(a, 190, '#3f4f74', 16, 5) +
      ridge(a, 200, '#37506a', 8, 7);
    for (const [x, w, h] of [
      [28, 24, 14],
      [54, 22, 18],
      [388, 26, 16],
      [364, 22, 12],
    ] as const)
      back += house(a, x, 214, w, h, 12, '#8f86a0', '#54405a');
    // The limestone hill with the mouth of the dragon's den.
    let m = '';
    const hill: Pt[] = [
      [66, 215],
      [78, 192],
      [92, 170],
      [104, 158],
      [330, 156],
      [346, 172],
      [356, 194],
      [372, 215],
    ];
    const rock =
      poly(a, hill, '#b9b2a8') +
      strokes(
        a,
        [
          [92, 176, 98, 204],
          [116, 170, 112, 198],
          [140, 176, 146, 206],
          [172, 172, 168, 194],
          [204, 178, 208, 208],
          [236, 172, 230, 200],
          [266, 178, 272, 206],
          [296, 172, 292, 198],
          [324, 176, 332, 206],
          [104, 188, 128, 184],
          [152, 192, 184, 187],
          [214, 192, 250, 188],
          [280, 190, 316, 186],
        ],
        '#5f5a62',
        0.9,
        0.7,
      ) +
      thicket(a, 84, 150, 178, 9, '#3f5a44') +
      thicket(a, 246, 340, 180, 9, '#3f5a44') +
      thicket(a, 70, 122, 214, 9, '#33503e') +
      thicket(a, 262, 372, 214, 10, '#33503e') +
      `<path d="M182 213q0 -17 13 -18q14 1 13 18z" fill="#1c1720"/>`;
    const slit = (x: number, y: number, w = 4, h = 9, k: ArchKind = 'point') =>
      `<path d="${archPath(x, y, w, h, k)}" fill="${win}" stroke="${stone}" stroke-width="0.6"/>`;
    const spire = (x: number, y: number, w: number, h: number, col: string) =>
      poly(
        a,
        [
          [x - w / 2, y],
          [x + w / 2, y],
          [x, y - h],
        ],
        col,
      ) +
      poly(
        a,
        [
          [x + w * 0.1, y],
          [x + w / 2, y],
          [x, y - h],
        ],
        darken(col, 0.3),
        { line: false },
      ) +
      a.p.line(`M${f(x)} ${f(y - h)}v-6`, '#d8b45c', 1);
    const tower = (
      x: number,
      y: number,
      w: number,
      h: number,
      col: string,
      sp: number,
      roof: string,
      d = 6,
    ) => {
      let o =
        block(a, x, y, w, h, d, col) +
        courses(a, x - w / 2, x + w / 2, y, h, Math.round(h / 6), col, 0.3);
      o += plate(a, x, y - h, w + 3, 2.4, stone);
      for (let i = 1; i < 4; i++)
        o += slit(x - w * 0.2, y - h * (i / 4) + 4) + slit(x + w * 0.2, y - h * (i / 4) + 4);
      o += spire(x + d * 0.3, y - h - 2, w + 5, sp, roof);
      for (const q of [-1, 1]) o += pinnacle(a, x + (q * w) / 2, y - h - 1, sp * 0.32, stone, 1.1);
      return o;
    };
    // The cathedral, left: a long roof between its three towers.
    m += tower(196, 158, 17, 58, brick, 30, cop);
    m += block(a, 160, 158, 70, 32, 8, brick) + gableRoof(a, 160, 126, 74, 17, 8, cop, 'side');
    for (const x of [134, 148, 162, 176])
      m += slit(x, 152, 7, 20) + plate(a, x + 7, 158, 2.6, 30, stone);
    m += tower(122, 159, 19, 70, brick, 40, cop) + tower(152, 160, 14, 42, stone, 20, cop, 4);
    m +=
      gableFront(a, 172, 160, 20, 26, 16, stone) +
      rose(a, 172, 134, 5, 8, win, '#efe6d2') +
      `<path d="${archPath(172, 160, 6, 12, 'point')}" fill="${win}"/>`;
    // The palace, right: brick halls with stepped gables, a stone tower, the corner tower on the brow.
    const gableHall = (x: number, w: number, h: number, g: number) => {
      let o =
        block(a, x, 159, w, h, 10, brick) +
        courses(a, x - w / 2, x + w / 2, 159, h, 6, brick, 0.3) +
        gableRoof(a, x, 159 - h, w, g, 10, tile);
      let d = `M${f(x - w / 2)} ${f(159 - h)}`;
      const n = 5;
      for (let i = 1; i <= n; i++)
        d += `V${f(159 - h - (g * i) / n - 2)}H${f(x - w / 2 + (w / 2 - 2) * (i / n))}`;
      for (let i = n; i >= 1; i--)
        d += `H${f(x + w / 2 - (w / 2 - 2) * (i / n))}V${f(159 - h - (g * (i - 1)) / n)}`;
      o += a.p.shape(`${d}Z`, brick);
      for (let i = 0; i < 3; i++)
        for (const y of [152, 136]) o += slit(x + (i - 1) * w * 0.28, y, 5, 10);
      return (
        o +
        slit(x, 159 - h - 1, 4, 11) +
        slit(x - w * 0.18, 159 - h - 1, 3, 7) +
        slit(x + w * 0.18, 159 - h - 1, 3, 7)
      );
    };
    m +=
      tower(240, 158, 20, 60, stone, 20, tile) +
      gableHall(224, 30, 34, 22) +
      gableHall(262, 34, 40, 24);
    m += block(a, 304, 160, 44, 34, 8, stone) + gableRoof(a, 304, 126, 48, 16, 8, tile, 'side');
    for (let i = 0; i < 4; i++)
      for (const y of [154, 140]) m += slit(289 + i * 10, y, 5, 9, 'flat');
    m += tower(330, 164, 20, 62, brick, 24, tile);
    // The wall along the brow.
    for (const [x0, x1, y] of [
      [96, 200, 170],
      [200, 344, 171],
    ] as const)
      m +=
        block(a, (x0 + x1) / 2, y, x1 - x0, 13, 0, brick) +
        courses(a, x0, x1, y, 13, 3, brick, 0.4) +
        merlons(a, x0, x1, y - 13, 3.6, brick);
    for (const [x, y] of [
      [98, 176],
      [208, 176],
      [286, 176],
    ] as const)
      m +=
        drum(a, x, y, 9, 26, brick, { k: 0.18 }) +
        slit(x, y - 10, 3, 8, 'flat') +
        cupola(a, x, y - 26, 11, 17, tile, 'cone', { ribs: 3, finial: '#d8b45c' });
    let life = '';
    for (const [x, y] of [
      [262, 148],
      [253, 132],
      [271, 132],
      [224, 148],
      [289, 150],
      [309, 150],
      [319, 136],
      [148, 144],
      [172, 134],
      [240, 118],
      [330, 124],
    ] as const)
      life +=
        glow(a, x, y, 9, '#ffbf55', 0.95) +
        `<rect x="${x - 1.8}" y="${y - 4}" width="3.6" height="7" fill="#ffdc8a"/>`;
    // The Vistula under the moon, a raft and a ferry.
    let front = waters(a, 214, B, '#2c3f6c', 74);
    front += `<g opacity="0.22">${reflect(poly(a, hill, '#b9b2a8'), 215, 1)}</g>`;
    front +=
      a.p.shape('M236 230h56l5 -5h-66z', '#3f2c26') +
      a.p.line('M252 225v-18', '#3f2c26', 1.4) +
      folk(a, [
        [284, 227, 21, 1, { pose: 'staff', flip: true }],
        [266, 227, 20, 3],
      ]);
    life +=
      glow(a, 252, 206, 18, '#ffb84a', 0.9) + `<circle cx="252" cy="206" r="2" fill="#ffe9a8"/>`;
    front += folk(a, [
      [114, 221, 20, 0, { pose: 'staff' }],
      [128, 222, 20, 2],
    ]);
    front += `<rect x="${L}" y="${T}" width="${R - L}" height="${B - T}" fill="#14204c" opacity="0.2"/>`;
    return {
      back: back + rock,
      main: m,
      front,
      life,
      box: [90, 46, 348, 176],
      tear: [200, 60, 348, 172],
    };
  },
};

/** London: the White Tower over the Thames on a grey morning, mist on the water, ravens about. */
const whiteTower: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [st, cap, win] = ['#e4dfd0', '#7d8790', '#33302f'];
    const rim = '#f8f4e8';
    let back =
      sky(a, ['#8d9aa6', '#b9c2c6', '#e3dfd2'], 182) +
      clouds(a, 46, 6, '#dfe3e2', 0.8, 44) +
      clouds(a, 92, 5, '#a3aeb6', 0.5, 40);
    back += glow(a, 330, 96, 60, '#fff7e0', 0.6) + ridge(a, 180, '#a4b0a8', 8, 6);
    for (const [x, w, h] of [
      [30, 28, 16],
      [60, 26, 20],
      [88, 24, 14],
      [362, 28, 18],
      [392, 30, 22],
    ] as const)
      back += house(a, x, 198, w, h, 14, '#cbb995', '#a08a5c', '#5f4a36');
    back += ground(a, 192, '#8c9a6a') + mist(a, 188, 22, '#eef0ea', 0.7);
    const v = view(a, 196, 207, 3.98, -0.44, 0.13);
    const s = v.s;
    let m = shadow(a, 220, 206, 170, 40, 0.16);
    const hole = (w: number, h: number, u = 0, y = 0) =>
      `<path d="${archPath(u, y, w, h)}" fill="${win}" stroke="${rim}" stroke-width="0.9"/>`;
    const turret = (x: number, z: number, round = false) => {
      const [X, Y] = v.P(x, 27, z);
      if (round)
        return (
          drum(a, X, Y, 3.2 * s, 8.4 * s, st, { k: v.k }) +
          `<rect x="${f(X - 2)}" y="${f(Y - 5.6 * s)}" width="4" height="10" fill="${win}"/>` +
          cupola(a, X, Y - 8.4 * s, 3.5 * s, 5 * s, cap, 'cone', { finial: '#d8b45c' })
        );
      let o =
        v.box(x - 2.8, x + 2.8, 27, 35, z - 2.8, z + 2.8, st) +
        v.fz(x, 30, z + 2.8, hole(5, 14)) +
        v.fx(x + 2.8, 30, z, hole(5, 14));
      o +=
        v.fz(x, 35, z + 2.8, merlons(a, -2.8 * s, 2.8 * s, 0, 3.4, st)) +
        v.prism(x, z, 3.7, 35, 40.4, 4, cap, { r1: 0 });
      const [tx, ty] = v.P(x, 40.4, z);
      return (
        o +
        a.p.line(`M${f(tx)} ${f(ty)}v-10`, '#4a4038', 1) +
        a.p.shape(`M${f(tx)} ${f(ty - 10)}q5 -2.4 9 0q-3 1.6 0 4q-5 -1.4 -9 1z`, '#b8352b', {
          line: 0.4,
        })
      );
    };
    m += turret(-15.4, -30) + turret(15.4, -30, true);
    m += v.box(-18, 18, 0, 27, -32.5, 0, st, '#8f9498');
    m +=
      v.fx(18, 0, -16.2, courses(a, -16.2 * s, 16.2 * s, 0, 27 * s, 20, darken(st, 0.18), 0.3)) +
      v.fz(0, 0, 0, courses(a, -18 * s, 18 * s, 0, 27 * s, 20, st, 0.4));
    // The chapel's rounded end swells from the corner.
    const [ax, ay] = v.P(18, 0, -5.4);
    const apse =
      drum(a, ax, ay, 5.6 * s, 27 * s, st, { k: v.k }) +
      courses(a, ax - 5.6 * s, ax + 5.6 * s, ay + 2, 27 * s, 20, st, 0.26) +
      arcade(a, ax, ay - 15.4 * s, 9 * s, 4.4 * s, 3, { fill: win, gap: 0.6, rim }) +
      arcade(a, ax, ay - 7.6 * s, 9 * s, 3 * s, 3, { fill: win, gap: 0.76, rim });
    const front1 = [-13.4, -4.6, 4.6, 13.4];
    for (const x of [-9, 0, 9]) m += v.box(x - 0.8, x + 0.8, 0, 26, 0, 0.7, lighten(st, 0.12), rim);
    for (const x of front1)
      m +=
        v.fz(x, 14.6, 0, hole(6, 15, -5) + hole(6, 15, 5)) +
        v.fz(x, 21.2, 0, hole(6, 11)) +
        v.fz(x, 7, 0, hole(4, 13));
    for (const z of [-28, -20, -13])
      m +=
        v.fx(18, 14.6, z, hole(7, 15)) +
        v.fx(18, 21.2, z, hole(7, 11)) +
        v.fx(18, 7, z, hole(4, 13));
    for (const z of [-24, -16.4]) m += v.box(18, 18.7, 0, 26, z - 0.8, z + 0.8, st, rim);
    m += apse;
    for (const y of [11.6, 19.4])
      m += v.fz(0, y, 0.1, strokes(a, [[-18 * s, 0, 18 * s, 0]], '#a39d8e', 1.1, 0.9));
    m +=
      v.fz(0, 27, 0, merlons(a, -13 * s, 13 * s, 0, 5, st)) +
      v.fx(18, 27, -16, merlons(a, -11 * s, 11 * s, 0, 5, darken(st, 0.2)));
    m += turret(-15.4, -2.4) + turret(15.4, -2.4);
    // The covered stair up to the door above the ground.
    m +=
      v.box(-17, -8, 0, 9, 0, 5, lighten(st, 0.06), rim) +
      v.fz(-12.5, 9, 5, merlons(a, -4.5 * s, 4.5 * s, 0, 4, st)) +
      v.fz(-12.5, 4, 5, hole(6, 12));
    for (let i = 0; i < 7; i++)
      m += v.box(-8 + i * 1.5, -8 + (i + 1) * 1.5, 0, 5.6 - i * 0.8, 1, 4.2, rim);
    // The river wall with its water gate, the Thames, a merchant's cog in the mist.
    let front =
      block(a, 210, 220, 420, 13, 0, '#b9b3a2') +
      courses(a, L, R, 220, 13, 3, '#b9b3a2', 0.5) +
      merlons(a, L, R, 207, 4.4, '#b9b3a2');
    front +=
      `<path d="${archPath(284, 220, 26, 12)}" fill="#3a3834"/>` +
      strokes(
        a,
        [
          [276, 210, 276, 220],
          [280, 209, 280, 220],
          [284, 208, 284, 220],
          [288, 209, 288, 220],
          [292, 210, 292, 220],
          [272, 214, 296, 214],
        ],
        '#6f6552',
        0.9,
        1,
      );
    for (const x of [44, 232, 346])
      front +=
        drum(a, x, 221, 11, 21, '#c4beac', { k: 0.18 }) +
        merlons(a, x - 11, x + 11, 200, 3.8, '#c4beac') +
        `<rect x="${x - 1.2}" y="206" width="2.4" height="8" fill="${win}"/>`;
    front += waters(a, 220, B, '#748c96');
    front +=
      a.p.line('M112 226v-50', '#5a4230', 2) +
      a.p.shape('M90 180h44q5 15 -2 28h-40q-6 -13 -2 -28z', '#efe6d0') +
      a.p.line('M103 180q-3 14 0 28M121 180q3 14 0 28', '#a08c6c', 0.8) +
      a.p.shape('M80 214q4 18 14 20h38q12 -2 16 -22l-12 5h-44z', '#7a5436') +
      a.p.line('M88 222h52M90 228h46', '#4f3420', 0.7) +
      a.p.line('M90 180h44', '#5a4230', 1.6);
    front +=
      folk(a, [
        [100, 217, 18, 0],
        [128, 217, 18, 3, { pose: 'staff' }],
      ]) +
      folk(a, [
        [186, 208, 13, 1, { pose: 'spear', head: 'helmet' }],
        [258, 208, 13, 2, { pose: 'spear', head: 'helmet' }],
      ]);
    // Ravens.
    for (const [x, y, k] of [
      [286, 56, 1],
      [312, 72, 0.8],
      [68, 88, 0.9],
      [336, 118, 0.7],
    ] as const)
      front += a.p.shape(
        `M${x} ${y}q${-5 * k} ${-7 * k} ${-13 * k} ${-6 * k}q${6 * k} ${3 * k} ${8 * k} ${8 * k}q${4 * k} ${3 * k} ${8 * k} ${1 * k}q${4 * k} ${-5 * k} ${11 * k} ${-6 * k}q${-8 * k} ${-3 * k} ${-14 * k} ${3 * k}z`,
        '#23222a',
        { line: false },
      );
    front += mist(a, 222, 24, '#f2f3ee', 0.55);
    return { back, main: m, front, box: [116, 38, 330, 207], tear: [120, 50, 330, 204] };
  },
};

export const EUROPE2_ART: Readonly<Record<string, MonumentArt>> = {
  milan_cathedral: milanCathedral,
  nidaros_cathedral: nidarosCathedral,
  notre_dame: notreDame,
  novgorod_detinets: novgorodDetinets,
  palatine_chapel: palatineChapel,
  parthenon,
  saint_sophia_kyiv: saintSophiaKyiv,
  santiago_cathedral: santiagoCathedral,
  se_velha_coimbra: seVelha,
  st_marks: stMarks,
  stonehenge,
  strasbourg_minster: strasbourgMinster,
  temple_of_concord: templeOfConcord,
  wawel_castle: wawelCastle,
  white_tower: whiteTower,
};
