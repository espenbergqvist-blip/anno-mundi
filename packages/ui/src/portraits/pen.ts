/**
 * The drawing pen of the portrait engine: it turns "fill this path with this colour" into SVG in
 * the manuscript-miniature style (owner decision, Phase 13a): flat pigments with a fine dark ink
 * outline.
 */
export const INK = '#2a1a0f';

export class Pen {
  readonly defs: string[] = [];
  private readonly cache = new Map<string, string>();
  private n = 0;

  constructor(readonly uid: string) {}

  /** A fresh id inside this portrait (ids must be unique per page). */
  id(tag: string): string {
    this.n += 1;
    return `${this.uid}${tag}${this.n}`;
  }

  /** Colour as painted (a hook kept for palette adjustments; identity today). */
  col(c: string): string {
    return c;
  }

  /** Fill attribute value for a colour. */
  fill(c: string, _mode?: 'lin' | 'rad' | 'flat'): string {
    return c;
  }

  /** Outline attributes for a filled shape. */
  outline(width = 0.55): string {
    return ` stroke="${INK}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"`;
  }

  /** A filled path. */
  shape(
    d: string,
    c: string,
    o: { mode?: 'lin' | 'rad' | 'flat'; line?: number | false; op?: number; extra?: string } = {},
  ): string {
    const stroke = o.line === false ? '' : this.outline(o.line ?? 0.55);
    const op = o.op !== undefined ? ` opacity="${o.op}"` : '';
    return `<path d="${d}" fill="${c}"${stroke}${op}${o.extra ?? ''}/>`;
  }

  /** A stroked line (features, folds). */
  line(d: string, c: string, w: number, op = 1): string {
    const opa = op < 1 ? ` opacity="${op}"` : '';
    return `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${opa}/>`;
  }

  /** A dot (pearl, gem, bead). */
  dot(x: number, y: number, r: number, c: string, outline = false): string {
    const s = outline ? ` stroke="${INK}" stroke-width="0.3"` : '';
    return `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${c}"${s}/>`;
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
