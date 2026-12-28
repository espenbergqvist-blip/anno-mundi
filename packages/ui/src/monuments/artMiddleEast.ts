/** Monument pictures (Phase 19, W11): middle east. */
import type { MonumentArt } from './card.ts';
import { bird, camel, horse, sheep, tent, yurt } from '../illustrations/kit.ts';
import {
  B,
  L,
  R,
  T,
  archPath,
  block,
  clouds,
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
  mix,
  moon,
  peaks,
  poly,
  reflect,
  ridge,
  rnd,
  sky,
  stars,
  strokes,
  sunDisc,
  thicket,
  waters,
  way,
  type ArchKind,
  type Art,
  type DomeKind,
  type Pt,
} from './kit.ts';

// ---------------------------------------------------------------------------
// Buildings set out on the ground in three measures (x along, y up, z towards the viewer) and
// seen from a little above: courts, terraces and rings of walls keep their true plan.

interface View {
  p: (x: number, y: number, z: number) => Pt;
  /** How large a length is drawn at a place. */
  s: (x: number, y: number, z: number) => number;
  /** How flat a level circle looks. */
  k: number;
  /** Shrinking of heights. */
  up: number;
  c: number;
  n: number;
}
type Spot = readonly [x: number, z: number];

/** (cx, cy) is where the middle of the plan falls; `far` gives perspective. */
function view(cx: number, cy: number, s: number, yaw: number, pitch: number, far = 0): View {
  const [c, n, up, k] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const size = (x: number, y: number, z: number): number =>
    far ? (s * far) / (far - (z * c - x * n) * up - y * k) : s;
  return {
    s: size,
    p: (x, y, z) => {
      const q = size(x, y, z);
      return [cx + q * (x * c + z * n), cy + q * ((z * c - x * n) * k - y * up)];
    },
    k,
    up,
    c,
    n,
  };
}

const oval = (rx: number, rz: number, n: number, x = 0, z = 0, turn = 0): Spot[] =>
  Array.from({ length: n }, (_, i) => {
    const t = turn + (i / n) * Math.PI * 2;
    return [x + Math.cos(t) * rx, z + Math.sin(t) * rz] as const;
  });
const oblong = (x: number, z: number, w: number, d: number): Spot[] => [
  [x - w / 2, z - d / 2],
  [x + w / 2, z - d / 2],
  [x + w / 2, z + d / 2],
  [x - w / 2, z + d / 2],
];

const at3 = ([x, z]: Spot, y: number): [number, number, number] => [x, y, z];

/** A mass between two outlines at two heights; faces turned left are lit. */
function solid(
  a: Art,
  v: View,
  foot: readonly Spot[],
  y0: number,
  top: readonly Spot[],
  y1: number,
  col: string,
  o: { cap?: string | false; line?: number | false } = {},
): string {
  const n = foot.length;
  const line = o.line ?? 0.45;
  let out = '';
  for (let i = 0; i < n; i++) {
    const [p, q] = [foot[i]!, foot[(i + 1) % n]!];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [nx, nz] = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    if (nz * v.c - nx * v.n < -0.02) continue;
    const [t, u] = [top[i]!, top[(i + 1) % n]!];
    const side = nx * v.c + nz * v.n;
    out += poly(
      a,
      [v.p(p[0], y0, p[1]), v.p(q[0], y0, q[1]), v.p(u[0], y1, u[1]), v.p(t[0], y1, t[1])],
      side < 0 ? lighten(col, -side * 0.1) : darken(col, side * 0.36),
      { line },
    );
  }
  if (o.cap !== false)
    out += poly(
      a,
      top.map(([x, z]) => v.p(x, y1, z)),
      o.cap ?? lighten(col, 0.2),
      { line },
    );
  return out;
}

const cube = (
  a: Art,
  v: View,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  col: string,
  o: { cap?: string | false; line?: number | false } = {},
): string => {
  const s = oblong(x, z, w, d);
  return solid(a, v, s, y, s, y + h, col, o);
};

/** A point on the wall from A to B: `u` along it, `h` up. */
const onWall = (v: View, A: Spot, C: Spot, u: number, h: number): Pt => {
  const t = u / Math.hypot(C[0] - A[0], C[1] - A[1]);
  return v.p(A[0] + (C[0] - A[0]) * t, h, A[1] + (C[1] - A[1]) * t);
};

/** The outline of an arched opening, its foot at (0, 0). */
function archPts(w: number, h: number, kind: ArchKind): Pt[] {
  const r = w / 2;
  if (kind === 'flat')
    return [
      [-r, 0],
      [-r, h],
      [r, h],
      [r, 0],
    ];
  const spring = h - (kind === 'round' ? r : w * 0.66);
  const half: Pt[] = [];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    half.push(
      kind === 'round'
        ? [-r * Math.cos((t * Math.PI) / 2), spring + r * Math.sin((t * Math.PI) / 2)]
        : [-r * (1 - t ** 1.8), spring + (h - spring) * t],
    );
  }
  return [
    [-r, 0],
    ...half,
    ...half
      .slice(0, -1)
      .reverse()
      .map(([x, y]): Pt => [-x, y]),
    [r, 0],
  ];
}

/** n arched openings along a wall, standing at height y. */
function holes(
  a: Art,
  v: View,
  A: Spot,
  C: Spot,
  y: number,
  n: number,
  w: number,
  h: number,
  o: {
    kind?: ArchKind;
    fill?: string;
    rim?: string;
    rw?: number;
    from?: number;
    to?: number;
  } = {},
): string {
  const len = Math.hypot(C[0] - A[0], C[1] - A[1]);
  const [u0, u1] = [(o.from ?? 0) * len, (o.to ?? 1) * len];
  const shape = archPts(w, h, o.kind ?? 'point');
  let d = '';
  for (let i = 0; i < n; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / n;
    d += `M${shape
      .map(([x, yy]) => onWall(v, A, C, u + x, y + yy))
      .map(([x, yy]) => `${f(x)} ${f(yy)}`)
      .join('L')}Z`;
  }
  return (
    (o.fill === 'none' ? '' : `<path d="${d}" fill="${o.fill ?? '#33241c'}"/>`) +
    (o.rim ? a.p.line(d, o.rim, o.rw ?? 0.5, 0.95) : '')
  );
}

/** Level lines along a wall at the given heights. */
function bands(
  a: Art,
  v: View,
  A: Spot,
  C: Spot,
  ys: readonly number[],
  col: string,
  w = 0.5,
  op = 0.6,
): string {
  return strokes(
    a,
    ys.map((y) => [...v.p(A[0], y, A[1]), ...v.p(C[0], y, C[1])] as const),
    col,
    w,
    op,
  );
}

/** Battlements along the top of a wall. */
function teeth(
  a: Art,
  v: View,
  A: Spot,
  C: Spot,
  y: number,
  size: number,
  col: string,
  point = false,
): string {
  const len = Math.hypot(C[0] - A[0], C[1] - A[1]);
  const n = Math.max(1, Math.round(len / (size * 1.8)));
  let d = '';
  for (let i = 0; i < n; i++) {
    const [u, w] = [(len * (i + 0.2)) / n, (len * 0.58) / n];
    const pts = [onWall(v, A, C, u, y), onWall(v, A, C, u, y + size)];
    if (point) pts.push(onWall(v, A, C, u + w / 2, y + size * 1.5));
    pts.push(onWall(v, A, C, u + w, y + size), onWall(v, A, C, u + w, y));
    d += `M${pts.map(([x, yy]) => `${f(x)} ${f(yy)}`).join('L')}Z`;
  }
  return a.p.shape(d, col, { line: 0.35 });
}

/** A band round a drum, from height h0 to h1 above its foot at (x, y). */
function hoop(
  x: number,
  y: number,
  r: number,
  k: number,
  h0: number,
  h1: number,
  col: string,
  op = 1,
): string {
  const arc = (h: number, back: boolean) =>
    `${f(back ? x + r : x - r)} ${f(y - h)}A${f(r)} ${f(r * k)} 0 0 ${back ? 1 : 0} ${f(back ? x - r : x + r)} ${f(y - h)}`;
  return `<path d="M${arc(h0, false)}L${arc(h1, true)}Z" fill="${col}" opacity="${op}"/>`;
}

/** A round tower on the plan, with battlements on the side towards the viewer. */
function tower(
  a: Art,
  v: View,
  x: number,
  z: number,
  y: number,
  r: number,
  h: number,
  col: string,
  o: { top?: string; size?: number; rTop?: number; slits?: number; cap?: string } = {},
): string {
  const [px, py] = v.p(x, y, z);
  const q = v.s(x, y + h / 2, z);
  const hh = h * q * v.up;
  const rt = (o.rTop ?? r) * q;
  let out = drum(a, px, py, r * q, hh, col, { k: v.k, rxTop: rt, top: o.top ?? darken(col, 0.18) });
  const size = (o.size ?? 3) * q;
  if (size > 0) {
    const n = Math.max(5, Math.round((rt * 3) / size / 1.9));
    let d = '';
    for (let i = 0; i < n; i++) {
      const t = Math.PI * (1 - (i + 0.5) / n);
      const w = Math.max(0.5, (Math.sin(t) * rt * 1.75) / n);
      const [tx, ty] = [px + Math.cos(t) * rt, py - hh + Math.sin(t) * rt * v.k];
      d += `M${f(tx - w / 2)} ${f(ty + 0.4)}v${f(-size)}h${f(w)}v${f(size)}Z`;
    }
    out += a.p.shape(d, o.cap ?? lighten(col, 0.1), { line: 0.35 });
  }
  for (let i = 0; i < (o.slits ?? 0); i++) {
    const t = ((i + 0.5) / o.slits! - 0.5) * 1.3;
    out += `<rect x="${f(px + t * r * q - 0.7 * q)}" y="${f(py - hh * 0.62 + (1 - t * t) * rt * v.k)}" width="${f(1.4 * q)}" height="${f(6 * q)}" fill="#2c1e18"/>`;
  }
  return out;
}

/** A dome or cone on a drum, placed on the plan. */
function domeOn(
  a: Art,
  v: View,
  x: number,
  z: number,
  y: number,
  r: number,
  drumH: number,
  h: number,
  wall: string,
  col: string,
  kind: DomeKind = 'half',
  o: { ribs?: number; finial?: string | false; wins?: number } = {},
): string {
  const [px, py] = v.p(x, y, z);
  const q = v.s(x, y, z);
  const dh = drumH * q * v.up;
  let out = drumH ? drum(a, px, py, r * q, dh, wall, { k: v.k }) : '';
  const n = o.wins ?? 0;
  for (let i = 0; i < n; i++) {
    const t = Math.PI * (1 - (i + 0.5) / n);
    const w = Math.max(0.7, ((Math.sin(t) * r * q * 3.1) / n) * 0.4);
    out += `<path d="${archPath(px + Math.cos(t) * r * q * 0.98, py - dh * 0.14 + Math.sin(t) * r * q * v.k, w, dh * 0.72)}" fill="#33241c"/>`;
  }
  return (
    out +
    cupola(a, px, py - dh, r * q * (kind === 'cone' ? 1.1 : 1), h * q, col, kind, {
      finial: o.finial ?? '#c9a24a',
      ...(o.ribs ? { ribs: o.ribs } : {}),
    })
  );
}

/** A gable roof on the plan, its ridge along x or z, with its end walls. */
function gable3(
  a: Art,
  v: View,
  x: number,
  z: number,
  w: number,
  d: number,
  y: number,
  h: number,
  col: string,
  wall: string,
  along: 'x' | 'z' = 'x',
): string {
  const at = (u: number, t: number, yy: number): Pt =>
    along === 'x' ? v.p(x + u, yy, z + t) : v.p(x + t, yy, z + u);
  const [hl, hd] = along === 'x' ? [w / 2, d / 2] : [d / 2, w / 2];
  const slope = (s: number, c: string) => {
    const n = Math.max(3, Math.round((hl * 2) / 5));
    const lines = Array.from({ length: n - 1 }, (_, i) => {
      const u = -hl + ((i + 1) / n) * 2 * hl;
      return [...at(u, s * hd, y), ...at(u, 0, y + h)] as const;
    });
    return (
      poly(a, [at(-hl, s * hd, y), at(hl, s * hd, y), at(hl, 0, y + h), at(-hl, 0, y + h)], c) +
      strokes(a, lines, darken(c, 0.4), 0.35, 0.5)
    );
  };
  const end = (s: number, c: string) =>
    poly(a, [at(s * hl, -hd, y), at(s * hl, hd, y), at(s * hl, 0, y + h)], c);
  // Which long side and which end are nearer.
  const sn = along === 'x' ? 1 : v.n > 0 ? -1 : 1;
  const se = along === 'x' ? (v.n > 0 ? -1 : 1) : 1;
  const lit = sn < 0 || (along === 'x' && v.n < 0);
  return (
    slope(-sn, darken(col, lit ? 0.2 : 0)) +
    slope(sn, lit ? lighten(col, 0.08) : darken(col, 0.16)) +
    end(se, se * (along === 'x' ? v.c : v.n) < 0 ? lighten(wall, 0.06) : darken(wall, 0.12))
  );
}

/** Snow, rain or petals adrift in the air. */
function flecks(a: Art, n: number, col: string, r = 0.9, yMax = B): string {
  let out = '';
  for (let i = 0; i < n; i++)
    out += `<circle cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, T, yMax))}" r="${f(rnd(a, r * 0.5, r))}" fill="${col}" opacity="${f(rnd(a, 0.4, 0.9))}"/>`;
  return out;
}

/** Flat-roofed town houses beside each other. */
function town(
  a: Art,
  list: readonly (readonly [x: number, y: number, w: number, h: number, col: string])[],
): string {
  return list
    .map(
      ([x, y, w, h, col]) =>
        block(a, x, y, w, h, 5, col, { line: 0.4 }) +
        `<path d="${archPath(x - w * 0.22, y - h * 0.45, w * 0.13, h * 0.28)}${archPath(x + w * 0.2, y - h * 0.5, w * 0.13, h * 0.24)}${archPath(x, y, w * 0.18, h * 0.36)}" fill="#3f2c20"/>`,
    )
    .join('');
}

/** Aleppo: the citadel on its stone-faced mound, the bridge climbing over the moat, before dusk. */
const aleppoCitadel: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const [stone, face] = ['#e3cfa2', '#cdb27c'];
    const v = view(206, 182, 1, 0.56, 0.3);
    let back = sky(a, ['#4f86bd', '#a8c8cf', '#f7dba0'], 150);
    back += sunDisc(a, 52, 104, 9, '#ffe2a0') + clouds(a, 48, 5, '#fff1d6', 0.75, 34);
    back += ridge(a, 146, '#b9a98a', 12, 5) + ground(a, 150, '#c3a26c', 'none');
    for (let i = 0; i < 17; i++) {
      const x = 22 + i * 24;
      const w = rnd(a, 18, 26);
      back += town(a, [
        [x, 160 + (i % 3) * 5, w, rnd(a, 9, 17), ['#d9bf90', '#cfae7a', '#e2cca0'][i % 3]!],
      ]);
      if (i % 5 === 1) back += cupola(a, x, 148 + (i % 3) * 5, 6, 6, '#d8c294');
    }
    back += block(a, 372, 158, 6, 38, 2, '#dcc392') + cupola(a, 373, 120, 4, 6, '#c9ad78');
    // The moat, then the mound with its smooth facing.
    const foot = oval(172, 118, 48);
    const rim = oval(112, 66, 48);
    let m = solid(a, v, oval(196, 140, 48), 0, oval(196, 140, 48), 0, '#a88a5a', {
      cap: '#b3945f',
    });
    m += solid(a, v, oval(187, 132, 48), 0, oval(187, 132, 48), 0, '#4f7f86', { cap: '#5d8f90' });
    m += solid(a, v, foot, 0, rim, 84, face, { line: false, cap: '#c9b27e' });
    const facing: (readonly [number, number, number, number])[] = [];
    for (let i = 0; i < 48; i++) {
      const [p, q] = [foot[i]!, rim[i]!];
      const [n, o] = [foot[(i + 1) % 48]!, rim[(i + 1) % 48]!];
      if (p[1] * v.c - p[0] * v.n < -8) continue;
      facing.push([...v.p(p[0], 0, p[1]), ...v.p(q[0], 84, q[1])]);
      for (let j = 1; j < 8; j++) {
        const t = j / 8;
        facing.push([
          ...v.p(p[0] + (q[0] - p[0]) * t, 84 * t, p[1] + (q[1] - p[1]) * t),
          ...v.p(n[0] + (o[0] - n[0]) * t, 84 * t, n[1] + (o[1] - n[1]) * t),
        ]);
      }
    }
    m += strokes(a, facing, '#7f6238', 0.4, 0.42);
    // Walls and towers behind, the palace, the mosque and its minaret, then the near walls.
    const wall = (from: number, to: number) => {
      let o = '';
      for (let i = from; i < to; i++) {
        const [p, q] = [rim[(i + 48) % 48]!, rim[(i + 49) % 48]!];
        const side = (q[1] - p[1]) * v.c - (q[0] - p[0]) * v.n;
        const c = side < 0 ? lighten(stone, 0.05) : darken(stone, Math.min(0.24, side * 0.02));
        o +=
          poly(
            a,
            [v.p(p[0], 82, p[1]), v.p(q[0], 82, q[1]), v.p(q[0], 99, q[1]), v.p(p[0], 99, p[1])],
            c,
            { line: false },
          ) + teeth(a, v, p, q, 99, 3, c);
      }
      return o;
    };
    const square = (i: number, s = 1) => {
      const [x, z] = rim[(i + 48) % 48]!;
      return (
        cube(a, v, x, z, 15 * s, 13 * s, 78, 32, stone) +
        teeth(
          a,
          v,
          [x - 7.5 * s, z + 6.5 * s],
          [x + 7.5 * s, z + 6.5 * s],
          110,
          3,
          darken(stone, 0.1),
        ) +
        teeth(a, v, [x - 7.5 * s, z - 6.5 * s], [x - 7.5 * s, z + 6.5 * s], 110, 3, stone) +
        holes(a, v, [x - 7.5 * s, z - 6.5 * s], [x - 7.5 * s, z + 6.5 * s], 95, 1, 2, 6, {
          kind: 'flat',
        })
      );
    };
    for (const i of [27, 31, 35, 39, 43]) m += square(i, 0.85);
    m += wall(24, 46);
    m += cube(a, v, -52, -8, 40, 26, 84, 15, '#d5bb88');
    m += holes(a, v, [-72, 5], [-32, 5], 86, 5, 4, 8, {});
    m += domeOn(a, v, -60, -8, 99, 8, 3, 8, stone, '#cdb78c');
    m += domeOn(a, v, -40, -8, 99, 6.5, 3, 7, stone, '#cdb78c');
    m += cube(a, v, 36, -16, 46, 24, 84, 13, '#dac394');
    m += domeOn(a, v, 30, -16, 97, 9, 4, 9, stone, '#cbb487');
    m += cube(a, v, 66, -26, 9, 9, 84, 44, stone) + cube(a, v, 66, -26, 11, 11, 118, 2, '#cfb581');
    m += domeOn(a, v, 66, -26, 128, 4, 2, 5, stone, '#bda16b');
    m += grove(a, [
      [...v.p(4, 84, 8), 15, 'cypress'],
      [...v.p(12, 84, 2), 13, 'cypress'],
    ]);
    m += wall(-2, 25);
    for (const i of [22, 18, 1, 5, 14, 9]) m += square(i);
    // The great gatehouse on the slope.
    const [gz, gw] = [70, 46];
    m += cube(a, v, 0, gz, gw, 40, 38, 84, stone);
    const [l, r, bk]: Spot[] = [
      [-gw / 2, gz + 20],
      [gw / 2, gz + 20],
      [-gw / 2, gz - 20],
    ];
    m += bands(a, v, l!, r!, [52, 60, 68, 76, 84, 92, 100, 108], '#7d6138', 0.4, 0.5);
    m += bands(a, v, bk!, l!, [52, 60, 68, 76, 84, 92, 100, 108], '#8a6c40', 0.4, 0.5);
    m += holes(a, v, l!, r!, 58, 1, 15, 34, { fill: '#a78550', rim: '#6f5128' });
    m += holes(a, v, l!, r!, 58, 1, 9, 17, { fill: '#2c1c12' });
    m += holes(a, v, l!, r!, 98, 3, 5, 11, { rim: '#fbefcf', rw: 0.8 });
    m += holes(a, v, bk!, l!, 98, 2, 5, 11, { rim: '#fbefcf', rw: 0.8 });
    m += holes(a, v, bk!, l!, 74, 3, 1.8, 7, { kind: 'flat' });
    m += teeth(a, v, l!, r!, 122, 4.4, darken(stone, 0.08)) + teeth(a, v, bk!, l!, 122, 4.4, stone);
    // The bridge on its arches, down to the outer tower.
    const deck = (z: number): number => 60 - ((z - 90) / 76) * 44;
    const side: Pt[] = [v.p(-7, deck(90), 90), v.p(-7, 0, 90)];
    side.push(v.p(-7, 0, 168), v.p(-7, deck(168), 168));
    m += poly(a, side, lighten(stone, 0.1));
    for (let i = 0; i < 6; i++) {
      const z = 97 + i * 12.4;
      m += holes(a, v, [-7, z - 5], [-7, z + 5], 0, 1, 7.4, deck(z) - 7, {
        fill: '#8a6c44',
        kind: 'point',
        rim: '#6f5128',
      });
    }
    m += poly(
      a,
      [
        v.p(-7, deck(90), 90),
        v.p(7, deck(90), 90),
        v.p(7, deck(168), 168),
        v.p(-7, deck(168), 168),
      ],
      '#efdfb6',
    );
    const treads: (readonly [number, number, number, number])[] = [];
    for (let z = 94; z < 168; z += 4)
      treads.push([...v.p(-7, deck(z), z), ...v.p(7, deck(z), z)] as const);
    m += strokes(a, treads, '#8f7448', 0.5, 0.7);
    m += cube(a, v, 0, 176, 26, 20, 0, 46, stone);
    m += holes(a, v, [-13, 186], [13, 186], 0, 1, 9, 19, { fill: '#2c1c12', rim: '#fbefcf' });
    m +=
      holes(a, v, [-13, 186], [13, 186], 28, 2, 3, 8, {}) +
      holes(a, v, [-13, 166], [-13, 186], 28, 1, 3, 8);
    m += teeth(a, v, [-13, 186], [13, 186], 46, 4, darken(stone, 0.08));
    m += teeth(a, v, [-13, 166], [-13, 186], 46, 4, stone);
    const front =
      town(a, [
        [30, 226, 38, 19, '#cfae7a'],
        [64, 234, 34, 15, '#dcc292'],
        [388, 224, 40, 22, '#d6b883'],
      ]) +
      cupola(a, 30, 206, 9, 8, '#d8c294') +
      grove(a, [
        [94, 236, 24, 'round', '#6d7f45'],
        [360, 232, 34, 'cypress'],
        [350, 236, 26, 'cypress'],
      ]) +
      folk(a, [
        [312, 236, 19, 0, { pose: 'staff', flip: true }],
        [326, 233, 18, 1, { flip: true }],
        [282, 235, 18, 3, { pose: 'carry' }],
      ]) +
      camel(a.p, 206, 236, 24, { load: '#a8352b' });
    const [fx, fy] = v.p(0, 124, 70);
    const life =
      a.p.line(`M${f(fx)} ${f(fy)}v-19`, '#5a3e22', 1) +
      a.p.shape(`M${f(fx)} ${f(fy - 19)}l15 3l-3 3l3 3l-15 2z`, '#c79a2c', { line: 0.4 });
    return { back, main: m, front, life, box: [28, 46, 384, 220], tear: [170, 50, 300, 170] };
  },
};

/** Ani: the double line of walls with its close-set round towers, under snow. */
const aniWalls: MonumentArt = {
  setting: 'caucasus',
  draw: (a) => {
    const v = view(196, 190, 1, -0.34, 0.15, 620);
    const [warm, rose] = ['#d9a878', '#c98a6c'];
    const snow = '#f3f6fb';
    let back = sky(a, ['#4a78b4', '#9fc0dc', '#f6dfd2'], 150);
    back += clouds(a, 44, 5, '#ffffff', 0.8, 30);
    back += peaks(
      a,
      152,
      '#8fa3c0',
      [
        [54, 52, 84],
        [150, 38, 80],
        [250, 30, 90],
        [350, 46, 96],
      ],
      true,
    );
    back += ridge(a, 154, '#d5deea', 8, 6) + ground(a, 158, '#dfe6f0', 'none');
    // The churches of the city behind the walls, with their pointed cones.
    const church = (x: number, y: number, s: number) =>
      block(a, x, y, 34 * s, 26 * s, 0, '#cf9c74') +
      drum(a, x, y - 24 * s, 9 * s, 18 * s, '#d8a77e', { k: 0.16 }) +
      `<path d="${archPath(x - 4 * s, y - 26 * s, 2 * s, 11 * s)}${archPath(x + 3 * s, y - 26 * s, 2 * s, 11 * s)}" fill="#4a3024"/>` +
      cupola(a, x, y - 41 * s, 10.4 * s, 17 * s, '#e8edf5', 'cone', { ribs: 3 });
    back += church(66, 154, 0.9) + church(196, 146, 1.4) + church(306, 142, 1.1);
    // Banded curtain wall with chequers of black and red stone.
    const wall = (x0: number, x1: number, z: number, h: number, size: number, col: string) => {
      let o = '';
      const n = Math.round((x1 - x0) / 60);
      for (let i = 0; i < n; i++) {
        const [p, q]: Spot[] = [
          [x0 + ((x1 - x0) * i) / n, z],
          [x0 + ((x1 - x0) * (i + 1)) / n, z],
        ];
        o += poly(
          a,
          [v.p(p![0], 0, z), v.p(q![0], 0, z), v.p(q![0], h, z), v.p(p![0], h, z)],
          col,
          { line: false },
        );
        o += bands(
          a,
          v,
          p!,
          q!,
          Array.from({ length: 6 }, (_, j) => (h * (j + 1)) / 7),
          '#7f4e38',
          0.4,
          0.5,
        );
        o +=
          teeth(a, v, p!, q!, h, size, col) +
          teeth(a, v, p!, q!, h + size * 0.8, size * 0.36, snow);
      }
      return o;
    };
    const round = (x: number, z: number, r: number, h: number, i: number, front = false) => {
      const [px, py] = v.p(x, 0, z);
      const q = v.s(x, h / 2, z);
      const col = [warm, rose, '#dcb287', '#cf9874'][i % 4]!;
      let o = tower(a, v, x, z, 0, r, h, col, {
        top: snow,
        size: front ? 2.8 : 4,
        rTop: r * 0.94,
        cap: lighten(col, 0.08),
      });
      const H = h * q * v.up;
      for (let k = 1; k < 7; k++)
        o += hoop(px, py, r * q * 0.985, v.k, (H * k) / 7, (H * k) / 7 + 0.5, '#7f4e38', 0.45);
      if (!front) {
        o += hoop(px, py, r * q * 0.97, v.k, H * 0.8, H * 0.86, '#4a3a3a', 0.85);
        if (i % 3 === 0) o += hoop(px, py, r * q * 0.98, v.k, H * 0.3, H * 0.35, '#8c3d30', 0.85);
        const yc = py - H * 0.6 + r * q * v.k;
        if (i % 3 === 1)
          o += `<path d="M${f(px - 1.3 * q)} ${f(yc - 8 * q)}h${f(2.6 * q)}v${f(5 * q)}h${f(4 * q)}v${f(2.6 * q)}h${f(-4 * q)}v${f(9 * q)}h${f(-2.6 * q)}v${f(-9 * q)}h${f(-4 * q)}v${f(-2.6 * q)}h${f(4 * q)}z" fill="#4a3434" opacity="0.85"/>`;
        else
          o += `<rect x="${f(px - 0.8 * q)}" y="${f(yc - 4 * q)}" width="${f(1.6 * q)}" height="${f(9 * q)}" fill="#33211c"/>`;
      }
      // Snow at the foot.
      return (
        o +
        `<ellipse cx="${f(px)}" cy="${f(py + 2.4)}" rx="${f(r * q * 1.16)}" ry="${f(r * q * 0.2)}" fill="${snow}"/>`
      );
    };
    let m = wall(-250, 12, 0, 50, 4, warm) + wall(48, 220, 0, 50, 4, warm);
    [-224, -186, -146, -106, -64].forEach(
      (x, i) => (m += round(x, 4, [14, 12, 15, 13, 16][i]!, [66, 58, 72, 60, 70][i]!, i)),
    );
    // The gate between two great towers, the lion above it.
    m += poly(a, [v.p(4, 0, 0), v.p(56, 0, 0), v.p(56, 60, 0), v.p(4, 60, 0)], '#dcb287');
    m += teeth(a, v, [4, 0], [56, 0], 60, 4, warm);
    m += holes(a, v, [4, 0], [56, 0], 0, 1, 14, 27, {
      kind: 'round',
      fill: '#2a1a16',
      rim: '#6f4030',
      rw: 1.2,
    });
    const chq: string[] = [];
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 2; j++)
        if ((i + j) % 2)
          chq.push(
            `M${[
              [12 + i * 4, 42 + j * 4],
              [16 + i * 4, 42 + j * 4],
              [16 + i * 4, 46 + j * 4],
              [12 + i * 4, 46 + j * 4],
            ]
              .map(([x, y]) => v.p(x!, y!, 0))
              .map(([x, y]) => `${f(x)} ${f(y)}`)
              .join('L')}Z`,
          );
    m += `<path d="${chq.join('')}" fill="#5a2f28"/>`;
    const [lx, ly] = v.p(30, 32, 0);
    m += a.p.shape(
      `M${f(lx - 8)} ${f(ly)}l1 -4q-1 -4 2 -4h7q1 -3 4 -2q2 1 1 3l-2 2l1 5h-1.6l-1 -4h-6l-1 4z`,
      '#f0cfa0',
      { line: 0.4 },
    );
    m += round(0, 5, 18, 84, 1) + round(62, 5, 19, 88, 3);
    [104, 146, 188].forEach(
      (x, i) => (m += round(x, 4, [15, 17, 15][i]!, [68, 78, 66][i]!, i + 2)),
    );
    // The lower outer wall and its towers, its opening set aside from the gate.
    const z = 44;
    m += wall(-250, 62, z, 20, 2.8, rose) + wall(96, 200, z, 20, 2.8, rose);
    [-206, -158, -110, -62, -14, 34, 66, 94, 138, 180].forEach(
      (x, i) => (m += round(x, z + 2, 9, i === 6 || i === 7 ? 36 : 28, i + 1, true)),
    );
    const [gx, gy] = v.p(80, 0, 54);
    let front = way(a, gx, gy + 1, 7, 224, 46, '#c9cbd4');
    front += folk(a, [
      [262, 226, 25, 0, { pose: 'staff' }],
      [278, 222, 24, 3, {}],
      [150, 232, 26, 1, { pose: 'carry' }],
    ]);
    front += horse(a.p, 206, 229, 30, '#6a4630', {
      rider: { cloth: '#8a2a2a', skin: '#d3a07a', head: 'fur' },
    });
    front += flecks(a, 70, '#ffffff', 1.1);
    return { back, main: m, front, box: [24, 62, 386, 206], tear: [120, 90, 340, 220] };
  },
};

/** Divriği: the mosque and hospital under their stone cones, the great carved portals in spring. */
const divrigi: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(228, 176, 1, 0.52, 0.27, 900);
    const stone = '#e6cf9c';
    let back = sky(a, ['#4d92cc', '#a9d3e0', '#eef0d0'], 120);
    back += clouds(a, 40, 4, '#ffffff', 0.9, 26);
    back += peaks(a, 134, '#a9a58e', [
      [212, 46, 90],
      [404, 44, 60],
    ]);
    back += a.p.shape(
      'M246 142C276 120 292 88 304 72L374 70C384 96 398 124 409 134V150H246Z',
      '#b5ab8c',
      { line: 0.4 },
    );
    back += a.p.shape(
      'M344 71L374 70C384 96 398 124 409 134V150H340C352 124 350 96 344 71Z',
      '#8f8770',
      { line: false },
    );
    // The castle on its crag.
    back +=
      block(a, 338, 73, 62, 11, 5, '#c9b183') +
      merlons(a, 307, 369, 62, 2.4, '#c9b183') +
      block(a, 314, 73, 10, 18, 3, '#d4bd8e') +
      block(a, 344, 73, 12, 22, 3, '#d4bd8e') +
      block(a, 366, 73, 9, 16, 3, '#d4bd8e');
    back +=
      ridge(a, 136, '#8fae5e', 22, 4) + ridge(a, 148, '#7da24e', 14, 5) + ground(a, 154, '#86b04e');
    // The long plain block: the mosque to the left, the hospital to the right.
    const [W, D, H] = [212, 92, 50];
    let m =
      cube(a, v, 0, 0, W + 8, D + 8, -10, 10, '#cdb583') +
      cube(a, v, 0, 0, W, D, 0, H, stone, { cap: '#d8c79c' });
    const [nw, sw, ne]: Spot[] = [
      [-W / 2, D / 2],
      [W / 2, D / 2],
      [-W / 2, -D / 2],
    ];
    const rows = Array.from({ length: 9 }, (_, i) => (i + 1) * 5);
    m +=
      bands(a, v, nw!, sw!, rows, '#92764a', 0.4, 0.45) +
      bands(a, v, ne!, nw!, rows, '#a08556', 0.4, 0.45);
    m +=
      bands(a, v, nw!, sw!, [H - 1.5], '#fff0c8', 1.4, 0.8) +
      bands(a, v, ne!, nw!, [H - 1.5], '#fff0c8', 1.4, 0.8);
    m += holes(a, v, nw!, sw!, 26, 4, 4, 10, { from: 0.08, to: 0.36, rim: '#fff0c8' });
    // Roof lanterns, the eight-sided cone over the prayer niche and the six-sided one of the tomb.
    m += domeOn(a, v, -44, -4, H, 7, 5, 9, stone, '#cbb384', 'cone');
    m += domeOn(a, v, 66, 2, H, 7, 4, 8, stone, '#cbb384', 'cone');
    m += solid(a, v, oval(17, 17, 6, 44, -22), H, oval(17, 17, 6, 44, -22), H + 14, stone);
    m += solid(
      a,
      v,
      oval(18.5, 18.5, 6, 44, -22),
      H + 14,
      oval(0.4, 0.4, 6, 44, -22),
      H + 48,
      '#d9bd84',
    );
    m += solid(a, v, oval(20, 20, 8, 4, -10), H, oval(20, 20, 8, 4, -10), H + 20, stone);
    m += solid(
      a,
      v,
      oval(21.6, 21.6, 8, 4, -10),
      H + 20,
      oval(0.4, 0.4, 8, 4, -10),
      H + 66,
      '#e0c58c',
    );
    // A portal thick with leaves, stars and roundels: (A, B) is its front, h its height.
    const portal = (A: Spot, C: Spot, h: number, s: number) => {
      const len = Math.hypot(C[0] - A[0], C[1] - A[1]);
      const at = (u: number, y: number) => onWall(v, A, C, u, y);
      let o = holes(a, v, A, C, 0, 1, len * 0.86, h * 0.95, {
        kind: 'flat',
        fill: '#d9bb80',
        rim: '#8a6a3c',
      });
      o += holes(a, v, A, C, 0, 1, len * 0.64, h * 0.82, {
        fill: '#c39f62',
        rim: '#fff3cf',
        rw: 1.1,
      });
      o += holes(a, v, A, C, 0, 1, len * 0.5, h * 0.72, {
        fill: '#a88146',
        rim: '#fff3cf',
        rw: 0.8,
      });
      o += holes(a, v, A, C, 0, 1, len * 0.36, h * 0.6, {
        fill: '#8a6636',
        rim: '#f0d9a4',
        rw: 0.8,
      });
      o += holes(a, v, A, C, 0, 1, len * 0.26, h * 0.4, {
        fill: '#2d1c10',
        rim: '#fff3cf',
        rw: 0.8,
      });
      let leaf = '';
      let shade = '';
      for (const side of [-1, 1])
        for (let i = 0; i < 6; i++) {
          const [x, y] = at(len / 2 + side * len * 0.38, h * (0.08 + i * 0.145));
          const t = s * (i % 2 ? 2.1 : 2.9);
          leaf += `M${f(x)} ${f(y + t)}q${f(-t * 1.2)} ${f(-t * 0.4)} ${f(-t * 0.8)} ${f(-t * 1.6)}q${f(t * 0.5)} ${f(-t * 0.1)} ${f(t * 0.8)} ${f(-t * 0.7)}q${f(t * 0.3)} ${f(t * 0.6)} ${f(t * 0.8)} ${f(t * 0.7)}q${f(t * 0.4)} ${f(t * 1.2)} ${f(-t * 0.8)} ${f(t * 1.6)}z`;
          shade += `M${f(x)} ${f(y + t)}v${f(-t * 1.7)}`;
        }
      for (let i = 0; i < 3; i++) {
        const [x, y] = at(len * (0.32 + 0.18 * i), h * (i === 1 ? 0.88 : 0.8));
        const t = s * 2.7;
        leaf +=
          Array.from({ length: 16 }, (_, k) => {
            const an = (k / 16) * Math.PI * 2;
            const q = k % 2 ? t * 0.55 : t;
            return `${k ? 'L' : 'M'}${f(x + Math.cos(an) * q)} ${f(y + Math.sin(an) * q)}`;
          }).join('') + 'Z';
      }
      return o + a.p.shape(leaf, '#fbe9bd', { line: 0.4 }) + a.p.line(shade, '#8a6a3c', 0.5, 0.8);
    };
    // West front: the market portal of the mosque and the crown portal of the hospital.
    m +=
      cube(a, v, -18, D / 2 + 3, 26, 8, 0, 49, stone) +
      portal([-31, D / 2 + 7], [-5, D / 2 + 7], 49, 0.8);
    m +=
      cube(a, v, 70, D / 2 + 4, 34, 10, 0, 60, stone) +
      portal([53, D / 2 + 9], [87, D / 2 + 9], 60, 0.95);
    // The minaret on its round buttress at the corner, and the north portal above the roofline.
    m += tower(a, v, -W / 2 + 2, D / 2 - 2, 0, 11, H + 2, stone, { size: 0, top: '#d8c79c' });
    m += domeOn(a, v, -W / 2 + 2, D / 2 - 2, H + 2, 5.4, 48, 13, stone, '#b9a06c', 'cone');
    const [mx, my] = v.p(-W / 2 + 2, H + 36, D / 2 - 2);
    const mq = v.s(-W / 2, H, D / 2);
    m += drum(a, mx, my, 8.4 * mq, 4, '#d4b980', { k: v.k });
    m +=
      cube(a, v, -W / 2 - 5, -8, 13, 44, 0, 76, stone) +
      portal([-W / 2 - 11.5, -30], [-W / 2 - 11.5, 14], 76, 1.2);
    const front =
      thicket(a, 330, R, 236, 12, '#6f9a44') +
      grove(a, [
        [30, 214, 52, 'round', '#eab6c4'],
        [58, 232, 44, 'round', '#f2cad2'],
        [382, 224, 46, 'round', '#eab6c4'],
        [352, 236, 34, 'round', '#f2cad2'],
      ]) +
      folk(a, [
        [140, 226, 22, 0, { pose: 'book', flip: true }],
        [154, 229, 23, 1, { flip: true }],
        [236, 230, 23, 3, { head: 'veil' }],
        [250, 231, 22, 2, { pose: 'staff', flip: true }],
        [302, 214, 19, 4, { pose: 'offer', flip: true }],
      ]) +
      flecks(a, 26, '#f6d3da', 1.4);
    return { back, main: m, front, box: [94, 34, 366, 216], tear: [130, 60, 330, 230] };
  },
};

/** Gelati: the monastery on its hill above autumn woods, morning mist in the gorge. */
const gelati: MonumentArt = {
  setting: 'caucasus',
  draw: (a) => {
    const v = view(204, 168, 1.1, -0.42, 0.24, 1000);
    const [stone, roof] = ['#ecd7a4', '#6f9f94'];
    let back = sky(a, ['#7fa3c4', '#d3dcd6', '#fbe6bd'], 120);
    back += sunDisc(a, 350, 62, 8, '#fff0c0');
    back += peaks(
      a,
      128,
      '#a3b4c8',
      [
        [60, 74, 84],
        [150, 56, 80],
        [262, 66, 100],
        [380, 52, 84],
      ],
      true,
    );
    back += ridge(a, 126, '#9aa68a', 14, 5) + mist(a, 126, 26, '#fff3dc', 0.7);
    back += ridge(a, 146, '#b08a4a', 16, 5);
    back += thicket(a, L, 130, 152, 15, '#c07a32') + thicket(a, 290, R, 150, 16, '#b8862f');
    back += ground(a, 156, '#a39a55');
    // The academy, low and long, and the wall of the precinct.
    let m = '';
    m +=
      cube(a, v, -132, 6, 78, 26, 0, 22, stone) +
      holes(a, v, [-171, 19], [-93, 19], 5, 6, 6, 12, { kind: 'round' });
    m += gable3(a, v, -132, 6, 82, 32, 22, 15, roof, stone);
    m +=
      cube(a, v, -132, 26, 24, 14, 0, 17, stone) +
      holes(a, v, [-144, 33], [-120, 33], 0, 1, 13, 14, { kind: 'round' }) +
      gable3(a, v, -132, 27, 27, 18, 17, 10, roof, stone, 'z');
    // A cross-shaped church under a drum and a cone, its walls wrapped in blind arches.
    const church = (x: number, z: number, s: number, tall = 1) => {
      const [w, d, h] = [104 * s, 48 * s, 48 * s * tall];
      const aw = 40 * s;
      const td = 84 * s;
      let o =
        cube(a, v, x, z, w + 6, d + 4, 0, 3, darken(stone, 0.1)) +
        cube(a, v, x, z, w, d, 0, h * 0.72, stone);
      const zf = z + d / 2;
      o += holes(a, v, [x - w / 2, zf], [x - aw / 2, zf], 3, 3, 8.4 * s, h * 0.54, {
        kind: 'round',
        fill: '#dfc58c',
        rim: '#8d7142',
      });
      o += holes(a, v, [x + aw / 2, zf], [x + w / 2, zf], 3, 3, 8.4 * s, h * 0.54, {
        kind: 'round',
        fill: '#dfc58c',
        rim: '#8d7142',
      });
      o += holes(a, v, [x - w / 2, zf], [x + w / 2, zf], h * 0.22, 6, 2.6 * s, h * 0.24, {
        kind: 'round',
      });
      o += gable3(a, v, x, z, w + 3, d + 4, h * 0.72, 9 * s, darken(roof, 0.06), stone);
      o += cube(a, v, x, z, w * 0.94, d * 0.52, h * 0.72, h * 0.34, stone);
      o += holes(
        a,
        v,
        [x - w * 0.47, z + d * 0.26],
        [x + w * 0.47, z + d * 0.26],
        h * 0.86,
        6,
        3 * s,
        h * 0.16,
        { kind: 'round' },
      );
      o += gable3(a, v, x, z, w * 0.94 + 3, d * 0.52 + 5, h * 1.06, 11 * s, roof, stone);
      // The arm that crosses, towards the viewer.
      o += cube(a, v, x, z, aw, td * 0.78, 0, h * 1.06, stone);
      const [p, q]: Spot[] = [
        [x - aw / 2, z + td * 0.39],
        [x + aw / 2, z + td * 0.39],
      ];
      o += gable3(a, v, x, z, aw + 3, td * 0.78 + 2, h * 1.06, 13 * s, roof, stone, 'z');
      o += holes(a, v, p!, q!, 3, 3, 10 * s, h * 0.8, {
        kind: 'round',
        fill: '#dfc58c',
        rim: '#8d7142',
      });
      o += holes(a, v, p!, q!, h * 0.36, 3, 3.6 * s, h * 0.3, { kind: 'round' });
      const [qx, qz] = [x + aw / 2, z];
      o += holes(a, v, [qx, qz + td * 0.38], [qx, qz + d / 2 + 1], 3, 1, 8 * s, h * 0.7, {
        kind: 'round',
        fill: 'none',
        rim: '#8d7142',
      });
      o += cube(a, v, x, z, 34 * s, 34 * s, h * 1.06, 10 * s, stone);
      o += domeOn(
        a,
        v,
        x,
        z,
        h * 1.06 + 10 * s,
        15.5 * s,
        34 * s * tall,
        25 * s,
        stone,
        roof,
        'cone',
        { wins: 7, ribs: 5 },
      );
      return o;
    };
    m += church(-46, -52, 0.5);
    m += church(18, 0, 0.94, 1.04);
    // The bell tower with its open pavilion, and the second small church.
    m += church(134, 26, 0.5, 1.1);
    m +=
      cube(a, v, 84, 62, 24, 24, 0, 26, stone) +
      holes(a, v, [72, 74], [96, 74], 0, 1, 12, 19, { kind: 'round' });
    m += cube(a, v, 84, 62, 27, 27, 26, 3, darken(stone, 0.08));
    m += domeOn(a, v, 84, 62, 29, 9.5, 17, 15, stone, roof, 'cone', { wins: 5 });
    let front = '';
    // The precinct wall and the wooded slope below.
    const w0: Spot = [-190, 84];
    const w1: Spot = [150, 104];
    front += poly(
      a,
      [v.p(...at3(w0, -4)), v.p(...at3(w1, -4)), v.p(...at3(w1, 10)), v.p(...at3(w0, 10))],
      '#c9b27e',
    );
    front += teeth(a, v, w0, w1, 9, 2.4, '#d8c391');
    front += folk(a, [
      [138, 188, 17, 0, { cloth: '#2f2a2c', trim: '#2f2a2c', pose: 'book' }],
      [150, 190, 17, 1, { cloth: '#2f2a2c', trim: '#2f2a2c', flip: true }],
      [96, 186, 16, 2, { cloth: '#7a4a2a', pose: 'staff' }],
    ]);
    front += thicket(a, L, R, 214, 17, '#c98a34') + mist(a, 218, 26, '#fff0d4', 0.6);
    front +=
      thicket(a, L, 150, 236, 24, '#a8542a') +
      thicket(a, 270, R, 238, 24, '#c2772c') +
      thicket(a, 130, 300, 246, 20, '#8f7a34');
    front += grove(a, [
      [26, 220, 54, 'cypress'],
      [394, 222, 60, 'cypress'],
      [376, 226, 44, 'cypress'],
    ]);
    return { back, main: m, front, box: [40, 26, 352, 198], tear: [120, 50, 300, 200] };
  },
};
/** Isfahan: the Friday mosque from above, a carpet of small brick domes between its two great ones. */
const isfahanMosque: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(214, 150, 0.95, -0.34, 0.6, 900);
    const brick = '#d9ad74';
    let back = sky(a, ['#6d8fb8', '#d9b98e', '#f7dca6'], 78);
    back += peaks(a, 80, '#b08d84', [
      [70, 34, 80],
      [170, 26, 70],
      [280, 40, 90],
      [380, 30, 70],
    ]);
    back += ridge(a, 82, '#c9a274', 6, 6) + ground(a, 84, '#cda168', 'none');
    // The city round about: flat roofs, small domes, gardens.
    for (let j = 0; j < 6; j++)
      for (let i = 0; i < 15; i++) {
        const [x, y] = [L + 10 + i * 28 + (j % 2) * 13, 92 + j * 13 + j * j * 1.4];
        const s = 0.7 + j * 0.11;
        back += block(
          a,
          x,
          y,
          19 * s,
          rnd(a, 6, 10) * s,
          6 * s,
          ['#d8b180', '#cba06c', '#e0bd8e'][(i + j) % 3]!,
          { line: 0.35 },
        );
        if ((i * 3 + j) % 4 === 0)
          back += cupola(a, x, y - 9 * s, 5 * s, 5 * s, '#d2a976', 'half', { finial: false });
        if ((i + j * 2) % 5 === 2) back += thicket(a, x + 9, x + 20, y + 3, 6 * s, '#7c8a4a');
      }
    const [W, D, H] = [212, 232, 17];
    // The court: x and z of its sides.
    const [c0, c1, d0, d1] = [-42, 42, -34, 48];
    const small = (x0: number, x1: number, z0: number, z1: number): string => {
      let [body, lit, dim] = ['', '', ''];
      const n = Math.round((x1 - x0) / 12.4);
      const m = Math.round((z1 - z0) / 12.4);
      for (let j = 0; j < m; j++)
        for (let i = 0; i < n; i++) {
          const [px, py] = v.p(
            x0 + ((x1 - x0) * (i + 0.5)) / n,
            H,
            z0 + ((z1 - z0) * (j + 0.5)) / m,
          );
          const r = 4.9;
          body += `M${f(px - r)} ${f(py)}C${f(px - r)} ${f(py - 4.6)} ${f(px - r * 0.5)} ${f(py - 6)} ${f(px)} ${f(py - 6.4)}C${f(px + r * 0.5)} ${f(py - 6)} ${f(px + r)} ${f(py - 4.6)} ${f(px + r)} ${f(py)}Q${f(px)} ${f(py + 4.4)} ${f(px - r)} ${f(py)}Z`;
          lit += `M${f(px - r * 0.62)} ${f(py - 1)}Q${f(px - r * 0.6)} ${f(py - 4.4)} ${f(px - r * 0.1)} ${f(py - 5)}`;
          dim += `M${f(px)} ${f(py - 6.4)}C${f(px + r * 0.5)} ${f(py - 6)} ${f(px + r)} ${f(py - 4.6)} ${f(px + r)} ${f(py)}Q${f(px + r * 0.6)} ${f(py + 1.8)} ${f(px + r * 0.1)} ${f(py + 2.2)}Q${f(px + r * 0.8)} ${f(py - 2.4)} ${f(px)} ${f(py - 6.4)}Z`;
        }
      return (
        a.p.shape(body, '#cf9f66', { line: 0.4 }) +
        `<path d="${dim}" fill="#6d4526" opacity="0.5"/>` +
        a.p.line(lit, '#f6d9a6', 1.1, 0.9)
      );
    };
    const strip = (x0: number, x1: number, z0: number, z1: number): string =>
      poly(a, [v.p(x0, H, z0), v.p(x1, H, z0), v.p(x1, H, z1), v.p(x0, H, z1)], '#c4955c', {
        line: false,
      }) + small(x0 + 3, x1 - 3, z0 + 3, z1 - 3);
    let m = cube(a, v, 0, 0, W, D, 0, H, brick, { cap: '#c4955c' });
    m += strip(-W / 2, W / 2, -D / 2, d0);
    m += strip(c1, W / 2, d0, d1);
    // The great southern dome on its square hall.
    const big = (
      x: number,
      z: number,
      w: number,
      h: number,
      r: number,
      dr: number,
      hh: number,
      ribs: number,
    ) =>
      cube(a, v, x, z, w, w, H, h, brick) +
      holes(
        a,
        v,
        [x - w / 2, z + w / 2],
        [x + w / 2, z + w / 2],
        H + h * 0.3,
        3,
        w * 0.17,
        h * 0.5,
        { fill: '#6f4526', rim: '#f0cf98' },
      ) +
      solid(
        a,
        v,
        oval(w * 0.47, w * 0.47, 8, x, z, Math.PI / 8),
        H + h,
        oval(w * 0.45, w * 0.45, 8, x, z, Math.PI / 8),
        H + h + dr * 0.6,
        brick,
      ) +
      domeOn(a, v, x, z, H + h + dr * 0.6, r, dr, hh, brick, '#cc9658', 'tall', { ribs, wins: 9 });
    m += big(0, -78, 48, 22, 21, 8, 34, 7);
    // The court with its two tiers of arches and its pool.
    m += poly(a, [v.p(c0, 0, d0), v.p(c1, 0, d0), v.p(c1, 0, d1), v.p(c0, 0, d1)], '#ecd9ae');
    const tiles: (readonly [number, number, number, number])[] = [];
    for (let i = 1; i < 8; i++) {
      tiles.push([
        ...v.p(c0 + (i * (c1 - c0)) / 8, 0, d0),
        ...v.p(c0 + (i * (c1 - c0)) / 8, 0, d1),
      ]);
      tiles.push([
        ...v.p(c0, 0, d0 + (i * (d1 - d0)) / 8),
        ...v.p(c1, 0, d0 + (i * (d1 - d0)) / 8),
      ]);
    }
    m += strokes(a, tiles, '#b0905c', 0.4, 0.6);
    const tiers = (A: Spot, C: Spot, col: string): string =>
      poly(
        a,
        [v.p(...at3(A, 0)), v.p(...at3(C, 0)), v.p(...at3(C, H + 3)), v.p(...at3(A, H + 3))],
        col,
      ) +
      holes(a, v, A, C, 0.6, 9, 6, 8.4, { fill: '#704727', rim: '#f3d6a2' }) +
      holes(a, v, A, C, 10.6, 9, 6, 7.4, { fill: '#704727', rim: '#f3d6a2' });
    m += tiers([c0, d0], [c1, d0], brick) + tiers([c1, d1], [c1, d0], darken(brick, 0.04));
    const iwan = (A: Spot, C: Spot, h: number, col: string): string => {
      const len = Math.hypot(C[0] - A[0], C[1] - A[1]);
      return (
        poly(a, [v.p(...at3(A, 0)), v.p(...at3(C, 0)), v.p(...at3(C, h)), v.p(...at3(A, h))], col) +
        holes(a, v, A, C, 0, 1, len * 0.72, h * 0.86, {
          fill: '#8d5d33',
          rim: '#3f8f96',
          rw: 1.5,
        }) +
        holes(a, v, A, C, 0, 1, len * 0.56, h * 0.7, { fill: '#5e3a20' }) +
        holes(a, v, A, C, 0, 1, len * 0.24, h * 0.4, { fill: '#2f1c10' })
      );
    };
    m +=
      cube(a, v, c1 + 8, 7, 16, 26, H, 13, brick) +
      iwan([c1 - 0.5, 20], [c1 - 0.5, -6], 30, lighten(brick, 0.04));
    m +=
      cube(a, v, 0, d0 - 9, 40, 18, H, 27, brick) +
      iwan([-20, d0 + 1], [20, d0 + 1], 44, lighten(brick, 0.08));
    const [ox, oy] = v.p(0, 1, 12);
    m += `<ellipse cx="${f(ox)}" cy="${f(oy)}" rx="9" ry="5.2" fill="#e9d3a0" stroke="#5a3e22" stroke-width="0.5"/><ellipse cx="${f(ox)}" cy="${f(oy)}" rx="7" ry="3.8" fill="#5f9aa6"/>`;
    // The near wings hide the foot of the court.
    m += strip(-W / 2, c0, d0, d1) + cube(a, v, c0 - 9, 7, 18, 26, H, 13, brick);
    m += strip(-W / 2, W / 2, d1, D / 2) + cube(a, v, 0, d1 + 8, 32, 16, H, 20, brick);
    m += holes(a, v, [-W / 2, D / 2], [W / 2, D / 2], 0, 15, 6, 10, {
      fill: '#7a5030',
      rim: '#f0cf98',
    });
    m += teeth(a, v, [-W / 2, D / 2], [W / 2, D / 2], H, 2.4, brick);
    m += big(24, 92, 27, 20, 11.4, 6, 23, 5);
    const front =
      town(a, [
        [36, 214, 42, 18, '#cda06a'],
        [82, 230, 44, 16, '#dcb684'],
        [374, 232, 46, 20, '#d2a670'],
        [326, 238, 40, 13, '#dfbc8c'],
      ]) +
      cupola(a, 374, 212, 11, 10, '#c9995f') +
      grove(a, [
        [132, 238, 30, 'round', '#7f8f45'],
        [22, 236, 30, 'cypress'],
        [400, 206, 28, 'cypress'],
      ]) +
      folk(a, [
        [228, 236, 17, 0],
        [240, 237, 17, 1, { flip: true }],
        [204, 237, 17, 3, { pose: 'carry' }],
      ]) +
      (() => {
        const [x, y] = v.p(-20, 0, 26);
        const [x2, y2] = v.p(24, 0, 30);
        return folk(a, [
          [x, y, 9, 0],
          [x + 8, y + 2, 9, 2],
          [x2, y2, 9, 1, { pose: 'book', flip: true }],
        ]);
      })();
    return { back, main: m, front, box: [60, 34, 372, 224], tear: [110, 50, 330, 220] };
  },
};

/** Krak des Chevaliers: clustered towers on their great sloping base, above green spring hills. */
const krak: MonumentArt = {
  setting: 'latin',
  draw: (a) => {
    const v = view(206, 150, 1, 0.36, 0.2, 800);
    const stone = '#ecdcb4';
    let back = sky(a, ['#3f86c8', '#a4d0e6', '#eef2dc'], 170);
    back += clouds(a, 62, 3, '#ffffff', 0.95, 40) + clouds(a, 36, 3, '#ffffff', 0.7, 16);
    for (const [x, y, r] of [
      [318, 86, 17],
      [340, 78, 23],
      [366, 88, 18],
      [392, 92, 14],
    ] as const)
      back += `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" opacity="0.92"/>`;
    back += `<path d="M298 100h112v-14h-100z" fill="#ffffff" opacity="0.92"/>`;
    back +=
      ridge(a, 158, '#a9c3b4', 16, 4) +
      ridge(a, 176, '#93b782', 14, 5) +
      mist(a, 176, 24, '#ffffff', 0.5);
    // The spur it stands on.
    back += a.p.shape(
      `M${L} 214C60 196 70 172 96 162L330 160C356 176 380 196 ${R} 204V${B}H${L}Z`,
      '#8fbb52',
      { line: 0.5 },
    );
    back += a.p.shape(
      `M300 162C340 176 370 198 ${R} 206V${B}H250C290 214 300 190 300 162Z`,
      '#6f9c40',
      { line: false, op: 0.7 },
    );
    // Outline of the outer wall: rounded to the west and north, straight to the south.
    const ringed: Spot[] = (
      [
        [-134, 34],
        [-120, 76],
        [-70, 92],
        [-14, 96],
        [44, 96],
        [104, 90],
        [132, 54],
        [134, -10],
        [100, -60],
        [20, -78],
        [-70, -70],
        [-124, -26],
      ] as Spot[]
    ).reverse();
    const near = ringed.map((s, i) => [s, ringed[(i + 1) % 12]!] as const);
    const wall = (A: Spot, C: Spot, y0: number, y1: number, size: number): string => {
      const l = Math.hypot(C[0] - A[0], C[1] - A[1]);
      const side = ((C[0] - A[0]) * v.n - (C[1] - A[1]) * v.c) / l;
      const c = side > 0 ? darken(stone, side * 0.3) : lighten(stone, -side * 0.06);
      const rows = Array.from(
        { length: Math.round((y1 - y0) / 5) - 1 },
        (_, i) => y0 + (i + 1) * 5,
      );
      return (
        poly(
          a,
          [v.p(...at3(A, y0)), v.p(...at3(C, y0)), v.p(...at3(C, y1)), v.p(...at3(A, y1))],
          c,
        ) +
        bands(a, v, A, C, rows, '#8a744a', 0.4, 0.4) +
        teeth(a, v, A, C, y1, size, c)
      );
    };
    const isFar = ([A, C]: readonly [Spot, Spot]) => (A[0] - C[0]) * v.c + (A[1] - C[1]) * v.n < 0;
    let m = '';
    for (const e of near)
      if (isFar(e)) m += wall(e[1], e[0], 0, 26, 3) + tower(a, v, ...e[0], 0, 10, 32, stone);
    // Bare ground and the long basin between the rings.
    m += poly(
      a,
      ringed.map((s) => v.p(...at3(s, 1))),
      '#b7b377',
    );
    m += poly(a, [v.p(-74, 2, 66), v.p(40, 2, 70), v.p(40, 2, 84), v.p(-74, 2, 80)], '#4f8f9e');
    // The inner ward: the sloping base, its walls and its round towers.
    const foot = oval(98, 62, 28, 6, -6);
    const lip = oval(80, 42, 28, 6, -6);
    m +=
      tower(a, v, 60, -46, 20, 15, 74, stone, { slits: 2 }) +
      tower(a, v, -40, -44, 20, 14, 70, stone, { slits: 2 });
    m += solid(a, v, foot, 0, lip, 58, '#f1e2ba', { line: false, cap: '#cbb98a' });
    const seams: (readonly [number, number, number, number])[] = [];
    foot.forEach((s, i) => {
      const [t, s2, t2] = [lip[i]!, foot[(i + 1) % 28]!, lip[(i + 1) % 28]!];
      if ((s[1] + 6) * v.c - (s[0] - 6) * v.n < -4) return;
      for (let j = 1; j < 9; j++) {
        const k = j / 9;
        const g = (p: Spot, q: Spot) =>
          v.p(p[0] + (q[0] - p[0]) * k, 58 * k, p[1] + (q[1] - p[1]) * k);
        seams.push([...g(s, t), ...g(s2, t2)]);
      }
    });
    m += strokes(a, seams, '#9a8252', 0.45, 0.5);
    const crown = oval(78, 40, 12, 6, -6, 0.2);
    crown.forEach((s, i) => {
      const e = [s, crown[(i + 1) % 12]!] as const;
      if (isFar(e)) m += wall(e[1], e[0], 56, 80, 3);
    });
    m +=
      cube(a, v, 8, -12, 74, 26, 58, 28, stone) +
      holes(a, v, [-29, 1], [45, 1], 66, 6, 5, 13, { rim: '#fff3cf' });
    m +=
      cube(a, v, 46, -14, 22, 22, 58, 44, stone) +
      teeth(a, v, [35, -3], [57, -3], 102, 4, darken(stone, 0.12)) +
      teeth(a, v, [35, -25], [35, -3], 102, 4, stone);
    crown.forEach((s, i) => {
      const e = [s, crown[(i + 1) % 12]!] as const;
      if (!isFar(e)) m += wall(e[1], e[0], 56, 80, 3);
    });
    for (const [x, z, r, h] of [
      [84, 6, 14, 70],
      [-66, 6, 14, 66],
      [54, 28, 16, 78],
      [-30, 32, 17, 82],
      [14, 36, 18, 90],
    ] as const) {
      m += tower(a, v, x, z, 14, r * 1.28, 44, '#f1e2ba', { rTop: r, size: 0 });
      m += tower(a, v, x, z, 56, r, h - 40, stone, { size: 4, slits: 3 });
    }
    // The near outer wall and its half-round towers; the aqueduct comes in from the right.
    for (const e of [...near].reverse()) if (!isFar(e)) m += wall(e[1], e[0], -4, 26, 3);
    for (const [x, z, r] of [
      [-134, 34, 11],
      [132, 54, 11],
      [-120, 76, 11],
      [104, 90, 12],
      [-70, 92, 11],
      [44, 96, 12],
      [-14, 96, 13],
    ] as const)
      m += tower(a, v, x, z, -6, r, 40, stone, { slits: 2, size: 3.4 });
    m +=
      cube(a, v, 14, 100, 24, 18, -6, 46, stone) +
      holes(a, v, [2, 109], [26, 109], -4, 1, 9, 19, { fill: '#2f2114', rim: '#fff3cf' }) +
      teeth(a, v, [2, 109], [26, 109], 40, 4, darken(stone, 0.06)) +
      teeth(a, v, [2, 91], [2, 109], 40, 4, stone);
    let front = '';
    for (let i = 0; i < 4; i++) {
      const [x, y] = [352 + i * 16, 190 + i * 3];
      front +=
        block(a, x, y + 12 + i, 17, 24 + i * 1.5, 0, '#dcc794') +
        `<path d="${archPath(x, y + 13 + i, 10, 17)}" fill="#86ad4c"/>`;
    }
    front +=
      thicket(a, L, 96, 226, 15, '#5f8a3a') +
      thicket(a, 340, R, 236, 15, '#5f8a3a') +
      thicket(a, 110, 160, 204, 7, '#6b9440');
    front += grove(a, [
      [30, 212, 36, 'round'],
      [58, 218, 40, 'cypress'],
      [388, 232, 40, 'round'],
    ]);
    const flock = (x: number, y: number) => sheep(a.p, x, y, 9);
    front +=
      flock(180, 222) + flock(194, 226) + flock(208, 221) + flock(222, 228) + flock(168, 228);
    front += folk(a, [
      [244, 230, 22, 5, { pose: 'staff', flip: true }],
      [292, 222, 19, 0, { pose: 'spear' }],
      [304, 224, 19, 3, {}],
    ]);
    front += bird(a.p, 96, 60, 5) + bird(a.p, 112, 52, 4);
    const [fx, fy] = v.p(46, 104, -14);
    const life =
      a.p.line(`M${f(fx)} ${f(fy)}v-20`, '#5a3e22', 1) +
      a.p.shape(`M${f(fx)} ${f(fy - 20)}l16 2l-4 3.4l4 3.6l-16 2z`, '#2c2a30', { line: 0.4 });
    return { back, main: m, front, life, box: [66, 34, 354, 194], tear: [180, 34, 320, 170] };
  },
};

/** Baghdad: the Mustansiriya, its tall portal and four-iwan court, on the Tigris at sunrise. */
const mustansiriya: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(208, 164, 0.93, 0.3, 0.55, 900);
    const brick = '#dcb27a';
    let back = sky(a, ['#7f86b8', '#e3a79c', '#fbd9a2'], 74);
    back += sunDisc(a, 322, 64, 9, '#ffe0a0') + clouds(a, 38, 4, '#f7c3ae', 0.6, 20);
    // The far bank: palms, houses, a dome and a minaret.
    back += thicket(a, L, R, 76, 7, '#6f7a4e');
    back += town(
      a,
      Array.from(
        { length: 12 },
        (_, i) => [30 + i * 33, 78, 22, 6 + ((i * 5) % 7), '#cfa277'] as const,
      ),
    );
    back +=
      drum(a, 118, 74, 3.4, 30, '#c9965f', { rxTop: 2.4 }) +
      cupola(a, 118, 44, 2.6, 4, '#c9965f') +
      cupola(a, 146, 68, 11, 12, '#c08f5e');
    back += grove(a, [
      [60, 78, 26, 'palm'],
      [76, 79, 20, 'palm'],
      [226, 78, 28, 'palm'],
      [244, 79, 22, 'palm'],
      [366, 79, 30, 'palm'],
      [390, 78, 22, 'palm'],
    ]);
    back += waters(a, 78, 124, '#7a93a8', 322);
    // Boats: a sailing barge and round pitched tubs.
    const barge = (x: number, y: number, s: number) =>
      a.p.line(`M${x} ${y}v${f(-24 * s)}`, '#5a3e22', 1) +
      a.p.shape(
        `M${x} ${f(y - 23 * s)}Q${f(x + 15 * s)} ${f(y - 14 * s)} ${f(x + 14 * s)} ${f(y - 4 * s)}H${x}Z`,
        '#f3e6c8',
      ) +
      a.p.shape(
        `M${f(x - 15 * s)} ${f(y - 4 * s)}Q${x} ${f(y - 1 * s)} ${f(x + 17 * s)} ${f(y - 5 * s)}Q${f(x + 12 * s)} ${f(y + 3 * s)} ${x} ${f(y + 3 * s)}Q${f(x - 12 * s)} ${f(y + 3 * s)} ${f(x - 15 * s)} ${f(y - 4 * s)}Z`,
        '#7a4f2c',
      );
    const tub = (x: number, y: number) =>
      folk(a, [[x, y + 1, 13, 1, { pose: 'staff' }]]) +
      a.p.shape(
        `M${x - 8} ${y - 4}Q${x} ${y - 1} ${x + 8} ${y - 4}Q${x + 7} ${y + 3} ${x} ${y + 3}Q${x - 7} ${y + 3} ${x - 8} ${y - 4}Z`,
        '#4f3a28',
      );
    back += barge(52, 106, 1) + barge(390, 100, 0.8) + tub(28, 126) + tub(96, 100);
    back += ground(a, 122, '#c9a26a', 'none');
    const [W, D, H] = [292, 152, 26];
    const [c0, c1, d0, d1] = [-96, 96, -44, 42];
    let m = cube(a, v, 0, 0, W, D, 0, H, brick, { cap: '#d2aa74' });
    m += poly(a, [v.p(c0, 0, d0), v.p(c1, 0, d0), v.p(c1, 0, d1), v.p(c0, 0, d1)], '#efdcb2');
    const tiers = (A: Spot, C: Spot, n: number, col: string): string =>
      poly(
        a,
        [v.p(...at3(A, 0)), v.p(...at3(C, 0)), v.p(...at3(C, H + 2)), v.p(...at3(A, H + 2))],
        col,
      ) +
      holes(a, v, A, C, 0.6, n, 6.4, 11, { fill: '#6f4527', rim: '#f7dcab' }) +
      holes(a, v, A, C, 14, n, 6.4, 10, { fill: '#6f4527', rim: '#f7dcab' });
    m += tiers([c0, d0], [c1, d0], 17, lighten(brick, 0.05)) + tiers([c1, d1], [c1, d0], 5, brick);
    const iwan = (A: Spot, C: Spot, h: number): string => {
      const len = Math.hypot(C[0] - A[0], C[1] - A[1]);
      return (
        poly(
          a,
          [v.p(...at3(A, 0)), v.p(...at3(C, 0)), v.p(...at3(C, h)), v.p(...at3(A, h))],
          lighten(brick, 0.1),
        ) +
        holes(a, v, A, C, 0, 1, len * 0.7, h * 0.88, { fill: '#9b6b3c', rim: '#fbe6bb', rw: 0.8 }) +
        holes(a, v, A, C, 0, 1, len * 0.46, h * 0.62, { fill: '#4f2f1a' })
      );
    };
    m += cube(a, v, 0, d0 - 7, 32, 14, H, 11, brick) + iwan([-16, d0 + 0.5], [16, d0 + 0.5], 38);
    m += cube(a, v, c1 + 7, -1, 14, 22, H, 9, brick) + iwan([c1 - 0.5, 10], [c1 - 0.5, -12], 36);
    const pool = [v.p(-30, 0.5, -8), v.p(30, 0.5, -8), v.p(30, 0.5, 8), v.p(-30, 0.5, 8)];
    m += poly(a, pool, '#5f97a6', { line: 1 });
    const [t1, t2] = [v.p(-58, 0, 2), v.p(56, 0, 2)];
    m += grove(a, [
      [...t1, 26, 'palm'],
      [...t2, 24, 'palm'],
    ]);
    // The near wing, its roof hiding the foot of the court.
    m += poly(
      a,
      [v.p(-W / 2, H, d1), v.p(W / 2, H, d1), v.p(W / 2, H, D / 2), v.p(-W / 2, H, D / 2)],
      '#d2aa74',
      { line: false },
    );
    m += poly(
      a,
      [v.p(-W / 2, H, d0), v.p(c0, H, d0), v.p(c0, H, d1), v.p(-W / 2, H, d1)],
      '#d2aa74',
      { line: false },
    );
    m += strokes(
      a,
      [
        [...v.p(c0, H, d0), ...v.p(c0, H, d1)],
        [...v.p(c0, H, d1), ...v.p(c1, H, d1)],
      ],
      '#7a5530',
      0.6,
      0.9,
    );
    m += cube(a, v, c0 - 7, -1, 14, 24, H, 10, brick);
    m += cube(a, v, 0, d1 + 7, 32, 12, H, 10, brick);
    const [A, C, E]: Spot[] = [
      [-W / 2, D / 2],
      [W / 2, D / 2],
      [-W / 2, -D / 2],
    ];
    m +=
      holes(a, v, A!, C!, 2, 22, 7.4, 15, { fill: '#c69a62', rim: '#93683a' }) +
      holes(a, v, E!, A!, 2, 8, 7.4, 15, { fill: '#d2a66c', rim: '#93683a' });
    for (const y of [20, 24.6])
      m +=
        bands(a, v, A!, C!, [y], '#93683a', 0.8, 0.9) +
        bands(a, v, E!, A!, [y], '#93683a', 0.8, 0.9);
    // The band of writing, told only by its rhythm.
    let script = '';
    for (let i = 0; i < 74; i++) {
      const [x, y] = onWall(v, A!, C!, 3 + i * 3.86, 21);
      if (Math.abs(i - 37) > 6)
        script += `M${f(x)} ${f(y)}v${f(-1.4 - ((i * 7) % 4) * 0.45)}m0.4 1.2q1 0.6 1.7 -0.2`;
    }
    m +=
      a.p.line(script, '#7d5128', 0.6, 0.9) +
      teeth(a, v, A!, C!, H, 2.6, brick) +
      teeth(a, v, E!, A!, H, 2.6, lighten(brick, 0.06));
    // The portal.
    const pz = D / 2 + 9;
    m += cube(a, v, 0, D / 2 + 1, 46, 16, 0, 58, lighten(brick, 0.06));
    const [P, Q]: Spot[] = [
      [-23, pz],
      [23, pz],
    ];
    m += holes(a, v, P!, Q!, 0, 1, 40, 54, {
      kind: 'flat',
      fill: '#d5a869',
      rim: '#8a5f34',
      rw: 0.9,
    });
    m += holes(a, v, P!, Q!, 0, 1, 27, 46, { fill: '#a87745', rim: '#fbe6bb', rw: 1 });
    for (let j = 0; j < 4; j++)
      m += holes(a, v, P!, Q!, 27 + j * 4, 6 - j, 3.2, 4.4, {
        fill: '#7d5128',
        rim: '#f0cf98',
        from: 0.24 + j * 0.05,
        to: 0.76 - j * 0.05,
      });
    m += holes(a, v, P!, Q!, 0, 1, 12, 22, { fill: '#2f1c10', rim: '#fbe6bb' });
    const stars8: (readonly [number, number, number, number])[] = [];
    for (let i = 0; i < 9; i++)
      for (const u of [4.6, 41.4]) {
        const [x, y] = onWall(v, P!, Q!, u, 4 + i * 5.2);
        stars8.push(
          [x - 2, y, x + 2, y],
          [x, y - 2, x, y + 2],
          [x - 1.4, y - 1.4, x + 1.4, y + 1.4],
          [x - 1.4, y + 1.4, x + 1.4, y - 1.4],
        );
      }
    m +=
      strokes(a, stars8, '#fbe6bb', 0.6, 0.95) +
      teeth(a, v, P!, Q!, 58, 3, lighten(brick, 0.06), true);
    const front =
      grove(a, [
        [30, 226, 70, 'palm'],
        [48, 234, 52, 'palm'],
        [392, 230, 78, 'palm'],
        [372, 236, 54, 'palm'],
      ]) +
      thicket(a, 356, R, 238, 9, '#6f8a48') +
      folk(a, [
        [262, 224, 22, 0, { pose: 'book', flip: true }],
        [276, 226, 23, 1, { flip: true }],
        [170, 230, 22, 2, { pose: 'book' }],
        [182, 232, 23, 3, { pose: 'staff', flip: true }],
        [112, 226, 21, 4, { pose: 'carry' }],
        [320, 232, 22, 5, { pose: 'book', flip: true }],
      ]);
    return { back, main: m, front, box: [54, 88, 360, 222], tear: [180, 90, 340, 210] };
  },
};

/** Persepolis: tall columns and doorways on the great terrace, after sunset. */
const persepolis: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(210, 178, 1, 0.24, 0.17, 760);
    const stone = '#b9a48c';
    let back = sky(a, ['#2b2f66', '#7a4f86', '#dd7f6c', '#f8c07c'], 168);
    back +=
      stars(a, 30, 64) + sunDisc(a, 74, 158, 11, '#ffd58a') + clouds(a, 92, 5, '#e98f7a', 0.55, 34);
    back +=
      peaks(a, 170, '#5d4560', [
        [330, 74, 130],
        [404, 60, 80],
        [250, 48, 90],
      ]) + ridge(a, 170, '#7a5a62', 8, 6);
    back += ground(a, 172, '#8d6c56', 'sand');
    const [W, H] = [352, 26];
    let m = cube(a, v, 0, 0, W, 96, 0, H, stone, { cap: '#a58c74' });
    const [A, C]: Spot[] = [
      [-W / 2, 48],
      [W / 2, 48],
    ];
    m += bands(a, v, A!, C!, [6, 12, 19], '#5b4538', 0.5, 0.7);
    const joints: (readonly [number, number, number, number])[] = [];
    for (let i = 0; i < 44; i++)
      for (let j = 0; j < 4; j++) {
        const u = 4 + i * 8 + (j % 2) * 4 + ((i * 5) % 3);
        joints.push([
          ...onWall(v, A!, C!, Math.min(u, W - 1), [0, 6, 12, 19][j]!),
          ...onWall(v, A!, C!, Math.min(u, W - 1), [6, 12, 19, 26][j]!),
        ]);
      }
    m += strokes(a, joints, '#5b4538', 0.45, 0.5);
    // A fluted column, whole or broken, with a double-headed capital on some.
    const column = (x: number, z: number, h: number, head: boolean): string => {
      const [px, py] = v.p(x, H, z);
      const q = v.s(x, H, z);
      const [w, hh] = [2.7 * q, h * q];
      let o =
        drum(a, px, py + 1, w * 1.7, 2 * q, stone, { k: 0.24 }) +
        a.p.shape(
          `M${f(px - w * 1.5)} ${f(py - 2 * q)}Q${f(px - w * 1.3)} ${f(py - 6 * q)} ${f(px - w)} ${f(py - 6.6 * q)}H${f(px + w)}Q${f(px + w * 1.3)} ${f(py - 6 * q)} ${f(px + w * 1.5)} ${f(py - 2 * q)}Z`,
          lighten(stone, 0.1),
          { line: 0.4 },
        );
      o += poly(
        a,
        [
          [px - w, py - 6 * q],
          [px + w, py - 6 * q],
          [px + w * 0.8, py - hh],
          [px - w * 0.8, py - hh - (head ? 0 : 2)],
        ],
        '#c9b49a',
        { line: 0.45 },
      );
      o += strokes(
        a,
        [-0.45, 0, 0.45].map((t) => [px + t * w, py - 7 * q, px + t * w * 0.8, py - hh] as const),
        '#5b4538',
        0.45,
        0.7,
      );
      o += `<path d="M${f(px - w * 0.9)} ${f(py - 7 * q)}L${f(px - w * 0.7)} ${f(py - hh)}" stroke="#ffd9a4" stroke-width="0.9" opacity="0.8"/>`;
      if (!head) return o;
      const t = py - hh;
      o +=
        block(a, px, t, w * 1.9, 5 * q, 0, '#c9b49a', { line: 0.4 }) +
        strokes(a, [[px - w, t - 3 * q, px + w, t - 3 * q]], '#5b4538', 0.5, 0.8);
      const bull = (d: number) =>
        `M${f(px)} ${f(t - 5 * q)}h${f(d * 3.4 * q)}l${f(d * 1 * q)} ${f(-3 * q)}l${f(d * 1.8 * q)} ${f(-0.6 * q)}l${f(-d * 0.4 * q)} ${f(-2.6 * q)}l${f(-d * 1.4 * q)} ${f(-1.4 * q)}l${f(-d * 0.6 * q)} ${f(-1.4 * q)}l${f(-d * 0.8 * q)} ${f(1.6 * q)}q${f(-d * 1 * q)} ${f(3.2 * q)} ${f(-d * 3 * q)} ${f(3.2 * q)}z`;
      return o + a.p.shape(bull(1) + bull(-1), '#d6c1a4', { line: 0.45 });
    };
    // The gate with its carved bulls, to the left.
    const pier = (x: number, z: number): string => {
      let o =
        cube(a, v, x, z, 13, 22, H, 44, '#bda78d') + cube(a, v, x, z, 16, 25, H + 44, 4, '#c9b49a');
      // The winged bull steps out of the stone: legs, broad chest, curled mane, crowned head.
      const [px, py] = v.p(x, H, z + 13);
      const c = '#d9c6aa';
      for (const d of [-1, 1])
        o += a.p.shape(
          `M${f(px + d * 3)} ${f(py - 26)}q${f(d * 7)} -2 ${f(d * 8)} -13q${f(-d * 5)} 0 ${f(-d * 9)} 7z`,
          lighten(c, 0.1),
          { line: 0.45 },
        );
      o += a.p.shape(
        `M${f(px - 5.4)} ${f(py)}v-15q-1.6 -9 1.4 -13h8q3 4 1.4 13v15h-4.2v-12h-2.4v12z`,
        c,
        { line: 0.5 },
      );
      o += a.p.shape(
        `M${f(px - 3.4)} ${f(py - 21)}q-1 -9 0 -13h6.8q1 4 0 13q-3.4 3 -6.8 0z`,
        darken(c, 0.12),
        { line: 0.4 },
      );
      o += a.p.shape(
        `M${f(px - 3)} ${f(py - 28)}v-7h6v7q-3 3 -6 0zM${f(px - 3.6)} ${f(py - 35)}l0.6 -5h6l0.6 5z`,
        lighten(c, 0.12),
        { line: 0.45 },
      );
      return (
        o +
        strokes(
          a,
          [18, 20.5, 23].map((y) => [px - 3, py - y, px + 3, py - y] as const),
          '#7a6450',
          0.5,
          0.8,
        )
      );
    };
    m +=
      pier(-106, -22) + column(-88, -26, 60, false) + column(-72, -30, 74, true) + pier(-52, -22);
    // The great audience hall: the few that still stand, and stumps.
    [
      [-14, -34, 82, 1],
      [16, -34, 34, 0],
      [44, -36, 86, 1],
      [74, -36, 80, 0],
      [104, -36, 88, 1],
    ].forEach(([x, z, h, k]) => (m += column(x!, z!, h!, !!k)));
    [
      [-14, -4, 12, 0],
      [16, -4, 84, 1],
      [44, -6, 58, 0],
      [74, -6, 10, 0],
    ].forEach(([x, z, h, k]) => (m += column(x!, z!, h!, !!k)));
    // Doorways of a lesser palace, standing alone.
    const frame3 = (x: number, z: number, w: number, h: number): string =>
      cube(a, v, x - w / 2, z, 5, 9, H, h, '#a8937b') +
      cube(a, v, x + w / 2, z, 5, 9, H, h, '#a8937b') +
      cube(a, v, x, z, w + 9, 10, H + h, 5, '#b9a48c');
    m +=
      frame3(112, 6, 13, 26) +
      frame3(140, 2, 13, 28) +
      frame3(126, 26, 14, 28) +
      frame3(156, 24, 12, 26);
    // The double stairway against the terrace.
    const flight = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      y0: number,
      y1: number,
      c: string,
    ): string => {
      let o = poly(a, [v.p(x0, 0, z1), v.p(x1, 0, z1), v.p(x1, y1, z1), v.p(x0, y0, z1)], c);
      const n = 20;
      const l: (readonly [number, number, number, number])[] = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const [x, y] = [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
        l.push([...v.p(x, y, z1), ...v.p(x, y, z0)]);
      }
      o += poly(a, [v.p(x0, y0, z1), v.p(x1, y1, z1), v.p(x1, y1, z0), v.p(x0, y0, z0)], '#e6d2b2');
      return o + strokes(a, l, '#5b4538', 0.5, 0.8);
    };
    m += flight(-146, -80, 48, 62, 13, 26, '#a18b73') + flight(-14, -80, 48, 62, 13, 26, '#a18b73');
    m += flight(-80, -146, 62, 78, 0, 13, '#8f7963') + flight(-80, -14, 62, 78, 0, 13, '#8f7963');
    // Fallen drums.
    let front = '';
    for (const [x, y, s] of [
      [196, 220, 1],
      [214, 226, 1.2],
      [330, 222, 1.1],
    ] as const)
      front +=
        block(a, x, y, 13 * s, 7 * s, 3, '#a28c75') +
        strokes(
          a,
          [
            [x - 6 * s, y - 2.4 * s, x + 6 * s, y - 2.4 * s],
            [x - 6 * s, y - 4.8 * s, x + 6 * s, y - 4.8 * s],
          ],
          '#5b4538',
          0.5,
          0.7,
        );
    front += folk(a, [
      [252, 230, 25, 0, { pose: 'raise' }],
      [268, 232, 25, 1, { pose: 'lantern' }],
      [282, 234, 24, 4, { flip: true }],
    ]);
    front +=
      horse(a.p, 366, 232, 26, '#4a3228', { flip: true, cloth: '#a8352b' }) +
      horse(a.p, 60, 232, 26, '#7a5236', { cloth: '#2f4f9a' });
    const life =
      glow(a, 276, 222, 26, '#ffc46a', 0.6) +
      folk(a, [
        [...v.p(-58, 5, 70), 14, 2, { flip: true }],
        [...v.p(-110, 7, 70), 14, 5, { pose: 'staff' }],
        [...v.p(-92, 23, 55), 13, 3],
      ]);
    return { back, main: m, front, life, box: [36, 52, 386, 214], tear: [170, 60, 330, 190] };
  },
};

/** Petra: the Treasury in its rose cliff, seen from the shade of the narrow gorge. */
const petra: MonumentArt = {
  setting: 'egypt',
  draw: (a) => {
    const [rose, pale] = ['#d98a68', '#f0b48e'];
    let back = sky(a, ['#4f9ad4', '#bfe0e8'], 60);
    // The lit cliff.
    back += poly(
      a,
      [
        [90, B],
        [96, 26],
        [120, L],
        [330, L],
        [340, 30],
        [350, B],
      ],
      '#cf7c5c',
      { line: false },
    );
    const vein: string[] = [];
    for (let i = 0; i < 26; i++) {
      const y = 18 + i * 8.4;
      vein.push(
        `M88 ${f(y + rnd(a, -3, 3))}C150 ${f(y + rnd(a, -9, 9))} 270 ${f(y + rnd(a, -9, 9))} 352 ${f(y + rnd(a, -3, 3))}`,
      );
    }
    back +=
      a.p.line(vein.filter((_, i) => i % 2 === 0).join(''), '#a85540', 1.6, 0.4) +
      a.p.line(vein.filter((_, i) => i % 2).join(''), '#f4c3a0', 1.2, 0.45);
    back += poly(
      a,
      [
        [90, B],
        [98, 214],
        [340, 212],
        [350, B],
      ],
      '#e2ae84',
      { line: false },
    );
    // The hollow cut back into the cliff, with its shadow from the right.
    const [x0, x1, top, foot] = [142, 290, 26, 214];
    const X = 216;
    let m = poly(
      a,
      [
        [x0 - 8, foot + 2],
        [x0 - 5, top + 6],
        [x0 + 4, top - 6],
        [x1 - 4, top - 6],
        [x1 + 5, top + 6],
        [x1 + 8, foot + 2],
      ],
      '#a85a44',
    );
    m += poly(
      a,
      [
        [x0, foot],
        [x0, top],
        [x1, top],
        [x1, foot],
      ],
      rose,
      { line: 0.4 },
    );
    m += poly(
      a,
      [
        [x1, foot],
        [x1, top],
        [x1 - 5, top],
        [x1 - 9, foot],
      ],
      '#8f4636',
      { line: false },
    );
    const column = (x: number, y: number, h: number, w: number): string =>
      drum(a, x, y, w * 0.72, 2.4, pale, { k: 0.2 }) +
      drum(a, x, y - 2.4, w * 0.5, h - 9, pale, { k: 0.2, rxTop: w * 0.43 }) +
      a.p.shape(
        `M${f(x - w * 0.45)} ${f(y - h + 7)}q${f(-w * 0.1)} -4 ${f(-w * 0.34)} -6.4h${f(w * 1.58)}q${f(-w * 0.24)} 2.4 ${f(-w * 0.34)} 6.4z`,
        lighten(pale, 0.12),
        { line: 0.4 },
      ) +
      a.p.line(
        `M${f(x - w * 0.3)} ${f(y - h + 5)}l${f(w * 0.2)} -3l${f(w * 0.2)} 3l${f(w * 0.2)} -3`,
        '#a85a44',
        0.5,
      );
    const entab = (x: number, y: number, w: number, h: number): string =>
      block(a, x, y, w, h * 0.46, 0, pale) +
      block(a, x, y - h * 0.46, w - 1, h * 0.32, 0, rose) +
      block(a, x, y - h * 0.78, w + 5, h * 0.22, 0, lighten(pale, 0.15)) +
      a.p.line(
        Array.from(
          { length: Math.round(w / 5) },
          (_, i) => `M${f(x - w / 2 + 2.5 + i * 5)} ${f(y - h * 0.52)}q1.5 -2 3 0`,
        ).join(''),
        '#fbe0c4',
        0.7,
      );
    // Lower storey: the porch with its dark doorway.
    m += `<rect x="178" y="130" width="76" height="${foot - 134}" fill="#7c3a2c"/>`;
    m += poly(
      a,
      [
        [178, foot],
        [186, 206],
        [246, 206],
        [254, foot],
      ],
      '#c98062',
      { line: false },
    );
    m += `<path d="${archPath(X, 208, 21, 56, 'flat')}" fill="#24100c" stroke="#f0b48e" stroke-width="2.2"/>`;
    m += `<path d="${archPath(192, 207, 8, 26, 'flat')}${archPath(240, 207, 8, 26, 'flat')}" fill="#3a1a14" stroke="#e0a07c" stroke-width="1"/>`;
    // Weathered reliefs of riders between the outer columns, no more than their shapes.
    for (const [x, d] of [
      [165, 1],
      [267, -1],
    ] as const)
      m +=
        a.p.shape(`M${x - 6} 188l2 -16q-3 -10 2 -17q3 -6 6 0q4 6 2 15l3 18z`, darken(rose, 0.12), {
          line: 0.4,
          op: 0.85,
        }) + a.p.line(`M${x + d * 4} 168q${d * 5} -4 ${d * 4} -10`, '#a85a44', 1);
    for (const x of [151, 178, 201, 231, 254, 281]) m += column(x, foot, 84, 9);
    m += entab(X, 131, 146, 13);
    m +=
      poly(
        a,
        [
          [172, 118],
          [260, 118],
          [X, 99],
        ],
        rose,
      ) +
      poly(
        a,
        [
          [180, 116.4],
          [252, 116.4],
          [X, 101.8],
        ],
        '#c4704f',
      ) +
      `<circle cx="216" cy="108.4" r="2.6" fill="#fbd6b4"/>`;
    m +=
      block(a, X, 101, 146, 3, 0, pale) +
      block(a, 155, 117, 22, 15, 0, rose) +
      block(a, 277, 117, 22, 15, 0, rose);
    // Upper storey: two halves of a broken gable, the round pavilion between them.
    for (const s of [-1, 1]) {
      const xx = X + s * 52;
      m += `<rect x="${xx - 21}" y="54" width="42" height="44" fill="#b4624a"/>`;
      m +=
        `<path d="${archPath(xx, 97, 12, 27)}" fill="#8f4636"/>` +
        a.p.shape(`M${xx - 4} 96l1 -11q-2 -6 3 -9q5 3 3 9l1 11z`, pale, { line: 0.35 });
      m += column(xx - 16, 98, 46, 6) + column(xx + 16, 98, 46, 6);
      m += entab(xx, 53, 42, 8);
      m +=
        poly(
          a,
          [
            [xx - s * 22, 45],
            [xx + s * 23, 45],
            [xx - s * 22, 31],
          ],
          rose,
        ) +
        poly(
          a,
          [
            [xx - s * 20, 43.6],
            [xx + s * 16, 43.6],
            [xx - s * 20, 33.6],
          ],
          '#c4704f',
          { line: 0.4 },
        );
    }
    m += `<rect x="${X - 29}" y="42" width="58" height="56" fill="#7c3a2c"/>`;
    m +=
      drum(a, X, 97, 13, 42, '#c4704f', { k: 0.18 }) +
      `<path d="${archPath(X, 97, 11, 32)}" fill="#8f4636"/>` +
      a.p.shape(`M${X - 5} 96l1 -14q-3 -7 4 -11q7 4 4 11l1 14z`, pale, { line: 0.35 });
    for (const x of [-16, -6.6, 6.6, 16])
      m += column(X + x, 98 + (Math.abs(x) < 10 ? 1.4 : 0), 45, 5.6);
    m += drum(a, X, 53, 20, 6, pale, { k: 0.2 });
    m += a.p.shape(
      `M${X - 20} 47Q${X - 7} 42 ${X - 3.4} 31H${X + 3.4}Q${X + 7} 42 ${X + 20} 47Q${X} 51 ${X - 20} 47Z`,
      rose,
    );
    m += a.p.shape(
      `M${X - 3} 31q-3 -1 -2 -3h10q1 2 -2 3zM${X - 4} 28q-4 -6 1 -9q-1 -2 0 -3h6q1 1 0 3q5 3 1 9z`,
      lighten(pale, 0.12),
      { line: 0.45 },
    );
    // The dark walls of the gorge to either side.
    const gorge = (pts: string, col: string) => a.p.shape(pts, col, { line: 0.6 });
    let front =
      gorge(`M${L} ${T}H118C104 40 132 74 112 108C98 140 126 168 116 ${B}H${L}Z`, '#5a2f2c') +
      gorge(`M${L} ${T}H86C74 52 98 88 80 126C66 164 90 190 78 ${B}H${L}Z`, '#40211f');
    front +=
      gorge(`M${R} ${T}H318C334 44 306 80 326 116C340 150 312 180 326 ${B}H${R}Z`, '#6e3a30') +
      gorge(`M${R} ${T}H352C364 60 338 96 356 136C370 176 346 200 358 ${B}H${R}Z`, '#482522');
    let seams = '';
    for (let i = 0; i < 9; i++) {
      seams += `M${L} ${28 + i * 24}q34 ${i % 2 ? 9 : -7} ${66 + (i % 3) * 7} 3`;
      seams += `M${R} ${22 + i * 25}q-26 ${i % 2 ? 8 : -8} ${-48 - (i % 3) * 7} 4`;
    }
    front +=
      a.p.line(seams, '#8a4a3c', 1, 0.5) +
      a.p.line('M117 14C104 42 131 74 111 108C98 140 125 168 115 238', '#e59a74', 1.1, 0.7);
    front +=
      camel(a.p, 262, 232, 25, { load: '#2f4f9a' }) + camel(a.p, 296, 235, 25, { load: '#a8352b' });
    front += folk(a, [
      [238, 231, 20, 0, { head: 'turban', pose: 'staff', flip: true }],
      [186, 228, 18, 2, { head: 'turban', pose: 'raise' }],
      [150, 226, 17, 3, { head: 'veil' }],
    ]);
    return { back, main: m, front, box: [140, 20, 294, 216], tear: [200, 20, 294, 150] };
  },
};

/** Ṣanʿāʾ: the great mosque's low court and two minarets among tower houses, lamps lit at dusk. */
const sanaaMosque: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(212, 172, 1, 0.3, 0.44, 900);
    const [brick, stone, white] = ['#b98a62', '#6f6a68', '#f3ead8'];
    let back = sky(a, ['#27356e', '#5f6aa0', '#d79a8e', '#f3c793'], 96);
    back += stars(a, 26, 48) + clouds(a, 70, 4, '#c98d92', 0.5, 20);
    back +=
      peaks(a, 104, '#5b5470', [
        [60, 52, 90],
        [190, 36, 90],
        [320, 62, 110],
        [404, 40, 60],
      ]) + ridge(a, 104, '#6d5a62', 8, 6);
    back += ground(a, 104, '#8f7460', 'none');
    const lit = '#ffd27a';
    // A tower house: storeys marked in white, arched windows aglow.
    const house = (x: number, y: number, w: number, h: number, i: number): string => {
      const col = ['#9a6b4a', '#a87852', '#8d6044'][i % 3]!;
      let o = block(a, x, y, w, h, 6, col, { line: 0.45, top: '#7f5a42' });
      const n = Math.max(2, Math.round(h / 13));
      for (let j = 0; j < n; j++) {
        const yy = y - (h * j) / n;
        o += a.p.line(
          `M${f(x - w / 2)} ${f(yy - h / n + 1)}${Array.from({ length: Math.round(w / 4) }, (_, k) => `L${f(x - w / 2 + ((k + 0.5) * w) / Math.round(w / 4))} ${f(yy - h / n + (k % 2 ? 0.2 : 2))}`).join('')}`,
          white,
          0.7,
          0.85,
        );
        if (!j) continue;
        for (const s of [-0.27, 0.27]) {
          const on = (i * 5 + j * 3 + (s > 0 ? 1 : 0)) % 3 !== 0;
          o += `<path d="${archPath(x + s * w, yy - 2, w * 0.2, (h / n) * 0.62, 'round')}" fill="${on ? lit : '#3b2a2a'}" stroke="${white}" stroke-width="0.9"/>`;
        }
      }
      return (
        o +
        `<path d="${archPath(x, y, w * 0.2, 8)}" fill="#33211c"/>` +
        merlons(a, x - w / 2, x + w / 2, y - h, 2.4, white, 'point')
      );
    };
    for (let i = 0; i < 13; i++)
      back += house(
        24 + i * 31 + (i % 2) * 4,
        122 + (i % 3) * 5,
        19 + (i % 2) * 3,
        34 + ((i * 13) % 26),
        i,
      );
    const [W, D, H] = [212, 146, 24];
    const [c0, c1, d0, d1] = [-60, 60, -28, 40];
    let m =
      cube(a, v, 0, 0, W, D, 0, 11, stone, { cap: false }) +
      cube(a, v, 0, 0, W, D, 11, H - 11, brick, { cap: '#a88468' });
    const [A, C, E]: Spot[] = [
      [-W / 2, D / 2],
      [W / 2, D / 2],
      [-W / 2, -D / 2],
    ];
    for (const [p, q] of [
      [A!, C!],
      [E!, A!],
    ] as const) {
      m +=
        bands(a, v, p, q, [3.5, 7], '#37302f', 0.5, 0.6) + bands(a, v, p, q, [11], white, 0.9, 0.9);
      m += holes(a, v, p, q, 14, 13, 3, 6, { fill: lit, rim: white, rw: 0.6 });
    }
    // Roof beams' lines and low skylight ridges.
    for (let i = 1; i < 6; i++)
      m += bands(a, v, [-W / 2, -D / 2 + i * 8], [W / 2, -D / 2 + i * 8], [H], '#7d5d47', 0.5, 0.5);
    m += poly(a, [v.p(c0, 0, d0), v.p(c1, 0, d0), v.p(c1, 0, d1), v.p(c0, 0, d1)], '#cdb8a0');
    const side = (p: Spot, q: Spot, n: number, col: string) =>
      poly(a, [v.p(...at3(p, 0)), v.p(...at3(q, 0)), v.p(...at3(q, H)), v.p(...at3(p, H))], col) +
      holes(a, v, p, q, 0, n, 7.6, 17, { kind: 'round', fill: '#e9a85a', rim: white, rw: 0.9 }) +
      bands(a, v, p, q, [20.5], white, 0.8, 0.9);
    m += side([c0, d0], [c1, d0], 11, brick) + side([c1, d1], [c1, d0], 6, darken(brick, 0.12));
    const roof = '#a88468';
    // A minaret: square stone foot, round banded shaft, a white cap.
    const minaret = (x: number, z: number, h: number): string => {
      const [px, py] = v.p(x, 0, z);
      const q = v.s(x, h / 2, z);
      const u = v.up * q;
      let o =
        cube(a, v, x, z, 16, 16, 0, 40, '#c39a72') +
        holes(a, v, [x - 8, z + 8], [x + 8, z + 8], 27, 1, 4, 9, { fill: '#4a2f24', rim: white });
      o += drum(a, px, py - 40 * u, 6.6 * q, (h - 40) * 0.7 * u, '#cfa67c', {
        k: v.k,
        rxTop: 5.8 * q,
      });
      const y1 = py - (40 + (h - 40) * 0.7) * u;
      for (let j = 0; j < 5; j++)
        o += hoop(px, py - (44 + j * (h - 40) * 0.13) * u, 6.4 * q, v.k, 0, 1.6, white, 0.85);
      o += drum(a, px, y1, 9 * q, 3.4 * u, white, { k: v.k });
      o +=
        drum(a, px, y1 - 3.4 * u, 5 * q, 15 * u, '#cfa67c', { k: v.k }) +
        `<path d="${archPath(px, y1 - 5 * u, 4 * q, 9 * u)}" fill="${lit}" stroke="${white}" stroke-width="0.7"/>`;
      return (
        o +
        drum(a, px, y1 - 18 * u, 6 * q, 2 * u, white, { k: v.k }) +
        cupola(a, px, y1 - 20 * u, 5.2 * q, 8 * q, white, 'half', { ribs: 3 })
      );
    };
    m += minaret(48, 26, 118);
    m += poly(a, [v.p(-W / 2, H, d0), v.p(c0, H, d0), v.p(c0, H, d1), v.p(-W / 2, H, d1)], roof, {
      line: false,
    });
    m += poly(
      a,
      [v.p(-W / 2, H, d1), v.p(W / 2, H, d1), v.p(W / 2, H, D / 2), v.p(-W / 2, H, D / 2)],
      roof,
      { line: false },
    );
    m += strokes(
      a,
      [
        [...v.p(c0, H, d0), ...v.p(c0, H, d1)],
        [...v.p(c0, H, d1), ...v.p(c1, H, d1)],
      ],
      '#4a2f24',
      0.7,
      0.9,
    );
    m +=
      teeth(a, v, [c0, d1], [c1, d1], H, 2, white, true) +
      teeth(a, v, A!, C!, H, 3, white, true) +
      teeth(a, v, E!, A!, H, 3, white, true);
    m += minaret(-54, 58, 104);
    m +=
      cube(a, v, 24, D / 2 + 2, 26, 5, 0, 31, '#c39a72') +
      holes(a, v, [11, D / 2 + 4.6], [37, D / 2 + 4.6], 0, 1, 12, 21, {
        kind: 'round',
        fill: '#5a3626',
        rim: white,
        rw: 1.4,
      }) +
      teeth(a, v, [11, D / 2 + 4.6], [37, D / 2 + 4.6], 31, 3, white, true);
    const [dx, dy] = v.p(24, 8, D / 2 + 5);
    const front =
      house(34, 236, 38, 92, 1) +
      house(74, 240, 30, 56, 2) +
      house(390, 238, 36, 104, 3) +
      house(352, 241, 30, 52, 4) +
      folk(a, [
        [dx - 26, dy + 21, 20, 0, { pose: 'lantern' }],
        [dx - 12, dy + 23, 20, 1, {}],
        [dx + 22, dy + 20, 20, 2, { flip: true }],
        [dx - 70, dy + 24, 20, 4, { pose: 'staff' }],
      ]);
    const life = glow(a, dx, dy, 24, lit, 0.55) + glow(a, dx - 20, dy + 12, 14, lit, 0.6);
    return { back, main: m, front, life, box: [90, 66, 334, 214], tear: [150, 60, 330, 215] };
  },
};

/** Marv: Sultan Sanjar's tomb by moonlight, its blue dome above the open gallery. */
const sanjarMausoleum: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(206, 190, 0.98, 0.56, 0.13, 760);
    const [brick, blue] = ['#c7a27a', '#2f96ac'];
    let back = sky(a, ['#0f1a42', '#24386e', '#4f6494', '#a48f98'], 176);
    back += stars(a, 90, 140) + moon(a, 72, 58, 16) + clouds(a, 128, 4, '#5d6c98', 0.5, 26);
    // The city around: walls, lesser domes, a minaret.
    back += block(a, 210, 180, 420, 13, 0, '#5f5a6e') + merlons(a, L, R, 167, 3, '#5f5a6e');
    for (const [x, w] of [
      [40, 34],
      [92, 24],
      [330, 38],
      [382, 26],
    ] as const)
      back +=
        block(a, x, 182, w, 23, 5, '#6d6476') + cupola(a, x, 159, w * 0.3, w * 0.34, '#6f6c84');
    back +=
      drum(a, 300, 180, 4, 66, '#6d6476', { rxTop: 3 }) + cupola(a, 300, 114, 3, 5, '#6d6476');
    back += ground(a, 180, '#7a6a66', 'sand');
    const [w, h] = [86, 66];
    const hw = w / 2;
    let m = cube(a, v, 0, 0, w + 6, w + 6, 0, 3, '#a88966') + cube(a, v, 0, 0, w, w, 0, h, brick);
    const [A, C, E]: Spot[] = [
      [-hw, hw],
      [hw, hw],
      [-hw, -hw],
    ];
    const rows = Array.from({ length: 13 }, (_, i) => 5 + i * 5);
    for (const [p, q, k] of [
      [A!, C!, 0],
      [E!, A!, 1],
    ] as const) {
      m += bands(a, v, p, q, rows, '#7b5c40', 0.4, 0.4);
      m += holes(a, v, p, q, 3, 1, 26, 46, {
        fill: k ? '#d3b088' : '#b08a62',
        rim: '#eccfa2',
        rw: 0.9,
      });
      m += holes(a, v, p, q, 3, 1, 15, 32, { fill: '#241a1c', rim: '#eccfa2', rw: 0.8 });
      m += holes(a, v, p, q, 53, 9, 5, 7, { kind: 'flat', fill: 'none', rim: '#8a6a4a' });
    }
    // The gallery: open arches on every side with small turrets at the corners.
    const g = hw - 1;
    m +=
      cube(a, v, 0, 0, w + 3, w + 3, h, 3, '#d9b68a') +
      cube(a, v, 0, 0, w - 22, w - 22, h + 3, 21, darken(brick, 0.25));
    const open = (p: Spot, q: Spot, col: string): string => {
      let o = '';
      const n = 7;
      const len = 2 * g;
      const outline = [
        v.p(...at3(p, h + 3)),
        v.p(...at3(q, h + 3)),
        v.p(...at3(q, h + 24)),
        v.p(...at3(p, h + 24)),
      ];
      let d = `M${outline.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;
      for (let i = 0; i < n; i++)
        d += `M${archPts(8.4, 16, 'point')
          .map(([x, y]) => onWall(v, p, q, (len * (i + 0.5)) / n + x, h + 4 + y))
          .map(([x, y]) => `${f(x)} ${f(y)}`)
          .join('L')}Z`;
      o += `<path d="${d}" fill="${col}" fill-rule="evenodd" stroke="#1f140d" stroke-width="0.45"/>`;
      return (
        o +
        holes(a, v, p, q, h + 4, n, 8.4, 16, { fill: '#1a1420', rim: '#f2d9ae', rw: 0.8 }).replace(
          '#1a1420"',
          '#1a1420" opacity="0.55"',
        )
      );
    };
    m += open([-g, g], [g, g], darken(brick, 0.1)) + open([-g, -g], [-g, g], lighten(brick, 0.14));
    m += cube(a, v, 0, 0, w + 2, w + 2, h + 24, 3, '#d9b68a', { cap: '#a88966' });
    const turret = (x: number, z: number) =>
      domeOn(a, v, x, z, h + 27, 6, 8, 8, brick, blue, 'half', { wins: 3 });
    m += turret(g - 5, -g + 5) + turret(-g + 5, -g + 5);
    m += solid(
      a,
      v,
      oval(33, 33, 8, 0, 0, Math.PI / 8),
      h + 27,
      oval(33, 33, 8, 0, 0, Math.PI / 8),
      h + 34,
      brick,
    );
    const [px, py] = v.p(0, h + 34, 0);
    m += drum(a, px, py, 30, 15, '#c9a57c', { k: v.k });
    m +=
      hoop(px, py, 29.8, v.k, 10.5, 14.4, blue) +
      `<path d="${Array.from({ length: 9 }, (_, i) => {
        const t = Math.PI * (1 - (i + 0.5) / 9);
        return archPath(
          px + Math.cos(t) * 29,
          py - 1 + Math.sin(t) * 30 * v.k,
          0.8 + Math.sin(t) * 4.6,
          9,
        );
      }).join('')}" fill="#2a1c1c"/>`;
    m += cupola(a, px, py - 15, 31, 56, blue, 'tall', { ribs: 9, finial: '#e0b955' });
    m += `<path d="M${px - 21} ${py - 22}Q${px - 21} ${py - 48} ${px - 6} ${py - 63}Q${px - 15} ${py - 46} ${px - 14} ${py - 21}Z" fill="#dff4ff" opacity="0.34"/>`;
    m += turret(-g + 5, g - 5) + turret(g - 5, g - 5);
    // Caravan camp before it.
    const front =
      tent(a.p, 60, 222, 42, '#8a4a3a', '#d9c39a') +
      tent(a.p, 356, 226, 48, '#46587e', '#d9c39a') +
      tent(a.p, 398, 214, 34, '#7a5a3a', '#d9c39a') +
      camel(a.p, 106, 226, 25, { load: '#7a3a30' }) +
      camel(a.p, 300, 230, 26, { flip: true, load: '#3a4a74' }) +
      folk(a, [
        [186, 230, 21, 0, { pose: 'sit' }],
        [232, 231, 21, 3, { pose: 'sit', flip: true }],
        [160, 224, 22, 1, { pose: 'staff' }],
        [256, 222, 21, 2, { flip: true }],
      ]) +
      glow(a, 209, 226, 46, '#ff9f45', 0.75) +
      a.p.line('M202 231l14 -4M202 227l14 4', '#4a2f1c', 2) +
      a.p.shape('M204 227q-2 -7 4 -14q0 5 3 6q1 -4 0 -6q6 7 3 14z', '#ffc65a', { line: 0.3 });
    const life =
      glow(a, ...v.p(0, 14, hw), 22, '#ffb35a', 0.7) +
      glow(a, ...v.p(-hw, 14, 0), 20, '#ffb35a', 0.5);
    return { back, main: m, front, life, box: [142, 24, 272, 200], tear: [160, 24, 272, 150] };
  },
};

/** Soltaniyeh: the Ilkhan's tomb, its turquoise dome in a ring of eight minarets, after rain. */
const soltaniyeh: MonumentArt = {
  setting: 'steppe',
  draw: (a) => {
    const v = view(214, 192, 1, 0.2, 0.13, 760);
    const [brick, blue] = ['#d8b184', '#2fa3b0'];
    let back = sky(a, ['#4b5a74', '#7f90a4', '#c9d3cc', '#f0e2b8'], 176);
    for (const [y, c, o] of [
      [24, '#39465e', 0.75],
      [44, '#55637a', 0.7],
      [66, '#76869a', 0.55],
    ] as const)
      back += clouds(a, y, 5, c, o, 18);
    // A rainbow, faint against the rain.
    ['#d9604a', '#e8a04a', '#efe07a', '#7fc08a', '#6a9ed0', '#8a78c0'].forEach(
      (c, i) =>
        (back += `<path d="M${8 + i * 3} 186A${176 - i * 3} ${158 - i * 3} 0 0 1 ${360 - i * 3} 186" fill="none" stroke="${c}" stroke-width="3.2" opacity="0.38"/>`),
    );
    let rain = '';
    for (let i = 0; i < 46; i++) rain += `M${f(rnd(a, 290, R))} ${f(rnd(a, 60, 160))}l-4 13`;
    back += a.p.line(rain, '#e4ecf2', 0.6, 0.5);
    back +=
      peaks(a, 178, '#7d8fa0', [
        [60, 40, 100],
        [350, 52, 110],
        [240, 28, 90],
      ]) +
      ridge(a, 178, '#93ab72', 8, 6) +
      ground(a, 180, '#7fae50');
    // The new capital's citadel wall.
    back += block(a, 214, 188, 330, 13, 0, '#cdb48c') + merlons(a, 49, 379, 175, 3, '#cdb48c');
    for (const x of [49, 104, 324, 379])
      back += drum(a, x, 190, 8, 21, '#d3ba92') + merlons(a, x - 8, x + 8, 169, 3, '#d3ba92');
    const [r, h] = [66, 86];
    const turn = Math.PI / 8;
    const oct = oval(r, r, 8, 0, 0, turn);
    const wide = oval(r + 3, r + 3, 8, 0, 0, turn);
    let m = cube(a, v, 44, -44, 60, 50, 0, 40, darken(brick, 0.06));
    m += solid(a, v, wide, 0, wide, 4, '#b8946a') + solid(a, v, oct, 4, oct, h, brick);
    for (let i = 0; i < 8; i++) {
      // Seen from outside, a face runs from its left corner to its right one.
      const [q, p] = [oct[i]!, oct[(i + 1) % 8]!];
      const n: Spot = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      if (n[1] * v.c - n[0] * v.n < 4) continue;
      const dim = n[0] * v.c + n[1] * v.n > 20;
      const len = Math.hypot(p[0] - q[0], p[1] - q[1]);
      m += bands(
        a,
        v,
        p,
        q,
        Array.from({ length: 14 }, (_, j) => 8 + j * 4),
        '#8a6540',
        0.35,
        0.4,
      );
      m += holes(a, v, p, q, 4, 1, len * 0.62, 46, {
        fill: dim ? '#8f6a48' : '#b88c60',
        rim: '#f2d8a8',
        rw: 0.9,
      });
      m += holes(a, v, p, q, 4, 1, len * 0.42, 34, {
        fill: dim ? '#7a5638' : '#a0754c',
        rim: blue,
        rw: 1,
      });
      m +=
        holes(a, v, p, q, 4, 1, len * 0.22, 17, { fill: '#3a2417' }) +
        holes(a, v, p, q, 25, 1, len * 0.14, 9, { fill: '#3a2417' });
      m += bands(a, v, p, q, [55], blue, 2, 0.9);
      // The open gallery: a wide arch between two narrower ones.
      m += holes(a, v, p, q, 60, 1, len * 0.32, 20, { fill: '#4a2f20', rim: '#f2d8a8', rw: 0.9 });
      m +=
        holes(a, v, p, q, 60, 1, len * 0.2, 16, {
          fill: '#4a2f20',
          rim: '#f2d8a8',
          rw: 0.8,
          from: 0.03,
          to: 0.31,
        }) +
        holes(a, v, p, q, 60, 1, len * 0.2, 16, {
          fill: '#4a2f20',
          rim: '#f2d8a8',
          rw: 0.8,
          from: 0.69,
          to: 0.97,
        });
    }
    m +=
      solid(a, v, oct, h, wide, h + 5, lighten(brick, 0.1)) +
      solid(a, v, wide, h + 5, wide, h + 8, blue, { cap: '#c9a57a' });
    const minaret = (x: number, z: number): string => {
      const [px, py] = v.p(x, h + 8, z);
      const q = v.s(x, h, z);
      let o = drum(a, px, py, 5.2 * q, 27 * q, '#dcb88c', { k: v.k, rxTop: 4.4 * q });
      for (let j = 0; j < 4; j++)
        o += hoop(px, py - (4 + j * 6) * q, 4.8 * q, v.k, 0, 1.8 * q, blue, 0.9);
      o +=
        drum(a, px, py - 27 * q, 6.4 * q, 2.6 * q, '#ecd0a0', { k: v.k }) +
        drum(a, px, py - 29.6 * q, 3.4 * q, 9 * q, '#dcb88c', { k: v.k });
      return o + cupola(a, px, py - 38.6 * q, 3.8 * q, 6 * q, blue, 'tall', { finial: '#e0b955' });
    };
    const ring = oval(r - 5, r - 5, 8, 0, 0, turn).map(
      ([x, z]) => [x, z, z * v.c - x * v.n] as const,
    );
    for (const [x, z, k] of ring) if (k <= 0) m += minaret(x, z);
    const [px, py] = v.p(0, h + 8, 0);
    m +=
      drum(a, px, py, 47, 12, '#dcb88c', { k: v.k }) + hoop(px, py, 46.8, v.k, 7, 11.6, '#1f6f8e');
    m += cupola(a, px, py - 12, 47, 62, blue, 'tall', { ribs: 9, finial: '#e0b955' });
    m += hoop(px, py - 12, 46.6, v.k, 0.6, 4, '#ecd0a0');
    m += `<path d="M${f(px - 34)} ${f(py - 18)}Q${f(px - 33)} ${f(py - 47)} ${f(px - 12)} ${f(py - 63)}Q${f(px - 24)} ${f(py - 45)} ${f(px - 24)} ${f(py - 16)}Z" fill="#eafcff" opacity="0.4"/>`;
    for (const [x, z, k] of [...ring].sort((p, q) => p[2] - q[2])) if (k > 0) m += minaret(x, z);
    const rider = { cloth: '#2f4f9a', skin: '#d8a878', head: 'fur' as const, trim: '#c08a2a' };
    const front =
      yurt(a.p, 58, 222, 50, '#efe6d2', '#2f7f8a') +
      yurt(a.p, 100, 214, 36, '#e6dcc4', '#a8352b') +
      yurt(a.p, 372, 224, 54, '#efe6d2', '#a8352b') +
      waters(a, 233, B, '#6d93a4') +
      thicket(a, L, 60, 236, 6, '#6f9a44') +
      horse(a.p, 288, 226, 28, '#8a5a34', { flip: true, rider, cloth: '#a8352b' }) +
      horse(a.p, 330, 230, 25, '#d9cdb8', { flip: true }) +
      folk(a, [
        [148, 224, 23, 1, { pose: 'offer' }],
        [162, 226, 24, 0, { flip: true }],
        [222, 224, 22, 3, { pose: 'book' }],
      ]);
    return { back, main: m, front, box: [146, 22, 296, 202], tear: [180, 22, 296, 160] };
  },
};

/** Sultan Han: carved gate, court with its raised mosque and long winter hall, on the noon steppe. */
const sultanHan: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const v = view(204, 144, 0.92, 0.4, 0.6, 900);
    const [stone, pale] = ['#d9bf8c', '#f2e6cc'];
    let back = sky(a, ['#2f7cc4', '#8fc4e4', '#e8eed8'], 70);
    // The old volcano far across the plain, snow on its shoulders.
    back +=
      peaks(
        a,
        70,
        '#8fa0ba',
        [
          [96, 52, 118],
          [150, 34, 70],
        ],
        true,
      ) + clouds(a, 30, 3, '#ffffff', 0.85, 12);
    back += ridge(a, 70, '#c2b886', 5, 5) + ground(a, 72, '#b9ad66');
    back += `<path d="M${L} 80Q120 77 230 81Q330 84 ${R} 80V85Q300 90 200 86Q90 84 ${L} 86Z" fill="#eef4f2" opacity="0.75"/>`;
    const road = poly(
      a,
      [
        [236, B],
        [310, B],
        [272, 204],
        [240, 206],
      ],
      '#dcc894',
      { line: false },
    );
    // The winter hall behind: flat roof, three aisles of vaults, a lantern with a pointed cap.
    const hall = -52;
    let m = '';
    const buttress = (x: number, z: number, h: number, along: 'x' | 'z') =>
      cube(a, v, x, z, along === 'x' ? 11 : 8, along === 'x' ? 8 : 11, 0, h, stone);
    m += cube(a, v, 0, hall, 104, 112, 0, 33, stone, { cap: '#cbb27e' });
    for (let i = 1; i < 9; i++)
      m += bands(
        a,
        v,
        [-52, hall - 56 + i * 12.4],
        [52, hall - 56 + i * 12.4],
        [33],
        '#8f7548',
        0.4,
        0.45,
      );
    m +=
      cube(a, v, 0, hall, 26, 108, 33, 9, stone, { cap: '#d6bf8e' }) +
      holes(a, v, [-13, hall - 54], [-13, hall + 54], 35, 7, 3, 5, { kind: 'flat' });
    m +=
      solid(
        a,
        v,
        oval(15, 15, 8, 0, hall, Math.PI / 8),
        42,
        oval(15, 15, 8, 0, hall, Math.PI / 8),
        57,
        stone,
      ) + domeOn(a, v, 0, hall, 57, 13.6, 0, 22, stone, '#cdb380', 'cone', { ribs: 5 });
    for (const z of [-92, -66, -40, -14]) m += buttress(-54, z, 35, 'z');
    // The open court: its walls, arcades to the right, chambers to the left.
    const [w, zb, zf, H] = [70, 4, 108, 25];
    m += poly(a, [v.p(-w, 0, zb), v.p(w, 0, zb), v.p(w, 0, zf), v.p(-w, 0, zf)], '#dfcfa2');
    // The gate of the hall.
    m +=
      cube(a, v, 0, zb + 1, 34, 6, 0, 45, pale) +
      holes(a, v, [-17, zb + 4], [17, zb + 4], 0, 1, 19, 34, { fill: '#c5a876', rim: '#8f7548' }) +
      holes(a, v, [-17, zb + 4], [17, zb + 4], 0, 1, 9, 18, { fill: '#33221a' });
    m += cube(a, v, w - 11, (zb + zf) / 2, 22, zf - zb, 0, H, stone, { cap: '#cbb27e' });
    m += holes(a, v, [w - 22, zf], [w - 22, zb], 0, 8, 9, 20, {
      fill: '#6d5234',
      rim: '#fff0cc',
      rw: 0.7,
    });
    // The little mosque on its four arches in the middle of the court.
    const [kx, kz] = [-2, 50];
    m += cube(a, v, kx, kz, 25, 25, 0, 18, pale);
    m +=
      holes(a, v, [kx - 12.5, kz + 12.5], [kx + 12.5, kz + 12.5], 0, 1, 16, 15, {
        fill: '#5a4028',
        rim: '#8f7548',
      }) +
      holes(a, v, [kx - 12.5, kz - 12.5], [kx - 12.5, kz + 12.5], 0, 1, 16, 15, {
        fill: '#5a4028',
        rim: '#8f7548',
      });
    m +=
      cube(a, v, kx, kz, 25, 25, 18, 24, pale) +
      bands(a, v, [kx - 12.5, kz + 12.5], [kx + 12.5, kz + 12.5], [20, 40], '#8f7548', 0.8, 0.8) +
      bands(a, v, [kx - 12.5, kz - 12.5], [kx - 12.5, kz + 12.5], [20, 40], '#8f7548', 0.8, 0.8);
    m +=
      holes(a, v, [kx - 12.5, kz + 12.5], [kx + 12.5, kz + 12.5], 22, 1, 7, 14, {
        fill: '#33221a',
        rim: '#c9a24a',
      }) +
      holes(a, v, [kx - 12.5, kz - 12.5], [kx - 12.5, kz + 12.5], 24, 1, 5, 10, {
        fill: '#33221a',
        rim: '#c9a24a',
      });
    // The near walls with their towers hide the foot of the court.
    m += cube(a, v, -w + 5, (zb + zf) / 2, 10, zf - zb, 0, H, stone, { cap: '#cbb27e' });
    m += cube(a, v, 0, zf + 2, 2 * w, 10, 0, H, stone, { cap: '#cbb27e' });
    const rows = [5, 10, 15, 20];
    m +=
      bands(a, v, [-w, zb], [-w, zf + 7], rows, '#8f7548', 0.4, 0.5) +
      bands(a, v, [-w, zf + 7], [w, zf + 7], rows, '#8f7548', 0.4, 0.5);
    for (const z of [18, 44, 70]) m += buttress(-w - 2, z, 31, 'z');
    m +=
      tower(a, v, -w, zf + 6, 0, 10, 33, stone, { size: 0, top: '#cbb27e' }) +
      tower(a, v, w, zf + 6, 0, 10, 33, stone, { size: 0, top: '#cbb27e' });
    for (const x of [-36, 36])
      m += solid(a, v, oval(8, 8, 8, x, zf + 8), 0, oval(8, 8, 8, x, zf + 8), 33, stone);
    // The marble gate: bands of interlace round a pointed niche of stalactites.
    const [pw, ph, pz] = [38, 58, zf + 15];
    m += cube(a, v, 0, zf + 8, pw, 14, 0, ph, pale);
    const [P, Q]: Spot[] = [
      [-pw / 2, pz],
      [pw / 2, pz],
    ];
    m += holes(a, v, P!, Q!, 0, 1, pw * 0.9, ph * 0.95, {
      kind: 'flat',
      fill: '#eadbb8',
      rim: '#9a7d4c',
      rw: 0.8,
    });
    let knot = '';
    for (const u of [pw * 0.1, pw * 0.9])
      for (let i = 0; i < 12; i++) {
        const [x, y] = onWall(v, P!, Q!, u, 2 + i * 4.5);
        knot += `M${f(x - 1.8)} ${f(y)}l1.8 -2l1.8 2l-1.8 2zM${f(x - 1.8)} ${f(y - 2.2)}l3.6 0`;
      }
    m += a.p.line(knot, '#8f7040', 0.55, 0.9);
    m += holes(a, v, P!, Q!, 0, 1, pw * 0.66, ph * 0.84, {
      kind: 'flat',
      fill: '#dcc79a',
      rim: '#9a7d4c',
      rw: 0.6,
    });
    m += holes(a, v, P!, Q!, 0, 1, pw * 0.56, ph * 0.78, {
      fill: '#b39663',
      rim: '#fff6dc',
      rw: 1.1,
    });
    for (let j = 0; j < 4; j++)
      m += holes(a, v, P!, Q!, 27 + j * 4, 5 - j, 3, 4.2, {
        fill: '#7d6238',
        rim: '#fff0cc',
        from: 0.27 + j * 0.055,
        to: 0.73 - j * 0.055,
      });
    m += holes(a, v, P!, Q!, 0, 1, 11, 20, { fill: '#33221a', rim: '#fff0cc' });
    const [sx, sy] = v.p(0, 0, pz);
    let front = grove(a, [
      [388, 146, 26, 'round', '#8a9a4a'],
      [28, 126, 18, 'round', '#8a9a4a'],
    ]);
    front +=
      camel(a.p, sx + 52, sy + 9, 27, { load: '#a8352b', flip: true }) +
      camel(a.p, sx + 88, sy + 13, 28, { load: '#2f4f9a', flip: true }) +
      camel(a.p, sx + 126, sy + 18, 29, { load: '#c08a2a', flip: true });
    front += folk(a, [
      [sx + 24, sy + 14, 21, 0, { pose: 'staff', flip: true }],
      [sx - 26, sy + 13, 20, 2, { pose: 'raise' }],
      [sx - 40, sy + 17, 20, 1, {}],
      [72, 222, 23, 3, { pose: 'carry' }],
      [88, 226, 23, 4, { pose: 'carry' }],
    ]);
    front += horse(a.p, 46, 228, 25, '#5a3e2a', { cloth: '#3f6b3a' });
    return {
      back: back + road,
      main: m,
      front,
      box: [100, 48, 322, 222],
      tear: [90, 110, 310, 250],
    };
  },
};

/** Damascus: the Umayyad Mosque's gold front and dome over its marble court, shining after rain. */
const umayyadMosque: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const [stone, lead, gold] = ['#ecdcb8', '#8d9aa2', '#e0b040'];
    const y = 170;
    let back = sky(a, ['#3f7fc0', '#a6cfe2', '#fbeccb'], 150);
    back += clouds(a, 40, 4, '#ffffff', 0.85, 30) + ridge(a, 134, '#b9a88e', 18, 4);
    // The hall: three roofs side by side, the arcade in two tiers.
    let m = '';
    const minaret = (x: number, h: number, w: number): string => {
      let o = block(a, x, 130, w, h * 0.62, 5, '#dcc79c') + courses2(x, 130, w, h * 0.62);
      const y1 = 130 - h * 0.62;
      o +=
        block(a, x, y1, w + 4, 3, 6, lighten(stone, 0.1)) +
        merlons(a, x - w / 2 - 2, x + w / 2 + 2, y1 - 3, 2, stone);
      o +=
        block(a, x, y1 - 3, w * 0.7, h * 0.26, 4, '#e4d1a8') +
        `<path d="${archPath(x, y1 - 5, w * 0.26, h * 0.16)}${archPath(x, 130 - h * 0.36, w * 0.24, h * 0.13)}" fill="#4a3626"/>`;
      return o + cupola(a, x + 1, y1 - 3 - h * 0.26, w * 0.34, w * 0.46, lead, 'tall');
    };
    const courses2 = (x: number, yy: number, w: number, h: number) =>
      strokes(
        a,
        Array.from(
          { length: Math.round(h / 5) - 1 },
          (_, i) => [x - w / 2, yy - (i + 1) * 5, x + w / 2, yy - (i + 1) * 5] as const,
        ),
        '#8f7a52',
        0.4,
        0.4,
      );
    m += minaret(42, 106, 17) + minaret(372, 98, 18);
    const roof = (yy: number, h: number, k: number): string => {
      let o = poly(
        a,
        [
          [20, yy],
          [400, yy],
          [394, yy - h],
          [26, yy - h],
        ],
        mix(lead, '#ffffff', k),
      );
      o += strokes(
        a,
        Array.from({ length: 46 }, (_, i) => [24 + i * 8.2, yy, 29 + i * 8, yy - h] as const),
        '#5a666e',
        0.4,
        0.55,
      );
      return o;
    };
    m +=
      roof(116, 9, 0.24) +
      roof(123, 10, 0.12) +
      block(a, 210, 170, 380, 47, 0, stone) +
      roof(125, 10, 0);
    // The dome on its eight sides, over the crossing.
    m += block(a, 210, 92, 62, 14, 0, stone);
    m += poly(
      a,
      [
        [178, 80],
        [189, 83],
        [231, 83],
        [242, 80],
        [242, 58],
        [231, 60],
        [189, 60],
        [178, 58],
      ],
      '#e2cfa4',
    );
    m += strokes(
      a,
      [
        [189, 83, 189, 60],
        [231, 83, 231, 60],
      ],
      '#7d6a46',
      0.6,
      0.9,
    );
    m += `<path d="${[196, 210, 224].map((x) => archPath(x, 81, 7, 15)).join('')}${archPath(183.5, 79, 4, 14)}${archPath(236.5, 79, 4, 14)}" fill="#3f3024"/>`;
    m += cupola(a, 210, 60, 31, 36, lead, 'half', { ribs: 9, finial: '#e0b955' });
    // The arcades of the hall front.
    const bay = (x0: number, x1: number, n: number): string => {
      const w = (x1 - x0) / n;
      let o = '';
      for (let i = 0; i < n; i++) {
        const x = x0 + w * (i + 0.5);
        o += `<path d="${archPath(x, y, w * 0.72, 29)}" fill="#5a4230" stroke="#fff6dc" stroke-width="1.1"/>`;
        o += `<path d="${archPath(x - w * 0.18, 136.6, w * 0.22, 8)}${archPath(x + w * 0.18, 136.6, w * 0.22, 8)}" fill="#6d5238" stroke="#fff6dc" stroke-width="0.6"/>`;
        o += mosaicTree(x + w / 2, 149, 5.6);
      }
      return o + strokes(a, [[x0, 138.4, x1, 138.4]], '#a98d54', 0.8, 0.9);
    };
    // Green and gold mosaic: a tree on a gold ground.
    const mosaicTree = (x: number, yy: number, s: number): string =>
      `<circle cx="${f(x)}" cy="${f(yy)}" r="${f(s)}" fill="${gold}"/>` +
      a.p.line(`M${f(x)} ${f(yy + s * 0.9)}v${f(-s)}`, '#6b4a22', 0.8) +
      `<circle cx="${f(x)}" cy="${f(yy - s * 0.25)}" r="${f(s * 0.52)}" fill="#3f8a5a"/><circle cx="${f(x - s * 0.14)}" cy="${f(yy - s * 0.4)}" r="${f(s * 0.22)}" fill="#7cc08a"/>`;
    m += bay(22, 172, 7) + bay(248, 398, 7);
    // The gabled transept front.
    m +=
      block(a, 210, y, 76, 72, 0, stone) +
      poly(
        a,
        [
          [168, 98],
          [252, 98],
          [210, 74],
        ],
        stone,
      );
    m += poly(
      a,
      [
        [166, 98],
        [210, 72.5],
        [254, 98],
        [250, 98.6],
        [210, 76.4],
        [170, 98.6],
      ],
      lead,
      { line: 0.5 },
    );
    m += poly(
      a,
      [
        [180, 95.6],
        [240, 95.6],
        [210, 79.4],
      ],
      gold,
      { line: 0.4 },
    );
    m += `<rect x="176" y="100" width="68" height="37" fill="${gold}" stroke="#7d5f26" stroke-width="0.6"/>`;
    m += `<path d="${archPath(210, 137, 50, 34, 'round')}" fill="#d9c08c" stroke="#3f8a5a" stroke-width="1.6"/>`;
    m += `<path d="${[195, 210, 225].map((x) => archPath(x, 136, 10, x === 210 ? 27 : 20)).join('')}" fill="#4a3626" stroke="#fff6dc" stroke-width="0.9"/>`;
    // Pale palaces and trees in the mosaic, a river along its foot.
    for (const [x, yy, s] of [
      [181, 111, 4.4],
      [239, 111, 4.4],
      [181, 127, 4.2],
      [239, 127, 4.2],
      [198, 91, 3.8],
      [222, 91, 3.8],
    ] as const)
      m += mosaicTree(x, yy, s);
    m +=
      block(a, 210, 95, 11, 6, 0, '#f6ecd2', { line: 0.3 }) +
      poly(
        a,
        [
          [203.5, 89],
          [216.5, 89],
          [210, 84],
        ],
        '#5f97a6',
        { line: 0.3 },
      );
    m += strokes(a, [[176, 138.6, 244, 138.6]], '#2f7f9a', 1.8, 0.9);
    for (const x of [186, 210, 234])
      m += `<path d="${archPath(x, y, 18, 27)}" fill="#3f2c20" stroke="#fff6dc" stroke-width="1.3"/>`;
    for (const x of [172.5, 198, 222, 247.5])
      m +=
        drum(a, x, y, 2.4, 24, '#c98a72', { k: 0.2 }) +
        block(a, x, 146.6, 6.4, 3, 0, '#fff0cc', { line: 0.35 });
    // The court of polished marble, with the front mirrored in it.
    let court = ground(a, y - 1, '#dfe0dc', 'none');
    court += reflect(m, y, 0.3);
    const slabs: (readonly [number, number, number, number])[] = [];
    for (let i = 0; i < 7; i++) slabs.push([L, y + 3 + i ** 1.7 * 3.1, R, y + 3 + i ** 1.7 * 3.1]);
    for (let i = -9; i <= 9; i++) slabs.push([210 + i * 25, y + 1, 210 + i * 56, B]);
    court += strokes(a, slabs, '#8f9aa0', 0.5, 0.55);
    // The treasury: a little eight-sided room on tall columns; the fountain house to the right.
    const [tx, ty] = [82, 214];
    let t = `<ellipse cx="${tx}" cy="${ty + 2}" rx="31" ry="5" fill="#3a4650" opacity="0.35"/>`;
    for (const x of [-20, -8, 8, 20]) t += drum(a, tx + x, ty - 5, 2.1, 28, '#b9826c', { k: 0.2 });
    for (const x of [-25, -13, 13, 25])
      t +=
        drum(a, tx + x, ty - (Math.abs(x) > 20 ? 2 : 0), 2.4, 30, '#d9b8a0', { k: 0.2 }) +
        block(a, tx + x, ty - 30, 7, 3.4, 0, '#fff0cc', { line: 0.35 });
    t += poly(
      a,
      [
        [tx - 28, ty - 34],
        [tx - 14, ty - 32],
        [tx + 14, ty - 32],
        [tx + 28, ty - 34],
        [tx + 28, ty - 56],
        [tx + 14, ty - 55],
        [tx - 14, ty - 55],
        [tx - 28, ty - 56],
      ],
      gold,
    );
    t += strokes(
      a,
      [
        [tx - 14, ty - 32, tx - 14, ty - 55],
        [tx + 14, ty - 32, tx + 14, ty - 55],
      ],
      '#7d5f26',
      0.7,
      0.9,
    );
    for (const x of [-21, -7, 7, 21]) t += mosaicTree(tx + x, ty - 43, 5);
    t += cupola(a, tx, ty - 55, 27, 17, lead, 'half', { ribs: 7 });
    const [fx, fy] = [332, 204];
    let foun = `<ellipse cx="${fx}" cy="${fy + 1}" rx="26" ry="5" fill="#cfd6d6" stroke="#5a666e" stroke-width="0.6"/><ellipse cx="${fx}" cy="${fy}" rx="21" ry="3.6" fill="#6fa3b4"/>`;
    for (const x of [-19, -7, 7, 19])
      foun += drum(a, fx + x, fy + (Math.abs(x) < 10 ? 3 : 0), 1.7, 22, '#e9dcc2', { k: 0.2 });
    foun +=
      poly(
        a,
        [
          [fx - 24, fy - 21],
          [fx + 24, fy - 21],
          [fx + 20, fy - 27],
          [fx - 20, fy - 27],
        ],
        lead,
      ) + cupola(a, fx, fy - 27, 13, 10, lead, 'half', { ribs: 5 });
    const front =
      t +
      foun +
      folk(a, [
        [150, 206, 19, 0, { pose: 'book' }],
        [162, 208, 19, 1, { flip: true }],
        [204, 216, 22, 2, {}],
        [217, 218, 22, 4, { flip: true, pose: 'book' }],
        [262, 230, 25, 3, { flip: true }],
        [142, 232, 25, 5, { pose: 'sit' }],
        [160, 235, 25, 0, { pose: 'sit', flip: true }],
        [294, 212, 20, 1, { pose: 'staff' }],
      ]) +
      bird(a.p, 130, 60, 4) +
      bird(a.p, 142, 66, 3.4) +
      bird(a.p, 296, 52, 4);
    return { back, main: court + m, front, box: [30, 20, 386, 172], tear: [110, 40, 330, 180] };
  },
};

export const MIDDLE_EAST_ART: Readonly<Record<string, MonumentArt>> = {
  aleppo_citadel: aleppoCitadel,
  ani_walls: aniWalls,
  divrigi_mosque_hospital: divrigi,
  gelati_monastery: gelati,
  isfahan_friday_mosque: isfahanMosque,
  krak_des_chevaliers: krak,
  mustansiriya,
  persepolis,
  petra,
  sanaa_great_mosque: sanaaMosque,
  sanjar_mausoleum: sanjarMausoleum,
  soltaniyeh_dome: soltaniyeh,
  sultan_han: sultanHan,
  umayyad_mosque: umayyadMosque,
};
