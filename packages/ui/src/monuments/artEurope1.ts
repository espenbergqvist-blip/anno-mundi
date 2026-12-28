/** Monument pictures (Phase 19, W11): Europe, first half. */
import type { MonumentArt } from './card.ts';
import {
  B,
  L,
  R,
  arcade,
  archPath,
  block,
  clouds,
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
  INK,
  lighten,
  merlons,
  mist,
  mix,
  moon,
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
  type ArchKind,
  type Art,
  type Pt,
} from './kit.ts';

// ---------------------------------------------------------------------------
// Buildings in true proportion: solids measured in metres and seen from an eye point.
// x runs along the building, z towards the viewer, y up; upright lines stay upright.

type V3 = readonly [number, number, number];

/** A row of openings in one face. */
interface Win {
  n: number;
  /** Foot (metres above the ground) and height. */
  y: number;
  h: number;
  /** Width of one opening as a share of its bay. */
  w?: number;
  kind?: ArchKind | 'rose';
  col?: string;
  rim?: string;
  /** Part of the face, 0 to 1. */
  from?: number;
  to?: number;
}

const GLASS = '#2c2a38';

function outline(u: number, y: number, w: number, h: number, kind: Win['kind']): Pt[] {
  const r = w / 2;
  const arc = (cx: number, cy: number, rr: number, a0: number, a1: number, n: number): Pt[] =>
    Array.from({ length: n + 1 }, (_, i) => {
      const t = a0 + ((a1 - a0) * i) / n;
      return [cx + Math.cos(t) * rr, cy + Math.sin(t) * rr] as const;
    });
  switch (kind) {
    case 'flat':
      return [
        [u - r, y],
        [u + r, y],
        [u + r, y + h],
        [u - r, y + h],
      ];
    case 'rose':
      return arc(u, y + h / 2, h / 2, 0, Math.PI * 2, 18);
    case 'point':
    case 'ogee': {
      const s = y + h - w * 0.86;
      return [
        [u - r, y],
        [u + r, y],
        [u + r, s],
        [u + r * 0.78, s + w * 0.42],
        [u, y + h],
        [u - r * 0.78, s + w * 0.42],
        [u - r, s],
      ];
    }
    case 'horse':
      return [
        [u - r * 0.78, y],
        [u + r * 0.78, y],
        ...arc(u, y + h - r, r, -0.68, Math.PI + 0.68, 9),
      ];
    default:
      return [[u - r, y], [u + r, y], ...arc(u, y + h - r, r, 0, Math.PI, 7)];
  }
}

interface Sides {
  f?: readonly Win[];
  b?: readonly Win[];
  l?: readonly Win[];
  r?: readonly Win[];
  top?: string;
  line?: number;
}

/** An eye at `eye` looking level towards `at`; the horizon lies at height `hz` of the picture. */
class View {
  private readonly dir: readonly [number, number];
  private readonly sun: V3;
  constructor(
    readonly a: Art,
    readonly eye: V3,
    at: readonly [number, number],
    readonly focal: number,
    readonly cx: number,
    readonly hz: number,
    sun: V3 = [-0.5, 0.6, 0.62],
  ) {
    const [dx, dz] = [at[0] - eye[0], at[1] - eye[2]];
    const l = Math.hypot(dx, dz);
    this.dir = [dx / l, dz / l];
    const s = Math.hypot(...sun);
    this.sun = [sun[0] / s, sun[1] / s, sun[2] / s];
  }

  depth(x: number, z: number): number {
    return (x - this.eye[0]) * this.dir[0] + (z - this.eye[2]) * this.dir[1];
  }

  /** Where a point falls in the picture. */
  P([x, y, z]: V3): Pt {
    const d = this.depth(x, z);
    const side = (z - this.eye[2]) * this.dir[0] - (x - this.eye[0]) * this.dir[1];
    return [this.cx + (this.focal * side) / d, this.hz - (this.focal * (y - this.eye[1])) / d];
  }

  /** The same as path text. */
  S(p: V3): string {
    return this.P(p).map(f).join(' ');
  }

  /** Picture units per metre at a place. */
  scale(x: number, z: number): number {
    return this.focal / this.depth(x, z);
  }

  private normal(p: readonly V3[]): V3 {
    const [a, b, c] = [p[0]!, p[1]!, p[2]!];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    return [n[0]! / l, n[1]! / l, n[2]! / l];
  }

  sees(p: readonly V3[]): boolean {
    const n = this.normal(p);
    const q = p[0]!;
    const e = this.eye;
    return n[0] * (e[0] - q[0]) + n[1] * (e[1] - q[1]) + n[2] * (e[2] - q[2]) > 0.001;
  }

  /** The colour of a face in this light. */
  lit(col: string, p: readonly V3[]): string {
    const n = this.normal(p);
    const k = n[0] * this.sun[0] + n[1] * this.sun[1] + n[2] * this.sun[2];
    return k > 0.12 ? lighten(col, (k - 0.12) * 0.22) : darken(col, 0.1 + (0.12 - k) * 0.3);
  }

  /** A flat face, its corners anticlockwise from outside; nothing when it is turned away. */
  face(p: readonly V3[], col: string, line: number | false = 0.45): string {
    if (!this.sees(p)) return '';
    return poly(
      this.a,
      p.map((q) => this.P(q)),
      this.lit(col, p),
      { line },
    );
  }

  /** A rectangle in an upright plane along z, an upright plane along x, or level; always drawn. */
  planeX(
    x: number,
    z0: number,
    z1: number,
    y0: number,
    y1: number,
    col: string,
    line: number | false = 0.4,
  ): string {
    const p = [this.P([x, y0, z0]), this.P([x, y0, z1]), this.P([x, y1, z1]), this.P([x, y1, z0])];
    return poly(this.a, p, col, { line });
  }
  planeZ(
    z: number,
    x0: number,
    x1: number,
    y0: number,
    y1: number,
    col: string,
    line: number | false = 0.4,
  ): string {
    const p = [this.P([x0, y0, z]), this.P([x1, y0, z]), this.P([x1, y1, z]), this.P([x0, y1, z])];
    return poly(this.a, p, col, { line });
  }
  planeY(
    y: number,
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    col: string,
    line: number | false = 0.4,
  ): string {
    const p = [this.P([x0, y, z0]), this.P([x1, y, z0]), this.P([x1, y, z1]), this.P([x0, y, z1])];
    return poly(this.a, p, col, { line });
  }

  /** Lines between points in space. */
  lines(segs: readonly (readonly [V3, V3])[], col: string, w = 0.5, op = 0.6): string {
    return strokes(
      this.a,
      segs.map(([p, q]) => [...this.P(p), ...this.P(q)] as const),
      col,
      w,
      op,
    );
  }

  /** One line in space. */
  line(p: V3, q: V3, col: string, w = 0.5, op = 0.6): string {
    return this.lines([[p, q]], col, w, op);
  }

  /** Openings in the upright face whose foot runs from A to B. */
  wins(A: V3, B1: V3, list: readonly Win[]): string {
    let out = '';
    const len = Math.hypot(B1[0] - A[0], B1[2] - A[2]);
    const at = ([u, y]: Pt): string => {
      const t = u / len;
      const [px, py] = this.P([A[0] + (B1[0] - A[0]) * t, y, A[2] + (B1[2] - A[2]) * t]);
      return `${f(px)} ${f(py)}`;
    };
    for (const o of list) {
      const [u0, u1] = [(o.from ?? 0) * len, (o.to ?? 1) * len];
      const bay = (u1 - u0) / o.n;
      let d = '';
      for (let i = 0; i < o.n; i++)
        d += `M${outline(u0 + bay * (i + 0.5), o.y, bay * (o.w ?? 0.5), o.h, o.kind)
          .map(at)
          .join('L')}Z`;
      out += `<path d="${d}" fill="${o.col ?? GLASS}"/>`;
      if (o.rim) out += this.a.p.line(d, o.rim, 0.5, 0.9);
      if (o.kind === 'rose')
        for (let i = 0; i < o.n; i++) {
          const [u, y] = [u0 + bay * (i + 0.5), o.y + o.h / 2];
          let s = '';
          for (let k = 0; k < 6; k++) {
            const t = (k / 6) * Math.PI;
            const [c, q] = [(Math.cos(t) * o.h) / 2, (Math.sin(t) * o.h) / 2];
            s += `M${at([u - c, y - q])}L${at([u + c, y + q])}`;
          }
          const ring = outline(u, y - o.h * 0.22, 0, o.h * 0.44, 'rose')
            .map(at)
            .join('L');
          out += this.a.p.line(`${s}M${ring}Z`, o.rim ?? '#d8ceb6', 0.45, 0.9);
        }
    }
    return out;
  }

  /** A block standing on y, its middle at (x, z), with openings on its faces. */
  box(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    col: string,
    o: Sides = {},
  ): string {
    const [x0, x1, z0, z1, t] = [x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + h];
    const line = o.line ?? 0.45;
    let out = '';
    const side = (A: V3, C: V3, list?: readonly Win[]): void => {
      const p: V3[] = [A, C, [C[0], t, C[2]], [A[0], t, A[2]]];
      if (!this.sees(p)) return;
      out += this.face(p, col, line);
      if (list) out += this.wins(A, C, list);
    };
    side([x1, y, z0], [x0, y, z0], o.b);
    side([x0, y, z0], [x0, y, z1], o.l);
    side([x1, y, z1], [x1, y, z0], o.r);
    side([x0, y, z1], [x1, y, z1], o.f);
    return (
      out +
      this.face(
        [
          [x0, t, z1],
          [x1, t, z1],
          [x1, t, z0],
          [x0, t, z0],
        ],
        o.top ?? col,
        line,
      )
    );
  }

  /** A gable roof with its ridge along x or z; `wall` fills the gables. */
  roof(
    x: number,
    z: number,
    w: number,
    d: number,
    y: number,
    h: number,
    col: string,
    axis: 'x' | 'z' = 'x',
    o: { wall?: string; n?: number; gable?: readonly Win[] } = {},
  ): string {
    const [half, run] = axis === 'x' ? [d / 2, w / 2] : [w / 2, d / 2];
    const q = (u: number, v: number, yy: number): V3 =>
      axis === 'x' ? [x + u, yy, z + v] : [x + v, yy, z - u];
    let out = '';
    for (const s of [-1, 1]) {
      const p: V3[] = [
        q(-run * s, half * s, y),
        q(run * s, half * s, y),
        q(run * s, 0, y + h),
        q(-run * s, 0, y + h),
      ];
      if (!this.sees(p)) continue;
      out += this.face(p, col);
      const n = o.n ?? Math.max(3, Math.round(run / 2.4));
      out += this.lines(
        Array.from({ length: n - 1 }, (_, i) => {
          const u = -run + (2 * run * (i + 1)) / n;
          return [q(u, half * s, y), q(u, 0, y + h)] as const;
        }),
        darken(col, 0.42),
        0.35,
        0.55,
      );
    }
    for (const s of [-1, 1]) {
      const p: V3[] = [q(run * s, half * s, y), q(run * s, -half * s, y), q(run * s, 0, y + h)];
      if (!this.sees(p)) continue;
      out += this.face(p, o.wall ?? col);
      if (o.gable) out += this.wins(p[0]!, p[1]!, o.gable);
    }
    return out;
  }

  /** A prism, frustum or spire on n sides: r at the foot, r1 at the top. */
  ngon(
    x: number,
    z: number,
    r: number,
    r1: number,
    y: number,
    h: number,
    col: string,
    n = 8,
    o: { rot?: number; win?: readonly Win[]; line?: number; cap?: string } = {},
  ): string {
    const q = (i: number, rr: number, yy: number): V3 => {
      const t = (o.rot ?? Math.PI / n) + (i / n) * Math.PI * 2;
      return [x + Math.sin(t) * rr, yy, z + Math.cos(t) * rr];
    };
    let out = '';
    for (let i = 0; i < n; i++) {
      const [A, C] = [q(i, r, y), q(i + 1, r, y)];
      const p: V3[] = r1 > 0 ? [A, C, q(i + 1, r1, y + h), q(i, r1, y + h)] : [A, C, [x, y + h, z]];
      if (!this.sees(p)) continue;
      out += this.face(p, col, o.line ?? 0.4);
      if (o.win) out += this.wins(A, C, o.win);
    }
    if (r1 > 0)
      out += this.face(
        Array.from({ length: n }, (_, i) => q(i, r1, y + h)),
        o.cap ?? col,
        o.line ?? 0.4,
      );
    return out;
  }

  /** A pyramid over a square w wide. */
  spire(x: number, z: number, w: number, y: number, h: number, col: string): string {
    return this.ngon(x, z, w * Math.SQRT1_2, 0, y, h, col, 4, { rot: Math.PI / 4 });
  }

  /** A round dome or drum from the kit, placed in space. */
  round(
    x: number,
    z: number,
    r: number,
    y: number,
    h: number,
    col: string,
    kind?: 'drum',
    ribs = 0,
  ) {
    const [px, py] = this.P([x, y, z]);
    const k = this.scale(x, z);
    return kind
      ? drum(this.a, px, py, r * k, h * k, col, { k: 0.12 })
      : cupola(this.a, px, py, r * k, h * k, col, 'half', { ribs, finial: false });
  }

  /** Battlements along the top of the wall from A to B at height y. */
  teeth(A: Pt, C: Pt, y: number, size: number, col: string): string {
    const n = Math.max(2, Math.round(Math.hypot(C[0] - A[0], C[1] - A[1]) / (size * 2)));
    let d = '';
    for (let i = 0; i < n; i++) {
      const at = (t: number, yy: number): string =>
        this.S([A[0] + (C[0] - A[0]) * t, yy, A[1] + (C[1] - A[1]) * t]);
      const [t0, t1] = [(i + 0.2) / n, (i + 0.75) / n];
      d += `M${at(t0, y)}L${at(t1, y)}L${at(t1, y + size)}L${at(t0, y + size)}Z`;
    }
    return this.a.p.shape(d, col, { line: 0.35 });
  }
}

/** A gilded cross. */
const crux = (a: Art, [x, y]: Pt, s: number, col = '#e0b64e'): string =>
  a.p.line(
    `M${f(x)} ${f(y)}v${f(-s)}M${f(x - s * 0.3)} ${f(y - s * 0.66)}h${f(s * 0.6)}`,
    darken(col, 0.6),
    Math.max(1.2, s * 0.2),
  ) +
  a.p.line(
    `M${f(x)} ${f(y)}v${f(-s)}M${f(x - s * 0.3)} ${f(y - s * 0.66)}h${f(s * 0.6)}`,
    col,
    Math.max(0.7, s * 0.12),
  );

interface Nave {
  /** From and to along x, with n bays. */
  x0: number;
  x1: number;
  n: number;
  /** Half widths of the high middle and of the whole; heights of aisle, its roof, the walls. */
  hw: number;
  aw: number;
  ha: number;
  hr: number;
  hn: number;
  rise: number;
  stone: string;
  roof: string;
  kind?: ArchKind;
  /** Buttresses: plain, or with flying arches and pinnacles. */
  fly?: boolean;
  plain?: boolean;
}

/** The long side of a church: aisle, lean-to roof, high windows, great roof, buttresses. */
function nave(v: View, o: Nave): string {
  const [len, xm] = [o.x1 - o.x0, (o.x0 + o.x1) / 2];
  const kind = o.kind ?? 'point';
  let out = v.box(xm, 0, len, 2 * o.hw, 0, o.hn, o.stone, {
    f: [{ n: o.n, y: o.hr + 1, h: o.hn - o.hr - 2, w: kind === 'point' ? 0.5 : 0.36, kind }],
  });
  out += v.roof(xm, 0, len, 2 * o.hw + 1.4, o.hn, o.rise, o.roof, 'x', { wall: o.stone });
  out += v.box(xm, (o.hw + o.aw) / 2, len, o.aw - o.hw, 0, o.ha, o.stone, {
    f: [{ n: o.n, y: o.ha * 0.26, h: o.ha * 0.6, w: 0.4, kind }],
  });
  out += v.face(
    [
      [o.x0, o.ha, o.aw + 0.4],
      [o.x1, o.ha, o.aw + 0.4],
      [o.x1, o.hr, o.hw],
      [o.x0, o.hr, o.hw],
    ],
    o.roof,
  );
  const xs = Array.from({ length: o.n + 1 }, (_, i) => o.x0 + (len * i) / o.n).sort(
    (p, q) => Math.abs(q - v.eye[0]) - Math.abs(p - v.eye[0]),
  );
  for (const x of xs) out += buttress(v, o, x, o.aw, x, o.hw);
  return out;
}

/** One buttress at (x, z), leaning on the high wall at (x1, z1). */
function buttress(v: View, o: Nave, x: number, z: number, x1: number, z1: number): string {
  if (o.plain) return v.box(x, z + 0.5, 1.5, 1.4, 0, o.ha * 0.94, o.stone, { line: 0.3 });
  let out = '';
  const top = o.fly ? o.ha + (o.hn - o.ha) * 0.42 : o.ha + 1;
  if (o.fly) {
    const [p, q] = [v.P([x, top - 1, z + 1]), v.P([x1, o.hn - 3, z1])];
    const m = v.P([(x + x1) / 2, (top + o.hn) / 2 + 1.4, (z + z1) / 2]);
    const d = `M${p.map(f).join(' ')}Q${m.map(f).join(' ')} ${q.map(f).join(' ')}`;
    const w = 1.5 * v.scale(x, z);
    out += v.a.p.line(d, INK, w + 0.8) + v.a.p.line(d, lighten(o.stone, 0.12), w);
  }
  out += v.box(x, z + 1.2, 1.7, 3, 0, top, o.stone, { line: 0.35 });
  return out + v.spire(x, z + 1.2, 2.2, top, 6, lighten(o.stone, 0.1));
}

/** The rounded east end: chapels, high windows, half-cone roof, its ring of buttresses. */
function chevet(v: View, o: Nave, x: number, n = 12): string {
  const kind = o.kind ?? 'point';
  let out = v.ngon(x, 0, o.aw, o.aw, 0, o.ha, o.stone, n, {
    win: [{ n: 1, y: o.ha * 0.26, h: o.ha * 0.6, w: 0.42, kind }],
  });
  out += v.ngon(x, 0, o.aw + 0.4, o.hw, o.ha, o.hr - o.ha, o.roof, n);
  out += v.ngon(x, 0, o.hw, o.hw, o.hr, o.hn - o.hr, o.stone, n, {
    win: [{ n: 1, y: o.hr + 1, h: o.hn - o.hr - 2, w: 0.5, kind }],
  });
  out += v.ngon(x, 0, o.hw + 0.7, 0, o.hn, o.rise, o.roof, n);
  if (o.plain) return out;
  const spots = Array.from({ length: n }, (_, i) => Math.PI / n + (i / n) * Math.PI * 2)
    .map((t) => [Math.sin(t), Math.cos(t)] as const)
    .filter(([sx]) => sx > -0.05)
    .sort(([ax, az], [bx, bz]) => v.depth(bx, bz) - v.depth(ax, az));
  for (const [sx, sz] of spots)
    if (v.depth(x + sx * o.aw, sz * o.aw) < v.depth(x, 0) + o.hw * 0.4)
      out += buttress(v, o, x + sx * o.aw, sz * o.aw - 1, x + sx * o.hw, sz * o.hw);
  return out;
}

/** Roofs of a town: small gabled houses scattered in a band. */
function roofs(
  a: Art,
  x0: number,
  x1: number,
  y: number,
  size: number,
  n: number,
  wall: string,
  roof: string,
  spread = 6,
): string {
  const list = Array.from({ length: n }, (_, i) => ({
    x: x0 + ((x1 - x0) * (i + 0.5)) / n + rnd(a, -size * 0.3, size * 0.3),
    y: y + rnd(a, -spread, spread),
    s: size * rnd(a, 0.8, 1.2),
    k: a.r(),
  })).sort((p, q) => p.y - q.y);
  let out = '';
  for (const h of list) {
    const [w, hh] = [h.s, h.s * 0.6];
    const col = mix(wall, '#8a6a4a', h.k * 0.3);
    const r = mix(roof, '#5a3a2a', h.k * 0.34);
    if (h.k > 0.45)
      out +=
        block(a, h.x, h.y, w, hh, h.s * 0.5, col) +
        gableRoof(a, h.x, h.y - hh, w * 1.08, h.s * 0.5, h.s * 0.56, r, 'side');
    else
      out +=
        block(a, h.x, h.y, w * 0.7, hh, h.s * 0.9, col) +
        gableFront(a, h.x, h.y, w * 0.7, hh, h.s * 0.5, col) +
        gableRoof(a, h.x, h.y - hh, w * 0.78, h.s * 0.52, h.s * 0.9, r, 'front');
    out += `<path d="${archPath(h.x - w * 0.14, h.y - hh * 0.3, w * 0.13, hh * 0.36, 'flat')}${archPath(h.x + w * 0.16, h.y - hh * 0.3, w * 0.13, hh * 0.36, 'flat')}" fill="#3a2c24"/>`;
  }
  return out;
}

// ---------------------------------------------------------------------------

/** Chartres: two unequal west towers and the lead roof over the ripe wheat of the Beauce. */
const chartres: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [stone, lead] = ['#e2d6b8', '#8f9da3'];
    const v = new View(a, [-128, 9, 196], [0, 0], 328, 214, 188);
    const o: Nave = {
      x0: -49,
      x1: 8,
      n: 7,
      hw: 8.5,
      aw: 18,
      ha: 15,
      hr: 21,
      hn: 37,
      rise: 13,
      stone,
      roof: lead,
      fly: true,
    };
    const back =
      sky(a, ['#3f7cc0', '#8fbfe0', '#dcebe6'], 190) +
      clouds(a, 44, 4, '#ffffff', 0.95, 30) +
      clouds(a, 92, 4, '#fbfaf0', 0.8, 30) +
      clouds(a, 140, 3, '#f7f4e4', 0.6, 14) +
      ridge(a, 190, '#93ab86', 5, 6);
    // Choir and its chapels, then the transept with its porch and rose, then the nave.
    let m = chevet(v, { ...o, aw: 22 }, 42) + nave(v, { ...o, x0: 22, x1: 42, n: 3, aw: 22 });
    m += v.box(15, 0, 15, 62, 0, 37, stone, {
      f: [
        { n: 1, y: 22, h: 12, kind: 'rose', col: '#2f3a6a' },
        { n: 5, y: 13, h: 7.5, w: 0.55, kind: 'point', col: '#2f3a6a' },
      ],
      l: [{ n: 1, y: 12, h: 20, w: 0.1, kind: 'point', from: 0.75, to: 1 }],
    });
    m += v.roof(15, 0, 16, 63, 37, 13, lead, 'z', { wall: stone });
    for (const x of [8.5, 21.5])
      m += v.box(x, 30, 3.4, 4, 0, 42, stone) + v.spire(x, 30, 4, 42, 7, stone);
    m += v.box(15, 34, 17, 6, 0, 8, stone, {
      f: [{ n: 3, y: 0, h: 7, w: 0.66, kind: 'point', col: '#4a3a30' }],
    });
    for (const x of [9.4, 15, 20.6])
      m += v.roof(x, 34, 5.4, 6.4, 8, 3.6, lead, 'z', { wall: stone });
    m += nave(v, o);
    // The west front: the lower north tower behind, the plain old spire of the south tower before.
    m += v.box(-57, 0, 14, 17, 0, 44, stone, {
      l: [
        { n: 1, y: 25, h: 12, kind: 'rose', col: '#2f3a6a' },
        { n: 3, y: 11, h: 10, w: 0.5, kind: 'point', col: '#2f3a6a' },
        { n: 3, y: 0, h: 8, w: 0.64, kind: 'point', col: '#4a3a30' },
      ],
    });
    const tower = (z: number, h: number): string =>
      v.box(-57, z, 15.5, 15.5, 0, h, stone, {
        f: [
          { n: 2, y: 8, h: 10, w: 0.36, kind: 'point' },
          { n: 2, y: 23, h: 9, w: 0.36, kind: 'point' },
          { n: 2, y: 37, h: h - 40, w: 0.44, kind: 'point' },
        ],
        l: [
          { n: 2, y: 8, h: 10, w: 0.36, kind: 'point' },
          { n: 2, y: 23, h: 9, w: 0.36, kind: 'point' },
          { n: 2, y: 37, h: h - 40, w: 0.44, kind: 'point' },
        ],
      }) + [20, 34.6].map((y) => v.box(-57, z, 16.4, 16.4, y, 1, stone, { line: 0.3 })).join('');
    const north =
      tower(-15.5, 50) + v.spire(-57, -15.5, 16, 50, 26, lead) + crux(a, v.P([-57, 75, -15.5]), 5);
    m = north + m + tower(15.5, 47);
    m += v.ngon(-57, 15.5, 7.6, 7.2, 47, 9, stone, 8, {
      win: [{ n: 1, y: 48, h: 7, w: 0.4, kind: 'point' }],
    });
    for (const [x, z] of [
      [-63.6, 8.9],
      [-50.4, 22.1],
      [-63.6, 22.1],
    ] as const)
      m += v.spire(x, z, 3.2, 47, 12, stone);
    m += v.ngon(-57, 15.5, 7.9, 0, 56, 49, stone, 8);
    m += v.lines(
      Array.from({ length: 11 }, (_, i) => {
        const t = (i + 1) / 13;
        const [p, r] = [56 + 49 * t, 7.7 * (1 - t)];
        return [
          [-57 - r * 0.9, p, 15.5 + r * 0.4],
          [-57 + r * 0.92, p, 15.5 + r * 0.38],
        ] as const;
      }),
      '#6f6552',
      0.4,
      0.6,
    );
    m += crux(a, v.P([-57, 104, 15.5]), 7);
    // The town at its feet and the harvest.
    let front = roofs(a, 30, 392, 207, 15, 26, '#e0d3b4', '#a0583f', 3);
    front += thicket(a, L, 86, 212, 10, '#5f8a3f') + thicket(a, 318, R, 213, 11, '#5f8a3f');
    front += ground(a, 211, '#ddb24a', 'none');
    let ears = '';
    for (let i = 0; i < 420; i++) {
      const t = a.r();
      const [x, y] = [rnd(a, L, R), 214 + t * 26];
      ears += `M${f(x)} ${f(y)}l${f(rnd(a, -0.6, 1.4))} ${f(-4 - t * 4)}`;
    }
    front += a.p.line(ears, '#a8761f', 0.7, 0.75) + a.p.line(ears, '#f6d777', 0.3, 0.8);
    for (const [x, y] of [
      [262, 226],
      [286, 230],
      [308, 226],
    ] as const)
      front +=
        a.p.shape(`M${x - 6} ${y}q3 -6 1 -12h10q-2 6 1 12z`, '#e6bd55', { line: 0.5 }) +
        a.p.line(`M${x - 5} ${y - 6}h9`, '#8a5a24', 1.1);
    front += folk(a, [
      [118, 232, 25, 1, { pose: 'staff', head: 'cap' }],
      [146, 228, 23, 3, { pose: 'bow' }],
      [232, 233, 25, 5, { pose: 'carry', head: 'veil', flip: true }],
      [340, 232, 24, 0, { pose: 'raise', flip: true }],
    ]);
    return { back, main: m, front, box: [112, 17, 322, 206], tear: [104, 17, 176, 200] };
  },
};

/** Durham: the round-arched Norman church with its three square towers, on a cliff above the Wear. */
const durham: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [stone, lead] = ['#c9a873', '#7f8c94'];
    const v = new View(a, [-330, -10, 262], [-4, 0], 740, 214, 166, [-0.8, 0.5, 0.3]);
    const o: Nave = {
      x0: -48,
      x1: 12,
      n: 8,
      hw: 7,
      aw: 13,
      ha: 13,
      hr: 17,
      hn: 24,
      rise: 5,
      stone,
      roof: lead,
      kind: 'round',
      plain: true,
    };
    const back =
      sky(a, ['#5d86ad', '#b9cdd0', '#f6dfb0'], 150) +
      clouds(a, 40, 4, '#fff3dc', 0.75, 30) +
      ridge(a, 140, '#a9a884', 12, 5) +
      ridge(a, 150, '#a2803f', 9, 7);
    const two = (y: number, h: number, n = 2, w = 0.42): Win => ({ n, y, h, w, kind: 'round' });
    let m = nave(v, { ...o, x0: 26, x1: 72, n: 6 });
    m += v.box(77, 0, 10, 40, 0, 24, stone, { f: [two(6, 12, 1)], l: [two(6, 12, 5)] });
    // South transept, then the great central tower, then the nave before them.
    m += v.box(19, 0, 14, 56, 0, 24, stone, {
      f: [two(4, 6, 2), two(12, 9, 2)],
      l: [two(4, 6, 1), two(14, 6, 1)].map((w) => ({ ...w, from: 0.76, to: 0.98 })),
    });
    m += v.roof(19, 0, 15, 56, 24, 6, lead, 'z', { wall: stone });
    m += v.box(19, 0, 15, 15, 20, 46, stone, {
      f: [two(33, 11, 2, 0.5), two(50, 11, 2, 0.5)],
      l: [two(33, 11, 2, 0.5), two(50, 11, 2, 0.5)],
    });
    m +=
      v.box(19, 0, 16, 16, 46.6, 1.2, stone, { line: 0.3 }) + v.box(19, 0, 16, 16, 64, 1.4, stone);
    m += v.teeth([11, -8], [11, 8], 65.4, 2, stone) + v.teeth([11, 8], [27, 8], 65.4, 2, stone);
    for (const [x, z] of [
      [11.6, 7.4],
      [11.6, -7.4],
      [26.4, 7.4],
    ] as const)
      m += v.spire(x, z, 2.4, 65.4, 6, stone);
    m += nave(v, o);
    // The west front.
    m += v.box(-54, 0, 12, 16, 0, 24, stone, {
      l: [
        { n: 1, y: 11, h: 11, w: 0.66, kind: 'point' },
        { n: 5, y: 3, h: 4, w: 0.6, kind: 'round' },
      ],
    });
    m += v.roof(-54, 0, 12, 16, 24, 6, lead, 'x', { wall: stone });
    for (const z of [-14, 14]) {
      const rows = [two(5, 5), two(13, 5), two(21, 5, 3), two(30, 9, 2, 0.5)];
      m += v.box(-54, z, 12.5, 12.5, 0, 43, stone, { l: rows, f: rows });
      for (const y of [11, 19.4, 28, 41])
        m += v.box(-54, z, 13.3, 13.3, y, 1, stone, { line: 0.3 });
      m += v.teeth([-60.4, z - 6.4], [-60.4, z + 6.4], 42.4, 1.8, stone);
      m += v.teeth([-60.4, z + 6.4], [-47.6, z + 6.4], 42.4, 1.8, stone);
      for (const [dx, dz] of [
        [-6, 6],
        [-6, -6],
        [6, 6],
      ] as const)
        m += v.spire(-54 + dx, z + dz, 2, 42.4, 6, stone);
    }
    // The low Galilee chapel at the cliff's edge.
    m += v.box(-68, 0, 14, 30, -6, 15, stone, {
      l: [{ n: 5, y: 0, h: 6, w: 0.44, kind: 'point' }],
      f: [{ n: 2, y: 0, h: 6, w: 0.44, kind: 'point' }],
      top: lead,
    });
    m +=
      v.teeth([-75, -15], [-75, 15], 9, 1.2, stone) + v.teeth([-75, 15], [-61, 15], 9, 1.2, stone);
    // The cliff with its autumn woods, the mill and weir, the river.
    let cliff = a.p.shape(
      `M${L} 172Q50 150 84 146L118 142Q200 138 300 141L352 146Q388 152 ${R} 160V216H${L}Z`,
      '#8f8a5a',
    );
    cliff += a.p.shape('M126 150l30 -5l60 2l66 -3l40 8l-16 22l-70 8l-92 -8z', '#a58f6a', {
      line: 0.4,
    });
    let crag = '';
    for (let i = 0; i < 26; i++)
      crag += `M${f(rnd(a, 130, 310))} ${f(rnd(a, 150, 172))}l${f(rnd(a, -5, 5))} ${f(rnd(a, 5, 11))}`;
    cliff += a.p.line(crag, '#5a4630', 0.7, 0.6);
    const leaf = ['#b9682a', '#a84f2a', '#c9912f', '#8a8238', '#b87a30'];
    let woods = '';
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 9; i++) {
        const x = L + i * 45 - (row % 2) * 16;
        const y = 168 + row * 11;
        const col = leaf[Math.floor(a.r() * 5)]!;
        if (row === 0 && i > 1 && i < 7) continue;
        woods += thicket(a, Math.max(L, x), Math.min(R, x + 46), y, 14 + row, col);
      }
    let front = woods + waters(a, 212, B, '#4f7f94', 212);
    front +=
      block(a, 96, 218, 30, 14, 14, '#b89a6e') +
      gableRoof(a, 96, 204, 33, 11, 16, '#7a5a44', 'side');
    front += `<path d="M112 220Q200 214 312 224" stroke="#f4f6f0" stroke-width="3" fill="none" opacity="0.85"/><path d="M112 223Q200 217 312 227" stroke="#cfe0e2" stroke-width="2" fill="none" opacity="0.7"/>`;
    front += folk(a, [
      [54, 231, 21, 5, { cloth: '#2e2a28', trim: '#2e2a28' }],
      [66, 233, 21, 5, { cloth: '#2e2a28', trim: '#2e2a28', pose: 'book' }],
      [352, 232, 21, 1, { pose: 'staff', flip: true }],
    ]);
    return { back: back + cliff, main: m, front, box: [112, 28, 316, 158] };
  },
};

/** Lincoln: the broad arcaded screen, two spires, and the tallest spire of its time, after a storm. */
const lincoln: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [stone, lead] = ['#e6cf9c', '#8a97a2'];
    const v = new View(a, [-270, 6, 178], [-14, 0], 372, 206, 199, [-0.85, 0.4, 0.4]);
    const o: Nave = {
      x0: -62,
      x1: 0,
      n: 7,
      hw: 7,
      aw: 14,
      ha: 13,
      hr: 17,
      hn: 25,
      rise: 9,
      stone,
      roof: lead,
      fly: true,
    };
    let back = sky(a, ['#39475c', '#6b7a8c', '#c7c4b0', '#f3e2b0'], 196);
    // The rainbow over the fens.
    ['#c9584a', '#d99a4a', '#e2d06a', '#6fae6a', '#4f86b8', '#7a5fa0'].forEach((c, i) => {
      back += `<circle cx="292" cy="214" r="${150 - i * 3.2}" fill="none" stroke="${c}" stroke-width="3.4" opacity="0.42"/>`;
    });
    for (let i = 0; i < 3; i++)
      back += clouds(a, 26 + i * 16, 4, i ? '#59687c' : '#2f3b4e', 0.8, 18);
    let rain = '';
    for (let i = 0; i < 60; i++) rain += `M${f(rnd(a, 270, R))} ${f(rnd(a, 40, 150))}l-4 14`;
    back += a.p.line(rain, '#dfe6ea', 0.5, 0.4);
    back += ridge(a, 198, '#7f9a72', 6, 5) + ridge(a, 206, '#64874f', 7, 4);
    const row = (y: number, h: number, n: number, w = 0.55): Win => ({
      n,
      y,
      h,
      w,
      kind: 'point',
      col: '#6a5636',
    });
    let m = v.box(60, 0, 60, 28, 0, 25, stone) + v.roof(60, 0, 60, 16, 25, 9, lead);
    m += v.box(9, 0, 16, 68, 0, 25, stone, {
      f: [
        { n: 1, y: 14, h: 9, kind: 'rose' },
        { n: 3, y: 3, h: 9, w: 0.4, kind: 'point' },
      ],
      l: [{ n: 3, y: 4, h: 14, w: 0.4, kind: 'point', from: 0.7, to: 1 }],
    });
    m += v.roof(9, 0, 17, 68, 25, 9, lead, 'z', { wall: stone });
    // The central tower and its lead spire, about 160 m high.
    const belfry: Win[] = [row(30, 14, 3, 0.4), { ...row(52, 24, 2, 0.46), col: '#3a3038' }];
    m += v.box(9, 0, 17, 17, 22, 60, stone, { f: belfry, l: belfry });
    m += v.box(9, 0, 18, 18, 48, 1.4, stone, { line: 0.3 }) + v.box(9, 0, 18, 18, 80, 2, stone);
    m += v.ngon(9, 0, 8.4, 0, 82, 78, lead, 8);
    for (const [x, z] of [
      [17, -8],
      [1, -8],
      [17, 8],
      [1, 8],
    ] as const)
      m += v.ngon(x, z, 1.7, 1.7, 78, 9, stone, 6) + v.ngon(x, z, 1.9, 0, 87, 13, lead, 6);
    m += crux(a, v.P([9, 159, 0]), 6);
    m += nave(v, o);
    // The west towers and their spires behind the screen.
    for (const z of [-13, 13]) {
      const w: Win[] = [row(29, 8, 3, 0.5), { ...row(40, 17, 2, 0.46), col: '#3a3038' }];
      m += v.box(-68, z, 13, 13, 0, 61, stone, { f: w, l: w });
      m +=
        v.box(-68, z, 14, 14, 37.6, 1.2, stone, { line: 0.3 }) +
        v.box(-68, z, 14, 14, 60, 1.6, stone);
      m += v.ngon(-68, z, 6.2, 0, 61.6, 34, lead, 8);
      for (const [dx, dz] of [
        [6, -6],
        [-6, -6],
        [6, 6],
        [-6, 6],
      ] as const)
        m +=
          v.ngon(-68 + dx, z + dz, 1.4, 1.4, 58, 6, stone, 6) +
          v.ngon(-68 + dx, z + dz, 1.6, 0, 64, 9, lead, 6);
      m += crux(a, v.P([-68, 95, z]), 4);
    }
    // The screen: rows of small arches, three deep Norman recesses, a gable and corner turrets.
    m += v.box(-79, 0, 6, 53, 0, 27, stone, {
      l: [
        row(21.4, 4.4, 26),
        { ...row(14.6, 5, 9), from: 0, to: 0.26 },
        { ...row(14.6, 5, 9), from: 0.74, to: 1 },
        { ...row(8.6, 4.6, 9), from: 0, to: 0.26 },
        { ...row(8.6, 4.6, 9), from: 0.74, to: 1 },
        {
          n: 1,
          y: 0,
          h: 24,
          w: 0.95,
          kind: 'point',
          col: '#5a4630',
          rim: '#fff2cf',
          from: 0.4,
          to: 0.6,
        },
        {
          n: 1,
          y: 0,
          h: 17,
          w: 0.8,
          kind: 'round',
          col: '#5a4630',
          rim: '#fff2cf',
          from: 0.28,
          to: 0.4,
        },
        {
          n: 1,
          y: 0,
          h: 17,
          w: 0.8,
          kind: 'round',
          col: '#5a4630',
          rim: '#fff2cf',
          from: 0.6,
          to: 0.72,
        },
        { n: 1, y: 10, h: 10, w: 0.62, kind: 'point', from: 0.4, to: 0.6 },
        { n: 1, y: 0, h: 7, w: 0.5, kind: 'round', col: '#2a1c14', from: 0.4, to: 0.6 },
        { n: 1, y: 0, h: 5.4, w: 0.5, kind: 'round', col: '#2a1c14', from: 0.28, to: 0.4 },
        { n: 1, y: 0, h: 5.4, w: 0.5, kind: 'round', col: '#2a1c14', from: 0.6, to: 0.72 },
      ],
      f: [row(14, 7, 1)],
    });
    m += v.roof(-79, 0, 6, 13, 27, 10, lead, 'x', { wall: stone, gable: [row(28.4, 4, 3)] });
    for (const z of [-27.5, 27.5])
      m +=
        v.ngon(-79, z, 3.6, 3.6, 0, 31, stone, 8, {
          win: [row(8, 8, 1, 0.4), row(20, 8, 1, 0.4)],
        }) + v.ngon(-79, z, 3.8, 0, 31, 13, stone, 8);
    let front = roofs(a, 20, 116, 212, 17, 8, '#d9c79c', '#a5563c', 4);
    front += roofs(a, 330, 402, 213, 17, 6, '#d9c79c', '#a5563c', 4);
    front += ground(a, 215, '#6f9a4a');
    front += way(a, 196, 209, 9, 170, 40, '#cbb88f');
    front += `<path d="M150 229q24 -4 52 0q-20 4 -52 0z" fill="#b9c6cc" opacity="0.8"/>`;
    front += folk(a, [
      [140, 228, 22, 2, { pose: 'book' }],
      [152, 231, 22, 1, { pose: 'book', flip: true }],
      [206, 226, 21, 0],
      [250, 232, 23, 4, { pose: 'staff', flip: true }],
      [262, 233, 22, 3, { head: 'veil' }],
    ]);
    front += grove(a, [
      [34, 226, 40, 'round'],
      [386, 228, 44, 'round'],
      [366, 224, 30, 'round'],
    ]);
    return { back, main: m, front, box: [140, 17, 292, 212], tear: [166, 20, 240, 180] };
  },
};

/** Cologne: the finished choir and the stump of the south tower with its crane, over the Rhine. */
const cologne: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [stone, slate] = ['#a99f98', '#59606f'];
    const v = new View(a, [120, 4, 190], [-14, 0], 345, 214, 178, [0.7, 0.45, 0.5]);
    const o: Nave = {
      x0: 0,
      x1: 40,
      n: 5,
      hw: 8,
      aw: 21,
      ha: 18,
      hr: 23,
      hn: 45,
      rise: 17,
      stone,
      roof: slate,
      fly: true,
    };
    let back = sky(a, ['#2f2b52', '#7a4b78', '#d47a68', '#f6c27a'], 180);
    back += clouds(a, 58, 5, '#c97f84', 0.6, 40) + clouds(a, 112, 4, '#f0a878', 0.55, 24);
    back += sunDisc(a, 60, 158, 9, '#ffd28a') + ridge(a, 182, '#6b5470', 7, 6);
    // The low nave under wooden roofs, and the great tower left standing with its crane.
    const deep = (y: number, h: number, n = 2): Win => ({ n, y, h, w: 0.52, kind: 'point' });
    let m = v.box(-78, -20, 26, 26, 0, 12, stone);
    const face: Win[] = [deep(3, 18), deep(26, 24)];
    m += v.box(-78, 20, 28, 28, 0, 56, stone, { f: face, r: face });
    for (const y of [23, 53]) m += v.box(-78, 20, 29.4, 29.4, y, 1.6, stone, { line: 0.35 });
    for (const x of [-92, -78, -64])
      m += v.box(x, 34.6, 3.4, 3, 0, 52, stone) + v.spire(x, 34.6, 3.4, 52, 9, stone);
    m += v.box(-63.6, 6.4, 3, 3.4, 0, 52, stone) + v.spire(-63.6, 6.4, 3.4, 52, 9, stone);
    // The treadwheel crane under its slate hood.
    const wood = '#7a5232';
    m += v.box(-78, 20, 8, 8, 57, 9, wood) + v.spire(-78, 20, 11, 66, 11, slate);
    m +=
      v.lines(
        [
          [
            [-78, 60, 22],
            [-52, 79, 24],
          ],
          [
            [-78, 74, 22],
            [-52, 79, 24],
          ],
        ],
        INK,
        2.6,
        1,
      ) +
      v.lines(
        [
          [
            [-78, 60, 22],
            [-52, 79, 24],
          ],
          [
            [-78, 74, 22],
            [-52, 79, 24],
          ],
        ],
        lighten(wood, 0.12),
        1.6,
        1,
      );
    m += v.line([-52, 79, 24], [-52, 60, 24], INK, 0.6, 1) + v.box(-52, 24, 4, 3, 56, 4, '#cfc4b4');
    m += v.box(-32, 0, 66, 40, 0, 14, stone, {
      f: [{ n: 7, y: 3, h: 9, w: 0.42, kind: 'point' }],
    });
    m += v.roof(-32, 10, 66, 22, 14, 9, '#8a5a40');
    // The choir: transept wall, flying arches, chapels and the great slate roof.
    m +=
      v.box(-4, 0, 9, 52, 0, 26, stone, { f: [deep(5, 17, 1)] }) +
      v.box(-3, 0, 5, 18, 0, 62, stone);
    m += nave(v, o) + chevet(v, o, 40, 14);
    m += crux(a, v.P([42, 61, 0]), 10);
    m += v.ngon(16, 0, 1.6, 1.6, 60, 7, slate, 6) + v.ngon(16, 0, 2, 0, 67, 14, slate, 6);
    // The town wall and the river with its ships.
    const wall = '#8f8078';
    let quay =
      block(a, 210, 199, 400, 15, 0, wall) + courses(a, 11, 409, 199, 15, 4, '#5a4c4a', 0.6);
    quay += merlons(a, 11, 409, 184, 4, wall);
    for (const x of [44, 330])
      quay +=
        drum(a, x, 199, 11, 25, wall, { k: 0.18 }) +
        cupola(a, x, 174, 13, 16, slate, 'cone', { finial: '#c9a24a' }) +
        `<path d="${archPath(x, 190, 3, 6)}" fill="#ffcf7a"/>`;
    quay += `<path d="${archPath(196, 199, 12, 13)}" fill="#2a1c20"/>`;
    const river = waters(a, 199, B, '#8a5a72', 62);
    let front = roofs(a, 60, 326, 190, 13, 17, '#c9b49a', '#7a4a44', 3) + quay + river;
    front += `<g opacity="0.34"><path d="M120 200h70l-8 34h-50z" fill="#3a2a40"/><path d="M196 200h96l-14 38h-66z" fill="#2f2438"/></g>`;
    front += boat(a, 104, 222, 54) + boat(a, 356, 214, 40, true) + boat(a, 250, 232, 62, true);
    const life =
      [
        [150, 194],
        [230, 194],
        [282, 194],
      ]
        .map(([x, y]) => glow(a, x!, y!, 9, '#ffc873', 0.9))
        .join('') + glow(a, 226, 150, 20, '#ffca7a', 0.45);
    return { back, main: m, front, life, box: [92, 40, 318, 192], tear: [150, 56, 310, 210] };
  },
};

/** A river cog under a square sail, or with the sail furled. */
function boat(a: Art, x: number, y: number, s: number, furled = false): string {
  const wood = '#6e4a32';
  let out = a.p.line(`M${f(x)} ${f(y - s * 0.1)}V${f(y - s * 0.72)}`, INK, 1.4);
  out += furled
    ? a.p.line(`M${f(x - s * 0.22)} ${f(y - s * 0.62)}h${f(s * 0.44)}`, '#e6d8bc', 2.4)
    : a.p.shape(
        `M${f(x - s * 0.24)} ${f(y - s * 0.68)}h${f(s * 0.48)}q${f(s * 0.07)} ${f(s * 0.22)} 0 ${f(s * 0.44)}h${f(-s * 0.48)}q${f(s * 0.07)} ${f(-s * 0.22)} 0 ${f(-s * 0.44)}z`,
        '#e9dcc0',
        { line: 0.5 },
      ) +
      a.p.line(
        `M${f(x - s * 0.08)} ${f(y - s * 0.68)}q${f(s * 0.05)} ${f(s * 0.22)} 0 ${f(s * 0.44)}M${f(x + s * 0.1)} ${f(y - s * 0.68)}q${f(s * 0.05)} ${f(s * 0.22)} 0 ${f(s * 0.44)}`,
        '#a8352b',
        s * 0.045,
        0.8,
      );
  out += a.p.shape(
    `M${f(x - s * 0.5)} ${f(y - s * 0.24)}Q${f(x - s * 0.42)} ${f(y + s * 0.02)} ${f(x - s * 0.28)} ${f(y + s * 0.03)}H${f(x + s * 0.28)}Q${f(x + s * 0.42)} ${f(y + s * 0.02)} ${f(x + s * 0.5)} ${f(y - s * 0.24)}Q${f(x)} ${f(y - s * 0.04)} ${f(x - s * 0.5)} ${f(y - s * 0.24)}Z`,
    wood,
  );
  return (
    out +
    a.p.line(
      `M${f(x - s * 0.42)} ${f(y - s * 0.1)}Q${f(x)} ${f(y + s * 0.05)} ${f(x + s * 0.42)} ${f(y - s * 0.1)}`,
      darken(wood, 0.4),
      0.6,
    )
  );
}

/** Florence: Brunelleschi's dome of red tiles and white ribs above the city's roofs. */
const florence: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [white, tile, green, pink] = ['#f0e8d8', '#c4603c', '#5d7a68', '#d9a596'];
    const v = new View(a, [96, 62, 188], [-26, 0], 356, 222, 99, [-0.35, 0.6, 0.72]);
    let back =
      sky(a, ['#4f94cf', '#a9d3e4', '#f7ecd2'], 112) + clouds(a, 36, 4, '#ffffff', 0.85, 24);
    back += ridge(a, 108, '#93aabb', 22, 5) + ridge(a, 116, '#87a184', 15, 6);
    back += ridge(a, 124, '#7d9560', 9, 8);
    back += roofs(a, L, R, 134, 13, 34, '#ead9b4', '#c06a48', 8);
    back += roofs(a, L, R, 158, 18, 25, '#ead9b4', '#bf6644', 9);
    const panel = (y: number, h: number, n: number): Win[] => [
      { n, y, h, w: 0.72, kind: 'flat', col: green },
      { n, y: y + 0.8, h: h - 1.6, w: 0.56, kind: 'flat', col: white },
      { n, y: y + 1.6, h: h - 3.2, w: 0.3, kind: 'flat', col: pink },
    ];
    // Giotto's bell tower, beside the west front.
    const camp: Win[] = [
      ...panel(1, 11, 4),
      ...panel(13, 11, 4),
      ...[27, 42].flatMap((y): Win[] => [
        ...panel(y, 13, 1).slice(0, 2),
        { n: 2, y: y + 2, h: 9.4, w: 0.36, kind: 'point' },
      ]),
      { n: 1, y: 58, h: 22, w: 0.86, kind: 'flat', col: green },
      { n: 1, y: 59, h: 20, w: 0.78, kind: 'flat', col: white },
      { n: 3, y: 61, h: 15.4, w: 0.62, kind: 'point', from: 0.16, to: 0.84 },
    ];
    let m =
      v.box(-104, 0, 5, 40, 0, 32, white) +
      v.box(-60, 0, 86, 19, 0, 42, white, {
        f: [{ n: 4, y: 33, h: 6, kind: 'rose' }],
      });
    m += v.roof(-60, 0, 86, 21, 42, 6, tile);
    m += v.box(-60, 0, 86, 41, 0, 26, white, {
      f: [...panel(3, 20, 12), { n: 4, y: 6, h: 15, w: 0.12, kind: 'point' }],
    });
    m += v.face(
      [
        [-103, 26, 21],
        [-17, 26, 21],
        [-17, 32, 9.5],
        [-103, 32, 9.5],
      ],
      tile,
    );
    m += v.box(-94, 33, 14.4, 14.4, 0, 82, white, { f: camp, r: camp });
    for (const y of [12, 25, 40.6, 56])
      m += v.box(-94, 33, 15.4, 15.4, y, 1.2, pink, { line: 0.35 });
    m += v.box(-94, 33, 17.4, 17.4, 82, 3, white) + v.spire(-94, 33, 14, 85, 4, tile);
    // The tribunes with their ribbed half domes, the drum with its round windows.
    const tribune = (x: number, z: number): string =>
      v.ngon(x, z, 19, 19, 0, 27, white, 8, {
        win: [...panel(3, 21, 3), { n: 1, y: 6, h: 16, w: 0.16, kind: 'point' }],
      }) +
      v.ngon(x, z, 19.8, 19.8, 26, 1.6, pink, 8) +
      v.ngon(x, z, 18, 13, 28, 8, tile, 8) +
      v.ngon(x, z, 13, 0, 36, 5, tile, 8);
    m += tribune(0, 0 - 22);
    m += v.ngon(0, 0, 29, 29, 26, 14, white, 8, { win: panel(28, 10, 5) });
    m += tribune(24, 0) + tribune(0, 24);
    m += v.ngon(0, 0, 27.4, 27.4, 38, 16, white, 8, {
      win: [...panel(39.4, 13, 1), { n: 1, y: 41.4, h: 9.4, kind: 'rose', rim: '#fffaf0' }],
    });
    m += v.ngon(0, 0, 28.4, 28.4, 53.4, 2, pink, 8);
    // The dome: eight curved fields between white ribs.
    const N = 10;
    const rib = (i: number, k: number, out = 0): V3 => {
      const t = Math.PI / 8 + (i / 8) * Math.PI * 2;
      const u = k / N;
      const r = 26.6 * Math.sqrt(1 - u ** 1.9) * (1 - 0.0 * u) + out;
      return [Math.sin(t) * Math.max(r, 3.6), 55.4 + 35 * u, Math.cos(t) * Math.max(r, 3.6)];
    };
    const ribs: string[] = [];
    for (let i = 0; i < 8; i++) {
      const low: V3[] = [rib(i, 0), rib(i + 1, 0), rib(i + 1, 5), rib(i, 5)];
      if (!v.sees(low)) continue;
      const edge = [
        ...Array.from({ length: N + 1 }, (_, k) => rib(i, k)),
        ...Array.from({ length: N + 1 }, (_, k) => rib(i + 1, N - k)),
      ].map((q) => v.P(q));
      m += poly(a, edge, v.lit(tile, low), { line: 0.5 });
      const rows: (readonly [V3, V3])[] = [];
      for (let k = 1; k < 20; k++) rows.push([rib(i, k / 2), rib(i + 1, k / 2)]);
      m += v.lines(rows, darken(tile, 0.45), 0.35, 0.5);
      const eyes = [1.4, 3.6, 5.8].map((k) => {
        const [p, q] = [rib(i, k), rib(i + 1, k)];
        const [x, y] = v.P([(p[0] + q[0]) / 2, p[1], (p[2] + q[2]) / 2]);
        return `M${f(x - 0.9)} ${f(y)}a0.9 1.1 0 1 0 1.8 0a0.9 1.1 0 1 0 -1.8 0z`;
      });
      m += `<path d="${eyes.join('')}" fill="#3a2018"/>`;
      for (const j of [i, i + 1])
        ribs.push(`M${Array.from({ length: N + 1 }, (_, k) => v.S(rib(j, k, 0.5))).join('L')}`);
    }
    m += a.p.line(ribs.join(''), INK, 3.1) + a.p.line(ribs.join(''), '#fbf5e8', 2.1);
    // The marble lantern, its ball and cross.
    m += v.ngon(0, 0, 5.4, 5.4, 89.6, 1.6, white, 8);
    m += v.ngon(0, 0, 3.4, 3.4, 91, 11, white, 8, {
      win: [{ n: 1, y: 92, h: 8.6, w: 0.44, kind: 'round' }],
    });
    m += v.ngon(0, 0, 4.4, 4.4, 102, 1.2, white, 8) + v.ngon(0, 0, 3.6, 0, 103, 8, white, 8);
    const [bx, by] = v.P([0, 112, 0]);
    m +=
      `<circle cx="${f(bx)}" cy="${f(by)}" r="2.6" fill="#e8bd4a" stroke="${INK}" stroke-width="0.5"/>` +
      crux(a, [bx, by - 2], 6);
    let front = roofs(a, L + 4, R - 4, 206, 25, 16, '#ecdab2', '#c8694a', 7);
    front += roofs(a, L, R, 233, 32, 13, '#e8d2a4', '#b95c3e', 5);
    front += block(a, 52, 232, 15, 74, 9, '#cfa878') + merlons(a, 44, 60, 158, 4, '#cfa878');
    front += `<path d="${archPath(52, 176, 5, 9)}${archPath(52, 200, 4, 7)}" fill="#3a2a22"/>`;
    front += grove(a, [
      [376, 226, 46, 'cypress'],
      [388, 230, 38, 'cypress'],
    ]);
    let birds = '';
    for (const [x, y] of [
      [118, 58],
      [132, 52],
      [128, 66],
      [330, 62],
      [342, 57],
    ] as const)
      birds += `M${x - 4} ${y}q2 -2.4 4 0q2 -2.4 4 0`;
    front += a.p.line(birds, '#3a3a44', 0.7, 0.8);
    return { back, main: m, front, box: [92, 15, 330, 206], tear: [150, 16, 320, 190] };
  },
};

/** The Alhambra: red walls and towers on their wooded hill, the snow of the Sierra Nevada behind. */
const alhambra: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const [clay, tile] = ['#cb7146', '#b9805a'];
    const v = new View(a, [-70, 16, 430], [-6, 0], 505, 212, 134, [-0.75, 0.5, 0.42]);
    let back = sky(a, ['#4a78b4', '#a8bfd6', '#f3cfa6', '#f8dcae'], 130);
    back += clouds(a, 34, 4, '#fbe3cf', 0.7, 20);
    back += peaks(
      a,
      124,
      '#8ea0bc',
      [
        [64, 62, 110],
        [168, 84, 120],
        [262, 74, 110],
        [360, 88, 120],
      ],
      true,
    );
    back += ridge(a, 126, '#8b9a92', 12, 6) + ridge(a, 134, '#8a8f5e', 8, 5);
    back += a.p.shape(`M${L} 150Q60 128 110 126L330 122Q380 122 ${R} 140V${B}H${L}Z`, '#a8724a', {
      line: 0.4,
    });
    const slit = (y: number, h: number, n = 1): Win => ({ n, y, h, w: 0.16, kind: 'round' });
    const teeth = (x: number, z: number, w: number, d: number, y: number): string =>
      v.teeth([x - w / 2, z + d / 2], [x + w / 2, z + d / 2], y, 2.4, clay) +
      v.teeth([x - w / 2, z - d / 2], [x - w / 2, z + d / 2], y, 2.4, clay);
    const tower = (
      x: number,
      z: number,
      w: number,
      y: number,
      h: number,
      wins: Win[] = [],
    ): string => v.box(x, z, w, w, y, h, clay, { f: wins, l: wins }) + teeth(x, z, w, w, y + h);
    const wall = (x: number, z: number, w: number, y: number, h: number): string =>
      v.box(x, z, w, 4, y, h, clay, {}) + teeth(x, z, w, 4, y + h);
    const hipped = (x: number, z: number, w: number, d: number, y: number, h: number): string =>
      v.box(x, z, w, d, y, h, '#e6c79c', {
        f: [{ n: Math.round(w / 6), y: y + h * 0.4, h: h * 0.4, w: 0.3 }],
      }) +
      v.ngon(x, z, (Math.max(w, d) * 1.1) / Math.SQRT2, 0, y + h, 5, tile, 4, { rot: Math.PI / 4 });
    // Palaces behind the wall, with the lantern of the Hall of the Two Sisters.
    let m = '';
    for (const [x, z, w, d, h] of [
      [-128, -36, 26, 20, 15],
      [-98, -44, 24, 20, 17],
      [-30, -40, 30, 20, 16],
      [2, -34, 26, 20, 14],
    ] as const)
      m += hipped(x, z, w, d, 0, h);
    m += v.ngon(-66, -40, 8, 8, 12, 12, '#e6c79c', 8, { win: [{ n: 2, y: 17, h: 5, w: 0.4 }] });
    m += v.ngon(-66, -40, 9, 0, 24, 7, tile, 8);
    // The Alcazaba at the hill's western point, with the watch tower.
    m += tower(150, -46, 17, 0, 40, [slit(12, 4), slit(27, 4)]);
    m += tower(84, -40, 13, 0, 36, [slit(24, 4)]) + tower(112, -44, 11, 0, 26, [slit(16, 4)]);
    m += wall(118, -14, 84, -6, 18) + tower(92, -10, 9, -6, 25) + tower(126, -10, 9, -6, 25);
    m += tower(160, -8, 11, -8, 26);
    m +=
      wall(118, 8, 96, -14, 13) +
      wall(44, -10, 60, -4, 16) +
      tower(58, -4, 11, -8, 27, [slit(8, 4)]);
    m += tower(26, 0, 12, -8, 30, [slit(12, 4)]);
    // The long north wall, the arcade of the Partal, the great Comares tower.
    m += wall(-28, -4, 90, -8, 19) + wall(-128, -4, 96, -8, 17);
    m += v.box(-128, 0, 26, 8, -6, 17, '#e0b98a', {
      f: [{ n: 5, y: 1, h: 8, w: 0.72, kind: 'round', col: '#4a3026', rim: '#f6e6c6' }],
    });
    m += v.roof(-128, 0, 28, 10, 11, 4, tile) + tower(-112, 2, 9, -8, 26, [slit(9, 4, 2)]);
    m += tower(-172, 2, 13, -8, 27, [slit(10, 4)]);
    const comares: Win[] = [
      { n: 3, y: 8, h: 9, w: 0.36, kind: 'round', rim: '#e8b98a' },
      { n: 5, y: 21, h: 4, w: 0.3, kind: 'round' },
    ];
    m += tower(-58, 6, 27, -16, 52, comares) + v.box(-58, 6, 11, 11, 36, 5, clay);
    m += tower(-14, 2, 11, -9, 26, [slit(9, 4)]);
    // Woods on the slope, the white houses and cypresses of the hill across the valley.
    let front = '';
    for (let i = 0; i < 5; i++)
      for (let k = 0; k < 7; k++)
        front += thicket(
          a,
          L + k * 57,
          Math.min(R, L + 60 + k * 57),
          172 + i * 10,
          11 + i * 1.6,
          ['#4c6b38', '#6a7f3e', '#8a8a44', '#40603a'][Math.floor(a.r() * 4)]!,
        );
    const white = (x: number, y: number, w: number, h: number): string =>
      block(a, x, y, w, h, w * 0.4, '#f3e8d4') +
      gableRoof(a, x, y - h, w * 1.08, w * 0.2, w * 0.44, tile, 'side') +
      `<path d="${archPath(x - w * 0.2, y - h * 0.4, w * 0.13, h * 0.32)}${archPath(x + w * 0.2, y - h * 0.4, w * 0.13, h * 0.32)}" fill="#4a3428"/>`;
    front +=
      white(388, 214, 38, 22) +
      white(334, 222, 34, 20) +
      white(290, 230, 30, 17) +
      white(374, 240, 48, 20);
    front += grove(a, [
      [308, 232, 58, 'cypress'],
      [356, 226, 66, 'cypress'],
      [318, 236, 44, 'cypress'],
    ]);
    front += poly(
      a,
      [
        [L, 222],
        [212, 226],
        [236, B],
        [L, B],
      ],
      '#c9a27a',
    );
    front += block(a, 112, 222, 204, 7, 0, '#e6d3b0');
    front += folk(a, [
      [58, 236, 27, 0, { pose: 'sit' }],
      [84, 236, 27, 1, { pose: 'sit' }],
      [120, 236, 29, 2, { pose: 'raise' }],
      [140, 237, 29, 3, { head: 'veil' }],
      [186, 236, 28, 4, { pose: 'staff', flip: true }],
    ]);
    const life = [
      [-66, 9, 20],
      [-50, 9, 20],
      [-128, 4, 5],
    ]
      .map(([x, y, z]) => {
        const [px, py] = v.P([x!, y!, z!]);
        return glow(a, px, py, 9, '#ffc873', 0.75);
      })
      .join('');
    return { back, main: m, front, life, box: [14, 72, 406, 166], tear: [112, 100, 172, 175] };
  },
};

/** A town house with a stepped gable, snow on its steps. */
function stepGable(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  lit: boolean,
): string {
  const n = 5;
  const peak = w * 0.72;
  let d = `M${f(x - w / 2)} ${f(y)}V${f(y - h)}`;
  let snow = '';
  for (let i = 0; i < n; i++) {
    const t = ((i + 1) * peak) / n;
    d += `V${f(y - h - t)}H${f(x - w / 2 + ((i + 1) * w * 0.44) / n)}`;
    snow += `M${f(x - w / 2 + (i * w * 0.44) / n)} ${f(y - h - t)}h${f((w * 0.44) / n)}`;
    snow += `M${f(x + w / 2 - (i * w * 0.44) / n)} ${f(y - h - t)}h${f((-w * 0.44) / n)}`;
  }
  d += `H${f(x + w * 0.06)}`;
  for (let i = n - 1; i >= 0; i--)
    d += `H${f(x + w / 2 - ((i + 1) * w * 0.44) / n)}V${f(y - h - (i * peak) / n)}`;
  let out = a.p.shape(`${d}H${f(x + w / 2)}V${f(y)}Z`, col);
  const glass = lit ? '#ffcf78' : '#3a3444';
  for (let k = 0; k < 3; k++) {
    const m = k === 2 ? 1 : 3;
    out += arcade(
      a,
      x,
      y - h * (0.36 + k * 0.42) + (k === 2 ? 2 : 0),
      k === 2 ? w * 0.3 : w * 0.84,
      h * 0.22,
      m,
      {
        fill: k === 1 || a.r() > 0.5 ? glass : '#4a4050',
        rim: '#e6d2a8',
        gap: 0.44,
      },
    );
  }
  out += `<path d="${archPath(x, y, w * 0.2, h * 0.26)}" fill="#3a2418"/>`;
  return out + a.p.line(snow, '#f6f8fc', 1.8);
}

/** Bruges: the bell tower over its market hall on a winter evening, windows lit, snow falling. */
const belfry: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [brick, pale, snow] = ['#b9774a', '#e2cba0', '#eef2f8'];
    const v = new View(a, [62, 3, 262], [0, 0], 474, 210, 203, [-0.4, 0.6, 0.7]);
    let back = sky(a, ['#1b2750', '#3f4f86', '#a5749a', '#f0b48a'], 200);
    back += clouds(a, 84, 5, '#6a6496', 0.55, 50) + ground(a, 200, '#dfe6f0', 'none');
    for (const [x, w, h, c] of [
      [32, 36, 44, '#a5613f'],
      [70, 34, 50, '#d9c094'],
      [346, 32, 48, '#cfae7c'],
      [382, 38, 44, '#a5613f'],
    ] as const)
      back += stepGable(a, x, 206, w, h, c, true);
    const lit: string[] = [];
    // Openings that are dark while the tower is built and shine when it is finished.
    const lamp = (p: V3, q: V3, list: readonly Win[]): void => {
      if (v.sees([p, q, [q[0], 9, q[2]]]))
        lit.push(
          v.wins(
            p,
            q,
            list.map((w) => ({ ...w, col: '#ffd27c' })),
          ),
        );
    };
    const hallWin: Win[] = [
      { n: 9, y: 7.5, h: 5, w: 0.42, kind: 'point' },
      { n: 9, y: 0, h: 5.4, w: 0.56, kind: 'point', col: '#3a2a26' },
    ];
    let m = v.box(0, -22, 84, 44, 0, 15, brick, { f: hallWin, r: hallWin });
    lamp([-42, 0, 0], [42, 0, 0], hallWin.slice(0, 1));
    m +=
      v.roof(0, -4, 86, 9, 15, 8, snow) + v.roof(38, -22, 9, 44, 15, 8, snow, 'z', { wall: brick });
    m += v.teeth([-42, 0], [42, 0], 15, 1.6, pale);
    for (const x of [-40, 40])
      m += v.ngon(x, 0, 2.2, 2.2, 0, 19, brick, 6) + v.ngon(x, 0, 2.6, 0, 19, 8, snow, 6);
    // Two square storeys with corner turrets, then the eight-sided top.
    const g = (y: number, h: number, n: number, w: number): Win => ({
      n,
      y,
      h,
      w,
      kind: 'point',
      rim: pale,
    });
    const s1: Win[] = [g(13, 12, 2, 0.4), g(27, 5, 3, 0.4)];
    const s2: Win[] = [g(37, 13, 2, 0.46)];
    m += v.box(0, 2, 17, 17, 0, 33, brick, { f: [...s1, g(0, 8, 1, 0.34)], r: s1 });
    lamp([-8.5, 0, 10.5], [8.5, 0, 10.5], s1);
    lamp([8.5, 0, 10.5], [8.5, 0, -6.5], s1);
    for (const y of [11, 25.4, 32.6]) m += v.box(0, 2, 18, 18, y, 0.8, pale, { line: 0.3 });
    const turrets = (w: number, y: number, h: number, cap: number, r: number): string =>
      (
        [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const
      )
        .map(
          ([sx, sz]) =>
            v.ngon(sx * w, 2 + sz * w, r, r, y, h, brick, 6) +
            v.ngon(sx * w, 2 + sz * w, r * 1.25, 0, y + h, cap, snow, 6),
        )
        .join('');
    m += v.teeth([-9, 11], [9, 11], 33.4, 1.6, pale) + turrets(8, 30, 9, 7, 1.5);
    m += v.box(0, 2, 13.6, 13.6, 33.4, 20, brick, { f: s2, r: s2 });
    lamp([-6.8, 0, 8.8], [6.8, 0, 8.8], s2);
    lamp([6.8, 0, 8.8], [6.8, 0, -4.8], s2);
    m += v.box(0, 2, 14.6, 14.6, 52.4, 1.2, pale, { line: 0.3 });
    const [bx, by] = v.P([0, 47, 9]);
    m += v.teeth([-7.2, 9.2], [7.2, 9.2], 53.6, 1.5, pale) + turrets(6.6, 50, 10, 7, 1.3);
    const top: Win[] = [{ n: 1, y: 56, h: 20, w: 0.56, kind: 'point', rim: pale }];
    m += v.ngon(0, 2, 6, 6, 53.6, 27, pale, 8, { win: top });
    m += v.ngon(0, 2, 6.6, 6.6, 80, 1, pale, 8);
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const [px, pz] = [Math.sin(t) * 6.4, 2 + Math.cos(t) * 6.4];
      m += v.ngon(px, pz, 0.6, 0.6, 78, 5, pale, 4) + v.ngon(px, pz, 0.8, 0, 83, 4, pale, 4);
    }
    m += v.ngon(0, 2, 4.6, 0, 81, 17, '#7a8496', 8) + crux(a, v.P([0, 97, 2]), 6);
    lit.push(glow(a, bx, by, 22, '#ffd27c', 0.35));
    // The clock's bell hour, market stalls with cloth, and people in the snow.
    let front = `<path d="M${L} 212Q120 205 210 208T${R} 211V${B}H${L}Z" fill="#e9eef6"/>`;
    let tracks = '';
    for (let i = 0; i < 26; i++)
      tracks += `M${f(rnd(a, L, R))} ${f(rnd(a, 214, 236))}h${f(rnd(a, 6, 16))}`;
    front += a.p.line(tracks, '#a9b4cc', 0.8, 0.7);
    const stall = (x: number, y: number, c: string, bolts: readonly string[]): string => {
      let o = a.p.line(`M${x - 17} ${y}v-24M${x + 17} ${y}v-24`, '#5a3e28', 1.6);
      o += block(a, x, y, 34, 9, 4, '#8a5f3c');
      bolts.forEach((b, i) => {
        o += a.p.shape(`M${x - 14 + i * 7.4} ${y - 9}v-5.6q3 -2 6 0v5.6z`, b, { line: 0.4 });
      });
      o += a.p.shape(`M${x - 21} ${y - 22}L${x - 15} ${y - 32}H${x + 15}L${x + 21} ${y - 22}Z`, c);
      o += a.p.line(`M${x - 15} ${y - 32}H${x + 15}`, '#f8fafd', 2.6);
      return o + glow(a, x, y - 17, 15, '#ffc56a', 0.7);
    };
    front += stall(70, 226, '#a8352b', ['#2f4f9a', '#a8352b', '#e6c25a', '#3f6b3a']);
    front += stall(334, 224, '#2f4f9a', ['#6a2f5e', '#e8dcc0', '#a8352b', '#2f4f9a']);
    front += folk(a, [
      [104, 230, 25, 1, { pose: 'offer', flip: true }],
      [120, 233, 25, 4, { head: 'veil' }],
      [176, 226, 22, 2],
      [200, 233, 25, 0, { pose: 'carry' }],
      [246, 228, 23, 3, { flip: true }],
      [296, 232, 25, 5, { pose: 'offer' }],
      [368, 230, 24, 2, { pose: 'staff', flip: true }],
    ]);
    let flakes = '';
    for (let i = 0; i < 130; i++)
      flakes += `<circle cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, 14, B))}" r="${f(rnd(a, 0.5, 1.3))}"/>`;
    front += `<g fill="#ffffff" opacity="0.85">${flakes}</g>`;
    return {
      back,
      main: m,
      front,
      life: lit.join(''),
      box: [132, 20, 298, 207],
      tear: [172, 20, 232, 200],
    };
  },
};

/** Palermo: inside the royal chapel, gold mosaic walls under the honeycombed ceiling. */
const cappella: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [gold, marble] = ['#d9a83c', '#e8e0cf'];
    const v = new View(a, [0, 3, 15], [0, 0], 322, 210, 146, [0.1, 0.5, 0.85]);
    const back =
      sky(a, ['#5f9ad0', '#cfe2e4', '#f6e6c0'], 150) +
      clouds(a, 50, 4, '#ffffff', 0.8, 30) +
      block(a, 210, 170, 420, 74, 0, '#d9b98a') +
      merlons(a, L, R, 96, 7, '#d9b98a') +
      arcade(a, 210, 170, 390, 40, 11, { fill: '#a8875c', kind: 'point' }) +
      ground(a, 170, '#cfb78e', 'stone');
    const flat = (p: readonly V3[], col: string, line: number | false = 0.4): string =>
      poly(
        a,
        p.map((q) => v.P(q)),
        col,
        { line },
      );
    const [N, zf, wall, eave] = [8, -17, 3.7, 9.6];
    let m = `<rect x="${L}" y="11" width="${R - L}" height="${B - 11}" fill="#6a4a26"/>`;
    // The floor of cut marbles.
    m += v.planeY(0, -9, 9, 6, zf, '#c9b498');
    for (let i = 0; i < 9; i++)
      for (let k = -1; k <= 1; k++) {
        const z = 2 - i * 2.1;
        const [x, w] = [k * 2.3, 0.86];
        m += v.planeY(0, x - w, x + w, z + w, z - w, (i + k) % 2 ? '#8a3a34' : '#4f7a68', 0.35);
        m += flat(
          [
            [x, 0, z + w * 0.7],
            [x + w * 0.7, 0, z],
            [x, 0, z - w * 0.7],
            [x - w * 0.7, 0, z],
          ],
          '#ead9a8',
          0.3,
        );
      }
    // The end wall: the sanctuary arch, its half dome with a jewelled cross.
    m += v.planeZ(zf, -wall, wall, 0, 12, gold);
    const arch = (r: number, z: number, y: number): string =>
      `M${v.S([-r, 0, z])}L${Array.from({ length: 13 }, (_, i) => {
        const t = Math.PI * (1 - i / 12);
        return v.S([Math.cos(t) * r, y + Math.sin(t) * r * 1.16, z]);
      }).join('L')}L${v.S([r, 0, z])}Z`;
    m +=
      a.p.shape(arch(3.1, zf, 5.4), '#8a3a34', { line: 0.4 }) +
      a.p.shape(arch(2.8, zf, 5.4), '#f0cf72', { line: 0.4 });
    m += a.p.shape(arch(1.9, zf - 3, 5), '#c48f2c', { line: 0.4 });
    m += v.planeZ(zf - 3, -1.9, 1.9, 0, 3, marble, 0.3);
    const [cx, cy] = v.P([0, 4.6, zf - 3]);
    m += glow(a, cx, cy - 5, 20, '#fff3c0', 0.9) + crux(a, [cx, cy], 13, '#fbe9a8');
    m += v.planeZ(zf + 0.6, -1, 1, 0, 1.1, '#f6f0e2');
    for (let i = 0; i < 3; i++)
      m += v.planeZ(zf + 3 - i * 0.7, -3.4, 3.4, i * 0.2, i * 0.2 + 0.2, '#efe6d2', 0.3);
    // On each side: the aisle wall, the arcade on its granite columns, the wall of mosaic above it.
    const step = 3.1;
    for (const s of [-1, 1]) {
      const X = s * wall;
      const O = s * 7.4;
      m += v.planeX(O, 8, zf, 0, 2.6, marble);
      m += v.planeX(O, 8, zf, 2.6, 8, '#b98a30');
      m += flat(
        [
          [O, 8, 8],
          [O, 8, zf],
          [X, 9, zf],
          [X, 9, 8],
        ],
        '#7a5426',
      );
      for (const y of [2.9, 7.4]) {
        m += v.line([O, y, 8], [O, y, zf], '#8a3a34', 2.6, 0.9);
        m += v.line([O, y, 8], [O, y, zf], '#f6dc8a', 0.8, 0.9);
      }
      for (let i = 0; i < 7; i++) {
        const z = 5.6 - i * 3.1;
        const A: V3 = [O, 0, z + s * 1.2];
        const C: V3 = [O, 0, z - s * 1.2];
        m += v.wins(A, C, [
          { n: 1, y: 3.7, h: 3.1, w: 0.62, kind: 'round', col: '#2f5a7a', rim: '#fbe6a2' },
          { n: 1, y: 4, h: 2.4, w: 0.36, kind: 'round', col: '#fff1c4', rim: '#8a6a2c' },
        ]);
        m += v.planeX(O, z + 1.1, z - 1.1, 0.5, 2.1, '#8a3a4a', 0.3);
        m += v.planeX(O, z + 0.7, z - 0.7, 0.8, 1.8, '#d9c79c', 0.3);
        const [px, py] = v.P([O, 5.1, z - 1.55]);
        const k = v.scale(O, z - 1.55);
        m += a.p.line(`M${f(px)} ${f(py + k)}v${f(-k * 0.9)}`, '#6a4a22', 1.2);
        m += `<ellipse cx="${f(px)}" cy="${f(py - k * 0.3)}" rx="${f(k * 0.34)}" ry="${f(k * 0.6)}" fill="#5a7f4a"/>`;
      }
      // The arcade as one piece of wall with pointed openings.
      const z0 = 8.4;
      let d = `M${v.S([X, 3.7, z0])}L${v.S([X, eave, z0])}L${v.S([X, eave, zf])}L${v.S([X, 3.7, zf])}Z`;
      const holes: string[] = [];
      for (let i = 0; i < N + 1; i++) {
        const zc = z0 - 0.4 - (i + 0.5) * step;
        if (zc - step / 2 < zf - 0.2) continue;
        const pts = outline(0, 3.5, step * 0.8, 2.9, 'point').map(([u, y]) => v.S([X, y, zc - u]));
        holes.push(`M${pts.join('L')}Z`);
      }
      d += holes.join('');
      m += `<path d="${d}" fill="${a.p.fill(gold)}" fill-rule="evenodd" stroke="${INK}" stroke-width="0.5"/>`;
      m += a.p.line(holes.join(''), '#8a3a34', 1.7) + a.p.line(holes.join(''), '#fbe6a2', 0.7);
      // Mosaic: bands, roundels in the spandrels, palm trees between the windows.
      for (const [y, c] of [
        [6.7, '#2f5a7a'],
        [eave - 0.2, '#8a3a34'],
      ] as const)
        m +=
          v.line([X, y, z0], [X, y, zf], c, 2, 0.9) +
          v.line([X, y, z0], [X, y, zf], '#f6dc8a', 0.6, 0.9);
      for (let i = 0; i < N + 1; i++) {
        const z = z0 - 0.4 - i * step;
        if (z < zf + 0.6) continue;
        const [px, py] = v.P([X, 5.9, z]);
        const k = v.scale(X, z);
        m += `<ellipse cx="${f(px)}" cy="${f(py)}" rx="${f(k * 0.26)}" ry="${f(k * 0.46)}" fill="#2f5a7a" stroke="#fbe6a2" stroke-width="0.9"/>`;
        const [tx, ty] = v.P([X, 7.1, z]);
        m +=
          a.p.line(`M${f(tx)} ${f(ty)}v${f(-k * 1.5)}`, '#6a4a22', 1) +
          `<ellipse cx="${f(tx)}" cy="${f(ty - k * 1.6)}" rx="${f(k * 0.4)}" ry="${f(k * 0.42)}" fill="#4f7a4a"/><circle cx="${f(tx)}" cy="${f(ty - k * 1.4)}" r="${f(k * 0.1)}" fill="#c9502f"/>`;
        const zc = z - step / 2;
        if (zc > zf + 0.8) {
          m += v.planeX(X, zc + 0.42, zc - 0.42, 7.2, 9, '#fff6d8', 0.35);
          m += v.lines(
            [
              [
                [X, 7.2, zc],
                [X, 9, zc],
              ],
              [
                [X, 8.1, zc + 0.4],
                [X, 8.1, zc - 0.4],
              ],
            ],
            '#b08a3a',
            0.5,
            0.9,
          );
        }
      }
      for (let i = N; i >= 0; i--) {
        const z = z0 - 0.4 - i * step;
        if (z < zf + 0.4) continue;
        const [px, py] = v.P([X, 0, z]);
        const k = v.scale(X, z);
        const col = i % 2 ? '#a8604a' : '#b9b4ac';
        m += block(a, px, py, k * 0.9, k * 0.3, 0, '#e8dcc0');
        m += drum(a, px, py - k * 0.3, k * 0.27, k * 2.9, col, { k: 0.1, rxTop: k * 0.24 });
        m += a.p.shape(
          `M${f(px - k * 0.27)} ${f(py - k * 3.1)}L${f(px - k * 0.5)} ${f(py - k * 3.75)}H${f(px + k * 0.5)}L${f(px + k * 0.27)} ${f(py - k * 3.1)}Z`,
          '#f0cf72',
          { line: 0.4 },
        );
      }
    }
    // The wooden ceiling: honeycomb edges and painted eight-pointed stars.
    const hang: readonly Pt[] = [
      [wall, eave],
      [wall - 0.5, eave + 0.5],
      [wall - 0.95, eave + 0.55],
      [wall - 1.4, eave + 1.1],
      [wall - 1.8, eave + 1.2],
    ];
    const cols = ['#7a3a28', '#c98a3a', '#2f5a6a', '#b05a34', '#d9a850'];
    const rows = 13;
    for (let j = rows - 1; j >= 0; j--) {
      const [za, zb] = [4 - (j * 21) / rows, 4 - ((j + 1) * 21) / rows];
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const [p, q] = [hang[i]!, hang[i + 1]!];
          const zm = (za + zb) / 2;
          m += flat(
            [
              [s * p[0], p[1], za],
              [s * p[0], p[1] - (i % 2 ? 0 : 0.22), zm],
              [s * p[0], p[1], zb],
              [s * q[0], q[1], zb],
              [s * q[0], q[1], za],
            ],
            cols[(i + j) % 5]!,
            0.4,
          );
        }
      const c = hang[4]![0];
      const y = hang[4]![1];
      m += v.planeY(y, -c, c, za, zb, '#6a3524', 0.4);
      for (let i = 0; i < 3; i++) {
        const x = ((i + 0.5) / 3 - 0.5) * 2 * c;
        const [rx, rz] = [c / 3.3, (za - zb) / 2.2];
        const star = Array.from({ length: 16 }, (_, k): V3 => {
          const t = (k / 16) * Math.PI * 2;
          const r = k % 2 ? 0.66 : 1;
          return [x + Math.cos(t) * rx * r, y, (za + zb) / 2 + Math.sin(t) * rz * r];
        });
        m += flat(star, (i + j) % 2 ? '#2f6a80' : '#d9a03a', 0.35);
        const [px, py] = v.P([x, y, (za + zb) / 2]);
        m += `<circle cx="${f(px)}" cy="${f(py)}" r="1.1" fill="#fbe9b8"/>`;
      }
    }
    // Lamps, and the many peoples of the court.
    const lampAt = (x: number, z: number): string => {
      const [px, py] = v.P([x, 5, z]);
      const [, ty] = v.P([x, 10.4, z]);
      return (
        a.p.line(`M${f(px)} ${f(ty)}V${f(py)}`, '#3a2a18', 0.7) +
        a.p.shape(`M${f(px - 5)} ${f(py)}h10l-2.4 5h-5.2z`, '#e6c25a', { line: 0.4 })
      );
    };
    m += lampAt(-1.6, -7) + lampAt(1.6, -7);
    const life =
      [-1.6, 1.6].map((x) => glow(a, ...v.P([x, 4.9, -7]), 24, '#ffe6a0', 0.85)).join('') +
      glow(a, 210, 130, 90, '#ffdf8a', 0.3) +
      '';
    const front = folk(a, [
      [202, 202, 25, 0, { cloth: '#6a2f5e', trim: '#e2b84a', head: 'hair' }],
      [226, 206, 26, 1, { cloth: '#2f4f9a', trim: '#e2b84a', pose: 'offer', flip: true }],
      [150, 224, 31, 2, { head: 'turban', cloth: '#efe6d2', trim: '#3f6b3a', pose: 'book' }],
      [126, 228, 31, 3, { head: 'turban', cloth: '#3f6b3a' }],
      [274, 226, 31, 4, { cloth: '#2e2a30', trim: '#2e2a30', pose: 'book', flip: true }],
      [298, 230, 32, 5, { cloth: '#a8352b', head: 'veil' }],
    ]);
    return { back, main: m, front, life, box: [46, 14, 374, 226], tear: [150, 14, 374, 200] };
  },
};

/** Prague: the Stone Bridge with the Old Town tower in the morning mist, the castle on its hill. */
const charlesBridge: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [sand, slate] = ['#c0a277', '#5b6674'];
    const v = new View(a, [90, 26, 150], [-60, 0], 317, 239, 124, [0.55, 0.55, 0.6]);
    let back = sky(a, ['#7fa0b8', '#c9d3cb', '#f6dcae', '#f9e6c4'], 128);
    back += sunDisc(a, 352, 92, 11, '#ffe6b0') + clouds(a, 40, 4, '#fdf0dc', 0.6, 24);
    // Hradčany: the long palace, the new cathedral's choir, the white towers of Saint George.
    back += ridge(a, 116, '#93a58e', 26, 3);
    back += a.p.shape(`M${L} 96Q90 78 176 90Q236 100 270 124V136H${L}Z`, '#8ba07a', {
      line: false,
    });
    let castle =
      block(a, 92, 92, 150, 12, 0, '#e3d3ae') +
      arcade(a, 92, 88, 146, 5, 22, { fill: '#8a7a66', kind: 'flat' });
    castle += gableRoof(a, 92, 80, 152, 6, 5, '#a8624a', 'side');
    castle +=
      block(a, 118, 84, 30, 25, 0, '#cfc0a0') +
      arcade(a, 118, 80, 28, 17, 5, { fill: '#6a6270', kind: 'point' });
    castle +=
      gableRoof(a, 118, 59, 32, 13, 6, slate, 'side') +
      merlons(a, 103, 133, 59, 2.4, '#cfc0a0', 'point');
    castle += block(a, 96, 82, 11, 32, 0, '#cfc0a0') + merlons(a, 90.5, 101.5, 50, 2.4, '#cfc0a0');
    for (const x of [146, 155])
      castle +=
        block(a, x, 84, 6, 26, 0, '#f3ead6') +
        cupola(a, x, 58, 3.6, 10, slate, 'cone', { finial: '#c9a24a' });
    back +=
      `<g>${castle}</g>` +
      thicket(a, L, 196, 108, 13, '#7d9468') +
      roofs(a, L, 236, 122, 14, 15, '#ead9b6', '#b4664a', 5);
    back +=
      roofs(a, 262, R, 128, 13, 11, '#ead9b6', '#b4664a', 3) + mist(a, 114, 34, '#fbeed6', 0.7);
    back += waters(a, 128, B, '#6f9298', 350);
    // The bridge, far end first: sixteen arches on piers with pointed cutwaters.
    const [span, n, half] = [32, 16, 5.2];
    let m = '';
    m += v.box(-522, 0, 12, 12, 0, 40, sand) + v.spire(-522, 0, 14, 40, 20, slate);
    const body: string[] = [];
    for (let i = n - 1; i >= 0; i--) {
      const x = -span * (i + 0.5);
      let s = v.box(x, 0, span, 2 * half, 0, 12.6, sand, { line: 0.25, top: '#d9c7a4' });
      const A: V3 = [x - span / 2, 0, half];
      const C: V3 = [x + span / 2, 0, half];
      s += v.wins(A, C, [
        { n: 1, y: -1, h: 10.6, w: 0.76, kind: 'round', col: '#5d5144', rim: '#efdcb4' },
      ]);
      s += v.wins(
        [A[0] - 3, 0, half],
        [C[0] - 3, 0, half],
        [{ n: 1, y: -1, h: 9.6, w: 0.58, kind: 'round', col: '#bfcbc2' }],
      );
      s += v.lines(
        [
          [
            [A[0], 11.4, half],
            [C[0], 11.4, half],
          ],
        ],
        '#7d6646',
        0.7,
        0.9,
      );
      s += v.ngon(x - span / 2, half, 4.6, 4.6, -1, 9.4, lighten(sand, 0.06), 4, {
        rot: 0,
        line: 0.35,
      });
      s += v.ngon(x - span / 2, half, 4.8, 0, 8.4, 3, sand, 4, { rot: 0, line: 0.35 });
      body.push(s);
    }
    m += body.join('');
    // The Old Town bridge tower.
    const T1: Win[] = [
      { n: 3, y: 19, h: 6, w: 0.44, kind: 'point', col: '#4a3c34', rim: '#f0dcb0' },
      { n: 2, y: 29, h: 7, w: 0.34, kind: 'point', rim: '#f0dcb0' },
      { n: 5, y: 38, h: 3, w: 0.62, kind: 'round', col: '#6a563e' },
    ];
    m += v.box(24, 0, 34, 24, 0, 12.6, '#a89272', { line: 0.4 });
    m += v.box(10, 0, 15, 14, -1, 43, sand, {
      l: [
        { n: 1, y: 12.6, h: 9, w: 0.56, kind: 'point', col: '#3a2c26', rim: '#f0dcb0' },
        ...T1.slice(1),
      ],
      f: T1,
      r: T1,
    });
    for (const y of [17, 27, 37]) m += v.box(10, 0, 15.8, 14.8, y, 0.8, sand, { line: 0.3 });
    m += v.box(10, 0, 17, 16, 42, 3, sand) + v.teeth([1.5, 8], [18.5, 8], 45, 1.6, sand);
    for (const [x, z] of [
      [2.4, -7],
      [17.6, -7],
    ] as const)
      m += v.ngon(x, z, 1.7, 1.7, 40, 9, sand, 8) + v.ngon(x, z, 2, 0, 49, 9, slate, 8);
    m += v.ngon(10, 0, 10.4, 3.4, 45, 17, slate, 4, { rot: Math.PI / 4 });
    m += v.roof(10, 0, 5, 4.8, 62, 3, slate);
    for (const [x, z] of [
      [2.4, 7],
      [17.6, 7],
    ] as const)
      m += v.ngon(x, z, 1.7, 1.7, 40, 9, sand, 8) + v.ngon(x, z, 2, 0, 49, 9, slate, 8);
    // The plain wooden crucifix midway, and the parapet.
    m += crux(a, v.P([-150, 12.6, 5]), 9, '#8a5a34');
    const life = folk(
      a,
      [-22, -40, -66, -92, -130].map((x, i) => {
        const [px, py] = v.P([x, 12.8, 2]);
        return [px, py, 3 * v.scale(x, 2), i, { flip: i % 2 > 0 }] as const;
      }),
    );
    let front = mist(a, 158, 34, '#fdf2dc', 0.6) + mist(a, 188, 26, '#fdf2dc', 0.34);
    const swan = (x: number, y: number, s: number): string =>
      `<ellipse cx="${x}" cy="${y + 2 * s}" rx="${12 * s}" ry="${2 * s}" fill="#e8f0ec" opacity="0.5"/>` +
      a.p.shape(
        `M${f(x - 11 * s)} ${f(y - 3 * s)}q4 ${f(5 * s)} ${f(11 * s)} ${f(5 * s)}q${f(8 * s)} 0 ${f(8 * s)} ${f(-5 * s)}q0 ${f(-6 * s)} ${f(-3 * s)} ${f(-9 * s)}q${f(-1 * s)} ${f(-4 * s)} ${f(3 * s)} ${f(-4 * s)}l${f(3 * s)} ${f(1.6 * s)}`,
        '#fbfaf4',
        { line: 0.45 },
      );
    front += swan(96, 212, 1) + swan(128, 220, 1.2) + swan(66, 224, 0.9);
    front += folk(a, [
      [216, 224, 20, 2, { pose: 'sit' }],
      [240, 224, 21, 3, { pose: 'staff', flip: true }],
    ]);
    front += a.p.shape('M196 220Q228 229 262 219Q256 232 246 233H212Q202 231 196 220Z', '#6a4a30');
    front +=
      a.p.shape(`M330 ${B}Q352 218 ${R} 212V${B}Z`, '#7f8f58') +
      grove(a, [
        [390, 226, 50, 'round'],
        [370, 232, 36, 'round'],
      ]);
    return { back, main: m, front, life, box: [44, 34, 366, 186], tear: [170, 40, 362, 184] };
  },
};

/** An umbrella pine. */
function stonePine(a: Art, x: number, y: number, h: number): string {
  let out = a.p.line(
    `M${f(x)} ${f(y)}q${f(h * 0.06)} ${f(-h * 0.4)} 0 ${f(-h * 0.74)}`,
    '#6a4a30',
    h * 0.055,
  );
  out += a.p.line(
    `M${f(x + h * 0.03)} ${f(y - h * 0.56)}l${f(h * 0.16)} ${f(-h * 0.2)}M${f(x + h * 0.02)} ${f(y - h * 0.6)}l${f(-h * 0.15)} ${f(-h * 0.16)}`,
    '#6a4a30',
    h * 0.03,
  );
  out += a.p.shape(
    `M${f(x - h * 0.42)} ${f(y - h * 0.74)}q${f(h * 0.02)} ${f(-h * 0.16)} ${f(h * 0.2)} ${f(-h * 0.17)}q${f(h * 0.2)} ${f(-h * 0.13)} ${f(h * 0.4)} 0q${f(h * 0.2)} ${f(h * 0.02)} ${f(h * 0.24)} ${f(h * 0.17)}q${f(-h * 0.42)} ${f(h * 0.1)} ${f(-h * 0.84)} 0z`,
    '#46682f',
  );
  return (
    out +
    a.p.line(
      `M${f(x - h * 0.26)} ${f(y - h * 0.8)}q${f(h * 0.12)} ${f(-h * 0.08)} ${f(h * 0.24)} 0`,
      '#8aa85a',
      1,
      0.7,
    )
  );
}

/** Rome: the Flavian amphitheatre with its whole outer wall, four storeys of arches. */
const colosseum: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const stone = '#dcc296';
    const v = new View(a, [-24, 130, 380], [4, 0], 520, 208, -16, [-0.8, 0.5, 0.3]);
    let back =
      sky(a, ['#4f86bd', '#a9cbd8', '#f6e0b4'], 66) + clouds(a, 34, 4, '#fff6e2', 0.85, 18);
    back += ridge(a, 66, '#a3b0a8', 12, 5) + ridge(a, 76, '#93a06c', 9, 7);
    back += ground(a, 76, '#a9b05e') + roofs(a, L, 120, 84, 13, 9, '#e6cfa0', '#b9694a', 4);
    back += roofs(a, 300, R, 86, 13, 9, '#e6cfa0', '#b9694a', 5);
    for (const [x, y, h] of [
      [46, 110, 40],
      [30, 126, 50],
      [386, 116, 46],
    ] as const)
      back += stonePine(a, x, y, h);
    const [A, C, n] = [94, 78, 64];
    const at = (i: number, k: number, y: number): V3 => {
      const t = (i / n) * Math.PI * 2;
      return [Math.sin(t) * A * k, y, Math.cos(t) * C * k];
    };
    let m = shadow(a, 214, 200, 250, 60, 0.2);
    // Inside: the far wall and the tiers of seats going down to the sand.
    const sand = Array.from({ length: n }, (_, i) => at(i, 0.45, 2));
    const tiers: readonly (readonly [k0: number, y0: number, k1: number, y1: number, c: string])[] =
      [
        [0.97, 44, 0.97, 34, stone],
        [0.97, 34, 0.86, 32, '#cdb489'],
        [0.86, 32, 0.74, 20, '#d9c49c'],
        [0.74, 20, 0.72, 16, '#a88f68'],
        [0.72, 16, 0.58, 8, '#e0cda6'],
        [0.58, 8, 0.56, 5, '#a88f68'],
        [0.56, 5, 0.47, 3, '#e6d6b2'],
      ];
    for (const [k0, y0, k1, y1, c] of tiers)
      for (let i = 0; i < n; i++)
        m += v.face([at(i, k0, y0), at(i + 1, k0, y0), at(i + 1, k1, y1), at(i, k1, y1)], c, 0.16);
    const aisles: (readonly [V3, V3])[] = [];
    for (let i = 0; i < n; i += 4)
      aisles.push([at(i, 0.86, 32), at(i, 0.74, 20)], [at(i, 0.72, 16), at(i, 0.58, 8)]);
    m += v.lines(
      aisles.filter(([p]) => p[2] < 34),
      '#8a7350',
      0.9,
      0.7,
    );
    m += poly(
      a,
      sand.map((p) => v.P(p)),
      '#ead6a4',
    );
    m += v.lines(
      Array.from({ length: 5 }, (_, i) => [at(16 + i, 0.4, 2), at(48 - i, 0.4, 2)] as const),
      '#b99f6c',
      0.6,
      0.6,
    );
    // Masts and the thickness of the rim, then the outer wall towards us.
    const mast: string[] = [];
    for (let i = 0; i < n; i++)
      m += v.face(
        [at(i, 1, 48.5), at(i + 1, 1, 48.5), at(i + 1, 0.97, 48.5), at(i, 0.97, 48.5)],
        '#f0dfba',
        0.3,
      );
    const order = Array.from({ length: n }, (_, i) => i).sort(
      (p, q) => at(p, 1, 0)[2] - at(q, 1, 0)[2],
    );
    for (const i of order) {
      const [p, q] = [at(i, 1, 0), at(i + 1, 1, 0)];
      const wall: V3[] = [p, q, at(i + 1, 1, 48.5), at(i, 1, 48.5)];
      if (!v.sees(wall)) continue;
      m += v.face(wall, stone, 0.2);
      const arch = (y: number): Win => ({
        n: 1,
        y,
        h: 7.6,
        w: 0.62,
        kind: 'round',
        col: '#4f3a28',
        rim: '#f6e6c0',
      });
      m += v.wins(p, q, [
        arch(1),
        arch(13),
        arch(25),
        { n: 1, y: 41, h: 2.6, w: i % 2 ? 0.3 : 0, kind: 'flat', col: '#4f3a28' },
      ]);
      m += v.lines(
        [
          [at(i, 1.004, 0), at(i, 1.004, 10.4)],
          [at(i, 1.004, 12), at(i, 1.004, 22.4)],
          [at(i, 1.004, 24), at(i, 1.004, 34.4)],
          [at(i, 1.004, 37), at(i, 1.004, 47)],
        ],
        '#f8ebcb',
        1.1,
        0.9,
      );
      if (i % 2) mast.push(`M${v.S(at(i, 1.01, 44))}L${v.S(at(i, 1.01, 53))}`);
      for (const y of [10.8, 22.8, 34.8, 47.6])
        m +=
          v.lines([[at(i, 1.01, y), at(i + 1, 1.01, y)]], '#6f5636', 2.2, 0.8) +
          v.lines([[at(i, 1.012, y + 0.4), at(i + 1, 1.012, y + 0.4)]], '#f6e6c2', 1.2, 1);
    }
    m += a.p.line(mast.join(''), '#5a4028', 0.8);
    // The Arch of Constantine, the road, sheep at graze.
    let front = way(a, 330, 196, 9, 288, 40, '#d6c08e');
    front += block(a, 362, 208, 44, 34, 9, '#e6d3ac') + block(a, 362, 174, 46, 9, 9, '#efe0bd');
    front += `<path d="${archPath(362, 208, 13, 25)}${archPath(347, 208, 7, 16)}${archPath(377, 208, 7, 16)}" fill="#6a5238"/>`;
    front += columns4(a, 362, 208, 27) + stonePine(a, 24, 226, 66);
    for (const [x, y] of [
      [76, 222],
      [92, 227],
      [108, 221],
      [122, 229],
      [140, 224],
    ] as const)
      front +=
        `<ellipse cx="${x}" cy="${y}" rx="6" ry="3.6" fill="#f2ecdc" stroke="${INK}" stroke-width="0.4"/><circle cx="${x + 6}" cy="${y - 2}" r="2" fill="#5a4a3c"/>` +
        a.p.line(`M${x - 3} ${y + 3}v3.4M${x + 3} ${y + 3}v3.4`, '#4a3a2c', 0.8);
    front += folk(a, [
      [58, 230, 25, 5, { pose: 'staff', head: 'cap' }],
      [262, 226, 23, 0, { pose: 'staff' }],
      [276, 229, 23, 1],
      [312, 233, 25, 4, { pose: 'raise', flip: true }],
      [326, 234, 25, 3, { head: 'veil' }],
    ]);
    return { back, main: m, front, box: [76, 66, 340, 204] };
  },
};

/** Four half columns on the front of an arch. */
const columns4 = (a: Art, x: number, y: number, h: number): string =>
  [-20.4, -10, 10, 20.4]
    .map(
      (d) =>
        block(a, x + d, y, 2, h, 0, '#f6ead0', { line: 0.35 }) +
        block(a, x + d, y - h, 3, 5, 0, '#cbb58a', { line: 0.35 }),
    )
    .join('');

/** A war galley from the side, with its castle, ram and rows of oars; ashore without oars. */
function galley(a: Art, x: number, y: number, s: number, afloat: boolean): string {
  const hull = '#8a4a30';
  let out = '';
  if (afloat) {
    let oars = '';
    for (let i = 0; i < 15; i++)
      oars += `M${f(x - s * 0.34 + i * s * 0.045)} ${f(y - s * 0.05)}l${f(-s * 0.05)} ${f(s * 0.085)}`;
    out += a.p.line(oars, '#d9b88a', 1.1);
  }
  out += a.p.line(`M${f(x + s * 0.04)} ${f(y - s * 0.06)}V${f(y - s * 0.52)}`, '#5a3e28', 1.7);
  out += a.p.line(
    `M${f(x - s * 0.24)} ${f(y - s * 0.16)}L${f(x + s * 0.24)} ${f(y - s * 0.6)}`,
    '#6a4a30',
    1.4,
  );
  if (afloat) {
    out += a.p.shape(
      `M${f(x - s * 0.23)} ${f(y - s * 0.17)}L${f(x + s * 0.24)} ${f(y - s * 0.59)}Q${f(x + s * 0.24)} ${f(y - s * 0.3)} ${f(x + s * 0.16)} ${f(y - s * 0.11)}Q${f(x)} ${f(y - s * 0.09)} ${f(x - s * 0.23)} ${f(y - s * 0.17)}Z`,
      '#f0e2bf',
    );
    let bars = '';
    for (let i = 0; i < 4; i++) {
      const t = 0.24 + i * 0.2;
      bars += `M${f(x - s * 0.23 + s * 0.47 * t)} ${f(y - s * 0.17 - s * 0.42 * t)}L${f(x - s * 0.2 + s * 0.38 * t)} ${f(y - s * 0.11)}`;
    }
    out += a.p.line(bars, '#b8352b', s * 0.026, 0.9);
  }
  out += a.p.shape(
    `M${f(x - s * 0.47)} ${f(y - s * 0.17)}Q${f(x - s * 0.42)} ${f(y - s * 0.01)} ${f(x - s * 0.3)} ${f(y)}H${f(x + s * 0.34)}L${f(x + s * 0.58)} ${f(y - s * 0.07)}L${f(x + s * 0.4)} ${f(y - s * 0.085)}Q${f(x)} ${f(y - s * 0.05)} ${f(x - s * 0.34)} ${f(y - s * 0.09)}Z`,
    hull,
  );
  out += a.p.line(
    `M${f(x - s * 0.36)} ${f(y - s * 0.045)}Q${f(x)} ${f(y - s * 0.02)} ${f(x + s * 0.44)} ${f(y - s * 0.055)}`,
    '#e6b84a',
    1.3,
  );
  out += a.p.shape(
    `M${f(x - s * 0.49)} ${f(y - s * 0.17)}q${f(s * 0.08)} ${f(-s * 0.09)} ${f(s * 0.17)} 0l${f(-s * 0.02)} ${f(s * 0.07)}h${f(-s * 0.12)}z`,
    '#b8352b',
  );
  return (
    out +
    a.p.line(`M${f(x - s * 0.46)} ${f(y - s * 0.2)}l${f(-s * 0.05)} ${f(-s * 0.13)}`, '#5a3e28', 1)
  );
}

/** Barcelona: the royal shipyard, its row of gabled halls open to the sea, galleys on the slips. */
const drassanes: MonumentArt = {
  setting: 'iberia',
  draw: (a) => {
    const [stone, tile] = ['#dcbb84', '#c06a44'];
    const v = new View(a, [-66, 27, 122], [-3, 0], 470, 214, 96, [-0.2, 0.62, 0.75]);
    let back =
      sky(a, ['#2f86c8', '#8ecbe6', '#eaf3e6'], 104) + clouds(a, 40, 3, '#ffffff', 0.95, 24);
    back += a.p.shape(`M196 108Q250 62 318 58Q372 58 ${R} 78V116H196Z`, '#8f9c62', { line: 0.4 });
    back += block(a, 330, 60, 9, 13, 4, '#e2c99c') + ridge(a, 108, '#9aa870', 7, 6);
    back += waters(a, 104, 128, '#3f8fb8') + ground(a, 112, '#dcc48e', 'sand');
    back += roofs(a, 258, R, 118, 13, 12, '#ecdab2', tile, 5);
    // Eight halls, the farthest first; each opens to the beach under a wide round arch.
    let m = v.box(0, -34, 86, 58, 0, 9, stone);
    const w = 10.4;
    const xs = Array.from({ length: 8 }, (_, i) => (i - 3.5) * w).sort(
      (p, q) => Math.abs(q + 66) - Math.abs(p + 66),
    );
    for (const x of xs) {
      m += v.roof(x, -34, w * 1.02, 60, 10.6, 4.4, tile, 'z', { wall: stone, n: 9 });
      m += v.box(x, -4.6, w, 1.4, 0, 10.6, stone, {
        f: [
          { n: 1, y: 0, h: 9.4, w: 0.84, kind: 'round', col: '#4a3626', rim: '#f8e8c2' },
          { n: 1, y: 0, h: 7.4, w: 0.56, kind: 'round', col: '#2c2018' },
        ],
      });
      m += v.face(
        [
          [x - w / 2, 10.6, -3.8],
          [x + w / 2, 10.6, -3.8],
          [x, 15.4, -3.8],
        ],
        stone,
      );
      m += v.wins(
        [x - w / 2, 0, -3.8],
        [x + w / 2, 0, -3.8],
        [{ n: 1, y: 11, h: 2, w: 0.2, kind: 'rose', col: '#3a2a20' }],
      );
      // The bow of a galley waiting in the shade.
      const [bx, by] = v.P([x + 0.6, 0.2, -4]);
      const k = v.scale(x, -4);
      if (Math.round(x / w + 3.5) % 3 !== 1)
        m +=
          a.p.shape(
            `M${f(bx - 2.3 * k)} ${f(by - 3.4 * k)}Q${f(bx - 1.6 * k)} ${f(by - 0.2 * k)} ${f(bx)} ${f(by)}Q${f(bx + 1.6 * k)} ${f(by - 0.2 * k)} ${f(bx + 2.3 * k)} ${f(by - 3.4 * k)}Q${f(bx)} ${f(by - 2.6 * k)} ${f(bx - 2.3 * k)} ${f(by - 3.4 * k)}Z`,
            '#9a5a36',
            { line: 0.5 },
          ) + a.p.line(`M${f(bx)} ${f(by)}V${f(by - 4.4 * k)}`, '#e6b84a', 1.3);
    }
    // Corner towers of the yard wall.
    for (const x of [47, -47]) {
      const o: Win[] = [
        { n: 1, y: 13, h: 3, w: 0.16, kind: 'round' },
        { n: 1, y: 5, h: 3, w: 0.12, kind: 'round' },
      ];
      m +=
        v.box(x, -7, 9.4, 9.4, 0, 21, stone, { f: o, l: o }) +
        v.box(x, -7, 10.4, 10.4, 20, 2, stone);
      m +=
        v.teeth([x - 5.2, -1.8], [x + 5.2, -1.8], 22, 1.7, stone) +
        v.teeth([x - 5.2, -12.2], [x - 5.2, -1.8], 22, 1.7, stone);
      const [px, py] = v.P([x, 23, -7]);
      m += a.p.line(`M${f(px)} ${f(py)}v-20`, '#5a3e28', 1.1);
      m += a.p.shape(`M${f(px)} ${f(py - 20)}h17v10h-17z`, '#e8c24a', { line: 0.4 });
      m += a.p.line(
        [0, 1, 2, 3].map((i) => `M${f(px)} ${f(py - 18.8 + i * 2.5)}h17`).join(''),
        '#b8352b',
        1.2,
      );
    }
    // The beach with a hull being run down the slip, and the bright sea.
    let front = a.p.shape(`M${L} 190Q120 196 210 205T${R} 218V${B}H${L}Z`, '#3f97b4', {
      line: false,
    });
    front += waters(a, 219, B, '#2f86ae').replace('<rect', '<rect opacity="0"');
    front += `<path d="M${L} 190Q120 196 210 205T${R} 218" stroke="#fbfdf6" stroke-width="3" fill="none" opacity="0.9"/><path d="M${L} 197Q120 203 210 212T${R} 225" stroke="#d6eef0" stroke-width="1.4" fill="none" opacity="0.7"/>`;
    front +=
      a.p.line('M236 196l58 12M246 190l62 12', '#7a5a38', 2.4) + galley(a, 286, 200, 104, false);
    front += folk(a, [
      [222, 206, 20, 2, { pose: 'raise' }],
      [342, 210, 21, 1, { pose: 'carry', flip: true }],
      [360, 208, 21, 3, { pose: 'staff', flip: true }],
      [206, 200, 19, 4, { pose: 'carry' }],
      [60, 187, 17, 0],
      [72, 188, 17, 5, { head: 'veil' }],
    ]);
    front += a.p.shape('M376 205h22v-6h-22zM380 199h14v-5h-14z', '#b98a54', { line: 0.5 });
    front += galley(a, 116, 229, 128, true);
    return { back, main: m, front, box: [70, 58, 372, 178], tear: [150, 92, 350, 182] };
  },
};

/** Seville: the brick minaret with its lattice panels and four gilded spheres, by moonlight. */
const giralda: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const [brick, pale, gold] = ['#cf9566', '#e6c79c', '#f0c552'];
    const v = new View(a, [-58, 5, 168], [0, 0], 392, 236, 200, [-0.9, 0.3, 0.42]);
    let back = sky(a, ['#0f1a3e', '#26396e', '#5a6c9e', '#c99a92'], 200);
    back += stars(a, 90, 130) + moon(a, 84, 62, 15) + clouds(a, 118, 4, '#5f6ea0', 0.45, 40);
    back += ridge(a, 196, '#2f3f5c', 6, 6) + waters(a, 192, 204, '#4a5f94', 84);
    // The river with its ships and the twelve-sided Golden Tower.
    back +=
      drum(a, 130, 200, 10, 22, '#c9a878', { k: 0.12 }) + merlons(a, 120, 140, 178, 2.6, '#c9a878');
    back +=
      drum(a, 130, 176, 5, 10, '#d9bb8a', { k: 0.12 }) +
      cupola(a, 130, 166, 3.4, 4, '#c9a878', 'half');
    back +=
      `<path d="${archPath(130, 188, 2.6, 5)}" fill="#ffcf7a"/>` + boat(a, 164, 200, 24, true);
    back +=
      roofs(a, L, 90, 200, 16, 5, '#c9b69c', '#7a5248', 4) + ground(a, 200, '#8a7a72', 'stone');
    const facing: readonly (readonly [V3, V3])[] = [
      [
        [-6.8, 0, 6.8],
        [6.8, 0, 6.8],
      ],
      [
        [-6.8, 0, -6.8],
        [-6.8, 0, 6.8],
      ],
    ];
    // The great mosque: buttressed wall with stepped battlements, tiled ridges behind it.
    let m = '';
    for (let i = 5; i >= 0; i--)
      m += v.roof(18 + i * 9, -22, 9, 50, 11, 4, '#8a5a4a', 'z', { wall: brick });
    m += v.box(40, 4, 66, 4, 0, 12, brick, {
      f: [{ n: 6, y: 0, h: 8.4, w: 0.44, kind: 'horse', col: '#2c2230', rim: pale }],
    });
    for (let i = 0; i < 7; i++) m += v.box(8 + i * 11, 6.6, 2.2, 1.6, 0, 11, brick, { line: 0.3 });
    m += v.teeth([7, 6], [73, 6], 12, 2, pale);
    // The shaft, 13.6 m wide.
    const H = 51;
    m += v.box(0, 0, 13.6, 13.6, 0, H, brick);
    for (const [p, q] of facing) {
      const Q = (u: number, y: number): Pt =>
        v.P([p[0] + (q[0] - p[0]) * u, y, p[2] + (q[2] - p[2]) * u]);
      const line = (u0: number, y0: number, u1: number, y1: number): string =>
        `M${Q(u0, y0).map(f).join(' ')}L${Q(u1, y1).map(f).join(' ')}`;
      // Two storeys of lattice panels either side of the windows.
      let net = '';
      let edge = '';
      for (const [y0, y1] of [
        [16, 30],
        [31.6, 45.6],
      ] as const)
        for (const [u0, u1] of [
          [0.07, 0.35],
          [0.65, 0.93],
        ] as const) {
          m += poly(a, [Q(u0, y0), Q(u1, y0), Q(u1, y1), Q(u0, y1)], darken(brick, 0.24), {
            line: 0.4,
          });
          const rows = 6;
          for (let i = 0; i < rows; i++)
            for (let k = 0; k < 2; k++) {
              const [ya, yb] = [y0 + ((y1 - y0) * i) / rows, y0 + ((y1 - y0) * (i + 1)) / rows];
              const [ua, ub] = [u0 + ((u1 - u0) * k) / 2, u0 + ((u1 - u0) * (k + 1)) / 2];
              net += line(ua, ya, ub, yb) + line(ub, ya, ua, yb);
            }
          edge +=
            line(u0, y0, u1, y0) +
            line(u0, y1, u1, y1) +
            line(u0, y0, u0, y1) +
            line(u1, y0, u1, y1);
        }
      m += a.p.line(net, pale, 0.95) + a.p.line(edge, pale, 0.7);
      m += v.wins(p, q, [
        { n: 1, y: 6, h: 4, w: 0.12, kind: 'horse', rim: pale },
        ...[17, 25, 33, 40.6].map((y): Win => ({
          n: 2,
          y,
          h: 5.4,
          w: 0.62,
          kind: 'horse',
          rim: '#f6e2ba',
          from: 0.4,
          to: 0.6,
        })),
      ]);
      m += v.wins(p, q, [
        { n: 9, y: 46.6, h: 3.4, w: 0.7, kind: 'round', col: darken(brick, 0.4), rim: pale },
      ]);
    }
    for (const y of [14.6, 30.4, 50.4]) m += v.box(0, 0, 14.2, 14.2, y, 0.8, pale, { line: 0.3 });
    const step4 = (h: number, y: number): string =>
      v.teeth([-h, h], [h, h], y, 2, pale) + v.teeth([-h, -h], [-h, h], y, 2, pale);
    m += step4(6.9, H + 0.2);
    // The lantern, its dome, and four gilded spheres one above the other.
    const lw: Win[] = [
      { n: 3, y: H + 7, h: 5, w: 0.7, kind: 'round', col: darken(brick, 0.36), rim: pale },
      { n: 1, y: H + 1, h: 4.6, w: 0.34, kind: 'horse', rim: pale },
    ];
    m +=
      v.box(0, 0, 7.2, 7.2, H, 14, brick, { f: lw, l: lw }) +
      v.box(0, 0, 7.8, 7.8, H + 13.4, 0.8, pale, { line: 0.3 });
    m +=
      v.teeth([-3.7, 3.7], [3.7, 3.7], H + 14.2, 1.4, pale) +
      v.teeth([-3.7, -3.7], [-3.7, 3.7], H + 14.2, 1.4, pale);
    m += v.round(0, 0, 3, H + 14.4, 3.2, brick);
    const [sx, sy] = v.P([0, H + 17, 0]);
    m += a.p.line(`M${f(sx)} ${f(sy)}v-37`, '#8a6a30', 1.6);
    let y = sy - 5.4;
    for (const r of [5.4, 4.4, 3.3, 2.1]) {
      m += `<circle cx="${f(sx)}" cy="${f(y)}" r="${r}" fill="${a.p.fill(gold, 'rad')}" stroke="${INK}" stroke-width="0.5"/><circle cx="${f(sx - r * 0.35)}" cy="${f(y - r * 0.35)}" r="${f(r * 0.26)}" fill="#fffbe0"/>`;
      y -= r * 2 - 0.4;
    }
    // Court of orange trees with its basin, lamps and people coming to the evening prayer.
    let front = `<ellipse cx="112" cy="222" rx="44" ry="7.5" fill="#cdb79a" stroke="${INK}" stroke-width="0.5"/><ellipse cx="112" cy="221" rx="38" ry="5.6" fill="#3f5f8a"/><path d="M92 220h22M104 223h26" stroke="#e8ecff" stroke-width="1" opacity="0.7"/>`;
    const orange = (x: number, y0: number, h: number): string => {
      let o = grove(a, [[x, y0, h, 'round', '#2f5236']]);
      for (let i = 0; i < 9; i++)
        o += `<circle cx="${f(x + rnd(a, -h * 0.22, h * 0.22))}" cy="${f(y0 - h * rnd(a, 0.5, 0.88))}" r="1.5" fill="#e8953a"/>`;
      return o;
    };
    front +=
      orange(36, 216, 44) +
      orange(68, 208, 34) +
      orange(166, 208, 32) +
      orange(384, 222, 50) +
      orange(346, 214, 36);
    front += folk(a, [
      [74, 232, 26, 0, { pose: 'bow' }],
      [150, 230, 25, 1, { flip: true }],
      [190, 226, 23, 4],
      [204, 228, 23, 2, { pose: 'staff' }],
      [304, 230, 25, 3, { flip: true }],
      [320, 232, 25, 0, { head: 'veil', flip: true }],
    ]);
    const lamps = [
      [0, H + 3, 4],
      [18, 5, 7],
      [40, 5, 7],
      [62, 5, 7],
    ];
    const life =
      lamps
        .map((q) => glow(a, ...v.P([q[0]!, q[1]!, q[2]!]), q[1]! > 9 ? 20 : 13, '#ffcf7a', 0.85))
        .join('') + glow(a, sx, sy - 20, 26, '#ffe9a8', 0.45);
    return { back, main: m, front, life, box: [206, 13, 272, 212], tear: [196, 16, 262, 200] };
  },
};

/** Córdoba: inside the mosque, red and white double arches in endless rows, the mihrab beyond. */
const cordoba: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const [red, white] = ['#b5452f', '#f0e2c4'];
    const v = new View(a, [1.4, 2.6, 9], [-6.6, -14], 236, 214, 150, [0.6, 0.4, 0.6]);
    const back =
      sky(a, ['#5f9ad0', '#cfe2e4', '#f6e6c0'], 140) +
      clouds(a, 44, 4, '#ffffff', 0.8, 30) +
      block(a, 210, 168, 420, 40, 0, '#d9b98a') +
      merlons(a, L, R, 128, 8, '#d9b98a', 'point') +
      grove(a, [
        [60, 172, 40, 'palm'],
        [120, 174, 34, 'round'],
        [330, 174, 36, 'round'],
        [376, 172, 46, 'palm'],
      ]) +
      ground(a, 168, '#cfb78e', 'stone');
    const flat = (p: readonly V3[], col: string, line: number | false = 0.4): string =>
      poly(
        a,
        p.map((q) => v.P(q)),
        col,
        { line },
      );
    const [zq, bay] = [-22.6, 3.1];
    let m = `<rect x="${L}" y="11" width="${R - L}" height="${B - 11}" fill="#3a2418"/>`;
    m += poly(
      a,
      [
        [L, 160],
        [R, 160],
        [R, B],
        [L, B],
      ],
      '#b98a62',
      { line: false },
    );
    // The far wall with the mihrab: a horseshoe arch in a frame of gold and blue mosaic.
    m += v.planeZ(zq, -60, 40, 0, 9.4, '#a8875e');
    m += v.planeZ(zq, -3, 3, 0, 8, '#e0b04a');
    m += v.planeZ(zq, -2.6, 2.6, 0, 7.4, '#2f5a7a');
    // One arch ring as alternating stones: returns the red and the white pieces.
    const ring = (
      X: number,
      zc: number,
      y: number,
      r0: number,
      r1: number,
      a0: number,
      a1: number,
      n: number,
    ): [string, string] => {
      const out: [string, string] = ['', ''];
      for (let i = 0; i < n; i++) {
        const [t0, t1] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
        const q = (t: number, r: number): string =>
          v.S([X, y + Math.sin(t) * r, zc + Math.cos(t) * r]);
        out[i % 2] += `M${q(t0, r0)}L${q(t1, r0)}L${q(t1, r1)}L${q(t0, r1)}Z`;
      }
      return out;
    };
    const [mx, my] = v.P([0, 0, zq]);
    const mk = v.scale(0, zq);
    m += `<path d="${archPath(mx, my, mk * 3.6, mk * 5.8, 'horse')}" fill="#f0cc6a" stroke="${INK}" stroke-width="0.4"/><path d="${archPath(mx, my, mk * 2.2, mk * 4.4, 'horse')}" fill="#fff0c0"/>`;
    m += glow(a, mx, my - mk * 3, 34, '#ffdf8a', 0.75);
    // The painted beams of the ceiling.
    for (let i = 0; i < 19; i++) {
      const z = 7 - i * 1.55;
      m += v.planeY(
        9,
        -46,
        Math.min(30, (9 - z) * 2.6 - 3),
        z,
        z - 0.8,
        i % 2 ? '#7a4a2c' : '#96603a',
        false,
      );
    }
    // Rows of arches, the farthest first, each row darker the deeper it stands.
    const rows = [-39.2, -32.2, -25.2, 24.8, -18.2, 17.7, -11.2, 10.6, -4.2, 3.5];
    for (const X of rows) {
      const far = Math.min(1, Math.max(0, (Math.abs(X) - 4.2) / 34));
      const dim = (c: string): string => mix(c, '#5a3420', far * 0.62);
      const bays = Array.from({ length: 13 }, (_, i) => 5.6 - i * bay).filter(
        (z) => v.depth(X, z) > 2.2 && z > zq,
      );
      const near = X > 0 || X === -4.2;
      const parts: [string, string] = ['', ''];
      const n = far > 0.5 ? 7 : 11;
      let piers = '';
      for (const z of bays) {
        const zc = z - bay / 2;
        if (zc - bay / 2 < zq) continue;
        const low = ring(X, zc, 4.2, 1.16, 1.62, -0.42, Math.PI + 0.42, n);
        const high = ring(X, zc, 6.5, 1.12, 1.66, 0, Math.PI, n);
        parts[0] += low[0] + high[0];
        parts[1] += low[1] + high[1];
      }
      for (const z of bays) {
        const q = (y: number, dz: number): string => v.S([X, y, z + dz]);
        piers += `M${q(3.6, -0.36)}L${q(3.6, 0.36)}L${q(6.9, 0.4)}L${q(6.9, -0.4)}Z`;
      }
      // The strip of wall over the upper arches.
      m += flat(
        [
          [X, 8, bays[0]! + 0.4],
          [X, 8, zq],
          [X, 9, zq],
          [X, 9, bays[0]! + 0.4],
        ],
        dim('#d9b98a'),
        0.3,
      );
      m += a.p.shape(piers, dim(white), { line: near ? 0.4 : 0.25 });
      m +=
        a.p.shape(parts[1], dim(white), { line: near ? 0.4 : 0.2 }) +
        a.p.shape(parts[0], dim(red), { line: near ? 0.4 : 0.2 });
      for (const [i, z] of bays.entries()) {
        const [px, py] = v.P([X, 0, z]);
        const k = v.scale(X, z);
        const col = dim(['#c9b8a4', '#7f8a94', '#b98a78', '#d9d0c0'][(i + rows.indexOf(X)) % 4]!);
        m += near
          ? drum(a, px, py, k * 0.2, k * 3, col, { k: 0.16, rxTop: k * 0.18 })
          : block(a, px, py, k * 0.36, k * 3, 0, col, { line: 0.25 });
        m += a.p.shape(
          `M${f(px - k * 0.2)} ${f(py - k * 2.95)}L${f(px - k * 0.42)} ${f(py - k * 3.6)}H${f(px + k * 0.42)}L${f(px + k * 0.2)} ${f(py - k * 2.95)}Z`,
          dim('#efe2c0'),
          { line: near ? 0.45 : 0.25 },
        );
      }
    }
    // Mats, light falling from the court, people at prayer and study.
    let front = '';
    const lampAt = (x: number, y: number, z: number): string => {
      const [px, py] = v.P([x, y, z]);
      const [, ty] = v.P([x, 9, z]);
      return (
        a.p.line(`M${f(px)} ${f(ty)}V${f(py)}`, '#2c1c10', 0.7) +
        a.p.shape(`M${f(px - 5)} ${f(py)}h10l-1.6 4q-3.4 2 -6.8 0z`, '#d9a83c', { line: 0.4 })
      );
    };
    const lampSpots: V3[] = [
      [-0.4, 5.6, -1],
      [-0.4, 5.6, -9],
      [-7.7, 5.2, -6],
    ];
    m += lampSpots.map((q) => lampAt(...q)).join('');
    front += `<path d="M${L} 60L150 ${B}H290L${L} 11Z" fill="#fff0c8" opacity="0.13"/>`;
    const mat = (x: number, y: number, w: number, c: string): string =>
      a.p.shape(`M${x - w} ${y}L${x - w * 0.8} ${y - 6}H${x + w * 0.8}L${x + w} ${y}Z`, c, {
        line: 0.4,
      });
    front +=
      mat(196, 212, 58, '#8a3a34') + mat(216, 228, 88, '#3f5f5a') + mat(66, 232, 40, '#a5793a');
    front += folk(a, [
      [164, 212, 24, 0, { pose: 'sit' }],
      [186, 212, 24, 1, { pose: 'sit' }],
      [208, 212, 24, 4, { pose: 'sit' }],
      [230, 212, 24, 3, { pose: 'sit' }],
      [166, 228, 28, 2, { pose: 'sit' }],
      [196, 228, 28, 0, { pose: 'sit' }],
      [228, 228, 28, 4, { pose: 'sit' }],
      [260, 228, 28, 1, { pose: 'sit' }],
      [62, 232, 30, 3, { pose: 'book' }],
      [88, 234, 28, 0, { pose: 'sit' }],
    ]);
    const life = front + lampSpots.map((q) => glow(a, ...v.P(q), 24, '#ffd98a', 0.85)).join('');
    return { back, main: m, life, box: [40, 14, 380, 226], tear: [150, 14, 380, 200] };
  },
};

/** Constantinople: the great dome between its half domes, a cross above, the Bosporus behind. */
const hagiaSophia: MonumentArt = {
  setting: 'byzantine',
  draw: (a) => {
    const [wall, lead, brick] = ['#dfb193', '#8f9db0', '#c98a6c'];
    const v = new View(a, [-128, 47, 196], [2, 0], 486, 212, 88, [-0.62, 0.55, 0.5]);
    let back = sky(a, ['#6a9ccb', '#c3cfdc', '#f4c9b4', '#fbe2c0'], 88);
    back += sunDisc(a, 344, 72, 9, '#ffe3b4') + clouds(a, 38, 4, '#fde6da', 0.75, 24);
    back += ridge(a, 88, '#8f9fb0', 11, 5) + ridge(a, 92, '#94a58c', 7, 7);
    back += waters(a, 91, 150, '#4f8fb4', 344);
    for (const [x, y, s] of [
      [40, 106, 24],
      [92, 100, 16],
      [382, 110, 26],
    ] as const)
      back += boat(a, x, y, s);
    back += a.p.shape(`M${L} 128Q90 116 200 116T${R} 124V${B}H${L}Z`, '#a3a064', { line: false });
    back +=
      roofs(a, L, 108, 134, 15, 8, '#efdcba', '#bf6a4a', 6) +
      roofs(a, 318, R, 136, 15, 8, '#efdcba', '#bf6a4a', 6);
    back +=
      ground(a, 156, '#cdbb92', 'stone') + roofs(a, L, 74, 160, 19, 4, '#efdcba', '#bf6a4a', 6);
    const w = (n: number, y: number, h: number, k = 0.42): Win => ({
      n,
      y,
      h,
      w: k,
      kind: 'round',
    });
    // Aisles and galleries, 78 by 72 metres, then the higher block of the dome.
    let m =
      v.ngon(42, 0, 9, 9, 0, 24, wall, 6) +
      v.box(0, 0, 78, 72, 0, 23, wall, {
        f: [w(11, 3, 7), w(11, 14, 5.6)],
        l: [w(9, 3, 7), w(9, 14, 5.6)],
        top: lead,
      });
    m += v.round(30, -13, 8, 23, 7, lead) + v.round(30, 13, 8, 23, 7, lead);
    m += v.ngon(20, 0, 17, 17, 23, 8, wall, 16) + v.round(20, 0, 16.6, 31, 14, lead, undefined, 5);
    m += v.box(0, -18, 44, 8, 23, 20, wall);
    m += v.box(0, 0, 38, 40, 23, 20, wall, { top: lead });
    // The south arch with its two rows of windows, between the great buttresses.
    m += v.box(0, 19, 38, 5, 23, 20.5, wall, {
      f: [
        { n: 1, y: 24, h: 17.4, w: 0.88, kind: 'round', col: '#c39a80', rim: '#fbe8d2' },
        { ...w(7, 26, 4.4, 0.5), from: 0.1, to: 0.9 },
        { ...w(5, 32.4, 4.4, 0.5), from: 0.2, to: 0.8 },
      ],
      top: lead,
    });
    m += v.ngon(-20, 0, 17, 17, 23, 8, wall, 16, { win: [w(1, 25, 4.6, 0.5)] });
    m += v.round(-20, 0, 16.6, 31, 13, lead, undefined, 6);
    for (const z of [-13, 13])
      m += v.ngon(-31, z, 8, 8, 23, 3, wall, 14) + v.round(-31, z, 7.8, 26, 6, lead, undefined, 3);
    for (const x of [21, -21]) {
      m += v.box(x, 27, 9.6, 20, 0, 37, brick, { f: [w(1, 26, 6, 0.3), w(1, 13, 6, 0.3)] });
      m += v.roof(x, 27, 10.4, 21, 37, 3.4, lead, 'z', { wall: brick });
    }
    // The dome on its ring of forty windows.
    m += v.ngon(0, 0, 18.6, 18.6, 43, 1.4, wall, 28);
    m += v.ngon(0, 0, 17.4, 17.4, 44, 6, wall, 28, { win: [w(1, 45, 4, 0.5)], line: 0.25 });
    m += v.round(0, 0, 17.4, 49.6, 12.4, lead, undefined, 11);
    m += crux(a, v.P([0, 61.6, 0]), 13);
    // The narthex and the arcaded court before the doors.
    m += v.box(-44, 0, 11, 68, 0, 15, wall, { l: [w(9, 2, 8, 0.5)], f: [w(1, 3, 8)], top: lead });
    m += v.box(-75, -26, 52, 7, 0, 8, wall, { f: [w(9, 0, 6, 0.6)], top: '#b9694a' });
    m += v.box(-101, 0, 7, 58, 0, 8, wall, { l: [w(9, 0, 6, 0.6)], top: '#b9694a' });
    m += v.box(-75, 26, 52, 7, 0, 8, wall, { f: [w(9, 0, 6, 0.6)], top: '#b9694a' });
    // The Augustaion with Justinian's column and its bronze rider.
    const [cx, cy] = [346, 212];
    let front =
      steps(a, cx, cy, 38, 12, 4, '#e3d6bd', 0.7) + block(a, cx, cy - 12, 17, 12, 0, '#d9cbb0');
    front += drum(a, cx, cy - 24, 5.4, 82, '#b08a5a', { k: 0.2, rxTop: 4.8 });
    let rings = '';
    for (let i = 1; i < 9; i++) rings += `M${cx - 5.2} ${cy - 24 - i * 9}q5.2 2 10.4 0`;
    front += a.p.line(rings, '#6a4a2a', 0.7) + block(a, cx, cy - 106, 15, 5, 0, '#e3d6bd');
    front += a.p.shape(
      `M${cx - 9} ${cy - 111}l1.4 -7q-3 -2 -4 -5l2 -1q3 2 5 2.6h5l1.4 -6q0 -4 2.4 -4t2.2 4l0.4 5.6q4 0 5 3l1 8h-1.8l-1.6 -6h-6l-3 0.4l-2.6 5.4z`,
      '#6f8a6a',
      { line: 0.5 },
    );
    front += grove(a, [
      [374, 206, 40, 'cypress'],
      [392, 210, 52, 'cypress'],
    ]);
    front += folk(a, [
      [206, 226, 23, 0, { cloth: '#6a2050', trim: '#e2b84a' }],
      [220, 228, 23, 4, { pose: 'staff' }],
      [234, 230, 24, 2],
      [190, 230, 23, 3, { cloth: '#efe6d2', trim: '#e2b84a', pose: 'book', flip: true }],
      [272, 230, 24, 1, { head: 'veil' }],
      [288, 232, 25, 5, { pose: 'offer', flip: true }],
      [310, 226, 23, 3],
      [382, 232, 25, 2, { pose: 'raise', flip: true }],
    ]);
    const life = glow(a, ...v.P([0, 62, 0]), 22, '#fff0c0', 0.5);
    return { back, main: m, front, life, box: [66, 20, 306, 206], tear: [130, 50, 260, 200] };
  },
};

/** Malbork: the Order's brick castles above the frozen Nogat on a clear winter day. */
const malbork: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const [brick, snow, tile] = ['#b8553c', '#f1f4f8', '#b4614a'];
    const v = new View(a, [-62, 9, 330], [4, 0], 492, 212, 174, [-0.55, 0.5, 0.65]);
    let back = sky(a, ['#5f97cc', '#b4d3e6', '#f6e9d6'], 176) + sunDisc(a, 60, 66, 8, '#fff4d0');
    back += clouds(a, 40, 3, '#ffffff', 0.7, 20) + ridge(a, 176, '#aebccb', 6, 6);
    let far = '';
    for (let i = 0; i < 30; i++)
      far += `M${f(L + i * 14 + rnd(a, -4, 4))} 177v${f(-rnd(a, 6, 13))}`;
    back += a.p.line(far, '#8d9db0', 2.4, 0.6) + ground(a, 176, '#e6edf5', 'none');
    const g = (n: number, y: number, h: number, k = 0.34, col = GLASS): Win => ({
      n,
      y,
      h,
      w: k,
      kind: 'point',
      col,
      rim: '#f0d9c0',
    });
    const cold = (
      x: number,
      z: number,
      w: number,
      d: number,
      y: number,
      h: number,
      axis: 'x' | 'z',
    ): string =>
      v.roof(x, z, w, d, y, h, tile, axis, { wall: brick, n: 6 }) +
      // Snow lies on the slope that we see.
      (axis === 'x'
        ? v.face(
            [
              [x - w / 2, y + h * 0.3, z + d * 0.36],
              [x + w / 2, y + h * 0.42, z + d * 0.3],
              [x + w / 2, y + h, z + 0.1],
              [x - w / 2, y + h, z + 0.1],
            ],
            snow,
            false,
          )
        : v.face(
            [
              [x - w * 0.36, y + h * 0.3, z - d / 2],
              [x - w * 0.3, y + h * 0.42, z + d / 2],
              [x - 0.1, y + h, z + d / 2],
              [x - 0.1, y + h, z - d / 2],
            ],
            snow,
            false,
          ));
    // The High Castle on the right: a great square block, its church and the tall watch tower.
    let m = v.box(78, -40, 60, 54, 0, 30, brick, {
      f: [g(8, 14, 8), g(8, 4, 5)],
      l: [g(6, 14, 8)],
    });
    m += cold(78, -60, 62, 14, 30, 14, 'x');
    m += v.box(62, -30, 13, 13, 0, 66, brick, {
      f: [g(2, 48, 10, 0.4), g(2, 34, 7, 0.4)],
      l: [g(2, 48, 10, 0.4)],
    });
    m +=
      v.box(62, -30, 14.4, 14.4, 64, 4, brick) +
      v.teeth([54.8, -22.8], [69.2, -22.8], 68, 2, brick) +
      v.teeth([54.8, -37.2], [54.8, -22.8], 68, 2, brick);
    m += v.spire(62, -30, 11, 68, 9, snow);
    m += cold(78, -14, 62, 15, 30, 15, 'x') + cold(50, -40, 14, 54, 30, 14, 'z');
    for (const x of [48, 108])
      m +=
        v.box(x, -13, 6, 6, 0, 40, brick, { f: [g(1, 24, 10, 0.4)] }) +
        v.spire(x, -13, 7, 40, 12, snow);
    // The Middle Castle: long wings, the refectory's tall windows.
    m +=
      v.box(-74, -24, 104, 18, 0, 20, brick, { f: [g(11, 8, 9, 0.42)], l: [g(2, 8, 9)] }) +
      cold(-74, -24, 106, 20, 20, 15, 'x');
    m +=
      v.box(-124, -14, 14, 16, 0, 26, brick, { f: [g(2, 14, 8)] }) +
      cold(-124, -14, 15, 17, 26, 12, 'x');
    // The Grand Master's palace, with tall niches between granite posts and a battlemented crown.
    const niche: Win[] = [
      { n: 5, y: 6, h: 26, w: 0.66, kind: 'flat', col: '#8a3a2c' },
      { n: 5, y: 9, h: 7, w: 0.42, kind: 'flat', rim: '#f0d9c0' },
      { n: 5, y: 20, h: 9, w: 0.42, kind: 'flat', rim: '#f0d9c0' },
    ];
    m += v.box(4, 2, 32, 30, 0, 34, brick, { f: niche, l: niche });
    m += v.box(4, 2, 35, 33, 33, 4, brick, {
      f: [{ n: 12, y: 33.2, h: 2.4, w: 0.6, kind: 'round', col: '#6a2a20' }],
      l: [{ n: 11, y: 33.2, h: 2.4, w: 0.6, kind: 'round', col: '#6a2a20' }],
    });
    m +=
      v.teeth([-13.5, 18.5], [21.5, 18.5], 37, 2.4, brick) +
      v.teeth([-13.5, -14.5], [-13.5, 18.5], 37, 2.4, brick);
    m += v.ngon(4, 2, 20, 6, 37, 15, snow, 4, { rot: Math.PI / 4 });
    for (const x of [-12.6, 20.6])
      m += v.ngon(x, 17.6, 2.6, 2.6, 30, 11, brick, 8) + v.ngon(x, 17.6, 3, 0, 41, 9, snow, 8);
    // The outer wall along the river and the bridge gate with its two round towers.
    const wall = (x0: number, x1: number, h: number): string => {
      const x = (x0 + x1) / 2;
      return (
        v.box(x, 44, x1 - x0, 4, -4, h + 4, brick, { top: snow }) +
        v.teeth([x0, 46], [x1, 46], h, 2, brick)
      );
    };
    m += wall(-150, -44, 9) + wall(-12, 122, 9);
    for (const x of [-140, -96, 40, 84, 122])
      m +=
        v.box(x, 46, 9, 8, -4, 18, brick, { f: [g(1, 6, 4, 0.2)] }) +
        v.spire(x, 46, 10.4, 14, 8, snow);
    m +=
      v.box(-28, 46, 16, 8, -4, 17, brick, {
        f: [{ n: 1, y: -4, h: 12, w: 0.5, kind: 'point', col: '#2a1c18', rim: '#f0d9c0' }],
      }) + v.teeth([-36, 50], [-20, 50], 13, 2, brick);
    for (const x of [-40, -16]) {
      m += v.round(x, 50, 6.4, -4, 22, brick, 'drum');
      const [px, py] = v.P([x, 18, 50]);
      const k = v.scale(x, 50);
      m += cupola(a, px, py + 1, 7.4 * k, 11 * k, snow, 'cone', { finial: '#c9a24a' });
      m += `<path d="${archPath(px, py + 12 * k, 1.6 * k, 4 * k, 'point')}" fill="${GLASS}"/>`;
    }
    // The snowy bank, the frozen river with sledges and skaters, bare willows.
    let front = `<path d="M${L} 192Q120 186 214 190T${R} 188V206H${L}Z" fill="#f3f7fc"/><path d="M${L} 201Q140 197 230 201T${R} 199V${B}H${L}Z" fill="#c4dbea"/><path d="M${L} 201Q140 197 230 201T${R} 199" stroke="#8fa9c0" stroke-width="1" fill="none"/>`;
    let cracks = '';
    for (let i = 0; i < 16; i++)
      cracks += `M${f(rnd(a, L, R - 40))} ${f(rnd(a, 206, 234))}q${f(rnd(a, 10, 20))} ${f(rnd(a, -2, 2))} ${f(rnd(a, 24, 46))} ${f(rnd(a, -1, 2))}`;
    front += a.p.line(cracks, '#ffffff', 1.1, 0.8);
    const bare = (x: number, y: number, h: number): string => {
      let d = `M${x} ${y}V${f(y - h * 0.5)}`;
      for (let i = 0; i < 9; i++) {
        const t = -1 + i / 4;
        d += `M${x} ${f(y - h * (0.3 + 0.05 * i * 0.5))}Q${f(x + t * h * 0.2)} ${f(y - h * 0.8)} ${f(x + t * h * 0.42)} ${f(y - h * (0.98 - 0.26 * Math.abs(t)))}`;
      }
      return a.p.line(d, '#4a3c38', 1.3) + a.p.line(d, '#e8eef6', 0.5, 0.7);
    };
    front += bare(30, 224, 52) + bare(394, 222, 58) + bare(372, 214, 38);
    front +=
      a.p.shape('M196 226h34l5 -7h-34z', '#7a5232', { line: 0.5 }) +
      a.p.line('M190 229h42q8 0 9 -6', '#4a3424', 1.5);
    front += a.p.shape('M203 219q2 -8 12 -8t13 8z', '#c9a878', { line: 0.5 });
    const knight = { cloth: '#f4f1ea', trim: '#2a2a30', head: 'helmet' as const };
    front += folk(a, [
      [172, 228, 24, 5, { pose: 'carry', flip: true, head: 'fur' }],
      [118, 222, 22, 0, { ...knight, pose: 'spear' }],
      [134, 224, 22, 1, { ...knight }],
      [282, 230, 24, 3, { head: 'fur' }],
      [300, 226, 23, 1, { pose: 'raise', flip: true }],
      [336, 232, 24, 2, { pose: 'staff', flip: true, head: 'fur' }],
    ]);
    return { back, main: m, front, box: [36, 62, 376, 192], tear: [196, 88, 330, 190] };
  },
};

export const EUROPE1_ART: Readonly<Record<string, MonumentArt>> = {
  alhambra,
  belfry_bruges: belfry,
  cappella_palatina: cappella,
  charles_bridge: charlesBridge,
  chartres_cathedral: chartres,
  cologne_cathedral: cologne,
  colosseum,
  drassanes,
  durham_cathedral: durham,
  florence_dome: florence,
  giralda,
  great_mosque_cordoba: cordoba,
  hagia_sophia: hagiaSophia,
  lincoln_cathedral: lincoln,
  malbork_castle: malbork,
};
