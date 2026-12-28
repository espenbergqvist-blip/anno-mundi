/**
 * The Anno Mundi icon set (Phase 12a, brief v3 Pillar C item 5). Every icon is an original drawing
 * made here in code: no image files, no licences, nothing copied from any game.
 *
 * Style: woodcut and manuscript. Confident filled silhouettes on a 24×24 grid, with line details
 * cut out of the fill (holes) or left as narrow gaps between pieces, so the drawing reads on any
 * background. The main ink is `currentColor`; a second tone uses `var(--icon-accent, currentColor)`
 * so each theme can recolour it. Every accent piece is separated from the main ink by a gap, so an
 * icon still reads when the accent equals the main colour. Buildings stand on a ground line.
 *
 * Each entry is the inner markup of an <svg viewBox="0 0 24 24" fill="currentColor">. Pure data:
 * no React, no DOM.
 */

import { TRAIT_GLYPHS } from './traitGlyphs.ts';

// ---------------------------------------------------------------------------------------------
// A small path toolkit. Numbers are rounded to two decimals so the markup stays short.
// ---------------------------------------------------------------------------------------------

const r2 = (v: number): number => Math.round(v * 100) / 100;

/** A closed polygon through x,y pairs. */
export function P(...xy: number[]): string {
  let d = '';
  for (let i = 0; i + 1 < xy.length; i += 2) d += `${i ? 'L' : 'M'}${r2(xy[i]!)} ${r2(xy[i + 1]!)}`;
  return `${d}Z`;
}
/** A rectangle. */
export const R = (x: number, y: number, w: number, h: number): string =>
  `M${r2(x)} ${r2(y)}h${r2(w)}v${r2(h)}h${r2(-w)}Z`;
/** An ellipse (a circle when ry is omitted). */
export const E = (cx: number, cy: number, rx: number, ry = rx): string =>
  `M${r2(cx - rx)} ${r2(cy)}a${rx} ${ry} 0 1 0 ${r2(2 * rx)} 0a${rx} ${ry} 0 1 0 ${r2(-2 * rx)} 0Z`;
/** A dome: the top half of an ellipse standing on y = by. */
export const D = (cx: number, by: number, rx: number, ry = rx): string =>
  `M${r2(cx - rx)} ${r2(by)}a${rx} ${ry} 0 0 1 ${r2(2 * rx)} 0Z`;
/** A round-headed arch (door or window): left x, top y, width w, height h. */
export const ARCH = (x: number, y: number, w: number, h: number): string =>
  `M${r2(x)} ${r2(y + h)}V${r2(y + w / 2)}a${w / 2} ${w / 2} 0 0 1 ${r2(w)} 0V${r2(y + h)}Z`;
/** A pointed arch. */
export const PARCH = (x: number, y: number, w: number, h: number): string =>
  `M${r2(x)} ${r2(y + h)}V${r2(y + w * 0.62)}Q${r2(x)} ${r2(y + w * 0.12)} ${r2(x + w / 2)} ${r2(y)}Q${r2(x + w)} ${r2(y + w * 0.12)} ${r2(x + w)} ${r2(y + w * 0.62)}V${r2(y + h)}Z`;
/** A lens (leaf, grain, petal) between two points; b is the half-width. */
export function L(x0: number, y0: number, x1: number, y1: number, b: number): string {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = (dx * dx + dy * dy) ** 0.5 || 1;
  const px = (-dy / len) * b * 2;
  const py = (dx / len) * b * 2;
  const mx = (x0 + x1) / 2;
  const my = (y0 + y1) / 2;
  return `M${r2(x0)} ${r2(y0)}Q${r2(mx + px)} ${r2(my + py)} ${r2(x1)} ${r2(y1)}Q${r2(mx - px)} ${r2(my - py)} ${r2(x0)} ${r2(y0)}Z`;
}
/** A wall top with n merlons, from x0 to x1, top at yTop, standing on yBase. */
export function BATTLE(
  x0: number,
  x1: number,
  yTop: number,
  yBase: number,
  n: number,
  h: number,
): string {
  const segs = 2 * n - 1;
  const w = (x1 - x0) / segs;
  const pts: number[] = [x0, yBase, x0, yTop];
  for (let i = 0; i < segs; i++) {
    const y = i % 2 === 0 ? yTop : yTop + h;
    if (i > 0) pts.push(x0 + i * w, y);
    pts.push(x0 + (i + 1) * w, y);
  }
  pts.push(x1, yBase);
  return P(...pts);
}

const ACC = 'style="fill:var(--icon-accent,currentColor)"';
/** Main ink, shapes unioned. */
export const m = (...d: string[]): string => `<path d="${d.join('')}"/>`;
/** Main ink, one outline with holes cut out (even-odd). */
export const k = (...d: string[]): string => `<path fill-rule="evenodd" d="${d.join('')}"/>`;
/** Accent tone. */
export const a = (...d: string[]): string => `<path ${ACC} d="${d.join('')}"/>`;
/** Accent tone with holes. */
export const ak = (...d: string[]): string =>
  `<path ${ACC} fill-rule="evenodd" d="${d.join('')}"/>`;
/** A line in the main ink. */
export const s = (d: string, w = 1.6): string =>
  `<path fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
/** A line in the accent tone. */
export const sa = (d: string, w = 1.6): string =>
  `<path fill="none" style="stroke:var(--icon-accent,currentColor)" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
/** A transformed group. */
export const g = (t: string, ...c: string[]): string => `<g transform="${t}">${c.join('')}</g>`;

// ---------------------------------------------------------------------------------------------
// Shared parts
// ---------------------------------------------------------------------------------------------

/** The ground line every building stands on (structures end at y = 20). */
export const GROUND = m(R(1.5, 20.8, 21, 1.4));

/** A flame, bottom centre at (cx, by), width w, height h. */
export function flame(cx: number, by: number, w: number, h: number, accent = true): string {
  const d =
    'M0 0C-0.44 0 -0.56 -0.3 -0.48 -0.52C-0.38 -0.76 -0.12 -0.8 -0.04 -1C0.16 -0.84 0.1 -0.68 0.16 -0.58C0.24 -0.66 0.26 -0.76 0.24 -0.86C0.48 -0.66 0.6 -0.42 0.48 -0.2C0.38 -0.04 0.22 0 0 0Z' +
    'M0 -0.12C-0.18 -0.12 -0.24 -0.26 -0.18 -0.38C-0.12 -0.5 -0.02 -0.52 0.02 -0.64C0.14 -0.52 0.24 -0.4 0.18 -0.26C0.14 -0.16 0.08 -0.12 0 -0.12Z';
  const body = `<path ${accent ? ACC + ' ' : ''}fill-rule="evenodd" d="${d}"/>`;
  return g(`translate(${cx} ${by}) scale(${w} ${h})`, body);
}

/** An ear of grain: stalk from (cx, by) up to (cx, ty). */
export function ear(cx: number, ty: number, by: number, sc = 1): string {
  const out: string[] = [s(`M${cx} ${by}V${r2(ty + 2)}`, 1.3 * sc)];
  const grains: string[] = [L(cx, ty + 2.6 * sc, cx, ty, 0.55 * sc)];
  for (let i = 0; i < 3; i++) {
    const y = ty + (2.4 + i * 2.1) * sc;
    grains.push(L(cx - 0.3, y + 1.9 * sc, cx - 2.2 * sc, y, 0.5 * sc));
    grains.push(L(cx + 0.3, y + 1.9 * sc, cx + 2.2 * sc, y, 0.5 * sc));
  }
  out.push(m(...grains));
  return out.join('');
}

/** Horse head in profile, facing left (used by mounted troops and horses). */
const HORSE_HEAD =
  'M17.6 21C17.8 15.4 18.4 11.2 16.6 7.8L16.9 4.2L14.9 6.1C13.1 5.7 11.1 6.3 9.7 8.1C8.1 10.1 6.9 12 5.3 13.8C4.7 14.6 4.9 15.8 5.9 16.2C7.4 16.7 8.8 16 10.2 15.1C11.6 14.3 12.4 15.1 12.1 17C11.8 18.8 11 20 10.6 21Z';
const HORSE_MANE = 'M17.6 7.2C20.2 9 20.5 15 19.6 21H18.7C19.2 15.2 19.1 10.4 17.4 8.1Z';
export function horseHead(extra = ''): string {
  return k(HORSE_HEAD, E(12.6, 9.2, 0.65), E(6.4, 14.5, 0.45), extra) + a(HORSE_MANE);
}

/** Elephant in profile, facing right. */
const ELEPHANT =
  'M3.5 13C3.5 8.5 6.5 6 11 6C13.5 6 15 6.3 16.5 6.8C18 5.4 21 5.8 21.4 9C21.8 12 21.6 15 21.2 17.5C21 19 20 19.6 19.6 18.8C20.4 16 20.2 13.8 19.4 12.6L18.8 13.2V20H15.8V15.6C13 16.2 10.5 16.2 8.4 15.6V20H5.4V15.2C4.6 14.8 3.8 14.2 3.5 13Z';
const ELEPHANT_EAR =
  'M14.6 7.9C15 6.8 17.9 6.9 18.3 8.6C18.7 10.6 17.8 13 16.1 13.3C15 11.7 14.4 9.6 14.6 7.9Z';
const ELEPHANT_EAR_IN =
  'M15.4 8.4C15.8 7.7 17.3 7.8 17.6 8.9C17.9 10.4 17.3 12 16.3 12.4C15.6 11.2 15.2 9.6 15.4 8.4Z';
export function elephant(): string {
  return (
    k(ELEPHANT, ELEPHANT_EAR, E(19.7, 9.2, 0.55)) +
    a(ELEPHANT_EAR_IN) +
    a('M20.1 13.4Q19.2 15.8 16.6 15.6Q18.6 15 19.3 13Z') +
    s('M3.7 12.4Q2.6 14 2.9 16', 1)
  );
}

/** A small cross for church finials. */
export const CROSS = (cx: number, top: number, h = 3.4, w = 2.6, t = 1.05): string =>
  R(cx - t / 2, top, t, h) + R(cx - w / 2, top + h * 0.28, w, t);

/** A standing person: head and shoulders (for people, family and levy). */
export const PERSON = (cx: number, top: number, sc = 1): string =>
  E(cx, top + 2.6 * sc, 2.6 * sc) +
  `M${r2(cx - 5 * sc)} ${r2(top + 13.5 * sc)}V${r2(top + 10.4 * sc)}a${5 * sc} ${4.4 * sc} 0 0 1 ${r2(10 * sc)} 0V${r2(top + 13.5 * sc)}Z`;

/** Waves along y (n crests from x0, each width w). */
export function waves(x0: number, y: number, n: number, w: number, amp = 1.1): string {
  let d = `M${x0} ${y}`;
  for (let i = 0; i < n; i++) d += `q${w / 4} ${-amp} ${w / 2} 0t${w / 2} 0`;
  return d;
}

/** A coin (ring with a raised centre). */
const COIN = (cx: number, cy: number, r: number): string =>
  k(E(cx, cy, r), E(cx, cy, r * 0.78), E(cx, cy, r * 0.6), E(cx, cy, r * 0.22));

/** An upright conifer. */
function conifer(cx: number, top: number, base: number, w: number): string {
  const h = base - 1.6 - top;
  const t1 = top + h * 0.42;
  const t2 = top + h * 0.72;
  return m(
    P(cx, top, cx + w * 0.28, t1, cx - w * 0.28, t1),
    P(cx, top + h * 0.22, cx + w * 0.4, t2, cx - w * 0.4, t2),
    P(cx, top + h * 0.48, cx + w / 2, base - 1.6, cx - w / 2, base - 1.6),
    R(cx - 0.6, base - 1.7, 1.2, 1.7),
  );
}

/** Curved, up-turned roof of East Asian halls. */
function eaveRoof(cx: number, y: number, w: number, h: number): string {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  return `M${r2(x0)} ${r2(y)}Q${r2(x0 + w * 0.12)} ${r2(y - 0.1)} ${r2(x0 + w * 0.22)} ${r2(y - h)}H${r2(x1 - w * 0.22)}Q${r2(x1 - w * 0.12)} ${r2(y - 0.1)} ${r2(x1)} ${r2(y)}Q${r2(x1 - w * 0.1)} ${r2(y + 1.1)} ${r2(x1 - w * 0.2)} ${r2(y + 1.1)}H${r2(x0 + w * 0.2)}Q${r2(x0 + w * 0.1)} ${r2(y + 1.1)} ${r2(x0)} ${r2(y)}Z`;
}

/** A Hindu temple tower (shikhara) from base by, width w, top ty. */
function shikhara(cx: number, ty: number, by: number, w: number, bands: number[]): string {
  const x0 = cx - w / 2;
  const x1 = cx + w / 2;
  const body = `M${r2(x0)} ${r2(by)}V${r2(ty + (by - ty) * 0.55)}C${r2(x0)} ${r2(ty + (by - ty) * 0.2)} ${r2(cx - w * 0.2)} ${r2(ty + 0.8)} ${r2(cx)} ${r2(ty)}C${r2(cx + w * 0.2)} ${r2(ty + 0.8)} ${r2(x1)} ${r2(ty + (by - ty) * 0.2)} ${r2(x1)} ${r2(ty + (by - ty) * 0.55)}V${r2(by)}Z`;
  return k(body, ...bands.map((y) => R(x0 - 1, y, w + 2, 0.7)));
}

/** A ship's hull, low and long (galley) or round (cog). */
const HULL_LONG = 'M2 13.6H22L20.2 16.6Q19.4 17.6 17.8 17.6H6.4Q4.6 17.6 3.6 16.4Z';

// ---------------------------------------------------------------------------------------------
// Buildings: the core chains
// ---------------------------------------------------------------------------------------------

const BUILDINGS: Record<string, string> = {
  bld_government:
    k(P(3, 10.6, 12, 5.2, 21, 10.6), E(12, 8.6, 1.1)) +
    k(
      R(4.5, 11.4, 15, 8.6),
      ARCH(10.3, 14.2, 3.4, 5.8),
      ARCH(6.2, 13.4, 1.9, 3.2),
      ARCH(15.9, 13.4, 1.9, 3.2),
    ) +
    s('M12 5.2V1.8', 1.2) +
    a(P(12.6, 1.6, 17.2, 2.8, 12.6, 4.2)) +
    GROUND,
  bld_walls:
    k(BATTLE(2.5, 8.3, 5.4, 20, 2, 1.8), R(4.9, 9.4, 1, 3.2)) +
    k(BATTLE(15.7, 21.5, 5.4, 20, 2, 1.8), R(18.1, 9.4, 1, 3.2)) +
    k(BATTLE(9.1, 14.9, 9.6, 20, 2, 1.5), ARCH(10.3, 13.4, 3.4, 6.6)) +
    a(R(10.9, 15.2, 2.2, 0.7), R(10.9, 16.8, 2.2, 0.7), R(10.9, 18.4, 2.2, 0.7)) +
    GROUND,
  bld_farms:
    m(P(6.6, 13.4, 8.6, 13.4, 6.4, 20, 2, 20), P(11.1, 13.4, 13.1, 13.4, 14.1, 20, 9.9, 20)) +
    a(P(9.3, 13.4, 10.4, 13.4, 9.2, 20, 7.1, 20), P(13.8, 13.4, 14.9, 13.4, 16.9, 20, 14.8, 20)) +
    m(P(15.6, 13.4, 17.4, 13.4, 22, 20, 17.6, 20)) +
    ear(12, 2.2, 12.6, 1.05) +
    GROUND,
  bld_markets:
    m(
      'M2.5 9.2L5.2 4H18.8L21.5 9.2a2.4 1.7 0 0 1 -4.75 0a2.4 1.7 0 0 1 -4.75 0a2.4 1.7 0 0 1 -4.75 0a2.4 1.7 0 0 1 -4.75 0Z',
    ) +
    a(P(8.7, 4.6, 11.4, 4.6, 11.2, 8.4, 7.6, 8.4), P(15.3, 4.6, 18.2, 4.6, 19.6, 8.4, 16.2, 8.4)) +
    m(R(3.4, 11.4, 1.5, 8.6), R(19.1, 11.4, 1.5, 8.6), R(2.4, 15.2, 19.2, 1.8)) +
    a(D(8, 14.6, 1.7, 2), D(12, 14.6, 1.6, 2.5), D(16, 14.6, 1.7, 2)) +
    GROUND,
  bld_roads:
    k(
      P(10.2, 3, 13.8, 3, 21.5, 20, 2.5, 20),
      P(11.7, 4.6, 12.3, 4.6, 12.4, 7, 11.6, 7),
      P(11.55, 9.2, 12.45, 9.2, 12.6, 12.2, 11.4, 12.2),
      P(11.35, 14.4, 12.65, 14.4, 12.85, 18.4, 11.15, 18.4),
    ) +
    a(P(3.2, 7.2, 5.2, 7.2, 5.2, 12, 3.2, 12), D(4.2, 7.3, 1, 1)) +
    GROUND,
  bld_ports:
    k(E(12, 4.4, 2.4), E(12, 4.4, 1.1)) +
    m(R(11.1, 6.6, 1.8, 13.2), R(7.2, 8.2, 9.6, 1.7)) +
    s('M4.6 13.8Q5.4 19.8 12 20Q18.6 19.8 19.4 13.8', 2) +
    m(P(2.6, 15.6, 4.5, 11.8, 6.6, 15), P(21.4, 15.6, 19.5, 11.8, 17.4, 15)) +
    sa(waves(2, 22.4, 4, 5, 0.9), 1.1),
  bld_mines:
    k('M2 20L7.5 9.6Q12 4 16.5 9.6L22 20Z', ARCH(8.6, 11.6, 6.8, 8.4)) +
    a(R(9.6, 13.4, 1.2, 6.6), R(13.2, 13.4, 1.2, 6.6), R(9.2, 12.6, 5.6, 1.2)) +
    g(
      'rotate(-35 18.5 5)',
      m(R(18, 2.6, 1.1, 7.6)),
      a('M14.6 3.2Q18.5 1.2 22.4 3.2L22 4Q18.5 2.6 15 4Z'),
    ) +
    GROUND,
  bld_health:
    m(P(4.6, 7.2, 12, 2.6, 19.4, 7.2)) +
    m(R(6.2, 7.4, 1.3, 7.2), R(16.5, 7.4, 1.3, 7.2)) +
    s('M7.5 9.3H16.5', 1.2) +
    s('M12 9.3V11.6', 0.9) +
    a(P(10.5, 11.6, 13.5, 11.6, 13, 13.9, 11, 13.9)) +
    m(R(3.8, 14.6, 16.4, 1.4)) +
    k(
      R(4.8, 16.6, 14.4, 3.4),
      R(4.8, 18.1, 14.4, 0.6),
      R(9.4, 16.6, 0.6, 1.5),
      R(14.4, 16.6, 0.6, 1.5),
      R(7, 18.7, 0.6, 1.3),
      R(12, 18.7, 0.6, 1.3),
      R(17, 18.7, 0.6, 1.3),
    ) +
    GROUND,
  bld_learning:
    k(
      'M11.4 6.4C8.6 4.9 5.4 4.9 2.4 5.9V18.6C5.4 17.6 8.6 17.6 11.4 19Z',
      R(4.4, 8.4, 5.2, 0.7),
      R(4.4, 10.6, 5.2, 0.7),
      R(4.4, 12.8, 5.2, 0.7),
      R(4.4, 15, 3.6, 0.7),
    ) +
    k(
      'M12.6 6.4C15.4 4.9 18.6 4.9 21.6 5.9V18.6C18.6 17.6 15.4 17.6 12.6 19Z',
      R(14.4, 8.4, 5.2, 0.7),
      R(14.4, 10.6, 5.2, 0.7),
      R(14.4, 12.8, 5.2, 0.7),
      R(14.4, 15, 3.6, 0.7),
    ) +
    a(P(11.4, 19.4, 12.6, 19.4, 12.6, 22.4, 12, 21.6, 11.4, 22.4)),
  bld_barracks:
    s('M4 20.5L18.6 5.9', 1.5) +
    s('M20 20.5L5.4 5.9', 1.5) +
    a(P(21, 3, 19.6, 6.8, 17.2, 4.4), P(3, 3, 6.8, 4.4, 4.4, 6.8)) +
    k(
      E(12, 13, 6.6),
      E(12, 13, 2),
      E(12, 7.6, 0.5),
      E(12, 18.4, 0.5),
      E(6.6, 13, 0.5),
      E(17.4, 13, 0.5),
    ) +
    a(E(12, 13, 1.3)),
  bld_archery:
    s('M7.2 14.5L4.6 20.4', 1.5) +
    s('M14.8 14.5L17.4 20.4', 1.5) +
    k(E(11, 9.6, 7), E(11, 9.6, 5.6), E(11, 9.6, 4.2), E(11, 9.6, 2.8)) +
    a(E(11, 9.6, 1.5)) +
    sa('M11.6 9L20 2.8', 1.3) +
    a(P(19.4, 1.4, 22.2, 1.6, 20.4, 3.6), P(22.2, 1.6, 22, 4.4, 20.4, 3.6)) +
    GROUND,
  bld_stables:
    k(
      'M4.8 3.2H9.2V11.6A2.8 2.8 0 0 0 14.8 11.6V3.2H19.2V11.6A7.2 7.2 0 0 1 4.8 11.6Z',
      R(6.5, 5, 1, 1.6),
      R(6.5, 8.6, 1, 1.6),
      R(16.5, 5, 1, 1.6),
      R(16.5, 8.6, 1, 1.6),
      E(8.3, 15.4, 0.6),
      E(15.7, 15.4, 0.6),
    ) + a(R(4.8, 1.6, 4.4, 1), R(14.8, 1.6, 4.4, 1)),
  bld_siege_works:
    k(E(9.6, 13.4, 6.6), E(9.6, 13.4, 5.3), E(9.6, 13.4, 1.8)) +
    m(R(9, 8.1, 1.2, 10.6)) +
    g('rotate(60 9.6 13.4)', m(R(9, 8.1, 1.2, 10.6))) +
    g('rotate(120 9.6 13.4)', m(R(9, 8.1, 1.2, 10.6))) +
    g('rotate(45 18 6)', a(R(17.3, 6, 1.4, 9.6)), m(R(14.8, 2.2, 6.4, 3.6))) +
    GROUND,
  bld_elephant_stables:
    elephant() + m(R(1.5, 2.6, 21, 1.4), R(2.2, 4.4, 1.2, 1.2), R(20.6, 4.4, 1.2, 1.2)) + GROUND,
};

// ---------------------------------------------------------------------------------------------
// Places of worship: each faith's own architecture, no sacred figures
// ---------------------------------------------------------------------------------------------

const WORSHIP: Record<string, string> = {
  /** Latin Christianity: nave and a bell tower with a spire and cross. */
  wor_spire:
    m(P(3, 12.6, 4.6, 9.6, 13.4, 9.6, 13.4, 12.6)) +
    k(R(3.5, 13.2, 9.9, 6.8), ARCH(5.1, 14.6, 1.6, 3), ARCH(8.3, 14.6, 1.6, 3)) +
    k(R(14.3, 9.8, 5.4, 10.2), ARCH(15.8, 14.4, 2.4, 5.6), ARCH(16.3, 11, 1.4, 2.2)) +
    m(P(14, 9.2, 17, 3.8, 20, 9.2)) +
    a(CROSS(17, 0.6, 3.4, 2.8)) +
    GROUND,
  /** Eastern Orthodox: cupolas on drums, crowned with crosses. */
  // A plain gabled meeting house with tall windows and an open book over the door (Phase 18d).
  wor_meeting_house:
    '<path d="M4 21V11l8-6 8 6v10z" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 21v-6.5M17 21v-6.5M10 21v-4.5h4V21M8.6 11.6c1.3-.7 2.5-.6 3.4.2.9-.8 2.1-.9 3.4-.2v2.5c-1.3-.6-2.5-.5-3.4.3-.9-.8-2.1-.9-3.4-.3zM12 11.8v2.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>',
  wor_cupola:
    k(
      R(3.5, 13.2, 17, 6.8),
      ARCH(10.4, 15, 3.2, 5),
      ARCH(5.6, 15, 1.6, 2.8),
      ARCH(16.8, 15, 1.6, 2.8),
    ) +
    k(R(9.4, 8.9, 5.2, 3.8), R(10.6, 9.8, 0.9, 2), R(12.5, 9.8, 0.9, 2)) +
    m('M8.9 8.4C8.1 6.6 9.8 5.2 12 3.6C14.2 5.2 15.9 6.6 15.1 8.4Z') +
    m(R(4.6, 10.6, 2.6, 2.1), R(16.8, 10.6, 2.6, 2.1)) +
    m(
      'M4.2 10.1C3.7 9 4.7 8.2 5.9 7.3C7.1 8.2 8.1 9 7.6 10.1Z',
      'M16.4 10.1C15.9 9 16.9 8.2 18.1 7.3C19.3 8.2 20.3 9 19.8 10.1Z',
    ) +
    a(CROSS(12, 0.2, 3.2, 2.8), P(10.9, 2.8, 13.1, 2.2, 13.1, 2.9, 10.9, 3.5)) +
    a(R(5.65, 5.5, 0.5, 1.9), R(17.85, 5.5, 0.5, 1.9)) +
    GROUND,
  /** Miaphysite (Armenian, Coptic, Ethiopian, Nubian): a conical dome on a tall drum. */
  wor_conical:
    k(
      R(3.5, 13, 17, 7),
      ARCH(10.5, 15, 3, 5),
      ARCH(5.6, 14.8, 1.5, 2.8),
      ARCH(16.9, 14.8, 1.5, 2.8),
    ) +
    m(P(3, 12.4, 12, 9.6, 21, 12.4)) +
    k(R(9.8, 6.4, 4.4, 4.6), ARCH(11.3, 7.2, 1.4, 2.6)) +
    m(P(9.2, 5.9, 12, 3.4, 14.8, 5.9)) +
    a(CROSS(12, 0, 3, 2.6)) +
    GROUND,
  /** Church of the East: a plain church with a flared cross on steps. */
  wor_east_church:
    k(
      R(4, 11.6, 16, 8.4),
      ARCH(10.5, 14.6, 3, 5.4),
      ARCH(6, 13.2, 1.6, 2.8),
      ARCH(16.4, 13.2, 1.6, 2.8),
    ) +
    m(R(3.4, 10.2, 17.2, 1)) +
    a(
      P(
        11.1,
        0.8,
        12.9,
        0.8,
        12.4,
        3.7,
        15.2,
        3.2,
        15.2,
        5.2,
        12.4,
        4.7,
        12.9,
        7.4,
        11.1,
        7.4,
        11.6,
        4.7,
        8.8,
        5.2,
        8.8,
        3.2,
        11.6,
        3.7,
      ),
    ) +
    m(R(10.3, 7.9, 3.4, 0.9), R(9.4, 9, 5.2, 0.8)) +
    GROUND,
  /** Sunni Islam: a domed prayer hall and a minaret. */
  wor_dome_minaret:
    k(
      R(2.5, 14, 13.4, 6),
      PARCH(7.6, 15.6, 3.2, 4.4),
      PARCH(3.9, 16, 1.8, 2.6),
      PARCH(12.6, 16, 1.8, 2.6),
    ) +
    m('M4.6 13.4C4.6 9.8 7.2 8.4 9.2 6.6C11.2 8.4 13.8 9.8 13.8 13.4Z') +
    s('M9.2 6.6V4.4', 0.9) +
    a(E(9.2, 3.6, 0.8)) +
    k(R(17.4, 6.6, 3.2, 13.4), R(18.5, 12.2, 1, 2), R(18.5, 15.6, 1, 2)) +
    m(R(16.7, 8.9, 4.6, 1.2)) +
    m(P(17.2, 6.1, 19, 2.8, 20.8, 6.1)) +
    a(E(19, 2, 0.65)) +
    GROUND,
  /** Shia Islam: a bulbous dome over a tall portal, between two minarets. */
  wor_dome_twin:
    k(R(5.6, 13.2, 12.8, 6.8), PARCH(9.6, 14.4, 4.8, 5.6)) +
    m('M7.4 12.6C6.8 9 9.6 7.6 12 5.4C14.4 7.6 17.2 9 16.6 12.6Z') +
    a(E(12, 4.4, 0.8)) +
    k(R(1.9, 7, 2.6, 13), R(2.7, 12, 1, 1.8)) +
    k(R(19.5, 7, 2.6, 13), R(20.3, 12, 1, 1.8)) +
    m(R(1.3, 9.2, 3.8, 1), R(18.9, 9.2, 3.8, 1)) +
    a(P(1.7, 6.5, 3.2, 3.2, 4.7, 6.5), P(19.3, 6.5, 20.8, 3.2, 22.3, 6.5)) +
    GROUND,
  /** Ibadi Islam: a plain, flat-roofed mosque with a tapering minaret. */
  wor_plain_mosque:
    k(R(2.5, 12.6, 12.6, 7.4), PARCH(7.3, 15, 3, 5), R(4.2, 14.6, 1.2, 2), R(12.2, 14.6, 1.2, 2)) +
    m(R(2, 11.4, 13.6, 0.8)) +
    a(D(8.8, 11, 2, 1.6)) +
    k(P(16.6, 20, 21.6, 20, 20.6, 6, 17.6, 6), R(18.6, 9, 1, 1.8), R(18.5, 13, 1.2, 2)) +
    m(P(17.4, 5.5, 18.4, 5.5, 18.2, 3.4, 17.6, 3.4), P(19.8, 5.5, 20.8, 5.5, 20.6, 3.4, 20, 3.4)) +
    GROUND,
  /** Judaism: a synagogue with the tablets of the covenant on its gable. */
  wor_synagogue:
    k(
      R(4, 12.4, 16, 7.6),
      ARCH(10.5, 14.8, 3, 5.2),
      ARCH(5.8, 13.8, 1.8, 3.4),
      ARCH(16.4, 13.8, 1.8, 3.4),
    ) +
    m(P(3.2, 11.8, 12, 8, 20.8, 11.8)) +
    ak(ARCH(9.3, 1.4, 2.5, 5.6), R(9.8, 4.4, 1.5, 0.5), R(9.8, 5.5, 1.5, 0.5)) +
    ak(ARCH(12.2, 1.4, 2.5, 5.6), R(12.7, 4.4, 1.5, 0.5), R(12.7, 5.5, 1.5, 0.5)) +
    GROUND,
  /** Zoroastrianism: a stepped fire altar with its flame. */
  wor_fire_altar:
    m(R(5.8, 8.8, 12.4, 1.4), R(7.4, 10.6, 9.2, 1)) +
    k(R(9.4, 12, 5.2, 4.2), R(9.4, 13.2, 5.2, 0.5), R(9.4, 14.6, 5.2, 0.5)) +
    m(R(7.4, 16.6, 9.2, 1), R(5.8, 18.2, 12.4, 1.8)) +
    flame(12, 8.3, 7.4, 7.6) +
    GROUND,
  /** Norse traditional: a hall shrine with crossed gable boards. */
  wor_hall_shrine:
    k(P(3, 12.8, 12, 5.2, 21, 12.8), P(7.4, 11.8, 12, 8, 16.6, 11.8)) +
    s('M12 5.2L14.6 2.8Q15.6 2 16.6 2.8', 1.4) +
    s('M12 5.2L9.4 2.8Q8.4 2 7.4 2.8', 1.4) +
    k(R(4.4, 13.4, 15.2, 6.6), R(10.6, 15.2, 2.8, 4.8)) +
    a(R(5.6, 14.6, 1, 4.2), R(17.4, 14.6, 1, 4.2), P(8, 12.6, 16, 12.6, 12, 9.4)) +
    GROUND,
  /** Slavic and Baltic traditions: a sacred oak inside a palisade. */
  wor_oak_sanctuary:
    m(E(12, 7.8, 4.4), E(8, 9.4, 3.4), E(16, 9.4, 3.4), E(10, 5.4, 3), E(14, 5.4, 3)) +
    m(R(11.1, 11, 1.8, 3)) +
    a(
      ...[3, 5.4, 7.8, 15.6, 18, 20.4].map((x) =>
        P(x - 1, 20, x - 1, 15.4, x, 14, x + 1, 15.4, x + 1, 20),
      ),
    ) +
    GROUND,
  /** Uralic traditions: a sacred grove of spruces. */
  wor_grove:
    conifer(12, 2.4, 20, 8.4) +
    a(...[P(5.4, 7, 8.6, 18.4, 2.2, 18.4), P(18.6, 7, 21.8, 18.4, 15.4, 18.4)]) +
    m(R(4.9, 18.3, 1, 1.7), R(18.1, 18.3, 1, 1.7)) +
    GROUND,
  /** Hinduism: a curved temple tower (shikhara) with a porch. */
  wor_shikhara:
    shikhara(13.4, 3.6, 20, 9.4, [7.2, 10, 12.8]) +
    a(E(13.4, 3.2, 2.2, 0.9), R(12.9, 0.8, 1, 1.8)) +
    k(R(2.6, 14.2, 5.6, 5.8), R(4.4, 16, 2, 4)) +
    m(P(2, 13.8, 5.4, 10.6, 8.8, 13.8)) +
    GROUND,
  /** Jainism: a cluster of spires with a temple flag. */
  wor_jain:
    shikhara(12, 5, 20, 7.6, [8.4, 11.4]) +
    shikhara(5.2, 10.8, 20, 4.6, [14]) +
    shikhara(18.8, 10.8, 20, 4.6, [14]) +
    a(E(12, 4.6, 1.8, 0.8), E(5.2, 10.5, 1.2, 0.5), E(18.8, 10.5, 1.2, 0.5)) +
    s('M12 4V0.8', 0.9) +
    a(P(12.4, 0.8, 16.4, 1.8, 12.4, 2.8)) +
    m(R(10.6, 15.6, 2.8, 4.4)) +
    GROUND,
  /** Buddhism: a stupa. */
  wor_stupa:
    m(R(3.4, 17.8, 17.2, 2.2), R(5, 15.6, 14, 1.6)) +
    m(D(12, 15.1, 6.2, 5.6)) +
    m(R(10.4, 8.1, 3.2, 1.2)) +
    m(P(11.3, 7.7, 12.7, 7.7, 12.3, 2.2, 11.7, 2.2)) +
    a(R(10.2, 6.4, 3.6, 0.7), R(10.5, 5, 3, 0.7), R(10.8, 3.6, 2.4, 0.7), E(12, 1.5, 0.75)) +
    GROUND,
  /** Chinese religion: a hall with curved, up-turned eaves. */
  wor_east_hall:
    m(eaveRoof(12, 10.4, 20, 4.2)) +
    a(
      R(7.2, 5.1, 9.6, 1),
      P(6.2, 4.4, 7.6, 5.4, 7.2, 6.1, 6.2, 5.4),
      P(17.8, 4.4, 16.4, 5.4, 16.8, 6.1, 17.8, 5.4),
    ) +
    k(R(5, 12.4, 14, 6), R(7.1, 13.2, 2.4, 5.2), R(10.8, 13.2, 2.4, 5.2), R(14.5, 13.2, 2.4, 5.2)) +
    m(R(3.4, 18.8, 17.2, 1.2)) +
    GROUND,
  /** Shintō–Buddhist practice: a torii gate. */
  wor_torii:
    a('M1.8 4.2Q12 6.2 22.2 4.2L21.6 6.6Q12 8 2.4 6.6Z') +
    m(R(6, 8.6, 1.8, 11.4), R(16.2, 8.6, 1.8, 11.4), R(4.4, 9.8, 15.2, 1.5), R(11.3, 7.6, 1.4, 2)) +
    GROUND,
  /** Tengri and steppe traditions: an ovoo cairn with a pole and silk streamers. */
  wor_cairn:
    s('M12 15V2.6', 1.3) +
    sa('M12 3.4Q8 7 4.2 13', 0.8) +
    sa('M12 3.4Q16 7 19.8 13', 0.8) +
    a(
      P(7.2, 7.4, 8.4, 6.6, 8.2, 8.8),
      P(16.8, 7.4, 15.6, 6.6, 15.8, 8.8),
      P(5.6, 10, 6.6, 9.4, 6.4, 11.4),
      P(18.4, 10, 17.4, 9.4, 17.6, 11.4),
    ) +
    m(
      ...[4.6, 8.2, 11.8, 15.4, 19].map((x) => E(x, 18.4, 1.75, 1.5)),
      ...[6.4, 10, 13.6, 17.2].map((x) => E(x, 15.6, 1.7, 1.4)),
      ...[8.4, 12, 15.6].map((x) => E(x, 13, 1.6, 1.3)),
    ) +
    GROUND,
  /** West African traditional religions: a round shrine house with a thatched cone. */
  wor_round_shrine:
    k(P(3.2, 12.2, 12, 3.2, 20.8, 12.2), R(4, 9.6, 16, 0.6), R(6.6, 6.8, 10.8, 0.6)) +
    s('M12 3.4V1.4', 1) +
    k(R(5.6, 12.8, 12.8, 7.2), ARCH(10.6, 14.6, 2.8, 5.4)) +
    a(P(6.6, 16.4, 8, 14.8, 9.4, 16.4, 8, 18), P(14.6, 16.4, 16, 14.8, 17.4, 16.4, 16, 18)) +
    GROUND,
  /** Bantu and southern African traditions: a shrine hut within a curved stone wall. */
  wor_shrine_enclosure:
    m(P(5.6, 9.6, 12, 3, 18.4, 9.6)) +
    s('M12 3.2V1.2', 1) +
    k(R(7.4, 10.2, 9.2, 4), R(10.9, 11, 2.2, 3.2)) +
    k(
      'M2 20V15Q12 13.2 22 15V20Z',
      P(
        3,
        16.6,
        4.2,
        15.6,
        5.4,
        16.6,
        6.6,
        15.6,
        7.8,
        16.6,
        9,
        15.6,
        10.2,
        16.6,
        11.4,
        15.6,
        12.6,
        16.6,
        13.8,
        15.6,
        15,
        16.6,
        16.2,
        15.6,
        17.4,
        16.6,
        18.6,
        15.6,
        19.8,
        16.6,
        21,
        15.6,
        21,
        16.4,
        19.8,
        17.4,
        18.6,
        16.4,
        17.4,
        17.4,
        16.2,
        16.4,
        15,
        17.4,
        13.8,
        16.4,
        12.6,
        17.4,
        11.4,
        16.4,
        10.2,
        17.4,
        9,
        16.4,
        7.8,
        17.4,
        6.6,
        16.4,
        5.4,
        17.4,
        4.2,
        16.4,
        3,
        17.4,
      ),
    ) +
    a(R(8.2, 12.8, 7.6, 1)) +
    GROUND,
  /** Mesoamerican religion: a stepped pyramid with a temple on top. */
  wor_pyramid:
    m(R(2, 17.6, 20, 2.4), R(3.8, 15, 16.4, 2.1), R(5.6, 12.4, 12.8, 2.1)) +
    k(R(8, 7.2, 8, 4.6), R(10.8, 9, 2.4, 2.8)) +
    a(R(8.6, 5.2, 6.8, 1.4), R(10.2, 12.4, 3.6, 7.6)) +
    m(
      R(10.2, 13.6, 3.6, 0.5),
      R(10.2, 15.2, 3.6, 0.5),
      R(10.2, 16.8, 3.6, 0.5),
      R(10.2, 18.4, 3.6, 0.5),
    ) +
    GROUND,
  /** Andean religion: a monolithic gateway on a temple platform. */
  wor_andean_gate:
    k(
      R(4.6, 5, 14.8, 13),
      R(9.6, 10, 4.8, 8),
      R(6.2, 6.6, 1.4, 1.4),
      R(8.6, 6.6, 1.4, 1.4),
      R(11.3, 6.6, 1.4, 1.4),
      R(14, 6.6, 1.4, 1.4),
      R(16.4, 6.6, 1.4, 1.4),
    ) +
    a(R(6.2, 10, 1.8, 6), R(16, 10, 1.8, 6)) +
    m(R(2.4, 18.6, 19.2, 1.4)) +
    GROUND,
  /** North American traditions: a platform mound with a ceremonial house. */
  wor_platform_mound:
    k(P(1.8, 20, 6, 13.4, 18, 13.4, 22.2, 20), P(10.2, 20, 13.8, 20, 13, 13.4, 11, 13.4)) +
    a(P(10.8, 20, 13.2, 20, 12.6, 14, 11.4, 14)) +
    k(R(8.4, 8.6, 7.2, 4.2), R(11, 10, 2, 2.8)) +
    m(P(7.4, 8.2, 12, 3.4, 16.6, 8.2)) +
    GROUND,
  /** Polynesian and Oceanic traditions: a marae platform with upright stones. */
  wor_marae:
    k(
      R(2.6, 15, 18.8, 5),
      R(2.6, 17.3, 18.8, 0.6),
      R(7, 15, 0.6, 2.3),
      R(13, 15, 0.6, 2.3),
      R(18, 15, 0.6, 2.3),
      R(5, 17.9, 0.6, 2.1),
      R(10, 17.9, 0.6, 2.1),
      R(16, 17.9, 0.6, 2.1),
    ) +
    a(ARCH(5.4, 8.6, 2.4, 5.8), ARCH(10.8, 6.4, 2.4, 8), ARCH(16.2, 8.6, 2.4, 5.8)) +
    GROUND,
  /** Australian Aboriginal traditions: a sacred rock and its waterhole. */
  wor_sacred_rock:
    k(
      'M2 19C2.4 14 4.6 10.4 8 9.6C10 8.4 14 8.2 16.6 9.2C19.6 10.4 21.6 13.6 22 19Z',
      'M7 12.6Q6.4 15 6.8 18.4L7.4 18.4Q7 15 7.6 12.6Z',
      'M11.6 11Q11.2 14.4 11.6 18.4L12.2 18.4Q11.8 14.4 12.2 11Z',
      'M16.4 11.6Q17.2 14.6 16.8 18.4L17.4 18.4Q17.8 14.6 17 11.6Z',
    ) +
    a(E(12, 21.4, 5.4, 0.95)) +
    a(E(18.6, 4, 0.9), E(5, 5, 0.7), E(12, 3, 0.6)),
  /** South American lowland traditions: a great communal house (maloca). */
  wor_maloca:
    k(
      'M2 20C3.6 13 7 6.6 12 3C17 6.6 20.4 13 22 20Z',
      ARCH(10.4, 15.2, 3.2, 4.8),
      'M5.4 17Q7.4 11 10.4 7.6L10.8 8Q8.2 11.4 6.2 17.2Z',
      'M18.6 17Q16.6 11 13.6 7.6L13.2 8Q15.8 11.4 17.8 17.2Z',
    ) +
    a(R(11.4, 1, 1.2, 2.6)) +
    GROUND,
};

// ---------------------------------------------------------------------------------------------
// Unique cultural buildings and landmarks, drawn by what they do
// ---------------------------------------------------------------------------------------------

const UNIQUE: Record<string, string> = {
  bld_cathedral:
    k(R(3.4, 7.4, 4.6, 12.6), ARCH(4.9, 9.4, 1.6, 2.4), ARCH(4.9, 13.4, 1.6, 2.8)) +
    k(R(16, 7.4, 4.6, 12.6), ARCH(17.5, 9.4, 1.6, 2.4), ARCH(17.5, 13.4, 1.6, 2.8)) +
    m(P(3.1, 6.9, 5.7, 2.6, 8.3, 6.9), P(15.7, 6.9, 18.3, 2.6, 20.9, 6.9)) +
    k(R(8.7, 10.6, 6.6, 9.4), E(12, 12.8, 1.5), ARCH(10.5, 15.4, 3, 4.6)) +
    m(P(8.5, 10.1, 12, 6.8, 15.5, 10.1)) +
    a(CROSS(12, 3, 3.2, 2.4), E(12, 12.8, 0.7)) +
    GROUND,
  bld_assembly:
    a(D(12, 20, 4.6, 3.4)) +
    m(
      ARCH(5.3, 9.2, 1.8, 4),
      ARCH(9.2, 8.2, 1.8, 4),
      ARCH(13, 8.2, 1.8, 4),
      ARCH(16.9, 9.2, 1.8, 4),
      ARCH(2.2, 13.4, 2.6, 6.6),
      ARCH(19.2, 13.4, 2.6, 6.6),
      ARCH(6.6, 14.6, 2.2, 5.4),
      ARCH(15.2, 14.6, 2.2, 5.4),
    ) +
    s('M12 16.6V9.6', 1) +
    GROUND,
  bld_workshop:
    m(
      'M2.4 8.6H17.2V12.2C15.6 12.6 14.7 13.3 14.5 14.6H16.6V16.6H7.4V14.6H9.5C9.3 13.3 8.4 12.6 6.8 12.2C4.8 12 3.2 10.6 2.4 8.6Z',
    ) +
    m(R(6.4, 17.4, 11.2, 2.6)) +
    g('rotate(-40 19 6)', a(R(18.4, 4.6, 1.2, 8)), m(R(16.2, 2, 5.6, 3))) +
    sa('M11 6L10 4M13.6 5.6L14.6 3.6M8.4 6.6L6.6 5.4', 0.9) +
    GROUND,
  bld_bazaar:
    k(
      R(2.4, 12, 19.2, 8),
      ARCH(4, 14.4, 3.4, 5.6),
      ARCH(10.3, 14.4, 3.4, 5.6),
      ARCH(16.6, 14.4, 3.4, 5.6),
    ) +
    m(D(5.7, 11.4, 2.9, 2.6), D(12, 11.4, 3.2, 3.2), D(18.3, 11.4, 2.9, 2.6)) +
    a(E(5.7, 8, 0.6), E(12, 7.4, 0.7), E(18.3, 8, 0.6)) +
    GROUND,
  bld_caravanserai:
    k(R(2.4, 10.4, 5.4, 9.6), R(4.2, 12.6, 1.6, 2.4)) +
    k(R(16.2, 10.4, 5.4, 9.6), R(18.2, 12.6, 1.6, 2.4)) +
    k(R(8.4, 6.2, 7.2, 13.8), PARCH(10, 9, 4, 11)) +
    m(R(1.6, 9.2, 2.4, 10.8), R(20, 9.2, 2.4, 10.8)) +
    a(R(8.4, 4.8, 7.2, 0.9), R(10.8, 14.8, 2.4, 5.2)) +
    GROUND,
  bld_yurt:
    k(
      'M3 20V14.2C3 11 6.2 8.6 12 6.8C17.8 8.6 21 11 21 14.2V20Z',
      R(3, 13.4, 18, 0.7),
      R(10.2, 14.8, 3.6, 5.2),
    ) +
    a(R(10.3, 5.4, 3.4, 1), R(3, 16.4, 6.6, 0.6), R(14.4, 16.4, 6.6, 0.6)) +
    GROUND,
  bld_tent:
    k(
      'M1.8 20L4.6 11.2Q8.2 8.6 12 10.2Q15.8 8.6 19.4 11.2L22.2 20Z',
      P(9.4, 20, 12, 13, 14.6, 20),
    ) +
    s('M4.6 11.2V8.4M19.4 11.2V8.4', 1) +
    sa('M4.6 9L1.4 13.6M19.4 9L22.6 13.6', 0.8) +
    GROUND,
  bld_rock_church:
    k(R(1.6, 8.6, 20.8, 11.4), R(3.6, 10.4, 16.8, 9.6)) +
    k(
      P(
        10,
        10.8,
        14,
        10.8,
        14,
        13.2,
        17.6,
        13.2,
        17.6,
        16.6,
        14,
        16.6,
        14,
        19.4,
        10,
        19.4,
        10,
        16.6,
        6.4,
        16.6,
        6.4,
        13.2,
        10,
        13.2,
      ),
      P(
        11,
        11.8,
        13,
        11.8,
        13,
        14.2,
        16.6,
        14.2,
        16.6,
        15.6,
        13,
        15.6,
        13,
        18.4,
        11,
        18.4,
        11,
        15.6,
        7.4,
        15.6,
        7.4,
        14.2,
        11,
        14.2,
      ),
    ) +
    a(
      P(
        11.5,
        12.4,
        12.5,
        12.4,
        12.5,
        14.7,
        16,
        14.7,
        16,
        15.1,
        12.5,
        15.1,
        12.5,
        17.8,
        11.5,
        17.8,
        11.5,
        15.1,
        8,
        15.1,
        8,
        14.7,
        11.5,
        14.7,
      ),
    ) +
    a(R(5, 6.6, 3, 0.8), R(15.4, 6.6, 3.6, 0.8), R(10, 5.4, 2.4, 0.8)) +
    GROUND,
  bld_stone_town:
    k(R(2.4, 11, 6.8, 9), R(3.6, 12.6, 1.4, 1.8), R(6.4, 12.6, 1.4, 1.8), ARCH(4.8, 16, 2, 4)) +
    k(
      R(9.8, 7.4, 6, 12.6),
      R(11, 9, 1.4, 1.8),
      R(13.4, 9, 1.4, 1.8),
      R(11, 12.4, 1.4, 1.8),
      R(13.4, 12.4, 1.4, 1.8),
      ARCH(11.8, 16, 2, 4),
    ) +
    m(R(9.4, 6.4, 6.8, 0.6), R(2, 10, 7.6, 0.6)) +
    k(R(17.8, 6.2, 2.6, 13.8), R(18.7, 8, 0.8, 1.6)) +
    a(P(17.4, 5.8, 19.1, 2.6, 20.8, 5.8)) +
    GROUND,
  bld_stepwell:
    m(R(2, 8.4, 20, 1.6), R(4.4, 11, 15.2, 1.6), R(6.8, 13.6, 10.4, 1.6), R(9.2, 16.2, 5.6, 1.6)) +
    a(R(9.8, 18.6, 4.4, 1.4)) +
    k(R(2.2, 4.6, 3.2, 3), R(3.2, 5.6, 1.2, 2)) +
    k(R(18.6, 4.6, 3.2, 3), R(19.6, 5.6, 1.2, 2)) +
    m(D(3.8, 4.3, 1.9, 1.6), D(20.2, 4.3, 1.9, 1.6)) +
    m(P(2, 10, 2.6, 10, 4.4, 20, 2, 20), P(22, 10, 21.4, 10, 19.6, 20, 22, 20)) +
    GROUND,
  bld_granary:
    m('M2.4 9.6L6.6 4.4H17.4L21.6 9.6Z') +
    a(R(9.4, 3, 5.2, 1)) +
    k(
      R(4.8, 10.2, 14.4, 6),
      R(7.8, 10.2, 0.6, 6),
      R(11.7, 10.2, 0.6, 6),
      R(15.6, 10.2, 0.6, 6),
      R(9.6, 12, 1.4, 2.4),
    ) +
    m(R(5.6, 16.8, 1.4, 3.2), R(11.3, 16.8, 1.4, 3.2), R(17, 16.8, 1.4, 3.2)) +
    a(R(4.6, 16.6, 3.2, 0.5), R(10.4, 16.6, 3.2, 0.5), R(16.2, 16.6, 3.2, 0.5)) +
    GROUND,
  bld_reservoir:
    k(P(1.4, 20, 4.8, 11, 19.2, 11, 22.6, 20), P(4.4, 18.6, 6.6, 12.4, 17.4, 12.4, 19.6, 18.6)) +
    ak(P(5.4, 18, 7.2, 13, 16.8, 13, 18.6, 18), waves(7.4, 15.2, 2, 3, 0.6) + 'l0 0.5' + 'H7.4Z') +
    m('M10.4 17.4V9.6C10.4 7.4 11.2 5.6 12 4.2C12.8 5.6 13.6 7.4 13.6 9.6V17.4Z') +
    GROUND,
  bld_ballcourt:
    k(P(1.8, 20, 1.8, 8.6, 5, 8.6, 9.4, 20), R(1.8, 11, 3, 0.6), R(1.8, 14, 3.8, 0.6)) +
    k(P(22.2, 20, 22.2, 8.6, 19, 8.6, 14.6, 20), R(19.2, 11, 3, 0.6), R(18.4, 14, 3.8, 0.6)) +
    k(E(7.4, 10.8, 1.8), E(7.4, 10.8, 0.85)) +
    k(E(16.6, 10.8, 1.8), E(16.6, 10.8, 0.85)) +
    a(E(12, 17.4, 1.8)) +
    GROUND,
  bld_terraces:
    k(
      P(
        2,
        20,
        2,
        16.6,
        6,
        16.6,
        6,
        13.2,
        10,
        13.2,
        10,
        9.8,
        14,
        9.8,
        14,
        6.4,
        18,
        6.4,
        18,
        3,
        22,
        3,
        22,
        20,
      ),
      R(2, 17.4, 20, 0.5),
      R(6, 14, 16, 0.5),
      R(10, 10.6, 12, 0.5),
      R(14, 7.2, 8, 0.5),
    ) +
    a(
      ...[3.6, 7.6, 11.6, 15.6, 19.6].map((x, i) =>
        P(x - 1.1, 16 - i * 3.4, x, 13.6 - i * 3.4, x + 1.1, 16 - i * 3.4),
      ),
    ) +
    GROUND,
  bld_ring_fort:
    k(
      E(12, 12.4, 10, 6.6),
      E(12, 12.4, 7.8, 4.6),
      R(11.2, 5, 1.6, 3.2),
      R(11.2, 16.6, 1.6, 3.2),
      R(1.4, 11.6, 3.4, 1.6),
      R(19.2, 11.6, 3.4, 1.6),
    ) +
    s('M12 8.6V16.2M5 12.4H19', 0.9) +
    a(
      E(8.4, 10.6, 2.2, 0.8),
      E(15.6, 10.6, 2.2, 0.8),
      E(8.4, 14.2, 2.2, 0.8),
      E(15.6, 14.2, 2.2, 0.8),
    ),
  bld_shipyard:
    m(P(1.6, 8.6, 12, 3.2, 22.4, 8.6, 20.6, 8.6, 12, 4.6, 3.4, 8.6)) +
    m(R(3, 8.6, 1.3, 11.4), R(19.7, 8.6, 1.3, 11.4)) +
    a(
      'M5.4 12.6H18.6L17.2 15.4Q16.6 16.2 15.4 16.2H8.6Q7.4 16.2 6.8 15.4Z',
      'M5.4 12.6L4.8 10.4L6.2 11.8Z',
      'M18.6 12.6L19.2 10.4L17.8 11.8Z',
    ) +
    m(R(7.6, 16.8, 1.2, 3.2), R(11.4, 16.8, 1.2, 3.2), R(15.2, 16.8, 1.2, 3.2)) +
    GROUND,
  bld_minar:
    k(
      P(8.8, 20, 15.2, 20, 13.8, 5, 10.2, 5),
      R(10.4, 7.6, 0.6, 3.4),
      R(13, 7.6, 0.6, 3.4),
      R(10.2, 13, 0.6, 4),
      R(13.2, 13, 0.6, 4),
      R(11.6, 9, 0.8, 1.6),
    ) +
    a(R(8.6, 11.2, 6.8, 1.1), R(9.4, 6.2, 5.2, 0.9)) +
    m(D(12, 4.6, 1.8, 1.8)) +
    s('M12 2.8V1.2', 0.9) +
    m(R(7.4, 19, 9.2, 1)) +
    GROUND,
  bld_palace:
    k(
      BATTLE(6.6, 17.4, 7.6, 20, 4, 1.2),
      ARCH(8.4, 10.2, 1.8, 3),
      ARCH(11.1, 10.2, 1.8, 3),
      ARCH(13.8, 10.2, 1.8, 3),
      ARCH(10.4, 15, 3.2, 5),
    ) +
    k(R(2.4, 10.6, 3.6, 9.4), R(3.7, 12.6, 1, 2)) +
    k(R(18, 10.6, 3.6, 9.4), R(19.3, 12.6, 1, 2)) +
    m(D(4.2, 10.2, 2.1, 2.2), D(19.8, 10.2, 2.1, 2.2)) +
    s('M12 7.6V2.2', 1.1) +
    a(P(12.5, 2, 16.8, 3.2, 12.5, 4.6)) +
    GROUND,
  bld_keep:
    k(
      BATTLE(7.4, 16.6, 4.8, 15.2, 3, 1.6),
      R(11.4, 7.8, 1.2, 2.6),
      R(9, 9, 0.9, 2),
      R(14.1, 9, 0.9, 2),
      ARCH(10.8, 11.8, 2.4, 3.4),
    ) +
    a(D(12, 20, 10, 4.2)) +
    m(R(11.4, 15.6, 1.2, 4.4)) +
    GROUND,
  bld_amba:
    k(
      P(1.4, 20, 4.8, 11.4, 19.2, 11.4, 22.6, 20),
      'M6.2 13.6L4.6 18.6L5.2 18.6L6.8 13.6Z',
      'M17.8 13.6L19.4 18.6L18.8 18.6L17.2 13.6Z',
      'M12 13L11.6 18.6H12.2L12.6 13Z',
    ) +
    a(BATTLE(7, 15.4, 7.6, 10.8, 3, 1)) +
    a(BATTLE(15.8, 18.2, 4.8, 10.8, 2, 0.9)) +
    GROUND,
  bld_agadir:
    k(
      BATTLE(3.6, 20.4, 5.4, 20, 5, 1.3),
      ...[0, 1, 2].flatMap((row) =>
        [0, 1, 2, 3].map((col) => R(5.4 + col * 3.6, 8.4 + row * 2.9, 2, 1.5)),
      ),
      ARCH(10.6, 16, 2.8, 4),
    ) +
    a(R(4.8, 17.2, 4, 0.6), R(15.2, 17.2, 4, 0.6)) +
    GROUND,
  bld_stone_enclosure:
    m('M8.8 12.4L10.2 3.4Q12 2 13.8 3.4L15.2 12.4Z') +
    k(
      'M1.8 20V13.4Q12 11.6 22.2 13.4V20Z',
      P(
        3,
        15.2,
        4.2,
        14.2,
        5.4,
        15.2,
        6.6,
        14.2,
        7.8,
        15.2,
        9,
        14.2,
        10.2,
        15.2,
        11.4,
        14.2,
        12.6,
        15.2,
        13.8,
        14.2,
        15,
        15.2,
        16.2,
        14.2,
        17.4,
        15.2,
        18.6,
        14.2,
        19.8,
        15.2,
        21,
        14.2,
        21,
        15,
        19.8,
        16,
        18.6,
        15,
        17.4,
        16,
        16.2,
        15,
        15,
        16,
        13.8,
        15,
        12.6,
        16,
        11.4,
        15,
        10.2,
        16,
        9,
        15,
        7.8,
        16,
        6.6,
        15,
        5.4,
        16,
        4.2,
        15,
        3,
        16,
      ),
      R(1.8, 17.6, 20.4, 0.5),
    ) +
    a(R(10.4, 6, 3.2, 0.8)) +
    GROUND,
  bld_hospital:
    k(
      'M3.8 10.6H20.2C20.2 15.2 17.2 17.8 14.6 18.5L15.6 20H8.4L9.4 18.5C6.8 17.8 3.8 15.2 3.8 10.6Z',
      R(3.8, 11.8, 16.4, 0.7),
    ) +
    s('M11.8 10.2L18.2 3', 2.6) +
    a(L(4, 3, 8.6, 7.4, 1.2), L(7.6, 2, 9.4, 7.6, 0.9)) +
    GROUND,
  bld_bell:
    m(R(2.6, 2.4, 18.8, 1.6), R(3, 4, 1.4, 16), R(19.6, 4, 1.4, 16)) +
    m(R(11.3, 4, 1.4, 1.8)) +
    k(
      'M6.6 16.8C7.2 15.4 7.4 13 7.6 10.6C7.8 7.6 9.8 6 12 6C14.2 6 16.2 7.6 16.4 10.6C16.6 13 16.8 15.4 17.4 16.8Z',
      R(6, 13.8, 12, 0.6),
    ) +
    a(E(12, 18.4, 1.3)) +
    GROUND,
  bld_loggia:
    k(
      R(2.4, 9.2, 19.2, 10.8),
      ARCH(4, 11.6, 4.4, 8.4),
      ARCH(9.8, 11.6, 4.4, 8.4),
      ARCH(15.6, 11.6, 4.4, 8.4),
    ) +
    m(P(1.6, 8.6, 4, 5.6, 20, 5.6, 22.4, 8.6)) +
    a(R(5.4, 3.6, 13.2, 1.2)) +
    GROUND,
  bld_kiln:
    k(
      'M3.4 20V14.4C3.4 9.8 7.2 6.8 12 6.8C16.8 6.8 20.6 9.8 20.6 14.4V20Z',
      ARCH(8.8, 13.4, 6.4, 6.6),
      R(3.4, 11.6, 17.2, 0.5),
    ) +
    flame(12, 20, 4.4, 5.6) +
    m(R(15.4, 3.6, 2.2, 4)) +
    sa('M16.5 2.6Q15.4 1.6 16.6 0.8', 0.8) +
    GROUND,
  bld_garden:
    a(L(4.2, 18.6, 4.2, 3.6, 1.7), L(19.8, 18.6, 19.8, 3.6, 1.7)) +
    m(R(3.7, 18, 1, 2), R(19.3, 18, 1, 2)) +
    k('M7 15.6H17L16.2 18.2H7.8Z') +
    m(R(11.3, 11.6, 1.4, 4), 'M8.6 11.6H15.4Q15 13 12 13Q9 13 8.6 11.6Z') +
    sa('M12 11V7.2M12 8Q10 6.8 9 9.6M12 8Q14 6.8 15 9.6', 0.9) +
    m(R(6, 18.6, 12, 1.4)) +
    GROUND,
  bld_waterwheel:
    (() => {
      const pots: string[] = [];
      for (let i = 0; i < 10; i++) {
        const t = (i / 10) * 2 * Math.PI;
        pots.push(E(11 + 7.2 * Math.cos(t), 11 + 7.2 * Math.sin(t), 1.05));
      }
      return (
        k(E(11, 11, 6.4), E(11, 11, 5.2), E(11, 11, 1.4)) +
        s('M11 5.8V16.2M5.8 11H16.2M7.3 7.3L14.7 14.7M14.7 7.3L7.3 14.7', 0.9) +
        a(...pots) +
        m(R(18.6, 6, 1.4, 14), R(17.4, 5, 4.4, 1.2))
      );
    })() + sa(waves(1.4, 21.2, 3, 5.6, 0.8), 1.1),
  bld_qanat:
    k(
      R(1.6, 10, 20.8, 10),
      R(5, 10, 1, 6.7),
      R(10.4, 10, 1, 7.4),
      R(15.8, 10, 1, 8.1),
      P(1.6, 16.6, 22.4, 18.4, 22.4, 19.2, 1.6, 17.4),
    ) +
    a(D(5.5, 9.5, 2.2, 1.5), D(10.9, 9.5, 2.2, 1.5), D(16.3, 9.5, 2.2, 1.5)) +
    a(E(19.2, 5, 2.4), R(18.4, 7.4, 1.6, 2)),
  bld_dyke:
    k(
      P(4.6, 20, 9.4, 7.6, 14.6, 7.6, 19.4, 20),
      R(4.6, 15.6, 14.8, 0.6),
      R(6, 11.6, 12, 0.6),
      R(11.7, 7.6, 0.6, 4),
      R(9, 12.2, 0.6, 3.4),
      R(14.4, 12.2, 0.6, 3.4),
      R(11.7, 16.2, 0.6, 3.8),
    ) +
    sa(waves(0.4, 12.6, 1, 6, 1), 1.2) +
    sa(waves(0.4, 16.6, 1, 6, 1), 1.2) +
    a(P(19.4, 19, 20.2, 13.6, 21, 19), P(21.2, 19, 22, 15, 22.8, 19)) +
    GROUND,
  bld_pagoda:
    m(
      eaveRoof(12, 17, 17, 1.6),
      eaveRoof(12, 13, 14, 1.4),
      eaveRoof(12, 9.2, 11, 1.3),
      eaveRoof(12, 5.6, 8, 1.2),
    ) +
    m(R(8.2, 18.6, 7.6, 1.4), R(9, 14.6, 6, 1.6), R(9.6, 10.8, 4.8, 1.4), R(10.2, 7.2, 3.6, 1.2)) +
    a(R(11.6, 1, 0.8, 3.6), E(12, 3.2, 1, 0.4), E(12, 2, 0.8, 0.35)) +
    GROUND,
  bld_temple_mountain:
    m(R(2, 17.6, 20, 2.4), R(3.8, 15.4, 16.4, 1.6)) +
    shikhara(12, 2.2, 14.8, 5, [6, 8.6, 11.2]) +
    shikhara(5.6, 7.6, 14.8, 3.6, [10.6]) +
    shikhara(18.4, 7.6, 14.8, 3.6, [10.6]) +
    a(R(11.1, 12.4, 1.8, 2.4)) +
    GROUND,
  bld_pueblo:
    k(R(2, 13.6, 6, 6.4), R(4.2, 15.8, 1.6, 2.2)) +
    k(
      R(8.6, 8.6, 7.4, 11.4),
      P(10.4, 10.8, 12.2, 10.8, 12.2, 11.6, 11.7, 11.6, 11.7, 13, 10.9, 13, 10.9, 11.6, 10.4, 11.6),
      R(13.2, 11, 1.4, 1.6),
      P(
        11.4,
        15.8,
        13.2,
        15.8,
        13.2,
        16.6,
        12.7,
        16.6,
        12.7,
        18.2,
        11.9,
        18.2,
        11.9,
        16.6,
        11.4,
        16.6,
      ),
    ) +
    k(R(16.6, 12.2, 5.4, 7.8), R(18.6, 14.6, 1.4, 1.6)) +
    sa('M6 13.6L7 6.6M8.2 13.6L9.2 6.6M6.4 11.2H8.6M6.8 8.8H9', 0.8) +
    GROUND,
};

// ---------------------------------------------------------------------------------------------
// Troops
// ---------------------------------------------------------------------------------------------

/** A camel in profile, facing left. */
function camel(): string {
  return (
    k(
      'M20.6 12.4C20.6 10.6 19.6 9.4 18 9.4C16.6 9.4 15.8 5.6 13.2 5.6C10.8 5.6 10.6 8.6 9.2 9.8C8.4 10.4 7.8 9.6 7.6 8L7.2 5C6.8 3.8 5.6 3.2 3.6 3.8L3.2 5.2C4.6 5.6 5.4 5.8 5.6 6.6L6 10.4C6.2 12.6 7.2 13.8 8.6 14L8.6 21H10L10.4 15H17L17.2 21H18.6L18.8 14.6C20 14 20.6 13.4 20.6 12.4Z',
      E(5.4, 4.6, 0.45),
    ) +
    a('M10.6 9.6C11 7.4 12 6.6 13.2 6.6C14.6 6.6 15.6 8 16.4 9.6Z') +
    m(R(11.4, 14.6, 1.3, 6.4), R(15, 14.6, 1.3, 6.4)) +
    s('M20.6 11.6Q21.6 13 21.2 15.4', 0.9)
  );
}

const UNITS: Record<string, string> = {
  // ---- Phase 17a (owner request M1): a drawing for each kind of troop, not just each arm ----
  unit_longbow:
    s('M5.4 0.8Q11.6 12 5.4 23.2', 2) +
    s('M5.4 0.8L16 12L5.4 23.2', 0.7) +
    m(R(8.6, 10.4, 1.8, 3.2)) +
    sa('M15.4 12H1.4', 1.2) +
    m(P(0.4, 12, 3.4, 10.2, 3.4, 13.8)) +
    a(P(18.6, 10.2, 16, 12, 18.6, 12), P(18.6, 13.8, 16, 12, 18.6, 12)) +
    s('M20 19L23 22M21.6 18.2L23.4 20', 0.9),
  unit_composite_bow:
    s(
      'M9.6 1.2Q6.8 1.4 7.6 3.4Q13.4 5.8 12.8 10.2Q12.6 11.4 10.8 12Q12.6 12.6 12.8 13.8Q13.4 18.2 7.6 20.6Q6.8 22.6 9.6 22.8',
      2,
    ) +
    s('M7.6 3.4V20.6', 0.7) +
    sa('M3 12H19.4', 1.2) +
    m(P(22.6, 12, 19.2, 10.2, 19.2, 13.8)) +
    a(P(2, 10.2, 4.6, 12, 2, 12), P(2, 13.8, 4.6, 12, 2, 12)),
  unit_flail:
    s('M3.4 22L9.6 12.4', 2.2) +
    a(R(2.6, 18.6, 2.6, 1.1), R(4, 16.4, 2.6, 1.1)) +
    sa('M9.6 12.4Q10.6 9.6 13 9.2Q14.4 8.8 15 7.6', 1) +
    k(E(17.6, 6, 3.1), E(17.6, 6, 1)) +
    m(
      P(17.6, 1.2, 18.6, 3.2, 16.6, 3.2),
      P(22.4, 6, 20.4, 7, 20.4, 5),
      P(17.6, 10.8, 16.6, 8.8, 18.6, 8.8),
      P(21, 2.6, 20.6, 4.4, 19.2, 3),
    ),
  unit_halberd:
    s('M12.6 22.6V4', 1.7) +
    m(P(12.6, 0.6, 13.7, 4.4, 11.5, 4.4)) +
    k(
      'M11.8 5.2C8.2 4.4 5.2 6 4.4 9.4C5.8 11.8 8.6 12.6 11.8 11.6Z',
      'M10.6 6.6C8.6 6.4 6.8 7.4 6.2 9.2C7.2 10.4 8.8 10.8 10.6 10.4Z',
    ) +
    m(P(13.4, 6.4, 18.8, 5.4, 13.4, 9.6)) +
    a(R(11.4, 17.4, 2.4, 1.1), R(11.4, 19.6, 2.4, 1.1)),
  unit_club:
    s('M4.6 22.4L13.4 9.8', 2.3) +
    k(E(16.6, 6.2, 4.2, 3.6), E(15.2, 5.4, 0.8), E(18, 7.4, 0.7)) +
    a(R(3.6, 19.6, 3, 1.1), R(5, 17.4, 3, 1.1)),
  unit_obsidian_club: g(
    'rotate(28 12 12)',
    m(R(9.8, 1.6, 4.4, 15.4), R(11.2, 17, 1.6, 5.4), E(12, 22.4, 1.2)),
    a(
      ...[2.6, 5.2, 7.8, 10.4, 13].map((y) => P(9.2, y, 7.2, y + 1, 9.2, y + 2)),
      ...[2.6, 5.2, 7.8, 10.4, 13].map((y) => P(14.8, y, 16.8, y + 1, 14.8, y + 2)),
    ),
  ),
  unit_two_hand_sword: g(
    'rotate(-38 12 12)',
    k(P(12, -1, 13.3, 1, 13.3, 14.4, 10.7, 14.4, 10.7, 1), R(11.7, 1.6, 0.6, 12)),
    a('M6.6 14.8H17.4L16.8 16.4H7.2Z'),
    m(R(11.1, 16.8, 1.8, 6), E(12, 23.6, 1.3)),
  ),
  unit_sword_shield:
    k(P(17.4, 1, 18.9, 3.4, 18.9, 14.6, 15.9, 14.6, 15.9, 3.4), R(17.1, 3.8, 0.6, 10.2)) +
    a(R(14.4, 15.2, 6, 1.4)) +
    m(R(16.7, 17, 1.4, 3.6), E(17.4, 21.6, 1.2)) +
    k(E(8, 12.4, 6.4), E(8, 12.4, 5.2)) +
    a(E(8, 12.4, 4.3)) +
    m(E(8, 12.4, 1.5)),
  unit_atlatl:
    s('M2.4 21.4L21.2 3.2', 1.1) +
    a(P(22.6, 1.8, 21.8, 5, 19.6, 2.8)) +
    m(P(2, 22.6, 2.4, 19.8, 5, 20.4)) +
    s('M3.8 13.6L12.8 13.2', 2.4) +
    m(E(3.4, 13.6, 1.7)) +
    a(P(12.6, 11.4, 14.6, 13.2, 12.6, 15)),
  unit_bola:
    sa('M12 11.4L5.4 18.2M12 11.4L18.6 18.2M12 11.4V4.6', 1) +
    k(E(5, 18.8, 3), E(4, 17.8, 0.8)) +
    k(E(19, 18.8, 3), E(18, 17.8, 0.8)) +
    k(E(12, 4, 3), E(11, 3, 0.8)) +
    m(E(12, 11.4, 1.2)),
  unit_fire_lance:
    s('M3 21L13.8 10.2', 1.6) +
    g('rotate(-45 14.8 9.2)', m(R(12.6, 7.8, 5.2, 2.8))) +
    flame(19.6, 5.8, 6, 6.2) +
    a(P(2, 22, 2.6, 19.4, 4.6, 21.4)),
  unit_fire_arrow:
    s(
      'M7.6 2.2C5.6 2.2 6 3 8 4C13.2 6.6 15.6 9.2 15.6 12C15.6 14.8 13.2 17.4 8 20C6 21 5.6 21.8 7.6 21.8',
      2,
    ) +
    s('M7.8 3.6V20.4', 0.8) +
    sa('M3 12H17.6', 1.3) +
    m(R(16.8, 10.9, 3.2, 2.2)) +
    flame(21.2, 13.4, 4.6, 6.4) +
    a(P(2, 10, 4.4, 12, 2, 12), P(2, 14, 4.4, 12, 2, 12)),
  unit_javelin_cav:
    s('M1.2 10.8L8.8 1.6', 1.1) +
    s('M3.6 12.6L11.6 3', 1.1) +
    a(P(9.8, 0.4, 9.6, 3, 7.8, 1.8), P(12.6, 1.8, 12.4, 4.4, 10.6, 3.2)) +
    horseHead(),
  unit_heavy_horse_archer:
    s('M8.6 1.6C3 3.6 1.4 8 2.4 13.6', 1.6) +
    s('M8.6 1.6L2.4 13.6', 0.7) +
    horseHead() +
    a(
      'M9.6 8.4C8.4 10 7.6 11.4 6.4 12.6L8 13.6C9.4 12.6 10.6 11.2 11.6 9.6Z',
      R(13.6, 10.6, 3.2, 0.9),
      R(14.4, 13.2, 3, 0.9),
    ),
  unit_camel_archer:
    camel() + s('M22.6 0.8C18.6 1.6 16.6 4.4 17 8', 1.3) + s('M22.6 0.8L17 8', 0.5),
  unit_camel_lancer: camel() + s('M15.8 9.6L22.2 1.6', 1.2) + a(P(23.4, 0.4, 22.8, 3.2, 20.8, 1.8)),
  unit_elephant_archer:
    elephant() +
    a(BATTLE(6.4, 14.2, 1.6, 5.2, 3, 1.1)) +
    s('M9.6 0.6Q6.2 1.6 6.6 4.4', 1) +
    s('M9.6 0.6L6.6 4.4', 0.5),
  unit_trebuchet:
    m(R(2.6, 20.4, 13.6, 1.6)) +
    s('M4.4 20.4L9.4 8.2L14.4 20.4', 1.8) +
    s('M1.8 3L18.6 12.4', 1.9) +
    m(E(9.4, 7.8, 1.3)) +
    sa('M18.6 12.4L16.4 20.2M18.6 12.4L18.8 20.2M18.6 12.4L21.4 19.8', 0.8) +
    s('M1.8 3L1.4 8.2', 0.7) +
    a(E(1.6, 9.2, 1.1)),
  unit_great_galley:
    m('M1.4 13.2H22.6L20.6 16.4Q19.8 17.4 18 17.4H6Q4 17.4 3 16Z') +
    m(R(2.4, 11.4, 4.6, 1.8), R(17, 11.2, 4.6, 2)) +
    a(R(21.6, 12.2, 2, 0.9)) +
    s(
      'M4 17.4L3 21M7 17.4L6.4 21M10 17.4L9.8 21M13 17.4L13.2 21M16 17.4L16.6 21M19 17.4L20 21',
      0.8,
    ) +
    sa(
      'M5.6 17.4L5.2 19.4M8.6 17.4L8.4 19.4M11.6 17.4L11.6 19.4M14.6 17.4L14.8 19.4M17.6 17.4L18 19.4',
      0.7,
    ) +
    s('M8 13.2V3.4M16 13.2V5.4', 1) +
    a(
      'M3 6.2L13.2 2.2Q13 7.6 9 11.6H4.4Q5.6 8.8 3 6.2Z',
      'M12.6 8L20.6 4.6Q20.4 8.8 17.4 11.4H13.4Q14.2 9.6 12.6 8Z',
    ),
  unit_river_boat:
    m('M1.6 14.6H22.4L21 17.4Q20.4 18.2 19 18.2H5Q3.6 18.2 3 17.4Z') +
    m(R(13.6, 11.2, 6, 3.4)) +
    s('M8.6 14.6V4', 1) +
    a(R(4.8, 5, 7.6, 7.4)) +
    s('M20.6 14.6L23 20.6', 1) +
    s('M4.2 3.4L7 22', 0.9) +
    sa(waves(1.6, 21, 4, 5.2, 0.8), 1),
  unit_double_canoe:
    m('M1.4 15.4Q5 16.6 12 16.6Q19 16.6 22.6 15.4Q21.4 18.4 17 18.6H7Q2.6 18.4 1.4 15.4Z') +
    m('M3.4 11.6Q6.4 12.6 12 12.6Q17.6 12.6 20.6 11.6Q19.6 14 16 14.2H8Q4.4 14 3.4 11.6Z') +
    s('M5.4 13.4V16.4M18.6 13.4V16.4', 1) +
    s('M12 12.6L9.4 2.6', 1) +
    a('M9.2 2.2Q14.4 4.2 17.6 1.4Q17.6 6.6 12.6 11.2Q11.6 6.2 9.2 2.2Z') +
    sa(waves(1.4, 21.4, 4, 5.3, 0.8), 1),
  unit_raft:
    k(
      'M1.6 14H22.4V17.8H1.6Z',
      R(5.4, 14, 0.5, 3.8),
      R(9.4, 14, 0.5, 3.8),
      R(13.4, 14, 0.5, 3.8),
      R(17.4, 14, 0.5, 3.8),
    ) +
    m(P(14, 14, 20.4, 14, 20.4, 10.4, 17.2, 8.6, 14, 10.4)) +
    s('M8.6 14L9 1.8M5.6 14L9 1.8', 1) +
    a(R(3.4, 3.6, 7.6, 7.4)) +
    sa(waves(1.6, 21, 4, 5.2, 0.8), 1),
  unit_jong:
    k(
      'M1.4 12.4H22.6L20.4 17.4Q19.6 18.4 17.8 18.4H6.2Q4.2 18.4 3.2 16.8Z',
      R(2.4, 14.6, 19.4, 0.5),
    ) +
    m(R(17.4, 10, 5, 2.4), R(1.6, 10.6, 4, 1.8)) +
    s('M9 12.4V2.4M15 12.4V4.4', 1) +
    g('rotate(-14 9 7)', a(R(5.2, 2.4, 7.6, 8.2))) +
    g('rotate(-14 15 8)', a(R(12.4, 4.6, 5.6, 6.6))) +
    sa(waves(1.4, 21.4, 4, 5.3, 0.8), 1),
  unit_paddle_ship:
    m('M1.6 12.6H22.4L20.6 16.4Q19.8 17.4 18 17.4H6Q4.2 17.4 3.4 16.2Z') +
    k(R(5, 6.4, 14, 6.2), R(7, 8.2, 1.6, 1.8), R(11.2, 8.2, 1.6, 1.8), R(15.4, 8.2, 1.6, 1.8)) +
    m(eaveRoof(12, 5.6, 16, 1.4)) +
    k(E(7.4, 17.8, 3.2), E(7.4, 17.8, 1)) +
    k(E(16.6, 17.8, 3.2), E(16.6, 17.8, 1)) +
    sa('M7.4 14.6V21M4.2 17.8H10.6M16.6 14.6V21M13.4 17.8H19.8', 0.6),
  unit_spear:
    s('M12 22.4V6', 1.8) +
    a(P(12, 0.8, 14.2, 5.2, 12, 7.4, 9.8, 5.2)) +
    k(E(12, 15, 7), E(12, 15, 5.8), E(12, 15, 5), E(12, 15, 1.6)),
  unit_pike:
    s('M8 22L16.4 3.4', 1.6) +
    a('M15.8 4.8L18.2 6C19.6 7.4 19.6 9.6 18.4 11.2C17.6 9.6 16.4 8.8 14.8 7.4Z') +
    m(P(16.2, 1, 17.2, 4.4, 15.4, 3.8)) +
    m(P(14.4, 7, 12.2, 6.4, 13.6, 8.4)),
  unit_sword:
    k(P(12, 1.2, 14, 4, 14, 14.6, 10, 14.6, 10, 4), R(11.6, 4.4, 0.8, 9.6)) +
    a('M5.6 15.2H18.4L17.6 17.2H6.4Z') +
    m(R(11, 17.6, 2, 3), E(12, 21.4, 1.6)),
  unit_axe:
    s('M15 22.2L13.8 3', 1.8) +
    k(
      'M13.4 4C10.2 4.2 6.4 3 4.6 2.2C3.8 6 4.2 10.6 5.6 13.6C7.2 11 9.8 8.8 13.6 8.6Z',
      'M11.8 5.4Q8.4 5.4 6 4.4L6.2 5Q8.6 6 11.8 6Z',
    ) +
    a(R(14, 17, 2.2, 1.2), R(14.1, 19.2, 2.2, 1.2)),
  unit_mace:
    m(R(11, 11, 2, 11.4)) +
    k(E(12, 6.8, 4.6), E(12, 6.8, 1.6)) +
    m(
      P(12, 0.4, 13.6, 3, 10.4, 3),
      P(18.6, 6.8, 16, 8.4, 16, 5.2),
      P(5.4, 6.8, 8, 5.2, 8, 8.4),
      P(16.8, 2, 16.4, 4.8, 14.2, 3.4),
      P(7.2, 2, 9.8, 3.4, 7.6, 4.8),
    ) +
    a(R(10.4, 17.4, 3.2, 1.1), R(10.4, 19.6, 3.2, 1.1)),
  unit_archer:
    s(
      'M7.6 2.2C5.6 2.2 6 3 8 4C13.2 6.6 15.6 9.2 15.6 12C15.6 14.8 13.2 17.4 8 20C6 21 5.6 21.8 7.6 21.8',
      2,
    ) +
    s('M7.8 3.6V20.4', 0.8) +
    sa('M3 12H19.4', 1.3) +
    m(P(22, 12, 18.8, 10.2, 18.8, 13.8)) +
    a(
      P(2, 10, 4.4, 12, 2, 12),
      P(2, 14, 4.4, 12, 2, 12),
      P(3.6, 10, 6, 12, 3.6, 12),
      P(3.6, 14, 6, 12, 3.6, 12),
    ),
  unit_crossbow:
    s('M2.6 9.4Q12 3 21.4 9.4', 2.2) +
    sa('M3 9.6L12 13.4L21 9.6', 0.8) +
    k(R(11, 5.4, 2, 16), R(11.6, 12.4, 0.8, 1.6)) +
    k(E(12, 3.2, 2), E(12, 3.2, 1)) +
    a(P(12.6, 16.6, 13.6, 20.2, 12.6, 20.4)),
  unit_sling:
    s('M7.6 21.4C4.2 14.6 8 8.8 14.6 6.4', 1.2) +
    s('M9 21.4C7.4 15.4 10.4 9.8 15.6 7.8', 1.2) +
    a(L(14.4, 6.2, 16.6, 8.6, 1.4)) +
    m(E(18.2, 4.4, 1.8)) +
    sa('M17.6 1.2Q21.6 1.2 22.4 5.2M21.4 9.8Q20.2 11.6 18 12', 0.9) +
    m(E(8.4, 21.6, 1.2)),
  unit_javelin:
    s('M4.6 21.4L14.6 4.2', 1.3) +
    s('M9.2 21.8L17.8 5.4', 1.3) +
    s('M13.8 22L21 7', 1.3) +
    a(
      P(15.6, 1.6, 15.6, 5.6, 13.6, 4.4),
      P(18.6, 2.6, 18.6, 6.6, 16.8, 5.2),
      P(21.6, 4.2, 21.8, 8.2, 20, 6.8),
    ) +
    m(R(3, 15.6, 13.4, 1.6)),
  unit_light_cav: horseHead(),
  unit_lancer: s('M2 22.4L20.6 3.4', 1.7) + a(P(22.6, 1.4, 21.8, 4.8, 19.4, 2.4)) + horseHead(),
  unit_heavy_cav:
    s('M2 22.4L20.6 3.4', 1.7) +
    a(P(22.6, 1.4, 21.8, 4.8, 19.4, 2.4), P(19.6, 5.6, 23.2, 7.4, 21.4, 8, 22.4, 9.8, 18.2, 7.2)) +
    horseHead() +
    a(
      'M9.6 8.4C8.4 10 7.6 11.4 6.4 12.6L8 13.6C9.4 12.6 10.6 11.2 11.6 9.6Z',
      R(13.6, 10.6, 3.2, 0.9),
      R(14.4, 13.2, 3, 0.9),
    ),
  unit_horse_archer:
    s('M8.6 1.6C3 3.6 1.4 8 2.4 13.6', 1.6) + s('M8.6 1.6L2.4 13.6', 0.7) + horseHead(),
  unit_camel: camel(),
  unit_elephant: elephant() + a(R(7.6, 3.2, 6.4, 2.2)) + m(R(7.2, 2.2, 7.2, 0.7)),
  unit_siege:
    m(R(2, 18.6, 20, 2.6)) +
    a(R(4, 19.4, 3, 1), R(10.5, 19.4, 3, 1), R(17, 19.4, 3, 1)) +
    s('M5 16.6L17.4 3.4', 1.7) +
    g('rotate(-47 17.4 3.4)', m(R(14.6, 1.2, 5.6, 4.4))) +
    s('M19 16.6L6.6 3.4', 1.7) +
    m('M2.6 6.4Q5.4 1.6 10.6 2.2Q6.6 3.4 5 7.6Z'),
  unit_ram:
    m(P(2.4, 11, 7.6, 5, 15.2, 5, 18, 11)) +
    k(R(3.2, 11.6, 14, 4.8), R(5, 12.4, 0.6, 3.4), R(9, 12.4, 0.6, 3.4), R(13, 12.4, 0.6, 3.4)) +
    a(R(15.6, 12.6, 5, 1.8), P(20.4, 11.6, 22.6, 13.5, 20.4, 15.4)) +
    k(E(6.6, 18.6, 2.2), E(6.6, 18.6, 0.7)) +
    k(E(13.8, 18.6, 2.2), E(13.8, 18.6, 0.7)),
  unit_gun:
    g(
      'rotate(-24 12 12)',
      m(R(1.6, 11.6, 9, 1.6)),
      k(R(9.6, 10.2, 10, 4.4), R(9.6, 11.8, 10, 0.4)),
      m(R(19.2, 9.6, 1.8, 5.6)),
      a(E(10.6, 9.6, 0.7)),
    ) + a(E(20.8, 4.4, 1.6), E(22, 2.2, 1), E(18.8, 2.6, 0.9)),
  unit_fire:
    k(
      'M12 22.4C7.6 22.4 5 19.6 5 16.2C5 13 7.2 11 9.6 10.4V8.2H14.4V10.4C16.8 11 19 13 19 16.2C19 19.6 16.4 22.4 12 22.4Z',
      E(8.8, 16.6, 0.8),
      E(12, 18.4, 0.8),
      E(15.2, 16.6, 0.8),
      E(12, 14.6, 0.8),
    ) +
    m(R(8.8, 6.8, 6.4, 1)) +
    flame(12, 6, 5.2, 5.6),
  unit_wagon:
    k(
      R(2.6, 7.4, 18.8, 8),
      R(5, 9.4, 1.6, 1.2),
      R(9.4, 9.4, 1.6, 1.2),
      R(13.8, 9.4, 1.6, 1.2),
      R(18.2, 9.4, 1.6, 1.2),
      R(2.6, 12.4, 18.8, 0.5),
    ) +
    a(P(2.6, 6.8, 21.4, 6.8, 20.2, 4.4, 3.8, 4.4)) +
    k(E(6.6, 18.4, 2.8), E(6.6, 18.4, 0.8)) +
    k(E(17.4, 18.4, 2.8), E(17.4, 18.4, 0.8)),
  // Phase 17b (N12): a villager with a pitchfork.
  unit_peasant:
    m(PERSON(8.6, 6.4, 0.95)) +
    s('M17.4 22.4V7.6', 1.4) +
    sa('M14.8 7.2Q17.4 8.8 20 7.2M14.8 7.2V2.2M17.4 7.6V1.6M20 7.2V2.2', 1.1),
  unit_levy: m(PERSON(9.4, 6.4, 0.95)) + s('M17 22V5.6', 1.5) + a(P(17, 1.4, 18.6, 5.2, 15.4, 5.2)),
  unit_guard_foot:
    k(
      'M12 7L19.6 9.6V14C19.6 18.2 16.4 21 12 22.6C7.6 21 4.4 18.2 4.4 14V9.6Z',
      'M12 9.2L6.6 11V14C6.6 17 8.8 19.2 12 20.4C15.2 19.2 17.4 17 17.4 14V11Z',
    ) +
    m('M12 10.4V19.4L11.4 19.1V10.6Z', R(8, 13.6, 8, 1.2)) +
    a(P(6.2, 5.6, 6.6, 1.8, 9.2, 3.6, 12, 0.8, 14.8, 3.6, 17.4, 1.8, 17.8, 5.6)),
  unit_guard_horse:
    horseHead() + a(P(1.6, 7.6, 1.9, 3.4, 4.2, 5, 6.4, 2.4, 8.6, 5, 10.9, 3.4, 11.2, 7.6)),
  unit_galley:
    m(HULL_LONG) +
    m(P(22, 13.6, 23.4, 12.8, 22.6, 14.6)) +
    s('M5 17.6L3.6 21M8.4 17.6L7.4 21M11.8 17.6L11.2 21M15.2 17.6L15 21M18.6 17.6L18.8 21', 1) +
    s('M12 13.6V3', 1.2) +
    s('M4.4 6.4L19.4 1.6', 1) +
    a('M5 7.2L18.8 2.6Q18.6 8.6 13 12.8H6.4Q8 10 5 7.2Z'),
  unit_longship:
    m('M2.8 13.4Q4 17.6 8 17.6H16Q20 17.6 21.2 13.4Z') +
    s('M2.8 13.6Q1.2 10 2.4 7.4Q3.6 6 4.6 7.4', 1.5) +
    s('M21.2 13.6Q22.8 10 21.6 7.4Q20.4 6 19.4 7.4', 1.5) +
    a(...[6, 9, 12, 15, 18].map((x) => E(x, 14.6, 1.25))) +
    s('M12 12.6V2.6', 1.2) +
    k(R(6.4, 3.2, 11.2, 7.6), R(8.8, 3.2, 1.4, 7.6), R(13.8, 3.2, 1.4, 7.6)),
  unit_cog:
    k('M2.4 11.4H21.6L19.8 17.2Q19.2 18.4 17.6 18.4H6.4Q4.8 18.4 4.2 17.2Z', R(3, 13.8, 18, 0.5)) +
    m(R(2.4, 9.4, 4.4, 2), R(17.6, 9, 4.6, 2.4)) +
    s('M12 11.4V1.8', 1.2) +
    a('M6.6 3H17.4Q18 6.4 17.4 9.6H6.6Q6 6.4 6.6 3Z') +
    sa(waves(2, 21, 4, 5, 0.8), 1),
  unit_junk:
    k('M2 12.6H22L20.4 17.2Q19.6 18.2 18 18.2H7Q4.4 18.2 3.2 16Z', R(2.6, 14.6, 18.6, 0.5)) +
    m(R(18.4, 10.2, 3.6, 2.4)) +
    ak(
      'M8.6 2Q14.6 1.8 17.8 3.8L17.2 11.2H8.6Z',
      R(8.6, 4, 9.4, 0.5),
      R(8.6, 6.4, 9.2, 0.5),
      R(8.6, 8.8, 9, 0.5),
    ) +
    ak('M3.6 5.2Q6 4.8 7.4 5.8L7.2 11.2H3.6Z', R(3.6, 7.2, 3.8, 0.5), R(3.6, 9.2, 3.8, 0.5)),
  unit_dhow:
    m('M2 12.4Q6 13 22 11.6L19.4 16.4Q18.6 17.4 17 17.4H6.8Q4.2 17 2 12.4Z') +
    s('M11 11.6L11.6 2.6', 1.1) +
    a('M3.4 9.4L20.6 1.2Q18.4 7.4 12 10.6Z') +
    sa(waves(2, 20.6, 4, 5, 0.8), 1),
  unit_canoe:
    m('M1.6 13.4Q5 14.8 12 14.8Q19 14.8 22.4 13.4Q21 17.8 16 18Q12 18.2 8 18Q3 17.8 1.6 13.4Z') +
    s('M7 5L9.6 16.4M12.6 4.4L15 16.4M18 4.8L20 13.8', 1.1) +
    a(L(9.2, 14.6, 10.2, 18.8, 0.55), L(14.6, 14.6, 15.4, 18.8, 0.55)) +
    sa(waves(1.4, 21.2, 4, 5.3, 0.8), 1),
};

// ---------------------------------------------------------------------------------------------
// Resources
// ---------------------------------------------------------------------------------------------

const RESOURCES: Record<string, string> = {
  res_sugar:
    m(R(5.4, 3, 2.2, 19), R(10.8, 1.6, 2.2, 20.4), R(16.2, 4, 2.2, 18)) +
    a(
      R(5, 8, 3, 0.8),
      R(5, 14, 3, 0.8),
      R(10.4, 6.6, 3, 0.8),
      R(10.4, 12.8, 3, 0.8),
      R(10.4, 18, 3, 0.8),
      R(15.8, 9.6, 3, 0.8),
      R(15.8, 15.6, 3, 0.8),
    ) +
    m(L(7.6, 8.4, 3, 3.4, 0.9), L(13, 6.6, 18, 2, 0.9), L(18.4, 10, 22, 6.6, 0.8)),
  res_grain:
    g('rotate(-20 12 21)', ear(12, 2.4, 21, 0.95)) +
    g('rotate(20 12 21)', ear(12, 2.4, 21, 0.95)) +
    ear(12, 1.4, 21, 1) +
    a(R(9, 15.2, 6, 1.6)),
  res_timber:
    k(E(5.6, 16.6, 3.2), E(5.6, 16.6, 1.8), E(5.6, 16.6, 0.6)) +
    k(E(12, 16.6, 3.2), E(12, 16.6, 1.8), E(12, 16.6, 0.6)) +
    k(E(18.4, 16.6, 3.2), E(18.4, 16.6, 1.8), E(18.4, 16.6, 0.6)) +
    k(E(8.8, 11, 3.2), E(8.8, 11, 1.8), E(8.8, 11, 0.6)) +
    k(E(15.2, 11, 3.2), E(15.2, 11, 1.8), E(15.2, 11, 0.6)) +
    ak(E(12, 5.4, 3.2), E(12, 5.4, 1.8), E(12, 5.4, 0.6)),
  res_iron:
    m(
      P(1.8, 20.6, 3.2, 15.6, 10.6, 15.6, 12, 20.6),
      P(12.6, 20.6, 14, 15.6, 21.4, 15.6, 22.8, 20.6),
    ) +
    a(P(7.2, 14.4, 8.6, 9.4, 16, 9.4, 17.4, 14.4)) +
    m(P(4.6, 8.2, 6, 3.2, 13.4, 3.2, 14.8, 8.2)) +
    k(P(15.4, 8.2, 16.8, 3.2, 20.4, 3.2, 21.8, 8.2)),
  res_silver:
    k(
      'M3 16.6C3 13.4 5.6 11.6 8 11.6H16C18.4 11.6 21 13.4 21 16.6C21 18.6 19.6 19.6 17.6 19.6H6.4C4.4 19.6 3 18.6 3 16.6Z',
      E(12, 15.6, 2.2),
      E(12, 15.6, 1.2),
    ) +
    a(L(6, 14, 8.8, 12.8, 0.3)) +
    a(
      P(8.2, 3.6, 9, 6.4, 11.8, 7.2, 9, 8, 8.2, 10.8, 7.4, 8, 4.6, 7.2, 7.4, 6.4),
      P(16, 4.6, 16.5, 6.2, 18.1, 6.7, 16.5, 7.2, 16, 8.8, 15.5, 7.2, 13.9, 6.7, 15.5, 6.2),
    ),
  res_gold:
    m('M3 19.6C2.6 17.4 4 15.4 6.4 15.4C8.6 15.4 10.6 16.8 10.4 19.6Z') +
    m('M11.4 19.6C11.2 16.6 13.4 14.6 16.4 14.6C19.6 14.6 21.4 16.8 21 19.6Z') +
    a(
      'M6.8 14.2C6.6 11 8.6 8.6 12 8.6C15.4 8.6 17.4 11 17.2 14.2C15.8 13.6 14.6 13.4 12 13.4C9.4 13.4 8.2 13.6 6.8 14.2Z',
    ) +
    a(P(12, 2, 12.8, 4.6, 15.4, 5.4, 12.8, 6.2, 12, 8.8, 11.2, 6.2, 8.6, 5.4, 11.2, 4.6)),
  res_salt:
    k(R(3, 13.6, 18, 6.4), R(3, 16.6, 18, 0.5)) +
    k(R(4.6, 7.4, 14.8, 5.6), R(4.6, 10, 14.8, 0.5)) +
    a(R(8.6, 6.8, 1.2, 13.8), R(14.2, 6.8, 1.2, 13.8)) +
    m(P(9.2, 2.4, 10.6, 4.6, 9.2, 6, 7.8, 4.6), P(14.8, 2, 16, 3.8, 14.8, 5.2, 13.6, 3.8)),
  res_silk:
    k(E(6.6, 9.2, 4.6), E(6.6, 9.2, 1.6), E(6.6, 9.2, 0.7)) +
    a('M6.6 4.6H17.6C20.2 4.6 21.4 6.6 21.4 9.2V20.4L18.6 18.6L16.2 20.6V13.8H6.6Z') +
    m('M6.6 13.8H15.4V15H6.6Z'),
  res_cotton:
    s('M12 22V15', 1.4) +
    a(L(12, 20, 6.6, 16.6, 1.3), L(12, 19, 17.4, 16, 1.3)) +
    m(E(12, 7.4, 3.6), E(7.8, 10.6, 3.4), E(16.2, 10.6, 3.4), E(12, 12.4, 3)) +
    a(P(9.6, 14.6, 12, 16.2, 14.4, 14.6, 12, 15)),
  res_spices: (() => {
    const pods: string[] = [];
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * 2 * Math.PI;
      pods.push(L(8.6, 9, 8.6 + 5.4 * Math.cos(t), 9 + 5.4 * Math.sin(t), 1.1));
    }
    return k(...pods, E(8.6, 9, 0.9)) + a(R(11.6, 17, 10.6, 1.8), R(13, 19.4, 9, 1.8));
  })(),
  res_horses: horseHead(),
  res_ivory:
    k(
      'M3 20C4 13 9 6.4 18.8 2.2C20.6 1.6 21.8 2.6 21.2 4C14.6 7 9.8 12.6 8 20Z',
      R(4.6, 16.6, 4, 0.5),
      R(6, 13.4, 4.2, 0.5),
    ) + a(R(2.4, 20.2, 6.2, 1.6)),
  res_furs:
    k(
      'M8 2.6Q12 4.4 16 2.6L16.8 6.4Q19.8 6.2 20.6 8.4L18.4 10Q18.8 14 18 17Q20.4 18.4 19.6 20.6L16 19.4Q14 22 12 22Q10 22 8 19.4L4.4 20.6Q3.6 18.4 6 17Q5.2 14 5.6 10L3.4 8.4Q4.2 6.2 7.2 6.4Z',
    ) + a(L(12, 7, 12, 19, 1.6)),
  res_amber:
    k(
      'M12 2.4C14.6 6.4 18.6 10.4 18.6 14.6C18.6 18.4 15.6 21.4 12 21.4C8.4 21.4 5.4 18.4 5.4 14.6C5.4 10.4 9.4 6.4 12 2.4Z',
      'M12 6C13.8 9 16.4 11.6 16.4 14.6C16.4 17.2 14.4 19.2 12 19.2C9.6 19.2 7.6 17.2 7.6 14.6C7.6 11.6 10.2 9 12 6Z',
    ) +
    a(
      'M12 7C13.6 9.8 15.6 12 15.6 14.6C15.6 16.8 14 18.4 12 18.4C10 18.4 8.4 16.8 8.4 14.6C8.4 12 10.4 9.8 12 7Z',
    ) +
    m(L(10.4, 15.6, 12.8, 13.2, 0.55), L(11.4, 14.6, 10.8, 12.6, 0.35)),
  res_wine:
    m(
      E(8.8, 9.2, 1.75),
      E(12.4, 9.2, 1.75),
      E(16, 9.2, 1.75),
      E(10.6, 12.2, 1.75),
      E(14.2, 12.2, 1.75),
      E(12.4, 15.2, 1.75),
      E(12.4, 18.2, 1.6),
    ) +
    a(L(12, 7.4, 18.4, 3, 1.5)) +
    s('M12 7.6Q11.4 4.4 9.4 3', 1.1),
  res_olive_oil:
    k(
      'M9 4.4H15V6Q19 8.4 19 13.4Q19 18 15.4 20.6L12 22L8.6 20.6Q5 18 5 13.4Q5 8.4 9 6Z',
      R(5, 11, 14, 0.6),
      R(5.2, 15.4, 13.6, 0.6),
    ) +
    s('M9 6.2Q5.4 5.6 5.2 9.4M15 6.2Q18.6 5.6 18.8 9.4', 1.1) +
    a(R(8.4, 2.4, 7.2, 1.4)),
  res_incense:
    k(
      'M4 11.6H20Q19.6 16.4 14.4 17.4V19H17.2V20.6H6.8V19H9.6V17.4Q4.4 16.4 4 11.6Z',
      R(4.2, 13, 15.6, 0.5),
    ) +
    s('M5 11.6Q12 5.4 19 11.6', 0.9) +
    sa('M10 9.4Q8.6 7 10.4 5.2Q12 3.6 10.6 1.6M13.6 9.4Q12.6 7.4 14.2 5.6Q15.4 4.2 14.6 2.6', 1.1),
  res_tea:
    s('M12 22V8', 1.2) +
    m(L(12, 16, 4.4, 12.4, 2.4)) +
    a(L(12, 12.4, 19.6, 9.4, 2.4)) +
    m(L(12, 8.6, 12, 1.6, 1.4)) +
    s('M11.2 14.6L7 13M12.8 11L17 9.6', 0.5),
  res_porcelain_clay:
    k(
      'M9.4 2.6H14.6V4.4C18.4 6 19.4 9 18.2 12.8C17.2 16 15.4 18.4 15.4 20.6H8.6C8.6 18.4 6.8 16 5.8 12.8C4.6 9 5.6 6 9.4 4.4Z',
      R(5.6, 8, 12.8, 0.5),
    ) +
    a(L(8.2, 13.6, 12, 10.4, 1), L(12, 10.4, 15.8, 13.6, 1), E(12, 15.6, 1.2)) +
    m(R(8, 20.8, 8, 1.2)),
  res_pearls:
    k(
      'M2.2 13.4C4 8.4 8 6.6 12 6.6C16 6.6 20 8.4 21.8 13.4Z',
      'M4.4 12.4L6.4 9.4L6.9 9.8L5 12.6Z',
      'M8.2 12.4L9.4 8.4L10 8.6L8.8 12.6Z',
      'M15.8 12.4L14.6 8.4L14 8.6L15.2 12.6Z',
      'M19.6 12.4L17.6 9.4L17.1 9.8L19 12.6Z',
    ) +
    m('M2.2 14.6H21.8C20.8 18.4 17 20.6 12 20.6C7 20.6 3.2 18.4 2.2 14.6Z') +
    a(E(12, 13.4, 2.4)),
  res_cacao:
    k(
      'M12 2.2C16.6 3.8 18.6 8.6 18.4 13C18.2 17.6 15.6 21.2 12 21.8C8.4 21.2 5.8 17.6 5.6 13C5.4 8.6 7.4 3.8 12 2.2Z',
      'M9.4 6Q8.4 12 9.4 18.4L10 18.4Q9 12 10 6Z',
      'M11.7 4.4V19.6H12.3V4.4Z',
      'M14.6 6Q15.6 12 14.6 18.4L14 18.4Q15 12 14 6Z',
    ) + a(R(11.2, 0.6, 1.6, 1.8)),
  res_obsidian:
    k(
      P(9.6, 2, 15.4, 5.4, 18.4, 13.4, 13, 22, 6.6, 15.8, 5.6, 8.4),
      P(9.8, 3.6, 10.4, 3.6, 11.6, 13, 11, 13.2),
      P(11.6, 13, 14.6, 6.2, 15.2, 6.6, 12, 13.6),
    ) + a(P(11.6, 13.6, 17.6, 13.4, 13.2, 20.4)),
  res_jade:
    k(E(12, 12, 9), E(12, 12, 3.4), E(12, 12, 7.6), E(12, 12, 7)) +
    a(
      ...[0, 1, 2, 3, 4, 5].map((i) => {
        const t = (i / 6) * 2 * Math.PI;
        return E(12 + 5.2 * Math.cos(t), 12 + 5.2 * Math.sin(t), 0.8);
      }),
    ),
  res_copper:
    k(
      'M3.4 9.4H20.6V10.6H19.4C19.4 16.4 16.4 20.4 12 20.4C7.6 20.4 4.6 16.4 4.6 10.6H3.4Z',
      R(4.6, 13.2, 14.8, 0.5),
    ) +
    s('M5 9.4Q12 1.2 19 9.4', 1.2) +
    a(P(8.6, 21, 15.4, 21, 14.6, 22.4, 9.4, 22.4)),
  res_tin:
    k(
      'M3 7Q7 9 12 9Q17 9 21 7V12Q19.4 12 19.4 13.4Q19.4 15 21 15V20Q17 18 12 18Q7 18 3 20V15Q4.6 15 4.6 13.4Q4.6 12 3 12Z',
    ) + a(E(12, 13.5, 2.2, 1.3)),
  res_dyes:
    m('M12 2C14.2 5.4 16 7.6 16 10C16 12.2 14.2 14 12 14C9.8 14 8 12.2 8 10C8 7.6 9.8 5.4 12 2Z') +
    a(
      'M6.4 10.6C8 13 9.4 14.8 9.4 16.6C9.4 18.4 8 19.8 6.4 19.8C4.8 19.8 3.4 18.4 3.4 16.6C3.4 14.8 4.8 13 6.4 10.6Z',
    ) +
    m(
      'M17.6 10.6C19.2 13 20.6 14.8 20.6 16.6C20.6 18.4 19.2 19.8 17.6 19.8C16 19.8 14.6 18.4 14.6 16.6C14.6 14.8 16 13 17.6 10.6Z',
    ) +
    s('M3 22H21', 1),
  res_fish:
    k(
      'M2 12C5 7.4 10 6.2 14.4 7.6C16.6 8.4 18 9.8 19 11L22.2 8V16L19 13C18 14.2 16.6 15.6 14.4 16.4C10 17.8 5 16.6 2 12Z',
      E(6, 11, 0.8),
      'M9.6 8.6Q11 12 9.6 15.4L10.2 15.6Q11.6 12 10.2 8.4Z',
    ) + a(P(11, 7.2, 13.6, 4.2, 15.4, 7.8), P(12, 16.8, 13.8, 19.4, 15, 16.2)),
  res_wool:
    m(
      E(8.4, 10, 3),
      E(12.4, 8.8, 3.2),
      E(16.4, 10, 3),
      E(10, 13.4, 3.2),
      E(15, 13.4, 3.2),
      E(18.4, 12.6, 2.4),
    ) +
    a('M5.8 9.2C4.4 8.2 2.4 8.8 2.2 10.6C2 12.4 3.6 13.4 5 13Z') +
    m(R(8, 15.6, 1.4, 5), R(10.6, 15.6, 1.4, 5), R(15, 15.6, 1.4, 5), R(17.6, 15, 1.4, 5.6)),
  res_papyrus_paper:
    a(P(5.4, 4.6, 19.4, 3, 20.6, 17.4, 6.6, 19)) +
    k(
      P(3.4, 6, 17.4, 6, 17.4, 17, 14.4, 21, 3.4, 21),
      R(5.6, 9, 9.6, 0.6),
      R(5.6, 11.4, 9.6, 0.6),
      R(5.6, 13.8, 9.6, 0.6),
      R(5.6, 16.2, 6.4, 0.6),
    ) +
    m(P(17.4, 17, 14.4, 21, 14.4, 17)),
  res_glass:
    k(
      'M10 2.4H14V7.6C17.8 9 19.6 12 19.6 15C19.6 19 16.4 21.6 12 21.6C7.6 21.6 4.4 19 4.4 15C4.4 12 6.2 9 10 7.6Z',
      'M7.2 13.6Q7.6 11.4 9.4 10.4L9.6 10.8Q8 11.8 7.8 13.6Z',
    ) +
    a('M5.6 15.8H18.4C18 18.8 15.4 20.4 12 20.4C8.6 20.4 6 18.8 5.6 15.8Z') +
    m(R(9.4, 1.6, 5.2, 1.2)),
};

// ---------------------------------------------------------------------------------------------
// Technologies
// ---------------------------------------------------------------------------------------------

const TECHS: Record<string, string> = {
  tech_paper:
    k(R(3, 5, 18, 14), R(4.6, 6.6, 14.8, 10.8)) +
    a(R(5.6, 7.6, 12.8, 8.8)) +
    s('M7.8 7.6V16.4M11 7.6V16.4M14.2 7.6V16.4', 0.5) +
    m(R(1.6, 19.6, 20.8, 1.4)),
  tech_woodblock_printing:
    k(R(3.4, 9.6, 17.2, 10.4), R(3.4, 12.4, 17.2, 0.5)) +
    a(
      R(5, 6.4, 2.2, 2.8),
      R(8.4, 6.4, 3.6, 1.2),
      R(8.4, 8, 3.6, 1.2),
      R(13.2, 6.4, 1.4, 2.8),
      R(15.6, 6.4, 3.4, 1.2),
      R(16.6, 7.6, 1.4, 1.6),
    ) +
    m(R(1.6, 20.4, 20.8, 1.4)),
  tech_movable_type: (() => {
    const out: string[] = [];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++) out.push(R(3.6 + c * 5.8, 3.6 + r * 5.8, 4.8, 4.8));
    return (
      k(R(2, 2, 20, 20), R(3, 3, 18, 18)) +
      m(...out.filter((_, i) => i % 2 === 0)) +
      a(...out.filter((_, i) => i % 2 === 1))
    );
  })(),
  tech_magnetic_compass:
    k(E(12, 12, 9.6), E(12, 12, 8.4), E(12, 12, 7.6)) +
    a(P(12, 4.6, 13.6, 12, 12, 13.4, 10.4, 12)) +
    m(P(12, 19.4, 10.4, 12, 12, 10.6, 13.6, 12)) +
    m(R(11.6, 2.4, 0.8, 1.6), R(11.6, 20, 0.8, 1.6), R(2.4, 11.6, 1.6, 0.8), R(20, 11.6, 1.6, 0.8)),
  tech_sternpost_rudder:
    m('M2 8.6H15.6L16.6 16.4H6.4Q3 16.4 2 8.6Z') +
    k('M16.8 4.6H18.6L21.6 12.4L20.4 21H17.4L17 4.6Z', R(17.6, 13.6, 3.4, 0.5)) +
    m(R(16.6, 6.6, 1, 1.4)) +
    s('M17.8 4.6L14.6 2.4', 1.2) +
    sa(waves(1.6, 19.4, 3, 5, 0.8), 1),
  tech_ocean_navigation:
    m('M2.6 13.6H21.4L19.6 17.2Q19 18.2 17.6 18.2H6.4Q5 18.2 4.4 17.2Z') +
    s('M8.4 13.6V3.4M15.6 13.6V5.4', 1) +
    a(
      'M8.8 3.6Q14.8 7 13.6 12.6H9.2Z',
      'M16 5.6Q21.2 8.4 20.4 12.6H16.4Z',
      'M8 5.2L3.2 12.6H7.8Z',
    ) +
    sa(waves(1.6, 21.2, 4, 5.2, 0.8), 1) +
    m(P(20, 0.8, 20.5, 2.3, 22, 2.8, 20.5, 3.3, 20, 4.8, 19.5, 3.3, 18, 2.8, 19.5, 2.3)),
  tech_astrolabe:
    k(E(12, 13, 8.4), E(12, 13, 7.2), E(12, 13, 6.4), E(12, 13, 1)) +
    k(E(12, 3.4, 1.8), E(12, 3.4, 0.9)) +
    m(R(11.2, 4.6, 1.6, 0.8)) +
    a(
      'M12 6.6L13.6 9.6Q16.8 11 17.4 13.4L12.6 13.6Z',
      'M11.2 13.6L6.6 12.4Q8.4 10 10.8 9.6Z',
      E(9, 16.4, 1.3),
    ) +
    s('M5.2 16.4L18.8 9.6', 0.9),
  tech_gunpowder_bombs:
    k(E(10.6, 14, 7.4), 'M5.6 12Q6.4 9 9.4 8L9.6 8.6Q7 9.6 6.2 12.2Z') +
    m(R(9.2, 5.2, 2.8, 2.2)) +
    sa('M10.6 5.2Q11 2.4 14.6 3.2', 1) +
    a(P(16.4, 0.8, 17, 2.8, 19, 3.4, 17, 4, 16.4, 6, 15.8, 4, 13.8, 3.4, 15.8, 2.8)),
  tech_fire_lance:
    s('M2.4 21.6L12.6 11.4', 1.5) +
    g('rotate(-45 13.6 10.4)', k(R(11.2, 8.8, 6, 3.2), R(13.8, 8.8, 0.5, 3.2))) +
    m(P(16.6, 7.4, 19.6, 4.4, 18.4, 8.4)) +
    flame(20.4, 7, 5, 5.4),
  tech_cannon:
    g(
      'rotate(-14 12 12)',
      k(
        'M3.4 8.6H18.6L20 8V15.4L18.6 14.8H3.4Q1.6 14.8 1.6 11.7Q1.6 8.6 3.4 8.6Z',
        R(7, 8.6, 0.6, 6.2),
        R(14, 8.6, 0.6, 6.2),
        E(3.2, 11.7, 0.7),
      ),
    ) +
    a('M4.4 13.4H15.6L17.6 17.2H6.4Z') +
    k(E(8.4, 18.4, 3), E(8.4, 18.4, 1)) +
    a(E(22, 6.6, 1.3), E(21, 3.8, 0.9)),
  tech_hand_cannon:
    g(
      'rotate(-30 12 12)',
      k(R(8.4, 9, 13, 5.6), R(8.4, 11.6, 13, 0.6)),
      m(R(0, 10.9, 9, 2.2)),
      m(R(20.6, 8.2, 2.2, 7.2)),
    ) + a(E(8.4, 7.4, 1.1), E(21.6, 1.8, 1.4), E(19.8, 0.8, 0.8)),
  tech_counterweight_trebuchet:
    m(R(2.4, 19.6, 16, 1.6)) +
    s('M5 19.6L10.4 8.6L15.8 19.6', 1.8) +
    s('M5.2 12L21.4 5', 1.6) +
    a(R(2.6, 12.4, 4.8, 4.4)) +
    s('M21.4 5L20.2 10.2', 0.8) +
    m(E(20, 11, 1.1)) +
    a(E(10.4, 8.6, 1)),
  tech_plate_armour:
    k(
      'M5.4 3.4L9 2.6Q12 4.6 15 2.6L18.6 3.4L20.6 7.6L18 9Q18.8 13 17.6 17.4L18.6 20.6Q15 21.8 12 21.8Q9 21.8 5.4 20.6L6.4 17.4Q5.2 13 6 9L3.4 7.6Z',
      R(11.7, 6, 0.6, 11),
      'M6.6 16.6Q12 18.4 17.4 16.6V17.2Q12 19 6.6 17.2Z',
    ) + a(E(9, 9.8, 0.6), E(15, 9.8, 0.6)),
  tech_crossbow_improvements:
    s('M2.6 9.4Q12 3 21.4 9.4', 2.2) +
    sa('M3 9.6L12 13.4L21 9.6', 0.8) +
    k(R(11, 5.4, 2, 16), R(11.6, 12.4, 0.8, 1.6)) +
    m(R(7, 18.2, 4, 1.4), R(13, 18.2, 4, 1.4)) +
    k(E(5.6, 19, 2.2), E(5.6, 19, 1)) +
    k(E(18.4, 19, 2.2), E(18.4, 19, 1)) +
    a(P(12, 1.2, 13.4, 4.4, 10.6, 4.4)),
  tech_shock_cavalry:
    s('M2 7.4L22 17.4', 2) +
    a(P(22.6, 17.8, 18.6, 17.4, 20.2, 14.8)) +
    k(
      P(4.4, 9.4, 11.6, 9.4, 11.6, 14.6, 8, 19.4, 4.4, 14.6),
      R(7.7, 9.4, 0.6, 9.4),
      R(4.4, 12.6, 7.2, 0.6),
    ) +
    a(P(2.6, 6.4, 8, 3.4, 7, 7.6)),
  tech_horse_collar:
    k(
      'M12 2.6C17.4 2.6 20.4 7.6 20.2 13.4C20 18.4 17.6 21.4 15.6 21.4L14.6 19.2C16.6 18 17.4 15.4 17.4 12.6C17.4 8.6 15.4 5.6 12 5.6C8.6 5.6 6.6 8.6 6.6 12.6C6.6 15.4 7.4 18 9.4 19.2L8.4 21.4C6.4 21.4 4 18.4 3.8 13.4C3.6 7.6 6.6 2.6 12 2.6Z',
    ) +
    a('M5.2 9.6L3 6.6L4 6L6 8.8Z', 'M18.8 9.6L21 6.6L20 6L18 8.8Z') +
    m(E(12, 2.4, 1.2)),
  tech_windmill:
    k(P(8.8, 20, 9.8, 10.6, 14.2, 10.6, 15.2, 20), ARCH(11, 15.6, 2, 4.4)) +
    m(P(8.8, 10.6, 12, 7, 15.2, 10.6)) +
    [45, 135, 225, 315]
      .map((deg) =>
        g(
          `rotate(${deg} 12 8.8)`,
          ak(
            R(10.4, -0.2, 3.2, 7.4),
            R(10.4, 1.8, 3.2, 0.4),
            R(10.4, 3.8, 3.2, 0.4),
            R(11.8, -0.2, 0.4, 7.4),
          ),
          m(R(11.5, 1, 1, 7.8)),
        ),
      )
      .join('') +
    m(E(12, 8.8, 1.3)) +
    GROUND,
  tech_water_mill: (() => {
    const paddles: string[] = [];
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * 2 * Math.PI;
      paddles.push(g(`rotate(${(t * 180) / Math.PI} 8 12.6)`, m(R(14, 11.6, 2.2, 2))));
    }
    return (
      k(E(8, 12.6, 6.2), E(8, 12.6, 5), E(8, 12.6, 1.4)) +
      s('M8 8V17.2M3.4 12.6H12.6', 0.9) +
      paddles.join('') +
      k(R(15.4, 8.6, 6.6, 9.4), R(17.6, 13, 2.2, 5)) +
      m(P(14.8, 8.6, 18.7, 4.6, 22.6, 8.6)) +
      sa(waves(1.2, 21.4, 4, 5.4, 0.8), 1.1)
    );
  })(),
  tech_three_field:
    m(P(2, 20, 6.4, 8, 9.4, 8, 8.4, 20)) +
    a(P(9.4, 20, 10.2, 8, 13.8, 8, 14.6, 20)) +
    k(
      P(15.6, 20, 14.6, 8, 17.6, 8, 22, 20),
      R(15.4, 11, 4, 0.4),
      R(15.4, 14, 5, 0.4),
      R(15.4, 17, 6, 0.4),
    ) +
    a(L(11.2, 7.4, 10.6, 3, 0.55), L(12, 7.4, 12, 2.4, 0.55), L(12.8, 7.4, 13.4, 3, 0.55)) +
    m(L(6, 7.4, 5.4, 4.4, 0.45), L(7.8, 7.4, 8.4, 4.4, 0.45)),
  tech_champa_rice:
    s('M8 22Q8 12 12 6Q14.8 2.4 19 2.4', 1.3) +
    m(
      ...[0, 1, 2, 3, 4].map((i) => {
        const x = 13 + i * 1.4;
        const y = 5 - i * 0.4;
        return L(x, y, x + 0.6, y + 3.6, 0.55);
      }),
    ) +
    a(L(8.4, 18, 3, 12.6, 1), L(8.2, 16, 14.4, 12.6, 1)) +
    sa(waves(1.6, 21.6, 4, 5.2, 0.7), 1),
  tech_double_entry:
    k(R(3, 3, 18, 18), R(4.4, 4.4, 15.2, 15.2)) +
    m(R(11.4, 4.4, 1.2, 15.2), R(4.4, 7, 15.2, 0.8)) +
    a(
      R(5.8, 9.6, 4.4, 0.8),
      R(5.8, 12.2, 3.4, 0.8),
      R(5.8, 14.8, 4.4, 0.8),
      R(13.8, 9.6, 4.4, 0.8),
      R(13.8, 12.2, 4.4, 0.8),
      R(14.8, 14.8, 3.4, 0.8),
    ) +
    m(R(5.8, 17.2, 4.4, 1), R(13.8, 17.2, 4.4, 1)),
  tech_universities:
    m(P(4, 21.4, 7, 13.6, 17, 13.6, 20, 21.4, 17.8, 21.4, 15.8, 15.6, 8.2, 15.6, 6.2, 21.4)) +
    k(
      'M12 6.2C9.6 4.8 6.6 4.8 3.6 5.8V12.8C6.6 11.8 9.6 11.8 12 13.2C14.4 11.8 17.4 11.8 20.4 12.8V5.8C17.4 4.8 14.4 4.8 12 6.2Z',
      'M11.7 6.2V13.2H12.3V6.2Z',
    ) +
    a(R(5.4, 7.8, 4.6, 0.6), R(5.4, 9.8, 4.6, 0.6), R(14, 7.8, 4.6, 0.6), R(14, 9.8, 4.6, 0.6)) +
    flame(20.6, 4, 1.8, 3.2),
  tech_andean_terraces:
    k(
      P(
        2,
        20,
        2,
        16.6,
        6,
        16.6,
        6,
        13.2,
        10,
        13.2,
        10,
        9.8,
        14,
        9.8,
        14,
        6.4,
        18,
        6.4,
        18,
        3,
        22,
        3,
        22,
        20,
      ),
      R(2, 17.4, 20, 0.5),
      R(6, 14, 16, 0.5),
      R(10, 10.6, 12, 0.5),
      R(14, 7.2, 8, 0.5),
    ) + sa('M2.6 12L4.4 9.4L3 7.4L6.4 4.4L5.4 2', 1.2),
  tech_chinampa:
    m(R(2, 12.4, 8.6, 2.4), R(13.4, 12.4, 8.6, 2.4), R(4.4, 16.4, 8.4, 2), R(15.4, 16.4, 6.6, 2)) +
    m(R(5.8, 6, 1, 6.4), R(17.2, 6, 1, 6.4)) +
    a(L(6.3, 7, 6.3, 1, 1.6), L(17.7, 7, 17.7, 1, 1.6)) +
    a(L(9, 12.4, 9.6, 9.4, 0.5), L(14.6, 12.4, 15, 9.4, 0.5)) +
    sa(waves(1.6, 21.4, 4, 5.2, 0.8), 1),
  tech_new_world_crops:
    k(
      'M12 2.4C14.6 2.4 15.8 6 15.6 10.4C15.4 14.4 14 17.6 12 17.6C10 17.6 8.6 14.4 8.4 10.4C8.2 6 9.4 2.4 12 2.4Z',
      R(8.2, 6, 7.6, 0.5),
      R(8.2, 9, 7.6, 0.5),
      R(8.2, 12, 7.6, 0.5),
      R(11.75, 2.4, 0.5, 15.2),
    ) +
    a(
      'M12 21.6C9 21.6 6.4 18 5.6 12.6C7.6 14.6 9.6 16.6 12 17.6Z',
      'M12 21.6C15 21.6 17.6 18 18.4 12.6C16.4 14.6 14.4 16.6 12 17.6Z',
    ),
  tech_relay_couriers:
    horseHead() + a(R(1.6, 2, 7, 5), R(2.2, 1.2, 5.8, 0.6)) + m(R(3.6, 3.8, 3, 1.4)),
  tech_chancery_registers:
    k(R(3, 15.6, 15, 4.4), R(3, 17.6, 15, 0.5)) +
    k(R(4, 10.8, 15, 4.4), R(4, 12.8, 15, 0.5)) +
    k(R(3.4, 6, 15, 4.4), R(3.4, 8, 15, 0.5)) +
    a(E(18.4, 18.6, 2.6)) +
    m(E(18.4, 18.6, 1)),
  tech_yam_relay_network:
    k(
      'M7 4.2H17Q19 4.2 19 6.2V19Q19 21 17 21H7Q5 21 5 19V6.2Q5 4.2 7 4.2Z',
      E(12, 7, 1.2),
      R(7.8, 11, 8.4, 0.8),
      R(7.8, 13.6, 8.4, 0.8),
      R(7.8, 16.2, 6, 0.8),
    ) + a(R(10.8, 1.6, 2.4, 2.4)),
  tech_merchant_couriers:
    k(R(2.4, 5.4, 19.2, 13.2), P(2.4, 5.4, 12, 12.6, 21.6, 5.4, 21.6, 6.6, 12, 13.8, 2.4, 6.6)) +
    a(E(12, 13.4, 2.6)) +
    m(E(12, 13.4, 1)) +
    a(
      P(10.6, 15.4, 9.8, 20.4, 11.4, 19.4, 12, 15.6),
      P(13.4, 15.4, 14.2, 20.4, 12.6, 19.4, 12, 15.6),
    ),
  tech_chaski_relays:
    m(R(2.4, 3, 19.2, 1.8)) +
    s('M5 4.8V19M9 4.8V21M13 4.8V17.6M17 4.8V20.4', 1) +
    a(
      E(5, 8.6, 1),
      E(5, 12.6, 1),
      E(9, 10.4, 1),
      E(9, 16.4, 1),
      E(13, 8, 1),
      E(17, 12, 1),
      E(17, 15.4, 1),
    ) +
    s('M20 4.8V14', 1),
};

// ---------------------------------------------------------------------------------------------
// Traits: one icon per theme
// ---------------------------------------------------------------------------------------------

const TRAITS: Record<string, string> = {
  trait_banner:
    s('M5 22V2', 1.6) +
    k('M5.8 2.6H19.6L16.8 6.6L19.6 10.6H5.8Z', E(11, 6.6, 1.6)) +
    a(E(11, 6.6, 1)) +
    m(E(5, 1.6, 1)),
  trait_shield:
    k(
      'M4.4 3H19.6V11C19.6 16 16.4 19.6 12 21.6C7.6 19.6 4.4 16 4.4 11Z',
      'M6.2 4.8H17.8V11C17.8 15 15.4 18 12 19.6C8.6 18 6.2 15 6.2 11Z',
    ) +
    a('M7 5.6H11.6V18.6C9 17.2 7 14.6 7 11Z') +
    m('M12.4 5.6H17V11C17 14.6 15 17.2 12.4 18.6Z'),
  trait_charge:
    s('M2.4 21.6L18.4 5.6', 1.8) +
    m(P(21.6, 2.4, 19.4, 7.6, 16.4, 4.6)) +
    a(P(15.4, 8.6, 21.4, 11, 18.4, 12.2, 19.6, 14.6, 13.4, 10.6)) +
    sa('M3.6 13.4L7.6 9.4M8.4 19.6L12.4 15.6', 0.9),
  trait_broken_sword:
    k(P(9.2, 1.4, 14.8, 1.4, 14.8, 8.6, 13, 7.2, 11.4, 9.8, 9.2, 8.4), R(11.6, 2.6, 0.8, 5.4)) +
    a(P(16.2, 5.2, 19.8, 3, 21.2, 5.4, 17.4, 8.8)) +
    k(
      P(9.2, 10.4, 11.2, 11.8, 12.8, 9.4, 14.8, 10.8, 14.8, 14.4, 9.2, 14.4),
      R(11.6, 11.8, 0.8, 2.6),
    ) +
    a('M4.8 15H19.2L18.2 17.2H5.8Z') +
    m(R(10.9, 17.6, 2.2, 3), E(12, 21.4, 1.7)),
  trait_star:
    m(
      P(
        12,
        1.4,
        14.6,
        8.6,
        22.2,
        8.8,
        16.2,
        13.4,
        18.4,
        20.8,
        12,
        16.4,
        5.6,
        20.8,
        7.8,
        13.4,
        1.8,
        8.8,
        9.4,
        8.6,
      ),
    ) +
    a(
      P(
        12,
        6.2,
        13.3,
        10,
        17.2,
        10.1,
        14.1,
        12.4,
        15.2,
        16.2,
        12,
        14,
        8.8,
        16.2,
        9.9,
        12.4,
        6.8,
        10.1,
        10.7,
        10,
      ),
    ),
  trait_crown:
    k(P(3, 18, 2.6, 7.4, 7.4, 11.6, 12, 4.6, 16.6, 11.6, 21.4, 7.4, 21, 18), E(12, 14.6, 1.3)) +
    a(E(2.6, 6.2, 1.3), E(12, 3.4, 1.4), E(21.4, 6.2, 1.3)) +
    m(R(3, 19, 18, 2.4)),
  trait_seal:
    m(E(12, 3.6, 2.2), R(10.8, 5, 2.4, 4.6)) +
    m('M6 9.6H18L19.4 13.6H4.6Z') +
    ak(
      R(4.4, 14.4, 15.2, 7.2),
      R(6.4, 16.2, 11.2, 0.8),
      R(6.4, 19, 11.2, 0.8),
      R(8.8, 16.2, 0.8, 3.6),
      R(14.4, 16.2, 0.8, 3.6),
    ),
  trait_scales:
    m(R(11.2, 3.6, 1.6, 16.4), R(7, 20, 10, 1.6), R(3.4, 5.2, 17.2, 1.4), E(12, 3, 1.4)) +
    s('M4.4 6.6L2.2 12.6M4.4 6.6L6.6 12.6M19.6 6.6L17.4 12.6M19.6 6.6L21.8 12.6', 0.8) +
    a(
      'M1.6 12.6H7.2Q6.6 15.4 4.4 15.4Q2.2 15.4 1.6 12.6Z',
      'M16.8 12.6H22.4Q21.8 15.4 19.6 15.4Q17.4 15.4 16.8 12.6Z',
    ),
  trait_speech:
    k(
      'M4.4 7Q8.4 4 12 6.6Q15.6 9.2 19.6 6.2V14.6Q15.6 17.6 12 15Q8.4 12.4 4.4 15.4Z',
      R(7, 9.6, 3, 0.7),
      R(10.8, 10.4, 3.2, 0.7),
      R(14.8, 10.4, 2.4, 0.7),
    ) +
    a('M4.4 7Q1.4 7.6 1.6 10.6Q1.8 13.6 4.4 13.4Z', 'M19.6 14.6Q22.6 14 22.4 11Q22.2 8 19.6 8.2Z') +
    m('M2.2 13.4L4.4 15.4V12Z', 'M21.8 8.2L19.6 6.2V9.6Z'),
  trait_quill:
    k(
      'M20.6 2C14.4 3.2 9.4 7.6 7 14.4L8.6 15.6C13.4 11.8 18.2 8 20.6 2Z',
      'M18.6 4.4Q13.6 8 9.2 13.6L8.8 13.2Q13 7.8 18.4 4Z',
    ) +
    s('M8 14.8L4.6 19.6', 1.3) +
    a('M5.4 21.6H15.6V20.4Q15.6 18.4 13.4 18.4H7.6Q5.4 18.4 5.4 20.4Z'),
  trait_harp:
    m(P(15.2, 4.4, 18.6, 3.4, 18.6, 20.8, 15.4, 20.8)) +
    s('M5.4 6.8C4 12 7.6 17.6 15.4 20.2', 2.1) +
    s('M5.4 6.8C9 4.8 12 8.4 15.8 4.6', 1.9) +
    sa('M7.8 6.4L15.2 16.6M10.2 7.2L15.2 13.6M12.6 7.2L15.2 10.6', 0.7),
  trait_brush:
    s('M18.6 2.4L9.6 13.2', 1.7) +
    a('M9.8 12L7 14.4C4.6 16.6 4.4 19.6 2.6 21.6C6.2 21.2 9 19.4 10.4 17.2L12.2 14.2Z') +
    m(R(17.2, 15.8, 4.4, 5.6), R(16.4, 15, 6, 1.2)),
  trait_eye:
    k(
      'M1.6 12C5 6.6 8.6 5.4 12 5.4C15.4 5.4 19 6.6 22.4 12C19 17.4 15.4 18.6 12 18.6C8.6 18.6 5 17.4 1.6 12Z',
      E(12, 12, 4.6),
    ) +
    a(E(12, 12, 3.4)) +
    m(E(12, 12, 1.4)),
  trait_hand:
    k(
      'M7 21.4L5 14.4C4.4 12.4 4.6 11.4 5.6 11.2C6.6 11 7.2 12 7.6 13.4V5.4C7.6 4.4 8.2 3.8 9 3.8C9.8 3.8 10.4 4.4 10.4 5.4V3.2C10.4 2.2 11 1.6 11.8 1.6C12.6 1.6 13.2 2.2 13.2 3.2V4.2C13.2 3.2 13.8 2.6 14.6 2.6C15.4 2.6 16 3.2 16 4.2V6.2C16 5.2 16.6 4.6 17.4 4.6C18.2 4.6 18.8 5.2 18.8 6.2V14.6C18.8 17.6 17.4 19.8 16.6 21.4Z',
      'M10.4 5.4V11.4H10.9V5.4Z',
      'M13.2 4.2V11.4H13.7V4.2Z',
      'M16 6.2V11.6H16.5V6.2Z',
    ) + a(R(6.6, 21.8, 10.6, 1)),
  trait_ladder:
    m(R(5.4, 4, 1.6, 18), R(13, 4, 1.6, 18)) +
    a(R(7, 6.4, 6, 1.2), R(7, 10.4, 6, 1.2), R(7, 14.4, 6, 1.2), R(7, 18.4, 6, 1.2)) +
    m(
      P(
        19,
        1.4,
        19.8,
        3.6,
        22.2,
        3.8,
        20.3,
        5.2,
        21,
        7.6,
        19,
        6.2,
        17,
        7.6,
        17.7,
        5.2,
        15.8,
        3.8,
        18.2,
        3.6,
      ),
    ),
  trait_gift:
    k(
      'M3 21.4V16.6Q6 14.4 9.6 15L14.6 15.6Q16.2 16 15.4 17.4L10.4 17.6L16 18L20.4 15.4Q21.8 14.8 22 16Q21 18.4 16.6 20.6Q14.6 21.6 12 21.4Z',
    ) + COIN(12, 7.6, 5).replace('<path ', `<path ${ACC} `),
  trait_chest:
    k(R(3, 11, 18, 9.6), R(3, 13.6, 18, 0.6)) +
    m('M3 10.4V8.6Q3 4.6 7 4.6H17Q21 4.6 21 8.6V10.4Z') +
    a(R(10, 9.6, 4, 5.4)) +
    m(E(12, 11.8, 0.7), R(11.65, 12, 0.7, 1.8)),
  trait_trowel:
    m(P(3, 13.6, 13.4, 3.2, 16.4, 10.6, 9.8, 17.2)) +
    s('M14.6 12.2L18.2 15.8', 1.4) +
    a(L(17.4, 15, 21.6, 19.2, 1.2)) +
    m(R(2.4, 19.8, 9.6, 2.2)) +
    a(R(2.4, 16.8, 4.4, 2.2), R(7.6, 16.8, 4.4, 2.2)),
  trait_chain:
    k(E(6.4, 12, 4.6, 3), E(6.4, 12, 2.6, 1.2)) +
    ak(E(12, 12, 3.2, 4.6), E(12, 12, 1.4, 2.6)) +
    k(E(17.6, 12, 4.6, 3), E(17.6, 12, 2.6, 1.2)),
  trait_heart:
    k(
      'M12 21C7 16.8 2.4 13.4 2.4 8.4C2.4 5.2 4.6 3 7.4 3C9.4 3 11 4.2 12 6C13 4.2 14.6 3 16.6 3C19.4 3 21.6 5.2 21.6 8.4C21.6 13.4 17 16.8 12 21Z',
      'M12 17.8C8.4 14.8 5 12.2 5 8.6C5 6.8 6.2 5.6 7.6 5.6C9.2 5.6 10.6 7 12 9.2C13.4 7 14.8 5.6 16.4 5.6C17.8 5.6 19 6.8 19 8.6C19 12.2 15.6 14.8 12 17.8Z',
    ) +
    a(
      'M12 16.4C9 13.8 6.2 11.8 6.2 8.8C6.2 7.6 7 6.8 7.8 6.8C9.2 6.8 10.4 8.2 12 10.8C13.6 8.2 14.8 6.8 16.2 6.8C17 6.8 17.8 7.6 17.8 8.8C17.8 11.8 15 13.8 12 16.4Z',
    ),
  trait_candle:
    k(R(9.4, 12.4, 5.2, 7.6), 'M9.4 14.4Q10.4 13.6 10.6 15.6L10.1 15.8Q10 14.6 9.4 15Z') +
    m(R(5.6, 20, 12.8, 1.6)) +
    s('M12 12.4V10.8', 0.8) +
    flame(12, 10.6, 3.4, 5.2) +
    s('M17 21.4Q19.8 21 19.6 18.6', 1.1),
  trait_cup:
    k(
      'M5 3H19C19 8.4 16.4 11.6 13.2 12.2V17.4H16.6V19.4H7.4V17.4H10.8V12.2C7.6 11.6 5 8.4 5 3Z',
      'M6.8 4.6H17.2Q17 6 16.6 7H7.4Q7 6 6.8 4.6Z',
    ) +
    a('M7.6 7.6H16.4Q15 10.6 12 10.6Q9 10.6 7.6 7.6Z') +
    m(R(5.8, 20.4, 12.4, 1.6)),
  trait_jug:
    k(
      'M9 3H14.6L15.4 5.2Q18.6 8.6 18 13.8Q17.4 18.6 15.4 21H8.6Q6.6 18.6 6 13.8Q5.4 8.6 8.6 5.2L8.2 4.4Z',
      R(6.2, 11, 11.6, 0.6),
    ) +
    s('M17.8 8.4Q21.2 8.6 20.6 12.2Q20 15 17.6 15.4', 1.4) +
    a(L(5.6, 4.6, 8.8, 3.6, 0.6)) +
    a('M6.6 12.6H17.4Q17.2 16.6 15.6 19.4H8.4Q6.8 16.6 6.6 12.6Z'),
  trait_feast:
    m('M2.4 15.6H21.6Q21 18.6 18 19.4H6Q3 18.6 2.4 15.6Z') +
    m(R(1.6, 14.2, 20.8, 1)) +
    a('M5.4 13.6C5.6 9.6 8.4 7 12 7C15.6 7 18.4 9.6 18.6 13.6Z') +
    m(E(12, 6, 1.2)) +
    sa('M8.4 5.2Q7.4 3.6 8.6 2.2M15.6 5.2Q14.6 3.6 15.8 2.2', 0.9) +
    m(R(5.6, 19.8, 12.8, 1.6)),
  trait_cloud:
    m(
      'M5.6 14.6C3.4 14.6 2 13.2 2 11.4C2 9.6 3.4 8.4 5.2 8.4C5.6 5.6 7.8 3.6 10.6 3.6C13 3.6 14.8 5 15.6 7C18.6 6.8 21.6 8.6 21.6 11.4C21.6 13.4 20 14.6 18 14.6Z',
    ) +
    a(
      L(6.6, 16.6, 5.6, 20.6, 0.55),
      L(11, 16.6, 10, 21.6, 0.55),
      L(15.4, 16.6, 14.4, 20.6, 0.55),
      L(19.2, 16.6, 18.4, 19.6, 0.5),
    ),
  trait_sun: (() => {
    const rays: string[] = [];
    for (let i = 0; i < 12; i++) {
      const t = (i / 12) * 2 * Math.PI;
      const c = Math.cos(t);
      const sn = Math.sin(t);
      const q = (i % 2 ? 0.7 : 1) * 4;
      rays.push(
        P(
          12 + 6.4 * c - 1.2 * sn,
          12 + 6.4 * sn + 1.2 * c,
          12 + (6.4 + q) * c,
          12 + (6.4 + q) * sn,
          12 + 6.4 * c + 1.2 * sn,
          12 + 6.4 * sn - 1.2 * c,
        ),
      );
    }
    return a(...rays) + k(E(12, 12, 5.6), E(12, 12, 4.4)) + m(E(12, 12, 3.4));
  })(),
  trait_hourglass:
    m(R(4.6, 2, 14.8, 1.8), R(4.6, 20.2, 14.8, 1.8)) +
    k(
      'M6.4 3.8H17.6Q17.6 8.6 13.2 12Q17.6 15.4 17.6 20.2H6.4Q6.4 15.4 10.8 12Q6.4 8.6 6.4 3.8Z',
      'M8 5.4H16Q15.6 8.6 12 11Q8.4 8.6 8 5.4Z',
      'M8 18.6H16Q15.6 15.4 12 13Q8.4 15.4 8 18.6Z',
    ) +
    a(
      'M9 8.4H15Q14 9.8 12 10.6Q10 9.8 9 8.4Z',
      'M8.6 18.2H15.4Q14.6 16.2 12 15.4Q9.4 16.2 8.6 18.2Z',
    ),
  trait_horn:
    k(
      'M2.6 6.4C6 13.4 11.6 16.6 18.4 14.6L21.6 11.6L21.8 19.2L18 18.4C10.2 19.6 4.4 15 2 8.4Z',
      'M16.4 15.2V18.6L17 18.6V15Z',
      'M13 15.6V18.4L13.6 18.4V15.6Z',
    ) + sa('M4.4 9.4Q9 5.4 15 6.4Q18.6 7.2 20.4 10.4', 1),
  trait_cattle:
    k(
      'M7.4 8.6C5 9.4 2.4 8.6 1.6 5.6C3.6 6.6 5.6 6.8 7.6 6.2C8.6 5.4 10.2 5 12 5C13.8 5 15.4 5.4 16.4 6.2C18.4 6.8 20.4 6.6 22.4 5.6C21.6 8.6 19 9.4 16.6 8.6L16.4 13.6C16.4 15.4 15.8 17.2 14.8 18.6C14 19.8 13 20.4 12 20.4C11 20.4 10 19.8 9.2 18.6C8.2 17.2 7.6 15.4 7.6 13.6Z',
      E(9.8, 11.2, 0.7),
      E(14.2, 11.2, 0.7),
    ) +
    a(D(12, 20, 2.8, 2.6)) +
    m(E(10.8, 18.4, 0.4), E(13.2, 18.4, 0.4)),
  trait_mountain:
    m(P(1.4, 20.4, 9.4, 5.4, 13.4, 12.6, 15.6, 9, 22.6, 20.4)) +
    a(P(7.4, 9.2, 9.4, 5.4, 11.4, 9.2, 10.2, 8.6, 9.4, 9.6, 8.6, 8.6)) +
    a(P(14.4, 11, 15.6, 9, 16.8, 11, 16, 10.6, 15.6, 11.2, 15.2, 10.6)) +
    m(R(1.4, 20.8, 21.2, 1.4)),
  trait_tower:
    k(
      BATTLE(7.4, 16.6, 3, 20, 3, 1.6),
      R(11.4, 6.6, 1.2, 2.8),
      R(11.4, 11.6, 1.2, 2.8),
      ARCH(10.6, 16.4, 2.8, 3.6),
    ) +
    a(P(2.6, 10.4, 6.6, 8.4, 6.6, 12.4), P(21.4, 10.4, 17.4, 8.4, 17.4, 12.4)) +
    GROUND,
  trait_water:
    sa(waves(2, 7.6, 4, 5, 1.4), 1.6) +
    s(waves(2, 12.6, 4, 5, 1.4), 1.6) +
    sa(waves(2, 17.6, 4, 5, 1.4), 1.6),
  trait_tree:
    m(R(11.2, 11, 1.6, 9)) +
    s('M12 15L6.4 9.6M12 13L17.6 7.6M12 11V5', 1.3) +
    a(E(6, 9, 2.6), E(18, 7, 2.6), E(12, 4.4, 2.6)) +
    m(E(4, 14.6, 1.6), E(20, 12.6, 1.6)) +
    s('M6.6 12.6L4.4 14M17.4 10.4L19.6 12.2', 1) +
    m(R(5.6, 20, 12.8, 1.8)),
  trait_pilgrim:
    s('M8 22L13.4 2.6', 1.6) +
    m(E(13.6, 2.4, 1.1)) +
    a(
      'M14.4 5.4C16.2 5 17.8 6.4 17.6 8.4C19.8 9 20.6 11.6 19.6 13.8C18.6 16 15.6 16.6 13.8 15.2C12.2 13.8 12.2 11.2 13.8 9.6C13.4 8.2 13.4 6.2 14.4 5.4Z',
    ) +
    s('M13.4 6.4Q14.4 5.6 15.4 6.4', 0.8),
  trait_flame: flame(12, 22, 17, 20.4, false),
};

// ---------------------------------------------------------------------------------------------
// Agents
// ---------------------------------------------------------------------------------------------

const AGENTS: Record<string, string> = {
  agent_diplomat:
    k(
      'M5 3H17.6Q19.6 3 19.6 5V18H6.6Q5 18 5 16.4Z',
      R(8, 6.6, 8.6, 0.7),
      R(8, 9, 8.6, 0.7),
      R(8, 11.4, 6, 0.7),
    ) +
    m('M3 18.4H19.6Q21.6 18.4 21.6 20.2Q21.6 22 19.6 22H5Q3 22 3 20.2Z') +
    a(E(15.2, 15.6, 2.6)) +
    a(P(14, 17.6, 13, 22.6, 14.8, 21.4, 15.6, 18)),
  agent_spy:
    m(
      'M12 2.4C16.4 2.4 18.8 6 18.8 10.4V13Q22 15.6 22 21.6H2Q2 15.6 5.2 13V10.4C5.2 6 7.6 2.4 12 2.4Z',
    ) +
    k(
      'M8.2 13.4C8.2 9.6 9.6 6.6 12 6.6C14.4 6.6 15.8 9.6 15.8 13.4Q14 14.4 12 14.4Q10 14.4 8.2 13.4Z',
    ) +
    a(E(10.4, 11.2, 0.75), E(13.6, 11.2, 0.75)),
  agent_assassin:
    k(P(12, 1.4, 13.6, 5, 13.6, 14, 10.4, 14, 10.4, 5), R(11.7, 4.6, 0.6, 8.6)) +
    a('M6.4 14.6H17.6V16.2H13V16.6H11V16.2H6.4Z') +
    m(R(11, 16.6, 2, 3.6), E(12, 21.2, 1.4)),
  agent_merchant:
    k(
      'M7.6 7.4C5 9.6 3.4 13 3.4 16C3.4 20 7 21.6 12 21.6C17 21.6 20.6 20 20.6 16C20.6 13 19 9.6 16.4 7.4Z',
      R(3.6, 15.6, 16.8, 0.6),
    ) +
    a(R(7.2, 5.6, 9.6, 1.6)) +
    m('M8.2 5.2L6.4 2.4Q9 3.6 10.4 2.6Q12 1.6 13.6 2.6Q15 3.6 17.6 2.4L15.8 5.2Z') +
    a(E(12, 18.6, 1.6)),
  agent_cleric: (() => {
    const beads: string[] = [];
    for (let i = 0; i < 14; i++) {
      const t = (-0.32 + (i / 13) * 1.64) * Math.PI;
      beads.push(E(12 + 7.4 * Math.cos(t), 9.6 + 6.8 * Math.sin(t), 1.15));
    }
    return (
      m(...beads) + a(E(12, 18.2, 1.5), P(10.8, 22.6, 12, 19.4, 13.2, 22.6)) + s('M12 16.4V18', 1)
    );
  })(),
};

// ---------------------------------------------------------------------------------------------
// Stats and statuses
// ---------------------------------------------------------------------------------------------

const STATS: Record<string, string> = {
  stat_coin:
    k(E(12, 12, 9.6), E(12, 12, 7.8), E(12, 12, 6.4), E(12, 12, 1.8)) +
    a(
      E(12, 12, 1),
      R(11.4, 4, 1.2, 1.2),
      R(11.4, 18.8, 1.2, 1.2),
      R(4, 11.4, 1.2, 1.2),
      R(18.8, 11.4, 1.2, 1.2),
    ),
  stat_people: a(PERSON(16.4, 4.4, 0.82)) + k(PERSON(9.2, 6.2, 1.08)) + m(R(1.6, 21, 20.8, 1.2)),
  stat_order:
    k(
      'M12 2.2L20.4 5.2V11C20.4 16.2 16.8 19.8 12 21.8C7.2 19.8 3.6 16.2 3.6 11V5.2Z',
      'M12 4.6L6 6.8V11C6 15 8.6 17.8 12 19.4C15.4 17.8 18 15 18 11V6.8Z',
    ) + a('M12 6.2L16.6 7.8V11C16.6 14.2 14.8 16.4 12 17.8C9.2 16.4 7.4 14.2 7.4 11V7.8Z'),
  stat_food: ear(12, 1.8, 22, 1.25) + a(L(12, 18.4, 6.8, 13.6, 1), L(12, 16.4, 17.2, 11.8, 1)),
  stat_faith:
    k('M3 13.6H21Q20.4 18 15.4 19H8.6Q3.6 18 3 13.6Z', R(3.4, 15, 17.2, 0.5)) +
    m(R(8.4, 19.6, 7.2, 1.2), R(6.4, 21, 11.2, 1.2)) +
    s('M19.6 13.4Q22.4 12 21.6 9.4', 1.2) +
    flame(9.4, 13, 6, 11.4),
};

const STATUSES: Record<string, string> = {
  status_unrest:
    m(P(9.2, 10.6, 14.8, 10.6, 13.2, 22, 10.8, 22)) +
    a(R(8.6, 9, 6.8, 1.4), R(9.6, 13.6, 4.8, 0.8)) +
    flame(12, 8.6, 10, 8.2) +
    sa('M4.4 6.6L2.4 5.4M19.6 6.6L21.6 5.4M5 2.6L3.8 1.2', 0.9),
  status_plague:
    m(
      'M5.6 12.6C3.4 12.6 2 11.2 2 9.4C2 7.6 3.4 6.4 5.2 6.4C5.6 3.6 7.8 1.6 10.6 1.6C13 1.6 14.8 3 15.6 5C18.6 4.8 21.6 6.6 21.6 9.4C21.6 11.4 20 12.6 18 12.6Z',
    ) +
    a(
      E(6, 15.6, 1.2),
      E(10.6, 17.4, 1.4),
      E(15.6, 15.8, 1.2),
      E(8, 20.6, 1),
      E(13.6, 21, 1.1),
      E(18.6, 19.4, 1),
    ),
  status_famine:
    k('M2.4 12.6H21.6Q21 19 14.6 20.2V21.4H9.4V20.2Q3 19 2.4 12.6Z', R(2.6, 14.2, 18.8, 0.5)) +
    a(L(8.6, 11.6, 6, 4.6, 0.5)) +
    s('M12.6 11.6V7.4L17.6 4.6', 1.2) +
    a(L(17.6, 4.6, 21, 3.2, 0.8), L(17.2, 6.2, 20.2, 6.4, 0.6)),
  status_siege:
    k(BATTLE(9, 21.4, 5.4, 20, 3, 1.8), ARCH(13.6, 13.6, 3.4, 6.4)) +
    s('M2.6 20.6L8.4 4.6M6 21L11 7.6', 1.2) +
    sa('M3.6 17.6L6.8 18.8M4.6 14.6L7.8 15.8M5.6 11.6L8.8 12.8M6.6 8.6L9.6 9.8', 1) +
    GROUND,
  status_blockade:
    sa(waves(1.6, 19.6, 4, 5.2, 1), 1.3) +
    m('M3.6 10.6H20.4L18.8 14.2Q18.2 15 17 15H7Q5.8 15 5.2 14.2Z') +
    s('M12 10.6V2.6', 1.1) +
    a('M12.6 3.4L18 9.6H12.6Z') +
    k(E(5.6, 16.6, 2.2, 1.4), E(5.6, 16.6, 1, 0.5)) +
    k(E(12, 16.6, 2.2, 1.4), E(12, 16.6, 1, 0.5)) +
    k(E(18.4, 16.6, 2.2, 1.4), E(18.4, 16.6, 1, 0.5)),
  status_war:
    g(
      'rotate(45 12 12)',
      k(P(12, 0.4, 13.8, 3, 13.8, 14.8, 10.2, 14.8, 10.2, 3), R(11.6, 3.6, 0.8, 10)),
      a(R(7.4, 15.2, 9.2, 1.8)),
      m(R(11, 17.2, 2, 3), E(12, 21.4, 1.5)),
    ) +
    g(
      'rotate(-45 12 12)',
      k(P(12, 0.4, 13.8, 3, 13.8, 14.8, 10.2, 14.8, 10.2, 3), R(11.6, 3.6, 0.8, 10)),
      a(R(7.4, 15.2, 9.2, 1.8)),
      m(R(11, 17.2, 2, 3), E(12, 21.4, 1.5)),
    ),
  status_peace:
    s('M4 21.4Q10 14 18.6 3', 1.4) +
    m(
      L(7.4, 17, 3.4, 15, 1.1),
      L(9.6, 14.4, 5.4, 11.6, 1.1),
      L(12, 11.4, 8.6, 7.8, 1.1),
      L(14.4, 8.4, 12.4, 4.2, 1.1),
    ) +
    a(
      L(8.8, 16.2, 12.4, 17.6, 1.1),
      L(11.2, 13.2, 15, 13.8, 1.1),
      L(13.6, 10.2, 17.6, 10.2, 1.1),
      L(16.2, 7, 20, 6, 1.1),
    ) +
    a(E(19.4, 2.8, 1.2)),
  status_alliance:
    k(E(8.6, 12, 6.4), E(8.6, 12, 4.6)) +
    ak(E(15.4, 12, 6.4), E(15.4, 12, 4.6)) +
    k('M13.6 7.4A6.4 6.4 0 0 1 15 7.2L14.9 9.2A4.6 4.6 0 0 0 13.2 9.4Z'),
  status_vassal:
    m(P(4.4, 10, 4, 3, 8, 5.8, 12, 1.4, 16, 5.8, 20, 3, 19.6, 10)) +
    m(R(4.4, 10.6, 15.2, 1.6)) +
    s('M12 12.2V14.6', 1.1) +
    a('M7.6 14.6H16.4V17.4C16.4 19.6 14.6 21.2 12 22.2C9.4 21.2 7.6 19.6 7.6 17.4Z'),
  status_trade:
    k('M4 6.6Q12 4.6 20 6.6V18Q12 20 4 18Z', R(4, 9.6, 16, 0.6), R(4, 14, 16, 0.6)) +
    a(R(10.8, 5, 2.4, 14.6)) +
    m('M12 5Q10 2 8.4 3.6Q9.6 5 12 5Q14.4 5 15.6 3.6Q14 2 12 5Z') +
    s('M2 21.4H8M16 21.4H22', 1.1) +
    m(P(22.6, 21.4, 20.6, 20.2, 20.6, 22.6), P(1.4, 21.4, 3.4, 20.2, 3.4, 22.6)),
  status_income:
    m(R(2.4, 18.8, 13.2, 2.6), R(3.2, 15.6, 13.2, 2.6)) +
    a(R(2, 12.4, 13.2, 2.6)) +
    m(R(3, 9.2, 13.2, 2.6)) +
    k(E(9.6, 5.4, 5.6, 2.4), E(9.6, 5.4, 3.4, 1.2)) +
    m(P(20, 2.6, 23, 7, 21, 7, 21, 13, 19, 13, 19, 7, 17, 7)),
  status_garrison:
    k('M4.4 15V11C4.4 5.6 7.6 2.4 12 2.4C16.4 2.4 19.6 5.6 19.6 11V15Z', R(4.4, 10, 15.2, 0.6)) +
    a(R(11, 10.6, 2, 9)) +
    m('M4.4 15.6H10.4V17.6Q7.2 18.4 4.4 20.4Z', 'M19.6 15.6H13.6V17.6Q16.8 18.4 19.6 20.4Z') +
    m(R(11.6, 0.8, 0.8, 1.8)),
  status_movement:
    m('M6.2 2.4H13.2V11.6L19.6 14.2Q21.4 15 21.4 17V18.4H6.2Z') +
    a(R(6.2, 19, 15.2, 2.4)) +
    k(R(6.2, 5.4, 7, 0.8), R(6.2, 8.4, 7, 0.8)) +
    sa('M1.6 8H4.4M1.2 12H4.4M1.6 16H4.4', 1),
  status_attrition:
    s('M6 22V2.4', 1.5) +
    k(
      'M6.8 3H19.4L17.4 6.4L19.6 8.6L16 10L18 12.6L12.6 13.4L14 15.2L6.8 14.6Z',
      E(11.6, 7.6, 1.2),
    ) +
    a(P(16, 15.4, 17.4, 14.4, 18, 16.8), P(19.4, 17.2, 20.6, 16.4, 21, 18.6)),
  status_winter: (() => {
    const arms: string[] = [];
    for (let i = 0; i < 6; i++) {
      const t = i * 60;
      arms.push(
        g(
          `rotate(${t} 12 12)`,
          s('M12 12V2.2M12 5.4L9.6 3.2M12 5.4L14.4 3.2M12 8.6L10 7M12 8.6L14 7', 1.4),
        ),
      );
    }
    return arms.join('') + a(E(12, 12, 2.2));
  })(),
};

/** The fallback for anything without its own icon: a lozenge. */
const GENERIC: Record<string, string> = {
  generic:
    k(P(12, 2, 22, 12, 12, 22, 2, 12), P(12, 5.4, 18.6, 12, 12, 18.6, 5.4, 12)) +
    a(P(12, 8.2, 15.8, 12, 12, 15.8, 8.2, 12)),
};

export const GENERIC_GLYPH = 'generic';

/** Every glyph by id. */
export const GLYPHS: Readonly<Record<string, string>> = {
  ...BUILDINGS,
  ...WORSHIP,
  ...UNIQUE,
  ...UNITS,
  ...RESOURCES,
  ...TECHS,
  ...TRAITS,
  ...TRAIT_GLYPHS,
  ...AGENTS,
  ...STATS,
  ...STATUSES,
  ...GENERIC,
};

/** The glyph groups, in contact-sheet order. */
export const GLYPH_GROUPS: ReadonlyArray<readonly [string, readonly string[]]> = [
  ['Buildings', Object.keys(BUILDINGS)],
  ['Places of worship', Object.keys(WORSHIP)],
  ['Cultural buildings and landmarks', Object.keys(UNIQUE)],
  ['Troops and ships', Object.keys(UNITS)],
  ['Resources', Object.keys(RESOURCES)],
  ['Technologies', Object.keys(TECHS)],
  ['Traits', Object.keys(TRAITS)],
  ['More traits', Object.keys(TRAIT_GLYPHS)],
  ['Agents', Object.keys(AGENTS)],
  ['Stats', Object.keys(STATS)],
  ['Statuses', Object.keys(STATUSES)],
  ['Fallback', Object.keys(GENERIC)],
];
