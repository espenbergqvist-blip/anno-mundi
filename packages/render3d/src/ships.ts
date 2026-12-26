/**
 * Ships by culture (Phase 18e): hulls with real curves, filled sails, oars that follow the hull.
 * Display only. Every ship points its bow along +x and floats on y = 0.
 */
import * as THREE from 'three';
import { box, cloth, cyl, mergeParts, part, type RGB } from './geometry.ts';
import { full, limb } from './soldiers.ts';

/** Ship kinds (Phase 14b adds dromons, cogs and outrigger canoes). */
export const SHIP_KINDS = [
  'longship',
  'galley',
  'dromon',
  'cog',
  'dhow',
  'junk',
  'canoe',
  'outrigger',
] as const;
export type Ship = (typeof SHIP_KINDS)[number];
export const SHIP: Readonly<Record<string, Ship>> = {
  latin_west: 'cog',
  norse_gaelic: 'longship',
  slavic_carpathian: 'longship',
  byzantine_caucasus: 'dromon',
  arab_andalusi: 'dhow',
  persianate_turkic: 'dhow',
  steppe: 'galley',
  sahelian: 'canoe',
  nile_horn: 'dhow',
  swahili_southern: 'dhow',
  south_asia: 'dhow',
  east_asia: 'junk',
  southeast_asia: 'outrigger',
  mesoamerica: 'canoe',
  andes: 'canoe',
  americas_oceania: 'outrigger',
};
/** Regional cultures whose boats differ from their group's. */
const SHIP_BY_CULTURE: Readonly<Record<string, Ship>> = {
  // The Italian maritime republics fought in galleys; Vietnamese fleets sailed junk-like ships.
  italian: 'galley',
  vietic: 'junk',
  // Dugout canoes, without outriggers, in the Caribbean and North America.
  caribbean_amazonian: 'canoe',
  north_american: 'canoe',
};

/** The ship drawn for a realm's fleet, by its culture group and regional culture. */
export function shipKindFor(group: string | undefined, culture?: string): Ship {
  return (culture && SHIP_BY_CULTURE[culture]) || SHIP[group ?? ''] || 'galley';
}

type Geo = THREE.BufferGeometry;
type V3 = readonly [number, number, number];

const DARK: RGB = [60, 44, 30];
const ROPE: RGB = [74, 60, 44];
const CANVAS: RGB = [234, 226, 206];
const OAR: RGB = [150, 118, 80];
const dim = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

interface Hull {
  /** Length and beam, and the height of the side amidships. */
  L: number;
  W: number;
  H: number;
  /** How far the ends rise above the side amidships. */
  bow: number;
  stern: number;
  /** Fullness of the ends: 2 is a fine point, 6 a blunt, round end. */
  fullBow?: number;
  fullStern?: number;
  color: RGB;
  /** The upper plank, if of another colour. */
  rail?: RGB;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const sideY = (h: Hull, t: number) => h.H + (t > 0 ? h.bow : h.stern) * Math.abs(t) ** 2.6;
const halfW = (h: Hull, t: number) =>
  (h.W / 2) *
  Math.max(0.02, 1 - Math.abs(t) ** (t > 0 ? (h.fullBow ?? 2.4) : (h.fullStern ?? 2.8)));

/** A hull lofted from ribs: planked sides in two tones, a rail, and a deck a little below it. */
function hull(h: Hull, x: number, z: number): Geo[] {
  const N = 14;
  // Points of a rib from the keel up: share of the half beam, share of the height.
  const rib: readonly (readonly [number, number])[] = [
    [0, 0],
    [0.62, 0.16],
    [0.92, 0.5],
    [1, 0.8],
    [1.03, 1],
  ];
  const at = (i: number, k: number, s: number): V3 => {
    const t = (i / N) * 2 - 1;
    const top = sideY(h, t);
    // The keel curves up to the ends.
    const keel = -0.012 + (top + 0.006) * Math.abs(t) ** 5;
    const [w, v] = rib[k]!;
    return [x + (t * h.L) / 2, keel + (top - keel) * v, z + s * halfW(h, t) * w];
  };
  const bands: number[][] = [[], [], []];
  const quad = (out: number[], a: V3, b: V3, c: V3, d: V3, flip: boolean) => {
    if (flip) out.push(...a, ...c, ...b, ...a, ...d, ...c);
    else out.push(...a, ...b, ...c, ...a, ...c, ...d);
  };
  const deck: number[] = [];
  for (let i = 0; i < N; i++) {
    for (const s of [-1, 1]) {
      for (let k = 0; k + 1 < rib.length; k++)
        quad(
          bands[k === 3 ? 2 : k % 2]!,
          at(i, k, s),
          at(i + 1, k, s),
          at(i + 1, k + 1, s),
          at(i, k + 1, s),
          s < 0,
        );
      // Inside of the rail, down to the deck.
      quad(bands[1]!, at(i, 3, s), at(i + 1, 3, s), at(i + 1, 4, s), at(i, 4, s), s > 0);
    }
    quad(deck, at(i, 3, -1), at(i, 3, 1), at(i + 1, 3, 1), at(i + 1, 3, -1), false);
  }
  const geo = (p: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return g;
  };
  return [
    part(geo(bands[0]!), h.color),
    part(geo(bands[1]!), dim(h.color, 0.8)),
    part(geo(bands[2]!), h.rail ?? dim(h.color, 1.18)),
    part(geo(deck), [176, 142, 98]),
  ];
}

/** A sail from a grid of points, seen from both sides; `tone` colours each column. */
function sailGrid(
  at: (u: number, v: number) => V3,
  tone: (col: number) => RGB,
  cols = 6,
  rows = 5,
): Geo[] {
  const byTone = new Map<RGB, number[]>();
  for (let i = 0; i < cols; i++) {
    const c = tone(i);
    let p = byTone.get(c);
    if (!p) byTone.set(c, (p = []));
    for (let j = 0; j < rows; j++) {
      const a = at(i / cols, j / rows);
      const b = at((i + 1) / cols, j / rows);
      const d = at(i / cols, (j + 1) / rows);
      const e = at((i + 1) / cols, (j + 1) / rows);
      p.push(...a, ...b, ...e, ...a, ...e, ...d, ...a, ...e, ...b, ...a, ...d, ...e);
    }
  }
  return [...byTone].map(([c, p]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return part(g, c);
  });
}

/** A square sail filled by the wind from astern, its yard braced round so it is seen from the side. */
function squareSail(m: V3, w: number, h: number, stripes: readonly RGB[], brace = 0.62): Geo[] {
  const cx = Math.sin(brace);
  const cz = Math.cos(brace);
  const belly = w * 0.24;
  const pt = (u: number, v: number): V3 => {
    const a = (u - 0.5) * w * (0.94 + 0.06 * v);
    const b = belly * (1 - (2 * u - 1) ** 2) * Math.sin(Math.PI * (0.12 + 0.8 * v));
    return [m[0] + a * cx + b * cz, m[1] - h * (1 - v), m[2] - a * cz + b * cx];
  };
  const l: V3 = [m[0] - w * 0.54 * cx, m[1] + 0.002, m[2] + w * 0.54 * cz];
  const r: V3 = [m[0] + w * 0.54 * cx, m[1] + 0.002, m[2] - w * 0.54 * cz];
  return [
    limb(l, r, 0.0026, 0.0026, DARK, 5),
    ...sailGrid(pt, (i) => stripes[i % stripes.length]!),
  ];
}

/** A lateen sail on its long slanting yard, filled to one side. */
function lateen(m: V3, w: number, h: number, color: RGB, edge?: RGB): Geo[] {
  // Corners: the tack low forward, the peak high aft, the sheet low aft.
  const tack: V3 = [m[0] + w * 0.52, m[1] - h * 0.62, m[2]];
  const peak: V3 = [m[0] - w * 0.34, m[1] + h * 0.42, m[2]];
  const clew: V3 = [m[0] - w * 0.5, m[1] - h * 0.58, m[2]];
  const pt = (u: number, v: number): V3 => {
    // u along the yard from tack to peak, v from the yard to the clew.
    const yx = tack[0] + (peak[0] - tack[0]) * u;
    const yy = tack[1] + (peak[1] - tack[1]) * u;
    const b = w * 0.3 * Math.sin(Math.PI * u) * Math.sin(Math.PI * (0.15 + v * 0.75));
    return [yx + (clew[0] - yx) * v * 0.98, yy + (clew[1] - yy) * v * 0.98, m[2] + 0.004 + b];
  };
  const over: V3 = [peak[0] - w * 0.04, peak[1] + h * 0.05, m[2]];
  return [
    limb([tack[0] + w * 0.04, tack[1] - h * 0.03, m[2]], over, 0.0024, 0.0018, DARK, 5),
    ...sailGrid(pt, (i) => (edge && i === 5 ? edge : color)),
  ];
}

function pennant(realm: RGB, m: V3, len = 0.045): Geo {
  return cloth(box(0.0016, 0.013, len), realm, [m[0], m[1], m[2] + len / 2]);
}

const mast = (x: number, y: number, z: number, h: number, rake = 0): Geo =>
  limb([x, y, z], [x + rake * h, y + h, z], 0.0036, 0.0022, DARK, 6);
const stay = (a: V3, b: V3): Geo => limb(a, b, 0.0007, 0.0007, ROPE, 3);

/** Oars along both sides of a hull, following its curve. */
function oars(
  h: Hull,
  x: number,
  z: number,
  n: number,
  from: number,
  to: number,
  y: number,
  len: number,
): Geo[] {
  const out: Geo[] = [];
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * i) / (n - 1);
    for (const s of [-1, 1]) {
      const w = halfW(h, t);
      const a: V3 = [x + (t * h.L) / 2, y, z + s * w * 0.9];
      const b: V3 = [a[0] - len * 0.24, -0.003, z + s * (w + len)];
      out.push(limb(a, b, 0.0012, 0.0012, OAR, 3));
      const c: V3 = [b[0] - len * 0.04, -0.005, b[2] + s * len * 0.16];
      out.push(limb(b, c, 0.0026, 0.0026, OAR, 4));
    }
  }
  return out;
}

/** Shields hung along the rail. */
function shieldRow(h: Hull, x: number, z: number, n: number, tones: readonly RGB[]): Geo[] {
  const out: Geo[] = [];
  for (let i = 0; i < n; i++) {
    const t = -0.55 + (1.1 * i) / (n - 1);
    for (const s of [-1, 1]) {
      const at: V3 = [x + (t * h.L) / 2, sideY(h, t) - 0.003, z + s * (halfW(h, t) + 0.0025)];
      out.push(
        part(
          new THREE.CylinderGeometry(0.0095, 0.0095, 0.0022, 10),
          tones[i % tones.length]!,
          at,
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
    }
  }
  return out;
}

function longship(realm: RGB, x: number, z: number): Geo[] {
  const h: Hull = {
    L: 0.31,
    W: 0.058,
    H: 0.024,
    bow: 0.055,
    stern: 0.05,
    fullBow: 2.1,
    fullStern: 2.1,
    color: [92, 64, 42],
  };
  return [
    ...hull(h, x, z),
    // Curled stem and stern posts.
    limb([x + 0.148, 0.066, z], [x + 0.166, 0.099, z], 0.0046, 0.0036, dim(h.color, 0.8)),
    limb([x + 0.166, 0.098, z], [x + 0.177, 0.099, z], 0.0042, 0.0022, dim(h.color, 0.8)),
    limb([x - 0.148, 0.062, z], [x - 0.163, 0.092, z], 0.0044, 0.0028, dim(h.color, 0.8)),
    ...oars(h, x, z, 9, -0.6, 0.55, 0.021, 0.062),
    ...shieldRow(h, x, z, 9, [realm, [222, 196, 92]]),
    mast(x, 0.012, z, 0.2),
    ...squareSail([x + 0.004, 0.196, z], 0.135, 0.122, [realm, CANVAS]),
    stay([x, 0.208, z], [x + 0.15, 0.062, z]),
    stay([x, 0.208, z], [x - 0.15, 0.058, z]),
    pennant(realm, [x, 0.205, z], 0.036),
  ];
}

function cog(realm: RGB, x: number, z: number): Geo[] {
  const h: Hull = {
    L: 0.23,
    W: 0.09,
    H: 0.056,
    bow: 0.03,
    stern: 0.026,
    fullBow: 3.4,
    fullStern: 4.6,
    color: [124, 88, 56],
  };
  const castle: RGB = [150, 112, 74];
  const out: Geo[] = [...hull(h, x, z)];
  // Fighting castles fore and aft: a platform on posts with a crenellated rail in the realm's colour.
  for (const [cx, w, d, y] of [
    [-0.082, 0.056, 0.074, 0.083],
    [0.088, 0.04, 0.054, 0.09],
  ] as const) {
    out.push(part(box(w, 0.005, d), castle, [x + cx, y, z]));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        out.push(
          limb(
            [x + cx + sx * w * 0.42, 0.05, z + sz * d * 0.4],
            [x + cx + sx * w * 0.42, y, z + sz * d * 0.42],
            0.0022,
            0.0022,
            DARK,
            4,
          ),
        );
    for (const sz of [-1, 1])
      out.push(part(box(w, 0.012, 0.003), realm, [x + cx, y + 0.005, z + sz * (d / 2)]));
    for (const sx of [-1, 1])
      out.push(part(box(0.003, 0.012, d), realm, [x + cx + sx * (w / 2), y + 0.005, z]));
  }
  // Rudder at the sternpost.
  out.push(part(box(0.013, 0.062, 0.004), dim(h.color, 0.7), [x - 0.12, -0.008, z]));
  out.push(
    mast(x, 0.045, z, 0.225),
    ...squareSail([x + 0.004, 0.248, z], 0.152, 0.142, [CANVAS, realm]),
    part(cyl(0.0085, 0.006, 0.011, 8), castle, [x, 0.258, z]),
    pennant(realm, [x, 0.27, z], 0.05),
    stay([x, 0.262, z], [x + 0.115, 0.095, z]),
    stay([x, 0.262, z], [x - 0.108, 0.1, z]),
  );
  for (const s of [-1, 1])
    for (const dx of [-0.022, 0.006]) out.push(stay([x, 0.23, z], [x + dx, 0.052, z + s * 0.043]));
  return out;
}

function galley(realm: RGB, x: number, z: number, dromon: boolean): Geo[] {
  const h: Hull = dromon
    ? {
        L: 0.37,
        W: 0.058,
        H: 0.032,
        bow: 0.012,
        stern: 0.05,
        fullBow: 2.6,
        fullStern: 2.8,
        color: [118, 62, 46],
        rail: [196, 158, 78],
      }
    : {
        L: 0.34,
        W: 0.05,
        H: 0.027,
        bow: 0.012,
        stern: 0.042,
        fullBow: 2.4,
        fullStern: 2.6,
        color: [132, 94, 60],
        rail: realm,
      };
  const out: Geo[] = [
    ...hull(h, x, z),
    // The spur at the bow and the curved sternpost.
    limb(
      [x + h.L / 2 - 0.012, 0.034, z],
      [x + h.L / 2 + 0.046, 0.04, z],
      0.0052,
      0.0016,
      dim(h.color, 0.8),
    ),
    limb(
      [x - h.L / 2 + 0.004, 0.066, z],
      [x - h.L / 2 + 0.016, 0.1, z],
      0.0042,
      0.0022,
      dim(h.color, 0.8),
    ),
    // An awning for the captain at the stern.
    part(
      new THREE.CylinderGeometry(0.021, 0.021, 0.05, 10, 1, false, 0, Math.PI),
      realm,
      [x - h.L * 0.38, 0.06, z],
      0,
      [1, 1, 1],
      0,
      Math.PI / 2,
    ),
    ...oars(h, x, z, 13, -0.62, 0.6, 0.026, 0.075),
  ];
  if (dromon) {
    out.push(...oars(h, x, z, 12, -0.58, 0.56, 0.017, 0.058));
    // The fighting tower amidships.
    out.push(part(box(0.034, 0.03, 0.04), [150, 112, 74], [x + 0.034, 0.032, z]));
    out.push(part(box(0.038, 0.008, 0.044), realm, [x + 0.034, 0.062, z]));
    out.push(
      mast(x + 0.09, 0.02, z, 0.18, 0.1),
      ...lateen([x + 0.104, 0.165, z], 0.15, 0.17, CANVAS, realm),
    );
    out.push(
      mast(x - 0.055, 0.02, z, 0.155, 0.06),
      ...lateen([x - 0.05, 0.145, z], 0.125, 0.145, CANVAS, realm),
    );
    out.push(pennant(realm, [x + 0.108, 0.202, z]));
  } else {
    out.push(
      mast(x + 0.045, 0.02, z, 0.19, 0.1),
      ...lateen([x + 0.06, 0.175, z], 0.19, 0.19, CANVAS, realm),
    );
    out.push(pennant(realm, [x + 0.064, 0.212, z]));
    out.push(...shieldRow(h, x, z, 8, [realm, CANVAS]));
  }
  return out;
}

function dhow(realm: RGB, x: number, z: number): Geo[] {
  const h: Hull = {
    L: 0.27,
    W: 0.075,
    H: 0.034,
    bow: 0.034,
    stern: 0.042,
    fullBow: 2,
    fullStern: 3.6,
    color: [138, 96, 58],
  };
  return [
    ...hull(h, x, z),
    // The raking stem, the poop with its rail, and the rudder.
    limb([x + 0.118, 0.052, z], [x + 0.168, 0.087, z], 0.0048, 0.0022, dim(h.color, 0.75)),
    part(box(0.052, 0.005, 0.054), [168, 128, 84], [x - 0.092, 0.062, z]),
    part(box(0.05, 0.01, 0.0026), realm, [x - 0.092, 0.067, z + 0.027]),
    part(box(0.05, 0.01, 0.0026), realm, [x - 0.092, 0.067, z - 0.027]),
    part(box(0.012, 0.046, 0.0036), dim(h.color, 0.7), [x - 0.139, -0.008, z]),
    mast(x + 0.028, 0.02, z, 0.2, 0.14),
    ...lateen([x + 0.05, 0.19, z], 0.215, 0.215, [240, 232, 212], realm),
    mast(x - 0.072, 0.03, z, 0.13, 0.08),
    ...lateen([x - 0.066, 0.142, z], 0.115, 0.125, [240, 232, 212]),
    stay([x + 0.055, 0.215, z], [x - 0.12, 0.066, z + 0.02]),
    pennant(realm, [x + 0.056, 0.217, z], 0.04),
  ];
}

/** A junk's sail: matting stiffened by battens, on a mast through the sail. */
function battenSail(m: V3, w: number, h: number, color: RGB): Geo[] {
  const cx = 0.86;
  const cz = 0.5;
  const pt = (u: number, v: number): V3 => {
    const width = w * (1 - 0.32 * smooth(v));
    const a = (0.34 - u) * width;
    const b = 0.05 * w * Math.sin(Math.PI * u);
    return [m[0] + a * cx, m[1] + h * v * (1 + 0.1 * (u - 0.4)), m[2] - a * cz + b + 0.004];
  };
  const out = sailGrid(pt, () => color, 4, 6);
  for (let i = 0; i <= 6; i++) {
    const v = i / 6;
    // Battens across the sail, on both faces.
    for (const u of [0, 0.25, 0.5, 0.75])
      out.push(limb(pt(u, v), pt(u + 0.25, v), 0.0019, 0.0019, DARK, 4));
  }
  return out;
}

function junk(realm: RGB, x: number, z: number): Geo[] {
  const h: Hull = {
    L: 0.27,
    W: 0.084,
    H: 0.04,
    bow: 0.03,
    stern: 0.044,
    fullBow: 5,
    fullStern: 7,
    color: [126, 86, 56],
    rail: [150, 62, 44],
  };
  return [
    ...hull(h, x, z),
    // The high stern gallery with a small roof, and the great rudder.
    part(box(0.05, 0.026, 0.066), [156, 114, 74], [x - 0.1, 0.052, z]),
    part(
      new THREE.CylinderGeometry(0.036, 0.052, 0.012, 4).rotateY(Math.PI / 4),
      realm,
      [x - 0.1, 0.084, z],
      0,
      [0.86, 1, 1.05],
    ),
    part(box(0.016, 0.052, 0.005), dim(h.color, 0.7), [x - 0.144, -0.01, z]),
    mast(x + 0.012, 0.03, z, 0.225),
    ...battenSail([x + 0.012, 0.075, z], 0.145, 0.165, [186, 122, 72]),
    mast(x + 0.098, 0.04, z, 0.15, 0.12),
    ...battenSail([x + 0.108, 0.085, z], 0.09, 0.1, [186, 122, 72]),
    mast(x - 0.082, 0.08, z, 0.115),
    ...battenSail([x - 0.082, 0.105, z], 0.066, 0.08, [186, 122, 72]),
    pennant(realm, [x + 0.012, 0.25, z], 0.045),
  ];
}

/** A crab-claw sail between two spars from the foot of the mast. */
function clawSail(f: V3, h: number, color: RGB, edge: RGB): Geo[] {
  const lower: V3 = [f[0] - h * 0.72, f[1] + h * 0.52, f[2]];
  const upper: V3 = [f[0] - h * 0.02, f[1] + h, f[2]];
  const pt = (u: number, v: number): V3 => {
    // u from the lower spar to the upper one, v out along them; the outer edge is hollow.
    const a: V3 = [lower[0] + (upper[0] - lower[0]) * u, lower[1] + (upper[1] - lower[1]) * u, 0];
    const k = v * (1 - 0.34 * Math.sin(Math.PI * u));
    return [
      f[0] + (a[0] - f[0]) * k,
      f[1] + (a[1] - f[1]) * k,
      f[2] + 0.003 + h * 0.13 * Math.sin(Math.PI * u) * v,
    ];
  };
  return [
    limb(f, lower, 0.0022, 0.0015, DARK, 5),
    limb(f, upper, 0.0022, 0.0015, DARK, 5),
    ...sailGrid(pt, (i) => (i === 0 || i === 5 ? edge : color)),
  ];
}

function outrigger(realm: RGB, x: number, z: number): Geo[] {
  const h: Hull = {
    L: 0.28,
    W: 0.036,
    H: 0.022,
    bow: 0.034,
    stern: 0.034,
    fullBow: 2.2,
    fullStern: 2.2,
    color: [112, 76, 48],
  };
  const fz = z - 0.092;
  const out: Geo[] = [...hull(h, x, z)];
  // Booms curving down to the float.
  for (const bx of [-0.05, 0.05]) {
    out.push(limb([x + bx, 0.027, z + 0.024], [x + bx, 0.03, z - 0.056], 0.0022, 0.0022, OAR, 4));
    out.push(limb([x + bx, 0.03, z - 0.056], [x + bx, 0.006, fz], 0.0022, 0.0018, OAR, 4));
  }
  out.push(limb([x - 0.095, 0.005, fz], [x + 0.095, 0.005, fz], 0.0058, 0.0058, h.color, 6));
  out.push(limb([x + 0.095, 0.005, fz], [x + 0.125, 0.014, fz], 0.0056, 0.0016, h.color, 6));
  out.push(part(box(0.076, 0.0035, 0.05), [174, 138, 92], [x, 0.03, z - 0.022]));
  out.push(mast(x + 0.02, 0.02, z, 0.105));
  out.push(...clawSail([x + 0.088, 0.034, z], 0.185, [214, 184, 128], [170, 128, 78]));
  out.push(pennant(realm, [x + 0.085, 0.214, z], 0.036));
  out.push(part(box(0.05, 0.004, 0.0026), realm, [x, 0.026, z + 0.018]));
  return out;
}

function canoe(realm: RGB, x: number, z: number): Geo[] {
  const h: Hull = {
    L: 0.24,
    W: 0.034,
    H: 0.02,
    bow: 0.022,
    stern: 0.022,
    fullBow: 2.6,
    fullStern: 2.6,
    color: [120, 80, 50],
    rail: realm,
  };
  const out: Geo[] = [];
  for (const dz of [-0.044, 0.044]) out.push(...hull(h, x, z + dz));
  for (const bx of [-0.055, 0, 0.055])
    out.push(limb([x + bx, 0.024, z - 0.052], [x + bx, 0.024, z + 0.052], 0.0024, 0.0024, OAR, 4));
  // The deck between, with a small shelter of matting.
  out.push(part(box(0.115, 0.0035, 0.06), [178, 142, 94], [x, 0.026, z]));
  out.push(
    part(
      new THREE.CylinderGeometry(0.019, 0.019, 0.04, 9, 1, false, 0, Math.PI),
      [196, 160, 104],
      [x - 0.03, 0.029, z],
      0,
      [1, 1, 1],
      0,
      Math.PI / 2,
    ),
  );
  // Paddles at work along the outer sides.
  for (let i = 0; i < 5; i++)
    for (const s of [-1, 1]) {
      const px = x - 0.07 + i * 0.035;
      out.push(
        limb(
          [px, 0.044, z + s * 0.05],
          [px - 0.008, -0.002, z + s * 0.072],
          0.0013,
          0.0013,
          OAR,
          3,
        ),
      );
    }
  out.push(mast(x + 0.032, 0.026, z, 0.115));
  out.push(...clawSail([x + 0.066, 0.034, z], 0.135, [222, 200, 152], [186, 146, 92]));
  out.push(pennant(realm, [x + 0.063, 0.168, z], 0.032));
  return out;
}

/** A small coasting trader with one lateen sail, about 0.17 long (trade routes). */
export function traderGeometry(): THREE.BufferGeometry {
  const h: Hull = {
    L: 0.16,
    W: 0.048,
    H: 0.024,
    bow: 0.018,
    stern: 0.02,
    fullBow: 2.6,
    fullStern: 3.6,
    color: [148, 106, 66],
  };
  return mergeParts([
    ...hull(h, 0, 0),
    // Its cargo amidships under a cloth.
    part(box(0.04, 0.01, 0.028), [186, 156, 110], [-0.026, 0.019, 0]),
    part(box(0.012, 0.012, 0.018), [150, 66, 48], [-0.004, 0.019, 0]),
    mast(0.018, 0.012, 0, 0.115, 0.12),
    ...lateen([0.03, 0.112, 0], 0.125, 0.125, CANVAS),
  ]);
}

/** An open fishing boat, about 0.1 long, with a small sail and a net over the side. */
export function fishingBoatGeometry(): THREE.BufferGeometry {
  const h: Hull = {
    L: 0.095,
    W: 0.03,
    H: 0.013,
    bow: 0.012,
    stern: 0.009,
    fullBow: 2.4,
    fullStern: 3,
    color: [160, 118, 76],
  };
  return mergeParts([
    ...hull(h, 0, 0),
    limb([0.012, 0.012, -0.014], [0.012, 0.012, 0.014], 0.0016, 0.0016, OAR, 4),
    limb([-0.02, 0.012, -0.013], [-0.02, 0.012, 0.013], 0.0016, 0.0016, OAR, 4),
    part(box(0.02, 0.006, 0.012), [176, 160, 128], [-0.034, 0.01, 0]),
    mast(0.012, 0.008, 0, 0.066, 0.1),
    ...lateen([0.018, 0.064, 0], 0.068, 0.066, [222, 206, 176]),
  ]);
}

/** The parts of one ship at (x, z). */
export function ship(kind: Ship, banner: RGB, x: number, z: number): Geo[] {
  const realm = full(banner);
  switch (kind) {
    case 'longship':
      return longship(realm, x, z);
    case 'cog':
      return cog(realm, x, z);
    case 'dromon':
      return galley(realm, x, z, true);
    case 'galley':
      return galley(realm, x, z, false);
    case 'dhow':
      return dhow(realm, x, z);
    case 'junk':
      return junk(realm, x, z);
    case 'outrigger':
      return outrigger(realm, x, z);
    case 'canoe':
      return canoe(realm, x, z);
  }
}

/**
 * One ship of a kind as a single geometry, bow towards +x, centred on the origin at the
 * waterline (trade traffic and tests). `banner` colours the parts that carry a realm's colour.
 */
export function shipGeometry(kind: Ship, banner: RGB = [178, 60, 46]): THREE.BufferGeometry {
  return mergeParts(ship(kind, banner, 0, 0));
}
