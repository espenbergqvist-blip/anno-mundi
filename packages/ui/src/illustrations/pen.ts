/**
 * The pen of the event pictures: flat pigments with a fine dark ink outline, the manuscript
 * style of the portraits (style A). Kept separate from the portrait pen so the two engines can
 * evolve independently; the ink colour is shared.
 */
import { INK } from '../portraits/pen.ts';

export { INK };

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

  /** A filled path with an ink outline (or none with `line: false`). */
  shape(d: string, c: string, o: { line?: number | false; op?: number } = {}): string {
    const stroke =
      o.line === false
        ? ''
        : ` stroke="${INK}" stroke-width="${o.line ?? 0.55}" stroke-linejoin="round" stroke-linecap="round"`;
    const op = o.op !== undefined ? ` opacity="${o.op}"` : '';
    return `<path d="${d}" fill="${c}"${stroke}${op}/>`;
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
