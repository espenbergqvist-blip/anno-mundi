/**
 * Emblems and shields of the unit pictures. A shield is drawn round its own middle (0, 0), about
 * 19 wide; emblems fit a circle of the given radius.
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK, PIGMENT as P, type Ink } from './ink.ts';

/** Painted devices; drawn for radius 6 and scaled. */
const EM: Record<string, (k: Ink, c: string) => string> = {
  cross: (k, c) => k.s('M-1.5-6H1.5V-1.5H6V1.5H1.5V6H-1.5V1.5H-6V-1.5H-1.5Z', c),
  bigcross: (k, c) => k.q('M-1.8-20H1.8V-1.8H20V1.8H1.8V30H-1.8V1.8H-20V-1.8H-1.8Z', c),
  patty: (k, c) => k.s('M-3-6H3L1-1L6-3V3L1 1L3 6H-3L-1 1L-6 3V-3L-1-1Z', c),
  sword: (k, c) =>
    k.s(
      'M-1-3.4L-2-6L0-7L2-6L1-3.4L4.6-4.4L5.6-2.4L4.6-.6L1-1.4L.8 4L0 7.4L-.8 4L-1-1.4L-4.6-.6L-5.6-2.4L-4.6-4.4Z',
      c,
    ),
  saltire: (k, c) => k.l('M-5-5L5 5M5-5L-5 5', c, 2.6),
  chevron: (k, c) => k.l('M-6 3.4L0-2.6L6 3.4', c, 2.8),
  bars: (k, c) => k.q('M-14-6H14V-3H-14ZM-14 0H14V3H-14ZM-14 6H14V9H-14Z', c),
  pales: (k, c) => k.q('M-6-20H-3V30H-6ZM0-20H3V30H0ZM6-20H9V30H6Z', c),
  bend: (k, c) => k.l('M-10-10L10 10', c, 3.6),
  chief: (k, c) => k.q('M-14-14H14V-4H-14Z', c),
  half: (k, c) => k.q('M0-20H16V30H0Z', c),
  quarter: (k, c) => k.q('M0-20H16V0H0ZM-16 0H0V30H-16Z', c),
  chequy: (k, c) =>
    k.q(
      'M-9-9H-4.5V-4.5H-9ZM0-9H4.5V-4.5H0ZM-4.5-4.5H0V0H-4.5ZM4.5-4.5H9V0H4.5ZM-9 0H-4.5V4.5H-9ZM0 0H4.5V4.5H0ZM-4.5 4.5H0V9H-4.5ZM4.5 4.5H9V9H4.5Z',
      c,
    ),
  lozenge: (k, c) => k.s('M0-6L4.4 0L0 6L-4.4 0Z', c),
  lily: (k, c) =>
    k.s(
      'M0-6.4C2.4-3 1.8-1 .8 1C2-2 6-3 5.8 0C5.4 2 3.4 2 2 2L1.4 5.6H-1.4L-2 2C-3.4 2-5.4 2-5.8 0C-6-3-2-2-.8 1C-1.8-1-2.4-3 0-6.4Z',
      c,
    ),
  lion: (k, c) =>
    k.s(
      'M-5 5L-3 1L-5-2L-3-5.6L0-6L3-5L1.4-3L5-3.6L2.4-.6L5 1L2 2L3.6 5.6L.4 3.6L-1.6 6L-2 3ZM-5-3L-7-6L-5.6-6.6Z',
      c,
    ),
  eagle: (k, c) =>
    k.s(
      'M0-6.4L1.6-4.4L1-2.6L6-5.4L5.6 1L2.4 1.6L3 5.6L0 3.6L-3 5.6L-2.4 1.6L-5.6 1L-6-5.4L-1-2.6L-1.6-4.4Z',
      c,
    ),
  raven: (k, c) => k.s('M-6-1L-3-4.6L0-3L6-5L3 0L5 4L0 2.4L-4 4L-3 .6Z', c),
  tower: (k, c) =>
    k.s('M-4-5.6H-2V-4H-1V-5.6H1V-4H2V-5.6H4V-2.4H3V5.6H1.4V2Q0 .6-1.4 2V5.6H-3V-2.4H-4Z', c),
  crescent: (k, c) =>
    k.s('M3-5C-3-6.4-7-1-4 3.4C-2 6 2 6.4 4.6 4C.6 4-1.6 1.6-1.4-1C-1-3.4 .8-4.6 3-5Z', c),
  star: (k, c) => k.s('M0-6L1.6-2H6L2.6 .8L3.8 5.2L0 2.6L-3.8 5.2L-2.6 .8L-6-2H-1.6Z', c),
  star8: (k, c) =>
    k.s(
      'M0-6L1.4-3.4L4.2-4.2L3.4-1.4L6 0L3.4 1.4L4.2 4.2L1.4 3.4L0 6L-1.4 3.4L-4.2 4.2L-3.4 1.4L-6 0L-3.4-1.4L-4.2-4.2L-1.4-3.4Z',
      c,
    ),
  sun: (k, c) =>
    k.l('M0-6.6V6.6M-6.6 0H6.6M-4.6-4.6L4.6 4.6M4.6-4.6L-4.6 4.6', c, 1.2) + k.c(0, 0, 3, c),
  wheel: (k, c) =>
    k.l(
      'M0-5.4V5.4M-5.4 0H5.4M-3.8-3.8L3.8 3.8M3.8-3.8L-3.8 3.8M5.4 0A5.4 5.4 0 1 1-5.4 0A5.4 5.4 0 1 1 5.4 0',
      c,
      1.1,
    ),
  swirl: (k, c) => k.l('M0 0Q3-5 0-9.4M0 0Q6 1 9 4.6M0 0Q-5 4-9 3', c, 2.4),
  swirl6: (k, c) =>
    k.l(
      'M0 0Q4-3 3-8.6M0 0Q5 2 9 0M0 0Q1 5 6 7.4M0 0Q-4 4-3 9M0 0Q-5-2-9 0M0 0Q-1-5-6-7.4',
      c,
      1.8,
    ),
  spiral: (k, c) => k.l('M0 0Q2-2 3 1T-1 4T-5 0T0-6T7 1', c, 1.6),
  rings: (k, c) =>
    k.l('M4 0A4 4 0 1 1-4 0A4 4 0 1 1 4 0M7.4 0A7.4 7.4 0 1 1-7.4 0A7.4 7.4 0 1 1 7.4 0', c, 1.3),
  fret: (k, c) => k.l('M-7 5H-3V1H1V-3H5V-7M-1 5H5V1', c, 1.6),
  zig: (k, c) => k.l('M-9-2L-6-5L-3-2L0-5L3-2L6-5L9-2M-9 4L-6 1L-3 4L0 1L3 4L6 1L9 4', c, 1.5),
  dots: (k, c) =>
    k.dot(-4, -4, 1.4, c) +
    k.dot(4, -4, 1.4, c) +
    k.dot(0, 0, 1.4, c) +
    k.dot(-4, 4, 1.4, c) +
    k.dot(4, 4, 1.4, c),
  bosses: (k, c) =>
    k.c(-3.6, -3.6, 1.6, c) +
    k.c(3.6, -3.6, 1.6, c) +
    k.c(-3.6, 3.6, 1.6, c) +
    k.c(3.6, 3.6, 1.6, c),
  lotus: (k, c) =>
    k.s(
      'M0-5.6Q3-2 0 3Q-3-2 0-5.6ZM-1 3Q-6 1-5.6-3.4Q-2-2-1 3ZM1 3Q6 1 5.6-3.4Q2-2 1 3ZM-5 4H5L3 6H-3Z',
      c,
    ),
  flame: (k, c) => k.s('M0-6.4C1-3 5-1 4 3C3 6-3 6-4 3C-5 0-2-1-2-3C-1-2 0-3 0-6.4Z', c),
  tree: (k, c) => k.s('M-.8 6V1.6H-5L-1.6-1.4H-3.6L0-6.4L3.6-1.4H1.6L5 1.6H.8V6Z', c),
  key: (k, c) => k.l('M0-1V6H3M0 3.4H2.4M0-1A2.4 2.4 0 1 0-.1-1', c, 1.6),
  cup: (k, c) => k.s('M-3.6-5H3.6Q3.6 0 .8 1V4L3 5.6H-3L-.8 4V1Q-3.6 0-3.6-5Z', c),
  tiger: (k, c) =>
    k.l('M-5-5Q-2-3-5-1M5-5Q2-3 5-1M-1.6-6L0-3.6L1.6-6M-5 3Q-2 3-3.6 6M5 3Q2 3 3.6 6', c, 1.4) +
    k.dot(-2.4, -0.6, 1.2, c) +
    k.dot(2.4, -0.6, 1.2, c) +
    k.l('M-2 2.6Q0 4.4 2 2.6', c, 1.4),
  comma3: (k, c) =>
    k.s(
      'M0-.6C-3-1-3.4-5.4 0-6C3-6 3.6-2.6 1.4-2C2-3.6 .4-4 0-.6ZM.6 .4C2.6-2 6.6 0 5.4 3.4C4 6 1 5 1.4 2.8C2.8 3.8 3.6 2 .6 .4ZM-.6 .4C.4 3.4-3.2 6-5.4 3.6C-7 1-4.4-1-3 1C-4.6 1.6-3.4 3-.6 .4Z',
      c,
    ),
  bar1: (k, c) => k.l('M-5.4 0A5.4 5.4 0 1 1 5.4 0A5.4 5.4 0 1 1-5.4 0M-4.4 0H4.4', c, 1.8),
  bars2: (k, c) => k.l('M-6-1.6H6M-6 1.8H6M0-6A6 6 0 1 0 .1-6', c, 1.4),
  leaf3: (k, c) =>
    k.s(
      'M0 0C-3-2-2-6 0-6.4C2-6 3-2 0 0C2-2 6-1 5.6 2.4C4.6 5 1 3 0 0C-1 3-4.6 5-5.6 2.4C-6-1-2-2 0 0Z',
      c,
    ),
  tamga: (k, c) => k.l('M-4-5V1Q-4 5 0 5T4 1V-5M0-5V5', c, 1.7),
  fish: (k, c) => k.s('M-6 0Q-1-4.6 3 0L6-3V3L3 0Q-1 4.6-6 0Z', c),
  knot: (k, c) => k.l('M-5 0Q-5-5 0-2T5 0Q5 5 0 2T-5 0M-2-5Q4 0-2 5', c, 1.4),
  studs: (k, c) => {
    let o = '';
    for (const [x, y] of [
      [0, -7],
      [5, -5],
      [7, 0],
      [5, 5],
      [0, 7],
      [-5, 5],
      [-7, 0],
      [-5, -5],
    ] as const)
      o += k.dot(x, y, 0.9, c);
    return o;
  },
  trident: (k, c) => k.l('M0 6V-6M-4-5V-2Q-4 0 0 0T4-2V-5', c, 1.5),
  moonstar: (k, c) =>
    k.s('M1-5C-4-5-6 0-3.4 3.4C-1.4 5.6 2 5 3.4 3C0 3-1.6 1-1.4-1C-1-3.4 0-4.4 1-5Z', c) +
    k.dot(3, -1, 1.5, c),
  hand: (k, c) => k.l('M-3 5V-2M-1-5V3M1-5.4V3M3-4V4M-3 0Q-5-1-5.6-3', c, 1.6),
  waves: (k, c) =>
    k.l('M-8-3Q-6-6-4-3T0-3T4-3T8-3M-8 1Q-6-2-4 1T0 1T4 1T8 1M-8 5Q-6 2-4 5T0 5T4 5T8 5', c, 1.2),
};
export const EMBLEMS = Object.keys(EM);

export function emblem(k: Ink, name: string, c: string, r = 6): string {
  const fn = EM[name];
  if (!fn) return '';
  const s = Math.round((r / 6) * 100) / 100;
  return s === 1 ? fn(k, c) : `<g transform="scale(${s})">${fn(k, c)}</g>`;
}

interface Shield {
  a: string;
  b: string;
  draw: (k: Ink, a: string, b: string, em: string) => string;
}
const circle = (r: number) => `M${r} 0A${r} ${r} 0 1 1-${r} 0A${r} ${r} 0 1 1 ${r} 0Z`;
/** A field with a device painted inside its outline. */
const field = (k: Ink, d: string, a: string, b: string, em: string, r = 6, y = 0): string =>
  k.p(d, a) +
  (em
    ? k.clip(d, `<g transform="translate(0 ${y})" stroke-width=".6">${emblem(k, em, b, r)}</g>`) +
      k.l(d)
    : '');
const S = (a: string, b: string, draw: Shield['draw']): Shield => ({
  a: P[a] ?? a,
  b: P[b] ?? b,
  draw,
});

export const SHIELDS: Record<string, Shield> = {
  round: S(
    'red',
    'white',
    (k, a, b, em) =>
      field(k, circle(10), a, b, em, 7) + k.l(circle(9.8), P.iron, 1) + k.c(0, 0, 3, P.steel!),
  ),
  roundplain: S(
    'red',
    'white',
    (k, a, b, em) => field(k, circle(10), a, b, em, 7) + k.l(circle(8.6), b, 0.9),
  ),
  buckler: S(
    'steel',
    'gold',
    (k, a, b, em) =>
      k.p(circle(6.6), a) +
      k.l(circle(4.6), INK, 0.6) +
      (em ? emblem(k, em, b, 3.6) : k.c(0, 0, 2.2, b)),
  ),
  kite: S('red', 'white', (k, a, b, em) =>
    field(
      k,
      'M0-13C8-13 9.6-8 9.4-3C9 8 4 18 0 24C-4 18-9 8-9.4-3C-9.6-8-8-13 0-13Z',
      a,
      b,
      em,
      7,
      -2,
    ),
  ),
  heater: S('red', 'white', (k, a, b, em) =>
    field(k, 'M-9.6-10H9.6V-1C9.6 7 5 12 0 15C-5 12-9.6 7-9.6-1Z', a, b, em, 7, 0),
  ),
  oval: S(
    'red',
    'white',
    (k, a, b, em) =>
      field(k, 'M0-14C7-14 9.6-6 9.6 0S7 14 0 14S-9.6 6-9.6 0S-7-14 0-14Z', a, b, em, 7) +
      k.c(0, 0, 2.6, P.steel!),
  ),
  pavise: S(
    'white',
    'red',
    (k, a, b, em) =>
      field(k, 'M-10-12Q0-16 10-12V24H-10Z', a, b, em, 7, -1) +
      k.l('M-2.6-13.6V24M2.6-13.6V24', INK, 0.7),
  ),
  paviserow: S(
    'red',
    'gold',
    (k, a, b, em) =>
      field(k, 'M-10-12Q0-16 10-12V24H-10Z', a, b, em, 7, -1) +
      k.l('M-7.6-10.6Q0-13.4 7.6-10.6V21.6H-7.6Z', b, 1.1),
  ),
  tarch: S('red', 'white', (k, a, b, em) =>
    field(k, 'M-9-10Q-4-12 1-10Q3-7 6-11L10-13Q8 4 9 9Q2 14-7 12Q-10 2-9-10Z', a, b, em, 6, 1),
  ),
  bouche: S('white', 'red', (k, a, b, em) =>
    field(k, 'M-9.6-9Q-8-5-5-7Q-5-10-3-10.4Q3-9 9.6-10.4V2Q8 10 0 14Q-8 10-9.6 2Z', a, b, em, 6, 1),
  ),
  wing: S('red', 'black', (k, a, b, em) =>
    field(k, 'M-9 12L-9-7Q0-9 10-17Q9 2 9 12Q0 15-9 12Z', a, b, em, 6, 2),
  ),
  ridge: S(
    'red',
    'white',
    (k, a, b, em) =>
      field(k, 'M-9.6-11Q-5-13-3-13.6Q0-17 3-13.6Q5-13 9.6-11V16H-9.6Z', a, b, em, 6.4, 0) +
      k.s('M-2.6-13.6Q0-17 2.6-13.6V16H-2.6Z', lighten(a, 0.25)),
  ),
  rect: S(
    'brown',
    'white',
    (k, a, b, em) =>
      field(k, 'M-9-13H9V20H-9Z', a, b, em, 6.6, 0) + k.l('M-9-9.6H9M-9 16.6H9', b, 1),
  ),
  tiger: S('ochre', 'red', (k, a, b) => {
    const d = 'M-9-11Q0-15 9-11V18Q0 21-9 18Z';
    return (
      k.p(d, a) +
      emblem(k, 'tiger', INK, 7.6) +
      k.l('M-7.4-9.4Q0-12.6 7.4-9.4V16.4Q0 19-7.4 16.4Z', b, 1.4)
    );
  }),
  rattan: S(
    'tan',
    'red',
    (k, a, b, em) =>
      k.p(circle(10), a) +
      k.l(`${circle(7.6)}${circle(5)}`, darken(a, 0.4), 0.8) +
      (em ? emblem(k, em, b, 4.6) : k.c(0, 0, 2.6, b)),
  ),
  tate: S(
    'tan',
    'black',
    (k, a, b, em) =>
      k.p('M-10-14H10V26H-10Z', a) +
      k.l('M-3.4-14V26M3.4-14V26', INK, 0.6) +
      k.q('M-10-14H10V-10H-10ZM-10 12H10V15H-10Z', b) +
      (em ? emblem(k, em, b, 6) : ''),
  ),
  arched: S(
    'red',
    'gold',
    (k, a, b, em) =>
      field(k, 'M-8-6Q-8-15 0-17Q8-15 8-6V24H-8Z', a, b, em, 5.4, -2) +
      k.l('M-5.8-5Q-5.8-12.6 0-14.4Q5.8-12.6 5.8-5V22H-5.8Z', b, 1),
  ),
  leafshield: S(
    'brown',
    'white',
    (k, a, b, em) =>
      field(k, 'M0-18Q8-6 7 4T0 24Q-6 12-7 4T0-18Z', a, b, em, 5, 0) + k.l('M0-17V23', b, 1),
  ),
  dhal: S(
    'dark',
    'gold',
    (k, a, b, em) =>
      k.p(circle(9.6), a) + k.l(circle(7.8), b, 0.8) + emblem(k, em || 'bosses', b, em ? 5 : 6),
  ),
  studded: S(
    'hide',
    'gold',
    (k, a, b, em) =>
      k.p(circle(10), a) +
      emblem(k, 'studs', b, 6.6) +
      (em ? emblem(k, em, b, 4.6) : k.c(0, 0, 3, b)),
  ),
  hide: S(
    'hide',
    'white',
    (k, a, b, em) =>
      field(k, circle(10), a, b, em, 6) +
      k.l('M-6-6Q-2-8 2-7.6M-7 3Q-6 6-3 7.4', darken(a, 0.4), 0.8) +
      k.c(0, 0, 2, darken(a, 0.3)),
  ),
  wicker: S(
    'ochre',
    'red',
    (k, a, b) =>
      k.p(circle(10), a) +
      k.l(circle(7.6), b, 1.6) +
      k.l(circle(5), P.teal, 1.4) +
      k.c(0, 0, 2.8, P.steel!),
  ),
  tall: S(
    'hide',
    'white',
    (k, a, b, em) =>
      field(k, 'M0-17C7-14 9-6 9 3S6 22 0 25S-9 12-9 3S-7-14 0-17Z', a, b, em, 6, 2) +
      k.l('M0-20V27', P.wood, 1.4),
  ),
  tallspot: S(
    'white',
    'dark',
    (k, a, b) =>
      k.p('M0-17C7-14 9-6 9 3S6 22 0 25S-9 12-9 3S-7-14 0-17Z', a) +
      k.q(
        'M-7-6Q-3-10-1-5T-5 1ZM2 4Q7 2 7 8T2 12ZM-6 10Q-3 8-2 13T-5 16ZM2-10Q5-11 5.6-6T2-4Z',
        b,
      ) +
      k.l('M0-20V27', P.wood, 1.4),
  ),
  ambatch: S(
    'linen',
    'brown',
    (k, a, b) =>
      k.p('M-8-14L0-17L8-14L9.4 24H-9.4Z', a) +
      k.l('M-4-15.4V24M0-17V24M4-15.4V24', INK, 0.6) +
      k.l('M-8.4-6H8.4M-9 6H9M-9.2 17H9.2', b, 1.7),
  ),
  lamt: S(
    'white',
    'red',
    (k, a, b, em) =>
      k.p(circle(12), a) +
      k.l('M0-12V12M-12 0H12', darken(a, 0.25), 0.8) +
      (em ? emblem(k, em, b, 5) : k.c(0, 0, 2.6, b)) +
      k.l('M-4 11.4L-5 17M4 11.4L5 17', b, 1.8),
  ),
  adarga: S(
    'hide',
    'red',
    (k, a, b, em) =>
      field(
        k,
        'M0-10C3-14 11-12 11-4C11 4 6 11 0 11S-11 4-11-4C-11-12-3-14 0-10Z',
        a,
        b,
        em,
        5,
        0,
      ) + k.l('M-2 11L-3 16M2 11L3 16', b, 1.7),
  ),
  sipar: S(
    'steel',
    'gold',
    (k, a, b, em) => k.p(circle(9.6), a) + k.l(circle(7), b, 1) + emblem(k, em || 'star8', b, 4.6),
  ),
  daylam: S('red', 'gold', (k, a, b, em) =>
    field(k, 'M-7-15Q0-18 7-15L9 0L7 21Q0 24-7 21L-9 0Z', a, b, em || 'zig', 6, 1),
  ),
  chimalli: S('sky', 'red', (k, a, b, em) => {
    let f = '';
    for (let i = -3; i <= 3; i++) f += `M${i * 2.6} ${8 + (3 - Math.abs(i)) * 0.6}v7`;
    return (
      k.l(f, INK, 3) +
      k.l(f, P.white, 1.8) +
      field(k, circle(9.4), a, b, em || 'fret', 6) +
      k.l(circle(8.6), P.gold, 1.2)
    );
  }),
  smallround: S(
    'red',
    'white',
    (k, a, b, em) =>
      field(k, circle(7.4), a, b, em || 'rings', 5) + k.l('M-5 6L-7 11M0 7.4V13M5 6L7 11', b, 1.6),
  ),
  matshield: S(
    'ochre',
    'red',
    (k, a, b, em) =>
      k.p('M-8-12H8V18Q0 21-8 18Z', a) +
      k.tex('M-8-12H8V18Q0 21-8 18Z', 'weave') +
      (em ? emblem(k, em, b, 5) : '') +
      k.l('M-8-8H8M-8 14H8', b, 1.6),
  ),
  square: S(
    'white',
    'red',
    (k, a, b, em) =>
      field(k, 'M-8.6-9H8.6V7H-8.6Z', a, b, em || 'zig', 6, -1) +
      k.p('M-7 7H7L5 18H-5Z', b) +
      k.l('M-5 10H5M-4.6 13H4.6', a, 1),
  ),
  andround: S(
    'ochre',
    'red',
    (k, a, b, em) =>
      field(k, circle(7.6), a, b, em || 'star8', 5) +
      k.p('M-5.4 6H5.4L4 16H-4Z', b) +
      k.l('M-2 8V15M2 8V15', a, 1),
  ),
  woven: S(
    'tan',
    'black',
    (k, a, b) =>
      k.p('M-7.6-12Q0-15 7.6-12L6.6 14Q0 17-6.6 14Z', a) +
      k.tex('M-7.6-12Q0-15 7.6-12L6.6 14Q0 17-6.6 14Z', 'weave') +
      k.l('M-7.6-6H7.6M-7 6H7', b, 1.8),
  ),
  bark: S(
    'brown',
    'white',
    (k, a, b) =>
      k.p('M-6.4-13L6.4-13L8 0L6.4 16H-6.4L-8 0Z', a) +
      k.l('M-5-8L0-4L5-8M-6 0L0 4L6 0M-5 8L0 12L5 8', b, 1.4),
  ),
  pelta: S(
    'red',
    'gold',
    (k, a, b, em) =>
      field(k, 'M0-9Q5-14 10-9Q12 2 0 13Q-12 2-10-9Q-5-14 0-9Z', a, b, em, 5, 0) +
      k.l('M0-9V12', b, 1),
  ),
};
