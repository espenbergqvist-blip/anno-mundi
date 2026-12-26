/**
 * The pen of the event pictures: flat pigments with a fine dark ink outline, the manuscript
 * style of the portraits (style A). Kept separate from the portrait pen so the two engines can
 * evolve independently; the ink colour is shared.
 */
import { darken, lighten } from '../portraits/color.ts';
import { INK } from '../portraits/pen.ts';

export { INK };
/** How far a shape's light and shaded ends go from its own colour. */
const LIGHT = 0.2;
const SHADE = 0.32;

export class Pen {
  readonly defs: string[] = [];
  private readonly cache = new Map<string, string>();
  private n = 0;

  constructor(readonly uid: string) {}

  /** A fresh id inside this picture (ids must be unique per page). */
  id(tag: string): string {
    this.n += 1;
    return `${this.uid}${tag}${this.n}`;
  }

  /**
   * Phase 18e: a pigment laid on with light and shade, from the light at the upper left to the
   * shade at the lower right of each shape (one gradient per colour).
   */
  fill(c: string, mode: 'lin' | 'rad' | 'flat' = 'lin'): string {
    if (mode === 'flat' || !/^#[0-9a-f]{6}$/i.test(c)) return c;
    const key = `${mode}${c}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const id = this.id('g');
    const stops = `<stop offset="0" stop-color="${lighten(c, LIGHT)}"/><stop offset="0.45" stop-color="${c}"/><stop offset="1" stop-color="${darken(c, SHADE)}"/>`;
    this.defs.push(
      mode === 'lin'
        ? `<linearGradient id="${id}" x1="0.1" y1="0" x2="0.85" y2="1">${stops}</linearGradient>`
        : `<radialGradient id="${id}" cx="0.36" cy="0.32" r="0.8">${stops}</radialGradient>`,
    );
    const url = `url(#${id})`;
    this.cache.set(key, url);
    return url;
  }

  /** A filled path with an ink outline (or none with `line: false`). */
  shape(d: string, c: string, o: { line?: number | false; op?: number } = {}): string {
    const stroke =
      o.line === false
        ? ''
        : ` stroke="${INK}" stroke-width="${o.line ?? 0.55}" stroke-linejoin="round" stroke-linecap="round"`;
    const op = o.op !== undefined ? ` opacity="${o.op}"` : '';
    return `<path d="${d}" fill="${this.fill(c, o.line === false ? 'flat' : 'lin')}"${stroke}${op}/>`;
  }

  /** A stroked line. */
  line(d: string, c: string, w: number, op = 1): string {
    const opa = op < 1 ? ` opacity="${op}"` : '';
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${opa}/>`;
  }

  /** A pattern fill, created once per picture. */
  pattern(name: string, w: number, h: number, body: string): string {
    const key = `pat${name}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const id = this.id('p');
    this.defs.push(
      `<pattern id="${id}" width="${w}" height="${h}" patternUnits="userSpaceOnUse">${body}</pattern>`,
    );
    const url = `url(#${id})`;
    this.cache.set(key, url);
    return url;
  }
}
