/**
 * Mounts of the unit pictures. `mountHead` is the large head beside the rider on a tile;
 * `mountSide` the whole animal on a card, hooves at y = 0, facing right.
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK, PIGMENT as P, type Ink } from './ink.ts';
import { emblem } from './shields.ts';

export const COATS: Record<string, readonly [coat: string, mane: string]> = {
  bay: ['#8a4e2a', '#2a1c14'],
  chestnut: ['#a8622f', '#7a4020'],
  grey: ['#b8b4ac', '#6f6c68'],
  white: ['#e6e0d2', '#b8b0a0'],
  black: ['#4a4140', '#1e1816'],
  dun: ['#c09a62', '#4a3524'],
  roan: ['#9a7a70', '#4a3a36'],
  palomino: ['#d0a04a', '#efe2c0'],
  pinto: ['#d8c8ac', '#4a3020'],
};

/** Gear for horses: what covers the head and neck, and the body on a card. */
export type Gear =
  | 'bare'
  | 'tack'
  | 'tassel'
  | 'cloth'
  | 'mail'
  | 'lam'
  | 'scale'
  | 'quilt'
  | 'plate'
  | 'chanfron'
  | 'plume'
  | 'felt'
  | 'bells';

const NECK = 'M-5 30C-3 17 1 6 8 1L16 9C13 13 14 20 18 30Z';
const HEADH =
  'M8 1L9-5L12.4-1C15 0 17 3 18.4 6.6L23.6 15.6Q24.4 20 20.4 21.4Q17.6 21.4 16.4 18.4L11 14.6Q6.6 11 8 1Z';

function horseHead(k: Ink, coat: string, gear: Gear, a: string, b: string, em: string): string {
  const [c, m] = COATS[coat] ?? COATS.bay!;
  const cover =
    gear === 'mail' || gear === 'lam' || gear === 'scale' || gear === 'quilt' || gear === 'cloth';
  const metal = gear === 'mail' ? P.mail! : gear === 'lam' || gear === 'scale' ? a : a;
  let o = k.p('M8 0C1 4-6 14-8 30H-3C-1 18 3 8 9 3Z', m);
  o += k.p(NECK, cover ? metal : c);
  if (gear === 'mail' || gear === 'lam' || gear === 'scale' || gear === 'quilt')
    o += k.tex(NECK, gear, INK, 0.7);
  if (gear === 'cloth')
    o += em
      ? `<g transform="translate(5 21)">${emblem(k, em, b, 5)}</g>`
      : k.l('M-3 24L16 24M0 16L13 17', b, 2);
  if (gear === 'felt')
    o +=
      k.p('M-5 30C-4 22-2 16 1 11L14 16C14 20 15 25 18 30Z', a) + k.l('M-3 25Q6 22 16 26', b, 1.8);
  if (gear === 'plate')
    o +=
      k.p('M-5 30C-3 18 1 8 7 3L15 13C13 17 14 22 18 30Z', P.steel!) +
      k.l('M2 9L13 16M-1 15L13.4 21M-3 22L15 26', INK, 0.8);
  o += k.p(HEADH, cover ? metal : c);
  if (coat === 'pinto') o += k.q('M-2 24C0 16 3 12 7 10L10 18Q4 20 4 28Z', '#7a4a28');
  if (gear === 'mail' || gear === 'lam' || gear === 'scale' || gear === 'quilt')
    o += k.tex(HEADH, gear, INK, 0.6);
  if (cover) o += k.p('M18 8L23.6 15.6Q24.4 20 20.4 21.4Q17.6 21.4 16.4 18.4L15 15Z', c);
  if (gear === 'plate' || gear === 'chanfron' || gear === 'lam')
    o +=
      k.p('M12.4-1C15 0 17 3 18.4 6.6L22.6 14L18.6 16L11.6 5Z', gear === 'lam' ? b : P.steel!) +
      k.s('M14 2L18-4L16.6 4Z', G);
  o += k.dot(15, 7.4, 1.3, INK) + k.dot(21.4, 17, 0.8, INK);
  if (gear !== 'bare') {
    o += k.l('M10 13L18.6 9.6M11.4 14.8L19 18.6M17 6L20.4 20.6', gear === 'tack' ? P.dark : b, 1.5);
    o += k.l('M18 18.6Q6 26-6 22', gear === 'tack' ? P.dark : b, 1.1);
  } else o += k.l('M12 15L20.6 13M18 16Q6 24-6 20', P.dark, 1);
  if (gear === 'tassel')
    o += k.s('M9 14L7 23H12Z', a) + k.s('M14 1L16-6L18 1L16 3Z', a) + k.c(16, 10, 1.5, b);
  if (gear === 'plume') o += k.s('M10-4Q9-15 17-17Q20-11 13-3Z', a);
  if (gear === 'bells')
    o +=
      k.l('M1 11Q8 18 14 17', a, 2.4) +
      k.dot(3, 14, 1.5, G) +
      k.dot(7, 17, 1.5, G) +
      k.dot(11.6, 18, 1.5, G);
  return o;
}
const G = P.gold!;

function camelHead(k: Ink, bactrian: boolean, a: string, b: string): string {
  const c = bactrian ? '#8a5a34' : '#c49a62';
  let o = k.p(
    'M-8 30C-2 28 0 20 1 11C2 4 6-1 10-2L11-6L13.4-2.4C18-2 22 2 24 6Q25 10 21 10.6L13 10C11 12 11 18 12 30Z',
    c,
  );
  if (bactrian)
    o +=
      k.p('M-4 29C-1 24 1 18 1 12L10 13Q9 21 11 30L7 27L4 31L1 27Z', darken(c, 0.35)) +
      k.s('M6-3Q9-9 14-4L12 0Z', darken(c, 0.35));
  o += k.dot(14.4, 1.6, 1.3, INK) + k.l('M20 8.4L24 8M22 4.6l1 .4', INK, 0.9);
  o +=
    k.l('M9 7L17 9.6M10 2L18 0L18.6 10', b, 1.5) +
    k.s('M10 11L8 19H13Z', a) +
    k.l('M1 14Q7 18 11 15', b, 2);
  return o;
}

export function mountHead(
  k: Ink,
  kind: string,
  coat: string,
  gear: Gear,
  a: string,
  b: string,
  em: string,
): string {
  if (kind === 'camel') return camelHead(k, false, a, b);
  if (kind === 'bactrian') return camelHead(k, true, a, b);
  return horseHead(k, coat, gear, a, b, em);
}

const BODY = 'M-31-43C-35-37-34-27-29-23C-17-17 3-17 17-22C25-25 28-34 27-43C18-50-19-52-31-43Z';
const NECKS = 'M12-45C18-53 22-63 29-71L38-63C33-55 32-43 27-30Z';
const HEADS = 'M27-70L29-78L33-73C38-72 42-66 45-62L51-53Q52-48 47-47L37-55Q30-60 27-70Z';
const TRAP = 'M-33-43C-20-52 18-50 27-43L30-14Q16-10 5-15Q-12-8-34-13Z';

function leg(k: Ink, x: number, bend: number, col: string, hoof = '#2e241e'): string {
  return (
    k.p(
      `M${x - 4}-30L${x - 2.6 + bend}-13L${x - 3 + bend * 0.4}-2H${x + 2 + bend * 0.4}L${x + 1.6 + bend}-13L${x + 5}-30Z`,
      col,
    ) +
    k.s(
      `M${x - 3.4 + bend * 0.4}-3H${x + 2.4 + bend * 0.4}L${x + 3.4 + bend * 0.4} 0H${x - 4 + bend * 0.4}Z`,
      hoof,
    )
  );
}

function horseSide(
  k: Ink,
  coat: string,
  gear: Gear,
  a: string,
  b: string,
  em: string,
  small: boolean,
): string {
  const [c, m] = COATS[coat] ?? COATS.bay!;
  const dark = darken(c, 0.24);
  const armour =
    gear === 'mail' || gear === 'lam' || gear === 'scale' || gear === 'quilt' || gear === 'plate';
  const metal = gear === 'mail' ? P.mail! : gear === 'plate' ? P.steel! : a;
  const tx = gear === 'plate' ? 'bar' : gear;
  let o = leg(k, -21, 3, dark) + leg(k, 24, 4, dark);
  o += k.p('M-31-42C-40-40-41-26-38-12Q-34-14-33-24Q-32-33-29-36Z', m);
  o += leg(k, -28, -2, c) + leg(k, 18, -1, c);
  o += k.p(BODY, c);
  if (coat === 'pinto')
    o += k.q('M-20-48Q-8-52-8-38T-22-26T-20-48ZM8-46Q18-46 18-34T6-26T8-46Z', '#7a4a28');
  o += k.p(NECKS, armour || gear === 'cloth' ? metal : c);
  o += k.p('M12-46C16-56 20-66 28-74L32-71C26-64 22-54 18-46Z', m);
  if (armour || gear === 'cloth') {
    o += k.p(TRAP, metal);
    if (armour) o += k.tex(TRAP, tx, INK, 0.7) + k.tex(NECKS, tx, INK, 0.7);
    if (gear === 'cloth')
      o += em
        ? `<g transform="translate(-22 -28)">${emblem(k, em, b, 6)}</g><g transform="translate(20 -30)">${emblem(k, em, b, 6)}</g>`
        : '';
    o += k.l('M-33.4-17Q-12-12 5-19Q16-14 29.4-18', b, 2.2);
  }
  o += k.p(HEADS, c);
  if (armour || gear === 'chanfron')
    o += k.p(
      'M27-70L33-73C38-72 42-66 45-62L49-56L44-54L33-63Z',
      gear === 'lam' || gear === 'quilt' ? b : P.steel!,
    );
  o += k.dot(38, -65, 1.3, INK) + k.dot(48.6, -51.6, 0.8, INK);
  o += k.l(
    'M31-62L43-65M36-56L46-61M46-52Q24-44 6-52',
    gear === 'bare' || gear === 'tack' ? P.dark : b,
    1.4,
  );
  if (gear === 'tassel')
    o +=
      k.s('M28-60L25-48H31Z', a) +
      k.l('M27-40Q22-28 14-26', a, 2) +
      k.dot(24, -32, 1.8, b) +
      k.dot(19, -28, 1.8, b);
  if (gear === 'plume') o += k.s('M30-77Q28-90 38-91Q40-83 34-75Z', a);
  if (gear === 'bells')
    o +=
      k.l('M16-50Q24-44 33-50', a, 2.6) +
      k.dot(20, -46, 1.7, G) +
      k.dot(25, -45, 1.7, G) +
      k.dot(30, -47, 1.7, G);
  if (gear === 'felt')
    o += k.p('M-26-46Q-8-54 16-47L18-24Q-6-18-28-24Z', a) + k.l('M-27-28Q-6-22 17.4-28', b, 2);
  // saddle and cloth
  if (!armour && gear !== 'cloth' && gear !== 'felt')
    o +=
      k.p('M-15-49Q-4-52 8-49L10-28Q-3-24-17-28Z', gear === 'bare' ? P.hide! : a) +
      (gear === 'bare' ? '' : k.l('M-16-31Q-3-27 9.4-31', b, 1.6));
  o += k.p('M-16-54Q-13-49-3-49T10-55L11-48Q-3-44-17-47Z', P.hide!);
  return small ? `<g transform="translate(0 0) scale(.9)">${o}</g>` : o;
}

function camelSide(k: Ink, bactrian: boolean, a: string, b: string): string {
  const c = bactrian ? '#8a5a34' : '#c49a62';
  const d = darken(c, 0.24);
  const lg = (x: number, col: string) =>
    k.p(`M${x - 3.4}-38L${x - 2}-18L${x - 2.4}-3H${x + 2.4}L${x + 2}-18L${x + 4}-38Z`, col) +
    k.s(`M${x - 4}-3H${x + 4}L${x + 5} 0H${x - 4}Z`, darken(c, 0.4));
  let o = lg(-18, d) + lg(20, d) + lg(-25, c) + lg(14, c) + k.l('M-30-46Q-35-36-32-26', d, 2);
  o += k.p(
    bactrian
      ? 'M-31-46C-32-54-26-58-22-58C-22-70-12-72-8-60Q-3-56 2-60C6-72 16-70 16-57C22-56 27-52 26-44C20-34-22-30-31-46Z'
      : 'M-31-46C-32-54-22-58-16-60C-10-74 6-74 10-60C18-58 27-54 26-44C20-34-22-30-31-46Z',
    c,
  );
  o += k.p(
    'M20-52C30-46 33-54 33-66C33-76 36-82 40-82L41-86L44-82C49-82 53-78 55-74Q55-70 51-70L43-71C41-68 42-58 39-48C36-38 26-38 20-42Z',
    c,
  );
  if (bactrian)
    o += k.p(
      'M22-44Q30-36 38-46L41-62L36-60Q35-50 28-46ZM38-84Q42-90 46-83L42-80Z',
      darken(c, 0.35),
    );
  o += k.dot(46, -78, 1.3, INK) + k.l('M37-70L46-73M40-80L48-79L49-70M49-73Q30-62 12-60', b, 1.3);
  o +=
    k.p(
      bactrian ? 'M-12-62Q-3-54 5-62L7-40Q-3-36-13-40Z' : 'M-16-61Q-3-78 10-61L13-38Q-3-33-19-38Z',
      a,
    ) +
    k.l(bactrian ? 'M-12.6-44Q-3-40 6.4-44' : 'M-18-42Q-3-37 12.4-42', b, 2) +
    k.l('M-16-37v5M-9-35.6v5M-2-35v5M5-35.6v5M11-37v5', b, 1.4);
  return o;
}

export function mountSide(
  k: Ink,
  kind: string,
  coat: string,
  gear: Gear,
  a: string,
  b: string,
  em: string,
): string {
  if (kind === 'camel') return camelSide(k, false, a, b);
  if (kind === 'bactrian') return camelSide(k, true, a, b);
  return horseSide(k, coat, gear, a, b, em, kind === 'pony');
}
/** Height of the saddle and how the rider sits, per kind. */
export const SADDLE: Record<string, number> = { horse: -51, pony: -46, camel: -70, bactrian: -60 };

// ---------------------------------------------------------------------------------------------
// Elephants. `kit`: cloth, plates, mail, bells; `top`: driver, howdah, tower, ballista.

const ELE = '#8f8a86';

/** Face on, filling the lower two thirds of a tile; the crew is drawn by the caller above y = 2. */
export function elephantFront(k: Ink, kit: string, a: string, b: string): string {
  const ear = 'M-8 3C-14-4-24-3-24 7C-24 17-19 24-14 25C-11 21-10 15-8 12Z';
  let o = `${k.p(ear, darken(ELE, 0.1))}${k.q('M-11 5C-15 0-21 2-21 8C-21 15-18 20-15 21C-13 17-12 11-11 5Z', '#b08a80', 0.5)}`;
  o += `<g transform="scale(-1 1)">${o}</g>`;
  o += k.p(
    'M-9 3C-9-3 9-3 9 3C12 10 9 16 6 18C4.6 22 5 27 4 32H-4C-5 27-4.6 22-6 18C-9 16-12 10-9 3Z',
    ELE,
  );
  const plate = 'M-8.4 2C-6-2 6-2 8.4 2L6 13Q3 17 3.4 24H-3.4Q-3 17-6 13Z';
  if (kit === 'plates') o += k.p(plate, a) + k.tex(plate, 'scale', INK, 0.75) + k.c(0, 5, 2.4, G);
  else if (kit === 'mail')
    o += k.p(plate, P.mail!) + k.tex(plate, 'mail') + k.s('M-3.6 1H3.6V11L0 15L-3.6 11Z', G);
  else if (kit === 'cloth')
    o +=
      k.p('M-8.6 2C-6-2 6-2 8.6 2L4 12L0 17L-4 12Z', a) +
      k.l('M-7.4 3.6L-3.4 11L0 15L3.4 11L7.4 3.6', b, 1.3) +
      k.c(0, 6, 2, b);
  else if (kit === 'bells')
    o +=
      k.l('M-8 2Q0 9 8 2', b, 1.6) +
      k.dot(-5, 6, 1.6, G) +
      k.dot(0, 7.4, 1.8, G) +
      k.dot(5, 6, 1.6, G) +
      k.l('M-4-1Q0 4 4-1', a, 1.4);
  else o += k.q('M-5 1Q0-1 5 1L3 7Q0 9-3 7Z', a, 0.8);
  o += k.l('M-3.6 20H3.6M-3.6 23.4H3.6M-4 27H4', INK, 0.7);
  o += k.dot(-6, 11, 1.1, INK) + k.dot(6, 11, 1.1, INK);
  const tusk = 'M-6 16Q-11 21-9 29Q-6.4 25-4.4 19Z';
  o += k.s(tusk, '#f2ecdc') + `<g transform="scale(-1 1)">${k.s(tusk, '#f2ecdc')}</g>`;
  if (kit === 'plates' || kit === 'mail') o += k.l('M-9.6 23L-6 22M9.6 23L6 22', G, 1.8);
  return o;
}

/** Side view, about 90 long and 70 high; the back is at y = -66. */
export function elephantSide(k: Ink, kit: string, a: string, b: string): string {
  const c = ELE;
  const lg = (x: number, col: string) =>
    k.p(`M${x - 7}-34L${x - 6} 0H${x + 6}L${x + 7}-34Z`, col) +
    k.l(`M${x - 4}-1h.1M${x}-1h.1M${x + 4}-1h.1`, '#e8dcc8', 2);
  let o =
    lg(-20, darken(c, 0.25)) +
    lg(19, darken(c, 0.25)) +
    k.l('M-40-46Q-45-34-42-22', darken(c, 0.3), 2.2);
  o += lg(-31, c) + lg(9, c);
  o += k.p(
    'M-41-40C-43-62-24-68-6-67C12-67 28-62 30-46C30-30 20-24 4-26Q-16-20-34-26Q-40-30-41-40Z',
    c,
  );
  o += k.p(
    'M22-62C28-74 46-74 50-60C53-50 50-44 51-32C52-20 54-14 60-14Q63-15 62-19L66-19Q68-8 60-8C48-8 45-20 44-32Q34-32 26-40Z',
    c,
  );
  if (kit === 'plates' || kit === 'mail') {
    const d = 'M34-70Q46-72 50-60C52-52 50-44 51-32L45-32L38-50Z';
    o +=
      k.p(d, kit === 'mail' ? P.mail! : a) + k.tex(d, kit === 'mail' ? 'mail' : 'scale', INK, 0.75);
  } else if (kit === 'cloth')
    o += k.p('M34-70Q46-72 50-60L46-46L38-54Z', a) + k.l('M37-68L46-50', b, 1.4);
  o += k.p('M24-62C14-60 12-40 20-32C27-36 33-48 32-60Z', lighten(c, 0.08));
  o +=
    k.dot(43, -56, 1.4, INK) +
    k.p('M44-38Q54-34 60-42Q54-28 43-32Z', '#f2ecdc') +
    k.l('M47-26H53M46-22L52-20', INK, 0.7);
  const cl = 'M-28-65Q-6-70 14-65L17-34Q-6-28-31-34Z';
  o +=
    k.p(cl, kit === 'mail' ? P.mail! : a) +
    (kit === 'plates'
      ? k.tex(cl, 'scale', INK, 0.6)
      : kit === 'mail'
        ? k.tex(cl, 'mail')
        : k.tex(cl, 'diam', b, 0.6));
  o +=
    k.l('M-30-39Q-6-33 16.4-39', b, 2.4) +
    k.l('M-28-33v5M-20-31.6v5M-12-31v5M-4-31v5M4-31.6v5M12-33v5', b, 1.6);
  return o;
}
