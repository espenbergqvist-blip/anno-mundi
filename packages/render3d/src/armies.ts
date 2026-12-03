/**
 * Armies, fleets and agents on the 3D map (Phase 10). Armies are a small formation under the realm's
 * banner whose figures show what the army is made of (spearmen, swordsmen, archers, horsemen, horse
 * archers, camels, elephants, siege engines), in their culture's dress with realm-coloured tunics; fleets are
 * ships of their culture (longships, galleys, dromons, cogs, dhows, junks, canoes, outrigger
 * canoes); agents are robed figures.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AgentMarker, ArmyMarker } from '@anno/render';
import { box, cloth, cone, cyl, mergeParts, part, swayMaterial, type RGB } from './geometry.ts';

const MAT = swayMaterial({
  vertexColors: true,
  roughness: 0.75,
  metalness: 0.05,
});
const SKIN: RGB = [196, 156, 120];
const DARK: RGB = [60, 44, 30];
const STEEL: RGB = [150, 154, 160];
const HORSE: RGB = [110, 76, 48];
const WOOD: RGB = [112, 78, 48];

/** How soldiers of each culture group dress (body, helmet or headgear, shield shape). */
const DRESS: Record<
  string,
  { body: RGB; head: RGB; shield: 'kite' | 'round' | 'oval' | 'none' | 'square' }
> = {
  latin_west: { body: [130, 130, 140], head: STEEL, shield: 'kite' },
  norse_gaelic: { body: [110, 96, 80], head: STEEL, shield: 'round' },
  slavic_carpathian: { body: [120, 92, 70], head: STEEL, shield: 'round' },
  byzantine_caucasus: { body: [150, 60, 60], head: STEEL, shield: 'oval' },
  arab_andalusi: { body: [220, 214, 196], head: [230, 226, 214], shield: 'round' },
  persianate_turkic: { body: [70, 90, 140], head: STEEL, shield: 'round' },
  steppe: { body: [150, 110, 70], head: [120, 80, 50], shield: 'round' },
  sahelian: { body: [220, 210, 180], head: [60, 60, 70], shield: 'oval' },
  nile_horn: { body: [226, 220, 204], head: [70, 50, 40], shield: 'round' },
  swahili_southern: { body: [200, 180, 140], head: [60, 44, 30], shield: 'oval' },
  south_asia: { body: [210, 180, 120], head: [220, 200, 170], shield: 'round' },
  east_asia: { body: [90, 70, 60], head: [70, 60, 50], shield: 'square' },
  southeast_asia: { body: [170, 120, 60], head: [150, 110, 50], shield: 'oval' },
  mesoamerica: { body: [226, 220, 200], head: [40, 120, 110], shield: 'round' },
  andes: { body: [160, 60, 50], head: [200, 160, 40], shield: 'square' },
  americas_oceania: { body: [150, 110, 80], head: [60, 44, 30], shield: 'none' },
};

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

const rgbOf = (css: string): RGB => {
  const c = new THREE.Color(css);
  return [c.r, c.g, c.b];
};
const dim = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

const CANVAS: RGB = [234, 226, 206];
const ROPE: RGB = [70, 56, 40];

/** Oars along both sides: `n` a side from `x0`, `dx` apart, at height `y`, dipping by `tilt`. */
function oars(
  out: THREE.BufferGeometry[],
  at: { x: number; z: number; x0: number; dx: number; y: number; halfW: number },
  n: number,
  len: number,
  tilt: number,
): void {
  for (let i = 0; i < n; i++)
    for (const side of [-1, 1])
      out.push(
        part(
          box(0.0035, 0.003, len),
          WOOD,
          [at.x + at.x0 + i * at.dx, at.y, at.z + side * (at.halfW + len * 0.42)],
          0,
          [1, 1, 1],
          side * tilt,
        ),
      );
}

/**
 * A triangular (lateen or crab-claw) sail: a flat triangle `w` wide and `h` high standing on
 * `at`; `lean` tilts it fore and aft.
 */
function triSail(
  color: RGB,
  at: readonly [number, number, number],
  w: number,
  h: number,
  lean: number,
): THREE.BufferGeometry {
  return part(cone(w / 2, h, 3), color, at, Math.PI / 2, [1, 1, 0.1], 0, lean);
}

/** A flat sheet (sail) through the points, a fan from the first, seen from both sides. */
function sheet(pts: readonly (readonly [number, number, number])[]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 1; i + 1 < pts.length; i++) {
    const [a, b, c] = [pts[0]!, pts[i]!, pts[i + 1]!];
    pos.push(...a, ...b, ...c, ...a, ...c, ...b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return g;
}

/** An outrigger canoe (South-East Asia, Polynesia). */
function outrigger(banner: RGB, x: number, z: number): THREE.BufferGeometry[] {
  // A slim hull with upswept ends, booms out to a float on one side, and a crab-claw sail:
  // two spars spreading up from the foot of a short mast, the matting sail between them.
  const out: THREE.BufferGeometry[] = [];
  const hl: RGB = [92, 64, 40];
  const spar: RGB = [120, 96, 64];
  out.push(part(box(0.22, 0.022, 0.03), hl, [x, 0, z]));
  for (const end of [-1, 1])
    out.push(
      part(
        cone(0.015, 0.05, 4),
        hl,
        [x + end * 0.125, 0.012, z],
        Math.PI / 4,
        [1, 1, 1],
        0,
        (-end * Math.PI) / 2 + end * 0.35,
      ),
    );
  out.push(part(box(0.2, 0.006, 0.034), [124, 92, 58], [x, 0.022, z]));
  out.push(part(box(0.05, 0.004, 0.07), dim(hl, 1.25), [x - 0.01, 0.026, z - 0.02]));
  for (const bx of [-0.045, 0.045])
    out.push(part(box(0.006, 0.006, 0.11), [138, 110, 74], [x + bx, 0.026, z - 0.055]));
  out.push(
    part(
      cyl(0.008, 0.008, 0.15, 6),
      hl,
      [x - 0.075, 0.008, z - 0.105],
      0,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  out.push(
    part(cone(0.008, 0.025, 6), hl, [x + 0.075, 0.008, z - 0.105], 0, [1, 1, 1], 0, -Math.PI / 2),
  );
  out.push(part(cyl(0.0025, 0.0025, 0.06, 4), DARK, [x + 0.02, 0.02, z]));
  out.push(part(cyl(0.0022, 0.0022, 0.2, 4), spar, [x + 0.03, 0.02, z], 0, [1, 1, 1], 0, -0.55));
  out.push(part(cyl(0.0022, 0.0022, 0.2, 4), spar, [x + 0.03, 0.02, z], 0, [1, 1, 1], 0, 0.05));
  // The claw: from the foot up to the two spar tips, its upper edge hollowed.
  out.push(
    part(
      sheet([
        [x + 0.03, 0.022, z],
        [x + 0.132, 0.188, z],
        [x + 0.068, 0.162, z],
        [x + 0.021, 0.218, z],
      ]),
      [200, 176, 128],
    ),
  );
  out.push(part(box(0.002, 0.014, 0.03), banner, [x + 0.022, 0.205, z + 0.015]));
  return out;
}

/** A cog (the Latin west): high, round and clinker-built, castles fore and aft, one square sail. */
function cog(banner: RGB, hull: RGB, x: number, z: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const L = 0.2;
  const W = 0.085;
  out.push(part(box(L, 0.055, W), hull, [x, 0, z]));
  // Overlapping planks (clinker): darker strakes along the sides.
  for (const y of [0.012, 0.027, 0.042])
    out.push(part(box(L + 0.004, 0.004, W + 0.006), dim(hull, 0.72), [x, y, z]));
  // Straight raked stem (bow, +x) and stern.
  out.push(
    part(box(0.05, 0.055, W * 0.8), hull, [x + L / 2 + 0.012, 0.006, z], 0, [1, 1, 1], 0, -0.55),
  );
  out.push(
    part(box(0.035, 0.055, W * 0.9), hull, [x - L / 2 - 0.006, 0.004, z], 0, [1, 1, 1], 0, 0.3),
  );
  out.push(part(box(L * 0.95, 0.006, W * 0.85), dim(hull, 1.25), [x, 0.055, z]));
  // Castles: the sterncastle tall and square, the forecastle smaller, each with a parapet.
  const castle: RGB = [128, 96, 64];
  out.push(part(box(0.06, 0.04, W + 0.01), castle, [x - L / 2 + 0.02, 0.058, z]));
  out.push(part(box(0.064, 0.01, W + 0.016), dim(castle, 0.8), [x - L / 2 + 0.02, 0.098, z]));
  out.push(part(box(0.045, 0.03, W * 0.9), castle, [x + L / 2 - 0.005, 0.06, z]));
  out.push(part(box(0.048, 0.008, W * 0.95), dim(castle, 0.8), [x + L / 2 - 0.005, 0.09, z]));
  // Stern rudder.
  out.push(part(box(0.012, 0.05, 0.006), dim(hull, 0.8), [x - L / 2 - 0.028, 0.0, z]));
  // Mast, yard and the square sail, with bands in the realm's colour.
  out.push(part(cyl(0.004, 0.004, 0.26, 5), DARK, [x + 0.005, 0.055, z]));
  out.push(
    part(cyl(0.0025, 0.0025, 0.16, 4), DARK, [x + 0.012, 0.27, z], 0, [1, 1, 1], Math.PI / 2),
  );
  out.push(part(box(0.006, 0.15, 0.15), CANVAS, [x + 0.014, 0.115, z]));
  for (const y of [0.15, 0.2]) out.push(part(box(0.01, 0.022, 0.152), banner, [x + 0.014, y, z]));
  // A top on the mast and a pennant.
  out.push(part(cyl(0.006, 0.006, 0.012, 6), dim(castle, 0.9), [x + 0.005, 0.3, z]));
  out.push(part(box(0.002, 0.015, 0.045), banner, [x + 0.005, 0.3, z + 0.024]));
  // Forestay to the bow.
  out.push(part(cyl(0.0012, 0.0012, 0.27, 3), ROPE, [x + 0.13, 0.06, z], 0, [1, 1, 1], 0, 0.5));
  return out;
}

/** A dromon (Byzantine war galley): long and low, two banks of oars, two lateen sails. */
function dromon(banner: RGB, hull: RGB, x: number, z: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const L = 0.36;
  const W = 0.055;
  out.push(part(box(L, 0.032, W), hull, [x, 0, z]));
  out.push(part(box(L + 0.004, 0.006, W + 0.004), [150, 120, 60], [x, 0.026, z]));
  // The spur at the bow.
  out.push(
    part(
      cone(W / 2, 0.08, 4),
      hull,
      [x + L / 2 + 0.035, 0.014, z],
      Math.PI / 4,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  out.push(
    part(
      cyl(0.004, 0.006, 0.07, 4),
      [130, 110, 80],
      [x + L / 2 + 0.06, 0.004, z],
      0,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  // Raised stern and its sternpost curving up.
  out.push(part(box(0.07, 0.03, W), hull, [x - L / 2 + 0.03, 0.03, z]));
  out.push(
    part(cyl(0.004, 0.007, 0.08, 5), hull, [x - L / 2 - 0.01, 0.03, z], 0, [1, 1, 1], 0, 0.5),
  );
  out.push(part(box(L * 0.8, 0.006, W * 0.8), dim(hull, 1.25), [x + 0.02, 0.032, z]));
  // A small fighting tower forward, its rail in the realm's colour.
  out.push(part(box(0.04, 0.03, W * 0.8), dim(hull, 1.1), [x + L / 2 - 0.05, 0.035, z]));
  out.push(part(box(0.044, 0.006, W * 0.86), banner, [x + L / 2 - 0.05, 0.065, z]));
  // Two banks of oars.
  oars(out, { x, z, x0: -L * 0.36, dx: L * 0.085, y: 0.012, halfW: W / 2 }, 9, 0.075, 0.5);
  oars(out, { x, z, x0: -L * 0.33, dx: L * 0.085, y: 0.026, halfW: W / 2 }, 9, 0.085, 0.3);
  // Masts, yards and lateen sails (the foremast taller).
  for (const [mx, h, w] of [
    [0.07, 0.22, 0.17],
    [-0.06, 0.17, 0.13],
  ] as const) {
    out.push(part(cyl(0.003, 0.003, h, 5), DARK, [x + mx, 0.03, z]));
    out.push(
      part(
        cyl(0.002, 0.002, w * 1.25, 4),
        DARK,
        [x + mx + w * 0.42, 0.03 + h * 0.55, z],
        0,
        [1, 1, 1],
        0,
        1.15,
      ),
    );
    out.push(triSail(CANVAS, [x + mx + 0.005, 0.03 + h * 0.12, z], w * 0.9, h * 0.95, 0.42));
  }
  out.push(part(box(0.002, 0.016, 0.045), banner, [x + 0.07, 0.25, z + 0.024]));
  return out;
}

function ship(kind: Ship, banner: RGB, x: number, z: number): THREE.BufferGeometry[] {
  if (kind === 'outrigger') return outrigger(banner, x, z);
  if (kind === 'cog') return cog(banner, [104, 76, 50], x, z);
  if (kind === 'dromon') return dromon(banner, [92, 54, 38], x, z);
  const out: THREE.BufferGeometry[] = [];
  const hull: RGB = kind === 'longship' ? [70, 48, 32] : kind === 'junk' ? [96, 70, 46] : WOOD;
  const deck = dim(hull, 1.25);
  if (kind === 'canoe') {
    // A double canoe with a crab-claw sail.
    for (const dz of [-0.035, 0.035]) {
      out.push(part(box(0.2, 0.02, 0.026), hull, [x, 0, z + dz]));
      out.push(
        part(cone(0.013, 0.04, 4), hull, [x + 0.12, 0.01, z + dz], 0, [1, 1, 1], 0, -Math.PI / 2),
      );
    }
    out.push(part(box(0.05, 0.006, 0.1), deck, [x, 0.02, z]));
    out.push(part(cyl(0.002, 0.002, 0.11, 4), DARK, [x, 0.02, z]));
    out.push(
      part(cone(0.05, 0.11, 3), [214, 196, 150], [x - 0.01, 0.04, z], Math.PI / 2, [1, 1, 0.12]),
    );
    return out;
  }
  const L = kind === 'galley' ? 0.3 : kind === 'longship' ? 0.28 : kind === 'junk' ? 0.24 : 0.24;
  const W = kind === 'junk' ? 0.08 : 0.06;
  // Hull: a long low body with a pointed bow (and a raised stern on dhows and junks).
  out.push(part(box(L, 0.035, W), hull, [x, 0, z]));
  out.push(
    part(
      cone(W / 2, 0.08, 4),
      hull,
      [x + L / 2 + 0.035, 0.018, z],
      Math.PI / 4,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  out.push(part(box(L * 0.92, 0.008, W * 0.8), deck, [x, 0.035, z]));
  if (kind === 'dhow' || kind === 'junk')
    out.push(part(box(0.06, 0.03, W), hull, [x - L / 2 + 0.03, 0.035, z]));
  if (kind === 'longship') {
    // A curling prow and a row of shields along the side.
    out.push(
      part(cyl(0.004, 0.006, 0.07, 5), hull, [x + L / 2 + 0.05, 0.03, z], 0, [1, 1, 1], 0, -0.4),
    );
    for (let i = 0; i < 6; i++)
      out.push(
        part(
          cyl(0.012, 0.012, 0.004, 10),
          i % 2 ? banner : [220, 200, 60],
          [x - L * 0.3 + i * L * 0.12, 0.03, z + W / 2 + 0.002],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
  }
  if (kind === 'galley')
    for (let i = 0; i < 7; i++)
      for (const side of [-1, 1])
        out.push(
          part(
            box(0.004, 0.003, 0.07),
            WOOD,
            [x - L * 0.35 + i * L * 0.1, 0.025, z + side * (W / 2 + 0.03)],
            0,
            [1, 1, 1],
            side * 0.35,
          ),
        );
  // Mast and sail.
  out.push(part(cyl(0.003, 0.003, 0.2, 5), DARK, [x, 0.04, z]));
  if (kind === 'dhow')
    out.push(
      part(cone(0.07, 0.17, 3), [236, 228, 208], [x, 0.07, z], Math.PI / 2, [1, 1, 0.1], 0, 0.3),
    );
  else if (kind === 'junk') {
    for (let i = 0; i < 4; i++)
      out.push(part(box(0.1 - i * 0.012, 0.03, 0.004), [176, 112, 64], [x, 0.08 + i * 0.033, z]));
  } else {
    const sail: RGB = kind === 'longship' ? banner : [234, 226, 206];
    out.push(part(box(0.11, 0.1, 0.004), sail, [x, 0.1, z]));
    if (kind === 'longship') out.push(part(box(0.11, 0.02, 0.005), [230, 220, 200], [x, 0.12, z]));
  }
  return out;
}

/**
 * One ship of a kind as a single geometry, bow towards +x, centred on the origin at the
 * waterline (trade traffic and tests). `banner` colours the parts that carry a realm's colour.
 */
export function shipGeometry(kind: Ship, banner: RGB = [178, 60, 46]): THREE.BufferGeometry {
  return mergeParts(ship(kind, unit(banner), 0, 0));
}

type Kind = NonNullable<ArmyMarker['kinds']>[number];

/** Order in the formation: foot in front, archers behind them, riders, then the great beasts and engines. */
const ORDER: Kind[] = [
  'spear',
  'infantry',
  'archer',
  'horseArcher',
  'cavalry',
  'camel',
  'elephant',
  'siege',
];

const mixRGB = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** 0–255 or 0–1 colours to 0–1. */
const unit = (c: RGB): RGB =>
  c[0] > 1 || c[1] > 1 || c[2] > 1 ? [c[0] / 255, c[1] / 255, c[2] / 255] : c;

function shieldPart(
  d: (typeof DRESS)[string],
  color: RGB,
  x: number,
  y: number,
  z: number,
): THREE.BufferGeometry[] {
  if (d.shield === 'none') return [];
  const sh =
    d.shield === 'kite'
      ? new THREE.CylinderGeometry(0.024, 0.006, 0.055, 3)
      : d.shield === 'square'
        ? new THREE.BoxGeometry(0.036, 0.046, 0.005)
        : d.shield === 'oval'
          ? new THREE.CylinderGeometry(0.019, 0.019, 0.005, 12)
          : new THREE.CylinderGeometry(0.022, 0.022, 0.005, 14);
  const rx = d.shield === 'kite' || d.shield === 'square' ? 0 : Math.PI / 2;
  const sc: [number, number, number] = d.shield === 'oval' ? [1, 1, 1.5] : [1, 1, 1];
  return [
    part(sh, color, [x, y, z + 0.024], 0, sc, rx),
    // A boss or rim in a lighter tone.
    part(new THREE.SphereGeometry(0.005, 6, 4), [210, 196, 150], [x, y, z + 0.028]),
  ];
}

/** A person standing (or riding when `y0` lifts them onto a mount). */
function person(
  d: (typeof DRESS)[string],
  tunic: RGB,
  x: number,
  y0: number,
  z: number,
): THREE.BufferGeometry[] {
  return [
    part(cyl(0.015, 0.021, 0.06, 8), tunic, [x, y0, z]),
    part(cyl(0.017, 0.017, 0.006, 8), DARK, [x, y0 + 0.028, z]),
    part(new THREE.SphereGeometry(0.013, 8, 6), SKIN, [x, y0 + 0.071, z]),
    part(new THREE.SphereGeometry(0.0145, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), d.head, [
      x,
      y0 + 0.073,
      z,
    ]),
  ];
}

function horseBody(
  x: number,
  z: number,
  coat: RGB,
  cloth: RGB,
  camel = false,
): THREE.BufferGeometry[] {
  // Legs long and thin, a slim barrel, the neck rising forward (+x) to the head, a tail behind,
  // and a saddle cloth in the realm's colour hanging over the flanks.
  const leg = camel ? 0.075 : 0.05;
  const h = leg + 0.014;
  const out = [
    part(
      new THREE.CapsuleGeometry(0.016, 0.06, 3, 8),
      coat,
      [x, h, z],
      0,
      [1, 1, 0.85],
      0,
      Math.PI / 2,
    ),
    part(
      box(0.016, camel ? 0.06 : 0.042, 0.016),
      coat,
      [x + 0.046, h + (camel ? 0.022 : 0.024), z],
      0,
      [1, 1, 1],
      0,
      camel ? -0.2 : -0.55,
    ),
    part(
      box(0.028, 0.014, 0.014),
      coat,
      [x + (camel ? 0.06 : 0.066), h + (camel ? 0.058 : 0.046), z],
      0,
      [1, 1, 1],
      0,
      -0.35,
    ),
    part(box(0.004, 0.03, 0.006), DARK, [x - 0.045, h - 0.008, z], 0, [1, 1, 1], 0, 0.35),
    part(box(0.05, 0.03, 0.04), cloth, [x - 0.004, h + 0.002, z]),
  ];
  if (camel) out.push(part(new THREE.SphereGeometry(0.02, 8, 6), coat, [x - 0.006, h + 0.02, z]));
  else
    out.push(
      part(box(0.024, 0.004, 0.006), DARK, [x + 0.038, h + 0.04, z], 0, [1, 1, 1], 0, -0.55),
    );
  for (const [dx, dz] of [
    [-0.032, -0.009],
    [0.032, -0.009],
    [-0.032, 0.009],
    [0.032, 0.009],
  ] as const)
    out.push(part(box(0.0065, leg, 0.0065), coat, [x + dx, leg / 2, z + dz]));
  return out;
}

/** One figure standing for a unit, by its kind (`tunic` in the realm's colour). */
function figure(
  kind: Kind,
  d: (typeof DRESS)[string],
  realm: RGB,
  x: number,
  z: number,
): THREE.BufferGeometry[] {
  const tunic = mixRGB(unit(d.body), unit(realm), 0.75);
  const out: THREE.BufferGeometry[] = [];
  switch (kind) {
    case 'spear':
      out.push(...person(d, tunic, x, 0, z));
      out.push(part(cyl(0.0022, 0.0022, 0.2, 4), WOOD, [x + 0.022, 0.0, z]));
      out.push(part(cone(0.006, 0.022, 4), STEEL, [x + 0.022, 0.2, z]));
      out.push(...shieldPart(d, realm, x - 0.002, 0.04, z));
      break;
    case 'infantry':
      out.push(...person(d, tunic, x, 0, z));
      // A sword held up.
      out.push(part(box(0.004, 0.05, 0.004), STEEL, [x + 0.022, 0.06, z], 0, [1, 1, 1], 0, -0.4));
      out.push(part(box(0.014, 0.004, 0.004), [180, 150, 70], [x + 0.016, 0.04, z]));
      out.push(...shieldPart(d, realm, x - 0.004, 0.04, z));
      break;
    case 'archer':
      out.push(...person(d, tunic, x, 0, z));
      // A bow drawn (an arc) and a quiver on the back.
      out.push(
        part(
          new THREE.TorusGeometry(0.03, 0.0022, 4, 10, Math.PI),
          WOOD,
          [x + 0.024, 0.06, z],
          Math.PI / 2,
          [1, 1, 1],
          0,
          Math.PI / 2,
        ),
      );
      out.push(
        part(
          cyl(0.006, 0.006, 0.045, 6),
          [110, 70, 40],
          [x - 0.016, 0.045, z],
          0,
          [1, 1, 1],
          0,
          0.3,
        ),
      );
      break;
    case 'cavalry':
      out.push(...horseBody(x, z, HORSE, realm));
      out.push(...person(d, tunic, x - 0.005, 0.076, z));
      // A couched lance with a pennon in the realm's colour.
      out.push(
        part(cyl(0.002, 0.002, 0.2, 4), WOOD, [x + 0.04, 0.11, z + 0.016], 0, [1, 1, 1], 0, -1.2),
      );
      out.push(part(box(0.002, 0.012, 0.03), realm, [x + 0.12, 0.155, z + 0.016]));
      out.push(...shieldPart(d, realm, x - 0.01, 0.11, z));
      break;
    case 'horseArcher':
      out.push(...horseBody(x, z, [150, 110, 70], realm));
      out.push(...person(d, tunic, x - 0.005, 0.076, z));
      out.push(
        part(
          new THREE.TorusGeometry(0.026, 0.0022, 4, 10, Math.PI),
          WOOD,
          [x + 0.02, 0.13, z],
          Math.PI / 2,
          [1, 1, 1],
          0,
          Math.PI / 2,
        ),
      );
      break;
    case 'camel':
      out.push(...horseBody(x, z, [190, 156, 104], realm, true));
      out.push(...person(d, tunic, x - 0.02, 0.11, z));
      out.push(part(cyl(0.0022, 0.0022, 0.16, 4), WOOD, [x - 0.0, 0.11, z + 0.015]));
      break;
    case 'elephant': {
      const grey: RGB = [128, 122, 116];
      out.push(part(box(0.15, 0.08, 0.075), grey, [x, 0.1, z]));
      for (const [dx, dz] of [
        [-0.05, -0.025],
        [0.05, -0.025],
        [-0.05, 0.025],
        [0.05, 0.025],
      ] as const)
        out.push(part(cyl(0.013, 0.014, 0.07, 6), grey, [x + dx, 0.0, z + dz]));
      out.push(part(box(0.05, 0.055, 0.06), grey, [x + 0.09, 0.12, z]));
      out.push(part(cyl(0.008, 0.005, 0.08, 6), grey, [x + 0.115, 0.06, z], 0, [1, 1, 1], 0, 0.2));
      out.push(
        part(
          cone(0.004, 0.035, 5),
          [236, 230, 210],
          [x + 0.115, 0.1, z + 0.02],
          0,
          [1, 1, 1],
          0,
          -1.9,
        ),
      );
      out.push(
        part(
          cone(0.004, 0.035, 5),
          [236, 230, 210],
          [x + 0.115, 0.1, z - 0.02],
          0,
          [1, 1, 1],
          0,
          -1.9,
        ),
      );
      // A howdah in the realm's colour, with a rider.
      out.push(part(box(0.06, 0.03, 0.06), realm, [x - 0.01, 0.155, z]));
      out.push(...person(d, tunic, x - 0.01, 0.17, z));
      break;
    }
    case 'siege': {
      // A trebuchet: two A-frames, the beam, the throwing arm and its counterweight.
      for (const dz of [-0.03, 0.03]) {
        out.push(
          part(box(0.006, 0.12, 0.006), WOOD, [x - 0.02, 0.06, z + dz], 0, [1, 1, 1], 0, 0.3),
        );
        out.push(
          part(box(0.006, 0.12, 0.006), WOOD, [x + 0.02, 0.06, z + dz], 0, [1, 1, 1], 0, -0.3),
        );
      }
      out.push(part(box(0.09, 0.008, 0.07), WOOD, [x, 0.004, z]));
      out.push(part(cyl(0.004, 0.004, 0.07, 5), WOOD, [x, 0.115, z], 0, [1, 1, 1], Math.PI / 2));
      out.push(part(box(0.18, 0.006, 0.006), WOOD, [x + 0.02, 0.13, z], 0, [1, 1, 1], 0, 0.5));
      out.push(part(box(0.03, 0.03, 0.03), [90, 90, 96], [x - 0.05, 0.09, z]));
      break;
    }
  }
  return out;
}

/**
 * The army as a small formation: up to eight figures in the proportions of its troops, foot in
 * front, archers behind, riders and beasts at the back, siege engines last.
 */
function formation(a: ArmyMarker, realm: RGB): THREE.BufferGeometry[] {
  const d = DRESS[a.group ?? 'latin_west'] ?? DRESS['latin_west']!;
  const kinds = [...(a.kinds ?? [])].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
  if (!kinds.length) kinds.push('spear');
  const n = Math.min(8, Math.max(3, kinds.length));
  const picks: Kind[] = [];
  let beasts = 0;
  for (let i = 0; i < n; i++) {
    const k = kinds[Math.floor((i * kinds.length) / n)]!;
    // At most two of the large figures, so the formation stays readable.
    if (k === 'elephant' || k === 'siege') {
      if (beasts >= 2) continue;
      beasts++;
    }
    picks.push(k);
  }
  const out: THREE.BufferGeometry[] = [];
  // Ranks of up to four, front rank nearest the viewer's right (the march direction is +x).
  let row = 0;
  let col = 0;
  let prevBig = false;
  for (const k of picks) {
    const big = k === 'elephant' || k === 'siege';
    const mounted = big || k === 'cavalry' || k === 'horseArcher' || k === 'camel';
    if (col >= (mounted ? 3 : 4) || (big && col > 0) || (prevBig && col > 0)) {
      row++;
      col = 0;
    }
    const spacing = big ? 0.2 : mounted ? 0.1 : 0.065;
    const across = (col - (mounted ? 1 : 1.5)) * spacing;
    out.push(...figure(k, d, realm, 0.06 - row * (mounted ? 0.11 : 0.085), across));
    col++;
    prevBig = big;
  }
  return out;
}

export function armyModel(a: ArmyMarker): THREE.Object3D {
  const banner = rgbOf(a.color);
  const parts: THREE.BufferGeometry[] = [];
  const group = a.group ?? 'latin_west';
  if (a.fleet) {
    const kind = shipKindFor(group, a.culture);
    const n = Math.min(3, Math.max(1, Math.ceil(a.units / 3)));
    for (let i = 0; i < n; i++)
      parts.push(...ship(kind, banner, (i - (n - 1) / 2) * 0.12, (i % 2) * 0.16 - 0.06));
  } else {
    parts.push(...formation(a, banner));
  }
  // The realm's standard (with a crown when a member of the ruling family leads). The flag itself
  // is its own piece (below) that turns to face the camera, so its emblem can be seen.
  const poleH = a.fleet ? 0.34 : 0.3;
  parts.push(part(cyl(0.004, 0.004, poleH, 5), DARK, [-0.12, 0, -0.06]));
  if (a.royal)
    parts.push(
      part(
        new THREE.TorusGeometry(0.02, 0.006, 6, 10),
        [220, 180, 60],
        [-0.12, poleH + 0.02, -0.06],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  const geometry = mergeParts(parts);
  const flagGeometry = mergeParts([
    cloth(box(0.003, 0.07, 0.11), banner, [0, poleH - 0.075, 0.055]),
  ]);
  if (a.spent)
    for (const geo of [geometry, flagGeometry]) {
      // An army with no movement left is drawn darker.
      const c = geo.getAttribute('color');
      for (let i = 0; i < c.count; i++)
        c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5);
    }
  const mesh = new THREE.Mesh(geometry, MAT);
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  // Phase 14b: the flag at the top of the pole, with the realm's emblem on both faces. The map
  // turns it (`userData.flag`) so it faces the camera and flies out to the side.
  const flag = new THREE.Group();
  flag.position.set(-0.12, 0, -0.06);
  const cloth3d = new THREE.Mesh(flagGeometry, MAT);
  cloth3d.castShadow = true;
  flag.add(cloth3d);
  if (a.emblem) flag.add(emblemOnBanner(a.emblem, poleH));
  g.add(flag);
  g.userData['flag'] = flag;
  // A number plate showing the units (ships), facing the camera.
  g.add(numberSprite(a.units, a.color));
  return g;
}

/** Emblem materials by image URL (drawn once at 128 px from the emblem's SVG). */
const emblemMats = new Map<string, THREE.MeshStandardMaterial>();
function emblemMaterial(url: string): THREE.MeshStandardMaterial {
  let m = emblemMats.get(url);
  if (m) return m;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  m = swayMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.8 });
  const img = new Image();
  img.onload = () => {
    canvas.getContext('2d')!.drawImage(img, 0, 0, 128, 128);
    tex.needsUpdate = true;
  };
  img.src = url;
  emblemMats.set(url, m);
  return m;
}

/**
 * The emblem as two small squares on the flag's faces (the flag is a thin cloth across z, from
 * the pole at z 0 to 0.11, facing ±x), with the cloth's ripple weights so both move together.
 */
function emblemOnBanner(url: string, poleH: number): THREE.Mesh {
  const SIZE = 0.058;
  const faces: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, 6, 1);
    g.rotateY((side * Math.PI) / 2);
    // (The flag's box stands on its base: its middle is 0.035 above poleH − 0.075.)
    g.translate(side * 0.0022, poleH - 0.04, 0.055);
    const pos = g.getAttribute('position');
    const wave = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) wave[i] = Math.max(0, pos.getZ(i)) / 0.11;
    g.setAttribute('wave', new THREE.BufferAttribute(wave, 1));
    faces.push(g);
  }
  const geometry = mergeGeometries(faces)!;
  const mesh = new THREE.Mesh(geometry, emblemMaterial(url));
  mesh.renderOrder = 1;
  return mesh;
}

const spriteCache = new Map<string, THREE.SpriteMaterial>();
function numberSprite(n: number, color: string): THREE.Sprite {
  const key = `${n}|${color}`;
  let mat = spriteCache.get(key);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 40;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1b1b1b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, 56, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(String(n), 32, 21);
    ctx.fillText(String(n), 32, 21);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    spriteCache.set(key, mat);
  }
  const s = new THREE.Sprite(mat);
  s.scale.set(0.12, 0.075, 1);
  s.position.set(-0.12, 0.4, -0.06);
  s.renderOrder = 7;
  return s;
}

const AGENT_COLOR: Record<string, RGB> = {
  diplomat: [70, 90, 160],
  spy: [50, 50, 56],
  merchant: [190, 150, 60],
  cleric: [230, 226, 214],
  assassin: [110, 30, 30],
  princess: [170, 80, 140],
};

export function agentModel(a: AgentMarker): THREE.Object3D {
  const banner = rgbOf(a.color);
  const robe = AGENT_COLOR[a.kind] ?? [120, 120, 120];
  const parts = [
    part(cone(0.035, 0.11, 9), robe, [0, 0, 0]),
    part(new THREE.SphereGeometry(0.018, 8, 6), SKIN, [0, 0.115, 0]),
    part(cyl(0.02, 0.02, 0.008, 9), banner, [0, 0.13, 0]),
    part(cyl(0.003, 0.003, 0.18, 4), WOOD, [0.03, 0, 0]),
  ];
  const g = mergeParts(parts);
  if (a.spent) {
    const c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++)
      c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5);
  }
  const mesh = new THREE.Mesh(g, MAT);
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}
