/**
 * Building kits for landmarks (Phase 18c, G8): churches, mosques, temples, stupas, pagodas,
 * pyramids and other great buildings, each a function of its size and manner, made from simple
 * shapes in code. Sizes are in a town's model units (a house is about 0.035 long); every building
 * stands on y = 0 with its front towards +z. No figures of holy persons anywhere.
 */
import * as THREE from 'three';
import {
  box,
  cone,
  cyl,
  dome,
  eaveRoof,
  gable,
  hip,
  lin,
  ONION,
  part,
  PRANG,
  SHIKHARA,
  STUPA,
  type RGB,
} from './geometry.ts';
import { named, S } from './surfaces.ts';

export type Parts = THREE.BufferGeometry[];

export const C = {
  lime: named([232, 226, 210], S.plaster) as RGB,
  cream: named([214, 200, 170], S.plaster) as RGB,
  stone: named([176, 168, 152], S.stone) as RGB,
  pale: named([206, 196, 174], S.stone) as RGB,
  dark: named([112, 108, 102], S.stone) as RGB,
  sand: named([198, 164, 120], S.stone) as RGB,
  red: named([172, 122, 98], S.stone) as RGB,
  brick: named([160, 122, 98], S.brick) as RGB,
  mud: named([190, 156, 118], S.mud) as RGB,
  tile: named([144, 102, 80], S.tiles) as RGB,
  slate: named([92, 98, 108], S.slate) as RGB,
  thatch: named([148, 128, 92], S.thatch) as RGB,
  wood: named([96, 68, 46], S.planks) as RGB,
  greyTile: named([92, 98, 102], S.tiles) as RGB,
  greenTile: named([74, 112, 88], S.tiles) as RGB,
  lead: [126, 134, 142] as RGB,
  copper: [104, 142, 126] as RGB,
  gold: [190, 156, 84] as RGB,
  lacquer: [150, 52, 42] as RGB,
  turquoise: [84, 140, 142] as RGB,
  water: [74, 106, 116] as RGB,
  grass: [122, 124, 82] as RGB,
  earth: [140, 116, 82] as RGB,
  shade: [48, 42, 38] as RGB,
  leaf: [94, 108, 66] as RGB,
  /** Bare rock of hills (no dressed-stone surface). */
  rock: [142, 134, 122] as RGB,
  redRock: [164, 124, 100] as RGB,
  imperial: named([150, 126, 88], S.tiles) as RGB,
  court: named([214, 204, 184], S.stone) as RGB,
};

/** Moves, turns and scales finished parts together. */
export function put(parts: Parts, x: number, y: number, z: number, rot = 0, s = 1): Parts {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
    new THREE.Vector3(s, s, s),
  );
  for (const g of parts) g.applyMatrix4(m);
  return parts;
}

const corners: readonly (readonly [number, number])[] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
];

/** Dark openings in a row along a wall that faces +z (or −z). */
function openings(
  out: Parts,
  n: number,
  w: number,
  y: number,
  z: number,
  ow: number,
  oh: number,
  x0 = 0,
): void {
  for (let i = 0; i < n; i++)
    out.push(part(box(ow, oh, 0.0016), C.shade, [x0 + ((i + 0.5) / n - 0.5) * w, y, z]));
}

/** A crenellated enclosure (walls only) of w × d, with an opening to the front. */
export function precinct(w: number, d: number, h: number, c: RGB, t = 0.006, gate = 0.022): Parts {
  const side = (w - gate) / 2;
  return [
    part(box(w, h, t), c, [0, 0, -d / 2]),
    part(box(t, h, d), c, [-w / 2, 0, 0]),
    part(box(t, h, d), c, [w / 2, 0, 0]),
    part(box(side, h, t), c, [-(gate + side) / 2, 0, d / 2]),
    part(box(side, h, t), c, [(gate + side) / 2, 0, d / 2]),
  ];
}

// ---- churches ----

export interface Church {
  L: number;
  W: number;
  H: number;
  wall?: RGB;
  roof?: RGB;
  /** Towers: two at the west front, one over the crossing, one apart, or one at the front. */
  towers?: 'west2' | 'cross' | 'apart' | 'front' | 'none';
  spire?: 'cone' | 'flat' | 'needle';
  transept?: boolean;
  /** A tall choir with flying buttresses (gothic). */
  gothic?: boolean;
  /** An open court before the door. */
  atrium?: boolean;
}

/** A long church: nave and aisles, apse at the east (−x), the door at the west (+x). */
export function church(o: Church): Parts {
  const out: Parts = [];
  const { L, W, H } = o;
  const wall = o.wall ?? C.pale;
  const roof = o.roof ?? C.tile;
  const nave = W * 0.46;
  const rise = o.gothic ? 1.25 : 0.75;
  // Aisles under lean-to roofs, the nave higher between them.
  out.push(part(box(L, H * 0.55, W), wall, [0, 0, 0]));
  out.push(part(gable(L * 1.005, W * 1.04, H * 0.4), roof, [0, H * 0.55, 0]));
  out.push(part(box(L, H, nave), wall, [0, 0, 0]));
  out.push(part(gable(L * 1.01, nave * 1.18, nave * 0.5 * rise), roof, [0, H, 0]));
  // The apse.
  out.push(part(cyl(nave * 0.46, nave * 0.46, H * 0.72, 12), wall, [-L / 2, 0, 0]));
  out.push(part(cone(nave * 0.5, H * 0.3, 12), roof, [-L / 2, H * 0.72, 0]));
  // Windows along both sides.
  const n = Math.max(4, Math.round(L / 0.02));
  for (const s of [1, -1]) {
    openings(out, n, L * 0.92, H * 0.16, (W / 2 + 0.0008) * s, 0.0036, H * 0.24);
    openings(out, n, L * 0.92, H * 0.76, (nave / 2 + 0.0008) * s, 0.003, H * 0.16);
    if (o.gothic)
      for (let i = 0; i <= n; i += 1)
        out.push(
          part(box(0.003, H * 0.72, 0.012), wall, [
            (i / n - 0.5) * L * 0.95,
            0,
            (W / 2 + 0.005) * s,
          ]),
          part(cone(0.003, 0.008, 4), wall, [
            (i / n - 0.5) * L * 0.95,
            H * 0.72,
            (W / 2 + 0.008) * s,
          ]),
        );
  }
  if (o.transept) {
    const x = -L * 0.16;
    out.push(part(box(nave, H, W * 1.55), wall, [x, 0, 0]));
    out.push(part(gable(W * 1.56, nave * 1.18, nave * 0.5 * rise), roof, [x, H, 0], Math.PI / 2));
  }
  const tower = (x: number, z: number, w: number, h: number) => {
    out.push(part(box(w, h, w), wall, [x, 0, z]));
    out.push(part(box(w * 1.08, 0.003, w * 1.08), wall, [x, h * 0.62, z]));
    for (const [sx, sz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const)
      for (const k of [-1, 1])
        out.push(
          part(box(sx ? 0.0016 : w * 0.18, h * 0.16, sx ? w * 0.18 : 0.0016), C.shade, [
            x + sx * (w / 2 + 0.0004) + (sx ? 0 : k * w * 0.2),
            h * 0.76,
            z + sz * (w / 2 + 0.0004) + (sz ? 0 : k * w * 0.2),
          ]),
        );
    if (o.spire === 'needle')
      out.push(part(cone(w * 0.62, h * 0.7, 8), C.lead, [x, h, z], Math.PI / 8));
    else if (o.spire === 'flat') {
      out.push(part(box(w * 1.1, 0.004, w * 1.1), wall, [x, h, z]));
      for (const [a, b] of corners)
        out.push(
          part(
            cone(w * 0.12, w * 0.4, 4),
            wall,
            [x + (a * w) / 2, h + 0.004, z + (b * w) / 2],
            Math.PI / 4,
          ),
        );
    } else out.push(part(hip(w * 1.12, w * 1.12, w * 0.75), roof, [x, h, z]));
  };
  if (o.towers === 'west2') {
    tower(L / 2 - W * 0.12, W * 0.36, W * 0.3, H * 1.75);
    tower(L / 2 - W * 0.12, -W * 0.36, W * 0.3, H * 1.75);
    out.push(
      part(
        cyl(W * 0.08, W * 0.08, 0.002, 14),
        C.shade,
        [L / 2 + 0.001, H * 0.86, 0],
        0,
        [1, 1, 1],
        0,
        -Math.PI / 2,
      ),
    );
  } else if (o.towers === 'front') tower(L / 2 + W * 0.1, 0, W * 0.34, H * 1.8);
  else if (o.towers === 'cross') tower(-L * 0.16, 0, nave * 1.02, H * 1.75);
  else if (o.towers === 'apart') tower(L * 0.36, W * 0.95, W * 0.32, H * 2.5);
  out.push(part(box(0.0018, H * 0.4, nave * 0.3), C.shade, [L / 2 + 0.0006, 0, 0]));
  if (o.atrium) {
    const a = put(precinct(W * 1.05, W * 1.05, H * 0.36, wall, 0.012), 0, 0, 0, Math.PI / 2);
    out.push(...put(a, L / 2 + W * 0.55, 0, 0));
  }
  return out;
}

/** A domed church of the East: cross-in-square, one to thirteen domes. */
export function domed(o: {
  W: number;
  H: number;
  wall?: RGB;
  dome?: RGB;
  domes?: 1 | 5 | 13;
  onion?: boolean;
  /** Pointed drum roofs (Armenia, Georgia). */
  cone?: boolean;
}): Parts {
  const out: Parts = [];
  const { W, H } = o;
  const wall = o.wall ?? C.pale;
  const dc = o.dome ?? C.lead;
  const cap = (x: number, z: number, r: number, y: number, h: number) => {
    out.push(part(cyl(r, r, h, 14), wall, [x, y, z]));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push(
        part(
          box(r * 0.22, h * 0.6, 0.0014),
          C.shade,
          [x + Math.sin(a) * r, y + h * 0.2, z + Math.cos(a) * r],
          a,
        ),
      );
    }
    if (o.cone) out.push(part(cone(r * 1.12, r * 1.7, 14), dc, [x, y + h, z]));
    else if (o.onion) out.push(part(ONION, dc, [x, y + h, z], 0, [r * 1.05, r * 1.3, r * 1.05]));
    else out.push(part(dome(r * 1.06, 14), dc, [x, y + h, z]));
    out.push(
      part(box(0.001, r * 0.6, 0.001), C.gold, [x, y + h + r * (o.onion || o.cone ? 1.7 : 1), z]),
    );
  };
  out.push(part(box(W, H * 0.72, W), wall, [0, 0, 0]));
  out.push(part(hip(W * 1.02, W * 1.02, H * 0.14), o.cone ? dc : C.tile, [0, H * 0.72, 0]));
  // The arms of the cross, higher than the corners.
  for (const r of [0, Math.PI / 2]) {
    out.push(part(box(W * 1.02, H, W * 0.36), wall, [0, 0, 0], r));
    out.push(part(gable(W * 1.04, W * 0.42, H * 0.24), o.cone ? dc : C.tile, [0, H, 0], r));
  }
  for (const z of [-0.3, 0, 0.3])
    out.push(part(cyl(W * 0.12, W * 0.12, H * 0.62, 10), wall, [-W / 2, 0, z * W]));
  for (const s of [1, -1])
    openings(out, 5, W * 0.9, H * 0.3, (W / 2 + 0.0008) * s, 0.0036, H * 0.22);
  cap(0, 0, W * 0.2, H * 1.05, H * 0.42);
  if (o.domes === 5 || o.domes === 13)
    for (const [a, b] of corners) cap(a * W * 0.34, b * W * 0.34, W * 0.105, H * 0.72, H * 0.42);
  if (o.domes === 13)
    for (const [a, b] of [
      [0, 1],
      [0, -1],
      [1, 0],
      [-1, 0],
    ] as const)
      for (const k of [0.62, 0.34])
        cap(a * W * k, b * W * k, W * 0.07, H * (k > 0.5 ? 0.5 : 0.9), H * 0.34);
  return out;
}

/** Hagia Sophia: the great dome between two half domes, buttresses, galleries and an atrium. */
export function hagiaSophia(): Parts {
  const out: Parts = [];
  const wall: RGB = named([200, 164, 140], S.plaster);
  const W = 0.15;
  out.push(part(box(W * 1.16, 0.05, W), wall, [0, 0, 0]));
  out.push(part(box(W * 1.18, 0.003, W * 1.02), C.lead, [0, 0.05, 0]));
  out.push(part(box(W * 0.62, 0.095, W * 0.62), wall, [0, 0, 0]));
  // The great arches north and south, and four stout buttresses.
  for (const s of [1, -1]) {
    out.push(
      part(
        cyl(W * 0.29, W * 0.29, 0.012, 20),
        wall,
        [0, 0.07, s * W * 0.31],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
    openings(out, 7, W * 0.44, 0.066, s * (W * 0.31 + 0.013), 0.0036, 0.009);
    openings(out, 5, W * 0.34, 0.081, s * (W * 0.31 + 0.013), 0.0036, 0.008);
    for (const x of [-1, 1]) {
      out.push(part(box(W * 0.13, 0.088, W * 0.24), wall, [x * W * 0.32, 0, s * W * 0.42]));
      out.push(part(hip(W * 0.14, W * 0.25, 0.008), C.lead, [x * W * 0.32, 0.088, s * W * 0.42]));
    }
    openings(out, 11, W * 1.05, 0.012, s * (W / 2 + 0.0008), 0.0042, 0.014);
    openings(out, 11, W * 1.05, 0.034, s * (W / 2 + 0.0008), 0.0042, 0.009);
  }
  // Half domes east and west, each with its smaller ones.
  for (const s of [1, -1]) {
    out.push(part(dome(W * 0.29, 22), C.lead, [s * W * 0.3, 0.068, 0], 0, [0.9, 0.9, 1]));
    for (const z of [-1, 1])
      out.push(part(dome(W * 0.14, 14), C.lead, [s * W * 0.46, 0.05, z * W * 0.2]));
  }
  // The dome on its ring of windows.
  out.push(part(cyl(W * 0.305, W * 0.31, 0.012, 32), wall, [0, 0.095, 0]));
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    out.push(
      part(
        box(0.0034, 0.007, 0.0014),
        C.shade,
        [Math.sin(a) * W * 0.309, 0.098, Math.cos(a) * W * 0.309],
        a,
      ),
    );
  }
  out.push(part(dome(W * 0.3, 32), C.lead, [0, 0.107, 0], 0, [1, 0.72, 1]));
  out.push(part(cyl(0.0012, 0.0012, 0.014, 5), C.gold, [0, 0.107 + W * 0.21, 0]));
  out.push(...put(precinct(W * 0.9, W * 0.6, 0.02, wall, 0.01), W * 0.9, 0, 0, Math.PI / 2));
  return out;
}

/** A race course: two banks of seats, the curved end, and monuments along the spine. */
export function hippodrome(L = 0.24, W = 0.07): Parts {
  const out: Parts = [part(box(L, 0.002, W * 0.8), [196, 176, 138], [0, 0, 0])];
  for (const s of [1, -1])
    for (let k = 0; k < 3; k++)
      out.push(part(box(L, 0.007 + k * 0.006, 0.005), C.pale, [0, 0, s * (W * 0.4 + k * 0.005)]));
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + ((i + 0.5) / 9) * Math.PI;
    out.push(
      part(
        box(0.007, 0.016, W * 0.17),
        C.pale,
        [L / 2 + Math.cos(a) * W * 0.44, 0, Math.sin(a) * W * 0.44],
        -a,
      ),
    );
  }
  out.push(part(box(0.012, 0.018, W), C.pale, [-L / 2, 0, 0]));
  out.push(part(box(L * 0.6, 0.003, 0.005), C.pale, [0, 0.002, 0]));
  out.push(part(cyl(0.0008, 0.0026, 0.042, 4), C.red, [0.02, 0.004, 0]));
  out.push(part(cyl(0.0014, 0.0024, 0.036, 4), C.dark, [-0.05, 0.004, 0]));
  out.push(part(cyl(0.0012, 0.0014, 0.014, 6), C.copper, [-0.015, 0.004, 0]));
  return out;
}

/** An oval amphitheatre in ruin: a tall outer ring on one side, broken on the other. */
export function amphitheatre(R = 0.055): Parts {
  const out: Parts = [];
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * R;
    const z = Math.sin(a) * R * 0.82;
    const rot = -Math.atan2(Math.cos(a) * 0.82, -Math.sin(a));
    const high = Math.sin(a) < 0.35 ? 0.042 : 0.026;
    out.push(part(box(R * 0.2, high, 0.005), C.pale, [x, 0, z], rot));
    for (let k = 0; k < (high > 0.03 ? 3 : 2); k++)
      out.push(part(box(R * 0.075, 0.007, 0.006), C.shade, [x, 0.003 + k * 0.0125, z], rot));
    out.push(part(box(R * 0.17, 0.02, 0.012), C.stone, [x * 0.8, 0, z * 0.8], rot));
    out.push(part(box(R * 0.13, 0.01, 0.01), C.stone, [x * 0.62, 0, z * 0.62], rot));
  }
  return out;
}

/** A round temple with a shallow dome and a pillared porch. */
export function rotunda(r = 0.034, roof: RGB = C.lead): Parts {
  const out: Parts = [
    part(cyl(r, r, r * 1.05, 26), C.pale, [0, 0, 0]),
    part(cyl(r * 1.03, r * 1.03, 0.002, 26), C.pale, [0, r * 0.72, 0]),
    part(dome(r * 0.98, 24), roof, [0, r * 1.05, 0], 0, [1, 0.6, 1]),
    part(box(r * 1.3, 0.003, r * 0.7), C.pale, [0, r * 0.86, r * 1.2]),
    part(gable(r * 0.7, r * 1.36, r * 0.3), C.tile, [0, r * 0.89, r * 1.2], Math.PI / 2),
  ];
  for (let i = 0; i < 6; i++)
    out.push(
      part(cyl(r * 0.05, r * 0.055, r * 0.86, 7), C.pale, [(i / 5 - 0.5) * r * 1.2, 0, r * 1.5]),
    );
  return out;
}

// ---- mosques and shrines of Islam ----

export type Minaret = 'square' | 'round' | 'spiral' | 'stout' | 'ringed';

export function minaret(kind: Minaret, h: number, c: RGB, top: RGB = c): Parts {
  const w = h * 0.13;
  switch (kind) {
    case 'square':
      return [
        part(box(w * 1.25, h * 0.78, w * 1.25), c, [0, 0, 0]),
        part(box(w * 1.35, h * 0.015, w * 1.35), c, [0, h * 0.78, 0]),
        part(box(w * 0.7, h * 0.16, w * 0.7), c, [0, h * 0.79, 0]),
        part(dome(w * 0.4, 10), top, [0, h * 0.95, 0]),
      ];
    case 'stout':
      return [
        part(cyl(w * 1.25, w * 1.5, h * 0.62, 4), c, [0, 0, 0], Math.PI / 4),
        part(box(w * 1.3, h * 0.17, w * 1.3), c, [0, h * 0.62, 0]),
        part(box(w * 0.9, h * 0.13, w * 0.9), c, [0, h * 0.79, 0]),
        part(dome(w * 0.42, 10), c, [0, h * 0.92, 0]),
      ];
    case 'spiral': {
      const out: Parts = [part(box(w * 1.9, h * 0.5, w * 1.9), c, [0, 0, 0])];
      for (let i = 0; i < 3; i++)
        out.push(
          part(cyl(w * (0.7 - i * 0.16), w * (0.86 - i * 0.16), h * 0.15, 14), c, [
            0,
            h * (0.5 + i * 0.15),
            0,
          ]),
        );
      return out;
    }
    case 'ringed': {
      const out: Parts = [part(cyl(w * 0.42, w * 0.74, h * 0.86, 14), c, [0, 0, 0])];
      for (let i = 1; i < 6; i++) {
        const r = w * (0.74 - 0.32 * (i / 6)) * 1.05;
        out.push(part(cyl(r, r, h * 0.02, 14), i % 2 ? top : C.sand, [0, (h * 0.86 * i) / 6, 0]));
      }
      out.push(part(cyl(w * 0.62, w * 0.5, h * 0.08, 14), c, [0, h * 0.86, 0]));
      out.push(part(cone(w * 0.46, h * 0.07, 14), c, [0, h * 0.94, 0]));
      return out;
    }
    default:
      return [
        part(box(w * 1.1, h * 0.25, w * 1.1), c, [0, 0, 0]),
        part(cyl(w * 0.42, w * 0.5, h * 0.55, 10), c, [0, h * 0.25, 0]),
        part(cyl(w * 0.68, w * 0.5, h * 0.03, 10), c, [0, h * 0.7, 0]),
        part(cone(w * 0.46, h * 0.16, 10), top, [0, h * 0.8, 0]),
      ];
  }
}

export interface Mosque {
  W: number;
  D: number;
  H: number;
  wall?: RGB;
  roof?: RGB;
  dome?: RGB;
  minarets?: readonly { x: number; z: number; h: number; kind: Minaret }[];
  /** Ridge roofs over the prayer hall (Córdoba, Damascus) or a flat one. */
  ridges?: number;
  domes?: number;
  /** A tall arched portal to the court (Persia). */
  iwan?: boolean;
}

/** A congregational mosque: the prayer hall across the back, an arcaded court before it. */
export function mosque(o: Mosque): Parts {
  const out: Parts = [];
  const { W, D, H } = o;
  const wall = o.wall ?? C.cream;
  const hall = D * 0.46;
  const hz = -D / 2 + hall / 2;
  out.push(part(box(W, 0.0025, D), C.court, [0, 0, 0]));
  out.push(part(box(W, H, hall), wall, [0, 0, hz]));
  if (o.ridges)
    for (let i = 0; i < o.ridges; i++)
      out.push(
        part(
          gable(hall, (W / o.ridges) * 0.96, H * 0.32),
          o.roof ?? C.tile,
          [((i + 0.5) / o.ridges - 0.5) * W, H, hz],
          Math.PI / 2,
        ),
      );
  else out.push(part(box(W * 0.985, 0.002, hall * 0.96), C.sand, [0, H, hz]));
  // Arcades round the court.
  const ch = H * 0.82;
  for (const s of [1, -1])
    out.push(part(box(W * 0.1, ch, D - hall), wall, [s * W * 0.45, 0, hall / 2]));
  out.push(part(box(W, ch, D * 0.09), wall, [0, 0, D * 0.455]));
  openings(out, 11, W * 0.78, 0.0026, hz + hall / 2 + 0.0008, W * 0.042, H * 0.6);
  for (const s of [1, -1])
    for (let i = 0; i < 6; i++)
      out.push(
        part(box(0.0016, ch * 0.62, D * 0.045), C.shade, [
          s * (W * 0.4 - 0.0006),
          0.0026,
          hall / 2 - D * 0.27 + i * D * 0.076,
        ]),
      );
  out.push(part(box(W * 0.09, H * 0.62, 0.0016), C.shade, [0, 0, D / 2 + 0.0006]));
  // A fountain in the court.
  out.push(part(cyl(W * 0.035, W * 0.035, 0.005, 8), C.pale, [0, 0.002, hall / 2 - D * 0.06]));
  out.push(part(cyl(W * 0.027, W * 0.027, 0.0055, 8), C.water, [0, 0.002, hall / 2 - D * 0.06]));
  const dr = Math.min(hall * 0.24, W * 0.13);
  const nd = o.domes ?? 1;
  for (let i = 0; i < nd; i++) {
    const x = nd === 1 ? 0 : ((i + 0.5) / nd - 0.5) * W * 0.8;
    const r = nd === 1 ? dr : dr * 0.7;
    out.push(part(cyl(r, r, H * 0.3, 14), wall, [x, H, hz - hall * 0.18]));
    out.push(part(dome(r * 1.04, 16), o.dome ?? wall, [x, H * 1.3, hz - hall * 0.18]));
  }
  if (o.iwan) {
    out.push(part(box(W * 0.26, H * 1.7, D * 0.06), wall, [0, 0, hz + hall / 2]));
    out.push(
      part(box(W * 0.15, H * 1.3, 0.002), o.dome ?? C.turquoise, [0, 0, hz + hall / 2 + D * 0.031]),
    );
  }
  for (const m of o.minarets ?? [])
    out.push(...put(minaret(m.kind, m.h, wall, o.dome ?? wall), m.x * W, 0, m.z * D));
  return out;
}

/** A domed tomb or shrine: a cube, a drum and a dome. */
export function shrine(w: number, wall: RGB, d: RGB, tall = 1): Parts {
  const out: Parts = [
    part(box(w, w * 0.8 * tall, w), wall, [0, 0, 0]),
    part(cyl(w * 0.4, w * 0.42, w * 0.2, 12), wall, [0, w * 0.8 * tall, 0]),
    part(dome(w * 0.42, 16), d, [0, w * tall * 0.8 + w * 0.2, 0]),
    part(cyl(0.0007, 0.0007, w * 0.2, 4), C.gold, [0, w * tall * 0.8 + w * 0.6, 0]),
  ];
  for (const s of [1, -1])
    out.push(part(box(w * 0.28, w * 0.48, 0.0016), C.shade, [0, 0, s * (w / 2 + 0.0006)]));
  return out;
}

/** The Dome of the Rock: an octagon with a great gilded dome. */
export function rockDome(r = 0.034): Parts {
  const out: Parts = [
    part(box(r * 3.6, 0.006, r * 3.6), C.court, [0, 0, 0]),
    part(cyl(r, r, r * 0.62, 8), [120, 146, 150], [0, 0.006, 0], Math.PI / 8),
    part(cyl(r * 1.01, r * 1.01, r * 0.2, 8), C.lime, [0, 0.006, 0], Math.PI / 8),
    part(cyl(r * 0.96, r * 0.99, r * 0.05, 8), C.lead, [0, 0.006 + r * 0.62, 0], Math.PI / 8),
    part(cyl(r * 0.5, r * 0.5, r * 0.34, 20), [110, 140, 146], [0, 0.006 + r * 0.64, 0]),
    part(dome(r * 0.54, 24), C.gold, [0, 0.006 + r * 0.97, 0], 0, [1, 1.12, 1]),
  ];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    out.push(
      part(
        box(r * 0.16, r * 0.34, 0.0014),
        C.shade,
        [Math.sin(a) * r * 0.925, 0.006, Math.cos(a) * r * 0.925],
        a,
      ),
    );
  }
  return out;
}

// ---- temples of South and Southeast Asia ----

/** A northern temple: a curving tower, its porch halls, all on a platform. */
export function nagara(h: number, stone: RGB, halls = 1, minis = false): Parts {
  const w = h * 0.34;
  const base = h * 0.1;
  const out: Parts = [
    part(box(w * (1.9 + halls * 0.9), base, w * 1.7), stone, [w * 0.45 * halls, 0, 0]),
    part(box(w * 1.1, h * 0.2, w * 1.1), stone, [0, base, 0]),
    part(SHIKHARA, stone, [0, base + h * 0.2, 0], Math.PI / 8, [
      w * 0.58,
      (h * 0.68) / 1.5,
      w * 0.58,
    ]),
    part(cyl(w * 0.2, w * 0.2, h * 0.03, 12), stone, [0, h * 0.94, 0]),
    part(cone(w * 0.05, h * 0.07, 6), C.gold, [0, h * 0.97, 0]),
  ];
  if (minis)
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [0.7, 0.7],
      [-0.7, 0.7],
      [0.7, -0.7],
      [-0.7, -0.7],
    ] as const)
      out.push(
        part(SHIKHARA, stone, [a * w * 0.44, base + h * 0.16, b * w * 0.44], 0, [
          w * 0.2,
          (h * 0.36) / 1.5,
          w * 0.2,
        ]),
      );
  for (let i = 0; i < halls; i++) {
    const x = w * (0.95 + i * 0.85);
    const s = 1 - i * 0.18;
    out.push(part(box(w * 0.82, h * 0.2 * s, w * 0.95 * s), stone, [x, base, 0]));
    for (let k = 0; k < 3; k++)
      out.push(
        part(box(w * 0.86 * (1 - k * 0.24), h * 0.045 * s, w * 0.98 * s * (1 - k * 0.24)), stone, [
          x,
          base + h * 0.2 * s + k * h * 0.045 * s,
          0,
        ]),
      );
  }
  out.push(
    part(box(0.002, h * 0.13, w * 0.24), C.shade, [
      w * (0.95 + (halls - 1) * 0.85) + w * 0.42,
      base,
      0,
    ]),
  );
  return out;
}

/** A southern temple tower: straight-sided tiers under a domed crown. */
export function vimana(h: number, stone: RGB, crown: RGB = C.gold): Parts {
  const w = h * 0.5;
  const out: Parts = [
    part(box(w * 1.12, h * 0.04, w * 1.12), stone, [0, 0, 0]),
    part(box(w, h * 0.24, w), stone, [0, h * 0.04, 0]),
  ];
  for (const s of [1, -1])
    openings(out, 5, w * 0.9, h * 0.08, s * (w / 2 + 0.0008), w * 0.07, h * 0.1);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const k = 1 - (i / n) * 0.72;
    const y = h * (0.28 + (i / n) * 0.56);
    out.push(part(box(w * k * 0.96, (h * 0.56) / n, w * k * 0.96), stone, [0, y, 0]));
    out.push(part(box(w * k, (h * 0.14) / n, w * k), i % 2 ? C.sand : stone, [0, y, 0]));
  }
  out.push(part(cyl(w * 0.16, w * 0.13, h * 0.05, 8), stone, [0, h * 0.84, 0]));
  out.push(part(dome(w * 0.19, 12), stone, [0, h * 0.89, 0]));
  out.push(part(cone(w * 0.04, h * 0.05, 6), crown, [0, h * 0.97, 0]));
  return out;
}

/** A gateway tower (gopuram), broad and stepped, with a passage through it. */
export function gopuram(h: number, c: RGB): Parts {
  const w = h * 0.62;
  const d = w * 0.6;
  const out: Parts = [part(box(w, h * 0.28, d), C.sand, [0, 0, 0])];
  for (const s of [1, -1])
    out.push(part(box(w * 0.2, h * 0.2, 0.0016), C.shade, [0, 0, s * (d / 2 + 0.0006)]));
  for (let i = 0; i < 6; i++) {
    const k = 1 - i * 0.095;
    out.push(part(box(w * k * 0.94, h * 0.098, d * k * 0.94), c, [0, h * (0.28 + i * 0.1), 0]));
    out.push(part(box(w * k, h * 0.018, d * k), C.sand, [0, h * (0.28 + i * 0.1), 0]));
  }
  out.push(
    part(
      cyl(d * 0.24, d * 0.24, w * 0.5, 10),
      c,
      [-w * 0.25, h * 0.92, 0],
      0,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  return out;
}

/** A southern temple in its walled court, with a gate tower and a tank. */
export function templeCourt(
  w: number,
  h: number,
  stone: RGB,
  gates: number,
  gateColor: RGB = C.cream,
  crown?: RGB,
): Parts {
  const d = w * 1.35;
  const out: Parts = precinct(w, d, 0.014, C.sand, 0.005, 0.03);
  out.push(part(box(w, 0.002, d), C.court, [0, 0, 0]));
  out.push(...put(vimana(h, stone, crown), 0, 0, -d * 0.16));
  out.push(part(box(h * 0.34, h * 0.2, h * 0.7), stone, [0, 0, -d * 0.16 + h * 0.58]));
  const at: [number, number, number][] = [
    [0, d / 2, 0],
    [0, -d / 2, 0],
    [w / 2, 0, Math.PI / 2],
    [-w / 2, 0, Math.PI / 2],
  ];
  for (const [x, z, r] of at.slice(0, gates))
    out.push(...put(gopuram(h * (gates > 1 ? 0.8 : 0.55), gateColor), x, 0, z, r));
  out.push(part(box(w * 0.24, 0.004, w * 0.24), C.sand, [w * 0.3, 0, d * 0.24]));
  out.push(part(box(w * 0.18, 0.0045, w * 0.18), C.water, [w * 0.3, 0, d * 0.24]));
  return out;
}

/** The straight-sided temple tower of Bodh Gayā with its four corner towers. */
export function mahabodhi(h = 0.17): Parts {
  const w = h * 0.36;
  const out: Parts = [part(box(w * 1.6, h * 0.2, w * 1.6), C.sand, [0, 0, 0])];
  const tower = (x: number, z: number, y: number, tw: number, th: number) => {
    for (let i = 0; i < 7; i++) {
      const k = 1 - i * 0.115;
      out.push(
        part(box(tw * k, th / 7, tw * k), i % 2 ? C.sand : C.cream, [x, y + (i * th) / 7, z]),
      );
    }
    out.push(part(STUPA, C.cream, [x, y + th, z], 0, [tw * 0.16, tw * 0.3, tw * 0.16]));
  };
  tower(0, 0, h * 0.2, w, h * 0.68);
  for (const [a, b] of corners) tower(a * w * 0.6, b * w * 0.6, h * 0.2, w * 0.3, h * 0.22);
  // The old tree behind, inside its railing.
  out.push(part(cyl(0.003, 0.005, 0.02, 6), C.wood, [-w * 1.25, 0, 0]));
  out.push(
    part(new THREE.IcosahedronGeometry(0.02, 1), C.leaf, [-w * 1.25, 0.03, 0], 0, [1.2, 0.8, 1.2]),
  );
  out.push(...put(precinct(0.05, 0.05, 0.006, C.sand, 0.003, 0.01), -w * 1.25, 0, 0));
  return out;
}

export type StupaKind = 'dome' | 'bell' | 'chorten';
export function stupa(r: number, kind: StupaKind, c: RGB, terraces = 2): Parts {
  const out: Parts = [];
  let y = 0;
  for (let i = 0; i < terraces; i++) {
    const k = 1.5 - i * 0.18;
    const h = r * 0.13;
    out.push(
      kind === 'dome'
        ? part(cyl(r * k * 0.86, r * k * 0.86, h, 28), C.sand, [0, y, 0])
        : part(box(r * k * 1.9, h, r * k * 1.9), kind === 'bell' && c === C.gold ? c : C.lime, [
            0,
            y,
            0,
          ]),
    );
    y += h;
  }
  if (kind === 'dome') {
    out.push(part(dome(r, 28), c, [0, y, 0], 0, [1, 0.94, 1]));
    out.push(part(box(r * 0.34, r * 0.2, r * 0.34), c, [0, y + r * 0.92, 0]));
    out.push(part(cone(r * 0.13, r * 0.62, 10), C.sand, [0, y + r * 1.1, 0]));
  } else
    out.push(
      part(
        STUPA,
        c,
        [0, y, 0],
        0,
        kind === 'bell' ? [r, r * 1.35, r] : [r * 0.9, r * 1.1, r * 0.9],
      ),
    );
  return out;
}

/** A tall Javanese temple (candi): stacked tiers set with little bells. */
export function candi(h: number, c: RGB = C.dark): Parts {
  const w = h * 0.4;
  const out: Parts = [
    part(box(w * 1.7, h * 0.12, w * 1.7), c, [0, 0, 0]),
    part(box(w, h * 0.3, w), c, [0, h * 0.12, 0]),
    part(box(w * 0.26, h * 0.2, 0.002), C.shade, [0, h * 0.12, w / 2 + 0.0008]),
    part(box(w * 0.3, h * 0.12, w * 0.5), c, [0, 0, w * 0.95]),
  ];
  for (let i = 0; i < 4; i++) {
    const k = 1.06 - i * 0.24;
    const y = h * (0.42 + i * 0.13);
    out.push(part(box(w * k, h * 0.09, w * k), c, [0, y, 0]));
    for (const [a, b] of corners)
      out.push(
        part(cone(w * 0.075, h * 0.09, 6), c, [a * w * k * 0.44, y + h * 0.09, b * w * k * 0.44]),
      );
  }
  out.push(part(STUPA, c, [0, h * 0.9, 0], 0, [w * 0.13, h * 0.08, w * 0.13]));
  return out;
}

/** A Khmer temple-mountain: terraces, five towers, galleries and a moat. */
export function templeMountain(w: number, steps: number, moat: boolean, towers = 5): Parts {
  const c: RGB = named([146, 138, 118], S.stone);
  const out: Parts = [];
  if (moat) {
    out.push(part(box(w * 1.75, 0.0025, w * 1.6), C.water, [0, 0, 0]));
    out.push(part(box(w * 1.42, 0.004, w * 1.28), C.grass, [0, 0, 0]));
    out.push(part(box(w * 0.07, 0.006, w * 0.85), C.sand, [0, 0, w * 0.75]));
    out.push(...put(precinct(w * 1.32, w * 1.18, 0.011, c, 0.008, 0.02), 0, 0.003, 0));
  }
  const sh = w * 0.09;
  for (let i = 0; i < steps; i++) {
    const k = 1 - (i / steps) * 0.62;
    out.push(part(box(w * k, sh, w * k), c, [0, i * sh, 0]));
    for (const s of [1, -1]) {
      out.push(part(box(w * 0.09, sh, w * 0.05), C.sand, [0, i * sh, s * w * k * 0.52]));
      out.push(part(box(w * 0.05, sh, w * 0.09), C.sand, [s * w * k * 0.52, i * sh, 0]));
    }
  }
  const top = steps * sh;
  const k = 1 - ((steps - 1) / steps) * 0.62;
  out.push(part(PRANG, c, [0, top, 0], 0, [w * 0.095, w * 0.26, w * 0.095]));
  if (towers >= 5)
    for (const [a, b] of corners)
      out.push(
        part(PRANG, c, [a * w * k * 0.36, top, b * w * k * 0.36], 0, [
          w * 0.062,
          w * 0.17,
          w * 0.062,
        ]),
      );
  return out;
}

/** Pillared steps along a river: broad stairs down to the water. */
export function ghats(w: number): Parts {
  const out: Parts = [];
  for (let i = 0; i < 6; i++)
    out.push(part(box(w, 0.003 * (6 - i), 0.007), C.sand, [0, 0, i * 0.007]));
  for (let i = 0; i < 4; i++) {
    const x = ((i + 0.5) / 4 - 0.5) * w;
    out.push(part(cyl(0.005, 0.006, 0.02, 8), C.red, [x, 0, 0.012]));
    out.push(part(cone(0.007, 0.007, 8), C.sand, [x, 0.02, 0.012]));
  }
  return out;
}

// ---- East Asia and Tibet ----

/** A pagoda of many roofs: `sides` 4 or 8; brick, stone or timber. */
export function pagoda(o: {
  h: number;
  tiers: number;
  sides: 4 | 8;
  w: number;
  wall: RGB;
  roof: RGB;
  taper?: number;
  eave?: number;
  mast?: number;
}): Parts {
  const out: Parts = [];
  const turn = o.sides === 4 ? Math.PI / 4 : Math.PI / 8;
  const rr = o.sides === 4 ? Math.SQRT1_2 : 0.54;
  const th = o.h / o.tiers;
  out.push(part(cyl(o.w * rr * 1.5, o.w * rr * 1.6, th * 0.22, o.sides), C.stone, [0, 0, 0], turn));
  for (let i = 0; i < o.tiers; i++) {
    const k = 1 - (i / o.tiers) * (o.taper ?? 0.4);
    const y = th * 0.22 + i * th;
    const e = o.eave ?? 1.5;
    out.push(part(cyl(o.w * rr * k, o.w * rr * k, th * 0.72, o.sides), o.wall, [0, y, 0], turn));
    out.push(
      part(
        cyl(o.w * rr * k * 0.9, o.w * rr * k * e, th * 0.3, o.sides),
        o.roof,
        [0, y + th * 0.68, 0],
        turn,
      ),
    );
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * Math.PI * 2;
      const r = o.w * k * (o.sides === 4 ? 0.5 : 0.5);
      out.push(
        part(
          box(o.w * k * 0.2, th * 0.4, 0.0014),
          C.shade,
          [Math.sin(a) * r, y + th * 0.1, Math.cos(a) * r],
          a,
        ),
      );
    }
  }
  const top = th * 0.22 + o.tiers * th;
  out.push(part(cone(o.w * rr * 0.62, th * 0.5, o.sides), o.roof, [0, top, 0], turn));
  out.push(part(cyl(0.0008, 0.0014, o.h * (o.mast ?? 0.14), 6), C.gold, [0, top + th * 0.4, 0]));
  return out;
}

/** An East Asian hall on terraces, one or two roofs high. */
export function hall(
  w: number,
  d: number,
  o: { roof: RGB; wood?: RGB; terraces?: number; double?: boolean; h?: number },
): Parts {
  const out: Parts = [];
  const wood = o.wood ?? C.lacquer;
  const h = o.h ?? d * 0.42;
  let y = 0;
  for (let i = 0; i < (o.terraces ?? 1); i++) {
    out.push(part(box(w * (1.34 - i * 0.1), 0.006, d * (1.7 - i * 0.18)), C.pale, [0, y, 0]));
    y += 0.006;
  }
  out.push(part(box(w * 0.24, y, d * 0.4), C.pale, [0, 0, d * 0.95]));
  out.push(part(box(w, h, d), C.lime, [0, y, 0]));
  const cols = Math.max(4, Math.round(w / 0.012));
  for (let i = 0; i <= cols; i++)
    for (const s of [1, -1])
      out.push(
        part(cyl(0.0014, 0.0014, h, 5), wood, [(i / cols - 0.5) * w * 1.04, y, s * d * 0.56]),
      );
  y += h;
  if (o.double) {
    out.push(squareSkirt(w * 1.24, d * 1.36, w * 0.84, d * 0.8, h * 0.36, o.roof, y));
    y += h * 0.36;
    out.push(part(box(w * 0.8, h * 0.4, d * 0.74), wood, [0, y - h * 0.06, 0]));
    y += h * 0.32;
    out.push(part(eaveRoof(w * 0.98, d * 1.02, h * 0.8), o.roof, [0, y, 0]));
  } else out.push(part(eaveRoof(w * 1.18, d * 1.3, h * 0.95), o.roof, [0, y, 0]));
  return out;
}

/** A sloping skirt roof round a building: from w × d at the eaves in to iw × id. */
function squareSkirt(
  w: number,
  d: number,
  iw: number,
  id: number,
  h: number,
  c: RGB,
  y: number,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2, 1, 4, 1, true);
  g.rotateY(Math.PI / 4);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const top = p.getY(i) > 0;
    p.setX(i, Math.sign(p.getX(i)) * 0.5 * (top ? iw : w));
    p.setZ(i, Math.sign(p.getZ(i)) * 0.5 * (top ? id : d));
    p.setY(i, top ? h : 0);
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return part(flat, c, [0, y, 0]);
}

/** A shrine gate of two posts and a double lintel. */
export function torii(h: number): Parts {
  const c = C.lacquer;
  return [
    part(cyl(h * 0.04, h * 0.05, h, 7), c, [-h * 0.42, 0, 0]),
    part(cyl(h * 0.04, h * 0.05, h, 7), c, [h * 0.42, 0, 0]),
    part(box(h * 1.3, h * 0.08, h * 0.1), c, [0, h, 0]),
    part(box(h * 1.0, h * 0.06, h * 0.06), c, [0, h * 0.76, 0]),
  ];
}

/** A Tibetan temple: sloping white walls, a red upper band and golden roofs. */
export function gompa(w: number, h: number, golden = 2): Parts {
  const white: RGB = C.lime;
  const red: RGB = [126, 48, 40];
  const out: Parts = [
    part(cyl(w * 0.66, w * 0.72, h * 0.62, 4), white, [0, 0, 0], Math.PI / 4),
    part(box(w * 0.94, h * 0.14, w * 0.94), red, [0, h * 0.62, 0]),
    part(box(w * 0.6, h * 0.2, w * 0.6), white, [0, h * 0.7, 0]),
    part(box(w * 0.62, h * 0.06, w * 0.62), red, [0, h * 0.9, 0]),
  ];
  openings(out, 6, w * 0.8, h * 0.3, w * 0.485, w * 0.05, h * 0.12);
  openings(out, 6, w * 0.8, h * 0.08, w * 0.5, w * 0.05, h * 0.12);
  out.push(part(eaveRoof(w * 0.5, w * 0.42, h * 0.2), C.gold, [0, h * 0.96, 0]));
  if (golden > 1)
    for (const [a, b] of corners)
      out.push(
        part(eaveRoof(w * 0.2, w * 0.18, h * 0.12), C.gold, [a * w * 0.38, h * 0.76, b * w * 0.38]),
      );
  return out;
}

// ---- the Americas, Africa and Oceania ----

/** A stepped pyramid; `stairs` on one side or four, with or without a temple. */
export function pyramid(o: {
  w: number;
  h: number;
  steps: number;
  c: RGB;
  stairs?: 1 | 4;
  temple?: RGB | null;
  roof?: RGB;
  top?: number;
  d?: number;
}): Parts {
  const out: Parts = [];
  const top = o.top ?? 0.34;
  const d = o.d ?? 1;
  const sh = o.h / o.steps;
  for (let i = 0; i < o.steps; i++) {
    const k = 1 - (i / o.steps) * (1 - top);
    const step = new THREE.CylinderGeometry((k - 0.035) * Math.SQRT1_2, k * Math.SQRT1_2, sh, 4);
    step.rotateY(Math.PI / 4);
    step.translate(0, sh / 2, 0);
    step.scale(o.w, 1, o.w * d);
    out.push(part(step, o.c, [0, i * sh, 0]));
  }
  const flight = (rot: number, half: number) => {
    // A stair up the middle of a side: steps standing one behind the other, without gaps.
    const n = 8;
    const run = (half * (1 - top)) / n;
    for (let i = 0; i < n; i++)
      out.push(
        ...put(
          [
            part(box(o.w * 0.17, (o.h * (i + 1)) / n, run * 1.25), o.temple ?? o.c, [
              0,
              0,
              half - run * (i + 0.5) + 0.0045,
            ]),
          ],
          0,
          0,
          0,
          rot,
        ),
      );
  };
  flight(0, (o.w * d) / 2);
  if (o.stairs === 4)
    for (const r of [1, 2, 3]) flight((r * Math.PI) / 2, r === 2 ? (o.w * d) / 2 : o.w / 2);
  if (o.temple) {
    const tw = o.w * top * 0.72;
    out.push(part(box(tw, tw * 0.55, tw * 0.75), o.temple, [0, o.h, 0]));
    out.push(part(box(tw * 0.24, tw * 0.36, 0.0018), C.shade, [0, o.h, tw * 0.376]));
    out.push(
      o.roof === C.thatch
        ? part(hip(tw * 1.16, tw * 0.94, tw * 0.55), C.thatch, [0, o.h + tw * 0.55, 0])
        : part(box(tw * 0.8, tw * 0.4, tw * 0.2), o.temple, [0, o.h + tw * 0.55, 0]),
    );
  }
  return out;
}

/** A great curved wall of dry stone with a conical tower inside. */
export function stoneEnclosure(r = 0.085): Parts {
  const out: Parts = [];
  const c: RGB = named([150, 142, 126], S.stone);
  const wall = (rad: number, from: number, to: number, h: number, cx = 0) => {
    const n = Math.max(8, Math.round((rad * (to - from)) / 0.014));
    for (let i = 0; i < n; i++) {
      const a = from + ((i + 0.5) / n) * (to - from);
      const len = ((rad * (to - from)) / n) * 1.12;
      out.push(
        part(
          box(len, h, 0.009),
          c,
          [cx + Math.cos(a) * rad, 0, Math.sin(a) * rad * 0.8],
          -Math.atan2(Math.cos(a) * 0.8, -Math.sin(a)),
        ),
      );
    }
  };
  wall(r, 0.5, 6.05, 0.034);
  wall(r * 0.68, 3.4, 6.0, 0.024);
  out.push(part(cyl(r * 0.07, r * 0.15, 0.055, 14), c, [r * 0.55, 0, -r * 0.34]));
  for (const [x, z] of [
    [-0.35, 0.2],
    [0, 0.42],
    [-0.1, -0.15],
    [0.3, 0.12],
  ] as const) {
    out.push(part(cyl(0.013, 0.013, 0.012, 9), C.mud, [x * r, 0, z * r]));
    out.push(part(cone(0.018, 0.015, 9), C.thatch, [x * r, 0.012, z * r]));
  }
  return out;
}

/** An earthen platform mound with ramps and a timber temple on top. */
export function mound(w: number, h: number, terraces: number, temple = true): Parts {
  const out: Parts = [];
  for (let i = 0; i < terraces; i++) {
    const k = 1 - i * 0.24;
    const g = new THREE.CylinderGeometry(
      (k - 0.12) * Math.SQRT1_2,
      k * Math.SQRT1_2,
      h / terraces,
      4,
    );
    g.rotateY(Math.PI / 4);
    g.translate(0, h / terraces / 2, 0);
    g.scale(w, 1, w * 0.84);
    out.push(part(g, i % 2 ? [116, 126, 72] : C.grass, [0, (i * h) / terraces, -i * w * 0.03]));
  }
  out.push(part(box(w * 0.12, h * 0.96, w * 0.1), C.earth, [0, 0, w * 0.3], 0, [1, 0.6, 1]));
  if (temple) {
    out.push(part(box(w * 0.2, 0.014, w * 0.13), C.mud, [0, h, -w * 0.06]));
    out.push(part(hip(w * 0.25, w * 0.18, 0.024), C.thatch, [0, h + 0.014, -w * 0.06]));
  }
  return out;
}

/** A great house of the desert: a D of stepped rooms round a plaza with sunken round chambers. */
export function greatHouse(r = 0.085): Parts {
  const c: RGB = named([188, 156, 112], S.stone);
  const out: Parts = [part(cyl(r, r, 0.002, 24), C.earth, [0, 0, 0])];
  const n = 17;
  for (let ring = 0; ring < 3; ring++)
    for (let i = 0; i < n; i++) {
      const a = Math.PI + ((i + 0.5) / n) * Math.PI;
      const rad = r * (1 - ring * 0.15);
      const h = 0.034 - ring * 0.01 - ((i * 7) % 5) * 0.0012;
      out.push(
        part(
          box(((rad * Math.PI) / n) * 1.05, h, r * 0.15),
          c,
          [Math.cos(a) * rad, 0, Math.sin(a) * rad],
          -a + Math.PI / 2,
        ),
      );
      if (ring === 0 && i % 2 === 0)
        out.push(
          part(
            box(0.003, 0.004, r * 0.155),
            C.shade,
            [Math.cos(a) * rad, h * 0.6, Math.sin(a) * rad],
            -a + Math.PI / 2,
          ),
        );
    }
  out.push(part(box(r * 2.1, 0.012, r * 0.1), c, [0, 0, r * 0.05]));
  for (const [x, z, k] of [
    [-0.32, -0.28, 0.17],
    [0.3, -0.32, 0.14],
    [0.02, -0.5, 0.1],
    [0.5, -0.12, 0.09],
  ] as const) {
    out.push(part(cyl(r * k, r * k, 0.006, 16), c, [x * r, 0, z * r]));
    out.push(part(cyl(r * k * 0.82, r * k * 0.82, 0.0064, 16), [104, 82, 58], [x * r, 0, z * r]));
  }
  return out;
}

/** A Polynesian marae: a paved court, a long stone platform and upright stones. */
export function marae(w = 0.14): Parts {
  const c: RGB = named([112, 108, 100], S.stone);
  const out: Parts = [
    part(box(w, 0.003, w * 0.62), [176, 160, 128], [0, 0, 0]),
    part(box(w * 0.86, 0.016, w * 0.12), c, [0, 0, -w * 0.25]),
    part(box(w * 0.78, 0.008, w * 0.08), c, [0, 0.016, -w * 0.25]),
  ];
  for (let i = 0; i < 9; i++)
    out.push(
      part(box(0.006, 0.014 + (i % 3) * 0.005, 0.003), c, [
        (i / 8 - 0.5) * w * 0.8,
        0,
        -w * 0.12 + (i % 2) * w * 0.05,
      ]),
    );
  for (const s of [1, -1]) {
    out.push(part(box(w * 0.14, 0.012, w * 0.1), C.wood, [s * w * 0.38, 0, w * 0.42]));
    out.push(part(gable(w * 0.17, w * 0.15, 0.022), C.thatch, [s * w * 0.38, 0.012, w * 0.42]));
  }
  return out;
}

/** What a hill made here tells of itself: how bare each corner is (null: all rock), and its rock. */
export interface Hill {
  bare: Float32Array | null;
  rock: readonly [number, number, number];
}

/** A mountain or great rock, its foot in the ground: `foot` colours the lower slopes. */
export function peak(
  r: number,
  h: number,
  seed: number,
  o: { rock: RGB; foot?: RGB; flat?: number },
): Parts {
  const seg = 26;
  const rows = 8;
  const pos: number[] = [];
  const at = (i: number, j: number): [number, number, number] => {
    const a = ((i + (j % 2) * 0.35) / seg) * Math.PI * 2;
    const u = j / rows;
    // The outline: broad ridges running down from the top, finer ones between them.
    const ridge = 0.5 + 0.5 * Math.sin(a * 3 + seed + Math.sin(a * 2 + seed) * 0.8);
    const fine = Math.sin(a * 8 + seed * 2.3 + u * 2) * 0.5 + 0.5;
    const flat = o.flat ?? 0.05;
    const slope = o.flat ? 1 - u * (1 - flat) : (1 - u) ** 1.35 * (1 - flat) + flat;
    // (rough ground: a fixed scatter over the whole surface)
    const rough = Math.sin(i * 12.9898 + j * 78.233 + seed * 3.7) * 43758.5453;
    const k =
      0.84 +
      0.18 * ridge * (1 - u * 0.4) +
      0.07 * fine * (1 - u) +
      0.09 * (rough - Math.floor(rough));
    const y =
      h * u * (0.93 + 0.07 * Math.sin(a * 2 + seed)) - h * 0.1 * (1 - ridge) * u * (1 - u) * 3;
    return [Math.cos(a) * r * slope * k, y - 0.004, Math.sin(a) * r * slope * k];
  };
  for (let j = 0; j <= rows; j++) for (let i = 0; i < seg; i++) pos.push(...at(i, j));
  pos.push(0, h * 1.02 - 0.004, 0);
  const idx: number[] = [];
  for (let i = 0; i < seg; i++) {
    const n = (i + 1) % seg;
    for (let j = 0; j < rows; j++) {
      const [a, b, c, d] = [j * seg + i, j * seg + n, (j + 1) * seg + i, (j + 1) * seg + n];
      idx.push(b, a, c, b, c, d);
    }
    idx.push((rows + 1) * seg, rows * seg + n, rows * seg + i);
  }
  const whole = new THREE.BufferGeometry();
  whole.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  whole.setIndex(idx);
  whole.computeVertexNormals();
  const g = whole.toNonIndexed();
  const m = part(g, o.rock, [0, 0, 0]);
  let bare: Float32Array | null = null;
  if (o.foot) {
    // Grass and woods on the lower and gentler slopes, bare rock above.
    const p = m.getAttribute('position');
    const n = m.getAttribute('normal');
    const col = m.getAttribute('color');
    const f = lin(o.foot);
    bare = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const u = Math.max(0, Math.min(1, (p.getY(i) / h - 0.3) * 2.2 + (0.72 - n.getY(i)) * 1.1));
      bare[i] = u;
      col.setXYZ(
        i,
        f[0] * (1 - u) + col.getX(i) * u,
        f[1] * (1 - u) + col.getY(i) * u,
        f[2] * (1 - u) + col.getZ(i) * u,
      );
    }
  }
  // Bare land: no photograph, no rows of tiles.
  const srf = m.getAttribute('surf') as THREE.BufferAttribute;
  (srf.array as Float32Array).fill(S.land);
  // Where it is set down it is laid over the land there (`layHill` in settlements.ts).
  const hill: Hill = { bare: o.foot ? bare : null, rock: lin(o.rock) };
  m.userData['hill'] = hill;
  return [m];
}

/** A ring of tall trees round an open place: a sacred grove. */
export function grove(r: number, n: number, seed: number): Parts {
  const out: Parts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(seed + i * 5) * 0.2;
    const d = r * (0.8 + 0.25 * Math.abs(Math.sin(seed * 3 + i * 7)));
    const s = 0.016 + 0.007 * Math.abs(Math.sin(i * 11 + seed));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    out.push(part(cyl(0.0018, 0.003, 0.02, 5), C.wood, [x, 0, z]));
    out.push(
      part(
        new THREE.IcosahedronGeometry(s, 1),
        i % 3 ? C.leaf : [82, 108, 54],
        [x, 0.026, z],
        i,
        [1, 0.85, 1],
      ),
    );
  }
  return out;
}

/** Old burial mounds in a row. */
export function barrows(n: number, r: number): Parts {
  return Array.from({ length: n }, (_, i) =>
    part(
      dome(r * (1 - Math.abs(i - (n - 1) / 2) * 0.12), 16),
      C.grass,
      [(i - (n - 1) / 2) * r * 2, 0, 0],
      0,
      [1, 0.6, 1],
    ),
  );
}

/** A great smooth pyramid of Egypt. */
export function gizaPyramid(w: number): Parts {
  return [
    part(hip(w, w, w * 0.64), named([206, 176, 124], S.stone), [0, 0, 0]),
    part(hip(w * 0.22, w * 0.22, w * 0.142), C.lime, [0, w * 0.5, 0]),
  ];
}

/** A cliff of caves with wooden galleries. */
export function caveCliff(w = 0.2): Parts {
  const c: RGB = named([196, 160, 112], S.mud);
  const out: Parts = [];
  for (let i = 0; i < 9; i++)
    out.push(
      part(
        box(w / 8, 0.046 + ((i * 5) % 4) * 0.004, 0.05 + ((i * 3) % 3) * 0.006),
        c,
        [(i / 8 - 0.5) * w, 0, -0.02],
        (i % 3) * 0.04 - 0.04,
      ),
    );
  for (let row = 0; row < 3; row++) {
    openings(out, 13 - row, w * 0.92, 0.004 + row * 0.014, 0.0135, 0.006, 0.008);
    if (row) out.push(part(box(w * 0.9, 0.0014, 0.007), C.wood, [0, 0.002 + row * 0.014, 0.015]));
  }
  for (let i = 0; i < 4; i++) {
    out.push(part(box(0.034 - i * 0.004, 0.012, 0.012), C.lacquer, [0, i * 0.016, 0.018]));
    out.push(
      part(eaveRoof(0.044 - i * 0.004, 0.022, 0.005), C.greyTile, [0, 0.012 + i * 0.016, 0.018]),
    );
  }
  return out;
}
