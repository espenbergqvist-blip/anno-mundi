/** Monument pictures (Phase 19, W11): north africa. */
import { ox, ship } from '../illustrations/kit.ts';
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
  gableRoof,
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

/** An arch opening with a bright rim and dark depth. */
const arch = (
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: 'round' | 'point' | 'horse',
  rim: string,
  fill = '#3a2a22',
): string =>
  `<path d="${archPath(x, y, w, h, kind)}" fill="${fill}"/>` +
  a.p.line(archPath(x, y, w, h, kind), rim, 1.2);

/** A wall face narrowing upwards. */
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

/** Lozenge lattice in relief over a panel. */
function lattice(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  nx: number,
  ny: number,
  col: string,
): string {
  let d = '';
  const [sx, sy] = [w / nx, h / ny];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const [u, v] = [x - w / 2 + (i + 0.5) * sx, y - (j + 0.5) * sy];
      d += `M${f(u - sx / 2)} ${f(v)}Q${f(u - sx * 0.1)} ${f(v - sy * 0.1)} ${f(u)} ${f(v - sy / 2)}Q${f(u + sx * 0.1)} ${f(v - sy * 0.1)} ${f(u + sx / 2)} ${f(v)}Q${f(u + sx * 0.1)} ${f(v + sy * 0.1)} ${f(u)} ${f(v + sy / 2)}Q${f(u - sx * 0.1)} ${f(v + sy * 0.1)} ${f(u - sx / 2)} ${f(v)}Z`;
    }
  return a.p.line(d, darken(col, 0.45), 1.3, 0.8) + a.p.line(d, lighten(col, 0.4), 0.6);
}

/** Two loaded camels and their like, in file. */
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

/** Kairouan: the emirs' great round basins at evening, holding the whole sky. */
const aghlabidBasins: MonumentArt = {
  setting: 'egypt',
  draw: (a) => {
    const st = '#d8b98a';
    let back =
      sky(a, ['#5a6aa6', '#b98fae', '#f4b088', '#fbdc9e'], 84) +
      sunDisc(a, 84, 74, 10, '#ffd890') +
      clouds(a, 38, 5, '#f4c0a8', 0.6, 26);
    back += ridge(a, 84, '#b89a94', 10, 5);
    // The city: its walls and the broad stepped tower of the great mosque.
    back += block(a, 210, 90, 260, 7, 0, '#cfa877') + merlons(a, 80, 340, 83, 2.6, '#d8b486');
    back +=
      lean(a, 178, 84, 22, 32, 0.86, '#dcb886') +
      block(a, 178, 52, 15, 9, 0, '#e2c092') +
      block(a, 178, 43, 9.5, 7, 0, '#e6c89c') +
      cupola(a, 178, 36, 5, 6, '#e6c89c', 'half') +
      `<path d="${archPath(178, 72, 3, 6)}${archPath(178, 60, 3, 5)}" fill="#6a4a34"/>`;
    for (const [x, r] of [
      [236, 9],
      [262, 6],
      [128, 6],
    ] as const)
      back += cupola(a, x, 83, r, r * 0.9, '#e2c69a', 'half', { ribs: 4 });
    back +=
      grove(a, [
        [60, 92, 24, 'palm'],
        [308, 90, 22, 'palm'],
        [350, 92, 28, 'palm'],
        [366, 91, 20, 'palm'],
      ]) +
      ground(a, 90, '#c2a45e', 'sand') +
      thicket(a, L, 120, 96, 5, '#7d8a48') +
      thicket(a, 300, R, 97, 5, '#7d8a48');
    // The aqueduct comes in from the hills.
    for (let i = 0; i < 9; i++) {
      const [x, k] = [402 - i * 9.5, 1 - i * 0.02];
      back += `<rect x="${f(x - 4.8)}" y="${f(100 - i * 0.6)}" width="9.600" height="${f(15 * k + i)}" fill="#c79f6e" stroke="${INK}" stroke-width="0.400"/><path d="${archPath(x, 115 + i * 0.2, 6, 11)}" fill="#8a744a"/>`;
    }
    // A many-sided basin: outer wall with round buttresses, inner wall, water.
    const basin = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      h: number,
      n: number,
      br: number,
    ): string => {
      const pt = (i: number, k: number, up = 0): Pt => [
        cx + Math.sin((i / n) * TAU) * rx * k,
        cy + Math.cos((i / n) * TAU) * ry * k - up,
      ];
      const ring = (k: number, up: number) => Array.from({ length: n }, (_, i) => pt(i, k, up));
      const buttress = (i: number): string => {
        const [x, y] = pt(i, 1.012);
        return drum(a, x, y + 1, br, h * 1.02, lighten(st, 0.12), { k: 0.4, line: 0.4 });
      };
      let s = `<ellipse cx="${cx + 8}" cy="${cy + 4}" rx="${rx * 1.07}" ry="${ry * 1.08}" fill="#2a1a10" opacity="0.250"/>`;
      for (let i = 0; i < n; i++) if (Math.cos((i / n) * TAU) < 0.05) s += buttress(i);
      s += poly(
        a,
        [
          ...ring(1, 0).filter((_, i) => Math.cos((i / n) * TAU) >= -0.01 && i <= n / 2),
          ...ring(1, h)
            .filter((_, i) => Math.cos((i / n) * TAU) >= -0.01 && i <= n / 2)
            .reverse(),
        ],
        st,
        { line: false },
      );
      s += poly(a, ring(1, h), lighten(st, 0.36), { line: 0.6 });
      const inner = ring(0.925, h);
      s += poly(a, inner, darken(st, 0.3), { line: 0.5 });
      const id = a.p.id('pool');
      a.p.defs.push(
        `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c79a"/><stop offset="0.400" stop-color="#cf97a6"/><stop offset="1" stop-color="#5a6fa6"/></linearGradient>`,
      );
      s += `<ellipse cx="${cx}" cy="${cy - h * 0.3}" rx="${rx * 0.918}" ry="${ry * 0.9}" fill="url(#${id})"/>`;
      // Joints of the inner wall at the far side.
      s += strokes(
        a,
        inner.filter(([, y]) => y < cy - h).map(([x, y]) => [x, y, x, y + h * 0.7] as const),
        darken(st, 0.5),
        0.5,
        0.6,
      );
      let front = '';
      for (let i = 0; i < n; i++) {
        if (Math.cos((i / n) * TAU) < -0.01) continue;
        const [p, q] = [pt(i, 1), pt(i + 1, 1)];
        if (Math.cos(((i + 1) / n) * TAU) >= -0.01)
          front += poly(
            a,
            [p, q, [q[0], q[1] - h], [p[0], p[1] - h]],
            Math.sin((i / n) * TAU) > 0.3 ? darken(st, 0.36) : darken(st, 0.22),
            { line: 0.35 },
          );
      }
      for (let i = 0; i < n; i++) if (Math.cos((i / n) * TAU) >= 0.05) front += buttress(i);
      return s + front;
    };
    let m = basin(238, 160, 148, 52, 14, 48, 4.4);
    let glints = '';
    for (let i = 0; i < 34; i++) {
      const t = a.r() * TAU;
      const k = Math.sqrt(a.r()) * 0.84;
      glints += `M${f(238 + Math.sin(t) * 146 * k)} ${f(157 + Math.cos(t) * 46 * k)}h${f(rnd(a, 6, 16))}`;
    }
    m +=
      a.p.line(glints, '#fdebd0', 0.8, 0.7) +
      `<path d="M${238 - 60} 128q10 -3 20 0M150 132h26M156 137h30M166 142h34" stroke="#fff0c4" stroke-width="1.500" fill="none" opacity="0.700"/>`;
    // The pavilion on its great pier in the middle.
    const pav =
      drum(a, 238, 158, 13, 12, st, { k: 0.34 }) +
      `<rect x="229" y="129" width="18" height="17" fill="#7a5a48"/>` +
      columns(a, 228.5, 247.5, 147, 16, 5, 2.4, lighten(st, 0.3), false) +
      drum(a, 238, 131, 13, 3.4, lighten(st, 0.16), { k: 0.3 }) +
      cupola(a, 238, 127.5, 11.5, 12, lighten(st, 0.24), 'half', { ribs: 5 });
    m += reflect(pav, 158, 0.3) + pav;
    // The settling basin beside it, joined by a channel.
    m +=
      poly(
        a,
        [
          [92, 176],
          [102, 172],
          [122, 180],
          [112, 185],
        ],
        darken(st, 0.1),
      ) + basin(68, 192, 45, 17, 9, 17, 3);
    const front =
      folk(a, [
        [196, 224, 22, 0, { pose: 'carry' }],
        [214, 226, 23, 3, { pose: 'carry' }],
        [262, 226, 23, 1, { flip: true, pose: 'staff' }],
        [330, 220, 22, 2, { flip: true, pose: 'carry' }],
        [30, 220, 21, 4],
        [42, 223, 22, 0, { flip: true, pose: 'offer' }],
        [128, 216, 21, 2, { pose: 'carry' }],
      ]) +
      ox(a.p, 296, 228, 25) +
      grove(a, [
        [384, 230, 78, 'palm'],
        [400, 236, 60, 'palm'],
        [366, 238, 46, 'palm'],
        [20, 238, 40, 'round', '#6f7f45'],
      ]) +
      thicket(a, 340, R, 242, 8, '#6f7f45');
    return { back, main: m, front, box: [24, 108, 390, 214], tear: [214, 104, 392, 214] };
  },
};

/** Aghmat: the great bath under the snows of the High Atlas on a cold clear morning. */
const aghmatHammam: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const wall = '#cf9d74';
    let back = sky(a, ['#4f8fc8', '#a8d2e4', '#f2ecd8'], 130);
    back +=
      peaks(
        a,
        134,
        '#7f98b4',
        [
          [40, 74, 66],
          [112, 92, 74],
          [196, 84, 70],
          [268, 100, 78],
          [350, 86, 70],
          [406, 66, 50],
        ],
        true,
      ) +
      ridge(a, 134, '#8aa088', 14, 6) +
      mist(a, 126, 18, '#f4f4ee', 0.7) +
      ridge(a, 142, '#7f9458', 8, 7);
    for (const [x, w, h] of [
      [30, 34, 18],
      [62, 26, 12],
      [382, 36, 20],
      [352, 24, 13],
    ] as const)
      back +=
        block(a, x, 158, w, h, 0, '#c4926a') +
        merlons(a, x - w / 2, x + w / 2, 158 - h, 2.6, '#cfa07a') +
        `<path d="${archPath(x, 158, 5, 8, 'horse')}" fill="#4a2e20"/>`;
    back +=
      lean(a, 82, 158, 13, 44, 0.94, '#c8966c') +
      merlons(a, 75.5, 88.5, 114, 2.6, '#d4a680') +
      block(a, 82, 112, 6, 8, 0, '#d4a680');
    back +=
      thicket(a, L, R, 160, 7, '#5f8045') +
      ground(a, 158, '#a99a58') +
      way(a, 150, 204, 17, 132, 44, '#dcc392');
    // Three long rooms, hot, warm and cold, each under its barrel vault, seen from the end.
    let m = shadow(a, 216, 206, 270, 40, 0.22);
    const depth = 34;
    const vault = (
      x: number,
      y: number,
      w: number,
      h: number,
      rise: number,
      col: string,
    ): string => {
      const r = w / 2;
      const [dx, dy] = [depth, -depth * 0.62];
      let s = poly(
        a,
        [
          [x + r, y],
          [x + r + dx, y + dy],
          [x + r + dx, y + dy - h],
          [x + r, y - h],
        ],
        darken(wall, 0.26),
      );
      // The vault in long strips from its left flank to its shaded right one.
      const at = (u: number, t: number): Pt => [
        x + r * u + dx * t,
        y - h - rise * Math.sqrt(1 - u * u) + dy * t,
      ];
      const edges = [-1, -0.9, -0.72, -0.5, -0.25, 0, 0.25, 0.5, 0.72, 0.9, 1];
      for (let i = 0; i < 10; i++)
        s += poly(
          a,
          [at(edges[i]!, 0), at(edges[i + 1]!, 0), at(edges[i + 1]!, 1), at(edges[i]!, 1)],
          i < 5 ? lighten(col, 0.22 - i * 0.04) : darken(col, (i - 5) * 0.07),
          { line: false },
        );
      s += a.p.line(
        `M${at(-0.62, 0).map(f).join(' ')}L${at(-0.62, 1).map(f).join(' ')}A${f(r)} ${rise} 0 0 1 ${at(1, 1).map(f).join(' ')}`,
        INK,
        0.5,
      );
      const ribs: string[] = [];
      for (let i = 1; i < 6; i++)
        ribs.push(
          `M${f(x - r + (dx * i) / 6)} ${f(y - h + (dy * i) / 6)}A${f(r)} ${rise} 0 0 1 ${f(x + r + (dx * i) / 6)} ${f(y - h + (dy * i) / 6)}`,
        );
      s += a.p.line(ribs.join(''), darken(col, 0.4), 0.5, 0.6);
      // Star-shaped lights in the crown of the vault.
      for (let i = 0; i < 3; i++)
        s += `<ellipse cx="${f(x + (dx * (i + 0.7)) / 3.3)}" cy="${f(y - h - rise * 0.98 + (dy * (i + 0.7)) / 3.3)}" rx="2.600" ry="1.500" fill="#3a2218" stroke="#f0d8b4" stroke-width="0.800"/>`;
      s += a.p.shape(
        `M${f(x - r)} ${f(y)}V${f(y - h)}A${f(r)} ${rise} 0 0 1 ${f(x + r)} ${f(y - h)}V${f(y)}z`,
        wall,
      );
      const j: [number, number, number, number][] = [];
      for (let i = 1; i < 9; i++) j.push([x - r, y - (h * i) / 9, x + r, y - (h * i) / 9]);
      return (
        s +
        strokes(a, j, darken(wall, 0.4), 0.4, 0.45) +
        a.p.line(
          `M${f(x - r)} ${f(y - h)}A${f(r)} ${rise} 0 0 1 ${f(x + r)} ${f(y - h)}`,
          '#e8c49a',
          1.6,
        ) +
        arch(a, x, y, 11, 21, 'horse', '#f0d8b4') +
        `<circle cx="${x}" cy="${f(y - h - 4)}" r="3" fill="#3a2218" stroke="#f0d8b4" stroke-width="1"/>`
      );
    };
    // The chimney of the furnace stands behind the hot room.
    m += block(a, 384, 178, 9, 58, 5, '#b98560') + block(a, 384, 121, 12, 4, 6, '#d4a680');
    // The reception hall: a square room, an eight-sided drum, a ribbed dome.
    m +=
      block(a, 142, 206, 104, 66, 40, wall) +
      courses(a, 90, 194, 206, 66, 10, wall, 0.4) +
      merlons(a, 90, 194, 140, 5, lighten(wall, 0.2)) +
      strokes(a, [[90, 136, 194, 136]], '#f0d8b4', 0.8, 0);
    m +=
      drum(a, 162, 136, 43, 15, lighten(wall, 0.12), { k: 0.24 }) +
      cupola(a, 162, 122, 41, 40, '#d9ab80', 'half', { ribs: 9, finial: '#c9a24a' });
    for (let i = -3; i <= 3; i++)
      m += `<path d="${archPath(162 + i * 11.4, 137 - Math.abs(i) * 1 + 6, 5, 9, 'horse')}" fill="#4a2c1e"/>`;
    // (The nearer ends of the vaults stand before the farther parts of their neighbours.)
    m +=
      vault(260, 205, 46, 42, 20, '#c88f66') +
      vault(312, 205, 44, 42, 19, '#c08a62') +
      vault(362, 205, 42, 42, 18, '#c88f66');
    // Its open doorway shows the pool of eight sides within.
    m +=
      `<rect x="112" y="150" width="60" height="56" fill="${lighten(wall, 0.24)}" stroke="${INK}" stroke-width="0.500"/>` +
      lattice(a, 142, 163, 56, 10, 9, 1, lighten(wall, 0.2));
    m += `<path d="${archPath(142, 206, 47, 45, 'horse')}" fill="#5a3a2a" stroke="#f6e4c4" stroke-width="2"/>`;
    const id = a.p.id('door');
    a.p.defs.push(
      `<clipPath id="${id}"><path d="${archPath(142, 206, 45, 43.5, 'horse')}"/></clipPath>`,
    );
    m += `<g clip-path="url(#${id})">${glow(a, 142, 180, 30, '#ffd28a', 0.7)}${arch(a, 142, 191, 13, 20, 'horse', '#e8c49a')}${poly(
      a,
      [
        [116, 206],
        [168, 206],
        [160, 190],
        [124, 190],
      ],
      '#e8cfa4',
      { line: false },
    )}${poly(
      a,
      [
        [127, 203],
        [134, 206],
        [150, 206],
        [157, 203],
        [157, 197],
        [150, 194],
        [134, 194],
        [127, 197],
      ],
      '#f3e6c8',
    )}${poly(
      a,
      [
        [130, 202],
        [135, 204],
        [149, 204],
        [154, 202],
        [154, 198],
        [149, 196],
        [135, 196],
        [130, 198],
      ],
      '#3f9aa6',
      { line: 0.4 },
    )}</g>`;
    // Steam from the lights, smoke from the furnace.
    const puff = (x: number, y: number, n: number, col: string, op: number) =>
      Array.from({ length: n }, (_, i) =>
        glow(
          a,
          x + i * 2.6 + Math.sin(i * 1.4) * 2,
          y - i * 6.5,
          4.5 + i * 1.7,
          col,
          op * (1 - i / (n + 1)),
        ),
      ).join('');
    const life =
      [260, 312, 362]
        .map((x) => puff(x + 8, 137, 6, '#ffffff', 0.9) + puff(x + 28, 124, 5, '#ffffff', 0.8))
        .join('') + puff(386, 114, 9, '#6f6a6a', 0.7);
    const front =
      folk(a, [
        [96, 218, 23, 0, { cloth: '#f4ecd8' }],
        [118, 222, 24, 3, { pose: 'carry' }],
        [152, 216, 22, 1, { flip: true }],
        [186, 222, 24, 2, { cloth: '#f4ecd8', flip: true, pose: 'carry' }],
        [262, 218, 23, 4, { pose: 'staff' }],
        [276, 221, 23, 0, { cloth: '#f4ecd8', flip: true }],
        [352, 212, 22, 1, { pose: 'carry' }],
      ]) +
      grove(a, [
        [38, 226, 62, 'cypress'],
        [54, 232, 48, 'cypress'],
        [386, 220, 66, 'palm'],
        [400, 230, 50, 'palm'],
        [22, 236, 34, 'round', '#4f7a3a'],
        [330, 238, 26, 'round', '#4f7a3a'],
        [306, 240, 22, 'round', '#4f7a3a'],
      ]) +
      `<path d="M325 230h.1M334 226h.1M302 234h.1M310 231h.1M17 226h.1M27 222h.1" stroke="#f0962c" stroke-width="3" stroke-linecap="round"/>`;
    return { back, main: m, front, life, box: [90, 80, 384, 207], tear: [96, 78, 384, 204] };
  },
};

/** Salé: the great sea gate, ships passing on the canal into the walled yard at low sun. */
const babAlMrisa: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const st = '#d8a56a';
    let back =
      sky(a, ['#7f8fb0', '#e0b8a0', '#fbdca0', '#fff0c8'], 160) +
      sunDisc(a, 46, 104, 13, '#ffe6a0') +
      clouds(a, 46, 6, '#f6cfae', 0.75, 40) +
      ridge(a, 160, '#c4a88c', 8, 5);
    // Within the walls: masts, a hull on the slips, the roofs of the town.
    back += ground(a, 158, '#c9a468', 'sand');
    for (const [x, w, h] of [
      [160, 26, 26],
      [188, 22, 20],
      [238, 24, 24],
      [262, 26, 30],
    ] as const)
      back +=
        block(a, x, 162, w, h, 0, '#ecd8b4') +
        `<path d="${archPath(x, 162, 5, 9, 'horse')}" fill="#6a4a34"/>`;
    back +=
      block(a, 246, 142, 9, 40, 0, '#e4c698') +
      block(a, 246, 102, 5, 7, 0, '#ecd8b4') +
      ship(a.c, 'galley', 186, 172, 40, { sail: '#e9d9b8' });
    back += waters(a, 168, B, '#4f8f9c', 210);
    back +=
      poly(
        a,
        [
          [L, 178],
          [138, 178],
          [112, B],
          [L, B],
        ],
        '#cfab70',
      ) +
      poly(
        a,
        [
          [282, 178],
          [R, 178],
          [R, B],
          [308, B],
        ],
        '#c49c62',
      ) +
      poly(
        a,
        [
          [138, 178],
          [112, B],
          [116, B],
          [141, 178],
        ],
        '#a8814f',
      ) +
      poly(
        a,
        [
          [282, 178],
          [308, B],
          [304, B],
          [279, 178],
        ],
        '#8a683e',
      );
    // The town wall to either side.
    let m = '';
    for (const [x0, x1] of [
      [L - 4, 108],
      [312, R + 4],
    ] as const) {
      m +=
        block(a, (x0 + x1) / 2, 194, x1 - x0, 66, 0, darken(st, 0.06)) +
        courses(a, x0, x1, 194, 66, 10, st, 0.45) +
        merlons(a, x0, x1, 128, 9, lighten(st, 0.06), 'point');
    }
    m +=
      block(a, 28, 198, 34, 88, 0, st) +
      courses(a, L, 45, 198, 88, 12, st, 0.4) +
      merlons(a, L, 45, 110, 8, lighten(st, 0.12), 'point') +
      block(a, 392, 198, 34, 88, 0, darken(st, 0.08)) +
      courses(a, 375, R, 198, 88, 12, st, 0.4) +
      merlons(a, 375, R, 110, 8, st, 'point');
    // The gate: a towering block between two bastions, the arch open to the water.
    const gate = `M112 200V62H308V200H274V146A66 66 0 0 0 210 82A66 66 0 0 0 146 146V200Z`;
    const horse = 'M150 200V158Q136 142 144 122Q158 88 210 74Q262 88 276 122Q284 142 270 158V200';
    m += `<path d="${gate.replace(/H274V146A66 66 0 0 0 210 82A66 66 0 0 0 146 146V200Z/, 'H270V158Q284 142 276 122Q262 88 210 74Q158 88 144 122Q136 142 150 158V200Z')}" fill="${a.p.fill(st)}" stroke="${INK}" stroke-width="0.700"/>`;
    // The thickness of the arch, in shade on the right.
    m +=
      a.p.shape(
        'M270 200V158Q284 142 276 122Q262 88 210 74Q254 94 265 124Q271 142 260 156V196z',
        darken(st, 0.42),
        { line: 0.4 },
      ) +
      a.p.shape(
        'M150 200V158Q136 142 144 122Q158 88 210 74Q166 94 154 124Q148 142 158 156V196z',
        lighten(st, 0.2),
        { line: 0.4 },
      );
    // Voussoirs and carved bands round the arch.
    const id = a.p.id('gate');
    a.p.defs.push(
      `<clipPath id="${id}"><path d="M118 66H302V158H270Q284 142 276 122Q262 88 210 74Q158 88 144 122Q136 142 150 158H118Z"/></clipPath>`,
    );
    let rays = '';
    for (let i = 0; i < 27; i++) {
      const t = -1.72 + (i / 26) * 3.44;
      rays += `M${f(210 + Math.sin(t) * 60)} ${f(134 - Math.cos(t) * 56)}L${f(210 + Math.sin(t) * 82)} ${f(134 - Math.cos(t) * 76)}`;
    }
    m += `<g clip-path="url(#${id})">${a.p.line('M135 160Q124 140 133 116Q150 80 210 62Q270 80 287 116Q296 140 285 160', lighten(st, 0.34), 13)}${a.p.line(rays, darken(st, 0.45), 0.8, 0.8)}${lattice(a, 132, 92, 24, 22, 3, 2, st)}${lattice(a, 288, 92, 24, 22, 3, 2, st)}</g>`;
    m +=
      a.p.line(horse, darken(st, 0.5), 1.1) +
      a.p.line('M120 199V66H300V199', lighten(st, 0.4), 1.8) +
      a.p.line('M123 199V69H297V199', darken(st, 0.4), 0.7);
    for (const x of [134, 286])
      m += `<circle cx="${x}" cy="102" r="6" fill="${lighten(st, 0.3)}" stroke="${darken(st, 0.4)}" stroke-width="0.900"/><path d="M${x - 4} 102h8M${x} 98v8M${x - 3} 99l6 6M${x + 3} 99l-6 6" stroke="${darken(st, 0.45)}" stroke-width="0.700"/>`;
    // An inscribed band and the crest of merlons.
    let script = '';
    for (let i = 0; i < 26; i++)
      script += `M${125 + i * 6.6} 58.500v${f(-rnd(a, 2, 5))}q1.600 2.500 3.400 0v${f(rnd(a, 0, 2.4))}`;
    m +=
      `<rect x="112" y="51" width="196" height="11" fill="${lighten(st, 0.3)}" stroke="${INK}" stroke-width="0.500"/>` +
      a.p.line(script, '#7a4e2a', 0.9) +
      merlons(a, 112, 308, 51, 9, lighten(st, 0.14), 'point');
    for (const [x, col] of [
      [100, lighten(st, 0.08)],
      [320, darken(st, 0.06)],
    ] as const) {
      m +=
        block(a, x, 204, 36, 166, 0, col) +
        courses(a, x - 18, x + 18, 204, 166, 22, st, 0.4) +
        `<rect x="${x - 13}" y="58" width="26" height="30" fill="${lighten(col, 0.18)}" stroke="${INK}" stroke-width="0.500"/>` +
        lattice(a, x, 87, 24, 28, 3, 3, col) +
        merlons(a, x - 18, x + 18, 38, 8, lighten(col, 0.12), 'point') +
        `<path d="${archPath(x, 126, 5, 11, 'horse')}${archPath(x, 160, 5, 11, 'horse')}" fill="#4a2e1c"/>`;
    }
    const front =
      ship(a.c, 'galley', 214, 222, 96, { crew: 5, sail: '#f4e6c8' }) +
      folk(a, [
        [60, 222, 24, 0, { pose: 'staff' }],
        [78, 226, 24, 1, { pose: 'carry' }],
        [92, 219, 22, 3, { pose: 'raise' }],
        [330, 220, 23, 2, { flip: true, pose: 'raise' }],
        [348, 226, 24, 4, { flip: true, pose: 'carry' }],
        [366, 222, 23, 0, { flip: true }],
      ]) +
      a.p.line('M312 218l-60 -4', '#6a4a2a', 0.8) +
      drum(a, 38, 228, 6, 9, '#8a5f36', { k: 0.3 }) +
      drum(a, 28, 232, 6, 9, '#7a5230', { k: 0.3 }) +
      block(a, 384, 230, 18, 9, 6, '#a8743e') +
      block(a, 392, 236, 14, 8, 5, '#b98550');
    return { back, main: m, front, box: [82, 30, 338, 204], tear: [110, 30, 340, 190] };
  },
};

/** Karnak: broken gateways, obelisks and the forest of columns under a full moon. */
const karnak: MonumentArt = {
  setting: 'egypt',
  draw: (a) => {
    const st = '#8b8ea6';
    const pale = '#b4b4c2';
    let back =
      sky(a, ['#0f1a3e', '#24386a', '#4f6590', '#93a0b4'], 170) +
      stars(a, 90, 130) +
      moon(a, 306, 48, 15) +
      clouds(a, 104, 3, '#8f9cc0', 0.28, 26);
    back +=
      peaks(a, 170, '#3a4a72', [
        [40, 26, 80],
        [150, 34, 110],
        [280, 28, 100],
        [390, 36, 90],
      ]) +
      mist(a, 166, 22, '#a8b4cc', 0.4) +
      ground(a, 170, '#7c7c8c', 'sand');
    let m = '';
    // The great hall behind: tall columns with open flowers of stone, lesser ones beside them.
    const column = (
      x: number,
      y: number,
      w: number,
      h: number,
      open: boolean,
      col: string,
    ): string => {
      let s =
        poly(
          a,
          [
            [x - w * 0.5, y],
            [x + w * 0.5, y],
            [x + w * 0.44, y - h],
            [x - w * 0.44, y - h],
          ],
          col,
          { line: 0.45 },
        ) +
        poly(
          a,
          [
            [x + w * 0.14, y],
            [x + w * 0.5, y],
            [x + w * 0.44, y - h],
            [x + w * 0.12, y - h],
          ],
          darken(col, 0.4),
          { line: false, op: 0.6 },
        );
      s += open
        ? a.p.shape(
            `M${f(x - w * 0.44)} ${f(y - h)}Q${f(x - w * 0.5)} ${f(y - h - w * 0.62)} ${f(x - w * 0.96)} ${f(y - h - w * 0.86)}H${f(x + w * 0.96)}Q${f(x + w * 0.5)} ${f(y - h - w * 0.62)} ${f(x + w * 0.44)} ${f(y - h)}z`,
            lighten(col, 0.12),
            { line: 0.45 },
          )
        : a.p.shape(
            `M${f(x - w * 0.44)} ${f(y - h)}Q${f(x - w * 0.72)} ${f(y - h - w * 0.4)} ${f(x - w * 0.42)} ${f(y - h - w * 0.9)}H${f(x + w * 0.42)}Q${f(x + w * 0.72)} ${f(y - h - w * 0.4)} ${f(x + w * 0.44)} ${f(y - h)}z`,
            lighten(col, 0.08),
            { line: 0.45 },
          );
      return (
        s +
        strokes(
          a,
          [0.3, 0.5, 0.72, 0.9].map(
            (t) => [x - w * 0.46, y - h * t, x + w * 0.46, y - h * t] as const,
          ),
          darken(col, 0.45),
          0.5,
          0.6,
        )
      );
    };
    for (let i = 0; i < 9; i++)
      m += column(246 + i * 15.4, 168, 9, i > 6 ? 44 : 54, false, darken(st, 0.18));
    m += block(a, 296, 105.5, 112, 6, 5, darken(st, 0.05));
    for (let i = 0; i < 5; i++) m += column(236 + i * 21, 172, 12, 78, true, st);
    m += block(a, 272, 83.5, 98, 7, 6, pale) + block(a, 352, 126, 22, 5, 0, darken(st, 0.1));
    // Obelisks.
    const needle = (x: number, y: number, w: number, h: number): string => {
      let s =
        poly(
          a,
          [
            [x - w / 2, y],
            [x + w * 0.1, y + 1.5],
            [x + w * 0.08, y - h],
            [x - w * 0.36, y - h],
          ],
          pale,
        ) +
        poly(
          a,
          [
            [x + w * 0.1, y + 1.5],
            [x + w / 2, y],
            [x + w * 0.36, y - h],
            [x + w * 0.08, y - h],
          ],
          darken(st, 0.4),
        );
      s +=
        poly(
          a,
          [
            [x - w * 0.36, y - h],
            [x + w * 0.08, y - h],
            [x, y - h - w * 0.8],
          ],
          '#e8dfc0',
        ) +
        poly(
          a,
          [
            [x + w * 0.08, y - h],
            [x + w * 0.36, y - h],
            [x, y - h - w * 0.8],
          ],
          darken(st, 0.2),
        );
      let g = '';
      for (let i = 0; i < Math.round(h / 7); i++)
        g += `M${f(x - w * 0.24)} ${f(y - 8 - i * 7)}h${f(w * 0.2)}m${f(-w * 0.16)} 2.400l${f(w * 0.12)} 1.400M${f(x + w * 0.2)} ${f(y - 8 - i * 7)}h${f(w * 0.14)}`;
      return s + a.p.line(g, '#4a4e6a', 0.7, 0.8);
    };
    m += needle(196, 170, 13, 128) + needle(226, 170, 11, 96);
    // The gateway: two leaning towers, the right one long broken, sand lying against them.
    const face = (
      x0: number,
      x1: number,
      y: number,
      h: number,
      cut: readonly number[],
      col: string,
    ): string => {
      const w = x1 - x0;
      const top = cut.map((c, i): Pt => [x0 + 5 + ((w - 10) * i) / (cut.length - 1), y - h + c]);
      const body: Pt[] = [[x0, y], [x1, y], ...top.reverse()];
      let s = poly(a, body, col);
      const cid = a.p.id('py');
      a.p.defs.push(
        `<clipPath id="${cid}"><path d="M${body.map(([x, yy]) => `${f(x)} ${f(yy)}`).join('L')}Z"/></clipPath>`,
      );
      const j: [number, number, number, number][] = [];
      for (let i = 1; i < 17; i++) j.push([x0, y - i * 8, x1, y - i * 8]);
      for (let i = 0; i < 60; i++) {
        const [x, r] = [rnd(a, x0, x1), Math.floor(a.r() * 16)];
        j.push([x, y - r * 8, x, y - r * 8 - 8]);
      }
      // Flag grooves and worn figures of reeds and flowers in relief.
      s += `<g clip-path="url(#${cid})">${strokes(a, j, '#30365a', 0.45, 0.45)}`;
      for (const u of [0.26, 0.72])
        s += `<rect x="${f(x0 + w * u - 3)}" y="${f(y - h)}" width="6.500" height="${f(h - 8)}" fill="#3c4266" opacity="0.750"/>`;
      s += `<path d="M${x1 - w * 0.3} ${y}L${x1 - w * 0.26} ${y - h - 9}H${x1 + 4}V${y}z" fill="#141c40" opacity="0.300"/></g>`;
      return s;
    };
    m +=
      face(70, 176, 198, 104, [0, 0, 0, 2, 0, 0], st) +
      a.p.shape('M73 94q-3 -5 -5 -8h108q-2 3 -5 8z', pale) +
      a.p.line('M75 98h96', '#30365a', 0.8, 0.7);
    m += face(214, 322, 198, 92, [0, 3, 12, 22, 20, 38, 46, 60], darken(st, 0.06));
    m +=
      poly(
        a,
        [
          [176, 198],
          [214, 198],
          [212, 176],
          [178, 176],
        ],
        '#a4a4b4',
        { line: false },
      ) +
      block(a, 181, 190, 9, 74, 0, pale) +
      block(a, 210, 190, 9, 52, 0, pale) +
      block(a, 189, 116, 27, 8, 0, lighten(st, 0.1));
    m +=
      a.p.shape('M60 201Q84 186 110 194Q140 200 176 199L172 206H58z', '#9a98a4', { line: false }) +
      a.p.shape('M226 200Q262 194 290 184Q312 178 340 200L338 207H224z', '#9a98a4', {
        line: false,
      });
    // Fallen blocks and drums.
    let front = '';
    for (const [x, y, w, h] of [
      [336, 204, 16, 9],
      [354, 208, 20, 11],
      [346, 197, 13, 8],
      [322, 211, 13, 8],
      [64, 208, 14, 9],
    ] as const)
      front += block(a, x, y, w, h, 6, st);
    front += drum(a, 376, 210, 10, 9, st, { k: 0.36 }) + drum(a, 392, 215, 9, 7, st, { k: 0.36 });
    // The way of ram-headed lions.
    front += poly(
      a,
      [
        [181, 202],
        [211, 202],
        [252, B],
        [140, B],
      ],
      '#a7a6b2',
      { line: false },
    );
    const ram = (x: number, y: number, s: number, dir: 1 | -1): string =>
      `<g transform="translate(${x} ${y}) scale(${dir * s} ${s})">` +
      a.p.shape('M-15 0v-7h31v7z', darken(st, 0.1), { line: 0.5 }) +
      a.p.shape(
        'M-13 -7q-3 -10 6 -11q7 -1 12 -1l1 -5q0 -6 6 -6q5 0 7 5l1 4l-4 1l-1 5l1 5h5v3z',
        pale,
        { line: 0.5 },
      ) +
      a.p.line('M9 -28q-7 0 -5 6q2 4 5 0', '#4a4e6a', 1.4) +
      '</g>';
    for (const [y, dx, s] of [
      [208, 26, 0.56],
      [218, 38, 0.76],
      [234, 56, 1.06],
    ] as const)
      front += ram(196 - dx, y, s, 1) + ram(196 + dx, y, s, -1);
    front +=
      grove(a, [
        [36, 212, 70, 'palm', '#2f4a4a'],
        [22, 222, 54, 'palm', '#2f4a4a'],
        [400, 206, 60, 'palm', '#2f4a4a'],
      ]) + thicket(a, L, 60, 241, 10, '#2a4448');
    const lamp = (x: number, y: number, r: number) => glow(a, x, y, r, '#ffb45a', 0.9);
    const life =
      lamp(195, 186, 26) +
      lamp(304, 226, 34) +
      a.p.shape('M301 228q-2 -5 2 -10q1 4 3 4q3 4 0 6z', '#ffd46a', { line: 0.3 }) +
      folk(a, [
        [189, 208, 16, 1, { pose: 'lantern' }],
        [202, 210, 16, 0, { flip: true }],
        [290, 230, 20, 2, { pose: 'sit' }],
        [318, 230, 20, 3, { pose: 'sit', flip: true }],
      ]) +
      camels(a, [[334, 232, 0.9, '#a8352b']]);
    return { back, main: m, front, life, box: [66, 36, 382, 202], tear: [150, 36, 340, 196] };
  },
};

/** Mansourah: the sultan's tower, its great door at the foot, in the light after a storm. */
const mansourah: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const st = '#d9a05c';
    let back =
      sky(a, ['#3a4658', '#66788a', '#a9b4a8', '#e8dcb0'], 156) +
      clouds(a, 34, 6, '#4c586a', 0.9, 26) +
      clouds(a, 62, 5, '#7f8c98', 0.7, 24);
    // A pale rainbow, and rain still falling on the hills.
    ['#d86a5a', '#e8a85a', '#ecd878', '#8fbf7a', '#6fa0c8', '#8f7ab8'].forEach(
      (c, i) =>
        (back += `<path d="M-6 178A${176 - i * 3} ${150 - i * 3} 0 0 1 ${346 - i * 6} 178" transform="translate(${i * 3} 0)" fill="none" stroke="${c}" stroke-width="3" opacity="0.340"/>`),
    );
    back += strokes(
      a,
      Array.from({ length: 34 }, () => {
        const x = rnd(a, 270, 404);
        const y = rnd(a, 60, 130);
        return [x, y, x - 6, y + 17] as const;
      }),
      '#dfe6e6',
      0.6,
      0.45,
    );
    back +=
      ridge(a, 154, '#5f7a78', 34, 4) + ridge(a, 162, '#6f9054', 16, 5) + ground(a, 166, '#7fa648');
    // The rampart of the camp-city with its square towers.
    back +=
      block(a, 210, 172, 420, 17, 0, '#c9925a') +
      courses(a, L, R, 172, 17, 3, '#c9925a', 0.5) +
      merlons(a, L, R, 155, 4.4, '#d4a068', 'point');
    for (const x of [30, 82, 338, 390])
      back +=
        block(a, x, 175, 19, 31, 0, '#cf9a60') +
        merlons(a, x - 9.5, x + 9.5, 144, 4.4, '#dcae78', 'point');
    // Prayer hall roofs seen over the mosque wall.
    let m = shadow(a, 216, 212, 220, 60, 0.24);
    for (let i = 0; i < 8; i++)
      if (i !== 3 && i !== 4)
        m +=
          poly(
            a,
            [
              [94 + i * 29, 168],
              [123 + i * 29, 168],
              [108.5 + i * 29, 154],
            ],
            '#4f8a62',
          ) +
          strokes(
            a,
            [
              [101 + i * 29, 167, 108.5 + i * 29, 156],
              [116 + i * 29, 167, 108.5 + i * 29, 156],
            ],
            '#2f5a40',
            0.6,
            0.8,
          );
    m +=
      block(a, 210, 208, 248, 40, 0, st) +
      courses(a, 86, 334, 208, 40, 7, st, 0.45) +
      merlons(a, 86, 334, 168, 6.5, lighten(st, 0.14), 'point');
    for (const x of [106, 140, 280, 314])
      m +=
        `<rect x="${x - 11}" y="174" width="22" height="34" fill="${lighten(st, 0.12)}" stroke="${INK}" stroke-width="0.400"/>` +
        arch(a, x, 208, 14, 28, 'horse', '#f3dcae', '#5a3420');
    // The tower: three carved storeys over the great door.
    const [W, X, F] = [66, 210, 212];
    m +=
      poly(
        a,
        [
          [X + W / 2, F],
          [X + W / 2 + 14, F - 5],
          [X + W / 2 + 14, 42],
          [X + W / 2, 47],
        ],
        darken(st, 0.36),
      ) +
      block(a, X, F, W, F - 47, 0, st) +
      courses(a, X - W / 2, X + W / 2, F, F - 47, 30, st, 0.35);
    const rim = lighten(st, 0.42);
    const panel = (y: number, h: number, w = W - 10) =>
      `<rect x="${f(X - w / 2)}" y="${f(y - h)}" width="${w}" height="${h}" fill="${lighten(st, 0.16)}" stroke="${darken(st, 0.4)}" stroke-width="0.800"/>`;
    m += panel(F, 66, W - 4);
    for (const [w, h, c] of [
      [54, 60, lighten(st, 0.3)],
      [46, 54, darken(st, 0.14)],
      [38, 48, lighten(st, 0.36)],
      [30, 42, '#5a3420'],
    ] as const)
      m += `<path d="${archPath(X, F, w, h, 'horse')}" fill="${c}" stroke="${darken(st, 0.45)}" stroke-width="0.700"/>`;
    let lobes = '';
    for (let i = 0; i <= 16; i++) {
      const t = -1.9 + (i / 16) * 3.8;
      lobes += `M${f(X + Math.sin(t) * 21)} ${f(F - 32 - Math.cos(t) * 22)}l${f(Math.sin(t) * 4)} ${f(-Math.cos(t) * 4)}`;
    }
    m +=
      a.p.line(lobes, darken(st, 0.5), 0.9) +
      a.p.shape(`M${X - 15} ${F}v-22h30v22z`, '#6a3f22', { line: 0.5 }) +
      a.p.line(`M${X} ${F}v-22M${X - 15} ${F - 11}h30`, '#d6a85a', 0.8);
    for (const s of [-1, 1])
      m += `<circle cx="${X + s * 24}" cy="${F - 58}" r="3.200" fill="#4f9a8a" stroke="${rim}" stroke-width="1"/>`;
    // A balcony on brackets, then paired windows, the lattice, the high arcade.
    m +=
      block(a, X, F - 66, W + 6, 5, 0, rim) +
      a.p.line(
        [-28, -20, -12, -4, 4, 12, 20, 28].map((d) => `M${X + d} ${F - 66}l0 5`).join(''),
        darken(st, 0.4),
        2.2,
      );
    m +=
      panel(F - 74, 30) +
      `<path d="${archPath(X, F - 76, 34, 26, 'horse')}" fill="${darken(st, 0.12)}" stroke="${rim}" stroke-width="1.200"/>` +
      arch(a, X - 7, F - 76, 9, 17, 'horse', rim) +
      arch(a, X + 7, F - 76, 9, 17, 'horse', rim) +
      `<rect x="${X - 1.2}" y="${F - 90}" width="2.400" height="14" fill="#f3ead6"/>`;
    m +=
      panel(F - 109, 32) +
      lattice(a, X, F - 110, W - 13, 30, 6, 4, lighten(st, 0.1)) +
      arch(a, X, F - 109, 8, 15, 'horse', rim);
    m +=
      panel(F - 146, 14) +
      arcade(a, X, F - 147, W - 14, 11, 6, { kind: 'horse', fill: '#5a3420', rim });
    m +=
      block(a, X, 48, W + 3, 4, 14, rim) +
      merlons(a, X - W / 2, X + W / 2, 43, 7, lighten(st, 0.14), 'point') +
      merlons(a, X + W / 2 + 1, X + W / 2 + 14, 41, 6, darken(st, 0.2), 'point');
    m +=
      block(a, X + 4, 38, 20, 15, 5, lighten(st, 0.06)) +
      arch(a, X + 4, 37, 6, 10, 'horse', rim) +
      cupola(a, X + 6, 22.5, 10, 7, '#5f9a72', 'half', { finial: '#d6a85a' });
    for (let i = 0; i < 4; i++) {
      const y = F - 42 - i * 33;
      m += poly(
        a,
        [
          [X + W / 2 + 4.5, y],
          [X + W / 2 + 9.5, y - 1.8],
          [X + W / 2 + 9.5, y - 13],
          [X + W / 2 + 7, y - 16],
          [X + W / 2 + 4.5, y - 11.5],
        ],
        '#4a2c1c',
        { line: 0.3 },
      );
    }
    // Sun breaking through on the lit face.
    m += `<path d="M177 47H198L188 212H177Z" fill="#fff2c4" opacity="0.200"/>`;
    let blooms = '';
    for (let i = 0; i < 70; i++) blooms += `M${f(rnd(a, L + 4, R - 4))} ${f(rnd(a, 222, 238))}h.1`;
    const front =
      way(a, 210, 212, 15, 214, 46, '#d3b680') +
      a.p.line(blooms, '#e8503c', 2.1) +
      a.p.line(
        blooms.replace(/M(\d+)/g, (_, n: string) => `M${((Number(n) * 7) % 380) + 16}`),
        '#f6e28a',
        1.8,
      ) +
      folk(a, [
        [196, 222, 22, 0, { cloth: '#f4ecd8' }],
        [224, 220, 21, 1, { flip: true, cloth: '#f4ecd8', pose: 'book' }],
        [208, 232, 24, 3, { pose: 'staff' }],
        [262, 220, 22, 2, { flip: true, pose: 'spear' }],
        [158, 222, 22, 4, { pose: 'spear' }],
        [292, 228, 23, 0, { flip: true }],
      ]) +
      grove(a, [
        [36, 220, 46, 'round', '#6f8a5c'],
        [64, 230, 38, 'round', '#6f8a5c'],
        [366, 222, 46, 'round', '#6f8a5c'],
        [392, 232, 40, 'round', '#6f8a5c'],
        [342, 234, 30, 'round', '#6f8a5c'],
      ]);
    return { back, main: m, front, box: [86, 16, 334, 212], tear: [150, 16, 262, 190] };
  },
};

/** Alexandria: the lighthouse, square, eight-sided and round, its fire lit at nightfall. */
const pharos: MonumentArt = {
  setting: 'egypt',
  draw: (a) => {
    const st = '#e2d3bc';
    const hz = 178;
    let back =
      sky(a, ['#142a4a', '#27566e', '#5f9a96', '#f0c890'], hz) +
      stars(a, 60, 90) +
      clouds(a, 120, 4, '#8fb0a8', 0.45, 30) +
      ridge(a, hz, '#3f6a6e', 5, 5);
    // The city across the harbour, with lights in its windows.
    for (let i = 0; i < 15; i++) {
      const x = 268 + i * 10;
      back +=
        block(a, x, hz + 1, 10, 6 + ((i * 7) % 5) * 1.8, 0, '#4f7478', { line: 0.3 }) +
        (i % 2 ? `<path d="M${x} ${hz - 3}h1.500" stroke="#ffd98a" stroke-width="1.500"/>` : '');
    }
    back +=
      cupola(a, 336, hz - 8, 8, 8, '#5f8a8a', 'half') +
      block(a, 366, hz, 4, 24, 0, '#5f8a8a') +
      waters(a, hz, B, '#1f5a70', 190);
    // The beam of the fire over the sea.
    const X = 186;
    let m = '';
    const rock = '#6f665e';
    m +=
      a.p.shape('M66 216Q78 200 104 198L276 197Q300 200 312 214L300 224Q190 232 84 226z', rock) +
      strokes(
        a,
        [
          [90, 206, 104, 218],
          [130, 212, 122, 224],
          [250, 212, 262, 222],
          [286, 204, 292, 216],
          [180, 214, 190, 226],
        ],
        '#3a322e',
        0.8,
        0.6,
      );
    // The walled court on the island, with corner towers.
    m +=
      block(a, X, 206, 176, 20, 26, darken(st, 0.12)) +
      courses(a, X - 88, X + 88, 206, 20, 4, st, 0.5) +
      merlons(a, X - 88, X + 88, 186, 4.4, lighten(st, 0.06));
    for (const s of [-1, 1])
      m +=
        block(a, X + s * 82, 208, 18, 30, 5, st) +
        merlons(a, X + s * 82 - 9, X + s * 82 + 9, 178, 4, lighten(st, 0.1));
    // The first storey, square, narrowing as it rises.
    const y0 = 196;
    const h1 = 84;
    const [w0, w1] = [58, 48];
    const dx = 14;
    m +=
      poly(
        a,
        [
          [X + w0 / 2, y0],
          [X + w0 / 2 + dx, y0 - 5],
          [X + w1 / 2 + dx * 0.86, y0 - h1 - 4],
          [X + w1 / 2, y0 - h1],
        ],
        darken(st, 0.42),
      ) + lean(a, X, y0, w0, h1, w1 / w0, st);
    m += strokes(
      a,
      Array.from({ length: 14 }, (_, i) => {
        const t = (i + 1) / 15;
        const w = w0 + (w1 - w0) * t;
        return [X - w / 2, y0 - h1 * t, X + w / 2, y0 - h1 * t] as const;
      }),
      darken(st, 0.4),
      0.4,
      0.45,
    );
    for (let j = 0; j < 5; j++)
      for (let i = 0; i < 3; i++)
        if (j || i !== 1)
          m += `<rect x="${f(X - 15 + i * 13.4 - 1.2)}" y="${f(y0 - 22 - j * 14)}" width="3.600" height="6.500" fill="${j % 2 === i % 2 ? '#ffce7a' : '#33404c'}" stroke="${darken(st, 0.4)}" stroke-width="0.400"/>`;
    m +=
      steps(a, X, y0 + 12, 24, 12, 5, lighten(st, 0.1), 0.7) +
      `<path d="${archPath(X, y0, 11, 20)}" fill="#2a2a30" stroke="${lighten(st, 0.3)}" stroke-width="1.200"/>`;
    const y1 = y0 - h1;
    m +=
      block(a, X, y1 + 1, w1 + 7, 5, 14, lighten(st, 0.18)) +
      merlons(a, X - w1 / 2 - 3, X + w1 / 2 + 3, y1 - 4, 4, lighten(st, 0.1));
    // Bronze sea-gods blowing shells stand at the corners.
    for (const s of [-1, 1])
      m +=
        a.p.shape(`M${X + s * 25 - 2.5} ${y1 - 7}q0 -7 2.500 -8q2.500 1 2.500 8z`, '#5f8f7a', {
          line: 0.4,
        }) +
        a.p.line(`M${X + s * 25} ${y1 - 14}l${s * 5} -2.500`, '#5f8f7a', 1.4) +
        `<circle cx="${X + s * 25}" cy="${y1 - 16.5}" r="1.500" fill="#5f8f7a" stroke="${INK}" stroke-width="0.300"/>`;
    // The second, eight-sided; the third, round, open to the fire.
    const y2 = y1 - 4;
    const h2 = 38;
    const oct = (k: number, y: number): Pt[] => [
      [X - 17 * k, y],
      [X - 7 * k, y + 2.5 * k],
      [X + 8 * k, y + 2.5 * k],
      [X + 18 * k, y],
    ];
    const [b, t] = [oct(1, y2), oct(0.88, y2 - h2)];
    for (let i = 0; i < 3; i++)
      m += poly(
        a,
        [b[i]!, b[i + 1]!, t[i + 1]!, t[i]!],
        [lighten(st, 0.1), st, darken(st, 0.4)][i]!,
      );
    for (const j of [0, 1])
      m += `<rect x="${X - 1.5}" y="${f(y2 - 13 - j * 14)}" width="3.800" height="7" fill="${j ? '#33404c' : '#ffce7a'}"/><rect x="${X - 12.5}" y="${f(y2 - 13.5 - j * 14)}" width="2.800" height="6.500" fill="${j ? '#ffce7a' : '#33404c'}"/>`;
    m += drum(a, X + 0.5, y2 - h2 + 1, 18.5, 4, lighten(st, 0.18), { k: 0.18 });
    const y3 = y2 - h2 - 3;
    m +=
      drum(a, X + 0.5, y3, 11, 9, st, { k: 0.2 }) +
      `<rect x="${X - 8.5}" y="${y3 - 25}" width="18" height="17" fill="#5a2c16"/>` +
      `<path d="M${X - 5} ${y3 - 9}q-3 -8 3 -14q1 4 3 4q2 -4 1.500 -7q6 6 4 17z" fill="#ffc24a"/><path d="M${X - 2} ${y3 - 9}q-1 -5 2 -8q3 3 2.500 8z" fill="#fff2b8"/>`;
    m +=
      columns(a, X - 8.5, X + 9.5, y3 - 8, 17, 4, 2.4, lighten(st, 0.24), false) +
      drum(a, X + 0.5, y3 - 24, 11, 3, lighten(st, 0.2), { k: 0.2 }) +
      cupola(a, X + 0.5, y3 - 27, 10, 9, '#7fa89a', 'half', { finial: false });
    m +=
      a.p.shape(`M${X - 1.5} ${y3 - 35}q-0.500 -7 2 -9q2.500 2 2 9z`, '#d6b157', { line: 0.4 }) +
      a.p.line(`M${X + 2.5} ${y3 - 34}l4 -10`, '#d6b157', 0.9);
    const fy = y3 - 15;
    const beam = (dir: 1 | -1, y: number, o: number) => {
      const id = a.p.id('beam');
      a.p.defs.push(
        `<linearGradient id="${id}" x1="${dir > 0 ? 0 : 1}" y1="0" x2="${dir > 0 ? 1 : 0}" y2="0"><stop offset="0" stop-color="#ffe6a0" stop-opacity="${o}"/><stop offset="1" stop-color="#ffe6a0" stop-opacity="0"/></linearGradient>`,
      );
      return `<path d="M${X} ${fy}L${X + dir * 230} ${y - 26}V${y + 16}z" fill="url(#${id})"/>`;
    };
    const life =
      beam(1, 86, 0.6) +
      beam(-1, 82, 0.6) +
      glow(a, X, fy, 52, '#ffc65a', 0.95) +
      folk(a, [
        [X - 6, 210, 13, 1, { pose: 'lantern' }],
        [X + 9, 211, 13, 0, { pose: 'carry', flip: true }],
      ]);
    const front =
      ship(a.c, 'galley', 362, 226, 84, { flip: true, crew: 4, sail: '#c9b890' }) +
      ship(a.c, 'dhow', 46, 206, 54, { crew: 3, sail: '#b9ac90' }) +
      ship(a.c, 'dhow', 300, 190, 26, { flip: true, sail: '#a8a088' }) +
      a.p.line(`M80 226q10 -5 22 0t24 0t26 1t28 0t30 0t28 -1t26 -2t20 -3`, '#dfeee8', 1.6, 0.8);
    return { back, main: m, front, life, box: [72, 20, 304, 212], tear: [126, 20, 230, 196] };
  },
};

/** Fez: the court of the Qarawiyyīn, white arcades under green roofs, on a fresh morning. */
const qarawiyyin: MonumentArt = {
  setting: 'islamic_west',
  draw: (a) => {
    const [white, green] = ['#f4ecdb', '#2f8a5e'];
    let back =
      sky(a, ['#4a94cc', '#a9d8e4', '#f6efd4'], 100) +
      clouds(a, 36, 5, '#ffffff', 0.85, 26) +
      ridge(a, 88, '#8fae8c', 26, 4) +
      ridge(a, 98, '#7a9a62', 14, 6);
    // The houses of the old town, piled up the slope.
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 17; i++) {
        const [x, y] = [L + 8 + i * 25 + (j % 2) * 12, 88 + j * 9];
        const h = 9 + a.r() * 8;
        back +=
          block(a, x, y, 22, h, 0, mix('#e4cfa6', '#f4e8cc', a.r()), { line: 0.3 }) +
          `<path d="${archPath(x - 4, y - 2, 2.4, 4)}${archPath(x + 4, y - 2, 2.4, 4)}" fill="#7a5a42"/>`;
      }
    back += grove(a, [
      [54, 90, 24, 'cypress'],
      [340, 86, 28, 'cypress'],
      [352, 88, 22, 'cypress'],
      [388, 100, 26, 'palm'],
    ]);
    // Long parallel roofs of the prayer hall.
    const tiled = (x: number, y: number, w: number, h: number): string =>
      gableRoof(a, x, y, w, h, 0.01, green, 'side') +
      a.p.line(`M${x - w / 2} ${y - h}H${x + w / 2}`, '#bfe0c4', 1.3) +
      a.p.line(`M${x - w / 2} ${y}H${x + w / 2}`, '#1f5a3c', 1.2);
    let m = '';
    for (let i = 0; i < 4; i++)
      m +=
        block(a, 210, 118 + i * 9, 330 + i * 8, 6, 0, white, { line: 0.3 }) +
        tiled(210, 114 + i * 9, 334 + i * 8, 8);
    // The raised nave towards the prayer niche, with its small domes.
    m +=
      block(a, 210, 124, 44, 24, 0, white) +
      arcade(a, 210, 118, 38, 9, 5, { kind: 'horse', fill: '#7a6a58' }) +
      poly(
        a,
        [
          [182, 101],
          [238, 101],
          [228, 86],
          [192, 86],
        ],
        green,
      ) +
      strokes(
        a,
        Array.from({ length: 11 }, (_, i) => [185 + i * 5, 100, 193.5 + i * 3.3, 87] as const),
        '#1f5a3c',
        0.6,
        0.8,
      );
    m += cupola(a, 210, 87, 12, 13, white, 'half', { ribs: 5, finial: '#d6b157' });
    // The square minaret, white, with its dome.
    m +=
      block(a, 92, 142, 27, 88, 9, white) +
      merlons(a, 78.5, 105.5, 54, 4.6, '#fffaf0') +
      block(a, 94, 52, 15, 14, 5, white) +
      cupola(a, 96, 37.5, 8.5, 9, '#fbf4e4', 'half', { finial: '#d6b157' }) +
      arch(a, 92, 80, 5, 10, 'horse', '#c9b890') +
      arch(a, 92, 106, 5, 10, 'horse', '#c9b890') +
      strokes(
        a,
        [
          [78.5, 62, 105.5, 62],
          [78.5, 90, 105.5, 90],
        ],
        '#b9a988',
        0.8,
        0.9,
      );
    // Side arcades of the court, running towards the viewer.
    const side = (s: 1 | -1): string => {
      const X = (u: number) => 210 + s * u;
      let o = poly(
        a,
        [
          [X(128), 184],
          [X(199), 228],
          [X(199), 150],
          [X(128), 144],
        ],
        s > 0 ? darken(white, 0.2) : white,
      );
      o +=
        poly(
          a,
          [
            [X(122), 146],
            [X(199), 158],
            [X(199), 130],
            [X(134), 131],
          ],
          s > 0 ? darken(green, 0.14) : lighten(green, 0.06),
        ) +
        strokes(
          a,
          Array.from({ length: 11 }, (_, i) => {
            const t = (i + 0.5) / 11;
            return [X(124 + 75 * t), 146 + 12 * t, X(135 + 64 * t), 131 - t] as const;
          }),
          '#1f5a3c',
          0.6,
          0.7,
        );
      const n = 4;
      for (let i = 0; i < n; i++) {
        const [u, v] = [(i + 0.16) / n, (i + 0.84) / n];
        const P = (t: number, k: number): Pt => {
          const q = t ** 1.15;
          return [X(128 + 71 * q), 184 + 44 * q - k * (40 + 38 * q)];
        };
        const [p0, p1, m0] = [P(u, 0), P(v, 0), P((u + v) / 2, 0.8)];
        const [q0, q1] = [P(u - 0.02, 0.56), P(v + 0.02, 0.56)];
        o += a.p.shape(
          `M${f(p0[0])} ${f(p0[1])}L${f(P(u, 0.42)[0])} ${f(P(u, 0.42)[1])}Q${f(q0[0])} ${f(q0[1] - 5)} ${f(m0[0])} ${f(m0[1])}Q${f(q1[0])} ${f(q1[1] - 6)} ${f(P(v, 0.42)[0])} ${f(P(v, 0.42)[1])}L${f(p1[0])} ${f(p1[1])}z`,
          '#5a4a40',
          { line: 0.5 },
        );
      }
      return o;
    };
    // The back of the court: nine horseshoe arches, the middle one taller, carved cedar doors.
    m +=
      block(a, 210, 184, 260, 36, 0, white) +
      arcade(a, 210, 184, 252, 27, 11, {
        kind: 'horse',
        fill: '#5a4a40',
        gap: 0.26,
        rim: '#cdbb94',
      }) +
      strokes(a, [[82, 152, 338, 152]], '#c9b88e', 0.9, 0.9) +
      tiled(210, 149, 268, 9);
    m +=
      block(a, 210, 184, 36, 48, 0, '#fbf5e6') +
      `<rect x="195.500" y="141" width="29" height="43" fill="#e6d6b0" stroke="#a8946a" stroke-width="0.700"/>` +
      lattice(a, 210, 151, 27, 9, 6, 1, '#d9c28e') +
      `<path d="${archPath(210, 184, 22, 32, 'horse')}" fill="#fbf5e6" stroke="#a8946a" stroke-width="0.700"/><path d="${archPath(210, 184, 16, 27, 'horse')}" fill="#7a4a28"/>` +
      a.p.line('M210 158v26M203 166h14M203 175h14', '#c08a4e', 0.9) +
      poly(
        a,
        [
          [186, 137],
          [234, 137],
          [227, 127],
          [193, 127],
        ],
        green,
      ) +
      strokes(
        a,
        Array.from(
          { length: 10 },
          (_, i) => [188.5 + i * 4.8, 136.5, 194.5 + i * 3.4, 127.5] as const,
        ),
        '#1f5a3c',
        0.6,
        0.8,
      ) +
      a.p.line('M193 127h34', '#bfe0c4', 1.3);
    // The tiled floor of the court.
    let floor = poly(
      a,
      [
        [82, 184],
        [338, 184],
        [409, 229],
        [409, B],
        [L, B],
        [L, 229],
      ],
      '#dfe6e2',
      { line: 0.4 },
    );
    const lines: [number, number, number, number][] = [];
    for (let i = -14; i <= 14; i++) lines.push([210 + i * 9.2, 184, 210 + i * 20, B]);
    for (let i = 1; i < 9; i++) lines.push([L, 184 + i ** 1.5 * 2.5, R, 184 + i ** 1.5 * 2.5]);
    floor += strokes(a, lines, '#4f8a9a', 0.6, 0.65);
    m = m + floor + side(-1) + side(1);
    // The marble basin with its running water.
    const basin =
      `<ellipse cx="210" cy="214" rx="34" ry="8" fill="#3a5a60" opacity="0.250"/>` +
      drum(a, 210, 212, 30, 6, '#f8f4ea', { k: 0.24, top: '#5fb0b8' }) +
      drum(a, 210, 205, 3, 10, '#f8f4ea') +
      drum(a, 210, 196, 7, 2.6, '#fdfaf2', { rxTop: 11, k: 0.24, top: '#7fc8cc' }) +
      a.p.line(
        'M210 194q0 -9 -5 -8M210 194q0 -9 5 -8M210 194v-11M201 196q-5 2 -6 9M219 196q5 2 6 9',
        '#eefafa',
        1.1,
      );
    const w = '#fbf6ea';
    const front =
      basin +
      folk(a, [
        [166, 206, 20, 0, { cloth: w, pose: 'book' }],
        [150, 209, 21, 1, { cloth: w, trim: '#2f5a6a', flip: true }],
        [258, 207, 20, 2, { cloth: '#3f6b3a', pose: 'book', flip: true }],
        [274, 210, 21, 3, { cloth: w }],
        [108, 226, 24, 2, { cloth: w, pose: 'sit' }],
        [126, 230, 24, 0, { pose: 'sit', cloth: '#2f5a6a', flip: true }],
        [92, 232, 24, 4, { pose: 'sit', cloth: w }],
        [310, 228, 25, 1, { cloth: w, pose: 'book', flip: true }],
        [328, 230, 25, 0, { cloth: '#a8352b' }],
      ]) +
      a.p.line(
        'M146 60q5 -4 8 0q3 -4 8 0M262 58q4 -3 7 0q3 -3 7 0M280 66q4 -3 6 0q3 -3 6 0',
        '#4a4a4a',
        0.8,
      );
    return { back, main: m, front, box: [36, 28, 384, 186], tear: [200, 80, 390, 184] };
  },
};

/** Wādī al-Naṭrūn: the monastery's high walls, white domes and square keep at first light. */
const saintMacarius: MonumentArt = {
  setting: 'nubia',
  draw: (a) => {
    const wall = '#ecd6ae';
    let back =
      sky(a, ['#7f8fc0', '#d8a8b8', '#fbcfa0', '#fdeabc'], 132) +
      stars(a, 14, 40) +
      sunDisc(a, 40, 118, 12, '#fff0c0') +
      clouds(a, 70, 3, '#fbd0c0', 0.5, 16);
    back +=
      ridge(a, 130, '#d8a88a', 12, 4) +
      ridge(a, 138, '#e0b488', 9, 3) +
      ground(a, 138, '#e6c08c', 'sand') +
      thicket(a, 300, R, 146, 5, '#8a9a5c') +
      `<path d="M296 148Q340 144 ${R} 148V152Q340 154 296 151z" fill="#9fb8c0"/>`;
    // The long enclosure, seen a little from above.
    const [x0, x1, yb, h, dx, dy] = [58, 330, 204, 42, 44, -48];
    let m = shadow(a, 200, 205, 270, 70, 0.2);
    m +=
      poly(
        a,
        [
          [x0 + dx, yb + dy - h + 8],
          [x1 + dx, yb + dy - h + 8],
          [x1 + dx, yb + dy],
          [x0 + dx, yb + dy],
        ],
        darken(wall, 0.16),
      ) +
      a.p.line(`M${x0} ${yb - h + 12}L${x0 + dx} ${yb + dy - h + 8}H${x1 + dx}`, '#fbf0d4', 2) +
      poly(
        a,
        [
          [x0, yb - h + 12],
          [x0 + dx, yb + dy - h + 8],
          [x0 + dx, yb + dy],
          [x0, yb],
        ],
        darken(wall, 0.08),
      );
    m += poly(
      a,
      [
        [x0, yb - h + 14],
        [x0 + dx, yb + dy],
        [x1 + dx, yb + dy],
        [x1, yb - h + 14],
      ],
      '#d9b580',
      { line: false },
    );
    // Cells along the back wall and palms of the garden.
    for (let i = 0; i < 9; i++)
      m +=
        block(a, 122 + i * 26, 164, 24, 13, 0, lighten(wall, 0.06)) +
        a.p.shape(`M${110 + i * 26} 151q12 -9 24 0z`, lighten(wall, 0.2), { line: 0.45 }) +
        `<path d="${archPath(122 + i * 26, 164, 6, 9)}" fill="#6a4a34"/>`;
    // Trees of the garden stand before the churches.
    const palms = grove(a, [
      [96, 180, 54, 'palm'],
      [108, 186, 42, 'palm'],
      [306, 178, 48, 'palm'],
    ]);
    // The church of Saint Macarius: three sanctuaries, three domes, a cross on each.
    const church = (x: number, y: number, w: number, n: number, r: number, hh: number): string => {
      let s = block(a, x, y, w, hh, 14, '#f6ead0');
      for (let i = 0; i < n; i++) {
        const cx = x + 5 + ((i + 0.5) / n - 0.5) * w;
        const k = n === 3 && i === 1 ? 1.24 : 1;
        s +=
          drum(a, cx, y - hh - 1, r * k, 5, '#f3e4c6', { k: 0.24 }) +
          cupola(a, cx, y - hh - 5.5, r * 0.97 * k, r * 1.1 * k, '#fbf3e0', 'half', {
            finial: false,
          }) +
          a.p.line(
            `M${f(cx)} ${f(y - hh - 5.5 - r * 1.1 * k)}v-7M${f(cx - 2.4)} ${f(y - hh - 10 - r * 1.1 * k)}h4.800`,
            '#8a5a30',
            1,
          );
        s += `<path d="${archPath(x + ((i + 0.5) / n - 0.5) * w, y - hh + 11, 4, 8)}" fill="#6a4a34"/>`;
      }
      return s;
    };
    m += church(262, 174, 66, 3, 10, 20) + church(150, 178, 40, 1, 13, 17) + palms;
    // The keep: a square tower of three storeys, reached by a drawbridge from a stair tower.
    m +=
      block(a, 206, 190, 54, 96, 22, wall) +
      courses(a, 179, 233, 190, 96, 15, wall, 0.4) +
      merlons(a, 179, 233, 94, 5.5, lighten(wall, 0.2)) +
      poly(
        a,
        [
          [233, 94],
          [255, 86.5],
          [255, 82],
          [233, 89],
        ],
        darken(wall, 0.2),
        { line: 0.4 },
      );
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++)
        if (!(j === 1 && i === 0))
          m += `<path d="${archPath(190 + i * 16, 178 - j * 27, 4.4, 9, j === 2 ? 'round' : 'flat')}" fill="#5a3c2a"/>`;
    for (let j = 0; j < 3; j++)
      m += poly(
        a,
        [
          [241, 172 - j * 27],
          [245, 170.6 - j * 27],
          [245, 162 - j * 27],
          [241, 163.4 - j * 27],
        ],
        '#4a3020',
        { line: false },
      );
    m +=
      cupola(a, 219, 87, 9, 9, '#fbf3e0', 'half', { finial: false }) +
      a.p.line('M219 78v-8M215.500 74.500h7', '#8a5a30', 1.2);
    m +=
      block(a, 152, 192, 15, 46, 6, lighten(wall, 0.06)) +
      a.p.line('M159.500 146L181 146', '#7a5230', 3) +
      a.p.line('M161 145L181 126M168 145L183 128', '#5a4030', 0.7) +
      `<rect x="180" y="129" width="9" height="17" fill="#4a3020" stroke="#d9b580" stroke-width="1"/>` +
      poly(
        a,
        [
          [144.5, 146],
          [159.5, 146],
          [165.5, 144],
          [150.5, 144],
        ],
        '#f6ead0',
        { line: 0.4 },
      );
    // The front wall, its low gate and gatehouse.
    m +=
      block(a, (x0 + x1) / 2, yb, x1 - x0, h - 12, 0, wall) +
      courses(a, x0, x1, yb, h - 12, 5, wall, 0.5) +
      poly(
        a,
        [
          [x1, yb],
          [x1 + dx, yb + dy],
          [x1 + dx, yb + dy - h + 8],
          [x1, yb - h + 12],
        ],
        darken(wall, 0.3),
      ) +
      a.p.line(`M${x0} ${yb - h + 12}H${x1}L${x1 + dx} ${yb + dy - h + 8}`, '#fbf0d4', 2.2);
    for (let i = 0; i < 7; i++)
      m += a.p.shape(`M${82 + i * 38} ${yb}l2 ${-h + 14}h6l2 ${h - 14}z`, lighten(wall, 0.1), {
        line: 0.4,
      });
    m +=
      block(a, 290, yb + 2, 38, 42, 8, lighten(wall, 0.08)) +
      `<path d="${archPath(290, yb + 2, 13, 22)}" fill="#5a3c2a" stroke="#fbf0d4" stroke-width="1.400"/>` +
      a.p.line(`M290 ${yb - 32}v8M286.500 ${yb - 29}h7`, '#8a5a30', 1.4) +
      cupola(a, 293, yb - 41, 13, 9, '#fbf3e0', 'low', { finial: false });
    const monk = { cloth: '#2f2a30', trim: '#4a424a', head: 'hood' } as const;
    const front =
      folk(a, [
        [278, 214, 21, 0, { ...monk, pose: 'staff' }],
        [304, 215, 21, 1, { ...monk, flip: true }],
        [262, 220, 22, 2, { ...monk, pose: 'book' }],
        [328, 222, 22, 0, { pose: 'staff', flip: true, cloth: '#e9dcc0' }],
        [128, 218, 22, 3, { ...monk, pose: 'carry' }],
        [146, 221, 22, 1, { ...monk, pose: 'tool' }],
      ]) +
      camels(a, [
        [344, 224, 0.95, '#a8352b'],
        [376, 226, 0.95, '#e9dcc0'],
      ]) +
      grove(a, [
        [30, 218, 58, 'palm'],
        [44, 226, 40, 'palm'],
        [18, 232, 44, 'palm'],
      ]) +
      thicket(a, L, 70, 240, 6, '#8a9a5c');
    return { back, main: m, front, box: [58, 68, 374, 206], tear: [150, 68, 300, 190] };
  },
};

export const NORTH_AFRICA_ART: Readonly<Record<string, MonumentArt>> = {
  aghlabid_basins: aghlabidBasins,
  aghmat_hammam: aghmatHammam,
  bab_al_mrisa: babAlMrisa,
  karnak,
  mansourah,
  pharos,
  qarawiyyin,
  saint_macarius: saintMacarius,
};
