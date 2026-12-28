/**
 * Dress and armour of the unit pictures, from the neck (y = 9) to the hem (y = 53), with the arms
 * and legs that go with them, and things worn over them (cloaks, sashes, quivers, banners).
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK, PIGMENT as P, type Ink } from './ink.ts';
import { emblem } from './shields.ts';

const T =
  'M-5 9.4C-11 10.4-14.4 12.6-15 19L-12.4 36L-15 53H15L12.4 36L15 19C14.4 12.6 11 10.4 5 9.4C2 12.4-2 12.4-5 9.4Z';
/** From the neck to the waist only. */
const CHEST =
  'M-5 9.4C-11 10.4-14.4 12.6-15 19L-12.4 36H12.4L15 19C14.4 12.6 11 10.4 5 9.4C2 12.4-2 12.4-5 9.4Z';
const SHORT =
  'M-5 9.4C-11 10.4-14.4 12.6-15 19L-12.4 34L-13.4 44H13.4L12.4 34L15 19C14.4 12.6 11 10.4 5 9.4C2 12.4-2 12.4-5 9.4Z';
const LONG =
  'M-5 9.4C-11 10.4-14.4 12.6-15 19L-12.6 36L-16.4 68Q0 72 16.4 68L12.6 36L15 19C14.4 12.6 11 10.4 5 9.4C2 12.4-2 12.4-5 9.4Z';
const SKIRT = 'M-12.6 35H12.6L15 53Q0 56-15 53Z';
const BELT = 'M-12.6 33.6H12.6V37H-12.6Z';

export type Legs = 'hose' | 'boots' | 'bare' | 'wide' | 'greaves' | 'robe' | 'wraps';
export interface Body {
  a: string;
  b: string;
  draw: (k: Ink, a: string, b: string, skin: string, em: string) => string;
  /** Colour of the sleeves; `skin` for bare arms. */
  arm: 'a' | 'b' | 'skin' | 'mail' | 'steel' | 'lam' | 'white';
  /** Bare from the elbow down. */
  fore?: boolean;
  legs: Legs;
}
const B = (
  a: string,
  b: string,
  arm: Body['arm'],
  legs: Legs,
  draw: Body['draw'],
  fore = false,
): Body => ({ a: P[a] ?? a, b: P[b] ?? b, arm, legs, draw, fore });

const belt = (k: Ink, c = P.dark!) => k.s(BELT, c) + k.s('M-1.8 33H1.8V37.6H-1.8Z', P.gold!);
const chestLines = (k: Ink, skin: string) =>
  k.l('M-9 22.6Q-4 25.4 0 21.8Q4 25.4 9 22.6M0 22V32', darken(skin, 0.4), 0.8);
const loin = (k: Ink, a: string, b: string) =>
  k.p('M-12.6 33.4H12.6L13.6 47Q0 50-13.6 47Z', a) +
  k.s('M-12.8 32.6H12.8V36H-12.8ZM-3 35H3L2.4 51H-2.4Z', b);
const PAULDRON = 'M-7 9.6C-14 8.6-19 12-18.6 21Q-14 23-10.6 21.4Z';
const flip = (body: string) => body + `<g transform="scale(-1 1)">${body}</g>`;

export const BODIES: Record<string, Body> = {
  // --- cloth ---------------------------------------------------------------------------------
  tunic: B(
    'brown',
    'linen',
    'a',
    'hose',
    (k, a, b) => k.p(T, a) + k.s('M-5 9.4C-2 13 2 13 5 9.4L6.6 9.8Q0 17-6.6 9.8Z', b) + belt(k),
  ),
  tunictrim: B(
    'red',
    'gold',
    'a',
    'hose',
    (k, a, b) => k.p(T, a) + k.l('M-5.6 10Q0 16 5.6 10M0 14V26M-14.6 50.6H14.6', b, 2.2) + belt(k),
  ),
  work: B(
    'linen',
    'tan',
    'a',
    'wraps',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.s('M-2.6 9.8L0 19L2.6 9.8Q0 12.4-2.6 9.8Z', darken(a, 0.45)) +
      k.l('M-12.6 35Q0 38 12.6 35M4 36L5.4 42', b, 1.7),
    true,
  ),
  smock: B(
    'tan',
    'brown',
    'a',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.l('M-2 10.6L1.6 22M3 11L-.4 20', INK, 0.7) +
      k.s('M-13 40H-4V49H-14Z', b) +
      k.l('M-12.6 35Q0 38 12.6 35', b, 1.7),
    true,
  ),
  doublet: B(
    'red',
    'white',
    'a',
    'hose',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.l('M0 11V44', INK, 0.8) +
      k.l('M0 15h.1M0 20h.1M0 25h.1M0 30h.1', b, 2) +
      belt(k),
  ),
  parti: B(
    'red',
    'white',
    'b',
    'hose',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.q('M0 12.2L5 9.4C11 10.4 14.4 12.6 15 19L12.4 34L13.4 44H0Z', b) +
      k.l(SHORT) +
      belt(k),
  ),
  slashed: B(
    'red',
    'saffron',
    'b',
    'hose',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.l('M-11 14L-9 32M-7 12L-6 33M-3 13V33M3 13V33M7 12L6 33M11 14L9 32', b, 1.9) +
      belt(k),
  ),
  robe: B(
    'indigo',
    'white',
    'a',
    'wide',
    (k, a, b) =>
      k.p(T, a) +
      k.l('M-6 10L5 28M6 10L-4 25', INK, 4) +
      k.l('M-6 10L5 28M6 10L-4 25', b, 2.4) +
      k.s(BELT, b),
  ),
  coat: B(
    'red',
    'indigo',
    'a',
    'boots',
    (k, a, b) =>
      k.p(T, a) +
      k.l('M-5 10Q2 17 10 22L9 53', INK, 4) +
      k.l('M-5 10Q2 17 10 22L9 53', b, 2.4) +
      k.s(BELT, P.dark!) +
      k.l('M-9 37v5M-5 37v4', P.gold, 1.2),
  ),
  frogged: B(
    'red',
    'gold',
    'a',
    'boots',
    (k, a, b) =>
      k.p(T, a) +
      k.l('M0 12V53', INK, 0.8) +
      k.l('M-7 16H7M-7.4 20H7.4M-7.4 24H7.4M-7 28H7M-6.6 32H6.6', b, 1.4) +
      k.s(BELT, P.dark!),
  ),
  furcoat: B(
    'brown',
    'tan',
    'a',
    'boots',
    (k, a, b) =>
      k.p(T, a) +
      k.s('M-5 9.4C-10 10-13 12-14 15L-3 20L-4 53H4L3 20L14 15C13 12 10 10 5 9.4L0 16Z', b) +
      k.l('M-9 13l1 2M-5 14l1 2M5 14l-1 2M9 13l-1 2M-3 26h2M1 31h2M-3 40h2M1 45h2', INK, 0.6),
  ),
  leine: B(
    'saffron',
    'green',
    'a',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.l('M-8 36L-10 52M-4 36L-5 53M0 36V53M4 36L5 53M8 36L10 52', darken(a, 0.4), 0.8) +
      k.p(
        'M-5 9.4C-11 10.4-14.4 12.6-15 19L-13 28L-5 26L0 14L5 26L13 28L15 19C14.4 12.6 11 10.4 5 9.4Q0 14-5 9.4Z',
        b,
      ),
  ),
  plaid: B(
    'green',
    'red',
    'a',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.p('M-14.6 17Q-14 11-6 9.4L14 30L11 44Z', b) +
      k.tex('M-14.6 17Q-14 11-6 9.4L14 30L11 44Z', 'plaid', P.white, 0.6) +
      k.c(-9, 14, 2, P.gold!),
  ),
  qaba: B(
    'white',
    'gold',
    'a',
    'boots',
    (k, a, b) => k.p(LONG, a) + k.l('M-5 10Q1 15 2 22V68', b, 2) + k.s(BELT, P.dark!),
  ),
  longrobe: B(
    'white',
    'red',
    'a',
    'robe',
    (k, a, b) =>
      k.p(LONG, a) +
      k.l('M0 12V26M-8 40L-10 66M8 40L10 66M0 40V68', darken(a, 0.35), 0.8) +
      k.s(BELT, b),
  ),
  boubou: B(
    'white',
    'indigo',
    'a',
    'robe',
    (k, a, b) =>
      k.p(
        'M-5 9.4C-13 10-20 16-22 34L-17 38L-18 66Q0 71 18 66L17 38L22 34C20 16 13 10 5 9.4C2 12.4-2 12.4-5 9.4Z',
        a,
      ) +
      k.s('M-5 10H5L4 24L0 28L-4 24Z', b) +
      k.l('M-2 14H2M-2 18H2M-2 22H2', a, 1) +
      k.l('M-12 24L-13 62M12 24L13 62', darken(a, 0.35), 0.8),
  ),
  shamma: B(
    'white',
    'red',
    'skin',
    'robe',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      k.p('M15 19C14.4 12.6 11 10.4 6 9.4L-12.6 33L-15 60Q0 64 15 60L12.4 36Z', a) +
      k.l('M7 10.4L-12 34M10 11.4L-11 38', b, 1.7) +
      k.l('M-6 38L-8 60M2 34L1 61M8 30L9 60', darken(a, 0.3), 0.8),
  ),
  hunter: B(
    'brown',
    'bone',
    'a',
    'bare',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.s('M-9 16h4v4H-9ZM-3 20h4v4H-3ZM4 15h4v4H4ZM5 25h4v4H5ZM-10 26h4v4H-10Z', b) +
      k.l('M-12 44V49M-8 44V50M-4 44V49M0 44V50M4 44V49M8 44V50M12 44V49', a, 1.6),
    true,
  ),
  buckskin: B(
    'tan',
    'bone',
    'a',
    'hose',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.l(
        'M-14 19l-2 5M-10 13l-2 6M14 19l2 5M10 13l2 6M-12 44V50M-7 44V50M-2 44V50M3 44V50M8 44V50M12 44V50',
        a,
        1.4,
      ) +
      k.c(0, 20, 3.6, b),
  ),
  unku: B(
    'red',
    'white',
    'skin',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.s('M-8 9.6H8L0 25Z', b) +
      k.l('M-5.4 14H5.4M-3 18.6H3M-13.4 47H13.4', a === P.red ? P.dark : P.red, 1.6),
  ),
  unkucheck: B(
    'white',
    'black',
    'skin',
    'bare',
    (k, a, b) => k.p(T, a) + k.tex(T, 'check', b, 1) + k.s('M-8 9.6H8L0 25Z', P.red!) + k.l(T),
  ),
  unkustep: B(
    'red',
    'saffron',
    'skin',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.s('M-13.6 27H-9V31H-4V35H4V31H9V27H13.6L12.6 40H-12.6Z', b) +
      k.l('M-13.4 48H13.4', b, 2),
  ),
  tocapu: B(
    'red',
    'gold',
    'skin',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.s('M-12.6 24H12.6L12.4 40H-12.6Z', b) +
      k.l('M-6.4 24V40M0 24V40M6.4 24V40M-12.6 32H12.6', INK, 0.9) +
      k.l('M-11 28h3M-4.6 26v4M2 28h3M8 26l3 3M-11 34l3 3M-4.6 36h3M2 34v4M8 36h3', P.crimson, 1.4),
  ),
  // --- little or none ------------------------------------------------------------------------
  bare: B(
    'red',
    'white',
    'skin',
    'bare',
    (k, a, b, s) => k.p(CHEST, s) + chestLines(k, s) + loin(k, a, b),
  ),
  bareshawl: B(
    'white',
    'red',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      k.p('M-14.4 17C-14 12-10 10-6 9.8L13 33L10 37Z', a) +
      k.l('M-11 12L11 35', b, 1.2) +
      loin(k, a, b),
  ),
  dhoti: B(
    'white',
    'red',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      k.p('M-12.6 33H12.6L13 60L3 54L0 40L-3 54L-13 60Z', a) +
      k.l('M-9 38L-10 56M-5 38L-6 54M5 38L6 54M9 38L10 56', darken(a, 0.35), 0.8) +
      k.s(BELT, b),
  ),
  sampot: B(
    'ochre',
    'red',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      k.p('M-12.6 33H12.6L12 49L2 46L0 40L-2 46L-12 49Z', a) +
      k.s('M-12.8 32.4H12.8V36H-12.8ZM-2 35L-5 52L0 49L5 52L2 35Z', b),
  ),
  cape: B(
    'white',
    'red',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      loin(k, b, P.white!) +
      k.p('M-7 9.8Q-1 12 8 9.4C15 11 18 24 17 56L6 58Q9 34 1 18Q-8 18-13 14Z', a) +
      k.l('M15 53L6.6 55', b, 2) +
      k.c(-6, 12, 2.2, a),
  ),
  tapa: B(
    'linen',
    'dark',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      k.p('M-13 29H13L15 53H-15Z', a) +
      k.l(
        'M-13 33.6L-9 38L-5 33.6L-1 38L3 33.6L7 38L11 33.6M-14 44H14M-14 48L-10 44M-6 48L-2 44M2 48L6 44M10 48L14 44',
        b,
        1.2,
      ),
  ),
  leafskirt: B(
    'leaf',
    'green',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      k.p('M-12.6 33H12.6L15 50L11 48L8 52L4 48L0 53L-4 48L-8 52L-11 48L-15 50Z', a) +
      k.l('M-8 36L-9 48M-4 36V48M0 36V50M4 36V48M8 36L9 48', b, 1.1),
  ),
  featherskirt: B(
    'red',
    'saffron',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      k.p('M-12.6 33H12.6L14 46L10 50L6 46L2 50L-2 50L-6 46L-10 50L-14 46Z', a) +
      k.l('M-10 36V47M-6 36V45M-2 36V48M2 36V48M6 36V45M10 36V47', b, 1.6),
  ),
  hidecape: B(
    'hide',
    'linen',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      chestLines(k, s) +
      loin(k, b, a) +
      k.p('M-6 9.4Q-14 11-15.6 20L-17 52L-8 56L-6 30L8 9.6Q0 13-6 9.4Z', a) +
      k.l('M-13 30l1 3M-12 40l1 3M-10 22l1 3', darken(a, 0.4), 1),
  ),
  leopard: B('ochre', 'red', 'skin', 'bare', (k, a, b, s) => {
    const d = 'M-6 9.4Q-14 11-15.6 20L-13 36L-9 50L-5 44L-3 30L9 10Q0 13-6 9.4Z';
    return (
      k.p(CHEST, s) +
      chestLines(k, s) +
      loin(k, b, P.white!) +
      k.p(d, a) +
      k.tex(d, 'spot', INK, 0.85)
    );
  }),
  // --- padded --------------------------------------------------------------------------------
  gambeson: B(
    'linen',
    'brown',
    'a',
    'hose',
    (k, a, b) => k.p(T, a) + k.tex(T, 'quilt') + k.l('M-6 10Q0 15 6 10', b, 2.4) + k.s(BELT, b),
  ),
  jack: B(
    'white',
    'red',
    'a',
    'hose',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.tex(SHORT, 'diam') +
      k.s('M-1.6 15H1.6V20H6V23H1.6V30H-1.6V23H-6V20H-1.6Z', b) +
      belt(k),
  ),
  aketon: B('saffron', 'mail', 'a', 'hose', (k, a) => {
    const c =
      'M-6 9.4C-13 10.4-17 13-17.6 23L-9 27L0 30L9 27L17.6 23C17 13 13 10.4 6 9.4Q0 14-6 9.4Z';
    return k.p(LONG, a) + k.tex(LONG, 'quilt') + k.p(c, P.mail!) + k.tex(c, 'mail') + belt(k);
  }),
  ichca: B(
    'white',
    'red',
    'skin',
    'bare',
    (k, a, b) => k.p(SHORT, a) + k.tex(SHORT, 'diam') + k.l('M-6 10Q0 15 6 10M-13 42.6H13', b, 1.8),
  ),
  ichcalong: B(
    'linen',
    'jade',
    'skin',
    'bare',
    (k, a, b) =>
      k.p(T, a) +
      k.tex(T, 'quilt') +
      k.s('M-13.4 27H13.4V31H-13.4Z', b) +
      k.l('M-6 10Q0 15 6 10', b, 2),
  ),
  feathersuit: B(
    'red',
    'saffron',
    'a',
    'hose',
    (k, a, b) =>
      k.p(T, a) + k.tex(T, 'feather', INK, 0.65) + k.l('M-14.4 21.6H14.4M-12.6 34H12.6', b, 2.4),
  ),
  jaguarsuit: B(
    'saffron',
    'white',
    'a',
    'hose',
    (k, a, b) =>
      k.p(T, a) + k.tex(T, 'spot', INK, 0.9) + k.s('M-5 10Q0 16 5 10L3 24Q0 28-3 24Z', b),
  ),
  eaglesuit: B(
    'brown',
    'white',
    'a',
    'hose',
    (k, a, b) =>
      k.p(T, a) +
      k.tex(T, 'feather', P.bone, 0.6) +
      k.s('M-8 11L-4 24L0 16L4 24L8 11Q0 15-8 11Z', b),
  ),
  quiltsahel: B('red', 'white', 'a', 'boots', (k, a, b) => {
    const d =
      'M-5 9.4C-13 10-17 14-17.6 24L-14 36L-18 60Q0 64 18 60L14 36L17.6 24C17 14 13 10 5 9.4C2 12.4-2 12.4-5 9.4Z';
    return k.p(d, a) + k.tex(d, 'diam', b, 0.9) + k.l('M-6 10Q0 15 6 10M-13.4 36H13.4', b, 2.2);
  }),
  quiltstripe: B('white', 'indigo', 'a', 'boots', (k, a, b) => {
    const d =
      'M-5 9.4C-13 10-17 14-17.6 24L-14 36L-18 60Q0 64 18 60L14 36L17.6 24C17 14 13 10 5 9.4C2 12.4-2 12.4-5 9.4Z';
    return (
      k.p(d, a) +
      k.tex(d, 'stripe', b, 0.9) +
      k.s('M-6 11H6L4 24H-4Z', P.hide!) +
      k.s(BELT, P.hide!)
    );
  }),
  indquilt: B(
    'white',
    'red',
    'a',
    'wide',
    (k, a, b) =>
      k.p(T, a) +
      k.tex(T, 'quilt') +
      k.l('M-5 10Q0 18 8 22V34', b, 2) +
      k.s('M-12.8 32.6H12.8V38H-12.8ZM3 37L9 50L4 51L0 38Z', b),
  ),
  lacquer: B(
    'dark',
    'red',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      k.p('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.6 22L12.4 36H-12.4L-12.6 22Z', a) +
      k.l('M-12 20H12M-12.4 25H12.4M-12.4 30H12.4', b, 1.4) +
      loin(k, P.ochre!, b),
  ),
  leather: B(
    'hide',
    'linen',
    'b',
    'hose',
    (k, a, b) =>
      k.p(T, b) +
      k.p('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.8 20L12.4 38H-12.4L-12.8 20Z', a) +
      k.l('M-11 24Q0 28 11 24M0 14V38', INK, 0.8) +
      k.l('M-8 14l1 8M8 14l-1 8', P.gold, 1.4),
  ),
  hidearmour: B(
    'hide',
    'red',
    'skin',
    'bare',
    (k, a, b, s) =>
      k.p(CHEST, s) +
      loin(k, b, P.white!) +
      k.p('M-7 10Q0 14 7 10L13.6 18L12.6 40H-12.6L-13.6 18Z', a) +
      k.l('M-12 21H12M-12.4 27H12.4M-12.4 33H12.4', INK, 0.9) +
      k.l('M-9 24h.1M-3 24h.1M3 24h.1M9 24h.1M-9 30h.1M-3 30h.1M3 30h.1M9 30h.1', P.bone, 1.7),
  ),
  // --- mail and plates -----------------------------------------------------------------------
  mail: B(
    'mail',
    'red',
    'mail',
    'hose',
    (k, a, b) => k.p(SKIRT, b) + k.p(SHORT, P.mail!) + k.tex(SHORT, 'mail') + belt(k),
  ),
  maillong: B(
    'mail',
    'red',
    'mail',
    'boots',
    (k, a) => k.p(T, a) + k.tex(T, 'mail') + k.l('M0 38V53', INK, 0.9) + belt(k),
  ),
  surcoat: B(
    'white',
    'red',
    'mail',
    'greaves',
    (k, a, b, s, em) =>
      k.p(T, a) +
      k.l('M-6 38L-7 52M0 40V53M6 38L7 52', darken(a, 0.35), 0.8) +
      (em ? k.clip(T, `<g transform="translate(0 23)">${emblem(k, em, b, 7.4)}</g>`) : '') +
      k.s(BELT, P.dark!),
  ),
  scale: B(
    'steel',
    'red',
    'b',
    'boots',
    (k, a, b) =>
      k.p(SKIRT, b) + k.p(SHORT, a) + k.tex(SHORT, 'scale', INK, 0.7) + k.s(BELT, P.dark!),
  ),
  lamellar: B(
    'steel',
    'red',
    'b',
    'boots',
    (k, a, b) =>
      k.p(SKIRT, b) +
      k.p(SHORT, a) +
      k.tex(SHORT, 'lam', INK, 0.75) +
      k.l('M-13.6 21H13.6M-12.8 28.6H12.8', b, 1.2) +
      k.s(BELT, P.dark!),
  ),
  lammail: B(
    'steel',
    'gold',
    'mail',
    'boots',
    (k, a, b) =>
      k.p(T, P.mail!) +
      k.tex(T, 'mail') +
      k.p('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.8 20L12.4 42H-12.4L-12.8 20Z', a) +
      k.tex('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.8 20L12.4 42H-12.4L-12.8 20Z', 'lam', INK, 0.75) +
      k.s(BELT, b),
  ),
  klivanion: B(
    'bronze',
    'red',
    'b',
    'boots',
    (k, a, b) =>
      k.p(SKIRT, b) +
      k.l('M-11 38V52M-7 38V53M-3 38V54M1 38V54M5 38V53M9 38V52', P.white, 2) +
      k.p(CHEST, a) +
      k.tex(CHEST, 'lam', INK, 0.75) +
      flip(k.l('M-13 13L-18 21M-11 12L-15 22', P.white, 2)) +
      k.s('M-13.6 20H13.6L13.2 24H-13.4Z', b) +
      k.l('M-2 24L-5 31M2 24L5 31', b, 1.6),
  ),
  brig: B(
    'red',
    'gold',
    'mail',
    'greaves',
    (k, a, b) => k.p(SHORT, a) + k.tex(SHORT, 'riv', b, 1) + k.l('M0 12V44', INK, 0.8) + belt(k),
  ),
  brigblack: B(
    'indigo',
    'steel',
    'b',
    'greaves',
    (k, a, b) => k.p(SHORT, a) + k.tex(SHORT, 'riv', P.gold, 1) + flip(k.p(PAULDRON, b)) + belt(k),
  ),
  plate: B(
    'steel',
    'red',
    'steel',
    'greaves',
    (k, a, b) =>
      k.p('M-12.6 36H12.6L15 48Q0 52-15 48Z', a) +
      k.l('M-13 40Q0 43 13 40M-14 44Q0 47 14 44', INK, 0.8) +
      k.p(CHEST, a) +
      k.l('M0 13V34M-11 30Q0 36 11 30', INK, 0.8) +
      k.l('M-8 15Q-9 22-7 28', '#fff', 1.4) +
      flip(k.p(PAULDRON, a) + k.l('M-17.8 17Q-14 18.6-11.4 17.6', INK, 0.7)) +
      k.s(BELT, b),
  ),
  platecoat: B(
    'steel',
    'red',
    'steel',
    'greaves',
    (k, a, b, s, em) =>
      k.p(SHORT, b) +
      (em ? `<g transform="translate(0 24)">${emblem(k, em, P.gold!, 7)}</g>` : '') +
      flip(k.p(PAULDRON, a) + k.l('M-17.8 17Q-14 18.6-11.4 17.6', INK, 0.7)) +
      k.s('M-6 9.4Q0 15 6 9.4L4.6 14Q0 17-4.6 14Z', a) +
      belt(k),
  ),
  fluted: B(
    'steel',
    'gold',
    'steel',
    'greaves',
    (k, a, b) =>
      k.p('M-12.6 36H12.6L16 47Q0 52-16 47Z', a) +
      k.p(CHEST, a) +
      k.l(
        'M0 14V33M-3 14L-6 31M3 14L6 31M-6 14L-10 28M6 14L10 28M-8 37L-10 48M0 37V50M8 37L10 48',
        INK,
        0.7,
      ) +
      flip(
        k.p('M-7 9.6C-15 6.6-21 12-20 22Q-14 24-10.6 21.4Z', a) +
          k.l('M-17 12L-17.6 21M-13 11L-14 21', INK, 0.7),
      ) +
      k.l('M-12.4 35.4H12.4', b, 2),
  ),
  halfplate: B(
    'steel',
    'red',
    'b',
    'hose',
    (k, a, b) =>
      k.p(SHORT, b) +
      k.p('M-9 11.4Q0 16 9 11.4L13 19L11 34Q0 38-11 34L-13 19Z', a) +
      k.l('M0 14V35', INK, 0.8) +
      k.l('M-7 17Q-8 23-6 29', '#fff', 1.3) +
      k.s(BELT, P.dark!),
  ),
  mirror: B(
    'red',
    'gold',
    'a',
    'boots',
    (k, a, b) =>
      k.p(T, a) +
      k.s('M-11 11L-6 9.8L4 34H-4Z', darken(a, 0.3)) +
      k.c(0, 23, 7.4, P.steel!) +
      k.l('M-3 20Q-1 18 2 18.4', '#fff', 1.2) +
      k.l('M-12 13L-5.6 19M12 13L5.6 19M-12 33L-5.6 27M12 33L5.6 27', b, 1.4) +
      k.s(BELT, P.dark!),
  ),
  mailplate: B(
    'mail',
    'gold',
    'mail',
    'boots',
    (k, a, b) =>
      k.p(T, a) +
      k.tex(T, 'mail') +
      k.s('M-8 14H-1V22H-8ZM1 14H8V22H1ZM-8 24H-1V32H-8ZM1 24H8V32H1Z', P.steel!) +
      k.l('M-4.5 16V20M4.5 16V20M-4.5 26V30M4.5 26V30', b, 1.2) +
      k.s(BELT, P.dark!),
  ),
  ghulam: B(
    'red',
    'gold',
    'mail',
    'boots',
    (k, a, b) =>
      k.p(LONG, a) +
      k.tex(LONG, 'zig', b, 0.8) +
      k.p('M-9 11.4Q0 16 9 11.4L13 19L12.4 36H-12.4L-13 19Z', P.steel!) +
      k.tex('M-9 11.4Q0 16 9 11.4L13 19L12.4 36H-12.4L-13 19Z', 'lam', INK, 0.75) +
      k.s(BELT, b),
  ),
  // --- East Asia -----------------------------------------------------------------------------
  cnlam: B('steel', 'red', 'b', 'boots', (k, a, b) => {
    const s = 'M-7 9.6C-14 8.6-19 12-19 24L-12 26L-8 14Z';
    return (
      k.p(SKIRT, b) +
      k.p(T, a) +
      k.tex(T, 'lam', INK, 0.75) +
      flip(k.p(s, a) + k.tex(s, 'scale', INK, 0.75)) +
      k.l('M-7 11Q0 19 7 11', b, 2.6) +
      k.s(BELT, b)
    );
  }),
  cnmirror: B(
    'gold',
    'red',
    'b',
    'boots',
    (k, a, b) =>
      k.p(SKIRT, b) +
      k.p(CHEST, a) +
      k.tex(CHEST, 'scale', INK, 0.6) +
      k.c(-5.6, 20.6, 4.6, P.steel!) +
      k.c(5.6, 20.6, 4.6, P.steel!) +
      flip(k.p(PAULDRON, a)) +
      k.l('M0 12V34', b, 2) +
      k.s(BELT, b),
  ),
  cncoat: B(
    'red',
    'white',
    'a',
    'wraps',
    (k, a, b) =>
      k.p(SHORT, a) +
      k.l('M-6 10L4 26M6 10L-3 24', INK, 3.6) +
      k.l('M-6 10L4 26M6 10L-3 24', b, 2.2) +
      k.c(0, 27, 4.4, b) +
      k.s(BELT, P.dark!),
  ),
  krcoat: B(
    'indigo',
    'gold',
    'a',
    'boots',
    (k, a, b) =>
      k.p(LONG, a) +
      k.tex(LONG, 'riv', b, 1) +
      k.l('M0 12V68M-14.8 65H14.8', P.red, 1.8) +
      k.s(BELT, P.red!),
  ),
  yoroi: B('red', 'black', 'a', 'wide', (k, a, b) => {
    const s = 'M-9 11L-19.6 12.6L-21 30L-11 30Z';
    return (
      k.p('M-13 35H13L17 54H-17Z', a) +
      k.tex('M-13 35H13L17 54H-17Z', 'bar', b, 0.9) +
      k.p(CHEST, a) +
      k.s('M-8.6 13H8.6V26H-8.6Z', P.ochre!) +
      k.tex('M-8.6 13H8.6V26H-8.6Z', 'ring', P.dark, 0.8) +
      k.l('M-12 29H12M-12 32.6H12', b, 1.6) +
      flip(k.p(s, a) + k.tex(s, 'bar', b, 0.9))
    );
  }),
  domaru: B(
    'indigo',
    'white',
    'b',
    'wraps',
    (k, a, b) =>
      k.p('M-13 35H-5L-6 50H-16ZM-4 35H4V50H-4ZM5 35H13L16 50H6Z', a) +
      k.p('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.8 20L12.4 36H-12.4L-12.8 20Z', a) +
      k.tex('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.8 20L12.4 36H-12.4L-12.8 20Z', 'bar', b, 0.7) +
      k.l('M-8 11L-9 17M8 11L9 17', b, 1.6),
  ),
  okegawa: B(
    'black',
    'red',
    'b',
    'wraps',
    (k, a, b) =>
      k.p('M-12.6 36H-5L-6 48H-15ZM-4 36H4V48H-4ZM5 36H12.6L15 48H6Z', a) +
      k.p('M-9 12L-6 9.8Q0 15 6 9.8L9 12L12.8 20L12.4 36H-12.4L-12.8 20Z', a) +
      k.l('M-12 21H12M-12 26H12M-12 31H12', P.grey, 0.7) +
      k.c(0, 23, 3.4, b),
  ),
  kesa: B(
    'grey',
    'ochre',
    'a',
    'wide',
    (k, a, b) =>
      k.p(T, a) +
      k.l('M-5.4 10L2 20', P.white, 2.4) +
      k.p('M-14.6 17Q-14 11-6 9.4L13 32L11 44Z', b) +
      k.l('M-10 13L11.6 40M-8 22L6 26M-2 28L8 30', INK, 0.7),
  ),
};

/** Worn behind the shoulders: `x=cloak.red`. */
export const BACK: Record<string, (k: Ink, c: string, em: string) => string> = {
  cloak: (k, c) => k.p('M-7 9.6Q-17 12-18.6 24L-21 62Q0 67 21 62L18.6 24Q17 12 7 9.6Z', c),
  furcloak: (k, c) =>
    k.p(
      'M-7 9.6Q-17 12-18.6 24L-21 58L-16 55L-12 60L-6 56L0 61L6 56L12 60L16 55L21 58L18.6 24Q17 12 7 9.6Z',
      c,
    ),
  quiver: (k, c) =>
    k.s('M9 8L15-8L19-6L14 12Z', c) +
    k.l('M14-6L16-13M16-6L19-13M15-9l-1.6-3.6M18-9l2.6-2', P.white, 1.5),
  quiverl: (k, c) =>
    k.s('M-9 8L-15-6L-11-8L-6 6Z', c) + k.l('M-14-6L-17-13M-12-7L-13-14', P.white, 1.6),
  banner: (k, c, em) =>
    k.limb('M15 58V-17', P.wood!, 1.2) +
    k.p('M15.6-18H26V2L20.6-2L15.6 2Z', c) +
    (em ? `<g transform="translate(20 -9)">${emblem(k, em, P.white!, 4)}</g>` : ''),
  sashimono: (k, c, em) =>
    k.limb('M13 40V-19H20', P.dark!, 1) +
    k.p('M13.6-18.6H23.4V6H13.6Z', c) +
    (em ? `<g transform="translate(18.4 -10)">${emblem(k, em, P.white!, 3.8)}</g>` : ''),
  pamitl: (k, c) =>
    k.limb('M8 40L12-6', P.wood!, 1.2) +
    k.p('M6-7L20-18L23 1Z', c) +
    k.l('M9-7L20-14M10-5L21-6', P.gold, 1.2) +
    k.s('M18-18L25-20L22-15Z', P.jade!),
  fanback: (k, c) =>
    [-66, -44, -22, 22, 44, 66]
      .map(
        (r, i) =>
          `<path transform="translate(0 16) rotate(${r})" d="M0 0Q-5-16 0-29Q5-16 0 0Z" fill="${i % 2 ? P.jade : c}"/>`,
      )
      .join(''),
  net: (k, c) => k.p('M9 10L20 14L21 34L11 36Z', c) + k.tex('M9 10L20 14L21 34L11 36Z', 'diam'),
  paddle: (k, c) => k.limb('M10 50L16-4', c, 1.5) + k.s('M14-3Q12-14 17.6-18Q22-13 18.6-3Z', c),
  pavise: (k, c, em) =>
    k.p('M3-9Q13-13 23-9V46H3Z', c) +
    (em ? `<g transform="translate(13 6)">${emblem(k, em, P.white!, 6)}</g>` : ''),
  horsetail: (k, c) =>
    k.limb('M15 58V-16', P.wood!, 1.2) +
    k.c(15, -17, 1.6, P.gold!) +
    k.s('M12.6-14H17.6L20 4Q15 8 11 4Z', c),
};

/** Worn over the chest: `x=sash.red`. */
export const FRONT: Record<string, (k: Ink, c: string, em: string) => string> = {
  sash: (k, c) => k.l('M-12 14L11 35', INK, 4.4) + k.l('M-12 14L11 35', c, 2.8),
  crossbelt: (k, c) =>
    k.l('M-11 14L10 34M11 14L-10 34', INK, 3.2) + k.l('M-11 14L10 34M11 14L-10 34', c, 1.8),
  waist: (k, c) => k.s('M-13 32H13V38H-13ZM-8 37L-11 50L-6 49L-4 38Z', c),
  necklace: (k, c) => k.l('M-7 11Q0 23 7 11', c, 1.8) + k.dot(0, 17.4, 1.7, c),
  collar: (k, c) =>
    k.p('M-8 9.6Q0 15 8 9.6L12 14Q0 25-12 14Z', c) + k.l('M-9 13Q0 20 9 13', INK, 0.6),
  gorget: (k, c) => k.l('M-6 10L0 17L6 10', P.dark, 1) + k.c(0, 20, 3.8, c),
  shells: (k, c) =>
    k.l('M-7 11Q0 22 7 11', P.dark, 0.8) +
    k.l('M-6 13.4v2.4M-3.4 16v2.6M0 17v2.8M3.4 16v2.6M6 13.4v2.4', c, 1.9),
  amulets: (k, c) =>
    k.l('M-9 12L4 30', P.dark, 1) +
    k.s('M-8 14H-4.6V18H-8ZM-4.6 19H-1V23H-4.6ZM-1 24H2.6V28H-1Z', c),
  beads: (k, c) => k.l('M-6 10Q-7 28 0 30T6 10', c, 2),
  tabard: (k, c, em) =>
    k.p('M-8 11Q0 15 8 11L9 46H-9Z', c) +
    (em ? `<g transform="translate(0 24)">${emblem(k, em, P.white!, 6)}</g>` : ''),
  badge: (k, c, em) => `<g transform="translate(-6 20)">${emblem(k, em || 'cross', c, 3.6)}</g>`,
  furcollar: (k, c) =>
    k.p('M-7 9Q-16 10-17 18L-12 17L-9 21L-5 17L0 21L5 17L9 21L12 17L17 18Q16 10 7 9Q0 13-7 9Z', c),
  spaulders: (k, c) => flip(k.p(PAULDRON, c)),
  aillettes: (k, c) => flip(k.s('M-19 6H-11V16H-19Z', c)),
  tattoo: (k) =>
    k.l(
      'M-12 16Q-8 14-5 18T-3 24M12 16Q8 14 5 18T3 24M-11 26Q-7 23-4 28M11 26Q7 23 4 28',
      '#2b3a44',
      1.2,
    ),
  bodypaint: (k, c) => k.l('M-12 17H-4M-12 21H-5M12 17H4M12 21H5M-10 28H10', c, 1.9),
  belt: (k, c) => k.s(BELT, c) + k.s('M-2 32.6H2V38H-2Z', P.gold!),
  scarf: (k, c) => k.s('M-7 9Q0 15 7 9L9 13Q3 18 3 27L-1 28Q-1 18-9 13Z', c),
  pelt: (k, c) => {
    const d = 'M-6 9.4Q-15 10-17 19Q-10 24-3 18L0 14L3 18Q10 24 17 19Q15 10 6 9.4Q0 14-6 9.4Z';
    return k.p(d, c) + k.tex(d, 'spot', INK, 0.8);
  },
  plates: (k, c) => k.l('M-6 18H6M-6 23H6M-6 28H6', c, 2.6),
  rope: (k, c) =>
    k.l('M-12 16Q0 34 12 18', c, 2.6) + k.l('M-9 20l2 1M-4 25l2 .6M2 26l2-1M7 22l2-1', INK, 0.6),
  sword: (k, c) =>
    k.l('M10 32L17 55', INK, 4) +
    k.l('M10 32L17 55', c, 2.4) +
    k.l('M7 34L13 31.6M9 31L7.6 27', P.gold, 1.7),
  dagger: (k, c) => k.l('M-3 36L-9 27', c, 2.4) + k.l('M-9.4 29.4L-6.6 27.6', P.gold, 1.4),
  keris: (k, c) => k.s('M4 38L9 28L12 26L11 30L8 40Z', c),
  mirrorplate: (k, c) => k.c(0, 22, 5, c) + k.l('M-2 20Q0 18.4 2 19.4', '#fff', 1),
};

/** Legs from the hem to the ground (y = 75). */
export function legs(k: Ink, kind: Legs, cloth: string, skin: string): string {
  const both = (body: string) => flip(body);
  const shoe = (c: string) => k.s('M-9.6 71H-3.4L-3.2 75H-12.4Q-12 72-9.6 71Z', c);
  switch (kind) {
    case 'hose':
      return both(k.limb('M-6.4 46V71', cloth, 4.6) + shoe(P.dark!));
    case 'wraps':
      return both(
        k.limb('M-6.4 42V71', cloth, 5) +
          k.l('M-9 58H-4M-9 62H-4M-9 66H-4', INK, 0.7) +
          shoe(P.hide!),
      );
    case 'boots':
      return both(
        k.limb('M-6.6 46V60', cloth, 5.4) +
          k.s('M-9.8 57H-3.2V71L-3 75H-13Q-12.4 72-9.6 71Z', P.dark!),
      );
    case 'greaves':
      return both(
        k.limb('M-6.4 46V71', P.steel!, 4.8) +
          k.l('M-8.8 57H-4', INK, 1) +
          k.s('M-9.6 70.6H-3.4L-3 75H-13.4Q-12 72-9.6 70.6Z', P.iron!),
      );
    case 'wide':
      return both(
        k.p('M-11.6 46H-1L-2 66H-11Z', cloth) +
          k.limb('M-6.6 67V72', lighten(cloth, 0.3), 3) +
          shoe(P.dark!),
      );
    case 'bare':
      return both(
        k.limb('M-6.4 45V71', skin, 4.4) +
          k.s('M-9.4 71.6H-3.4L-3.2 74.6H-12Q-11.6 72.4-9.4 71.6Z', skin) +
          k.l('M-12 75H-3.2', P.hide, 1.4),
      );
    case 'robe':
      return both(k.s('M-9 68H-3L-2.8 74.6H-11.6Q-11 71-9 68Z', P.hide!));
  }
}
