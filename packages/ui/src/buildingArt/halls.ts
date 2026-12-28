/**
 * Halls, towers and walls in the building manner of every region: the general building chains
 * are put together from these, so that a market or a palace looks at home in its town. Broad,
 * respectful simplifications (docs/HISTORY_NOTES.md, "Event pictures"). Display only.
 */
import type { K } from './kit.ts';
import {
  BRICK,
  DARK,
  DARKWOOD,
  GOLD,
  GREEN,
  GREY,
  LEAD,
  MUD,
  RED,
  STONE,
  TEAL,
  THATCH,
  WHITE,
  WOOD,
  darken,
  lighten,
  openPath,
  q,
  range,
  type ArtSetting,
  type Open,
  type Tex,
} from './kit.ts';

export type Form =
  | 'gable'
  | 'loggia'
  | 'longhouse'
  | 'byz'
  | 'log'
  | 'georgian'
  | 'maghreb'
  | 'ablaq'
  | 'iwan'
  | 'yurt'
  | 'mud'
  | 'vault'
  | 'pillar'
  | 'eaves'
  | 'bark'
  | 'gables'
  | 'stilts'
  | 'platform'
  | 'inka'
  | 'oval';

export interface Look {
  form: Form;
  wall: string;
  roof: string;
  trim: string;
  open: Open;
  tex: Tex;
  /** Colour of town walls. */
  fort: string;
}

export const LOOK: Record<ArtSetting, Look> = {
  latin: {
    form: 'gable',
    wall: '#dccfb2',
    roof: '#a8473a',
    trim: RED,
    open: 'round',
    tex: 'stone',
    fort: '#b9b2a0',
  },
  iberia: {
    form: 'loggia',
    wall: '#ead8b0',
    roof: '#bd6542',
    trim: '#33589c',
    open: 'round',
    tex: 'none',
    fort: '#cdb385',
  },
  norse: {
    form: 'longhouse',
    wall: '#8a5a34',
    roof: '#5b5c44',
    trim: '#b03a2e',
    open: 'flat',
    tex: 'plank',
    fort: '#8f8d84',
  },
  byzantine: {
    form: 'byz',
    wall: '#e3c6a4',
    roof: '#b0583a',
    trim: '#6a2050',
    open: 'round',
    tex: 'band',
    fort: '#d9b894',
  },
  slavic: {
    form: 'log',
    wall: '#a87444',
    roof: '#5c7242',
    trim: '#b03a2e',
    open: 'flat',
    tex: 'log',
    fort: '#a87444',
  },
  caucasus: {
    form: 'georgian',
    wall: '#dfc598',
    roof: '#8a6a4a',
    trim: '#8a2a2a',
    open: 'round',
    tex: 'stone',
    fort: '#bda780',
  },
  islamic_west: {
    form: 'maghreb',
    wall: '#f0e2c2',
    roof: '#3f7f5c',
    trim: '#b03a2e',
    open: 'horse',
    tex: 'none',
    fort: '#cf9a68',
  },
  egypt: {
    form: 'ablaq',
    wall: '#ecd9b0',
    roof: '#d9c08e',
    trim: '#b86a4a',
    open: 'point',
    tex: 'none',
    fort: '#dcc596',
  },
  persia: {
    form: 'iwan',
    wall: '#dfc596',
    roof: TEAL,
    trim: '#2f6fa0',
    open: 'point',
    tex: 'brick',
    fort: '#cda56f',
  },
  steppe: {
    form: 'yurt',
    wall: '#efe6d2',
    roof: '#e2d3b2',
    trim: '#b03a2e',
    open: 'flat',
    tex: 'none',
    fort: '#b99a62',
  },
  sahel: {
    form: 'mud',
    wall: MUD,
    roof: '#a8703f',
    trim: '#7a4a28',
    open: 'round',
    tex: 'none',
    fort: '#b57c48',
  },
  nubia: {
    form: 'vault',
    wall: '#f3ead8',
    roof: '#dcc6a0',
    trim: '#b03a2e',
    open: 'round',
    tex: 'none',
    fort: '#c79a68',
  },
  south_asia: {
    form: 'pillar',
    wall: '#dcb584',
    roof: '#b9694a',
    trim: '#8a3a2a',
    open: 'ogee',
    tex: 'none',
    fort: '#c48a5e',
  },
  east_asia: {
    form: 'eaves',
    wall: '#b5402f',
    roof: '#4c6470',
    trim: '#2f7f68',
    open: 'flat',
    tex: 'none',
    fort: '#a39a86',
  },
  korea: {
    form: 'eaves',
    wall: '#efe6d0',
    roof: '#56606a',
    trim: '#2f8068',
    open: 'flat',
    tex: 'none',
    fort: '#aaa390',
  },
  japan: {
    form: 'bark',
    wall: '#f0e6cf',
    roof: '#6d5140',
    trim: '#8a3a2a',
    open: 'flat',
    tex: 'none',
    fort: '#e9dfc8',
  },
  vietnam: {
    form: 'eaves',
    wall: '#c98a4a',
    roof: '#a04a34',
    trim: '#7a2a20',
    open: 'flat',
    tex: 'none',
    fort: '#b77a52',
  },
  khmer: {
    form: 'gables',
    wall: '#c4aa7c',
    roof: '#b7643a',
    trim: GOLD,
    open: 'flat',
    tex: 'stone',
    fort: '#ad8f68',
  },
  malay: {
    form: 'stilts',
    wall: '#a8743f',
    roof: '#6f5a34',
    trim: '#b03a2e',
    open: 'flat',
    tex: 'plank',
    fort: '#b0644a',
  },
  mesoamerica: {
    form: 'platform',
    wall: '#eadfc4',
    roof: '#c4553c',
    trim: '#2f8f8a',
    open: 'flat',
    tex: 'none',
    fort: '#cdbb94',
  },
  andes: {
    form: 'inka',
    wall: '#b3a68f',
    roof: '#c9a357',
    trim: '#6a3f74',
    open: 'trap',
    tex: 'stone',
    fort: '#a3978a',
  },
  polynesia: {
    form: 'oval',
    wall: '#a8844a',
    roof: '#cda95c',
    trim: '#7a4a2a',
    open: 'flat',
    tex: 'plank',
    fort: '#7d7a72',
  },
};

export const lookOf = (k: K): Look => LOOK[k.set];

export interface HallOpts {
  /** Openings along the front (0: none). */
  open?: number;
  /** Richness 0–3: gilding, second roofs, more ornament. */
  rich?: number;
  wall?: string;
  roof?: string;
}

/**
 * Draws a building and, when it would run out of the picture at the top (some regions build
 * tall roofs), draws it again a little smaller on the same foot.
 */
function fit(
  k: K,
  x: number,
  y: number,
  h: number,
  draw: (x: number, y: number) => number,
): number {
  if (y > 30) k.foot = Math.max(48, Math.min(k.foot, y));
  const before = k.out;
  const top = draw(x, y);
  const limit = k.fine ? -6 : 6;
  // Feet near zero belong to drawings that are placed by their own group.
  if (top >= limit || y < 30 || h <= 0) return top;
  k.out = before;
  k.g(x, y, (y - limit) / (y - top), () => draw(0, 0));
  return limit;
}

/**
 * A main building of the region: (x, y) the middle of the foot, w and h its body without the
 * roof. Returns the height of its top.
 */
export function hall(k: K, x: number, y: number, w: number, h: number, o: HallOpts = {}): number {
  return fit(k, x, y, h, (a, b) => hallAt(k, a, b, w, h, o));
}

function hallAt(k: K, x: number, y: number, w: number, h: number, o: HallOpts): number {
  const L = lookOf(k);
  const wall = o.wall ?? L.wall;
  const roof = o.roof ?? L.roof;
  const rich = o.rich ?? 0;
  const cnt = o.open ?? Math.max(1, Math.round(w / 14));
  const [x0, x1] = [x - w / 2, x + w / 2];
  const top = y - h;
  const openings = (yy: number, hh: number, inset = 0.08) => {
    if (cnt) k.o(x0 + w * inset, x1 - w * inset, yy, Math.min(8, (w / cnt) * 0.5), hh, cnt, L.open);
  };
  switch (L.form) {
    case 'gable': {
      const r = Math.min(26, w * 0.4);
      k.b_(x, y, w, h, wall, L.tex);
      k.roof(x, top + 1, w + 7, r, roof, 0.78);
      if (h > 18) {
        openings(y, h * 0.42);
        k.o(x0 + 3, x1 - 3, y - h * 0.58, 4, h * 0.26, cnt + 1, 'round');
      } else openings(y, h * 0.66);
      if (rich) {
        // Stepped gable dormer.
        k.b_(x, top + 1, w * 0.26, r * 0.7, wall, L.tex).t(
          x,
          top + 1 - r * 0.7,
          w * 0.34,
          r * 0.6,
          roof,
        );
        k.o(x - 4, x + 4, top - r * 0.12, 4, r * 0.4);
      }
      return top - r;
    }
    case 'loggia': {
      const r = Math.min(13, w * 0.2);
      k.b_(x, y, w, h, wall);
      if (h > 16) {
        openings(y, h * 0.4);
        k.o(x0 + 2, x1 - 2, y - h * 0.62, 5, h * 0.26, cnt + 2, 'round');
        k.l(q`M${x0} ${y - h * 0.58}h${w}`, rich ? L.trim : darken(wall, 0.3), 1.6);
      } else openings(y, h * 0.66);
      k.roof(x, top + 1, w + 8, r, roof, 0.84);
      return top - r;
    }
    case 'longhouse': {
      const r = Math.min(34, w * 0.42);
      k.b_(x, y, w * 0.94, h, wall, 'plank');
      if (cnt) k.o(x - 5, x + 5, y, 8, h * 0.8, 1, 'round');
      // The ridge bows upwards; carved boards cross at both ends.
      const ridge = q`M${x0 - 5} ${top + 4}Q${x0} ${top - r * 0.5} ${x0 + w * 0.08} ${top - r * 0.8}Q${x} ${top - r * 1.18} ${x1 - w * 0.08} ${top - r * 0.8}Q${x1} ${top - r * 0.5} ${x1 + 5} ${top + 4}Q${x} ${top} ${x0 - 5} ${top + 4}z`;
      k.p(ridge, roof);
      k.d(
        [0.3, 0.55, 0.8]
          .map(
            (t) =>
              q`M${x0 + w * 0.08 * t - 4 * (1 - t)} ${top + 4 - r * 0.8 * t}Q${x} ${top - r * 1.1 * t} ${x1 - w * 0.08 * t + 4 * (1 - t)} ${top + 4 - r * 0.8 * t}`,
          )
          .join(''),
        darken(roof, 0.45),
        0.5,
      );
      for (const e of [x0 + w * 0.08, x1 - w * 0.08])
        k.pole(
          q`M${e - 4} ${top - r * 0.8 - 5}l7 8M${e + 4} ${top - r * 0.8 - 5}l-7 8`,
          rich ? GOLD : WOOD,
          1.6,
        );
      return top - r * 1.05;
    }
    case 'byz': {
      k.b_(x, y, w, h, wall, 'band');
      openings(y, h * 0.6);
      const r = Math.min(9, w * 0.14);
      k.roof(x, top + 1, w + 6, r, roof, 0.86);
      const dr = Math.min(11, w * 0.17);
      k.b_(x, top - r + 1, dr * 1.7, dr * 0.7, wall, 'none');
      k.dome(x, top - r + 1 - dr * 0.7, dr, dr * 1.05, rich >= 2 ? GOLD : LEAD, 'half');
      if (rich)
        for (const s of [-1, 1])
          k.dome(
            x + s * w * 0.34,
            top - r + 1,
            dr * 0.66,
            dr * 0.75,
            rich >= 2 ? GOLD : LEAD,
            'half',
          );
      return top - r - dr * 1.75;
    }
    case 'log': {
      const r = Math.min(24, w * 0.4);
      k.b_(x, y, w, h, wall, 'log');
      if (!k.fine)
        k.l(q`M${x0} ${y - h * 0.33}h${w}M${x0} ${y - h * 0.66}h${w}`, darken(wall, 0.35), 1.2);
      if (cnt) k.o(x0 + 2, x1 - 2, y - h * 0.32, 5, h * 0.36, cnt, 'flat');
      k.roof(x, top + 1, w + 8, r, roof, 0.66);
      if (rich) {
        // A tent roof over the porch.
        k.b_(x, y, w * 0.24, h + r * 0.5, wall, 'log');
        k.t(x, y - h - r * 0.5, w * 0.36, r * 1.3, rich >= 2 ? L.trim : roof);
        k.o(x - 4, x + 4, y, 6, h * 0.6, 1);
        k.c(x, y - h - r * 1.8, 2.2, GOLD, 0.6);
        return top - r * 1.8;
      }
      return top - r;
    }
    case 'georgian': {
      const r = Math.min(20, w * 0.34);
      k.b_(x, y, w, h, wall, 'stone');
      k.roof(x, top + 1, w + 6, r * 0.6, roof, 0.6);
      k.p(
        q`M${x - w * 0.2} ${y}V${top - 1}L${x} ${top - r}L${x + w * 0.2} ${top - 1}V${y}z`,
        lighten(wall, 0.1),
      );
      k.pole(
        q`M${x - w * 0.24} ${top + 1}L${x} ${top - r - 2}L${x + w * 0.24} ${top + 1}`,
        roof,
        2,
      );
      k.o(x - 5, x + 5, y, 7, h * 0.62);
      if (cnt > 1) {
        k.o(x0 + 2, x - w * 0.22, y - h * 0.2, 4, h * 0.4, 1);
        k.o(x + w * 0.22, x1 - 2, y - h * 0.2, 4, h * 0.4, 1);
      }
      return top - r;
    }
    case 'maghreb': {
      k.b_(x, y, w, h, wall);
      openings(y, h * 0.7, 0.05);
      k.l(q`M${x0 + 1} ${top + 4}h${w - 2}`, L.trim, 2);
      k.cren(x0, x1, top, 4, wall, 'pt');
      if (w > 30) {
        const r = w * 0.26;
        k.b_(x, top - 1, r * 1.5, 6, wall);
        k.t(x, top - 6, r * 2.1, r * 0.75, roof);
        k.c(x, top - 7 - r * 0.75, 1.8, GOLD, 0.6);
        return top - r;
      }
      return top - 5;
    }
    case 'ablaq': {
      k.b_(x, y, w, h, wall);
      k.l(
        range(Math.floor(h / 7))
          .map((i) => q`M${x0 + 1} ${y - 4 - i * 7}h${w - 2}`)
          .join(''),
        L.trim,
        k.fine ? 1.6 : 2.4,
      );
      k.p(openPath(x, y, Math.min(15, w * 0.32), h * 0.9, 'point'), darken(wall, 0.2), 0.8);
      k.o(x - 4, x + 4, y, 6, h * 0.55, 1, 'point');
      if (cnt > 2) {
        k.o(x0 + 2, x - w * 0.2, y - h * 0.4, 4, h * 0.3, 1, 'point');
        k.o(x + w * 0.2, x1 - 2, y - h * 0.4, 4, h * 0.3, 1, 'point');
      }
      k.cren(x0, x1, top, 4, wall, 'pt');
      if (rich) {
        const r = Math.min(12, w * 0.18);
        k.b_(x + w * 0.24, top, r * 1.7, r * 0.6, wall).dome(
          x + w * 0.24,
          top - r * 0.6,
          r,
          r * 1.4,
          roof,
          'tall',
        );
        return top - r * 2;
      }
      return top - 6;
    }
    case 'iwan': {
      const pw = Math.min(26, w * 0.42);
      const ph = h + 9;
      if (w > 34 || rich) {
        const r = w * 0.2;
        k.dome(x + (rich ? 0 : w * 0.24), top - (rich ? 7 : 0), r, r * 1.3, roof, 'tall');
      }
      k.b_(x, y, w, h, wall, 'brick');
      if (cnt > 1) {
        k.o(x0 + 2, x - pw / 2 - 1, y, 5, h * 0.6, Math.max(1, Math.floor(cnt / 2)), 'point');
        k.o(x + pw / 2 + 1, x1 - 2, y, 5, h * 0.6, Math.max(1, Math.floor(cnt / 2)), 'point');
      }
      k.b_(x, y, pw, ph, L.trim);
      k.p(openPath(x, y, pw * 0.68, ph * 0.84, 'point'), wall, 0.7);
      k.o(x - 5, x + 5, y, pw * 0.32, ph * 0.46, 1, 'point');
      return top - Math.max(9, w > 34 || rich ? w * 0.26 : 0);
    }
    case 'yurt': {
      const s = w;
      const b = h * 0.62;
      k.p(
        q`M${x0} ${y}v${-b}Q${x0 + s * 0.14} ${y - h * 1.18} ${x} ${y - h * 1.36}Q${x1 - s * 0.14} ${y - h * 1.18} ${x1} ${y - b}V${y}z`,
        rich >= 2 ? '#f6efdf' : wall,
      );
      k.dim(
        q`M${x + s * 0.24} ${y}V${y - h * 1.2}Q${x1 - s * 0.1} ${y - h} ${x1} ${y - b}V${y}z`,
        0.15,
      );
      k.l(
        q`M${x0 + 1} ${y - b}Q${x} ${y - b - 3} ${x1 - 1} ${y - b}`,
        L.trim,
        Math.max(2, s * 0.06),
      );
      if (s > 30)
        k.l(
          q`M${x0 + 1} ${y - b * 0.4}Q${x} ${y - b * 0.4 - 2} ${x1 - 1} ${y - b * 0.4}`,
          rich ? GOLD : '#2e6c70',
          1.8,
        );
      k.b_(x, y, s * 0.2, b * 0.82, rich >= 2 ? GOLD : '#a04a34');
      k.e(x, y - h * 1.36, s * 0.1, 2, DARKWOOD, 0.6);
      return y - h * 1.4;
    }
    case 'mud': {
      const b = 5;
      for (const i of range(cnt + 2)) {
        const xx = x0 + (w * i) / (cnt + 1);
        const tall = i === 0 || i === cnt + 1 ? 12 : 8;
        k.p(
          q`M${xx - 4} ${y}V${top - tall * 0.4}Q${xx} ${top - tall * 1.7} ${xx + 4} ${top - tall * 0.4}V${y}z`,
          lighten(wall, 0.1),
        );
      }
      k.b_(x, y, w, h, wall);
      openings(y, h * 0.55, 0.12);
      let pegs = '';
      for (let r = 0; r < (h > 24 ? 2 : 1); r++)
        for (let i = 0; i < w / 9; i++) pegs += q`M${x0 + 4 + i * 9} ${top + 5 + r * 7}h3.6`;
      k.l(pegs, DARKWOOD, k.fine ? 1.4 : 2.2);
      return top - 12 - b;
    }
    case 'vault': {
      const m = Math.max(1, Math.round(w / 22));
      let d = '';
      for (const i of range(m)) {
        const ww = w / m;
        d += q`M${x0 + ww * i} ${top + 1}Q${x0 + ww * (i + 0.5)} ${top - ww * 0.72} ${x0 + ww * (i + 1)} ${top + 1}z`;
      }
      k.p(d, roof);
      k.b_(x, y, w, h, wall);
      k.l(q`M${x0 + 1} ${top + 4}h${w - 2}`, L.trim, 2.4);
      if (rich) k.l(q`M${x0 + 1} ${top + 8}h${w - 2}`, '#33589c', 1.6);
      openings(y, h * 0.5);
      return top - (w / m) * 0.36;
    }
    case 'pillar': {
      k.b_(x, y, w + 6, 5, darken(wall, 0.12), 'stone');
      const b = y - 5;
      k.b_(x, b, w, h - 5, darken(wall, 0.35));
      let pillars = '';
      for (const i of range(cnt + 2))
        pillars += q`M${x0 + 1 + ((w - 6) * i) / (cnt + 1)} ${b}v${5 - h}h4v${h - 5}z`;
      k.p(pillars, lighten(wall, 0.12), 0.7);
      k.p(q`M${x0 - 6} ${top + 3}L${x0} ${top - 2}H${x1}L${x1 + 6} ${top + 3}z`, roof);
      k.b_(x, top - 1, w * 0.9, 5, wall);
      const chh = (cx: number, r: number, c: string) => {
        k.b_(cx, top - 6, r * 1.5, r * 0.9, DARK);
        k.dome(cx, top - 6 - r * 0.9, r, r * 1.1, c, 'half');
      };
      if (rich) {
        chh(x0 + w * 0.12, 5, wall);
        chh(x1 - w * 0.12, 5, wall);
        chh(x, 8, rich >= 2 ? GOLD : roof);
        return top - 23;
      }
      k.dome(x, top - 6, Math.min(9, w * 0.2), Math.min(9, w * 0.2), roof, 'half');
      return top - 15;
    }
    case 'eaves': {
      const korea = k.set === 'korea';
      const r = Math.min(24, w * 0.36);
      k.b_(x, y, w + 8, 5, STONE, 'stone');
      const b = y - 5;
      k.b_(x, b, w, h - 4, wall);
      if (cnt) {
        k.o(x0 + 2, x1 - 2, b, (w / cnt) * 0.5, h * 0.55, cnt, 'flat', korea ? '#4c7a5c' : DARK);
        let cols = '';
        for (const i of range(cnt + 1)) cols += q`M${x0 + 1.5 + ((w - 3) * i) / cnt} ${b}v${4 - h}`;
        k.l(cols, korea || k.set === 'vietnam' ? RED : darken(wall, 0.3), 2);
      }
      k.l(q`M${x0} ${top + 3}h${w}`, L.trim, 3);
      sweep(
        k,
        x,
        top + 2,
        w + 20,
        r,
        roof,
        k.set === 'vietnam' ? 9 : korea ? 5 : 6,
        rich >= 2 ? GOLD : undefined,
      );
      if (rich) {
        k.b_(x, top - r + 3, w * 0.5, 7, wall);
        sweep(
          k,
          x,
          top - r - 3,
          w * 0.5 + 18,
          r * 0.7,
          rich >= 2 && !korea ? '#d99f35' : roof,
          5,
          GOLD,
        );
        return top - r * 1.7 - 3;
      }
      return top - r;
    }
    case 'bark': {
      const r = Math.min(26, w * 0.4);
      // Raised floor on posts with a veranda, a thick bark or thatch roof with a gable.
      let posts = '';
      for (const i of range(5)) posts += q`M${x0 + (w * i) / 4} ${y}v-7`;
      k.pole(posts, DARKWOOD, 2);
      k.b_(x, y - 6, w + 6, 3, WOOD);
      k.b_(x, y - 9, w * 0.92, h - 9, wall);
      let fr = '';
      for (const i of range(cnt + 2))
        fr += q`M${x0 + w * 0.05 + (w * 0.9 * i) / (cnt + 1)} ${y - 9}v${9 - h}`;
      k.l(fr, DARKWOOD, k.fine ? 1.2 : 2);
      sweep(k, x, top + 2, w + 18, r, roof, 3, rich ? GOLD : undefined);
      k.t(x, top - r * 0.42, w * 0.36, r * 0.5, lighten(wall, 0.05));
      if (rich) {
        k.pole(
          q`M${x - 7} ${top - r - 5}L${x + 1} ${top - r + 3}M${x + 7} ${top - r - 5}L${x - 1} ${top - r + 3}`,
          GOLD,
          1.6,
        );
        return top - r - 6;
      }
      return top - r;
    }
    case 'gables': {
      k.b_(x, y, w + 8, 5, darken(wall, 0.1), 'stone');
      k.b_(x, y - 5, w, h - 5, wall, 'stone');
      openings(y - 5, h * 0.5);
      const r = Math.min(30, w * 0.5);
      k.roof(x, top + 1, w + 10, r * 0.4, darken(roof, 0.1), 0.72);
      const nest = (s: number, up: number, c: string) => {
        const gw = w * s;
        k.p(
          q`M${x - gw / 2 - 3} ${top - up + 1}Q${x - gw * 0.12} ${top - up - r * s * 0.7} ${x} ${top - up - r * s * 1.7}Q${x + gw * 0.12} ${top - up - r * s * 0.7} ${x + gw / 2 + 3} ${top - up + 1}z`,
          c,
        );
      };
      nest(0.66, 0, roof);
      nest(0.42, 0, rich ? GOLD : lighten(roof, 0.3));
      if (rich) {
        for (const s of [-1, 1]) k.t(x + s * w * 0.42, top + 1, 9, r * 0.7, GOLD);
      }
      return top - r * 1.12;
    }
    case 'stilts': {
      let posts = '';
      for (const i of range(4)) posts += q`M${x0 + 3 + ((w - 6) * i) / 3} ${y}v-9`;
      k.pole(posts, DARKWOOD, 2.4);
      k.b_(x, y - 8, w, h - 8, wall, 'plank');
      if (cnt) k.o(x0 + 2, x1 - 2, y - 10, 6, h * 0.42, cnt, 'flat');
      const r = Math.min(28, w * 0.46);
      if (rich) {
        // Stacked hipped roofs (tumpang).
        for (const i of range(rich >= 2 ? 3 : 2)) {
          const ww = (w + 14) * (1 - i * 0.3);
          k.p(
            q`M${x - ww / 2} ${top + 3 - i * r * 0.5}Q${x - ww * 0.2} ${top - r * 0.3 - i * r * 0.5} ${x - ww * 0.14} ${top - r * 0.6 - i * r * 0.5}h${ww * 0.28}Q${x + ww * 0.2} ${top - r * 0.3 - i * r * 0.5} ${x + ww / 2} ${top + 3 - i * r * 0.5}z`,
            i % 2 ? lighten(roof, 0.12) : roof,
          );
        }
        const t = top - r * (rich >= 2 ? 1.6 : 1.1);
        k.pole(q`M${x} ${t}v-5`, GOLD, 1.8);
        return t - 5;
      }
      // A saddle roof whose ridge ends sweep upwards.
      k.p(
        q`M${x0 - 5} ${top + 3}Q${x0 - 4} ${top - r * 0.5} ${x0 - 9} ${top - r}Q${x} ${top - r * 0.45} ${x1 + 9} ${top - r}Q${x1 + 4} ${top - r * 0.5} ${x1 + 5} ${top + 3}z`,
        roof,
      );
      k.d(
        q`M${x0 - 5} ${top - r * 0.3}Q${x} ${top - r * 0.05} ${x1 + 5} ${top - r * 0.3}`,
        darken(roof, 0.4),
        0.6,
      );
      return top - r;
    }
    case 'platform': {
      const ph = h * 0.36;
      k.p(q`M${x0 - 7} ${y}L${x0 - 1} ${y - ph}H${x1 + 1}L${x1 + 7} ${y}z`, darken(wall, 0.14));
      stair(k, x, y, Math.min(16, w * 0.34), ph, wall);
      const b = y - ph;
      k.b_(x, b, w * 0.9, h - ph, wall);
      k.o(x0 + w * 0.1, x1 - w * 0.1, b, 6, (h - ph) * 0.6, Math.max(1, cnt), 'flat');
      k.b_(x, top + 1, w * 0.98, h * 0.2, roof);
      k.l(
        range(Math.round(w / 9))
          .map((i) => q`M${x0 + 5 + i * 9} ${top - h * 0.1 + 1}h3`)
          .join(''),
        rich ? GOLD : L.trim,
        2.6,
      );
      k.cren(x0 + w * 0.02, x1 - w * 0.02, top + 1 - h * 0.2, 4, wall);
      if (rich) {
        k.b_(x, top - h * 0.2 - 2, w * 0.4, 9, wall);
        k.o(x - w * 0.17, x + w * 0.17, top - h * 0.2 - 4, 3, 4, 4, 'flat', L.trim);
        return top - h * 0.2 - 11;
      }
      return top - h * 0.2 - 3;
    }
    case 'inka': {
      const r = Math.min(30, w * 0.44);
      k.p(q`M${x0 - 2} ${y}L${x0 + 2} ${top}H${x1 - 2}L${x1 + 2} ${y}z`, wall);
      k.dim(q`M${x1 - w * 0.2} ${y}V${top}H${x1 - 2}L${x1 + 2} ${y}z`, 0.16);
      k.d(
        q`M${x0} ${y - h * 0.33}h${w}M${x0 + 1} ${y - h * 0.66}h${w - 2}M${x - w * 0.2} ${y}v${-h * 0.33}M${x + w * 0.24} ${y}v${-h * 0.33}M${x - w * 0.34} ${y - h * 0.33}v${-h * 0.33}M${x + w * 0.1} ${y - h * 0.33}v${-h * 0.33}`,
        darken(wall, 0.4),
        0.5,
      );
      openings(y, h * 0.62);
      k.roof(x, top + 2, w + 8, r, roof, 0.62);
      if (rich) k.l(q`M${x0 + 1} ${top + 5}h${w - 2}`, GOLD, 3);
      return top - r;
    }
    case 'oval': {
      const r = Math.min(34, w * 0.5);
      k.b_(x, y, w + 12, 5, GREY, 'stone');
      let posts = '';
      for (const i of range(cnt + 3))
        posts += q`M${x0 + 3 + ((w - 6) * i) / (cnt + 2)} ${y - 5}v${5 - h}`;
      k.dim(q`M${x0 + 2} ${y - 5}v${5 - h}h${w - 4}v${h - 5}z`, 0.5);
      k.pole(posts, WOOD, 2);
      k.p(
        q`M${x0 - 7} ${top + 3}Q${x0 - 4} ${top - r * 0.7} ${x - w * 0.18} ${top - r}H${x + w * 0.18}Q${x1 + 4} ${top - r * 0.7} ${x1 + 7} ${top + 3}Q${x} ${top + 7} ${x0 - 7} ${top + 3}z`,
        roof,
      );
      k.d(
        q`M${x0 - 4} ${top - r * 0.28}Q${x} ${top - r * 0.16} ${x1 + 4} ${top - r * 0.28}M${x0 + 1} ${top - r * 0.6}Q${x} ${top - r * 0.48} ${x1 - 1} ${top - r * 0.6}`,
        darken(roof, 0.4),
        0.6,
      );
      k.l(q`M${x - w * 0.18} ${top - r}h${w * 0.36}`, L.trim, 3);
      if (rich) {
        let d = '';
        for (const i of range(5)) d += q`M${x - w * 0.18 + w * 0.09 * i} ${top - r - 1}v-4`;
        k.l(d, WHITE, 2.4);
      }
      return top - r;
    }
  }
}

/** Stairs up a platform, narrowing a little. */
export function stair(k: K, x: number, y: number, w: number, h: number, c: string): void {
  k.p(
    q`M${x - w / 2} ${y}L${x - w * 0.42} ${y - h}h${w * 0.84}L${x + w / 2} ${y}z`,
    lighten(c, 0.15),
    0.8,
  );
  let d = '';
  const step = k.fine ? 2.6 : 5;
  for (let i = step; i < h - 1; i += step) d += q`M${x - w * 0.42} ${y - i}h${w * 0.84}`;
  k.l(d, darken(c, 0.4), k.fine ? 0.5 : 1.2);
}

/** An East Asian roof whose eaves curl up at the ends. */
export function sweep(
  k: K,
  x: number,
  y: number,
  w: number,
  h: number,
  c: string,
  curl = 5,
  ridge?: string,
): void {
  const rw = w * 0.5;
  k.p(
    q`M${x - w / 2} ${y - curl}Q${x - w * 0.34} ${y + 1} ${x} ${y + 1}Q${x + w * 0.34} ${y + 1} ${x + w / 2} ${y - curl}Q${x + rw / 2 + 3} ${y - h * 0.5} ${x + rw / 2} ${y - h}H${x - rw / 2}Q${x - rw / 2 - 3} ${y - h * 0.5} ${x - w / 2} ${y - curl}z`,
    c,
  );
  if (k.fine) {
    let d = '';
    const m = Math.round(w / 6);
    for (let i = 2; i < m - 1; i++) {
      const u = i / m - 0.5;
      const drop = Math.max(0, (Math.abs(u) - 0.3) / 0.2) ** 2 * curl;
      d += q`M${x + u * w} ${y - drop}Q${x + u * (rw + (w - rw) * 0.35)} ${y - h * 0.5} ${x + u * rw} ${y - h}`;
    }
    k.l(d, darken(c, 0.45), 0.35);
  }
  k.l(
    q`M${x - rw / 2 - 1} ${y - h - 3}q0 3 2 3H${x + rw / 2 - 1}q2 0 2 -3`,
    ridge ?? darken(c, 0.35),
    k.fine ? 1.4 : 2.6,
  );
}

/** A tower of the region: w wide, h high to its battlements or eaves. Returns its top. */
export function tower(k: K, x: number, y: number, w: number, h: number, rich = 0): number {
  return fit(k, x, y, h, (a, b) => towerAt(k, a, b, w, h, rich));
}

function towerAt(k: K, x: number, y: number, w: number, h: number, rich: number): number {
  const L = lookOf(k);
  const t = y - h;
  const win = (yy: number, kind: Open = L.open) =>
    k.o(x - w / 2, x + w / 2, yy, w * 0.26, w * 0.44, 1, kind);
  switch (L.form) {
    case 'loggia':
      k.b_(x, y, w, h, L.wall);
      k.o(x - w * 0.42, x + w * 0.42, t + w * 0.7, w * 0.28, w * 0.5, 2);
      k.t(x, t + 1, w + 6, w * 0.45, L.roof);
      return t - w * 0.45;
    case 'longhouse':
      k.p(
        q`M${x - w * 0.55} ${y}L${x - w * 0.42} ${t}H${x + w * 0.42}L${x + w * 0.55} ${y}z`,
        L.wall,
      );
      win(t + w * 0.8);
      k.t(x, t + 1, w * 1.3, w * 0.9, L.roof);
      return t - w * 0.9;
    case 'byz':
      k.b_(x, y, w, h, L.wall, 'band');
      win(t + w * 0.8);
      k.b_(x, t, w + 4, 3, L.roof);
      k.dome(x, t - 3, w * 0.5, w * 0.5, rich ? GOLD : LEAD);
      return t - w * 0.6 - 3;
    case 'log':
      k.b_(x, y, w, h, L.wall, 'log');
      win(t + w * 0.7);
      k.b_(x, t, w * 1.24, w * 0.4, darken(L.wall, 0.12), 'log');
      k.t(x, t - w * 0.4, w * 1.36, w * 1.1, L.roof);
      if (rich) k.c(x, t - w * 1.5, 2, GOLD, 0.6);
      return t - w * 1.5;
    case 'georgian':
      k.p(
        q`M${x - w * 0.55} ${y}L${x - w * 0.4} ${t}H${x + w * 0.4}L${x + w * 0.55} ${y}z`,
        L.fort,
      );
      win(y - h * 0.4);
      k.b_(x, t + 1, w * 1.04, w * 0.4, L.wall);
      k.cren(x - w * 0.52, x + w * 0.52, t + 1 - w * 0.4, w * 0.2, L.wall);
      return t - w * 0.6;
    case 'maghreb':
      k.b_(x, y, w, h, L.wall);
      k.o(x - w / 2, x + w / 2, t + w * 0.9, w * 0.4, w * 0.56, 1, 'horse');
      k.l(q`M${x - w / 2 + 1} ${t + 3}h${w - 2}`, L.trim, 2);
      k.cren(x - w / 2, x + w / 2, t, w * 0.2, L.wall, 'pt');
      k.b_(x, t - 1, w * 0.46, w * 0.5, L.wall);
      k.dome(x, t - 1 - w * 0.5, w * 0.24, w * 0.34, L.roof);
      return t - w * 0.9;
    case 'ablaq':
      k.b_(x, y, w, h, L.wall);
      k.l(
        q`M${x - w / 2 + 1} ${y - h * 0.3}h${w - 2}M${x - w / 2 + 1} ${y - h * 0.6}h${w - 2}`,
        L.trim,
        2.4,
      );
      k.b_(x, t, w * 1.3, 4, darken(L.wall, 0.1));
      k.b_(x, t - 4, w * 0.7, w * 0.6, L.wall);
      k.dome(x, t - 4 - w * 0.6, w * 0.42, w * 0.66, L.roof, 'tall');
      return t - w * 1.3 - 4;
    case 'iwan':
      k.p(
        q`M${x - w * 0.5} ${y}L${x - w * 0.36} ${t}H${x + w * 0.36}L${x + w * 0.5} ${y}z`,
        L.wall,
      );
      k.l(
        q`M${x - w * 0.4} ${y - h * 0.35}h${w * 0.8}M${x - w * 0.36} ${y - h * 0.7}h${w * 0.72}`,
        L.trim,
        2.6,
      );
      k.b_(x, t, w, 3.5, L.trim);
      k.dome(x, t - 3.5, w * 0.4, w * 0.8, L.roof, 'tall');
      return t - w * 0.8 - 4;
    case 'yurt':
      // A standard of horse tails on a tall pole.
      k.pole(q`M${x} ${y}V${t}`, DARKWOOD, 2.2);
      k.p(q`M${x - 5} ${t + 5}h10l-2 13q-3 5 -6 0z`, rich ? WHITE : DARK, 0.8);
      k.p(q`M${x - 4} ${t + 4}q4 -9 8 0z`, GOLD, 0.8);
      return t - 4;
    case 'mud':
      k.p(
        q`M${x - w * 0.56} ${y}L${x - w * 0.36} ${t}Q${x} ${t - w * 0.9} ${x + w * 0.36} ${t}L${x + w * 0.56} ${y}z`,
        lighten(L.wall, 0.06),
      );
      k.l(
        q`M${x - w * 0.6} ${y - h * 0.4}h${w * 1.2}M${x - w * 0.5} ${y - h * 0.75}h${w}`,
        DARKWOOD,
        k.fine ? 1.2 : 2,
      );
      return t - w * 0.45;
    case 'vault':
      k.p(
        q`M${x - w * 0.55} ${y}L${x - w * 0.42} ${t}H${x + w * 0.42}L${x + w * 0.55} ${y}z`,
        L.wall,
      );
      win(t + w * 0.9);
      k.l(q`M${x - w * 0.42} ${t + 3}h${w * 0.84}`, L.trim, 2.4);
      k.dome(x, t + 1, w * 0.42, w * 0.4, L.roof);
      return t - w * 0.4;
    case 'pillar':
      k.b_(x, y, w, h, L.wall, 'stone');
      win(y - h * 0.4);
      k.b_(x, t, w * 1.3, 3, L.roof);
      k.b_(x, t - 3, w * 0.8, w * 0.5, DARK);
      k.dome(x, t - 3 - w * 0.5, w * 0.55, w * 0.6, L.roof);
      return t - w * 1.1 - 3;
    case 'eaves': {
      const m = Math.max(2, Math.min(k.fine ? 4 : 3, Math.round(h / (k.fine ? 17 : 23))));
      for (const i of range(m)) {
        const ww = w * (1 - i * 0.14);
        const yy = y - (h * i) / m;
        k.b_(x, yy, ww, h / m, L.wall);
        k.o(x - ww / 2, x + ww / 2, yy - 1, ww * 0.3, (h / m) * 0.5, 1, 'flat');
        sweep(
          k,
          x,
          yy - h / m + 3,
          ww + 13,
          (h / m) * 0.42 + 2,
          L.roof,
          4,
          rich ? GOLD : undefined,
        );
      }
      return t - 3;
    }
    case 'bark':
      k.p(
        q`M${x - w * 0.7} ${y}Q${x - w * 0.55} ${y - h * 0.2} ${x - w * 0.5} ${y - h * 0.36}H${x + w * 0.5}Q${x + w * 0.55} ${y - h * 0.2} ${x + w * 0.7} ${y}z`,
        GREY,
      );
      k.b_(x, y - h * 0.36, w * 0.9, h * 0.64, L.wall);
      k.l(
        q`M${x - w * 0.45} ${y - h * 0.6}h${w * 0.9}M${x} ${y - h * 0.36}v${-h * 0.6}`,
        DARKWOOD,
        1.8,
      );
      sweep(k, x, t + 2, w + 14, w * 0.62, L.roof, 3, rich ? GOLD : undefined);
      return t - w * 0.6;
    case 'gables':
      k.b_(x, y, w, h, L.wall, 'stone');
      win(y - h * 0.3);
      lotus(k, x, t + 1, w * 0.56, w * 1.5, rich ? GOLD : darken(L.wall, 0.08));
      return t - w * 1.5;
    case 'stilts':
      k.b_(x, y, w, h, L.wall, 'plank');
      win(t + w * 0.8);
      for (const i of range(3)) {
        const ww = w * (1.7 - i * 0.42);
        k.p(
          q`M${x - ww / 2} ${t + 2 - i * w * 0.36}Q${x - ww * 0.16} ${t - w * 0.12 - i * w * 0.36} ${x} ${t - w * 0.42 - i * w * 0.36}Q${x + ww * 0.16} ${t - w * 0.12 - i * w * 0.36} ${x + ww / 2} ${t + 2 - i * w * 0.36}z`,
          L.roof,
          0.8,
        );
      }
      return t - w * 1.2;
    case 'platform':
      for (const i of range(3))
        k.b_(x, y - (h * i) / 3, w * (1.2 - i * 0.2), h / 3, i % 2 ? L.wall : darken(L.wall, 0.1));
      k.o(x - w / 2, x + w / 2, y - (h * 2) / 3, w * 0.3, h * 0.2, 1, 'flat');
      k.b_(x, t + 1, w * 0.9, w * 0.3, L.roof);
      return t - w * 0.3;
    case 'inka':
      k.p(
        q`M${x - w * 0.42} ${y}L${x - w * 0.54} ${t}H${x + w * 0.54}L${x + w * 0.42} ${y}z`,
        L.wall,
      );
      k.l(
        q`M${x - w * 0.46} ${y - h * 0.36}h${w * 0.92}M${x - w * 0.5} ${y - h * 0.72}h${w}`,
        darken(L.wall, 0.3),
        1.2,
      );
      win(y, 'trap');
      k.t(x, t + 1, w * 1.36, w * 0.7, L.roof);
      return t - w * 0.7;
    case 'oval':
      // A fighting stage on posts.
      k.pole(
        q`M${x - w * 0.4} ${y}V${t}M${x + w * 0.4} ${y}V${t}M${x - w * 0.4} ${y - h * 0.2}L${x + w * 0.4} ${y - h * 0.7}`,
        WOOD,
        2.2,
      );
      k.b_(x, t + 2, w * 1.3, w * 0.4, L.wall, 'plank');
      k.t(x, t - w * 0.6, w * 1.5, w * 0.6, L.roof);
      return t - w * 1.2;
    default:
      k.b_(x, y, w, h, L.wall, L.tex);
      win(t + w * 0.8, 'round');
      if (rich >= 2) {
        k.t(x, t + 1, w + 5, w * 1.3, L.roof);
        return t - w * 1.3;
      }
      k.cren(x - w / 2 - 1.5, x + w / 2 + 1.5, t, w * 0.22, L.wall);
      return t - w * 0.22;
  }
}

/** A Khmer lotus-bud tower. */
export function lotus(k: K, x: number, y: number, r: number, h: number, c: string): void {
  k.dome(x, y, r, h, c, 'spire');
  let d = '';
  const m = k.fine ? 7 : 4;
  for (let i = 1; i < m; i++) {
    const u = i / m;
    const w = r * 1.12 * (u < 0.55 ? 1 : 1 - ((u - 0.55) / 0.45) ** 1.6);
    d += q`M${x - w} ${y - h * u}Q${x} ${y - h * u + r * 0.35} ${x + w} ${y - h * u}`;
  }
  k.l(d, darken(c, 0.4), k.fine ? 0.6 : 1.6);
}

/** Battlements in the region's manner along a wall top. */
function crown(k: K, x0: number, x1: number, y: number, c: string): void {
  const f = lookOf(k).form;
  if (f === 'maghreb' || f === 'ablaq' || f === 'iwan' || f === 'yurt')
    k.cren(x0, x1, y, 5, c, 'pt');
  else if (f === 'mud') {
    let d = '';
    for (const i of range(Math.round((x1 - x0) / 11) + 1))
      d += q`M${x0 + i * 11 - 1} ${y + 1}q4 -14 8 0z`;
    k.p(d, lighten(c, 0.1), 0.8);
  } else if (f === 'bark' || f === 'stilts' || f === 'gables')
    k.p(q`M${x0 - 3} ${y + 1}L${x0} ${y - 5}H${x1}L${x1 + 3} ${y + 1}z`, lookOf(k).roof);
  else if (f === 'inka' || f === 'oval') {
    k.l(q`M${x0} ${y}H${x1}`, darken(c, 0.2), 3);
  } else k.cren(x0, x1, y, 5, c);
}

/** A length of town wall from x0 to x1. */
export function curtain(k: K, x0: number, x1: number, y: number, h: number): void {
  const L = lookOf(k);
  const c = L.fort;
  const f = L.form;
  crown(k, x0, x1, y - h, c);
  if (f === 'bark') {
    k.b_((x0 + x1) / 2, y, x1 - x0, h, WHITE);
    k.p(q`M${x0 - 2} ${y}V${y - h * 0.45}H${x1 + 2}V${y}z`, GREY);
    k.l(
      q`M${x0 + 4} ${y - h * 0.24}h${(x1 - x0) * 0.4}M${x0 + (x1 - x0) * 0.55} ${y - h * 0.2}h${(x1 - x0) * 0.36}`,
      darken(GREY, 0.35),
      1.2,
    );
  } else if (f === 'inka') {
    // Great fitted stones in a saw-toothed line.
    let d = q`M${x0} ${y}`;
    const m = Math.max(2, Math.round((x1 - x0) / 22));
    const s = (x1 - x0) / m;
    d += q`V${y - h}H${x1}V${y}z`;
    k.p(d, c);
    let j = '';
    let dim = '';
    for (const i of range(m)) {
      j += q`M${x0 + s * i} ${y - h}v${h}M${x0 + s * (i + 0.5)} ${y - h}v${h}M${x0 + s * i} ${y - h * 0.55}h${s * 0.5}M${x0 + s * (i + 0.5)} ${y - h * 0.4}h${s * 0.5}`;
      dim += q`M${x0 + s * (i + 0.5)} ${y - h}h${s * 0.5}v${h}h${-s * 0.5}z`;
    }
    k.dim(dim, 0.2).l(j, darken(c, 0.4), k.fine ? 0.7 : 1.6);
  } else if (f === 'eaves' || f === 'platform' || f === 'yurt' || f === 'vault') {
    // Battered walls of rammed earth, brick or rubble.
    k.p(q`M${x0 - 3} ${y}L${x0} ${y - h}H${x1}L${x1 + 3} ${y}z`, c);
    k.d(
      range(Math.floor(h / 4))
        .map((i) => q`M${x0} ${y - 3 - i * 4}H${x1}`)
        .join(''),
      darken(c, 0.35),
      0.4,
    );
  } else {
    k.b_(
      (x0 + x1) / 2,
      y,
      x1 - x0,
      h,
      c,
      f === 'byz' ? 'band' : f === 'log' ? 'log' : f === 'mud' ? 'none' : 'stone',
    );
    if (f === 'mud') k.l(q`M${x0 + 5} ${y - h * 0.6}H${x1 - 3}`, DARKWOOD, 1.4);
  }
}

/** The gate in a town wall; `grand` adds a gatehouse of the region's kind. */
export function gate(k: K, x: number, y: number, w: number, h: number, grand = 0): void {
  const L = lookOf(k);
  const f = L.form;
  const c = lighten(L.fort, 0.08);
  k.b_(
    x,
    y,
    w,
    h,
    f === 'bark' ? GREY : f === 'oval' ? darken(L.fort, 0.05) : c,
    f === 'byz' ? 'band' : f === 'log' ? 'log' : 'stone',
  );
  const kind: Open = f === 'eaves' || f === 'gable' ? 'round' : f === 'inka' ? 'trap' : L.open;
  k.o(x - w / 2, x + w / 2, y, w * 0.46, h * 0.66, 1, kind);
  if (!grand) {
    crown(k, x - w / 2, x + w / 2, y - h, c);
    return;
  }
  if (f === 'eaves' || f === 'bark') {
    k.b_(x, y - h, w * 0.84, 9, L.wall);
    sweep(k, x, y - h - 7, w + 16, 12, L.roof, 5);
    if (grand > 1) {
      k.b_(x, y - h - 17, w * 0.56, 7, L.wall);
      sweep(k, x, y - h - 22, w * 0.6 + 16, 10, L.roof, 5, GOLD);
    }
  } else if (f === 'gables') {
    lotus(k, x, y - h + 1, w * 0.36, 18 + grand * 8, darken(L.fort, 0.06));
  } else if (f === 'pillar') {
    k.b_(x, y - h, w * 1.1, 3, L.roof);
    for (const s of [-1, 0, 1])
      k.dome(x + s * w * 0.36, y - h - 3, w * 0.17, w * (s ? 0.2 : 0.3), s ? c : L.roof);
  } else if (f === 'stilts') {
    // A split gate of stepped brick wings.
    for (const s of [-1, 1])
      k.p(
        q`M${x + s * 3} ${y - h}v${-14 - grand * 5}l${s * 4} 5v5h${s * 4}v5h${s * 4}V${y - h}z`,
        L.fort,
      );
  } else if (f === 'log' || f === 'longhouse' || f === 'gable') {
    crown(k, x - w / 2 - 1.5, x + w / 2 + 1.5, y - h, c);
    if (f !== 'gable' || grand > 1) k.t(x, y - h - 3, w + 5, 12 + grand * 3, L.roof);
  } else if (f === 'platform') {
    k.b_(x, y - h + 1, w * 1.1, 6, L.roof);
    k.cren(x - w * 0.55, x + w * 0.55, y - h - 5, 5, L.wall);
  } else if (f === 'inka' || f === 'oval') {
    k.b_(x, y - h * 0.66, w * 0.74, h * 0.16, lighten(c, 0.15));
    if (grand > 1) k.roof(x, y - h + 1, w + 6, 13, L.roof, 0.6);
  } else {
    crown(k, x - w / 2, x + w / 2, y - h, c);
    if (f === 'iwan' || f === 'maghreb')
      k.l(q`M${x - w / 2 + 2} ${y - h + 4}h${w - 4}`, L.trim, 2.6);
    if (grand > 1)
      k.dome(
        x,
        y - h - 1,
        w * 0.3,
        w * 0.42,
        f === 'byz' ? LEAD : L.roof,
        f === 'iwan' ? 'tall' : 'half',
      );
  }
}

/** A round, square or roofed tower on the town wall. */
export function bastion(k: K, x: number, y: number, w: number, h: number, roofed = false): void {
  const L = lookOf(k);
  const f = L.form;
  const c = lighten(L.fort, 0.04);
  if (f === 'mud') {
    k.p(
      q`M${x - w * 0.6} ${y}L${x - w * 0.4} ${y - h}Q${x} ${y - h - w} ${x + w * 0.4} ${y - h}L${x + w * 0.6} ${y}z`,
      c,
    );
    k.l(
      q`M${x - w * 0.6} ${y - h * 0.45}h${w * 1.2}M${x - w * 0.55} ${y - h * 0.8}h${w * 1.1}`,
      DARKWOOD,
      k.fine ? 1.2 : 2,
    );
    return;
  }
  if (f === 'inka' || f === 'oval' || f === 'platform' || f === 'yurt') {
    k.p(q`M${x - w * 0.6} ${y}L${x - w * 0.46} ${y - h}H${x + w * 0.46}L${x + w * 0.6} ${y}z`, c);
    if (roofed) k.t(x, y - h + 1, w * 1.2, w * 0.7, L.roof);
    else k.cren(x - w * 0.46, x + w * 0.46, y - h, w * 0.24, c, f === 'yurt' ? 'pt' : 'sq');
    return;
  }
  k.b_(x, y, w, h, c, f === 'byz' ? 'band' : f === 'log' ? 'log' : 'stone');
  k.o(x - w / 2, x + w / 2, y - h * 0.6, w * 0.16, h * 0.16, 1, 'flat');
  if (f === 'eaves' || f === 'bark') sweep(k, x, y - h + 2, w + 12, w * 0.6, L.roof, 4);
  else if (f === 'gables' || f === 'stilts') k.t(x, y - h + 1, w * 1.4, w * 0.8, L.roof);
  else if (roofed) k.t(x, y - h + 1, w + 6, w * 1.05, L.roof);
  else {
    const pt = f === 'maghreb' || f === 'ablaq' || f === 'iwan';
    k.cren(x - w / 2 - 1.5, x + w / 2 + 1.5, y - h, w * 0.24, c, pt ? 'pt' : 'sq');
  }
}

/** A small house for the sides of the wide card. */
export function cottage(k: K, x: number, y: number, w: number): void {
  hall(k, x, y, w, lookOf(k).form === 'yurt' ? w * 0.5 : w * 0.5 + 3, { open: 1 });
}

export { BRICK, GREEN, RED, THATCH };
