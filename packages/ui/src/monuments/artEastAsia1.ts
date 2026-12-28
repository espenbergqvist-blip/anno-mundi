/** Monument pictures (Phase 19, W11): east asia, the first half, and shapes both halves share. */
import type { MonumentArt } from './card.ts';
import {
  B,
  INK,
  L,
  R,
  T,
  archPath,
  block,
  clouds,
  columns,
  courses,
  darken,
  eaves,
  f,
  folk,
  glow,
  ground,
  grove,
  lighten,
  mist,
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
  type Art,
  type Pt,
} from './kit.ts';

// ---------------------------------------------------------------------------
// Shapes for towers and halls

/** The corners of an eight-sided tower seen on one face, as shares of its half width. */
const OCT = [-1, -0.414, 0.414, 1] as const;
export interface TowerOpts {
  /** Eye level: rings above it bend down at the sides, rings below it bend up. */
  hz?: number;
  corners?: readonly number[];
  line?: number;
}
const bend = (y: number, u: number, hz: number): number =>
  Math.abs(u) > 0.9 ? (hz - y) * 0.04 : 0;

/** One storey: faces lit from the left. w and wt are half widths at foot and top. */
export function storey(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  o: TowerOpts & { wt?: number } = {},
): string {
  const cs = o.corners ?? OCT;
  const hz = o.hz ?? 215;
  const wt = o.wt ?? w;
  let out = '';
  for (let i = 0; i + 1 < cs.length; i++) {
    const [u, v] = [cs[i]!, cs[i + 1]!];
    const mid = (u + v) / 2;
    out += poly(
      a,
      [
        [x + u * w, y + bend(y, u, hz)],
        [x + v * w, y + bend(y, v, hz)],
        [x + v * wt, y - h + bend(y - h, v, hz)],
        [x + u * wt, y - h + bend(y - h, u, hz)],
      ],
      mid < -0.2 ? lighten(col, 0.14) : mid > 0.2 ? darken(col, 0.3) : col,
      { line: o.line ?? 0.45 },
    );
  }
  return out;
}

/** A tiled eave round a tower: from half width w at y in to iw at y − h, corners lifted. */
export function eaveRing(
  a: Art,
  x: number,
  y: number,
  w: number,
  iw: number,
  h: number,
  col: string,
  o: TowerOpts & { curl?: number; under?: string; tiles?: number; hip?: string } = {},
): string {
  const cs = o.corners ?? OCT;
  const hz = o.hz ?? 215;
  const curl = o.curl ?? 2.4;
  let out = '';
  const low = (u: number): Pt => [x + u * w, y + bend(y, u, hz) - curl];
  const top = (u: number): Pt => [x + u * iw, y - h + bend(y - h, u, hz)];
  if (o.under)
    out += poly(
      a,
      [
        low(cs[0]!),
        [x, y + 1.6],
        low(cs[cs.length - 1]!),
        [x + iw * 0.96, y - h * 0.3],
        [x - iw * 0.96, y - h * 0.3],
      ],
      o.under,
      { line: 0.3 },
    );
  for (let i = 0; i + 1 < cs.length; i++) {
    const [u, v] = [cs[i]!, cs[i + 1]!];
    const mid = (u + v) / 2;
    const [p, q, r, s] = [low(u), low(v), top(v), top(u)];
    const sag = curl * 1.5;
    const c = mid < -0.2 ? lighten(col, 0.16) : mid > 0.2 ? darken(col, 0.28) : col;
    out += a.p.shape(
      `M${f(p[0])} ${f(p[1])}Q${f((p[0] + q[0]) / 2)} ${f((p[1] + q[1]) / 2 + sag)} ${f(q[0])} ${f(q[1])}Q${f(r[0] + (q[0] - r[0]) * 0.42)} ${f(r[1] + (q[1] - r[1]) * 0.72)} ${f(r[0])} ${f(r[1])}L${f(s[0])} ${f(s[1])}Q${f(s[0] + (p[0] - s[0]) * 0.42)} ${f(s[1] + (p[1] - s[1]) * 0.72)} ${f(p[0])} ${f(p[1])}Z`,
      c,
      { line: 0.45 },
    );
    const n = Math.max(2, Math.round((Math.abs(v - u) * w) / (o.tiles ?? 3.4)));
    let d = '';
    for (let k = 1; k < n; k++) {
      const t = k / n;
      const drop = sag * 2 * t * (1 - t);
      d += `M${f(p[0] + (q[0] - p[0]) * t)} ${f(p[1] + (q[1] - p[1]) * t + drop)}L${f(s[0] + (r[0] - s[0]) * t)} ${f(s[1] + (r[1] - s[1]) * t)}`;
    }
    out += a.p.line(d, darken(c, 0.4), 0.4, 0.6);
    if (o.hip)
      out += a.p.line(
        `M${f(p[0])} ${f(p[1])}L${f(s[0])} ${f(s[1])}M${f(q[0])} ${f(q[1])}L${f(r[0])} ${f(r[1])}`,
        o.hip,
        0.9,
      );
  }
  return out;
}

/** A mast of rings above a tower. */
export function mast(a: Art, x: number, y: number, h: number, col: string, rings = 5): string {
  let out = a.p.line(`M${f(x)} ${f(y)}V${f(y - h)}`, darken(col, 0.3), 1.2);
  for (let i = 0; i < rings; i++) {
    const w = (h * 0.13 * (rings + 1 - i)) / rings + 0.8;
    const yy = y - h * (0.22 + (0.5 * i) / rings);
    out += `<ellipse cx="${f(x)}" cy="${f(yy)}" rx="${f(w)}" ry="${f(Math.max(0.7, h * 0.035))}" fill="${col}" stroke="${INK}" stroke-width="0.35"/>`;
  }
  return (
    out +
    `<circle cx="${f(x)}" cy="${f(y - h)}" r="${f(Math.max(1, h * 0.055))}" fill="${lighten(col, 0.3)}" stroke="${INK}" stroke-width="0.35"/>`
  );
}

/** A hip-and-gable roof seen from its long side: the gable ends show as a step in the outline. */
export function longRoof(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  o: { curl?: number; ridge?: number; trim?: string; ends?: 'tail' | 'none' } = {},
): string {
  const curl = o.curl ?? 4;
  const hw = w / 2;
  const rw = ((o.ridge ?? 0.7) * w) / 2;
  const k = y - h * 0.42;
  const top = y - h;
  let out = a.p.shape(
    `M${f(x - hw)} ${f(y - curl)}Q${f(x - hw * 0.7)} ${f(y + 0.6)} ${f(x)} ${f(y + 0.6)}Q${f(x + hw * 0.7)} ${f(y + 0.6)} ${f(x + hw)} ${f(y - curl)}Q${f(x + rw + (hw - rw) * 0.3)} ${f(k + h * 0.12)} ${f(x + rw - 1)} ${f(k)}L${f(x + rw)} ${f(top)}H${f(x - rw)}L${f(x - rw + 1)} ${f(k)}Q${f(x - rw - (hw - rw) * 0.3)} ${f(k + h * 0.12)} ${f(x - hw)} ${f(y - curl)}Z`,
    col,
    { line: 0.5 },
  );
  const n = Math.max(6, Math.round(w / 4.2));
  let d = '';
  for (let i = 1; i < n; i++) {
    const t = (i / n) * 2 - 1;
    const drop = Math.max(0, Math.abs(t) - 0.6) ** 2 * curl * 6;
    const u = Math.max(-1, Math.min(1, t * (hw / rw) * 0.9));
    d += `M${f(x + t * hw)} ${f(y + 0.4 - drop)}L${f(x + u * rw)} ${f(k)}V${f(top)}`;
  }
  const trim = o.trim ?? lighten(col, 0.28);
  out += a.p.line(d, darken(col, 0.42), 0.4, 0.55);
  out += a.p.line(`M${f(x - rw)} ${f(k)}H${f(x + rw)}`, darken(col, 0.3), 0.7, 0.7);
  out += a.p.line(
    `M${f(x - rw)} ${f(top)}H${f(x + rw)}M${f(x - rw)} ${f(top)}L${f(x - rw + 1)} ${f(k)}L${f(x - hw)} ${f(y - curl)}M${f(x + rw)} ${f(top)}L${f(x + rw - 1)} ${f(k)}L${f(x + hw)} ${f(y - curl)}`,
    trim,
    1.1,
  );
  if (o.ends !== 'none')
    out += a.p.shape(
      `M${f(x - rw - 1)} ${f(top + 1)}q-2 -3 0 -5.4q0.6 2.6 3.4 3.4v2zM${f(x + rw + 1)} ${f(top + 1)}q2 -3 0 -5.4q-0.6 2.6 -3.4 3.4v2z`,
      trim,
      { line: 0.35 },
    );
  return out;
}

/** The gable end of a hip-and-gable roof turned to the viewer. */
export function gableEnd(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  o: { curl?: number; wall?: string; trim?: string } = {},
): string {
  const curl = o.curl ?? 3;
  const hw = w / 2;
  const g = hw * 0.56;
  const k = y - h * 0.34;
  const trim = o.trim ?? lighten(col, 0.28);
  let out = a.p.shape(
    `M${f(x - hw)} ${f(y - curl)}Q${f(x - hw * 0.6)} ${f(y + 0.6)} ${f(x)} ${f(y + 0.6)}Q${f(x + hw * 0.6)} ${f(y + 0.6)} ${f(x + hw)} ${f(y - curl)}Q${f(x + g + (hw - g) * 0.3)} ${f(k + h * 0.08)} ${f(x + g)} ${f(k)}H${f(x - g)}Q${f(x - g - (hw - g) * 0.3)} ${f(k + h * 0.08)} ${f(x - hw)} ${f(y - curl)}Z`,
    col,
    { line: 0.45 },
  );
  const n = Math.max(4, Math.round(w / 4));
  let d = '';
  for (let i = 1; i < n; i++) {
    const t = (i / n) * 2 - 1;
    d += `M${f(x + t * hw)} ${f(y + 0.4 - Math.max(0, Math.abs(t) - 0.6) ** 2 * curl * 6)}L${f(x + t * g)} ${f(k)}`;
  }
  out += a.p.line(d, darken(col, 0.42), 0.4, 0.6);
  out += poly(
    a,
    [
      [x - g * 0.9, k],
      [x + g * 0.9, k],
      [x, y - h],
    ],
    o.wall ?? '#e8dcc0',
    { line: 0.4 },
  );
  out += a.p.line(
    `M${f(x - g * 1.12)} ${f(k + 1)}Q${f(x - g * 0.34)} ${f(k - h * 0.26)} ${f(x)} ${f(y - h - 1)}Q${f(x + g * 0.34)} ${f(k - h * 0.26)} ${f(x + g * 1.12)} ${f(k + 1)}`,
    darken(col, 0.4),
    3,
  );
  out += a.p.line(
    `M${f(x - g * 1.12)} ${f(k + 1)}Q${f(x - g * 0.34)} ${f(k - h * 0.26)} ${f(x)} ${f(y - h - 1)}Q${f(x + g * 0.34)} ${f(k - h * 0.26)} ${f(x + g * 1.12)} ${f(k + 1)}`,
    trim,
    1.5,
  );
  return out;
}

/** A timber front: posts, panels and a painted beam. (x, y) the middle of the foot. */
export function front(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  bays: number,
  o: {
    post?: string;
    wall?: string;
    panel?: string;
    beam?: string;
    pw?: number;
    door?: boolean;
  } = {},
): string {
  const post = o.post ?? '#a83a28';
  let out = block(a, x, y, w, h, 0, o.wall ?? '#e8dcc0');
  let d = '';
  let mid = '';
  const s = w / bays;
  for (let i = 0; i < bays; i++) {
    const cx = x - w / 2 + s * (i + 0.5);
    const p = `M${f(cx - s * 0.36)} ${f(y)}V${f(y - h * 0.74)}H${f(cx + s * 0.36)}V${f(y)}Z`;
    if (o.door !== false && i === (bays - 1) / 2) mid = p;
    else d += p;
  }
  out += `<path d="${d}" fill="${o.panel ?? '#7a4a30'}"/><path d="${mid}" fill="#2a1712"/>`;
  out += `<rect x="${f(x - w / 2)}" y="${f(y - h)}" width="${f(w)}" height="${f(h * 0.16)}" fill="${o.beam ?? '#3f6f62'}"/>`;
  return (
    out +
    columns(a, x - w / 2, x + w / 2, y, h, bays + 1, o.pw ?? Math.max(1.2, s * 0.15), post, false)
  );
}

/** A weeping willow: a few boughs arching out, each hung with long shoots. */
export function willow(a: Art, x: number, y: number, h: number, col = '#7f9f52'): string {
  const boughs = [-0.42, -0.24, -0.08, 0.1, 0.27, 0.44];
  const top = (b: number): Pt => [x + b * h, y - h * (0.98 - Math.abs(b) * 0.7)];
  let wood = `M${f(x)} ${f(y)}q${f(-h * 0.05)} ${f(-h * 0.3)} ${f(h * 0.02)} ${f(-h * 0.56)}`;
  for (const b of boughs)
    wood += `M${f(x + h * 0.01)} ${f(y - h * 0.5)}Q${f(x + b * h * 0.4)} ${f(top(b)[1] + h * 0.02)} ${f(top(b)[0])} ${f(top(b)[1] + h * 0.04)}`;
  let out = '';
  for (const [c, w, n] of [
    [darken(col, 0.3), 2.2, 13],
    [col, 1.7, 12],
    [lighten(col, 0.26), 0.9, 9],
  ] as const) {
    let d = '';
    for (const b of boughs) {
      const [bx, by] = top(b);
      for (let i = 0; i < n; i++) {
        const u = (i + a.r()) / n - 0.5;
        const sx = bx + u * h * 0.26;
        const sy = by + Math.abs(u) * h * 0.12;
        d += `M${f(bx)} ${f(by)}Q${f(sx)} ${f(sy - h * 0.03)} ${f(sx + u * h * 0.05)} ${f(sy + h * 0.1)}q${f(u * h * 0.05)} ${f(h * 0.14)} ${f(-h * 0.01)} ${f(h * rnd(a, 0.18, 0.46))}`;
      }
    }
    out += a.p.line(d, c, w, 0.92);
    if (c !== col && w > 2) out += a.p.line(wood, '#5a452e', h * 0.045);
  }
  return out;
}

/** A quiet seated statue seen from the front, hands in the lap: (x, y) middle of its foot. */
export function statue(
  a: Art,
  x: number,
  y: number,
  h: number,
  col: string,
  o: { hair?: string; lap?: boolean; halo?: string } = {},
): string {
  const X = (v: number) => f(x + v * h);
  const Y = (v: number) => f(y - v * h);
  const hair = o.hair ?? darken(col, 0.3);
  const w = Math.max(0.4, h * 0.008);
  let out = '';
  if (o.halo)
    out += `<circle cx="${X(0)}" cy="${Y(0.82)}" r="${f(h * 0.24)}" fill="${o.halo}" stroke="${INK}" stroke-width="0.5"/><circle cx="${X(0)}" cy="${Y(0.82)}" r="${f(h * 0.19)}" fill="none" stroke="${darken(o.halo, 0.25)}" stroke-width="0.8"/>`;
  const s = (d: string, c = col) => a.p.shape(d, c, { line: Math.max(0.5, h * 0.007) });
  // Body and shoulders.
  out += s(
    `M${X(-0.2)} ${Y(0.1)}L${X(-0.18)} ${Y(0.36)}Q${X(-0.3)} ${Y(0.6)} ${X(-0.16)} ${Y(0.655)}Q${X(-0.07)} ${Y(0.68)} ${X(-0.055)} ${Y(0.72)}H${X(0.055)}Q${X(0.07)} ${Y(0.68)} ${X(0.16)} ${Y(0.655)}Q${X(0.3)} ${Y(0.6)} ${X(0.18)} ${Y(0.36)}L${X(0.2)} ${Y(0.1)}Z`,
  );
  // Open robe and its falling folds.
  out += s(
    `M${X(-0.075)} ${Y(0.66)}Q${X(-0.1)} ${Y(0.42)} ${X(0)} ${Y(0.4)}Q${X(0.1)} ${Y(0.42)} ${X(0.075)} ${Y(0.66)}Q${X(0)} ${Y(0.63)} ${X(-0.075)} ${Y(0.66)}Z`,
    lighten(col, 0.16),
  );
  if (o.lap !== false) {
    // Crossed legs with the robe over the knees.
    out += s(
      `M${X(-0.43)} ${Y(0.08)}Q${X(-0.44)} ${Y(0.2)} ${X(-0.24)} ${Y(0.2)}Q${X(0)} ${Y(0.25)} ${X(0.24)} ${Y(0.2)}Q${X(0.44)} ${Y(0.2)} ${X(0.43)} ${Y(0.08)}Q${X(0.4)} ${Y(0)} ${X(0.2)} ${Y(0.01)}Q${X(0)} ${Y(-0.02)} ${X(-0.2)} ${Y(0.01)}Q${X(-0.4)} ${Y(0)} ${X(-0.43)} ${Y(0.08)}Z`,
    );
    out += a.p.line(
      `M${X(-0.36)} ${Y(0.15)}Q${X(-0.1)} ${Y(0.03)} ${X(0.12)} ${Y(0.05)}M${X(0.36)} ${Y(0.15)}Q${X(0.1)} ${Y(0.03)} ${X(-0.12)} ${Y(0.05)}M${X(-0.3)} ${Y(0.18)}Q${X(-0.12)} ${Y(0.09)} ${X(0)} ${Y(0.09)}Q${X(0.12)} ${Y(0.09)} ${X(0.3)} ${Y(0.18)}`,
      darken(col, 0.45),
      w,
      0.7,
    );
    // Arms down to the joined hands.
    for (const k of [-1, 1])
      out += s(
        `M${X(k * 0.2)} ${Y(0.63)}Q${X(k * 0.32)} ${Y(0.56)} ${X(k * 0.31)} ${Y(0.36)}Q${X(k * 0.3)} ${Y(0.22)} ${X(k * 0.08)} ${Y(0.17)}L${X(k * 0.06)} ${Y(0.23)}Q${X(k * 0.2)} ${Y(0.28)} ${X(k * 0.2)} ${Y(0.38)}Z`,
      );
    out += s(
      `M${X(-0.1)} ${Y(0.17)}Q${X(0)} ${Y(0.12)} ${X(0.1)} ${Y(0.17)}Q${X(0.05)} ${Y(0.235)} ${X(0)} ${Y(0.235)}Q${X(-0.05)} ${Y(0.235)} ${X(-0.1)} ${Y(0.17)}Z`,
      lighten(col, 0.12),
    );
  }
  out += a.p.line(
    [0.1, 0.13, 0.16]
      .map(
        (r) =>
          `M${X(-r * 1.02)} ${Y(0.63)}Q${X(-r * 1.06)} ${Y(0.36 - r * 0.2)} ${X(0)} ${Y(0.345 - r * 0.4)}Q${X(r * 1.06)} ${Y(0.36 - r * 0.2)} ${X(r * 1.02)} ${Y(0.63)}`,
      )
      .join(''),
    darken(col, 0.42),
    w,
    0.55,
  );
  // Head: long ears, curls, lowered eyes.
  for (const k of [-1, 1])
    out += s(
      `M${X(k * 0.085)} ${Y(0.86)}q${f(k * h * 0.035)} ${f(h * 0.01)} ${f(k * h * 0.022)} ${f(h * 0.12)}q${f(-k * h * 0.02)} ${f(h * 0.01)} ${f(-k * h * 0.03)} ${f(-h * 0.02)}z`,
    );
  out += s(
    `M${X(-0.092)} ${Y(0.87)}Q${X(-0.095)} ${Y(0.73)} ${X(0)} ${Y(0.7)}Q${X(0.095)} ${Y(0.73)} ${X(0.092)} ${Y(0.87)}Z`,
    lighten(col, 0.1),
  );
  out += s(
    `M${X(-0.1)} ${Y(0.85)}Q${X(-0.11)} ${Y(0.95)} ${X(-0.045)} ${Y(0.965)}Q${X(-0.04)} ${Y(1.005)} ${X(0)} ${Y(1.005)}Q${X(0.04)} ${Y(1.005)} ${X(0.045)} ${Y(0.965)}Q${X(0.11)} ${Y(0.95)} ${X(0.1)} ${Y(0.85)}Q${X(0.06)} ${Y(0.885)} ${X(0)} ${Y(0.885)}Q${X(-0.06)} ${Y(0.885)} ${X(-0.1)} ${Y(0.85)}Z`,
    hair,
  );
  if (h > 40)
    out += a.p.line(
      `M${X(-0.06)} ${Y(0.823)}q${f(h * 0.02)} ${f(h * 0.012)} ${f(h * 0.042)} 0M${X(0.018)} ${Y(0.823)}q${f(h * 0.02)} ${f(h * 0.012)} ${f(h * 0.042)} 0M${X(-0.064)} ${Y(0.848)}q${f(h * 0.026)} ${f(-h * 0.014)} ${f(h * 0.05)} 0M${X(0.014)} ${Y(0.848)}q${f(h * 0.026)} ${f(-h * 0.014)} ${f(h * 0.05)} 0M${X(-0.002)} ${Y(0.84)}l${f(-h * 0.008)} ${f(h * 0.05)}h${f(h * 0.018)}M${X(-0.024)} ${Y(0.762)}q${f(h * 0.024)} ${f(h * 0.012)} ${f(h * 0.048)} 0`,
      darken(col, 0.6),
      w,
      0.9,
    );
  return out;
}

/** Falling rain or snow over the whole picture. */
export function falling(a: Art, n: number, kind: 'rain' | 'snow'): string {
  let d = '';
  for (let i = 0; i < n; i++) {
    const [x, y] = [rnd(a, L, R), rnd(a, T, B)];
    d += kind === 'rain' ? `M${f(x)} ${f(y)}l-1.6 7` : `M${f(x)} ${f(y)}h0.01`;
  }
  return a.p.line(
    d,
    kind === 'rain' ? '#eef4f0' : '#ffffff',
    kind === 'rain' ? 0.5 : rnd(a, 1.5, 1.9),
    kind === 'rain' ? 0.5 : 0.9,
  );
}

/** Birds far off, each [x, y, size]. */
export const flock = (
  a: Art,
  list: readonly (readonly [number, number, number])[],
  col = INK,
): string =>
  a.p.line(
    list
      .map(
        ([x, y, s]) =>
          `M${f(x - s)} ${f(y)}q${f(s / 2)} ${f(-s * 0.6)} ${f(s)} 0q${f(s / 2)} ${f(-s * 0.6)} ${f(s)} 0`,
      )
      .join(''),
    col,
    0.8,
  );

const TILE = '#59646a';

// ---------------------------------------------------------------------------
// The pictures

/** Bulguksa: stair bridges climbing the stone terrace to the gates, on a clear autumn day. */
const bulguksa: MonumentArt = {
  setting: 'korea',
  draw: (a) => {
    const stone = '#d8cfbc';
    const leaf = ['#c4552c', '#d98a34', '#b33a2a', '#5f7a48', '#cf6f2e'];
    let back =
      sky(a, ['#3f7fb8', '#9cc6dc', '#f1e6c8'], 140) + clouds(a, 40, 3, '#ffffff', 0.8, 18);
    back += ridge(a, 104, '#7f9aa0', 40, 3) + ridge(a, 122, '#6f8466', 30, 4);
    for (let i = 0; i < 5; i++) back += thicket(a, L, R, 122 + i * 9, 13, leaf[(i * 2 + 3) % 5]!);
    back += ground(a, 200, '#a8a062') + way(a, 234, 214, 26, 224, 74, '#d9c8a0');
    // Main hall and pagodas inside the court.
    let m = front(a, 206, 132, 96, 16, 7) + longRoof(a, 206, 118, 124, 25, TILE, { curl: 5 });
    m += front(a, 92, 138, 48, 12, 3) + longRoof(a, 92, 127, 66, 18, TILE, { curl: 4 });
    const pag = '#e6dfd0';
    const slab = (x: number, y: number, w: number, h = 4) =>
      a.p.shape(
        `M${f(x - w / 2)} ${f(y - 1.4)}Q${f(x)} ${f(y + 1.4)} ${f(x + w / 2)} ${f(y - 1.4)}L${f(x + w * 0.3)} ${f(y - h)}H${f(x - w * 0.3)}Z`,
        lighten(pag, 0.1),
        { line: 0.45 },
      );
    // Seokgatap, plain.
    m += block(a, 158, 143, 24, 8, 0, pag) + block(a, 158, 135, 19, 9, 0, pag);
    for (let i = 0; i < 3; i++)
      m +=
        block(a, 158, 122 - i * 14 + 4, 14 - i * 2.4, 11, 0, pag) +
        slab(158, 116 - i * 14 + 1, 27 - i * 4.4);
    m +=
      a.p.line('M158 85v-15', '#8d8472', 1.6) + a.p.line('M155.4 80h5.2M156 76h4', '#cfc6b2', 1.4);
    // Dabotap, ornate.
    m += block(a, 262, 143, 27, 7, 0, pag) + steps(a, 262, 144, 11, 8, 4, lighten(pag, 0.1), 0.8);
    m +=
      columns(a, 253, 271, 136, 12, 4, 3, pag, false) +
      slab(262, 124, 31, 4) +
      block(a, 262, 120, 15, 6, 0, pag);
    m +=
      strokes(a, [[251, 118, 273, 118]], '#8d8472', 1) +
      columns(a, 252, 272, 121, 4, 6, 1.2, pag, false) +
      slab(262, 114.4, 20, 2.4);
    m +=
      columns(a, 257, 267, 112, 7, 4, 2, pag, false) +
      slab(262, 105, 24, 6) +
      a.p.line('M262 99v-20', '#8d8472', 1.8) +
      a.p.line('M257.6 95.6h8.8M258.6 91h6.8M259.6 87h4.8', '#dfd6c2', 1.7);
    // Terrace wall of dressed stones in a frame.
    m += block(a, 210, 204, 330, 52, 0, stone);
    for (let r = 0; r < 4; r++) {
      let d = '';
      for (let x = 46; x < 374;) {
        const w = Math.min(rnd(a, 8, 17), 375 - x);
        d += `M${f(x)} ${f(204 - r * 12.4)}h${f(w - 1)}v-11.2h${f(1 - w)}z`;
        x += w;
      }
      m += a.p.shape(
        d,
        [darken(stone, 0.12), stone, lighten(stone, 0.05), darken(stone, 0.06)][r]!,
        { line: 0.35 },
      );
    }
    m +=
      columns(a, 47, 373, 204, 50, 14, 3.4, lighten(stone, 0.25)) +
      block(a, 210, 156, 338, 4, 0, lighten(stone, 0.2)) +
      block(a, 210, 180, 330, 3, 0, lighten(stone, 0.2));
    // Cloister along the edge, with pavilions on stone legs.
    m +=
      front(a, 210, 152, 322, 12, 27, { panel: '#efe6d2', door: false }) +
      eaves(a, 210, 141, 336, 8, TILE, { curl: 1.6, ridge: 0.98, ends: false });
    const lodge = (x: number, w: number): string =>
      block(a, x, 204, w * 0.86, 46, 0, darken(stone, 0.3)) +
      columns(a, x - w * 0.34, x + w * 0.34, 204, 42, 3, 6.4, lighten(stone, 0.18)) +
      block(a, x, 162, w * 0.94, 5, 0, lighten(stone, 0.25)) +
      `<rect x="${f(x - w * 0.42)}" y="138" width="${f(w * 0.84)}" height="18" fill="#3a2620"/>` +
      columns(a, x - w * 0.42, x + w * 0.42, 157, 20, 4, 2.4, '#a83a28', false) +
      strokes(a, [[x - w * 0.46, 151, x + w * 0.46, 151]], '#3f7f68', 1.6, 1) +
      longRoof(a, x, 139, w * 1.24, 21, TILE, { curl: 5 });
    m += lodge(176, 42) + lodge(346, 44);
    // The two flights with their arches.
    const flight = (x: number, w: number, dx: number, foot: number): string => {
      let o = poly(
        a,
        [
          [x + w / 2, 156],
          [x + w / 2, foot - 8],
          [x + w / 2 - dx, foot],
        ],
        darken(stone, 0.26),
      );
      o += `<path d="${archPath(x + w / 2 - 6, foot - 5, 8, 15)}" fill="#33251e"/>`;
      o += poly(
        a,
        [
          [x - w / 2, 156],
          [x + w / 2, 156],
          [x + w / 2 - dx, foot],
          [x - w / 2 - dx, foot],
        ],
        '#ece4d2',
      );
      const n = 15;
      o += strokes(
        a,
        Array.from({ length: n }, (_, i) => {
          const t = (i + 0.5) / n;
          return [
            x - w / 2 - dx * t,
            156 + (foot - 156) * t,
            x + w / 2 - dx * t,
            156 + (foot - 156) * t,
          ] as const;
        }),
        '#7d725e',
        0.6,
        0.85,
      );
      for (const u of [-0.5, 0, 0.5])
        o +=
          a.p.line(`M${f(x + u * w)} 155L${f(x + u * w - dx)} ${foot}`, '#fffaf0', u ? 2.2 : 1.4) +
          a.p.line(`M${f(x + u * w + 1.2)} 155L${f(x + u * w - dx + 1.2)} ${foot}`, '#8d8472', 0.6);
      return o;
    };
    const gate = (x: number, w: number) =>
      front(a, x, 154, w, 17, 3, { panel: '#5a3226' }) +
      longRoof(a, x, 139, w * 1.42, 20, TILE, { curl: 5 });
    m += gate(258, 44) + gate(98, 34) + flight(258, 38, 17, 217) + flight(98, 27, 12, 208);
    const robe = { cloth: '#9a9a94', trim: '#a8352b', head: 'hair' } as const;
    const fr =
      grove(a, [
        [26, 214, 66, 'pine'],
        [396, 220, 74, 'pine'],
      ]) +
      grove(a, [
        [48, 226, 34, 'round', leaf[0]],
        [386, 230, 34, 'round', leaf[1]],
        [306, 214, 26, 'round', leaf[2]],
      ]) +
      folk(a, [
        [238, 206, 17, 0, robe],
        [231, 214, 18, 1, robe],
        [170, 228, 22, 2, { pose: 'staff' }],
        [186, 230, 22, 3],
        [282, 231, 23, 4, { flip: true, pose: 'offer' }],
        [90, 222, 20, 5],
      ]) +
      flock(a, [
        [120, 48, 4],
        [134, 42, 4],
        [146, 50, 3.4],
      ]);
    return { back, main: m, front: fr, box: [44, 74, 376, 214], tear: [150, 74, 372, 150] };
  },
};

/** Suzhou: the brick pagoda leaning on Tiger Hill, in soft spring rain over the canal. */
const cloudRock: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back = sky(a, ['#8fa5a6', '#c2cfc4', '#e9e8d2'], 170);
    back +=
      ridge(a, 150, '#aebfb4', 26, 4) +
      ridge(a, 164, '#93aa98', 18, 5) +
      mist(a, 150, 40, '#f2f3e4', 0.7);
    // The rocky, wooded hill.
    back += a.p.shape(
      `M96 206Q130 168 188 150Q206 138 236 137Q296 136 318 158Q360 176 ${R} 200V214H96Z`,
      '#7f9468',
      { line: 0.5 },
    );
    back +=
      thicket(a, 306, R, 196, 20, '#6b8a55') +
      thicket(a, 120, 196, 184, 17, '#6f8f58') +
      thicket(a, 276, 336, 172, 15, '#7c9a60');
    back +=
      a.p.shape('M196 196l6 -30l14 -10l10 8l16 -12l20 4l8 14l14 6l4 22z', '#a89c86', {
        line: 0.6,
      }) +
      strokes(
        a,
        [
          [212, 160, 208, 190],
          [226, 166, 230, 192],
          [244, 156, 240, 180],
          [262, 164, 266, 190],
        ],
        '#5f5648',
        0.8,
        0.7,
      );
    const [c1, c2, wood] = ['#c99a6c', '#b98660', '#7c4e36'];
    let t = storey(a, 0, 0, 27, 6, '#b8ab94', { hz: 40 });
    let y = -6;
    for (let i = 0; i < 7; i++) {
      const w = 21.4 - i * 1.25 - (i > 4 ? (i - 4) * 0.5 : 0);
      const h = 14.2 - i * 0.75;
      t += storey(a, 0, y, w, h, i % 2 ? c2 : c1, { hz: 40, wt: w * 0.98 });
      t += strokes(
        a,
        [-1, -0.414, 0.414, 1].map((u) => [u * w, y, u * w * 0.98, y - h] as const),
        wood,
        1.3,
        0.85,
      );
      t += strokes(a, [[-w, y - h * 0.72, w, y - h * 0.72]], wood, 0.9, 0.7);
      t += `<path d="${archPath(0, y, w * 0.34, h * 0.68, 'point')}${archPath(-w * 0.72, y + 1, w * 0.17, h * 0.56, 'flat')}${archPath(w * 0.72, y + 1, w * 0.17, h * 0.56, 'flat')}" fill="#2e1c15"/>`;
      y -= h;
      // Brick brackets, then the short tiled eave and the ledge above it.
      let br = '';
      for (let k = -5; k <= 5; k++) br += `M${f((k / 5) * w * 1.04)} ${f(y + 2.4)}v-2.6`;
      t += a.p.line(br, darken(c1, 0.3), 1.6);
      t += eaveRing(a, 0, y + 1, w + 7.4, w * 0.97, 4.6, '#7d6a5c', {
        hz: 40,
        curl: 1.6,
        under: wood,
        tiles: 2.8,
      });
      y -= 3.6;
      t += storey(a, 0, y, w * 0.98, 1.6, '#dcbb90', { hz: 40, wt: w });
      y -= 1.4;
    }
    t +=
      eaveRing(a, 0, y + 1.4, 17, 1.4, 11, '#7d6a5c', { hz: 40, curl: 1.4, tiles: 2.8 }) +
      a.p.line(`M0 ${f(y - 9)}v-8`, '#4a4038', 1.6) +
      `<circle cx="0" cy="${f(y - 13)}" r="1.9" fill="#6a5c4e"/>`;
    const main =
      shadow(a, 246, 153, 40, 20, 0.16) +
      `<g transform="translate(248 153) rotate(-4.6) scale(0.94)">${t}</g>`;
    // Temple walls and halls on the slope and by the water.
    const ochre = '#d9ac58';
    let fr =
      block(a, 330, 176, 56, 12, 0, ochre) +
      eaves(a, 330, 165, 62, 5, TILE, { curl: 0.8, ridge: 0.98, ends: false });
    fr += front(a, 330, 172, 34, 12, 3) + longRoof(a, 330, 161, 48, 15, TILE, { curl: 4 });
    fr +=
      block(a, 210, 204, 180, 13, 0, ochre) +
      eaves(a, 210, 192, 188, 5, TILE, { curl: 0.6, ridge: 0.99, ends: false });
    fr +=
      block(a, 232, 204, 30, 20, 0, ochre) +
      `<path d="${archPath(232, 204, 12, 14)}" fill="#3a2418"/>` +
      longRoof(a, 232, 185, 44, 14, TILE, { curl: 4 });
    fr += waters(a, 206, B, '#7f9a8e');
    // A humpback bridge over the canal.
    fr +=
      a.p.shape('M288 214Q334 174 392 214L382 214Q358 196 334 196Q312 196 304 214Z', '#cfc8b6', {
        line: 0.6,
      }) +
      a.p.line('M288 210Q334 170 392 210', '#a89f8a', 1.4) +
      a.p.line('M306 216Q334 236 380 216', '#5f7a70', 1.2, 0.5);
    fr += folk(a, [
      [330, 191, 17, 1, { pose: 'lantern', head: 'conical', trim: '#c9b070' }],
      [343, 192, 17, 3, { head: 'conical', trim: '#c9b070' }],
    ]);
    // A covered boat.
    fr +=
      a.p.shape('M150 224q30 8 66 0l-6 8q-26 4 -54 0z', '#6a4a30', { line: 0.6 }) +
      a.p.shape('M166 226q4 -14 18 -14t18 14z', '#a08a5a', { line: 0.5 }) +
      a.p.line('M172 224q4 -9 12 -9t12 9', '#6f5c38', 0.6) +
      folk(a, [
        [210, 227, 20, 0, { head: 'conical', trim: '#b79a58', pose: 'staff', cloth: '#6f8078' }],
      ]);
    fr +=
      willow(a, 52, 214, 132) +
      willow(a, 104, 210, 82, '#8fae5c') +
      a.p.shape(`M${L} 210q60 -8 116 2q10 6 -20 8q-60 6 -96 2z`, '#7c9258', { line: 0.4 }) +
      folk(a, [[82, 216, 20, 2, { head: 'conical', trim: '#c9b070' }]]);
    fr += mist(a, 178, 24, '#f2f3e4', 0.35) + falling(a, 150, 'rain');
    return { back, main, front: fr, box: [212, 33, 280, 154] };
  },
};

/** Dujiangyan from above: the levee's nose parting the Min, the spillway and the cut hill. */
const dujiangyan: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const [river, stone] = ['#4f97a3', '#d6cbb2'];
    let back =
      sky(a, ['#4d8ec4', '#b9dbe4', '#eef0dc'], 70) + clouds(a, 30, 3, '#ffffff', 0.85, 12);
    back += peaks(
      a,
      78,
      '#a9bccb',
      [
        [70, 48, 60],
        [150, 56, 62],
        [240, 44, 60],
        [320, 58, 70],
        [390, 44, 50],
      ],
      true,
    );
    back +=
      peaks(a, 92, '#6f9478', [
        [50, 44, 84],
        [140, 32, 60],
        [330, 46, 90],
        [398, 36, 50],
      ]) + ground(a, 88, '#86a656');
    // The river, one stream above and two below.
    const water = (d: string) => a.p.shape(d, river, { line: 0.5 });
    back += water(
      `M196 86Q214 98 176 116Q92 146 ${L} 214V${B}H150Q140 200 176 168Q206 150 230 150Q252 176 262 206Q272 226 300 ${B}H352Q318 214 300 190Q282 164 280 142Q276 116 254 104Q232 94 226 86Z`,
    );
    let flow = '';
    for (let i = 0; i < 26; i++) {
      const t = a.r();
      const x = 160 - t * 130 + rnd(a, -14, 20 + t * 40);
      flow += `M${f(x)} ${f(124 + t * 100)}q-8 4 -14 10`;
    }
    for (let i = 0; i < 12; i++) {
      const t = a.r();
      flow += `M${f(254 + t * 34 + rnd(a, -7, 7))} ${f(120 + t * 80)}q4 7 7 12`;
    }
    back += a.p.line(flow, '#d5ecec', 0.9, 0.75);
    // Fields fed by the inner stream.
    const field = (x: number, y: number, w: number, h: number, c: string) =>
      poly(
        a,
        [
          [x, y],
          [x + w, y - 5],
          [x + w + 14, y + h - 5],
          [x + 11, y + h],
        ],
        c,
        { line: 0.4 },
      ) +
      strokes(
        a,
        [0.25, 0.5, 0.75].map(
          (t) => [x + 11 * t + 3, y + h * t, x + w + 14 * t - 3, y - 5 + h * t] as const,
        ),
        '#5f7f3a',
        0.5,
        0.6,
      );
    for (const [x, y, w, h, c] of [
      [338, 196, 34, 12, '#a9bf5a'],
      [352, 212, 40, 13, '#8fae52'],
      [378, 192, 34, 13, '#c2c264'],
      [394, 208, 30, 14, '#a9bf5a'],
      [366, 228, 40, 14, '#b9bf5c'],
    ] as const)
      back += field(x, y, w, h, c);
    back +=
      a.p.line(`M314 208Q340 214 356 ${B}M306 196Q344 192 ${R} 186`, river, 5) +
      a.p.line(`M314 208Q340 214 356 ${B}M306 196Q344 192 ${R} 186`, '#d5ecec', 0.8, 0.7);
    // The hill on the right, cut through.
    const cut =
      a.p.shape(
        `M296 192Q288 160 300 136Q318 108 352 104Q390 100 ${R} 112V182Q360 190 316 196Z`,
        '#6f9258',
        { line: 0.6 },
      ) +
      a.p.shape('M296 192Q288 160 300 136Q312 146 314 168Q314 184 316 196Z', '#b07c58', {
        line: 0.6,
      }) +
      strokes(
        a,
        [
          [298, 150, 311, 158],
          [295, 164, 313, 172],
          [297, 178, 314, 184],
        ],
        '#6a4330',
        0.7,
        0.8,
      );
    back +=
      cut +
      thicket(a, 330, R, 132, 12, '#5f8448') +
      thicket(a, 322, R, 158, 13, '#668b4c') +
      thicket(a, 326, R, 182, 12, '#5a7f46');
    back +=
      front(a, 352, 146, 40, 11, 3) +
      longRoof(a, 352, 136, 56, 16, TILE, { curl: 4 }) +
      front(a, 384, 122, 24, 9, 3) +
      longRoof(a, 384, 114, 36, 12, TILE, { curl: 3 });
    // The levee: a long stone-faced bank with its rounded nose, and the spillway of filled baskets.
    const bank =
      'M196 124Q178 132 180 142Q190 170 226 200Q246 214 256 210Q262 200 252 180Q236 150 222 134Q210 120 196 124Z';
    let m =
      `<g transform="translate(-3 7)">${a.p.shape(bank, '#2f6a74', { line: false, op: 0.5 })}</g><g transform="translate(-1 4)">${a.p.shape(bank, darken(stone, 0.3))}</g>` +
      a.p.shape(bank, stone, { line: 0.7 });
    m += a.p.shape(
      'M201 132Q190 136 193 144Q204 168 232 192Q246 202 249 200Q250 192 243 180Q230 156 217 140Q209 130 201 132Z',
      '#93ad5a',
      { line: 0.5 },
    );
    let cob = '';
    for (let i = 0; i < 40; i++) {
      const t = i / 39;
      cob += `M${f(183 + t * 62 - Math.sin(t * 3.14) * 8)} ${f(146 + t * 60)}h2.4M${f(206 + t * 48 + Math.sin(t * 3.14) * 3)} ${f(130 + t * 62)}h2.4`;
    }
    m += a.p.line(cob, '#8f836c', 1.2, 0.8);
    // Baskets of stones round the nose.
    for (let i = 0; i < 9; i++) {
      const an = Math.PI * (0.72 + (i / 8) * 1.06);
      const [x, y] = [198 + Math.cos(an) * 20, 137 + Math.sin(an) * 14];
      m += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="6" ry="3.4" transform="rotate(${f((an * 180) / Math.PI + 90)} ${f(x)} ${f(y)})" fill="${lighten(stone, 0.2)}" stroke="${INK}" stroke-width="0.5"/><path d="M${f(x - 3)} ${f(y - 1.6)}l5 3m0 -3l-5 3" stroke="#8a744c" stroke-width="0.6"/>`;
    }
    for (let i = 0; i < 9; i++)
      for (const k of [0, 1])
        m += `<ellipse cx="${f(262 + i * 4.4 - k * 3)}" cy="${f(212 - i * 1.8 + k * 6)}" rx="5.4" ry="3" transform="rotate(62 ${f(262 + i * 4.4 - k * 3)} ${f(212 - i * 1.8 + k * 6)})" fill="${k ? stone : lighten(stone, 0.18)}" stroke="${INK}" stroke-width="0.45"/>`;
    m += a.p.line('M262 224q6 6 4 13M274 222q6 6 5 14M286 218q7 6 7 14', '#f4fbf8', 1.4, 0.9);
    m += grove(a, [
      [214, 156, 20, 'round'],
      [228, 174, 22, 'round'],
      [206, 146, 16, 'round'],
      [240, 192, 20, 'round'],
    ]);
    // The rope bridge across the nose.
    let br = '';
    const sag = (x: number) =>
      128 - (x - 96) * 0.06 + Math.sin(((x - 96) / 100) * Math.PI) ** 2 * 5;
    for (let x = 98; x <= 300; x += 4) br += `M${x} ${f(sag(x))}v-5`;
    let rope = `M96 ${f(sag(96) - 5)}`;
    let deck = `M96 ${f(sag(96))}`;
    for (let x = 100; x <= 300; x += 5) {
      rope += `L${x} ${f(sag(x) - 5)}`;
      deck += `L${x} ${f(sag(x))}`;
    }
    const post = (x: number) =>
      a.p.line(
        `M${x - 4} ${f(sag(x) + 10)}V${f(sag(x) - 13)}M${x + 4} ${f(sag(x) + 10)}V${f(sag(x) - 13)}`,
        '#5a3a24',
        1.6,
      ) + eaves(a, x, sag(x) - 12, 18, 6, TILE, { curl: 1.6 });
    const fr =
      a.p.line(deck, '#4a2f1c', 2.6) +
      a.p.line(deck, '#a97e4c', 1.6) +
      a.p.line(br, '#5a3a24', 0.6) +
      a.p.line(rope, '#5a3a24', 0.9) +
      post(96) +
      post(198) +
      post(299) +
      folk(a, [
        [146, sag(146), 12, 0, { pose: 'carry' }],
        [158, sag(158), 12, 2],
        [240, sag(240), 12, 3, { pose: 'staff', flip: true }],
        [206, 172, 14, 1, { pose: 'tool' }],
        [222, 188, 14, 4, { pose: 'carry' }],
      ]) +
      a.p.shape('M66 206l44 -10l3 4l-44 11z', '#b08a52', { line: 0.6 }) +
      strokes(a, [[68, 208, 112, 198]], '#6a4a24', 0.7, 0.9) +
      folk(a, [[84, 204, 18, 5, { pose: 'staff', head: 'conical', trim: '#c9b070' }]]) +
      grove(a, [
        [22, 146, 34, 'pine'],
        [42, 138, 28, 'pine'],
        [70, 128, 24, 'pine'],
      ]) +
      thicket(a, L, 84, 142, 9, '#668b4c');
    return { back, main: m, front: fr, box: [176, 118, 304, 220] };
  },
};

/** Yingxian: the timber pagoda under a wide evening sky, swifts about its eaves. */
const fogongPagoda: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back = sky(a, ['#3d4a78', '#a5607a', '#ea8a56', '#f8c976'], 204);
    back +=
      sunDisc(a, 74, 178, 12, '#ffd27a') +
      clouds(a, 70, 5, '#f0a080', 0.5, 56) +
      ridge(a, 200, '#8a6470', 10, 6) +
      ground(a, 202, '#a08a52');
    // Low town roofs on the plain.
    for (let i = 0; i < 14; i++) {
      const x = 22 + i * 29 + rnd(a, -5, 5);
      back +=
        block(a, x, 206, 18, 6, 0, '#8a6448') +
        eaves(a, x, 201, 24, 5, '#5a4c50', { curl: 0.8, ridge: 0.7, ends: false });
    }
    const X = 212;
    const hz = 206;
    const [wood, deep, tile] = ['#8a5236', '#5a3324', '#66686e'];
    let m = shadow(a, X, 224, 130, 80, 0.3);
    m +=
      storey(a, X, 224, 66, 8, '#b3a48c', { hz, wt: 65 }) +
      courses(a, X - 27, X + 27, 224, 8, 2, '#b3a48c') +
      storey(a, X, 217, 58, 7, '#c6b79c', { hz, wt: 57 }) +
      steps(a, X, 226, 26, 15, 7, '#d6c8ae', 0.86);
    let y = 210;
    // Balcony rails, drawn over the foot of the storey behind them.
    const rails: string[] = [];
    const dougong = (w: number, yy: number, n: number) => {
      let d = '';
      for (let k = 0; k <= n; k++) {
        const u = (k / n) * 2 - 1;
        const cx = X + u * w;
        d += `M${f(cx - 2)} ${f(yy)}l-2 -3.4h8l-2 3.4z`;
      }
      return a.p.shape(d, lighten(deep, 0.12), { line: 0.3 });
    };
    for (let i = 0; i < 5; i++) {
      const w = 41 - i * 3.3;
      const h = i ? 13.6 : 19;
      m += storey(a, X, y, w, h, i ? wood : '#a9583c', { hz });
      // Lattice windows and doors, lit from within.
      let win = '';
      for (const u of [-0.24, 0, 0.24]) win += archPath(X + u * w, y, w * 0.18, h * 0.62, 'flat');
      for (const u of [-0.8, -0.6, 0.6, 0.8])
        win += archPath(X + u * w, y - Math.abs(u) * 1, w * 0.12, h * 0.56, 'flat');
      m += `<path d="${win}" fill="${i ? '#e8b064' : '#3a1f17'}" stroke="${deep}" stroke-width="0.7"/>`;
      m += strokes(
        a,
        [-1, -0.414, -0.12, 0.12, 0.414, 1].map((u) => [X + u * w, y, X + u * w, y - h] as const),
        deep,
        1.5,
        0.9,
      );
      y -= h;
      if (!i) {
        // The doubled eave of the lowest storey.
        m +=
          dougong(w + 5, y + 5.6, 11) +
          eaveRing(a, X, y + 5, w + 25, w + 4, 8, tile, { hz, curl: 3.4, under: deep });
        y -= 6;
        m += storey(a, X, y + 4, w + 2, 4, wood, { hz });
      }
      m +=
        dougong(w + 4, y + 2.4, 10) +
        eaveRing(a, X, y + 1, w + (i ? 20 : 22), w - 3, i < 4 ? 8.4 : 4, tile, {
          hz,
          curl: 3.4,
          under: deep,
        });
      if (i < 4) {
        // The hidden storey: brackets under a railed balcony.
        y -= 7;
        m += storey(a, X, y, w - 3, 3.6, deep, { hz, wt: w + 1 }) + dougong(w - 1, y - 0.4, 9);
        y -= 3.6;
        m += storey(a, X, y, w + 3.4, 1.6, lighten(wood, 0.2), { hz });
        let rail = '';
        for (let k = 0; k <= 16; k++)
          rail += `M${f(X + ((k / 16) * 2 - 1) * (w + 3))} ${f(y - 1 + (k % 16 ? 0 : 1))}v-4.6`;
        const up = y - 5.6;
        rail += `M${f(X - w - 3)} ${f(up + 1.4)}L${f(X - (w + 3) * 0.414)} ${f(up)}H${f(X + (w + 3) * 0.414)}L${f(X + w + 3)} ${f(up + 1.4)}`;
        y -= 1.4;
        rails.push(rail);
      }
    }
    m += eaveRing(a, X, y - 1, 46, 3, 25, tile, { hz, curl: 3.6, hip: lighten(tile, 0.3) });
    y -= 25;
    m += storey(a, X, y + 1, 4.4, 4, '#a87a5a', { hz }) + mast(a, X, y - 2, 25, '#5c5a58', 6);
    for (const d of rails) m += a.p.line(d, '#4a2418', 1.7) + a.p.line(d, '#c8623c', 0.9);
    const birds: [number, number, number][] = [];
    for (let i = 0; i < 26; i++) {
      const an = a.r() * 6.28;
      const r = rnd(a, 60, 150);
      birds.push([X + Math.cos(an) * r, 88 + Math.sin(an) * r * 0.42, rnd(a, 1.8, 3.4)]);
    }
    const fr =
      flock(a, birds, '#3a2430') +
      grove(a, [
        [40, 214, 40, 'round', '#7a6a38'],
        [372, 216, 46, 'round', '#86682f'],
        [394, 214, 34, 'round', '#7a6a38'],
      ]) +
      folk(a, [
        [196, 228, 19, 0, { cloth: '#a8622a', trim: '#7a3a22', head: 'hair', pose: 'bow' }],
        [228, 228, 19, 1, { cloth: '#a8622a', trim: '#7a3a22', head: 'hair', flip: true }],
        [120, 230, 22, 2, { head: 'fur', trim: '#6a4a30' }],
        [136, 232, 22, 3, { head: 'fur', trim: '#8a6a4a', pose: 'raise' }],
        [306, 230, 22, 5, { flip: true, pose: 'staff' }],
        [324, 232, 22, 4, { flip: true }],
      ]);
    return {
      back,
      main: m,
      front: fr,
      life: glow(a, X, 200, 60, '#ffbf6a', 0.35),
      box: [146, 20, 278, 226],
    };
  },
};

/** Gaocheng at noon: the tower throws the shadow of its bar along the long stone scale. */
const gaocheng: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const brick = '#b7aa94';
    let back =
      sky(a, ['#2f7cc0', '#8fc4e0', '#f0edd4'], 150) + glow(a, 210, 6, 150, '#fff4c4', 0.85);
    back +=
      peaks(a, 152, '#8ea2b0', [
        [60, 46, 90],
        [150, 30, 70],
        [330, 52, 100],
        [398, 34, 60],
      ]) +
      ridge(a, 152, '#83a06c', 10, 6) +
      ground(a, 154, '#a3b266');
    back += poly(
      a,
      [
        [118, 160],
        [302, 160],
        [R, B],
        [L, B],
      ],
      '#dccfb0',
      { line: 0.4 },
    );
    const pav: [number, number, number, number][] = [];
    for (let i = 1; i < 8; i++)
      pav.push([118 - (107 * i) / 8, 160 + (79 * i) / 8, 302 + (107 * i) / 8, 160 + (79 * i) / 8]);
    for (let i = -4; i <= 4; i++) pav.push([210 + i * 21, 160, 210 + i * 48, B]);
    back += strokes(a, pav, '#a8987a', 0.5, 0.5);
    for (const s of [-1, 1])
      back +=
        poly(
          a,
          [
            [210 + s * 150, 150],
            [210 + s * 199, 196],
            [210 + s * 199, 180],
            [210 + s * 150, 141],
          ],
          '#e8dfc8',
        ) + a.p.line(`M${210 + s * 149} 140L${210 + s * 200} 179`, TILE, 4);
    // Tower body with its upright groove.
    const [yf, yt] = [176, 82];
    let m = shadow(a, 210, 178, 210, 26, 0.24);
    // (the upper flights, up the flanks behind)
    for (const s of [-1, 1])
      m +=
        poly(
          a,
          [
            [210 + s * 86, 181],
            [210 + s * 113, 176],
            [210 + s * 113, 124],
            [210 + s * 75, 76],
            [210 + s * 60, 82],
          ],
          darken(brick, s > 0 ? 0.34 : 0.04),
        ) + a.p.line(`M${210 + s * 113} 125L${210 + s * 75} 77`, lighten(brick, 0.3), 2.4);
    m += poly(
      a,
      [
        [116, yf],
        [304, yf],
        [274, yt],
        [146, yt],
      ],
      brick,
    );
    const row: [number, number, number, number][] = [];
    for (let i = 1; i < 22; i++) {
      const t = i / 22;
      row.push([116 + 30 * t, yf + (yt - yf) * t, 304 - 30 * t, yf + (yt - yf) * t]);
    }
    m += strokes(a, row, '#6f6553', 0.5, 0.5);
    m +=
      poly(
        a,
        [
          [200, yf],
          [220, yf],
          [217.6, yt + 2],
          [202.4, yt + 2],
        ],
        '#4b4238',
      ) +
      poly(
        a,
        [
          [200, yf],
          [205, yf],
          [206, yt + 2],
          [202.4, yt + 2],
        ],
        '#8b7f6b',
        { line: 0.4 },
      );
    // Stairs climb outwards along the front and round the corners.
    for (const s of [-1, 1]) {
      const P = (x: number, y: number): Pt => [210 + s * x, y];
      m += poly(
        a,
        [P(18, 182), P(100, 182), P(100, 138), P(92, 138), P(22, 176)],
        darken(brick, 0.12),
      );
      m += poly(
        a,
        [P(18, 176), P(94, 136), P(101, 138), P(101, 130), P(94, 127), P(18, 168)],
        lighten(brick, 0.16),
      );
      const st: [number, number, number, number][] = [];
      for (let i = 0; i < 15; i++)
        st.push([210 + s * (22 + i * 5), 173 - i * 2.7, 210 + s * (22 + i * 5), 167 - i * 2.7]);
      m += strokes(a, st, '#6f6553', 0.8, 0.8);
      m += a.p.line(
        `M${210 + s * 18} 168L${210 + s * 94} 127L${210 + s * 101} 131`,
        lighten(brick, 0.34),
        1.8,
      );
    }
    m +=
      block(a, 210, yt + 3, 140, 7, 0, darken(brick, 0.1)) +
      courses(a, 140, 280, yt + 3, 7, 2, brick);
    // The rooms on top, joined by the bar.
    for (const s of [-1, 1]) {
      const x = 210 + s * 36;
      m +=
        block(a, x, yt - 4, 40, 23, 0, '#c98a62') +
        courses(a, x - 20, x + 20, yt - 4, 23, 7, '#c98a62') +
        `<path d="${archPath(x - s * 4, yt - 4, 12, 16)}" fill="#33201a"/>` +
        longRoof(a, x, yt - 26, 56, 19, TILE, { curl: 3.4 });
    }
    m +=
      a.p.line(`M190 ${yt - 13}H230`, '#4a3218', 3.4) +
      a.p.line(`M190 ${yt - 13.6}H230`, '#f0c050', 1.8);
    // The scale of thirty-six stones, with its two runnels.
    const q = (t: number) => t ** 1.7;
    m +=
      poly(
        a,
        [
          [202, 180],
          [218, 180],
          [242, 236],
          [178, 236],
        ],
        '#8f8672',
      ) +
      poly(
        a,
        [
          [202, 177],
          [218, 177],
          [242, 229],
          [178, 229],
        ],
        '#eee7d6',
      );
    const slabs: [number, number, number, number][] = [];
    for (let i = 1; i < 14; i++) {
      const t = q(i / 14);
      slabs.push([202 - 24 * t, 177 + 52 * t, 218 + 24 * t, 177 + 52 * t]);
    }
    m += strokes(a, slabs, '#857a64', 0.7, 0.8);
    for (const k of [0.3, 0.7])
      m += poly(
        a,
        [
          [202 + 16 * k - 0.7, 177],
          [202 + 16 * k + 0.7, 177],
          [178 + 64 * k + 2.4, 229],
          [178 + 64 * k - 2.4, 229],
        ],
        '#5aa3bd',
        { line: 0.3 },
      );
    m +=
      a.p.line('M191 203H229', '#1f1a18', 2.6, 0.75) +
      poly(
        a,
        [
          [202, 178],
          [218, 178],
          [229, 203],
          [191, 203],
        ],
        '#1f1a18',
        { line: false, op: 0.24 },
      );
    const fr =
      grove(a, [
        [34, 210, 88, 'cypress'],
        [66, 188, 60, 'cypress'],
        [388, 210, 90, 'cypress'],
        [354, 188, 58, 'cypress'],
      ]) +
      folk(a, [
        [168, 211, 24, 0, { pose: 'bow', cloth: '#a8352b' }],
        [254, 212, 25, 1, { pose: 'book', flip: true, cloth: '#2f4f9a' }],
        [272, 222, 26, 2, { flip: true, cloth: '#3f6b4a', pose: 'raise' }],
        [146, 224, 26, 3, { cloth: '#8a6a34', head: 'fur', trim: '#5a4030' }],
        [110, 212, 23, 5],
      ]);
    return { back, main: m, front: fr, box: [98, 38, 322, 182] };
  },
};

/** Haeinsa: the long slatted storehouses of the woodblocks, under snow on Mount Gaya. */
const haeinsa: MonumentArt = {
  setting: 'korea',
  draw: (a) => {
    const [old, snow] = ['#8a6a4a', '#f4f6f8'];
    let back = sky(a, ['#7d90a8', '#b9c6d2', '#e6e6e4'], 150);
    back +=
      peaks(
        a,
        132,
        '#8a9cae',
        [
          [96, 88, 96],
          [206, 104, 110],
          [320, 92, 100],
          [394, 60, 60],
        ],
        true,
      ) + mist(a, 112, 40, '#eef2f4', 0.8);
    for (let k = 0; k < 2; k++) {
      let firs = '';
      let caps = '';
      for (let i = 0; i < 34; i++) {
        const x = L - 6 + i * 12.4 + rnd(a, -4, 4);
        const [y, h] = [122 + k * 14, rnd(a, 26, 44)];
        firs += `M${f(x)} ${f(y - h)}l${f(h * 0.2)} ${f(h * 0.42)}h${f(-h * 0.08)}l${f(h * 0.16)} ${f(h * 0.6)}h${f(-h * 0.56)}l${f(h * 0.16)} ${f(-h * 0.6)}h${f(-h * 0.08)}z`;
        caps += `M${f(x)} ${f(y - h)}l${f(-h * 0.2)} ${f(h * 0.42)}l${f(h * 0.18)} ${f(-h * 0.08)}z`;
      }
      back += `<path d="${firs}" fill="${k ? '#3f5a56' : '#6c8488'}"/><path d="${caps}" fill="${snow}" opacity="0.9"/>`;
    }
    back += ground(a, 134, '#dfe4e8', 'none');
    // One storehouse: a row of posts with slatted windows, large and small by turns.
    const store = (y: number, w: number, h: number, n: number, low: boolean): string => {
      const X = 210;
      let o = block(a, X, y + 5, w + 14, 5, 0, '#b9b2a6') + block(a, X, y, w, h, 0, '#e6dcc4');
      const s = w / n;
      let hole = '';
      let bars = '';
      for (let i = 0; i < n; i++) {
        const x = X - w / 2 + s * (i + 0.5);
        if (i === (n - 1) / 2) continue;
        for (const [yy, hh, ww] of low
          ? ([
              [y - 3, h * 0.36, 0.74],
              [y - h * 0.62, h * 0.18, 0.5],
            ] as const)
          : ([
              [y - 3, h * 0.18, 0.5],
              [y - h * 0.5, h * 0.36, 0.74],
            ] as const)) {
          hole += archPath(x, yy, s * ww, hh, 'flat');
          for (let k = 1; k < 6; k++)
            bars += `M${f(x - (s * ww) / 2 + (s * ww * k) / 6)} ${f(yy)}v${f(-hh)}`;
        }
      }
      o +=
        `<path d="${hole}" fill="#2a1e18" stroke="${old}" stroke-width="1"/>` +
        a.p.line(bars, lighten(old, 0.2), 0.9);
      o +=
        strokes(
          a,
          [
            [X - w / 2, y - h * 0.5, X + w / 2, y - h * 0.5],
            [X - w / 2, y - h * 0.86, X + w / 2, y - h * 0.86],
          ],
          old,
          1.7,
          1,
        ) + columns(a, X - w / 2, X + w / 2, y, h, n + 1, 2.6, old, false);
      // The open doorway, its light falling in the shape of a bell.
      const d = `M${f(X - s * 0.46)} ${f(y)}Q${f(X - s * 0.3)} ${f(y - h * 0.3)} ${f(X - s * 0.38)} ${f(y - h * 0.52)}Q${f(X - s * 0.3)} ${f(y - h * 0.84)} ${f(X)} ${f(y - h * 0.84)}Q${f(X + s * 0.3)} ${f(y - h * 0.84)} ${f(X + s * 0.38)} ${f(y - h * 0.52)}Q${f(X + s * 0.3)} ${f(y - h * 0.3)} ${f(X + s * 0.46)} ${f(y)}Z`;
      return o + a.p.shape(d, '#1f1613');
    };
    const roof = (y: number, w: number, h: number): string => {
      let o = eaves(a, 210, y, w, h, '#5d666c', { curl: 5, ridge: 0.84, ends: false });
      // Snow lying on the slope, with the lowest tiles bare.
      o += a.p.shape(
        `M${f(210 - w * 0.47)} ${f(y - 6.6)}Q${f(210 - w * 0.34)} ${f(y - 3)} 210 ${f(y - 3.4)}Q${f(210 + w * 0.34)} ${f(y - 3)} ${f(210 + w * 0.47)} ${f(y - 6.6)}L${f(210 + w * 0.424)} ${f(y - h)}Q210 ${f(y - h - 4.5)} ${f(210 - w * 0.424)} ${f(y - h)}Z`,
        snow,
        { line: 0.35 },
      );
      return (
        o +
        strokes(
          a,
          Array.from({ length: 30 }, (_, i) => {
            const t = (i + 0.5) / 30 - 0.5;
            return [
              210 + t * w * 0.93,
              y - 4.6 - Math.abs(t) * 3,
              210 + t * w * 0.85,
              y - h + 2,
            ] as const;
          }),
          '#b7c3cf',
          0.6,
          0.7,
        )
      );
    };
    let m = store(118, 250, 24, 15, false) + roof(97, 288, 22);
    m += block(a, 210, 200, 372, 34, 0, '#a9a294');
    for (let r = 0; r < 3; r++) {
      let d = '';
      for (let x = 25; x < 395;) {
        const w = Math.min(rnd(a, 9, 20), 396 - x);
        d += `M${f(x)} ${f(200 - r * 11)}h${f(w - 1)}v-10h${f(1 - w)}z`;
        x += w;
      }
      m += a.p.shape(d, ['#968f82', '#aaa396', '#a09a8e'][r]!, { line: 0.35 });
    }
    m += a.p.shape('M20 170Q210 160 400 170V165Q210 157 20 165Z', snow, { line: 0.35 });
    m += store(163, 312, 34, 15, true) + roof(132, 354, 29);
    m +=
      steps(a, 210, 214, 58, 48, 10, '#cfc9bc', 0.72) +
      a.p.line('M180 214L188 166M240 214L232 166', snow, 3.4);
    const robe = { cloth: '#8f9296', trim: '#8a4a34', head: 'hair' } as const;
    let fr =
      a.p.shape(`M${L} ${B}V214Q110 204 180 214H240Q320 204 ${R} 214V${B}Z`, '#eef1f4', {
        line: 0.4,
      }) +
      strokes(
        a,
        [
          [40, 226, 96, 224],
          [290, 228, 350, 225],
          [120, 233, 160, 232],
        ],
        '#b9c6d2',
        1,
        0.8,
      );
    // A small stone pagoda and a lantern in the court below.
    for (let i = 0; i < 3; i++)
      fr +=
        block(a, 96, 222 - i * 15, 15 - i * 3, 11, 0, '#c9c3b6') +
        a.p.shape(
          `M${f(82 + i * 3)} ${f(210 - i * 15)}Q96 ${f(213 - i * 15)} ${f(110 - i * 3)} ${f(210 - i * 15)}L${f(105 - i * 2)} ${f(206 - i * 15)}H${f(87 + i * 2)}Z`,
          '#d8d3c8',
          { line: 0.45 },
        ) +
        a.p.shape(
          `M${f(84 + i * 3)} ${f(208.6 - i * 15)}Q96 ${f(203 - i * 15)} ${f(108 - i * 3)} ${f(208.6 - i * 15)}Q96 ${f(211 - i * 15)} ${f(84 + i * 3)} ${f(208.6 - i * 15)}Z`,
          snow,
          { line: false },
        );
    fr += a.p.line('M96 176v-9', '#8d8472', 1.5);
    fr +=
      block(a, 316, 224, 5, 16, 0, '#c9c3b6') +
      block(a, 316, 208, 11, 8, 0, '#d8d3c8') +
      `<rect x="313" y="202" width="6" height="5" fill="#ffcf7a"/>` +
      a.p.shape('M305 201Q316 188 327 201Q316 204 305 201Z', snow, { line: 0.4 });
    fr += folk(a, [
      [204, 202, 20, 0, { ...robe, pose: 'carry' }],
      [217, 210, 21, 1, { ...robe, pose: 'carry' }],
      [150, 229, 23, 2, { ...robe, pose: 'tool' }],
      [262, 231, 24, 3, { ...robe, pose: 'book', flip: true }],
      [280, 232, 24, 4, { cloth: '#2a5a6a', head: 'black_cap', flip: true }],
    ]);
    fr +=
      grove(a, [
        [30, 226, 84, 'pine', '#4c6a62'],
        [396, 230, 90, 'pine', '#4c6a62'],
      ]) + falling(a, 190, 'snow');
    return { back, main: m, front: fr, box: [34, 74, 386, 200], tear: [60, 74, 380, 164] };
  },
};

/** Kaifeng: the Iron Pagoda in the yellow haze of spring, kites up for the bright festival. */
const ironPagoda: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    let back =
      sky(a, ['#d9b25c', '#edd08a', '#f8ebc4'], 196) +
      sunDisc(a, 332, 62, 14, '#fff2c0') +
      clouds(a, 104, 4, '#fbeecb', 0.6, 40);
    back += ridge(a, 192, '#d8bd84', 5, 7);
    // The city wall and roofs of the capital.
    for (let i = 0; i < 12; i++)
      back += eaves(a, 26 + i * 34 + rnd(a, -6, 6), 190 - (i % 3) * 3, 40, 9, '#93866c', {
        curl: 2,
        ridge: 0.7,
        ends: false,
      });
    back += block(a, 210, 202, 420, 13, 0, '#b99a68') + ground(a, 201, '#bfa65e');
    back +=
      block(a, 210, 208, 420, 11, 0, '#a8452f') +
      eaves(a, 210, 198, 420, 4, TILE, { curl: 0, ridge: 1, ends: false });
    const X = 146;
    const hz = 204;
    const [iron, iron2, green] = ['#6e4632', '#7e523a', '#5d6248'];
    let m =
      shadow(a, X, 219, 60, 60, 0.24) +
      storey(a, X, 220, 34, 7, '#cdbf9f', { hz, wt: 33 }) +
      steps(a, X, 221, 18, 8, 4, '#dccfb0', 0.86);
    let y = 213;
    for (let i = 0; i < 13; i++) {
      const w = 20 - i * 0.78;
      const h = (i ? 10.6 : 15) - i * 0.2;
      const c = i % 2 ? iron2 : iron;
      m += storey(a, X, y, w, h, c, { hz, wt: w * 0.985, line: 0.35 });
      // Glazed tiles: small bright marks of green, blue and amber.
      let g1 = '';
      let g2 = '';
      for (let k = 0; k < 9; k++) {
        const u = (k / 8) * 1.86 - 0.93;
        for (const v of [0.24, 0.54, 0.84])
          if (k % 2) g1 += `M${f(X + u * w)} ${f(y - h * v)}h1.3`;
          else g2 += `M${f(X + u * w)} ${f(y - h * v + 1)}h1.1`;
      }
      m += a.p.line(g1, '#8fa86a', 1, 0.8) + a.p.line(g2, '#d9a35a', 0.9, 0.75);
      m += strokes(
        a,
        [-1, -0.414, 0.414, 1].map((u) => [X + u * w, y, X + u * w, y - h] as const),
        '#3c2a20',
        1.1,
        0.8,
      );
      m += `<path d="${i % 2 ? archPath(X - w * 0.7, y - 1, w * 0.16, h * 0.56, 'point') + archPath(X + w * 0.7, y - 1, w * 0.16, h * 0.56, 'point') : archPath(X, y, w * 0.3, h * 0.62, 'point')}" fill="#1d120d"/>`;
      y -= h;
      m += eaveRing(a, X, y + 1, w + 5.6, w * 0.96, 3.8, green, {
        hz,
        curl: 1.7,
        under: '#3c2a20',
        tiles: 2.6,
      });
      y -= 2.4;
    }
    m += eaveRing(a, X, y + 0.6, 14.4, 1.6, 11, green, {
      hz,
      curl: 1.6,
      tiles: 2.6,
      hip: '#8c9468',
    });
    m +=
      a.p.shape(`M${X - 3.4} ${f(y - 9)}q-3 -6 3.4 -10q6.4 4 3.4 10z`, '#b98a42') +
      a.p.line(`M${X} ${f(y - 19)}v-5`, '#8a6430', 1.4);
    // Gleams down the lit side.
    m += `<path d="M${X - 9} 208L${X - 6.6} ${f(y + 6)}h2.4L${X - 5.6} 208z" fill="#fff0c4" opacity="0.2"/>`;
    // Temple hall, blossoms, kites and people out for the day.
    let fr =
      front(a, 292, 212, 108, 20, 7) +
      longRoof(a, 292, 194, 138, 27, '#6d7466', { curl: 6 }) +
      steps(a, 292, 220, 34, 8, 3, '#dccfb0', 0.9);
    for (const [x, yy, s, c] of [
      [250, 48, 9, '#a8352b'],
      [214, 86, 7, '#2f4f9a'],
      [372, 104, 8, '#3f6b4a'],
      [66, 58, 8, '#8a3a5a'],
    ] as const)
      fr +=
        a.p.shape(
          `M${x} ${yy - s}L${x + s * 1.5} ${yy - s * 0.3}L${x} ${yy + s}L${x - s * 1.5} ${yy - s * 0.3}Z`,
          c,
          { line: 0.5 },
        ) +
        a.p.line(`M${x} ${yy + s}q3 6 -2 11q-4 5 1 11`, c, 0.9) +
        a.p.line(`M${x} ${yy + s * 0.4}Q${x + 14} ${yy + 80} ${x + 26} 214`, '#6a5636', 0.35, 0.8);
    const bloom = (x: number, yy: number, h: number) => {
      let o = a.p.line(
        `M${x} ${yy}q-3 ${-h * 0.4} 2 ${-h * 0.7}M${x} ${f(yy - h * 0.4)}l${f(h * 0.24)} ${f(-h * 0.26)}M${x - 1} ${f(yy - h * 0.46)}l${f(-h * 0.22)} ${f(-h * 0.2)}`,
        '#5a4030',
        h * 0.05,
      );
      for (let i = 0; i < 16; i++)
        o += `<circle cx="${f(x + rnd(a, -0.36, 0.36) * h)}" cy="${f(yy - h * rnd(a, 0.56, 1))}" r="${f(h * rnd(a, 0.08, 0.13))}" fill="${['#f3c9cc', '#eab0b8', '#fbe4e0'][i % 3]}" stroke="#c98a94" stroke-width="0.3"/>`;
      return o;
    };
    fr += bloom(66, 220, 46) + bloom(40, 228, 56) + bloom(386, 226, 54) + bloom(218, 214, 34);
    fr += folk(a, [
      [122, 228, 20, 0, { pose: 'bow' }],
      [176, 226, 20, 1, { flip: true }],
      [238, 230, 23, 2, { pose: 'raise', flip: true }],
      [252, 228, 15, 3, { pose: 'raise', head: 'topknot', flip: true }],
      [326, 231, 23, 4, { pose: 'raise' }],
      [346, 232, 23, 5, { pose: 'carry' }],
      [92, 233, 23, 2],
    ]);
    return { back, main: m, front: fr, box: [110, 24, 182, 220] };
  },
};

/** Itsukushima at dusk and high tide: the great gate in the sea, the shrine's galleries behind. */
const itsukushima: MonumentArt = {
  setting: 'japan',
  draw: (a) => {
    const [red, bark] = ['#cf4a2c', '#6a4c3a'];
    const hz = 160;
    let back =
      sky(a, ['#4a5f98', '#b98aa8', '#f2ad8c', '#fbd9a4'], 150) +
      clouds(a, 52, 5, '#f6c4b4', 0.6, 44);
    back += a.p.shape(
      `M${L} 128Q60 96 104 84Q140 52 182 40Q212 34 236 56Q276 82 312 82Q360 96 ${R} 112V164H${L}Z`,
      '#4f6f62',
      { line: false },
    );
    back += `<path d="M182 40Q212 34 236 56Q276 82 312 82Q360 96 ${R} 112V164H232Q216 90 182 40Z" fill="#2f4a48" opacity="0.4"/>`;
    for (let i = 0; i < 4; i++)
      back += thicket(a, L, R, 132 + i * 9, 11, ['#4a6a56', '#3f6050', '#557557', '#486850'][i]!);
    back += `<rect x="${L}" y="156" width="${R - L}" height="5" fill="#d9c496"/>`;
    const sea = waters(a, hz, B, '#8a7a98', 96);
    // Halls and galleries over the tide.
    const deck = (x: number, y: number, w: number) =>
      block(a, x, y, w, 3, 0, '#c9976a') +
      columns(
        a,
        x - w / 2 + 2,
        x + w / 2 - 2,
        y + 11,
        11,
        Math.max(3, Math.round(w / 9)),
        1.7,
        red,
        false,
      ) +
      strokes(a, [[x - w / 2, y - 6, x + w / 2, y - 6]], red, 0.9, 1);
    const walk = (x: number, y: number, w: number) =>
      deck(x, y, w) +
      `<rect x="${f(x - w / 2)}" y="${y - 15}" width="${w}" height="12" fill="#5a3440" opacity="0.75"/>` +
      columns(a, x - w / 2 + 1, x + w / 2 - 1, y - 2, 13, Math.round(w / 9) + 1, 1.8, red, false) +
      strokes(a, [[x - w / 2, y - 7, x + w / 2, y - 7]], red, 0.8, 1) +
      eaves(a, x, y - 14, w + 10, 9, bark, {
        curl: 1.2,
        ridge: 0.95,
        ends: false,
        trim: '#a88a6c',
      });
    let m = '';
    const hall = (x: number, y: number, w: number, h: number, rh: number, n: number) =>
      deck(x, y, w + 12) +
      front(a, x, y - 2, w, h, n, { post: red, panel: '#4f6f5a', wall: '#f0e6d2', beam: red }) +
      longRoof(a, x, y - h - 1, w + 30, rh, bark, { curl: 5, trim: '#a88a6c', ends: 'none' });
    m +=
      hall(238, 150, 104, 16, 33, 9) +
      walk(338, 152, 88) +
      walk(142, 152, 88) +
      hall(238, 160, 74, 15, 22, 7) +
      hall(356, 160, 40, 14, 19, 3) +
      walk(120, 161, 52) +
      hall(72, 156, 36, 13, 17, 3);
    m +=
      block(a, 238, 169, 92, 3, 0, '#d9aa78') +
      block(a, 238, 166, 30, 4, 0, red) +
      block(a, 238, 176, 22, 3, 0, '#d9aa78') +
      columns(a, 194, 282, 180, 9, 10, 1.6, red, false);
    const shrine = m;
    // The gate, close to the viewer.
    const [X, Y] = [130, 214];
    let g = '';
    for (const s of [-1, 1]) {
      const px = X + s * 37;
      // Lesser legs before and behind, tied to the trunk.
      g +=
        a.p.shape(`M${px + s * 15 - 2.6} ${Y - 4}V126h5.2V${Y - 4}Z`, darken(red, 0.24)) +
        block(a, px + s * 15, 127, 8, 3, 0, bark);
      g += a.p.shape(
        `M${px - 5.8} ${Y}Q${px - 4 - s} 150 ${px - 4 - s * 2.4} 92h8Q${px + 4 - s} 150 ${px + 5.8} ${Y}Z`,
        red,
        { line: 0.7 },
      );
      g +=
        a.p.shape(`M${px - s * 12 - 3} ${Y + 5}V132h6V${Y + 5}Z`, red) +
        block(a, px - s * 12, 133, 9, 3.4, 0, bark);
      g +=
        a.p.line(
          `M${px - s * 15} 152L${px + s * 17} 148M${px - s * 15} 186L${px + s * 17} 181`,
          darken(red, 0.4),
          4.4,
        ) +
        a.p.line(
          `M${px - s * 15} 152L${px + s * 17} 148M${px - s * 15} 186L${px + s * 17} 181`,
          lighten(red, 0.08),
          3.2,
        );
      g += a.p.line(`M${px - 5} ${Y - 9}h10M${px - s * 12 - 3} ${Y - 4}h6`, '#4a4038', 3, 0.8);
    }
    g +=
      block(a, X, 117, 104, 6, 0, red) +
      block(a, X, 110, 13, 15, 0, '#3b5f4c') +
      a.p.line(`M${X - 3} 98v9M${X + 3} 98v9`, '#e8c25a', 1.2);
    g +=
      a.p.shape(`M${X - 62} 86Q${X} 100 ${X + 62} 86L${X + 60} 93Q${X} 105 ${X - 60} 93Z`, red, {
        line: 0.6,
      }) +
      a.p.shape(`M${X - 70} 77Q${X} 95 ${X + 70} 77L${X + 64} 87Q${X} 101 ${X - 64} 87Z`, bark, {
        line: 0.7,
      }) +
      a.p.line(`M${X - 69} 78Q${X} 95 ${X + 69} 78`, '#c9a878', 1.2);
    const main =
      sea +
      `<g opacity="0.8">${reflectDown(shrine, 171, 0.3)}</g>` +
      shrine +
      reflectDown(g, Y + 3, 0.34) +
      `<g>${g}</g>` +
      a.p.line(
        `M${X - 62} ${Y + 5}h34M${X + 22} ${Y + 4}h36M${X - 30} ${Y + 11}h18M${X + 4} ${Y + 14}h30`,
        '#ffe6cc',
        1,
        0.7,
      );
    // Lanterns lit along the galleries; a boat with musicians; a deer on the shore.
    let lamps = '';
    for (let x = 104; x < 392; x += 24)
      lamps +=
        glow(a, x, 143, 8, '#ffd27a', 0.9) + `<circle cx="${x}" cy="143" r="1.5" fill="#fff0c0"/>`;
    const fr =
      a.p.shape('M268 216q46 9 96 0l12 -7q-3 10 -12 14q-44 9 -88 0q-8 -3 -8 -7z', '#5a3a2a', {
        line: 0.6,
      }) +
      columns(a, 296, 340, 218, 22, 3, 1.6, red, false) +
      longRoof(a, 318, 198, 62, 12, bark, { curl: 3, ends: 'none' }) +
      folk(a, [
        [282, 218, 21, 0, { pose: 'staff' }],
        [308, 218, 19, 1, { pose: 'sit' }],
        [328, 218, 19, 2, { pose: 'sit', flip: true }],
        [356, 217, 21, 3, { pose: 'staff', flip: true }],
        [226, 165, 11, 1, { pose: 'raise', cloth: '#e8dcc0' }],
        [248, 165, 11, 4, { flip: true, cloth: '#c9a03a' }],
      ]) +
      grove(a, [
        [26, 162, 46, 'pine', '#2f4f44'],
        [400, 160, 50, 'pine', '#2f4f44'],
      ]);
    return {
      back: back + sea,
      main,
      front: fr,
      life: lamps,
      box: [58, 76, 396, 218],
      tear: [70, 76, 200, 200],
    };
  },
};
/** The same drawing upside down below y, squeezed, as in moving water. */
export function reflectDown(body: string, y: number, op: number): string {
  return `<g transform="translate(0 ${f(y * 1.5)}) scale(1 -0.5)" opacity="${op}">${body.replace(/ id="[^"]*"/g, '')}</g>`;
}

/** Izumo: the hall raised above the clouds on its bundled pillars, at the head of its long stair. */
const izumo: MonumentArt = {
  setting: 'japan',
  draw: (a) => {
    const [cedar, dark, thatch] = ['#b98656', '#7a5236', '#8a7050'];
    let back = sky(a, ['#6f9fc4', '#bcd6da', '#f6ecd0'], 180) + sunDisc(a, 118, 58, 12, '#fff0b8');
    for (let i = 0; i < 6; i++)
      back += `<path d="M118 58L${f(-20 + i * 74)} ${B}h${f(20 + i * 3)}Z" fill="#fff6d8" opacity="0.14"/>`;
    back +=
      peaks(a, 188, '#7fa08e', [
        [60, 60, 90],
        [210, 92, 130],
        [360, 84, 110],
      ]) + mist(a, 158, 50, '#f6f6ec', 0.85);
    for (let i = 0; i < 3; i++)
      back += thicket(a, 150, R, 182 + i * 8, 13, ['#5f8468', '#4f7558', '#5a8060'][i]!);
    back +=
      ground(a, 192, '#8fa765') +
      poly(
        a,
        [
          [250, 202],
          [392, 202],
          [404, 220],
          [240, 220],
        ],
        '#ddd3bb',
        { line: 0.4 },
      ) +
      poly(
        a,
        [
          [30, 226],
          [256, 208],
          [262, 216],
          [46, B],
        ],
        '#ddd3bb',
        { line: 0.4 },
      );
    // The far stair posts, then the pillars: three trunks bound as one.
    const [ax, ay, bx, by] = [270, 106, 56, 222];
    const at = (t: number): Pt => [ax + (bx - ax) * t, ay + (by - ay) * t];
    let m = '';
    const trunk = (x: number, y0: number, y1: number, w: number, c: string): string => {
      let o = '';
      for (const k of [-1, 1, 0])
        o += a.p.shape(
          `M${f(x + k * w * 0.62 - w * 0.5)} ${f(y1)}V${f(y0)}h${f(w)}V${f(y1)}Z`,
          k ? darken(c, 0.14) : lighten(c, 0.06),
          { line: 0.4 },
        );
      for (let y = y0 + 16; y < y1 - 4; y += 27)
        o += `<rect x="${f(x - w * 1.3)}" y="${f(y)}" width="${f(w * 2.6)}" height="3" fill="#3f3a38" stroke="${INK}" stroke-width="0.3"/>`;
      return o;
    };
    for (const x of [300, 334, 368]) m += trunk(x + 8, 100, 200, 5, darken(cedar, 0.34));
    m += strokes(
      a,
      [
        [282, 138, 380, 138],
        [282, 176, 380, 176],
      ],
      dark,
      3,
      1,
    );
    for (const x of [292, 328, 364]) m += trunk(x, 102, 212, 7, cedar);
    m += strokes(
      a,
      [
        [278, 130, 378, 130],
        [278, 168, 378, 168],
      ],
      dark,
      3.4,
      1,
    );
    // The deck, railing and hall, its gable to the front.
    m +=
      block(a, 328, 106, 122, 6, 14, '#c99a6a') +
      front(a, 328, 100, 74, 34, 2, {
        post: dark,
        wall: cedar,
        panel: darken(cedar, 0.14),
        beam: dark,
        pw: 5,
        door: false,
      }) +
      `<path d="${archPath(347, 100, 20, 25, 'flat')}" fill="#24150f"/>`;
    m += poly(
      a,
      [
        [365, 100],
        [379, 95],
        [379, 62],
        [365, 66],
      ],
      darken(cedar, 0.36),
    );
    m +=
      poly(
        a,
        [
          [284, 70],
          [372, 70],
          [328, 34],
        ],
        '#d9c39c',
      ) +
      strokes(
        a,
        [
          [328, 36, 328, 70],
          [300, 60, 356, 60],
        ],
        dark,
        2.6,
        1,
      );
    m +=
      poly(
        a,
        [
          [328, 24],
          [344, 20],
          [400, 68],
          [384, 76],
        ],
        darken(thatch, 0.2),
      ) +
      strokes(
        a,
        Array.from(
          { length: 9 },
          (_, i) => [330 + i * 6.4, 27 + i * 5.6, 346 + i * 6.4, 23 + i * 5.2] as const,
        ),
        darken(thatch, 0.5),
        0.5,
        0.7,
      );
    m +=
      a.p.shape(
        'M270 78Q302 58 328 24Q354 58 386 78L380 70Q352 56 328 36Q304 56 276 70Z',
        darken(thatch, 0.34),
      ) +
      a.p.shape('M266 78Q300 54 328 20Q356 54 390 78L376 80Q352 60 328 32Q304 60 280 80Z', thatch, {
        line: 0.7,
      });
    m +=
      a.p.line('M330 24L316 8M326 24L341 8', dark, 4.6) +
      a.p.line('M330 24L316 8M326 24L341 8', '#c9a070', 3) +
      a.p.line('M346 19L334 5M341 19L355 4', darken(dark, 0.2), 3);
    for (const [x, y] of [
      [332, 21],
      [338, 19],
    ] as const)
      m += `<ellipse cx="${x}" cy="${y}" rx="4.6" ry="2.6" fill="${cedar}" stroke="${INK}" stroke-width="0.5"/>`;
    // The stair on its posts.
    for (let i = 1; i < 7; i++) {
      const [x, y] = at(i / 7);
      m +=
        trunk(x + 6, y + 6, 208 + (i / 7) * 14, 3.6, darken(cedar, 0.22)) +
        trunk(x - 7, y + 12, 212 + (i / 7) * 14, 4, cedar);
    }
    const n = 44;
    m += poly(
      a,
      [
        [ax + 8, ay - 5],
        [ax - 10, ay + 4],
        [bx - 12, by + 6],
        [bx + 8, by - 4],
      ],
      darken(cedar, 0.36),
    );
    let tread = '';
    for (let i = 0; i < n; i++) {
      const [x, y] = at(i / n);
      tread += `M${f(x + 9)} ${f(y - 5)}l-20 9l-3.6 1.8l20 -9z`;
    }
    m += a.p.shape(tread, '#d9ae7c', { line: 0.4 });
    for (const [dx, dy, w] of [
      [10, -5, 1.6],
      [-12, 4, 2.2],
    ] as const) {
      let posts = '';
      for (let i = 0; i <= 14; i++) {
        const [x, y] = at(i / 14);
        posts += `M${f(x + dx)} ${f(y + dy)}v-11`;
      }
      m +=
        a.p.line(posts, dark, w) +
        a.p.line(
          `M${ax + dx} ${ay + dy - 11}L${bx + dx} ${by + dy - 11}M${ax + dx} ${ay + dy - 6}L${bx + dx} ${by + dy - 6}`,
          dark,
          w + 0.6,
        ) +
        a.p.line(`M${ax + dx} ${ay + dy - 11.4}L${bx + dx} ${by + dy - 11.4}`, '#c98a5a', 0.9);
    }
    let rail = '';
    for (let i = 0; i <= 12; i++) rail += `M${f(268 + i * 10)} 101v-10`;
    m += a.p.line(`${rail}M266 91H390M266 96H390`, dark, 1.6);
    // Clouds drift among the pillars.
    const cloud = (x: number, y: number, s: number) =>
      `<path d="M${f(x - 44 * s)} ${y}q8 -10 22 -7q10 -12 26 -6q16 -8 28 4q14 -1 16 9q-46 7 -92 0z" transform="translate(0 0)" fill="#fbfaf2" opacity="0.9"/>`;
    let fr =
      cloud(392, 152, 1) +
      cloud(196, 122, 0.9) +
      cloud(330, 190, 1.1) +
      mist(a, 176, 26, '#fbfaf2', 0.4);
    fr += grove(a, [
      [404, 214, 60, 'pine'],
      [226, 206, 34, 'pine'],
      [24, 206, 62, 'pine'],
      [148, 212, 28, 'pine'],
    ]);
    fr +=
      a.p.line('M28 236V190M64 230V184', '#6a4a30', 4) +
      a.p.line('M20 192Q46 188 72 183M26 200L66 194', '#6a4a30', 3.6) +
      a.p.line('M20 191Q46 187 72 182', '#b98a5a', 1.4);
    fr += folk(a, [
      [172, 168, 12, 0, { cloth: '#f4f0e4', trim: '#f4f0e4', pose: 'offer' }],
      [152, 179, 13, 1, { cloth: '#f4f0e4', trim: '#f4f0e4' }],
      [110, 202, 16, 2, { cloth: '#6a2f5e', pose: 'staff' }],
      [240, 230, 23, 3, { cloth: '#f4f0e4', trim: '#cf4a2c', head: 'hair' }],
      [262, 232, 23, 4, { pose: 'bow' }],
      [322, 230, 22, 5, { flip: true }],
    ]);
    m = `<g transform="translate(24 22) scale(0.9)">${m}</g>`;
    return { back, main: m, front: fr, box: [66, 28, 382, 222], tear: [260, 28, 382, 140] };
  },
};

/** Kamakura: the great bronze figure looking out from its tall hall on a still summer day. */
const kamakura: MonumentArt = {
  setting: 'japan',
  draw: (a) => {
    const [red, bronze] = ['#a8402c', '#6f9080'];
    let back = sky(a, ['#4f9ad0', '#a9d4e4', '#e9f0dc'], 150);
    back += `<path d="M290 96q-8 -20 14 -24q4 -22 28 -20q16 -18 36 0q22 -2 22 18q18 4 19 22V108H286z" fill="#ffffff" opacity="0.88"/>`;
    back +=
      `<rect x="${L}" y="136" width="${R - L}" height="24" fill="#4f93b8"/>` +
      strokes(
        a,
        [
          [16, 142, 50, 142],
          [30, 148, 66, 148],
          [376, 143, 404, 143],
          [366, 149, 392, 149],
        ],
        '#cfe6ec',
        0.9,
        0.9,
      );
    back +=
      ridge(a, 146, '#5f8a66', 34, 3) +
      thicket(a, L, 110, 168, 16, '#4f7d48') +
      thicket(a, 312, R, 168, 17, '#4a7844') +
      ground(a, 170, '#93a968') +
      poly(
        a,
        [
          [120, 186],
          [300, 186],
          [364, B],
          [56, B],
        ],
        '#ddd2b8',
        { line: 0.4 },
      );
    const jt: [number, number, number, number][] = [];
    for (let i = 1; i < 6; i++)
      jt.push([120 - (64 * i) / 6, 186 + (53 * i) / 6, 300 + (64 * i) / 6, 186 + (53 * i) / 6]);
    for (let i = -3; i <= 3; i++) jt.push([210 + i * 26, 186, 210 + i * 46, B]);
    back += strokes(a, jt, '#a8987a', 0.5, 0.6);
    let m = block(a, 210, 196, 236, 10, 0, '#cfc6b2') + block(a, 210, 186, 222, 4, 0, '#ddd5c2');
    // Within the hall: dim boards, tall posts, and light on the figure.
    m += `<rect x="106" y="74" width="208" height="110" fill="#3f2c26"/>`;
    const boards: [number, number, number, number][] = [];
    for (let i = 1; i < 14; i++) boards.push([106 + i * 14.8, 74, 106 + i * 14.8, 176]);
    m +=
      strokes(a, boards, '#251813', 0.8, 0.8) +
      poly(
        a,
        [
          [106, 184],
          [314, 184],
          [290, 172],
          [130, 172],
        ],
        '#7a5a44',
        { line: 0.4 },
      ) +
      columns(a, 132, 288, 173, 98, 5, 5, darken(red, 0.4), false);
    m += glow(a, 210, 118, 84, '#ffe2a0', 0.4);
    m += a.p.shape('M146 186q-6 -9 6 -11h116q12 2 6 11z', '#bdb4a2', { line: 0.6 });
    let petals = '';
    for (let i = 0; i < 12; i++) petals += `M${151 + i * 10} 184q-3 -6 5 -8q7 2 5 8z`;
    m += a.p.shape(petals, '#cfc6b4', { line: 0.4 });
    m += statue(a, 210, 177, 91, bronze, { hair: '#4f6e62' });
    // Traces of gilding.
    m += a.p.line('M180 124q3 -8 9 -12M233 112q7 4 8 12M188 172q22 -6 42 -2', '#e8c766', 1.4, 0.6);
    // Front posts, lattices thrown open, the great roof.
    m +=
      columns(a, 104, 316, 186, 114, 2, 9, red, false) +
      columns(a, 144, 276, 186, 114, 2, 8, red, false);
    for (const x of [124, 296]) {
      m += `<rect x="${x - 15.4}" y="126" width="30.8" height="58" fill="#8a5a38" stroke="${INK}" stroke-width="0.5"/>`;
      let lat = '';
      for (let i = 1; i < 6; i++) lat += `M${f(x - 15.4 + i * 5.1)} 126v58`;
      for (let i = 1; i < 11; i++) lat += `M${x - 15.4} ${f(126 + i * 5.3)}h30.8`;
      m +=
        a.p.line(lat, '#4a2c1c', 0.7) +
        block(a, x, 125, 32, 4, 0, red) +
        `<rect x="${x - 15.4}" y="80" width="30.8" height="41" fill="#ece2cc" stroke="${INK}" stroke-width="0.4"/>`;
    }
    m += block(a, 210, 82, 226, 8, 0, red) + block(a, 210, 74, 226, 5, 0, '#e8dcc0');
    let br = '';
    for (let i = 0; i <= 22; i++) br += `M${f(100 + i * 10)} 75l-2 -6h7l-2 6z`;
    m +=
      a.p.shape(br, lighten(red, 0.06), { line: 0.3 }) +
      longRoof(a, 210, 71, 288, 50, '#6a7680', { curl: 9, ridge: 0.62 }) +
      `<rect x="196" y="75" width="28" height="9" fill="#2f4a42" stroke="#e8c25a" stroke-width="1"/>`;
    let fr =
      drum0(a, 210, 213) +
      `<path d="M208 203q-6 -10 2 -18q6 -8 0 -16" stroke="#f3efe6" stroke-width="2.4" fill="none" opacity="0.6" stroke-linecap="round"/>`;
    // Hydrangeas in flower, pines at the sides.
    for (const [x, y, r] of [
      [36, 226, 13],
      [58, 232, 14],
      [18, 234, 12],
      [78, 236, 10],
      [384, 228, 14],
      [362, 234, 12],
      [402, 236, 12],
    ] as const) {
      fr += thicket(a, x - r, x + r, y + 5, r, '#4f7d48');
      for (let i = 0; i < 7; i++)
        fr += `<circle cx="${f(x + rnd(a, -r, r))}" cy="${f(y - rnd(a, -1, r * 0.8))}" r="${f(rnd(a, 2.6, 4.2))}" fill="${['#8fa8dc', '#b79ad4', '#a9c4ea'][i % 3]}" stroke="#5a6aa0" stroke-width="0.35"/>`;
    }
    fr += grove(a, [
      [50, 200, 88, 'pine'],
      [372, 200, 94, 'pine'],
    ]);
    fr += folk(a, [
      [178, 222, 23, 0, { pose: 'bow', cloth: '#4a4a52', trim: '#8a7a4a', head: 'hair' }],
      [160, 226, 23, 1, { cloth: '#c98a3a', trim: '#4a4a52', head: 'hair' }],
      [246, 224, 23, 2, { flip: true, pose: 'bow' }],
      [266, 230, 24, 3, { flip: true, head: 'conical', trim: '#c9b070', pose: 'staff' }],
      [120, 232, 24, 4, { head: 'hair' }],
      [302, 233, 24, 5, { flip: true }],
    ]);
    return { back, main: m, front: fr, box: [84, 21, 336, 196], tear: [140, 21, 336, 120] };
  },
};
/** A bronze burner for incense. */
const drum0 = (a: Art, x: number, y: number): string =>
  a.p.shape(`M${x - 9} ${y - 9}q9 -3 18 0l-2 7q-7 3 -14 0z`, '#6f7a66', { line: 0.5 }) +
  a.p.line(`M${x - 5} ${y - 2}l-2 5M${x + 5} ${y - 2}l2 5`, '#4a5246', 1.8);

/** Leshan: the giant in the red cliff above the meeting rivers, between tiers of roofed galleries. */
const leshan: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const rock = '#b5664a';
    const st = '#c98d6c';
    let back =
      sky(a, ['#79a9c8', '#d6dfcd', '#f7e2b0'], 120) +
      peaks(a, 90, '#9db4ac', [
        [40, 40, 80],
        [380, 46, 90],
      ]);
    back += a.p.shape(
      `M${L} 58Q50 46 96 52Q140 40 176 46H246Q290 38 330 48Q376 44 ${R} 56V212H${L}Z`,
      rock,
      { line: 0.6 },
    );
    const cr: [number, number, number, number][] = [];
    for (let i = 0; i < 70; i++) {
      const x = i % 2 ? rnd(a, L, 128) : rnd(a, 292, R);
      const y = rnd(a, 66, 180);
      cr.push([x, y, x + rnd(a, -5, 5), y + rnd(a, 8, 30)]);
    }
    back +=
      strokes(a, cr, '#6e3626', 0.9, 0.5) +
      strokes(
        a,
        cr.map(([x, y, u, v]) => [x + 1.6, y, u + 1.6, v] as const),
        '#dc9874',
        0.7,
        0.45,
      );
    for (const [x0, x1, y] of [
      [L, 126, 60],
      [294, R, 58],
      [L, 70, 104],
      [350, R, 112],
      [30, 96, 154],
      [326, 384, 162],
    ] as const)
      back += thicket(a, x0, x1, y, 13, '#4f7d44');
    back +=
      thicket(a, 120, 300, 48, 12, '#557f48') +
      front(a, 60, 53, 46, 11, 3) +
      longRoof(a, 60, 43, 62, 14, TILE, { curl: 3 });
    // The niche and the figure, seated upright, hands on its knees.
    let m = poly(
      a,
      [
        [136, 212],
        [284, 212],
        [272, 34],
        [148, 34],
      ],
      darken(rock, 0.42),
    );
    const X = (v: number) => f(210 + v);
    const s = (d: string, c = st) => a.p.shape(d, c, { line: 0.7 });
    const both = (fn: (k: number) => string) => fn(-1) + fn(1);
    m += s('M168 212Q166 168 172 126H248Q254 168 252 212Z', darken(st, 0.18));
    // Shins under the robe, feet on their ledge.
    m += both(
      (k) =>
        s(
          `M${X(k * 4)} 205Q${X(k * 2)} 160 ${X(k * 8)} 148H${X(k * 38)}Q${X(k * 42)} 170 ${X(k * 35)} 205Z`,
        ) +
        a.p.line(
          `M${X(k * 12)} 156Q${X(k * 10)} 180 ${X(k * 14)} 202M${X(k * 22)} 154Q${X(k * 24)} 180 ${X(k * 21)} 203M${X(k * 32)} 156Q${X(k * 36)} 180 ${X(k * 29)} 202`,
          darken(st, 0.42),
          0.9,
          0.7,
        ),
    );
    m +=
      block(a, 210, 214, 112, 9, 0, darken(st, 0.1)) +
      both(
        (k) =>
          s(
            `M${X(k * 6)} 209q${k * 2} -10 ${k * 12} -10q${k * 13} 0 ${k * 15} 10z`,
            lighten(st, 0.12),
          ) +
          a.p.line(
            `M${X(k * 12)} 208v-3M${X(k * 17)} 208v-3.4M${X(k * 22)} 208v-3.4M${X(k * 27)} 208v-3`,
            darken(st, 0.45),
            0.8,
          ),
      );
    // Lap, body, shoulders.
    m += s(
      'M166 152Q164 132 184 130H236Q256 132 254 152Q232 160 210 156Q188 160 166 152Z',
      lighten(st, 0.06),
    );
    m += s(
      'M178 140Q176 112 170 100Q170 86 190 82Q202 80 203 74H217Q218 80 230 82Q250 86 250 100Q244 112 242 140Q210 148 178 140Z',
    );
    m +=
      s('M201 80Q194 116 210 122Q226 116 219 80Q210 84 201 80Z', lighten(st, 0.2)) +
      a.p.line(
        'M194 84Q186 126 210 132Q234 126 226 84M187 88Q180 136 210 141Q240 136 233 88M180 146Q210 154 240 146',
        darken(st, 0.42),
        0.9,
        0.7,
      );
    m += both(
      (k) =>
        s(
          `M${X(k * 33)} 86Q${X(k * 46)} 92 ${X(k * 43)} 116Q${X(k * 43)} 136 ${X(k * 33)} 145L${X(k * 22)} 142Q${X(k * 32)} 130 ${X(k * 31)} 112Z`,
          k < 0 ? lighten(st, 0.08) : darken(st, 0.1),
        ) +
        s(
          `M${X(k * 34)} 140Q${X(k * 40)} 146 ${X(k * 33)} 156Q${X(k * 26)} 161 ${X(k * 19)} 156Q${X(k * 18)} 145 ${X(k * 24)} 141Z`,
          lighten(st, 0.14),
        ) +
        a.p.line(`M${X(k * 24)} 148l${-k} 9M${X(k * 28)} 147l0 11`, darken(st, 0.45), 0.7),
    );
    // Head, level with the top of the cliff.
    m += both((k) =>
      s(`M${X(k * 15)} 50q${k * 6} 0 ${k * 4.5} 22q${-k * 3} 3 ${-k * 6} -3z`, lighten(st, 0.04)),
    );
    m +=
      s('M194 50Q192 74 210 78Q228 74 226 50Z', lighten(st, 0.16)) +
      s(
        'M192 53Q189 37 202 35Q203 29 210 29Q217 29 218 35Q231 37 228 53Q220 46 210 46Q200 46 192 53Z',
        '#8a5a48',
      );
    let curl = '';
    for (let r = 0; r < 4; r++)
      for (let i = -4; i <= 4; i++)
        if (Math.abs(i) < 5 - r * 0.7)
          curl += `M${f(210 + i * 3.6 + (r % 2) * 1.8)} ${f(46 - r * 3.4 + Math.abs(i) * 0.7)}h0.01`;
    m +=
      a.p.line(curl, '#5a382c', 2) +
      a.p.line(
        'M199 58q4 2 8 0M213 58q4 2 8 0M198 54q5 -3 9 0M213 54q5 -3 9 0M210 56l-1.6 8h3.4M205.6 70q4.4 2.4 8.8 0',
        darken(st, 0.6),
        0.9,
      );
    // Roofed galleries against the rock at both sides, six tiers, and the great roof over the head.
    for (const k of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const [x, y] = [210 + k * 80, 210 - i * 28];
        m +=
          block(a, x, y, 38, 3, 0, '#a87a50') +
          `<rect x="${x - 17}" y="${y - 19}" width="34" height="16" fill="#4a2c22"/>` +
          columns(a, x - 17, x + 17, y - 2, 18, 4, 2.2, '#b8452f', false) +
          strokes(
            a,
            [
              [x - 18, y - 9, x + 18, y - 9],
              [x - 18, y - 6, x + 18, y - 6],
            ],
            '#c98a5a',
            0.9,
            1,
          ) +
          eaves(a, x, y - 18, 52, 8, TILE, { curl: 3, ridge: 0.72, ends: false });
      }
    m +=
      columns(a, 134, 286, 44, 16, 2, 5, '#b8452f', false) +
      block(a, 210, 33, 190, 5, 0, '#b8452f') +
      longRoof(a, 210, 29, 232, 17, TILE, { curl: 6, ridge: 0.74 });
    m = `<g transform="translate(18.9 19) scale(0.91)">${m}</g>`;
    let fr = waters(a, 212, B, '#5f8f86', 330) + mist(a, 212, 18, '#fdf3d6', 0.6);
    const bt = (x: number, y: number, l: number, k: number) =>
      a.p.shape(
        `M${x - l} ${y - 4}Q${x} ${y + 3} ${x + l} ${y - 4}L${x + l * 0.74} ${y + 4}H${x - l * 0.74}Z`,
        '#6a4430',
        { line: 0.55 },
      ) +
      a.p.shape(`M${x - l * 0.4} ${y - 1}q0 -10 ${l * 0.4} -10t${l * 0.4} 10z`, '#b39a62', {
        line: 0.45,
      }) +
      folk(a, [
        [
          x + k * l * 0.66,
          y,
          17,
          x,
          { head: 'conical', trim: '#c9b070', pose: 'staff', flip: k < 0 },
        ],
        [x - k * l * 0.6, y, 16, x + 3, { pose: 'bow', flip: k < 0 }],
      ]);
    fr +=
      bt(84, 230, 34, 1) +
      bt(318, 233, 36, -1) +
      bt(214, 226, 24, 1) +
      flock(
        a,
        [
          [60, 66, 3],
          [72, 60, 3.4],
          [350, 74, 3],
        ],
        '#fff6e4',
      );
    return { back, main: m, front: fr, box: [104, 27, 316, 214], tear: [150, 27, 318, 124] };
  },
};

/** Longmen by moonlight: the hollowed cliff, lamps before the great figures, the Yi below. */
const longmen: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const [cl, st] = ['#7f8796', '#b7b5b0'];
    let back =
      sky(a, ['#101c3c', '#24386a', '#56699a'], 120) +
      stars(a, 60, 80) +
      moon(a, 92, 40, 12) +
      ridge(a, 96, '#2c3e62', 20, 4);
    back +=
      a.p.shape(
        `M${L} 92Q38 74 72 78Q104 54 146 58Q168 42 206 44Q256 36 290 50Q338 48 366 66Q396 70 ${R} 84V206H${L}Z`,
        cl,
        { line: 0.6 },
      ) +
      `<path d="M290 50Q338 48 366 66Q396 70 ${R} 84V206H300Q318 120 290 50Z" fill="#1c2540" opacity="0.4"/>`;
    const cr: [number, number, number, number][] = [];
    for (let i = 0; i < 60; i++) {
      const [x, y] = [rnd(a, L, R), rnd(a, 84, 190)];
      cr.push([x, y, x + rnd(a, 6, 20), y + rnd(a, -3, 3)]);
    }
    back += strokes(a, cr, '#454d60', 0.7, 0.6);
    for (const [x0, x1, y, h] of [
      [L, 70, 88, 12],
      [74, 150, 66, 12],
      [150, 280, 52, 12],
      [286, 366, 60, 12],
      [360, R, 80, 12],
    ] as const)
      back += thicket(a, x0, x1, y, h, '#2f4a44');
    // Niches of every size.
    let nich = '';
    const spots: [number, number, number][] = [];
    for (let i = 0; i < 200; i++) {
      const x = i % 2 ? rnd(a, 20, 118) : rnd(a, 302, 402);
      const y = rnd(a, 96, 190);
      const w = i < 10 ? rnd(a, 12, 17) : rnd(a, 4, 8);
      if (
        y - w * 1.4 < 82 + Math.abs(x - 210) * 0.05 ||
        spots.some(
          ([p, q, r]) =>
            Math.abs(p - x) < (r + w) * 0.62 &&
            Math.abs(q - w * 0.6 - (y - w * 0.6)) < (r + w) * 0.8,
        )
      )
        continue;
      spots.push([x, y, w]);
      nich += `<path d="${archPath(x, y, w, w * 1.3)}" fill="#1b2136" stroke="${lighten(cl, 0.3)}" stroke-width="${f(w > 11 ? 1.2 : 0.7)}"/>`;
      if (w > 5.4) nich += `<g opacity="0.95">${statue(a, x, y - 0.6, w * 0.9, '#8f94a0')}</g>`;
    }
    back += nich;
    // Timber stairs and galleries.
    back +=
      strokes(
        a,
        [
          [20, 160, 112, 160],
          [306, 150, 400, 150],
        ],
        '#4a3a34',
        2.6,
        1,
      ) +
      strokes(
        a,
        Array.from({ length: 9 }, (_, i) => [24 + i * 11, 160, 24 + i * 11, 200] as const),
        '#4a3a34',
        1.4,
        1,
      ) +
      strokes(
        a,
        Array.from({ length: 9 }, (_, i) => [310 + i * 11, 150, 310 + i * 11, 200] as const),
        '#4a3a34',
        1.4,
        1,
      ) +
      strokes(
        a,
        [
          [20, 154, 112, 154],
          [306, 144, 400, 144],
        ],
        '#6a564a',
        1,
        1,
      );
    // The open terrace, cut square into the rock.
    let m =
      poly(
        a,
        [
          [126, 206],
          [140, 66],
          [280, 66],
          [294, 206],
        ],
        '#565e72',
      ) +
      poly(
        a,
        [
          [126, 206],
          [140, 66],
          [152, 74],
          [150, 176],
        ],
        '#8d94a4',
      ) +
      poly(
        a,
        [
          [294, 206],
          [280, 66],
          [268, 74],
          [270, 176],
        ],
        '#3a4158',
      ) +
      poly(
        a,
        [
          [150, 176],
          [270, 176],
          [294, 194],
          [126, 194],
        ],
        '#9aa0ac',
        { line: 0.4 },
      );
    // Flame-shaped halo cut behind the great figure.
    m +=
      a.p.shape('M172 150Q160 104 188 84Q202 76 210 64Q218 76 232 84Q260 104 248 150Z', '#747c90', {
        line: 0.7,
      }) +
      a.p.line(
        'M180 146Q172 106 196 90Q206 82 210 74Q214 82 224 90Q248 106 240 146M190 140Q184 112 202 98M230 140Q236 112 218 98',
        '#a4aaba',
        1,
        0.8,
      );
    m +=
      a.p.shape('M176 180l5 -17h58l5 17z', '#9a9c9f', { line: 0.6 }) +
      a.p.line('M182 168h56M179 175h62', '#5a6070', 0.8) +
      statue(a, 210, 166, 82, st, { hair: '#8c8d92' });
    const standing = (x: number, y: number, h: number, crown: boolean, k: number): string => {
      const c = crown ? '#adaca8' : '#a3a4a4';
      const P = (u: number, v: number) => `${f(x + u * h * k)} ${f(y - v * h)}`;
      let o = a.p.shape(
        `M${P(-0.17, 0)}Q${P(-0.13, 0.3)} ${P(-0.17, 0.52)}Q${P(-0.22, 0.7)} ${P(-0.08, 0.73)}H${f(x + 0.08 * h * k)}Q${P(0.22, 0.7)} ${P(0.17, 0.52)}Q${P(0.13, 0.3)} ${P(0.17, 0)}Z`,
        c,
        { line: 0.55 },
      );
      o += a.p.line(
        `M${P(-0.08, 0.7)}Q${P(0, 0.4)} ${P(0.1, 0.36)}M${P(-0.1, 0.44)}Q${P(0, 0.3)} ${P(0.1, 0.22)}M${P(-0.08, 0.3)}Q${P(0, 0.16)} ${P(0.09, 0.08)}`,
        '#5a6070',
        0.7,
        0.8,
      );
      o += `<ellipse cx="${f(x)}" cy="${f(y - h * 0.82)}" rx="${f(h * 0.075)}" ry="${f(h * 0.09)}" fill="${lighten(c, 0.12)}" stroke="${INK}" stroke-width="0.5"/>`;
      if (crown)
        o += a.p.shape(
          `M${P(-0.08, 0.87)}L${P(-0.06, 1)}H${f(x + 0.06 * h * k)}L${P(0.08, 0.87)}Z`,
          darken(c, 0.12),
          { line: 0.45 },
        );
      return o + block(a, x, y + 3, h * 0.42, 4, 0, '#8a8d94');
    };
    m +=
      standing(168, 182, 58, false, 1) +
      standing(252, 182, 58, false, -1) +
      standing(150, 190, 64, true, 1) +
      standing(270, 190, 64, true, -1);
    m +=
      block(a, 210, 208, 176, 14, 0, '#868c9a') +
      courses(a, 122, 298, 208, 14, 2, '#868c9a') +
      steps(a, 210, 214, 44, 24, 8, '#a5a9b2', 0.76);
    let fr =
      `<rect x="${L}" y="205" width="${R - L}" height="8" fill="#5a6278"/>` +
      waters(a, 212, B, '#2c4470', 92);
    let life = '';
    for (const [x, y] of [
      [182, 188],
      [238, 188],
      [198, 190],
      [222, 190],
      [60, 156],
      [90, 156],
      [330, 146],
      [372, 146],
      [130, 202],
      [290, 202],
    ] as const)
      life +=
        glow(a, x, y, 17, '#ffb858', 0.75) +
        a.p.shape(`M${x - 2} ${y}h4l-1 3h-2z`, '#8a5a34', { line: 0.3 }) +
        `<path d="M${x - 1.2} ${y}q-0.6 -3 1.2 -5q1.8 2 1.2 5z" fill="#fff0b0"/>`;
    for (const [x, y] of [
      [150, 226],
      [178, 232],
      [244, 224],
      [272, 234],
      [330, 226],
      [368, 232],
      [60, 232],
    ] as const)
      life +=
        glow(a, x, y - 2, 14, '#ffb858', 0.7) +
        a.p.shape(`M${x - 4} ${y}q4 -9 8 0q-4 3 -8 0z`, '#f6b8a8', { line: 0.4 }) +
        `<circle cx="${x}" cy="${y - 3}" r="1.3" fill="#fff0b0"/>`;
    fr += willow(a, 390, 214, 74, '#4f6e52');
    fr += folk(a, [
      [196, 204, 15, 0, { cloth: '#8a4a2a', trim: '#8a4a2a', head: 'hair', pose: 'bow' }],
      [
        224,
        204,
        15,
        1,
        { cloth: '#8a4a2a', trim: '#8a4a2a', head: 'hair', pose: 'bow', flip: true },
      ],
      [100, 213, 19, 2, { pose: 'lantern' }],
      [118, 214, 19, 3],
      [316, 213, 19, 4, { pose: 'lantern', flip: true }],
      [336, 214, 19, 5, { flip: true }],
    ]);
    return { back, main: m, front: fr, life, box: [122, 64, 298, 208] };
  },
};

export const EAST_ASIA1_ART: Readonly<Record<string, MonumentArt>> = {
  bulguksa,
  cloud_rock_pagoda: cloudRock,
  dujiangyan,
  fogong_pagoda: fogongPagoda,
  gaocheng_observatory: gaocheng,
  haeinsa,
  iron_pagoda: ironPagoda,
  itsukushima_shrine: itsukushima,
  izumo_taisha: izumo,
  kamakura_buddha: kamakura,
  leshan_buddha: leshan,
  longmen_grottoes: longmen,
};
