/**
 * The drawing kit of the monument cards (Phase 19, W11): landscapes with light and distance, and
 * the building shapes every monument is put together from. Same pigments, ink line and people as
 * the event pictures, on a taller ground. Every function returns an SVG fragment. Display only.
 */
import { darken, f, lighten, mix } from '../portraits/color.ts';
import { INK, type Pen } from '../illustrations/pen.ts';
import { person, tree, type Ctx, type FigureOpts } from '../illustrations/kit.ts';
import type { TreeKind } from '../illustrations/settings.ts';

export const MW = 420;
export const MH = 250;
/** The painted area inside the frame. */
export const L = 11;
export const T = 11;
export const R = MW - 11;
export const B = MH - 11;

export { darken, f, INK, lighten, mix };

export interface Art {
  p: Pen;
  /** Region of the world: its people, trees and palette. */
  c: Ctx;
  r: () => number;
}

export type Pt = readonly [number, number];

export const rnd = (a: Art, lo: number, hi: number): number => lo + a.r() * (hi - lo);

/** A filled outline through points. */
export function poly(
  a: Art,
  pts: readonly Pt[],
  col: string,
  o: { line?: number | false; op?: number } = {},
): string {
  return a.p.shape(`M${pts.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`, col, o);
}

/** Fine strokes joining pairs of points. */
export function strokes(
  a: Art,
  segs: readonly (readonly [number, number, number, number])[],
  col: string,
  w = 0.5,
  op = 0.6,
): string {
  if (!segs.length) return '';
  return a.p.line(
    segs.map(([x1, y1, x2, y2]) => `M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}`).join(''),
    col,
    w,
    op,
  );
}

// ---------------------------------------------------------------------------
// Sky, light, distance

/** A painted sky: colours from the top down to the horizon at `y`. */
export function sky(a: Art, cols: readonly string[], y = B): string {
  const id = a.p.id('sky');
  a.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${cols
      .map((c, i) => `<stop offset="${f(i / (cols.length - 1))}" stop-color="${c}"/>`)
      .join('')}</linearGradient>`,
  );
  return `<rect x="${L}" y="${T}" width="${R - L}" height="${f(y - T)}" fill="url(#${id})"/><rect x="${L}" y="${f(y - 1)}" width="${R - L}" height="${f(B - y + 1)}" fill="${cols[cols.length - 1]}"/>`;
}

/** A soft round glow (sun behind haze, lamps, firelight). */
export function glow(a: Art, x: number, y: number, r: number, col: string, op = 0.8): string {
  const id = a.p.id('gl');
  a.p.defs.push(
    `<radialGradient id="${id}"><stop offset="0" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`,
  );
  return `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="url(#${id})"/>`;
}

export function sunDisc(a: Art, x: number, y: number, r: number, col = '#ffe9a8'): string {
  return (
    glow(a, x, y, r * 5, col, 0.75) +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${lighten(col, 0.4)}"/>`
  );
}

export function moon(a: Art, x: number, y: number, r: number): string {
  return (
    glow(a, x, y, r * 4, '#e8ecff', 0.5) +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="#f4f0dc"/><circle cx="${f(x - r * 0.25)}" cy="${f(y - r * 0.1)}" r="${f(r * 0.2)}" fill="#ddd6bc"/><circle cx="${f(x + r * 0.3)}" cy="${f(y + r * 0.3)}" r="${f(r * 0.14)}" fill="#ddd6bc"/>`
  );
}

export function stars(a: Art, n: number, yMax: number): string {
  let out = '';
  for (let i = 0; i < n; i++)
    out += `<circle cx="${f(rnd(a, L, R))}" cy="${f(rnd(a, T, yMax))}" r="${f(rnd(a, 0.3, 0.9))}" fill="#f8f2d8" opacity="${f(rnd(a, 0.4, 1))}"/>`;
  return out;
}

/** Long flat clouds. */
export function clouds(a: Art, y: number, n: number, col: string, op = 0.75, spread = 26): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = L + ((i + 0.2 + a.r() * 0.6) / n) * (R - L);
    const yy = y + rnd(a, -spread / 2, spread / 2);
    const w = rnd(a, 34, 74);
    out += `<path d="M${f(x - w)} ${f(yy)}q${f(w * 0.2)} -4 ${f(w * 0.42)} -3q${f(w * 0.12)} -8 ${f(w * 0.42)} -6q${f(w * 0.3)} -6 ${f(w * 0.5)} 3q${f(w * 0.4)} 0 ${f(w * 0.6)} 6z" fill="${col}" opacity="${op}"/>`;
  }
  return out;
}

/** A far line of hills without ink, paler the farther away. */
export function ridge(a: Art, y: number, col: string, amp: number, n = 5, line = false): string {
  const step = (R - L + 20) / n;
  let d = `M${L - 10} ${B}V${f(y + rnd(a, -amp, amp) * 0.3)}`;
  for (let i = 0; i < n; i++) {
    const x = L - 10 + i * step;
    const top = y - amp * rnd(a, 0.35, 1);
    d += `C${f(x + step * 0.3)} ${f(top)} ${f(x + step * 0.6)} ${f(top)} ${f(x + step)} ${f(y + rnd(a, -amp, amp) * 0.3)}`;
  }
  return a.p.shape(`${d}V${B}Z`, col, { line: line ? 0.5 : false });
}

/** Steep peaks, lit from the left; `snow` paints their tops. */
export function peaks(
  a: Art,
  y: number,
  col: string,
  list: readonly (readonly [x: number, h: number, w: number])[],
  snow = false,
): string {
  let out = '';
  for (const [x, h, w] of list) {
    const top: Pt = [x, y - h];
    out += poly(
      a,
      [[x - w, y], [x - w * 0.42, y - h * 0.52], top, [x + w * 0.5, y - h * 0.46], [x + w, y]],
      col,
      {
        line: false,
      },
    );
    out += poly(
      a,
      [top, [x + w * 0.5, y - h * 0.46], [x + w, y], [x + w * 0.2, y], [x - w * 0.06, y - h * 0.5]],
      darken(col, 0.16),
      { line: false },
    );
    if (snow)
      out += poly(
        a,
        [
          top,
          [x + w * 0.22, y - h * 0.75],
          [x + w * 0.1, y - h * 0.7],
          [x, y - h * 0.78],
          [x - w * 0.12, y - h * 0.7],
          [x - w * 0.19, y - h * 0.77],
        ],
        '#f6f4ee',
        { line: false },
      );
  }
  return out;
}

/** Ground from `y` to the bottom, with a few darker strokes of grass, sand or stone. */
export function ground(
  a: Art,
  y: number,
  col: string,
  marks: 'grass' | 'sand' | 'stone' | 'none' = 'grass',
): string {
  const id = a.p.id('gr');
  a.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lighten(col, 0.16)}"/><stop offset="1" stop-color="${darken(col, 0.3)}"/></linearGradient>`,
  );
  let out = `<path d="M${L} ${f(y)}Q${f((L + R) / 2)} ${f(y - 4)} ${R} ${f(y)}V${B}H${L}Z" fill="url(#${id})"/>`;
  if (marks === 'none') return out;
  const n = marks === 'sand' ? 14 : 34;
  let d = '';
  for (let i = 0; i < n; i++) {
    const t = a.r();
    const yy = y + 5 + t * (B - y - 7);
    const x = rnd(a, L + 6, R - 14);
    const k = 0.5 + t;
    d +=
      marks === 'grass'
        ? `M${f(x)} ${f(yy)}l${f(1 * k)} ${f(-4 * k)}m${f(1 * k)} ${f(4 * k)}l${f(1.6 * k)} ${f(-3 * k)}`
        : marks === 'sand'
          ? `M${f(x - 16 * k)} ${f(yy)}q${f(14 * k)} ${f(-3 * k)} ${f(30 * k)} 0`
          : `M${f(x)} ${f(yy)}h${f(7 * k)}l${f(1.5 * k)} ${f(1.6 * k)}`;
  }
  out += a.p.line(d, darken(col, 0.42), 0.6, 0.6);
  return out;
}

/** A road or paved way narrowing towards (x, y). */
export function way(
  a: Art,
  x: number,
  y: number,
  w: number,
  x2: number,
  w2: number,
  col: string,
): string {
  return (
    poly(
      a,
      [
        [x - w, y],
        [x + w, y],
        [x2 + w2, B],
        [x2 - w2, B],
      ],
      col,
      { line: false },
    ) +
    strokes(
      a,
      [
        [x - w, y, x2 - w2, B],
        [x + w, y, x2 + w2, B],
      ],
      darken(col, 0.45),
      0.6,
      0.7,
    )
  );
}

/** Water between two heights with glints; `mirror` = pale column of light at x. */
export function waters(a: Art, y0: number, y1: number, col: string, mirror?: number): string {
  const id = a.p.id('wa');
  a.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${lighten(col, 0.34)}"/><stop offset="1" stop-color="${darken(col, 0.28)}"/></linearGradient>`,
  );
  let out = `<rect x="${L}" y="${f(y0)}" width="${R - L}" height="${f(y1 - y0)}" fill="url(#${id})"/>`;
  let d = '';
  const rows = Math.max(1, Math.round((y1 - y0) / 6));
  for (let i = 0; i < rows; i++) {
    const t = (i + 0.5) / rows;
    const yy = y0 + t * (y1 - y0);
    for (let k = 0; k < 9; k++) {
      const x = rnd(a, L, R - 26);
      d += `M${f(x)} ${f(yy + rnd(a, -1.5, 1.5))}h${f(rnd(a, 5, 10) * (0.6 + t))}`;
    }
    if (mirror !== undefined)
      out += `<path d="M${f(mirror - 7 - t * 12)} ${f(yy)}h${f(14 + t * 24)}" stroke="#fff3cf" stroke-width="1.4" opacity="0.5" stroke-linecap="round"/>`;
  }
  return out + a.p.line(d, lighten(col, 0.6), 0.7, 0.6);
}

/** Turns a drawing upside down below `y`, pale and broken, as a reflection in still water. */
export function reflect(body: string, y: number, op = 0.32): string {
  return `<g transform="translate(0 ${f(2 * y)}) scale(1 -1)" opacity="${op}">${body.replace(/ id="[^"]*"/g, '')}</g>`;
}

/** Thin mist lying at a height. */
export function mist(a: Art, y: number, h: number, col = '#fff6e4', op = 0.5): string {
  const id = a.p.id('mi');
  a.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity="0"/><stop offset="0.5" stop-color="${col}" stop-opacity="${op}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient>`,
  );
  return `<rect x="${L}" y="${f(y - h / 2)}" width="${R - L}" height="${f(h)}" fill="url(#${id})"/>`;
}

// ---------------------------------------------------------------------------
// Building shapes. (x, y) is the middle of the foot; faces are lit from the left.

/**
 * A block seen a little from the right and above: front w × h, and a side going `d` back
 * to the right (d < 0: to the left).
 */
export function block(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  d: number,
  col: string,
  o: { top?: string; line?: number; rise?: number } = {},
): string {
  const [x0, x1] = [x - w / 2, x + w / 2];
  const up = Math.abs(d) * (o.rise ?? 0.34);
  const line = o.line ?? 0.5;
  const sx = d >= 0 ? x1 : x0;
  let out = '';
  if (d !== 0) {
    out += poly(
      a,
      [
        [sx, y],
        [sx + d, y - up],
        [sx + d, y - up - h],
        [sx, y - h],
      ],
      darken(col, d > 0 ? 0.26 : 0.1),
      { line },
    );
    out += poly(
      a,
      [
        [x0, y - h],
        [x1, y - h],
        [x1 + d, y - h - up],
        [x0 + d, y - h - up],
      ],
      o.top ?? lighten(col, 0.2),
      { line },
    );
  }
  return (
    out +
    poly(
      a,
      [
        [x0, y],
        [x1, y],
        [x1, y - h],
        [x0, y - h],
      ],
      col,
      { line },
    )
  );
}

/** Level joints of masonry on a front from x0 to x1. */
export function courses(
  a: Art,
  x0: number,
  x1: number,
  y: number,
  h: number,
  n: number,
  col: string,
  op = 0.35,
): string {
  return strokes(
    a,
    Array.from(
      { length: n },
      (_, i) => [x0, y - ((i + 1) / (n + 1)) * h, x1, y - ((i + 1) / (n + 1)) * h] as const,
    ),
    darken(col, 0.4),
    0.4,
    op,
  );
}

export type ArchKind = 'round' | 'point' | 'horse' | 'flat' | 'ogee';

/** One arched opening standing on y. */
export function archPath(
  x: number,
  y: number,
  w: number,
  h: number,
  kind: ArchKind = 'round',
): string {
  const r = w / 2;
  const s = y - h;
  switch (kind) {
    case 'flat':
      return `M${f(x - r)} ${f(y)}V${f(s)}H${f(x + r)}V${f(y)}Z`;
    case 'point':
      return `M${f(x - r)} ${f(y)}V${f(s + w * 0.72)}Q${f(x - r)} ${f(s + w * 0.2)} ${f(x)} ${f(s)}Q${f(x + r)} ${f(s + w * 0.2)} ${f(x + r)} ${f(s + w * 0.72)}V${f(y)}Z`;
    case 'ogee':
      return `M${f(x - r)} ${f(y)}V${f(s + w * 0.66)}C${f(x - r)} ${f(s + w * 0.2)} ${f(x - r * 0.2)} ${f(s + w * 0.3)} ${f(x)} ${f(s)}C${f(x + r * 0.2)} ${f(s + w * 0.3)} ${f(x + r)} ${f(s + w * 0.2)} ${f(x + r)} ${f(s + w * 0.66)}V${f(y)}Z`;
    case 'horse':
      return `M${f(x - r * 0.8)} ${f(y)}V${f(s + r * 1.5)}A${f(r)} ${f(r)} 0 1 1 ${f(x + r * 0.8)} ${f(s + r * 1.5)}V${f(y)}Z`;
    default:
      return `M${f(x - r)} ${f(y)}V${f(s + r)}A${f(r)} ${f(r)} 0 0 1 ${f(x + r)} ${f(s + r)}V${f(y)}Z`;
  }
}

/** A row of n arched openings across a width. */
export function arcade(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  o: { kind?: ArchKind; fill?: string; gap?: number; rim?: string } = {},
): string {
  const step = w / n;
  const ow = step * (1 - (o.gap ?? 0.36));
  let d = '';
  for (let i = 0; i < n; i++) d += archPath(x - w / 2 + step * (i + 0.5), y, ow, h, o.kind);
  return (
    `<path d="${d}" fill="${o.fill ?? '#3a2a22'}"/>` + (o.rim ? a.p.line(d, o.rim, 0.55, 0.9) : '')
  );
}

/** A round tower or drum: rx half width, h height; the ends are flattened circles. */
export function drum(
  a: Art,
  x: number,
  y: number,
  rx: number,
  h: number,
  col: string,
  o: { rxTop?: number; k?: number; top?: string; line?: number } = {},
): string {
  const k = o.k ?? 0.26;
  const rt = o.rxTop ?? rx;
  const id = a.p.id('dr');
  a.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${lighten(col, 0.1)}"/><stop offset="0.3" stop-color="${lighten(col, 0.26)}"/><stop offset="0.62" stop-color="${col}"/><stop offset="1" stop-color="${darken(col, 0.42)}"/></linearGradient>`,
  );
  const line = o.line ?? 0.5;
  return (
    `<path d="M${f(x - rx)} ${f(y)}A${f(rx)} ${f(rx * k)} 0 0 0 ${f(x + rx)} ${f(y)}L${f(x + rt)} ${f(y - h)}A${f(rt)} ${f(rt * k)} 0 0 1 ${f(x - rt)} ${f(y - h)}Z" fill="url(#${id})" stroke="${INK}" stroke-width="${line}" stroke-linejoin="round"/>` +
    `<ellipse cx="${f(x)}" cy="${f(y - h)}" rx="${f(rt)}" ry="${f(rt * k)}" fill="${o.top ?? lighten(col, 0.22)}" stroke="${INK}" stroke-width="${line}"/>`
  );
}

export type DomeKind = 'half' | 'low' | 'tall' | 'onion' | 'bell' | 'ribbed' | 'cone';

/** A dome on a level line at y: r half width, h height. */
export function cupola(
  a: Art,
  x: number,
  y: number,
  r: number,
  h: number,
  col: string,
  kind: DomeKind = 'half',
  o: { finial?: string | false; ribs?: number } = {},
): string {
  const id = a.p.id('cu');
  a.p.defs.push(
    `<radialGradient id="${id}" cx="0.34" cy="0.34" r="0.8"><stop offset="0" stop-color="${lighten(col, 0.42)}"/><stop offset="0.5" stop-color="${col}"/><stop offset="1" stop-color="${darken(col, 0.45)}"/></radialGradient>`,
  );
  const top = y - h;
  const d =
    kind === 'onion'
      ? `M${f(x - r * 0.72)} ${f(y)}C${f(x - r * 1.5)} ${f(y - h * 0.38)} ${f(x - r * 0.42)} ${f(y - h * 0.62)} ${f(x)} ${f(top)}C${f(x + r * 0.42)} ${f(y - h * 0.62)} ${f(x + r * 1.5)} ${f(y - h * 0.38)} ${f(x + r * 0.72)} ${f(y)}Z`
      : kind === 'bell'
        ? `M${f(x - r)} ${f(y)}C${f(x - r * 0.86)} ${f(y - h * 0.24)} ${f(x - r * 0.72)} ${f(y - h * 0.5)} ${f(x - r * 0.42)} ${f(y - h * 0.62)}Q${f(x - r * 0.12)} ${f(y - h * 0.72)} ${f(x)} ${f(top)}Q${f(x + r * 0.12)} ${f(y - h * 0.72)} ${f(x + r * 0.42)} ${f(y - h * 0.62)}C${f(x + r * 0.72)} ${f(y - h * 0.5)} ${f(x + r * 0.86)} ${f(y - h * 0.24)} ${f(x + r)} ${f(y)}Z`
        : kind === 'cone'
          ? `M${f(x - r)} ${f(y)}L${f(x)} ${f(top)}L${f(x + r)} ${f(y)}Q${f(x)} ${f(y + r * 0.26)} ${f(x - r)} ${f(y)}Z`
          : kind === 'tall'
            ? `M${f(x - r)} ${f(y)}C${f(x - r)} ${f(y - h * 0.66)} ${f(x - r * 0.42)} ${f(y - h * 0.86)} ${f(x)} ${f(top)}C${f(x + r * 0.42)} ${f(y - h * 0.86)} ${f(x + r)} ${f(y - h * 0.66)} ${f(x + r)} ${f(y)}Q${f(x)} ${f(y + r * 0.2)} ${f(x - r)} ${f(y)}Z`
            : `M${f(x - r)} ${f(y)}C${f(x - r)} ${f(y - h * 0.62)} ${f(x - r * 0.6)} ${f(top)} ${f(x)} ${f(top)}C${f(x + r * 0.6)} ${f(top)} ${f(x + r)} ${f(y - h * 0.62)} ${f(x + r)} ${f(y)}Q${f(x)} ${f(y + r * 0.2)} ${f(x - r)} ${f(y)}Z`;
  let out = `<path d="${d}" fill="url(#${id})" stroke="${INK}" stroke-width="0.55" stroke-linejoin="round"/>`;
  const ribs = o.ribs ?? (kind === 'ribbed' ? 5 : 0);
  let rd = '';
  for (let i = 1; i <= ribs; i++) {
    const t = (i / (ribs + 1)) * 2 - 1;
    rd += `M${f(x + t * r)} ${f(y + (1 - t * t) * r * 0.1)}Q${f(x + t * r * 0.96)} ${f(y - h * 0.62)} ${f(x)} ${f(top)}`;
  }
  if (rd) out += a.p.line(rd, darken(col, 0.4), 0.45, 0.7);
  if (o.finial !== false)
    out += a.p.line(`M${f(x)} ${f(top)}v${f(-Math.max(3, h * 0.16))}`, o.finial ?? '#c9a24a', 0.9);
  return out;
}

/** A gable roof over a front w wide: ridge along the front (`side`) or towards the viewer. */
export function gableRoof(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  d: number,
  col: string,
  facing: 'front' | 'side' = 'front',
): string {
  const up = Math.abs(d) * 0.34;
  if (facing === 'side') {
    const pts: Pt[] = [
      [x - w / 2, y],
      [x + w / 2, y],
      [x + w / 2 + d * 0.5, y - h - up * 0.5],
      [x - w / 2 + d * 0.5, y - h - up * 0.5],
    ];
    const lines = Array.from({ length: Math.round(w / 5) }, (_, i) => {
      const t = (i + 0.5) / Math.round(w / 5);
      return [x - w / 2 + t * w, y, x - w / 2 + d * 0.5 + t * w, y - h - up * 0.5] as const;
    });
    return (
      poly(
        a,
        [
          [x + w / 2, y],
          [x + w / 2 + d, y - up],
          [x + w / 2 + d * 0.5, y - h - up * 0.5],
        ],
        darken(col, 0.4),
      ) +
      poly(a, pts, col) +
      strokes(a, lines, darken(col, 0.4), 0.4, 0.5)
    );
  }
  return (
    poly(
      a,
      [
        [x, y - h],
        [x + d, y - h - up],
        [x + w / 2 + d, y - up],
        [x + w / 2, y],
      ],
      darken(col, 0.12),
    ) +
    strokes(
      a,
      Array.from(
        { length: Math.max(2, Math.round(Math.abs(d) / 5)) },
        (_, i, arr = Math.max(2, Math.round(Math.abs(d) / 5))) => {
          const t = (i + 0.5) / arr;
          return [x + d * t, y - h - up * t, x + w / 2 + d * t, y - up * t] as const;
        },
      ),
      darken(col, 0.45),
      0.4,
      0.5,
    )
  );
}

/** A front with a pointed gable (the wall under a `front` gable roof). */
export function gableFront(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  peak: number,
  col: string,
): string {
  return poly(
    a,
    [
      [x - w / 2, y],
      [x + w / 2, y],
      [x + w / 2, y - h],
      [x, y - h - peak],
      [x - w / 2, y - h],
    ],
    col,
  );
}

/**
 * An East Asian roof: broad eaves that curl up at the ends, a ridge with end ornaments and rows
 * of round tiles. w is the width at the eaves; `hip` gives sloping ends.
 */
export function eaves(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  o: { curl?: number; ridge?: number; trim?: string; ends?: boolean } = {},
): string {
  const curl = o.curl ?? 4;
  const rw = (o.ridge ?? 0.56) * w;
  const d = `M${f(x - w / 2)} ${f(y - curl)}Q${f(x - w * 0.36)} ${f(y + 0.5)} ${f(x)} ${f(y + 0.5)}Q${f(x + w * 0.36)} ${f(y + 0.5)} ${f(x + w / 2)} ${f(y - curl)}Q${f(x + rw / 2 + (w - rw) * 0.14)} ${f(y - h * 0.5)} ${f(x + rw / 2)} ${f(y - h)}H${f(x - rw / 2)}Q${f(x - rw / 2 - (w - rw) * 0.14)} ${f(y - h * 0.5)} ${f(x - w / 2)} ${f(y - curl)}Z`;
  let out = a.p.shape(d, col, { line: 0.5 });
  const n = Math.max(5, Math.round(w / 4.4));
  let lines = '';
  for (let i = 1; i < n; i++) {
    const t = i / n - 0.5;
    const drop = Math.abs(t) > 0.32 ? ((Math.abs(t) - 0.32) / 0.18) ** 2 * curl : 0;
    lines += `M${f(x + t * w)} ${f(y - drop)}Q${f(x + t * (rw + (w - rw) * 0.36))} ${f(y - h * 0.52)} ${f(x + t * rw)} ${f(y - h)}`;
  }
  out += a.p.line(lines, darken(col, 0.42), 0.4, 0.6);
  out += a.p.line(
    `M${f(x - rw / 2)} ${f(y - h)}H${f(x + rw / 2)}`,
    o.trim ?? lighten(col, 0.3),
    1.3,
  );
  if (o.ends !== false)
    out += a.p.line(
      `M${f(x - rw / 2)} ${f(y - h)}q-1.6 -1 -1.2 -3.4M${f(x + rw / 2)} ${f(y - h)}q1.6 -1 1.2 -3.4`,
      o.trim ?? lighten(col, 0.3),
      1.2,
    );
  return out;
}

/** n columns between x0 and x1. */
export function columns(
  a: Art,
  x0: number,
  x1: number,
  y: number,
  h: number,
  n: number,
  w: number,
  col: string,
  cap = true,
): string {
  let out = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * i) / Math.max(1, n - 1);
    out += poly(
      a,
      [
        [x - w / 2, y],
        [x + w / 2, y],
        [x + w * 0.42, y - h],
        [x - w * 0.42, y - h],
      ],
      col,
      { line: 0.35 },
    );
    if (cap)
      out += `<rect x="${f(x - w * 0.75)}" y="${f(y - h - w * 0.4)}" width="${f(w * 1.5)}" height="${f(w * 0.5)}" fill="${lighten(col, 0.2)}" stroke="${INK}" stroke-width="0.3"/>`;
  }
  return out;
}

/** Steps up to y, narrowing: n of them, w wide at the foot. */
export function steps(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  col: string,
  narrow = 0.8,
): string {
  const top = w * narrow;
  const lines: (readonly [number, number, number, number])[] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const ww = w + (top - w) * t;
    lines.push([x - ww / 2, y - h * t, x + ww / 2, y - h * t]);
  }
  return (
    poly(
      a,
      [
        [x - w / 2, y],
        [x + w / 2, y],
        [x + top / 2, y - h],
        [x - top / 2, y - h],
      ],
      col,
    ) + strokes(a, lines, darken(col, 0.45), 0.5, 0.75)
  );
}

/** A stepped pyramid seen from a corner: two faces, n steps. */
export function stepped(
  a: Art,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  col: string,
  o: { top?: number; turn?: number } = {},
): string {
  const topK = o.top ?? 0.24;
  const turn = o.turn ?? 0.62;
  let out = '';
  for (let i = 0; i < n; i++) {
    const k = 1 - (i / n) * (1 - topK);
    const wl = w * k * turn;
    const wr = w * k * (1 - turn);
    const y0 = y - (h * i) / n;
    const hh = h / n;
    const mid = x + w * (turn - 0.5);
    const lift = 0.16;
    const back = y0 - hh;
    out += poly(
      a,
      [
        [mid, back],
        [mid + wr, back - wr * lift * 1.5],
        [mid + wr - wl, back - wr * lift * 1.5 - wl * lift],
        [mid - wl, back - wl * lift],
      ],
      lighten(col, 0.26),
      { line: 0.35 },
    );
    out += poly(
      a,
      [
        [mid - wl, y0 - wl * lift],
        [mid, y0],
        [mid, back],
        [mid - wl, back - wl * lift],
      ],
      col,
      { line: 0.45 },
    );
    out += poly(
      a,
      [
        [mid, y0],
        [mid + wr, y0 - wr * lift * 1.5],
        [mid + wr, back - wr * lift * 1.5],
        [mid, back],
      ],
      darken(col, 0.3),
      { line: 0.45 },
    );
  }
  return out;
}

/** Battlements along the top of a wall. */
export function merlons(
  a: Art,
  x0: number,
  x1: number,
  y: number,
  size: number,
  col: string,
  kind: 'square' | 'point' = 'square',
): string {
  const n = Math.max(2, Math.round((x1 - x0) / (size * 1.9)));
  const step = (x1 - x0) / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + step * i;
    d +=
      kind === 'square'
        ? `M${f(x)} ${f(y)}v${f(-size)}h${f(step * 0.55)}v${f(size)}Z`
        : `M${f(x)} ${f(y)}v${f(-size * 0.6)}l${f(step * 0.3)} ${f(-size * 0.6)}l${f(step * 0.3)} ${f(size * 0.6)}v${f(size * 0.6)}Z`;
  }
  return a.p.shape(d, col, { line: 0.4 });
}

/** A long shadow on the ground to the right of a building. */
export function shadow(a: Art, x: number, y: number, w: number, len: number, op = 0.26): string {
  void a;
  return `<path d="M${f(x - w / 2)} ${f(y)}H${f(x + w / 2)}L${f(x + w / 2 + len)} ${f(y + len * 0.16)}L${f(x - w / 2 + len * 0.8)} ${f(y + len * 0.2)}Z" fill="#1c1206" opacity="${op}"/>`;
}

// ---------------------------------------------------------------------------
// Life

/** People of the region, each [x, y, height, number, pose…]. */
export function folk(
  a: Art,
  list: readonly (readonly [x: number, y: number, h: number, i: number, o?: Partial<FigureOpts>])[],
): string {
  return [...list]
    .sort((p, q) => p[1] - q[1])
    .map(([x, y, h, i, o]) => person(a.c, x, y, h, i, o))
    .join('');
}

export function grove(
  a: Art,
  list: readonly (readonly [x: number, y: number, h: number, kind?: TreeKind, col?: string])[],
): string {
  return [...list]
    .sort((p, q) => p[1] - q[1])
    .map(([x, y, h, k, col]) => tree(a.c, x, y, h, k, col))
    .join('');
}

/** A mass of leaves along a line: far woods or bushes in front. */
export function thicket(a: Art, x0: number, x1: number, y: number, h: number, col: string): string {
  let out = '';
  const n = Math.max(3, Math.round((x1 - x0) / (h * 0.7)));
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n + rnd(a, -h * 0.2, h * 0.2);
    const r = h * rnd(a, 0.42, 0.66);
    const c = mix(col, a.r() > 0.5 ? '#20301c' : '#a8b060', 0.16);
    out += `<circle cx="${f(x)}" cy="${f(y - r * 0.7)}" r="${f(r)}" fill="${c}"/><circle cx="${f(x - r * 0.3)}" cy="${f(y - r * 1.05)}" r="${f(r * 0.42)}" fill="${lighten(c, 0.2)}" opacity="0.7"/>`;
  }
  return out;
}
