/** Monument pictures (Phase 19, W11): americas. */
import { llama } from '../illustrations/kit.ts';
import type { MonumentArt } from './card.ts';
import {
  B,
  L,
  R,
  T,
  archPath,
  block,
  clouds,
  courses,
  darken,
  drum,
  f,
  folk,
  glow,
  ground,
  grove,
  lighten,
  mist,
  mix,
  moon,
  peaks,
  poly,
  ridge,
  rnd,
  sky,
  stars,
  strokes,
  sunDisc,
  thicket,
  waters,
  type Art,
  type Pt,
} from './kit.ts';

/** A view from above a corner: x to the right, y up, z towards the viewer, turned by `turn`. */
type View = (x: number, y: number, z: number) => Pt;
const view = (ox: number, oy: number, s: number, turn: number, tilt: number): View => {
  const [c, n] = [Math.cos(turn), Math.sin(turn)];
  return (x, y, z) => [ox + s * (x * c + z * n), oy + s * ((z * c - x * n) * tilt - y)];
};

type Quad = readonly [Pt, Pt, Pt, Pt];
/** A point on a four-cornered face (foot left, foot right, top right, top left). */
const on = (q: Quad, u: number, v: number): Pt => {
  const x = (i: 0 | 1) =>
    (q[0][i] * (1 - u) + q[1][i] * u) * (1 - v) + (q[3][i] * (1 - u) + q[2][i] * u) * v;
  return [x(0), x(1)];
};
const patch = (q: Quad, u0: number, v0: number, u1: number, v1: number): Quad => [
  on(q, u0, v0),
  on(q, u1, v0),
  on(q, u1, v1),
  on(q, u0, v1),
];
const lineOn = (q: Quad, u0: number, v0: number, u1: number, v1: number) => {
  const [p, r] = [on(q, u0, v0), on(q, u1, v1)];
  return [p[0], p[1], r[0], r[1]] as const;
};

/** One step of a stepped building: its right side, front and top (half sizes at foot and head). */
function step(
  P: View,
  w: number,
  d: number,
  y0: number,
  y1: number,
  w1: number,
  d1: number,
): { front: Quad; side: Quad; top: Quad } {
  return {
    front: [P(-w, y0, d), P(w, y0, d), P(w1, y1, d1), P(-w1, y1, d1)],
    side: [P(w, y0, d), P(w, y0, -d), P(w1, y1, -d1), P(w1, y1, d1)],
    top: [P(-w1, y1, d1), P(w1, y1, d1), P(w1, y1, -d1), P(-w1, y1, -d1)],
  };
}

/** Fitted stones filling a face. */
function stones(
  a: Art,
  q: Quad,
  rows: number,
  cols: number,
  col: string,
  o: { vary?: number; line?: number; wobble?: number } = {},
): string {
  const [vary, w] = [o.vary ?? 0.16, o.wobble ?? 0.4];
  let out = poly(a, q, darken(col, 0.4), { line: 0.5 });
  for (let i = 0; i < rows; i++) {
    let u = 0;
    while (u < 0.999) {
      const next = u + rnd(a, 0.62, 1.4) / cols;
      const e = next > 1 - 0.5 / cols ? 1 : next;
      const [m, g] = [0.04 / rows, 0.05 / cols];
      out += poly(
        a,
        patch(q, u + g, i / rows + m, e - g, (i + 1) / rows - m).map(
          ([x, y]) => [x + rnd(a, -w, w), y + rnd(a, -w, w)] as const,
        ),
        a.r() > 0.5 ? lighten(col, rnd(a, 0, vary)) : darken(col, rnd(a, 0, vary)),
        { line: o.line ?? 0.35 },
      );
      u = e;
    }
  }
  return out;
}

/** A stair up a face, with raised borders: from its foot (two points) to its head (two points). */
function flight(a: Art, q: Quad, n: number, col: string, border: string, share = 0.13): string {
  let out = poly(a, q, col, { line: 0.5 });
  const lines = Array.from({ length: n - 1 }, (_, i) =>
    lineOn(q, share, (i + 1) / n, 1 - share, (i + 1) / n),
  );
  out += strokes(a, lines, darken(col, 0.5), 0.5, 0.75);
  return (
    out +
    poly(a, patch(q, 0, 0, share, 1), border, { line: 0.5 }) +
    poly(a, patch(q, 1 - share, 0, 1, 1), darken(border, 0.12), { line: 0.5 })
  );
}

const smoke = (x: number, y: number, h: number, w = 2.4, op = 0.6): string =>
  `<path d="M${f(x)} ${f(y)}q${f(-h * 0.14)} ${f(-h * 0.25)} ${f(h * 0.04)} ${f(-h * 0.45)}q${f(h * 0.16)} ${f(-h * 0.22)} ${f(-h * 0.02)} ${f(-h * 0.55)}" stroke="#f0ebe0" stroke-width="${w}" fill="none" opacity="${op}" stroke-linecap="round"/>`;

/** A flame in a clay brazier. */
const brazier = (a: Art, x: number, y: number, s: number): string =>
  glow(a, x, y - 9 * s, 20 * s, '#ffb65a', 0.8) +
  a.p.shape(`M${f(x - 5 * s)} ${f(y - 7 * s)}h${f(10 * s)}l${f(-2 * s)} ${f(4 * s)}l${f(1.6 * s)} ${f(3 * s)}h${f(-9.2 * s)}l${f(1.6 * s)} ${f(-3 * s)}Z`, '#a8623e', { line: 0.45 }) + // prettier-ignore
  a.p.shape(`M${f(x - 3 * s)} ${f(y - 7 * s)}q${f(-2 * s)} ${f(-6 * s)} ${f(3 * s)} ${f(-11 * s)}q${f(4.6 * s)} ${f(5 * s)} ${f(3 * s)} ${f(11 * s)}Z`, '#ffcf6a', { line: 0.3 }); // prettier-ignore

/** Chan Chan: a royal compound of the Chimú, its long friezes in the pale mist off the sea. */
const chanChan: MonumentArt = {
  setting: 'andes',
  draw: (a) => {
    let back =
      sky(a, ['#9db4bd', '#ccd6d0', '#f1e6c8'], 84) +
      glow(a, 118, 58, 74, '#fff6da', 0.8) +
      `<circle cx="118" cy="58" r="8" fill="#fffbe9"/>` +
      waters(a, 80, 98, '#8fb0b4') +
      mist(a, 82, 26, '#f3efe0', 0.75) +
      ground(a, 96, '#d9bd8a', 'sand');
    // Other compounds, fading into the haze.
    const far = (x: number, y: number, w: number, h: number, op: number): string =>
      `<g opacity="${op}">${block(a, x, y, w, h, 24, '#d2b283', { top: '#c3a273' })}</g>`;
    back += far(66, 112, 70, 7, 0.65) + far(320, 108, 90, 7, 0.55) + far(190, 104, 60, 5, 0.4);
    back += mist(a, 104, 22, '#f3ead2', 0.7);
    const mud = '#cfa872';
    const P = view(210, 140, 25, -0.3, 0.44);
    const [W, D, H] = [6, 3.7, 1.9];
    /** A thick wall that narrows upwards, running along x or z. */
    const wall = (
      x0: number,
      z0: number,
      x1: number,
      z1: number,
      h: number,
      col = mud,
      t = 0.16,
    ): string => {
      const k = 0.07;
      if (z0 === z1)
        return (
          poly(a, [P(x1 + t, 0, z0 + t), P(x1 + t, 0, z0 - t), P(x1 + t - k, h, z0 - t + k), P(x1 + t - k, h, z0 + t - k)], darken(col, 0.28)) + // prettier-ignore
          poly(a, [P(x0 - t, 0, z0 + t), P(x1 + t, 0, z0 + t), P(x1 + t - k, h, z0 + t - k), P(x0 - t + k, h, z0 + t - k)], col) + // prettier-ignore
          poly(a, [P(x0 - t + k, h, z0 + t - k), P(x1 + t - k, h, z0 + t - k), P(x1 + t - k, h, z0 - t + k), P(x0 - t + k, h, z0 - t + k)], lighten(col, 0.3)) // prettier-ignore
        );
      return (
        poly(a, [P(x0 + t, 0, z1), P(x0 + t, 0, z0), P(x0 + t - k, h, z0), P(x0 + t - k, h, z1)], darken(col, 0.28)) + // prettier-ignore
        poly(a, [P(x0 - t, 0, z1), P(x0 + t, 0, z1), P(x0 + t - k, h, z1), P(x0 - t + k, h, z1)], col) + // prettier-ignore
        poly(a, [P(x0 - t + k, h, z1), P(x0 + t - k, h, z1), P(x0 + t - k, h, z0), P(x0 - t + k, h, z0)], lighten(col, 0.3)) // prettier-ignore
      );
    };
    let m = poly(a, [P(-W, 0, D), P(W, 0, D), P(W, 0, -D), P(-W, 0, -D)], '#c9a878');
    m += wall(-W, -D, W, -D, H) + wall(-W, -D, -W, D, H);
    // The burial platform of the ruler, in the farthest court.
    for (let i = 0; i < 4; i++) {
      const s = step((x, y, z) => P(x + 3.5, y, z - 1.7), 1.9 - i * 0.3, 1.35 - i * 0.22, i * 0.42, (i + 1) * 0.42, 1.84 - i * 0.3, 1.3 - i * 0.22); // prettier-ignore
      m += poly(a, s.side, darken(mud, 0.28)) + poly(a, s.front, lighten(mud, 0.04)) + poly(a, s.top, lighten(mud, 0.28)); // prettier-ignore
    }
    m += flight(a, [P(3.2, 0, 0.1), P(3.8, 0, 0.1), P(3.8, 1.68, -1.2), P(3.2, 1.68, -1.2)], 9, '#dcbd8c', mud); // prettier-ignore
    m += wall(1.2, -D, 1.2, D, 1.3);
    // The walk-in well with its reeds, and rows of store rooms.
    m += poly(a, [P(-5.4, 0, -1.7), P(-3.5, 0, -1.7), P(-3.5, 0, -3), P(-5.4, 0, -3)], '#4f8f92');
    let reeds = '';
    for (let i = 0; i < 16; i++) {
      const p = P(rnd(a, -5.3, -3.6), 0, -3 + rnd(a, 0, 0.5));
      reeds += `M${f(p[0])} ${f(p[1])}l${f(rnd(a, -1.5, 1.5))} -9`;
    }
    m += a.p.line(reeds, '#6f8f45', 1.1);
    for (const z of [-2.7, -1.7, -0.7])
      for (let i = 0; i < 5; i++) {
        const x = -2.7 + i * 0.72;
        const s = step((u, y, w) => P(u + x, y, w + z), 0.31, 0.32, 0, 0.62, 0.3, 0.31);
        m += poly(a, s.side, darken(mud, 0.3)) + poly(a, s.front, lighten(mud, 0.08)) + poly(a, s.top, '#b48f5e'); // prettier-ignore
        m += poly(a, patch(s.front, 0.3, 0.12, 0.7, 0.72), '#4a3220', { line: false });
      }
    m += wall(-W, 0.3, 1.2, 0.3, 1.3, lighten(mud, 0.05));
    // The great plaza: a raised bench along its far side and people gathered.
    const plaza = step((x, y, z) => P(x - 2.4, y, z + 0.95), 2.9, 0.32, 0, 0.3, 2.86, 0.3);
    m += poly(a, plaza.side, darken(mud, 0.3)) + poly(a, plaza.front, '#e2c593') + poly(a, plaza.top, '#efd9ae'); // prettier-ignore
    m += folk(a, [
      [...P(-4.4, 0.3, 1), 13, 0],
      [...P(-3.6, 0.3, 1), 14, 1, { cloth: '#e2b84a', trim: '#a8352b', head: 'feather' }],
      [...P(-2.8, 0.3, 1), 13, 2],
    ]);
    m += wall(W, -D, W, D, H);
    // The front wall and its gate, covered with friezes in relief.
    const front = (x0: number, x1: number, dir: 1 | -1): string => {
      let o = wall(x0, D, x1, D, H, '#d8b27c');
      const q: Quad = [P(x0, 0, D + 0.16), P(x1, 0, D + 0.16), P(x1, H, D + 0.1), P(x0, H, D + 0.1)]; // prettier-ignore
      const len = x1 - x0;
      const at = (x: number, y: number) => on(q, x / len, y / H);
      const cream = '#f3e0b8';
      const band = (y: number) => {
        const [p, r] = [at(0, y), at(len, y)];
        return [p[0], p[1], r[0], r[1]] as const;
      };
      o += strokes(a, [0.14, 0.24, 0.74, 0.84, 1.42, 1.52, 1.8].map(band), '#7a5630', 0.8, 0.75);
      // A net of diamonds across the middle.
      const net: (readonly [number, number, number, number])[] = [];
      const cell = 0.29;
      const n = Math.floor(len / cell);
      for (let i = 0; i <= n - 2; i += 1)
        for (const s of [0, 1]) {
          const [p, r] = [at((i + (s ? 2 : 0)) * cell, 0.86), at((i + (s ? 0 : 2)) * cell, 1.4)];
          net.push([p[0], p[1], r[0], r[1]]);
        }
      o += strokes(a, net, '#7a5630', 1.9, 0.7) + strokes(a, net, cream, 1.1, 0.95);
      // Waves along the top.
      let waves = '';
      for (let x = 0.12; x < len - 0.2; x += 0.27) {
        const [p, r, s] = [at(x, 1.57), at(x + 0.13, 1.76), at(x + 0.25, 1.57)];
        waves += `M${f(p[0])} ${f(p[1])}Q${f(p[0])} ${f(r[1])} ${f(r[0])} ${f(r[1])}Q${f(s[0] - 0.6)} ${f(r[1] + 1)} ${f(r[0] + 0.8)} ${f((r[1] + s[1]) / 2)}`;
      }
      o += a.p.line(waves, '#7a5630', 1.9, 0.6) + a.p.line(waves, cream, 1.1);
      // Fish and seabirds swim along the foot, towards the gate.
      let i = 0;
      for (let x = 0.34; x < len - 0.2; x += 0.52, i++) {
        const p = at(x, 0.49);
        const body =
          i % 3 === 2
            ? a.p.shape('M-4.6 1.6Q-3 -1.6 1 -1.4L2.2 -4.2Q4.4 -5.6 5.4 -3.6L7 -3L5 -2.4Q4 2.6 -0.6 2.8L-1 4.4H-2L-1.8 2.6Z', cream, { line: 0.5 }) // prettier-ignore
            : a.p.shape('M5.4 0Q2 -3.8 -2.4 -0.8L-5.6 -3V3L-2.4 0.8Q2 3.8 5.4 0Z', cream, { line: 0.5 }) + // prettier-ignore
              '<circle cx="2.8" cy="-0.6" r="0.6" fill="#4a3220"/>';
        o += `<g transform="translate(${f(p[0])} ${f(p[1])}) scale(${dir} 1)">${body}</g>`;
      }
      return o;
    };
    m += front(-W, -0.75, 1) + front(0.75, W, -1);
    // Tall posts with cloths beside the gate.
    for (const x of [-0.72, 0.72]) {
      const [p, q] = [P(x, 0, D + 0.2), P(x, H + 0.5, D + 0.2)];
      m += a.p.line(`M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}`, '#5a3c22', 2.2);
      m += a.p.shape(`M${f(q[0])} ${f(q[1])}l11 2l-2 5l-9 1z`, x < 0 ? '#a8352b' : '#2a7a86', { line: 0.4 }); // prettier-ignore
    }
    // A canal and green plots watered from it.
    let front2 = a.p.shape(`M${L} 222Q210 214 ${R} 234V${B}H${L}Z`, '#8a9a4c', { line: false });
    front2 += a.p.shape(`M${L} 212Q210 206 ${R} 226V234Q210 214 ${L} 221Z`, '#5f9ea6');
    front2 += a.p.line(`M${L} 211Q210 205 ${R} 225M${L} 222Q210 215 ${R} 235`, '#8a6840', 1.6);
    let maize = '';
    for (let i = 0; i < 54; i++) {
      const x = L + 4 + (i % 27) * 15 + (i > 26 ? 7 : 0);
      const y = (i > 26 ? 238 : 231) + (x - 210) * 0.02;
      maize += `M${f(x)} ${f(y)}v-9m0 4q-3 -1 -3.6 -4m3.6 6q3 -1 3.8 -4`;
    }
    front2 += a.p.line(maize, '#4f7a34', 1.2);
    front2 +=
      folk(a, [
        [128, 209, 21, 0, { pose: 'carry' }],
        [146, 210, 21, 3, { pose: 'staff' }],
        [262, 219, 21, 2, { flip: true, pose: 'offer' }],
      ]) +
      llama(a.p, 174, 212, 21, { load: '#a8352b' }) +
      llama(a.p, 202, 213, 21, { load: '#2a6a6a', col: '#b98a5e' });
    return { back, main: m, front: front2, box: [44, 62, 384, 206], tear: [170, 70, 384, 210] };
  },
};

/** Cholula: the great adobe pyramid, long since green like a hill, before snow at first light. */
const cholulaPyramid: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#2b4478', '#8488bd', '#eeb1a6', '#ffe3bd'], 148) +
      stars(a, 14, 44) +
      clouds(a, 104, 4, '#f7c3b0', 0.55, 16);
    // Popocatépetl with its breath of smoke, and the long white ridge of Iztaccíhuatl.
    for (let i = 0; i < 7; i++)
      back += glow(a, 92 + i * 11, 47 - i * 3.4 + (i % 2) * 2, 7 + i * 2, '#f7d9cc', 0.55);
    back += peaks(a, 152, '#6f7aa0', [[88, 100, 104]]);
    back += a.p.shape('M52 96L88 52L126 96L112 90L98 98L88 86L74 98L62 90Z', '#fff3ec', { line: false }); // prettier-ignore
    back += a.p.shape('M88 52L126 96L112 90L98 98L95 80Z', '#d9c8dc', { line: false, op: 0.8 });
    back += a.p.shape(`M196 152L232 112L258 104L276 90L300 96L330 84L356 104L384 112L${R} 134V152Z`, '#7a83a8', { line: false }); // prettier-ignore
    back += a.p.shape('M240 110L258 104L276 90L300 96L330 84L356 104L372 109L344 108L328 99L306 107L282 101L262 110Z', '#fdeee8', { line: false }); // prettier-ignore
    back += ridge(a, 152, '#6f8a80', 9, 6) + ground(a, 156, '#86a052');
    const [grass, adobe] = ['#6f9448', '#b98d62'];
    const P = view(214, 180, 23.5, -0.4, 0.34);
    const n = 5;
    let m = `<path d="M62 200L250 222L402 194L330 184Z" fill="#132008" opacity="0.28"/>`;
    /** An edge worn soft by centuries of weather. */
    const worn = (q: Quad, k: number): Pt[] => {
      const pts: Pt[] = [];
      for (let e = 0; e < 4; e++)
        for (let i = 0; i < 9; i++) {
          const [p, r] = [q[e]!, q[(e + 1) % 4]!];
          const t = i / 9;
          const j = e === 0 ? 0.3 : i === 0 ? 0.4 : 1;
          pts.push([
            p[0] + (r[0] - p[0]) * t + rnd(a, -k, k) * 0.5 * j,
            p[1] + (r[1] - p[1]) * t + rnd(a, -k, k) * j,
          ]);
        }
      return pts;
    };
    for (let i = 0; i < n; i++) {
      const [w, d] = [5.6 - i * 0.98, 4.6 - i * 0.82];
      const [y0, y1] = [i * 0.82, (i + 1) * 0.82];
      const s = step(P, w, d, y0, y1, w - 0.36, d - 0.36);
      const g = lighten(grass, i * 0.05);
      m += poly(a, worn(s.side, 1.6), darken(g, 0.34), { line: 0.45 });
      m += poly(a, worn(s.front, 1.6), g, { line: 0.45 });
      m += poly(a, worn(s.top, 1.2), lighten(g, 0.24), { line: 0.4 });
      // Where the turf has slipped, courses of sun-dried brick show.
      const bare: [number, number, number][] = [[[0.1, 0.24, 0], [0.4, 0.3, 1]], [[0.68, 0.22, 0]], [[0.16, 0.16, 0], [0.5, 0.26, 1]], [[0.62, 0.2, 0]], []][i] as [number, number, number][]; // prettier-ignore
      for (const [u, l, side] of bare) {
        const q = patch(side ? s.side : s.front, u, 0.1, u + l, 0.86);
        // (Seen through a ragged hole in the green.)
        const hole = a.p.id('turf');
        const rim: string[] = [];
        for (let k = 0; k < 14; k++) {
          const an = (k / 14) * Math.PI * 2;
          const g = rnd(a, 0.34, 0.52);
          rim.push(
            on(q, 0.5 + Math.cos(an) * g, 0.5 + Math.sin(an) * g)
              .map(f)
              .join(' '),
          );
        }
        a.p.defs.push(`<clipPath id="${hole}"><path d="M${rim.join('L')}Z"/></clipPath>`);
        m += `<g clip-path="url(#${hole})">${stones(a, q, 5, 7, side ? darken(adobe, 0.3) : adobe, { vary: 0.12, line: 0.25 })}</g>`;
        m += a.p.line(`M${rim.join('L')}Z`, darken(grass, 0.45), 0.9, 0.8);
      }
      // Bushes along the ledges.
      for (let k = 0; k < 9 - i; k++) {
        const p = on(s.front, rnd(a, 0.02, 0.98), 1);
        const r = rnd(a, 2.4, 5);
        const c = mix('#4f7a38', '#a8a04a', rnd(a, 0, 0.5));
        m += `<circle cx="${f(p[0])}" cy="${f(p[1] - r * 0.4)}" r="${f(r)}" fill="${c}" stroke="#22301a" stroke-width="0.35"/><circle cx="${f(p[0] - r * 0.3)}" cy="${f(p[1] - r * 0.8)}" r="${f(r * 0.4)}" fill="${lighten(c, 0.3)}"/>`;
      }
      let tufts = '';
      for (let k = 0; k < 24; k++) {
        const p = on(k % 3 ? s.front : s.side, a.r(), rnd(a, 0.05, 0.8));
        tufts += `M${f(p[0])} ${f(p[1])}l0.8 -3m0.8 3l1.4 -2.4`;
      }
      m += a.p.line(tufts, darken(grass, 0.4), 0.5, 0.65);
    }
    // The old stone stair, half kept clear, a path, and a small altar where offerings are made.
    m += flight(a, [P(-0.75, 0, 4.72), P(0.75, 0, 4.72), P(0.7, 1.64, 3.1), P(-0.7, 1.64, 3.1)], 12, '#cbbda0', '#b5a589'); // prettier-ignore
    m += a.p.line(
      `M${[P(0, 1.64, 3.1), P(0.7, 2.4, 2.2), P(-0.5, 3.2, 1.5), P(0.1, 4.1, 0.6)].map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}`,
      '#d8c290',
      2,
      0.85,
    );
    const top = P(0, 4.1, 0);
    m += block(a, top[0], top[1] + 1, 17, 6, 8, '#d9cdb4') + block(a, top[0], top[1] - 5, 11, 4, 6, '#c9bca0'); // prettier-ignore
    const life = smoke(top[0] + 3, top[1] - 10, 34) + glow(a, top[0] + 2, top[1] - 11, 12, '#ffb65a'); // prettier-ignore
    // The town's edge: white houses, magueys, people on their way to market.
    const house = (x: number, y: number, w: number, h: number, band: string): string =>
      block(a, x, y, w, h, 11, '#efe6d4', { top: '#d8ccb4' }) +
      `<rect x="${f(x - w / 2)}" y="${f(y - h + 1.5)}" width="${w}" height="3" fill="${band}"/><rect x="${f(x - 3)}" y="${f(y - h * 0.62)}" width="6" height="${f(h * 0.62)}" fill="#3a241a"/>`;
    const maguey = (x: number, y: number, s: number): string => {
      let d = '';
      for (let i = 0; i < 9; i++) {
        const an = Math.PI * (0.06 + (0.88 * i) / 8);
        const [cx, cy] = [Math.cos(an), Math.sin(an)];
        d += `M${f(x - cy * s * 0.12)} ${f(y)}Q${f(x + cx * s * 0.6 - cy * s * 0.1)} ${f(y - cy * s * 0.6)} ${f(x + cx * s)} ${f(y - cy * s)}Q${f(x + cx * s * 0.6 + cy * s * 0.12)} ${f(y - cy * s * 0.42)} ${f(x + cy * s * 0.12)} ${f(y)}Z`;
      }
      return a.p.shape(d, '#6f9a8a', { line: 0.4 });
    };
    const front =
      house(42, 206, 34, 17, '#a8352b') +
      house(82, 214, 28, 15, '#2a8a8a') +
      house(382, 210, 32, 17, '#a8352b') +
      maguey(30, 234, 17) +
      maguey(66, 238, 14) +
      maguey(388, 236, 17) +
      maguey(348, 238, 13) +
      folk(a, [
        [132, 226, 22, 0, { pose: 'carry' }],
        [150, 230, 22, 1, { pose: 'carry', head: 'hair' }],
        [168, 232, 21, 3, { head: 'hair' }],
        [216, 234, 24, 2, { pose: 'staff' }],
        [272, 232, 23, 4, { flip: true, pose: 'offer', head: 'hair' }],
        [290, 235, 23, 0, { flip: true, head: 'hair' }],
      ]);
    return {
      back,
      main: m,
      front,
      life,
      ramp: true,
      box: [68, 58, 382, 214],
      tear: [107, 74, 334, 260],
    };
  },
};

/** Mesa Verde: the village under the great sandstone arch, warm against a winter evening. */
const cliffPalace: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    const rock = '#b98a62';
    let back = sky(a, ['#3a4f7c', '#8a93b4', '#f0c4a4'], 52) + clouds(a, 26, 3, '#e8c4b8', 0.5, 10);
    // The mesa's rim under snow, with juniper and piñon.
    back += a.p.shape(`M${L} 40Q90 32 170 38T320 34T${R} 40V${B}H${L}Z`, rock, { line: false });
    let streaks = '';
    for (let i = 0; i < 60; i++) {
      const x = rnd(a, L, R);
      const y = rnd(a, 44, 90);
      streaks += `M${f(x)} ${f(y)}q${f(rnd(a, -3, 3))} ${f(rnd(a, 10, 20))} ${f(rnd(a, -2, 2))} ${f(rnd(a, 24, 60))}`;
    }
    back += a.p.line(streaks, '#6a4632', 1.6, 0.24);
    back += a.p.line(`M${L} 64Q120 54 210 58T${R} 60M${L} 82Q60 74 96 76M330 76Q370 74 ${R} 80M${L} 118Q30 112 44 114M372 112Q392 108 ${R} 114`, '#6a4632', 1.2, 0.6); // prettier-ignore
    back += a.p.shape(`M${L} 44Q90 37 170 43T320 39T${R} 45V36Q360 28 320 30T170 33T${L} 35Z`, '#f3f2f2'); // prettier-ignore
    for (let i = 0; i < 16; i++) {
      const x = 22 + i * 25 + rnd(a, -5, 5);
      const h = rnd(a, 11, 20);
      back += grove(a, [[x, 38, h, 'cypress', '#3a5240']]);
      back += `<path d="M${f(x - h * 0.1)} ${f(38 - h * 0.4)}L${f(x)} ${f(38 - h)}L${f(x + h * 0.06)} ${f(38 - h * 0.5)}Z" fill="#f3f2f2" opacity="0.85"/>`;
    }
    // The alcove: a deep dark hollow under an arched roof of stone.
    const id = a.p.id('cave');
    a.p.defs.push(
      `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a16"/><stop offset="0.5" stop-color="#4a2e22"/><stop offset="1" stop-color="#7a4f36"/></linearGradient>`,
    );
    const arch = 'M22 196Q30 112 110 82Q210 50 320 80Q398 106 400 192';
    back += `<path d="${arch}L380 214H40Z" fill="url(#${id})" stroke="#241612" stroke-width="1"/>`;
    back += a.p.line('M40 180Q56 116 122 92Q212 64 310 92Q376 116 386 176M62 170Q84 118 140 102Q214 82 300 102Q352 120 366 166', '#1f1310', 1.4, 0.5); // prettier-ignore
    back += a.p.line(arch, '#e8b98a', 1.6, 0.7);
    const wall = '#d9ab78';
    /** A stone house: courses, beam ends, small doors in the shape of a T. */
    const room = (x: number, y: number, w: number, h: number, d: number, k = 0): string => {
      const col = k % 3 === 1 ? lighten(wall, 0.1) : k % 3 ? darken(wall, 0.08) : wall;
      let o = block(a, x, y, w, h, d, col, { top: '#a8835c' });
      o += courses(a, x - w / 2, x + w / 2, y, h, Math.round(h / 3), col, 0.42);
      const storeys = Math.max(1, Math.round(h / 17));
      const sh = h / storeys;
      for (let s = 0; s < storeys; s++) {
        const y0 = y - s * sh;
        let beams = '';
        for (let b = 0; b < Math.floor(w / 5); b++)
          beams += `M${f(x - w / 2 + 3 + b * 5)} ${f(y0 - sh + 2.6)}v1.2`;
        o += a.p.line(beams, '#4a2f1c', 1.5);
        const n = Math.max(1, Math.floor(w / 15));
        for (let i = 0; i < n; i++) {
          const cx = x - w / 2 + (w * (i + 0.5)) / n;
          const by = y0 - sh * 0.2;
          o +=
            (s + i + k) % 2
              ? `<path d="M${f(cx - 1.4)} ${f(by)}v-4h-1.4v-4.4h5.6v4.4h-1.4v4z" fill="#2a1710"/>`
              : `<path d="${archPath(cx, by - 3, 3, 4, 'flat')}" fill="#2a1710"/>`;
        }
      }
      return o;
    };
    // Rows of rooms, back to front; a square tower that nearly meets the roof, and a round one.
    let m = `<path d="M34 206Q210 176 388 204L376 214H44Z" fill="#8a6244"/>`;
    m +=
      room(70, 172, 34, 24, 7, 1) +
      room(108, 164, 40, 34, 7, 2) +
      room(306, 166, 44, 32, -7, 0) +
      room(346, 174, 32, 24, -7, 1);
    m +=
      room(150, 162, 36, 44, 7, 0) + room(186, 160, 34, 34, 7, 1) + room(258, 160, 44, 38, -6, 2);
    m += room(222, 164, 26, 72, 8, 1);
    m +=
      room(88, 184, 30, 22, 7, 0) + room(300, 182, 34, 30, -7, 2) + room(336, 188, 28, 18, -7, 0);
    // The round tower, narrowing upwards.
    m += drum(a, 172, 184, 13.5, 47, '#e2b684', { rxTop: 11, k: 0.24, top: '#a8835c' });
    for (let i = 1; i < 15; i++)
      m += a.p.line(
        `M${f(158.6 + i * 0.17)} ${f(184 - i * 3.1)}q13.4 5.6 ${f(26.8 - i * 0.34)} 0`,
        '#6a4a30',
        0.4,
        0.5,
      );
    m += `<path d="${archPath(170, 172, 4, 6, 'flat')}${archPath(176, 156, 3, 4, 'flat')}" fill="#2a1710"/>`;
    m +=
      room(130, 188, 34, 28, 6, 2) + room(262, 188, 36, 26, -6, 1) + room(214, 186, 28, 20, 6, 0);
    // Kivas: round rooms under the plaza, entered by ladders through the roof.
    for (const [x, y, r] of [
      [78, 204, 19],
      [128, 210, 21],
      [186, 209, 20],
      [244, 211, 21],
      [302, 207, 20],
      [350, 203, 16],
    ] as const) {
      m += drum(a, x, y + 6, r, 8, '#c99a6a', { k: 0.28, top: '#b08a62' });
      m += `<rect x="${f(x - 3.4)}" y="${f(y - 4)}" width="6.8" height="3.6" fill="#20110c"/>`;
      m += a.p.line(`M${f(x - 1.6)} ${f(y - 1)}l5 -19M${f(x + 1.8)} ${f(y - 1)}l5 -19M${f(x)} ${f(y - 7)}h3.4M${f(x + 1.3)} ${f(y - 12)}h3.4`, '#6a4526', 1); // prettier-ignore
    }
    let lights = '';
    for (const [x, y, r] of [
      [150, 140, 22],
      [226, 122, 20],
      [186, 146, 18],
      [262, 142, 24],
      [90, 158, 20],
      [312, 152, 24],
      [128, 200, 18],
      [244, 200, 18],
    ] as const)
      lights += glow(a, x, y, r, '#ffb65a', 0.62);
    lights += smoke(188, 190, 42, 2, 0.4) + smoke(304, 188, 40, 2, 0.4);
    lights += folk(a, [
      [106, 204, 15, 0, { head: 'band', pose: 'carry' }],
      [158, 209, 16, 3, { head: 'band' }],
      [216, 209, 16, 2, { head: 'hair', pose: 'offer' }],
      [272, 208, 16, 1, { head: 'band', pose: 'staff', flip: true }],
      [328, 203, 15, 4, { head: 'hair', flip: true }],
    ]);
    // The snowy slope before it.
    let front = a.p.shape(`M${L} 200Q40 214 90 220Q210 230 320 220Q390 212 ${R} 196V${B}H${L}Z`, '#e6e6ea', { line: 0.5 }); // prettier-ignore
    for (const [x, y, s] of [
      [40, 220, 9],
      [120, 230, 8],
      [268, 232, 9],
      [352, 224, 11],
      [196, 236, 6],
    ] as const)
      front +=
        a.p.shape(`M${x - s} ${y + s * 0.5}l${s * 0.4} ${-s}l${s} ${-s * 0.2}l${s * 0.7} ${s * 1.1}z`, '#a87a58') + // prettier-ignore
        a.p.shape(`M${x - s * 0.62} ${y - s * 0.4}l${s} ${-s * 0.35}l${s * 0.35} ${s * 0.4}q${-s * 0.7} ${s * 0.1} ${-s * 1.35} ${-s * 0.05}z`, '#ffffff', { line: false }); // prettier-ignore
    front += grove(a, [
      [28, 232, 46, 'cypress', '#35503c'],
      [390, 230, 52, 'cypress', '#35503c'],
      [372, 236, 34, 'cypress', '#3f5a44'],
      [62, 238, 28, 'cypress', '#3f5a44'],
    ]);
    front += `<path d="M24 210l4 -24l2 15l-3 10zM386 206l4 -28l2.4 18l-3 11zM369 220l3 -18l1.8 11z" fill="#f6f6f8" opacity="0.88"/>`;
    let flakes = '';
    for (let i = 0; i < 70; i++)
      flakes += `<circle cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, T, B))}" r="${f(rnd(a, 0.5, 1.2))}"/>`;
    front += `<g fill="#ffffff" opacity="0.75">${flakes}</g>`;
    const near = (d: string) =>
      `<g transform="translate(210 200) scale(1.1) translate(-210 -200)">${d}</g>`;
    return { back, main: near(m), front, life: near(lights), box: [34, 78, 386, 216] };
  },
};

/** Chichén Itzá: late sun rakes the north stair, and light runs down it like a serpent. */
const elCastillo: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#4a78a8', '#b9c4ae', '#ffdf98', '#ffc46a'], 162) +
      sunDisc(a, 376, 118, 12, '#ffd98a') +
      clouds(a, 48, 4, '#ffeecb', 0.7, 30) +
      clouds(a, 104, 3, '#ffe0a8', 0.6, 10);
    back += thicket(a, L, R, 166, 15, '#6f8038');
    // A colonnaded hall far to the left.
    back += block(a, 50, 172, 58, 16, 10, '#cdb98e') + block(a, 50, 156, 36, 9, 7, '#d6c398');
    for (let i = 0; i < 7; i++)
      back += block(a, 27 + i * 8, 176, 3, 13, 0, '#e2d0a6', { line: 0.3 });
    back += ground(a, 170, '#e0cc98', 'none');
    back += a.p.shape(`M${L} 196Q80 188 150 200L120 ${B}H${L}Z`, '#8f9a4c', { line: false, op: 0.9 }); // prettier-ignore
    back += a.p.shape(`M${R} 190Q370 188 340 200L372 ${B}H${R}Z`, '#a8a650', { line: false, op: 0.9 }); // prettier-ignore
    const [lit, dim] = ['#f3d596', '#a9977e'];
    const P = view(200, 180, 22.6, -0.4, 0.28);
    const [half, top, H, n] = [5.5, 2, 4.75, 9];
    const at = (t: number) => half + (top - half) * t;
    let m = `<path d="M60 194L186 230L40 226L${L} 206Z" fill="#4a3a20" opacity="0.32"/>`;
    for (let i = 0; i < n; i++) {
      const [w0, w1] = [at(i / n), at(i / n) - 0.13];
      const s = step(P, w0, w0, (H * i) / n, (H * (i + 1)) / n, w1, w1);
      m += poly(a, s.side, lit) + poly(a, s.front, dim) + poly(a, s.top, '#f0dcae');
      // Sunken panels in each terrace.
      for (const [q, c] of [
        [s.front, darken(dim, 0.2)],
        [s.side, darken(lit, 0.16)],
      ] as const)
        for (const side of [0, 1])
          for (let k = 0; k < 4; k++) {
            const u = side * 0.6 + 0.03 + k * 0.095;
            m += poly(a, patch(q, u, 0.2 + (k % 2) * 0.12, u + 0.07, 0.8), c, { line: 0.25 });
          }
    }
    // The western stair in full sun, then the northern with its serpent of light.
    const sw = 1.05;
    m += flight(a, [P(half + 0.42, 0, sw), P(half + 0.42, 0, -sw), P(top, H, -sw), P(top, H, sw)], 26, '#ffe7b4', '#f3d596', 0.12); // prettier-ignore
    const stair: Quad = [P(-sw, 0, half + 0.42), P(sw, 0, half + 0.42), P(sw, H, top), P(-sw, H, top)]; // prettier-ignore
    m += flight(a, stair, 26, '#bca88a', '#9c8a72', 0.12);
    let snake = '';
    for (let i = 0; i < 7; i++) {
      const [v0, v1] = [i / 7.2, (i + 1) / 7.2];
      const [p, q, r] = [on(stair, 0.985, v0), on(stair, 0.985, v1 - 0.015), on(stair, 0.875, v0 + 0.02)]; // prettier-ignore
      snake += `M${f(p[0])} ${f(p[1])}L${f(q[0])} ${f(q[1])}L${f(r[0])} ${f(r[1])}Z`;
    }
    m += a.p.shape(snake, '#ffe9a6', { line: 0.4 });
    // Serpent heads at the foot of the stair.
    const head = (p: Pt, dir: 1 | -1, c: string): string =>
      `<g transform="translate(${f(p[0])} ${f(p[1])}) scale(${dir} 1)">${a.p.shape('M-5 1V-9Q0 -14 7 -11L15 -8Q18 -5 14 -4L7 -3.4L15 0Q14 3 8 3H-3Z', c)}<circle cx="6" cy="-7.6" r="1.5" fill="#3a2418"/>${a.p.line('M9 -4.2l1 2m1.4 -2.4l0.8 2M8 3l5 1.6l-2 1M-3 -6q3 2 0 5', '#3a2418', 0.6)}</g>`;
    m += head(P(-sw + 0.1, 0, half + 0.6), -1, '#b5a286') + head(P(sw - 0.1, 0, half + 0.66), 1, '#ffe2a0'); // prettier-ignore
    // The temple: three openings to the north, red bands, a crest along the roof.
    const S1 = step(P, 1.55, 1.5, H, H + 0.95, 1.5, 1.45);
    m += poly(a, S1.side, lit) + poly(a, S1.front, dim);
    for (const [u, w] of [
      [0.14, 0.15],
      [0.4, 0.2],
      [0.71, 0.15],
    ] as const)
      m += poly(a, patch(S1.front, u, 0, u + w, 0.74), '#2a1812');
    m += poly(a, patch(S1.side, 0.38, 0, 0.6, 0.72), '#5a3422');
    const S2 = step(P, 1.62, 1.57, H + 0.95, H + 1.32, 1.56, 1.5);
    m += poly(a, S2.side, '#cf6a44') + poly(a, S2.front, '#8f4438') + poly(a, S2.top, '#f0dcae');
    for (let k = 0; k < 7; k++)
      m += poly(a, patch(S2.front, 0.06 + k * 0.13, 0.25, 0.12 + k * 0.13, 0.75), '#d8c39c', {
        line: 0.25,
      });
    let crest = '';
    for (let k = 0; k < 9; k++) {
      const p = P(-1.4 + k * 0.35, H + 1.32, 1.5);
      crest += `M${f(p[0] - 2.6)} ${f(p[1])}v-4l2.6 -3.4l2.6 3.4v4z`;
    }
    m += a.p.shape(crest, '#c9b48e', { line: 0.4 });
    const front =
      folk(a, [
        [70, 218, 20, 0, { pose: 'raise' }],
        [88, 222, 21, 1, { head: 'hair', pose: 'raise' }],
        [36, 230, 21, 2],
        [52, 226, 21, 3, { head: 'hair' }],
        [260, 230, 24, 1, { flip: true, cloth: '#2a8a8a', trim: '#e2b84a', pose: 'raise' }],
        [282, 232, 24, 0, { flip: true, pose: 'staff' }],
        [306, 230, 23, 4, { flip: true, head: 'hair' }],
        [356, 224, 22, 2, { flip: true }],
        [372, 228, 22, 3, { flip: true, head: 'hair' }],
      ]) +
      thicket(a, L, 36, 242, 14, '#5f7a34') +
      thicket(a, 386, R, 242, 15, '#5f7a34');
    return { back, main: m, front, box: [56, 26, 350, 218], tear: [91, 46, 314, 280] };
  },
};

/** Tiwanaku: the gateway cut from one stone, the rising sun of the high plain in its door. */
const gateSun: MonumentArt = {
  setting: 'andes',
  draw: (a) => {
    let back = sky(a, ['#1f3f7c', '#5b86b8', '#f3d9a4', '#ffd487'], 166);
    back += peaks(a, 168, '#7d87a4', [
      [44, 46, 52],
      [84, 62, 58],
      [366, 74, 66],
      [402, 44, 40],
    ]);
    back += a.p.shape('M62 129L84 106L108 131L98 128L90 134L80 126L72 133ZM338 124L366 94L396 126L382 122L372 130L360 120L350 129ZM30 132L44 122L58 134L46 131Z', '#fbf4ee', { line: false }); // prettier-ignore
    back += ridge(a, 168, '#a89a6a', 6, 7) + ground(a, 170, '#c9ae62', 'sand');
    // The walls of the great court: tall uprights with smaller stones between.
    const red = '#b98a6a';
    for (const [x0, x1] of [
      [L - 6, 92],
      [334, R + 6],
    ] as const) {
      back += stones(a, [[x0, 192], [x1, 192], [x1, 172], [x0, 172]], 3, 11, red, { vary: 0.2 }); // prettier-ignore
      for (let x = x0 + 4; x < x1 - 3; x += 18)
        back += block(a, x, 194, 7, 32 + ((x * 7) % 6), 3, darken('#c79a78', 0.06));
    }
    // Paving, with the light of dawn lying through the door.
    back += poly(a, [[96, 196], [330, 196], [398, B], [30, B]], '#bfa987', { line: 0.4 }); // prettier-ignore
    const joints: (readonly [number, number, number, number])[] = [];
    for (let i = -5; i <= 5; i++) joints.push([213 + i * 22, 196, 213 + i * 34, B]);
    for (const y of [204, 215, 228]) joints.push([96 - (y - 196) * 1.5, y, 330 + (y - 196) * 1.6, y]); // prettier-ignore
    back += strokes(a, joints, '#7a6648', 0.6, 0.55);
    // Seen through the doorway: the plain, and the sun on its edge.
    back += sunDisc(a, 213, 158, 13, '#ffe08a') + glow(a, 213, 158, 40, '#fff1c0', 0.9);
    const stone = '#97959c';
    const [x0, x1, y0, yT] = [96, 330, 206, 58];
    const [dl, dr, dt] = [190, 236, 132];
    let m = `<path d="M96 206H190L176 236H40ZM236 206H330L392 236H252Z" fill="#241a10" opacity="0.38"/>`;
    m += poly(a, [[x1, y0], [x1 + 14, y0 - 5], [x1 + 14, yT - 5], [x1, yT]], darken(stone, 0.36)); // prettier-ignore
    m += poly(
      a,
      [
        [x0, yT],
        [x1, yT],
        [x1 + 14, yT - 5],
        [x0 + 14, yT - 5],
      ],
      lighten(stone, 0.36),
    );
    // The door's own thickness, lit from beyond.
    m += poly(a, [[dl, y0], [dl + 8, y0 - 4], [dl + 8, dt + 3], [dl, dt]], '#e3b878') + poly(a, [[dl, dt], [dr, dt], [dr, dt + 6], [dl + 8, dt + 6]], '#5d5450'); // prettier-ignore
    m += a.p.shape(`M${x0} ${y0}V${yT}H${x1}V${y0}H${dr}V${dt}H${dl}V${y0}Z`, stone, { line: 0.8 });
    m += a.p.line(`M${dl} ${y0}V${dt}H${dr}V${y0}`, '#ffd98c', 1.6, 0.85);
    // Two plain steps frame the door; the face below the frieze is smooth.
    m += a.p.line(`M${dl - 6} ${y0}V${dt - 6}H${dr + 6}V${y0}`, darken(stone, 0.35), 0.8);
    let grain = '';
    for (let i = 0; i < 60; i++) {
      const x = rnd(a, x0 + 4, x1 - 6);
      const y = rnd(a, 142, 202);
      if (x > dl - 8 && x < dr + 8) continue;
      grain += `M${f(x)} ${f(y)}h${f(rnd(a, 1, 5))}`;
    }
    m += a.p.line(grain, darken(stone, 0.4), 0.5, 0.45);
    // The frieze: three rows of small winged attendants turned towards the middle.
    const [light, dark] = [lighten(stone, 0.34), darken(stone, 0.45)];
    m += poly(a, [[x0 + 5, 126], [x1 - 5, 126], [x1 - 5, 66], [x0 + 5, 66]], darken(stone, 0.18)); // prettier-ignore
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < 6; i++)
        for (const s of [-1, 1]) {
          const cx = 213 + s * (35 + i * 14.6);
          const y = 82.4 + r * 14.8;
          m += `<rect x="${f(cx - 6.4)}" y="${f(y - 13)}" width="12.8" height="13" fill="${lighten(stone, 0.08)}" stroke="${dark}" stroke-width="0.5"/>`;
          m += `<g transform="translate(${f(cx)} ${f(y)}) scale(${-s} 1)">${a.p.shape('M-3.4 -1H2.4L1.4 -4.4L2.8 -6L-0.4 -6.6L-4.8 -9.4L-4 -4.6Z', light, { line: 0.35 })}<circle cx="1.2" cy="-8.4" r="1.9" fill="${light}" stroke="#241a14" stroke-width="0.35"/>${a.p.line('M4.6 -1V-11M-0.4 -10.8l1 -1.4l1 1.2l1 -1.2', dark, 0.7)}</g>`;
        }
    let key = '';
    for (let x = x0 + 8; x < x1 - 14; x += 12) key += `M${x} 124.6v-6.6h8v4.4h-4.4v-2`;
    m += `<rect x="${x0 + 5}" y="112.6" width="${x1 - x0 - 10}" height="13.4" fill="${lighten(stone, 0.05)}" stroke="${dark}" stroke-width="0.5"/>`;
    m += a.p.line(key, dark, 1.5, 0.9) + a.p.line(key, light, 0.8);
    // The central figure in relief: a still, frontal form with a rayed head and two staffs.
    m += `<rect x="188" y="62" width="50" height="50.6" fill="${darken(stone, 0.12)}" stroke="${dark}" stroke-width="0.6"/>`;
    let rays = '';
    for (let i = 0; i < 17; i++) {
      const an = Math.PI * (-0.18 + (1.36 * i) / 16);
      const [c, s] = [Math.cos(an), Math.sin(an)];
      rays += `M${f(213 + c * 7)} ${f(79 - s * 7)}L${f(213 + c * 14)} ${f(79 - s * 13.4)}`;
    }
    m += a.p.line(rays, dark, 2.4) + a.p.line(rays, light, 1.5);
    m += a.p.shape('M206.4 73q6.6 -2.4 13.2 0q1.6 5 0.4 9q-2.6 4.4 -7 4.4t-7 -4.4q-1.2 -4 0.4 -9z', lighten(stone, 0.46), { line: 0.6 }); // prettier-ignore
    m += a.p.line('M206.2 75.2q6.8 -1.8 13.6 0M213 76.6v3.6q-1.4 0.6 -1.6 0.2M210.8 83.2q2.2 1 4.4 0', dark, 0.7); // prettier-ignore
    m += `<circle cx="209.8" cy="78.4" r="1.1" fill="${dark}"/><circle cx="216.2" cy="78.4" r="1.1" fill="${dark}"/>`;
    m += a.p.shape('M206 86.8q7 2.4 14 0l3.4 14.8h-20.8z', lighten(stone, 0.32), { line: 0.6 });
    m += a.p.line('M203.8 96.4h18.4M203.2 99h19.6', dark, 0.7, 0.8) + a.p.line('M209 89l4 3.4l4 -3.4', dark, 0.7, 0.8); // prettier-ignore
    m += a.p.line('M204 90l-8 3M222 90l8 3', light, 2.4) + a.p.line('M195.4 84v22M230.6 84v22', dark, 3) + a.p.line('M195.4 84v22M230.6 84v22', light, 1.8); // prettier-ignore
    m += a.p.shape('M197 111.6v-3h4v-3h5v-3h14v3h5v3h4v3z', lighten(stone, 0.2), { line: 0.5 });
    const front =
      glow(a, 213, 206, 34, '#ffe6a2', 0.55) +
      folk(a, [
        [70, 220, 24, 0, { pose: 'raise' }],
        [90, 226, 25, 1],
        [170, 226, 26, 2, { cloth: '#efe6d2', trim: '#a8352b', pose: 'offer' }],
        [258, 226, 26, 0, { flip: true, pose: 'staff' }],
      ]) +
      llama(a.p, 312, 232, 25, { flip: true, load: '#a8352b' }) +
      llama(a.p, 346, 236, 26, { flip: true, col: '#c79c6c' }) +
      llama(a.p, 380, 230, 23, { flip: true });
    return { back, main: m, front, box: [96, 53, 344, 207], tear: [140, 53, 340, 200] };
  },
};

/** Mitla: the hall of columns on its patio by night, every wall a mosaic of cut stone. */
const mitlaColumns: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#121c3f', '#2b3f70', '#5f6f98'], 112) +
      stars(a, 80, 96) +
      moon(a, 74, 46, 11) +
      clouds(a, 86, 3, '#6f7fa8', 0.4, 16) +
      ridge(a, 112, '#2f4260', 22, 5) +
      ridge(a, 116, '#26384a', 9, 7);
    back += ground(a, 114, '#4a4a52', 'none');
    const [stucco, field, cream] = ['#d8ccb2', '#8f3327', '#f0e2c0'];
    // The paved patio.
    back += poly(a, [[104, 196], [316, 196], [R, B], [L, B]], '#8f877c', { line: false }); // prettier-ignore
    const flags: (readonly [number, number, number, number])[] = [];
    for (let i = -6; i <= 6; i++) flags.push([210 + i * 19, 196, 210 + i * 36, B]);
    for (const y of [203, 212, 224]) flags.push([L, y, R, y]);
    back += strokes(a, flags, '#4a4440', 0.6, 0.55);
    /** One panel of fret, laid out along a face; three patterns take turns. */
    const fret = (q: Quad, n: number, kind: number): string => {
      const out = poly(a, q, field, { line: 0.6 });
      const L2 = (pts: [number, number][]) =>
        pts
          .map(([u, v], i) => {
            const [x, y] = on(q, u, v);
            return `${i ? 'L' : 'M'}${f(x)} ${f(y)}`;
          })
          .join('');
      let d = '';
      for (let i = 0; i < n; i++) {
        const [u, w] = [i / n, 1 / n];
        const at = (x: number, y: number): [number, number] => [u + x * w, y];
        if (kind === 0)
          d += L2([at(0.05, 0.14), at(0.28, 0.14), at(0.28, 0.4), at(0.5, 0.4), at(0.5, 0.66), at(0.72, 0.66), at(0.72, 0.88), at(0.95, 0.88), at(0.95, 0.2), at(0.7, 0.2), at(0.7, 0.44)]); // prettier-ignore
        else if (kind === 1)
          d += L2([at(0, 0.5), at(0.25, 0.9), at(0.5, 0.5), at(0.75, 0.1), at(1, 0.5)]) + L2([at(0, 0.5), at(0.25, 0.1), at(0.5, 0.5), at(0.75, 0.9), at(1, 0.5)]) + L2([at(0.2, 0.5), at(0.3, 0.5)]) + L2([at(0.7, 0.5), at(0.8, 0.5)]); // prettier-ignore
        else
          d += L2([at(0.08, 0.12), at(0.92, 0.12), at(0.92, 0.88), at(0.3, 0.88), at(0.3, 0.42), at(0.66, 0.42), at(0.66, 0.64)]); // prettier-ignore
      }
      return out + a.p.line(d, '#5a1d16', 2.3, 0.7) + a.p.line(d, cream, 1.35);
    };
    /** A wall of the palace: frames of stucco round three rows of fret. */
    const face = (
      q: Quad,
      cols: readonly (readonly [number, number])[],
      seed: number,
      tone = 0,
    ) => {
      let o = poly(a, q, darken(stucco, tone), { line: 0.6 });
      cols.forEach(([u0, u1], c) => {
        for (let r = 0; r < 3; r++) {
          const [v0, v1] = [0.17 + r * 0.265, 0.17 + r * 0.265 + 0.2];
          const p = patch(q, u0, v0, u1, v1);
          const len = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
          o += poly(a, patch(q, u0 - 0.006, v0 - 0.022, u1 + 0.006, v1 + 0.022), lighten(stucco, 0.2), { line: 0.4 }); // prettier-ignore
          o += fret(p, Math.max(2, Math.round(len / 12)), (r + c + seed) % 3);
        }
      });
      o += poly(a, patch(q, -0.004, 0, 1.004, 0.1), darken('#a5432f', tone), { line: 0.5 });
      return o + poly(a, patch(q, -0.004, 0.955, 1.004, 1.03), darken('#a5432f', tone), { line: 0.5 }); // prettier-ignore
    };
    const plinth = (q: Quad) => poly(a, q, '#a79c88', { line: 0.6 });
    // The halls on either side of the patio, seen along their fronts.
    back += plinth([[L - 20, 250], [98, 200], [98, 190], [L - 20, 232]]) + poly(a, [[L - 20, 232], [98, 190], [84, 186], [L - 20, 214]], '#bdb29c'); // prettier-ignore
    back += face([[L - 20, 222], [88, 187], [88, 139], [L - 20, 140]], [[0.2, 0.46], [0.52, 0.72], [0.78, 0.94]], 1, 0.16); // prettier-ignore
    back += poly(
      a,
      [
        [L - 20, 140],
        [88, 139],
        [82, 133],
        [L - 20, 128],
      ],
      '#7d766c',
    );
    back += plinth([[322, 200], [R + 20, 250], [R + 20, 232], [322, 190]]) + poly(a, [[322, 190], [R + 20, 232], [R + 20, 214], [336, 186]], '#a59b88'); // prettier-ignore
    back += face([[332, 187], [R + 20, 222], [R + 20, 140], [332, 139]], [[0.06, 0.22], [0.28, 0.48], [0.54, 0.8]], 2, 0.3); // prettier-ignore
    back += poly(
      a,
      [
        [332, 139],
        [R + 20, 140],
        [R + 20, 128],
        [338, 133],
      ],
      '#6d665c',
    );
    // The hall of columns.
    let m = plinth([[70, 201], [350, 201], [350, 187], [70, 187]]); // prettier-ignore
    m += courses(a, 70, 350, 201, 14, 2, '#a79c88', 0.6);
    m += poly(a, [[84, 106], [336, 106], [328, 97], [92, 97]], '#b9ad96'); // prettier-ignore
    let beams = '';
    for (let x = 90; x < 334; x += 7) beams += `M${x} 108.6v0.1`;
    const wall: Quad = [[78, 187], [342, 187], [338, 106], [82, 106]]; // prettier-ignore
    m += face(wall, [[0.03, 0.17], [0.2, 0.335], [0.665, 0.8], [0.83, 0.97]], 0); // prettier-ignore
    m += a.p.line(beams, '#4a2a1c', 2.6);
    // Three doorways; inside, by lamplight, the great plain columns that carry the roof.
    for (const [u, k] of [
      [0.4, 0],
      [0.5, 1],
      [0.6, 2],
    ] as const) {
      const d = patch(wall, u - 0.034, 0, u + 0.034, 0.62);
      const [cx, by] = on(wall, u, 0);
      const h = by - on(wall, u, 0.62)[1];
      m += poly(a, d, '#3a1c12', { line: 0.8 });
      m += glow(a, cx, by - h * 0.4, 24, '#ff9f4a', 0.55);
      m += poly(a, patch(wall, u - 0.034, 0, u + 0.034, 0.08), '#c98a4a', { line: false });
      const x = cx + (1 - k) * 2.4;
      m += drum(a, x, by - 4, 4.4, h - 6, '#f0c98a', { k: 0.2, rxTop: 3.6, line: 0.4 });
      m += poly(a, patch(wall, u - 0.045, 0.62, u + 0.045, 0.72), lighten(stucco, 0.25));
      m += fret(patch(wall, u - 0.045, 0.75, u + 0.045, 0.92), 2, (k + 1) % 3);
    }
    m += flight(a, [[166, 208], [254, 208], [250, 187], [170, 187]], 6, '#c9bda4', '#b3a68e', 0.05); // prettier-ignore
    const life =
      glow(a, 210, 214, 60, '#ffb65a', 0.35) +
      folk(a, [
        [194, 190, 20, 0, { cloth: '#efe6d2', trim: '#e2b84a', pose: 'raise' }],
        [225, 190, 20, 1, { flip: true }],
      ]);
    const front =
      brazier(a, 150, 214, 1.1) +
      brazier(a, 270, 214, 1.1) +
      folk(a, [
        [118, 226, 25, 2, { pose: 'offer' }],
        [136, 230, 25, 3, { head: 'hair', pose: 'lantern' }],
        [290, 226, 25, 1, { flip: true }],
        [310, 231, 26, 4, { flip: true, head: 'hair', pose: 'lantern' }],
        [176, 235, 26, 0, { pose: 'staff' }],
      ]);
    return { back, main: m, front, life, box: [72, 96, 348, 206] };
  },
};

/** Cahokia: the great terraced mound over its plaza on an autumn morning. */
const monksMound: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#7f9ab0', '#c3cfcc', '#f3e4bd'], 128) +
      glow(a, 330, 96, 80, '#fff2cc', 0.7) +
      clouds(a, 48, 5, '#eef0ea', 0.6, 40) +
      ridge(a, 126, '#a9a58c', 11, 6);
    let geese = '';
    for (let i = -4; i <= 4; i++) {
      const [x, y] = [96 + i * 9, 48 + Math.abs(i) * 5 - i * 1.5];
      geese += `M${f(x - 3)} ${f(y - 1)}q1.6 -1.6 3 0.6q1.6 -2.2 3.4 -1`;
    }
    back += a.p.line(geese, '#3a332c', 0.9);
    back += waters(a, 126, 136, '#9fb6bc') + ground(a, 134, '#b3a552');
    // Autumn woods along the bluffs and creek.
    for (const [x0, x1, y, h, c] of [
      [L, 150, 142, 11, '#b5702f'],
      [270, R, 141, 12, '#a8502c'],
      [L, 70, 150, 13, '#c08a35'],
      [350, R, 152, 14, '#c79a3a'],
    ] as const)
      back += thicket(a, x0, x1, y, h, c);
    const P = view(212, 166, 25, -0.36, 0.42);
    const turf = '#93a04e';
    const tuft = (q: Quad, n: number): string => {
      let d = '';
      for (let i = 0; i < n; i++) {
        const [x, y] = on(q, a.r(), rnd(a, 0.05, 0.9));
        d += `M${f(x)} ${f(y)}l0.7 -2.8m0.9 2.8l1.2 -2.2`;
      }
      return a.p.line(d, darken(turf, 0.4), 0.5, 0.7);
    };
    /** A terrace of earth between x0..x1 and z0..z1, sloping inwards as it rises. */
    const earth = (
      x0: number,
      x1: number,
      z0: number,
      z1: number,
      y0: number,
      y1: number,
      k = 0,
    ): string => {
      const s = (y1 - y0) * 0.86;
      const c = lighten(turf, k);
      const front: Quad = [P(x0, y0, z1), P(x1, y0, z1), P(x1 - s, y1, z1 - s), P(x0 + s, y1, z1 - s)]; // prettier-ignore
      const side: Quad = [P(x1, y0, z1), P(x1, y0, z0), P(x1 - s, y1, z0 + s), P(x1 - s, y1, z1 - s)]; // prettier-ignore
      return (
        poly(a, side, darken(c, 0.32)) +
        tuft(side, 22) +
        poly(a, front, c) +
        tuft(front, 34) +
        poly(a, [P(x0 + s, y1, z1 - s), P(x1 - s, y1, z1 - s), P(x1 - s, y1, z0 + s), P(x0 + s, y1, z0 + s)], lighten(c, 0.3)) // prettier-ignore
      );
    };
    let m = `<path d="M50 196L240 232L398 194L340 176Z" fill="#2a2408" opacity="0.26"/>`;
    m += earth(-5.6, 5.6, -4.4, 2, 0, 1.95, 0.02);
    m += earth(-3.6, 3.9, -2.8, 0.2, 1.95, 2.45, 0.08);
    // The great timber house on the summit: tall thatch, posts at its door, smoke from its roof.
    const hall = (x: number, y: number, z: number, w: number, d: number, h: number): string => {
      const s = step((u, v, t) => P(u + x, v + y, t + z), w, d, 0, h, w, d);
      const [e, g] = [0.22, h * 1.9];
      const Q = (u: number, v: number, t: number) => P(u + x, v + y, t + z);
      let o = poly(a, s.side, '#9a7448') + poly(a, s.front, '#c79f68');
      const poles = Array.from({ length: 14 }, (_, i) => lineOn(s.front, (i + 0.5) / 14, 0, (i + 0.5) / 14, 1)); // prettier-ignore
      o += strokes(a, poles, '#6a4a2a', 0.6, 0.7);
      o += poly(a, patch(s.front, 0.43, 0, 0.57, 0.8), '#2a1810');
      const rise = g * 1.0;
      o += poly(a, [Q(w + e, h - 0.1, d + e), Q(w + e, h - 0.1, -d - e), Q(w - 0.1, h + rise, 0)], '#a07c42'); // prettier-ignore
      const roof: Quad = [Q(-w - e, h - 0.1, d + e), Q(w + e, h - 0.1, d + e), Q(w - 0.1, h + rise, 0), Q(-w + 0.1, h + rise, 0)]; // prettier-ignore
      o += poly(a, roof, '#d0a95e');
      const straw = Array.from({ length: 26 }, (_, i) => lineOn(roof, (i + 0.5) / 26, 0, (i + 0.5) / 26, 1)); // prettier-ignore
      return o + strokes(a, straw, '#7a5a2c', 0.5, 0.7);
    };
    m += hall(0.2, 2.45, -1.2, 1.6, 0.72, 0.58);
    const pole = P(-2.1, 2.45, -0.7);
    m += a.p.line(`M${f(pole[0])} ${f(pole[1])}v-34`, '#6a4a2a', 2) + a.p.shape(`M${f(pole[0])} ${f(pole[1] - 34)}q9 2 12 7l-4 3l-8 -3z`, '#a8452f', { line: 0.4 }); // prettier-ignore
    // The small western terrace and the broad southern one, with its long stair of logs.
    m += earth(-5.6, -2.2, 1.2, 3, 0, 1.4, 0.05);
    m += earth(-5.6, 5.6, 1.4, 4.4, 0, 0.92, 0.05);
    m += hall(-3.7, 0.92, 2.8, 0.6, 0.42, 0.32) + hall(3.4, 0.92, 2.6, 0.7, 0.45, 0.32);
    m += flight(a, [P(-0.6, 0, 4.72), P(0.6, 0, 4.72), P(0.55, 0.92, 3.6), P(-0.55, 0.92, 3.6)], 9, '#c2a26a', '#8a6236', 0.08); // prettier-ignore
    m += flight(a, [P(-0.55, 0.92, 1.6), P(0.55, 0.92, 1.6), P(0.5, 1.95, 0.35), P(-0.5, 1.95, 0.35)], 11, '#c2a26a', '#8a6236', 0.08); // prettier-ignore
    const life = (() => {
      const [x, y] = P(0.4, 4.1, -1.2);
      return smoke(x, y - 4, 30, 2.8, 0.6);
    })();
    // The plaza: houses, the palisade and its bastions, people gathering with their goods.
    let front = '';
    const hut = (x: number, y: number, s: number): string =>
      `<rect x="${f(x - 9 * s)}" y="${f(y - 9 * s)}" width="${f(18 * s)}" height="${f(9 * s)}" fill="#b98f5a" stroke="#2a1d14" stroke-width="0.5"/><rect x="${f(x - 2 * s)}" y="${f(y - 7 * s)}" width="${f(4 * s)}" height="${f(7 * s)}" fill="#2a1810"/>` +
      a.p.shape(`M${f(x - 13 * s)} ${f(y - 7 * s)}L${f(x - 5 * s)} ${f(y - 25 * s)}H${f(x + 5 * s)}L${f(x + 13 * s)} ${f(y - 7 * s)}Q${f(x)} ${f(y - 4 * s)} ${f(x - 13 * s)} ${f(y - 7 * s)}Z`, '#cfa65c') + // prettier-ignore
      a.p.line(`M${f(x - 3 * s)} ${f(y - 24 * s)}L${f(x - 8 * s)} ${f(y - 7 * s)}M${f(x)} ${f(y - 24 * s)}V${f(y - 6 * s)}M${f(x + 3 * s)} ${f(y - 24 * s)}L${f(x + 8 * s)} ${f(y - 7 * s)}`, '#7a5a2c', 0.6, 0.7); // prettier-ignore
    front += hut(38, 208, 1.05) + hut(66, 216, 0.95) + hut(380, 214, 1.05);
    let logs = '';
    for (let x = L; x < R + 4; x += 4.6) {
      if (x > 176 && x < 250) continue;
      logs += a.p.shape(`M${f(x)} ${B}V${f(228 + ((x * 3) % 2))}l2.1 -3.4l2.1 3.4V${B}Z`, '#a57c4a', { line: 0.4 }); // prettier-ignore
    }
    for (const x of [160, 250])
      for (let i = 0; i < 4; i++)
        logs += a.p.shape(`M${f(x + i * 4.4)} ${B}V220l2.1 -4l2.1 4V${B}Z`, '#b58a55', { line: 0.45 }); // prettier-ignore
    front += folk(a, [
      [120, 220, 21, 0, { head: 'hair', pose: 'carry' }],
      [138, 223, 21, 1, { head: 'band' }],
      [196, 226, 23, 2, { head: 'feather', cloth: '#a8452f', trim: '#e2c27a', pose: 'staff' }],
      [214, 230, 23, 3, { head: 'band' }],
      [232, 226, 22, 4, { head: 'hair', flip: true, pose: 'offer' }],
      [300, 222, 21, 1, { head: 'hair', flip: true, pose: 'carry' }],
      [318, 225, 21, 0, { head: 'band', flip: true }],
    ]);
    front += logs;
    return {
      back,
      main: m,
      front,
      life,
      ramp: true,
      box: [62, 38, 372, 214],
      tear: [126, 50, 331, 264],
    };
  },
};

/** Chaco Canyon: the great D-shaped house under the sandstone cliff, in the clear of noon. */
const puebloBonito: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#2466b0', '#5fa3d4', '#cfe6ea'], 78) + clouds(a, 32, 3, '#ffffff', 0.92, 18);
    // The canyon wall: ledges, cracks and fallen blocks.
    const cliff = '#d09a62';
    back += a.p.shape(`M${L} 48L46 45L52 50L104 46L112 41L170 44L178 49L238 45L300 47L306 42L368 45L374 50L${R} 46V120H${L}Z`, cliff, { line: 0.6 }); // prettier-ignore
    back += a.p.shape(`M${L} 74Q110 68 210 73T${R} 71V122H${L}Z`, lighten(cliff, 0.14), { line: 0.4 }); // prettier-ignore
    let cracks = '';
    for (let i = 0; i < 46; i++) {
      const x = rnd(a, L, R);
      const y = rnd(a, 47, 76);
      cracks += `M${f(x)} ${f(y)}l${f(rnd(a, -1.5, 1.5))} ${f(rnd(a, 8, 26))}`;
    }
    back += a.p.line(cracks, '#7a4a28', 1, 0.45);
    back += a.p.line(`M${L} 60Q120 55 210 59T${R} 57M${L} 88Q120 83 230 87T${R} 85`, '#7a4a28', 1, 0.5); // prettier-ignore
    back += ridge(a, 106, '#c79660', 9, 9) + ground(a, 106, '#d8b57e', 'sand');
    for (let i = 0; i < 16; i++) {
      const [x, y, s] = [rnd(a, L, R), rnd(a, 104, 114), rnd(a, 2, 6)];
      back += a.p.shape(`M${f(x - s)} ${f(y)}l${f(s * 0.4)} ${f(-s * 1.1)}h${f(s)}l${f(s * 0.7)} ${f(s * 1.1)}z`, '#c08a54', { line: 0.35 }); // prettier-ignore
    }
    const sand = '#d8a869';
    const P = view(210, 192, 32, 0, 0.56);
    const [rx, h] = [5.3, 0.36];
    const ring = (r: number, an: number, y: number): Pt =>
      P(Math.cos(an) * r, y, -Math.sin(an) * r * 0.94);
    // The plaza floor.
    let floor = `M${P(-rx, 0, 0).map(f).join(' ')}`;
    for (let i = 0; i <= 30; i++) floor += `L${ring(rx, Math.PI * (1 - i / 30), 0).map(f).join(' ')}`; // prettier-ignore
    let m = `<path d="M34 196H388L398 210H24Z" fill="#3a240e" opacity="0.28"/>`;
    m += a.p.shape(`${floor}Z`, '#e3c592', { line: 0.5 });
    /** A round kiva: its low wall, flat roof, hatch and ladder. */
    const kiva = (x: number, y: number, r: number): string =>
      drum(a, x, y, r, r * 0.34, sand, { k: 0.5, top: '#c2925a' }) +
      `<ellipse cx="${f(x)}" cy="${f(y - r * 0.34)}" rx="${f(r * 0.8)}" ry="${f(r * 0.4)}" fill="none" stroke="#7a5026" stroke-width="0.5"/>` +
      `<rect x="${f(x - r * 0.18)}" y="${f(y - r * 0.44)}" width="${f(r * 0.36)}" height="${f(r * 0.2)}" fill="#23130b"/>` +
      a.p.line(`M${f(x - r * 0.08)} ${f(y - r * 0.32)}l${f(r * 0.3)} ${f(-r * 0.9)}M${f(x + r * 0.1)} ${f(y - r * 0.32)}l${f(r * 0.3)} ${f(-r * 0.9)}`, '#6a4526', 0.9); // prettier-ignore
    // Five arcs of rooms, highest along the outer wall, stepping down to the plaza.
    const rows = 5;
    const cells = 22;
    for (let k = 0; k < rows; k++) {
      const [r1, r0] = [rx - k * 0.52, rx - (k + 1) * 0.52];
      const order = Array.from({ length: cells }, (_, i) => i).sort(
        (i, j) => Math.abs(j - cells / 2 + 0.5) * -1 + Math.abs(i - cells / 2 + 0.5),
      );
      for (const i of order) {
        const [a0, a1] = [Math.PI * (1 - i / cells), Math.PI * (1 - (i + 1) / cells)];
        const y =
          h * (rows - k + (k === 0 ? 0.5 : 0)) -
          ((i * 7 + k * 3) % 5 === 0 && k < 4 ? h * 0.45 : 0);
        const col = (i + k) % 3 ? sand : lighten(sand, 0.1);
        const roof = [ring(r1, a0, y), ring(r1, a1, y), ring(r0, a1, y), ring(r0, a0, y)];
        const inner: Quad = [ring(r0, a0, 0), ring(r0, a1, 0), ring(r0, a1, y), ring(r0, a0, y)];
        // The end walls of rooms that rise above their neighbours.
        const left = i < cells / 2;
        const e = left ? a0 : a1;
        m += poly(a, [ring(r1, e, 0), ring(r0, e, 0), ring(r0, e, y), ring(r1, e, y)], darken(sand, left ? 0.24 : 0.06), { line: 0.4 }); // prettier-ignore
        m += poly(a, inner, left ? darken(col, 0.05) : darken(col, 0.16), { line: 0.45 });
        const v = 1 - (h * 0.45) / y;
        const face = [lineOn(inner, 0.04, 0.985 - 0.06, 0.96, 0.985 - 0.06), lineOn(inner, 0, v, 1, v)]; // prettier-ignore
        m += strokes(a, face, '#7a5026', 0.4, 0.6);
        if ((i + k) % 2 === 0 && y > h * 0.5)
          m += poly(a, patch(inner, 0.4, v - 0.02, 0.62, v + (h * 0.3) / y), '#2a170d', { line: false }); // prettier-ignore
        m += poly(a, roof, lighten(sand, 0.24), { line: 0.45 });
        if ((i * 5 + k) % 7 === 2) {
          const [x, yy] = [(roof[0]![0] + roof[2]![0]) / 2, (roof[0]![1] + roof[2]![1]) / 2];
          m += `<rect x="${f(x - 1.8)}" y="${f(yy - 1)}" width="3.6" height="2" fill="#2a170d"/>` + a.p.line(`M${f(x - 0.8)} ${f(yy)}l2.4 -9M${f(x + 1)} ${f(yy)}l2.4 -9`, '#6a4526', 0.7); // prettier-ignore
        }
      }
    }
    // Kivas set among the lower rooms, and the great ones in the plaza.
    for (const [x, z, r] of [
      [-2.15, -0.95, 13],
      [-1.15, -1.6, 13],
      [0, -1.8, 13],
      [1.15, -1.6, 13],
      [2.15, -0.95, 13],
      [-1.35, -0.42, 23],
      [1.5, -0.4, 21],
    ] as const) {
      const p = P(x, 0.1, z);
      m += kiva(p[0], p[1], r);
    }
    m += block(a, 210, 190, 9, 11, 0, sand) + poly(a, [[205.5, 181], [214.5, 181], [213, 146], [207, 146]], lighten(sand, 0.22)); // prettier-ignore
    // The straight front: a row of low rooms closing the plaza.
    for (const s of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const x = 210 + s * (11 + i * 18.2 + 9.1);
        const hh = 13 + ((i * 3 + (s > 0 ? 1 : 0)) % 4) * 1.4;
        m += poly(a, [[x - 9.1, 199 - hh], [x + 9.1, 199 - hh], [x + 9.1, 192 - hh], [x - 9.1, 192 - hh]], lighten(sand, 0.26), { line: 0.45 }); // prettier-ignore
        m += block(a, x, 199, 18.2, hh, 0, i % 2 ? sand : lighten(sand, 0.08));
        m += courses(a, x - 9.1, x + 9.1, 199, hh, 6, sand, 0.4);
        m += `<path d="M${f(x - 7)} ${f(202 - hh)}h0.1m3.6 0h0.1m3.6 0h0.1m3.6 0h0.1" stroke="#5a371c" stroke-width="1.6" stroke-linecap="round"/>`;
        if (i % 3 === 1) m += `<rect x="${f(x - 1.7)}" y="190" width="3.4" height="4" fill="#2a170d"/>`; // prettier-ignore
      }
    const life =
      smoke(166, 170, 34, 2, 0.55) +
      smoke(258, 168, 32, 2, 0.5) +
      folk(a, [
        [192, 186, 12, 0, { head: 'band' }],
        [226, 187, 12, 1, { head: 'hair', pose: 'carry' }],
        [234, 188, 12, 2, { head: 'band', flip: true }],
      ]);
    // Traders coming in by the road, with turquoise, macaws' feathers and painted jars.
    const jar = (x: number, y: number) =>
      a.p.shape(`M${x - 3} ${y}q-3.4 -4 0 -8h-0.6v-2h7.2v2h-0.6q3.4 4 0 8z`, '#f0e8d8', { line: 0.5 }) + // prettier-ignore
      a.p.line(`M${x - 4} ${y - 5}l2 2l2 -2l2 2l2 -2`, '#2a1d14', 0.8);
    let brush = '';
    for (const [x, y] of [
      [30, 214],
      [58, 232],
      [106, 222],
      [330, 218],
      [364, 234],
      [396, 220],
      [286, 236],
    ] as const)
      brush += `<circle cx="${x}" cy="${y}" r="5" fill="#8f9a68" stroke="#4a4a2a" stroke-width="0.4"/><circle cx="${x + 5}" cy="${y + 1}" r="4" fill="#7f8c5a"/><circle cx="${x - 2}" cy="${y - 2}" r="2" fill="#b0b884"/>`;
    const front =
      a.p.shape(`M204 200H217L262 ${B}H176Z`, '#e9d0a2', { line: false }) +
      brush +
      jar(146, 230) +
      jar(156, 233) +
      folk(a, [
        [172, 226, 23, 2, { head: 'band', cloth: '#2f8a92', trim: '#efe6d2' }],
        [196, 230, 24, 0, { head: 'hair', pose: 'carry' }],
        [214, 234, 24, 3, { head: 'band', pose: 'staff' }],
        [240, 230, 24, 1, { head: 'feather', cloth: '#a8452f', trim: '#2f8a92', flip: true, pose: 'offer' }], // prettier-ignore
        [262, 235, 23, 4, { head: 'hair', flip: true, pose: 'carry' }],
      ]);
    return { back, main: m, front, life, box: [36, 84, 384, 201], tear: [150, 84, 384, 190] };
  },
};

/** El Tajín: seven tiers of niches, deep red and dark, as rain lifts from the green hills. */
const pyramidNiches: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#7f9a94', '#b9cbb8', '#e3e6c4'], 140) +
      clouds(a, 40, 5, '#dfe7dc', 0.6, 36) +
      ridge(a, 126, '#8aa890', 30, 4) +
      mist(a, 104, 26, '#f1f5ea', 0.75) +
      ridge(a, 142, '#5f8a62', 26, 5) +
      mist(a, 130, 22, '#f1f5ea', 0.7) +
      thicket(a, L, R, 154, 18, '#3f7340');
    // A lesser temple among the trees.
    for (let i = 0; i < 3; i++)
      back += block(a, 48, 170 - i * 9, 66 - i * 15, 9, 12, '#a8968a', { line: 0.4 });
    back += thicket(a, L, 40, 176, 12, '#477c40') + ground(a, 166, '#6fa050');
    back += a.p.shape(`M150 200Q230 190 330 204L372 ${B}H86Z`, '#b9b08a', { line: false });
    const [red, trim, dark] = ['#a8503e', '#d3a07c', '#2a1a20'];
    const P = view(208, 184, 24.5, -0.4, 0.34);
    const tiers = 6;
    const h = 0.72;
    let m = `<path d="M56 196L238 226L396 192L330 178Z" fill="#10240c" opacity="0.32"/>`;
    const base = step(P, 4.75, 4.75, -0.12, 0.08, 4.7, 4.7);
    m += poly(a, base.side, '#8a7a68') + poly(a, base.front, '#b0a088') + poly(a, base.top, '#c4b598'); // prettier-ignore
    const counts = [22, 19, 16, 13, 10, 7];
    for (let i = 0; i < tiers; i++) {
      const w = 4.5 - i * 0.62;
      const y = 0.08 + i * h;
      // A sloping foot, the upright row of niches, and the cornice that leans outwards.
      const talud = step(P, w, w, y, y + 0.2, w - 0.12, w - 0.12);
      const row = step(P, w - 0.14, w - 0.14, y + 0.2, y + 0.55, w - 0.14, w - 0.14);
      const lip = step(P, w - 0.14, w - 0.14, y + 0.55, y + h, w + 0.04, w + 0.04);
      m += poly(a, talud.side, darken(red, 0.36)) + poly(a, talud.front, red);
      m += poly(a, row.side, darken(trim, 0.34)) + poly(a, row.front, trim);
      const n = counts[i]!;
      for (const [q, shade] of [
        [row.side, 0.3],
        [row.front, 0],
      ] as const)
        for (let k = 0; k < n; k++) {
          const [u0, u1] = [(k + 0.16) / n, (k + 0.84) / n];
          const mid = (u0 + u1) / 2;
          if (q === row.front && Math.abs(mid - 0.5) < 0.75 / w / 1.9) continue;
          m += poly(a, patch(q, u0, 0.06, u1, 0.94), darken('#7a2c28', shade), { line: 0.4 });
          m += poly(a, patch(q, u0 + 0.16 / n, 0.12, u1 - 0.06 / n, 0.84), dark, { line: false });
        }
      m += poly(a, lip.side, darken(red, 0.42)) + poly(a, lip.front, lighten(red, 0.08));
      m += poly(a, lip.top, '#c98a70');
    }
    // The temple on top, itself the seventh tier.
    const yt = 0.08 + tiers * h;
    const T1 = step(P, 0.72, 0.6, yt, yt + 0.72, 0.68, 0.56);
    m += poly(a, T1.side, darken(red, 0.36)) + poly(a, T1.front, red);
    m += poly(a, patch(T1.front, 0.3, 0, 0.7, 0.8), dark);
    const T2 = step(P, 0.74, 0.62, yt + 0.72, yt + 0.98, 0.86, 0.74);
    m += poly(a, T2.side, darken(red, 0.42)) + poly(a, T2.front, lighten(red, 0.1)) + poly(a, T2.top, '#d8a080'); // prettier-ignore
    // The stair, its borders set with stepped frets, five small altars of niches up the middle.
    const stair: Quad = [P(-0.95, 0, 5.2), P(0.95, 0, 5.2), P(0.8, yt, 0.72), P(-0.8, yt, 0.72)];
    m += flight(a, stair, 30, '#dcc4a2', '#b86a50', 0.17);
    let key = '';
    for (const u of [0.03, 0.86])
      for (let k = 0; k < 11; k++) {
        const v = 0.02 + k * 0.088;
        const p = (x: number, y: number) =>
          on(stair, u + x * 0.11, v + y * 0.07)
            .map(f)
            .join(' ');
        key += `M${p(0, 0)}L${p(0, 0.9)}L${p(1, 0.9)}L${p(1, 0.3)}L${p(0.5, 0.3)}L${p(0.5, 0.6)}`;
      }
    m += a.p.line(key, '#f6e6c8', 1);
    for (let k = 0; k < 5; k++) {
      const v = 0.1 + k * 0.175;
      const q = patch(stair, 0.33, v, 0.67, v + 0.075);
      m += poly(a, q, trim, { line: 0.5 });
      for (let j = 0; j < 3; j++) m += poly(a, patch(q, 0.08 + j * 0.31, 0.15, 0.3 + j * 0.31, 0.85), dark, { line: false }); // prettier-ignore
    }
    let front = '';
    front += grove(a, [
      [28, 226, 84, 'palm', '#3f7a3a'],
      [392, 224, 78, 'palm'],
      [372, 230, 48, 'round', '#3f7a3a'],
      [50, 232, 40, 'round', '#477f3c'],
    ]);
    front += folk(a, [
      [118, 220, 22, 0, { pose: 'offer' }],
      [136, 225, 23, 1, { head: 'hair' }],
      [152, 229, 23, 2, { cloth: '#2a8a8a', trim: '#e2b84a', pose: 'staff' }],
      [262, 232, 24, 3, { flip: true, head: 'hair', pose: 'carry' }],
      [282, 228, 23, 4, { flip: true }],
      [300, 224, 22, 0, { flip: true, head: 'hair' }],
    ]);
    front += thicket(a, L, 64, 244, 14, '#3a6e35') + thicket(a, 352, R, 244, 14, '#3a6e35');
    // Puddles left by the rain.
    front += `<ellipse cx="196" cy="233" rx="17" ry="2.6" fill="#cfe0da" opacity="0.8"/><ellipse cx="330" cy="235" rx="13" ry="2" fill="#cfe0da" opacity="0.7"/>`;
    const p = P(0, yt + 1, 0.4);
    return {
      back,
      main: m,
      front,
      life: smoke(p[0] - 12, p[1] + 20, 34, 2.6, 0.6),
      box: [62, 32, 372, 214],
      tear: [101, 46, 320, 284],
    };
  },
};

/** Cusco: the zigzag walls of giant stones on the hill, light breaking through a storm. */
const sacsayhuaman: MonumentArt = {
  setting: 'andes',
  draw: (a) => {
    let back = sky(a, ['#39465c', '#6f7f90', '#cfc7a4', '#f2d596'], 122);
    for (let i = 0; i < 9; i++)
      back += `<ellipse cx="${f(20 + i * 48 + rnd(a, -10, 10))}" cy="${f(rnd(a, 16, 42))}" rx="${f(rnd(a, 34, 58))}" ry="${f(rnd(a, 9, 17))}" fill="${i % 2 ? '#3f4a5e' : '#525f72'}" opacity="0.75"/>`;
    for (const [x, w, d] of [
      [250, 14, 66],
      [290, 22, 74],
      [336, 16, 80],
      [374, 18, 70],
    ] as const)
      back += `<path d="M${x} 34L${x - d} 128H${x - d + w * 2.6}L${x + w} 34Z" fill="#ffeab0" opacity="0.26"/>`;
    back +=
      peaks(a, 124, '#76808e', [
        [52, 48, 74],
        [128, 34, 70],
        [330, 40, 80],
        [396, 54, 62],
      ], true) + // prettier-ignore
      ridge(a, 122, '#7f8a62', 10, 5) +
      ground(a, 122, '#b9a350', 'none');
    // The crest of the hill with its towers and storehouses.
    const stone = '#a9a49a';
    let m = a.p.shape(`M${L} 134Q60 118 120 112Q210 98 300 108Q370 116 ${R} 130V160H${L}Z`, '#a99a50', { line: 0.4 }); // prettier-ignore
    const hut = (x: number, y: number, w: number): string =>
      block(a, x, y, w, 7, 4, '#b8ab94', { line: 0.4 }) +
      a.p.shape(`M${f(x - w / 2 - 2)} ${f(y - 6)}L${f(x - w / 2 + 1)} ${f(y - 14)}H${f(x + w / 2 + 2)}L${f(x + w / 2 + 6)} ${f(y - 7)}Z`, '#b98f4c', { line: 0.45 }); // prettier-ignore
    m += hut(86, 118, 15) + hut(110, 114, 15) + hut(322, 113, 15) + hut(346, 117, 15);
    const tower = (x: number, y: number, w: number, h: number): string =>
      stones(a, [[x + w / 2, y], [x + w / 2 + w * 0.36, y - w * 0.1], [x + w / 2 + w * 0.34, y - h - w * 0.1], [x + w / 2 - 1, y - h]], 6, 2, darken(stone, 0.3)) + // prettier-ignore
      stones(a, [[x - w / 2, y], [x + w / 2, y], [x + w / 2 - 1, y - h], [x - w / 2 + 1, y - h]], 6, 5, stone) + // prettier-ignore
      `<rect x="${f(x - 2)}" y="${f(y - h * 0.6)}" width="4" height="6" fill="#2a201a"/>` +
      a.p.shape(`M${f(x - w / 2 - 3)} ${f(y - h + 1)}L${f(x + w * 0.16)} ${f(y - h - w * 0.5)}L${f(x + w * 0.9)} ${f(y - h - w * 0.06)}L${f(x + w / 2 + 1)} ${f(y - h + 2)}Z`, '#b98f4c'); // prettier-ignore
    m += tower(156, 112, 26, 34) + tower(276, 110, 24, 32);
    // The round tower: three rings of wall, one within the other.
    for (const [r, y, h] of [
      [30, 112, 17],
      [21, 99, 20],
      [12.5, 82, 21],
    ] as const) {
      m += drum(a, 216, y, r, h, stone, { k: 0.2, rxTop: r - 1, top: '#c4bca8' });
      const joints: (readonly [number, number, number, number])[] = [];
      for (let i = 1; i < 4; i++) joints.push([216 - r + 0.5, y - (h * i) / 4 + 1, 216 + r - 0.5, y - (h * i) / 4 + 1]); // prettier-ignore
      m += strokes(a, joints, '#4a443c', 0.45, 0.6);
      for (let i = 0; i < 5; i++) m += `<rect x="${f(216 - r * 0.7 + i * r * 0.35 - 0.9)}" y="${f(y - h * 0.52)}" width="1.8" height="3.6" fill="#2a201a"/>`; // prettier-ignore
    }
    m += a.p.shape('M202 62L216 44L230 62Q216 66 202 62Z', '#c49a52') + a.p.line('M216 45l-7 17M216 45l7 17M216 45v18', '#7a5a2c', 0.6, 0.7); // prettier-ignore
    // Three tiers of zigzag walls, the greatest stones in the lowest.
    const P = view(212, 192, 22, -0.07, 0.36);
    const line = (z: number, off: number): [number, number][] => {
      const pts: [number, number][] = [];
      for (let i = -12; i <= 12; i++) pts.push([i * 0.82 + off, z + (i % 2 ? 0.52 : -0.34)]);
      return pts;
    };
    for (const [y, z, h, big, off] of [
      [1.05, -1.7, 1.05, 0, 0.3],
      [0.45, -0.05, 1.25, 1, 0.1],
      [-0.35, 1.7, 1.6, 2, -0.12],
    ] as const) {
      const pts = line(z, off);
      // The terrace behind the wall.
      m += a.p.shape(
        `M${pts
          .map(([x, w]) =>
            P(x, y + h, w)
              .map(f)
              .join(' '),
          )
          .join('L')}L${P(10, y + h, z - 1.3)
          .map(f)
          .join(' ')}L${P(-10, y + h, z - 1.3)
          .map(f)
          .join(' ')}Z`,
        '#b5a856',
        { line: 0.5 },
      );
      for (let i = 0; i + 1 < pts.length; i++) {
        const [[x0, z0], [x1, z1]] = [pts[i]!, pts[i + 1]!];
        const lit = z1 > z0;
        const q: Quad = [P(x0, y, z0), P(x1, y, z1), P(x1, y + h, z1 - 0.1), P(x0, y + h, z0 - 0.1)]; // prettier-ignore
        const col = lit ? lighten(stone, 0.2) : darken(stone, 0.26);
        // Few and huge below, smaller above; every joint is close.
        const split = big === 2 ? 0.62 : big ? 0.56 : 0.5;
        m += stones(a, patch(q, 0, 0, 1, split), 1, big === 2 ? 1.6 : 2, col, { vary: 0.13, line: 0.55, wobble: 0.9 }); // prettier-ignore
        m += stones(a, patch(q, 0, split, 1, 1), big === 2 ? 2 : 1, 3, col, { vary: 0.15, line: 0.5, wobble: 0.6 }); // prettier-ignore
      }
    }
    // A gateway through the lowest wall.
    const g = P(1.28, -0.35, 2.05);
    m += poly(a, [[g[0] - 7, g[1] + 1], [g[0] + 7, g[1] + 1], [g[0] + 5, g[1] - 26], [g[0] - 5, g[1] - 26]], '#1f1814') + block(a, g[0], g[1] - 25, 18, 6, 0, lighten(stone, 0.26)); // prettier-ignore
    // The meadow before it, and people and llamas on their way.
    let front = a.p.shape(`M${L} 212Q120 206 212 214T${R} 210V${B}H${L}Z`, '#a9a04c', { line: false }); // prettier-ignore
    let ichu = '';
    for (let i = 0; i < 80; i++) {
      const [x, y] = [rnd(a, L, R), rnd(a, 214, 238)];
      ichu += `M${f(x)} ${f(y)}l-2 -5m2 5l0.2 -6m-0.2 6l2.4 -5`;
    }
    front += a.p.line(ichu, '#e0c870', 0.7, 0.8);
    front +=
      folk(a, [
        [92, 224, 23, 0, { pose: 'staff' }],
        [110, 227, 23, 3, { cloth: '#efe6d2', trim: '#a8352b' }],
        [226, 226, 24, 1, { pose: 'raise' }],
        [246, 230, 24, 2],
        [346, 228, 23, 4, { flip: true, pose: 'tool' }],
        [364, 226, 23, 0, { flip: true, pose: 'tool' }],
      ]) +
      llama(a.p, 140, 230, 24, { load: '#a8352b' }) +
      llama(a.p, 172, 232, 24, { load: '#c08a2a', col: '#b98a5e' }) +
      llama(a.p, 286, 234, 25, { flip: true });
    return { back, main: m, front, box: [40, 46, 384, 214], tear: [62, 48, 373, 317] };
  },
};

/** Tenochtitlan: the twin temple of rain and sun over its precinct, on a bright feast day. */
const temploMayor: MonumentArt = {
  setting: 'mesoamerica',
  draw: (a) => {
    let back =
      sky(a, ['#2f7fc0', '#8cc6e0', '#eef0d8'], 132) +
      clouds(a, 40, 4, '#ffffff', 0.9, 30) +
      peaks(
        a,
        132,
        '#8c9fb4',
        [
          [66, 46, 74],
          [356, 40, 80],
        ],
        true,
      ) + // prettier-ignore
      ridge(a, 130, '#8fa888', 8, 6) +
      waters(a, 128, 156, '#3f9aac');
    // The far shore, a causeway, canoes and garden plots on the lake.
    for (const [x, y, w] of [
      [36, 143, 40],
      [92, 149, 34],
      [330, 145, 44],
      [386, 151, 36],
    ] as const)
      back += `<rect x="${x - w / 2}" y="${y}" width="${w}" height="4.6" fill="#6f9a48" stroke="#3a4a24" stroke-width="0.4"/><path d="M${x - w / 2 + 3} ${y}v-6m${w / 3} 6v-7m${w / 3} 7v-6" stroke="#3f6b35" stroke-width="2.4" stroke-linecap="round"/>`;
    back += a.p.line('M60 157q8 3 16 0M296 138q7 2.6 14 0', '#5a371c', 2);
    back += ground(a, 156, '#e6dcc4', 'none');
    const flags: (readonly [number, number, number, number])[] = [];
    for (let i = -8; i <= 8; i++) flags.push([210 + i * 24, 158, 210 + i * 52, B]);
    for (const y of [166, 178, 194, 214]) flags.push([L, y, R, y]);
    back += strokes(a, flags, '#a99f88', 0.5, 0.6);
    const [white, blue, red] = ['#f0e8d6', '#2f86b4', '#b5382c'];
    // The round temple of the wind and a low hall with bright battlements.
    back += drum(a, 52, 188, 27, 9, white, { k: 0.24 }) + drum(a, 52, 179, 21, 9, white, { k: 0.24 }) + drum(a, 52, 170, 13, 13, '#e8dcc2', { k: 0.24 }); // prettier-ignore
    back += a.p.shape('M36 158L52 128L68 158Q52 164 36 158Z', '#c79a52') + a.p.line('M52 129l-9 30M52 129l9 30M52 129v32', '#7a5a2c', 0.6, 0.7) + `<rect x="48" y="161" width="8" height="10" fill="#2a1a14"/>`; // prettier-ignore
    back += block(a, 382, 184, 66, 20, 8, white) + poly(a, [[349, 168], [415, 168], [415, 163], [349, 163]], blue) + `<path d="M358 184v-11h7v11zM374 184v-11h7v11zM390 184v-11h7v11z" fill="#3a2018"/>`; // prettier-ignore
    const P = view(204, 184, 23.5, -0.24, 0.3);
    let m = `<path d="M70 204L216 226L388 198L340 182Z" fill="#2a2014" opacity="0.26"/>`;
    const [n, H] = [4, 4.1];
    for (let i = 0; i < n; i++) {
      const [w, d] = [5.2 - i * 0.46, 4 - i * 0.5];
      const [y0, y1] = [(H * i) / n, (H * (i + 1)) / n];
      const s = step(P, w, d, y0, y1, w - 0.2, d - 0.2);
      m += poly(a, s.side, darken(white, 0.24)) + poly(a, s.front, white) + poly(a, s.top, lighten(white, 0.3)); // prettier-ignore
      m += poly(a, patch(s.front, 0, 0.8, 1, 1), '#d9c39a', { line: 0.4 }) + poly(a, patch(s.side, 0, 0.8, 1, 1), '#a8926c', { line: 0.4 }); // prettier-ignore
      for (let k = 0; k < 22; k++) {
        const u = 0.02 + k * 0.045;
        if (u > 0.2 && u < 0.79) continue;
        const [x, y] = on(s.front, u, 0.9);
        m += `<circle cx="${f(x)}" cy="${f(y)}" r="1.2" fill="${red}"/>`;
      }
    }
    // Two stairs side by side, each to its own shrine.
    for (const [x0, x1, c] of [
      [-2.75, -0.08, blue],
      [0.08, 2.75, red],
    ] as const)
      m += flight(a, [P(x0, 0, 4.7), P(x1, 0, 4.7), P(x1, H, 2.05), P(x0, H, 2.05)], 30, '#e2d5b8', lighten(c, 0.12), 0.14); // prettier-ignore
    // Serpent heads and braziers at the foot.
    const head = (x: number): string => {
      const [px, py] = P(x, 0, 5);
      return `<g transform="translate(${f(px)} ${f(py)})">${a.p.shape('M-6 1Q-8 -8 0 -10Q8 -8 6 1Q3 4 0 4Q-3 4 -6 1Z', '#4f9a86')}<circle cx="-3" cy="-5" r="1.6" fill="#f4ecd8" stroke="#2a201a" stroke-width="0.4"/><circle cx="3" cy="-5" r="1.6" fill="#f4ecd8" stroke="#2a201a" stroke-width="0.4"/>${a.p.line('M-5 0.4Q0 3 5 0.4M-1 3.8l-1.6 3.4M1 3.8l1.6 3.4', '#a8352b', 1)}</g>`;
    };
    for (const x of [-2.6, -0.02, 2.6]) m += head(x);
    // The shrines: walls, tall roofs and crowns of ornaments.
    const shrine = (x: number, c: string, rain: boolean): string => {
      const Q: View = (u, v, t) => P(u + x, v + H, t + 0.2);
      const s = step(Q, 1.22, 1.05, 0, 1, 1.2, 1.03);
      let o = poly(a, s.side, darken(c, 0.34)) + poly(a, s.front, c);
      o += poly(a, patch(s.front, 0.3, 0, 0.7, 0.84), '#27140f', { line: 0.6 });
      for (const u of [0.24, 0.7]) o += poly(a, patch(s.front, u, 0, u + 0.06, 0.88), rain ? '#f4ecd8' : '#e2b84a', { line: 0.35 }); // prettier-ignore
      const r = step(Q, 1.32, 1.14, 1, 2.35, 1.06, 0.8);
      o += poly(a, r.side, darken(c, 0.3)) + poly(a, r.front, lighten(c, 0.08)) + poly(a, r.top, lighten(c, 0.3)); // prettier-ignore
      o += poly(a, patch(r.front, -0.01, 0, 1.01, 0.12), '#f4ecd8', { line: 0.4 });
      if (rain) {
        // Upright bands of white: falling rain.
        for (let i = 0; i < 6; i++) o += poly(a, patch(r.front, 0.08 + i * 0.155, 0.2, 0.15 + i * 0.155, 0.9), '#f4ecd8', { line: 0.35 }); // prettier-ignore
      } else
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 3; j++) {
            const [px, py] = on(r.front, 0.13 + i * 0.185, 0.3 + j * 0.24);
            o += `<circle cx="${f(px)}" cy="${f(py)}" r="2" fill="#f4ecd8" stroke="#2a201a" stroke-width="0.4"/>`;
          }
      for (let i = 0; i < 6; i++) {
        const [px, py] = Q(-0.94 + i * 0.376, 2.35, 0.8);
        o += rain
          ? a.p.shape(`M${f(px - 2.4)} ${f(py)}v-5q-2 -3 2.4 -6q4.4 3 2.4 6v5z`, '#5fb4c8', { line: 0.4 }) // prettier-ignore
          : a.p.shape(`M${f(px - 2.2)} ${f(py)}l0.8 -5l-3 -4l4.4 1.6l4.4 -1.6l-3 4l0.8 5z`, '#e8bf52', { line: 0.4 }); // prettier-ignore
      }
      return o;
    };
    m += shrine(-1.5, blue, true) + shrine(1.5, red, false);
    // Paper banners along the platform.
    for (const x of [-4, -3.2, 3.25, 3.8]) {
      const [px, py] = P(x > 0 ? x - 0.1 : x + 0.4, H, 2);
      m += a.p.line(`M${f(px)} ${f(py)}v-24`, '#6a4526', 1) + a.p.shape(`M${f(px)} ${f(py - 24)}h7v10h-7z`, x < 0 ? '#8cd0dc' : '#f0b04a', { line: 0.4 }); // prettier-ignore
    }
    const fires = P(-3.1, 0, 5.1);
    const fires2 = P(3.1, 0, 5.1);
    const front =
      brazier(a, fires[0], fires[1] + 4, 0.95) +
      brazier(a, fires2[0], fires2[1] + 4, 0.95) +
      folk(a, [
        [34, 216, 24, 0, { pose: 'raise' }],
        [54, 222, 24, 3, { head: 'hair' }],
        [76, 226, 25, 1, { cloth: '#2a8a8a', trim: '#e2b84a', pose: 'offer' }],
        [98, 231, 25, 2, { head: 'hair', pose: 'carry' }],
        [180, 233, 25, 0, { cloth: '#efe6d2', trim: '#2f86b4', pose: 'staff' }],
        [204, 236, 26, 4, { cloth: '#b5382c', trim: '#e2b84a' }],
        [318, 230, 25, 1, { flip: true, pose: 'offer' }],
        [340, 226, 25, 3, { flip: true, head: 'hair' }],
        [362, 222, 24, 2, { flip: true, pose: 'raise' }],
        [386, 226, 24, 0, { flip: true, head: 'hair', pose: 'carry' }],
      ]);
    return { back, main: m, front, box: [82, 26, 350, 214], tear: [120, 28, 316, 283] };
  },
};

export const AMERICAS_ART: Readonly<Record<string, MonumentArt>> = {
  chan_chan: chanChan,
  cholula_pyramid: cholulaPyramid,
  cliff_palace: cliffPalace,
  el_castillo: elCastillo,
  gate_sun: gateSun,
  mitla_columns: mitlaColumns,
  monks_mound: monksMound,
  pueblo_bonito: puebloBonito,
  pyramid_niches: pyramidNiches,
  sacsayhuaman,
  templo_mayor: temploMayor,
};
