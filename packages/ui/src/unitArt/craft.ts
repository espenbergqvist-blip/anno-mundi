/**
 * Ships, boats and siege engines of the unit pictures. Everything is drawn once in the tile's own
 * window (x -24…24, y -20…28; the waterline or the ground at y = 20) and enlarged on the card.
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK, PIGMENT as P, type Ink } from './ink.ts';
import { emblem } from './shields.ts';

const G = P.gold!;
const W = P.wood!;
const planks = (k: Ink, d: string) => k.l(d, INK, 0.6);

/** Hulls: outline and planking; facing right. */
const HULLS: Record<string, (k: Ink, c: string, b: string) => string> = {
  longship: (k, c, b) =>
    k.p('M-22 6Q-24 1-20 2Q-19 12-13 14H13Q19 12 20 2Q24 1 22 6Q21 20 11 22H-11Q-21 20-22 6Z', c) +
    planks(k, 'M-19 16.4H19M-16 19H16') +
    k.l('M-21.6 4Q-20 0-18 4M21.6 4Q20 0 18 4', b, 1.3),
  snekkja: (k, c, b) =>
    k.p(
      'M-22 8Q-25-1-19-5Q-15-3-19-1Q-20 11-13 14H13Q18 12 17-3L15-7L21-8Q24-6 21-3Q23 20 11 22H-11Q-20 20-22 8Z',
      c,
    ) +
    planks(k, 'M-19 16.4H19M-16 19H16') +
    k.dot(19, -5.6, 0.9, G) +
    k.l('M17-2Q14-4 13-1M18 2Q15 1 14 4', b, 1.4),
  skeid: (k, c, b) =>
    k.p(
      'M-23 10Q-25 0-21-4Q-18-9-15-5Q-19-4-19 2L-17 13H15L18-6Q17-11 22-12L24-9L20-6Q22 16 14 21H-15Q-22 19-23 10Z',
      c,
    ) +
    planks(k, 'M-20 15.6H19M-18 18.4H17') +
    k.l('M17 0h5M17.4 4h4.6M17 8h4.6', b, 1.6) +
    k.dot(21.4, -10, 0.9, INK),
  knarr: (k, c) =>
    k.p('M-20 6Q-22 0-18 0Q-17 9-11 11H11Q17 9 18 0Q22 0 20 6Q19 22 9 24H-9Q-19 22-20 6Z', c) +
    planks(k, 'M-18 14.6H18M-16 18H16M-14 21H14') +
    k.s('M-8 7H-1V11H-8ZM0 8H6V11H0Z', P.linen!),
  cog: (k, c, b) =>
    k.p('M-20 5L-16 20Q0 26 15 20L20 3L13 9H-13Z', c) +
    planks(k, 'M-17.6 12.6H17M-16.6 16.4H16M-14 20H13') +
    k.p('M-23-1H-12V8H-20Z', b) +
    k.l('M-23-1V-3H-20.6V-1M-18.6-1V-3H-16V-1M-14-1V-3H-12V-1', INK, 1) +
    k.p('M14 0H22V4L19 7H14Z', b),
  galley: (k, c, b) =>
    k.p('M-23 4Q-24 12-16 18H14L25 13L15 12H-15Q-19 9-19 3Z', c) +
    k.p('M-23 4Q-24-4-17-3Q-13-2-13 5L-15 12Q-20 10-23 4Z', b) +
    k.l('M-21 0Q-17-2-14 2M-18 12H15', INK, 0.7),
  greatgalley: (k, c, b) =>
    k.p('M-23 0Q-24 14-15 21H12Q19 18 25 8L15 9H-14Z', c) +
    planks(k, 'M-18 13H18M-17 17H15') +
    k.p('M-24-2H-12V9H-19Z', b) +
    k.l('M-22 1h8M-21 5h7', INK, 0.7) +
    k.p('M12 3H19V9H12Z', b),
  dromon: (k, c, b) =>
    k.p('M-24 1Q-24 14-16 20H13L20 15L26 7L15 9H-14Q-18 8-19 2Q-19-3-23-5Z', c) +
    k.l('M-20 12.6H17', b, 1.6) +
    k.p('M-7-1H3V9H-7Z', W) +
    k.l('M-7-1V-3H-4.6V-1M-3.4-1V-3H-.6V-1M.6-1V-3H3V-1', INK, 0.9) +
    k.s('M15 5L22 3L21 7L15 8Z', P.bronze!),
  chelandion: (k, c, b) =>
    k.p('M-23 3Q-23 18-14 22H13Q20 19 23 6L15 9H-14Q-19 8-19 2Z', c) +
    k.p('M-23 3Q-24-5-16-5L-13 1L-14 9Q-20 9-23 3Z', b) +
    k.p('M-6 12H4V21H-6Z', P.dark!) +
    k.l('M-6 21L-10 25', W, 2) +
    k.s('M-2 21C-3 16 0 14 2 14L3.6 16.6L1.4 17.4L2 21Z', '#a8622f'),
  dhow: (k, c, b) =>
    k.p('M-20 4H-13Q-8 13 4 13Q14 12 24 3Q20 19 8 22H-11Q-18 19-20 4Z', c) +
    planks(k, 'M-17 15H18M-15.6 18.4H14') +
    k.l('M-19.6 6.6H-13', b, 1.8),
  sambuk: (k, c, b) =>
    k.p('M-22-2H-12V9Q0 14 11 11L24 0Q22 18 10 22H-10Q-20 18-22-2Z', c) +
    planks(k, 'M-19 14H19M-17 18H15') +
    k.l('M-20 2h6M-20 6h6', b, 2),
  sewn: (k, c, b) =>
    k.p('M-19 5L-15 13H12L17 1L20-7L24-6L19 8Q16 20 9 22H-10Q-17 19-19 5Z', c) +
    k.l(
      'M-15 16L-13 18L-11 16L-9 18L-7 16L-5 18L-3 16L-1 18L1 16L3 18L5 16L7 18L9 16L11 18L13 16',
      b,
      0.9,
    ) +
    k.dot(21, -4, 1.1, P.white!) +
    k.l('M18 1Q13 3 14 7', b, 1.4),
  junk: (k, c, b) =>
    k.p('M-23-2L-19 20Q0 25 17 20L23 2L15 7H-11L-13-2Z', c) +
    planks(k, 'M-20 11H20M-19 15H19') +
    k.p('M-24-6H-12L-13 3H-22Z', b) +
    k.l('M-21-2h6', INK, 1.2) +
    k.c(19, 9, 1.8, P.white!) +
    k.dot(19.4, 9, 0.9, INK),
  bigjunk: (k, c, b) =>
    k.p('M-24-4L-20 22Q0 27 18 22L24 0L16 5H-11L-12-4Z', c) +
    planks(k, 'M-21 9H21M-20 13H20M-19 17H19') +
    k.p('M-24-10H-11L-12-3H-23Z', b) +
    k.p('M-13-10H-22L-20-13H-14Z', darken(b, 0.3)) +
    k.s('M-8 11h3v3h-3zM-1 11h3v3h-3zM6 11h3v3h-3z', P.dark!) +
    k.c(20, 7, 2, P.white!) +
    k.dot(20.4, 7, 1, INK),
  spiked: (k, c, b) =>
    k.p('M-22 4L-17 21H16L22 3L15 7H-15Z', c) +
    planks(k, 'M-19 13H18M-18 17H17') +
    k.s(
      'M-16 7L-14.6 1L-13 7ZM-11 7L-9.6 1L-8 7ZM-6 7L-4.6 1L-3 7ZM-1 7L.4 1L2 7ZM4 7L5.4 1L7 7ZM9 7L10.4 1L12 7Z',
      P.steel!,
    ) +
    k.p('M16 3H24L20 12Z', b) +
    k.s('M20 6L28 5L21 9Z', P.iron!),
  kobaya: (k, c, b) =>
    k.p('M-22 8L-18 20H12Q20 17 25 6L16 11H-18Z', c) +
    planks(k, 'M-19 15H18') +
    k.p('M-15 3H10V11H-15Z', b) +
    k.l('M-10 3V11M-5 3V11M0 3V11M5 3V11', INK, 0.8) +
    k.s('M-13 6h1.6v2h-1.6zM-8 6h1.6v2h-1.6zM-3 6h1.6v2h-1.6zM2 6h1.6v2H2zM7 6h1.6v2H7z', INK),
  canoe: (k, c, b) =>
    k.p('M-24 11Q-20 14-14 14H14Q20 14 24 11Q20 21 12 22H-12Q-20 21-24 11Z', c) +
    k.l('M-19 17.4H19', b, 1.2),
  highcanoe: (k, c, b) =>
    k.p('M-24 2Q-19 13-12 14H12Q19 13 24 2Q25 20 12 22H-12Q-25 20-24 2Z', c) +
    k.l('M-21 12L-17 17L-13 14.6L-9 18L-5 14.6L-1 18L3 14.6L7 18L11 14.6L15 18L20 12', b, 1.2),
  piragua: (k, c, b) =>
    k.p('M-25 9L-16 13H16L25 5L20 18Q0 24-20 18Z', c) +
    k.l('M-18 15.6H19', b, 1.4) +
    k.s('M21 6L26 1L25 8Z', b),
  warcanoe: (k, c, b) =>
    k.p('M-20 14L-23-6L-19-12L-17-4L-16 13H14L20 4L25 3Q22 20 12 22H-14Q-19 20-20 14Z', c) +
    k.l('M-21-6h3M-21.4-2h4M-20.6 2h3.6M-20 6h3.4', b, 1.3) +
    k.l('M-18 17H18', b, 1.2),
  twin: (k, c, b) =>
    k.p('M-24 7Q-18 12-12 12H14Q20 12 25 5Q22 16 12 17H-12Q-22 16-24 7Z', darken(c, 0.25)) +
    k.p('M-14 8H12V13H-14Z', b) +
    k.l('M-8 8V13M-2 8V13M4 8V13', INK, 0.7) +
    k.p('M-23 11Q-17 17-12 17H13Q19 17 24 10Q21 22 12 23H-12Q-21 22-23 11Z', c),
  twinhouse: (k, c, b) =>
    k.p('M-24 6Q-18 12-12 12H14Q20 12 25 4Q22 16 12 17H-12Q-22 16-24 6Z', darken(c, 0.25)) +
    k.p('M-15 7H13V13H-15Z', b) +
    k.p('M-12 7V1Q-5-6 2 1V7Z', P.linen!) +
    k.l('M-12 3Q-5-2 2 3M-5-2V7', INK, 0.7) +
    k.p('M-23 11Q-17 17-12 17H13Q19 17 24 10Q21 22 12 23H-12Q-21 22-23 11Z', c),
  garuda: (k, c, b) =>
    k.p(
      'M-24-3Q-23 13-13 15H12Q17 13 17 4L14 1L18-4Q20-8 23-6L22-2L26-1L22 2Q22 21 12 22H-14Q-26 20-24-3Z',
      c,
    ) +
    k.l('M-20 17.6H19', b, 1.6) +
    k.s('M17 5L9 1L10 7L16 10Z', b) +
    k.dot(21, -3.4, 1, INK),
  naga: (k, c, b) =>
    k.p(
      'M-25-6Q-20-4-21 3Q-20 13-13 14H12Q18 13 17 3Q16-8 22-12Q26-8 22 3Q22 21 11 22H-13Q-26 20-25-6Z',
      c,
    ) +
    k.l('M-19 17.4H18M18-2h4M18 2h4', b, 1.5) +
    k.s('M22-12L20-17L24-15L27-16L25-10Z', b) +
    k.dot(21.6, -9, 1, INK),
  jong: (k, c, b) =>
    k.p('M-23-1L-19 20Q0 26 17 20L24-1L15 7H-13Z', c) +
    planks(k, 'M-20 11H20M-20 14H20M-19 17H18') +
    k.p('M-22-5H-12V5L-20 3Z', b) +
    k.l('M-17 2L-20 22M-13 6L-15 22', W, 1.7) +
    k.l('M24-1L27-6', W, 1.6),
  bigjong: (k, c, b) =>
    k.p('M-24-3L-20 21Q0 27 18 21L25-3L16 5H-13Z', c) +
    planks(k, 'M-21 9H21M-21 12.6H21M-20 16H19M-19 19.4H18') +
    k.p('M-23-8H-11V4L-21 2Z', b) +
    k.p('M12-1H20V5H12Z', b) +
    k.l('M-18 0L-21 22M-14 6L-16 22', W, 1.8) +
    k.s('M-6 6.6H-2V9H-6ZM2 6.6H6V9H2Z', P.bronze!) +
    k.l('M-4 7L-7 4M4 7L1 4', P.bronze, 2.4),
  indship: (k, c, b) =>
    k.p('M-24-6Q-16-1-14 8H13Q17 1 24-7Q25 13 13 22H-13Q-25 13-24-6Z', c) +
    planks(k, 'M-20 11H20M-18 15H18M-15 19H15') +
    k.c(18, 5, 2, P.white!) +
    k.dot(18.4, 5, 1, INK) +
    k.l('M-22 1Q-18 3-17 9', b, 1.8),
  indgreat: (k, c, b) =>
    k.p('M-24-7Q-17-3-15 6H14Q18-1 25-8Q26 14 14 23H-14Q-26 14-24-7Z', c) +
    planks(k, 'M-20 12H20M-18 16H18') +
    k.p('M-14-1H-4V6H-14ZM4-1H13V6H4Z', b) +
    k.l('M-14-1V-3H-11.4V-1M-6.6-1V-3H-4V-1M4-1V-3H6.6V-1M10.4-1V-3H13V-1', INK, 1) +
    k.s('M18-1L28-4L26 1L20 4Z', G),
  raft: (k, c, b) =>
    k.p('M-23 17L-20 13H21L25 17L21 21H-20Z', c) +
    k.l('M-21 15.6H23M-22 18.4H22', INK, 0.8) +
    k.l('M-14 13V21M0 13V21M14 13V21', b, 1.6) +
    k.p('M-15 13V5L-9 1L-3 5V13Z', P.linen!) +
    k.l('M-15 6L-9 2.6L-3 6M-12 8V13M-6 8V13', INK, 0.7),
  nile: (k, c, b) =>
    k.p('M-24-4Q-20 11-10 13H11Q19 12 24 5Q21 21 10 22H-10Q-23 20-24-4Z', c) +
    planks(k, 'M-19 16H19') +
    k.p('M-13 5H-2V13H-13Z', b) +
    k.l('M-14 5H-1', INK, 1.4) +
    k.l('M-22 2L-26 22', W, 2),
  lodya: (k, c, b) =>
    k.p('M-21 0Q-24-5-19-7Q-17 5-13 9H12Q17 6 18-6Q22-7 22-1Q22 21 12 23H-12Q-21 20-21 0Z', c) +
    planks(k, 'M-19 12H19M-18 15.6H18M-15 19.4H15') +
    k.s('M17-6L20-11L22-5Z', b) +
    k.l('M-18 9.6H18', b, 1.5),
  dugout: (k, c, b) =>
    k.p('M-23 9Q-20 5-17 8L-14 13H14L17 8Q20 5 23 9Q20 21 11 22H-11Q-20 21-23 9Z', c) +
    k.p('M-16 9H16L14 14H-14Z', b) +
    k.l('M-14 11.6H14', INK, 0.6),
  ferry: (k, c, b) =>
    k.p('M-24 10L-18 21H18L24 10L17 13H-17Z', c) +
    planks(k, 'M-20 16.6H20') +
    k.s('M-13 13V7H-4V13ZM3 13V8H12V13Z', b) +
    k.l('M-13 10H-4M3 10.6H12', INK, 0.8),
  oarboat: (k, c, b) =>
    k.p('M-24 5Q-17 12-11 13H13L25 8L18 18Q0 23-17 18Q-23 14-24 5Z', c) +
    k.l('M-18 15.6H20', b, 1.4) +
    k.p('M-11 6H8V13H-11Z', b) +
    k.l('M-6 6V13M-1 6V13M4 6V13', INK, 0.7),
};

const mast = (k: Ink, x: number, y0: number, y1: number) => k.limb(`M${x} ${y0}V${y1}`, W, 1.2);
const lateen = (k: Ink, x: number, y: number, s: number, c: string, b: string, em: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${mast(k, 0, 14, -14)}${k.p('M-14 8Q0 6 13-19Q14 0 10 8Q0 11-14 8Z', c)}${em ? `<g transform="translate(5 0)">${emblem(k, em, b, 4.6)}</g>` : k.l('M-6 6.6Q4 3 11-10M2 8Q8 4 12-3', b, 1)}${k.l('M-15 10L14-21', W, 1.8)}</g>`;
const square = (k: Ink, x: number, y: number, s: number, c: string, b: string, em: string) => {
  const d = 'M-12-14H12Q14-4 11 5Q0 2-11 5Q-14-4-12-14Z';
  return `<g transform="translate(${x} ${y}) scale(${s})">${mast(k, 0, 14, -17)}${k.p(d, c)}${em ? k.clip(d, `<g transform="translate(0 -5)">${emblem(k, em, b, 7)}</g>`) + k.l(d) : ''}${k.l('M-13-14.4H13', W, 1.8)}</g>`;
};
const junkSail = (k: Ink, x: number, y: number, s: number, c: string, b: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${mast(k, 0, 14, -17)}${k.p('M-6-13L6-17Q9-4 8 7L-7 9Z', c)}${k.l('M-6.2-8L7-11.4M-6.4-3L7.6-6M-6.6 2L8-.4M-6.8 6L8 4', b, 1.1)}</g>`;
const crab = (k: Ink, x: number, y: number, s: number, c: string, b: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${mast(k, 0, 14, -4)}${k.p('M-2 13Q-15 0-11-17Q0-10 13-15Q11 4-2 13Z', c)}${k.l('M-2 13L-6-12M-2 13L1-11M-2 13L7-11', b, 0.8)}${k.l('M-2 13Q-15 0-11-17M-2 13Q11 4 13-15', W, 1.6)}</g>`;
const tanja = (k: Ink, x: number, y: number, s: number, c: string, b: string) =>
  `<g transform="translate(${x} ${y}) scale(${s})">${mast(k, 0, 14, -16)}${k.p('M-13-4L10-18L14 0L-8 10Z', c)}${k.l('M-11 .4L11-12.6M-10 5L13-6', b, 1.1)}${k.l('M-14-3.4L11-18.6M-9 10.6L15-.4', W, 1.5)}</g>`;

const SAILS: Record<string, (k: Ink, a: string, b: string, em: string) => string> = {
  square: (k, a, b, em) => square(k, 0, 0, 1, a, b, em),
  smallsquare: (k, a, b, em) => square(k, 0, 1, 0.8, a, b, em),
  lateen: (k, a, b, em) => lateen(k, -1, 0, 0.95, a, b, em),
  lateen2: (k, a, b, em) => lateen(k, 8, 1, 0.7, a, b, '') + lateen(k, -8, -1, 0.8, a, b, em),
  lateen3: (k, a, b, em) =>
    lateen(k, 13, 1, 0.52, a, b, '') +
    lateen(k, 1, -1, 0.7, a, b, em) +
    lateen(k, -11, 0, 0.56, a, b, ''),
  furled: (k, a) =>
    mast(k, 0, 12, -17) +
    k.limb('M-13-3L13-17', a, 2.6) +
    k.l('M-9-5l1.6 2.6M-3-8.6l1.6 2.6M3-12l1.6 2.6M8-14.6l1.6 2.6', INK, 0.8),
  junk1: (k, a, b) => junkSail(k, 1, -1, 1.05, a, b),
  junk2: (k, a, b) => junkSail(k, 8, 0, 0.78, a, b) + junkSail(k, -6, -2, 0.95, a, b),
  junk3: (k, a, b) =>
    junkSail(k, 14, 0, 0.6, a, b) +
    junkSail(k, 2, -4, 0.85, a, b) +
    junkSail(k, -11, -6, 0.62, a, b),
  crab: (k, a, b) => crab(k, 0, -2, 0.95, a, b),
  crab2: (k, a, b) => crab(k, 9, 0, 0.66, a, b) + crab(k, -7, -2, 0.84, a, b),
  tanja: (k, a, b) => tanja(k, 0, -1, 0.95, a, b),
  tanja2: (k, a, b) => tanja(k, 10, 0, 0.64, a, b) + tanja(k, -5, -2, 0.82, a, b),
  tanja3: (k, a, b) =>
    tanja(k, 14, -1, 0.5, a, b) + tanja(k, 3, -4, 0.7, a, b) + tanja(k, -10, -6, 0.52, a, b),
  mat: (k, a, b) =>
    mast(k, 0, 12, -18) +
    k.p('M-11-15H11V5H-11Z', a) +
    k.tex('M-11-15H11V5H-11Z', 'weave', b, 0.7) +
    k.l('M-12-15.4H12M-12 5.4H12', W, 1.6),
  raftsail: (k, a, b, em) =>
    mast(k, 6, 13, -18) +
    k.p('M-3-15H16L14 3H-1Z', a) +
    (em ? `<g transform="translate(6.6 -6)">${emblem(k, em, b, 6)}</g>` : '') +
    k.l('M-4-15.4H17', W, 1.6),
  none: () => '',
};

/** Fittings drawn after the sail (`front`) or before the hull (`behind`). */
const FIT: Record<
  string,
  {
    front?: (k: Ink, a: string, b: string) => string;
    behind?: (k: Ink, a: string, b: string) => string;
  }
> = {
  oars: {
    front: (k) =>
      k.l(
        'M-14 15L-18 25M-9 16L-13 26M-4 16L-8 26M1 16L-3 26M6 16L2 26M11 15L7 25',
        '#caa36a',
        1.3,
      ),
  },
  oars2: {
    front: (k) =>
      k.l(
        'M-15 13L-20 24M-11 14L-16 25M-7 14L-12 25M-3 14L-8 25M1 14L-4 25M5 14L0 25M9 14L4 25M13 13L8 24',
        '#caa36a',
        1.1,
      ),
  },
  paddles: { behind: (k) => k.l('M-15 5L-19 18M-7 5L-11 18M1 5L-3 18M9 5L5 18', '#caa36a', 1.3) },
  shields: {
    front: (k, a, b) =>
      [-13, -7.8, -2.6, 2.6, 7.8, 13]
        .map((x, i) => k.c(x, 14, 2.5, i % 2 ? b : a) + k.dot(x, 14, 0.7, INK))
        .join(''),
  },
  pavises: {
    front: (k, a, b) =>
      [-12, -7.6, -3.2, 1.2, 5.6, 10]
        .map((x, i) => k.s(`M${x - 1.9} 8h3.8v5.6h-3.8z`, i % 2 ? b : a))
        .join(''),
  },
  fire: {
    front: (k) =>
      k.limb('M13 11L21 4', P.bronze!, 2) +
      k.s('M21 4Q26-3 23-9Q30-6 29 1Q28 7 21 6Z', P.orange!) +
      k.q('M22 4Q26 0 25-4Q28-1 26 3Z', '#ffe08a'),
  },
  firepot: {
    front: (k) =>
      k.s('M12-6Q16-1 13 4H9Q6-1 12-6Z', P.orange!) +
      k.p('M7 4H15L14 9H8Z', '#8a4a34') +
      k.s('M-15-5Q-12-1-14 3H-18Q-20-2-15-5Z', P.orange!),
  },
  wheels: {
    front: (k) =>
      [-9, 6]
        .map(
          (x) =>
            k.c(x, 17, 6, '#7a5230') +
            k.l(
              `M${x} 11V23M${x - 6} 17H${x + 6}M${x - 4.2} 12.8L${x + 4.2} 21.2M${x + 4.2} 12.8L${x - 4.2} 21.2`,
              P.linen,
              1,
            ),
        )
        .join(''),
  },
  tower: {
    front: (k, a) =>
      k.p('M-9-8H7V6H-9Z', a) +
      k.l('M-9-1H7M-5-8V-10H-2V-8M1-8V-10H4V-8', INK, 0.9) +
      k.s('M-6-5h2v2h-2zM-1-5h2v2h-2zM4-5h2v2H4zM-6 1h2v2h-2zM-1 1h2v2h-2zM4 1h2v2H4z', INK),
  },
  topcastle: { front: (k) => k.p('M-4-17H4L3-13H-3Z', W) },
  canopy: {
    front: (k, a, b) =>
      k.p('M-13 3Q-6-5 1 3Z', a) + k.l('M-11 3V12M-1 3V12', W, 1.3) + k.l('M-12 3H0', b, 1.4),
  },
  pavilion: {
    front: (k, a, b) =>
      k.p('M-9 1L-7-4L-1-9L5-4L7 1Z', a) +
      k.l('M-6 1V12M4 1V12', b, 1.5) +
      k.l('M-1-9V-13', G, 1.4),
  },
  cargo: {
    behind: (k) =>
      k.p('M-10 6Q-7 1-4 6V14H-10ZM-3 5H4V14H-3ZM5 7Q8 3 11 7V14H5Z', P.linen!) +
      k.l('M-3 9H4M.6 5V14', INK, 0.7),
  },
  banner: { front: (k, a) => k.l('M-20 2V-16', W, 1.5) + k.s('M-20-16L-9-13L-20-8Z', a) },
  bannerbow: { front: (k, a) => k.l('M16 8V-15', W, 1.5) + k.s('M16-15H26L23-11L26-7H16Z', a) },
  streamers: {
    front: (k, a, b) =>
      k.l('M-19 4V-14M17 6V-12', W, 1.3) +
      k.s('M-19-14Q-13-17-9-13Q-14-12-19-9Z', a) +
      k.s('M17-12Q22-15 26-11Q21-10 17-7Z', b),
  },
  ram: { front: (k) => k.p('M17 14L29 12L18 18Z', P.bronze!) },
  gun: { front: (k) => k.limb('M8 5L17 1', P.bronze!, 2.6) + k.limb('M-5 5L3 1', P.bronze!, 2.6) },
  archers: {
    behind: (k) =>
      [-7, 2, 11]
        .map(
          (x) =>
            k.l(`M${x + 3}-4Q${x + 8} 2 ${x + 3} 8`, W, 1.5) + k.l(`M${x + 3}-4V8`, P.white, 0.6),
        )
        .join(''),
  },
  spears: {
    behind: (k) =>
      k.l('M-12 10L-13-9M-3 10L-4-10M6 10L5-9M14 10L13-8', W, 1.3) +
      k.s(
        'M-13-13l1.6 4.6h-3.2zM-4-14l1.6 4.6h-3.2zM5-13l1.6 4.6h-3.2zM13-12l1.6 4.6h-3.2z',
        P.steel!,
      ),
  },
  feathers: { front: (k, a) => k.l('M-20-12Q-26-14-27-8M-20-12Q-22-18-28-16', a, 1.8) },
  outrig: { front: (k) => k.p('M-15 24H13L16 22.4H-18Z', W) },
  bigrope: { front: (k) => k.l('M-20 4Q0-3 18 4', P.linen, 1.6) },
};

export interface VesselLook {
  hull: string;
  hullA?: string;
  hullB?: string;
  sail: string;
  sailA?: string;
  sailB?: string;
  sailEm?: string;
  fit: readonly string[];
  fitA: string;
  fitB: string;
}

const HULL_COLOURS: Record<string, readonly [string, string]> = {
  cog: ['#7a5434', '#9a7044'],
  galley: ['#8a4a34', '#a8352b'],
  dromon: ['#7a3a34', '#d9b04a'],
  junk: ['#7a4a30', '#a8352b'],
  bigjunk: ['#6a4430', '#a8352b'],
};

/** A crew head for boats: small, but with the headgear of the unit. */
export function vessel(k: Ink, v: VesselLook, crew: string): string {
  const hull = HULLS[v.hull]!;
  const [da, db] = HULL_COLOURS[v.hull] ?? ['#7e5534', P.ochre!];
  const parts = v.fit.map((n) => FIT[n]!);
  return (
    parts.map((x) => x.behind?.(k, v.fitA, v.fitB) ?? '').join('') +
    SAILS[v.sail]!(k, v.sailA ?? P.white!, v.sailB ?? P.red!, v.sailEm ?? '') +
    crew +
    hull(k, v.hullA ?? da, v.hullB ?? db) +
    parts.map((x) => x.front?.(k, v.fitA, v.fitB) ?? '').join('')
  );
}

/** Water over the foot of the hull. */
export const wash = (k: Ink, col: string): string =>
  k.q('M-30 21Q-26 18-22 21T-14 21T-6 21T2 21T10 21T18 21T26 21T34 21V34H-30Z', col, 0.92) +
  k.l('M-20 25h8M-4 24h9M12 26h7', lighten(col, 0.6), 0.9);

// ---------------------------------------------------------------------------------------------
// Engines (ground at y = 24)

const wheel = (k: Ink, x: number, y: number, r: number) =>
  k.c(x, y, r, W) +
  k.l(`M${x} ${y - r}V${y + r}M${x - r} ${y}H${x + r}`, INK, 0.8) +
  k.dot(x, y, 1.1, INK);
const frameA = (k: Ink) => k.limb('M-1 25L8-3L17 25', W, 2.4) + k.limb('M3 14H13', W, 1.8);
const beam = (k: Ink, end: string) => k.limb('M-12-15L20 6', '#a87a44', 2.2) + end;
const ropes = (k: Ink) => k.l('M20 6L17 17M20 6L20.6 18M20 6L23.6 17', P.linen, 1.1);
const slingstone = (k: Ink, c = P.grey!) =>
  k.l('M-12-15L-19-9M-12-15L-14-7', P.linen, 1.1) + k.c(-17, -7, 3, c);

export const ENGINES: Record<string, (k: Ink, a: string, b: string) => string> = {
  treb: (k) => frameA(k) + beam(k, ropes(k)) + slingstone(k),
  trebwheel: (k) =>
    k.limb('M0 21H18', W, 2.4) +
    k.limb('M3 21L8-3L15 21', W, 2.2) +
    beam(k, ropes(k)) +
    slingstone(k) +
    wheel(k, 2, 22, 4) +
    wheel(k, 16, 22, 4),
  manjaniq: (k, a) =>
    k.limb('M-2 25L5-4M18 25L11-4', W, 2.2) +
    k.limb('M0 17H16M2 9H14', W, 1.6) +
    k.p('M4-5H12V0H4Z', P.dark!) +
    beam(k, k.l('M20 6L16 18M20 6L18.6 19M20 6L21.4 19M20 6L24 18', P.linen, 1)) +
    slingstone(k) +
    k.s('M12-4V-14L20-11L12-8Z', a),
  manjaniq2: (k, a, b) =>
    k.p('M1 25L4 4H13L16 25Z', a) +
    k.l('M2 18H15M3 11H14', b, 1.4) +
    k.limb('M8 6V-3', W, 2.6) +
    beam(k, ropes(k)) +
    slingstone(k),
  polymast: (k) =>
    k.limb('M8 25V-3', W, 3) +
    k.limb('M-1 25H17M2 25L8 13L14 25', W, 1.8) +
    k.limb('M-10-16L20 5M-12-13L18 8', '#a87a44', 1.6) +
    ropes(k) +
    slingstone(k),
  firebomb: (k) =>
    k.limb('M1 25L6-3M15 25L10-3M1 20H15', W, 2) +
    beam(k, ropes(k)) +
    slingstone(k, '#4a4a4a') +
    k.s('M-17-10Q-12-15-15-20Q-23-16-20-9Z', P.orange!) +
    k.q('M-17-10Q-15-13-16-16Q-20-13-19-10Z', '#ffe08a') +
    k.c(1, 23, 2.8, '#4a4a4a') +
    k.c(19, 22.6, 2.8, '#8a5a3a'),
  counterweight: (k, a) =>
    k.limb('M-3 25L7-5L17 25M0 17H14', W, 2.4) +
    k.limb('M-11-17L16 3', '#a87a44', 2.4) +
    k.p('M11 3H21L20 13H12Z', a) +
    k.l('M11 6.4H21M11.4 9.8H20.6', INK, 0.7) +
    k.l('M-11-17Q-17-6-9 0', P.linen, 1.2) +
    k.c(-8, 1, 3, P.grey!),
  logframe: (k) =>
    k.limb('M-1 25V4M16 25V4M-3 6H18M-3 23H18', '#7a5a3a', 2.8) +
    k.limb('M-1 23L16 6', '#7a5a3a', 1.6) +
    k.limb('M-13-13L20 9', '#a87a44', 2.4) +
    k.l('M20 9L18 20M20 9L22.6 20', P.linen, 1.2) +
    slingstone(k),
  basket: (k) =>
    k.limb('M7 25V0M-1 25H16M2 25L7 12L12 25', '#7a5a3a', 2.2) +
    k.limb('M-12-9L20 4', '#a87a44', 2.4) +
    k.p('M-17-12Q-12-15-8-9Q-11-3-16-6Z', P.tan!) +
    k.c(-13, -12, 2.6, P.grey!) +
    k.p('M16 3H22V12H16Z', P.grey!),
  arrada: (k, a) =>
    k.limb('M8 25V-8', W, 3) +
    k.p('M1 25H15L13 21H3Z', W) +
    k.limb('M-9-15L18-2', '#a87a44', 1.8) +
    k.l('M18-2L16 12M18-2L20 12', P.linen, 1.1) +
    k.l('M-9-15L-14-9', P.linen, 1.1) +
    k.c(-14.4, -7.6, 2.4, P.grey!) +
    k.s('M8-8V-16L15-13.4L8-11Z', a),
  ram: (k) =>
    k.p('M-7 4L6-8L20 4Z', P.hide!) +
    k.l('M-2 0H15M2-4H11', INK, 0.8) +
    k.limb('M-5 4V22M18 4V22', W, 2) +
    k.l('M0 4V13M13 4V13', P.linen, 1.3) +
    k.limb('M-8 14H19', '#7a5230', 4.2) +
    k.p('M18 10.6L25 11.6V16.6L18 17.6Z', P.iron!) +
    wheel(k, -2, 23, 3.6) +
    wheel(k, 15, 23, 3.6),
  ballista: (k, a) =>
    k.limb('M-4 14L20 6', W, 3) +
    k.limb('M8-9Q19 0 15 9T21 21', P.dark!, 2.4) +
    k.l('M8-9L-1 12.6L21 21', P.linen, 1) +
    k.limb('M-5 11.6L22 2.6', P.linen!, 0.9) +
    k.s('M27 1L20.6 1L22 5.4Z', P.iron!) +
    wheel(k, 6, 19, 6) +
    k.s('M-5 16L-10 25H-6L-1 16Z', a),
  sap: (k) =>
    k.p('M-8 25Q-9 1 7-5Q22 0 22 25Z', '#8a7a62') +
    k.l('M-4 6h6M4-1h7M14 6h6M17 14h5M-7 14h4', INK, 0.8) +
    k.p('M0 25V8H15V25Z', '#2a1e18') +
    k.limb('M0.6 25V8M14.4 25V8M-1 8H16', W, 2.2) +
    k.dot(7.6, 15, 2.6, '#ffd27a') +
    k.dot(7.6, 15, 1.3, '#fff2c8') +
    k.p('M16 25Q18 20 24 25Z', '#6a5a48'),
  mantlet: (k, a) =>
    k.p('M-2-6H18V22H-2Z', W) +
    k.l('M3-6V22M8-6V22M13-6V22', INK, 0.8) +
    k.l('M-2 1H18M-2 15H18', P.iron, 2) +
    k.s('M6 5H10V8H6Z', INK) +
    wheel(k, 2, 23, 3) +
    wheel(k, 14, 23, 3) +
    k.s('M18-6V-15L25-12L18-9Z', a),
  wagon: (k, a, b) =>
    k.p('M-20 6H22V17H-20Z', W) +
    k.l('M-20 9.6H22M-20 13.4H22', INK, 0.7) +
    k.p('M-21-1H23V7H-21Z', darken(W, 0.12)) +
    k.s('M-15 2h4v2.6h-4zM-3 2h4v2.6h-4zM9 2h4v2.6H9z', INK) +
    wheel(k, -12, 20, 6.4) +
    wheel(k, 13, 20, 6.4) +
    k.l('M-5 19Q1 25 7 19', P.iron, 1.8) +
    k.s('M20-1V-18L10-14.6L20-11Z', a) +
    k.c(16, -14.6, 1.4, b),
  cart: (k, a, b) =>
    k.p('M-18 10H20V18H-18Z', W) +
    k.l('M-18 14H20', INK, 0.7) +
    k.limb('M1 10V-19', W, 2) +
    k.p('M1-18H18V0L9.4-4L1 0Z', a) +
    `<g transform="translate(9.4 -11)">${emblem(k, 'cross', b, 4.6)}</g>` +
    wheel(k, -10, 20, 5) +
    wheel(k, 12, 20, 5),
};

/** Elephant crews ride in these (drawn round x = 0, seat at y = 0). */
export const HOWDAH: Record<string, (k: Ink, a: string, b: string) => string> = {
  rail: (k, a, b) => k.p('M-9 0H9V6H-9Z', a) + k.l('M-9 2.6H9', b, 1.2),
  tower: (k, a, b) =>
    k.p('M-9.6-2H9.6V8H-9.6Z', W) +
    k.l('M-9.6-2V-4.6H-6.4V-2M-1.6-2V-4.6H1.6V-2M6.4-2V-4.6H9.6V-2', INK, 1) +
    k.l('M-9.6 3H9.6', a, 2.2) +
    k.dot(0, 3, 1, b),
  canopy: (k, a, b) =>
    k.l('M-8 6V-14M8 6V-14', W, 1.5) +
    k.p('M-11-13Q0-23 11-13Z', a) +
    k.l('M-11-13H11', b, 1.7) +
    k.p('M-9 1H9V7H-9Z', a),
  parasol: (k, a, b) =>
    k.l('M6 6V-15', W, 1.4) + k.p('M-3-14Q6-22 15-14Z', b) + k.p('M-8 1H8V7H-8Z', a),
  ballista: (k, a) =>
    k.p('M-9 1H9V7H-9Z', a) +
    k.limb('M-13-2Q0-10 13-2', P.dark!, 2) +
    k.l('M-13-2L0 2L13-2', P.white, 0.8) +
    k.limb('M0 5V-15', P.linen!, 1) +
    k.p('M0-19L2-14H-2Z', P.iron!),
  none: () => '',
};
/** Long low hulls are drawn out on a card, where there is room. */
export const LONG_HULLS =
  'longship,snekkja,skeid,galley,greatgalley,dromon,canoe,highcanoe,piragua,warcanoe,twin,twinhouse,garuda,naga,kobaya,dugout,oarboat'.split(
    ',',
  );
export const HULL_NAMES = Object.keys(HULLS);
export const SAIL_NAMES = Object.keys(SAILS);
export const FIT_NAMES = Object.keys(FIT);
