/**
 * What a planned town (townPlan.ts) is built of (Phase 18c, G7; display only): houses in each
 * culture's own manner, walls that follow the town's edge and the ground, streets, fields that
 * belong together, quays and boats. All drawn with the fast pen (pen.ts).
 */
import type { RGB } from './geometry.ts';
import { place, type P3, type Pen } from './pen.ts';
import { turnOf, type Disc, type Family, type Plot, type Pt, type TownPlan } from './townPlan.ts';
import { blend, named, S } from './surfaces.ts';
import type { Tree } from './monuments/ground.ts';
import type { Pal, Style } from './settlements.ts';

export type Ground = (x: number, z: number) => number;

const TAU = Math.PI * 2;
const CHAR: RGB = [46, 40, 36];
const PANE: RGB = [52, 44, 40];
const BEAM: RGB = named([84, 62, 46], S.planks);
const TIMBER: RGB = named([112, 82, 56], S.planks);
const DARK: RGB = named([74, 54, 40], S.planks);
const MUDWALL: RGB = named([184, 156, 120], S.mud);
const RAMMED: RGB = named([172, 150, 116], S.mud);
const CITY_BRICK: RGB = named([134, 130, 124], S.brick);
const ROOF_THATCH: RGB = named([124, 110, 88], S.thatch);
const WATER: RGB = [84, 110, 112];
const TREE: RGB = [78, 102, 52];
const TREE_DRY: RGB = [118, 126, 84];

/** How each manner of building lays out its towns. */
export function familyOf(style: Style, tier: number): Family {
  switch (style) {
    case 'chinese':
    case 'japanese':
      return tier >= 3 ? 'grid' : 'street';
    case 'latin':
    case 'slavic':
    case 'byzantine':
      return tier <= 2 ? 'street' : 'radial';
    case 'norse':
      return tier <= 3 ? 'street' : 'radial';
    case 'steppe':
      return 'camp';
    case 'sahel':
    case 'ethiopian':
    case 'bantu':
    case 'amazonian':
    case 'aboriginal':
    case 'polynesian':
    case 'mound':
    case 'meso':
    case 'seasia':
      return 'yards';
    default:
      return 'radial';
  }
}

export interface HouseLook {
  /** 0–1: how tall and close-built the quarter is. */
  city: number;
  burnt: boolean;
}

/** A house on its plot. `u` gives the house's own seeded numbers. */
export function drawHouse(
  pen: Pen,
  style: Style,
  culture: string,
  pal: Pal,
  p: Plot,
  gy: Ground,
  u: () => number,
  o: HouseLook,
): void {
  const y = gy(p.x, p.z);
  const at: P3 = [p.x, y, p.z];
  pen.foot = y;
  const { w, d, rot } = p;
  const wall = u() < 0.72 ? pal.wall : pal.wall2;
  const roof = u() < 0.8 ? pal.roof : pal.roof2;
  // No two houses are quite the same shade.
  const kw = 0.84 + u() * 0.22;
  const kr = 0.78 + u() * 0.32;
  if (o.burnt) {
    // A shell: blackened walls at half height, the roof fallen in, rubble round it.
    const h = 0.004 + u() * 0.006;
    pen.box(at, w, h, d, rot, CHAR, CHAR, 0.8 + u() * 0.7);
    const q = place(at, rot);
    for (let i = 0; i < 2; i++) {
      const c = q((u() - 0.5) * w * 1.3, 0, (u() - 0.5) * d * 1.6);
      pen.box(c, 0.006, 0.003, 0.005, u() * 3, i ? pal.stone : CHAR);
    }
    return;
  }
  const local = place(at, rot);
  // Foundations reach down where the ground falls away.
  const base = (h: number, wd = w, dp = d, c = wall, top: RGB | null = c) =>
    pen.box([at[0], y - 0.008, at[2]], wd, h + 0.008, dp, rot, c, top, kw);
  /** Speed pass 5: what lies under a roof is not drawn in a town seen from far away. */
  const under = pen.far ? null : wall;
  /** Openings on the long sides: a door and a window or two on each floor. */
  const openings = (h: number, floors: number, wd = w, dp = d) => {
    for (const s of pen.plain ? [1] : [1, -1]) {
      const z = (dp / 2 + 0.0006) * s;
      for (let f = 0; f < floors; f++) {
        const y0 = (h * (f + 0.32)) / floors;
        for (const k of f === 0 && s === 1 ? [0.26] : [-0.27, 0.23]) {
          const a = wd * k - 0.0018;
          const b = wd * k + 0.0018;
          pen.fine.quad(
            local(a * s, y0, z),
            local(b * s, y0, z),
            local(b * s, y0 + 0.0042, z),
            local(a * s, y0 + 0.0042, z),
            PANE,
          );
        }
      }
      if (s === 1) {
        const a = -wd * 0.2 - 0.0022;
        const b = -wd * 0.2 + 0.0022;
        pen.fine.quad(
          local(a, 0, z),
          local(b, 0, z),
          local(b, 0.008, z),
          local(a, 0.008, z),
          DARK,
          0.8,
        );
      }
    }
  };
  const roofAt = (h: number): P3 => [at[0], y + h, at[2]];
  switch (style) {
    case 'latin':
    case 'slavic':
    case 'byzantine': {
      const floors = 1 + (u() < o.city * 0.9 ? 1 : 0) + (u() < o.city * 0.45 ? 1 : 0);
      const h = 0.0068 + floors * 0.0072 + u() * 0.002;
      base(h, w, d, wall, under);
      openings(h, floors);
      const steep =
        style === 'byzantine' || culture === 'italian' || culture === 'iberian' ? 0.32 : 0.62;
      // North of the Alps many town houses turn their gables to the street.
      const turned = steep > 0.5 && o.city > 0.2 && u() < 0.45;
      if (turned)
        pen.gable(
          roofAt(h),
          d,
          w * 0.98,
          w * steep * 0.86,
          rot + Math.PI / 2,
          roof,
          wall,
          0.002,
          kr,
        );
      else pen.gable(roofAt(h), w, d, d * steep, rot, roof, wall, 0.0028, kr);
      if (steep > 0.5 && style === 'latin' && u() < 0.6 && !pen.plain)
        // Timber framing on the street front.
        for (const s of [1, -1]) {
          const z = (d / 2 + 0.0004) * s;
          for (const k of [-0.48, -0.05, 0.44]) {
            const a = w * k - 0.0008;
            const b = w * k + 0.0012;
            pen.fine.quad(
              local(a * s, 0, z),
              local(b * s, 0, z),
              local(b * s, h, z),
              local(a * s, h, z),
              BEAM,
            );
          }
          pen.fine.quad(
            local(-w * 0.5 * s, h * 0.52, z),
            local(w * 0.5 * s, h * 0.52, z),
            local(w * 0.5 * s, h * 0.6, z),
            local(-w * 0.5 * s, h * 0.6, z),
            BEAM,
          );
        }
      if (steep > 0.5 && u() < 0.5) {
        const c = local(w * 0.24, h + d * 0.2, d * 0.1);
        pen.box(c, 0.0035, d * 0.42, 0.0035, rot, pal.stone);
      }
      break;
    }
    case 'norse': {
      const L = w * 1.35;
      const h = 0.0085;
      base(h, L, d * 0.86, wall, under);
      pen.gable(roofAt(h), L, d * 0.86, d * 0.56, rot, roof, wall, 0.004, kr);
      if (u() < 0.4) {
        const c = local(L * 0.4, 0, d * 0.95);
        pen.box(c, 0.012, 0.006, 0.01, rot, wall, under, kw);
        pen.gable([c[0], c[1] + 0.006, c[2]], 0.012, 0.01, 0.005, rot, roof, wall, 0.0015, kr);
      }
      break;
    }
    case 'islamic':
    case 'persian':
    case 'swahili':
    case 'indian':
    case 'nubian': {
      const floors = 1 + (u() < 0.25 + o.city * 0.6 ? 1 : 0) + (u() < o.city * 0.3 ? 1 : 0);
      const h = 0.0066 + floors * 0.0066 + u() * 0.0024;
      if (culture === 'andalusi' && u() < 0.55) {
        base(h, w, d, wall, under);
        openings(h, floors);
        pen.gable(roofAt(h), w, d, d * 0.3, rot, roof, wall, 0.002, kr);
        break;
      }
      if (style === 'indian' && o.city < 0.2 && u() < 0.55) {
        base(0.011, w, d, wall, under);
        pen.gable(roofAt(0.011), w, d, d * 0.5, rot, ROOF_THATCH, wall, 0.004, kr);
        break;
      }
      const dp = d * 1.12;
      const top = pal.ground;
      /** The parapet round a flat roof. */
      const e = 0.0018;
      if (w > 0.034 && u() < 0.5) {
        // Rooms round a small court.
        const c = [w * 0.24, dp * 0.24] as const;
        base(h, w, dp, wall, wall);
        const f = h * 0.99 + 0.0008;
        pen.quad(
          local(-c[0], f, c[1]),
          local(c[0], f, c[1]),
          local(c[0], f, -c[1]),
          local(-c[0], f, -c[1]),
          CHAR,
          2.2,
        );
      } else if (pen.far) {
        // The parapet as a rim round the roof, level with it (speed pass 5).
        base(h + e, w, dp, wall, wall);
        const [a, b, f] = [w / 2 - 0.0016, dp / 2 - 0.0016, h + e + 0.0006];
        pen.quad(local(-a, f, b), local(a, f, b), local(a, f, -b), local(-a, f, -b), top, kw);
      } else {
        // A flat roof behind a low parapet.
        base(h, w, dp, wall, top);
        for (const s of [1, -1]) {
          pen.box(local(0, h, (dp / 2 - 0.0008) * s), w, e, 0.0016, rot, wall, wall, kw);
          pen.box(local((w / 2 - 0.0008) * s, h, 0), 0.0016, e, dp, rot, wall, wall, kw);
        }
      }
      openings(h, floors, w, dp);
      const t = u();
      if (style === 'persian' && t < 0.2)
        pen.box(local(w * 0.28, h, 0), 0.005, 0.011, 0.005, rot, pal.wall2, pal.wall2, kw);
      else if ((style === 'persian' && t < 0.5) || (style === 'nubian' && t < 0.45)) {
        const c = local(-w * 0.2, h, 0);
        pen.drum(c, 0.0074, 0.0058, 0.0034, 8, wall, undefined, kw);
        pen.drum([c[0], c[1] + 0.0034, c[2]], 0.0058, 0, 0.0028, 8, wall, undefined, kw * 1.05);
      } else if (t < 0.45)
        pen.box(local(w * 0.2, h, 0), w * 0.36, 0.0066, dp * 0.6, rot, wall, top, kw * 1.04);
      break;
    }
    case 'tibetan': {
      const h = 0.012 + u() * 0.007;
      // (Its lid lies as high as the roof over it and shows through in patches; so it is drawn in a
      // town seen from far away too, which would otherwise have other roofs.)
      base(h, w * 0.94, d * 1.05);
      pen.box(
        roofAt(h - 0.0028),
        w * 0.955,
        0.0028,
        d * 1.07,
        rot,
        u() < 0.4 ? pal.wall2 : DARK,
        pal.ground,
      );
      openings(h, h > 0.015 ? 2 : 1, w * 0.94, d * 1.05);
      break;
    }
    case 'pueblo': {
      const h = 0.0095;
      base(h * 1.9, w * 1.05, d * 0.7);
      pen.box(local(0, -0.006, d * 0.6), w * 1.05, h + 0.006, d * 0.6, rot, wall, pal.ground, kw);
      if (u() < 0.5) {
        const c = local(w * 0.2, 0, d * 0.95);
        pen.box([c[0], c[1], c[2]], 0.0014, h * 1.4, 0.0014, rot, DARK);
      }
      break;
    }
    case 'dravidian': {
      const h = 0.0105;
      base(h, w, d, wall, under);
      openings(h, 1);
      pen.hip(
        roofAt(h),
        w,
        d,
        d * 0.5,
        rot,
        u() < 0.55 + o.city * 0.4 ? roof : ROOF_THATCH,
        0.0045,
      );
      break;
    }
    case 'sahel': {
      if (culture === 'yoruba' || (culture === 'central_sudanic' && u() < 0.6)) {
        if (culture === 'yoruba') {
          base(0.009, w, d, wall, under);
          pen.gable(roofAt(0.009), w, d, d * 0.62, rot, ROOF_THATCH, wall, 0.004, kr);
        } else hut(pen, at, d * 0.52, 0.0095, 0.012, wall, ROOF_THATCH, kw, kr);
        break;
      }
      const h = 0.0105 + u() * 0.004 + o.city * 0.006;
      base(h, w, d, wall, pal.ground);
      for (const s of [1, -1])
        pen.box(
          local((w / 2 - 0.0012) * s, h, d * 0.42),
          0.0024,
          0.0028,
          0.0024,
          rot,
          wall,
          wall,
          kw,
        );
      openings(h, 1);
      if (u() < 0.4)
        hut(pen, local(w * 0.42, 0, d * 0.95), 0.0052, 0.0085, 0.0066, wall, ROOF_THATCH, kw, kr);
      break;
    }
    case 'ethiopian':
    case 'bantu':
      hut(pen, at, d * 0.6, 0.0092, 0.0125, wall, roof, kw, kr);
      break;
    case 'aboriginal':
      pen.drum(at, d * 0.42, d * 0.3, 0.005, 7, roof, undefined, kr);
      pen.drum([at[0], y + 0.005, at[2]], d * 0.3, 0, 0.0028, 7, roof, undefined, kr);
      break;
    case 'amazonian': {
      // Great shared houses, their thatch reaching almost to the ground.
      const L = w * 1.3;
      base(0.004, L * 0.94, d, wall, under);
      pen.gable(roofAt(0.004), L, d * 1.1, d * 0.85, rot, roof, roof, 0.004, kr);
      break;
    }
    case 'steppe': {
      const r = w * 0.46;
      pen.drum(at, r, r, 0.0085, 10, wall, undefined, kw);
      pen.drum([at[0], y + 0.0085, at[2]], r * 1.03, r * 0.24, 0.0062, 10, roof, DARK, 0.94);
      if (!pen.far)
        pen.quad(
          local(-0.002, 0, r),
          local(0.002, 0, r),
          local(0.002, 0.007, r),
          local(-0.002, 0.007, r),
          pal.roof2,
          0.9,
        );
      break;
    }
    case 'chinese':
    case 'japanese': {
      const floors = u() < o.city * 0.3 ? 2 : 1;
      const h = 0.0075 + (floors - 1) * 0.008;
      base(h, w, d, wall, under);
      openings(h, floors);
      pen.eaves(
        roofAt(h),
        w,
        d,
        d * 0.46,
        rot,
        u() < (o.city > 0.2 ? 0.92 : 0.45) ? pal.roof : ROOF_THATCH,
        wall,
      );
      break;
    }
    case 'seasia': {
      const post = 0.006;
      const h = 0.0072;
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const)
        pen.box(local(a * w * 0.4, -0.004, b * d * 0.36), 0.0018, post + 0.004, 0.0018, rot, DARK);
      pen.box([at[0], y + post, at[2]], w, h, d * 0.9, rot, wall, under, kw);
      pen.gable(roofAt(post + h), w * 1.04, d, d * 0.92, rot, roof, wall, 0.0045, kr);
      break;
    }
    case 'meso': {
      pen.box([at[0], y - 0.006, at[2]], w * 1.12, 0.009, d * 1.16, rot, pal.stone);
      pen.box([at[0], y + 0.003, at[2]], w * 0.86, 0.0072, d * 0.78, rot, wall, under, kw);
      if (culture === 'central_mexican' && u() < 0.5)
        pen.box([at[0], y + 0.0102, at[2]], w * 0.9, 0.002, d * 0.82, rot, wall, pal.ground, kw);
      else pen.hip(roofAt(0.0102), w * 0.86, d * 0.78, d * 0.66, rot, ROOF_THATCH, 0.003);
      break;
    }
    case 'andes': {
      base(0.009, w, d * 0.9, wall, under);
      pen.gable(roofAt(0.009), w, d * 0.9, d * 0.74, rot, roof, wall, 0.002, kr);
      break;
    }
    case 'mound': {
      base(0.0075, w * 0.92, d * 0.9, wall, under);
      pen.hip(roofAt(0.0075), w * 0.92, d * 0.9, d * 0.78, rot, roof, 0.003);
      break;
    }
    case 'polynesian': {
      pen.box([at[0], y - 0.004, at[2]], w * 1.12, 0.0062, d * 1.1, rot, pal.stone);
      pen.box([at[0], y + 0.0022, at[2]], w * 0.9, 0.005, d * 0.7, rot, DARK, under && DARK, 0.9);
      pen.gable(roofAt(0.0072), w * 0.98, d * 0.8, d * 0.78, rot, roof, roof, 0.004, kr);
      break;
    }
  }
}

function hut(
  pen: Pen,
  at: P3,
  r: number,
  h: number,
  rise: number,
  wall: RGB,
  roof: RGB,
  kw = 1,
  kr = 1,
): void {
  pen.drum(at, r, r, h, 8, wall, undefined, kw);
  pen.drum([at[0], at[1] + h * 0.88, at[2]], r * 1.36, 0, rise, 8, roof, undefined, kr);
}

/** Fences and hedges round households. */
export function drawYards(pen: Pen, plan: TownPlan, style: Style, gy: Ground): void {
  if (style !== 'bantu' && style !== 'sahel' && style !== 'ethiopian' && style !== 'mound') return;
  const c = style === 'sahel' ? MUDWALL : TIMBER;
  for (const y of plan.yards) {
    const n = pen.plain ? 7 : 11;
    for (let i = 0; i < n - 2; i++) {
      const a = y.rot + (i / n) * TAU;
      const b = y.rot + ((i + 1) / n) * TAU;
      const x0 = y.x + Math.cos(a) * y.r;
      const z0 = y.z + Math.sin(a) * y.r;
      const x1 = y.x + Math.cos(b) * y.r;
      const z1 = y.z + Math.sin(b) * y.r;
      const g = gy((x0 + x1) / 2, (z0 + z1) / 2);
      pen.foot = g;
      pen.fine.box(
        [(x0 + x1) / 2, g - 0.002, (z0 + z1) / 2],
        Math.hypot(x1 - x0, z1 - z0),
        0.0062,
        0.0014,
        -Math.atan2(z1 - z0, x1 - x0),
        c,
      );
    }
  }
}

/** Trodden or paved ground inside the walls, laid over the land. */
export function drawGround(pen: Pen, plan: TownPlan, gy: Ground, c: RGB): void {
  pen.foot = NaN;
  const n = 40;
  const rings = [0, 0.3, 0.6, 0.84, 1];
  const at = (i: number, k: number): P3 => {
    const a = (i / n) * TAU;
    const e = plan.edge(a) * rings[k]!;
    const x = Math.cos(a) * e;
    const z = Math.sin(a) * e;
    return [x, gy(x, z) + 0.0016, z];
  };
  for (let i = 0; i < n; i++)
    for (let k = 1; k < rings.length; k++) {
      const shade = 0.94 + 0.1 * Math.abs(Math.sin(i * 2.7 + k * 1.9));
      if (k === 1) pen.tri(at(i, 0), at(i + 1, 1), at(i, 1), c, shade);
      else pen.quad(at(i, k - 1), at(i + 1, k - 1), at(i + 1, k), at(i, k), c, shade);
    }
}

export function drawStreets(pen: Pen, plan: TownPlan, gy: Ground, c: RGB, kerb: RGB | null): void {
  pen.foot = NaN;
  for (const s of plan.streets) {
    if (s.path) continue;
    if (kerb && pen.far) {
      // (Speed pass 5: the kerbs are a sixth of its width.)
      pen.strip(fine(s.pts), s.w * 1.22, gy, 0.0032, blend(c, kerb, 0.17));
      continue;
    }
    if (kerb) pen.strip(fine(s.pts), s.w * 1.22, gy, 0.0026, kerb, 0.92);
    pen.strip(fine(s.pts), s.w, gy, 0.0032, c);
  }
}
/** The way to a wonder outside the town, trodden into the ground (its colour is the ground's own). */
export function drawPath(pen: Pen, pts: readonly Pt[], w: number, gy: Ground, c: RGB): void {
  pen.foot = NaN;
  pen.strip(fine(pts), w, gy, 0.0024, c);
}

/** A line with its points no further than about 0.03 apart, so it follows the ground. */
function fine(pts: readonly Pt[]): Pt[] {
  const out: Pt[] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1]!;
    const [bx, bz] = pts[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.03));
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  return out;
}

// ---- walls ----

type WallKind = 'stakes' | 'timber' | 'mud' | 'stone' | 'city' | 'dry';

function wallKind(style: Style, level: number): WallKind {
  switch (style) {
    case 'chinese':
    case 'japanese':
      return style === 'japanese' && level <= 2 ? 'timber' : level <= 2 ? 'mud' : 'city';
    case 'islamic':
    case 'persian':
    case 'indian':
    case 'dravidian':
    case 'nubian':
    case 'tibetan':
      return level <= 2 ? 'mud' : 'stone';
    case 'sahel':
    case 'swahili':
      return 'mud';
    case 'bantu':
    case 'andes':
    case 'meso':
    case 'pueblo':
      return level <= 1 && style !== 'andes' ? 'stakes' : 'dry';
    default:
      return level <= 1 ? 'stakes' : level === 2 ? 'timber' : 'stone';
  }
}

export interface WallLook {
  level: number;
  /** A second, lower wall and a ditch outside the first on the landward side (Constantinople). */
  double?: boolean;
  /** The direction of the open water, for a double wall (no second line there). */
  sea?: number;
}

/** The town's walls, following its edge and the ground, with gates where the streets go out. */
export function drawWalls(
  pen: Pen,
  plan: TownPlan,
  style: Style,
  pal: Pal,
  gy: Ground,
  o: WallLook,
): void {
  const kind = wallKind(style, o.level);
  const h = 0.0165 + o.level * 0.0062;
  line(pen, plan, style, pal, gy, kind, h, 0, o.level);
  if (o.double) {
    line(pen, plan, style, pal, gy, kind, h * 0.62, 0.028, o.level, o.sea);
    ditch(pen, plan, gy, 0.05, o.sea);
  }
}

function ditch(pen: Pen, plan: TownPlan, gy: Ground, out: number, sea?: number): void {
  const pts = plan.ring(0.04, out);
  pen.foot = NaN;
  let run: Pt[] = [];
  const flush = () => {
    if (run.length > 1) pen.strip(run, 0.016, gy, 0.002, WATER);
    run = [];
  };
  for (const p of [...pts, pts[0]!]) {
    const a = Math.atan2(p[1], p[0]);
    const gate = plan.gates.some((g) => Math.abs(turnOf(a - g)) < 0.06);
    if (!plan.i.dry(p[0], p[1]) || gate || (sea !== undefined && Math.abs(turnOf(a - sea)) < 1.4))
      flush();
    else run.push(p);
  }
  flush();
}

function line(
  pen: Pen,
  plan: TownPlan,
  style: Style,
  pal: Pal,
  gy: Ground,
  kind: WallKind,
  h: number,
  by: number,
  level: number,
  sea?: number,
): void {
  const c =
    kind === 'stakes' || kind === 'timber'
      ? TIMBER
      : kind === 'mud'
        ? style === 'chinese'
          ? RAMMED
          : MUDWALL
        : kind === 'city'
          ? CITY_BRICK
          : pal.stone;
  const t =
    kind === 'stakes' ? 0.0028 : kind === 'timber' ? 0.005 : kind === 'city' ? 0.013 : 0.0075;
  const gateHalf = 0.0095;
  // The line of the wall, opened where each street goes out.
  type Node = { x: number; z: number; a: number; gate: number };
  const nodes: Node[] = plan
    .ring(0.045, by)
    .map(([x, z]) => ({ x, z, a: Math.atan2(z, x), gate: 0 }))
    .filter(
      (n) =>
        by === 0 ||
        (plan.i.dry(n.x, n.z) && (sea === undefined || Math.abs(turnOf(n.a - sea)) > 1.4)),
    );
  if (nodes.length < 6) return;
  for (const g of plan.gates) {
    // Where the ring crosses this direction.
    let k = -1;
    for (let i = 0; i < nodes.length; i++) {
      const d0 = turnOf(nodes[i]!.a - g);
      const d1 = turnOf(nodes[(i + 1) % nodes.length]!.a - g);
      if (d0 <= 0 && d1 > 0 && d1 - d0 < 1.2) k = i;
    }
    if (k < 0) continue;
    const p = nodes[k]!;
    const q = nodes[(k + 1) % nodes.length]!;
    const u = -turnOf(p.a - g) / (turnOf(q.a - g) - turnOf(p.a - g) || 1);
    const cx = p.x + (q.x - p.x) * u;
    const cz = p.z + (q.z - p.z) * u;
    const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
    const dx = ((q.x - p.x) / len) * gateHalf;
    const dz = ((q.z - p.z) / len) * gateHalf;
    const mk = (s: number, gate: number): Node => ({
      x: cx + dx * s,
      z: cz + dz * s,
      a: Math.atan2(cz + dz * s, cx + dx * s),
      gate,
    });
    const keep = nodes.filter((n) => Math.hypot(n.x - cx, n.z - cz) > gateHalf * 1.7);
    nodes.length = 0;
    nodes.push(...keep, mk(-1, 1), mk(1, 2));
    nodes.sort((m, n) => m.a - n.a);
  }
  const N = nodes.length;
  // Which way is out at each point.
  const outward = nodes.map((n, i) => {
    const a = nodes[(i + N - 1) % N]!;
    const b = nodes[(i + 1) % N]!;
    let nx = b.z - a.z;
    let nz = -(b.x - a.x);
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    if (nx * n.x + nz * n.z < 0) {
      nx = -nx;
      nz = -nz;
    }
    return [nx, nz] as const;
  });
  const g = nodes.map((n) => gy(n.x, n.z));
  const shade = (i: number) => 0.92 + 0.14 * Math.abs(Math.sin(i * 12.9898));
  let sinceTower = 9;
  for (let i = 0; i < N; i++) {
    const n = nodes[i]!;
    const j = (i + 1) % N;
    const m = nodes[j]!;
    const len = Math.hypot(m.x - n.x, m.z - n.z);
    const broken = by > 0 && len > 0.09;
    const [ox, oz] = outward[i]!;
    const rot = -Math.atan2(m.z - n.z, m.x - n.x);
    pen.foot = Math.min(g[i]!, g[j]!);
    if (n.gate === 1 && m.gate === 2) {
      gatehouse(
        pen,
        style,
        pal,
        [(n.x + m.x) / 2, (g[i]! + g[j]!) / 2, (n.z + m.z) / 2],
        Math.atan2(ox, oz),
        len,
        h,
        c,
        kind,
      );
      sinceTower = 0;
      continue;
    }
    if (broken) continue;
    const [px, pz] = outward[j]!;
    const o0: P3 = [n.x + (ox * t) / 2, 0, n.z + (oz * t) / 2];
    const o1: P3 = [m.x + (px * t) / 2, 0, m.z + (pz * t) / 2];
    const i0: P3 = [n.x - (ox * t) / 2, 0, n.z - (oz * t) / 2];
    const i1: P3 = [m.x - (px * t) / 2, 0, m.z - (pz * t) / 2];
    const lift = (p: P3, y: number): P3 => [p[0], y, p[2]];
    const top0 = g[i]! + h;
    const top1 = g[j]! + h;
    const k = shade(i);
    // (The ring runs anticlockwise seen from above or below: draw each face to look outwards.)
    face(
      pen,
      lift(o0, g[i]! - 0.012),
      lift(o1, g[j]! - 0.012),
      lift(o1, top1),
      lift(o0, top0),
      [ox, 0, oz],
      c,
      k,
    );
    face(
      pen,
      lift(i0, g[i]! - 0.012),
      lift(i1, g[j]! - 0.012),
      lift(i1, top1),
      lift(i0, top0),
      [-ox, 0, -oz],
      c,
      k * 0.94,
    );
    face(
      pen,
      lift(i0, top0),
      lift(i1, top1),
      lift(o1, top1),
      lift(o0, top0),
      [0, 1, 0],
      c,
      k * 1.06,
    );
    if (pen.far) {
      // (No teeth: speed pass 5.)
    } else if (
      !pen.plain &&
      (kind === 'stone' || kind === 'city' || (kind === 'mud' && level >= 2))
    ) {
      // Battlements along the outer edge.
      const nM = Math.max(2, Math.round(len / 0.0125));
      for (let q = 0; q < nM; q++) {
        const u0 = (q + 0.18) / nM;
        const u1 = (q + 0.76) / nM;
        const P = (u: number, dy: number, s: number): P3 => [
          o0[0] + (o1[0] - o0[0]) * u - ox * s,
          top0 + (top1 - top0) * u + dy,
          o0[2] + (o1[2] - o0[2]) * u - oz * s,
        ];
        face(
          pen.fine,
          P(u0, 0, 0),
          P(u1, 0, 0),
          P(u1, 0.0036, 0),
          P(u0, 0.0036, 0),
          [ox, 0, oz],
          c,
          k,
        );
        face(
          pen.fine,
          P(u0, 0, 0.002),
          P(u1, 0, 0.002),
          P(u1, 0.0036, 0.002),
          P(u0, 0.0036, 0.002),
          [-ox, 0, -oz],
          c,
          k,
        );
        face(
          pen.fine,
          P(u0, 0.0036, 0.002),
          P(u1, 0.0036, 0.002),
          P(u1, 0.0036, 0),
          P(u0, 0.0036, 0),
          [0, 1, 0],
          c,
          k,
        );
      }
    } else if (kind === 'stakes') {
      // Pointed stakes.
      const nM = Math.max(3, Math.round(len / 0.0075));
      for (let q = 0; q < nM; q++) {
        const u = (q + 0.5) / nM;
        const x = n.x + (m.x - n.x) * u;
        const z = n.z + (m.z - n.z) * u;
        pen.fine.drum(
          [x, top0 + (top1 - top0) * u - 0.001, z],
          0.0026,
          0,
          0.0042,
          3,
          c,
          undefined,
          0.8 + 0.4 * Math.abs(Math.sin(q * 7 + i)),
        );
      }
    }
    // Towers.
    sinceTower++;
    if (kind === 'stakes' || kind === 'dry' || n.gate) continue;
    const every = level >= 4 ? 2 : 3;
    const corner = plan.i.family === 'grid' && Math.abs(Math.abs(n.x) - Math.abs(n.z)) < 0.012;
    if (sinceTower < every && !corner) continue;
    sinceTower = 0;
    tower(
      pen,
      style,
      pal,
      [n.x + ox * t * 0.4, g[i]!, n.z + oz * t * 0.4],
      rot,
      h * (by ? 1.2 : 1.42),
      c,
      kind,
      level,
      corner,
    );
  }
}

/** A quad drawn so that it faces `n`, whichever way its corners run. */
function face(
  pen: Pen,
  a: P3,
  b: P3,
  c: P3,
  d: P3,
  n: readonly [number, number, number],
  color: RGB,
  k = 1,
): void {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  const s = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2];
  if (s >= 0) pen.quad(a, b, c, d, color, k);
  else pen.quad(a, d, c, b, color, k);
}

function tower(
  pen: Pen,
  style: Style,
  pal: Pal,
  at: P3,
  rot: number,
  h: number,
  c: RGB,
  kind: WallKind,
  level: number,
  corner: boolean,
): void {
  const foot: P3 = [at[0], at[1] - 0.012, at[2]];
  pen.foot = at[1];
  const H = h + 0.012;
  const top: P3 = [at[0], at[1] + h, at[2]];
  if (kind === 'timber') {
    pen.box(foot, 0.014, H * 1.05, 0.014, rot, c);
    pen.hip([top[0], top[1] + H * 0.04, top[2]], 0.014, 0.014, 0.009, rot, DARK, 0.002);
    return;
  }
  if (kind === 'city') {
    pen.box(foot, corner ? 0.03 : 0.021, H * 0.94, corner ? 0.03 : 0.021, rot, c);
    if (corner || level >= 4) {
      pen.box([top[0], top[1] - H * 0.06, top[2]], 0.017, 0.0085, 0.013, rot, pal.wood);
      pen.eaves(
        [top[0], top[1] - H * 0.06 + 0.0085, top[2]],
        0.019,
        0.014,
        0.0085,
        rot,
        pal.roof,
        pal.wood,
      );
    }
    return;
  }
  if (kind === 'mud') {
    pen.drum(foot, 0.0095, 0.0066, H, 8, c, c);
    return;
  }
  if (level >= 5) {
    // Low, thick bastions against guns.
    pen.drum(foot, 0.024, 0.021, H * 0.72, 5, c, c);
    return;
  }
  if (style === 'latin' || style === 'slavic' || style === 'norse') {
    const roofed = style === 'slavic' || level >= 4;
    if (pen.far) pen.drum(foot, 0.0088, 0.0086, H + 0.0026, 10, c, roofed ? undefined : c);
    else {
      pen.drum(foot, 0.0088, 0.0082, H, 10, c, c);
      pen.drum([top[0], top[1], top[2]], 0.0094, 0.0094, 0.0026, 10, c, c);
    }
    if (roofed)
      pen.drum(
        [top[0], top[1] + 0.0026, top[2]],
        0.0102,
        0,
        0.0125,
        10,
        style === 'slavic' ? pal.roof2 : pal.roof,
      );
    return;
  }
  pen.box(foot, 0.0155, H, 0.0145, rot, c);
  if (pen.far) return;
  const p = place(top, rot);
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    pen.box(p(a * 0.0056, 0, b * 0.0052), 0.0036, 0.0036, 0.0036, rot, c);
}

function gatehouse(
  pen: Pen,
  style: Style,
  pal: Pal,
  at: P3,
  rot: number,
  w: number,
  h: number,
  c: RGB,
  kind: WallKind,
): void {
  // (+z looks out of the town.)
  const p = place([at[0], at[1] - 0.012, at[2]], rot);
  const q = place(at, rot);
  if (kind === 'stakes' || kind === 'dry') {
    for (const s of [-1, 1]) pen.box(p(s * w * 0.5, 0, 0), 0.0055, h * 1.3 + 0.012, 0.0055, rot, c);
    if (kind === 'stakes') pen.box(q(0, h * 1.12, 0), w * 1.3, 0.003, 0.004, rot, c);
    return;
  }
  if (kind === 'city') {
    // A brick platform pierced by the gate, with a two-roofed hall on top.
    pen.box(p(0, 0, 0), w * 2.5, h * 1.12 + 0.012, 0.03, rot, c);
    for (const s of [1, -1]) {
      const z = 0.0156 * s;
      pen.quad(
        q(-w * 0.34 * s, 0, z),
        q(w * 0.34 * s, 0, z),
        q(w * 0.34 * s, h * 0.72, z),
        q(-w * 0.34 * s, h * 0.72, z),
        PANE,
      );
    }
    pen.foot = NaN;
    pen.box(q(0, h * 1.12, 0), w * 1.85, 0.0085, 0.017, rot, pal.wood);
    pen.eaves(q(0, h * 1.12 + 0.0085, 0), w * 2.1, 0.02, 0.0062, rot, pal.roof, pal.wood);
    pen.box(q(0, h * 1.12 + 0.0125, 0), w * 1.4, 0.007, 0.012, rot, pal.wood);
    pen.eaves(q(0, h * 1.12 + 0.0195, 0), w * 1.6, 0.0145, 0.0085, rot, pal.roof, pal.wood);
    return;
  }
  const tw = 0.0125;
  for (const s of [-1, 1]) {
    if (style === 'latin' && kind === 'stone')
      pen.drum(
        p(s * (w * 0.5 + tw * 0.4), 0, 0.002),
        tw * 0.62,
        tw * 0.58,
        h * 1.55 + 0.012,
        10,
        c,
        c,
      );
    else pen.box(p(s * (w * 0.5 + tw * 0.4), 0, 0.002), tw, h * 1.5 + 0.012, tw * 1.15, rot, c);
    if (kind === 'timber' || (style === 'latin' && kind === 'stone')) {
      const r = q(s * (w * 0.5 + tw * 0.4), h * 1.5, 0.002);
      pen.hip(r, tw, tw, 0.0105, rot, kind === 'timber' ? DARK : pal.roof, 0.0015);
    }
  }
  // The wall over the arch, and the dark passage.
  pen.box(q(0, h * 0.62, 0), w, h * 0.55, 0.0085, rot, c);
  for (const s of [1, -1]) {
    const z = 0.0012 * s;
    pen.quad(
      q((-w / 2) * s, 0, z),
      q((w / 2) * s, 0, z),
      q((w / 2) * s, h * 0.64, z),
      q((-w / 2) * s, h * 0.64, z),
      PANE,
    );
  }
}

// ---- the land around ----

export type FieldKind =
  'strips' | 'paddy' | 'terrace' | 'oasis' | 'millet' | 'chinampa' | 'milpa' | 'taro' | 'herd';

const F = {
  wheat: named([178, 160, 104], S.field),
  green: named([118, 138, 70], S.field),
  young: named([136, 152, 84], S.field),
  plough: named([132, 106, 76], S.field),
  fallow: named([150, 142, 96], S.field),
  hedge: named([84, 102, 52], S.field),
  paddy: named([118, 152, 104], S.field),
  paddyWet: named([104, 134, 126], S.field),
  bund: named([138, 126, 86], S.field),
  millet: named([172, 152, 100], S.field),
  maize: named([122, 144, 66], S.field),
  earth: named([156, 128, 88], S.field),
};

/**
 * One group of fields: parcels lying side by side, laid over the land beyond the town. `at` is
 * the group's middle and `rot` its lie; parcels that would touch water, streets or other works
 * are left out by `ok`.
 */
export function drawFields(
  pen: Pen,
  kind: FieldKind,
  at: Pt,
  rot: number,
  size: number,
  gy: Ground,
  ok: (x: number, z: number) => boolean,
  u: () => number,
): void {
  pen.foot = NaN;
  const p = place([at[0], 0, at[1]], rot);
  const LIFT = 0.0022;
  /** A parcel at local (x, z), w along x and d along z, when all of it is free. */
  const parcel = (
    x: number,
    z: number,
    w: number,
    d: number,
    c: RGB,
    k = 1,
    lift = LIFT,
  ): boolean => {
    const q = p(x, 0, z);
    for (const [a, b] of [
      [0, 0],
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      const e = p(x + (a * w) / 2, 0, z + (b * d) / 2);
      if (!ok(e[0], e[2])) return false;
    }
    const nz = Math.max(1, Math.ceil(d / 0.035));
    let nx = Math.max(2, Math.ceil(w / 0.035));
    // (Speed pass 5: seen from far away it is folded in the middle only where the ground is.)
    if (pen.far && nx === 2) {
      const high = (a: number, j: number): number => {
        const e = p(x + a * w, 0, z + (j / nz - 0.5) * d);
        return gy(e[0], e[2]);
      };
      nx = 1;
      for (let j = 0; j <= nz; j++)
        if (Math.abs(high(0, j) - (high(-0.5, j) + high(0.5, j)) / 2) > 0.001) nx = 2;
    }
    pen.drape(q[0], q[2], w, d, rot, gy, lift, c, k, nx, nz);
    return true;
  };
  /**
   * How light a parcel looks from far away, where its rows are not drawn (speed pass 5): `k` its own,
   * `row` that of the rows, `t` how much of it they cover.
   */
  const furrowed = (k: number, row: number, t: number): number =>
    pen.far ? k * (1 - t) + row * t : k;
  /** Rows of a crop, as darker lines. */
  const rows = (x: number, z: number, w: number, d: number, c: RGB, n: number, k = 0.86) => {
    if (pen.far) return;
    for (let i = 0; i < n; i++)
      parcel(x, z + ((i + 0.5) / n - 0.5) * d, w * 0.98, (d / n) * 0.36, c, k, LIFT + 0.0008);
  };
  const tree = (x: number, z: number, r: number, c: RGB) => {
    const q = p(x, 0, z);
    if (ok(q[0], q[2]))
      pen.tree([q[0], gy(q[0], q[2]), q[2]], r, r * 2, c, DARK, 0.85 + u() * 0.35);
  };
  const s = size;
  switch (kind) {
    case 'strips': {
      // Long strips of the open fields, two furlongs lying at right angles.
      const crops = [F.wheat, F.green, F.young, F.plough, F.fallow, F.wheat];
      let x = -0.75 * s;
      while (x < 0.35 * s) {
        const w = (0.1 + u() * 0.09) * s;
        const c = crops[Math.floor(u() * crops.length)]!;
        const L = (0.8 + u() * 0.22) * s;
        const ridged = c === F.plough || c === F.green;
        const k = furrowed(0.92 + u() * 0.16, 0.84, ridged ? 0.3 : 0);
        if (parcel(x + w / 2, 0, w * 0.94, L, c, k) && ridged && !pen.far)
          for (let i = 0; i < 3; i++)
            parcel(x + (w * (i + 0.5)) / 3, 0, w * 0.1, L * 0.96, c, 0.84, LIFT + 0.0008);
        x += w;
      }
      for (let i = 0; i < 3; i++) {
        const z = (-0.38 + i * 0.27) * s;
        parcel(
          0.62 * s,
          z,
          0.48 * s,
          0.24 * s,
          crops[Math.floor(u() * crops.length)]!,
          0.92 + u() * 0.16,
        );
      }
      for (let i = 0; i < 5; i++)
        tree((u() - 0.5) * 1.5 * s, (u() < 0.5 ? -0.52 : 0.54) * s, 0.0052 + u() * 0.003, F.hedge);
      break;
    }
    case 'paddy': {
      const n = 4;
      const c = s * 0.3;
      if (!parcel(0, 0, c * n * 1.02, c * 3.06, F.bund)) {
        for (let i = 0; i < 2; i++)
          parcel((i - 0.5) * c, 0, c * 0.9, c * 0.9, u() < 0.5 ? F.paddy : F.paddyWet);
        break;
      }
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 3; j++)
          parcel(
            (i - (n - 1) / 2) * c,
            (j - 1) * c,
            c * 0.9,
            c * 0.88,
            u() < 0.34 ? F.paddyWet : F.paddy,
            0.9 + u() * 0.24,
            LIFT + 0.0008,
          );
      break;
    }
    case 'terrace':
      for (let i = 0; i < 5; i++) {
        const z = (i - 2) * s * 0.2;
        const w = s * (1.15 - Math.abs(i - 2) * 0.16);
        if (!parcel(0, z, w, s * 0.175, i % 2 ? F.green : F.young, 0.9 + u() * 0.2)) continue;
        if (pen.far) {
          // The bank below it, as a line (speed pass 5).
          const line = [-0.5, -0.25, 0, 0.25, 0.5].map((k): Pt => {
            const a = p(k * w, 0, z + s * 0.095);
            return [a[0], a[2]];
          });
          pen.strip(line, 0.0032, gy, 0.0036, RAMMED);
        } else
          for (let k = 0; k < 4; k++) {
            const a = p((k / 4 - 0.375) * w, 0, z + s * 0.095);
            pen.box([a[0], gy(a[0], a[2]) - 0.002, a[2]], w * 0.25, 0.0052, 0.0022, rot, RAMMED);
          }
      }
      break;
    case 'oasis': {
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 2; j++)
          parcel(
            (i - 1) * s * 0.34,
            (j - 0.5) * s * 0.42,
            s * 0.31,
            s * 0.38,
            [F.green, F.young, F.wheat][Math.floor(u() * 3)]!,
            0.9 + u() * 0.18,
          );
      parcel(0, 0, s * 1.05, s * 0.028, WATER, 1, LIFT + 0.0008);
      for (let i = 0; i < 6; i++) {
        const q = p((u() - 0.5) * s * 1.05, 0, (u() - 0.5) * s * 0.9);
        if (ok(q[0], q[2])) drawPalm(pen, [q[0], gy(q[0], q[2]), q[2]], 0.02 + u() * 0.012);
      }
      break;
    }
    case 'millet':
    case 'milpa': {
      const crop = kind === 'millet' ? [F.millet, F.earth, F.young] : [F.maize, F.earth, F.maize];
      for (let i = 0; i < 4; i++) {
        const x = ((i % 2) - 0.5) * s * 0.62 + (u() - 0.5) * 0.02;
        const z = (Math.floor(i / 2) - 0.5) * s * 0.56 + (u() - 0.5) * 0.02;
        const c = crop[Math.floor(u() * 3)]!;
        const row = c === F.earth ? 0.84 : 0.8;
        if (parcel(x, z, s * 0.5, s * 0.44, c, furrowed(0.9 + u() * 0.2, row, 0.35)))
          rows(x, z, s * 0.5, s * 0.44, c, 5, row);
      }
      if (kind === 'millet') {
        const q = p(s * 0.42, 0, 0);
        if (ok(q[0], q[2]))
          hut(pen, [q[0], gy(q[0], q[2]), q[2]], 0.0055, 0.0065, 0.008, MUDWALL, ROOF_THATCH);
      }
      break;
    }
    case 'chinampa':
      if (parcel(0, 0, s * 1.2, s * 0.95, WATER))
        for (let i = 0; i < 6; i++)
          parcel(
            0,
            (i - 2.5) * s * 0.152,
            s * 1.14,
            s * 0.098,
            i % 2 ? F.green : F.young,
            0.9 + u() * 0.2,
            LIFT + 0.0014,
          );
      break;
    case 'taro':
      for (let i = 0; i < 4; i++)
        parcel(
          ((i % 2) - 0.5) * s * 0.44,
          (Math.floor(i / 2) - 0.5) * s * 0.4,
          s * 0.4,
          s * 0.36,
          i === 1 ? F.paddyWet : F.green,
          0.9 + u() * 0.18,
        );
      for (let i = 0; i < 3; i++) {
        const q = p((u() - 0.5) * s, 0, s * 0.5);
        if (ok(q[0], q[2])) drawPalm(pen, [q[0], gy(q[0], q[2]), q[2]], 0.026 + u() * 0.012);
      }
      break;
    case 'herd':
      for (let i = 0; i < 11; i++) {
        const q = p((u() - 0.5) * s * 1.3, 0, (u() - 0.5) * s);
        if (ok(q[0], q[2]))
          drawBeast(
            pen,
            [q[0], gy(q[0], q[2]), q[2]],
            u() * TAU,
            u() < 0.6 ? [218, 210, 192] : [112, 82, 56],
            0.8,
          );
      }
      break;
  }
}

export function drawBeast(pen: Pen, at: P3, rot: number, c: RGB, k: number): void {
  const p = place(at, rot);
  if (pen.far) {
    // (Its back alone, as large as body and head together: speed pass 5.)
    const [y, z] = [0.0055 * k, 0.0023 * k];
    const [a, b] = [-0.0042 * k, 0.0054 * k];
    return pen.quad(p(a, y, z), p(b, y, z), p(b, y, -z), p(a, y, -z), c, 0.95);
  }
  pen.box(p(0, 0.0022 * k, 0), 0.0075 * k, 0.0036 * k, 0.0034 * k, rot, c);
  pen.box(p(0.0046 * k, 0.0042 * k, 0), 0.0028 * k, 0.0028 * k, 0.0022 * k, rot, c);
}

export function drawPalm(pen: Pen, at: P3, h: number): void {
  const c: RGB = TREE;
  // (From far away one leafy roof, as large as its leaves together: speed pass 5.)
  if (pen.far) return pen.crown([at[0], at[1] + h * 0.88, at[2]], h * 0.27, h * 0.14, c);
  pen.drum(at, 0.0013, 0.0009, h, 4, TIMBER);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const x = Math.cos(a) * h * 0.42;
    const z = Math.sin(a) * h * 0.42;
    const sx = -Math.sin(a) * h * 0.09;
    const sz = Math.cos(a) * h * 0.09;
    const t: P3 = [at[0], at[1] + h * 1.02, at[2]];
    const m1: P3 = [at[0] + x * 0.6 + sx, at[1] + h * 1.04, at[2] + z * 0.6 + sz];
    const m2: P3 = [at[0] + x * 0.6 - sx, at[1] + h * 1.04, at[2] + z * 0.6 - sz];
    const e: P3 = [at[0] + x, at[1] + h * 0.84, at[2] + z];
    pen.tri(t, m2, m1, c, 1.1);
    pen.tri(m1, m2, e, c, 0.9);
    pen.tri(t, m1, m2, c, 0.7);
    pen.tri(m2, m1, e, c, 0.6);
  }
}

/** Garden trees among and around the houses. */
export function drawTrees(
  pen: Pen,
  plan: TownPlan,
  gy: Ground,
  n: number,
  dryLand: boolean,
  u: () => number,
): void {
  for (let i = 0, done = 0; i < n * 6 && done < n; i++) {
    const a = u() * TAU;
    const d = plan.edge(a) * (0.25 + u() * 1.05);
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (
      Math.abs(d - plan.edge(a)) < 0.022 ||
      !plan.i.dry(x, z) ||
      !plan.clear(x, z, 0.004) ||
      plan.fromStreet(x, z) < 0.007
    )
      continue;
    if (plan.plots.some((p) => Math.hypot(p.x - x, p.z - z) < p.d * 0.5 + 0.008)) continue;
    const r = 0.0052 + u() * 0.0042;
    pen.foot = NaN;
    pen.fine.tree([x, gy(x, z), z], r, r * 2.1, dryLand ? TREE_DRY : TREE, DARK, 0.85 + u() * 0.35);
    done++;
  }
}

const [GREEN, GREEN_DRY, NEEDLES] = [
  [82, 108, 52],
  [128, 132, 86],
  [52, 78, 50],
].map((c) => named(c as unknown as RGB, S.field)) as [RGB, RGB, RGB];

/** The trees round a wonder outside the town: a few clumps beside and behind it, some by the path. */
export function drawGrove(
  pen: Pen,
  plan: TownPlan,
  at: Disc,
  /** The direction of its front, which stays open. */
  face: number,
  trees: { kinds: readonly Tree[]; n: number },
  gy: Ground,
  free: (x: number, z: number) => boolean,
  u: () => number,
): void {
  const clumps = Array.from({ length: 5 }, (_, i) => ({
    a: face + 0.95 + ((TAU - 1.9) * (i + 0.2 + u() * 0.6)) / 5,
    d: at.r * (1.02 + u() * 0.3),
  }));
  pen.foot = NaN;
  for (let i = 0, done = 0; i < trees.n * 5 && done < trees.n; i++) {
    const c = clumps[i % clumps.length]!;
    const [b, off] = [u() * TAU, Math.sqrt(u()) * 0.075];
    const x = at.x + Math.cos(c.a) * c.d + Math.cos(b) * off;
    const z = at.z + Math.sin(c.a) * c.d + Math.sin(b) * off;
    const [kind, s, k] = [trees.kinds[i % trees.kinds.length]!, 0.8 + u() * 0.6, 0.84 + u() * 0.3];
    if (!free(x, z) || plan.fromStreet(x, z) < 0.012) continue;
    if (plan.plots.some((p) => Math.hypot(p.x - x, p.z - z) < 0.026)) continue;
    const y = gy(x, z) - 0.001;
    done++;
    if (kind === 'palm') drawPalm(pen, [x, y, z], 0.04 * s);
    else if (kind === 'conifer') {
      pen.drum([x, y + 0.004, z], 0.0125 * s, 0, 0.034 * s, 6, NEEDLES, undefined, k * 0.9);
      pen.drum([x, y + 0.02 * s, z], 0.009 * s, 0, 0.032 * s, 6, NEEDLES, undefined, k * 1.1);
    } else if (kind === 'cypress')
      pen.drum([x, y, z], 0.0062 * s, 0, 0.05 * s, 6, NEEDLES, undefined, k);
    else {
      const low = kind === 'dry' ? 0.55 : 1;
      const r = 0.0135 * s * (low + 0.1);
      pen.tree([x, y, z], r, 0.037 * s * low, kind === 'dry' ? GREEN_DRY : GREEN, DARK, k);
    }
  }
}

// ---- the waterside ----

/** A boat: a pointed hull, a mast and the sail of its waters. `k` 1 is a trading boat. */
export function drawBoat(
  pen: Pen,
  style: Style,
  at: P3,
  rot: number,
  k: number,
  sailUp: boolean,
): void {
  const p = place(at, rot);
  pen.foot = NaN;
  const L = 0.028 * k;
  const B = 0.0058 * k;
  const H = 0.0052 * k;
  const paddled =
    style === 'amazonian' ||
    style === 'polynesian' ||
    style === 'mound' ||
    style === 'meso' ||
    style === 'aboriginal' ||
    style === 'andes';
  const c = style === 'norse' ? DARK : TIMBER;
  const sheer = style === 'norse' ? 2.1 : style === 'chinese' ? 1.5 : 1.35;
  // The hull's outline: bow, shoulders, stern.
  const rim: P3[] = [
    p(L, H * sheer, 0),
    p(L * 0.45, H, B),
    p(-L * 0.55, H, B * 0.95),
    p(-L * 0.95, H * (sheer * 0.9), style === 'norse' ? 0 : B * 0.55),
    p(-L * 0.95, H * (sheer * 0.9), style === 'norse' ? 0 : -B * 0.55),
    p(-L * 0.55, H, -B * 0.95),
    p(L * 0.45, H, -B),
  ];
  const keel: P3[] = [
    p(L * 0.8, -0.001, 0),
    p(L * 0.4, -0.001, B * 0.6),
    p(-L * 0.5, -0.001, B * 0.6),
    p(-L * 0.8, -0.001, B * 0.3),
    p(-L * 0.8, -0.001, -B * 0.3),
    p(-L * 0.5, -0.001, -B * 0.6),
    p(L * 0.4, -0.001, -B * 0.6),
  ];
  const n = rim.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    pen.quad(keel[i]!, keel[j]!, rim[j]!, rim[i]!, c, 0.9);
  }
  // The deck, a little below the rail.
  const deck = rim.map((q): P3 => [q[0], at[1] + H * 0.72, q[2]]);
  for (let i = 1; i < n - 1; i++) pen.tri(deck[0]!, deck[i]!, deck[i + 1]!, TIMBER, 1.15);
  if (paddled) {
    if (style === 'polynesian') {
      // An outrigger and a claw sail.
      pen.box(p(0, 0, B * 2.6), L * 1.1, 0.0016 * k, 0.0014 * k, rot, c);
      for (const x of [-0.3, 0.3])
        pen.box(p(x * L, H, B * 1.4), 0.0012 * k, 0.001 * k, B * 2.8, rot, c);
    } else return;
  }
  const mast = L * 0.95;
  pen.box(p(L * 0.05, 0, 0), 0.0011 * k, mast, 0.0011 * k, rot, DARK);
  const sail: RGB =
    style === 'norse'
      ? [150, 70, 56]
      : style === 'chinese' || style === 'japanese'
        ? [168, 128, 84]
        : [222, 212, 190];
  const lateen =
    style === 'islamic' ||
    style === 'persian' ||
    style === 'swahili' ||
    style === 'indian' ||
    style === 'dravidian' ||
    style === 'byzantine' ||
    style === 'polynesian';
  const both = (a: P3, b: P3, d: P3, e?: P3) => {
    if (e) {
      pen.quad(a, b, d, e, sail);
      pen.quad(a, e, d, b, sail, 0.9);
    } else {
      pen.tri(a, b, d, sail);
      pen.tri(a, d, b, sail, 0.9);
    }
  };
  if (!sailUp) {
    // Furled along its yard.
    pen.box(
      p(L * 0.05, mast * (lateen ? 0.6 : 0.86), 0),
      lateen ? L * 0.9 : 0.002 * k,
      0.0016 * k,
      lateen ? 0.0014 * k : L * 0.62,
      rot,
      sail,
    );
    return;
  }
  if (lateen)
    both(
      p(L * 0.62, H * 1.4, B * 0.3),
      p(-L * 0.66, H * 1.6, B * 0.9),
      p(-L * 0.3, mast * 1.08, 0),
    );
  else {
    const w = L * 0.4;
    both(
      p(L * 0.1, H * 1.7, -w),
      p(L * 0.1, H * 1.7, w),
      p(L * 0.13, mast * 0.92, w * 0.92),
      p(L * 0.13, mast * 0.92, -w * 0.92),
    );
  }
}

/** Quays along the shore and piers out into the water, with boats lying at them. */
export function drawHarbour(
  pen: Pen,
  style: Style,
  plan: TownPlan,
  seaDir: number,
  sea: number,
  level: number,
  boats: number,
  stone: RGB,
  gy: Ground,
  u: () => number,
  /** Phase 18e: draws a ship of the town's culture under sail (else a plain boat is drawn). */
  underSail?: (at: P3, rot: number, k: number) => void,
): void {
  // Where the land ends in a direction (beyond the wall).
  const shoreline = (a: number): number => {
    for (let d = plan.edge(a) * 0.8; d < plan.i.R * 2.1; d += 0.008)
      if (!plan.i.dry(Math.cos(a) * d, Math.sin(a) * d)) return d;
    return -1;
  };
  const piers: { a: number; d: number }[] = [];
  const span = 0.26 + level * 0.12;
  let last: { x: number; z: number } | null = null;
  const c = level >= 2 ? stone : TIMBER;
  for (let i = 0; i <= 8; i++) {
    const a = seaDir + (i / 8 - 0.5) * 2 * span;
    const d = shoreline(a);
    if (d < 0) {
      last = null;
      continue;
    }
    const x = Math.cos(a) * (d + 0.004);
    const z = Math.sin(a) * (d + 0.004);
    if (last && Math.hypot(x - last.x, z - last.z) < 0.12) {
      const len = Math.hypot(x - last.x, z - last.z);
      pen.foot = NaN;
      pen.box(
        [(x + last.x) / 2, sea - 0.006, (z + last.z) / 2],
        len * 1.04,
        0.0115,
        0.014,
        -Math.atan2(z - last.z, x - last.x),
        c,
      );
      // Goods and sheds along the quay.
      if (u() < 0.5) {
        const back = place(
          [(x + last.x) / 2, 0, (z + last.z) / 2],
          -Math.atan2(z - last.z, x - last.x),
        );
        const q = [back(0, 0, 0.022), back(0, 0, -0.022)].find((k) => plan.i.dry(k[0], k[2]));
        if (q && plan.clear(q[0], q[2], 0.008)) {
          const g = gy(q[0], q[2]);
          const rot = -Math.atan2(z - last.z, x - last.x);
          pen.foot = g;
          pen.box([q[0], g - 0.006, q[2]], 0.026, 0.0145, 0.013, rot, TIMBER);
          pen.gable([q[0], g + 0.0085, q[2]], 0.026, 0.013, 0.007, rot, ROOF_THATCH, TIMBER, 0.002);
        }
      }
    }
    last = { x, z };
    if (i % 2 === 0 && piers.length < 1 + level) piers.push({ a, d });
  }
  if (!piers.length) return;
  let left = boats;
  for (const q of piers) {
    const len = 0.052 + level * 0.012;
    const at = place([Math.cos(q.a) * q.d, 0, Math.sin(q.a) * q.d], -q.a);
    pen.foot = NaN;
    pen.box(at(len / 2, sea - 0.004, 0), len, 0.0085, 0.0068, -q.a, c);
    for (const s of [1, -1])
      if (left-- > 0)
        drawBoat(
          pen,
          style,
          at(len * (0.45 + u() * 0.2), sea, s * 0.0125),
          -q.a + (u() < 0.5 ? Math.PI : 0),
          0.8 + u() * 0.35 + (level > 2 ? 0.2 : 0),
          false,
        );
  }
  // The rest lie off the harbour, some with their sails set.
  for (let i = 0; i < Math.max(0, left); i++) {
    const a = seaDir + (u() - 0.5) * 1.1;
    const d = Math.max(plan.edge(a), shoreline(a)) + 0.13 + u() * 0.12;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (plan.i.dry(x, z)) continue;
    const rot = u() * TAU;
    const k = 0.8 + u() * 0.4;
    if (u() < 0.6 && underSail) underSail([x, sea, z], rot, k);
    else drawBoat(pen, style, [x, sea, z], rot, k, false);
  }
}
