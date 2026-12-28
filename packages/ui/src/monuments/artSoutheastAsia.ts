/** Monument pictures (Phase 19, W11): southeast asia. */
import { elephant, ship } from '../illustrations/kit.ts';
import type { MonumentArt } from './card.ts';
import {
  B,
  L,
  R,
  T,
  arcade,
  archPath,
  block,
  clouds,
  columns,
  courses,
  darken,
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

type Profile = readonly (readonly [half: number, height: number])[];
const ROBE = { cloth: '#dc8a2c', trim: '#c9741f', head: 'hair' } as const;
const GOLD = '#e0ac3c';

/** A round body from a profile of half widths and heights, lit from the left, with its rings. */
function turned(
  a: Art,
  x: number,
  y: number,
  prof: Profile,
  col: string,
  o: { k?: number; rings?: boolean } = {},
): string {
  const k = o.k ?? 0.16;
  const id = a.p.id('tu');
  a.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${col}"/><stop offset="0.3" stop-color="${lighten(col, 0.34)}"/><stop offset="0.6" stop-color="${col}"/><stop offset="1" stop-color="${darken(col, 0.46)}"/></linearGradient>`,
  );
  const [r0, h0] = prof[0]!;
  const up = prof.slice(1).map(([r, h]) => `${f(x + r)} ${f(y - h)}`);
  const down = [...prof].reverse().map(([r, h]) => `${f(x - r)} ${f(y - h)}`);
  let out = `<path d="M${f(x - r0)} ${f(y - h0)}A${f(r0)} ${f(r0 * k)} 0 0 0 ${f(x + r0)} ${f(y - h0)}L${up.join('L')}L${down.join('L')}Z" fill="url(#${id})" stroke="#2a1a10" stroke-width="0.5" stroke-linejoin="round"/>`;
  if (o.rings !== false)
    out += a.p.line(
      prof
        .slice(1)
        .filter(([r]) => r > 1.6)
        .map(
          ([r, h]) => `M${f(x - r)} ${f(y - h)}A${f(r)} ${f(r * k)} 0 0 0 ${f(x + r)} ${f(y - h)}`,
        )
        .join(''),
      darken(col, 0.5),
      0.45,
      0.65,
    );
  return out;
}

/** Square storeys seen from the front, shaded to the right. */
function sided(a: Art, x: number, y: number, prof: Profile, col: string, shade = 0.3): string {
  const side = (s: number): Pt[] => prof.map(([r, h]) => [x + s * r, y - h]);
  const mid = prof.map(([r, h]): Pt => [x + r * 0.56, y - h]);
  return (
    poly(a, [...side(-1), ...side(1).reverse()], col, { line: 0.5 }) +
    `<path d="M${[...mid, ...side(1).reverse()].map(([u, v]) => `${f(u)} ${f(v)}`).join('L')}Z" fill="#24140c" opacity="${shade}"/>` +
    strokes(
      a,
      prof.slice(1).map(([r, h]) => [x - r, y - h, x + r, y - h] as const),
      darken(col, 0.5),
      0.4,
      0.6,
    )
  );
}

/** A flame-shaped pediment over a door or window. */
function flame(a: Art, x: number, y: number, w: number, h: number, col: string): string {
  const s = (u: number, v: number) => `${f(x + u * w)} ${f(y - v * h)}`;
  return a.p.shape(
    `M${s(-0.5, 0)}L${s(-0.56, 0.2)}L${s(-0.42, 0.24)}L${s(-0.4, 0.46)}L${s(-0.27, 0.45)}L${s(-0.2, 0.7)}L${s(-0.1, 0.68)}L${s(0, 1.1)}L${s(0.1, 0.68)}L${s(0.2, 0.7)}L${s(0.27, 0.45)}L${s(0.4, 0.46)}L${s(0.42, 0.24)}L${s(0.56, 0.2)}L${s(0.5, 0)}Z`,
    col,
    { line: 0.45 },
  );
}

/** Bagan: the white Ananda temple, its cross of halls, terraces and mitre tower, in morning mist. */
const ananda: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    const white = '#efe8da';
    const brick = '#b0684a';
    const small = (x: number, y: number, s: number, col: string): string =>
      sided(
        a,
        x,
        y,
        [
          [11 * s, 0],
          [11 * s, 5 * s],
          [9 * s, 5 * s],
          [9 * s, 9 * s],
        ],
        col,
      ) +
      turned(
        a,
        x,
        y - 9 * s,
        [
          [8 * s, 0],
          [7 * s, 5 * s],
          [5 * s, 9 * s],
          [2.4 * s, 12 * s],
          [1.4 * s, 18 * s],
          [0.3, 25 * s],
        ],
        col,
      );
    let back = sky(a, ['#6d9cc4', '#bcd3d6', '#f6dfb4', '#fbe9c8'], 168);
    back += sunDisc(a, 66, 118, 11, '#ffe2a0') + clouds(a, 44, 4, '#fff6e2', 0.7, 24);
    back += ridge(a, 164, '#a9b3b4', 14, 5) + ridge(a, 169, '#8fa287', 6, 8);
    back += small(44, 172, 0.9, '#b98a74') + small(352, 171, 1.1, '#b98a74');
    back += small(94, 172, 0.6, '#c09a86') + small(388, 172, 0.7, '#c09a86');
    back += mist(a, 168, 26, '#fdeccb', 0.75) + ground(a, 176, '#a89a55');
    back += thicket(a, L, 92, 184, 10, '#6b7f3e') + thicket(a, 334, R, 184, 10, '#6b7f3e');
    back += way(a, 210, 200, 16, 210, 50, '#d9bf90');
    // Windows in two rows, each under its flame.
    const wins = (x0: number, x1: number, n: number, y: number, h: number): string => {
      let o = '';
      for (let i = 0; i < n; i++) {
        const x = x0 + ((x1 - x0) * i) / (n - 1);
        o += flame(a, x, y - h * 0.8, 11, h * 0.7, '#fbf6ea');
        o += `<path d="${archPath(x, y, 5, h, 'point')}" fill="#4a3a36"/>`;
      }
      return o;
    };
    let m = shadow(a, 210, 197, 250, 40, 0.2);
    // The side porches, then the square body with its battlements.
    for (const s of [-1, 1]) {
      m += block(a, 210 + s * 104, 196, 46, 27, 0, darken(white, s > 0 ? 0.16 : 0.03));
      m += merlons(a, 210 + s * 104 - 23, 210 + s * 104 + 23, 169, 3.4, white, 'point');
      m += wins(210 + s * 104 - 12, 210 + s * 104 + 12, 2, 191, 13);
      m += small(210 + s * 122, 168, 0.42, white);
    }
    m += block(a, 210, 197, 172, 43, 0, white);
    m += courses(a, 124, 296, 197, 5, 1, white, 0.8) + courses(a, 124, 296, 174, 4, 1, white, 0.8);
    m += wins(136, 170, 3, 192, 15) + wins(250, 284, 3, 192, 15);
    m += wins(136, 170, 3, 170, 9) + wins(250, 284, 3, 170, 9);
    // Terraces with small corner spires.
    let y = 154;
    for (const [w, h] of [
      [172, 8],
      [142, 8],
      [112, 7],
      [90, 7],
      [70, 6],
      [54, 6],
    ] as const) {
      m += merlons(a, 210 - w / 2, 210 + w / 2, y, 3, white, 'point');
      const next = w * 0.82;
      for (const s of [-1, 1]) m += small(210 + s * (w / 2 - 6), y, 0.3 + w / 460, white);
      m += block(a, 210, y, next, h, 0, y > 150 ? white : '#f6f0e4');
      m += strokes(a, [[210 - next / 2, y - h + 2.4, 210 + next / 2, y - h + 2.4]], '#8f8374', 0.5);
      y -= h;
    }
    // The ribbed mitre and the slender stupa on it.
    const mitre: Profile = [
      [18, 0],
      [18, 6],
      [17.4, 12],
      [16.4, 18],
      [15, 24],
      [13, 30],
      [10.6, 35],
      [8, 38],
    ];
    m += sided(a, 210, y, mitre, white, 0.2);
    for (const t of [-0.5, -0.2, 0.2, 0.5])
      m += a.p.line(
        `M${mitre.map(([r, h]) => `${f(210 + t * r)} ${f(y - h)}`).join('L')}`,
        '#8f8374',
        0.6,
        0.8,
      );
    for (const s of [-1, 1]) m += small(210 + s * 25, y + 6, 0.5, white);
    m += flame(a, 210, y, 14, 18, '#fbf6ea');
    m += turned(
      a,
      210,
      y - 38,
      [
        [9, 0],
        [9, 2],
        [7, 4],
        [5, 8],
        [2.6, 10],
        [1.7, 17],
        [0.4, 27],
      ],
      '#f2e6c8',
    );
    m += a.p.line(`M210 ${f(y - 63)}v-6`, GOLD, 1.3);
    // The great porch towards the viewer.
    m += block(a, 210, 200, 54, 38, 0, '#f7f1e5');
    m += merlons(a, 183, 237, 162, 3.4, white, 'point');
    m += flame(a, 210, 176, 40, 30, '#fffaf0') + flame(a, 210, 178, 28, 20, '#e9ddc6');
    m +=
      `<path d="${archPath(210, 200, 15, 26, 'point')}" fill="#4a2c1c"/>` +
      glow(a, 210, 190, 13, '#ffc766', 0.85);
    for (const s of [-1, 1]) {
      m += `<path d="${archPath(210 + s * 19, 197, 6, 15, 'point')}" fill="#4a3a36"/>`;
      m += flame(a, 210 + s * 19, 185, 12, 9, '#fbf6ea') + small(210 + s * 24, 163, 0.42, white);
    }
    m += steps(a, 210, 205, 30, 5, 3, '#ddd0b6', 0.86);
    const front =
      small(36, 214, 1.25, brick) +
      thicket(a, L, 74, 222, 12, '#5f7a3a') +
      grove(a, [
        [70, 214, 62, 'palm'],
        [84, 210, 46, 'palm'],
        [366, 214, 70, 'palm'],
        [388, 218, 52, 'palm'],
      ]) +
      thicket(a, 350, R, 224, 12, '#5f7a3a') +
      folk(a, [
        [196, 218, 20, 0, { ...ROBE, pose: 'bow' }],
        [206, 219, 20, 1, ROBE],
        [250, 226, 24, 2, { pose: 'offer', flip: true }],
        [264, 229, 25, 3, { pose: 'carry', flip: true }],
        [150, 226, 24, 4, { pose: 'offer' }],
        [136, 220, 21, 0, { pose: 'carry' }],
      ]);
    return { back, main: m, front, box: [83, 38, 337, 201], tear: [128, 38, 262, 190] };
  },
};

/** Borobudur: the stepped stone mountain above the mist at dawn, two volcanoes beyond. */
const borobudur: MonumentArt = {
  setting: 'malay',
  draw: (a) => {
    const st = '#8f8a80';
    let back = sky(a, ['#4d5f90', '#c98f96', '#f6bd84', '#fde3ac'], 178);
    back += sunDisc(a, 352, 142, 13, '#ffdc92') + clouds(a, 52, 4, '#f3bfa4', 0.6, 26);
    back += peaks(a, 176, '#7d7f98', [
      [92, 92, 92],
      [22, 58, 60],
    ]);
    back += `<path d="M92 84q-8 -8 0 -16q9 -7 1 -18q-6 -9 4 -17" fill="none" stroke="#f6e3d2" stroke-width="4" stroke-linecap="round" opacity="0.5"/>`;
    back += ridge(a, 172, '#7b8a80', 10, 7) + mist(a, 166, 30, '#ffe6c2', 0.85);
    back += thicket(a, L, R, 184, 16, '#4c6b45') + mist(a, 184, 22, '#ffe9c8', 0.8);
    back += ground(a, 192, '#6f8f45');
    const bell = (x: number, y: number, s: number, open = true): string => {
      let o = turned(
        a,
        x,
        y,
        [
          [5 * s, 0],
          [5.6 * s, 1.2 * s],
          [4.8 * s, 2 * s],
          [4.6 * s, 5 * s],
          [3.2 * s, 7.6 * s],
          [1.6 * s, 8.4 * s],
          [1 * s, 10.5 * s],
          [0.3, 13 * s],
        ],
        lighten(st, 0.12),
        { rings: false },
      );
      if (open)
        o += a.p
          .line(
            `M${f(x - 3 * s)} ${f(y - 3 * s)}h${f(6 * s)}M${f(x - 2.6 * s)} ${f(y - 5 * s)}h${f(5.2 * s)}`,
            '#3a332e',
            0.9 * s,
            0.8,
          )
          .replace('fill="none"', `fill="none" stroke-dasharray="${f(0.9 * s)} ${f(1.3 * s)}"`);
      return o;
    };
    // Square galleries with bays that step forward to the middle, niches and small stupas.
    let m = shadow(a, 210, 203, 316, 26, 0.24) + block(a, 210, 203, 330, 9, 0, darken(st, 0.1));
    let y = 194;
    const terrace = (w: number, h: number): void => {
      for (const [k, dy, c] of [
        [1, 0, darken(st, 0.14)],
        [0.8, 1.2, darken(st, 0.04)],
        [0.56, 2.4, lighten(st, 0.06)],
      ] as const) {
        m += block(a, 210, y + dy, w * k, h, 0, c);
        m += arcade(a, 210, y + dy - 2.4, w * k - 4, h * 0.52, Math.round((w * k) / 11), {
          fill: '#3d352f',
          gap: 0.55,
          rim: lighten(st, 0.3),
        });
        m += strokes(
          a,
          [[210 - (w * k) / 2, y + dy - h + 2, 210 + (w * k) / 2, y + dy - h + 2]],
          '#4a423a',
          0.6,
        );
      }
      const n = Math.round(w / 12);
      let tops = '';
      for (let i = 0; i <= n; i++) {
        const x = 210 - w / 2 + 2 + ((w - 4) * i) / n;
        const yy =
          y - h + (Math.abs(x - 210) < w * 0.28 ? 2.4 : Math.abs(x - 210) < w * 0.4 ? 1.2 : 0);
        tops += `M${f(x - 1.8)} ${f(yy)}q-0.4 -3 1.8 -4.6q2.2 1.6 1.8 4.6z`;
      }
      m += a.p.shape(tops, lighten(st, 0.16), { line: 0.35 });
      y -= h;
    };
    for (const w of [300, 268, 236, 204, 174]) terrace(w, 12.4);
    m += `<path d="M270 131L297 131L366 203H300Z" fill="#241a1c" opacity="0.2"/>`;
    // Three round terraces of openwork stupas and the great one in their middle.
    let stupas = '';
    for (const [r, n, s] of [
      [70, 13, 0.94],
      [52, 10, 0.9],
      [34, 7, 0.86],
    ] as const) {
      m += turned(
        a,
        210,
        y + 1,
        [
          [r + 7, 0],
          [r + 7, 6],
        ],
        st,
        { k: 0.05 },
      );
      y -= 6;
      let row = '';
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n) * 2 - 1;
        row += bell(210 + Math.sin(t * 1.5) * r, y + 3.4 * Math.cos(t * 1.5) + 1, s);
      }
      stupas = row + stupas;
    }
    m += turned(
      a,
      210,
      y,
      [
        [17, 0],
        [17, 3],
        [15, 5],
        [16, 8],
        [14.4, 17],
        [10, 24],
        [5, 27],
        [5, 31],
        [2.6, 33],
        [1.2, 45],
      ],
      lighten(st, 0.14),
    );
    m += stupas;
    // The stair through every gallery, under its gates.
    m += steps(a, 210, 206, 22, 75, 26, '#a49d90', 0.42);
    for (let i = 0; i < 5; i++) {
      const [gy, s] = [193 - i * 12.4, 1 - i * 0.1];
      m += a.p.shape(
        `M${f(210 - 9 * s)} ${f(gy)}v${f(-13 * s)}q${f(2 * s)} ${f(-4 * s)} ${f(9 * s)} ${f(-7 * s)}q${f(7 * s)} ${f(3 * s)} ${f(9 * s)} ${f(7 * s)}v${f(13 * s)}h${f(-5 * s)}v${f(-11 * s)}h${f(-8 * s)}v${f(11 * s)}z`,
        lighten(st, 0.2),
        { line: 0.45 },
      );
    }
    for (const s of [-1, 1])
      m += a.p.shape(
        `M${f(210 + s * 13)} 205v-7q${f(s * 1)} -4 ${f(s * 5)} -3q${f(s * 3)} 2 ${f(s * 1)} 5v5z`,
        lighten(st, 0.2),
      );
    const front =
      thicket(a, L, 96, 226, 15, '#3f6338') +
      thicket(a, 322, R, 226, 15, '#3f6338') +
      grove(a, [
        [32, 226, 74, 'palm'],
        [54, 230, 54, 'palm'],
        [388, 228, 78, 'palm'],
        [368, 230, 50, 'palm'],
      ]) +
      folk(a, [
        [180, 222, 20, 0, { ...ROBE, pose: 'staff' }],
        [192, 224, 20, 1, ROBE],
        [203, 226, 20, 2, { ...ROBE, pose: 'bow' }],
        [236, 228, 23, 3, { pose: 'offer', flip: true }],
        [250, 230, 23, 0, { pose: 'carry', flip: true }],
      ]) +
      mist(a, 214, 14, '#ffeccd', 0.35);
    return { back, main: m, front, ramp: true, box: [46, 78, 374, 204], tear: [118, 78, 272, 198] };
  },
};

/** A wiharn of the northern Thai towns: layered roofs sweeping low, a gilded gable. */
function wiharn(a: Art, x: number, y: number, s: number): string {
  let o = block(a, x, y, 46 * s, 13 * s, 0, '#f0e6d0');
  o += columns(a, x - 20 * s, x + 20 * s, y, 12 * s, 6, 2 * s, '#8e2f24', false);
  o += `<path d="${archPath(x, y, 8 * s, 11 * s, 'flat')}" fill="#4a2416"/>`;
  for (const [w, h, dy, c] of [
    [66, 16, 11, '#8e4a30'],
    [50, 22, 17, '#a05636'],
    [34, 24, 27, '#b0613c'],
  ] as const) {
    const [hw, yy] = [(w * s) / 2, y - dy * s];
    o += a.p.shape(
      `M${f(x - hw)} ${f(yy)}Q${f(x - hw * 0.42)} ${f(yy - h * s * 0.34)} ${f(x)} ${f(yy - h * s)}Q${f(x + hw * 0.42)} ${f(yy - h * s * 0.34)} ${f(x + hw)} ${f(yy)}Q${f(x + hw * 0.4)} ${f(yy - 2 * s)} ${f(x)} ${f(yy - 2 * s)}Q${f(x - hw * 0.4)} ${f(yy - 2 * s)} ${f(x - hw)} ${f(yy)}Z`,
      c,
    );
    o += a.p.line(
      `M${f(x - hw)} ${f(yy)}Q${f(x - hw * 0.42)} ${f(yy - h * s * 0.34)} ${f(x)} ${f(yy - h * s)}Q${f(x + hw * 0.42)} ${f(yy - h * s * 0.34)} ${f(x + hw)} ${f(yy)}`,
      GOLD,
      1.1 * s,
    );
  }
  o += a.p.shape(
    `M${f(x - 10 * s)} ${f(y - 30 * s)}Q${f(x - 3 * s)} ${f(y - 35 * s)} ${f(x)} ${f(y - 45 * s)}Q${f(x + 3 * s)} ${f(y - 35 * s)} ${f(x + 10 * s)} ${f(y - 30 * s)}Z`,
    '#d9a441',
    { line: 0.4 },
  );
  return (
    o +
    a.p.line(
      `M${f(x)} ${f(y - 51 * s)}q${f(-2 * s)} ${f(-4 * s)} ${f(1 * s)} ${f(-7 * s)}`,
      GOLD,
      1.1,
    )
  );
}

/** Phrae: the gilded chedi of Cho Hae on its hill, being wrapped in its long cloth after rain. */
const choHae: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    let back = sky(a, ['#5f8fb0', '#a8c8cc', '#e6ecd6'], 168);
    for (const [i, c] of ['#d9786a', '#e6b860', '#c9d680', '#7fb4c4', '#8f8fc0'].entries())
      back += `<path d="M${40 + i * 3.4} 190A${196 - i * 3.4} ${166 - i * 3.4} 0 0 1 ${432 - i * 3.4} 190" fill="none" stroke="${c}" stroke-width="3.4" opacity="0.3"/>`;
    back += clouds(a, 38, 5, '#f7f8f4', 0.8, 30);
    back += ridge(a, 154, '#8fb0b0', 34, 4) + mist(a, 140, 26, '#f4f8f0', 0.6);
    back += ridge(a, 164, '#6f9a72', 22, 5) + mist(a, 158, 18, '#f4f8f0', 0.5);
    back += thicket(a, L, R, 184, 20, '#4a7a40');
    // The hill it stands on.
    back += a.p.shape(
      `M${L} 214Q60 200 110 183Q160 172 210 172Q262 172 312 183Q362 200 ${R} 214V${B}H${L}Z`,
      '#7fae52',
      { line: false },
    );
    back += thicket(a, L, 60, 220, 16, '#3f7038') + thicket(a, 362, R, 220, 16, '#3f7038');
    const white = '#f1e8d2';
    let m = shadow(a, 210, 186, 130, 46, 0.18);
    m += block(a, 210, 186, 132, 7, 0, white) + block(a, 210, 179, 118, 4, 0, '#d8c9a8');
    // Little pavilions at the corners of the railed court.
    for (const s of [-1, 1]) {
      const x = 210 + s * 57;
      m += columns(a, x - 5, x + 5, 176, 9, 2, 1.8, '#c98a34', false);
      for (let i = 0; i < 3; i++)
        m += a.p.shape(
          `M${x - 9 + i * 2.6} ${168 - i * 4.4}L${x} ${159 - i * 5}L${x + 9 - i * 2.6} ${168 - i * 4.4}Z`,
          GOLD,
          { line: 0.4 },
        );
      m += a.p.line(`M${x} 151v-8`, GOLD, 0.9);
    }
    // The chedi: redented square plinths, eight-sided tiers, the bell and its ringed spire.
    m += sided(
      a,
      210,
      175,
      [
        [46, 0],
        [46, 5],
        [42, 7],
        [42, 13],
        [45, 15],
        [38, 16],
        [38, 21],
        [35, 23],
        [35, 29],
        [38, 31],
        [31, 32],
        [31, 36],
        [29, 38],
        [29, 43],
        [31, 45],
      ],
      GOLD,
      0.26,
    );
    for (const s of [-1, 1])
      m += strokes(
        a,
        [
          [210 + s * 30, 175, 210 + s * 28, 146],
          [210 + s * 20, 175, 210 + s * 18, 131],
        ],
        '#8a5f1c',
        0.6,
        0.8,
      );
    m += turned(
      a,
      210,
      131,
      [
        [27, 0],
        [27, 4],
        [24, 5],
        [24, 9],
        [25, 11],
        [21.5, 12],
        [21.5, 16],
        [22.5, 18],
        [19.5, 19],
        [18.6, 28],
        [16, 36],
        [11, 41],
        [8, 42.4],
        [8, 47],
        [6.6, 48],
        [5.4, 55],
        [4.2, 63],
        [2.6, 73],
        [1.2, 84],
        [0.4, 92],
      ],
      GOLD,
      { k: 0.14 },
    );
    m +=
      a.p.shape('M204.4 43h11.2l-3 -3.4h-5.2z', '#f4cf6a', { line: 0.4 }) +
      a.p.line('M210 40v-9', '#f4cf6a', 1.1);
    m += `<path d="M203 128Q200 104 204 92Q206 74 208.6 56" fill="none" stroke="#fff6cf" stroke-width="2.6" opacity="0.6" stroke-linecap="round"/>`;
    // The cloth, wound about the tiers and carried up the steps by the people.
    const cloth = '#e8742c';
    m +=
      a.p.line('M183.4 121Q210 129 236.6 121', darken(cloth, 0.3), 7) +
      a.p.line('M183.4 121Q210 129 236.6 121', cloth, 6);
    m += a.p.line('M185.6 113Q210 120 234.4 113', '#f0c04a', 4.4);
    m += steps(a, 210, 187, 24, 12, 5, white, 0.8);
    const path: Pt[] = [
      [234, 124],
      [250, 171],
      [262, 187],
      [282, 191],
      [300, 197],
      [320, 201],
      [340, 208],
    ];
    let drape = '';
    for (let i = 0; i + 1 < path.length; i++) {
      const [[x0, y0], [x1, y1]] = [path[i]!, path[i + 1]!];
      const sag = i ? 4 : 10;
      drape += `${i ? '' : `M${x0} ${y0}`}Q${f((x0 + x1) / 2)} ${f((y0 + y1) / 2 + sag)} ${x1} ${y1}`;
    }
    const life =
      a.p.line(drape, darken(cloth, 0.35), 5) +
      a.p.line(drape, cloth, 3.8) +
      a.p.line(drape, '#f3b05a', 0.9);
    const front =
      wiharn(a, 82, 206, 1.12) +
      way(a, 210, 187, 11, 210, 34, '#d8c49a') +
      naga(a, 184, 226, 1) +
      naga(a, 236, 226, -1) +
      folk(a, [
        [250, 194, 19, 0, { pose: 'raise', flip: true }],
        [268, 208, 20, 1, { pose: 'raise', flip: true }],
        [288, 213, 21, 2, { pose: 'raise', flip: true }],
        [307, 218, 21, 3, { pose: 'raise', flip: true }],
        [328, 224, 22, 4, { pose: 'raise', flip: true }],
        [206, 212, 20, 5, { ...ROBE, pose: 'offer' }],
        [150, 218, 21, 1, { pose: 'offer' }],
        [138, 222, 22, 3, { pose: 'carry' }],
      ]) +
      grove(a, [
        [366, 206, 44, 'round'],
        [390, 212, 54, 'round'],
        [28, 214, 46, 'round'],
      ]);
    return { back, main: m, front, life, box: [142, 32, 278, 187], tear: [138, 32, 252, 180] };
  },
};

/** A scaled serpent as a stair rail. */
function naga(a: Art, x: number, y: number, dir: 1 | -1): string {
  const d = dir;
  return (
    a.p.line(`M${x + d * 14} ${y - 34}Q${x + d * 9} ${y - 14} ${x + d * 2} ${y}`, '#4a3a18', 5.4) +
    a.p.line(`M${x + d * 14} ${y - 34}Q${x + d * 9} ${y - 14} ${x + d * 2} ${y}`, '#4f8a5c', 4.2) +
    a.p.shape(
      `M${x + d * 5} ${y + 1}q${-d * 7} 2 ${-d * 10} -5q${-d * 1} -6 ${d * 3} -9l${d * 2} -5l${d * 2} 5q${d * 5} 4 ${d * 6} 9z`,
      '#5f9a68',
    ) +
    `<circle cx="${f(x - d * 1)}" cy="${f(y - 7)}" r="1" fill="#f4e6b0"/>` +
    a.p.line(`M${x - d * 4} ${y - 4}l${d * 4} 1`, '#a8352b', 1)
  );
}

/** Gunung Kawi: royal shrines cut in the rock of a green ravine above the Pakerisan river. */
const gunungKawi: MonumentArt = {
  setting: 'malay',
  draw: (a) => {
    const rock = '#8a8468';
    let back = sky(a, ['#bcd8c6', '#e8edcf', '#f3f0d4'], 80);
    back += thicket(a, L, R, 40, 30, '#7fa06a') + thicket(a, L, R, 60, 24, '#5d8a4c');
    // Rice terraces above the cliff on the left, the cliff itself, moss and hanging leaves.
    for (let i = 0; i < 5; i++)
      back += a.p.shape(
        `M${L} ${34 + i * 8}Q60 ${30 + i * 8} ${120 - i * 6} ${36 + i * 7}V${70 + i * 4}H${L}Z`,
        i % 2 ? '#8fb84e' : '#a9c85c',
        { line: 0.4 },
      );
    back += a.p.shape(
      `M${L} 74Q40 62 78 60Q140 46 214 48Q290 44 338 54Q380 58 ${R} 66V214H${L}Z`,
      rock,
      { line: 0.6 },
    );
    let marks = '';
    for (let i = 0; i < 60; i++) {
      const [x, y] = [rnd(a, L, R - 12), rnd(a, 70, 196)];
      marks += `M${f(x)} ${f(y)}q${f(rnd(a, 2, 5))} ${f(rnd(a, 2, 7))} ${f(rnd(a, -1, 4))} ${f(rnd(a, 8, 15))}`;
    }
    back += a.p.line(marks, darken(rock, 0.4), 0.7, 0.5);
    for (let i = 0; i < 26; i++)
      back += `<ellipse cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, 66, 190))}" rx="${f(rnd(a, 5, 16))}" ry="${f(rnd(a, 2, 6))}" fill="#6f9448" opacity="0.4"/>`;
    let vines = '';
    for (let i = 0; i < 46; i++) {
      const x = rnd(a, L, 376);
      vines += `M${f(x)} ${f(52 + Math.abs(x - 214) * 0.06)}q${f(rnd(a, -4, 4))} 9 ${f(rnd(a, -3, 3))} ${f(rnd(a, 8, 26))}`;
    }
    back += a.p.line(vines, '#4f7f38', 1.6, 0.85) + a.p.line(vines, '#86b04c', 0.7, 0.8);
    // One shrine: a tall niche, and in it the front of a temple in the rock.
    const shrine = (x: number, y: number, s: number): string => {
      const c = '#a8a48c';
      let o =
        a.p.shape(
          `M${f(x - 25 * s)} ${f(y)}V${f(y - 92 * s)}Q${f(x - 24 * s)} ${f(y - 112 * s)} ${f(x)} ${f(y - 114 * s)}Q${f(x + 24 * s)} ${f(y - 112 * s)} ${f(x + 25 * s)} ${f(y - 92 * s)}V${f(y)}Z`,
          '#3d3d32',
          { line: 0.7 },
        ) +
        a.p.shape(
          `M${f(x - 25 * s)} ${f(y)}V${f(y - 92 * s)}Q${f(x - 24 * s)} ${f(y - 112 * s)} ${f(x)} ${f(y - 114 * s)}Q${f(x - 18 * s)} ${f(y - 106 * s)} ${f(x - 19 * s)} ${f(y - 90 * s)}V${f(y)}Z`,
          '#5f5e4e',
          { line: 0.4 },
        );
      o += sided(
        a,
        x,
        y,
        [
          [19 * s, 0],
          [19 * s, 6 * s],
          [17 * s, 8 * s],
          [17 * s, 13 * s],
          [19 * s, 15 * s],
          [14 * s, 17 * s],
          [14 * s, 47 * s],
          [16 * s, 49 * s],
          [18 * s, 52 * s],
          [18 * s, 55 * s],
          [13 * s, 56 * s],
          [13 * s, 63 * s],
          [15 * s, 66 * s],
          [10 * s, 67 * s],
          [10 * s, 73 * s],
          [12 * s, 76 * s],
          [7 * s, 77 * s],
          [7 * s, 82 * s],
          [8.4 * s, 85 * s],
          [4 * s, 86 * s],
        ],
        c,
        0.22,
      );
      let ears = '';
      for (const [r, h] of [
        [16, 55],
        [13, 66],
        [10, 76],
        [6.4, 85],
      ] as const)
        for (const k of [-1, 0, 1])
          ears += `M${f(x + k * r * s - 2.4 * s)} ${f(y - h * s)}q${f(-0.4 * s)} ${f(-4 * s)} ${f(2.4 * s)} ${f(-7 * s)}q${f(2.8 * s)} ${f(3 * s)} ${f(2.4 * s)} ${f(7 * s)}z`;
      o += a.p.shape(ears, lighten(c, 0.14), { line: 0.35 });
      o += a.p.line(archPath(x, y - 17 * s, 13 * s, 26 * s, 'flat'), darken(c, 0.35), 1.2);
      return o + `<path d="${archPath(x, y - 17 * s, 9 * s, 23 * s, 'flat')}" fill="#2c2a22"/>`;
    };
    let m = '';
    for (const [x, y, s] of [
      [102, 190, 1],
      [160, 188, 1.04],
      [218, 187, 1.08],
      [276, 188, 1.04],
      [334, 190, 1],
    ] as const)
      m += shrine(x, y, s);
    m += block(a, 218, 196, 296, 8, 0, '#8d8a74') + courses(a, 70, 366, 196, 8, 1, '#8d8a74');
    // Waterfall, river, stones, ferns; light falling into the ravine.
    let front = `<path d="M388 60Q382 120 386 200L404 200Q404 120 402 58Z" fill="#dcebe6" opacity="0.9"/>`;
    front += strokes(
      a,
      [
        [391, 64, 389, 198],
        [396, 62, 395, 198],
        [400, 62, 401, 198],
      ],
      '#8fb4b4',
      0.8,
      0.8,
    );
    front += waters(a, 200, 226, '#5f8f7c', 394) + mist(a, 199, 12, '#f0f8ec', 0.6);
    front += `<path d="M${L} 218Q140 212 ${R} 222V${B}H${L}Z" fill="#7fa24c"/>`;
    for (const [x, y, s] of [
      [70, 210, 8],
      [128, 206, 6],
      [262, 210, 7],
      [352, 208, 9],
      [312, 214, 6],
    ] as const)
      front += a.p.shape(
        `M${x - s} ${y + 3}q${-s * 0.2} ${-s} ${s} ${-s}q${s * 1.2} 0 ${s} ${s}z`,
        '#8b897c',
      );
    let ferns = '';
    for (const [x, n] of [
      [26, 9],
      [52, 7],
      [352, 7],
      [382, 9],
    ] as const)
      for (let i = 0; i < n; i++) {
        const t = (i / (n - 1)) * 2 - 1;
        ferns += `M${x} 238q${f(t * 12)} ${f(-22 + Math.abs(t) * 8)} ${f(t * 26)} ${f(-16 + Math.abs(t) * 14)}`;
      }
    front += a.p.line(ferns, '#2f5a2c', 3.2) + a.p.line(ferns, '#6fa042', 1.8);
    for (const [x, w] of [
      [90, 16],
      [150, 12],
      [230, 18],
      [300, 12],
    ] as const)
      front += `<path d="M${x} ${T}L${x + w} ${T}L${x + w * 3 + 60} 216L${x + 44} 216Z" fill="#fffbd6" opacity="0.13"/>`;
    // Offerings under a ceremonial parasol.
    front +=
      a.p.line('M206 230v-36', '#5a3e22', 1.2) +
      a.p.shape('M193 198Q206 184 219 198Q206 201 193 198Z', '#f0c04a') +
      a.p.line('M194 199l0 4m4 -3.4l0 4m8 -3.6l0 4m8 -4l0 4m4 -4.6l0 4', '#f7efd8', 0.9);
    front += folk(a, [
      [198, 231, 23, 0, { pose: 'offer', flip: true }],
      [216, 232, 23, 3, { cloth: '#f0ead8', trim: '#e0b040', pose: 'raise' }],
      [172, 230, 22, 1, { pose: 'carry' }],
      [156, 228, 21, 4, { pose: 'carry' }],
      [244, 230, 22, 2, { pose: 'offer', flip: true }],
    ]);
    front += grove(a, [
      [36, 224, 96, 'palm'],
      [372, 226, 74, 'palm'],
    ]);
    return { back, main: m, front, box: [70, 64, 366, 196], tear: [190, 66, 360, 190] };
  },
};

/** Muaro Jambi: brick sanctuaries beside the Batang Hari, a trading ship passing in the rain. */
const muaroJambi: MonumentArt = {
  setting: 'malay',
  draw: (a) => {
    const brick = '#b45a3c';
    let back = sky(a, ['#5f7884', '#93a9a6', '#d9dcc0', '#f2e6bc'], 150);
    back += clouds(a, 34, 6, '#4f6672', 0.5, 24) + clouds(a, 62, 5, '#e6e6d2', 0.5, 30);
    back += ridge(a, 146, '#8ba39a', 8, 6);
    back += thicket(a, L, R, 152, 30, '#4a7050') + mist(a, 136, 26, '#e6ead6', 0.6);
    back += thicket(a, L, R, 168, 24, '#3a6440') + ground(a, 168, '#6f9a4a');
    // A sanctuary: stepped brick terraces, a cell, and tiers of dark palm-fibre roofs.
    const temple = (x: number, y: number, s: number, tiers: number): string => {
      let o = '';
      let yy = y;
      for (const [w, h] of [
        [108, 6],
        [100, 13],
        [78, 12],
        [58, 10],
      ] as const) {
        o += block(a, x, yy, w * s, h * s, 0, brick);
        o += courses(a, x - (w * s) / 2, x + (w * s) / 2, yy, h * s, 3, brick, 0.5);
        o += `<rect x="${f(x - (w * s) / 2 - 1.5)}" y="${f(yy - h * s - 1)}" width="${f(w * s + 3)}" height="${f(2.4 * s)}" fill="${lighten(brick, 0.2)}" stroke="#2a1a10" stroke-width="0.4"/>`;
        yy -= h * s;
      }
      o += block(a, x, yy, 34 * s, 19 * s, 0, lighten(brick, 0.06));
      o +=
        `<path d="${archPath(x, yy, 10 * s, 15 * s)}" fill="#32140c"/>` +
        glow(a, x, yy - 6 * s, 8 * s, '#ffc266', 0.7);
      o += steps(a, x, y + 2, 20 * s, 41 * s, 13, lighten(brick, 0.22), 0.7);
      yy -= 18 * s;
      for (let i = 0; i < tiers; i++) {
        const w = (66 - i * 17) * s;
        const h = (15 - i * 1.4) * s;
        if (i) o += block(a, x, yy + 1, w * 0.5, 6 * s, 0, '#8a5a34');
        if (i) yy -= 4 * s;
        o += a.p.shape(
          `M${f(x - w / 2)} ${f(yy)}Q${f(x - w * 0.22)} ${f(yy - h * 0.5)} ${f(x - w * 0.15)} ${f(yy - h)}H${f(x + w * 0.15)}Q${f(x + w * 0.22)} ${f(yy - h * 0.5)} ${f(x + w / 2)} ${f(yy)}Q${f(x)} ${f(yy + 3 * s)} ${f(x - w / 2)} ${f(yy)}Z`,
          '#5a4634',
        );
        o += strokes(
          a,
          Array.from({ length: 9 }, (_, j) => {
            const t = (j - 4) / 4.4;
            return [x + t * w * 0.14, yy - h, x + t * w * 0.48, yy] as const;
          }),
          '#2f2418',
          0.5,
          0.6,
        );
        yy -= h;
      }
      return (
        o +
        a.p.shape(
          `M${f(x - 5 * s)} ${f(yy + 1)}L${f(x)} ${f(yy - 9 * s)}L${f(x + 5 * s)} ${f(yy + 1)}Z`,
          GOLD,
          { line: 0.4 },
        )
      );
    };
    back += mist(a, 172, 20, '#e6ead6', 0.4);
    let m = temple(98, 176, 0.62, 2) + temple(322, 176, 0.62, 2);
    m += shadow(a, 210, 187, 110, 30, 0.2) + temple(210, 187, 1.12, 3);
    // The brick wall of the precinct with its gate.
    for (const s of [-1, 1]) {
      m += block(a, 210 + s * 88, 194, 128, 9, 0, darken(brick, 0.1));
      m += courses(a, 210 + s * 88 - 64, 210 + s * 88 + 64, 194, 9, 2, brick, 0.5);
      m += sided(
        a,
        210 + s * 21,
        195,
        [
          [6, 0],
          [6, 14],
          [7.4, 16],
          [5, 18],
          [5, 22],
          [2, 27],
        ],
        brick,
      );
    }
    let front =
      waters(a, 200, B, '#6f8a78') +
      thicket(a, L, 96, 202, 7, '#5a8a42') +
      thicket(a, 316, R, 202, 7, '#5a8a42');
    front += poly(
      a,
      [
        [194, 199],
        [226, 199],
        [232, 210],
        [188, 210],
      ],
      '#9a7248',
    );
    front += columns(a, 190, 230, 215, 8, 5, 1.8, '#5a3e22', false);
    front +=
      ship(a.c, 'jong', 330, 232, 82, { flip: true, crew: 4 }) +
      ship(a.c, 'indian', 74, 226, 44, { crew: 2 });
    front += folk(a, [
      [202, 208, 19, 0, { ...ROBE, pose: 'book' }],
      [214, 209, 19, 1, { ...ROBE, pose: 'bow', flip: true }],
      [226, 208, 19, 2, { pose: 'carry' }],
    ]);
    front += grove(a, [
      [24, 206, 84, 'palm'],
      [44, 204, 60, 'palm'],
      [396, 204, 80, 'palm'],
      [378, 204, 56, 'palm'],
    ]);
    let rain = '';
    for (let i = 0; i < 130; i++) {
      const [x, y, l] = [rnd(a, L, R), rnd(a, T, B - 10), rnd(a, 6, 13)];
      rain += `M${f(x)} ${f(y)}l${f(-l * 0.24)} ${f(l)}`;
    }
    front += a.p.line(rain, '#eef4f0', 0.5, 0.42);
    return { back, main: m, front, box: [64, 52, 356, 194], tear: [118, 52, 264, 186] };
  },
};

/** My Son: red brick towers of the Cham kings in their ring of mountains, evening sun after storm. */
const mySon: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    const brick = '#c0603a';
    let back = sky(a, ['#4a4f72', '#7f7488', '#d9a07c', '#f4cf94'], 160);
    back += clouds(a, 36, 5, '#3f4364', 0.55, 26) + clouds(a, 70, 4, '#f0b488', 0.5, 22);
    // The bent tooth of the holy mountain among its fellows.
    back += peaks(a, 172, '#5d7272', [
      [40, 74, 86],
      [380, 82, 90],
      [292, 60, 80],
    ]);
    back += a.p.shape(
      'M78 172Q112 120 128 84Q138 58 158 46Q154 62 166 78Q188 116 236 172Z',
      '#4e6a66',
      { line: false },
    );
    back += a.p.shape('M158 46Q154 62 166 78Q188 116 236 172H180Q168 110 158 46Z', '#3c5552', {
      line: false,
    });
    back += ridge(a, 160, '#4c7350', 20, 6) + mist(a, 150, 22, '#f8d8a8', 0.5);
    back += thicket(a, L, R, 180, 22, '#3f6b3c') + ground(a, 180, '#7d9a48');
    // A tower: walls with pilasters, a deep porch, three storeys each a smaller copy.
    const kalan = (x: number, y: number, s: number, porch = true): string => {
      let o = sided(
        a,
        x,
        y,
        [
          [26 * s, 0],
          [26 * s, 7 * s],
          [23 * s, 9 * s],
          [21 * s, 11 * s],
          [21 * s, 49 * s],
          [23 * s, 51 * s],
          [25.5 * s, 55 * s],
          [25.5 * s, 58 * s],
        ],
        brick,
        0.32,
      );
      for (const k of [-19, -13.4, 13.4, 19])
        o += block(a, x + k * s, y - 11 * s, 3 * s, 38 * s, 0, lighten(brick, k < 0 ? 0.16 : 0));
      let yy = y - 58 * s;
      for (const [w, h] of [
        [19, 18],
        [14, 15],
        [9.4, 12],
      ] as const) {
        for (const q of [-1, 1])
          o += sided(
            a,
            x + q * (w + 4) * s,
            yy + 1,
            [
              [2.6 * s, 0],
              [2.6 * s, 5 * s],
              [3.4 * s, 6 * s],
              [1.6 * s, 9 * s],
              [0.3, 13 * s],
            ],
            lighten(brick, 0.1),
            0.2,
          );
        o += sided(
          a,
          x,
          yy,
          [
            [w * s, 0],
            [w * s, (h - 5) * s],
            [(w + 1.6) * s, (h - 3.4) * s],
            [(w + 2.8) * s, h * s],
          ],
          brick,
          0.32,
        );
        o += flame(a, x, yy - 1 * s, w * 0.9 * s, h * 0.8 * s, lighten(brick, 0.2));
        o += `<path d="${archPath(x, yy - 1 * s, w * 0.3 * s, h * 0.46 * s, 'point')}" fill="#3a160c"/>`;
        yy -= h * s;
      }
      o += sided(
        a,
        x,
        yy,
        [
          [7.4 * s, 0],
          [8 * s, 3 * s],
          [6.4 * s, 9 * s],
          [3 * s, 14 * s],
          [0.4, 21 * s],
        ],
        '#d8c4a4',
        0.24,
      );
      if (porch) {
        o += block(a, x, y, 23 * s, 34 * s, 0, lighten(brick, 0.12));
        o +=
          flame(a, x, y - 32 * s, 25 * s, 24 * s, '#d9a688') +
          flame(a, x, y - 33 * s, 16 * s, 15 * s, '#b5674a');
        o +=
          block(a, x - 6.4 * s, y, 3 * s, 31 * s, 0, '#d8c4a4') +
          block(a, x + 6.4 * s, y, 3 * s, 31 * s, 0, '#d8c4a4');
        o += `<path d="${archPath(x, y, 9.4 * s, 29 * s, 'flat')}" fill="#32130b"/>`;
        o += steps(a, x, y + 5 * s, 24 * s, 6 * s, 3, '#b98a6c', 0.8);
      }
      return o;
    };
    // The long hall with its boat-shaped roof.
    const hall = (x: number, y: number, s: number): string =>
      block(a, x, y, 60 * s, 26 * s, 0, darken(brick, 0.06)) +
      arcade(a, x, y - 5 * s, 52 * s, 13 * s, 5, { kind: 'point', fill: '#3a160c', gap: 0.6 }) +
      a.p.shape(
        `M${f(x - 35 * s)} ${f(y - 25 * s)}Q${f(x - 32 * s)} ${f(y - 42 * s)} ${f(x - 30 * s)} ${f(y - 46 * s)}Q${f(x)} ${f(y - 38 * s)} ${f(x + 30 * s)} ${f(y - 46 * s)}Q${f(x + 32 * s)} ${f(y - 42 * s)} ${f(x + 35 * s)} ${f(y - 25 * s)}Z`,
        '#a5553a',
      ) +
      courses(a, x - 32 * s, x + 32 * s, y - 25 * s, 15 * s, 3, brick, 0.6);
    let m =
      kalan(128, 184, 0.66) + kalan(300, 184, 0.72) + hall(82, 194, 0.94) + hall(346, 196, 0.86);
    m += kalan(166, 194, 0.46, false) + kalan(262, 195, 0.46, false);
    m += shadow(a, 214, 204, 60, 74, 0.26) + kalan(214, 204, 1.18);
    const stele = (x: number, y: number): string =>
      a.p.shape(`M${x - 5} ${y}v-16q0 -4 5 -6q5 2 5 6v16z`, '#a59a8a') +
      strokes(
        a,
        [0, 1, 2, 3].map((i) => [x - 3, y - 5 - i * 3, x + 3, y - 5 - i * 3] as const),
        '#5a5048',
        0.5,
      );
    const front =
      stele(156, 214) +
      stele(276, 216) +
      a.p.shape(`M${L} 230Q100 222 190 232Q290 242 ${R} 226V${B}H${L}Z`, '#6a8a94', { line: 0.4 }) +
      strokes(
        a,
        [
          [60, 232, 96, 233],
          [150, 235, 190, 236],
          [270, 236, 316, 235],
        ],
        '#dfe6dc',
        0.8,
        0.7,
      ) +
      folk(a, [
        [196, 221, 21, 0, { cloth: '#f1ead8', trim: '#c9a03a', pose: 'offer' }],
        [184, 223, 21, 3, { cloth: '#f1ead8', trim: '#a8352b', pose: 'staff' }],
        [238, 222, 21, 1, { pose: 'offer', flip: true }],
        [250, 224, 22, 2, { pose: 'carry', flip: true }],
      ]) +
      thicket(a, L, 50, 226, 13, '#4c7a38') +
      thicket(a, 376, R, 224, 14, '#4c7a38') +
      grove(a, [
        [30, 222, 66, 'round', '#4a7a3a'],
        [394, 220, 60, 'round', '#4a7a3a'],
      ]);
    return { back, main: m, front, box: [54, 40, 374, 206], tear: [132, 44, 272, 200] };
  },
};

/** Lopburi: the three linked prangs, white-hot noon under towering monsoon cloud. */
const prangSamYot: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    const [st, lat] = ['#d6c3a0', '#a8694a'];
    let back = sky(a, ['#2f7ab8', '#7fb8d8', '#d9ebe6'], 176);
    // One great cloud, piled high.
    for (const [x, y, r] of [
      [330, 120, 30],
      [364, 128, 34],
      [300, 134, 26],
      [340, 88, 26],
      [366, 98, 24],
      [350, 62, 20],
      [390, 142, 26],
      [66, 134, 24],
      [40, 142, 26],
      [94, 144, 18],
      [56, 112, 17],
    ] as const)
      back += `<circle cx="${x}" cy="${y}" r="${r}" fill="#f6f8f6"/><circle cx="${x + r * 0.2}" cy="${y + r * 0.3}" r="${r * 0.8}" fill="#dfe9ec" opacity="0.6"/>`;
    back +=
      `<rect x="${L}" y="146" width="${R - L}" height="30" fill="#d9ebe6"/>` +
      ridge(a, 172, '#9cbca4', 8, 6);
    back += thicket(a, L, R, 182, 18, '#5a8f46');
    const roof = (x: number, y: number, s: number): string =>
      columns(a, x - 14 * s, x + 14 * s, y, 13 * s, 4, 2 * s, '#7a4a2a', false) +
      a.p.shape(
        `M${f(x - 20 * s)} ${f(y - 11 * s)}L${f(x - 9 * s)} ${f(y - 26 * s)}H${f(x + 9 * s)}L${f(x + 20 * s)} ${f(y - 11 * s)}Z`,
        '#b08848',
      );
    back += roof(48, 188, 0.9) + roof(92, 186, 0.7) + roof(330, 186, 0.7) + roof(374, 188, 0.95);
    back += ground(a, 186, '#d8b981', 'sand');
    // A prang: redented base and cell, then seven crowned tiers closing like an ear of maize.
    const prang = (x: number, y: number, s: number): string => {
      let o = sided(
        a,
        x,
        y,
        [
          [29 * s, 0],
          [29 * s, 5 * s],
          [26 * s, 7 * s],
          [26 * s, 11 * s],
          [28 * s, 13 * s],
          [22 * s, 15 * s],
          [22 * s, 42 * s],
          [24 * s, 44 * s],
          [26 * s, 48 * s],
        ],
        st,
        0.24,
      );
      for (const k of [-18, -13, 13, 18])
        o += strokes(a, [[x + k * s, y - 15 * s, x + k * s, y - 42 * s]], '#7a6448', 0.7, 0.8);
      const n = 7;
      let yy = y - 48 * s;
      for (let i = 0; i < n; i++) {
        const [t, u] = [i / n, (i + 1) / n];
        const w = 24 * s * Math.sqrt(1 - t ** 2.4);
        const w2 = 24 * s * Math.sqrt(Math.max(0.05, 1 - u ** 2.4));
        const h = (12.4 - i * 0.9) * s;
        o += sided(
          a,
          x,
          yy,
          [
            [w * 0.93, 0],
            [w * 0.93, h * 0.6],
            [w * 1.03, h * 0.78],
            [w2 * 0.95, h],
          ],
          i % 3 === 1 ? mix(st, lat, 0.35) : st,
          0.26,
        );
        let ears = '';
        const m = i < 4 ? 7 : 5;
        for (let j = 0; j < m; j++) {
          const v = Math.sin(((j + 0.5) / m - 0.5) * 2.7);
          const q = (w * (1 - Math.abs(v) * 0.4)) / m;
          ears += `M${f(x + v * w - q)} ${f(yy)}q${f(-q * 0.2)} ${f(-h * 0.46)} ${f(q)} ${f(-h * 0.84)}q${f(q * 1.2)} ${f(h * 0.38)} ${f(q)} ${f(h * 0.84)}z`;
        }
        o += a.p.shape(ears, lighten(st, 0.26), { line: 0.35 });
        yy -= h;
      }
      o += turned(
        a,
        x,
        yy + 1,
        [
          [6 * s, 0],
          [7 * s, 3 * s],
          [4 * s, 6 * s],
          [2 * s, 8 * s],
          [0.3, 13 * s],
        ],
        st,
      );
      // The porch and its false storeyed gable.
      o += block(a, x, y, 25 * s, 32 * s, 0, lighten(st, 0.12));
      o +=
        flame(a, x, y - 30 * s, 29 * s, 25 * s, lighten(st, 0.24)) +
        flame(a, x, y - 31 * s, 18 * s, 15 * s, mix(st, lat, 0.5));
      for (const k of [-1, 1]) o += block(a, x + k * 7.4 * s, y, 3 * s, 28 * s, 0, '#efe2c4');
      return o + `<path d="${archPath(x, y, 11 * s, 26 * s, 'flat')}" fill="#33201a"/>`;
    };
    let m =
      shadow(a, 210, 203, 236, 26, 0.2) +
      block(a, 210, 203, 240, 8, 0, lat) +
      courses(a, 90, 330, 203, 8, 2, lat, 0.6);
    // The low passages between them.
    for (const s of [-1, 1]) {
      m += block(a, 210 + s * 40, 195, 40, 27, 0, darken(st, 0.06));
      m += arcade(a, 210 + s * 40, 193, 14, 17, 1, {
        kind: 'flat',
        fill: '#33201a',
        gap: 0.4,
        rim: '#efe2c4',
      });
      m += a.p.shape(`M${210 + s * 40 - 22} 168q3 -13 22 -13q19 0 22 13z`, darken(st, 0.12));
    }
    m += prang(130, 195, 0.96) + prang(290, 195, 0.96) + prang(210, 196, 1.18);
    for (const x of [130, 210, 290]) m += steps(a, x, 209, 26, 13, 5, '#c9a884', 0.8);
    const front =
      elephantOf(a, 74, 230, 40) +
      grove(a, [
        [30, 210, 70, 'palm'],
        [396, 212, 78, 'palm'],
        [376, 208, 50, 'palm'],
      ]) +
      folk(a, [
        [132, 229, 23, 1, { pose: 'staff' }],
        [147, 231, 23, 3, { pose: 'banner', flag: '#c23a2c' }],
        [204, 220, 20, 0, { ...ROBE, pose: 'offer' }],
        [217, 221, 20, 2, { ...ROBE, pose: 'book' }],
        [282, 224, 21, 4, { pose: 'offer' }],
        [326, 229, 23, 0, { pose: 'carry', flip: true }],
        [342, 226, 22, 1, { pose: 'carry', flip: true }],
      ]);
    return { back, main: m, front, box: [90, 46, 330, 204], tear: [180, 50, 300, 190] };
  },
};

/** An elephant with a cloth and its rider. */
function elephantOf(a: Art, x: number, y: number, s: number): string {
  return elephant(a.p, x, y, s, {
    cloth: '#a8352b',
    rider: { cloth: '#e0ac3c', skin: '#a8703f', head: 'topknot', trim: '#2a5a4a' },
  });
}

/** Dagon: the golden Shwedagon on its hill at night, ringed with lamps, above the still lake. */
const shwedagon: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    const hz = 206;
    let back = sky(a, ['#0f1638', '#26315f', '#5a4f74', '#8a6470'], hz);
    back += stars(a, 80, 130) + moon(a, 78, 54, 10) + glow(a, 210, 140, 150, '#ffb850', 0.4);
    back += ridge(a, 196, '#2c3553', 8, 6) + thicket(a, L, R, 204, 20, '#223a34');
    back += a.p.shape('M60 206Q96 180 150 174H270Q324 180 360 206Z', '#2f4a38', { line: false });
    const g = '#e8b23c';
    const zedi = (x: number, y: number, s: number): string =>
      turned(
        a,
        x,
        y,
        [
          [9 * s, 0],
          [9 * s, 3 * s],
          [7.4 * s, 4 * s],
          [7.4 * s, 6 * s],
          [6 * s, 8 * s],
          [5 * s, 12 * s],
          [2.8 * s, 15 * s],
          [1.7 * s, 20 * s],
          [0.4, 29 * s],
        ],
        g,
      );
    // Pavilions with many small roofs.
    const pyatthat = (x: number, y: number, s: number): string => {
      let o = block(a, x, y, 22 * s, 11 * s, 0, '#7e2f22');
      o += arcade(a, x, y, 20 * s, 9 * s, 3, { kind: 'point', fill: '#ffcf7a' });
      for (let i = 0; i < 4; i++) {
        const w = (30 - i * 6.4) * s;
        const yy = y - (10 + i * 5.4) * s;
        o += a.p.shape(
          `M${f(x - w / 2)} ${f(yy - 1.4 * s)}Q${f(x)} ${f(yy + 1.6 * s)} ${f(x + w / 2)} ${f(yy - 1.4 * s)}L${f(x + w * 0.24)} ${f(yy - 6 * s)}H${f(x - w * 0.24)}Z`,
          i % 2 ? '#a8432c' : '#8c3524',
          { line: 0.45 },
        );
      }
      return o + a.p.line(`M${f(x)} ${f(y - 31 * s)}v${f(-8 * s)}`, g, 1.2);
    };
    let m =
      block(a, 210, 200, 236, 9, 0, '#c9b48c') + courses(a, 92, 328, 200, 9, 2, '#c9b48c', 0.5);
    m += block(a, 210, 191, 214, 6, 0, '#e4d2a6');
    m += pyatthat(112, 191, 0.9) + pyatthat(308, 191, 0.9);
    for (const [x, s] of [
      [136, 0.74],
      [151, 0.86],
      [284, 0.74],
      [269, 0.86],
    ] as const)
      m += zedi(x, 189, s);
    // Square plinth, eight-sided terraces, bands, bell, bowl, rings, lotus, bud and umbrella.
    m += sided(
      a,
      210,
      186,
      [
        [58, 0],
        [58, 6],
        [54, 7],
        [54, 12],
        [49, 13],
        [49, 18],
        [44, 19],
        [44, 24],
      ],
      g,
      0.22,
    );
    m += turned(
      a,
      210,
      162,
      [
        [41, 0],
        [41, 4],
        [37, 5],
        [37, 9],
        [33, 10],
        [33, 14],
        [30, 15],
        [30, 18],
        [26, 21],
        [24, 28],
        [22.4, 36],
        [18, 43],
        [12.6, 47],
        [11, 50],
        [11, 53],
        [9.4, 54],
        [9.4, 58],
        [7.8, 59],
        [7.8, 63],
        [6.4, 64],
        [6.4, 68],
        [7.6, 71],
        [5.4, 73],
        [6.2, 76],
        [4, 79],
        [4.4, 85],
        [3.4, 93],
        [1.8, 102],
        [1.4, 108],
      ],
      g,
      { k: 0.12 },
    );
    m += `<path d="M196 158Q192 138 200 122Q206 110 207 92" fill="none" stroke="#fff3c4" stroke-width="3.4" opacity="0.65" stroke-linecap="round"/>`;
    m +=
      a.p.shape('M203 56h14l-3 -5h-8zM205.4 50.6h9.2l-2.4 -4.6h-4.4z', '#f8dc84', { line: 0.4 }) +
      a.p.line('M210 46v-12', '#f8dc84', 1.3);
    for (let i = 0; i < 9; i++) m += zedi(162 + i * 12, 190, i % 2 ? 0.46 : 0.56);
    m += steps(a, 210, 206, 26, 17, 7, '#e4d2a6', 0.8);
    const lamps = (y: number, x0: number, x1: number, n: number): string => {
      let o = '';
      for (let i = 0; i < n; i++) {
        const x = x0 + ((x1 - x0) * i) / (n - 1);
        o +=
          glow(a, x, y, 7, '#ffb347', 0.8) +
          `<circle cx="${f(x)}" cy="${f(y)}" r="1.1" fill="#fff0b8"/>`;
      }
      return o;
    };
    const lake = waters(a, hz, B, '#27305a', 210);
    const life =
      lamps(196, 98, 322, 19) +
      glow(a, 210, 40, 22, '#fff0b0', 0.9) +
      lamps(222, 40, 150, 4) +
      lamps(228, 262, 390, 5);
    const front =
      thicket(a, L, 86, 210, 9, '#1c332c') +
      thicket(a, 334, R, 210, 9, '#1c332c') +
      grove(a, [
        [40, 210, 74, 'palm'],
        [58, 209, 52, 'palm'],
        [378, 210, 80, 'palm'],
        [358, 209, 54, 'palm'],
      ]) +
      folk(a, [
        [132, 230, 19, 0, { pose: 'sit' }],
        [146, 230, 19, 3, { pose: 'lantern' }],
      ]) +
      a.p.shape('M108 226Q140 238 176 225Q168 238 140 238Q116 238 108 226Z', '#4a2e1c');
    return {
      back: back + lake + reflect(m, hz, 0.42),
      main: m,
      front,
      life,
      box: [92, 34, 328, 202],
      tear: [122, 34, 270, 188],
    };
  },
};

/** Trowulan: the split gate and the roofed gate of the Majapahit capital, by its great pool. */
const trowulan: MonumentArt = {
  setting: 'malay',
  draw: (a) => {
    const brick = '#c46a48';
    const hz = 182;
    let back = sky(a, ['#5aa0b8', '#a9d4cc', '#fbe6c0', '#fdd9ae'], hz);
    back += clouds(a, 40, 4, '#fff4e2', 0.8, 22);
    back += peaks(a, 182, '#7f9aa4', [[216, 104, 128]]);
    back += ridge(a, 172, '#8fb09a', 10, 6) + mist(a, 166, 20, '#fff0d4', 0.6);
    back += thicket(a, L, R, 182, 18, '#5c8a48');
    // Open halls of the city under shingled roofs.
    const pendopo = (x: number, y: number, s: number): string =>
      columns(a, x - 17 * s, x + 17 * s, y, 13 * s, 5, 2 * s, '#7a4a2a', false) +
      a.p.shape(
        `M${f(x - 25 * s)} ${f(y - 11 * s)}L${f(x - 11 * s)} ${f(y - 20 * s)}L${f(x - 6 * s)} ${f(y - 33 * s)}H${f(x + 6 * s)}L${f(x + 11 * s)} ${f(y - 20 * s)}L${f(x + 25 * s)} ${f(y - 11 * s)}Z`,
        '#8a5a3a',
      ) +
      strokes(a, [[x - 11 * s, y - 20 * s, x + 11 * s, y - 20 * s]], '#4a2e1c', 0.6);
    back += pendopo(44, 186, 0.9) + pendopo(212, 184, 0.72) + pendopo(388, 186, 0.86);
    back += ground(a, 186, '#a9ad62');
    // One half of the split gate: stepped outside, sheer inside.
    const half = (x: number, y: number, s: number, d: 1 | -1): string => {
      const prof: Profile = [
        [44, 0],
        [44, 8],
        [40, 10],
        [40, 18],
        [36, 20],
        [32, 24],
        [32, 58],
        [35, 61],
        [38, 66],
        [38, 70],
        [30, 72],
        [30, 80],
        [33, 84],
        [24, 86],
        [24, 93],
        [27, 97],
        [17, 99],
        [17, 106],
        [20, 109],
        [10, 111],
        [10, 118],
        [6, 124],
      ];
      const col = d < 0 ? lighten(brick, 0.08) : darken(brick, 0.12);
      let o = poly(
        a,
        [
          [x, y] as Pt,
          ...prof.map(([r, h]): Pt => [x + d * r * s, y - h * s]),
          [x, y - 128 * s] as Pt,
        ],
        col,
      );
      // The inner face, in shade or in sun.
      o += poly(
        a,
        [
          [x, y],
          [x - d * 6 * s, y - 3 * s],
          [x - d * 6 * s, y - 126 * s],
          [x, y - 128 * s],
        ],
        d < 0 ? darken(brick, 0.4) : lighten(brick, 0.24),
      );
      const lines = prof
        .filter((_, i) => i % 2 === 1 || i > 6)
        .map(([r, h]) => [x, y - h * s, x + d * r * s, y - h * s] as const);
      o += strokes(a, lines, darken(brick, 0.5), 0.5, 0.7);
      o += a.p.line(
        archPath(x + d * 17 * s, y - 28 * s, 17 * s, 26 * s, 'flat'),
        darken(brick, 0.45),
        1,
      );
      return o;
    };
    let m = '';
    const wall = (x0: number, x1: number): string =>
      block(a, (x0 + x1) / 2, 193, x1 - x0, 20, 0, darken(brick, 0.04)) +
      courses(a, x0, x1, 193, 20, 5, brick, 0.5) +
      block(a, (x0 + x1) / 2, 173, x1 - x0 + 2, 3.4, 0, lighten(brick, 0.2));
    m += wall(L, 96) + wall(176, 262) + wall(338, R);
    m += half(124, 197, 1.12, -1) + half(148, 197, 1.12, 1);
    m += steps(a, 136, 203, 30, 7, 3, '#c98f70', 0.86);
    // The slender roofed gate with its wings.
    const [gx, gy] = [300, 196];
    for (const s of [-1, 1])
      m += sided(
        a,
        gx + s * 27,
        gy,
        [
          [12, 0],
          [12, 28],
          [14, 31],
          [9, 33],
          [9, 38],
          [4, 42],
        ],
        darken(brick, 0.04),
        0.24,
      );
    m += sided(
      a,
      gx,
      gy,
      [
        [24, 0],
        [24, 8],
        [21, 10],
        [21, 14],
        [16, 17],
        [16, 58],
        [18, 60],
        [22, 65],
        [22, 69],
      ],
      brick,
      0.28,
    );
    m +=
      `<path d="${archPath(gx, gy, 12, 44, 'flat')}" fill="#3a1a10"/>` +
      a.p.line(archPath(gx, gy, 15, 46, 'flat'), lighten(brick, 0.3), 1);
    m += flame(a, gx, gy - 48, 22, 12, lighten(brick, 0.22));
    let yy = gy - 69;
    for (let i = 0; i < 5; i++) {
      const w = 19 - i * 3.2;
      m += sided(
        a,
        gx,
        yy,
        [
          [w, 0],
          [w, 5],
          [w + 3, 7.6],
          [w + 3, 9],
        ],
        i % 2 ? lighten(brick, 0.08) : brick,
        0.28,
      );
      let ears = '';
      for (const k of [-1, -0.5, 0, 0.5, 1])
        ears += `M${f(gx + k * (w + 1) - 1.7)} ${f(yy - 9)}q0 -3 1.7 -5q1.7 2 1.7 5z`;
      m += a.p.shape(ears, lighten(brick, 0.26), { line: 0.35 });
      yy -= 10;
    }
    m += sided(
      a,
      gx,
      yy,
      [
        [5, 0],
        [5, 4],
        [2.6, 7],
        [0.4, 12],
      ],
      brick,
    );
    m += steps(a, gx, 202, 26, 7, 3, '#c98f70', 0.86);
    // The pool: brick rim, steps down, still water that holds the gates.
    const pool = waters(a, 212, B, '#5fa8a4');
    back +=
      pool +
      `<g transform="translate(0 12)">${reflect(m, 203, 0.34)}</g>` +
      `<rect x="${L}" y="201" width="${R - L}" height="12" fill="#a9ad62"/>`;
    const rim =
      block(a, 210, 213, 402, 5, 0, lighten(brick, 0.1)) + courses(a, L, R, 213, 5, 1, brick, 0.7);
    const flag = (x: number, y: number, c: string): string =>
      a.p.line(`M${x} ${y}v-44q1 -8 8 -10`, '#e8d9a0', 1.1) +
      a.p.shape(`M${x} ${y - 42}q5 -9 8 -10q1 12 -2 20q-1 8 -6 14z`, c, { line: 0.4 });
    const front =
      rim +
      flag(88, 207, '#a8352b') +
      flag(186, 207, '#f0ead8') +
      flag(262, 207, '#a8352b') +
      flag(340, 207, '#f0ead8') +
      folk(a, [
        [130, 208, 19, 0, { pose: 'offer' }],
        [143, 208, 19, 2, { pose: 'bow', flip: true }],
        [214, 209, 20, 1, { pose: 'staff' }],
        [227, 209, 20, 3, { cloth: '#f0ead8', trim: '#a8352b', pose: 'offer', flip: true }],
        [240, 209, 19, 4, { pose: 'carry', flip: true }],
        [300, 206, 18, 0, { pose: 'spear' }],
      ]) +
      lotus(a, 70, 226) +
      lotus(a, 104, 232) +
      lotus(a, 352, 228) +
      grove(a, [
        [26, 208, 84, 'palm'],
        [398, 208, 88, 'palm'],
        [378, 206, 56, 'palm'],
      ]);
    return { back, main: m, front, box: [70, 52, 326, 200], tear: [246, 70, 330, 190] };
  },
};

/** A pink lotus among its leaves. */
function lotus(a: Art, x: number, y: number): string {
  return (
    `<ellipse cx="${x - 7}" cy="${y + 2}" rx="8" ry="2.4" fill="#4f7a4a"/><ellipse cx="${x + 8}" cy="${y + 3}" rx="7" ry="2.1" fill="#446b40"/>` +
    a.p.shape(
      `M${x} ${y + 1}q-6 -2 -6 -6q3 0 4 2q-1 -5 2 -8q3 3 2 8q1 -2 4 -2q0 4 -6 6z`,
      '#e79ab0',
      { line: 0.4 },
    )
  );
}

/** Vat Phou: from the reservoirs up the stairs to the shrine beneath the pillar of the mountain. */
const vatPhou: MonumentArt = {
  setting: 'khmer',
  draw: (a) => {
    const st = '#b39a86';
    let back = sky(a, ['#5a5a8c', '#b987a4', '#f0b9a0', '#f9dcb4'], 150);
    back += clouds(a, 42, 4, '#f4c4bc', 0.6, 24);
    back += ridge(a, 140, '#8a86a0', 16, 5);
    // The holy mountain, with the natural pillar on its brow.
    back += a.p.shape(
      `M${L} 158Q70 132 108 104Q146 72 176 58Q192 50 200 46L203 28Q206 22 210 22Q214 22 217 28L220 45Q236 50 262 66Q300 92 330 116Q372 142 ${R} 156V${B}H${L}Z`,
      '#6f7a78',
      { line: 0.5 },
    );
    back += a.p.shape(
      `M210 22Q214 22 217 28L220 45Q236 50 262 66Q300 92 330 116Q372 142 ${R} 156V200H270Q236 90 210 22Z`,
      '#565f68',
      { line: false },
    );
    back += a.p.shape('M150 118Q180 88 206 86Q240 88 268 116L262 124H156Z', '#8f8078', {
      line: 0.4,
    });
    back += strokes(
      a,
      [
        [168, 104, 172, 120],
        [190, 92, 192, 118],
        [224, 91, 226, 116],
        [246, 101, 246, 118],
      ],
      '#4a4240',
      0.7,
      0.6,
    );
    for (const [x0, x1, y, h, c] of [
      [L, 150, 158, 18, '#4f7352'],
      [270, R, 156, 18, '#456a4c'],
      [L, 130, 176, 18, '#467044'],
      [290, R, 176, 18, '#3f683e'],
      [130, 176, 142, 14, '#56795a'],
      [244, 292, 142, 14, '#4c7050'],
    ] as const)
      back += thicket(a, x0, x1, y, h, c);
    back += a.p.shape(
      `M${L} 186Q120 176 160 150Q180 128 210 126Q240 128 262 150Q300 176 ${R} 186V${B}H${L}Z`,
      '#7f9a55',
      { line: false },
    );
    back += ground(a, 188, '#8aa455');
    // The sanctuary under the cliff.
    let m = block(a, 210, 126, 62, 5, 0, '#9a8674') + block(a, 210, 121, 50, 15, 0, st);
    m +=
      block(a, 210, 121, 18, 19, 0, lighten(st, 0.14)) +
      flame(a, 210, 102, 22, 13, lighten(st, 0.24));
    m += `<path d="${archPath(210, 121, 7, 14, 'flat')}" fill="#2c1a18"/>`;
    for (const s of [-1, 1]) {
      m +=
        `<path d="${archPath(210 + s * 17, 121, 5, 11, 'flat')}" fill="#2c1a18"/>` +
        flame(a, 210 + s * 17, 108, 11, 8, lighten(st, 0.2));
    }
    m += a.p.shape('M184 106q4 -8 26 -9q22 1 26 9l-13 0q-2 -4 -13 -5q-11 1 -13 5z', '#8a6a58', {
      line: 0.45,
    });
    // Stairs between seven walled terraces.
    for (const [y, h, w, tw] of [
      [140, 13, 14, 78],
      [155, 14, 18, 104],
      [171, 15, 23, 134],
    ] as const) {
      for (const s of [-1, 1])
        m +=
          block(a, 210 + s * (tw / 2 + w / 4), y, tw - w / 2, 5, 0, '#a08a76') +
          courses(a, 210 + s * (w / 2), 210 + s * tw, y, 5, 1, '#a08a76', 0.6);
      m += steps(a, 210, y, w, h, 7, lighten(st, 0.16), 0.86);
    }
    // The two palaces: long galleries with barred windows and gabled gates.
    for (const s of [-1, 1]) {
      const x = 210 + s * 92;
      m += block(a, x, 201, 134, 5, 0, '#8f7a68') + block(a, x, 196, 128, 17, 0, st);
      m += arcade(a, x - s * 34, 192, 48, 9, 5, {
        kind: 'flat',
        fill: '#33221e',
        gap: 0.3,
        rim: lighten(st, 0.24),
      });
      m += arcade(a, x + s * 38, 192, 38, 9, 4, {
        kind: 'flat',
        fill: '#33221e',
        gap: 0.3,
        rim: lighten(st, 0.24),
      });
      m += a.p.shape(
        `M${x - 67} 180Q${x - 62} 170 ${x - 54} 169H${x + 54}Q${x + 62} 170 ${x + 67} 180Z`,
        '#8a6a58',
      );
      m += strokes(a, [[x - 63, 174.6, x + 63, 174.6]], '#4b352c', 0.6);
      for (const [dx, k] of [
        [s * 4, 1.16],
        [-s * 62, 0.8],
        [s * 62, 0.8],
      ] as const) {
        m += block(a, x + dx, 201, 20 * k, 24 * k, 0, lighten(st, 0.1));
        m +=
          flame(a, x + dx, 201 - 23 * k, 27 * k, 20 * k, lighten(st, 0.24)) +
          flame(a, x + dx, 201 - 24 * k, 16 * k, 11 * k, '#a5806c');
        m += `<path d="${archPath(x + dx, 201, 8 * k, 18 * k, 'flat')}" fill="#2c1a18"/>`;
      }
    }
    // The processional way between its stone posts, down to the water.
    let front =
      waters(a, 224, B, '#a87f92') +
      `<rect x="${L}" y="221" width="${R - L}" height="4" fill="#9a8674" stroke="#3a2a22" stroke-width="0.4"/>`;
    front += poly(
      a,
      [
        [200, 171],
        [220, 171],
        [244, B],
        [176, B],
      ],
      '#cbb294',
    );
    let slabs: [number, number, number, number][] = [];
    for (let i = 1; i < 8; i++) {
      const t = (i / 8) ** 1.4;
      slabs = [...slabs, [200 - 24 * t, 171 + 68 * t, 220 + 24 * t, 171 + 68 * t]];
    }
    front += strokes(a, slabs, '#7a6250', 0.6, 0.6);
    for (let i = 0; i < 6; i++) {
      const t = (i / 5) ** 1.35;
      const [y, k] = [176 + 60 * t, 0.42 + 0.7 * t];
      for (const s of [-1, 1]) {
        const x = 210 + s * (13 + 27 * t);
        front +=
          block(a, x, y, 5 * k, 11 * k, 0, lighten(st, 0.1)) +
          a.p.shape(
            `M${f(x - 3 * k)} ${f(y - 11 * k)}q${f(-0.6 * k)} ${f(-4 * k)} ${f(3 * k)} ${f(-8 * k)}q${f(3.6 * k)} ${f(4 * k)} ${f(3 * k)} ${f(8 * k)}z`,
            lighten(st, 0.2),
            { line: 0.4 },
          );
      }
    }
    // Frangipani in flower beside the stairs.
    const plumeria = (x: number, y: number, s: number): string => {
      let o = a.p.line(
        `M${x} ${y}q${f(-1 * s)} ${f(-9 * s)} ${f(1 * s)} ${f(-14 * s)}m0 0q${f(-6 * s)} ${f(-3 * s)} ${f(-9 * s)} ${f(-10 * s)}m${f(9 * s)} ${f(10 * s)}q${f(1 * s)} ${f(-6 * s)} ${f(-1 * s)} ${f(-13 * s)}m${f(1 * s)} ${f(13 * s)}q${f(7 * s)} ${f(-3 * s)} ${f(10 * s)} ${f(-9 * s)}`,
        '#8a7a6c',
        2 * s,
      );
      for (const [dx, dy] of [
        [-9, -26],
        [-3, -30],
        [4, -29],
        [11, -25],
        [0, -24],
        [-12, -21],
        [13, -20],
      ] as const) {
        o += `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(5 * s)}" fill="#5f8a48" opacity="0.92"/>`;
        o += `<circle cx="${f(x + dx * s - 1.4 * s)}" cy="${f(y + dy * s - 2 * s)}" r="${f(1.5 * s)}" fill="#fff6e8"/><circle cx="${f(x + dx * s + 2 * s)}" cy="${f(y + dy * s + 0.6 * s)}" r="${f(1.3 * s)}" fill="#fbdcd4"/>`;
      }
      return o;
    };
    front +=
      plumeria(168, 158, 0.8) +
      plumeria(254, 158, 0.8) +
      plumeria(176, 141, 0.6) +
      plumeria(243, 141, 0.6);
    front += plumeria(48, 222, 1.7) + plumeria(376, 222, 1.7);
    front += folk(a, [
      [205, 206, 17, 0, { pose: 'offer' }],
      [215, 207, 17, 3, { pose: 'offer', flip: true }],
      [198, 226, 21, 1, { pose: 'carry' }],
      [224, 230, 22, 4, { cloth: '#f1ead8', trim: '#c9a03a', pose: 'offer', flip: true }],
    ]);
    front += lotus(a, 118, 232) + lotus(a, 300, 233) + lotus(a, 84, 235);
    return { back, main: m, front, box: [50, 88, 370, 201], tear: [176, 164, 374, 201] };
  },
};

export const SOUTHEAST_ASIA_ART: Readonly<Record<string, MonumentArt>> = {
  ananda_temple: ananda,
  borobudur,
  cho_hae: choHae,
  gunung_kawi: gunungKawi,
  muaro_jambi: muaroJambi,
  my_son: mySon,
  prang_sam_yot: prangSamYot,
  shwedagon,
  trowulan,
  vat_phou: vatPhou,
};
