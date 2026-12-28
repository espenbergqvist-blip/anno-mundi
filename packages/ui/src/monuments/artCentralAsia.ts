/** Monument pictures (Phase 19, W11): central asia. */
import { camel, horse, yurt } from '../illustrations/kit.ts';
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
  eaves,
  f,
  folk,
  glow,
  ground,
  grove,
  lighten,
  merlons,
  mist,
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

const TURQ = '#2fa0a6';
const COBALT = '#2c4f94';
const GOLD = '#d9a83c';

/** Glazed tiles as a fill: stars and lozenges of two blues with white and gold. */
function tiles(a: Art, kind: 'star' | 'net' | 'knot'): string {
  if (kind === 'star')
    return a.p.pattern(
      'star',
      8,
      8,
      `<rect width="8" height="8" fill="${COBALT}"/><path d="M4 0.6L5 3L7.4 4L5 5L4 7.4L3 5L0.6 4L3 3Z" fill="${TURQ}"/><circle cx="4" cy="4" r="0.9" fill="#f2e6c4"/><path d="M0 0l1.4 0l-1.4 1.4zM8 0v1.4l-1.4 -1.4zM0 8v-1.4l1.4 1.4zM8 8h-1.4l1.4 -1.4z" fill="${GOLD}"/>`,
    );
  if (kind === 'net')
    return a.p.pattern(
      'net',
      9,
      9,
      `<rect width="9" height="9" fill="#cda26c"/><path d="M4.5 0L9 4.5L4.5 9L0 4.5Z" fill="none" stroke="${TURQ}" stroke-width="1.3"/><path d="M4.5 3l1.5 1.5l-1.5 1.5l-1.5 -1.5z" fill="${COBALT}"/>`,
    );
  return a.p.pattern(
    'knot',
    6,
    6,
    `<rect width="6" height="6" fill="${TURQ}"/><path d="M0 3h2v-3M6 3h-2v3" fill="none" stroke="#f2ead2" stroke-width="0.8"/><circle cx="3" cy="3" r="0.6" fill="${COBALT}"/>`,
  );
}
const panel = (x: number, y: number, w: number, h: number, fill: string, line = 0.5): string =>
  `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${fill}" stroke="${INK}" stroke-width="${line}"/>`;

/** A tapering brick shaft with bands of patterned brick bending round it. */
function shaft(
  a: Art,
  x: number,
  y: number,
  r0: number,
  r1: number,
  h: number,
  col: string,
  bands: readonly ('net' | 'zig' | 'step' | 'ring' | 'glaze')[],
): string {
  let out = drum(a, x, y, r0, h, col, { rxTop: r1, k: 0.18 });
  const n = bands.length;
  const at = (t: number) => r0 + (r1 - r0) * t;
  bands.forEach((b, i) => {
    const [t0, t1] = [(i + 0.1) / n, (i + 0.9) / n];
    const [y0, y1] = [y - h * t0, y - h * t1];
    const [ra, rb] = [at(t0), at(t1)];
    const sag = (r: number, u: number) => r * 0.18 * Math.sqrt(Math.max(0, 1 - u * u));
    const p = (u: number, t: number): string => {
      const r = ra + (rb - ra) * t;
      return `${f(x + u * r)} ${f(y0 + (y1 - y0) * t + sag(r, u))}`;
    };
    const arc = (t: number) => {
      const r = ra + (rb - ra) * t;
      return `M${f(x - r)} ${f(y0 + (y1 - y0) * t)}A${f(r)} ${f(r * 0.18)} 0 0 0 ${f(x + r)} ${f(y0 + (y1 - y0) * t)}`;
    };
    if (b === 'glaze') {
      const w = Math.min(6.4, y0 - y1);
      out += (
        a.p.line(arc(0.5), darken(TURQ, 0.4), w) +
        a.p.line(arc(0.5), TURQ, w * 0.82) +
        a.p
          .line(arc(0.5), '#e8f2ea', w * 0.36, 0.85)
          .replace('fill="none"', 'fill="none" stroke-dasharray="1.6 1.4 0.6 1.2"')
      ).replaceAll('stroke-linecap="round"', 'stroke-linecap="butt"');
      return;
    }
    out += a.p.line(arc(0) + arc(1), darken(col, 0.42), 0.55, 0.8);
    out += a.p.line(arc(0.06), lighten(col, 0.4), 0.6, 0.7);
    if (b === 'ring') return;
    const m = 9;
    const u = (k: number) => Math.sin((k / m - 0.5) * Math.PI);
    let d = '';
    for (let k = 0; k < m; k++)
      d +=
        b === 'net'
          ? `M${p(u(k), 0.1)}L${p(u(k + 1), 0.9)}M${p(u(k + 1), 0.1)}L${p(u(k), 0.9)}`
          : b === 'zig'
            ? [0.12, 0.4, 0.68]
                .map((t) => `M${p(u(k), t)}L${p(u(k + 0.5), t + 0.22)}L${p(u(k + 1), t)}`)
                .join('')
            : `M${p(u(k), 0.2)}L${p(u(k + 0.55), 0.2)}L${p(u(k + 0.55), 0.55)}L${p(u(k + 1), 0.55)}M${p(u(k), 0.6)}L${p(u(k + 0.45), 0.6)}L${p(u(k + 0.45), 0.9)}`;
    out += a.p.line(d, darken(col, 0.4), 0.6, 0.75);
  });
  return out;
}

/** Bamiyan: the two great standing Buddhas in their painted niches, in the clear light of spring. */
const bamiyan: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const rock = '#d09a70';
    let back = sky(a, ['#3f86b4', '#9fcbd6', '#eaf0dc'], 96);
    back += clouds(a, 30, 3, '#ffffff', 0.8, 14);
    back += peaks(
      a,
      92,
      '#8b9db4',
      [
        [60, 58, 84],
        [160, 40, 70],
        [262, 62, 90],
        [366, 50, 76],
      ],
      true,
    );
    // The cliff, fluted by rain.
    let d = `M${L} 204V66`;
    for (let x = L; x < R; x += 14)
      d += `Q${x + 3} ${f(rnd(a, 54, 60))} ${x + 8} ${f(rnd(a, 57, 63))}Q${x + 12} ${f(rnd(a, 60, 66))} ${x + 14} ${f(rnd(a, 63, 70))}`;
    back += a.p.shape(`${d}V204Z`, rock);
    let gullies = '';
    for (let i = 0; i < 52; i++) {
      const [x, y] = [rnd(a, L, R - 4), rnd(a, 72, 100)];
      gullies += `M${f(x)} ${f(y)}q${f(rnd(a, -3, 3))} ${f(rnd(a, 14, 30))} ${f(rnd(a, -2, 4))} ${f(rnd(a, 30, 84))}`;
    }
    back += a.p.line(gullies, darken(rock, 0.32), 0.8, 0.4);
    back += `<rect x="${L}" y="150" width="${R - L}" height="54" fill="${darken(rock, 0.2)}" opacity="0.22"/>`;
    back += ground(a, 200, '#7fae58');
    // Cells of the monks at every height, with stairs between them.
    let cells = '';
    for (const [x, y, k] of [
      [36, 176, 1],
      [54, 160, 1.1],
      [40, 138, 0.9],
      [70, 184, 1],
      [74, 134, 1],
      [62, 112, 0.8],
      [186, 186, 1],
      [204, 170, 1.1],
      [190, 146, 1],
      [214, 126, 0.9],
      [232, 184, 1.1],
      [226, 150, 1],
      [196, 112, 0.8],
      [240, 108, 0.8],
      [336, 184, 1.1],
      [352, 164, 1],
      [374, 182, 1],
      [340, 140, 0.9],
      [368, 142, 1],
      [390, 164, 1],
      [360, 116, 0.8],
      [392, 124, 0.8],
      [326, 118, 0.7],
    ] as const)
      cells +=
        a.p.shape(archPath(x, y, 9 * k, 12 * k, 'ogee'), '#4a2a1c', { line: 0.4 }) +
        a.p.line(archPath(x, y, 12 * k, 15 * k, 'ogee'), lighten(rock, 0.3), 0.8);
    // One niche: deep vault painted blue and gold, and the great robed figure within.
    const figure = (x: number, y: number, h: number, robe: string, vault: string): string => {
      const s = h / 100;
      const w = 50 * s;
      let o = a.p.shape(
        `M${f(x - w * 0.5)} ${f(y)}V${f(y - 78 * s)}Q${f(x - w * 0.52)} ${f(y - 88 * s)} ${f(x - w * 0.36)} ${f(y - 94 * s)}Q${f(x - w * 0.3)} ${f(y - 114 * s)} ${f(x)} ${f(y - 116 * s)}Q${f(x + w * 0.3)} ${f(y - 114 * s)} ${f(x + w * 0.36)} ${f(y - 94 * s)}Q${f(x + w * 0.52)} ${f(y - 88 * s)} ${f(x + w * 0.5)} ${f(y - 78 * s)}V${f(y)}Z`,
        '#6a3f2a',
        { line: 0.8 },
      );
      o += `<path d="M${f(x - w * 0.33)} ${f(y - 92 * s)}Q${f(x - w * 0.27)} ${f(y - 111 * s)} ${f(x)} ${f(y - 113 * s)}Q${f(x + w * 0.27)} ${f(y - 111 * s)} ${f(x + w * 0.33)} ${f(y - 92 * s)}Z" fill="${vault}"/>`;
      o += `<ellipse cx="${f(x)}" cy="${f(y - 93 * s)}" rx="${f(12 * s)}" ry="${f(13 * s)}" fill="none" stroke="#e8c46a" stroke-width="${f(1.4 * s)}"/>`;
      for (const [u, v] of [
        [-0.2, 101],
        [0.2, 101],
        [-0.12, 107],
        [0.12, 107],
      ] as const)
        o += `<circle cx="${f(x + u * w)}" cy="${f(y - v * s)}" r="${f(1.2 * s)}" fill="#f2dda0"/>`;
      const skin = '#dcae7e';
      // Feet, robe, shoulders, forearms, head.
      o +=
        block(a, x - 6 * s, y, 7 * s, 5 * s, 0, skin, { line: 0.4 }) +
        block(a, x + 6 * s, y, 7 * s, 5 * s, 0, skin, { line: 0.4 });
      o += a.p.shape(
        `M${f(x - 13 * s)} ${f(y - 4 * s)}L${f(x - 15 * s)} ${f(y - 44 * s)}L${f(x - 18 * s)} ${f(y - 66 * s)}Q${f(x - 17 * s)} ${f(y - 78 * s)} ${f(x - 6 * s)} ${f(y - 80 * s)}H${f(x + 6 * s)}Q${f(x + 17 * s)} ${f(y - 78 * s)} ${f(x + 18 * s)} ${f(y - 66 * s)}L${f(x + 15 * s)} ${f(y - 44 * s)}L${f(x + 13 * s)} ${f(y - 4 * s)}Z`,
        robe,
      );
      let folds = '';
      for (let i = 0; i < 9; i++) {
        const yy = y - (70 - i * 7.4) * s;
        const q = (i < 3 ? 13 : 12) * s;
        folds += `M${f(x - q)} ${f(yy)}Q${f(x)} ${f(yy + 9 * s)} ${f(x + q)} ${f(yy)}`;
      }
      o += a.p.line(folds, darken(robe, 0.4), 0.8 * Math.max(0.8, s), 0.85);
      o += a.p
        .line(folds, lighten(robe, 0.35), 0.4, 0.6)
        .replace('<path', `<path transform="translate(0 ${f(-1 * s)})"`);
      for (const q of [-1, 1]) {
        o += a.p.shape(
          `M${f(x + q * 17 * s)} ${f(y - 62 * s)}l${f(q * 3 * s)} ${f(16 * s)}l${f(-q * 7 * s)} ${f(1 * s)}l${f(-q * 1 * s)} ${f(-15 * s)}z`,
          darken(robe, 0.12),
          { line: 0.4 },
        );
        o += `<circle cx="${f(x + q * 14.5 * s)}" cy="${f(y - 47 * s)}" r="${f(2.8 * s)}" fill="${skin}" stroke="${INK}" stroke-width="0.4"/>`;
      }
      o += block(a, x, y - 78 * s, 7 * s, 6 * s, 0, darken(skin, 0.12), { line: 0.3 });
      o += `<ellipse cx="${f(x)}" cy="${f(y - 91 * s)}" rx="${f(7.4 * s)}" ry="${f(9 * s)}" fill="${skin}" stroke="${INK}" stroke-width="0.5"/>`;
      o += a.p.shape(
        `M${f(x - 7.6 * s)} ${f(y - 92 * s)}Q${f(x - 8 * s)} ${f(y - 101 * s)} ${f(x - 3 * s)} ${f(y - 101.6 * s)}Q${f(x)} ${f(y - 106 * s)} ${f(x + 3 * s)} ${f(y - 101.6 * s)}Q${f(x + 8 * s)} ${f(y - 101 * s)} ${f(x + 7.6 * s)} ${f(y - 92 * s)}Q${f(x)} ${f(y - 99 * s)} ${f(x - 7.6 * s)} ${f(y - 92 * s)}Z`,
        '#4a2f24',
        { line: 0.4 },
      );
      return (
        o +
        a.p.line(
          `M${f(x - 4.6 * s)} ${f(y - 91 * s)}q${f(1.6 * s)} ${f(1 * s)} ${f(3 * s)} 0m${f(3 * s)} 0q${f(1.6 * s)} ${f(1 * s)} ${f(3 * s)} 0M${f(x - 1.8 * s)} ${f(y - 86 * s)}q${f(1.8 * s)} ${f(1 * s)} ${f(3.6 * s)} 0`,
          '#6a3f2a',
          0.6,
        )
      );
    };
    let m =
      figure(128, 200, 112, '#b8483a', '#33619a') + figure(288, 200, 78, '#4f7fae', '#a5543c');
    // Timber galleries at the feet, for walking round them.
    for (const [x, w] of [
      [128, 74],
      [288, 54],
    ] as const)
      m +=
        block(a, x, 204, w, 6, 0, '#c9a076') +
        courses(a, x - w / 2, x + w / 2, 204, 6, 1, '#c9a076', 0.7);
    // Poplars, fields, the river and the caravan road.
    let front = '';
    for (const [x, h] of [
      [22, 54],
      [34, 62],
      [48, 46],
      [206, 40],
      [220, 50],
      [234, 38],
      [356, 48],
      [372, 58],
      [388, 50],
      [400, 60],
    ] as const)
      front += grove(a, [[x, 212, h, 'cypress', '#6f9f45']]);
    front +=
      waters(a, 212, 222, '#4f94a8') +
      `<path d="M${L} 221Q210 216 ${R} 222V${B}H${L}Z" fill="#c9b27c"/>`;
    const load = ['#a8352b', '#2a6a8a', '#c9a03a'];
    for (let i = 0; i < 3; i++) front += camel(a.p, 118 + i * 44, 234, 25, { load: load[i]! });
    front += folk(a, [
      [252, 234, 21, 1, { pose: 'staff' }],
      [86, 235, 21, 4, { pose: 'staff' }],
      [320, 233, 20, 3, { pose: 'raise', flip: true }],
      [334, 234, 20, 0],
    ]);
    return {
      back: back + cells,
      main: m,
      front,
      box: [92, 70, 316, 203],
      tear: [110, 70, 180, 200],
    };
  },
};

/** A slender tiled minaret of Herat with its corbelled balcony. */
function heratMinaret(a: Art, x: number, y: number, s: number): string {
  let o = drum(a, x, y, 9.4 * s, 14 * s, '#d8c7a2', { rxTop: 8.6 * s, k: 0.2 });
  o += drum(a, x, y - 14 * s, 7.4 * s, 108 * s, '#b98f5c', { rxTop: 5.4 * s, k: 0.2 });
  const clip = a.p.id('mi');
  a.p.defs.push(
    `<clipPath id="${clip}"><path d="M${f(x - 7.4 * s)} ${f(y - 14 * s)}L${f(x + 7.4 * s)} ${f(y - 14 * s)}L${f(x + 5.4 * s)} ${f(y - 122 * s)}H${f(x - 5.4 * s)}Z"/></clipPath>`,
  );
  o += `<g clip-path="url(#${clip})">`;
  for (let i = 0; i < 5; i++) {
    const yy = y - (18 + i * 21) * s;
    o += panel(x - 8 * s, yy - 16 * s, 16 * s, 16 * s, tiles(a, i % 2 ? 'star' : 'net'), 0.3);
    o += `<rect x="${f(x - 8 * s)}" y="${f(yy)}" width="${f(16 * s)}" height="${f(4 * s)}" fill="#efe4c4"/><rect x="${f(x - 8 * s)}" y="${f(yy + 1.2 * s)}" width="${f(16 * s)}" height="${f(1.6 * s)}" fill="${COBALT}"/>`;
  }
  o += `<rect x="${f(x + 1.6 * s)}" y="${f(y - 124 * s)}" width="${f(8 * s)}" height="${f(112 * s)}" fill="#1a1420" opacity="0.32"/></g>`;
  o += drum(a, x, y - 122 * s, 5.6 * s, 6 * s, TURQ, { rxTop: 9 * s, k: 0.2 });
  o += drum(a, x, y - 128 * s, 9 * s, 3 * s, '#efe4c4', { k: 0.2 });
  o += drum(a, x, y - 131 * s, 4.6 * s, 15 * s, '#b98f5c', { rxTop: 4 * s, k: 0.2 });
  o += `<rect x="${f(x - 4 * s)}" y="${f(y - 143 * s)}" width="${f(8 * s)}" height="${f(5 * s)}" fill="${tiles(a, 'knot')}"/>`;
  return o + cupola(a, x, y - 146 * s, 4.6 * s, 8 * s, TURQ, 'tall');
}

/** Herat: Gawhar Shad's mosque and college, tiled minarets and ribbed blue dome, almonds in flower. */
const heratMusalla: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const buff = '#d6b888';
    let back = sky(a, ['#4f94c0', '#aad0d8', '#f6ead0'], 170);
    back += clouds(a, 48, 4, '#fff8ee', 0.8, 40);
    back += peaks(
      a,
      172,
      '#9aa3b4',
      [
        [40, 38, 70],
        [150, 30, 80],
        [360, 44, 86],
      ],
      true,
    );
    back +=
      ridge(a, 172, '#b7ab84', 9, 6) +
      thicket(a, L, R, 178, 9, '#7fa05c') +
      ground(a, 176, '#93ad5c');
    back += way(a, 246, 202, 14, 246, 44, '#dcc79c');
    let m = heratMinaret(a, 152, 186, 0.86) + heratMinaret(a, 340, 186, 0.86);
    m += shadow(a, 230, 203, 250, 40, 0.18);
    // Two-storeyed wings of arches.
    m += block(a, 246, 200, 206, 46, 0, buff);
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const x = 246 + s * (43 + i * 16.4);
        for (const [y, h] of [
          [197, 20],
          [174, 17],
        ] as const) {
          m += panel(x - 7.4, y - h - 2, 14.8, h + 2, tiles(a, 'star'), 0.4);
          m +=
            `<path d="${archPath(x, y, 10.6, h - 1, 'point')}" fill="#4a382c"/>` +
            a.p.line(archPath(x, y, 10.6, h - 1, 'point'), '#f0e4c0', 0.7);
        }
      }
    m += panel(143, 151, 206, 4.4, tiles(a, 'knot'));
    // The great portal.
    m += panel(212, 112, 68, 89, '#e2c896', 0.6) + panel(216, 116, 60, 85, tiles(a, 'star'));
    m += panel(212, 106, 68, 8, tiles(a, 'knot'));
    m +=
      a.p.shape(archPath(246, 201, 44, 76, 'point'), '#e8d3a0', { line: 0.6 }) +
      a.p.shape(archPath(246, 201, 38, 70, 'point'), '#5d4a6a', { line: 0.5 });
    m += `<path d="M227 162Q229 136 246 131Q263 136 265 162Q246 148 227 162Z" fill="${tiles(a, 'knot')}"/>`;
    m += a.p.line(
      'M227 162Q246 148 265 162M230 152Q246 140 262 152M235 143Q246 135 257 143M236 156l4 -18M256 156l-4 -18',
      '#f0e4c0',
      0.7,
      0.9,
    );
    m +=
      `<path d="${archPath(246, 201, 17, 34, 'point')}" fill="#2a1c1a"/>` +
      a.p.line(archPath(246, 201, 20, 37, 'point'), GOLD, 1);
    // Front minarets, then the queen's domed tomb.
    m += heratMinaret(a, 196, 203, 1.06) + heratMinaret(a, 296, 203, 1.06);
    m += block(a, 88, 207, 74, 42, 10, buff);
    m += panel(51, 165, 74, 5, tiles(a, 'knot'));
    m +=
      panel(74, 163, 28, 44, tiles(a, 'net')) +
      a.p.shape(archPath(88, 207, 19, 38, 'point'), '#4a382c', { line: 0.6 });
    for (const x of [62, 114])
      m +=
        panel(x - 7, 176, 14, 28, tiles(a, 'star'), 0.4) +
        `<path d="${archPath(x, 204, 9, 22, 'point')}" fill="#5a4636"/>`;
    m +=
      drum(a, 90, 164, 26, 7, buff, { k: 0.14 }) + drum(a, 90, 157, 21, 20, '#c9a26c', { k: 0.14 });
    m += `<path d="M69 154A21 3 0 0 0 111 154V143A21 3 0 0 1 69 143Z" fill="${tiles(a, 'star')}" stroke="${INK}" stroke-width="0.4"/>`;
    m += cupola(a, 90, 138, 23, 40, '#2f9aa0', 'tall', { ribs: 11, finial: GOLD });
    // Almond trees and tulips.
    const almond = (x: number, y: number, s: number): string => {
      let o = a.p.line(
        `M${x} ${y}q${f(2 * s)} ${f(-9 * s)} 0 ${f(-16 * s)}m0 0q${f(-6 * s)} ${f(-4 * s)} ${f(-9 * s)} ${f(-11 * s)}m${f(9 * s)} ${f(11 * s)}q${f(6 * s)} ${f(-5 * s)} ${f(8 * s)} ${f(-13 * s)}`,
        '#5f4536',
        2 * s,
      );
      for (let i = 0; i < 16; i++) {
        const [t, r] = [i * 2.4, 13 * s * Math.sqrt((i + 0.5) / 16)];
        o += `<circle cx="${f(x + Math.cos(t) * r * 1.2)}" cy="${f(y - 28 * s + Math.sin(t) * r * 0.8)}" r="${f(rnd(a, 3, 4.8) * s)}" fill="${i % 3 ? '#f6cfd6' : '#fdeeee'}" opacity="0.95"/>`;
      }
      return o;
    };
    let tulips = '';
    for (let i = 0; i < 34; i++) {
      const x = i % 2 ? rnd(a, L + 6, 190) : rnd(a, 302, R - 6);
      const y = rnd(a, 214, 236);
      tulips += `<path d="M${f(x)} ${f(y)}v-4" stroke="#4f7a34" stroke-width="0.8"/><path d="M${f(x - 1.5)} ${f(y - 4)}q0 -3 0.4 -3.4l1.1 1.2l1.1 -1.2q0.6 0.6 0.4 3.4z" fill="#d23a34"/>`;
    }
    const front =
      tulips +
      almond(34, 214, 1.3) +
      almond(384, 214, 1.5) +
      almond(360, 206, 1) +
      folk(a, [
        [236, 216, 21, 1, { pose: 'book' }],
        [250, 217, 21, 4, { pose: 'offer', flip: true }],
        [152, 226, 23, 5, { head: 'veil', trim: '#efe6d2' }],
        [138, 224, 22, 1, { head: 'veil', trim: '#c98a9a' }],
        [300, 224, 22, 2, { pose: 'book', flip: true }],
        [314, 226, 23, 0],
      ]);
    return { back, main: m, front, box: [50, 48, 350, 204], tear: [196, 48, 320, 200] };
  },
};

/** Lhasa: the Jokhang under its gilded roofs, incense smoke and snow peaks in thin clear air. */
const jokhang: MonumentArt = {
  setting: 'steppe',
  draw: (a) => {
    const [white, maroon] = ['#f3ecdd', '#7a2a2a'];
    let back = sky(a, ['#1f4f96', '#4f8cc4', '#c4dfe6'], 140);
    back += clouds(a, 86, 3, '#ffffff', 0.7, 24);
    back += peaks(
      a,
      144,
      '#7f93b0',
      [
        [70, 92, 110],
        [196, 70, 92],
        [330, 102, 120],
        [402, 66, 70],
      ],
      true,
    );
    back += ridge(a, 146, '#a59a80', 10, 5) + ground(a, 150, '#cfc4a8', 'stone');
    // Flat-roofed houses of the town.
    const house = (x: number, y: number, w: number, h: number): string =>
      block(a, x, y, w, h, 0, '#ece4d2') +
      block(a, x, y - h, w + 2, 3, 0, '#5a3428') +
      arcade(a, x, y - h * 0.35, w * 0.8, h * 0.34, Math.round(w / 10), {
        kind: 'flat',
        fill: '#2f2320',
        gap: 0.5,
      });
    back +=
      house(34, 172, 48, 24) +
      house(76, 168, 32, 18) +
      house(388, 172, 46, 26) +
      house(350, 168, 30, 18);
    const win = (x: number, y: number, w: number, h: number): string =>
      a.p.shape(
        `M${f(x - w * 0.5)} ${f(y - h)}H${f(x + w * 0.5)}L${f(x + w * 0.66)} ${f(y)}H${f(x - w * 0.66)}Z`,
        '#2a1f1e',
        { line: 0.4 },
      ) +
      panel(x - w * 0.3, y - h * 0.8, w * 0.6, h * 0.62, '#c98f4a', 0.3) +
      `<rect x="${f(x - w * 0.62)}" y="${f(y - h - 2)}" width="${f(w * 1.24)}" height="2.4" fill="#b8453a"/>`;
    const roof = (x: number, y: number, w: number, h: number): string =>
      block(a, x, y, w * 0.6, 7, 0, maroon) +
      eaves(a, x, y - 6, w, h, GOLD, { curl: 4, ridge: 0.6, trim: '#f6d778' }) +
      a.p.line(`M${f(x)} ${f(y - 6 - h)}v-6`, '#f6d778', 1.6);
    // Gilded roofs over the shrines within, then the main storeys.
    let m = roof(150, 96, 66, 15) + roof(270, 96, 66, 15) + roof(210, 86, 92, 21);
    m += block(a, 210, 126, 190, 32, 0, white) + block(a, 210, 104, 192, 11, 0, maroon);
    m += roof(122, 100, 40, 11) + roof(298, 100, 40, 11);
    for (const x of [134, 158, 262, 286]) m += win(x, 122, 9, 12);
    for (let i = 0; i < 9; i++)
      if (i !== 4)
        m += `<circle cx="${130 + i * 20}" cy="98" r="2.6" fill="${GOLD}" stroke="${INK}" stroke-width="0.4"/>`;
    m +=
      panel(178, 104, 64, 22, '#a8432c') +
      arcade(a, 210, 126, 60, 18, 6, { kind: 'flat', fill: '#3a1c18', gap: 0.3, rim: GOLD });
    // Lower storey: battered white walls, a frieze of red twigs, the porch on its pillars.
    m +=
      a.p.shape('M92 190L98 128H322L328 190Z', white) +
      a.p.shape('M97.6 134L98.6 123H321.4L322.4 134Z', maroon);
    m += strokes(
      a,
      [
        [98, 134.6, 322, 134.6],
        [98.6, 123.6, 321.4, 123.6],
      ],
      '#f1e3c0',
      1.2,
      1,
    );
    for (const x of [110, 126, 142, 158, 262, 278, 294, 310]) {
      m += win(x, 158, 9, 14);
      if (x !== 158 && x !== 262) m += win(x, 182, 9, 13);
    }
    m += panel(170, 134, 80, 56, '#5a241e');
    m += arcade(a, 210, 190, 70, 44, 3, { kind: 'flat', fill: '#2c1210', gap: 0.2, rim: GOLD });
    m +=
      columns(a, 176, 244, 190, 40, 6, 3.6, '#b5382c') +
      panel(168, 134, 84, 7, '#2f6f86') +
      panel(168, 141, 84, 3, GOLD);
    m += a.p.shape('M172 145H248V157Q210 163 172 157Z', '#2f2a2c', { line: 0.4 });
    for (const x of [186, 210, 234])
      m += a.p.line(`M${x - 5} 151q5 -6 10 0q-5 6 -10 0z`, '#f3ecdd', 1);
    // The wheel of the teaching between two deer; gilt banners on the corners.
    m += `<circle cx="210" cy="112" r="8" fill="none" stroke="#8a5f1c" stroke-width="3.4"/><circle cx="210" cy="112" r="8" fill="none" stroke="#f2c958" stroke-width="2.2"/>`;
    m += a.p.line(
      'M202 112h16M210 104v16M204.4 106.4l11.2 11.2M215.6 106.4l-11.2 11.2',
      '#f2c958',
      1,
    );
    for (const s of [-1, 1])
      m += a.p.shape(
        `M${210 + s * 32} 122q${s * 1} -6 ${-s * 5} -7l${-s * 5} -1l${-s * 2} -7l${s * 1} -4l${-s * 1.4} 3.4l${-s * 4} 2l${s * 0.6} 1.6l${s * 2.4} 0.4l0 10.6q${s * 6} 2 ${s * 13.4} 1z`,
        '#f2c958',
        { line: 0.4 },
      );
    for (const x of [104, 316])
      m += drum(a, x, 123, 4, 12, GOLD, { k: 0.3 }) + a.p.line(`M${x} 110v-5`, '#f6d778', 1.4);
    // The treaty pillar in its wall, the tall prayer pole, the incense hearth.
    let front =
      block(a, 128, 204, 24, 10, 0, '#d8cdb8') +
      block(a, 128, 200, 7, 30, 0, '#b7ab98') +
      a.p.shape('M121 171h14l-3 -5h-8z', '#a59a86');
    front +=
      a.p.line('M300 206V92', '#4a3024', 3) +
      a.p.line('M300 206V92', '#a8352b', 1.8) +
      a.p.shape('M296 92h8l-4 -8z', GOLD, { line: 0.4 });
    for (let i = 0; i < 9; i++)
      front += a.p.shape(
        `M301 ${98 + i * 10}q6 -2 11 1l-1 7q-5 -2 -10 0z`,
        ['#3f74b8', '#f3ecdd', '#c23a2c', '#3f8a5a', '#e0b040'][i % 5]!,
        { line: 0.3 },
      );
    front +=
      a.p.shape('M240 212q-2 -12 6 -15q3 -6 6 0q8 3 6 15z', '#ece4d2') +
      `<path d="${archPath(249, 212, 6, 7)}" fill="#3a2018"/>`;
    for (const [i, w] of [4, 6, 8, 10].entries())
      front += `<path d="M249 ${196 - i * 2}q${-8 - i * 2} -14 2 -28q${8 + i} -14 ${2 + i * 3} -${28 + i * 12}" fill="none" stroke="#f6f4ee" stroke-width="${w}" opacity="0.16" stroke-linecap="round"/>`;
    const monk = { cloth: '#7a2a2a', trim: '#a8453a', head: 'hair' } as const;
    front += folk(a, [
      [196, 204, 20, 0, { ...monk, pose: 'bow' }],
      [208, 206, 20, 1, { ...monk, pose: 'book' }],
      [172, 220, 23, 2, { pose: 'staff' }],
      [158, 222, 23, 3, { pose: 'offer' }],
      [270, 219, 22, 0, { pose: 'offer', flip: true }],
      [282, 222, 23, 4, { pose: 'staff', flip: true }],
      [66, 214, 22, 1, { pose: 'carry' }],
    ]);
    front += grove(a, [
      [40, 214, 48, 'round', '#8fa64a'],
      [386, 214, 54, 'round', '#8fa64a'],
    ]);
    front += a.p.shape(
      `M${L} 232q30 -7 70 -3q50 5 90 1q60 -6 110 1q50 4 ${R - 281} -3V${B}H${L}Z`,
      '#f4f5f4',
      { line: false },
    );
    return { back, main: m, front, box: [92, 54, 328, 191], tear: [120, 54, 290, 188] };
  },
};

/** Bukhara: the great brick minaret as a beacon, a caravan coming in through evening dust. */
const kalyan: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const brick = '#cf9a62';
    let back = sky(a, ['#4f4a78', '#b0657a', '#ef9a5a', '#fbd38a'], 186);
    back += sunDisc(a, 96, 158, 15, '#ffd68a') + clouds(a, 60, 5, '#f0a27e', 0.55, 50);
    back += ridge(a, 182, '#b98a6a', 5, 7);
    // Mud roofs and domes of the city.
    const town = (x: number, y: number, w: number, h: number, dome = 0): string =>
      block(a, x, y, w, h, 8, '#c08a5c', { rise: 0.3 }) +
      (dome
        ? cupola(a, x + 3, y - h - 1, dome, dome * 0.9, '#c9966a', 'half', { finial: false })
        : '') +
      `<path d="${archPath(x - w * 0.2, y, 6, 9, 'point')}" fill="#4a2a20"/>`;
    back +=
      town(34, 190, 40, 18, 10) +
      town(82, 188, 34, 14) +
      town(372, 190, 44, 20, 12) +
      town(330, 188, 30, 14, 8) +
      town(400, 192, 26, 13);
    back += mist(a, 184, 28, '#ffcf94', 0.55) + ground(a, 188, '#e0b67c', 'sand');
    // The Friday mosque: brick walls, portal and dome.
    let far = block(a, 146, 200, 150, 30, 0, darken(brick, 0.06));
    far += arcade(a, 118, 198, 78, 19, 6, {
      kind: 'point',
      fill: '#6a4030',
      rim: lighten(brick, 0.3),
    });
    far +=
      merlons(a, 71, 221, 170, 4, brick, 'point') + drum(a, 128, 170, 24, 9, brick, { k: 0.14 });
    far += cupola(a, 128, 161, 25, 27, '#c18a58', 'tall', { ribs: 6 });
    far +=
      block(a, 186, 200, 44, 54, 0, lighten(brick, 0.06)) +
      panel(168, 150, 36, 5, tiles(a, 'knot'));
    far +=
      a.p.shape(archPath(186, 200, 28, 42, 'point'), '#7a4c36') +
      `<path d="${archPath(186, 200, 13, 24, 'point')}" fill="#38201a"/>`;
    // The minaret.
    const x = 266;
    let m = shadow(a, x + 4, 207, 50, 120, 0.24);
    m += poly(
      a,
      [
        [x - 25, 208],
        [x + 25, 208],
        [x + 24, 190],
        [x - 24, 190],
      ],
      darken(brick, 0.08),
    );
    m += strokes(
      a,
      [
        [x - 11, 208, x - 11, 190],
        [x + 11, 208, x + 11, 190],
        [x - 25, 196, x + 25, 196],
        [x - 25, 202, x + 25, 202],
      ],
      '#6a4028',
      0.6,
      0.7,
    );
    m += shaft(a, x, 190, 22, 14, 132, brick, [
      'zig',
      'net',
      'ring',
      'step',
      'zig',
      'ring',
      'net',
      'step',
      'zig',
      'glaze',
      'net',
    ]);
    // The arched lantern on its stalactite cornice.
    m += drum(a, x, 58, 14, 9, lighten(brick, 0.06), { rxTop: 19.5, k: 0.18 });
    for (let i = 0; i < 3; i++)
      m += a.p.line(
        Array.from({ length: 9 + i }, (_, k) => {
          const u = Math.sin(((k + 0.5) / (9 + i) - 0.5) * Math.PI);
          const r = 15 + i * 2;
          return `M${f(x + u * r - 1.4)} ${f(57.4 - i * 3 + 2.6 * (1 - Math.abs(u)))}l1.4 -2.4l1.4 2.4`;
        }).join(''),
        '#6a4028',
        0.6,
        0.9,
      );
    m += drum(a, x, 49, 17, 18, brick, { k: 0.16 });
    let arches = '';
    for (let i = 0; i < 8; i++) {
      const u = Math.sin(((i + 0.5) / 8 - 0.5) * Math.PI * 0.96);
      arches += archPath(
        x + u * 15.6,
        48 + 2.2 * (1 - u * u),
        3.6 * Math.sqrt(1 - u * u * 0.72),
        13,
        'point',
      );
    }
    m += `<path d="${arches}" fill="#4a2618"/>` + a.p.line(arches, lighten(brick, 0.4), 0.5, 0.9);
    m +=
      drum(a, x, 32, 17, 5, brick, { rxTop: 20, k: 0.16 }) +
      drum(a, x, 27, 6, 7, brick, { rxTop: 4.4, k: 0.2 });
    let lit = '';
    for (const u of [-0.5, 0, 0.5]) lit += glow(a, x + u * 15, 43, 7, '#ffd070', 0.95);
    const life = lit + glow(a, x, 42, 36, '#ffbf60', 0.6);
    // The bridge to the mosque roof, by which the caller went up.
    m += a.p.shape(`M221 170H${x - 20}V174Q${x - 32} 176 221 182Z`, darken(brick, 0.14));
    const load = ['#a8352b', '#2a6a5a', '#8a5a9a', '#c9a03a'];
    let front = '';
    for (let i = 0; i < 4; i++)
      front += camel(a.p, 118 + i * 58, 232, 34, {
        load: load[i]!,
        ...(i === 3
          ? { rider: { cloth: '#e8dcc0', skin: '#c08a5c', head: 'turban' as const } }
          : {}),
      });
    front += folk(a, [
      [84, 230, 25, 1, { pose: 'staff' }],
      [326, 233, 25, 0, { pose: 'staff' }],
      [372, 224, 22, 4, { pose: 'raise', flip: true }],
      [386, 226, 22, 3],
    ]);
    front += grove(a, [
      [28, 218, 50, 'round', '#6f7a3c'],
      [400, 214, 44, 'round', '#6f7a3c'],
    ]);
    // Storks coming home.
    front += a.p.line('M196 66q7 -6 12 0q5 -6 12 -1M160 84q5 -4 9 0q4 -4 9 -1', '#2f2430', 1.3);
    return {
      back: back + far,
      main: m,
      front,
      life,
      box: [238, 20, 292, 208],
      tear: [216, 20, 306, 170],
    };
  },
};

/** Jam: the slender Ghurid tower where two rivers meet, deep between bare mountains in autumn. */
const minaretOfJam: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    const brick = '#d6ab74';
    let back = sky(a, ['#5b7f9c', '#a9bfc4', '#e6e0cc'], 130);
    back += clouds(a, 36, 5, '#eef0ec', 0.7, 24);
    back += peaks(
      a,
      150,
      '#8c93a4',
      [
        [210, 112, 120],
        [120, 84, 90],
      ],
      true,
    );
    back += ridge(a, 150, '#a3a294', 12, 5) + ridge(a, 164, '#93886e', 10, 6);
    // The walls of the gorge, one behind the other.
    const wallOf = (pts: readonly Pt[], col: string): string => poly(a, pts, col, { line: 0.5 });
    back += wallOf(
      [
        [L, 60],
        [60, 78],
        [104, 112],
        [150, 168],
        [160, 200],
        [L, 200],
      ],
      '#a08a72',
    );
    back += wallOf(
      [
        [R, 40],
        [352, 60],
        [306, 100],
        [270, 158],
        [262, 200],
        [R, 200],
      ],
      '#8f7a68',
    );
    back += wallOf(
      [
        [L, 104],
        [44, 112],
        [86, 146],
        [120, 190],
        [L, 204],
      ],
      '#8a7260',
    );
    back += wallOf(
      [
        [R, 92],
        [372, 104],
        [334, 140],
        [306, 192],
        [R, 204],
      ],
      '#76614f',
    );
    let scree = '';
    for (let i = 0; i < 44; i++) {
      const left = i % 2 === 0;
      const x = left ? rnd(a, L, 96) : rnd(a, 322, R);
      const y = left ? 100 + (x - L) * 0.7 + rnd(a, 0, 50) : 92 + (R - x) * 0.8 + rnd(a, 0, 50);
      scree += `M${f(x)} ${f(y)}l${f((left ? 1 : -1) * rnd(a, 5, 13))} ${f(rnd(a, 9, 20))}`;
    }
    back += a.p.line(scree, '#4a3a30', 0.7, 0.45);
    // Watch-towers of the lost city on the height across the river.
    for (const [x, y, h] of [
      [360, 66, 16],
      [376, 56, 20],
      [392, 58, 15],
    ] as const)
      back +=
        block(a, x, y, 9, h, 3, '#a98a6a') + merlons(a, x - 4.5, x + 4.5, y - h, 2.4, '#a98a6a');
    back += ground(a, 192, '#a7976a', 'stone');
    const x = 206;
    let m = shadow(a, x, 212, 52, 86, 0.24);
    m += poly(
      a,
      [
        [x - 27, 212],
        [x + 27, 212],
        [x + 26, 195],
        [x - 26, 195],
      ],
      darken(brick, 0.12),
    );
    m += poly(
      a,
      [
        [x + 11, 212],
        [x + 27, 212],
        [x + 26, 195],
        [x + 11, 195],
      ],
      darken(brick, 0.36),
      { line: 0.4 },
    );
    m += strokes(
      a,
      [
        [x - 11, 212, x - 11, 195],
        [x - 27, 203, x + 27, 203],
      ],
      '#6a4a30',
      0.6,
      0.7,
    );
    m += shaft(a, x, 195, 21, 14.5, 104, brick, [
      'net',
      'step',
      'zig',
      'ring',
      'net',
      'step',
      'glaze',
      'net',
    ]);
    // Ovals of interlaced script run up the lower shaft.
    for (const u of [-0.62, 0, 0.62])
      for (let i = 0; i < 3; i++)
        m += `<ellipse cx="${f(x + u * (19 - i * 1.7))}" cy="${f(176 - i * 24 + 3 * (1 - Math.abs(u)))}" rx="${f(4.6 * (1 - Math.abs(u) * 0.4))}" ry="9" fill="${lighten(brick, 0.24)}" stroke="#7a5434" stroke-width="0.7"/>`;
    const balcony = (y: number, r: number): string =>
      drum(a, x, y, r * 0.72, 6, darken(brick, 0.06), { rxTop: r, k: 0.18 }) +
      a.p.line(
        [-0.8, -0.5, -0.2, 0.2, 0.5, 0.8]
          .map((u) => `M${f(x + u * r * 0.76)} ${f(y + 1.6)}L${f(x + u * r)} ${f(y - 4)}`)
          .join(''),
        '#6a4a30',
        0.7,
        0.8,
      ) +
      drum(a, x, y - 6, r, 3.4, lighten(brick, 0.1), { k: 0.18 });
    m += balcony(91, 18.6);
    m += shaft(a, x, 81.6, 9.6, 8, 28, brick, ['net', 'glaze', 'zig']) + balcony(53.6, 11.6);
    m +=
      shaft(a, x, 44.2, 6.6, 5.8, 11, brick, ['ring']) + drum(a, x, 33, 6.8, 2, brick, { k: 0.18 });
    m +=
      arcade(a, x, 32.4, 11, 7.4, 4, { fill: '#4a2f20', gap: 0.4 }) +
      columns(a, x - 5.6, x + 5.6, 31.6, 7, 5, 1.2, brick, false);
    m += cupola(a, x, 24.6, 6.4, 7, brick, 'half', { finial: GOLD });
    // The rivers meeting, stones, poplars gone gold, riders fording.
    let front = a.p.shape(
      `M${L} 208Q80 200 132 214Q200 226 262 214Q330 200 ${R} 210V${B}H${L}Z`,
      '#4f8a94',
      { line: 0.4 },
    );
    front += strokes(
      a,
      [
        [30, 220, 70, 218],
        [96, 226, 140, 228],
        [170, 232, 230, 231],
        [262, 224, 310, 218],
        [330, 230, 380, 226],
        [60, 233, 104, 235],
      ],
      '#d8ecec',
      0.9,
      0.7,
    );
    for (const [px, py, s] of [
      [118, 214, 8],
      [152, 222, 10],
      [250, 220, 8],
      [282, 214, 11],
      [306, 208, 7],
      [60, 212, 7],
    ] as const)
      front += a.p.shape(
        `M${px - s} ${py + 2}q${f(-s * 0.1)} ${f(-s * 0.9)} ${s} ${f(-s * 0.9)}q${f(s * 1.1)} 0 ${s} ${f(s * 0.9)}z`,
        '#a5988a',
      );
    for (const [px, h, c] of [
      [96, 46, '#e0a52c'],
      [108, 58, '#d9962a'],
      [122, 42, '#e8b83c'],
      [288, 50, '#e0a52c'],
      [302, 62, '#cf8a24'],
      [318, 48, '#e8b83c'],
    ] as const)
      front += grove(a, [[px, 208, h, 'cypress', c]]);
    front +=
      horse(a.p, 62, 232, 25, '#6a4128', {
        rider: { cloth: '#2a5a8a', skin: '#c08a5c', head: 'turban' },
        cloth: '#a8352b',
      }) +
      horse(a.p, 356, 230, 25, '#d8cfc0', {
        flip: true,
        rider: { cloth: '#a8352b', skin: '#b57c4e', head: 'turban' },
        cloth: '#2a5a4a',
      });
    front += folk(a, [
      [176, 219, 18, 1, { pose: 'staff' }],
      [240, 217, 17, 4, { pose: 'raise', flip: true }],
    ]);
    return { back, main: m, front, box: [178, 16, 234, 212], tear: [150, 16, 244, 150] };
  },
};

/** Mogao: painted caves tier on tier behind their timber fronts, dunes above, poplars turning. */
const mogao: MonumentArt = {
  setting: 'east_asia',
  draw: (a) => {
    const rock = '#d3a976';
    let back = sky(a, ['#3f78a8', '#9cc3cc', '#f6e2b6'], 92);
    // The singing dunes, each with a sharp crest between light and shade.
    for (const [x, h, w, c] of [
      [90, 52, 150, '#e6bf82'],
      [330, 60, 160, '#e2b878'],
      [206, 40, 130, '#ecc88e'],
    ] as const) {
      back += a.p.shape(
        `M${x - w} 100Q${x - w * 0.4} ${92 - h * 0.5} ${x} ${92 - h}Q${x + w * 0.3} ${98 - h * 0.6} ${x + w} 100Z`,
        c,
        { line: false },
      );
      back += a.p.shape(
        `M${x} ${92 - h}Q${x + w * 0.3} ${98 - h * 0.6} ${x + w} 100H${x + w * 0.1}Q${x + w * 0.24} ${96 - h * 0.4} ${x} ${92 - h}Z`,
        darken(c, 0.24),
        { line: false },
      );
    }
    back += clouds(a, 28, 3, '#fff8e8', 0.7, 12);
    let d = `M${L} 206V92`;
    for (let x = L; x < R; x += 24) d += `q8 ${f(rnd(a, -7, 1))} 24 ${f(rnd(a, -2, 2))}`;
    back += a.p.shape(`${d}V206Z`, rock);
    back += courses(a, L, R, 204, 104, 9, '#a87c4c', 0.3) + ground(a, 200, '#cdae72', 'sand');
    // Doors of the caves in four rows, with plank galleries and ladders before them.
    let caves = '';
    for (const [row, y] of [196, 172, 148, 124].entries()) {
      if (row) {
        caves += `<rect x="24" y="${y}" width="372" height="3" fill="#8a5a34" stroke="${INK}" stroke-width="0.4"/>`;
        caves +=
          a.p.line(
            Array.from({ length: 32 }, (_, i) => `M${26 + i * 12} ${y}v-6`).join(''),
            '#a8683c',
            0.9,
          ) + a.p.line(`M24 ${y - 6}H396`, '#a8683c', 0.9);
      }
      for (let i = 0; i < 13; i++) {
        const x = 36 + i * 29 + (row % 2) * 5;
        if (Math.abs(x - 210) < 52 || x > 392) continue;
        const k = 0.8 + a.r() * 0.45;
        caves += a.p.shape(
          archPath(x, y, 10 * k, 15 * k, i % 3 === 1 ? 'flat' : 'round'),
          '#5a3420',
          { line: 0.5 },
        );
        if ((i + row) % 3 === 0)
          caves +=
            panel(x - 4.4 * k, y - 11 * k, 8.8 * k, 11 * k, '#a5432f', 0.4) +
            eaves(a, x, y - 13 * k, 21 * k, 5 * k, '#4f6a6a', { curl: 1.6 });
        else
          caves += `<circle cx="${f(x)}" cy="${f(y - 8 * k)}" r="${f(2.6 * k)}" fill="${['#c98a4a', '#4f8a8a', '#b5543c'][(i + row) % 3]}" opacity="0.8"/>`;
      }
    }
    // The great front: five storeys of red timber under upturned roofs, against the rock.
    let m = '';
    m += block(a, 210, 204, 104, 7, 0, '#cbb896');
    let y = 197;
    for (let i = 0; i < 5; i++) {
      const w = 88 - i * 9;
      const h = 13.6 - i * 0.7;
      m += block(a, 210, y, w, h, 0, '#a83a2a');
      m += arcade(a, 210, y, w - 6, h * 0.8, i < 2 ? 7 : 5, {
        kind: 'flat',
        fill: i === 0 ? '#3a1812' : '#e2c07a',
        gap: 0.34,
        rim: '#5a1f18',
      });
      m += columns(a, 210 - w / 2 + 2, 210 + w / 2 - 2, y, h, i < 2 ? 8 : 6, 2, '#c84a34', false);
      m += panel(210 - w / 2, y - h, w, 2.4, '#3f8a84', 0.3);
      m += eaves(a, 210, y - h + 1, w + 24, 8.6, '#4f6a70', {
        curl: 4,
        ridge: 0.76,
        trim: '#c9b078',
      });
      y -= h + 7;
    }
    m += eaves(a, 210, y + 2, 58, 13, '#4f6a70', { curl: 4, ridge: 0.44, trim: '#d9bd78' });
    m +=
      a.p.line(`M210 ${f(y - 11)}v-6`, GOLD, 1.8) +
      `<circle cx="210" cy="${f(y - 14)}" r="2.2" fill="${GOLD}" stroke="${INK}" stroke-width="0.4"/>`;
    m += steps(a, 210, 209, 34, 7, 3, '#ddcba8', 0.86);
    // The stream, golden trees, painters with their pots, a scholar with scrolls.
    let front =
      waters(a, 222, B, '#5f98a0') +
      `<path d="M${L} 222Q120 217 210 221Q320 225 ${R} 219" fill="none" stroke="#8a6f44" stroke-width="1.4"/>`;
    const poplar = (x: number, yy: number, h: number, c: string): string => {
      let o = a.p.line(`M${x} ${yy}q1 ${f(-h * 0.4)} 0 ${f(-h * 0.9)}`, '#8a7458', h * 0.05);
      for (let i = 0; i < 9; i++) {
        const t = i / 8;
        const r = h * 0.15 * (1 - Math.abs(t - 0.4) * 0.8);
        o += `<circle cx="${f(x + (i % 2 ? 1 : -1) * r * 0.6)}" cy="${f(yy - h * (0.32 + t * 0.62))}" r="${f(r)}" fill="${i % 3 ? c : lighten(c, 0.24)}"/>`;
      }
      return o;
    };
    front +=
      poplar(32, 220, 74, '#e0a82e') +
      poplar(56, 224, 56, '#d9962a') +
      poplar(372, 222, 66, '#e0a82e') +
      poplar(394, 220, 82, '#d08c26') +
      poplar(120, 218, 46, '#e8b83c') +
      poplar(306, 217, 44, '#e0a82e');
    front += folk(a, [
      [190, 217, 20, 0, { cloth: '#b5762c', trim: '#8a2a22', head: 'hair', pose: 'bow' }],
      [
        230,
        217,
        20,
        1,
        { cloth: '#b5762c', trim: '#8a2a22', head: 'hair', pose: 'book', flip: true },
      ],
      [154, 219, 21, 2, { pose: 'carry' }],
      [142, 218, 21, 3, { pose: 'tool' }],
      [264, 219, 21, 4, { pose: 'book', flip: true }],
      [278, 218, 21, 1, { pose: 'offer', flip: true }],
    ]);
    front += camel(a.p, 88, 219, 25, { load: '#a8352b' });
    return {
      back: back + caves,
      main: m,
      front,
      box: [146, 80, 274, 204],
      tear: [116, 80, 278, 200],
    };
  },
};

/** Samarkand: Ulugh Beg's round observatory by night, the great arc lit within, stars wheeling. */
const ulughBeg: MonumentArt = {
  setting: 'persia',
  draw: (a) => {
    let back = sky(a, ['#0a1236', '#1c2c60', '#3f4f80', '#7a6f80'], 196);
    // The stars turning about the pole, and the milky way.
    for (let i = 0; i < 16; i++)
      back += glow(a, 6 + i * 13, 168 - i * 10.6 + rnd(a, -5, 5), rnd(a, 24, 38), '#b9c6f2', 0.17);
    back += stars(a, 150, 170);
    let trails = '';
    for (let i = 0; i < 90; i++) {
      const [r, t, w] = [14 + i * 2.8, rnd(a, 0, 6.28), rnd(a, 0.16, 0.34)];
      const p = (u: number) => `${f(286 + Math.cos(u) * r)} ${f(44 + Math.sin(u) * r)}`;
      if (44 + Math.sin(t) * r < 170) trails += `M${p(t)}A${r} ${r} 0 0 1 ${p(t + w)}`;
    }
    back +=
      a.p.line(trails, '#dfe6ff', 0.7, 0.55) + `<circle cx="286" cy="44" r="1.7" fill="#ffffff"/>`;
    back += ridge(a, 186, '#27345c', 14, 5) + ridge(a, 194, '#22304e', 6, 7);
    // The hill of Kuhak, with gardens and the city's lamps far below.
    back += a.p.shape(
      `M${L} 212Q70 206 110 194Q160 184 212 184Q270 184 314 194Q360 206 ${R} 212V${B}H${L}Z`,
      '#4a5148',
      { line: false },
    );
    for (let i = 0; i < 24; i++)
      back += `<circle cx="${f(i % 2 ? rnd(a, L + 4, 80) : rnd(a, 340, R - 4))}" cy="${f(rnd(a, 196, 208))}" r="0.9" fill="#ffcf7a" opacity="0.8"/>`;
    const [x, y, r, brick] = [210, 200, 96, '#c39a68'];
    const k = 0.1;
    let m = drum(a, x, y + 3, r + 6, 5, '#d8c7a0', { k }) + drum(a, x, y - 2, r, 88, brick, { k });
    // A point on the curved wall: angle and height.
    const at = (t: number, h: number): Pt => [x + Math.sin(t) * r, y - 2 - h + Math.cos(t) * r * k];
    const bent = (h0: number, h1: number, fill: string): string => {
      const pts = (h: number) =>
        Array.from({ length: 21 }, (_, i) => at((i / 20 - 0.5) * Math.PI, h));
      return `<path d="M${[...pts(h0), ...pts(h1).reverse()].map(([u, v]) => `${f(u)} ${f(v)}`).join('L')}Z" fill="${fill}" stroke="${INK}" stroke-width="0.4"/>`;
    };
    m +=
      bent(26, 32, tiles(a, 'knot')) +
      bent(54, 60, tiles(a, 'knot')) +
      bent(80, 88, tiles(a, 'star'));
    // Three storeys of arches, narrower towards the edges; the storey between them tiled.
    for (const [h, hh] of [
      [3, 21],
      [34, 18],
      [62, 16],
    ] as const)
      for (let i = -7; i <= 7; i++) {
        if (Math.abs(i) < 1.5) continue;
        const t = i * 0.196;
        const [u, v] = at(t, h);
        const w = 14.4 * Math.cos(t);
        if (w < 2.4) continue;
        m += `<path d="${archPath(u, v, w * 1.08, hh, 'point')}" fill="${tiles(a, 'star')}" stroke="${INK}" stroke-width="0.4"/><path d="${archPath(u, v, w * 0.66, hh * 0.84, 'point')}" fill="${i % 2 ? '#3a2a30' : '#2a2030'}"/>`;
      }
    m += `<path d="M${x + r * 0.42} ${y + 6}Q${x + r * 0.8} ${y + 3} ${x + r} ${y - 2}V${y - 90}Q${x + r * 0.8} ${y - 84} ${x + r * 0.42} ${y - 81}Z" fill="#0c1230" opacity="0.4"/>`;
    // The meridian hall: a tall opening, and in it the twin marble rails of the arc with its steps.
    m +=
      panel(x - 25, y - 86, 50, 94, '#e2cfa0', 0.6) +
      panel(x - 22, y - 83, 44, 91, tiles(a, 'star'));
    m += a.p.shape(archPath(x, y + 8, 33, 84, 'point'), '#f0b95e', { line: 0.7 });
    m +=
      `<path d="${archPath(x, y + 8, 33, 84, 'point')}" fill="#4a2a20" opacity="0.5"/>` +
      glow(a, x, y - 16, 34, '#ffd27a', 0.9);
    const arc = (dx: number, w: number): string =>
      a.p.shape(
        `M${x + dx - w} ${y + 8}Q${x + dx * 0.9 - w} ${y - 30} ${x + dx * 0.5 - w * 0.5} ${y - 62}L${x + dx * 0.5 + w * 0.5} ${y - 62}Q${x + dx * 0.9 + w} ${y - 30} ${x + dx + w} ${y + 8}Z`,
        '#f6efdc',
        { line: 0.5 },
      );
    let rungs = '';
    for (let i = 0; i < 15; i++) {
      const t = i / 15;
      const [yy, q] = [y + 6 - t * 66, 6.4 - 3.4 * t];
      rungs += `M${f(x - q)} ${f(yy)}h${f(2 * q)}`;
    }
    m += a.p.line(rungs, '#7a4c30', 1.3) + arc(-9, 2.4) + arc(9, 2.4);
    m += a.p.line(
      Array.from({ length: 13 }, (_, i) => {
        const t = i / 13;
        return `M${f(x - 11 + 4 * t)} ${f(y + 4 - t * 62)}h2.4M${f(x + 8.6 - 4 * t)} ${f(y + 4 - t * 62)}h2.4`;
      }).join(''),
      '#8a6a40',
      0.6,
    );
    // The roof: a parapet and the lesser instruments.
    m += merlons(a, x - r + 5, x + r - 5, y - 85, 3.6, lighten(brick, 0.1), 'point');
    const ring = (cx: number, cy: number, s: number): string =>
      a.p.line(`M${cx} ${cy}v${f(-5 * s)}M${f(cx - 4 * s)} ${cy}h${f(8 * s)}`, '#8a5f1c', 1.6) +
      `<g fill="none" stroke="#e8c25a" stroke-width="${f(1.1 * s)}"><circle cx="${cx}" cy="${f(cy - 13 * s)}" r="${f(8 * s)}"/><ellipse cx="${cx}" cy="${f(cy - 13 * s)}" rx="${f(8 * s)}" ry="${f(2.8 * s)}" transform="rotate(-23 ${cx} ${f(cy - 13 * s)})"/><ellipse cx="${cx}" cy="${f(cy - 13 * s)}" rx="${f(3 * s)}" ry="${f(8 * s)}"/></g>`;
    m +=
      ring(150, 114, 1.15) +
      a.p.line('M270 114v-15l-9 -9M270 99l10 -13M259 88q10 -12 23 -4', '#d9b05a', 1.7);
    const life =
      folk(a, [
        [170, 116, 20, 1, { pose: 'book', flip: true }],
        [184, 116, 20, 4, { pose: 'raise', flip: true }],
        [246, 116, 20, 0, { pose: 'raise' }],
      ]) + glow(a, 160, 108, 16, '#ffc060', 0.4);
    const front =
      way(a, 210, 208, 14, 210, 34, '#8f8468') +
      grove(a, [
        [40, 224, 62, 'cypress', '#24402f'],
        [56, 228, 48, 'cypress', '#24402f'],
        [82, 222, 40, 'cypress', '#24402f'],
        [342, 222, 44, 'cypress', '#24402f'],
        [366, 228, 58, 'cypress', '#24402f'],
        [386, 224, 70, 'cypress', '#24402f'],
      ]) +
      folk(a, [
        [196, 226, 23, 2, { pose: 'lantern' }],
        [212, 227, 23, 5, { pose: 'book', flip: true }],
        [270, 226, 22, 1, { pose: 'carry', flip: true }],
      ]) +
      glow(a, 203, 218, 14, '#ffc860', 0.5);
    return { back, main: m, front, life, box: [106, 110, 314, 208], tear: [140, 110, 316, 204] };
  },
};

/** Türkistan: Timur's vast shrine for Ahmed Yasawi, its portal left unfinished, in steppe snow. */
const yasawi: MonumentArt = {
  setting: 'steppe',
  draw: (a) => {
    const brick = '#d8b07c';
    let back = sky(a, ['#7fa3c0', '#c3d3d8', '#f6e4d0'], 176);
    back += sunDisc(a, 356, 72, 10, '#fff0c8') + clouds(a, 44, 5, '#ffffff', 0.75, 36);
    back += ridge(a, 176, '#cdd6da', 7, 5) + ground(a, 178, '#eef0ee', 'none');
    back += strokes(
      a,
      [
        [20, 190, 80, 189],
        [330, 188, 396, 190],
        [30, 204, 70, 206],
        [340, 206, 390, 204],
      ],
      '#b9c6cf',
      1.2,
      0.8,
    );
    back += yurt(a.p, 372, 198, 42) + yurt(a.p, 340, 192, 28, '#d8cdb4') + yurt(a.p, 36, 196, 34);
    // The great body: the side wall runs back to the right, netted with glazed brick.
    const [x0, x1, yb] = [84, 196, 206];
    const side = (u: number, v: number): Pt => [x1 + u * 140, yb - u * 14 - v * (1 - u * 0.12)];
    let m = shadow(a, 230, 206, 260, 34, 0.14);
    const quad = (u0: number, u1: number, v0: number, v1: number, fill: string, op = 1): string =>
      `<path d="M${[side(u0, v0), side(u1, v0), side(u1, v1), side(u0, v1)].map(([p, q]) => `${f(p)} ${f(q)}`).join('L')}Z" fill="${fill}" stroke="${INK}" stroke-width="0.5" opacity="${op}"/>`;
    // Drums and domes above the roof: the great blue dome, then the ribbed one over the tomb.
    m += drum(a, 206, 140, 37, 24, brick, { k: 0.13 });
    m += `<path d="M169 132A37 4.8 0 0 0 243 132V122A37 4.8 0 0 1 169 122Z" fill="${tiles(a, 'star')}" stroke="${INK}" stroke-width="0.4"/>`;
    m += cupola(a, 206, 117, 39, 47, '#2f9fae', 'tall', { finial: GOLD });
    m += drum(a, 298, 142, 21, 34, brick, { k: 0.14 });
    m += `<path d="M277 134A21 3 0 0 0 319 134V112A21 3 0 0 1 277 112Z" fill="${tiles(a, 'star')}" stroke="${INK}" stroke-width="0.4"/>`;
    m +=
      drum(a, 298, 108, 21, 3, TURQ, { rxTop: 23, k: 0.14 }) +
      cupola(a, 298, 105, 23.5, 33, '#38a9ae', 'tall', { ribs: 11, finial: GOLD });
    m +=
      quad(0, 1, 0, 76, tiles(a, 'net')) +
      quad(0, 1, 0, 6, '#c9c0ac') +
      quad(0, 1, 66, 76, tiles(a, 'knot'));
    for (let i = 0; i < 5; i++) {
      const u = 0.1 + i * 0.19;
      const [px, py] = side(u, 8);
      m += `<path d="${archPath(px, py, 15 - i, 46 - i * 1.6, 'point')}" fill="${tiles(a, 'star')}" stroke="#f0e4c4" stroke-width="1"/><path d="${archPath(px, py, 6, 15, 'point')}" fill="#3a2620"/>`;
    }
    m += quad(0, 1, 0, 76, '#221a2a', 0.16);
    // The portal: two round towers and the vast arch, raw brick with timbers still in the wall.
    m += block(a, (x0 + x1) / 2, yb, x1 - x0, 108, 12, brick, { rise: 0.12 });
    let raw = `M${x0} ${yb - 104}`;
    for (let x = x0; x < x1; x += 8) raw += `V${f(yb - 104 - rnd(a, 3, 11))}h8`;
    m += a.p.shape(`${raw}V${yb - 104}Z`, darken(brick, 0.08), { line: 0.5 });
    m += courses(a, x0, x1, yb, 104, 24, brick, 0.34);
    m +=
      a.p.shape(archPath(140, yb, 66, 92, 'point'), '#a87c50', { line: 0.8 }) +
      a.p.shape(archPath(142, yb, 58, 86, 'point'), '#6a4a34', { line: 0.5 });
    m += a.p.shape('M113 206V160Q142 150 171 160V206Z', '#8a6444', { line: 0.5 });
    m +=
      panel(127, 168, 30, 38, tiles(a, 'star')) +
      `<path d="${archPath(142, 206, 18, 32, 'point')}" fill="#2f1f1a"/>` +
      a.p.line(archPath(142, 206, 21, 35, 'point'), '#f0e4c4', 1);
    for (const s of [-1, 1]) {
      const tx = 140 + s * 56;
      m += drum(a, tx, yb + 1, 16, 92, brick, { rxTop: 13, k: 0.16 });
      m += a.p.line(
        [18, 36, 54, 72]
          .map(
            (h) =>
              `M${f(tx - 16 + h * 0.033)} ${yb - h}A16 2.6 0 0 0 ${f(tx + 16 - h * 0.033)} ${yb - h}`,
          )
          .join(''),
        darken(brick, 0.4),
        0.6,
        0.7,
      );
      m +=
        drum(a, tx, yb - 91, 14.4, 4, darken(brick, 0.1), { k: 0.16 }) +
        drum(a, tx, yb - 95, 11, 14, brick, { rxTop: 10, k: 0.16 });
      m += merlons(a, tx - 10, tx + 10, yb - 108, 4, brick);
    }
    let beams = '';
    for (const [bx, by] of [
      [102, 130],
      [102, 146],
      [104, 114],
      [178, 130],
      [178, 146],
      [176, 114],
      [122, 108],
      [140, 106],
      [158, 108],
    ] as const)
      beams += `M${bx} ${by}l-6 2.6`;
    m += a.p.line(beams, '#3a2418', 2.8) + a.p.line(beams, '#9a6a40', 1.7);
    // Snow along the ledges.
    m += a.p.line(
      `M${x0 - 4} ${yb - 106}q30 -4 60 -1M${f(side(0.1, 77)[0])} ${f(side(0.1, 77)[1])}L${f(side(0.98, 77)[0])} ${f(side(0.98, 77)[1])}`,
      '#ffffff',
      2,
      0.95,
    );
    let front = a.p.shape(`M${L} 214Q90 206 180 211Q300 216 ${R} 208V${B}H${L}Z`, '#f4f6f6', {
      line: false,
    });
    front += strokes(
      a,
      [
        [40, 226, 110, 224],
        [150, 233, 230, 234],
        [270, 224, 350, 226],
      ],
      '#c3d0d8',
      1.4,
      0.8,
    );
    front += way(a, 142, 208, 10, 176, 30, '#d9d2c4');
    front += horse(a.p, 296, 228, 27, '#8a5a34', {
      flip: true,
      cloth: '#2e6c70',
      rider: { cloth: '#a8352b', skin: '#d0a070', head: 'fur', trim: '#5a3a24' },
    });
    front += camel(a.p, 60, 232, 30, { load: '#a8352b' });
    front += folk(a, [
      [138, 217, 20, 0, { head: 'fur', pose: 'bow' }],
      [152, 218, 20, 3, { head: 'fur', pose: 'offer', flip: true }],
      [104, 232, 24, 1, { head: 'fur', pose: 'staff', flip: true }],
      [184, 230, 23, 4, { head: 'fur', pose: 'staff', flip: true }],
      [246, 230, 23, 2, { head: 'veil', trim: '#efe6d2', pose: 'offer', flip: true }],
      [342, 214, 18, 0, { head: 'fur' }],
    ]);
    let flakes = '';
    for (let i = 0; i < 90; i++)
      flakes += `<circle cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, T, B))}" r="${f(rnd(a, 0.5, 1.2))}" fill="#ffffff" opacity="0.85"/>`;
    return {
      back,
      main: m,
      front: front + flakes,
      box: [66, 68, 338, 208],
      tear: [110, 68, 322, 200],
    };
  },
};

export const CENTRAL_ASIA_ART: Readonly<Record<string, MonumentArt>> = {
  bamiyan_buddhas: bamiyan,
  herat_musalla: heratMusalla,
  jokhang,
  kalyan_minaret: kalyan,
  minaret_of_jam: minaretOfJam,
  mogao_caves: mogao,
  ulugh_beg_observatory: ulughBeg,
  yasawi_mausoleum: yasawi,
};
