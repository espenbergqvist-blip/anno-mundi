/**
 * Extra props and views for the second set of event scenes (Phase 19, W13): close figures with
 * faces, figures seen from behind, interiors, work gear, small boats, light and weather. Built on
 * kit.ts and buildings.ts; every function returns an SVG fragment in the 420 × 200 picture space.
 */
import { d, darken, f, lighten } from '../portraits/color.ts';
import { arch, horseshoe, house } from './buildings.ts';
import {
  GOLD,
  INK,
  X0,
  X1,
  Y0,
  Y1,
  figure,
  hills,
  horse,
  mountains,
  person,
  rr,
  sky,
  tent,
  tree,
  yurt,
  type Ctx,
  type FigureOpts,
} from './kit.ts';

export const HORSE_COLS = ['#8a5a34', '#5a3a26', '#c9b8a0', '#3a2a22', '#a07a4a'] as const;
export const WOOD = '#7a5232';
export const WOOD_DARK = '#5a3e22';
export const PAPER = '#f2ece0';
export const STONE = '#cfc3a8';

// ---------------------------------------------------------------------------
// Short forms

/** A filled shape. */
export const S = (c: Ctx, path: string, col: string, line: number | false = 0.55): string =>
  c.p.shape(path, col, { line });
/** A stroked line. */
export const ln = (c: Ctx, path: string, col: string, w = 0.7, op = 1): string =>
  c.p.line(path, col, w, op);
/** A rectangle from its top left corner. */
export const box = (
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  line: number | false = 0.5,
): string => S(c, d`M${x} ${y} H${x + w} V${y + h} H${x} Z`, col, line);
/** A closed polygon through x, y pairs. */
export function poly(c: Ctx, col: string, pts: readonly number[], line: number | false = 0.55) {
  let path = '';
  for (let i = 0; i + 1 < pts.length; i += 2)
    path += `${i ? 'L' : 'M'}${f(pts[i]!)} ${f(pts[i + 1]!)} `;
  return S(c, `${path}Z`, col, line);
}
export const dot = (x: number, y: number, r: number, col: string, line = 0.4): string =>
  `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}" stroke="${INK}" stroke-width="${line}"/>`;
export const oval = (
  c: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  col: string,
  line: number | false = 0.5,
): string =>
  S(
    c,
    d`M${x - rx} ${y} A${rx} ${ry} 0 0 1 ${x + rx} ${y} A${rx} ${ry} 0 0 1 ${x - rx} ${y} Z`,
    col,
    line,
  );
/** Repeat a drawing n times. */
export function times(n: number, fn: (i: number) => string): string {
  let out = '';
  for (let i = 0; i < n; i++) out += fn(i);
  return out;
}
export const cloth = (c: Ctx, i: number): string => c.s.cloth[i % c.s.cloth.length]!;

// ---------------------------------------------------------------------------
// What a region has

/** Horses, oxen and wheels were not used in the Americas or Polynesia before contact. */
export const hasHorses = (c: Ctx): boolean =>
  c.setting !== 'mesoamerica' && c.setting !== 'andes' && c.setting !== 'polynesia';

/** The robe of the region's own clergy or monks, plain in every faith. */
export const PLAIN_ROBE = { cloth: '#6a5a48', trim: '#4a3e32' };
export const SAFFRON = { cloth: '#b0603a', trim: '#c9803a', head: 'hair' as const };

// ---------------------------------------------------------------------------
// Land

/** Sky, a distant line of hills or peaks, a nearer hill, and level ground from `y` down. */
export function view(
  c: Ctx,
  y: number,
  o: { peaks?: number; snow?: boolean; ground?: string; far?: string; amp?: number } = {},
): string {
  let out = sky(c);
  if (o.peaks) {
    out += o.snow
      ? snowPeaks(c, y, o.far ?? c.s.far, 5, o.peaks)
      : mountains(c, y, o.far ?? c.s.far, 5, o.peaks);
  } else out += hills(c, y - 8, o.far ?? c.s.far, { bumps: 3, amp: o.amp ?? 14, strata: false });
  return out + ground(c, y, o.ground ?? c.s.earth);
}

/** Rocky peaks with snow lying on each summit. */
export function snowPeaks(c: Ctx, y: number, col: string, count = 5, height = 60): string {
  const span = (X1 - X0) / count;
  // The foot of the range, so no sky shows between it and the nearer ground.
  const foot = c.p.shape(d`M${X0} ${y - 1} H${X1} V${y + 46} H${X0} Z`, col, { line: false });
  return (
    foot +
    times(count, (i) => {
      const x = X0 + span * (i + 0.5) + rr(c, -span * 0.2, span * 0.2);
      const h = height * (0.68 + c.r() * 0.4);
      const w = span * (0.72 + c.r() * 0.3);
      const t = y - h;
      return (
        S(
          c,
          d`M${x - w} ${y} L${x - w * 0.55} ${y - h * 0.5} L${x - w * 0.4} ${y - h * 0.55} L${x - w * 0.12} ${t + 4} L${x} ${t} L${x + w * 0.14} ${t + 5} L${x + w * 0.36} ${y - h * 0.6} L${x + w * 0.52} ${y - h * 0.5} L${x + w} ${y} Z`,
          i % 2 ? col : lighten(col, 0.1),
          0.7,
        ) +
        S(
          c,
          d`M${x - w * 0.31} ${y - h * 0.7} L${x - w * 0.12} ${t + 4} L${x} ${t} L${x + w * 0.14} ${t + 5} L${x + w * 0.29} ${y - h * 0.69} L${x + w * 0.16} ${y - h * 0.74} L${x + w * 0.06} ${y - h * 0.62} L${x - w * 0.06} ${y - h * 0.75} L${x - w * 0.17} ${y - h * 0.64} Z`,
          '#f4f1ea',
          0.5,
        ) +
        ln(
          c,
          d`M${x - w * 0.3} ${y - h * 0.3} L${x - w * 0.05} ${y - h * 0.42} L${x + w * 0.25} ${y - h * 0.28}`,
          darken(col, 0.3),
          0.6,
          0.7,
        )
      );
    })
  );
}

/** One even colour with an outline: ground or water that patches can be laid on unseen. */
export const even = (c: Ctx, path: string, col: string, line = 0.6): string =>
  c.p.shape(path, col, { line: false }) + ln(c, path, INK, line);

/** Level ground with a gently uneven edge. */
export function ground(c: Ctx, y: number, col = c.s.earth): string {
  return S(
    c,
    d`M${X0 - 2} ${y + 2} Q110 ${y - 4} 210 ${y} Q310 ${y + 4} ${X1 + 2} ${y - 1} V${Y1 + 2} H${X0 - 2} Z`,
    col,
    0.6,
  );
}

/** Tufts of grass over a field, so wide ground is not empty. */
export function tufts(c: Ctx, y0: number, y1: number, n: number, col = darken(c.s.earth, 0.3)) {
  let path = '';
  for (let i = 0; i < n; i++) {
    const x = rr(c, X0 + 4, X1 - 4);
    const y = rr(c, y0, y1);
    path += d`M${x - 2} ${y - 3} L${x} ${y} L${x + 1} ${y - 4} M${x} ${y} L${x + 3} ${y - 2}` + ' ';
  }
  return ln(c, path, col, 0.6, 0.7);
}

/** A great spreading tree: a thick trunk and a crown of overlapping leaf masses. */
export function greatTree(c: Ctx, x: number, y: number, s: number, leaf = '#3f6b32'): string {
  let out = S(
    c,
    d`M${x - s * 0.16} ${y} Q${x - s * 0.06} ${y - s * 0.2} ${x - s * 0.08} ${y - s * 0.6} H${x + s * 0.08} Q${x + s * 0.06} ${y - s * 0.2} ${x + s * 0.18} ${y} Q${x} ${y - s * 0.05} ${x - s * 0.16} ${y} Z`,
    '#6a4a2a',
    0.6,
  );
  out += ln(
    c,
    d`M${x} ${y - s * 0.5} L${x - s * 0.34} ${y - s * 0.8} M${x} ${y - s * 0.5} L${x + s * 0.36} ${y - s * 0.82}`,
    '#6a4a2a',
    s * 0.05,
  );
  const mass = [
    [-0.55, 0.72, 0.26],
    [0.56, 0.74, 0.26],
    [-0.3, 0.92, 0.28],
    [0.3, 0.94, 0.28],
    [0, 1.02, 0.28],
    [-0.02, 0.76, 0.26],
    [-0.32, 0.68, 0.2],
    [0.32, 0.68, 0.2],
  ] as const;
  mass.forEach(([dx, dy, r], i) => {
    const cx = x + dx * s;
    const cy = y - dy * s;
    const col = i % 2 ? lighten(leaf, 0.1) : leaf;
    out += `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(r * s)}" ry="${f(r * s * 0.72)}" fill="${c.p.fill(col, 'rad')}" stroke="${INK}" stroke-width="0.5"/>`;
    out += ln(
      c,
      times(
        3,
        (k) =>
          d`M${cx - r * s * 0.5 + k * r * s * 0.34} ${cy - r * s * (0.1 + (k % 2) * 0.24)} q${r * s * 0.12} ${-r * s * 0.12} ${r * s * 0.24} 0` +
          ' ',
      ),
      lighten(leaf, 0.35),
      0.6,
      0.8,
    );
  });
  return out;
}

/** Tall reeds at a bank. */
export function reeds(c: Ctx, x: number, y: number, h: number, n = 6, col = '#5a7a3a'): string {
  let path = '';
  let heads = '';
  for (let i = 0; i < n; i++) {
    const xx = x + i * h * 0.16;
    const lean = (i - n / 2) * h * 0.05;
    const top = y - h * (0.7 + ((i * 37) % 10) / 30);
    path += d`M${xx} ${y} Q${xx} ${y - h * 0.4} ${xx + lean} ${top}` + ' ';
    heads += d`M${xx + lean} ${top + h * 0.02} V${top - h * 0.14}` + ' ';
  }
  return ln(c, path, col, 1) + ln(c, heads, '#7a5232', 1.8);
}

/** Bamboo: tall jointed stems with leaves near the top. */
export function bamboo(c: Ctx, x: number, y: number, h: number, w = 5, col = '#6f8f4a'): string {
  let out = box(c, x - w / 2, y - h, w, h, col, 0.5);
  for (let k = 1; k * 22 < h; k++)
    out += ln(c, d`M${x - w / 2 - 0.6} ${y - k * 22} H${x + w / 2 + 0.6}`, darken(col, 0.4), 1);
  for (const [dx, dy, s] of [
    [10, 0.86, 1],
    [-12, 0.74, 1],
    [13, 0.6, 0.8],
  ] as const) {
    const ly = y - h * dy;
    const e = x + dx * 1.8;
    out += S(
      c,
      d`M${x} ${ly} Q${x + dx} ${ly - 7 * s} ${e} ${ly + 5} Q${x + dx} ${ly + 1} ${x} ${ly} Z`,
      '#4f7a3a',
      0.4,
    );
  }
  return out;
}

export function rock(c: Ctx, x: number, y: number, s: number, col = '#a89c88'): string {
  return (
    poly(c, col, [
      x - s * 0.6,
      y,
      x - s * 0.5,
      y - s * 0.34,
      x - s * 0.12,
      y - s * 0.55,
      x + s * 0.3,
      y - s * 0.42,
      x + s * 0.6,
      y,
    ]) +
    ln(
      c,
      d`M${x - s * 0.12} ${y - s * 0.52} L${x + s * 0.02} ${y - s * 0.2} L${x + s * 0.3} ${y - s * 0.1}`,
      darken(col, 0.3),
      0.6,
      0.8,
    )
  );
}

// ---------------------------------------------------------------------------
// People, close and from behind

/** A larger figure with a simple face, for near views. */
export function near(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  i: number,
  o: Partial<FigureOpts> = {},
): string {
  const top = o.pose === 'sit' ? y - h * 0.56 : y - h * 0.74;
  const r = h * 0.1;
  const hy = top - r * 0.95;
  const dir = o.flip ? -1 : 1;
  const ex = x + dir * r * 0.24;
  const eye = Math.max(0.55, r * 0.09);
  const at = (dx: number, dy: number) => d`${ex + dx * r} ${hy + dy * r}`;
  return (
    person(c, x, y, h, i, o) +
    `<circle cx="${f(ex - r * 0.32)}" cy="${f(hy + r * 0.08)}" r="${f(eye)}" fill="${INK}"/>` +
    `<circle cx="${f(ex + r * 0.32)}" cy="${f(hy + r * 0.08)}" r="${f(eye)}" fill="${INK}"/>` +
    ln(
      c,
      `M${at(-0.5, -0.12)} L${at(-0.16, -0.16)} M${at(0.16, -0.16)} L${at(0.5, -0.12)} M${at(0, 0.1)} L${at(dir * 0.12, 0.34)} L${at(0, 0.38)} M${at(-0.2, 0.6)} Q${at(0, 0.66)} ${at(0.2, 0.6)}`,
      INK,
      Math.max(0.35, r * 0.055),
      0.75,
    )
  );
}

/** A figure seen from behind: the face is covered by hair or by the head-dress. */
export function back(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  i: number,
  o: Partial<FigureOpts> = {},
): string {
  const head = o.head ?? c.s.head;
  const top = o.pose === 'sit' ? y - h * 0.56 : y - h * 0.74;
  const r = h * 0.1;
  const hy = top - r * 0.95;
  const covered = head === 'hood' || head === 'veil';
  const col = covered
    ? (o.trim ?? cloth(c, i + 2))
    : head === 'turban'
      ? '#e6dfce'
      : head === 'helmet'
        ? '#8e949b'
        : '#2a1d14';
  const cover = covered
    ? `<circle cx="${f(x)}" cy="${f(hy)}" r="${f(r * 1.06)}" fill="${col}"/>`
    : `<path d="${d`M${x - r * 1.03} ${hy - r * 0.2} A${r * 1.03} ${r * 1.08} 0 0 0 ${x + r * 1.03} ${hy - r * 0.2} Z`}" fill="${col}" stroke="${INK}" stroke-width="0.4"/>`;
  return (
    person(c, x, y, h, i, { ...o, head }) +
    cover +
    ln(c, d`M${x} ${top + h * 0.03} V${y - h * 0.06}`, INK, 0.5, 0.35)
  );
}

/** A row of people seen from behind, with small differences in height. */
export function backs(
  c: Ctx,
  x0: number,
  x1: number,
  y: number,
  h: number,
  o: Partial<FigureOpts> = {},
): string {
  let out = '';
  const step = h * 0.46;
  let i = 0;
  for (let x = x0; x <= x1; x += step) {
    out += back(c, x + rr(c, -2, 2), y + rr(c, -1, 2), h * (0.94 + c.r() * 0.12), i, {
      head: i % 3 === 2 ? c.s.headF : c.s.head,
      ...o,
    });
    i++;
  }
  return out;
}

/** A mounted figure of the scene's setting. */
export function rider(
  c: Ctx,
  x: number,
  y: number,
  s: number,
  i: number,
  o: {
    flip?: boolean;
    lance?: boolean;
    flag?: string;
    cloth?: string;
    head?: FigureOpts['head'];
  } = {},
): string {
  return horse(c.p, x, y, s, HORSE_COLS[i % HORSE_COLS.length]!, {
    rider: {
      cloth: cloth(c, i),
      skin: c.s.skin[i % c.s.skin.length]!,
      head: o.head ?? c.s.soldierHead,
      trim: cloth(c, i + 2),
    },
    ...(o.flip ? { flip: true } : {}),
    ...(o.lance ? { lance: true } : {}),
    ...(o.flag ? { flag: o.flag } : {}),
    ...(o.cloth ? { cloth: o.cloth } : {}),
  });
}

/** Someone digging or hoeing: bent tool handle down to the ground. */
export function digger(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  i: number,
  flip = false,
  o: Partial<FigureOpts> = {},
): string {
  const k = flip ? -1 : 1;
  return (
    ln(
      c,
      d`M${x + k * h * 0.12} ${y - h * 0.62} L${x + k * h * 0.46} ${y}`,
      WOOD_DARK,
      Math.max(0.9, h * 0.035),
    ) +
    person(c, x, y, h, i, { pose: 'offer', flip, ...o }) +
    S(
      c,
      d`M${x + k * h * 0.4} ${y - h * 0.08} L${x + k * h * 0.52} ${y - h * 0.04} L${x + k * h * 0.5} ${y + h * 0.05} L${x + k * h * 0.38} ${y + h * 0.02} Z`,
      '#8e949b',
      0.4,
    )
  );
}

/** Two people with a load on a pole between them. */
export function poleLoad(c: Ctx, x: number, y: number, h: number, i: number, load: string): string {
  const w = h * 1.15;
  return (
    person(c, x, y, h, i, { pose: 'stand', head: c.s.head }) +
    person(c, x + w, y, h, i + 1, { pose: 'stand', head: c.s.head }) +
    ln(c, d`M${x - h * 0.16} ${y - h * 0.7} H${x + w + h * 0.16}`, WOOD, Math.max(1, h * 0.05)) +
    ln(c, d`M${x + w / 2} ${y - h * 0.7} V${y - h * 0.5}`, WOOD_DARK, 0.7) +
    S(
      c,
      d`M${x + w * 0.32} ${y - h * 0.52} H${x + w * 0.68} L${x + w * 0.62} ${y - h * 0.24} H${x + w * 0.38} Z`,
      load,
      0.5,
    )
  );
}

// ---------------------------------------------------------------------------
// Interiors

/** A floor in perspective, tiles running to a point behind the middle. */
export function floor(c: Ctx, y: number, col: string, vx = 210): string {
  let out = S(c, d`M${X0} ${y} H${X1} V${Y1} H${X0} Z`, col, 0.6);
  let path = '';
  for (let k = -9; k <= 9; k++) path += d`M${vx + k * 23} ${y} L${vx + k * 46} ${Y1}` + ' ';
  for (const t of [0.22, 0.52]) path += d`M${X0} ${y + (Y1 - y) * t} H${X1}` + ' ';
  out += ln(c, path, darken(col, 0.3), 0.5, 0.55);
  return out;
}

/** An opening in the setting's own style; (x, y) bottom centre, w half-width. */
export function bay(c: Ctx, x: number, y: number, w: number, h: number, col: string): string {
  const a = c.s.arch;
  if (a === 'islamic') return horseshoe(c, x, y, w, h, col);
  if (
    a === 'romanesque' ||
    a === 'byzantine' ||
    a === 'georgian' ||
    a === 'nubian' ||
    a === 'wood_north'
  )
    return arch(c, x, y, w, h, col);
  if (a === 'indic' || a === 'khmer')
    return S(
      c,
      d`M${x - w} ${y} V${y - h + w * 0.6} H${x - w * 0.66} V${y - h + w * 0.28} H${x - w * 0.34} V${y - h} H${x + w * 0.34} V${y - h + w * 0.28} H${x + w * 0.66} V${y - h + w * 0.6} H${x + w} V${y} Z`,
      col,
      0.4,
    );
  if (a === 'meso' || a === 'andes')
    return poly(c, col, [x - w, y, x - w * 0.8, y - h, x + w * 0.8, y - h, x + w, y], 0.4);
  return box(c, x - w, y - h, w * 2, h, col, 0.4);
}

export function lamp(c: Ctx, x: number, y0: number, y: number, s = 6): string {
  return (
    ln(c, d`M${x} ${y0} V${y - s}`, INK, 0.6) +
    `<circle cx="${f(x)}" cy="${f(y)}" r="${f(s * 1.9)}" fill="#ffe9a8" opacity="0.28"/>` +
    S(
      c,
      d`M${x - s * 0.7} ${y - s} H${x + s * 0.7} L${x + s} ${y} Q${x} ${y + s * 1.2} ${x - s} ${y} Z`,
      '#e8b84a',
      0.45,
    )
  );
}

export function table(c: Ctx, x: number, y: number, w: number, h: number, col = WOOD): string {
  return (
    ln(
      c,
      d`M${x + 6} ${y + 4} V${y + h} M${x + w - 6} ${y + 4} V${y + h}`,
      darken(col, 0.25),
      2.2,
    ) + box(c, x, y, w, 5, col)
  );
}

/** A carpet lying on the floor in perspective. */
export function carpet(c: Ctx, x: number, y: number, w: number, h: number, col: string): string {
  const s = h * 0.7;
  let out = poly(c, col, [x + s, y, x + w - s, y, x + w, y + h, x, y + h]);
  out += ln(
    c,
    d`M${x + s + 5} ${y + 3} H${x + w - s - 5} L${x + w - 9} ${y + h - 3} H${x + 9} Z`,
    GOLD,
    0.8,
    0.9,
  );
  out += times(5, (i) => {
    const cx = x + (w * (i + 1)) / 6;
    return S(
      c,
      d`M${cx} ${y + h * 0.3} L${cx + 5} ${y + h * 0.5} L${cx} ${y + h * 0.7} L${cx - 5} ${y + h * 0.5} Z`,
      lighten(col, 0.4),
      0.3,
    );
  });
  return out;
}

/** A sheet with lines of writing; a seal hangs from it when asked. */
export function sheet(c: Ctx, x: number, y: number, w: number, h: number, seal = false): string {
  let out = S(
    c,
    d`M${x} ${y} Q${x + w / 2} ${y + h * 0.05} ${x + w} ${y} L${x + w * 0.98} ${y + h} Q${x + w / 2} ${y + h * 0.95} ${x + w * 0.02} ${y + h} Z`,
    PAPER,
    0.5,
  );
  let lines = '';
  const n = Math.max(3, Math.floor(h / 5));
  for (let i = 1; i < n - 1; i++) {
    const yy = y + (h * (i + 0.4)) / n;
    lines += d`M${x + w * 0.1} ${yy} H${x + w * (i === n - 2 ? 0.55 : 0.9)}` + ' ';
  }
  out += ln(c, lines, '#4a3a2a', 0.7, 0.75);
  if (seal) {
    out += ln(c, d`M${x + w * 0.5} ${y + h * 0.96} V${y + h * 1.18}`, '#a8352b', 1.4);
    out += dot(x + w * 0.5, y + h * 1.26, Math.max(3, w * 0.07), GOLD, 0.6);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gear, crops, boats

export function fire(c: Ctx, x: number, y: number, s: number): string {
  return (
    ln(
      c,
      d`M${x - s * 0.6} ${y} L${x + s * 0.5} ${y - s * 0.18} M${x + s * 0.6} ${y} L${x - s * 0.5} ${y - s * 0.18}`,
      WOOD_DARK,
      s * 0.16,
    ) +
    S(
      c,
      d`M${x} ${y - s * 0.1} Q${x - s * 0.55} ${y - s * 0.3} ${x - s * 0.24} ${y - s * 0.8} Q${x - s * 0.14} ${y - s * 0.55} ${x} ${y - s * 1.3} Q${x + s * 0.12} ${y - s * 0.7} ${x + s * 0.28} ${y - s * 0.85} Q${x + s * 0.5} ${y - s * 0.3} ${x} ${y - s * 0.1} Z`,
      '#e8842a',
      0.4,
    ) +
    S(
      c,
      d`M${x} ${y - s * 0.12} Q${x - s * 0.26} ${y - s * 0.3} ${x} ${y - s * 0.8} Q${x + s * 0.26} ${y - s * 0.3} ${x} ${y - s * 0.12} Z`,
      '#f6d365',
      false,
    )
  );
}

export function smoke(c: Ctx, x: number, y: number, h: number, col = '#8a8580', op = 0.65): string {
  const w = h * 0.16;
  return c.p.shape(
    d`M${x - w * 0.3} ${y} C${x - w * 1.4} ${y - h * 0.3} ${x + w} ${y - h * 0.45} ${x - w * 0.4} ${y - h * 0.75} C${x - w} ${y - h * 0.95} ${x + w * 2} ${y - h} ${x + w * 3.2} ${y - h} C${x + w * 0.8} ${y - h * 0.85} ${x + w * 1.8} ${y - h * 0.6} ${x + w * 0.9} ${y - h * 0.4} C${x + w * 0.4} ${y - h * 0.2} ${x + w * 0.9} ${y - h * 0.1} ${x + w * 0.3} ${y} Z`,
    col,
    { line: false, op },
  );
}

/** A spoked wheel. */
export function wheel(c: Ctx, x: number, y: number, r: number, spokes = 8): string {
  let out = `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${INK}" stroke-width="${f(r * 0.2 + 1)}"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="none" stroke="${WOOD}" stroke-width="${f(r * 0.2)}"/>`;
  let path = '';
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    path += d`M${x} ${y} L${x + Math.cos(a) * r * 0.92} ${y + Math.sin(a) * r * 0.92}` + ' ';
  }
  out += ln(c, path, WOOD, Math.max(0.8, r * 0.1));
  return out + dot(x, y, r * 0.18, '#a07a4a');
}

/** A two-wheeled cart seen from the side, its load drawn by the caller above `y - s * 0.4`. */
export function cart(c: Ctx, x: number, y: number, s: number, load?: string): string {
  const b = y - s * 0.36;
  return (
    (load
      ? S(
          c,
          d`M${x - s * 0.5} ${b} Q${x - s * 0.5} ${b - s * 0.5} ${x} ${b - s * 0.5} Q${x + s * 0.5} ${b - s * 0.5} ${x + s * 0.5} ${b} Z`,
          load,
          0.5,
        )
      : '') +
    box(c, x - s * 0.55, b - s * 0.12, s * 1.1, s * 0.14, '#8a6a4a') +
    ln(c, d`M${x + s * 0.55} ${b - s * 0.04} L${x + s} ${b + s * 0.02}`, WOOD, s * 0.05) +
    wheel(c, x, y - s * 0.24, s * 0.24)
  );
}

export function sheaf(c: Ctx, x: number, y: number, s: number, col = '#d9b24a'): string {
  return (
    S(
      c,
      d`M${x - s * 0.24} ${y} L${x - s * 0.1} ${y - s * 0.45} L${x - s * 0.36} ${y - s * 0.95} Q${x} ${y - s * 1.12} ${x + s * 0.36} ${y - s * 0.95} L${x + s * 0.1} ${y - s * 0.45} L${x + s * 0.24} ${y} Z`,
      col,
      0.5,
    ) +
    ln(
      c,
      d`M${x - s * 0.2} ${y - s * 0.9} L${x} ${y - s * 0.45} L${x + s * 0.2} ${y - s * 0.9} M${x} ${y - s * 0.98} V${y - s * 0.05} M${x - s * 0.12} ${y - s * 0.02} L${x} ${y - s * 0.4} L${x + s * 0.12} ${y - s * 0.02}`,
      darken(col, 0.35),
      0.6,
      0.8,
    ) +
    ln(c, d`M${x - s * 0.13} ${y - s * 0.45} H${x + s * 0.13}`, '#8a5a2a', Math.max(1.2, s * 0.07))
  );
}

export function basket(c: Ctx, x: number, y: number, s: number, fill?: string): string {
  return (
    (fill
      ? S(
          c,
          d`M${x - s * 0.46} ${y - s * 0.55} Q${x} ${y - s * 1.1} ${x + s * 0.46} ${y - s * 0.55} Z`,
          fill,
          0.45,
        )
      : '') +
    S(
      c,
      d`M${x - s * 0.5} ${y - s * 0.6} H${x + s * 0.5} L${x + s * 0.34} ${y} H${x - s * 0.34} Z`,
      '#b08a5a',
      0.5,
    ) +
    ln(
      c,
      d`M${x - s * 0.44} ${y - s * 0.4} H${x + s * 0.44} M${x - s * 0.4} ${y - s * 0.2} H${x + s * 0.4}`,
      '#7a5a34',
      0.6,
    )
  );
}

/** A low open boat with people in it. */
export function skiff(
  c: Ctx,
  x: number,
  y: number,
  s: number,
  n = 2,
  o: Partial<FigureOpts> = {},
): string {
  const h = s * 0.13;
  let out = '';
  for (let i = 0; i < n; i++)
    out += person(c, x + ((i + 0.5) / n - 0.5) * s * 0.62, y - h * 0.5, s * 0.34, i + 1, {
      pose: i === 0 ? 'staff' : 'stand',
      ...o,
    });
  out += S(
    c,
    d`M${x - s * 0.5} ${y - h * 1.7} Q${x - s * 0.36} ${y + h * 0.4} ${x} ${y + h * 0.4} Q${x + s * 0.36} ${y + h * 0.4} ${x + s * 0.5} ${y - h * 1.7} Q${x + s * 0.3} ${y - h * 0.8} ${x} ${y - h * 0.8} Q${x - s * 0.3} ${y - h * 0.8} ${x - s * 0.5} ${y - h * 1.7} Z`,
    WOOD,
    0.55,
  );
  return (
    out + ln(c, d`M${x - s * 0.4} ${y + h * 0.7} H${x + s * 0.44}`, lighten(c.s.water, 0.5), 0.7)
  );
}

/** A parasol of rank, held on a tall staff. */
export function parasol(c: Ctx, x: number, y: number, h: number, col: string): string {
  const w = h * 0.36;
  return (
    ln(c, d`M${x} ${y} V${y - h}`, WOOD_DARK, 1.2) +
    S(
      c,
      d`M${x - w} ${y - h * 0.82} Q${x - w * 0.6} ${y - h * 1.04} ${x} ${y - h * 1.06} Q${x + w * 0.6} ${y - h * 1.04} ${x + w} ${y - h * 0.82} Q${x} ${y - h * 0.9} ${x - w} ${y - h * 0.82} Z`,
      col,
      0.55,
    ) +
    ln(
      c,
      d`M${x} ${y - h * 1.04} L${x - w * 0.4} ${y - h * 0.86} M${x} ${y - h * 1.04} L${x + w * 0.4} ${y - h * 0.86}`,
      GOLD,
      0.7,
    )
  );
}

/** Where people of the setting camp: a felt tent, a cloth tent, or a light thatched shelter. */
export function shelter(c: Ctx, x: number, y: number, s: number, i = 0): string {
  const a = c.s.arch;
  if (a === 'steppe') return yurt(c.p, x, y, s, '#e6dcc4', cloth(c, i));
  if (a === 'thatch' || a === 'meso' || a === 'andes' || a === 'khmer' || a === 'malay')
    return house(c, x, y, s * 0.8, i);
  return tent(c.p, x, y, s, cloth(c, i), i % 2 ? '#efe6d2' : GOLD, cloth(c, i + 1));
}

/** A block of dressed stone. */
export const block = (c: Ctx, x: number, y: number, w: number, h: number, col = STONE): string =>
  box(c, x, y - h, w, h, col, 0.45) +
  poly(
    c,
    lighten(col, 0.25),
    [x, y - h, x + h * 0.4, y - h * 1.35, x + w + h * 0.4, y - h * 1.35, x + w, y - h],
    0.4,
  );

export function copse(c: Ctx, xs: readonly number[], y: number, h: number): string {
  return xs.map((x) => tree(c, x, y + rr(c, -2, 2), h * (0.85 + c.r() * 0.3))).join('');
}

/** People in small groups talking. */
export function group(c: Ctx, x: number, y: number, h: number, n: number, i0 = 0): string {
  return times(n, (i) => {
    const o: Partial<FigureOpts> = {
      flip: i >= n / 2,
      pose: i === 0 ? 'raise' : 'stand',
      head: (i + i0) % 3 === 2 ? c.s.headF : c.s.head,
    };
    return person(c, x + i * h * 0.42, y + (i % 2) * 2, h, i + i0, o);
  });
}

export { figure };

// ---------------------------------------------------------------------------
// Light and weather over the whole picture

export type Light =
  | 'dawn'
  | 'dusk'
  | 'night'
  | 'overcast'
  | 'mist'
  | 'rain'
  | 'storm'
  | 'snow'
  | 'blossom'
  | 'leaves';

const wash = (col: string, op: number): string =>
  `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="${col}" opacity="${op}"/>`;

function slope(c: Ctx, top: string, topOp: number, bottom: string, bottomOp: number): string {
  const id = c.p.id('wash');
  c.p.defs.push(
    `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}" stop-opacity="${topOp}"/><stop offset="0.6" stop-color="${bottom}" stop-opacity="${bottomOp}"/><stop offset="1" stop-color="${bottom}" stop-opacity="${bottomOp * 0.5}"/></linearGradient>`,
  );
  return `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="url(#${id})"/>`;
}

function streaks(c: Ctx, n: number, lean: number, len: number, op: number): string {
  let path = '';
  for (let i = 0; i < n; i++) {
    const x = rr(c, X0, X1 + 30);
    const y = rr(c, Y0, Y1 - 10);
    path += d`M${x} ${y} L${x - lean} ${y + len}` + ' ';
  }
  return ln(c, path, '#e8eef2', 0.6, op);
}

/** The hour and the weather, laid over a finished scene. */
export function lightOver(c: Ctx, light: Light): string {
  switch (light) {
    case 'dawn':
      return slope(c, '#e88a7a', 0.34, '#fbe0a8', 0.17);
    case 'dusk':
      return slope(c, '#4a2a5a', 0.42, '#e8803a', 0.18);
    case 'night':
      return wash('#0e1a3a', 0.46);
    case 'overcast':
      return slope(c, '#5a6068', 0.46, '#a8aca8', 0.16);
    case 'mist':
      return (
        slope(c, '#e8e8e0', 0.24, '#f0eee4', 0.16) +
        [96, 122, 140]
          .map(
            (y, i) =>
              `<ellipse cx="${100 + i * 110}" cy="${y}" rx="130" ry="7" fill="#f6f4ec" opacity="0.32"/>`,
          )
          .join('')
      );
    case 'rain':
      return slope(c, '#3a4a5a', 0.52, '#7a8890', 0.22) + streaks(c, 90, 5, 13, 0.5);
    case 'storm':
      return slope(c, '#1a2230', 0.62, '#4a5a68', 0.3) + streaks(c, 120, 13, 14, 0.5);
    case 'snow':
      return (
        slope(c, '#9aa8b4', 0.36, '#e8ecee', 0.2) +
        times(
          60,
          () =>
            `<circle cx="${f(rr(c, X0, X1))}" cy="${f(rr(c, Y0, Y1))}" r="${f(rr(c, 0.7, 1.7))}" fill="#ffffff" opacity="0.9"/>`,
        )
      );
    case 'blossom':
    case 'leaves':
      return times(26, () => {
        const x = rr(c, X0, X1);
        const y = rr(c, Y0, Y1);
        const col = light === 'blossom' ? '#f4d6d8' : c.r() < 0.5 ? '#d08a2a' : '#b05a2a';
        return S(c, d`M${x} ${y} q3 -2 5 1 q-3 2 -5 -1 Z`, col, 0.25);
      });
  }
}
