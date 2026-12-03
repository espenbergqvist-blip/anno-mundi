/**
 * The drawing pen shared by the portrait styles: it turns "fill this path with this colour"
 * into SVG in the chosen style. Style A (manuscript) paints flat colours with a fine ink
 * outline; style B (painterly) paints soft gradients without outlines and mutes the palette.
 */
import { darken, lighten, luma, mix } from './color.ts';

export const INK = '#2a1a0f';

export class Pen {
  readonly defs: string[] = [];
  private readonly cache = new Map<string, string>();
  private n = 0;

  constructor(
    readonly style: 'A' | 'B' | 'C',
    readonly uid: string,
  ) {}

  /** A fresh id inside this portrait (ids must be unique per page). */
  id(tag: string): string {
    this.n += 1;
    return `${this.uid}${tag}${this.n}`;
  }

  /** The painterly style mutes saturated pigments a little toward warm grey. */
  col(c: string): string {
    if (this.style !== 'B') return c;
    // Desaturate toward a warm grey of the same brightness, so skin tones keep their depth.
    const l = Math.round(luma(c));
    const grey = `#${[l + 6, l, l - 8].map((v) => Math.max(0, Math.min(255, v)).toString(16).padStart(2, '0')).join('')}`;
    return mix(c, grey, 0.22);
  }

  /** A fill attribute value for a colour: flat in A, a soft top-left-lit gradient in B. */
  fill(c: string, mode: 'lin' | 'rad' | 'flat' = 'lin'): string {
    const base = this.col(c);
    if (this.style !== 'B' || mode === 'flat') return base;
    const key = `${mode}${base}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const id = this.id('g');
    if (mode === 'rad')
      this.defs.push(
        `<radialGradient id="${id}" cx="0.4" cy="0.38" r="0.75"><stop offset="0" stop-color="${lighten(base, 0.2)}"/><stop offset="0.55" stop-color="${base}"/><stop offset="1" stop-color="${darken(base, 0.32)}"/></radialGradient>`,
      );
    else
      this.defs.push(
        `<linearGradient id="${id}" x1="0" y1="0" x2="0.7" y2="1"><stop offset="0" stop-color="${lighten(base, 0.16)}"/><stop offset="0.5" stop-color="${base}"/><stop offset="1" stop-color="${darken(base, 0.35)}"/></linearGradient>`,
      );
    const url = `url(#${id})`;
    this.cache.set(key, url);
    return url;
  }

  /** Outline attributes for a filled shape. */
  outline(width = 0.55): string {
    if (this.style === 'A')
      return ` stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
    if (this.style === 'B')
      return ` stroke="rgba(20,10,5,0.22)" stroke-width="0.25" stroke-linejoin="round"`;
    return '';
  }

  /** A filled path. */
  shape(
    d: string,
    c: string,
    o: { mode?: 'lin' | 'rad' | 'flat'; line?: number | false; op?: number; extra?: string } = {},
  ): string {
    const stroke = o.line === false ? '' : this.outline(o.line ?? 0.55);
    const op = o.op !== undefined ? ` opacity="${o.op}"` : '';
    return `<path d="${d}" fill="${this.fill(c, o.mode)}"${stroke}${op}${o.extra ?? ''}/>`;
  }

  /** A stroked line (features, folds). */
  line(d: string, c: string, w: number, op = 1): string {
    const opa = op < 1 ? ` opacity="${op}"` : '';
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${opa}/>`;
  }

  /** A dot (pearl, gem, bead). */
  dot(x: number, y: number, r: number, c: string, outline = false): string {
    const s = outline && this.style === 'A' ? ` stroke="${INK}" stroke-width="0.3"` : '';
    return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${this.fill(c, 'rad')}"${s}/>`;
  }

  /** A pattern fill, created once per portrait. */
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

function round(n: number): string {
  if (!Number.isFinite(n)) return 'NaN';
  return String(Math.round(n * 100) / 100);
}
