/**
 * The drawing kit for event pictures: painted grounds, frame, landscape, people, animals and
 * ships, all in the manuscript style of portrait style A (flat colours, fine ink outlines).
 * Every function returns an SVG fragment string in the 420 × 200 picture space. Display only.
 */
import { darken, f, lighten, mix, pickOf } from '../portraits/color.ts';
import { INK, type Pen } from '../portraits/pen.ts';
import type {
  ArtSetting,
  EventPicture,
  HeadKind,
  SettingStyle,
  ShipKind,
  SkyKind,
  TreeKind,
} from './settings.ts';

export const W = 420;
export const H = 200;
/** The painted area inside the frame. */
export const X0 = 9;
export const Y0 = 9;
export const X1 = W - 9;
export const Y1 = H - 9;

export interface Ctx {
  p: Pen;
  s: SettingStyle;
  setting: ArtSetting;
  pic: EventPicture;
  r: () => number;
}

export const GOLD = '#d6b157';
export const GOLD_DARK = '#a8843a';
export { INK };

/** A number in [lo, hi) from the scene's seeded generator. */
export function rr(c: Ctx, lo: number, hi: number): number {
  return lo + c.r() * (hi - lo);
}

export function pick<T>(c: Ctx, items: readonly T[]): T {
  return pickOf(c.r, items);
}

// ---------------------------------------------------------------------------
// Ground (the "sky") and frame

export function skyFill(c: Ctx, kind: SkyKind = c.s.sky): string {
  const p = c.p;
  switch (kind) {
    case 'gold_diaper':
    case 'red_diaper':
    case 'blue_diaper': {
      const base = kind === 'gold_diaper' ? GOLD : kind === 'red_diaper' ? '#a8352b' : '#2f4f9a';
      const ink = kind === 'gold_diaper' ? GOLD_DARK : GOLD;
      return p.pattern(
        kind,
        12,
        12,
        `<rect width="12" height="12" fill="${base}"/><path d="M6 0L12 6L6 12L0 6Z" fill="none" stroke="${ink}" stroke-width="0.6"/><circle cx="6" cy="6" r="1.1" fill="${ink}"/><circle cx="0" cy="0" r="0.6" fill="#f1e8d4"/><circle cx="12" cy="12" r="0.6" fill="#f1e8d4"/><circle cx="12" cy="0" r="0.6" fill="#f1e8d4"/><circle cx="0" cy="12" r="0.6" fill="#f1e8d4"/>`,
      );
    }
    case 'gold':
      return p.pattern(
        'gold',
        7,
        7,
        `<rect width="7" height="7" fill="${GOLD}"/><circle cx="3.5" cy="3.5" r="0.45" fill="${GOLD_DARK}" opacity="0.8"/>`,
      );
    case 'lattice':
      return p.pattern(
        'lattice',
        14,
        14,
        `<rect width="14" height="14" fill="#23396b"/><path d="M7 0L14 7L7 14L0 7Z M7 3.5L10.5 7L7 10.5L3.5 7Z" fill="none" stroke="${GOLD}" stroke-width="0.45" opacity="0.8"/><circle cx="0" cy="0" r="1" fill="${GOLD}"/><circle cx="14" cy="0" r="1" fill="${GOLD}"/><circle cx="0" cy="14" r="1" fill="${GOLD}"/><circle cx="14" cy="14" r="1" fill="${GOLD}"/>`,
      );
    case 'lapis':
      return p.pattern(
        'lapis',
        22,
        18,
        `<rect width="22" height="18" fill="#2a4a8a"/><path d="M5 4l0.8 1.8 1.8 0.8-1.8 0.8-0.8 1.8-0.8-1.8-1.8-0.8 1.8-0.8z" fill="${GOLD}"/><path d="M16 12l0.6 1.3 1.3 0.6-1.3 0.6-0.6 1.3-0.6-1.3-1.3-0.6 1.3-0.6z" fill="${GOLD}" opacity="0.85"/>`,
      );
    case 'ochre':
      return p.pattern(
        'ochre',
        9,
        9,
        `<rect width="9" height="9" fill="#d9b25a"/><circle cx="2" cy="2" r="0.5" fill="#a8843a"/><circle cx="6.5" cy="6.5" r="0.5" fill="#a8843a"/>`,
      );
    case 'red':
      return p.pattern(
        'red',
        10,
        10,
        `<rect width="10" height="10" fill="#a33a26"/><circle cx="5" cy="5" r="0.7" fill="#d4a23a"/><circle cx="0" cy="0" r="0.4" fill="#f1e8d4" opacity="0.7"/><circle cx="10" cy="10" r="0.4" fill="#f1e8d4" opacity="0.7"/>`,
      );
    case 'silk':
      return '#e2d4b0';
    case 'silk_gold':
      return '#e6d8b4';
    case 'teal':
      return p.pattern(
        'teal',
        10,
        10,
        `<rect width="10" height="10" fill="#2f6f70"/><path d="M0 5h10M5 0v10" stroke="${GOLD}" stroke-width="0.3" opacity="0.55"/><circle cx="5" cy="5" r="0.8" fill="${GOLD}"/>`,
      );
    case 'codex':
      return '#eadbb6';
    case 'night':
      return p.pattern(
        'night',
        40,
        30,
        `<rect width="40" height="30" fill="#1c2a52"/><circle cx="6" cy="5" r="0.9" fill="#f6eecb"/><circle cx="27" cy="11" r="0.6" fill="#f6eecb"/><circle cx="17" cy="22" r="0.7" fill="#f6eecb"/><circle cx="35" cy="25" r="0.5" fill="#f6eecb"/><circle cx="33" cy="3" r="0.4" fill="#f6eecb"/>`,
      );
  }
}

/** The sky ground over the whole picture, with clouds in the East Asian grounds. */
export function sky(c: Ctx, kind: SkyKind = c.s.sky): string {
  let out = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="${skyFill(c, kind)}"/>`;
  if (kind === 'silk' || kind === 'silk_gold') {
    const cloud = kind === 'silk_gold' ? GOLD : '#f2e8d0';
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 130 + rr(c, -20, 30);
      const y = 22 + rr(c, 0, 26);
      out += cloudBand(c.p, x, y, 70 + rr(c, 0, 40), cloud, kind === 'silk_gold');
    }
  }
  if (kind === 'codex') {
    // A painted band of steps along the top, as in screenfold books.
    for (let x = X0; x < X1; x += 14)
      out += `<path d="M${x} ${Y0}h14v4h-4v3h-6v-3h-4z" fill="#a8352b" opacity="0.85"/>`;
  }
  return out;
}

function cloudBand(p: Pen, x: number, y: number, w: number, col: string, outline: boolean): string {
  const d = `M${f(x)} ${f(y)} q${f(w * 0.12)} -9 ${f(w * 0.25)} -2 q${f(w * 0.1)} -10 ${f(w * 0.25)} -3 q${f(w * 0.15)} -8 ${f(w * 0.28)} 0 q${f(w * 0.12)} 2 ${f(w * 0.22)} 5 z`;
  return p.shape(d, col, { line: outline ? 0.4 : false, op: outline ? 0.9 : 0.85 });
}

/** The frame: a coloured band with penwork dots between gold rules. */
export function frame(c: Ctx): string {
  const { band, dots } = c.s;
  let out = `<rect x="0" y="0" width="${W}" height="${H}" fill="${band}"/>`;
  for (let x = 4; x < W; x += 6)
    out += `<circle cx="${x}" cy="3.6" r="0.8" fill="${dots}"/><circle cx="${x}" cy="${H - 3.6}" r="0.8" fill="${dots}"/>`;
  for (let y = 10; y < H - 6; y += 6)
    out += `<circle cx="3.6" cy="${y}" r="0.8" fill="${dots}"/><circle cx="${W - 3.6}" cy="${y}" r="0.8" fill="${dots}"/>`;
  out += `<rect x="6.5" y="6.5" width="${W - 13}" height="${H - 13}" fill="${GOLD}" stroke="${INK}" stroke-width="0.6"/>`;
  return out;
}

/** Corner rosettes drawn over the frame. */
export function corners(c: Ctx): string {
  let out = '';
  for (const [x, y] of [
    [6, 6],
    [W - 6, 6],
    [6, H - 6],
    [W - 6, H - 6],
  ] as const)
    out += `<circle cx="${x}" cy="${y}" r="4.2" fill="${GOLD}" stroke="${INK}" stroke-width="0.6"/><circle cx="${x}" cy="${y}" r="1.6" fill="${c.s.band}" stroke="${INK}" stroke-width="0.4"/>`;
  return out;
}

// ---------------------------------------------------------------------------
// Landscape

/**
 * A band of rolling ground from the left edge to the right edge whose top is near `y`,
 * filled down to the bottom. `bumps` sets how hilly it is.
 */
export function hills(
  c: Ctx,
  y: number,
  col: string,
  o: { bumps?: number; amp?: number; strata?: boolean; bottom?: number } = {},
): string {
  const n = o.bumps ?? 4;
  const amp = o.amp ?? 14;
  const bottom = o.bottom ?? Y1;
  const step = (X1 - X0 + 20) / n;
  let d = `M${X0 - 10} ${f(bottom)} L${X0 - 10} ${f(y + rr(c, -amp, amp) * 0.4)}`;
  const tops: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const x0 = X0 - 10 + i * step;
    const peak = y - amp * (0.4 + c.r() * 0.6);
    const end = y + rr(c, -amp, amp) * 0.4;
    d += ` C${f(x0 + step * 0.25)} ${f(peak)} ${f(x0 + step * 0.75)} ${f(peak)} ${f(x0 + step)} ${f(end)}`;
    tops.push([x0 + step * 0.5, peak + amp * 0.25]);
  }
  d += ` L${X1 + 10} ${f(bottom)} Z`;
  let out = c.p.shape(d, col, { line: 0.7 });
  if (o.strata !== false) {
    // Manuscript hills: a few curved strokes following the slope.
    for (const [x, ty] of tops) {
      for (let k = 0; k < 3; k++) {
        const yy = ty + 5 + k * 5;
        if (yy > bottom - 3) break;
        const w = 22 - k * 3;
        out += c.p.line(
          `M${f(x - w)} ${f(yy + 3)} Q${f(x)} ${f(yy - 3)} ${f(x + w)} ${f(yy + 3)}`,
          darken(col, 0.25),
          0.6,
          0.7,
        );
      }
    }
  }
  return out;
}

/** Stylised rocky peaks (the lobed ledges of medieval painting). */
export function mountains(c: Ctx, y: number, col: string, count = 4, height = 55): string {
  let out = '';
  const span = (X1 - X0) / count;
  for (let i = 0; i < count; i++) {
    const cx = X0 + span * (i + 0.5) + rr(c, -span * 0.2, span * 0.2);
    const h = height * (0.65 + c.r() * 0.45);
    const w = span * (0.7 + c.r() * 0.4);
    const top = y - h;
    const d = `M${f(cx - w)} ${f(y)} L${f(cx - w * 0.55)} ${f(y - h * 0.5)} L${f(cx - w * 0.38)} ${f(y - h * 0.55)} L${f(cx - w * 0.15)} ${f(top + 4)} Q${f(cx)} ${f(top - 3)} ${f(cx + w * 0.12)} ${f(top + 3)} L${f(cx + w * 0.35)} ${f(y - h * 0.6)} L${f(cx + w * 0.5)} ${f(y - h * 0.52)} L${f(cx + w)} ${f(y)} Z`;
    const col2 = i % 2 ? col : lighten(col, 0.08);
    out += c.p.shape(d, col2, { line: 0.7 });
    // ledges
    out += c.p.line(
      `M${f(cx - w * 0.3)} ${f(y - h * 0.3)} L${f(cx - w * 0.05)} ${f(y - h * 0.42)} L${f(cx + w * 0.25)} ${f(y - h * 0.3)}`,
      darken(col, 0.3),
      0.6,
      0.7,
    );
    out += c.p.line(
      `M${f(cx - w * 0.12)} ${f(top + 10)} L${f(cx + w * 0.08)} ${f(top + 16)}`,
      lighten(col, 0.3),
      0.8,
      0.8,
    );
  }
  return out;
}

/** Snow caps on top of peaks drawn by `mountains` (same seed sequence is not needed: a soft band). */
export function snowCaps(c: Ctx, y: number, height: number): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const x = X0 + 30 + i * 85 + rr(c, -10, 10);
    out += c.p.shape(
      `M${f(x - 12)} ${f(y - height * 0.7)} L${f(x)} ${f(y - height * 0.95)} L${f(x + 12)} ${f(y - height * 0.7)} L${f(x + 6)} ${f(y - height * 0.74)} L${f(x)} ${f(y - height * 0.68)} L${f(x - 6)} ${f(y - height * 0.74)} Z`,
      '#f4f1ea',
      { line: 0.4, op: 0.95 },
    );
  }
  return out;
}

/** Water from y down to `bottom`, with stylised wave strokes. */
export function water(c: Ctx, y: number, col = c.s.water, bottom = Y1): string {
  let out = c.p.shape(`M${X0} ${f(y)} H${X1} V${f(bottom)} H${X0} Z`, col, { line: 0.6 });
  const rows = Math.max(1, Math.floor((bottom - y) / 9));
  for (let i = 0; i < rows; i++) {
    const yy = y + 5 + i * 9;
    const off = (i % 2) * 9;
    let d = '';
    for (let x = X0 + 4 + off; x < X1 - 10; x += 18) d += `M${x} ${f(yy)} q4.5 -3 9 0 `;
    out += c.p.line(d, lighten(col, 0.45), 0.7, 0.85);
  }
  return out;
}

/** A river winding from the horizon to the foreground. */
export function river(
  c: Ctx,
  yTop: number,
  xTop: number,
  xBottom: number,
  wTop: number,
  wBottom: number,
  col = c.s.water,
): string {
  const mid = (xTop + xBottom) / 2 + rr(c, -40, 40);
  const ym = (yTop + Y1) / 2;
  const d = `M${f(xTop - wTop)} ${f(yTop)} Q${f(mid - (wTop + wBottom) / 2 - 20)} ${f(ym)} ${f(xBottom - wBottom)} ${f(Y1)} L${f(xBottom + wBottom)} ${f(Y1)} Q${f(mid + (wTop + wBottom) / 2 - 20)} ${f(ym)} ${f(xTop + wTop)} ${f(yTop)} Z`;
  let out = c.p.shape(d, col, { line: 0.6 });
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const x =
      xTop + (xBottom - xTop) * t + (mid - (xTop + xBottom) / 2) * (1 - Math.abs(0.5 - t) * 2) - 10;
    const yy = yTop + (Y1 - yTop) * t;
    const w = (wTop + (wBottom - wTop) * t) * 0.6;
    out += c.p.line(
      `M${f(x - w)} ${f(yy)} q${f(w / 2)} -2 ${f(w)} 0`,
      lighten(col, 0.45),
      0.7,
      0.8,
    );
  }
  return out;
}

export function tree(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  kind: TreeKind = c.s.tree,
  col?: string,
): string {
  const p = c.p;
  const leaf = col ?? (kind === 'pine' ? '#3f5f4a' : kind === 'cypress' ? '#2f4f32' : '#3f6b32');
  const trunk = '#6a4a2a';
  switch (kind) {
    case 'round':
      return (
        p.shape(
          `M${f(x - h * 0.05)} ${f(y)} L${f(x - h * 0.04)} ${f(y - h * 0.5)} L${f(x + h * 0.04)} ${f(y - h * 0.5)} L${f(x + h * 0.05)} ${f(y)} Z`,
          trunk,
          { line: 0.4 },
        ) +
        `<circle cx="${f(x)}" cy="${f(y - h * 0.68)}" r="${f(h * 0.3)}" fill="${leaf}" stroke="${INK}" stroke-width="0.5"/>` +
        p.line(
          `M${f(x - h * 0.15)} ${f(y - h * 0.72)} q${f(h * 0.08)} -${f(h * 0.08)} ${f(h * 0.16)} 0 M${f(x)} ${f(y - h * 0.6)} q${f(h * 0.08)} -${f(h * 0.08)} ${f(h * 0.16)} 0`,
          lighten(leaf, 0.35),
          0.6,
          0.8,
        )
      );
    case 'cypress':
      return p.shape(
        `M${f(x)} ${f(y - h)} C${f(x + h * 0.16)} ${f(y - h * 0.6)} ${f(x + h * 0.14)} ${f(y - h * 0.15)} ${f(x + h * 0.04)} ${f(y)} L${f(x - h * 0.04)} ${f(y)} C${f(x - h * 0.14)} ${f(y - h * 0.15)} ${f(x - h * 0.16)} ${f(y - h * 0.6)} ${f(x)} ${f(y - h)} Z`,
        leaf,
        { line: 0.5 },
      );
    case 'palm': {
      let out = p.line(
        `M${f(x)} ${f(y)} Q${f(x + h * 0.08)} ${f(y - h * 0.5)} ${f(x + h * 0.04)} ${f(y - h * 0.9)}`,
        '#7a5a34',
        h * 0.05,
      );
      const tx = x + h * 0.04;
      const ty = y - h * 0.9;
      for (const [dx, dy] of [
        [-0.35, 0.12],
        [-0.25, -0.1],
        [0, -0.18],
        [0.25, -0.1],
        [0.35, 0.12],
      ] as const)
        out += p.shape(
          `M${f(tx)} ${f(ty)} Q${f(tx + dx * h * 0.6)} ${f(ty + dy * h - h * 0.12)} ${f(tx + dx * h)} ${f(ty + dy * h + h * 0.06)} Q${f(tx + dx * h * 0.5)} ${f(ty + dy * h * 0.3)} ${f(tx)} ${f(ty)} Z`,
          '#4f7a32',
          { line: 0.4 },
        );
      return out;
    }
    case 'pine': {
      // East Asian painted pine: a leaning trunk with flat layered needle clouds.
      let out = p.line(
        `M${f(x)} ${f(y)} Q${f(x - h * 0.15)} ${f(y - h * 0.5)} ${f(x + h * 0.1)} ${f(y - h * 0.9)}`,
        '#5a3e2a',
        h * 0.05,
      );
      for (const [dx, dy, w] of [
        [-0.2, 0.45, 0.32],
        [0.12, 0.65, 0.3],
        [0.05, 0.88, 0.22],
      ] as const)
        out += p.shape(
          `M${f(x + dx * h - w * h)} ${f(y - dy * h)} q${f(w * h)} -${f(h * 0.14)} ${f(w * h * 2)} 0 z`,
          leaf,
          { line: 0.5 },
        );
      return out;
    }
    case 'baobab': {
      let out = p.shape(
        `M${f(x - h * 0.14)} ${f(y)} Q${f(x - h * 0.18)} ${f(y - h * 0.4)} ${f(x - h * 0.1)} ${f(y - h * 0.6)} L${f(x + h * 0.1)} ${f(y - h * 0.6)} Q${f(x + h * 0.18)} ${f(y - h * 0.4)} ${f(x + h * 0.14)} ${f(y)} Z`,
        '#9a7a5a',
        { line: 0.5 },
      );
      for (const dx of [-0.28, -0.1, 0.1, 0.28])
        out += p.line(
          `M${f(x + dx * 0.4 * h)} ${f(y - h * 0.58)} L${f(x + dx * h)} ${f(y - h * 0.8)}`,
          '#7a5a3a',
          h * 0.03,
        );
      out += p.shape(
        `M${f(x - h * 0.38)} ${f(y - h * 0.78)} q${f(h * 0.38)} -${f(h * 0.2)} ${f(h * 0.76)} 0 q-${f(h * 0.38)} ${f(h * 0.05)} -${f(h * 0.76)} 0 z`,
        '#5a7a3a',
        { line: 0.4 },
      );
      return out;
    }
    case 'birch':
      return (
        p.shape(
          `M${f(x - h * 0.03)} ${f(y)} L${f(x - h * 0.02)} ${f(y - h * 0.6)} L${f(x + h * 0.02)} ${f(y - h * 0.6)} L${f(x + h * 0.03)} ${f(y)} Z`,
          '#ece6da',
          { line: 0.4 },
        ) +
        p.shape(
          `M${f(x)} ${f(y - h)} C${f(x + h * 0.25)} ${f(y - h * 0.8)} ${f(x + h * 0.25)} ${f(y - h * 0.45)} ${f(x)} ${f(y - h * 0.4)} C${f(x - h * 0.25)} ${f(y - h * 0.45)} ${f(x - h * 0.25)} ${f(y - h * 0.8)} ${f(x)} ${f(y - h)} Z`,
          '#5f8a3a',
          { line: 0.5 },
        )
      );
    case 'cactus':
      return (
        p.shape(
          `M${f(x - h * 0.06)} ${f(y)} V${f(y - h * 0.8)} q${f(h * 0.06)} -${f(h * 0.08)} ${f(h * 0.12)} 0 V${f(y)} Z`,
          '#5a7a4a',
          { line: 0.5 },
        ) +
        p.shape(
          `M${f(x + h * 0.06)} ${f(y - h * 0.4)} h${f(h * 0.1)} v-${f(h * 0.2)} q${f(h * 0.04)} -${f(h * 0.06)} ${f(h * 0.08)} 0 v${f(h * 0.28)} h-${f(h * 0.18)} z`,
          '#5a7a4a',
          { line: 0.4 },
        )
      );
  }
}

/** A sun disc with straight rays (drought, heat). */
export function sun(p: Pen, x: number, y: number, r: number, col = '#f0c64a'): string {
  let out = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const r1 = r * 1.25;
    const r2 = r * (i % 2 ? 1.6 : 1.9);
    out += p.line(
      `M${f(x + Math.cos(a) * r1)} ${f(y + Math.sin(a) * r1)} L${f(x + Math.cos(a) * r2)} ${f(y + Math.sin(a) * r2)}`,
      col,
      1.4,
    );
  }
  out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${col}" stroke="${INK}" stroke-width="0.7"/>`;
  out += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r * 0.7)}" fill="none" stroke="${darken(col, 0.2)}" stroke-width="0.6"/>`;
  return out;
}

export function star(p: Pen, x: number, y: number, r: number, col = '#f6eecb'): string {
  return p.shape(
    `M${f(x)} ${f(y - r)} L${f(x + r * 0.25)} ${f(y - r * 0.25)} L${f(x + r)} ${f(y)} L${f(x + r * 0.25)} ${f(y + r * 0.25)} L${f(x)} ${f(y + r)} L${f(x - r * 0.25)} ${f(y + r * 0.25)} L${f(x - r)} ${f(y)} L${f(x - r * 0.25)} ${f(y - r * 0.25)} Z`,
    col,
    { line: 0.3 },
  );
}

export function bird(p: Pen, x: number, y: number, s: number): string {
  return p.line(
    `M${f(x - s)} ${f(y)} q${f(s / 2)} -${f(s / 2)} ${f(s)} 0 q${f(s / 2)} -${f(s / 2)} ${f(s)} 0`,
    INK,
    0.7,
  );
}

// ---------------------------------------------------------------------------
// People

export type Pose =
  | 'stand'
  | 'raise'
  | 'spear'
  | 'staff'
  | 'carry'
  | 'book'
  | 'sit'
  | 'offer'
  | 'bow'
  | 'tool'
  | 'banner'
  | 'lantern';

export interface FigureOpts {
  cloth: string;
  skin: string;
  head: HeadKind;
  pose?: Pose;
  /** A second colour: mantle, hood or trim. */
  trim?: string;
  /** Faces left instead of right (only the arms and objects turn). */
  flip?: boolean;
  /** Colour of a carried banner or shield. */
  flag?: string;
  shield?: boolean;
}

/** A small standing (or seated) figure; (x, y) is the point between the feet; h is height. */
export function figure(p: Pen, x: number, y: number, h: number, o: FigureOpts): string {
  const sit = o.pose === 'sit';
  const dir = o.flip ? -1 : 1;
  const top = sit ? y - h * 0.56 : y - h * 0.74;
  const sw = h * 0.13;
  const hw = sit ? h * 0.26 : h * 0.2;
  const headR = h * 0.1;
  const hy = top - headR * 0.95;
  let out = '';
  // Behind the body: banner pole, spear, staff.
  const handX = x + dir * h * 0.2;
  const handY = top + h * 0.25;
  if (o.pose === 'spear' || o.pose === 'banner' || o.pose === 'staff') {
    const len = o.pose === 'staff' ? h * 0.95 : h * 1.25;
    out += p.line(
      `M${f(handX)} ${f(handY + h * 0.3)} L${f(handX)} ${f(handY + h * 0.3 - len)}`,
      '#5a3e22',
      Math.max(0.7, h * 0.03),
    );
    if (o.pose === 'spear')
      out += p.shape(
        `M${f(handX - h * 0.035)} ${f(handY + h * 0.3 - len)} L${f(handX)} ${f(handY + h * 0.3 - len - h * 0.12)} L${f(handX + h * 0.035)} ${f(handY + h * 0.3 - len)} Z`,
        '#c9cdd2',
        { line: 0.4 },
      );
    if (o.pose === 'banner') {
      const fy = handY + h * 0.3 - len;
      const fc = o.flag ?? '#a8352b';
      out += p.shape(
        `M${f(handX)} ${f(fy)} L${f(handX + dir * h * 0.42)} ${f(fy + h * 0.06)} L${f(handX + dir * h * 0.32)} ${f(fy + h * 0.15)} L${f(handX + dir * h * 0.42)} ${f(fy + h * 0.25)} L${f(handX)} ${f(fy + h * 0.22)} Z`,
        fc,
        { line: 0.5 },
      );
    }
  }
  // Robe.
  if (sit)
    // A cushion under a figure seated cross-legged.
    out += p.shape(
      `M${f(x - h * 0.34)} ${f(y + h * 0.02)} Q${f(x)} ${f(y - h * 0.1)} ${f(x + h * 0.34)} ${f(y + h * 0.02)} Q${f(x)} ${f(y + h * 0.08)} ${f(x - h * 0.34)} ${f(y + h * 0.02)} Z`,
      o.trim ?? '#a8352b',
      { line: 0.4 },
    );
  const robe = sit
    ? `M${f(x - sw)} ${f(top)} Q${f(x)} ${f(top - h * 0.04)} ${f(x + sw)} ${f(top)} L${f(x + sw * 1.2)} ${f(y - h * 0.18)} Q${f(x + h * 0.3)} ${f(y - h * 0.2)} ${f(x + h * 0.3)} ${f(y - h * 0.06)} Q${f(x + h * 0.3)} ${f(y)} ${f(x + h * 0.2)} ${f(y)} H${f(x - h * 0.2)} Q${f(x - h * 0.3)} ${f(y)} ${f(x - h * 0.3)} ${f(y - h * 0.06)} Q${f(x - h * 0.3)} ${f(y - h * 0.2)} ${f(x - sw * 1.2)} ${f(y - h * 0.18)} Z`
    : `M${f(x - sw)} ${f(top)} Q${f(x - sw * 1.05)} ${f(top - h * 0.03)} ${f(x)} ${f(top - h * 0.04)} Q${f(x + sw * 1.05)} ${f(top - h * 0.03)} ${f(x + sw)} ${f(top)} L${f(x + hw)} ${f(y)} Q${f(x)} ${f(y + h * 0.03)} ${f(x - hw)} ${f(y)} Z`;
  out += p.shape(robe, o.cloth, { line: 0.5 });
  // A fold line and a belt / hem trim.
  out += p.line(
    `M${f(x + dir * sw * 0.2)} ${f(top + h * 0.2)} L${f(x + dir * hw * 0.35)} ${f(y - h * 0.02)}`,
    darken(o.cloth, 0.3),
    0.5,
    0.8,
  );
  if (o.trim)
    out += p.shape(
      `M${f(x - sw * 1.05)} ${f(top)} Q${f(x)} ${f(top + h * 0.1)} ${f(x + sw * 1.05)} ${f(top)} L${f(x + sw * 1.15)} ${f(top + h * 0.22)} Q${f(x)} ${f(top + h * 0.3)} ${f(x - sw * 1.15)} ${f(top + h * 0.22)} Z`,
      o.trim,
      { line: 0.4 },
    );
  // Arm.
  const sx = x + dir * sw * 0.9;
  const sy = top + h * 0.04;
  let ax = x + dir * h * 0.2;
  let ay = top + h * 0.28;
  if (o.pose === 'raise') {
    ax = x + dir * h * 0.24;
    ay = top - h * 0.12;
  } else if (o.pose === 'offer' || o.pose === 'book' || o.pose === 'lantern') {
    ax = x + dir * h * 0.24;
    ay = top + h * 0.16;
  } else if (o.pose === 'carry') {
    ax = x + dir * h * 0.08;
    ay = top - h * 0.05;
  } else if (o.pose === 'tool') {
    ax = x + dir * h * 0.26;
    ay = top + h * 0.1;
  } else if (o.pose === 'spear' || o.pose === 'banner' || o.pose === 'staff') {
    ax = handX;
    ay = handY;
  }
  out += p.line(
    `M${f(sx)} ${f(sy)} L${f(ax)} ${f(ay)}`,
    darken(o.cloth, 0.12),
    Math.max(1, h * 0.07),
  );
  out += p.line(`M${f(sx)} ${f(sy)} L${f(ax)} ${f(ay)}`, INK, 0.25, 0.6);
  out += `<circle cx="${f(ax)}" cy="${f(ay)}" r="${f(h * 0.035)}" fill="${o.skin}" stroke="${INK}" stroke-width="0.3"/>`;
  if (o.pose === 'book')
    out += p.shape(
      `M${f(ax - h * 0.02)} ${f(ay - h * 0.08)} h${f(dir * h * 0.14)} v${f(h * 0.1)} h-${f(dir * h * 0.14)} Z`,
      '#8a2a22',
      { line: 0.4 },
    );
  if (o.pose === 'offer')
    out += p.shape(
      `M${f(ax)} ${f(ay - h * 0.04)} h${f(dir * h * 0.12)} v-${f(h * 0.08)} h-${f(dir * h * 0.12)} Z`,
      GOLD,
      { line: 0.4 },
    );
  if (o.pose === 'carry')
    out += p.shape(
      `M${f(x - h * 0.12)} ${f(top - h * 0.27)} h${f(h * 0.24)} v${f(h * 0.12)} h-${f(h * 0.24)} Z`,
      '#b08a5a',
      { line: 0.4 },
    );
  if (o.pose === 'lantern')
    out += `<circle cx="${f(ax + dir * h * 0.02)}" cy="${f(ay + h * 0.06)}" r="${f(h * 0.05)}" fill="#f3d27a" stroke="${INK}" stroke-width="0.3"/>`;
  if (o.pose === 'tool')
    out += p.line(
      `M${f(ax)} ${f(ay)} l${f(dir * h * 0.1)} -${f(h * 0.14)}`,
      '#5a3e22',
      Math.max(0.8, h * 0.04),
    );
  if (o.shield) {
    const shx = x - dir * sw * 0.2;
    out += `<ellipse cx="${f(shx)}" cy="${f(top + h * 0.32)}" rx="${f(h * 0.13)}" ry="${f(h * 0.17)}" fill="${o.flag ?? '#a8352b'}" stroke="${INK}" stroke-width="0.5"/>`;
    out += `<circle cx="${f(shx)}" cy="${f(top + h * 0.32)}" r="${f(h * 0.035)}" fill="${GOLD}" stroke="${INK}" stroke-width="0.3"/>`;
  }
  // Head.
  out += headShape(p, x, hy, headR, o);
  return out;
}

function headShape(p: Pen, x: number, y: number, r: number, o: FigureOpts): string {
  const hair = '#2a1d14';
  const face = `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${o.skin}" stroke="${INK}" stroke-width="0.45"/>`;
  const t = o.trim ?? darken(o.cloth, 0.2);
  switch (o.head) {
    case 'hood':
      return (
        p.shape(
          `M${f(x - r * 1.3)} ${f(y + r * 1.4)} Q${f(x - r * 1.5)} ${f(y - r * 1.6)} ${f(x)} ${f(y - r * 1.5)} Q${f(x + r * 1.5)} ${f(y - r * 1.6)} ${f(x + r * 1.3)} ${f(y + r * 1.4)} Z`,
          t,
          { line: 0.45 },
        ) + face
      );
    case 'veil':
      return (
        p.shape(
          `M${f(x - r * 1.35)} ${f(y + r * 2.2)} Q${f(x - r * 1.6)} ${f(y - r * 1.7)} ${f(x)} ${f(y - r * 1.55)} Q${f(x + r * 1.6)} ${f(y - r * 1.7)} ${f(x + r * 1.35)} ${f(y + r * 2.2)} Z`,
          o.trim ?? '#efe6d2',
          { line: 0.45 },
        ) + face
      );
    case 'cap':
      return (
        face +
        p.shape(
          `M${f(x - r)} ${f(y - r * 0.2)} Q${f(x)} ${f(y - r * 1.9)} ${f(x + r)} ${f(y - r * 0.2)} Z`,
          t,
          { line: 0.4 },
        )
      );
    case 'turban':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.15)} ${f(y - r * 0.2)} Q${f(x - r * 1.3)} ${f(y - r * 1.7)} ${f(x)} ${f(y - r * 1.75)} Q${f(x + r * 1.3)} ${f(y - r * 1.7)} ${f(x + r * 1.15)} ${f(y - r * 0.2)} Z`,
          '#f2ece0',
          { line: 0.45 },
        ) +
        p.line(
          `M${f(x - r)} ${f(y - r * 0.8)} Q${f(x)} ${f(y - r * 1.3)} ${f(x + r)} ${f(y - r * 0.8)}`,
          '#c9bfa8',
          0.5,
        )
      );
    case 'wrap':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.1)} ${f(y - r * 0.1)} Q${f(x - r * 1.2)} ${f(y - r * 1.6)} ${f(x)} ${f(y - r * 1.6)} Q${f(x + r * 1.2)} ${f(y - r * 1.6)} ${f(x + r * 1.1)} ${f(y - r * 0.1)} L${f(x + r * 1.5)} ${f(y + r * 1.2)} L${f(x + r * 0.9)} ${f(y + r * 0.4)} Z`,
          t === o.cloth ? '#2a3f6a' : t,
          { line: 0.45 },
        )
      );
    case 'helmet':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.1)} ${f(y - r * 0.1)} Q${f(x - r)} ${f(y - r * 1.4)} ${f(x)} ${f(y - r * 2)} Q${f(x + r)} ${f(y - r * 1.4)} ${f(x + r * 1.1)} ${f(y - r * 0.1)} Z`,
          '#a9afb6',
          { line: 0.45 },
        ) +
        p.line(`M${f(x)} ${f(y - r * 0.2)} V${f(y + r * 0.5)}`, '#7a8086', 0.6)
      );
    case 'fur':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.05)} ${f(y - r * 0.3)} Q${f(x)} ${f(y - r * 2.1)} ${f(x + r * 1.05)} ${f(y - r * 0.3)} Z`,
          t,
          { line: 0.4 },
        ) +
        p.shape(
          `M${f(x - r * 1.2)} ${f(y - r * 0.1)} Q${f(x)} ${f(y - r * 0.8)} ${f(x + r * 1.2)} ${f(y - r * 0.1)} Q${f(x)} ${f(y - r * 0.4)} ${f(x - r * 1.2)} ${f(y - r * 0.1)} Z`,
          '#7a5a3a',
          { line: 0.4 },
        )
      );
    case 'conical':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.3)} ${f(y - r * 0.4)} L${f(x)} ${f(y - r * 2.6)} L${f(x + r * 1.3)} ${f(y - r * 0.4)} Q${f(x)} ${f(y - r * 0.1)} ${f(x - r * 1.3)} ${f(y - r * 0.4)} Z`,
          t,
          { line: 0.45 },
        ) +
        p.line(
          `M${f(x - r * 1.2)} ${f(y - r * 0.5)} Q${f(x)} ${f(y - r * 0.2)} ${f(x + r * 1.2)} ${f(y - r * 0.5)}`,
          '#e6dcc4',
          0.8,
        )
      );
    case 'black_cap':
      return (
        face +
        p.shape(
          `M${f(x - r * 0.95)} ${f(y - r * 0.3)} Q${f(x)} ${f(y - r * 2)} ${f(x + r * 0.95)} ${f(y - r * 0.3)} Z`,
          '#1f1b19',
          { line: 0.4 },
        ) +
        p.line(
          `M${f(x - r * 2)} ${f(y - r * 0.6)} H${f(x + r * 2)}`,
          '#1f1b19',
          Math.max(0.6, r * 0.25),
        )
      );
    case 'eboshi':
      return (
        face +
        p.shape(
          `M${f(x - r * 0.9)} ${f(y - r * 0.4)} L${f(x - r * 0.6)} ${f(y - r * 2.6)} Q${f(x + r * 0.2)} ${f(y - r * 3)} ${f(x + r * 0.7)} ${f(y - r * 2.2)} L${f(x + r * 0.9)} ${f(y - r * 0.4)} Z`,
          '#1f1b19',
          { line: 0.4 },
        )
      );
    case 'feather': {
      let out = face;
      for (const [dx, col] of [
        [-0.9, '#2a8a5a'],
        [-0.45, '#3aa06a'],
        [0, '#2a8a5a'],
        [0.45, '#3aa06a'],
        [0.9, '#2a8a5a'],
      ] as const)
        out += p.shape(
          `M${f(x + dx * r * 0.6)} ${f(y - r * 0.8)} Q${f(x + dx * r * 1.8)} ${f(y - r * 2.4)} ${f(x + dx * r * 1.4)} ${f(y - r * 3)} Q${f(x + dx * r * 1.1)} ${f(y - r * 2)} ${f(x + dx * r * 0.6)} ${f(y - r * 0.8)} Z`,
          col,
          { line: 0.35 },
        );
      out += p.shape(
        `M${f(x - r * 1.05)} ${f(y - r * 0.5)} Q${f(x)} ${f(y - r * 1.2)} ${f(x + r * 1.05)} ${f(y - r * 0.5)} L${f(x + r)} ${f(y - r * 0.1)} Q${f(x)} ${f(y - r * 0.7)} ${f(x - r)} ${f(y - r * 0.1)} Z`,
        '#c9a03a',
        { line: 0.35 },
      );
      return out;
    }
    case 'band':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.02)} ${f(y - r * 0.3)} Q${f(x)} ${f(y - r * 1.7)} ${f(x + r * 1.02)} ${f(y - r * 0.3)} Z`,
          hair,
          { line: 0.4 },
        ) +
        p.line(
          `M${f(x - r)} ${f(y - r * 0.45)} Q${f(x)} ${f(y - r * 0.9)} ${f(x + r)} ${f(y - r * 0.45)}`,
          '#a8352b',
          Math.max(0.7, r * 0.35),
        )
      );
    case 'topknot':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.02)} ${f(y - r * 0.2)} Q${f(x)} ${f(y - r * 1.8)} ${f(x + r * 1.02)} ${f(y - r * 0.2)} Z`,
          hair,
          { line: 0.4 },
        ) +
        `<circle cx="${f(x)}" cy="${f(y - r * 1.5)}" r="${f(r * 0.45)}" fill="${hair}" stroke="${INK}" stroke-width="0.35"/>`
      );
    case 'crown':
      return (
        face +
        p.shape(
          `M${f(x - r * 1.05)} ${f(y - r * 0.5)} L${f(x - r * 1.05)} ${f(y - r * 1.7)} L${f(x - r * 0.55)} ${f(y - r * 1.2)} L${f(x)} ${f(y - r * 1.9)} L${f(x + r * 0.55)} ${f(y - r * 1.2)} L${f(x + r * 1.05)} ${f(y - r * 1.7)} L${f(x + r * 1.05)} ${f(y - r * 0.5)} Z`,
          GOLD,
          { line: 0.45 },
        )
      );
    case 'hair':
    default:
      return (
        face +
        p.shape(
          `M${f(x - r * 1.05)} ${f(y + r * 0.2)} Q${f(x - r * 1.2)} ${f(y - r * 1.5)} ${f(x)} ${f(y - r * 1.25)} Q${f(x + r * 1.2)} ${f(y - r * 1.5)} ${f(x + r * 1.05)} ${f(y + r * 0.2)} Q${f(x)} ${f(y - r * 0.9)} ${f(x - r * 1.05)} ${f(y + r * 0.2)} Z`,
          hair,
          { line: 0.4 },
        )
      );
  }
}

/** A person of the scene's setting; `i` varies cloth and skin. */
export function person(
  c: Ctx,
  x: number,
  y: number,
  h: number,
  i: number,
  o: Partial<FigureOpts> = {},
): string {
  const s = c.s;
  const cloth = o.cloth ?? s.cloth[i % s.cloth.length]!;
  const skin = o.skin ?? s.skin[(i * 7 + 1) % s.skin.length]!;
  const trim = o.trim ?? s.cloth[(i + 2) % s.cloth.length]!;
  return figure(c.p, x, y, h, { cloth, skin, trim, head: o.head ?? s.head, ...o });
}

/** A crowd seen at a distance: rows of heads and shoulders. */
export function crowd(
  c: Ctx,
  x0: number,
  x1: number,
  y: number,
  h: number,
  rows = 2,
  o: { dark?: boolean; spears?: boolean; head?: HeadKind } = {},
): string {
  let out = '';
  for (let row = 0; row < rows; row++) {
    const yy = y + row * h * 0.35;
    const hh = h * (1 + row * 0.12);
    const step = hh * 0.36;
    let i = row;
    for (let x = x0 + (row % 2) * step * 0.5; x < x1; x += step) {
      const cloth = o.dark
        ? pick(c, ['#2a2622', '#3a302a', '#24282e'])
        : c.s.cloth[(i * 3 + row) % c.s.cloth.length]!;
      out += figure(c.p, x + rr(c, -1, 1), yy, hh, {
        cloth,
        skin: c.s.skin[i % c.s.skin.length]!,
        head: o.head ?? (i % 3 === 2 ? c.s.headF : c.s.head),
        trim: o.dark ? '#1f1b19' : c.s.cloth[(i + 1) % c.s.cloth.length]!,
        pose: o.spears && i % 2 === 0 ? 'spear' : 'stand',
      });
      i++;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Animals (facing right unless flipped)

function flipWrap(x: number, flip: boolean | undefined, body: string): string {
  return flip ? `<g transform="translate(${f(2 * x)} 0) scale(-1 1)">${body}</g>` : body;
}

export function horse(
  p: Pen,
  x: number,
  y: number,
  s: number,
  col: string,
  o: { flip?: boolean; rider?: FigureOpts; lance?: boolean; flag?: string; cloth?: string } = {},
): string {
  // s is the horse's height at the withers.
  const b = y - s * 0.55;
  let out = '';
  // legs
  for (const [lx, ly] of [
    [-0.45, 0.02],
    [-0.28, 0.05],
    [0.32, 0.02],
    [0.48, 0.06],
  ] as const)
    out += p.line(
      `M${f(x + lx * s)} ${f(b + s * 0.1)} L${f(x + lx * s + ly * s * 3)} ${f(y)}`,
      darken(col, 0.15),
      s * 0.07,
    );
  // body
  out += p.shape(
    `M${f(x - s * 0.55)} ${f(b)} Q${f(x - s * 0.6)} ${f(b - s * 0.35)} ${f(x - s * 0.2)} ${f(b - s * 0.32)} L${f(x + s * 0.35)} ${f(b - s * 0.3)} Q${f(x + s * 0.55)} ${f(b - s * 0.3)} ${f(x + s * 0.55)} ${f(b)} Q${f(x)} ${f(b + s * 0.22)} ${f(x - s * 0.55)} ${f(b)} Z`,
    col,
    { line: 0.5 },
  );
  // neck and head
  out += p.shape(
    `M${f(x + s * 0.35)} ${f(b - s * 0.25)} L${f(x + s * 0.62)} ${f(b - s * 0.72)} L${f(x + s * 0.92)} ${f(b - s * 0.5)} L${f(x + s * 0.86)} ${f(b - s * 0.42)} L${f(x + s * 0.66)} ${f(b - s * 0.5)} L${f(x + s * 0.55)} ${f(b - s * 0.05)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.line(
    `M${f(x + s * 0.38)} ${f(b - s * 0.3)} L${f(x + s * 0.6)} ${f(b - s * 0.75)}`,
    darken(col, 0.45),
    s * 0.06,
  );
  // tail
  out += p.line(
    `M${f(x - s * 0.55)} ${f(b - s * 0.2)} Q${f(x - s * 0.8)} ${f(b)} ${f(x - s * 0.7)} ${f(b + s * 0.35)}`,
    darken(col, 0.45),
    s * 0.07,
  );
  if (o.cloth)
    out += p.shape(
      `M${f(x - s * 0.2)} ${f(b - s * 0.3)} L${f(x + s * 0.2)} ${f(b - s * 0.3)} L${f(x + s * 0.24)} ${f(b + s * 0.08)} L${f(x - s * 0.24)} ${f(b + s * 0.08)} Z`,
      o.cloth,
      { line: 0.4 },
    );
  if (o.rider) {
    const rx = x - s * 0.02;
    const ry = b - s * 0.2;
    const rh = s * 1.05;
    out += figure(p, rx, ry + rh * 0.1, rh * 0.75, {
      ...o.rider,
      pose: o.lance ? 'spear' : o.flag ? 'banner' : 'stand',
      flag: o.flag ?? o.rider.flag,
    });
    out += p.line(
      `M${f(rx + s * 0.05)} ${f(ry - s * 0.02)} L${f(rx + s * 0.1)} ${f(b + s * 0.05)}`,
      darken(o.rider.cloth, 0.25),
      s * 0.08,
    );
  }
  return flipWrap(x, o.flip, out);
}

export function camel(
  p: Pen,
  x: number,
  y: number,
  s: number,
  o: { flip?: boolean; load?: string; rider?: FigureOpts } = {},
): string {
  const col = '#c49a62';
  const b = y - s * 0.62;
  let out = '';
  for (const lx of [-0.4, -0.28, 0.3, 0.42])
    out += p.line(
      `M${f(x + lx * s)} ${f(b + s * 0.05)} L${f(x + lx * s)} ${f(y)}`,
      darken(col, 0.15),
      s * 0.06,
    );
  out += p.shape(
    `M${f(x - s * 0.5)} ${f(b)} Q${f(x - s * 0.5)} ${f(b - s * 0.2)} ${f(x - s * 0.25)} ${f(b - s * 0.25)} Q${f(x - s * 0.05)} ${f(b - s * 0.6)} ${f(x + s * 0.18)} ${f(b - s * 0.25)} L${f(x + s * 0.4)} ${f(b - s * 0.18)} Q${f(x + s * 0.5)} ${f(b)} ${f(x + s * 0.4)} ${f(b + s * 0.1)} Q${f(x)} ${f(b + s * 0.15)} ${f(x - s * 0.5)} ${f(b)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.shape(
    `M${f(x + s * 0.38)} ${f(b - s * 0.12)} Q${f(x + s * 0.62)} ${f(b - s * 0.05)} ${f(x + s * 0.62)} ${f(b - s * 0.45)} L${f(x + s * 0.8)} ${f(b - s * 0.45)} L${f(x + s * 0.8)} ${f(b - s * 0.36)} L${f(x + s * 0.68)} ${f(b - s * 0.36)} Q${f(x + s * 0.68)} ${f(b + s * 0.05)} ${f(x + s * 0.42)} ${f(b + s * 0.04)} Z`,
    col,
    { line: 0.5 },
  );
  if (o.load)
    out += p.shape(
      `M${f(x - s * 0.3)} ${f(b - s * 0.3)} h${f(s * 0.5)} v${f(s * 0.28)} h-${f(s * 0.5)} Z`,
      o.load,
      { line: 0.45 },
    );
  if (o.rider)
    out += figure(p, x - s * 0.05, b - s * 0.3, s * 0.7, {
      ...o.rider,
      pose: o.rider.pose ?? 'stand',
    });
  return flipWrap(x, o.flip, out);
}

export function llama(
  p: Pen,
  x: number,
  y: number,
  s: number,
  o: { flip?: boolean; load?: string; col?: string } = {},
): string {
  const col = o.col ?? '#e6dccb';
  const b = y - s * 0.5;
  let out = '';
  for (const lx of [-0.32, -0.2, 0.22, 0.32])
    out += p.line(
      `M${f(x + lx * s)} ${f(b)} L${f(x + lx * s)} ${f(y)}`,
      darken(col, 0.3),
      s * 0.06,
    );
  out += p.shape(
    `M${f(x - s * 0.4)} ${f(b)} Q${f(x - s * 0.42)} ${f(b - s * 0.28)} ${f(x - s * 0.1)} ${f(b - s * 0.26)} L${f(x + s * 0.3)} ${f(b - s * 0.26)} Q${f(x + s * 0.42)} ${f(b - s * 0.1)} ${f(x + s * 0.36)} ${f(b + s * 0.06)} Q${f(x)} ${f(b + s * 0.12)} ${f(x - s * 0.4)} ${f(b)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.shape(
    `M${f(x + s * 0.24)} ${f(b - s * 0.2)} L${f(x + s * 0.3)} ${f(b - s * 0.95)} L${f(x + s * 0.5)} ${f(b - s * 0.9)} L${f(x + s * 0.5)} ${f(b - s * 0.82)} L${f(x + s * 0.4)} ${f(b - s * 0.8)} L${f(x + s * 0.38)} ${f(b - s * 0.15)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.line(
    `M${f(x + s * 0.32)} ${f(b - s * 0.95)} l0 -${f(s * 0.1)} M${f(x + s * 0.38)} ${f(b - s * 0.95)} l0.6 -${f(s * 0.1)}`,
    INK,
    0.6,
  );
  if (o.load)
    out += p.shape(
      `M${f(x - s * 0.26)} ${f(b - s * 0.36)} h${f(s * 0.44)} v${f(s * 0.28)} h-${f(s * 0.44)} Z`,
      o.load,
      { line: 0.45 },
    );
  return flipWrap(x, o.flip, out);
}

export function elephant(
  p: Pen,
  x: number,
  y: number,
  s: number,
  o: { flip?: boolean; cloth?: string; rider?: FigureOpts } = {},
): string {
  const col = '#8e8a86';
  const b = y - s * 0.4;
  let out = '';
  for (const lx of [-0.38, -0.2, 0.18, 0.36])
    out += p.shape(
      `M${f(x + lx * s - s * 0.06)} ${f(b)} h${f(s * 0.12)} V${f(y)} h-${f(s * 0.12)} Z`,
      darken(col, 0.1),
      { line: 0.4 },
    );
  out += p.shape(
    `M${f(x - s * 0.5)} ${f(b + s * 0.05)} Q${f(x - s * 0.55)} ${f(b - s * 0.6)} ${f(x)} ${f(b - s * 0.6)} Q${f(x + s * 0.45)} ${f(b - s * 0.6)} ${f(x + s * 0.5)} ${f(b - s * 0.2)} Q${f(x + s * 0.4)} ${f(b + s * 0.15)} ${f(x - s * 0.5)} ${f(b + s * 0.05)} Z`,
    col,
    { line: 0.5 },
  );
  // head and trunk
  out += p.shape(
    `M${f(x + s * 0.35)} ${f(b - s * 0.5)} Q${f(x + s * 0.7)} ${f(b - s * 0.55)} ${f(x + s * 0.68)} ${f(b - s * 0.15)} Q${f(x + s * 0.7)} ${f(b + s * 0.2)} ${f(x + s * 0.78)} ${f(b + s * 0.35)} L${f(x + s * 0.7)} ${f(b + s * 0.37)} Q${f(x + s * 0.58)} ${f(b + s * 0.1)} ${f(x + s * 0.5)} ${f(b - s * 0.05)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.shape(
    `M${f(x + s * 0.38)} ${f(b - s * 0.42)} Q${f(x + s * 0.2)} ${f(b - s * 0.3)} ${f(x + s * 0.4)} ${f(b - s * 0.08)} Z`,
    darken(col, 0.12),
    { line: 0.4 },
  );
  out += p.line(
    `M${f(x + s * 0.62)} ${f(b - s * 0.05)} q${f(s * 0.1)} 0 ${f(s * 0.14)} -${f(s * 0.06)}`,
    '#f2ece0',
    s * 0.04,
  );
  if (o.cloth)
    out += p.shape(
      `M${f(x - s * 0.25)} ${f(b - s * 0.58)} L${f(x + s * 0.25)} ${f(b - s * 0.58)} L${f(x + s * 0.28)} ${f(b - s * 0.15)} L${f(x - s * 0.28)} ${f(b - s * 0.15)} Z`,
      o.cloth,
      { line: 0.45 },
    );
  if (o.rider) out += figure(p, x + s * 0.15, b - s * 0.55, s * 0.5, o.rider);
  return flipWrap(x, o.flip, out);
}

export function sheep(p: Pen, x: number, y: number, s: number, col = '#f0ebe0'): string {
  return (
    p.line(
      `M${f(x - s * 0.3)} ${f(y - s * 0.3)} V${f(y)} M${f(x + s * 0.3)} ${f(y - s * 0.3)} V${f(y)}`,
      INK,
      0.6,
    ) +
    p.shape(
      `M${f(x - s * 0.5)} ${f(y - s * 0.35)} Q${f(x - s * 0.5)} ${f(y - s * 0.85)} ${f(x)} ${f(y - s * 0.8)} Q${f(x + s * 0.5)} ${f(y - s * 0.85)} ${f(x + s * 0.5)} ${f(y - s * 0.35)} Q${f(x)} ${f(y - s * 0.15)} ${f(x - s * 0.5)} ${f(y - s * 0.35)} Z`,
      col,
      { line: 0.4 },
    ) +
    `<circle cx="${f(x + s * 0.55)}" cy="${f(y - s * 0.62)}" r="${f(s * 0.17)}" fill="#3a302a" stroke="${INK}" stroke-width="0.3"/>`
  );
}

export function ox(p: Pen, x: number, y: number, s: number, flip = false): string {
  const col = '#8a6a4a';
  const b = y - s * 0.45;
  let out = '';
  for (const lx of [-0.38, -0.25, 0.25, 0.38])
    out += p.line(
      `M${f(x + lx * s)} ${f(b)} L${f(x + lx * s)} ${f(y)}`,
      darken(col, 0.2),
      s * 0.08,
    );
  out += p.shape(
    `M${f(x - s * 0.5)} ${f(b)} Q${f(x - s * 0.5)} ${f(b - s * 0.4)} ${f(x - s * 0.1)} ${f(b - s * 0.38)} L${f(x + s * 0.4)} ${f(b - s * 0.4)} Q${f(x + s * 0.5)} ${f(b - s * 0.1)} ${f(x + s * 0.42)} ${f(b + s * 0.06)} Q${f(x)} ${f(b + s * 0.12)} ${f(x - s * 0.5)} ${f(b)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.shape(
    `M${f(x + s * 0.38)} ${f(b - s * 0.38)} L${f(x + s * 0.68)} ${f(b - s * 0.3)} L${f(x + s * 0.66)} ${f(b - s * 0.05)} L${f(x + s * 0.45)} ${f(b - s * 0.08)} Z`,
    col,
    { line: 0.5 },
  );
  out += p.line(
    `M${f(x + s * 0.5)} ${f(b - s * 0.38)} q${f(s * 0.06)} -${f(s * 0.14)} ${f(s * 0.16)} -${f(s * 0.12)}`,
    '#efe6d2',
    s * 0.04,
  );
  return flipWrap(x, flip, out);
}

// ---------------------------------------------------------------------------
// Ships (facing right unless flipped); (x, y) is the waterline centre, s the hull length.

export function ship(
  c: Ctx,
  kind: ShipKind,
  x: number,
  y: number,
  s: number,
  o: { flip?: boolean; sail?: string; crew?: number } = {},
): string {
  const p = c.p;
  const wood = '#7a5232';
  const sail =
    o.sail ?? (kind === 'junk' ? '#b0573a' : kind === 'longship' ? '#a8352b' : '#efe6d2');
  let out = '';
  const h = s * 0.16;
  const crew = (n: number, deckY: number, spread: number) => {
    let r = '';
    for (let i = 0; i < n; i++) {
      const fx = x - spread / 2 + (spread * (i + 0.5)) / n;
      r += figure(p, fx, deckY, s * 0.13, {
        cloth: c.s.cloth[i % c.s.cloth.length]!,
        skin: c.s.skin[i % c.s.skin.length]!,
        head: kind === 'longship' ? 'helmet' : c.s.head,
      });
    }
    return r;
  };
  switch (kind) {
    case 'longship': {
      out += p.line(`M${f(x)} ${f(y - h)} V${f(y - s * 0.62)}`, wood, s * 0.018);
      out += p.shape(
        `M${f(x - s * 0.2)} ${f(y - s * 0.6)} H${f(x + s * 0.2)} L${f(x + s * 0.22)} ${f(y - h * 1.2)} H${f(x - s * 0.22)} Z`,
        sail,
        { line: 0.5 },
      );
      for (let i = 0; i < 3; i++)
        out += p.shape(
          `M${f(x - s * 0.2 + i * s * 0.14)} ${f(y - s * 0.6)} h${f(s * 0.07)} L${f(x - s * 0.2 + i * s * 0.14 + s * 0.08)} ${f(y - h * 1.2)} h-${f(s * 0.07)} Z`,
          '#efe6d2',
          { line: false },
        );
      out += crew(o.crew ?? 0, y - h * 0.8, s * 0.5);
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y - h * 2.2)} Q${f(x - s * 0.42)} ${f(y)} ${f(x - s * 0.2)} ${f(y)} H${f(x + s * 0.2)} Q${f(x + s * 0.42)} ${f(y)} ${f(x + s * 0.5)} ${f(y - h * 2.2)} Q${f(x + s * 0.4)} ${f(y - h * 0.8)} ${f(x + s * 0.3)} ${f(y - h * 0.9)} H${f(x - s * 0.3)} Q${f(x - s * 0.4)} ${f(y - h * 0.8)} ${f(x - s * 0.5)} ${f(y - h * 2.2)} Z`,
        wood,
        { line: 0.6 },
      );
      for (let i = 0; i < 6; i++) {
        const sx = x - s * 0.25 + i * s * 0.1;
        out += `<circle cx="${f(sx)}" cy="${f(y - h * 0.65)}" r="${f(s * 0.035)}" fill="${i % 2 ? '#d6b157' : '#a8352b'}" stroke="${INK}" stroke-width="0.35"/>`;
      }
      break;
    }
    case 'cog': {
      out += p.line(`M${f(x)} ${f(y - h * 1.5)} V${f(y - s * 0.75)}`, wood, s * 0.02);
      out += p.shape(
        `M${f(x - s * 0.22)} ${f(y - s * 0.7)} Q${f(x)} ${f(y - s * 0.74)} ${f(x + s * 0.22)} ${f(y - s * 0.7)} Q${f(x + s * 0.28)} ${f(y - s * 0.45)} ${f(x + s * 0.22)} ${f(y - h * 1.8)} H${f(x - s * 0.22)} Q${f(x - s * 0.16)} ${f(y - s * 0.45)} ${f(x - s * 0.22)} ${f(y - s * 0.7)} Z`,
        sail,
        { line: 0.5 },
      );
      out += p.line(
        `M${f(x)} ${f(y - s * 0.7)} V${f(y - h * 1.8)} M${f(x - s * 0.2)} ${f(y - s * 0.45)} H${f(x + s * 0.24)}`,
        '#a8352b',
        s * 0.03,
        0.8,
      );
      out += crew(o.crew ?? 0, y - h * 1.3, s * 0.4);
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y - h * 2)} L${f(x - s * 0.38)} ${f(y)} H${f(x + s * 0.38)} L${f(x + s * 0.5)} ${f(y - h * 2)} Z`,
        wood,
        { line: 0.6 },
      );
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y - h * 2)} h${f(s * 0.18)} v-${f(h)} h-${f(s * 0.18)} Z M${f(x + s * 0.32)} ${f(y - h * 2)} h${f(s * 0.18)} v-${f(h * 1.2)} h-${f(s * 0.18)} Z`,
        '#a07a4a',
        { line: 0.5 },
      );
      out += p.line(`M${f(x - s * 0.44)} ${f(y - h)} H${f(x + s * 0.44)}`, darken(wood, 0.3), 0.6);
      break;
    }
    case 'galley': {
      for (let i = 0; i < 9; i++)
        out += p.line(
          `M${f(x - s * 0.32 + i * s * 0.08)} ${f(y - h * 0.6)} l-${f(s * 0.06)} ${f(h * 1.6)}`,
          darken(wood, 0.2),
          0.8,
        );
      out += p.line(`M${f(x - s * 0.05)} ${f(y - h)} V${f(y - s * 0.6)}`, wood, s * 0.016);
      out += p.shape(
        `M${f(x - s * 0.05)} ${f(y - s * 0.58)} L${f(x - s * 0.34)} ${f(y - h * 1.6)} Q${f(x - s * 0.05)} ${f(y - h * 1.4)} ${f(x + s * 0.24)} ${f(y - s * 0.62)} Z`,
        sail,
        { line: 0.5 },
      );
      out += crew(o.crew ?? 0, y - h * 0.9, s * 0.5);
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y - h * 1.6)} Q${f(x - s * 0.4)} ${f(y)} ${f(x - s * 0.2)} ${f(y)} H${f(x + s * 0.35)} L${f(x + s * 0.55)} ${f(y - h * 0.3)} L${f(x + s * 0.4)} ${f(y - h)} H${f(x - s * 0.35)} Z`,
        '#6a3a2a',
        { line: 0.6 },
      );
      out += p.line(`M${f(x - s * 0.38)} ${f(y - h * 0.55)} H${f(x + s * 0.42)}`, GOLD, 0.8);
      break;
    }
    case 'dhow':
    case 'indian': {
      out += p.line(
        `M${f(x + s * 0.02)} ${f(y - h)} L${f(x - s * 0.02)} ${f(y - s * 0.62)}`,
        wood,
        s * 0.018,
      );
      if (kind === 'dhow')
        out += p.shape(
          `M${f(x - s * 0.36)} ${f(y - h * 1.6)} L${f(x + s * 0.2)} ${f(y - s * 0.72)} Q${f(x + s * 0.18)} ${f(y - s * 0.3)} ${f(x + s * 0.26)} ${f(y - h * 1.4)} Z`,
          sail,
          { line: 0.5 },
        );
      else {
        out += p.shape(
          `M${f(x - s * 0.2)} ${f(y - s * 0.6)} H${f(x + s * 0.18)} L${f(x + s * 0.2)} ${f(y - h * 1.5)} H${f(x - s * 0.22)} Z`,
          sail,
          { line: 0.5 },
        );
        out += p.line(
          `M${f(x - s * 0.2)} ${f(y - s * 0.45)} H${f(x + s * 0.19)} M${f(x - s * 0.21)} ${f(y - s * 0.3)} H${f(x + s * 0.19)}`,
          '#a8573a',
          0.8,
        );
      }
      out += crew(o.crew ?? 0, y - h * 1.1, s * 0.4);
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y - h * 1.8)} Q${f(x - s * 0.3)} ${f(y)} ${f(x)} ${f(y)} Q${f(x + s * 0.35)} ${f(y)} ${f(x + s * 0.52)} ${f(y - h * 2.2)} L${f(x + s * 0.4)} ${f(y - h * 1.2)} H${f(x - s * 0.38)} Z`,
        wood,
        { line: 0.6 },
      );
      out += p.line(
        `M${f(x - s * 0.36)} ${f(y - h * 0.8)} H${f(x + s * 0.38)}`,
        kind === 'indian' ? '#d4a23a' : '#efe6d2',
        0.7,
      );
      break;
    }
    case 'junk':
    case 'jong': {
      const masts = kind === 'junk' ? [-0.16, 0.12] : [-0.12, 0.14];
      for (const m of masts) {
        const mx = x + m * s;
        out += p.line(`M${f(mx)} ${f(y - h)} V${f(y - s * 0.66)}`, wood, s * 0.016);
        if (kind === 'junk') {
          out += p.shape(
            `M${f(mx - s * 0.12)} ${f(y - s * 0.64)} H${f(mx + s * 0.1)} L${f(mx + s * 0.13)} ${f(y - h * 1.9)} H${f(mx - s * 0.14)} Z`,
            sail,
            { line: 0.5 },
          );
          for (let k = 1; k < 5; k++) {
            const yy = y - s * 0.64 + ((s * 0.64 - h * 1.9) * k) / 5;
            out += p.line(
              `M${f(mx - s * 0.13)} ${f(yy)} H${f(mx + s * 0.11)}`,
              darken(sail, 0.35),
              0.6,
            );
          }
        } else {
          out += p.shape(
            `M${f(mx - s * 0.14)} ${f(y - s * 0.5)} L${f(mx + s * 0.06)} ${f(y - s * 0.72)} L${f(mx + s * 0.16)} ${f(y - s * 0.34)} L${f(mx - s * 0.04)} ${f(y - h * 1.6)} Z`,
            '#d9c49a',
            { line: 0.5 },
          );
          out += p.line(
            `M${f(mx - s * 0.09)} ${f(y - s * 0.55)} L${f(mx + s * 0.1)} ${f(y - s * 0.42)}`,
            '#a07a4a',
            0.6,
          );
        }
      }
      out += crew(o.crew ?? 0, y - h * 1.2, s * 0.4);
      if (kind === 'junk')
        out += p.shape(
          `M${f(x - s * 0.5)} ${f(y - h * 2.4)} L${f(x - s * 0.36)} ${f(y)} H${f(x + s * 0.36)} Q${f(x + s * 0.5)} ${f(y - h)} ${f(x + s * 0.48)} ${f(y - h * 1.9)} H${f(x - s * 0.36)} L${f(x - s * 0.36)} ${f(y - h * 2.4)} Z`,
          '#6a3a22',
          { line: 0.6 },
        );
      else
        out += p.shape(
          `M${f(x - s * 0.5)} ${f(y - h * 1.9)} Q${f(x - s * 0.35)} ${f(y)} ${f(x)} ${f(y)} Q${f(x + s * 0.35)} ${f(y)} ${f(x + s * 0.5)} ${f(y - h * 1.9)} L${f(x + s * 0.38)} ${f(y - h * 1.3)} H${f(x - s * 0.38)} Z`,
          '#7a4a2a',
          { line: 0.6 },
        );
      out += p.line(`M${f(x - s * 0.36)} ${f(y - h * 0.8)} H${f(x + s * 0.4)}`, '#c9a03a', 0.8);
      break;
    }
    case 'caravel': {
      const hc = s * 0.08;
      out += p.line(
        `M${f(x - s * 0.08)} ${f(y - hc)} V${f(y - s * 0.78)} M${f(x + s * 0.2)} ${f(y - hc)} V${f(y - s * 0.6)}`,
        wood,
        s * 0.014,
      );
      out += p.shape(
        `M${f(x - s * 0.08)} ${f(y - s * 0.76)} L${f(x - s * 0.4)} ${f(y - hc * 2.2)} Q${f(x - s * 0.12)} ${f(y - hc * 1.6)} ${f(x + s * 0.1)} ${f(y - hc * 2.4)} Q${f(x - s * 0.02)} ${f(y - s * 0.45)} ${f(x - s * 0.08)} ${f(y - s * 0.76)} Z`,
        sail,
        { line: 0.5 },
      );
      out += p.shape(
        `M${f(x + s * 0.2)} ${f(y - s * 0.58)} L${f(x + s * 0.02)} ${f(y - hc * 2.4)} Q${f(x + s * 0.2)} ${f(y - hc * 1.9)} ${f(x + s * 0.36)} ${f(y - hc * 2.4)} Q${f(x + s * 0.26)} ${f(y - s * 0.4)} ${f(x + s * 0.2)} ${f(y - s * 0.58)} Z`,
        sail,
        { line: 0.5 },
      );
      out += p.line(
        `M${f(x - s * 0.18)} ${f(y - s * 0.5)} V${f(y - s * 0.36)} M${f(x - s * 0.24)} ${f(y - s * 0.44)} H${f(x - s * 0.12)}`,
        '#a8352b',
        Math.max(1, s * 0.012),
      );
      out += crew(o.crew ?? 0, y - hc * 1.5, s * 0.3);
      out += p.shape(
        `M${f(x - s * 0.5)} ${f(y - hc * 2.6)} Q${f(x - s * 0.42)} ${f(y)} ${f(x - s * 0.2)} ${f(y)} H${f(x + s * 0.3)} Q${f(x + s * 0.48)} ${f(y - hc)} ${f(x + s * 0.52)} ${f(y - hc * 2.2)} H${f(x - s * 0.32)} L${f(x - s * 0.34)} ${f(y - hc * 2.6)} Z`,
        wood,
        { line: 0.6 },
      );
      out += p.line(
        `M${f(x - s * 0.44)} ${f(y - hc * 1.2)} H${f(x + s * 0.44)}`,
        darken(wood, 0.35),
        0.6,
      );
      break;
    }
    case 'voyaging_canoe': {
      // Two slim hulls joined by a deck with a small shelter, under a crab-claw sail.
      const hh = s * 0.06;
      const gap = s * 0.09;
      const hull = (yb: number, col: string) =>
        p.shape(
          `M${f(x - s * 0.5)} ${f(yb - hh * 1.8)} Q${f(x - s * 0.42)} ${f(yb)} ${f(x - s * 0.15)} ${f(yb)} H${f(x + s * 0.25)} Q${f(x + s * 0.44)} ${f(yb)} ${f(x + s * 0.5)} ${f(yb - hh * 1.8)} Q${f(x + s * 0.3)} ${f(yb - hh)} ${f(x)} ${f(yb - hh)} Q${f(x - s * 0.3)} ${f(yb - hh)} ${f(x - s * 0.5)} ${f(yb - hh * 1.8)} Z`,
          col,
          { line: 0.55 },
        );
      out += hull(y - gap, darken(wood, 0.18));
      const deck = y - gap - hh * 0.9;
      out += p.shape(
        `M${f(x - s * 0.36)} ${f(deck)} h${f(s * 0.72)} v${f(gap)} h-${f(s * 0.72)} Z`,
        '#a07a4a',
        { line: 0.45 },
      );
      for (let k = 1; k < 8; k++)
        out += p.line(`M${f(x - s * 0.36 + k * s * 0.09)} ${f(deck)} v${f(gap)}`, '#7a5a34', 0.5);
      out += p.shape(
        `M${f(x + s * 0.16)} ${f(deck)} V${f(deck - s * 0.07)} L${f(x + s * 0.22)} ${f(deck - s * 0.11)} L${f(x + s * 0.28)} ${f(deck - s * 0.07)} V${f(deck)} Z`,
        '#c4a05a',
        { line: 0.45 },
      );
      const mx = x - s * 0.06;
      out += p.line(
        `M${f(mx)} ${f(deck + gap * 0.5)} L${f(mx + s * 0.02)} ${f(y - s * 0.42)}`,
        wood,
        s * 0.016,
      );
      out += p.shape(
        `M${f(mx + s * 0.02)} ${f(deck)} Q${f(mx - s * 0.3)} ${f(y - s * 0.5)} ${f(mx - s * 0.14)} ${f(y - s * 0.82)} Q${f(mx - s * 0.06)} ${f(y - s * 0.55)} ${f(mx + s * 0.02)} ${f(y - s * 0.42)} Q${f(mx + s * 0.12)} ${f(y - s * 0.68)} ${f(mx + s * 0.26)} ${f(y - s * 0.74)} Q${f(mx + s * 0.22)} ${f(y - s * 0.34)} ${f(mx + s * 0.02)} ${f(deck)} Z`,
        o.sail ?? '#d9c08a',
        { line: 0.5 },
      );
      out += p.line(
        `M${f(mx - s * 0.08)} ${f(y - s * 0.66)} L${f(mx + s * 0.01)} ${f(deck - s * 0.02)} M${f(mx + s * 0.14)} ${f(y - s * 0.62)} L${f(mx + s * 0.04)} ${f(deck - s * 0.02)}`,
        '#a07a4a',
        0.5,
      );
      out += crew(o.crew ?? 0, deck + gap * 0.6, s * 0.5);
      out += hull(y, wood);
      break;
    }
  }
  // A short wake line under the hull.
  out += c.p.line(
    `M${f(x - s * 0.45)} ${f(y + 2)} q${f(s * 0.1)} 2 ${f(s * 0.2)} 0 q${f(s * 0.1)} -2 ${f(s * 0.2)} 0`,
    lighten(c.s.water, 0.5),
    0.7,
    0.8,
  );
  return flipWrap(x, o.flip, out);
}

// ---------------------------------------------------------------------------
// Small structures

export function yurt(
  p: Pen,
  x: number,
  y: number,
  s: number,
  col = '#e6dcc4',
  band = '#a8352b',
): string {
  return (
    p.shape(
      `M${f(x - s * 0.5)} ${f(y)} V${f(y - s * 0.35)} Q${f(x)} ${f(y - s * 0.75)} ${f(x + s * 0.5)} ${f(y - s * 0.35)} V${f(y)} Z`,
      col,
      { line: 0.55 },
    ) +
    p.line(
      `M${f(x - s * 0.5)} ${f(y - s * 0.3)} Q${f(x)} ${f(y - s * 0.4)} ${f(x + s * 0.5)} ${f(y - s * 0.3)}`,
      band,
      s * 0.05,
    ) +
    p.shape(
      `M${f(x - s * 0.08)} ${f(y)} V${f(y - s * 0.22)} H${f(x + s * 0.08)} V${f(y)} Z`,
      '#a8352b',
      { line: 0.45 },
    )
  );
}

export function tent(
  p: Pen,
  x: number,
  y: number,
  s: number,
  col: string,
  stripe = '#efe6d2',
  flag?: string,
): string {
  let out = p.shape(
    `M${f(x - s * 0.5)} ${f(y)} L${f(x - s * 0.35)} ${f(y - s * 0.4)} L${f(x)} ${f(y - s * 0.7)} L${f(x + s * 0.35)} ${f(y - s * 0.4)} L${f(x + s * 0.5)} ${f(y)} Z`,
    col,
    { line: 0.55 },
  );
  out += p.line(
    `M${f(x - s * 0.2)} ${f(y - s * 0.55)} L${f(x - s * 0.28)} ${f(y)} M${f(x + s * 0.2)} ${f(y - s * 0.55)} L${f(x + s * 0.28)} ${f(y)}`,
    stripe,
    s * 0.05,
  );
  out += p.shape(
    `M${f(x - s * 0.08)} ${f(y)} L${f(x)} ${f(y - s * 0.3)} L${f(x + s * 0.08)} ${f(y)} Z`,
    darken(col, 0.4),
    { line: 0.4 },
  );
  if (flag) {
    out += p.line(`M${f(x)} ${f(y - s * 0.7)} V${f(y - s * 0.95)}`, INK, 0.6);
    out += p.shape(
      `M${f(x)} ${f(y - s * 0.95)} l${f(s * 0.18)} ${f(s * 0.04)} l-${f(s * 0.18)} ${f(s * 0.06)} Z`,
      flag,
      { line: 0.4 },
    );
  }
  return out;
}

export function chest(p: Pen, x: number, y: number, s: number, fill: 'silver' | 'gold'): string {
  const coin = fill === 'gold' ? '#e8c45a' : '#d8dce0';
  let out = p.shape(
    `M${f(x - s * 0.5)} ${f(y)} V${f(y - s * 0.5)} H${f(x + s * 0.5)} V${f(y)} Z`,
    '#7a4a2a',
    { line: 0.55 },
  );
  out += p.line(
    `M${f(x - s * 0.5)} ${f(y - s * 0.25)} H${f(x + s * 0.5)} M${f(x - s * 0.3)} ${f(y)} V${f(y - s * 0.5)} M${f(x + s * 0.3)} ${f(y)} V${f(y - s * 0.5)}`,
    GOLD,
    0.8,
  );
  out += p.shape(
    `M${f(x - s * 0.48)} ${f(y - s * 0.5)} Q${f(x)} ${f(y - s * 0.85)} ${f(x + s * 0.48)} ${f(y - s * 0.5)} Z`,
    coin,
    { line: 0.45 },
  );
  for (let i = 0; i < 5; i++)
    out += `<circle cx="${f(x - s * 0.32 + i * s * 0.16)}" cy="${f(y - s * 0.56 - (i % 2) * s * 0.06)}" r="${f(s * 0.06)}" fill="${coin}" stroke="${INK}" stroke-width="0.3"/>`;
  return out;
}

export function bolt(p: Pen, x: number, y: number, s: number, col: string): string {
  return (
    p.shape(`M${f(x - s * 0.5)} ${f(y)} V${f(y - s * 0.32)} H${f(x + s * 0.5)} V${f(y)} Z`, col, {
      line: 0.5,
    }) +
    `<ellipse cx="${f(x + s * 0.5)}" cy="${f(y - s * 0.16)}" rx="${f(s * 0.08)}" ry="${f(s * 0.16)}" fill="${lighten(col, 0.2)}" stroke="${INK}" stroke-width="0.4"/>` +
    p.line(
      `M${f(x - s * 0.3)} ${f(y - s * 0.32)} V${f(y)} M${f(x + s * 0.1)} ${f(y - s * 0.32)} V${f(y)}`,
      darken(col, 0.3),
      0.5,
    )
  );
}

export function sack(p: Pen, x: number, y: number, s: number, col = '#c9a878'): string {
  return (
    p.shape(
      `M${f(x - s * 0.35)} ${f(y)} Q${f(x - s * 0.5)} ${f(y - s * 0.6)} ${f(x - s * 0.15)} ${f(y - s * 0.75)} L${f(x - s * 0.1)} ${f(y - s * 0.9)} H${f(x + s * 0.1)} L${f(x + s * 0.15)} ${f(y - s * 0.75)} Q${f(x + s * 0.5)} ${f(y - s * 0.6)} ${f(x + s * 0.35)} ${f(y)} Z`,
      col,
      { line: 0.5 },
    ) + p.line(`M${f(x - s * 0.15)} ${f(y - s * 0.78)} H${f(x + s * 0.15)}`, '#7a5a3a', 0.8)
  );
}

export function jar(p: Pen, x: number, y: number, s: number, col = '#b0603a'): string {
  return (
    p.shape(
      `M${f(x - s * 0.15)} ${f(y - s)} H${f(x + s * 0.15)} L${f(x + s * 0.12)} ${f(y - s * 0.85)} Q${f(x + s * 0.4)} ${f(y - s * 0.6)} ${f(x + s * 0.15)} ${f(y)} H${f(x - s * 0.15)} Q${f(x - s * 0.4)} ${f(y - s * 0.6)} ${f(x - s * 0.12)} ${f(y - s * 0.85)} Z`,
      col,
      { line: 0.5 },
    ) + p.line(`M${f(x - s * 0.22)} ${f(y - s * 0.5)} H${f(x + s * 0.22)}`, lighten(col, 0.4), 0.6)
  );
}

/** A pennant on a pole. */
export function flagPole(
  p: Pen,
  x: number,
  y: number,
  h: number,
  col: string,
  flip = false,
): string {
  const d = flip ? -1 : 1;
  return (
    p.line(`M${f(x)} ${f(y)} V${f(y - h)}`, INK, 0.8) +
    p.shape(
      `M${f(x)} ${f(y - h)} L${f(x + d * h * 0.45)} ${f(y - h * 0.9)} L${f(x)} ${f(y - h * 0.75)} Z`,
      col,
      { line: 0.45 },
    )
  );
}

export function mixCol(a: string, b: string, t: number): string {
  return mix(a, b, t);
}
