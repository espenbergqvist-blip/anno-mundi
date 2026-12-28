/**
 * The pen of the unit pictures (Phase 19, W13): the same pigments and ink line as the portraits
 * and event pictures, but written as short as possible, because a window can show forty tiles at
 * once. The ink outline is set once on the outer group and inherited by every shape.
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK } from '../portraits/pen.ts';

export { INK };

/** Named pigments used by the look tables. */
export const PIGMENT: Record<string, string> = {
  red: '#a8352b',
  crimson: '#84202c',
  orange: '#c8682a',
  ochre: '#c08a2a',
  gold: '#d9b04a',
  saffron: '#d8a83a',
  green: '#3f6b3a',
  leaf: '#6a8f3a',
  olive: '#6f6a3a',
  teal: '#2a6a6a',
  jade: '#2f8a72',
  blue: '#2f4f9a',
  sky: '#5a8ab8',
  indigo: '#2a3a68',
  purple: '#6a2f5e',
  pink: '#c0707a',
  white: '#efe6d2',
  linen: '#d8c8a4',
  grey: '#8a8680',
  black: '#2f2a2a',
  brown: '#6e4a2c',
  tan: '#b08a58',
  hide: '#8f6238',
  steel: '#a3abb2',
  iron: '#787d82',
  bronze: '#b08a3c',
  copper: '#b8683a',
  mail: '#8b9298',
  wood: '#8a623a',
  dark: '#4a3526',
  bone: '#e8dcbc',
};

/** Fine surface textures: width, height, drawing. */
const TEX: Record<string, readonly [number, number, string]> = {
  mail: [3, 2.6, '<path d="M0 .3Q1.5 2.9 3 .3"/>'],
  lam: [3.4, 4.4, '<path d="M0 0H3.4M0 0V4.4"/>'],
  scale: [4, 3.2, '<path d="M0 0Q2 4.4 4 0"/>'],
  quilt: [3.6, 9, '<path d="M0 0V9"/>'],
  diam: [5, 5, '<path d="M0 0L5 5M5 0L0 5"/>'],
  riv: [3.8, 3.8, '<circle cx="1.9" cy="1.9" r=".5"/>'],
  spot: [6, 6, '<path d="M1.2 1.6q1.4-1.4 2.6 0M4.4 4.6l.6.6M1 4.6l1 .4" stroke-width="1.3"/>'],
  feather: [4.4, 4.2, '<path d="M0 0L2.2 4.2L4.4 0M2.2 0V4"/>'],
  check: [6, 6, '<path d="M0 1.5H3M3 4.5H6" stroke-width="3"/>'],
  zig: [6, 5, '<path d="M0 3.6L3 .8L6 3.6" stroke-width="1"/>'],
  weave: [3.4, 3.4, '<path d="M0 0L3.4 3.4M0 1.7H1.7M1.7 3.4V1.7"/>'],
  plaid: [6, 6, '<path d="M0 2H6M2 0V6" stroke-width="1.4"/>'],
  stripe: [5, 5, '<path d="M2.5 0V5" stroke-width="1.8"/>'],
  bar: [6, 5, '<path d="M0 2.5H6" stroke-width="1.8"/>'],
  ring: [5, 5, '<circle cx="2.5" cy="2.5" r="1.5"/>'],
};

export class Ink {
  readonly defs: string[] = [];
  private readonly cache = new Map<string, string>();
  private n = 0;

  /**
   * `ink` thins the outlines of drawings that are enlarged on a card. In a tile (`small`) little
   * parts are painted flat: their light and shade would not show, and the picture stays light.
   */
  constructor(
    readonly uid: string,
    readonly ink = 1,
    private readonly small = false,
  ) {}

  id(): string {
    this.n += 1;
    return `${this.uid}_${this.n.toString(36)}`;
  }

  /** A pigment with light from the upper left and shade to the lower right. */
  g(c: string): string {
    const hit = this.cache.get(c);
    if (hit) return hit;
    const id = this.id();
    this.defs.push(
      `<linearGradient id="${id}" x2=".7" y2="1"><stop stop-color="${lighten(c, 0.2)}"/><stop offset="1" stop-color="${darken(c, 0.24)}"/></linearGradient>`,
    );
    const url = `url(#${id})`;
    this.cache.set(c, url);
    return url;
  }

  /** Shapes that begin below this height are left out (the hidden half of a man in a tile). */
  cut = 999;

  private out(d: string): boolean {
    if (this.cut > 900) return false;
    const m = /^M\s*-?[\d.]+\s*(-?[\d.]+)/.exec(d);
    return m !== null && Number(m[1]) >= this.cut;
  }

  /** A shaded shape with the inherited ink outline. */
  p(d: string, c: string): string {
    if (this.out(d)) return '';
    const flat = this.small && d.length < 64 && !this.cache.has(c);
    return `<path d="${d}" fill="${flat ? c : this.g(c)}"/>`;
  }

  /** The same without light and shade, for small parts. */
  s(d: string, c: string): string {
    if (this.out(d)) return '';
    return `<path d="${d}" fill="${c}"/>`;
  }

  /** A flat patch of colour without outline. */
  q(d: string, c: string, op = 1): string {
    return `<path d="${d}" fill="${c}" stroke="none"${op < 1 ? ` opacity="${op}"` : ''}/>`;
  }

  /** A stroke. */
  l(d: string, c: string = INK, w = 0.8): string {
    if (this.out(d)) return '';
    const sw = c === INK ? Math.round(w * this.ink * 100) / 100 : w;
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${sw}"/>`;
  }

  /** A round thing with an outline (`c`) or without (`dot`). */
  c(x: number, y: number, r: number, col: string): string {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${r > (this.small ? 6 : 2) ? this.g(col) : col}"/>`;
  }

  dot(x: number, y: number, r: number, col: string): string {
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="none"/>`;
  }

  /** An arm, leg or shaft: a thick stroke with an ink edge. */
  limb(d: string, c: string, w: number): string {
    const edge = Math.round((w + 1.8 * this.ink) * 100) / 100;
    return `<path d="${d}" fill="none" stroke-width="${edge}"/>` + this.l(d, c, w);
  }

  /** Lays a surface texture over a shape. */
  tex(d: string, name: string, col: string = INK, op = 0.5): string {
    if (this.out(d)) return '';
    const key = `t${name}${col}`;
    let url = this.cache.get(key);
    if (!url) {
      const [w, h, body] = TEX[name]!;
      const id = this.id();
      this.defs.push(
        `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse"><g fill="none" stroke="${col}" stroke-width=".7">${body}</g></pattern>`,
      );
      url = `url(#${id})`;
      this.cache.set(key, url);
    }
    return `<path d="${d}" fill="${url}" stroke="none" opacity="${op}"/>`;
  }

  /** Draws `body` only inside the outline `d`. */
  clip(d: string, body: string): string {
    const id = this.id();
    this.defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`);
    return `<g clip-path="url(#${id})">${body}</g>`;
  }
}

export type Paint = (k: Ink, a: string, b: string) => string;
export const at = (x: number, y: number, body: string, s = 1, rot = 0): string =>
  `<g transform="translate(${x} ${y})${rot ? ` rotate(${rot})` : ''}${s !== 1 ? ` scale(${s})` : ''}">${body}</g>`;
