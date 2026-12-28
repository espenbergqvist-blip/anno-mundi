/**
 * The pen of the building pictures (Phase 19, W13). Every building is drawn on a square of
 * 100 × 100 units whose ground line is at y = 84. The same drawing serves the small tile (thick
 * ink, flat pigments, few details) and the wide hover card (thin ink, light and shade, fine
 * details). Display only.
 */
import { INK, Pen } from '../illustrations/pen.ts';
import { SETTING_STYLE, type ArtSetting, type SettingStyle } from '../illustrations/settings.ts';
import { darken, hashString, lighten, mix, seeded } from '../portraits/color.ts';

export { INK, darken, lighten, mix };
export type { ArtSetting };

export interface BuildingArtInput {
  id: string;
  name: string;
  category: string;
  level: number;
  setting: ArtSetting;
}

/** The ground line of every drawing. */
export const Y = 84;

export const WOOD = '#8f6238';
export const DARKWOOD = '#5f3f26';
export const STONE = '#cfc5ad';
export const GREY = '#9a958a';
export const BRICK = '#b9694a';
export const MUD = '#c08a55';
export const GOLD = '#e2b445';
export const RED = '#b03a2e';
export const BLUE = '#33589c';
export const GREEN = '#4c7a3f';
export const TEAL = '#2f8f9d';
export const WHITE = '#f3ecdc';
export const THATCH = '#cba558';
export const LEAD = '#7c8a92';
export const DARK = '#38271d';
export const FIRE = '#f08a2c';
export const WATER = '#4f8fb5';

export type Open = 'round' | 'point' | 'horse' | 'flat' | 'trap' | 'ogee';
export type Tex = 'stone' | 'brick' | 'log' | 'plank' | 'band' | 'none';
export type Land = 'town' | 'country' | 'coast' | 'river' | 'hills' | 'court' | 'woods' | 'dry';

/** Round to one decimal: short numbers keep the svg light. NaN stays visible for the tests. */
export function n(v: number): string {
  if (!Number.isFinite(v)) return 'NaN';
  return String(Math.round(v * 10) / 10).replace(/^(-?)0\./, '$1.');
}

/** Path strings with rounded numbers. */
export function q(s: TemplateStringsArray, ...v: number[]): string {
  let out = s[0]!;
  for (let i = 0; i < v.length; i++) out += n(v[i]!) + s[i + 1]!;
  return out.replace(/ -/g, '-');
}

export const range = (count: number): number[] => Array.from({ length: count }, (_, i) => i);

/** One opening standing on y. */
export function openPath(x: number, y: number, w: number, h: number, kind: Open): string {
  const r = w / 2;
  const s = y - h;
  switch (kind) {
    case 'flat':
      return q`M${x - r} ${y}v${-h}h${w}v${h}z`;
    case 'trap':
      return q`M${x - r} ${y}l${w * 0.16} ${-h}h${w * 0.68}l${w * 0.16} ${h}z`;
    case 'point':
      return q`M${x - r} ${y}V${s + w * 0.7}Q${x - r} ${s + w * 0.2} ${x} ${s}Q${x + r} ${s + w * 0.2} ${x + r} ${s + w * 0.7}V${y}z`;
    case 'ogee':
      return q`M${x - r} ${y}V${s + w * 0.7}Q${x - r} ${s + w * 0.35} ${x - r * 0.3} ${s + w * 0.3}L${x} ${s}L${x + r * 0.3} ${s + w * 0.3}Q${x + r} ${s + w * 0.35} ${x + r} ${s + w * 0.7}V${y}z`;
    case 'horse':
      return q`M${x - r * 0.72} ${y}V${s + r * 1.55}A${r} ${r} 0 1 1 ${x + r * 0.72} ${s + r * 1.55}V${y}z`;
    default:
      return q`M${x - r} ${y}V${s + r}A${r} ${r} 0 0 1 ${x + r} ${s + r}V${y}z`;
  }
}

export type Dome = 'half' | 'low' | 'tall' | 'onion' | 'bell' | 'cone' | 'spire';

export class K {
  out = '';
  /** What the wide card paints around the building. */
  land: Land = 'town';
  /** Regular people near the building, 0–6. */
  folk = 3;
  /** Time of day on the card. */
  light: 'day' | 'dawn' | 'dusk' | 'night' = 'day';
  /** Leave the sides empty (the drawing fills the wide card itself). */
  bare = false;
  /** Start of every id inside this svg. */
  readonly uid: string;
  /** Highest foot of a hall or tower: the ground behind reaches up to it, so none floats. */
  foot = Y;
  readonly pen: Pen;
  s: SettingStyle;
  /** The region whose building manner is used (normally that of the town). */
  set: ArtSetting;
  readonly level: number;
  readonly r: () => number;
  private zoom = 1;

  constructor(
    readonly b: BuildingArtInput,
    readonly fine: boolean,
  ) {
    this.set = b.setting;
    this.s = SETTING_STYLE[b.setting];
    this.level = Math.max(1, Math.round(b.level));
    const seed = hashString(`${b.id}|${this.level}`);
    this.uid = `b${fine ? 'c' : 't'}${hashString(`${b.id}|${this.level}|${b.setting}`).toString(36)}`;
    this.pen = new Pen(this.uid);
    this.r = seeded(seed);
    this.light = (['day', 'day', 'dawn', 'day', 'dusk'] as const)[seed % 5]!;
  }

  /** Ink width: bold on the tile, fine on the card. */
  ink(k = 1): string {
    return n(((this.fine ? 0.65 : 2) * k) / this.zoom);
  }
  /** The outline: the group round the drawing sets the usual ink, a shape only what differs. */
  private edge(k: number): string {
    return k === 1 ? '' : k ? ` stroke-width="${this.ink(k)}"` : ' stroke="none"';
  }
  col(c: string): string {
    return this.fine ? this.pen.fill(c) : c;
  }
  /** Wraps the finished drawing in its ink. */
  inked(): string {
    return `<g stroke="${INK}" stroke-width="${this.ink()}" stroke-linecap="round" stroke-linejoin="round">${this.out}</g>`;
  }
  /** A filled shape with an ink outline (k = 0: no outline). */
  p(d: string, c: string, k = 1): this {
    this.out += `<path d="${d}" fill="${this.col(c)}"${this.edge(k)}/>`;
    return this;
  }
  /** A stroked line w units wide. */
  l(d: string, c: string, w: number): this {
    this.out += `<path d="${d}" fill="none" stroke="${c}" stroke-width="${n(w)}"/>`;
    return this;
  }
  /** A line with an ink edge: poles, ropes, legs. */
  pole(d: string, c: string, w: number): this {
    this.out += `<path d="${d}" fill="none" stroke-width="${n(w + (this.fine ? 0.9 : 2.6))}"/>`;
    return this.l(d, c, w);
  }
  /** Shade laid over a shape. */
  dim(d: string, op = 0.2): this {
    // The plain black of an unnamed fill keeps the svg short.
    this.out += `<path d="${d}" stroke="none" opacity="${n(op * 0.9)}"/>`;
    return this;
  }
  /** Small detail strokes, only on the card. */
  d(d: string, c: string, w = 0.5): this {
    return this.fine && d ? this.l(d, c, w) : this;
  }
  c(x: number, y: number, r: number, c: string, k = 1): this {
    this.out += `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${this.col(c)}"${this.edge(k)}/>`;
    return this;
  }
  e(x: number, y: number, rx: number, ry: number, c: string, k = 1): this {
    this.out += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${this.col(c)}"${this.edge(k)}/>`;
    return this;
  }
  /** A box standing with the middle of its foot on (x, y), shaded on the right. */
  b_(x: number, y: number, w: number, h: number, c: string, tex: Tex = 'none', k = 1): this {
    this.p(q`M${x - w / 2} ${y}v${-h}h${w}v${h}z`, c, k);
    if (tex === 'band' || (tex !== 'none' && this.fine)) this.tex(x, y, w, h, c, tex);
    if (w > (this.fine ? 9 : 15)) this.dim(q`M${x + w * 0.3} ${y}v${-h}h${w * 0.2}v${h}z`, 0.16);
    return this;
  }
  private tex(x: number, y: number, w: number, h: number, c: string, tex: Tex): void {
    const at = q`M${x - w / 2} ${y}v${-h}h${w}v${h}z`;
    if (!this.fine) {
      // Only the striped masonry shows on a tile.
      let d = '';
      for (let i = 8; i < h - 1; i += 8) d += q`M${x - w / 2} ${y - i}h${w}`;
      this.l(d, mix(c, RED, 0.6), 2.6);
      return;
    }
    const ink = darken(c, 0.35);
    const line = (d: string, width = 0.35, col = ink) =>
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="${width}"/>`;
    const [pw, ph, body] =
      tex === 'band'
        ? [10, 5, line('M0 2h10', 1.4, mix(c, RED, 0.6))]
        : tex === 'plank'
          ? [3.4, 8, line('M1 0V8')]
          : tex === 'log'
            ? [10, 3, line('M0 1.5H10', 0.5)]
            : [8, 8, line('M0 0H8M0 4H8M2 0V4M6 4V8')];
    const url = this.pen.pattern(`${tex}${c}`, pw, ph, body);
    this.out += `<path d="${at}" fill="${url}" stroke="none"/>`;
  }
  /** A triangle on a level line: gables, cones, tents. */
  t(x: number, y: number, w: number, h: number, c: string, k = 1): this {
    this.p(q`M${x - w / 2} ${y}L${x} ${y - h}L${x + w / 2} ${y}z`, c, k);
    return w < (this.fine ? 8 : 18)
      ? this
      : this.dim(q`M${x} ${y - h}L${x + w / 2} ${y}H${x + w * 0.12}z`, 0.16);
  }
  /** A roof seen from its long side: w at the eaves, `top` the share left at the ridge. */
  roof(x: number, y: number, w: number, h: number, c: string, top = 0.7): this {
    const t = (w * top) / 2;
    this.p(q`M${x - w / 2} ${y}L${x - t} ${y - h}H${x + t}L${x + w / 2} ${y}z`, c);
    if (this.fine) {
      let d = '';
      const m = Math.round(w / 4);
      for (let i = 1; i < m; i++) {
        const u = i / m - 0.5;
        d += q`M${x + u * w} ${y}L${x + u * 2 * t} ${y - h}`;
      }
      this.l(d, darken(c, 0.4), 0.35);
    }
    return this;
  }
  dome(x: number, y: number, r: number, h: number, c: string, kind: Dome = 'half'): this {
    const t = y - h;
    let d: string;
    switch (kind) {
      case 'onion':
        d = q`M${x - r * 0.7} ${y}C${x - r * 1.6} ${y - h * 0.42} ${x - r * 0.4} ${y - h * 0.6} ${x} ${t}C${x + r * 0.4} ${y - h * 0.6} ${x + r * 1.6} ${y - h * 0.42} ${x + r * 0.7} ${y}z`;
        break;
      case 'bell':
        d = q`M${x - r} ${y}Q${x - r * 0.9} ${y - h * 0.5} ${x - r * 0.4} ${y - h * 0.62}Q${x - r * 0.12} ${y - h * 0.72} ${x} ${t}Q${x + r * 0.12} ${y - h * 0.72} ${x + r * 0.4} ${y - h * 0.62}Q${x + r * 0.9} ${y - h * 0.5} ${x + r} ${y}z`;
        break;
      case 'cone':
        d = q`M${x - r} ${y}L${x} ${t}L${x + r} ${y}Q${x} ${y + r * 0.3} ${x - r} ${y}z`;
        break;
      case 'tall':
      case 'spire':
        d = q`M${x - r} ${y}C${x - r * (kind === 'spire' ? 1.25 : 1)} ${y - h * 0.62} ${x - r * 0.4} ${y - h * 0.84} ${x} ${t}C${x + r * 0.4} ${y - h * 0.84} ${x + r * (kind === 'spire' ? 1.25 : 1)} ${y - h * 0.62} ${x + r} ${y}z`;
        break;
      default:
        d = q`M${x - r} ${y}C${x - r} ${y - h * 0.62} ${x - r * 0.56} ${t} ${x} ${t}C${x + r * 0.56} ${t} ${x + r} ${y - h * 0.62} ${x + r} ${y}z`;
    }
    this.p(d, c);
    if (!this.fine && r > 6)
      this.dim(
        q`M${x + r * 0.25} ${y - h * 0.86}Q${x + r} ${y - h * 0.6} ${x + r * 0.9} ${y}H${x + r * 0.3}z`,
        0.16,
      );
    return this;
  }
  /** Openings in a wall: count of them between x0 and x1. */
  o(
    x0: number,
    x1: number,
    y: number,
    w: number,
    h: number,
    count = 1,
    kind: Open = 'round',
    c = DARK,
  ): this {
    let d = '';
    const step = (x1 - x0) / count;
    for (let i = 0; i < count; i++) d += openPath(x0 + step * (i + 0.5), y, w, h, kind);
    this.out += `<path d="${d}" fill="${c}" stroke="none"/>`;
    return this;
  }
  /** Battlements along a level line. */
  cren(x0: number, x1: number, y: number, s: number, c: string, kind: 'sq' | 'pt' = 'sq'): this {
    const m = Math.max(2, Math.round((x1 - x0 + s * 0.8) / (s * 1.8)));
    const step = (x1 - x0 - s) / (m - 1);
    let d = '';
    for (let i = 0; i < m; i++) {
      const x = x0 + step * i;
      d +=
        kind === 'sq'
          ? q`M${x} ${y}v${-s}h${s}v${s}z`
          : q`M${x} ${y}v${-s * 0.5}l${s / 2} ${-s * 0.8}l${s / 2} ${s * 0.8}v${s * 0.5}z`;
    }
    return this.p(d, c, 0.8);
  }
  /** Draws in another region's manner: a Norse boathouse stays Norse in any town. */
  as(set: ArtSetting, fn: () => void): this {
    const [was, style] = [this.set, this.s];
    this.set = set;
    this.s = SETTING_STYLE[set];
    fn();
    this.set = was;
    this.s = style;
    return this;
  }
  /** Size of a beast, tool or emblem: large on the tile, near life size on the card. */
  z(s: number): number {
    return this.fine ? s * 0.6 : s;
  }
  /** One thing on the tile, several on the card. */
  many(
    fn: (x: number, y: number) => void,
    x: number,
    y: number,
    more: readonly (readonly [number, number])[],
  ): this {
    if (this.fine) for (const [a, b] of more) fn(a, b);
    fn(x, y);
    return this;
  }
  /** Draws a group moved to (x, y) and scaled. */
  g(x: number, y: number, s: number, fn: () => void, flip = false): this {
    const [before, z] = [this.out, this.zoom];
    this.out = '';
    this.zoom = z * s;
    fn();
    const body = this.out;
    const ink = this.ink();
    const k = Math.round(s * 100) / 100;
    this.out = `${before}<g transform="translate(${n(x)} ${n(y)}) scale(${(flip ? -1 : 1) * k} ${k})" stroke-width="${ink}">${body}</g>`;
    this.zoom = z;
    return this;
  }
}
