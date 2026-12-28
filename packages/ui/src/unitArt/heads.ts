/**
 * Heads of the unit pictures: faces, hair, and headgear of the world, 1000–1500. The head is an
 * oval round (0, 0), 14 wide and 18 high; headgear sits from about y = -2 upwards.
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK, PIGMENT as P, type Ink, type Paint } from './ink.ts';

const HEAD = 'M-6.7-1C-6.9 5-3.6 8.8 0 9C3.6 8.8 6.9 5 6.7-1C6.7-6 3.6-9 0-9S-6.7-6-6.7-1Z';
/** A curtain round the face, from the rim of a helmet to the shoulders. */
const CURTAIN =
  'M-7.8-2C-8.8 4-10.5 10-12.5 14C-5 18 5 18 12.5 14C10.5 10 8.8 4 7.8-2L5.6-2C6 4 4 8.4 0 8.6C-4 8.4-6 4-5.6-2Z';
const DOME = 'M-7.9-1.6C-8.1-8-4.4-11.6 0-11.6S8.1-8 7.9-1.6Z';
const CONE = 'M-7.9-1.6C-7.7-7-3-11 0-16C3-11 7.7-7 7.9-1.6Z';
const BAND = 'M-8.3-4C-4-5.6 4-5.6 8.3-4V-1.2C4-2.8-4-2.8-8.3-1.2Z';
const WRAP = 'M-9-2C-10.5-8-5-12.6 0-12.4S10.5-8 9-2C5-4.4-5-4.4-9-2Z';

export interface FaceLook {
  skin: string;
  hair: string;
  /** beard, longbeard, moustache, goatee, stubble, long, braids, curls, bald, lock, crop, paint, ink */
  marks: readonly string[];
  paint: string;
}

const HAIR: Record<string, string> = {
  crop: 'M-7 .5C-8.2-6-5-10.4 0-10.4S8.2-6 7 .5C6.2-3 5-5 3-5.8C0-4.8-4-5.2-5.6-3.6C-6.4-2.4-6.6-1-7 .5Z',
  curls:
    'M-7.4 1C-9.6 0-9.6-3-8.2-4.4C-9-7-6.6-9.4-4.6-9.2C-3.6-11.6-.6-11.6 .6-10.4C2.4-12 5.4-10.8 5.6-8.8C8-8.4 9-5.8 8-4.2C9.6-2.4 9 .4 7.4 1C6.6-2.6 5-5 0-5S-6.6-2.6-7.4 1Z',
  lock: 'M-7 1C-8.6 5-8.4 9-7.2 11C-6 9-6-1-6.6-4ZM7 1C8.6 5 8.4 9 7.2 11C6 9 6-1 6.6-4ZM-3-9.6Q0-7 3-9.6Q0-11.4-3-9.6Z',
};

export function face(k: Ink, l: FaceLook, hair: boolean): string {
  const has = (m: string) => l.marks.includes(m);
  const h = l.hair;
  let o = k.p(HEAD, l.skin);
  if (has('stubble')) o += k.q('M-6 3C-5 7.4-2 8.8 0 8.8S5 7.4 6 3C3 4.4-3 4.4-6 3Z', h, 0.35);
  if (has('paint') && !has('brow')) o += k.q('M-6.4.6H6.4V3H-6.4Z', l.paint, 0.85);
  if (has('stripe')) o += k.q('M-1-8.6H1V.4H-1ZM-1.2 6H1.2V8.8H-1.2Z', l.paint, 0.85);
  if (has('brow')) o += k.l('M-4-5.6H4M-3-4H3', l.paint, 0.9);
  if (has('ink'))
    o += k.l('M-5.4 2.4Q-3.6 3-3.4 5.6M5.4 2.4Q3.6 3 3.4 5.6M-1.4 7H1.4', '#2a3a48', 0.8);
  o += k.l('M-4.5-2.2Q-2.8-3.2-1.4-2.2M4.5-2.2Q2.8-3.2 1.4-2.2', darken(h, 0.2), 1);
  o += k.dot(-2.8, 0.1, 0.95, INK) + k.dot(2.8, 0.1, 0.95, INK);
  o += k.l('M.2.6L-.9 3.3H.7', darken(l.skin, 0.45), 0.7);
  if (has('beard'))
    o += k.s('M-6.6 0C-6.8 7-3.8 10.6 0 10.8S6.8 7 6.6 0C5.4 3.6 3.4 4 0 3.9S-5.4 3.6-6.6 0Z', h);
  else if (has('longbeard'))
    o += k.s('M-6.6 0C-7 8-3.6 15 0 16.6S7 8 6.6 0C5.4 3.6 3.4 4 0 3.9S-5.4 3.6-6.6 0Z', h);
  else if (has('goatee')) o += k.s('M-2.4 6.4Q0 5.8 2.4 6.4Q2 11 0 12Q-2 11-2.4 6.4Z', h);
  if (has('moustache'))
    o += k.s('M0 3.9Q-3 3.4-4.8 6Q-2.4 6.2 0 5.1Q2.4 6.2 4.8 6Q3 3.4 0 3.9Z', h);
  if (has('droop')) o += k.l('M-.4 4.4Q-3.6 4-4 9M.4 4.4Q3.6 4 4 9', h, 1.3);
  o += k.l('M-1.6 5.9Q0 6.5 1.6 5.9', '#6a2f28', 0.8);
  if (hair && !has('bald'))
    o += k.s(HAIR[has('curls') ? 'curls' : has('lock') ? 'lock' : 'crop']!, h);
  return o;
}

/** Hair falling behind the neck. */
export function hairBack(k: Ink, l: FaceLook): string {
  if (l.marks.includes('long'))
    return k.s('M-7.2-4C-10.4 3-10.4 12-9 16H9C10.4 12 10.4 3 7.2-4Z', l.hair);
  if (l.marks.includes('braids'))
    return (
      k.limb('M-7.4 0Q-9.6 8-9 19', l.hair, 2.4) +
      k.limb('M7.4 0Q9.6 8 9 19', l.hair, 2.4) +
      k.l('M-10.4 7h2.6M-10.6 11h2.8M-10.4 15h2.8M7.8 7h2.6M7.8 11h2.8M7.6 15h2.8', INK, 0.5)
    );
  return '';
}

export interface Head {
  a: string;
  b: string;
  front: Paint;
  back?: Paint;
  /** Hair shows under it. */
  hair?: boolean;
  /** Where a plume or finial stands. */
  top?: number;
}
const H = (a: string, b: string, front: Paint, o: Partial<Head> = {}): Head => ({
  a: P[a] ?? a,
  b: P[b] ?? b,
  front,
  ...o,
});

/** Feathers standing in a fan: count, spread in degrees, length, base height. */
function fan(n: number, spread: number, len: number, y: number, a: string, b: string): string {
  let o = '';
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? (i / (n - 1) - 0.5) * spread : 0;
    o += `<path transform="translate(0 ${y}) rotate(${Math.round(t)})" d="M0 0C-2.4 ${-len * 0.4}-2 ${-len * 0.8} 0 ${-len}C2 ${-len * 0.8} 2.4 ${-len * 0.4} 0 0Z" fill="${i % 2 ? b : a}"/>`;
  }
  return o;
}
const ribs = (k: Ink) => k.l('M0-11.6V-2M-5-10Q-6-6-5.6-3M5-10Q6-6 5.6-3', INK, 0.7);
const nasal = (k: Ink, c: string) => k.s('M-1.1-3H1.1V3.8H-1.1Z', c);

export const HEADS: Record<string, Head> = {
  // --- bare heads and bands -----------------------------------------------------------------
  hair: H('brown', 'brown', () => '', { hair: true, top: -10 }),
  band: H('red', 'gold', (k, a) => k.s('M-7.2-4.4Q0-6.6 7.2-4.4V-2.2Q0-4.4-7.2-2.2Z', a), {
    hair: true,
    top: -10,
  }),
  knotband: H(
    'red',
    'white',
    (k, a) =>
      k.s('M6.8-4L12-7.4L11.4-3.6L13.4-1Z', a) +
      k.s('M-7.2-5.2Q0-7.4 7.2-5.2V-2.2Q0-4.4-7.2-2.2Z', a),
    { hair: true, top: -10 },
  ),
  bun: H('black', 'red', (k, a, b) => k.c(0, -12, 3.4, a) + k.s('M-3-10H3V-8.4H-3Z', b), {
    hair: true,
    top: -15,
  }),
  sidebun: H('black', 'gold', (k, a, b) => k.c(7.4, -7, 3.6, a) + k.l('M-7-4Q0-6.6 7-4', b, 1.3), {
    hair: true,
    top: -10,
  }),
  gelung: H(
    'black',
    'gold',
    (k, a, b) =>
      k.s('M-3-9C-3-15 5-17 7-12.6C5-13.4 3.4-12 3-9Z', a) +
      k.s('M-7.4-5.6Q0-9.6 7.4-5.6V-3Q0-6-7.4-3Z', b),
    { hair: true, top: -15 },
  ),
  topknot: H(
    'black',
    'white',
    (k, a, b) => k.s('M-2-9L-3-15.6Q0-18 3-15.6L2-9Z', a) + k.s('M-2.4-10.6H2.4V-9H-2.4Z', b),
    {
      hair: true,
      top: -16,
    },
  ),
  combs: H(
    'black',
    'bone',
    (k, a, b) =>
      k.c(0, -11.4, 3, a) + k.s('M2-13L7-18Q9-15 6-10Z', b) + k.l('M4-13l3-3M5-11.6l2.4-2.6'),
    { hair: true, top: -14 },
  ),
  tonsure: H('brown', 'brown', (k, a) =>
    k.s('M-7 0C-8-5-6-8-4.6-8.4Q0-5.6 4.6-8.4C6-8 8-5 7 0Q0-6-7 0Z', a),
  ),
  roach: H(
    'red',
    'black',
    (k, a, b) =>
      k.s('M-2.6-7Q-4.6-16 0-18.6Q4.6-16 2.6-7Z', a) +
      k.l('M0-17V-7M-1.8-14.6L-1.2-7M1.8-14.6L1.2-7', b, 0.8),
    { top: -18 },
  ),
  mohawkfeather: H(
    'white',
    'red',
    (k, a, b) =>
      k.s('M-1.6-8Q-3-14 0-15.4Q3-14 1.6-8Z', '#3a2a22') +
      k.s('M2-10L9-19Q10.6-15 5-9Z', a) +
      k.dot(8, -16, 1, b),
    { top: -15 },
  ),
  feathers2: H(
    'white',
    'black',
    (k, a, b) => fan(2, 40, 11, -8, a, b) + k.s('M-7-4.8Q0-7 7-4.8V-3Q0-5-7-3Z', b),
    {
      hair: true,
    },
  ),
  feathercrown: H(
    'red',
    'saffron',
    (k, a, b) => fan(9, 150, 11, -5, a, b) + k.s('M-7.2-5.2Q0-7.6 7.2-5.2V-2.4Q0-4.6-7.2-2.4Z', b),
    { hair: true, top: -16 },
  ),
  feathertall: H(
    'jade',
    'red',
    (k, a, b) => k.s('M-7.2-6Q0-9 7.2-6V-2.4Q0-4.6-7.2-2.4Z', b) + k.dot(0, -5, 1.4, P.gold!),
    { back: (k, a, b) => fan(9, 130, 17, -4, a, b), hair: true, top: -19 },
  ),
  featherside: H(
    'white',
    'red',
    (k, a, b) =>
      k.s('M4-7C8-12 9-17 13-18C14-13 11-8 6-5Z', a) +
      k.l('M5-6L12-16', INK, 0.5) +
      k.s('M-7-5Q0-7.4 7-5V-3Q0-5.4-7-3Z', b),
    {
      hair: true,
      top: -10,
    },
  ),
  leafwreath: H(
    'leaf',
    'green',
    (k, a, b) => {
      let o = '';
      for (let i = -3; i <= 3; i++)
        o += `<path transform="translate(${i * 2.3} ${-6.2 + Math.abs(i) * 0.7}) rotate(${i * 18})" d="M0 1.8C-2.4 0-1.6-4 0-5.4C1.6-4 2.4 0 0 1.8Z" fill="${i % 2 ? b : a}"/>`;
      return o;
    },
    { hair: true, top: -11 },
  ),
  tallhair: H(
    'black',
    'white',
    (k, a, b) =>
      k.s('M-6-6C-10-14-5-18 0-18S10-14 6-6Q0-9-6-6Z', a) +
      k.s('M-6.6-6.6Q0-9 6.6-6.6V-4.4Q0-6.8-6.6-4.4Z', b),
    { hair: true, top: -17 },
  ),
  greathair: H(
    'black',
    'bone',
    (k, a, b) =>
      k.s(
        'M-7 1C-12 3-13-4-10.6-7C-10.6-12-5-14 0-14S10.6-12 10.6-7C13-4 12 3 7 1C6.6-3 4-5.4 0-5.4S-6.6-3-7 1Z',
        a,
      ) + k.l('M4-13L9-18', b, 1.4),
    { top: -14 },
  ),
  temilotl: H(
    'black',
    'red',
    (k, a, b) =>
      k.s('M-2.2-8L-3.6-15C-3-19 3-19 3.6-15L2.2-8Z', a) +
      k.s('M-3.2-12.4H3.2V-10H-3.2Z', b) +
      k.s('M3-13L10-17L9-12Z', P.jade!),
    { hair: true, top: -17 },
  ),
  jaguar: H(
    'saffron',
    'white',
    (k, a, b) => {
      const d =
        'M-9.6 3C-11.6-5-10-12-7.4-13.4L-8.4-17.4L-3.6-14.6Q0-16 3.6-14.6L8.4-17.4L7.4-13.4C10-12 11.6-5 9.6 3L7-2Q0-8-7-2Z';
      return (
        k.p(d, a) +
        k.tex(d, 'spot', INK, 0.8) +
        k.dot(-4, -10.4, 1.5, INK) +
        k.dot(4, -10.4, 1.5, INK) +
        k.s('M-1.8-8.6H1.8L0-6.6Z', INK) +
        k.s('M-6.6-3.2L-5.4 1L-4-4.8ZM6.6-3.2L5.4 1L4-4.8Z', b)
      );
    },
    { top: -14 },
  ),
  eagle: H(
    'brown',
    'saffron',
    (k, a, b) =>
      k.p('M-9.4 4C-11.6-6-8-15 0-15.4S11.6-6 9.4 4L7-2Q0-7-7-2Z', a) +
      k.s('M-4.4-7.6Q0-13.6 4.4-7.6Q2.4-6.4 0-1.6Q-2.4-6.4-4.4-7.6Z', b) +
      k.c(-5, -9, 1.7, '#fff') +
      k.c(5, -9, 1.7, '#fff') +
      k.dot(-5, -9, 0.8, INK) +
      k.dot(5, -9, 0.8, INK) +
      k.l('M-7-13L-10-17M0-15.4V-19M7-13L10-17', a, 1.8),
    { top: -16 },
  ),
  coyote: H(
    'grey',
    'white',
    (k, a, b) =>
      k.p(
        'M-8.6 3C-10.4-5-9-10-7-11L-7.6-19L-2.6-13Q0-14 2.6-13L7.6-19L7-11C9-10 10.4-5 8.6 3L6.6-2Q0-7-6.6-2Z',
        a,
      ) +
      k.dot(-3.6, -9, 1.2, INK) +
      k.dot(3.6, -9, 1.2, INK) +
      k.s('M-6-3.6L-5 .4L-3.6-4.8ZM6-3.6L5 .4L3.6-4.8Z', b),
    { top: -14 },
  ),
  conehat: H(
    'red',
    'white',
    (k, a, b) =>
      k.p('M-7.6-3Q0-6 7.6-3L1-19.4H-1Z', a) + k.l('M-5-9Q0-11 5-9M-3-14Q0-15.6 3-14', b, 1.4),
    { hair: true, top: -19 },
  ),
  toltec: H(
    'sky',
    'red',
    (k, a, b) =>
      fan(7, 70, 10, -9, b, P.white!) +
      k.p('M-7.8-2.4L-7-11.6H7L7.8-2.4Q0-5-7.8-2.4Z', a) +
      k.s('M-2.4-8.6H1.4L3.6-7L1.4-5.4H-2.4Z', b),
    { top: -18 },
  ),
  mayawrap: H(
    'white',
    'jade',
    (k, a, b) =>
      k.p(
        'M-8.6-2C-10-5-9-8.6-7-9C-8-12.6-4-14.6-1-13.4C2-16 7-14 7-10C9.6-9 10-5 8.6-2Q0-6-8.6-2Z',
        a,
      ) +
      k.l('M-8.4-5.4Q0-9.4 8.6-5.6M-6.8-9.4Q1-12 7-9.4', INK, 0.7) +
      k.c(0, -7, 2, b),
    { top: -14 },
  ),
  mayatall: H(
    'jade',
    'ochre',
    (k, a, b) =>
      k.s('M-7.4-2.4L-5.6-12Q0-14.4 5.6-12L7.4-2.4Q0-5.4-7.4-2.4Z', b) +
      k.c(0, -8.4, 2.4, a) +
      k.l('M-6.6-5Q0-8 6.6-5', INK, 0.6),
    {
      back: (k, a) =>
        k.s('M-3-10C-4-18 4-20 14-14C10-14 7-12 4-9Z', a) +
        k.s('M-2-11C-9-19-13-15-16-11C-12-12-8-11-4-9Z', a),
      top: -14,
    },
  ),
  // --- the Andes ---------------------------------------------------------------------------
  llautu: H(
    'red',
    'saffron',
    (k, a, b) =>
      k.s('M-7.6-6.4Q0-9.4 7.6-6.4V-2.4Q0-5.4-7.6-2.4Z', a) +
      k.l('M-6.4-6V-3.4M-3.4-7V-4.2M3.4-7V-4.2M6.4-6V-3.4', b, 1) +
      k.s('M-2-6L2-6L1.4-1.8H-1.4Z', b),
    { hair: true, top: -10 },
  ),
  andhelm: H(
    'ochre',
    'red',
    (k, a, b) =>
      k.p(DOME, a) +
      k.l('M-7.6-5Q0-8.6 7.6-5M-5.6-8.6Q0-11 5.6-8.6', INK, 0.7) +
      k.s('M-8.2-3.4Q0-6.4 8.2-3.4V-1Q0-3.8-8.2-1Z', b),
    { top: -11 },
  ),
  fourcorner: H(
    'purple',
    'saffron',
    (k, a, b) =>
      k.p('M-7.6-2.6L-7.8-10.6L-10-14.4L-5.4-12H5.4L10-14.4L7.8-10.6L7.6-2.6Q0-5-7.6-2.6Z', a) +
      k.s('M-4-9.4L0-11.4L4-9.4L0-7.2Z', b) +
      k.l('M-7.4-5Q0-7.4 7.4-5', b, 1.3),
    { top: -12 },
  ),
  chullo: H(
    'red',
    'white',
    (k, a, b) =>
      k.p('M-7.6-2C-7.6-8-3-13 0-14.6C3-13 7.6-8 7.6-2L8.4 5L4.8-2.4Q0-4.4-4.8-2.4L-8.4 5Z', a) +
      k.l('M-6.6-6L-4-8.4L-1.4-6L1.4-8.4L4-6L6.6-8', b, 1.2) +
      k.c(0, -14.6, 1.6, b),
    { top: -15 },
  ),
  lunate: H(
    'gold',
    'red',
    (k, a, b) =>
      k.p('M-9.6-12Q-12-19-9-19.4Q0-9 9-19.4Q12-19 9.6-12Q5-5.4 0-5.4T-9.6-12Z', a) +
      k.s('M-7.4-6Q0-8.6 7.4-6V-2.6Q0-5-7.4-2.6Z', b),
    { hair: true, top: -12 },
  ),
  slingband: H(
    'white',
    'red',
    (k, a, b) => k.l('M-7.4-5L7.4-2.6M-7.4-2.8L7.4-5.2', a, 1.8) + k.l('M7-4Q11 0 10 6', b, 1.4),
    {
      hair: true,
      top: -10,
    },
  ),
  catcap: H(
    'tan',
    'dark',
    (k, a) =>
      k.p(
        'M-8-1.8C-8.6-8-6-11-5-11.6L-6.4-15.4L-2-12.6H2L6.4-15.4L5-11.6C6-11 8.6-8 8-1.8Q0-5-8-1.8Z',
        a,
      ) +
      k.dot(-2.6, -8, 0.9, INK) +
      k.dot(2.6, -8, 0.9, INK),
    { top: -13 },
  ),
  // --- the Pacific and North America --------------------------------------------------------
  mahiole: H(
    'red',
    'saffron',
    (k, a, b) =>
      k.s('M-2.4-9.6Q-3-17 0-18.6Q3-17 2.4-9.6Z', b) +
      k.p(DOME, a) +
      k.s('M-1.6-11.4H1.6V-2.6H-1.6Z', b),
    { top: -18 },
  ),
  tapawrap: H(
    'linen',
    'dark',
    (k, a, b) =>
      k.p('M-8-2C-9.6-9-5-13 0-13S9.6-9 8-2Q0-5-8-2Z', a) +
      k.l('M-7-6L-4-9.6L-1-6L2-9.6L5-6L7.4-8.4', b, 1),
    { top: -13 },
  ),
  tropicplume: H(
    'white',
    'black',
    (k, a, b) =>
      k.c(0, -11, 3, b) + k.l('M0-13Q-3-17-8-18.6M0-13Q0-17 0-19.6M0-13Q3-17 8-18.6', a, 1.5),
    { hair: true, top: -14 },
  ),
  copperplate: H(
    'copper',
    'white',
    (k, a, b) =>
      fan(3, 50, 9, -10, b, a) +
      k.p('M-3.4-5L-5.4-15Q0-12 5.4-15L3.4-5Q0-6.4-3.4-5Z', a) +
      k.c(0, -9.6, 1.4, b),
    { hair: true, top: -15 },
  ),
  // --- caps, hoods and hats -----------------------------------------------------------------
  cap: H('brown', 'red', (k, a) => k.p('M-7.8-2C-8-8-4.4-11.4 0-11.4S8-8 7.8-2Q0-5-7.8-2Z', a), {
    top: -11,
  }),
  feltcap: H(
    'grey',
    'red',
    (k, a) =>
      k.p('M-8.2-2.4L-6-10.6Q0-13 6-10.6L8.2-2.4Q0-5-8.2-2.4Z', a) +
      k.l('M-7.6-4.8Q0-7.4 7.6-4.8', INK, 0.7),
    { top: -12 },
  ),
  phrygian: H(
    'red',
    'gold',
    (k, a, b) =>
      k.p(
        'M-8-2C-8.6-9-5-14 1-15C6-16 9-12 6.4-9.4C5-11 3.6-10.6 4-9.6C6.6-8 8-5 8-2Q0-5-8-2Z',
        a,
      ) + k.l('M-8-3.4Q0-6.4 8-3.4', b, 1.4),
    { top: -15 },
  ),
  hood: H(
    'brown',
    'red',
    (k, a) =>
      k
        .p(
          'M-6-2.4C-7 5-4 9 0 9.4C4 9 7 5 6-2.4C4.6-6-4.6-6-6-2.4ZM0-12.4C-6-12.4-9.6-7-9-1C-9 7-12 11-13.4 14C-5 18.4 5 18.4 13.4 14C12 11 9 7 9-1C9.6-7 6-12.4 0-12.4Z',
          a,
        )
        .replace('<path', '<path fill-rule="evenodd"'),
    { top: -12 },
  ),
  pointhood: H(
    'white',
    'red',
    (k, a) =>
      k
        .p(
          'M-6-2.4C-7 5-4 9 0 9.4C4 9 7 5 6-2.4C4.6-6-4.6-6-6-2.4ZM1-18C-4-13-9.6-8-9-1C-9 7-12 11-13.4 14C-5 18.4 5 18.4 13.4 14C12 11 9 7 9-1C9-8 4-12 1-18Z',
          a,
        )
        .replace('<path', '<path fill-rule="evenodd"'),
    { top: -16 },
  ),
  chaperon: H(
    'red',
    'dark',
    (k, a) =>
      k.s('M6-8Q13-8 13 3L10.4 2Q10-4 6-4Z', a) +
      k.p('M-9.4-3C-11-8-5-9.6-4-12Q3-15 7-10.6Q11-8 9.4-3Q0-6.4-9.4-3Z', a) +
      k.l('M-8.6-5.4Q0-9 8.6-5.4', INK, 0.7),
    { top: -13 },
  ),
  straw: H(
    'saffron',
    'dark',
    (k, a) =>
      k.p('M-13-2.6Q-7-6-5.4-9.6Q0-13.6 5.4-9.6Q7-6 13-2.6Q0-6.6-13-2.6Z', a) +
      k.l('M-8-4.6Q0-7.4 8-4.6M-5.6-8.4Q0-10.4 5.6-8.4', INK, 0.5),
    { top: -12 },
  ),
  nonla: H(
    'linen',
    'dark',
    (k, a) =>
      k.p('M-13.6-1.4L0-14.6L13.6-1.4Q0-5.4-13.6-1.4Z', a) +
      k.l('M-9-5.4Q0-8.4 9-5.4M-4.6-10Q0-11.8 4.6-10', INK, 0.5),
    { top: -14 },
  ),
  jingasa: H(
    'black',
    'gold',
    (k, a, b) => k.p('M-13.6-1.6Q-6-6 0-11Q6-6 13.6-1.6Q0-6-13.6-1.6Z', a) + k.c(0, -6.6, 1.8, b),
    { top: -11 },
  ),
  peakcap: H(
    'leaf',
    'red',
    (k, a, b) =>
      k.p('M-8-2.6C-8-8-4-12.6 0-12.6S8-8 8-2.6L11.4-1.4Q0-6.6-11.4-1.4Z', a) +
      k.s('M3-11L11-19Q11-13 5.4-8.6Z', b),
    { top: -12 },
  ),
  beret: H(
    'red',
    'white',
    (k, a, b) =>
      k.s('M4-9Q6-18 15-17Q12-14 13-10Z', b) +
      k.p('M-13-7Q-9-12.6 0-12.4T13-7Q9-3 0-3.6T-13-7Z', a) +
      k.l('M-9-7.6l3 2M-3-9l2 3.6M4-9l0 3.4M9-8l-1.6 2.6', INK, 0.7),
    { hair: true, top: -12 },
  ),
  eboshi: H(
    'black',
    'white',
    (k, a, b) =>
      k.p('M-6.6-4L-5-14.4Q-1-18 5-15L6.6-4Q0-7-6.6-4Z', a) +
      k.l('M-6.8-3.6Q0-6.4 6.8-3.6', b, 1.4),
    {
      hair: true,
      top: -16,
    },
  ),
  futou: H(
    'black',
    'red',
    (k, a) =>
      k.s('M-7-6.4H-16.4V-4.4H-7ZM7-6.4H16.4V-4.4H7Z', a) +
      k.p('M-7.8-2.4V-9.6H-5.6V-14H5.6V-9.6H7.8V-2.4Q0-5-7.8-2.4Z', a),
    { top: -14 },
  ),
  wrapknot: H(
    'indigo',
    'white',
    (k, a) =>
      k.s('M3-10L9-14L8-9ZM3-9L10-6.4L6-5Z', a) +
      k.p('M-7.8-2C-8-8-4.4-11.4 0-11.4S8-8 7.8-2Q0-5.4-7.8-2Z', a) +
      k.l('M-7.6-4.6Q0-8 7.6-4.6', INK, 0.7),
    { top: -11 },
  ),
  redtassel: H(
    'linen',
    'red',
    (k, a, b) =>
      k.p('M-13-3Q-7-5.4-5.6-9Q0-12 5.6-9Q7-5.4 13-3Q0-.4-13-3Z', a) +
      k.s('M-3.6-9.4Q-5-13.4 0-15.6Q5-13.4 3.6-9.4Q0-7-3.6-9.4Z', b),
    { top: -15 },
  ),
  gat: H(
    'black',
    'red',
    (k, a, b) =>
      k.p('M-14-3.4Q0-7.4 14-3.4Q0-.8-14-3.4Z', a) +
      k.p('M-5.4-4.8L-4.6-13H4.6L5.4-4.8Q0-3.6-5.4-4.8Z', a) +
      k.l('M-5.2-6.4Q0-5 5.2-6.4', b, 1.4),
    { top: -13 },
  ),
  monkhood: H(
    'white',
    'grey',
    (k, a) =>
      k.p('M-7.6-4Q0-7 7.6-4V1.6Q0-1.4-7.6 1.6ZM-7 3.4Q0 6.4 7 3.4L10.6 14Q0 19-10.6 14Z', a) +
      k.p('M-8.4 2C-10.6-8-5-12.6 0-12.6S10.6-8 8.4 2L7.6-2.4Q0-6-7.6-2.4Z', a),
    { top: -12 },
  ),
  shavenmonk: H(
    'linen',
    'brown',
    (k, a) => k.l('M-3-7.6h.1M0-8.2h.1M3-7.6h.1', INK, 1) + k.s('M-7.2-2L-8.6-1L-7 2Z', a),
    { top: -9 },
  ),
  nondau: H(
    'saffron',
    'red',
    (k, a, b) =>
      k.p('M-10-2.4Q-5-6-3-9.4H3Q5-6 10-2.4Q0-5.6-10-2.4Z', a) +
      k.s('M-1.4-9.4V-12.4H1.4V-9.4Z', b) +
      k.l('M-6.6-5Q0-7.4 6.6-5', b, 1.2),
    { top: -12 },
  ),
  destar: H(
    'indigo',
    'gold',
    (k, a, b) =>
      k.p('M-8-2.4L-7.4-8Q-2-10 1-16.6Q3-11 7.4-9L8-2.4Q0-5.6-8-2.4Z', a) +
      k.l('M-7.6-4.6Q0-8 7.6-4.6M-5-8L3-11', b, 1),
    { top: -14 },
  ),
  khmerbun: H(
    'black',
    'gold',
    (k, a, b) =>
      k.s('M-3-9Q-3.4-14 0-14.6Q3.4-14 3-9Z', a) +
      k.s('M-7.4-5.8Q0-9.4 7.4-5.8V-3.4Q0-6.6-7.4-3.4Z', b) +
      k.l('M-5-6.6v2M-2-7.4v2M2-7.4v2M5-6.6v2', INK, 0.6),
    { hair: true, top: -14 },
  ),
  khmercrown: H(
    'gold',
    'red',
    (k, a, b) =>
      k.p('M-4.6-7L-4-10.4H-3L-2.6-13.6H-1.8L0-19.6L1.8-13.6H2.6L3-10.4H4L4.6-7Z', a) +
      k.p('M-8.2-2.4L-8.6-8.6L-5-7.6L0-10L5-7.6L8.6-8.6L8.2-2.4Q0-5.6-8.2-2.4Z', a) +
      k.dot(0, -6.4, 1.2, b),
    { top: -19 },
  ),
  javacrown: H(
    'gold',
    'red',
    (k, a, b) =>
      k.s('M-3.6-8C-4-14 3-19 8-15C5-15 4.6-11 3.6-8Z', a) +
      k.p('M-8-2.4L-10-8L-5-7L0-11L5-7L10-8L8-2.4Q0-5.6-8-2.4Z', a) +
      k.dot(0, -6.8, 1.2, b),
    { top: -16 },
  ),
  // --- turbans ------------------------------------------------------------------------------
  turban: H(
    'white',
    'red',
    (k, a) =>
      k.p(WRAP, a) + k.l('M-8.6-4.6Q-1-11 6-11.6M-6-3.6Q4-9 9-7.6M-8.6-8Q-4-11 0-12', INK, 0.6),
    {
      top: -12,
    },
  ),
  bigturban: H(
    'white',
    'red',
    (k, a, b) =>
      k.s('M-3-11Q0-17.6 3-11Z', b) +
      k.p('M-11.4-3.6C-13.4-9.6-6-14 0-14S13.4-9.6 11.4-3.6C6-6-6-6-11.4-3.6Z', a) +
      k.l('M-11-6Q-2-13.6 7-12.6M-7-4.6Q5-11 11.6-7.6M-10.6-9Q-5-13 0-13.6', INK, 0.6),
    { top: -16 },
  ),
  tailturban: H(
    'white',
    'blue',
    (k, a, b) =>
      k.s('M7-5Q12 0 11.6 11L8.4 11.6Q8.4 3 5-2Z', a) +
      k.p(WRAP, a) +
      k.l('M-8.6-4.6Q-1-11 6-11.6M-6-3.6Q4-9 9-7.6', b, 0.9),
    { top: -12 },
  ),
  kulah: H(
    'white',
    'red',
    (k, a, b) =>
      k.p('M-4.6-9L0-19.4L4.6-9Z', b) +
      k.p(WRAP, a) +
      k.l('M-8.6-4.6Q-1-11 6-10.6M-6-3.6Q4-9 9-7.6', INK, 0.6),
    { top: -18 },
  ),
  pagri: H(
    'red',
    'saffron',
    (k, a, b) =>
      k.p('M-9-3C-13-7-9-13-3-12C0-15.6 9-15 10-9C12.6-7 11.4-4 9-3Q0-6-9-3Z', a) +
      k.l('M-9-5Q0-13 9-11M-5-4.6Q4-10 10.6-7M-9.6-8.6Q-5-11.6-2-11.6', b, 0.9),
    { top: -14 },
  ),
  litham: H(
    'indigo',
    'white',
    (k, a) =>
      k.p('M-8 1.4Q0 4.6 8 1.4C9 7 11 11 12 14.4Q0 19.6-12 14.4C-11 11-9 7-8 1.4Z', a) +
      k.p('M-8.8-1C-11-8-5-12.8 0-12.6S11-8 8.8-1Q0-5-8.8-1Z', a) +
      k.l('M-8.4-3.6Q0-9 7-11M-7.6 5Q0 8 7.6 5', INK, 0.6),
    { top: -12 },
  ),
  tasselwrap: H(
    'black',
    'white',
    (k, a, b) =>
      k.p('M-4-10L-3-15.6Q0-17 3-15.6L4-10Z', b) +
      k.p(WRAP, a) +
      k.tex(WRAP, 'plaid', P.white, 0.5) +
      k.l('M-8-2v4M-5.6-3v3.6M5.6-3v3.6M8-2v4', a, 1),
    { top: -15 },
  ),
  // --- the steppe ---------------------------------------------------------------------------
  furcap: H(
    'red',
    'brown',
    (k, a, b) =>
      k.p('M-7-5Q-5-13 0-14.6Q5-13 7-5Z', a) +
      k.p('M-9.6-1.6Q-11-6-8-7.4Q0-9.6 8-7.4Q11-6 9.6-1.6Q0-4.4-9.6-1.6Z', b) +
      k.l('M-7-6l-.4 2.4M-3.6-7l-.2 2.6M0-7.4v2.6M3.6-7l.2 2.6M7-6l.4 2.4', INK, 0.6),
    { top: -14 },
  ),
  kalpak: H(
    'white',
    'black',
    (k, a, b) =>
      k.p('M-7.4-4Q-4-13 0-19.6Q4-13 7.4-4Z', a) +
      k.p('M-9-1.6L-8.4-5.6L-3-4L0-6L3-4L8.4-5.6L9-1.6Q0-5-9-1.6Z', b),
    { top: -19 },
  ),
  earflap: H(
    'brown',
    'tan',
    (k, a, b) =>
      k.p(
        'M-8-2C-8.4-8-4.4-12 0-12S8.4-8 8-2L10 7L6.4 5.6L5.4-2.4Q0-4.4-5.4-2.4L-6.4 5.6L-10 7Z',
        a,
      ) + k.p('M-8.4-2.4Q0-7 8.4-2.4L7.4-5.6Q0-9-7.4-5.6Z', b),
    { top: -12 },
  ),
  mongolhat: H(
    'blue',
    'brown',
    (k, a, b) =>
      k.c(0, -13.4, 1.8, P.red!) +
      k.p('M-7-6Q-5-11.6 0-12.4Q5-11.6 7-6Z', a) +
      k.p(
        'M-9.6-5Q-6-10-7-3.4Q0-6.4 7-3.4Q6-10 9.6-5Q10-1.4 7.6-1.4Q0-4.6-7.6-1.4Q-10-1.4-9.6-5Z',
        b,
      ),
    { top: -14 },
  ),
  // --- Africa -------------------------------------------------------------------------------
  kufi: H(
    'white',
    'blue',
    (k, a, b) =>
      k.p('M-7.6-2.6L-6.8-9.6Q0-12 6.8-9.6L7.6-2.6Q0-5.4-7.6-2.6Z', a) +
      k.l('M-7-5L-5-7.6L-2.6-5.6L0-8L2.6-5.6L5-7.6L7-5', b, 1),
    { top: -11 },
  ),
  huntercap: H(
    'hide',
    'bone',
    (k, a, b) =>
      k.p('M-8-1.6C-8-8-4-11.6-1-12L4-17.6L4.4-10.4C7-9 8-5 8-1.6Q0-5-8-1.6Z', a) +
      k.s('M-5-6h2.4v2.6H-5ZM-1.2-7H1.2v2.6H-1.2ZM2.6-6H5v2.6H2.6Z', b),
    { top: -13 },
  ),
  quilthelm: H(
    'red',
    'white',
    (k, a, b) => {
      const d = 'M-8.6 5C-10-6-7-12.6 0-13S10-6 8.6 5L6-2Q0-4.6-6-2Z';
      return k.p(d, a) + k.tex(d, 'quilt') + k.l('M-8.4-3.6Q0-7.6 8.4-3.6', b, 1.6);
    },
    { top: -13 },
  ),
  plumehelm: H(
    'iron',
    'white',
    (k, a, b) =>
      k.s(
        'M-3-10C-10-11-14-16-12-19.4C-6-19-3-15-1-11ZM3-10C10-11 14-16 12-19.4C6-19 3-15 1-11Z',
        b,
      ) +
      k.p(DOME, a) +
      k.s(BAND, P.bronze!),
    { top: -12 },
  ),
  coralcap: H(
    'red',
    'white',
    (k, a, b) => {
      const d = 'M-7.8-2.2Q-8-9-4-12.6Q0-16 4-12.6Q8-9 7.8-2.2Q0-5-7.8-2.2Z';
      return k.p(d, a) + k.tex(d, 'ring', b, 0.9) + k.l('M-7.8-1V5M7.8-1V5', a, 1.4);
    },
    { top: -15 },
  ),
  tuft: H(
    'black',
    'red',
    (k, a, b) => k.s('M-3-8.8Q-2-13 0-12.6T3-8.8Z', a) + k.s('M1-11L7-18L6-11Z', b),
    { top: -12 },
  ),
  dogear: H(
    'indigo',
    'white',
    (k, a, b) =>
      k.p('M-7.8-2.4Q-8-8-5-11Q3-13 8-7Q12-3 11.4 3L8.4 1Q8-1 7.4-2.6Q0-5.4-7.8-2.4Z', a) +
      k.l('M-7.6-4.4Q0-8 7-4.6', b, 1),
    { top: -11 },
  ),
  leatherhat: H(
    'saffron',
    'hide',
    (k, a, b) =>
      k.p('M-13.6-2.6Q-6-6 0-7T13.6-2.6Q0-6-13.6-2.6Z', a) +
      k.p('M-5.6-5.4L0-16.6L5.6-5.4Q0-7.6-5.6-5.4Z', b),
    { top: -16 },
  ),
  crescentcap: H(
    'blue',
    'gold',
    (k, a, b) =>
      k.p('M-7.6-2.4L-6.4-10.4Q0-13 6.4-10.4L7.6-2.4Q0-5-7.6-2.4Z', a) +
      k.l('M-3.4-17.4Q0-10.4 3.4-17.4', b, 1.7) +
      k.l('M-7.4-4.4Q0-7 7.4-4.4', b, 1.4),
    { top: -13 },
  ),
  liondiadem: H(
    'ochre',
    'gold',
    (k, a, b) =>
      k.s(
        'M-7 0L-12-2L-9.6-5L-12.4-9L-8-9.4L-8.6-14L-4-12L-2.6-17L0-13L2.6-17L4-12L8.6-14L8-9.4L12.4-9L9.6-5L12-2L7 0Q5-5 0-5T-7 0Z',
        a,
      ) + k.l('M-6.6-3Q0-7 6.6-3', b, 1.6),
    { top: -15 },
  ),
  furband: H(
    'ochre',
    'dark',
    (k, a, b) =>
      k.s('M-7.8-6.4Q0-9.6 7.8-6.4L8-2.2Q0-5-8-2.2Z', a) +
      k.l('M-5.6-6v2M-2-7v2M2-7v2M5.6-6v2', b, 1.3),
    {
      hair: true,
      top: -9,
    },
  ),
  // --- helmets of Europe --------------------------------------------------------------------
  nasal: H('steel', 'iron', (k, a, b) => k.p(CONE, a) + k.s(BAND, b) + nasal(k, b), { top: -16 }),
  spangen: H('steel', 'bronze', (k, a, b) => k.p(DOME, a) + ribs(k) + k.s(BAND, b) + nasal(k, b), {
    top: -11,
  }),
  spectacle: H(
    'steel',
    'iron',
    (k, a, b) =>
      k.p(DOME, a) +
      ribs(k) +
      k.s(BAND, b) +
      k.l(
        'M-5.4 0A2.6 2.8 0 1 0-.2 0A2.6 2.8 0 1 0-5.4 0M.2 0A2.6 2.8 0 1 0 5.4 0A2.6 2.8 0 1 0 .2 0M0 0V4',
        b,
        1.5,
      ),
    { top: -11 },
  ),
  ironcap: H('iron', 'steel', (k, a) => k.p(DOME, a) + k.l('M-8-2.8Q0-5.4 8-2.8', INK, 0.7), {
    top: -11,
  }),
  coif: H(
    'mail',
    'mail',
    (k, a) => {
      const d =
        'M-5.6-3.4C-6.4 5-4 8.8 0 9C4 8.8 6.4 5 5.6-3.4Q0-6-5.6-3.4ZM0-10.8C-6-10.8-9-6-8.6 0C-9 7-11 11-12.5 14C-5 18 5 18 12.5 14C11 11 9 7 8.6 0C9-6 6-10.8 0-10.8Z';
      return (k.p(d, a) + k.tex(d, 'mail')).replaceAll('<path', '<path fill-rule="evenodd"');
    },
    { top: -11 },
  ),
  kettle: H(
    'steel',
    'iron',
    (k, a) =>
      k.p('M-6.6-3Q-7-11.6 0-11.6T6.6-3Z', a) +
      k.p('M-13-1.4Q-7-5.6 0-5.4T13-1.4Q6-2.6 0-2.6T-13-1.4Z', a) +
      k.l('M0-11.6V-5.6', INK, 0.7),
    { top: -11 },
  ),
  bascinet: H(
    'steel',
    'iron',
    (k, a) =>
      k.p(CURTAIN, P.mail!) +
      k.tex(CURTAIN, 'mail') +
      k.p('M-8.2 5C-9.4-6-5-11 1-15.6C5-11 9.4-6 8.2 5L6-1.4Q0-6-6-1.4Z', a),
    { top: -15 },
  ),
  hounskull: H(
    'steel',
    'iron',
    (k, a) =>
      k.p(CURTAIN, P.mail!) +
      k.tex(CURTAIN, 'mail') +
      k.p('M-8.2 4C-9.4-6-5-11 0-15.6C5-11 9.4-6 8.2 4Z', a) +
      k.p('M-8-3.4Q0-7.6 8-3.4C8 3 3 8 0 11.6C-3 8-8 3-8-3.4Z', a) +
      k.l('M-6-.6H-1.6M1.6-.6H6', INK, 1.4) +
      k.l('M-2.6 4h.1M-1 6h.1M1 6h.1M2.6 4h.1M0 3h.1', INK, 1.2),
    { top: -15 },
  ),
  sallet: H(
    'steel',
    'iron',
    (k, a) =>
      k.p('M-5.6 4Q0 2.4 5.6 4L8.4 12Q0 15.6-8.4 12Z', a) +
      k.p('M-8.8 3C-10-8-5-12 0-12S10-8 8.8 3Q0-1-8.8 3Z', a) +
      k.l('M-7-2.6H7', INK, 1.6) +
      k.l('M0-12V-4', INK, 0.7),
    { top: -12 },
  ),
  armet: H(
    'steel',
    'gold',
    (k, a, b) =>
      k.p('M-8.6 6C-10-8-5-12 0-12S10-8 8.6 6Q5 12 0 12T-8.6 6Z', a) +
      k.p('M-8.4-3.6Q0-6.6 8.4-3.6C7 3 3 5 0 8C-3 5-7 3-8.4-3.6Z', a) +
      k.l('M-6.6-2H6.6', INK, 1.5) +
      k.l('M0-12V-5M-8-6.6Q0-9.6 8-6.6', b, 1),
    { top: -12 },
  ),
  barbute: H(
    'steel',
    'bronze',
    (k, a, b) =>
      k.p(
        'M-8.6 11C-9.6 4-10-6-6-10Q0-14.4 6-10C10-6 9.6 4 8.6 11L2 11.6V3H6V-2.4H-6V3H-2V11.6Z',
        a,
      ) + k.l('M-2 11.6V3H-6V-2.4H6V3H2V11.6', b, 1),
    { top: -13 },
  ),
  greathelm: H(
    'steel',
    'gold',
    (k, a, b) =>
      k.p('M-8.4-9.4H8.4L8.6 8L0 11.6L-8.6 8Z', a) +
      k.s('M-1.2-9.4H1.2V11H-1.2ZM-8.4-3H8.4V0H-8.4Z', b) +
      k.l('M-7-1.5H-1.4M1.4-1.5H7', INK, 1.4) +
      k.l('M3 4h.1M5 4h.1M3 6.4h.1M5 6.4h.1', INK, 1.1),
    { top: -9 },
  ),
  crossedhelm: H(
    'steel',
    'black',
    (k, a, b) =>
      k.p('M-8.2-7Q0-13 8.2-7L8.6 8L0 11.6L-8.6 8Z', a) +
      k.s('M-1.4-9.6H1.4V10H-1.4ZM-8.4-3H8.4V.2H-8.4Z', b) +
      k.l('M-6.6-1.4H-1.6M1.6-1.4H6.6', P.white, 1),
    { top: -10 },
  ),
  // --- Byzantium, Rus, Iran -----------------------------------------------------------------
  byzhelm: H(
    'bronze',
    'red',
    (k, a, b) =>
      k.l('M0-12Q-2-17 2-19.4', b, 3) +
      k.p(DOME, a) +
      ribs(k) +
      k.s(BAND, P.gold!) +
      k.s('M-8-1.4L-6-1.6L-5.6 6L-8 3ZM8-1.4L6-1.6L5.6 6L8 3Z', a),
    { top: -12 },
  ),
  facemail: H(
    'steel',
    'gold',
    (k, a, b) => {
      const d = 'M-8-2.4H8C9 5 11 10 12.4 14Q0 19-12.4 14C-11 10-9 5-8-2.4Z';
      return (
        k.p(d, P.mail!) +
        k.tex(d, 'mail') +
        k.s('M-5.4-1Q-3-2-1.4 0Q-3 1.6-5.4-1ZM5.4-1Q3-2 1.4 0Q3 1.6 5.4-1Z', INK) +
        k.p(CONE, a) +
        k.s(BAND, b)
      );
    },
    { top: -16 },
  ),
  shishak: H(
    'steel',
    'gold',
    (k, a, b) =>
      k.l('M0-15V-19.6', b, 1.4) +
      k.p('M-8-1.6C-8.4-8-3-10 0-17C3-10 8.4-8 8-1.6Z', a) +
      k.l('M-4.6-9L-5.4-3M4.6-9L5.4-3M0-16V-4', INK, 0.6) +
      k.s(BAND, b) +
      nasal(k, b),
    { top: -18 },
  ),
  kulahhelm: H(
    'steel',
    'gold',
    (k, a, b) =>
      k.l('M-4.6-10V-17M4.6-10V-17', b, 1.4) +
      k.l('M0-12V-19.4', b, 1.6) +
      k.p(DOME, a) +
      k.l('M-6.6-6Q0-10 6.6-6M-4-10Q0-6 4-10', b, 0.8) +
      k.s(BAND, b),
    { top: -13 },
  ),
  turbanhelm: H(
    'steel',
    'white',
    (k, a, b) =>
      k.p('M-6.4-7C-5-12-2-13 0-19C2-13 5-12 6.4-7Z', a) +
      k.p('M-9.4-1.8C-11-6-7-9 0-9S11-6 9.4-1.8Q0-4.6-9.4-1.8Z', b) +
      k.l('M-9-4Q0-9 7-8.4M-5-3.4Q4-8 9.6-5', INK, 0.6),
    { top: -18 },
  ),
  // --- East Asia ----------------------------------------------------------------------------
  steppehelm: H(
    'iron',
    'black',
    (k, a, b) =>
      k.l('M0-12V-17', a, 1.4) +
      k.s('M0-19.4Q-6-18-5.4-12Q-2-15 0-15.4Q2-15 5.4-12Q6-18 0-19.4Z', b) +
      k.p('M-8-1.6C-8-7-4-10.4 0-13.4C4-10.4 8-7 8-1.6Z', a) +
      k.l('M-4-9.6V-3M4-9.6V-3M0-13V-3', INK, 0.6) +
      k.s(BAND, P.dark!),
    { top: -17 },
  ),
  lamneck: H(
    'iron',
    'red',
    (k, a, b) => {
      const d = 'M-8-3L-13 9L-7 12L-6-1ZM8-3L13 9L7 12L6-1Z';
      return (
        k.p(d, a) +
        k.tex(d, 'lam') +
        k.p(CONE, a) +
        k.l('M-4.6-8V-3M4.6-8V-3M0-15V-3', INK, 0.6) +
        k.s(BAND, b)
      );
    },
    { top: -16 },
  ),
  cnhelm: H(
    'steel',
    'red',
    (k, a, b) => {
      const d = 'M-7.6-3Q-11 3-13.6 9.6L-7.4 11.6L-5.8-1ZM7.6-3Q11 3 13.6 9.6L7.4 11.6L5.8-1Z';
      return (
        k.s('M0-11Q-7-14-5-19Q-1-18 0-16Q1-18 5-19Q7-14 0-11Z', b) +
        k.p(d, a) +
        k.tex(d, 'lam') +
        k.p(DOME, a) +
        k.p('M-10-2Q-5-7 0-5.4T10-2Q4-3 0-2.4T-10-2Z', P.gold!)
      );
    },
    { top: -12 },
  ),
  phoenixhelm: H(
    'gold',
    'red',
    (k, a, b) => {
      const d = 'M-7.6-3Q-12-1-13.6 7L-8 12L-5.8-1ZM7.6-3Q12-1 13.6 7L8 12L5.8-1Z';
      return (
        k.l('M0-13V-18', a, 1.4) +
        k.s('M0-20Q-4-17 0-14Q4-17 0-20Z', b) +
        k.p(d, b) +
        k.tex(d, 'riv', P.gold, 0.9) +
        k.p(DOME, a) +
        k.s('M-9-6L-12.6-11.6L-7-9ZM9-6L12.6-11.6L7-9Z', a) +
        k.s(BAND, b) +
        k.dot(0, -3.6, 1.3, P.gold!)
      );
    },
    { top: -13 },
  ),
  kabuto: H(
    'black',
    'gold',
    (k, a, b) => {
      const d = 'M-7.6-4L-14.6 6Q-11 9-8 9L-5.8-1ZM7.6-4L14.6 6Q11 9 8 9L5.8-1Z';
      return (
        k.p(d, a) +
        k.tex(d, 'bar', P.red, 0.9) +
        k.s('M-2-7C-8-8-10-13-8.6-19.4C-6-14-4-11 0-10C4-11 6-14 8.6-19.4C10-13 8-8 2-7Z', b) +
        k.p(DOME, a) +
        k.l('M-4-10.4L-4.6-4M0-11.6V-4M4-10.4L4.6-4', P.grey, 0.6) +
        k.s('M-9.4-1.4Q0-6.4 9.4-1.4Q0-3.4-9.4-1.4Z', b) +
        k.c(0, -7, 1.7, b)
      );
    },
    { top: -12 },
  ),
  kabuto2: H(
    'iron',
    'red',
    (k, a, b) => {
      const d = 'M-7.6-4L-14.6 6Q-11 9-8 9L-5.8-1ZM7.6-4L14.6 6Q11 9 8 9L5.8-1Z';
      return (
        k.p(d, b) +
        k.tex(d, 'lam') +
        k.p('M-8-1.6C-9-8-5-13 0-13S9-8 8-1.6Z', a) +
        k.l('M-4-12L-4.6-4M0-13V-4M4-12L4.6-4', INK, 0.6) +
        k.c(0, -9.4, 3.6, P.gold!) +
        k.s('M-9.4-1.4Q0-6.4 9.4-1.4Q0-3.4-9.4-1.4Z', a)
      );
    },
    { top: -13 },
  ),
  krhelm: H(
    'iron',
    'red',
    (k, a, b) => {
      const d = 'M-7.6-3L-12 9L-6.4 11L-5.8-1ZM7.6-3L12 9L6.4 11L5.8-1Z';
      return (
        k.l('M0-12V-17', a, 1.5) +
        k.s('M0-20L-2-16.6H2ZM0-16.6Q-5-15-4-11.6H4Q5-15 0-16.6Z', b) +
        k.p(d, b) +
        k.tex(d, 'riv', P.gold, 0.9) +
        k.p(DOME, a) +
        k.l('M0-11.6V-4', P.gold, 1.2) +
        k.p('M-9.4-1.6Q0-6.6 9.4-1.6Q0-3.4-9.4-1.6Z', a)
      );
    },
    { top: -12 },
  ),
  // --- India --------------------------------------------------------------------------------
  indhelm: H(
    'steel',
    'gold',
    (k, a, b) =>
      k.p(CURTAIN, P.mail!) +
      k.tex(CURTAIN, 'mail') +
      k.p('M-8-1.6C-8-7-5-9 0-14.6C5-9 8-7 8-1.6Z', a) +
      k.s(BAND, b) +
      k.s('M-1.2-3H1.2L2.4 3.4H-2.4Z', b),
    { top: -14 },
  ),
  southcrown: H(
    'gold',
    'red',
    (k, a, b) =>
      k.p('M-6-6L-4.4-13Q0-18 4.4-13L6-6Z', a) +
      k.l('M-5.4-9H5.4M-4.6-12H4.6', b, 1) +
      k.p('M-8-2.4L-8.4-7H8.4L8-2.4Q0-5.4-8-2.4Z', a),
    { top: -16 },
  ),
};

/** Things added to a headgear: `h=spangen+av+plume`. */
export const HEAD_ADD: Record<string, (k: Ink, a: string, top: number) => string> = {
  av: (k) => k.p(CURTAIN, P.mail!) + k.tex(CURTAIN, 'mail'),
  lamav: (k, a) => k.p(CURTAIN, a) + k.tex(CURTAIN, 'lam'),
  quiltav: (k, a) => k.p(CURTAIN, a) + k.tex(CURTAIN, 'quilt'),
  plume: (k, a, t) =>
    k.s(`M0 ${t + 1}Q-1 ${t - 7} 6 ${t - 7}Q11 ${t - 5} 11 ${t + 1}Q6 ${t - 3} 2 ${t + 2}Z`, a),
  feather: (k, a, t) =>
    k.s(`M4 ${t + 4}Q5 ${t - 5} 11 ${t - 6}Q11 ${t + 1} 6 ${t + 6}Z`, a) +
    k.l(`M5 ${t + 4}L10 ${t - 4}`, INK, 0.5),
  crestfan: (k, a, t) => fan(7, 160, 8.6, t + 3, a, lighten(a, 0.4)),
  tail: (k, a, t) =>
    k.s(`M0 ${t}Q9 ${t - 4} 11 ${t + 8}Q12 ${t + 14} 9 ${t + 17}Q9 ${t + 6} 0 ${t + 2}Z`, a),
  spike: (k, a, t) => k.s(`M-1.4 ${t + 2}L0 ${t - 6}L1.4 ${t + 2}Z`, a),
  brim: (k, a) => k.s('M-9.6-1.2Q0-6.6 9.6-1.2Q0-3.2-9.6-1.2Z', a),
  wings: (k, a) => k.s('M-7.4-5Q-14-8-13-18Q-8-14-6-9ZM7.4-5Q14-8 13-18Q8-14 6-9Z', a),
  horns: (k, a) => k.s('M-6-8Q-13-9-12-17Q-9-12-4-10.6ZM6-8Q13-9 12-17Q9-12 4-10.6Z', a),
  crest: (k, a, t) => k.s(`M-1.6 ${t + 2}Q-3 ${t - 6} 0 ${t - 7}Q3 ${t - 6} 1.6 ${t + 2}Z`, a),
  star: (k, a, t) => k.c(0, t + 5, 2, a),
  cheeks: (k, a) => k.s('M-8-1.6L-5.8-2L-4.6 6.4L-7.4 4.6ZM8-1.6L5.8-2L4.6 6.4L7.4 4.6Z', a),
  scarf: (k, a) => k.s('M-8 8Q0 14 8 8L10 13Q0 19-10 13Z', a),
  wrap: (k, a) =>
    k.p('M-8.6-1.6C-10-5-6-7 0-7S10-5 8.6-1.6Q0-4.6-8.6-1.6Z', a) +
    k.l('M-7.6-3Q0-7 6-6.6', INK, 0.6),
  visor: (k) =>
    k.s('M-7-9Q0-13.4 7-9L5-5Q0-8-5-5Z', P.steel!) + k.l('M-4.4-8.6Q0-11 4.4-8.6', INK, 1),
  beads: (k, a) => k.l('M-6.8-3.4Q0-6 6.8-3.4', a, 1.7),
};
