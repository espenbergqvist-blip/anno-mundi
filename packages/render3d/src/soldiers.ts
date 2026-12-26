/**
 * The people, horses and beasts of an army (Phase 18e): figures in human proportions, dressed and
 * armed by culture and kind of troop, whose legs move while the army marches. Display only.
 *
 * Figures face +x and stand on y = 0; a person is about 0.092 tall. A part that swings (a leg)
 * carries the attribute `gait`: the point it turns about (x, y), how far (radians) and its phase.
 */
import * as THREE from 'three';
import type { ArmyMarker } from '@anno/render';
import {
  box,
  cone,
  cyl,
  dome,
  lathe,
  mergeParts,
  part,
  swayMaterial,
  swayTime,
  type RGB,
} from './geometry.ts';

export type Troop = NonNullable<ArmyMarker['kinds']>[number];
type Geo = THREE.BufferGeometry;
type V3 = readonly [number, number, number];

const DARK: RGB = [58, 44, 32];
const LEATHER: RGB = [104, 70, 42];
const STEEL: RGB = [158, 162, 168];
const MAIL: RGB = [118, 122, 128];
const WOOD: RGB = [122, 88, 54];
const LINEN: RGB = [226, 216, 194];
const GOLD: RGB = [206, 166, 72];

type Headgear =
  | 'nasal'
  | 'aventail'
  | 'turban'
  | 'wrap'
  | 'fur'
  | 'bowl'
  | 'straw'
  | 'feather'
  | 'crest'
  | 'hair';

export interface Dress {
  /** Cloth under or beside the realm's colour. */
  cloth: RGB;
  skin: RGB;
  head: Headgear;
  /** Colour of a turban, hat or feathers. */
  headTone: RGB;
  shield: 'kite' | 'round' | 'oval' | 'none' | 'square';
  /** Where the garment ends: 0 at the hip, 1 at the ankle. */
  hem: number;
  /** Body armour of foot soldiers and riders. */
  armour: 'mail' | 'lamellar' | 'quilt' | 'none';
}

/** How soldiers of each culture group dress. */
export const DRESS: Readonly<Record<string, Dress>> = {
  latin_west: {
    cloth: [150, 132, 108],
    skin: [214, 170, 136],
    head: 'nasal',
    headTone: STEEL,
    shield: 'kite',
    hem: 0.35,
    armour: 'mail',
  },
  norse_gaelic: {
    cloth: [116, 104, 84],
    skin: [220, 178, 146],
    head: 'nasal',
    headTone: STEEL,
    shield: 'round',
    hem: 0.3,
    armour: 'mail',
  },
  slavic_carpathian: {
    cloth: [136, 104, 78],
    skin: [216, 174, 140],
    head: 'aventail',
    headTone: STEEL,
    shield: 'kite',
    hem: 0.4,
    armour: 'mail',
  },
  byzantine_caucasus: {
    cloth: [142, 70, 62],
    skin: [202, 154, 116],
    head: 'aventail',
    headTone: STEEL,
    shield: 'oval',
    hem: 0.4,
    armour: 'lamellar',
  },
  arab_andalusi: {
    cloth: LINEN,
    skin: [186, 138, 98],
    head: 'turban',
    headTone: [236, 230, 214],
    shield: 'round',
    hem: 0.7,
    armour: 'none',
  },
  persianate_turkic: {
    cloth: [84, 100, 138],
    skin: [196, 150, 110],
    head: 'aventail',
    headTone: STEEL,
    shield: 'round',
    hem: 0.55,
    armour: 'lamellar',
  },
  steppe: {
    cloth: [142, 104, 68],
    skin: [198, 152, 108],
    head: 'fur',
    headTone: [112, 78, 50],
    shield: 'round',
    hem: 0.55,
    armour: 'lamellar',
  },
  sahelian: {
    cloth: LINEN,
    skin: [92, 62, 44],
    head: 'turban',
    headTone: [224, 214, 190],
    shield: 'oval',
    hem: 0.75,
    armour: 'none',
  },
  nile_horn: {
    cloth: [230, 224, 208],
    skin: [104, 70, 48],
    head: 'wrap',
    headTone: [234, 228, 212],
    shield: 'round',
    hem: 0.6,
    armour: 'none',
  },
  swahili_southern: {
    cloth: [206, 184, 142],
    skin: [84, 56, 40],
    head: 'hair',
    headTone: [34, 26, 22],
    shield: 'oval',
    hem: 0.45,
    armour: 'none',
  },
  south_asia: {
    cloth: [220, 194, 140],
    skin: [144, 98, 66],
    head: 'wrap',
    headTone: [206, 120, 60],
    shield: 'round',
    hem: 0.5,
    armour: 'none',
  },
  east_asia: {
    cloth: [92, 76, 66],
    skin: [216, 172, 128],
    head: 'bowl',
    headTone: [74, 66, 60],
    shield: 'square',
    hem: 0.45,
    armour: 'lamellar',
  },
  southeast_asia: {
    cloth: [178, 128, 68],
    skin: [168, 118, 78],
    head: 'straw',
    headTone: [204, 170, 104],
    shield: 'oval',
    hem: 0.35,
    armour: 'none',
  },
  mesoamerica: {
    cloth: [228, 222, 204],
    skin: [164, 108, 72],
    head: 'feather',
    headTone: [44, 134, 104],
    shield: 'round',
    hem: 0.25,
    armour: 'quilt',
  },
  andes: {
    cloth: [168, 72, 56],
    skin: [168, 114, 78],
    head: 'crest',
    headTone: [208, 164, 58],
    shield: 'square',
    hem: 0.45,
    armour: 'quilt',
  },
  americas_oceania: {
    cloth: [156, 118, 82],
    skin: [156, 106, 72],
    head: 'hair',
    headTone: [36, 28, 24],
    shield: 'none',
    hem: 0.3,
    armour: 'none',
  },
};

// ---- shapes ----

const mix = (a: RGB, b: RGB, t: number): RGB => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
/** 0–1 or 0–255 colours to 0–255. */
export const full = (c: RGB): RGB =>
  c[0] <= 1 && c[1] <= 1 && c[2] <= 1 ? [c[0] * 255, c[1] * 255, c[2] * 255] : c;
const shade = (c: RGB, k: number): RGB => [
  Math.min(255, c[0] * k),
  Math.min(255, c[1] * k),
  Math.min(255, c[2] * k),
];

/** Low graphics: rounder shapes get fewer sides. */
let plain = false;
export function withPlain<T>(on: boolean, build: () => T): T {
  const before = plain;
  plain = on;
  try {
    return build();
  } finally {
    plain = before;
  }
}
const sides = (n: number): number => (plain ? Math.max(3, Math.round(n * 0.6)) : n);

const UP = new THREE.Vector3(0, 1, 0);
/** A round limb from `a` to `b`, `ra` thick at `a` and `rb` at `b`. */
export function limb(a: V3, b: V3, ra: number, rb: number, color: RGB, seg = 6): Geo {
  const from = new THREE.Vector3(...a);
  const to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(rb, ra, dir.length(), sides(seg), 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  const m = from.add(to).multiplyScalar(0.5);
  return part(g, color, [m.x, m.y, m.z]);
}
const ball = (r: number, color: RGB, at: V3, sc: V3 = [1, 1, 1], seg = 8): Geo =>
  part(new THREE.SphereGeometry(r, sides(seg), Math.max(3, sides(seg) - 3)), color, at, 0, sc);

/** Marks a part as swinging about (px, py) while the army marches. */
function swing(g: Geo, px: number, py: number, amp: number, phase: number): Geo {
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) a.set([px, py, amp, phase], i * 4);
  g.setAttribute('gait', new THREE.BufferAttribute(a, 4));
  return g;
}

/** Merges parts, giving those that do not swing an empty `gait`. */
export function mergeFigures(parts: Geo[]): Geo {
  for (const g of parts)
    if (!g.getAttribute('gait'))
      g.setAttribute(
        'gait',
        new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 4), 4),
      );
  return mergeParts(parts);
}

/** The figures' material: cloth sways, and legs step when `walking`. */
export function figureMaterial(walking: boolean): THREE.MeshStandardMaterial {
  const m = swayMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.04 });
  const base = m.onBeforeCompile.bind(m);
  const walk = { value: walking ? 1 : 0 };
  m.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    shader.uniforms['uWalk'] = walk;
    shader.uniforms['uStep'] = swayTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 gait;\nuniform float uWalk, uStep;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if (uWalk > 0.0) {
  if (gait.z != 0.0) {
    float t = gait.z * sin(uStep * 9.0 + gait.w);
    vec2 d = transformed.xy - gait.xy;
    transformed.xy = gait.xy + vec2(d.x * cos(t) - d.y * sin(t), d.x * sin(t) + d.y * cos(t));
  }
  transformed.y += abs(sin(uStep * 9.0 + floor(transformed.x * 9.0) * 1.7)) * 0.0022;
}`,
      );
  };
  m.customProgramCacheKey = () => 'army-figure';
  return m;
}

// ---- people ----

function headgear(d: Dress, realm: RGB, x: number, y: number, z: number): Geo[] {
  // (x, y, z): the middle of the head, whose radius is about 0.0085.
  const out: Geo[] = [];
  const t = d.headTone;
  switch (d.head) {
    case 'nasal':
      out.push(
        part(
          lathe(
            [
              [0.0098, 0],
              [0.0092, 0.006],
              [0.0055, 0.0125],
              [0, 0.0165],
            ],
            sides(9),
          ),
          t,
          [x, y + 0.001, z],
        ),
        part(box(0.0016, 0.009, 0.0024), t, [x + 0.0094, y - 0.0065, z]),
      );
      break;
    case 'aventail':
      out.push(
        part(
          lathe(
            [
              [0.0094, 0],
              [0.0086, 0.0055],
              [0.0042, 0.0115],
              [0.0012, 0.0165],
              [0, 0.0175],
            ],
            sides(9),
          ),
          t,
          [x, y + 0.001, z],
        ),
        // Mail over the neck and shoulders, open at the face.
        part(cyl(0.0093, 0.0108, 0.0105, 9), MAIL, [x - 0.0022, y - 0.0095, z], 0, [0.95, 1, 1]),
        ball(0.0066, d.skin, [x + 0.0045, y - 0.001, z]),
        part(box(0.001, 0.006, 0.005), realm, [x, y + 0.016, z + 0.0025]),
      );
      break;
    case 'turban':
      out.push(
        part(
          new THREE.TorusGeometry(0.0072, 0.0042, 6, 10),
          t,
          [x, y + 0.0045, z],
          0,
          [1, 1, 1.1],
          Math.PI / 2,
        ),
        ball(0.0078, shade(t, 0.92), [x, y + 0.007, z], [1, 0.8, 1]),
        // The tail of the cloth down the back.
        part(box(0.002, 0.014, 0.006), t, [x - 0.0095, y - 0.0105, z]),
      );
      break;
    case 'wrap':
      out.push(
        part(
          new THREE.TorusGeometry(0.0072, 0.0032, 6, 10),
          t,
          [x, y + 0.004, z],
          0,
          [1, 1, 1],
          Math.PI / 2 + 0.2,
        ),
        ball(0.0074, [40, 30, 26], [x, y + 0.004, z], [1, 0.8, 1]),
      );
      break;
    case 'fur':
      out.push(
        part(cone(0.0088, 0.013, 8), shade(realm, 0.8), [x, y + 0.004, z]),
        part(
          new THREE.TorusGeometry(0.0084, 0.0034, 6, 10),
          t,
          [x, y + 0.004, z],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
      break;
    case 'bowl':
      out.push(
        part(dome(0.0102, 10), t, [x, y + 0.0015, z]),
        part(cyl(0.0096, 0.0132, 0.006, 10), shade(t, 1.25), [x - 0.0028, y - 0.0055, z]),
        ball(0.0068, d.skin, [x + 0.0044, y - 0.001, z]),
        part(cyl(0.0009, 0.0006, 0.008, 4), realm, [x, y + 0.011, z]),
      );
      break;
    case 'straw':
      out.push(part(cone(0.0175, 0.011, 12), t, [x, y + 0.0035, z]));
      break;
    case 'feather':
      out.push(
        ball(0.0088, [36, 28, 24], [x - 0.001, y + 0.0012, z]),
        part(
          new THREE.TorusGeometry(0.0084, 0.0018, 5, 10),
          GOLD,
          [x, y + 0.004, z],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
      for (let i = -2; i <= 2; i++)
        out.push(
          part(
            box(0.0014, 0.02 - Math.abs(i) * 0.002, 0.0036),
            i % 2 ? realm : t,
            [x - 0.004, y + 0.006, z + i * 0.003],
            0,
            [1, 1, 1],
            i * 0.28,
            0.12,
          ),
        );
      break;
    case 'crest':
      out.push(
        part(dome(0.0098, 10), shade(realm, 0.85), [x, y + 0.001, z]),
        part(
          new THREE.CylinderGeometry(0.009, 0.009, 0.002, 10, 1, false, 0, Math.PI),
          t,
          [x, y + 0.0085, z],
          0,
          [1, 1, 1],
          Math.PI / 2,
          Math.PI / 2,
        ),
      );
      break;
    case 'hair':
      out.push(ball(0.0091, t, [x - 0.0014, y + 0.0016, z], [1, 1, 1]));
      out.push(part(cyl(0.0086, 0.0086, 0.0018, 9), realm, [x + 0.0004, y + 0.0022, z]));
      break;
  }
  return out;
}

function shield(d: Dress, realm: RGB, x: number, y: number, z: number): Geo[] {
  // On the left arm (−z), turned a little forward.
  const mark = mix(realm, realm[0] + realm[1] + realm[2] > 380 ? [40, 34, 30] : LINEN, 0.75);
  const at = (g: Geo, c: RGB, out: number, sc: V3 = [1, 1, 1]) =>
    part(g, c, [x + out * 0.35, y, z - out], -0.32, sc, Math.PI / 2);
  switch (d.shield) {
    case 'none':
      return [];
    case 'kite': {
      const s = new THREE.Shape();
      s.moveTo(0, -0.026);
      s.quadraticCurveTo(0.0135, -0.004, 0.0125, 0.007);
      s.quadraticCurveTo(0.0095, 0.0165, 0, 0.0165);
      s.quadraticCurveTo(-0.0095, 0.0165, -0.0125, 0.007);
      s.quadraticCurveTo(-0.0135, -0.004, 0, -0.026);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: 0.0022,
        bevelEnabled: false,
        curveSegments: 4,
      });
      return [
        part(g, realm, [x, y, z - 0.0022], -0.32),
        part(box(0.0028, 0.036, 0.001), mark, [x - 0.0005, y - 0.021, z - 0.0032], -0.32),
        part(box(0.021, 0.0028, 0.001), mark, [x - 0.0005, y + 0.003, z - 0.0032], -0.32),
      ];
    }
    case 'square':
      return [
        part(box(0.024, 0.036, 0.0024), realm, [x, y - 0.02, z], -0.32),
        part(box(0.025, 0.004, 0.003), mark, [x, y - 0.0195, z], -0.32),
        part(box(0.025, 0.004, 0.003), mark, [x, y + 0.0115, z], -0.32),
      ];
    default: {
      const tall: V3 = d.shield === 'oval' ? [0.82, 1, 1.35] : [1, 1, 1];
      return [
        at(new THREE.CylinderGeometry(0.0155, 0.0155, 0.0022, 14), realm, 0, tall),
        at(new THREE.TorusGeometry(0.0155, 0.0011, 4, 16).rotateX(Math.PI / 2), mark, 0, tall),
        ball(0.0042, d.shield === 'oval' ? LEATHER : STEEL, [x - 0.0004, y, z - 0.0018]),
      ];
    }
  }
}

interface Pose {
  /** Feet height, or the seat's when `riding`. */
  y: number;
  riding?: boolean;
  /** Where the right (weapon) hand is, from the figure's foot point. */
  hand: V3;
  /** Where the left hand is. */
  left?: V3;
  /** Steps out of time with the neighbours. */
  phase: number;
}

/** A person: legs, garment, body, arms, neck, head and headgear. */
function person(d: Dress, realm: RGB, x: number, z: number, p: Pose, armoured: boolean): Geo[] {
  const out: Geo[] = [];
  // The realm's colour is worn as the surcoat or tunic; undersleeves and legs in the culture's cloth.
  const coat = mix(d.cloth, realm, 0.7);
  const sleeve = armoured && d.armour === 'mail' ? MAIL : shade(d.cloth, 0.95);
  const hose = d.hem > 0.6 ? shade(d.cloth, 0.8) : mix(d.cloth, DARK, 0.5);
  const hip = p.riding ? p.y + 0.002 : p.y + 0.0455;
  if (p.riding) {
    for (const s of [-1, 1]) {
      // Thighs along the flanks, shins hanging to the stirrups.
      const knee: V3 = [x + 0.014, hip - 0.008, z + s * 0.0185];
      out.push(
        limb([x, hip + 0.002, z + s * 0.007], knee, 0.0068, 0.0055, coat),
        limb(knee, [x + 0.008, hip - 0.032, z + s * 0.0195], 0.005, 0.004, hose),
        part(box(0.013, 0.0045, 0.006), LEATHER, [x + 0.011, hip - 0.036, z + s * 0.0195]),
      );
    }
  } else {
    for (const s of [-1, 1]) {
      const ph = p.phase + (s > 0 ? Math.PI : 0);
      const lz = z + s * 0.0062;
      out.push(
        swing(limb([x, hip, lz], [x, p.y + 0.003, lz], 0.0062, 0.0042, hose), x, hip, 0.42, ph),
        swing(part(box(0.0135, 0.0045, 0.0066), LEATHER, [x + 0.003, p.y, lz]), x, hip, 0.42, ph),
      );
    }
    // The garment's skirt, down to its hem.
    const len = 0.012 + d.hem * 0.026;
    out.push(
      part(
        cyl(0.0105, 0.012 + d.hem * 0.004, len, 9),
        coat,
        [x, hip + 0.004 - len, z],
        0,
        [0.85, 1, 1.08],
      ),
    );
  }
  // Body, wider at the shoulders than the waist, deeper than a board but not round.
  const body = lathe(
    [
      [0.0098, 0],
      [0.0092, 0.006],
      [0.0118, 0.017],
      [0.0128, 0.0225],
      [0.009, 0.0268],
      [0.004, 0.0285],
    ],
    10,
  );
  out.push(part(body, coat, [x, hip + 0.002, z], 0, [0.74, 1, 1.12]));
  out.push(part(cyl(0.0101, 0.0101, 0.0022, 10), DARK, [x, hip + 0.0065, z], 0, [0.8, 1, 1.1]));
  if (armoured && d.armour === 'lamellar')
    // Rows of plates over the chest, back and shoulders.
    for (let i = 0; i < 3; i++)
      out.push(
        part(
          cyl(0.0122 + i * 0.0006, 0.0118 + i * 0.0006, 0.0036, 10),
          i % 2 ? shade(STEEL, 0.78) : shade(STEEL, 0.95),
          [x, hip + 0.0105 + i * 0.0045, z],
          0,
          [0.76, 1, 1.12],
        ),
      );
  if (armoured && d.armour === 'quilt')
    out.push(part(cyl(0.0126, 0.0112, 0.013, 10), LINEN, [x, hip + 0.0095, z], 0, [0.78, 1, 1.12]));
  const sh = hip + 0.0238;
  // Arms: shoulder, elbow, hand.
  const arm = (side: number, hand: V3) => {
    const s: V3 = [x, sh, z + side * 0.0135];
    const h: V3 = [x + hand[0], p.y + hand[1], z + hand[2]];
    const e: V3 = [
      (s[0] + h[0]) / 2 - 0.004,
      (s[1] + h[1]) / 2 - 0.0055,
      (s[2] + h[2]) / 2 + side * 0.0035,
    ];
    out.push(
      ball(0.0056, coat, s, [1, 1, 1], 6),
      limb(s, e, 0.0048, 0.0042, armoured ? sleeve : coat),
      limb(e, h, 0.0041, 0.0031, sleeve),
      ball(0.0036, d.skin, h, [1, 1, 1], 5),
    );
  };
  arm(1, p.hand);
  arm(-1, p.left ?? [0.012, (p.riding ? 0 : 0.0455) + 0.012, -0.015]);
  // Neck and head.
  const hy = hip + 0.0405;
  out.push(limb([x, hip + 0.027, z], [x + 0.0008, hy - 0.004, z], 0.0042, 0.0038, d.skin));
  out.push(ball(0.0084, d.skin, [x + 0.0008, hy, z], [0.98, 1.12, 0.9], 9));
  out.push(...headgear(d, realm, x + 0.0004, hy + 0.0018, z));
  return out;
}

/** A bow held upright in the hand at `at`, its string towards the archer; `r` its half height. */
function bow(at: V3, r: number, recurved: boolean): Geo[] {
  const pts: V3[] = [];
  const N = 8;
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 - 1;
    const flick = recurved ? Math.max(0, Math.abs(t) - 0.72) * 0.055 : 0;
    pts.push([at[0] - t * t * r * 0.42 + flick, at[1] + t * r, at[2]]);
  }
  const out: Geo[] = [];
  for (let i = 0; i < N; i++) out.push(limb(pts[i]!, pts[i + 1]!, 0.0013, 0.0013, WOOD, 4));
  out.push(limb(pts[0]!, pts[N]!, 0.00035, 0.00035, LINEN, 3));
  return out;
}

const quiver = (x: number, y: number, z: number): Geo[] => [
  limb([x - 0.012, y, z + 0.004], [x - 0.0135, y + 0.02, z - 0.005], 0.0036, 0.0042, LEATHER),
  ball(0.0038, LINEN, [x - 0.0138, y + 0.0225, z - 0.0062], [1, 1.2, 1], 6),
];

const spear = (x: number, y: number, z: number, len: number, lean = 0): Geo[] => {
  const top: V3 = [x + Math.sin(lean) * len, y + Math.cos(lean) * len, z];
  const tip: V3 = [top[0] + Math.sin(lean) * 0.0115, top[1] + Math.cos(lean) * 0.0115, z];
  return [limb([x, y, z], top, 0.0014, 0.0013, WOOD, 5), limb(top, tip, 0.003, 0.0002, STEEL, 4)];
};

// ---- horses, camels, elephants ----

const COATS: readonly RGB[] = [
  [112, 74, 46],
  [74, 52, 38],
  [146, 104, 66],
  [168, 158, 146],
  [92, 58, 38],
];

/** A horse, about 0.078 at the withers, with a saddle cloth in the realm's colour. */
function horse(x: number, z: number, coat: RGB, realm: RGB, phase: number, barded: boolean): Geo[] {
  const mane = shade(coat, coat[0] > 150 ? 0.7 : 0.45);
  const out: Geo[] = [
    ball(0.0185, coat, [x, 0.062, z], [1.75, 0.92, 0.82], 10),
    ball(0.0172, coat, [x - 0.024, 0.065, z], [1, 1, 0.92], 9),
    ball(0.0158, coat, [x + 0.024, 0.0635, z], [1, 1.05, 0.88], 9),
    // Neck, head and muzzle.
    limb([x + 0.03, 0.068, z], [x + 0.0505, 0.0965, z], 0.0118, 0.0068, coat, 8),
    limb([x + 0.0485, 0.098, z], [x + 0.0715, 0.0835, z], 0.0076, 0.0043, coat, 8),
    limb([x + 0.028, 0.079, z], [x + 0.0455, 0.1035, z], 0.0032, 0.0026, mane, 4),
    // Tail.
    limb([x - 0.04, 0.071, z], [x - 0.049, 0.036, z], 0.0036, 0.0022, mane, 5),
  ];
  for (const s of [-1, 1])
    out.push(part(cone(0.0022, 0.0075, 4), coat, [x + 0.0465, 0.1025, z + s * 0.0036]));
  if (barded)
    // A long trapper over the horse of an armoured rider.
    out.push(
      part(cyl(0.0205, 0.0245, 0.032, 12), realm, [x, 0.038, z], 0, [1.72, 1, 0.86]),
      limb([x + 0.03, 0.069, z], [x + 0.047, 0.093, z], 0.0132, 0.0082, realm, 8),
    );
  else
    out.push(
      part(cyl(0.0172, 0.0185, 0.018, 10), realm, [x - 0.003, 0.0615, z], 0, [0.8, 1, 0.94]),
    );
  out.push(ball(0.009, LEATHER, [x - 0.003, 0.08, z], [1.2, 0.35, 0.9]));
  for (const [dx, s, ph] of [
    [0.024, 1, 0],
    [0.024, -1, Math.PI],
    [-0.027, 1, Math.PI],
    [-0.027, -1, 0],
  ] as const) {
    const lz = z + s * 0.0088;
    const lx = x + dx;
    const back = dx < 0 ? -0.004 : 0.001;
    const g = (q: Geo) => swing(q, lx, 0.058, 0.5, phase + ph);
    out.push(
      g(limb([lx, 0.06, lz], [lx + back, 0.031, lz], 0.0074, 0.0038, coat)),
      g(limb([lx + back, 0.031, lz], [lx, 0.005, lz], 0.0036, 0.0028, shade(coat, 0.75))),
      g(part(cyl(0.0032, 0.0042, 0.0055, 6), DARK, [lx + 0.001, 0, lz])),
    );
  }
  return out;
}

function camel(x: number, z: number, realm: RGB, phase: number): Geo[] {
  const coat: RGB = [196, 160, 108];
  const out: Geo[] = [
    ball(0.0185, coat, [x, 0.085, z], [1.7, 0.95, 0.85], 10),
    ball(0.0135, shade(coat, 0.9), [x - 0.002, 0.103, z], [1.1, 1.15, 0.75], 9),
    limb([x + 0.028, 0.084, z], [x + 0.045, 0.085, z], 0.0098, 0.0072, coat, 7),
    limb([x + 0.045, 0.084, z], [x + 0.058, 0.123, z], 0.0072, 0.0052, coat, 7),
    limb([x + 0.055, 0.124, z], [x + 0.077, 0.118, z], 0.0062, 0.0042, coat, 7),
    limb([x - 0.031, 0.09, z], [x - 0.037, 0.06, z], 0.0024, 0.0018, shade(coat, 0.6), 4),
    part(cyl(0.0178, 0.0192, 0.018, 10), realm, [x - 0.002, 0.084, z], 0, [0.85, 1, 0.94]),
  ];
  for (const [dx, s, ph] of [
    [0.024, 1, 0],
    [0.024, -1, Math.PI],
    [-0.024, 1, 0],
    [-0.024, -1, Math.PI],
  ] as const) {
    const lz = z + s * 0.009;
    const g = (q: Geo) => swing(q, x + dx, 0.08, 0.36, phase + ph);
    out.push(
      g(limb([x + dx, 0.082, lz], [x + dx, 0.042, lz], 0.0066, 0.0036, coat)),
      g(limb([x + dx, 0.042, lz], [x + dx, 0.004, lz], 0.0038, 0.0027, coat)),
      g(part(cyl(0.004, 0.0052, 0.005, 7), shade(coat, 0.7), [x + dx + 0.001, 0, lz])),
    );
  }
  return out;
}

function elephant(d: Dress, realm: RGB, x: number, z: number, phase: number): Geo[] {
  const grey: RGB = [132, 126, 120];
  const ivory: RGB = [236, 228, 206];
  const out: Geo[] = [
    ball(0.047, grey, [x - 0.006, 0.105, z], [1.4, 1, 0.92], 14),
    ball(0.031, grey, [x + 0.066, 0.129, z], [0.95, 1.12, 0.92], 12),
    // The trunk, curling at the end.
    limb([x + 0.085, 0.126, z], [x + 0.102, 0.086, z], 0.0125, 0.0088, grey, 8),
    limb([x + 0.102, 0.087, z], [x + 0.104, 0.045, z], 0.0088, 0.0062, grey, 8),
    limb([x + 0.104, 0.046, z], [x + 0.116, 0.033, z], 0.0062, 0.0045, grey, 7),
    limb([x - 0.07, 0.115, z], [x - 0.077, 0.062, z], 0.004, 0.0024, grey, 5),
  ];
  for (const s of [-1, 1]) {
    out.push(
      ball(0.026, shade(grey, 0.9), [x + 0.05, 0.126, z + s * 0.031], [0.85, 1.15, 0.2], 10),
    );
    out.push(
      limb(
        [x + 0.088, 0.106, z + s * 0.012],
        [x + 0.116, 0.1, z + s * 0.017],
        0.0038,
        0.0012,
        ivory,
        6,
      ),
    );
  }
  for (const [dx, s, ph] of [
    [0.034, 1, 0],
    [0.034, -1, Math.PI],
    [-0.044, 1, Math.PI],
    [-0.044, -1, 0],
  ] as const) {
    const lz = z + s * 0.024;
    const g = (q: Geo) => swing(q, x + dx, 0.085, 0.24, phase + ph);
    out.push(
      g(limb([x + dx, 0.09, lz], [x + dx, 0.008, lz], 0.0175, 0.0125, grey, 9)),
      g(part(cyl(0.0125, 0.0145, 0.008, 9), shade(grey, 0.8), [x + dx, 0, lz])),
    );
  }
  // The cloth, the driver on the neck, and the tower with an archer.
  out.push(part(cyl(0.044, 0.047, 0.03, 14), realm, [x - 0.008, 0.108, z], 0, [0.95, 1, 0.98]));
  out.push(part(cyl(0.0474, 0.0474, 0.004, 14), GOLD, [x - 0.008, 0.106, z], 0, [0.95, 1, 0.98]));
  out.push(part(box(0.052, 0.006, 0.05), WOOD, [x - 0.012, 0.149, z]));
  for (const sx of [-1, 1])
    out.push(part(box(0.003, 0.02, 0.05), realm, [x - 0.012 + sx * 0.0255, 0.153, z]));
  for (const sz of [-1, 1])
    out.push(part(box(0.052, 0.02, 0.003), realm, [x - 0.012, 0.153, z + sz * 0.0245]));
  out.push(
    ...person(
      d,
      realm,
      x + 0.045,
      z,
      { y: 0.148, riding: true, hand: [0.016, 0.014, 0.012], phase },
      false,
    ),
  );
  out.push(
    ...person(
      d,
      realm,
      x - 0.012,
      z,
      { y: 0.13, hand: [0.004, 0.066, 0.01], left: [0.022, 0.064, -0.008], phase },
      true,
    ),
  );
  out.push(...bow([x + 0.0105, 0.194, z - 0.008], 0.026, true));
  return out;
}

/**
 * A trebuchet, `s` times 0.13 tall, facing +x (Phase 18e; also in siege camps): two braced frames, the axle,
 * the throwing arm with its sling, and the counterweight box.
 */
export function trebuchet(x: number, z: number, s: number, y = 0): Geo[] {
  const out: Geo[] = [];
  const P = (dx: number, dy: number, dz: number): V3 => [x + dx * s, y + dy * s, z + dz * s];
  const beam = (a: V3, b: V3, r: number, c: RGB = WOOD) => limb(a, b, r * s, r * s, c, 5);
  for (const q of [-1, 1]) {
    out.push(
      beam(P(-0.055, 0.005, q * 0.028), P(0.062, 0.005, q * 0.028), 0.0045),
      beam(P(-0.04, 0.006, q * 0.028), P(0, 0.104, q * 0.02), 0.0036),
      beam(P(0.045, 0.006, q * 0.028), P(0, 0.104, q * 0.02), 0.0036),
      beam(P(-0.021, 0.052, q * 0.0245), P(0.023, 0.052, q * 0.0245), 0.0026),
    );
  }
  for (const dx of [-0.05, 0.005, 0.056])
    out.push(beam(P(dx, 0.005, -0.034), P(dx, 0.005, 0.034), 0.0038));
  out.push(beam(P(0, 0.104, -0.026), P(0, 0.104, 0.026), 0.0032, DARK));
  // The arm, cocked: its long end down behind, the counterweight up in front.
  out.push(limb(P(0.036, 0.13, 0), P(-0.098, 0.035, 0), 0.0055 * s, 0.0028 * s, WOOD, 6));
  out.push(part(box(0.03 * s, 0.03 * s, 0.032 * s), [96, 88, 80], P(0.036, 0.092, 0)));
  out.push(beam(P(0.036, 0.13, -0.012), P(0.036, 0.12, 0.012), 0.002, DARK));
  out.push(beam(P(-0.098, 0.035, 0), P(-0.05, 0.012, 0), 0.0009, LINEN));
  out.push(ball(0.0065 * s, [132, 126, 118], P(-0.047, 0.013, 0), [1, 1, 1], 7));
  return out;
}

/** One figure standing for a unit, by its kind; `i` varies coats and steps. */
export function figure(kind: Troop, d: Dress, realmIn: RGB, x: number, z: number, i = 0): Geo[] {
  const realm = full(realmIn);
  const phase = i * 1.9;
  const out: Geo[] = [];
  switch (kind) {
    case 'spear':
      out.push(...person(d, realm, x, z, { y: 0, hand: [0.013, 0.058, 0.019], phase }, true));
      out.push(...spear(x + 0.013, 0.002, z + 0.019, 0.122));
      out.push(...shield(d, realm, x + 0.0135, 0.058, z - 0.0165));
      break;
    case 'infantry':
      out.push(...person(d, realm, x, z, { y: 0, hand: [0.0175, 0.053, 0.0165], phase }, true));
      out.push(
        limb(
          [x + 0.0175, 0.055, z + 0.0165],
          [x + 0.0225, 0.0935, z + 0.021],
          0.0019,
          0.0006,
          STEEL,
          4,
        ),
      );
      out.push(
        limb(
          [x + 0.0135, 0.0555, z + 0.0165],
          [x + 0.0215, 0.0545, z + 0.0165],
          0.0009,
          0.0009,
          GOLD,
          4,
        ),
      );
      out.push(...shield(d, realm, x + 0.0135, 0.058, z - 0.0165));
      break;
    case 'archer':
      out.push(
        ...person(
          d,
          realm,
          x,
          z,
          { y: 0, hand: [0.004, 0.066, 0.009], left: [0.027, 0.066, -0.007], phase },
          false,
        ),
      );
      out.push(
        ...bow(
          [x + 0.0275, 0.066, z - 0.007],
          d.head === 'nasal' ? 0.04 : 0.031,
          d.head !== 'nasal',
        ),
      );
      out.push(
        limb(
          [x + 0.004, 0.066, z + 0.005],
          [x + 0.036, 0.066, z - 0.0075],
          0.0007,
          0.0007,
          WOOD,
          3,
        ),
      );
      out.push(...quiver(x, 0.05, z));
      break;
    case 'cavalry': {
      const heavy = d.armour === 'mail' || d.armour === 'lamellar';
      out.push(...horse(x, z, COATS[i % COATS.length]!, realm, phase, heavy && i % 2 === 0));
      out.push(
        ...person(
          d,
          realm,
          x - 0.003,
          z,
          { y: 0.082, riding: true, hand: [0.012, 0.018, 0.0195], phase },
          true,
        ),
      );
      out.push(...spear(x - 0.012, 0.079, z + 0.0195, 0.112, 0.5));
      // A pennon behind the point, in the realm's colour.
      out.push(part(box(0.0165, 0.0085, 0.0008), realm, [x + 0.0275, 0.161, z + 0.0195]));
      out.push(...shield(d, realm, x + 0.009, 0.099, z - 0.0185));
      break;
    }
    case 'horseArcher':
      out.push(...horse(x, z, COATS[(i + 2) % COATS.length]!, realm, phase, false));
      out.push(
        ...person(
          d,
          realm,
          x - 0.003,
          z,
          {
            y: 0.082,
            riding: true,
            hand: [0.004, 0.0215, 0.009],
            left: [0.026, 0.022, -0.009],
            phase,
          },
          false,
        ),
      );
      out.push(...bow([x + 0.0235, 0.104, z - 0.009], 0.024, true));
      out.push(...quiver(x - 0.002, 0.087, z));
      break;
    case 'camel':
      out.push(...camel(x, z, realm, phase));
      out.push(
        ...person(
          d,
          realm,
          x - 0.008,
          z,
          { y: 0.112, riding: true, hand: [0.013, 0.018, 0.018], phase },
          false,
        ),
      );
      out.push(...spear(x + 0.002, 0.108, z + 0.018, 0.1, 0.25));
      break;
    case 'elephant':
      out.push(...elephant(d, realm, x, z, phase));
      break;
    case 'siege':
      out.push(...trebuchet(x, z, 1.05));
      out.push(
        ...person(
          d,
          realm,
          x - 0.03,
          z + 0.052,
          { y: 0, hand: [0.016, 0.046, 0.012], phase },
          false,
        ),
      );
      break;
  }
  return out;
}

/** The standard bearer, on foot, the pole in both hands at (x, z). */
export function bearer(d: Dress, realm: RGB, x: number, z: number): Geo[] {
  return person(
    d,
    full(realm),
    x - 0.014,
    z,
    { y: 0, hand: [0.0125, 0.062, 0.004], left: [0.0125, 0.05, -0.004], phase: 0.7 },
    true,
  );
}

const AGENT_COAT: Readonly<Record<string, RGB>> = {
  diplomat: [70, 90, 160],
  spy: [62, 60, 66],
  merchant: [190, 150, 60],
  cleric: [232, 226, 212],
  assassin: [104, 36, 34],
  princess: [170, 80, 140],
};

/** An agent: one person in a long robe of their calling, with a sash in the realm's colour. */
export function agentFigure(kind: string, realm: RGB): Geo[] {
  const robe = AGENT_COAT[kind] ?? [120, 120, 120];
  const d: Dress = {
    cloth: robe,
    skin: [188, 142, 106],
    head: 'hair',
    headTone: kind === 'spy' || kind === 'assassin' ? shade(robe, 0.8) : [64, 46, 34],
    shield: 'none',
    hem: 1,
    armour: 'none',
  };
  const s = 1.28;
  const out = person(d, robe, 0, 0, { y: 0, hand: [0.0145, 0.056, 0.0165], phase: 0 }, false);
  out.push(part(cyl(0.0108, 0.0108, 0.0032, 10), full(realm), [0, 0.051, 0], 0, [0.84, 1, 1.12]));
  out.push(part(box(0.0016, 0.03, 0.0065), full(realm), [0.0092, 0.034, 0.004]));
  // A travelling cloak over the shoulders, and a staff.
  out.push(
    part(
      cyl(0.0085, 0.0165, 0.056, 9),
      shade(robe, 0.72),
      [-0.0042, 0.0165, 0],
      0,
      [0.62, 1, 1.05],
    ),
  );
  out.push(limb([0.0155, 0, 0.0165], [0.0145, 0.098, 0.0165], 0.0014, 0.0014, WOOD, 5));
  if (kind === 'merchant') out.push(ball(0.0085, LEATHER, [-0.013, 0.062, 0.002], [0.8, 1.1, 1]));
  for (const g of out) g.scale(s, s, s);
  return out;
}

/** Finished figures by kind, dress, colour and variant, so a new army costs a copy, not a build. */
const made = new Map<string, Geo>();
const VARIANTS = 5;

/** A figure as one shape at (x, z), from the store. */
export function figureAt(
  kind: Troop,
  group: string,
  realm: RGB,
  x: number,
  z: number,
  i: number,
  low = false,
): Geo {
  const v = i % VARIANTS;
  const key = `${kind}|${group}|${realm.map(Math.round).join()}|${v}|${low ? 1 : 0}`;
  let g = made.get(key);
  if (!g) {
    if (made.size > 600) {
      for (const old of made.values()) old.dispose();
      made.clear();
    }
    const d = DRESS[group] ?? DRESS['latin_west']!;
    g = withPlain(low, () => mergeFigures(figure(kind, d, realm, 0, 0, v)));
    made.set(key, g);
  }
  const copy = g.clone();
  copy.translate(x, 0, z);
  // The points the legs turn about move along.
  const gait = copy.getAttribute('gait');
  for (let k = 0; k < gait.count; k++) gait.setX(k, gait.getX(k) + x);
  return copy;
}
