/**
 * Weapons of the unit pictures. Left-hand things (`L`) are drawn round the upright line x = 0
 * under the left hand (y = 19); staffs reach up to `t`, which is lower in the small tile than on
 * the card, so that the head of the weapon always shows. Right-hand things (`R`: bows, crossbows,
 * guns) are drawn round the right hand. All are held at rest.
 */
import { INK, PIGMENT as P, type Ink } from './ink.ts';

/**
 * hold: one hand at rest; two: both hands on the staff; raise: hand at the shoulder;
 * aim: bow arm held out; port: held upright before the shoulder.
 */
export type Pose = 'hold' | 'two' | 'raise' | 'aim' | 'port';
export interface Weapon {
  side: 'L' | 'R';
  pose: Pose;
  draw: (k: Ink, t: number, a: string) => string;
}
const S = P.steel!;
const W = P.wood!;
const G = P.gold!;
const shaft = (k: Ink, t: number, c = W, w = 1.5) => k.limb(`M0 62V${t}`, c, w);
/** A long weapon: shaft and head; the head is drawn with y = 0 at the tip, pointing up. */
const staff = (
  head: (k: Ink, a: string) => string,
  o: { pose?: Pose; from?: number; col?: string; w?: number } = {},
): Weapon => ({
  side: 'L',
  pose: o.pose ?? 'hold',
  draw: (k, t, a) =>
    shaft(k, t + (o.from ?? 6) * 1.25, o.col, o.w) +
    `<g transform="translate(0 ${t}) scale(1.25)">${head(k, a)}</g>`,
});
/** A short weapon in the hand, drawn with the grip at y = 19; the edge is turned inwards. */
const hand = (draw: (k: Ink, a: string) => string, rot = -4): Weapon => ({
  side: 'L',
  pose: 'hold',
  draw: (k, _t, a) => `<g transform="scale(-1 1) rotate(${rot} 0 19)">${draw(k, a)}</g>`,
});
const hilt = (k: Ink, c = G) =>
  k.s('M-4 15.4H4V17.4H-4Z', c) + k.limb('M0 18V23', P.dark!, 1.6) + k.c(0, 24.6, 1.6, c);
const raise = (draw: (k: Ink, a: string) => string): Weapon => ({
  side: 'L',
  pose: 'raise',
  draw: (k, _t, a) => draw(k, a),
});
const bow = (d: string, y0: number, y1: number, w = 2, c = W, extra = ''): Weapon => ({
  side: 'R',
  pose: 'aim',
  draw: (k) =>
    k.l(`M0 ${y0}V${y1}`, P.white, 0.8) + k.limb(d, c, w) + (extra ? k.l(extra, P.dark, 2.6) : ''),
});
const pole =
  (d: string, c = S) =>
  (k: Ink) =>
    k.p(d, c);

export const WEAPONS: Record<string, Weapon> = {
  // --- spears --------------------------------------------------------------------------------
  spear: staff(pole('M0 0L2.7 6.4L1 11H-1L-2.7 6.4Z')),
  leafspear: staff(pole('M0 0Q4.4 6 1.2 13H-1.2Q-4.4 6 0 0Z')),
  broadspear: staff(pole('M0 0L4 5L3 13L1 15H-1L-3 13L-4 5Z')),
  wingspear: staff((k) => k.p('M0 0L2.7 6.4L1.2 10L5 11V13H-5V11L-1.2 10L-2.7 6.4Z', S)),
  longspear: staff((k) => k.p('M0 0L1.9 7L.9 10H-.9L-1.9 7Z', S), { pose: 'two' }),
  pike: staff((k) => k.p('M0 0L1.6 5L.9 7V15H-.9V7L-1.6 5Z', S), { pose: 'two', w: 1.2 }),
  tasselspear: staff(
    (k, a) =>
      k.p('M0 0L2.7 6.4L1 10H-1L-2.7 6.4Z', S) +
      k.s('M-1.4 10H1.4L3.6 16L1 15L0 17.4L-1 15L-3.6 16Z', a),
  ),
  barbspear: staff((k) => k.p('M0 0L3.6 9L1 7.4V13H-1V7.4L-3.6 9Z', S)),
  bonespear: staff(
    (k) => k.p('M0 0L1.4 4L3 5L1.4 7L3 9L1.4 11L1 15H-1L-1.4 11L-3 9L-1.4 7L-3 5L-1.4 4Z', P.bone!),
    { col: P.dark! },
  ),
  woodspear: staff(
    (k) =>
      k.p('M0 0Q2.6 6 1.2 15H-1.2Q-2.6 6 0 0Z', P.brown!) +
      k.l('M-1.6 13H1.6M-1.6 15H1.6', P.white, 1),
    { col: P.brown!, pose: 'two' },
  ),
  flintspear: staff(
    (k) => k.p('M0 0L3 4L2 10H-2L-3 4Z', '#4a4f5a') + k.l('M-1.8 11H1.8M-1.8 13H1.8', P.white, 1.2),
  ),
  bamboo: staff(
    (k) =>
      k.p('M-1.2 9L1.6 0V9Z', P.linen!) + k.l('M-1.6 16H1.6M-1.6 26H1.6M-1.6 36H1.6', INK, 0.8),
    { col: '#9aa05a', w: 2 },
  ),
  tombak: staff(
    (k) =>
      k.p('M0 0Q3.4 3 1.4 5.4Q-.4 7.4 1.8 9.6L1 14H-1L-1.8 9.6Q-3.8 7.4-1.8 5.4Q.4 3 0 0Z', S) +
      k.l('M-1.8 15H1.8', G, 1.6),
  ),
  zupin: staff(
    (k) => k.l('M-3 0V6Q-3 9.4 0 9.4T3 6V0', INK, 3.2) + k.l('M-3 0V6Q-3 9.4 0 9.4T3 6V0', S, 1.6),
    { from: 9 },
  ),
  trident: staff(
    (k) =>
      k.l('M-4 2V7Q-4 10 0 10T4 7V2M0 0V12', INK, 3) +
      k.l('M-4 2V7Q-4 10 0 10T4 7V2M0 0V12', S, 1.5),
    { from: 9 },
  ),
  harpoon: staff(
    (k) =>
      k.p('M0 0L3 4H1V6L3 9H1V13H-1V9L-3 9L-1 5V4H-3Z', P.bone!) +
      k.l('M1 13Q7 18 3 28', P.linen, 1.1),
  ),
  fishspear: staff((k) => k.l('M-2.6 0L-1 11M0-1V11M2.6 0L1 11M-1.8 12H1.8', P.bone, 1.4), {
    from: 10,
  }),
  lance: staff((k) => k.p('M0 0L2.2 6L1 9H-1L-2.2 6Z', S), { w: 1.9 }),
  pennon: staff(
    (k, a) => k.s('M.6 9L15 11.4L8 14L14 17.4L.6 18.6Z', a) + k.p('M0 0L2.4 6L1 9H-1L-2.4 6Z', S),
    { w: 1.8 },
  ),
  gonfanon: staff(
    (k, a) =>
      k.s('M.6 9H13L11 12L13 15L11 18L13 21H.6Z', a) +
      k.l('M4 10V20M8 10V20', P.white, 1) +
      k.p('M0 0L2.4 6L1 9H-1L-2.4 6Z', S),
    { w: 1.8 },
  ),
  tuglance: staff(
    (k, a) => k.s('M-1 10H1L4.6 21Q0 24-4.6 21Z', a) + k.p('M0 0L2.4 6L1 10H-1L-2.4 6Z', S),
    { w: 1.7 },
  ),
  hooklance: staff((k) => k.p('M0 0L2.2 6L1 8L1 10Q5 10 5 14Q3 12.4 1 13H-1L-1-8L-1 8L-2.2 6Z', S)),
  standard: staff((k, a) => k.s('M.8 3H18V9L13 12L18 15V20H.8Z', a) + k.c(0, 1, 1.6, G), {
    from: 2,
  }),
  javelins: {
    side: 'L',
    pose: 'hold',
    draw: (k, t) =>
      (
        [
          [-3, -9],
          [0, 0],
          [3, 9],
        ] as const
      )
        .map(
          ([x, r]) =>
            `<g transform="rotate(${r} 0 19)">${k.limb(`M${x / 3} 44V${t + 12}`, W, 1)}${k.p(`M${x / 3} ${t + 5}l1.7 6h-3.4z`, S)}</g>`,
        )
        .join(''),
  },
  reeds: {
    side: 'L',
    pose: 'hold',
    draw: (k, t) =>
      [-10, 0, 10]
        .map(
          (r) =>
            `<g transform="rotate(${r} 0 19)">${k.limb(`M0 42V${t + 10}`, P.linen!, 0.9)}${k.p(`M0 ${t + 3}l1.4 7h-2.8z`, P.bone!)}${k.l('M-1.4 38h2.8', P.red, 2)}</g>`,
        )
        .join(''),
  },
  // --- polearms and long axes ----------------------------------------------------------------
  daneaxe: staff(
    (k) =>
      k.p('M-1 6L-4 5Q-9 0-10.6 1.4Q-13 8-9.6 15Q-7.6 13-4 12L-1 11Z', S) +
      k.l('M-10.6 2Q-12.6 8-9.6 14', '#fff', 1),
    { pose: 'two', from: 3 },
  ),
  sparth: staff((k) => k.p('M-1 7L-4 6L-7-1Q-12 4-10 14Q-7 18-6 13L-1 12Z', S), {
    pose: 'two',
    from: 3,
  }),
  poleaxe: staff(
    (k) => k.p('M0 0L1.6 6H4L8 7.6L4 9.4L1.4 12H-1.4L-4 10L-9 13Q-7 8-9 3L-4 6H-1.6Z', S),
    { pose: 'two' },
  ),
  halberd: staff((k) => k.p('M0-1L1.6 7L6 8L9 11L1.6 13V17H-1.6V14L-8 17Q-9.6 11-8 5L-1.6 8Z', S), {
    pose: 'two',
  }),
  bill: staff((k) => k.p('M1 0L2 6L6 8L2 10V17H-1.6V11Q-5 13-8 10Q-9 5-5 1Q-6 5-3 6.4L-1 6Z', S), {
    pose: 'two',
  }),
  glaive: staff((k) => k.p('M-1.4 18V8Q-6 3 1-1Q5 6 1.6 18Z', S), { pose: 'two' }),
  voulge: staff((k) => k.p('M1.4 1V16H-1.4L-6 13V3L-1 0Z', S), { pose: 'two' }),
  bardiche: staff((k) => k.p('M1 3L1 8H-1.4V17L1 18L-3 21Q-9 12-6-1Q-3 3 1 3Z', S), {
    pose: 'two',
  }),
  menavlon: staff((k) => k.p('M0-2Q3.6 5 2 16H-2Q-3.6 5 0-2Z', S), { pose: 'two', w: 2.6 }),
  guandao: staff(
    (k, a) =>
      k.p('M1.4 17H-1.4Q-2 12-6.6 10Q-9 3-3-1Q-5 4-1 5L1 8Z', S) + k.s('M-1.6 17H1.6L3 22H-3Z', a),
    { pose: 'two' },
  ),
  ge: staff(
    (k, a) =>
      k.p('M0 0L2 6V9H7Q9 5 8 13Q6 11 2 12V15H-2V12L-8 11L-2 8V6Z', S) +
      k.s('M-1.6 15H1.6L3 20H-3Z', a),
    { pose: 'two' },
  ),
  halfmoon: staff((k) => k.l('M-6 0Q-5 8 0 8T6 0', INK, 4) + k.l('M-6 0Q-5 8 0 8T6 0', S, 2.4), {
    pose: 'two',
    from: 8,
  }),
  zhanma: staff((k, a) => k.p('M-1.6 24V4L2-1Q3 10 1.6 24Z', S) + k.s('M-3 23H3V25.6H-3Z', a), {
    pose: 'two',
    from: 24,
  }),
  naginata: staff(
    (k) => k.p('M-1.4 18Q0 8-5-1Q4 4 1.4 18Z', S) + k.l('M-2 18.6H2M-2 21H2', G, 1.4),
    { pose: 'two', col: P.crimson! },
  ),
  nagamaki: staff((k) => k.p('M-1.4 24Q-.4 10-4-1Q3.6 6 1.4 24Z', S) + k.l('M-3 24.6H3', G, 1.8), {
    pose: 'two',
    from: 24,
    col: P.dark!,
  }),
  yari: staff(
    (k) => k.p('M0-1L1.4 4V15H-1.4V4Z', S) + k.l('M-1.6 16H1.6M-1.6 18H1.6', P.red, 1.4),
    { pose: 'two', col: P.dark! },
  ),
  crossyari: staff((k) => k.p('M0-1L1.4 8L6 7L7 9L1.4 11V16H-1.4V11L-7 9L-6 7L-1.4 8Z', S), {
    pose: 'two',
    col: P.dark!,
  }),
  champi: staff(
    (k) =>
      k.p('M-1-1L-7-3Q-10 4-7 11L-1 8Z', P.bronze!) +
      k.p('M0-3L1.6 1L6 0L4 4L6 8L1.6 7L0 11L-1.6 7V1Z', G) +
      k.s('M-1.4 12H1.4L3.6 20H-3.6Z', P.red!),
    { pose: 'two', from: 4 },
  ),
  tepoz: staff(
    (k) =>
      k.p('M0-1Q5 5 3 17H-3Q-5 5 0-1Z', P.tan!) +
      k.l('M2.6 3L4.4 7L4 12M-2.6 3L-4.4 7L-4 12', INK, 1.8),
  ),
  taiaha: staff(
    (k) =>
      k.p('M0-1Q3.4 3 1.8 8L3 12H-3L-1.8 8Q-3.4 3 0-1Z', P.brown!) +
      k.l('M-2.6 13H2.6', P.red, 2) +
      k.l('M-2 15L-3 19M2 15L3 19', P.white, 1.4),
    { pose: 'two', col: P.brown!, w: 2.2 },
  ),
  paddleclub: staff(
    (k) =>
      k.p('M0-2Q6 4 4.4 14L1.4 20H-1.4L-4.4 14Q-6 4 0-2Z', P.brown!) +
      k.l('M-3 6L0 9L3 6M-3 11L0 14L3 11', P.bone, 1),
    { pose: 'two', from: 18, col: P.brown! },
  ),
  carvedclub: staff(
    (k) =>
      k.p('M-3.4 0H3.4L4.6 12L1.6 22H-1.6L-4.6 12Z', '#5a3a24') +
      k.l('M-3.6 4H3.6M-4 8H4M-4.2 12H4.2M-3 4L0 8L3 4M-3 12L0 8L3 12', P.bone, 0.8),
    { pose: 'two', from: 20, col: '#5a3a24', w: 2.2 },
  ),
  flail: staff(
    (k) =>
      k.l('M0 3L5 5', INK, 1.6) +
      k.limb('M5 5L7 18', W, 2.6) +
      k.l('M3.6 9h4M4.2 13h4M4.6 17h4.4', P.iron, 1.6),
    { pose: 'two', from: 3 },
  ),
  scythe: staff((k) => k.p('M-1.4 4Q-1 0 3 0Q12 0 15 9Q9 4.6 1.4 6Z', S), { pose: 'two', from: 3 }),
  warscythe: staff(
    (k) => k.p('M-1.4 16V6Q-2 0 4-3Q1 6 1.4 16Z', S) + k.l('M-2 14H2M-2 17H2', P.iron, 1.4),
    { pose: 'two' },
  ),
  pitchfork: staff(
    (k) =>
      k.l('M-4-1V6Q-4 10 0 10T4 6V-1M0 0V11', INK, 2.8) +
      k.l('M-4-1V6Q-4 10 0 10T4 6V-1M0 0V11', P.linen, 1.2),
    { from: 10 },
  ),
  hoe: staff((k) => k.p('M-1.4 1L-9 3L-10 8L-1.4 6Z', P.iron!), { from: 1 }),
  rake: staff((k) => k.l('M-6 2H6M-6 2V7M-3 2V7M0 2V7M3 2V7M6 2V7', P.linen, 1.8), { from: 2 }),
  spade: staff((k) => k.p('M-3.6 0H3.6V8Q0 12-3.6 8Z', P.iron!), { from: 9 }),
  quarterstaff: staff((k) => k.l('M-1.6 2H1.6', P.iron, 2), { pose: 'two', from: 0, w: 2.2 }),
  crook: staff(
    (k) => k.l('M0 8V4Q0-2 5-1Q9 1 7 5', INK, 3.4) + k.l('M0 8V4Q0-2 5-1Q9 1 7 5', W, 1.7),
    { from: 7 },
  ),
  digstick: staff((k) => k.p('M-1.4 0L1.6 6V16H-1.6Z', P.brown!) + k.l('M-4 20H4', W, 2.4), {
    w: 2.2,
  }),
  uruk: staff((k) => k.l('M0 0L8-3', W, 2.6) + k.l('M0 4H5', P.linen, 1.4), { from: 0, w: 2 }),
  ringstaff: staff(
    (k) => k.l('M0 6V9M4 3A4 4 0 1 1-4 3A4 4 0 1 1 4 3', G, 1.6) + k.l('M-4 5V8M4 5V8', G, 1.4),
    { from: 7 },
  ),
  // --- hand weapons ---------------------------------------------------------------------------
  sword: hand((k) => k.p('M-1.7 16V-8L0-11.6L1.7-8V16Z', S) + k.l('M0 13V-7', INK, 0.5) + hilt(k)),
  longsword: hand(
    (k) =>
      k.p('M-1.5 14V-15L0-18.6L1.5-15V14Z', S) +
      k.s('M-5.4 13.4H5.4V15.4H-5.4Z', G) +
      k.limb('M0 16V25', P.dark!, 1.7) +
      k.c(0, 27, 1.8, G),
    -6,
  ),
  greatsword: hand(
    (k) =>
      k.p('M-2 12V-16L0-19.6L2-16V12Z', S) +
      k.s('M-7 11.4L7 11.4L7 14H-7Z', P.iron!) +
      k.l('M-3 8H3', P.iron, 1.6) +
      k.limb('M0 15V28', P.crimson!, 1.9),
    -4,
  ),
  falchion: hand((k) => k.p('M-1.4 16V0Q-3-6-1-11Q5-8 1.6 16Z', S) + hilt(k)),
  sabre: hand((k) => k.p('M-1.4 16Q-1 2-7-10Q3-3 1.6 16Z', S) + hilt(k)),
  scimitar: hand((k) => k.p('M-1.4 16Q0 4-9-8Q-6-11-2-8Q5 0 1.6 16Z', S) + hilt(k), 0),
  jian: hand(
    (k, a) => k.p('M-1.4 16V-9L0-13L1.4-9V16Z', S) + hilt(k) + k.s('M-1 26H1L2.6 34H-2.6Z', a),
  ),
  dao: hand(
    (k, a) =>
      k.p('M-1.4 16V2Q-4-6-2-11Q6-6 1.6 16Z', S) + k.c(0, 16, 3, G) + k.limb('M0 18V24', a, 1.7),
  ),
  khanda: hand(
    (k) =>
      k.p('M-1.6 16L-2-6L-3-9L0-12L3-9L2-6L1.6 16Z', S) +
      k.s('M-5 14H5L3.4 17.4H-3.4Z', G) +
      k.limb('M0 18V23', P.dark!, 1.6) +
      k.l('M0 24V29', G, 1.8),
  ),
  curvedkhadga: hand((k) => k.p('M-1.4 16V6Q-5 0-3-8Q0-13 5-10Q0-7 2 0Q4 8 1.6 16Z', S) + hilt(k)),
  katana: hand(
    (k) =>
      k.p('M-1.2 14Q-1 2-4-10Q1.4-4 1.4 14Z', S) +
      k.s('M-3 13.4H3V15.4H-3Z', G) +
      k.limb('M0 16V26', P.dark!, 1.8) +
      k.l('M-1 19L1 21M1 19L-1 21M-1 23L1 25', P.white, 0.6),
  ),
  keris: hand(
    (k) =>
      k.p('M-1.6 16Q-4 12-1.6 9T-1.8 2T0-6Q3 0 1.6 5T2 12L4 16Z', S) +
      k.limb('M0 17V22', P.dark!, 2.2),
  ),
  klewang: hand(
    (k) =>
      k.p('M-1 16L-3-4L-1-9L4-6L1.6 16Z', S) +
      k.limb('M0 17V24', P.dark!, 2) +
      k.s('M-2 24L4 25L1 28Z', P.dark!),
  ),
  takoba: hand(
    (k) =>
      k.p('M-2.2 15V-8Q0-12 2.2-8V15Z', S) +
      k.s('M-4 14H4V18H-4Z', P.crimson!) +
      k.limb('M0 18V23', P.crimson!, 1.6) +
      k.c(0, 25, 1.9, G),
  ),
  broadblade: hand(
    (k) =>
      k.p('M-1.6 16L-4-6L0-11L4-6L1.6 16Z', S) +
      k.limb('M0 17V24', P.hide!, 2) +
      k.c(0, 25, 1.6, P.hide!),
  ),
  axe: hand((k) => k.limb('M0 28V-7', W, 1.7) + k.p('M-1-6L-8-9Q-10-3-7 4L-4 1L-1 0Z', S)),
  beardaxe: hand((k) => k.limb('M0 28V-7', W, 1.7) + k.p('M-1-7L-8-8Q-9 0-8 7L-5 6V0L-1-1Z', S)),
  smallaxe: hand((k) => k.limb('M0 28V-5', W, 1.6) + k.p('M-1-4L-6-6V1L-1 0ZM1-4H4V0H1Z', S)),
  tabar: hand(
    (k) =>
      k.limb('M0 28V-7', P.dark!, 1.7) +
      k.p('M-1-5L-5-8Q-11-1-5 6L-1 2Z', S) +
      k.p('M1-3L5-1.6L1 0Z', S),
  ),
  bronzeaxe: hand(
    (k) =>
      k.limb('M0 28V-6', W, 1.8) +
      k.p('M1-6V-1L-6 0L-8-7Q-6-5 1-6Z', P.bronze!) +
      k.l('M-1.6-5L1.6-1M-1.6-1L1.6-5', P.white, 1),
  ),
  tumiaxe: hand(
    (k) =>
      k.limb('M0 28V-4', W, 1.8) + k.p('M-1-3L-2-7Q-8-7-9-11Q0-8 9-11Q8-7 2-7L1-3Z', P.bronze!),
  ),
  tangaxe: hand(
    (k) =>
      k.limb('M0 28V-6', P.dark!, 1.8) +
      k.p('M1.6-3L-9-7Q-12-2-9 3Z', P.iron!) +
      k.p('M1.4-4L5-2.6L1.4-1Z', P.iron!),
  ),
  adze: hand(
    (k) =>
      k.limb('M0 28V-6', P.brown!, 1.8) +
      k.p('M1-6L-7-4L-8 3L-4-1L1-2Z', '#5a6660') +
      k.l('M-2-5V0', P.white, 1.4),
  ),
  throwknife: hand(
    (k) =>
      k.p('M-1 22V6L-8 4L-1 2V-4Q-2-10-9-11Q2-14 3-4L8-6L2 2V22Z', P.iron!) +
      k.limb('M0 17V24', P.hide!, 1.6),
  ),
  mace: hand(
    (k) =>
      k.limb('M0 28V0', P.iron!, 1.5) +
      k.p('M-1.6-9H1.6L5-6V-2L1.6 1H-1.6L-5-2V-6Z', S) +
      k.l('M-1.6-9V1M1.6-9V1', INK, 0.8),
  ),
  goldmace: hand(
    (k) =>
      k.limb('M0 28V0', P.dark!, 1.8) +
      k.c(0, -4, 5, G) +
      k.l('M-3.4-7Q0-1-3.4 0M3.4-7Q0-1 3.4 0M0-9V1', INK, 0.7),
  ),
  spikemace: hand(
    (k) =>
      k.limb('M0 28V0', W, 1.7) +
      k.p('M0-12L1.6-8L5-8L4-4L6-2L2.6 0L0 3L-2.6 0L-6-2L-4-4L-5-8L-1.6-8Z', P.iron!),
  ),
  bullmace: hand(
    (k) =>
      k.limb('M0 28V0', P.dark!, 1.7) +
      k.p('M-3-6Q-8-8-7-13Q-5-9-2-9H2Q5-9 7-13Q8-8 3-6L2 1Q0 3-2 1Z', S),
  ),
  starmace: hand(
    (k) =>
      k.limb('M0 28V0', W, 1.7) +
      k.p('M0-11L2-6.6L7-6L3.6-2.6L4 2L0 0L-4 2L-3.6-2.6L-7-6L-2-6.6Z', P.bronze!) +
      k.c(0, -4, 1.4, W),
  ),
  stonemace: hand(
    (k) =>
      k.limb('M0 28V0', W, 1.7) +
      k.p('M-5-3Q-5-8 0-8T5-3T0 2T-5-3Z', P.grey!) +
      k.l('M-4-1L4-5', P.white, 1),
  ),
  hammer: hand(
    (k) =>
      k.limb('M0 28V-4', P.iron!, 1.6) +
      k.p('M-6-6H1.6V-1H-6ZM1.6-6L8-3L1.6-1.6ZM-1-6L0-11L1-6Z', S),
  ),
  hflail: hand(
    (k) =>
      k.limb('M0 28V-2', W, 1.7) +
      k.l('M0-2Q5-8 7-1', P.iron, 1.2) +
      k.c(7, 2, 3, P.iron!) +
      k.l('M7-2V6M3 2H11', P.iron, 1.2),
  ),
  cudgel: hand(
    (k) => k.p('M-1.2 28L-3-6Q0-11 3-6L1.2 28Z', W) + k.l('M-1 0h.1M1.4-4h.1M0 6h.1', P.dark, 1.6),
  ),
  knobkerrie: hand((k) => k.limb('M0 28V-2', P.brown!, 1.6) + k.c(0, -5, 4, P.brown!)),
  bossclub: hand(
    (k) =>
      k.p('M-1.4 28L-2.6 4Q-6 0-5-6Q0-11 5-6Q6 0 2.6 4L1.4 28Z', P.brown!) +
      k.l('M-4-3H4M-3.4 1H3.4', P.bone, 1),
  ),
  macuahuitl: hand(
    (k) =>
      k.p('M-1.4 28V14L-2.8 12V-9H2.8V12L1.4 14V28Z', P.tan!) +
      k.s(
        'M-2.8-8L-5.6-6.6V-3.4L-2.8-2.4ZM-2.8-1.4L-5.6 0V3L-2.8 4ZM-2.8 5L-5.6 6.4V9L-2.8 10ZM2.8-8L5.6-6.6V-3.4L2.8-2.4ZM2.8-1.4L5.6 0V3L2.8 4ZM2.8 5L5.6 6.4V9L2.8 10Z',
        '#3a4048',
      ),
  ),
  stoneclub: hand(
    (k) =>
      k.limb('M0 28V-6', P.tan!, 2) +
      k.s(
        'M-1-6L-6-8L-5-3L-1-2ZM1-6L6-8L5-3L1-2ZM-1 0L-6-1L-5 4L-1 4ZM1 0L6-1L5 4L1 4Z',
        '#3a4048',
      ),
  ),
  macana: hand(
    (k) =>
      k.p('M-1.2 28L-1.6 12L-3.4-8Q0-11 3.4-8L1.6 12L1.2 28Z', '#4a3020') +
      k.l('M-1.4 20L1.4 22M-1.4 24L1.4 26', P.white, 1.1),
  ),
  gunclub: hand(
    (k) => k.p('M-1.4 28L-1 8L-6-4L-1-10L4-2L1.4 28Z', W) + k.p('M3-1L8 1L2.6 3Z', '#4a4f5a'),
  ),
  ballclub: hand(
    (k) => k.p('M-1.4 28L-1.4 6Q-1-3-6-4L-4-9Q3-9 2.4 6L1.4 28Z', W) + k.c(-6, -3, 3.6, P.brown!),
  ),
  patu: hand(
    (k) =>
      k.p('M-1.2 24L-1.6 14Q-6 4-3-3Q0-8 3-3Q6 4 1.6 14L1.2 24Z', '#3f6b5a') +
      k.l('M-1.2 21H1.2', P.white, 1),
  ),
  sharkclub: hand(
    (k) =>
      k.p('M-1.2 26L-3 10L-3-6Q0-9 3-6V10L1.2 26Z', P.brown!) +
      k.s(
        'M-3-5L-6-3.6L-3-2ZM-3-1L-6 .4L-3 2ZM-3 3L-6 4.4L-3 6ZM3-5L6-3.6L3-2ZM3-1L6 .4L3 2ZM3 3L6 4.4L3 6Z',
        P.white!,
      ),
  ),
  sickle: hand(
    (k) =>
      k.limb('M0 27V14', W, 1.9) +
      k.l('M0 14Q1 8 5 4Q8-2 2-7Q-3-9-6-6', INK, 3.6) +
      k.l('M0 14Q1 8 5 4Q8-2 2-7Q-3-9-6-6', S, 1.8),
  ),
  bolo: hand((k) => k.p('M-1 16V6Q-4-2-1-8Q5-6 4 2L1.4 16Z', S) + k.limb('M0 17V24', W, 2)),
  dagger: hand((k) => k.p('M-1.4 16L0 0L1.4 16Z', S) + hilt(k)),
  shortspear: hand((k) => k.limb('M0 40V-8', W, 1.4) + k.p('M0-18Q4-12 1.2-6H-1.2Q-4-12 0-18Z', S)),
  pick: hand(
    (k) => k.limb('M0 30V-6', W, 1.8) + k.p('M-10 0Q-6-7 0-7T10 0Q6-3 0-3T-10 0Z', P.iron!),
  ),
  mallet: hand(
    (k) =>
      k.limb('M0 28V-2', W, 1.8) + k.p('M-7-9H7V0H-7Z', P.tan!) + k.l('M-4-9V0M4-9V0', INK, 0.7),
  ),
  // --- thrown --------------------------------------------------------------------------------
  sling: raise(
    (k, a) =>
      k.l('M0 6Q-6-4-3-15M0 6Q5-2 1-15', a, 1.4) +
      k.p('M-4-15Q-1-12 2-15Q1-19-1-19T-4-15Z', P.hide!) +
      k.c(-1, -16.4, 1.9, P.grey!),
  ),
  staffsling: staff(
    (k) => k.l('M0 2Q8 0 9 10M0 2Q4 6 8 11', P.linen, 1.2) + k.c(9, 11.4, 2.6, P.grey!),
    { from: 1 },
  ),
  bola: raise(
    (k) =>
      k.l('M0 6L-5-10M0 6L0-14M0 6L5-9', P.hide, 1.3) +
      k.c(-5, -11.6, 2.7, P.grey!) +
      k.c(0, -15.6, 2.7, P.grey!) +
      k.c(5, -10.6, 2.7, P.grey!),
  ),
  atlatl: raise(
    (k, a) =>
      k.limb('M-6 10L34-23', P.linen!, 1.2) +
      k.p('M40-28L37-20.6L33.4-24.6Z', '#3a4048') +
      k.s('M-8 8.4L-12 15L-4 11Z', a) +
      k.limb('M0 7L-8 13', P.brown!, 2.2),
  ),
  hawkdart: raise(
    (k, a) =>
      k.limb('M-6 4L-6-17', P.linen!, 1.1) +
      k.limb('M-2 5L1-18', P.linen!, 1.1) +
      k.p('M-6-22L-4-16H-8Z', '#3a4048') +
      k.p('M1.6-23L3-17H-1Z', '#3a4048') +
      k.s('M-8 4H-4L-5-2H-7ZM-4 5H0L0-1H-2.6Z', a) +
      k.limb('M2 7L7-7', P.brown!, 2.2),
  ),
  javelin: raise((k) => k.limb('M-8 16L10-23', W, 1.3) + k.p('M13-29L12.4-21L7.8-23.2Z', S)),
  pot: raise(
    (k) =>
      k.s('M0-15Q5-10 2-6H-2Q-5-10 0-15Z', P.orange!) +
      k.q('M0-11Q2-8 1-6H-1Q-2-8 0-11Z', '#ffe08a') +
      k.p('M-2-6H2V-4Q7-3 6 2Q4 7 0 7T-6 2Q-7-3-2-4Z', '#9a5a3a') +
      k.l('M-5 0H5', P.saffron, 1.2),
  ),
  glasspot: raise(
    (k) =>
      k.s('M0-18Q4-13 1-10H-1Q-4-13 0-18Z', P.orange!) +
      k.p('M-1.4-10H1.4V-5Q6 0 5 5Q0 8-5 5Q-6 0-1.4-5Z', '#3f7a6a') +
      k.l('M-3 0Q-3 3-1 4', '#d8f0e0', 1.2),
  ),
  stone: raise((k) => k.p('M-4 0Q-5-5 0-6T5-1T0 4T-4 0Z', P.grey!)),
  horn: raise(
    (k, a) => k.p('M4 8Q-6 6-7-8L-2-9Q-1 0 6 3Z', P.bone!) + k.l('M-6.4-4L-1.8-5M-3 3L0-1', a, 1.4),
  ),
  // --- bows, crossbows, guns -----------------------------------------------------------------
  longbow: bow('M0-27Q9 6 0 40', -27, 40, 2.1, '#a87a44'),
  selfbow: bow('M0-18Q8 6 0 30', -18, 30, 1.9),
  shortbow: bow('M0-11Q8 8 0 27', -11, 27, 1.8),
  reflexbow: bow('M-1-14Q3-15 4-11Q9 0 3 8Q9 16 4 27Q3 31-1 30', -14, 30, 2, P.dark!),
  hornbow: bow('M-2-15Q4-19 4-12Q9-3 3 7Q9 17 4 26Q4 33-2 29', -15, 29, 2.2, '#7a3a22', 'M3 4V10'),
  bigreflex: bow(
    'M-3-18Q4-22 5-14Q10-4 3 7Q10 18 5 28Q4 36-3 32',
    -18,
    32,
    2.2,
    P.dark!,
    'M3 3V11',
  ),
  yumi: bow('M0-26Q4-26 6-14Q8 2 3 14Q6 24 0 33', -26, 33, 1.9, P.crimson!, 'M3.4 11V17'),
  bamboobow: bow('M0-24Q10 6 0 36', -24, 36, 2.4, '#a8a05a', 'M4.4-2H6M4.8 12H6.6'),
  flatbow: bow('M0-20Q7-12 6 6Q7 24 0 32', -20, 32, 2.6, P.brown!),
  hunterbow: bow('M0-13Q7-4 4 8Q7 20 0 28', -13, 28, 1.8, P.hide!, 'M2-9L4-7M2 24L4 22'),
  angledbow: bow('M-1-15L6-6L2 7L6 20L-1 29', -15, 29, 2, P.wood!),
  featherbow: bow('M0-20Q8 6 0 32', -20, 32, 1.8, P.dark!, 'M0-20L-4-23M0 32L-4 35'),
  crossbow: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.l('M-12 0L0 8L12 0', P.white, 0.8) +
      k.limb('M0 40V-6', W, 3) +
      k.limb('M-12 0Q-8-7 0-7T12 0', P.dark!, 2) +
      k.l('M-2.6-7Q-3-13 0-13T2.6-7', P.iron, 1.6) +
      k.l('M0 26L5 32', P.iron, 1.4),
  },
  steelbow: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.l('M-11 0L0 14L11 0', P.white, 0.8) +
      k.limb('M0 40V-6', P.dark!, 3.2) +
      k.limb('M-11 0Q-8-6 0-6T11 0', S, 2) +
      k.p('M-4 24H4V32H-4Z', P.iron!) +
      k.l('M-8 26H8', P.iron, 1.8) +
      k.l('M-2.6-7Q-3-12 0-12T2.6-7', P.iron, 1.6),
  },
  heavybow: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.l('M-13 2L0 12L13 2', P.white, 0.8) +
      k.limb('M0 40V-8', W, 3.4) +
      k.limb('M-13 2Q-10-8 0-8T13 2', '#7a3a22', 2.8) +
      k.l('M-4-8L-5-14H5L4-8', P.iron, 1.8) +
      k.l('M-1.6-3V8', P.linen, 1.2),
  },
  woodbow: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.l('M-11 3L0 9L11 3', P.white, 0.8) +
      k.limb('M0 36V-3', '#a8864a', 2.4) +
      k.limb('M-11 3Q0-9 11 3', '#a8864a', 1.8) +
      k.l('M0 12V-9', P.linen, 1) +
      k.l('M0 26L4 30', P.bone, 1.4),
  },
  cranequin: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.l('M-11 0L0 10L11 0', P.white, 0.8) +
      k.limb('M0 40V-6', W, 3.2) +
      k.limb('M-11 0Q0-10 11 0', S, 2.4) +
      k.c(3, 20, 4, P.iron!) +
      k.l('M3 20L10 25', P.iron, 1.8) +
      k.l('M-1 16V4', P.iron, 1.4),
  },
  arquebus: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.limb('M0 14V-19', P.iron!, 2.6) +
      k.p('M-2.4 4H2.4V22L4 38L-3 40L-3.4 22Z', W) +
      k.l('M2.6 12Q8 9 6 3', P.linen, 1.3) +
      k.dot(6, 2.6, 1.3, P.orange!),
  },
  schioppo: {
    side: 'R',
    pose: 'port',
    draw: (k) =>
      k.p('M-3-18H3L2.4-6H4L3.6 4H-3.6L-4-6H-2.4Z', P.bronze!) +
      k.limb('M0 40V5', W, 2.6) +
      k.l('M-3.6 1H3.6M-3-14H3', INK, 0.9),
  },
  gonne: {
    side: 'L',
    pose: 'two',
    draw: (k, t) =>
      k.limb(`M0 60V${t + 18}`, W, 2) +
      k.p(`M-3 ${t}H3V${t + 20}H-3Z`, P.iron!) +
      k.l(`M-3.6 ${t + 4}H3.6M-3.6 ${t + 11}H3.6M-3.6 ${t + 18}H3.6`, INK, 1.3),
  },
  chongtong: {
    side: 'L',
    pose: 'two',
    draw: (k, t) =>
      k.limb(`M0 60V${t + 18}`, P.dark!, 2) +
      k.p(
        `M-2.6 ${t}H2.6L3.6 ${t + 12}Q5 ${t + 16} 3 ${t + 20}H-3Q-5 ${t + 16}-3.6 ${t + 12}Z`,
        P.bronze!,
      ) +
      k.l(`M-3 ${t + 5}H3M-3.4 ${t + 9}H3.4M-3.6 ${t + 13}H3.6`, INK, 0.9),
  },
  thanco: {
    side: 'L',
    pose: 'two',
    draw: (k, t) =>
      k.limb(`M0 60V${t + 20}`, '#9aa05a', 2.2) +
      k.p(
        `M-3.6 ${t}H3.6L2.2 ${t + 6}V${t + 13}L4 ${t + 15}V${t + 21}H-4V${t + 15}L-2.2 ${t + 13}V${t + 6}Z`,
        P.bronze!,
      ),
  },
  firelance: {
    side: 'L',
    pose: 'two',
    draw: (k, t) =>
      k.limb(`M0 60V${t + 10}`, W, 1.7) +
      k.p(`M-3 ${t + 12}H3V${t + 27}H-3Z`, '#b8a05a') +
      k.l(`M-3 ${t + 16}H3M-3 ${t + 22}H3`, P.red, 1.4) +
      k.s(`M0 ${t - 2}Q6 ${t + 4} 3 ${t + 12}H-3Q-6 ${t + 4} 0 ${t - 2}Z`, P.orange!) +
      k.q(`M0 ${t + 3}Q2.6 ${t + 7} 1.4 ${t + 12}H-1.4Q-2.6 ${t + 7} 0 ${t + 3}Z`, '#ffe08a'),
  },
  match: raise(
    (k) =>
      k.limb('M0 16V-5', W, 1.4) +
      k.l('M0-5Q4-8 2-12', P.linen, 1.4) +
      k.dot(2, -12.4, 1.6, P.orange!),
  ),
  // --- arrows and tools held by missile troops ------------------------------------------------
  arrow: {
    side: 'L',
    pose: 'hold',
    draw: (k) =>
      k.limb('M0 34V-7', P.linen!, 0.8) +
      k.p('M0-13L2-7H-2Z', S) +
      k.s('M-2 27H2V34H-2Z', P.white!),
  },
  arrows3: {
    side: 'L',
    pose: 'hold',
    draw: (k) =>
      [-12, 0, 12]
        .map(
          (r) =>
            `<g transform="rotate(${r} 0 19)">${k.limb('M0 34V-5', P.linen!, 0.7)}${k.p('M0-11L1.8-5H-1.8Z', S)}</g>`,
        )
        .join(''),
  },
  broadarrow: {
    side: 'L',
    pose: 'hold',
    draw: (k) =>
      k.limb('M0 34V-6', P.linen!, 0.8) +
      k.p('M0-13L5-3L0-6L-5-3Z', P.iron!) +
      k.s('M-2 27H2V34H-2Z', P.red!),
  },
  firearrow: {
    side: 'L',
    pose: 'hold',
    draw: (k) =>
      k.limb('M0 34V-6', P.linen!, 0.8) +
      k.p('M-2.6-6H2.6V3H-2.6Z', '#c8b070') +
      k.s('M0-18Q5-12 2-6H-2Q-5-12 0-18Z', P.orange!) +
      k.q('M0-13Q2-9 1-6H-1Q-2-9 0-13Z', '#ffe08a'),
  },
  bolt: {
    side: 'L',
    pose: 'hold',
    draw: (k) =>
      k.limb('M0 30V6', P.linen!, 1) + k.p('M0-1L2.2 6H-2.2Z', S) + k.s('M-2 24H2V30H-2Z', P.hide!),
  },
  bonearrow: {
    side: 'L',
    pose: 'hold',
    draw: (k) =>
      k.limb('M0 34V-3', P.tan!, 0.8) +
      k.p('M0-14L2-9L.9-8L2-5L-2-5L-.9-8L-2-9Z', P.bone!) +
      k.s('M-2 26Q3 29 2 34H-2Z', P.jade!),
  },
  paddle: staff(
    (k) => k.p('M0-2Q5 3 4 13L1.4 19H-1.4L-4 13Q-5 3 0-2Z', W) + k.l('M0 2V15', INK, 0.7),
    { from: 17 },
  ),
  oar: staff((k, a) => k.p('M-2.6 0H2.6L2 18H-2Z', a), { from: 17 }),
};
