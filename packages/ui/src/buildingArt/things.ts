/**
 * Bold little objects for the building pictures: beasts, boats, goods, tools, fields, fires.
 * (x, y) is the middle of the foot and s the height or length in units. Display only.
 */
import type { ShipKind } from '../illustrations/settings.ts';
import type { K } from './kit.ts';
import {
  BLUE,
  BRICK,
  DARK,
  DARKWOOD,
  FIRE,
  GOLD,
  GREEN,
  GREY,
  INK,
  RED,
  STONE,
  THATCH,
  WATER,
  WHITE,
  WOOD,
  Y,
  darken,
  lighten,
  n,
  q,
  range,
} from './kit.ts';

// ---------------------------------------------------------------------------
// Beasts, facing right (flip through K.g)

export function horse(k: K, x: number, y: number, s: number, c = '#8a5a34', saddle?: string): void {
  s = k.z(s);
  const b = y - s * 0.5;
  k.pole(
    q`M${x - s * 0.36} ${b}L${x - s * 0.4} ${y}M${x - s * 0.24} ${b}L${x - s * 0.2} ${y}M${x + s * 0.24} ${b}L${x + s * 0.2} ${y}M${x + s * 0.36} ${b}L${x + s * 0.4} ${y}`,
    darken(c, 0.15),
    s * 0.07,
  );
  k.l(
    q`M${x - s * 0.44} ${b - s * 0.18}Q${x - s * 0.66} ${b - s * 0.05} ${x - s * 0.6} ${b + s * 0.28}`,
    darken(c, 0.55),
    s * 0.09,
  );
  k.p(
    q`M${x - s * 0.46} ${b}Q${x - s * 0.52} ${b - s * 0.3} ${x - s * 0.24} ${b - s * 0.28}Q${x} ${b - s * 0.22} ${x + s * 0.2} ${b - s * 0.3}L${x + s * 0.44} ${b - s * 0.68}L${x + s * 0.5} ${b - s * 0.78}L${x + s * 0.54} ${b - s * 0.66}L${x + s * 0.8} ${b - s * 0.42}Q${x + s * 0.78} ${b - s * 0.3} ${x + s * 0.66} ${b - s * 0.36}L${x + s * 0.54} ${b - s * 0.4}Q${x + s * 0.46} ${b - s * 0.16} ${x + s * 0.44} ${b + s * 0.02}Q${x} ${b + s * 0.18} ${x - s * 0.46} ${b}z`,
    c,
  );
  k.l(q`M${x + s * 0.16} ${b - s * 0.32}L${x + s * 0.42} ${b - s * 0.7}`, darken(c, 0.55), s * 0.1);
  if (saddle)
    k.p(
      q`M${x - s * 0.16} ${b - s * 0.3}h${s * 0.3}l${s * 0.03} ${s * 0.3}h${-s * 0.36}z`,
      saddle,
      0.7,
    );
}

export function sheep(k: K, x: number, y: number, s: number, c = '#f2ecdf'): void {
  s = k.z(s);
  k.l(q`M${x - s * 0.28} ${y - s * 0.3}V${y}M${x + s * 0.24} ${y - s * 0.3}V${y}`, INK, s * 0.11);
  k.p(
    q`M${x - s * 0.5} ${y - s * 0.4}q${-s * 0.04} ${-s * 0.36} ${s * 0.3} ${-s * 0.4}q${s * 0.2} ${-s * 0.12} ${s * 0.4} 0q${s * 0.32} ${s * 0.04} ${s * 0.26} ${s * 0.4}q${-s * 0.48} ${s * 0.26} ${-s * 0.96} 0z`,
    c,
  );
  k.e(x + s * 0.54, y - s * 0.62, s * 0.18, s * 0.14, '#4a3a30', 0.6);
}

export function ox(k: K, x: number, y: number, s: number, c = '#a5764c'): void {
  s = k.z(s);
  const b = y - s * 0.42;
  k.pole(
    q`M${x - s * 0.4} ${b}V${y}M${x - s * 0.24} ${b}V${y}M${x + s * 0.14} ${b}V${y}M${x + s * 0.3} ${b}V${y}`,
    darken(c, 0.2),
    s * 0.08,
  );
  k.l(
    q`M${x - s * 0.52} ${b - s * 0.34}q${-s * 0.1} ${s * 0.2} ${-s * 0.04} ${s * 0.44}`,
    darken(c, 0.5),
    s * 0.07,
  );
  k.p(
    q`M${x - s * 0.52} ${b + s * 0.04}V${b - s * 0.36}Q${x - s * 0.2} ${b - s * 0.42} ${x + s * 0.1} ${b - s * 0.38}Q${x + s * 0.3} ${b - s * 0.52} ${x + s * 0.44} ${b - s * 0.4}L${x + s * 0.42} ${b + s * 0.06}Q${x} ${b + s * 0.2} ${x - s * 0.52} ${b + s * 0.04}z`,
    c,
  );
  // The head, turned a little towards the viewer, with horns and a pale muzzle.
  k.pole(
    q`M${x + s * 0.42} ${b - s * 0.5}q${-s * 0.1} ${-s * 0.06} ${-s * 0.06} ${-s * 0.24}M${x + s * 0.68} ${b - s * 0.5}q${s * 0.12} ${-s * 0.04} ${s * 0.1} ${-s * 0.24}`,
    WHITE,
    s * 0.06,
  );
  k.p(
    q`M${x + s * 0.38} ${b - s * 0.54}h${s * 0.34}l${-s * 0.06} ${s * 0.46}h${-s * 0.2}z`,
    lighten(c, 0.08),
  );
  k.e(x + s * 0.55, b - s * 0.1, s * 0.13, s * 0.09, '#ecd2b2', 0.8);
}

export function camel(k: K, x: number, y: number, s: number, load?: string): void {
  s = k.z(s);
  const c = '#cb9c60';
  const b = y - s * 0.5;
  k.pole(
    q`M${x - s * 0.34} ${b}V${y}M${x - s * 0.2} ${b}V${y}M${x + s * 0.18} ${b}V${y}M${x + s * 0.32} ${b}V${y}`,
    darken(c, 0.18),
    s * 0.06,
  );
  k.p(
    q`M${x - s * 0.46} ${b + s * 0.02}Q${x - s * 0.48} ${b - s * 0.2} ${x - s * 0.26} ${b - s * 0.22}Q${x - s * 0.04} ${b - s * 0.56} ${x + s * 0.18} ${b - s * 0.2}Q${x + s * 0.4} ${b - s * 0.1} ${x + s * 0.46} ${b - s * 0.42}L${x + s * 0.5} ${b - s * 0.56}L${x + s * 0.76} ${b - s * 0.46}L${x + s * 0.72} ${b - s * 0.36}L${x + s * 0.6} ${b - s * 0.36}Q${x + s * 0.6} ${b + s * 0.02} ${x + s * 0.34} ${b + s * 0.06}Q${x} ${b + s * 0.14} ${x - s * 0.46} ${b + s * 0.02}z`,
    c,
  );
  if (load)
    k.p(
      q`M${x - s * 0.3} ${b - s * 0.28}q${s * 0.24} ${-s * 0.2} ${s * 0.46} 0l${s * 0.04} ${s * 0.28}h${-s * 0.54}z`,
      load,
    );
}

export function llama(k: K, x: number, y: number, s: number, c = '#efe5d2', load?: string): void {
  s = k.z(s);
  const b = y - s * 0.42;
  k.pole(
    q`M${x - s * 0.24} ${b}V${y}M${x - s * 0.12} ${b}V${y}M${x + s * 0.14} ${b}V${y}M${x + s * 0.26} ${b}V${y}`,
    darken(c, 0.2),
    s * 0.06,
  );
  k.p(
    q`M${x - s * 0.36} ${b}Q${x - s * 0.4} ${b - s * 0.26} ${x - s * 0.14} ${b - s * 0.25}L${x + s * 0.12} ${b - s * 0.25}L${x + s * 0.18} ${b - s * 0.6}L${x + s * 0.2} ${b - s * 0.74}L${x + s * 0.28} ${b - s * 0.62}L${x + s * 0.46} ${b - s * 0.54}L${x + s * 0.44} ${b - s * 0.46}L${x + s * 0.36} ${b - s * 0.46}Q${x + s * 0.4} ${b} ${x + s * 0.3} ${b + s * 0.04}Q${x} ${b + s * 0.12} ${x - s * 0.36} ${b}z`,
    c,
  );
  if (load)
    k.p(q`M${x - s * 0.24} ${b - s * 0.36}h${s * 0.34}v${s * 0.3}h${-s * 0.34}z`, load, 0.8);
}

export function elephant(k: K, x: number, y: number, s: number, cloth?: string): void {
  s = k.z(s);
  const c = '#97918c';
  const b = y - s * 0.34;
  for (const lx of [-0.42, -0.2, 0.08, 0.28])
    k.b_(x + lx * s, y, s * 0.15, s * 0.4, darken(c, 0.12), 'none', 0.8);
  k.p(
    q`M${x - s * 0.52} ${b + s * 0.04}Q${x - s * 0.6} ${b - s * 0.6} ${x - s * 0.06} ${b - s * 0.62}Q${x + s * 0.2} ${b - s * 0.6} ${x + s * 0.28} ${b - s * 0.54}Q${x + s * 0.66} ${b - s * 0.7} ${x + s * 0.68} ${b - s * 0.24}Q${x + s * 0.68} ${b + s * 0.02} ${x + s * 0.82} ${b + s * 0.2}L${x + s * 0.72} ${b + s * 0.28}Q${x + s * 0.54} ${b + s * 0.12} ${x + s * 0.5} ${b - s * 0.08}Q${x + s * 0.36} ${b + s * 0.14} ${x - s * 0.52} ${b + s * 0.04}z`,
    c,
  );
  k.p(
    q`M${x + s * 0.34} ${b - s * 0.5}Q${x + s * 0.08} ${b - s * 0.5} ${x + s * 0.16} ${b - s * 0.14}Q${x + s * 0.36} ${b - s * 0.02} ${x + s * 0.4} ${b - s * 0.26}z`,
    darken(c, 0.16),
    0.8,
  );
  k.pole(
    q`M${x + s * 0.56} ${b - s * 0.04}q${s * 0.12} ${s * 0.04} ${s * 0.24} ${-s * 0.08}`,
    WHITE,
    s * 0.05,
  );
  if (cloth)
    k.p(
      q`M${x - s * 0.34} ${b - s * 0.57}Q${x - s * 0.1} ${b - s * 0.7} ${x + s * 0.12} ${b - s * 0.61}V${b - s * 0.16}H${x - s * 0.36}z`,
      cloth,
    );
}

export function fish(k: K, x: number, y: number, s: number, c = '#8fb0bf'): void {
  k.p(
    q`M${x - s * 0.5} ${y}Q${x - s * 0.1} ${y - s * 0.36} ${x + s * 0.24} ${y}L${x + s * 0.5} ${y - s * 0.2}V${y + s * 0.2}L${x + s * 0.24} ${y}Q${x - s * 0.1} ${y + s * 0.36} ${x - s * 0.5} ${y}z`,
    c,
  );
}

// ---------------------------------------------------------------------------
// Water and boats

export function water(k: K, y: number, h = (k.fine ? 94 : 100) - y, c = WATER): void {
  // The band runs over the sides so that it fills the wide card too.
  k.p(q`M-80 ${y}H180V${y + h}Q50 ${y + h + (k.fine ? 4 : 0)} -80 ${y + h}z`, c, 0);
  k.d(q`M-80 ${y + h}Q50 ${y + h + 4} 180 ${y + h}`, '#f2ead2', 1);
  k.l(
    k.fine
      ? range(16)
          .map(
            (i) =>
              q`M${-68 + ((i * 53) % 236)} ${y + 3 + ((i * 7) % Math.max(4, h - 3))}q4 -1.6 8 0`,
          )
          .join('')
      : q`M8 ${y + h * 0.4}q7 -5 14 0M44 ${y + h * 0.7}q7 -5 14 0M76 ${y + h * 0.4}q7 -5 14 0`,
    lighten(c, 0.5),
    k.fine ? 0.6 : 2,
  );
}

/** A boat on the water line y, s long. */
export function boat(k: K, x: number, y: number, s: number, kind: ShipKind): void {
  const hull = (d: string, c = WOOD) => k.p(d, c);
  const mast = (dx: number, h: number) =>
    k.pole(q`M${x + dx * s} ${y - s * 0.12}V${y - s * h}`, DARKWOOD, Math.max(1, s * 0.03));
  const sail = (d: string, c = WHITE) => k.p(d, c);
  switch (kind) {
    case 'longship':
      mast(0, 0.8);
      sail(
        q`M${x - s * 0.26} ${y - s * 0.72}h${s * 0.52}l${s * 0.03} ${s * 0.42}h${-s * 0.58}z`,
        WHITE,
      );
      k.l(
        q`M${x - s * 0.13} ${y - s * 0.7}v${s * 0.38}M${x + s * 0.13} ${y - s * 0.7}v${s * 0.38}`,
        RED,
        s * 0.08,
      );
      hull(
        q`M${x - s * 0.5} ${y - s * 0.36}Q${x - s * 0.44} ${y - s * 0.12} ${x - s * 0.26} ${y - s * 0.12}H${x + s * 0.26}Q${x + s * 0.44} ${y - s * 0.12} ${x + s * 0.5} ${y - s * 0.36}Q${x + s * 0.5} ${y + s * 0.02} ${x + s * 0.24} ${y + s * 0.06}H${x - s * 0.24}Q${x - s * 0.5} ${y + s * 0.02} ${x - s * 0.5} ${y - s * 0.36}z`,
      );
      break;
    case 'cog':
    case 'caravel': {
      const car = kind === 'caravel';
      mast(0, 0.95);
      if (car) {
        sail(q`M${x - s * 0.02} ${y - s * 0.95}L${x + s * 0.36} ${y - s * 0.26}H${x - s * 0.08}z`);
        sail(q`M${x - s * 0.3} ${y - s * 0.76}L${x - s * 0.08} ${y - s * 0.3}H${x - s * 0.36}z`);
      } else {
        sail(
          q`M${x - s * 0.27} ${y - s * 0.86}h${s * 0.54}Q${x + s * 0.34} ${y - s * 0.5} ${x + s * 0.27} ${y - s * 0.28}h${-s * 0.54}Q${x - s * 0.2} ${y - s * 0.5} ${x - s * 0.27} ${y - s * 0.86}z`,
        );
        k.l(
          q`M${x} ${y - s * 0.8}v${s * 0.46}M${x - s * 0.2} ${y - s * 0.57}h${s * 0.42}`,
          RED,
          s * 0.06,
        );
      }
      hull(
        q`M${x - s * 0.48} ${y - s * 0.34}h${s * 0.2}v${s * 0.12}h${s * 0.5}v${-s * 0.08}h${s * 0.26}Q${x + s * 0.4} ${y + s * 0.08} ${x + s * 0.24} ${y + s * 0.08}H${x - s * 0.28}Q${x - s * 0.44} ${y + s * 0.06} ${x - s * 0.48} ${y - s * 0.34}z`,
      );
      break;
    }
    case 'galley':
      mast(0.06, 0.78);
      sail(
        q`M${x + s * 0.3} ${y - s * 0.84}L${x - s * 0.3} ${y - s * 0.22}L${x + s * 0.16} ${y - s * 0.24}z`,
      );
      hull(
        q`M${x - s * 0.5} ${y - s * 0.3}Q${x - s * 0.4} ${y - s * 0.12} ${x - s * 0.24} ${y - s * 0.13}H${x + s * 0.34}L${x + s * 0.6} ${y - s * 0.16}L${x + s * 0.34} ${y + s * 0.05}H${x - s * 0.26}Q${x - s * 0.46} ${y + s * 0.02} ${x - s * 0.5} ${y - s * 0.3}z`,
        '#8a3f2c',
      );
      k.l(
        range(5)
          .map((i) => q`M${x - s * 0.22 + i * s * 0.11} ${y - s * 0.03}l${-s * 0.06} ${s * 0.16}`)
          .join(''),
        lighten(WOOD, 0.4),
        s * 0.03,
      );
      break;
    case 'dhow':
      mast(-0.02, 0.8);
      sail(
        q`M${x + s * 0.34} ${y - s * 1}Q${x + s * 0.24} ${y - s * 0.4} ${x - s * 0.34} ${y - s * 0.24}Q${x - s * 0.12} ${y - s * 0.62} ${x + s * 0.34} ${y - s * 1}z`,
      );
      hull(
        q`M${x - s * 0.42} ${y - s * 0.28}Q${x} ${y - s * 0.12} ${x + s * 0.56} ${y - s * 0.28}Q${x + s * 0.36} ${y + s * 0.08} ${x + s * 0.18} ${y + s * 0.08}H${x - s * 0.26}Q${x - s * 0.4} ${y + s * 0.02} ${x - s * 0.42} ${y - s * 0.28}z`,
      );
      break;
    case 'indian':
      mast(-0.16, 0.74);
      mast(0.16, 0.8);
      sail(
        q`M${x - s * 0.32} ${y - s * 0.7}h${s * 0.28}l${s * 0.02} ${s * 0.4}h${-s * 0.32}z`,
        '#ead2a0',
      );
      sail(
        q`M${x + s * 0.02} ${y - s * 0.78}h${s * 0.3}l${s * 0.02} ${s * 0.48}h${-s * 0.34}z`,
        '#ead2a0',
      );
      hull(
        q`M${x - s * 0.5} ${y - s * 0.32}Q${x - s * 0.36} ${y - s * 0.14} ${x} ${y - s * 0.16}Q${x + s * 0.36} ${y - s * 0.14} ${x + s * 0.52} ${y - s * 0.36}Q${x + s * 0.44} ${y + s * 0.08} ${x + s * 0.2} ${y + s * 0.08}H${x - s * 0.24}Q${x - s * 0.44} ${y + s * 0.06} ${x - s * 0.5} ${y - s * 0.32}z`,
        '#7a4a2a',
      );
      break;
    case 'junk':
    case 'jong': {
      const c = kind === 'junk' ? '#c98a4a' : '#dcc48a';
      const batten = (dx: number, h: number, w: number) => {
        mast(dx, h);
        sail(
          q`M${x + (dx - w * 0.36) * s} ${y - s * (h - 0.04)}l${s * w * 0.9} ${-s * 0.05}q${s * 0.1} ${s * (h - 0.3) * 0.6} 0 ${s * (h - 0.26)}h${-s * w}z`,
          c,
        );
        k.l(
          range(3)
            .map((i) => q`M${x + (dx - w * 0.36) * s} ${y - s * (h - 0.16 - i * 0.14)}h${s * w}`)
            .join(''),
          darken(c, 0.45),
          s * 0.024,
        );
      };
      batten(-0.2, 0.72, 0.28);
      batten(0.12, 0.9, 0.36);
      hull(
        q`M${x - s * 0.5} ${y - s * 0.3}L${x - s * 0.3} ${y - s * 0.16}H${x + s * 0.3}L${x + s * 0.34} ${y - s * 0.32}H${x + s * 0.54}Q${x + s * 0.46} ${y + s * 0.08} ${x + s * 0.3} ${y + s * 0.08}H${x - s * 0.28}Q${x - s * 0.42} ${y} ${x - s * 0.5} ${y - s * 0.3}z`,
        kind === 'junk' ? '#7a4632' : '#8f6238',
      );
      break;
    }
    case 'voyaging_canoe':
      mast(0, 0.7);
      sail(
        q`M${x} ${y - s * 0.14}L${x - s * 0.3} ${y - s * 0.8}Q${x} ${y - s * 0.62} ${x + s * 0.32} ${y - s * 0.86}z`,
        '#dcb96e',
      );
      hull(
        q`M${x - s * 0.52} ${y - s * 0.26}Q${x - s * 0.3} ${y - s * 0.12} ${x} ${y - s * 0.12}Q${x + s * 0.3} ${y - s * 0.12} ${x + s * 0.52} ${y - s * 0.26}Q${x + s * 0.36} ${y + s * 0.06} ${x} ${y + s * 0.06}Q${x - s * 0.36} ${y + s * 0.06} ${x - s * 0.52} ${y - s * 0.26}z`,
        '#8a5230',
      );
      break;
  }
}

/** A plank jetty on posts from x0 to x1. */
export function jetty(k: K, x0: number, x1: number, y: number, h = 12): void {
  let d = '';
  for (let x = x0 + 3; x < x1; x += 11) d += q`M${x} ${y}v${h}`;
  k.pole(d, DARKWOOD, 2.4);
  k.p(q`M${x0} ${y - 3}H${x1}v5H${x0}z`, WOOD);
}

// ---------------------------------------------------------------------------
// Goods

export function jar(k: K, x: number, y: number, s: number, c = BRICK, band?: string): void {
  s = k.z(s);
  k.p(
    q`M${x - s * 0.16} ${y - s}h${s * 0.32}l${-s * 0.05} ${s * 0.16}Q${x + s * 0.46} ${y - s * 0.6} ${x + s * 0.18} ${y}h${-s * 0.36}Q${x - s * 0.46} ${y - s * 0.6} ${x - s * 0.11} ${y - s * 0.84}z`,
    c,
  );
  if (band) k.l(q`M${x - s * 0.25} ${y - s * 0.5}h${s * 0.5}`, band, s * 0.1);
}

export function sack(k: K, x: number, y: number, s: number, c = '#d8b680'): void {
  s = k.z(s);
  k.p(
    q`M${x - s * 0.34} ${y}Q${x - s * 0.56} ${y - s * 0.56} ${x - s * 0.12} ${y - s * 0.74}l${-s * 0.1} ${-s * 0.22}h${s * 0.44}l${-s * 0.1} ${s * 0.22}Q${x + s * 0.56} ${y - s * 0.56} ${x + s * 0.34} ${y}z`,
    c,
  );
}

export function barrel(k: K, x: number, y: number, s: number): void {
  s = k.z(s);
  k.p(
    q`M${x - s * 0.3} ${y}Q${x - s * 0.46} ${y - s * 0.5} ${x - s * 0.3} ${y - s}h${s * 0.6}Q${x + s * 0.46} ${y - s * 0.5} ${x + s * 0.3} ${y}z`,
    WOOD,
  );
  k.l(
    q`M${x - s * 0.36} ${y - s * 0.24}h${s * 0.72}M${x - s * 0.36} ${y - s * 0.76}h${s * 0.72}`,
    DARK,
    s * 0.07,
  );
}

export function chest(k: K, x: number, y: number, s: number, c = GOLD): void {
  k.p(
    q`M${x - s * 0.52} ${y - s * 0.44}q${s * 0.2} ${-s * 0.34} ${s * 0.52} ${-s * 0.34}t${s * 0.52} ${s * 0.34}z`,
    c,
  );
  k.b_(x, y, s * 1.1, s * 0.46, WOOD);
  k.l(
    q`M${x - s * 0.3} ${y}v${-s * 0.46}M${x + s * 0.3} ${y}v${-s * 0.46}`,
    darken(GOLD, 0.2),
    s * 0.07,
  );
}

/** A pile of coins, ingots of salt, amber… round heaps. */
export function heap(k: K, x: number, y: number, w: number, c: string, h = w * 0.5): void {
  k.p(
    q`M${x - w / 2} ${y}Q${x - w * 0.2} ${y - h * 0.9} ${x} ${y - h}Q${x + w * 0.2} ${y - h * 0.9} ${x + w / 2} ${y}z`,
    c,
  );
  k.dim(
    q`M${x + w * 0.06} ${y - h * 0.98}Q${x + w * 0.24} ${y - h * 0.8} ${x + w / 2} ${y}H${x + w * 0.18}z`,
    0.15,
  );
}

export function bolt(k: K, x: number, y: number, w: number, h: number, c: string): void {
  k.p(q`M${x - w / 2} ${y}v${-h}h${w}v${h}z`, c).e(
    x + w / 2,
    y - h / 2,
    h * 0.24,
    h / 2,
    lighten(c, 0.35),
    0.8,
  );
}

/** A market stall with a striped awning. */
export function stall(k: K, x: number, y: number, w: number, h: number, c: string): void {
  k.pole(q`M${x - w * 0.42} ${y}V${y - h}M${x + w * 0.42} ${y}V${y - h}`, WOOD, 1.8);
  k.b_(x, y, w * 0.84, h * 0.38, WOOD, 'plank');
  const goods = [GOLD, GREEN, '#c4553c', '#d8b680'];
  for (const i of range(3))
    k.c(x - w * 0.26 + i * w * 0.26, y - h * 0.44, w * 0.1, goods[(i + Math.round(x)) % 4]!, 0.6);
  k.p(
    q`M${x - w * 0.56} ${y - h * 0.78}L${x - w * 0.42} ${y - h * 1.14}h${w * 0.84}L${x + w * 0.56} ${y - h * 0.78}z`,
    c,
  );
  k.p(
    q`M${x - w * 0.2} ${y - h * 0.78}l${w * 0.04} ${-h * 0.36}h${w * 0.16}v${h * 0.36}zM${x + w * 0.2} ${y - h * 0.78}l${-w * 0.02} ${-h * 0.36}h${w * 0.14}l${w * 0.08} ${h * 0.36}z`,
    WHITE,
    0,
  );
}

// ---------------------------------------------------------------------------
// Tools and arms

export function shield(
  k: K,
  x: number,
  y: number,
  s: number,
  c: string,
  kind: 'round' | 'kite' | 'tall' = 'kite',
): void {
  s = k.z(s);
  if (kind === 'round') k.c(x, y, s / 2, c).c(x, y, s * 0.14, GOLD, 0.7);
  else if (kind === 'tall')
    k.p(q`M${x - s * 0.28} ${y - s / 2}h${s * 0.56}v${s}h${-s * 0.56}z`, c).l(
      q`M${x - s * 0.26} ${y}h${s * 0.52}`,
      GOLD,
      s * 0.09,
    );
  else
    k.p(
      q`M${x - s * 0.4} ${y - s * 0.46}Q${x} ${y - s * 0.62} ${x + s * 0.4} ${y - s * 0.46}Q${x + s * 0.4} ${y + s * 0.2} ${x} ${y + s * 0.56}Q${x - s * 0.4} ${y + s * 0.2} ${x - s * 0.4} ${y - s * 0.46}z`,
      c,
    ).l(
      q`M${x} ${y - s * 0.44}v${s * 0.8}M${x - s * 0.34} ${y - s * 0.12}h${s * 0.68}`,
      WHITE,
      s * 0.1,
    );
}

/** The shield shape that suits the region. */
export function regionShield(k: K, x: number, y: number, s: number, c: string): void {
  const f = k.set;
  shield(
    k,
    x,
    y,
    s,
    c,
    f === 'latin' || f === 'byzantine' || f === 'slavic' || f === 'caucasus' || f === 'iberia'
      ? 'kite'
      : f === 'east_asia' ||
          f === 'korea' ||
          f === 'japan' ||
          f === 'vietnam' ||
          f === 'sahel' ||
          f === 'andes'
        ? 'tall'
        : 'round',
  );
}

export function spear(k: K, x: number, y: number, h: number, lean = 0): void {
  h = k.z(h);
  k.pole(q`M${x} ${y}L${x + lean} ${y - h}`, WOOD, 1.6);
  k.p(q`M${x + lean - 2.6} ${y - h}l2.6 -9l2.6 9z`, '#cfd6da', 0.8);
}

export function sword(k: K, x: number, y: number, s: number, curve = 0, grip = DARKWOOD): void {
  s = k.z(s);
  k.p(
    q`M${x - s * 0.05} ${y - s * 0.28}Q${x - s * 0.05 + curve * s} ${y - s * 0.7} ${x + curve * s * 1.6} ${y - s}Q${x + s * 0.06 + curve * s} ${y - s * 0.66} ${x + s * 0.05} ${y - s * 0.28}z`,
    '#dfe5e8',
    0.8,
  );
  k.pole(q`M${x - s * 0.13} ${y - s * 0.26}h${s * 0.26}`, GOLD, s * 0.05);
  k.pole(q`M${x} ${y - s * 0.22}V${y - s * 0.04}`, grip, s * 0.06);
}

export function bow(k: K, x: number, y: number, s: number, recurve = false): void {
  s = k.z(s);
  k.pole(
    recurve
      ? q`M${x - s * 0.1} ${y - s}q${s * 0.12} ${s * 0.06} ${s * 0.16} ${s * 0.2}q${s * 0.12} ${s * 0.16} 0 ${s * 0.3}q${s * 0.12} ${s * 0.14} 0 ${s * 0.3}q${-s * 0.04} ${s * 0.14} ${-s * 0.16} ${s * 0.2}`
      : q`M${x} ${y - s}Q${x + s * 0.42} ${y - s / 2} ${x} ${y}`,
    WOOD,
    s * 0.05,
  );
  k.l(recurve ? q`M${x - s * 0.1} ${y - s}V${y}` : q`M${x} ${y - s}V${y}`, INK, k.fine ? 0.5 : 1.2);
  k.pole(q`M${x - s * 0.24} ${y - s / 2}h${s * 0.62}`, lighten(WOOD, 0.3), s * 0.025);
}

export function target(k: K, x: number, y: number, r: number): void {
  r = k.z(r);
  k.pole(q`M${x - r * 0.7} ${y}L${x} ${y - r * 2.1}L${x + r * 0.7} ${y}`, WOOD, 2);
  k.c(x, y - r * 1.3, r, '#e6cf96')
    .c(x, y - r * 1.3, r * 0.64, RED, 0)
    .c(x, y - r * 1.3, r * 0.3, WHITE, 0);
}

export function anvil(k: K, x: number, y: number, s: number): void {
  s = k.z(s);
  k.b_(x, y, s * 0.5, s * 0.34, DARKWOOD);
  k.p(
    q`M${x - s * 0.62} ${y - s * 0.72}h${s * 1.1}v${s * 0.14}q${-s * 0.2} ${s * 0.02} ${-s * 0.24} ${s * 0.26}h${-s * 0.5}q${-s * 0.02} ${-s * 0.2} ${-s * 0.36} ${-s * 0.4}z`,
    '#5f676e',
  );
}

export function hammer(k: K, x: number, y: number, s: number, lean = 0.5): void {
  s = k.z(s);
  k.pole(q`M${x} ${y}L${x + s * lean} ${y - s * 0.8}`, WOOD, s * 0.09);
  k.p(
    q`M${x + s * lean - s * 0.26} ${y - s * 0.86}l${s * 0.44} ${s * 0.2}l${s * 0.1} ${-s * 0.24}l${-s * 0.44} ${-s * 0.2}z`,
    '#7a838a',
  );
}

export function pick(k: K, x: number, y: number, s: number, lean = -0.5): void {
  s = k.z(s);
  k.pole(q`M${x} ${y}L${x + s * lean} ${y - s * 0.86}`, WOOD, s * 0.09);
  k.p(
    q`M${x + s * lean - s * 0.46} ${y - s * 0.66}Q${x + s * lean} ${y - s * 1.12} ${x + s * lean + s * 0.46} ${y - s * 0.72}Q${x + s * lean} ${y - s * 0.94} ${x + s * lean - s * 0.46} ${y - s * 0.66}z`,
    '#7a838a',
    0.9,
  );
}

export function wheel(k: K, x: number, y: number, r: number, c = WOOD, spokes = 6): void {
  k.out += `<circle cx="${n(x)}" cy="${n(y - r)}" r="${n(r * 0.88)}" fill="none" stroke="${INK}" stroke-width="${n(r * 0.3 + (k.fine ? 0.9 : 2.4))}"/><circle cx="${n(x)}" cy="${n(y - r)}" r="${n(r * 0.88)}" fill="none" stroke="${c}" stroke-width="${n(r * 0.26)}"/>`;
  let d = '';
  for (const i of range(spokes / 2)) {
    // Fixed spoke directions, in thirds or quarters of a turn.
    const [dx, dy] = (
      spokes === 8
        ? [
            [0, 1],
            [1, 0],
            [0.71, 0.71],
            [0.71, -0.71],
          ]
        : [
            [0, 1],
            [0.87, 0.5],
            [0.87, -0.5],
          ]
    )[i]!;
    d += q`M${x - dx! * r * 0.84} ${y - r - dy! * r * 0.84}L${x + dx! * r * 0.84} ${y - r + dy! * r * 0.84}`;
  }
  k.l(d, INK, r * 0.12 + (k.fine ? 0.6 : 1.4)).l(d, c, r * 0.12);
  k.c(x, y - r, r * 0.18, c, 0.7);
}

/** A mill wheel with paddles, turning in water. */
export function millWheel(k: K, x: number, y: number, r: number, c = WOOD): void {
  let d = '';
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [0.71, 0.71],
    [0.71, -0.71],
  ] as const)
    d += q`M${x - dx * r * 1.14} ${y - r - dy * r * 1.14}L${x + dx * r * 1.14} ${y - r + dy * r * 1.14}`;
  k.l(d, INK, r * 0.16 + 1).l(d, c, r * 0.14);
  wheel(k, x, y, r, c, 8);
}

/** Wheeled transport was not used in these regions: loads go in baskets and on backs. */
export const wheels = (k: K): boolean => !['mesoamerica', 'andes', 'polynesia'].includes(k.set);

export function cart(k: K, x: number, y: number, s: number, load: string): void {
  s = k.z(s);
  if (!wheels(k)) {
    for (const dx of [-0.32, 0.32]) {
      const a = x + dx * s;
      k.dome(a, y - s * 0.42, s * 0.24, s * 0.26, load);
      k.p(
        q`M${a - s * 0.28} ${y - s * 0.44}h${s * 0.56}l${-s * 0.1} ${s * 0.44}h${-s * 0.36}z`,
        WOOD,
      );
    }
    return;
  }
  k.p(
    q`M${x - s * 0.44} ${y - s * 0.62}Q${x} ${y - s * 0.96} ${x + s * 0.44} ${y - s * 0.62}z`,
    load,
  );
  k.p(q`M${x - s * 0.5} ${y - s * 0.64}h${s}l${-s * 0.08} ${s * 0.3}h${-s * 0.84}z`, WOOD);
  k.pole(q`M${x + s * 0.44} ${y - s * 0.4}l${s * 0.36} ${s * 0.1}`, WOOD, 1.8);
  wheel(k, x - s * 0.02, y, s * 0.25);
}

export function trebuchet(k: K, x: number, y: number, s: number, grand = false): void {
  k.pole(
    q`M${x - s * 0.4} ${y}L${x - s * 0.04} ${y - s * 0.62}L${x + s * 0.34} ${y}M${x - s * 0.48} ${y}H${x + s * 0.44}M${x - s * 0.2} ${y - s * 0.3}H${x + s * 0.14}`,
    WOOD,
    s * 0.06,
  );
  k.pole(
    q`M${x - s * 0.34} ${y - s * 0.4}L${x + s * 0.46} ${y - s * 1}`,
    lighten(WOOD, 0.2),
    s * 0.055,
  );
  k.l(q`M${x + s * 0.46} ${y - s * 1}l${s * 0.08} ${s * 0.3}`, INK, 1);
  k.c(x + s * 0.54, y - s * 0.66, s * 0.07, GREY, 0.8);
  k.p(
    q`M${x - s * 0.5} ${y - s * 0.38}h${s * 0.3}l${-s * 0.05} ${s * 0.26}h${-s * 0.2}z`,
    grand ? '#8a3a2a' : darken(WOOD, 0.2),
  );
}

export function crane(k: K, x: number, y: number, h: number, load = STONE): void {
  k.pole(
    q`M${x} ${y}V${y - h}L${x + h * 0.55} ${y - h * 0.82}M${x} ${y - h * 0.5}L${x + h * 0.34} ${y - h * 0.88}`,
    WOOD,
    2.6,
  );
  k.l(q`M${x + h * 0.55} ${y - h * 0.82}V${y - h * 0.46}`, INK, 1);
  k.b_(x + h * 0.55, y - h * 0.34, h * 0.17, h * 0.13, load);
}

// ---------------------------------------------------------------------------
// Fire, earth, plants

export function flame(k: K, x: number, y: number, s: number): void {
  k.p(
    q`M${x} ${y}Q${x - s * 0.5} ${y - s * 0.1} ${x - s * 0.34} ${y - s * 0.5}Q${x - s * 0.2} ${y - s * 0.4} ${x - s * 0.16} ${y - s * 0.56}Q${x - s * 0.1} ${y - s * 0.8} ${x + s * 0.06} ${y - s}Q${x + s * 0.06} ${y - s * 0.7} ${x + s * 0.24} ${y - s * 0.5}Q${x + s * 0.46} ${y - s * 0.06} ${x} ${y}z`,
    FIRE,
  );
  k.p(
    q`M${x} ${y - s * 0.03}Q${x - s * 0.24} ${y - s * 0.16} ${x - s * 0.02} ${y - s * 0.56}Q${x + s * 0.24} ${y - s * 0.16} ${x} ${y - s * 0.03}z`,
    '#ffd76a',
    0,
  );
}

export function smoke(k: K, x: number, y: number, s: number): void {
  k.l(
    q`M${x} ${y}q${-s * 0.3} ${-s * 0.3} 0 ${-s * 0.55}q${s * 0.36} ${-s * 0.24} ${s * 0.12} ${-s * 0.5}`,
    '#d6cdbf',
    s * 0.16,
  );
}

/** A domed kiln or smelting furnace with fire in its mouth. */
export function kiln(k: K, x: number, y: number, r: number, c = BRICK, h = r * 1.5): void {
  k.p(
    q`M${x - r} ${y}Q${x - r} ${y - h * 0.9} ${x - r * 0.3} ${y - h}h${r * 0.6}Q${x + r} ${y - h * 0.9} ${x + r} ${y}z`,
    c,
  );
  k.dim(q`M${x + r * 0.3} ${y - h}Q${x + r} ${y - h * 0.9} ${x + r} ${y}H${x + r * 0.5}z`, 0.18);
  k.o(x - r * 0.4, x + r * 0.4, y, r * 0.72, h * 0.5);
  flame(k, x, y - 0.5, h * 0.38);
}

export function well(k: K, x: number, y: number, s: number, roof?: string): void {
  if (roof) {
    k.pole(
      q`M${x - s * 0.36} ${y - s * 0.3}V${y - s * 0.84}M${x + s * 0.36} ${y - s * 0.3}V${y - s * 0.84}M${x - s * 0.36} ${y - s * 0.66}h${s * 0.72}`,
      WOOD,
      s * 0.05,
    );
    k.l(q`M${x} ${y - s * 0.66}v${s * 0.26}`, INK, 1);
    k.t(x, y - s * 0.8, s * 1.04, s * 0.32, roof);
  }
  k.p(
    q`M${x - s * 0.42} ${y - s * 0.36}V${y - s * 0.06}Q${x} ${y + s * 0.1} ${x + s * 0.42} ${y - s * 0.06}V${y - s * 0.36}z`,
    GREY,
  );
  k.e(x, y - s * 0.36, s * 0.42, s * 0.11, '#2c4a5c');
}

/** A field in rows, seen from above and in front. */
export function field(
  k: K,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  c: string,
  rows = 5,
): void {
  k.p(q`M${x0 + (x1 - x0) * 0.12} ${y0}H${x1 - (x1 - x0) * 0.12}L${x1} ${y1}H${x0}z`, c);
  let d = '';
  for (const i of range(rows)) {
    const t = (i + 0.5) / rows - 0.5;
    d += q`M${(x0 + x1) / 2 + t * (x1 - x0) * 0.76} ${y0 + 1.5}L${(x0 + x1) / 2 + t * (x1 - x0)} ${y1 - 1.5}`;
  }
  k.l(d, darken(c, 0.34), k.fine ? 1 : 2);
}

export type Crop = 'wheat' | 'rice' | 'maize' | 'millet' | 'taro' | 'potato' | 'grass';
export const CROP: Record<K['set'], Crop> = {
  latin: 'wheat',
  iberia: 'wheat',
  norse: 'wheat',
  byzantine: 'wheat',
  slavic: 'wheat',
  caucasus: 'wheat',
  islamic_west: 'wheat',
  egypt: 'wheat',
  persia: 'wheat',
  steppe: 'grass',
  sahel: 'millet',
  nubia: 'millet',
  south_asia: 'rice',
  east_asia: 'rice',
  korea: 'rice',
  japan: 'rice',
  vietnam: 'rice',
  khmer: 'rice',
  malay: 'rice',
  mesoamerica: 'maize',
  andes: 'potato',
  polynesia: 'taro',
};

/** One tall plant of the crop, s high. */
export function plant(k: K, x: number, y: number, s: number, crop: Crop): void {
  s = k.z(s);
  switch (crop) {
    case 'wheat':
      k.pole(q`M${x} ${y}Q${x + s * 0.04} ${y - s * 0.4} ${x} ${y - s * 0.6}`, '#c99a3a', s * 0.05);
      k.p(
        q`M${x} ${y - s * 0.5}q${-s * 0.22} ${-s * 0.2} 0 ${-s * 0.5}q${s * 0.22} ${s * 0.3} 0 ${s * 0.5}z`,
        '#eec255',
      );
      break;
    case 'rice':
      k.pole(
        q`M${x} ${y}V${y - s * 0.5}q0 ${-s * 0.4} ${s * 0.36} ${-s * 0.3}M${x} ${y - s * 0.2}q${-s * 0.2} ${-s * 0.4} ${-s * 0.3} ${-s * 0.36}`,
        '#7fae4a',
        s * 0.06,
      );
      k.p(
        q`M${x + s * 0.1} ${y - s * 0.86}q${s * 0.4} ${-s * 0.06} ${s * 0.34} ${s * 0.36}q${-s * 0.2} ${-s * 0.2} ${-s * 0.34} ${-s * 0.36}z`,
        '#e8c860',
        0.8,
      );
      break;
    case 'maize':
      k.pole(
        q`M${x} ${y}V${y - s}M${x} ${y - s * 0.3}q${-s * 0.28} ${-s * 0.3} ${-s * 0.36} ${-s * 0.06}M${x} ${y - s * 0.5}q${s * 0.28} ${-s * 0.34} ${s * 0.38} ${-s * 0.06}`,
        '#5f9a3f',
        s * 0.06,
      );
      k.p(
        q`M${x + s * 0.02} ${y - s * 0.34}q${s * 0.34} ${-s * 0.1} ${s * 0.16} ${-s * 0.44}q${-s * 0.24} ${s * 0.12} ${-s * 0.16} ${s * 0.44}z`,
        '#f0c24a',
        0.9,
      );
      break;
    case 'millet':
      k.pole(
        q`M${x} ${y}V${y - s * 0.6}M${x} ${y - s * 0.24}q${s * 0.24} ${-s * 0.3} ${s * 0.3} ${-s * 0.06}`,
        '#7f9a44',
        s * 0.06,
      );
      k.e(x, y - s * 0.76, s * 0.11, s * 0.25, '#b98142');
      break;
    case 'potato':
      k.p(
        q`M${x} ${y}Q${x - s * 0.6} ${y - s * 0.2} ${x - s * 0.34} ${y - s * 0.6}Q${x} ${y - s * 0.94} ${x + s * 0.34} ${y - s * 0.6}Q${x + s * 0.6} ${y - s * 0.2} ${x} ${y}z`,
        '#5d8a3e',
      );
      k.c(x - s * 0.1, y - s * 0.62, s * 0.1, '#c9a4dc', 0.5).c(
        x + s * 0.18,
        y - s * 0.44,
        s * 0.1,
        '#c9a4dc',
        0.5,
      );
      break;
    case 'taro':
      k.pole(
        q`M${x} ${y}q${-s * 0.06} ${-s * 0.4} ${-s * 0.24} ${-s * 0.5}M${x} ${y}q${s * 0.04} ${-s * 0.5} ${s * 0.2} ${-s * 0.64}`,
        '#6aa04a',
        s * 0.06,
      );
      k.p(
        q`M${x - s * 0.44} ${y - s * 0.24}Q${x - s * 0.5} ${y - s * 0.74} ${x - s * 0.1} ${y - s * 0.72}Q${x - s * 0.06} ${y - s * 0.4} ${x - s * 0.44} ${y - s * 0.24}zM${x + s * 0.46} ${y - s * 0.36}Q${x + s * 0.5} ${y - s} ${x + s * 0.06} ${y - s * 0.9}Q${x + s * 0.04} ${y - s * 0.5} ${x + s * 0.46} ${y - s * 0.36}z`,
        '#5b9a48',
        0.9,
      );
      break;
    default:
      k.pole(
        q`M${x} ${y}q${-s * 0.1} ${-s * 0.4} ${-s * 0.3} ${-s * 0.6}M${x} ${y}V${y - s * 0.8}M${x} ${y}q${s * 0.1} ${-s * 0.4} ${s * 0.3} ${-s * 0.6}`,
        '#7f9a4a',
        s * 0.07,
      );
  }
}

export type Leaf = 'round' | 'fir' | 'palm' | 'cypress' | 'pine' | 'oak';
export function tree(k: K, x: number, y: number, h: number, kind: Leaf = 'round', c = GREEN): void {
  switch (kind) {
    case 'fir':
      k.pole(q`M${x} ${y}v${-h * 0.2}`, DARKWOOD, h * 0.07);
      k.t(x, y - h * 0.14, h * 0.56, h * 0.5, c).t(
        x,
        y - h * 0.44,
        h * 0.42,
        h * 0.54,
        lighten(c, 0.08),
      );
      break;
    case 'cypress':
      k.dome(x, y, h * 0.13, h, darken(c, 0.2), 'spire');
      break;
    case 'palm':
      k.pole(q`M${x} ${y}Q${x + h * 0.1} ${y - h * 0.5} ${x} ${y - h * 0.8}`, '#a07a4a', h * 0.06);
      k.p(
        q`M${x} ${y - h * 0.8}Q${x - h * 0.2} ${y - h * 1.02} ${x - h * 0.42} ${y - h * 0.66}Q${x - h * 0.2} ${y - h * 0.8} ${x} ${y - h * 0.78}Q${x + h * 0.2} ${y - h * 0.8} ${x + h * 0.42} ${y - h * 0.66}Q${x + h * 0.2} ${y - h * 1.02} ${x} ${y - h * 0.8}zM${x} ${y - h * 0.8}Q${x - h * 0.24} ${y - h * 0.76} ${x - h * 0.26} ${y - h * 0.44}Q${x - h * 0.1} ${y - h * 0.66} ${x} ${y - h * 0.8}Q${x + h * 0.1} ${y - h * 0.66} ${x + h * 0.26} ${y - h * 0.44}Q${x + h * 0.24} ${y - h * 0.76} ${x} ${y - h * 0.8}z`,
        c,
        0.8,
      );
      break;
    case 'pine':
      k.pole(
        q`M${x} ${y}Q${x - h * 0.16} ${y - h * 0.5} ${x + h * 0.06} ${y - h * 0.8}`,
        DARKWOOD,
        h * 0.06,
      );
      k.e(x + h * 0.08, y - h * 0.86, h * 0.24, h * 0.12, darken(c, 0.12)).e(
        x - h * 0.2,
        y - h * 0.58,
        h * 0.24,
        h * 0.1,
        darken(c, 0.12),
      );
      break;
    case 'oak':
      k.p(
        q`M${x - h * 0.1} ${y}Q${x - h * 0.03} ${y - h * 0.2} ${x - h * 0.06} ${y - h * 0.5}h${h * 0.12}Q${x + h * 0.03} ${y - h * 0.2} ${x + h * 0.1} ${y}z`,
        DARKWOOD,
      );
      k.p(
        q`M${x - h * 0.4} ${y - h * 0.4}q${-h * 0.14} ${-h * 0.24} ${h * 0.1} ${-h * 0.3}q${h * 0.04} ${-h * 0.32} ${h * 0.34} ${-h * 0.28}q${h * 0.3} ${-h * 0.02} ${h * 0.3} ${h * 0.28}q${h * 0.22} ${h * 0.1} ${h * 0.06} ${h * 0.3}q${-h * 0.4} ${h * 0.12} ${-h * 0.8} 0z`,
        c,
      );
      break;
    default:
      k.pole(q`M${x} ${y}v${-h * 0.4}`, DARKWOOD, h * 0.08);
      k.c(x, y - h * 0.64, h * 0.34, c);
      k.dim(
        q`M${x + h * 0.1} ${y - h * 0.96}a${h * 0.34} ${h * 0.34} 0 0 1 0 ${h * 0.64}q${h * 0.14} ${-h * 0.32} 0 ${-h * 0.64}z`,
        0.2,
      );
  }
}

/** The tree that grows in the region. */
export function regionLeaf(k: K): Leaf {
  const t = k.s.tree;
  return t === 'palm' ? 'palm' : t === 'cypress' ? 'cypress' : t === 'pine' ? 'pine' : 'round';
}

export function fence(k: K, x0: number, x1: number, y: number, h = 12): void {
  let d = q`M${x0} ${y - h * 0.7}H${x1}M${x0} ${y - h * 0.32}H${x1}`;
  const m = Math.max(2, Math.round((x1 - x0) / 13));
  for (const i of range(m + 1)) d += q`M${x0 + ((x1 - x0) * i) / m} ${y}v${-h}`;
  k.pole(d, WOOD, 1.8);
}

export function flag(k: K, x: number, y: number, h: number, c: string, tails = false): void {
  k.pole(q`M${x} ${y}V${y - h}`, DARKWOOD, 1.6);
  k.p(
    tails
      ? q`M${x} ${y - h}h${h * 0.44}l${-h * 0.12} ${h * 0.14}l${h * 0.12} ${h * 0.14}h${-h * 0.44}z`
      : q`M${x} ${y - h}l${h * 0.46} ${h * 0.14}l${-h * 0.46} ${h * 0.16}z`,
    c,
    0.9,
  );
}

/** A hanging banner on a cross bar. */
export function banner(k: K, x: number, y: number, h: number, c: string, mark = GOLD): void {
  k.pole(q`M${x} ${y}V${y - h}M${x - h * 0.16} ${y - h * 0.94}h${h * 0.32}`, DARKWOOD, 1.8);
  k.p(
    q`M${x - h * 0.15} ${y - h * 0.93}h${h * 0.3}v${h * 0.5}l${-h * 0.15} ${h * 0.09}l${-h * 0.15} ${-h * 0.09}z`,
    c,
  );
  k.c(x, y - h * 0.68, h * 0.07, mark, 0);
}

export function cross(k: K, x: number, y: number, s: number, c = GOLD): void {
  k.pole(
    q`M${x} ${y}V${y - s}M${x - s * 0.3} ${y - s * 0.66}h${s * 0.6}`,
    c,
    Math.max(k.fine ? 1 : 1.8, s * 0.16),
  );
}

export function book(k: K, x: number, y: number, s: number, c = RED): void {
  s = k.z(s);
  k.p(
    q`M${x} ${y}Q${x - s * 0.3} ${y - s * 0.2} ${x - s * 0.62} ${y - s * 0.04}V${y - s * 0.62}Q${x - s * 0.3} ${y - s * 0.8} ${x} ${y - s * 0.58}Q${x + s * 0.3} ${y - s * 0.8} ${x + s * 0.62} ${y - s * 0.62}V${y - s * 0.04}Q${x + s * 0.3} ${y - s * 0.2} ${x} ${y}z`,
    c,
  );
  k.p(
    q`M${x} ${y - s * 0.1}Q${x - s * 0.26} ${y - s * 0.28} ${x - s * 0.52} ${y - s * 0.16}V${y - s * 0.68}Q${x - s * 0.26} ${y - s * 0.84} ${x} ${y - s * 0.64}Q${x + s * 0.26} ${y - s * 0.84} ${x + s * 0.52} ${y - s * 0.68}V${y - s * 0.16}Q${x + s * 0.26} ${y - s * 0.28} ${x} ${y - s * 0.1}z`,
    WHITE,
    0.7,
  );
  k.l(
    q`M${x} ${y - s * 0.12}V${y - s * 0.62}M${x - s * 0.4} ${y - s * 0.52}q${s * 0.14} ${-s * 0.08} ${s * 0.28} 0M${x - s * 0.4} ${y - s * 0.36}q${s * 0.14} ${-s * 0.08} ${s * 0.28} 0M${x + s * 0.12} ${y - s * 0.52}q${s * 0.14} ${-s * 0.08} ${s * 0.28} 0M${x + s * 0.12} ${y - s * 0.36}q${s * 0.14} ${-s * 0.08} ${s * 0.28} 0`,
    '#6a5040',
    Math.max(0.7, s * 0.05),
  );
}

/** A hand scroll or palm-leaf bundle, open. */
export function scroll(k: K, x: number, y: number, s: number, c = '#f5ecd2', rod = RED): void {
  s = k.z(s);
  k.p(q`M${x - s * 0.5} ${y - s * 0.6}h${s}v${s * 0.54}h${-s}z`, c);
  k.l(
    range(4)
      .map((i) => q`M${x - s * 0.3 + i * s * 0.2} ${y - s * 0.5}v${s * (i % 2 ? 0.24 : 0.34)}`)
      .join(''),
    '#4a3a30',
    Math.max(0.8, s * 0.06),
  );
  k.pole(
    q`M${x - s * 0.5} ${y - s * 0.68}v${s * 0.7}M${x + s * 0.5} ${y - s * 0.68}v${s * 0.7}`,
    rod,
    s * 0.09,
  );
}

export function tent(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  flagCol?: string,
): void {
  if (flagCol) flag(k, x, y - h + 2, h * 0.5, flagCol);
  k.p(
    q`M${x - w / 2} ${y}L${x - w * 0.36} ${y - h * 0.5}L${x} ${y - h}L${x + w * 0.36} ${y - h * 0.5}L${x + w / 2} ${y}z`,
    c,
  );
  k.p(
    q`M${x - w * 0.2} ${y - h * 0.72}L${x - w * 0.24} ${y}h${-w * 0.12}L${x - w * 0.3} ${y - h * 0.58}zM${x + w * 0.2} ${y - h * 0.72}L${x + w * 0.24} ${y}h${w * 0.12}L${x + w * 0.3} ${y - h * 0.58}z`,
    WHITE,
    0,
  );
  k.p(q`M${x - w * 0.1} ${y}L${x} ${y - h * 0.5}L${x + w * 0.1} ${y}z`, darken(c, 0.55), 0.7);
}

/** Standing stones or a boulder. */
export function rock(k: K, x: number, y: number, w: number, h: number, c = GREY): void {
  k.p(
    q`M${x - w / 2} ${y}L${x - w * 0.42} ${y - h * 0.7}L${x - w * 0.06} ${y - h}L${x + w * 0.38} ${y - h * 0.74}L${x + w / 2} ${y}z`,
    c,
  );
  k.dim(
    q`M${x - w * 0.06} ${y - h}L${x + w * 0.38} ${y - h * 0.74}L${x + w / 2} ${y}H${x + w * 0.12}z`,
    0.2,
  );
}

/** A mountain filling the back of a drawing. */
export function mount(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  c = '#8c9484',
  snow = false,
): void {
  k.p(
    q`M${x - w / 2} ${y}L${x - w * 0.2} ${y - h * 0.62}L${x} ${y - h}L${x + w * 0.24} ${y - h * 0.5}L${x + w / 2} ${y}z`,
    c,
  );
  k.dim(
    q`M${x} ${y - h}L${x + w * 0.24} ${y - h * 0.5}L${x + w / 2} ${y}H${x + w * 0.1}L${x - w * 0.03} ${y - h * 0.5}z`,
    0.18,
  );
  if (snow)
    k.p(
      q`M${x - w * 0.1} ${y - h * 0.8}L${x} ${y - h}L${x + w * 0.13} ${y - h * 0.74}L${x + w * 0.04} ${y - h * 0.68}L${x} ${y - h * 0.78}z`,
      '#f7f5ef',
      0,
    );
}

/** Water steps, terraces, tiers: m level bands stepping up from (y) to the right or centre. */
export function tiers(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  m: number,
  c: string,
  top = 0.3,
): void {
  for (const i of range(m)) {
    const ww = w * (1 - ((1 - top) * i) / Math.max(1, m - 1));
    k.b_(x, y - (h * i) / m, ww, h / m, i % 2 ? lighten(c, 0.1) : c, 'stone');
  }
}

export { BLUE, THATCH, Y };
