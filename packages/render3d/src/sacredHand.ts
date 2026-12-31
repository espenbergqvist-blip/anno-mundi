/**
 * The iconic religious buildings that no kit draws well enough, each made by hand (display only).
 * `sacredPlaces.ts` names them as `@name`.
 */
import type * as THREE from 'three';
import { box, cone, cyl, dome, eaveRoof, gable, hip, part, PRANG } from './geometry.ts';
import type { RGB } from './geometry.ts';
import {
  C,
  candi,
  caveCliff,
  church,
  hagiaSophia,
  hall,
  minaret,
  mosque,
  mound,
  nagara,
  pagoda,
  peak,
  precinct,
  put,
  rockDome,
  rotunda,
  shrine,
  stupa,
  templeCourt,
  torii,
  vimana,
  type Parts,
} from './landmarkKits.ts';

const join = (...p: Parts[]): Parts => p.flat();
const TAU = Math.PI * 2;
const RUST: RGB = [150, 84, 62];

/**
 * Old St Peter's, the basilica of Constantine: five aisles under a long tiled roof, a transept, the
 * great arcaded forecourt with its fountain, the bell tower at its corner, the two round tombs and
 * the obelisk on its southern side. The dome came only after 1506.
 */
function peter(): Parts {
  const wall: RGB = C.cream;
  const out = church({ L: 0.17, W: 0.092, H: 0.05, towers: 'none', transept: true, wall });
  // The high front of the nave, painted and gilded, with its rows of windows.
  out.push(
    part(box(0.004, 0.058, 0.044), wall, [0.086, 0, 0]),
    part(gable(0.005, 0.05, 0.013), C.tile, [0.086, 0.058, 0], 0),
    part(box(0.0012, 0.014, 0.034), C.gold, [0.0886, 0.041, 0]),
  );
  for (const y of [0.02, 0.031])
    for (const z of [-0.012, 0, 0.012])
      out.push(part(box(0.0014, 0.007, 0.005), C.shade, [0.0888, y, z]));
  // The forecourt: covered walks on four sides, the fountain under its canopy.
  const [x0, w, d] = [0.142, 0.1, 0.098];
  out.push(part(box(w, 0.002, d), C.court, [x0, 0, 0]));
  for (const s of [1, -1]) {
    out.push(part(box(w, 0.018, 0.013), wall, [x0, 0, s * (d / 2 - 0.0065)]));
    out.push(part(gable(w, 0.017, 0.006), C.tile, [x0, 0.018, s * (d / 2 - 0.0065)]));
    for (let i = 0; i < 9; i++)
      out.push(
        part(box(0.0056, 0.012, 0.0014), C.shade, [
          x0 + (i / 8 - 0.5) * w * 0.78,
          0.002,
          s * (d / 2 - 0.0136),
        ]),
      );
  }
  out.push(
    part(box(0.016, 0.026, d), wall, [x0 + w / 2, 0, 0]),
    part(gable(d, 0.021, 0.008), C.tile, [x0 + w / 2, 0.026, 0], Math.PI / 2),
  );
  for (const z of [-0.026, -0.0085, 0.0085, 0.026])
    out.push(part(box(0.0014, 0.015, 0.008), C.shade, [x0 + w / 2 + 0.0085, 0, z]));
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    out.push(part(cyl(0.001, 0.0012, 0.013, 6), C.red, [x0 + a * 0.006, 0.002, b * 0.006]));
  out.push(
    part(hip(0.018, 0.018, 0.006), C.gold, [x0, 0.015, 0]),
    part(cyl(0.009, 0.009, 0.004, 12), C.water, [x0, 0.001, 0]),
  );
  // The bell tower, with its arcaded storeys.
  const [bx, bz] = [x0 + w / 2 - 0.004, -d / 2 - 0.008];
  out.push(part(box(0.021, 0.086, 0.021), C.brick, [bx, 0, bz]));
  for (let i = 1; i < 6; i++) {
    out.push(part(box(0.0226, 0.0016, 0.0226), C.lime, [bx, i * 0.0155, bz]));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      out.push(
        part(
          box(0.011, 0.008, 0.0014),
          C.shade,
          [bx + Math.sin(a) * 0.0105, i * 0.0155 - 0.0105, bz + Math.cos(a) * 0.0105],
          a,
        ),
      );
    }
  }
  out.push(part(hip(0.0245, 0.0245, 0.013), C.tile, [bx, 0.086, bz]));
  // The round tombs and the obelisk of the old racecourse.
  for (const x of [-0.052, -0.012])
    out.push(
      part(cyl(0.0165, 0.0165, 0.021, 16), C.brick, [x, 0, 0.064]),
      part(dome(0.0168, 16), C.tile, [x, 0.021, 0.064], 0, [1, 0.62, 1]),
    );
  out.push(
    part(box(0.007, 0.006, 0.007), C.pale, [0.03, 0, 0.07]),
    part(cyl(0.0014, 0.0028, 0.044, 4), C.red, [0.03, 0.006, 0.07], Math.PI / 4),
  );
  // (It was the largest church of the West: it has to hold its own beside the Colosseum.)
  return put(out, -0.052, 0, 0, 0, 1.3);
}

const columns = (
  out: Parts,
  n: number,
  w: number,
  z: number,
  y: number,
  h: number,
  c: RGB,
  r = 0.0016,
): void => {
  for (let i = 0; i < n; i++)
    out.push(part(cyl(r * 0.85, r, h, 8), c, [(i / (n - 1) - 0.5) * w, y, z]));
};

/** Syracuse: the temple of Athena, its columns walled up into a church. */
function doric(): Parts {
  const out: Parts = [
    part(box(0.12, 0.005, 0.056), C.pale),
    part(box(0.112, 0.024, 0.046), C.sand, [0, 0.005, 0]),
    part(box(0.112, 0.012, 0.024), C.sand, [0, 0.029, 0]),
    part(gable(0.114, 0.029, 0.01), C.tile, [0, 0.041, 0]),
    part(box(0.114, 0.003, 0.05), C.pale, [0, 0.027, 0]),
    part(box(0.0016, 0.013, 0.009), C.shade, [0.0566, 0.005, 0]),
  ];
  for (const s of [1, -1]) columns(out, 13, 0.108, s * 0.0238, 0.005, 0.022, C.lime, 0.0028);
  return out;
}

/** Kirkjubøur: a cathedral that never got its roof. */
const roofless = (): Parts => {
  const out = precinct(0.034, 0.09, 0.024, C.stone, 0.005, 0.01);
  put(out, 0, 0, 0, Math.PI / 2);
  for (const s of [1, -1])
    for (let i = 0; i < 5; i++)
      out.push(part(box(0.004, 0.013, 0.0056), C.shade, [(i / 4 - 0.5) * 0.066, 0.006, s * 0.017]));
  out.push(
    ...put(
      church({ L: 0.04, W: 0.022, H: 0.014, towers: 'none', wall: C.lime, roof: C.wood }),
      0,
      0,
      0.045,
    ),
  );
  return out;
};

/** Dijon: the pilgrim church with the three-storeyed rotunda behind its choir. */
const benigne = (): Parts =>
  join(
    put(
      church({ L: 0.11, W: 0.052, H: 0.04, towers: 'west2', transept: true, roof: C.slate }),
      0.03,
      0,
      0,
    ),
    [
      part(cyl(0.026, 0.026, 0.03, 20), C.pale, [-0.05, 0, 0]),
      part(cone(0.028, 0.009, 20), C.slate, [-0.05, 0.03, 0]),
      part(cyl(0.014, 0.014, 0.046, 16), C.pale, [-0.05, 0, 0]),
      part(cone(0.0155, 0.013, 16), C.slate, [-0.05, 0.046, 0]),
    ],
  );

/** Mont Saint-Michel: the abbey church on the top of its rock in the sea. */
const michel = (): Parts =>
  join(
    peak(0.074, 0.062, 6, { rock: C.rock, foot: C.leaf, flat: 0.34 }),
    put(
      church({
        L: 0.055,
        W: 0.024,
        H: 0.022,
        towers: 'cross',
        spire: 'cone',
        transept: true,
        wall: C.stone,
        roof: C.slate,
      }),
      0,
      0.058,
      0,
    ),
    [
      part(box(0.05, 0.034, 0.018), C.stone, [0, 0.03, -0.02]),
      part(box(0.044, 0.028, 0.016), C.stone, [0.004, 0.032, 0.02]),
      part(gable(0.05, 0.02, 0.009), C.slate, [0, 0.064, -0.02]),
    ],
    Array.from({ length: 9 }, (_, i) => {
      const a = 0.3 + i * 0.26;
      return [
        part(
          box(0.011, 0.012, 0.009),
          C.pale,
          [Math.cos(a) * 0.061, 0.004, Math.sin(a) * 0.061],
          -a,
        ),
        part(
          gable(0.012, 0.011, 0.007),
          C.slate,
          [Math.cos(a) * 0.061, 0.016, Math.sin(a) * 0.061],
          -a,
        ),
      ];
    }).flat(),
    // Its walls at the foot, in the tide.
    Array.from({ length: 22 }, (_, i) =>
      part(
        box(0.0225, 0.011, 0.004),
        C.stone,
        [Math.cos((i / 22) * TAU) * 0.075, 0, Math.sin((i / 22) * TAU) * 0.075],
        -(i / 22) * TAU + Math.PI / 2,
      ),
    ),
  );

/** Florence before the dome: the marble nave, the open drum and Giotto's bell tower. */
function florenceNoDome(): Parts {
  const out = church({
    L: 0.15,
    W: 0.076,
    H: 0.06,
    gothic: false,
    towers: 'none',
    transept: true,
    wall: C.lime,
    roof: C.tile,
  });
  out.push(part(cyl(0.033, 0.034, 0.075, 8), C.lime, [-0.05, 0, 0], Math.PI / 8));
  out.push(part(cyl(0.027, 0.027, 0.0756, 8), C.shade, [-0.05, 0, 0], Math.PI / 8));
  out.push(
    part(box(0.0014, 0.02, 0.002), C.wood, [-0.03, 0.075, 0]),
    part(box(0.026, 0.0016, 0.002), C.wood, [-0.04, 0.092, 0]),
  );
  const [x, z] = [0.062, 0.052];
  out.push(part(box(0.019, 0.112, 0.019), C.lime, [x, 0, z]));
  for (let i = 1; i < 6; i++) {
    out.push(
      part(box(0.0204, 0.002, 0.0204), i % 2 ? C.greenTile : [206, 156, 140], [x, i * 0.0215, z]),
    );
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      out.push(
        part(
          box(0.007, 0.011, 0.0014),
          C.shade,
          [x + Math.sin(a) * 0.0095, i * 0.0215 - 0.014, z + Math.cos(a) * 0.0095],
          a,
        ),
      );
    }
  }
  out.push(part(box(0.023, 0.004, 0.023), C.lime, [x, 0.112, z]));
  return out;
}

// ---- the Islamic world ----

/** The basilica of Constantine and the round church over the tomb (until 1009). */
const sepulchre1 = (): Parts =>
  join(
    put(rotunda(0.027, C.lead), -0.045, 0, 0, Math.PI / 2),
    put(
      church({ L: 0.06, W: 0.044, H: 0.03, towers: 'none', wall: C.sand, atrium: false }),
      0.036,
      0,
      0,
    ),
  );
/** The crusaders' church: the rotunda, the domed choir and the square bell tower. */
function sepulchre3(): Parts {
  const out: Parts = [
    part(cyl(0.029, 0.029, 0.034, 24), C.sand, [-0.034, 0, 0]),
    part(cyl(0.0085, 0.03, 0.017, 24), C.lead, [-0.034, 0.034, 0]),
    part(cyl(0.0075, 0.0075, 0.0172, 16), C.shade, [-0.034, 0.034, 0]),
  ];
  out.push(
    ...put(
      church({
        L: 0.056,
        W: 0.042,
        H: 0.03,
        towers: 'none',
        transept: true,
        wall: C.sand,
        roof: C.sand,
      }),
      0.024,
      0,
      0,
    ),
  );
  out.push(
    part(cyl(0.0115, 0.0115, 0.011, 16), C.sand, [0.012, 0.03, 0]),
    part(dome(0.012, 16), C.sand, [0.012, 0.041, 0]),
  );
  out.push(
    part(box(0.018, 0.058, 0.018), C.sand, [-0.012, 0, 0.034]),
    part(hip(0.02, 0.02, 0.008), C.lead, [-0.012, 0.058, 0.034]),
  );
  for (const x of [0.012, 0.026])
    out.push(part(box(0.0085, 0.017, 0.0016), C.shade, [x, 0, 0.034]));
  out.push(part(box(0.03, 0.024, 0.006), C.sand, [0.019, 0, 0.03]));
  return out;
}

/** Medina: the hall round its court, slender towers at the corners; from 1279 a dome over the tomb. */
const medina = (domeToo: boolean) => (): Parts => {
  const out = mosque({
    W: 0.13,
    D: 0.15,
    H: 0.02,
    domes: 0,
    wall: C.cream,
    minarets: [
      { x: -0.47, z: -0.47, h: 0.08, kind: 'square' },
      { x: 0.47, z: -0.47, h: 0.08, kind: 'square' },
      { x: -0.47, z: 0.47, h: 0.08, kind: 'square' },
    ],
  });
  if (domeToo)
    out.push(
      part(box(0.024, 0.012, 0.024), C.cream, [0.046, 0.02, -0.05]),
      part(cyl(0.0115, 0.012, 0.007, 14), C.cream, [0.046, 0.032, -0.05]),
      part(dome(0.0125, 18), C.lead, [0.046, 0.039, -0.05], 0, [1, 1.2, 1]),
      part(cyl(0.0006, 0.0006, 0.007, 4), C.gold, [0.046, 0.053, -0.05]),
    );
  return out;
};

const mansur = (): Parts =>
  mosque({
    W: 0.17,
    D: 0.15,
    H: 0.028,
    domes: 1,
    wall: C.brick,
    dome: C.brick,
    minarets: [{ x: 0.4, z: 0.6, h: 0.13, kind: 'ringed' }],
  });

/** Tabriz: the great vault of Ali Shah, a cliff of brick, its court and pool. */
const arg = (): Parts => {
  const out: Parts = [part(box(0.13, 0.0024, 0.1), C.court, [0, 0, 0.03])];
  for (const s of [1, -1]) out.push(part(box(0.018, 0.085, 0.05), C.brick, [s * 0.032, 0, -0.03]));
  out.push(
    part(box(0.05, 0.085, 0.018), C.brick, [0, 0, -0.046]),
    part(cyl(0.0236, 0.0236, 0.04, 16), C.brick, [0, 0.062, -0.034], 0, [1, 1, 1], Math.PI / 2),
    part(box(0.03, 0.002, 0.03), C.water, [0, 0.0014, 0.04]),
  );
  for (const y of [0.02, 0.04, 0.06])
    for (const s of [1, -1])
      out.push(part(box(0.008, 0.012, 0.0016), C.shade, [s * 0.032, y, -0.0044]));
  out.push(...put(precinct(0.13, 0.08, 0.018, C.brick, 0.008), 0, 0, 0.04));
  return out;
};

/** Akhlat: the domed drum tombs among tall carved headstones. */
const akhlat = (): Parts => {
  const out: Parts = [];
  const tower = (x: number, z: number, r: number) =>
    out.push(
      part(box(r * 2.2, r * 0.9, r * 2.2), RUST, [x, 0, z]),
      part(cyl(r, r, r * 1.9, 16), RUST, [x, r * 0.9, z]),
      part(cyl(r * 1.1, r * 1.1, r * 0.14, 16), C.sand, [x, r * 2.8, z]),
      part(cone(r * 1.14, r * 1.5, 16), RUST, [x, r * 2.9, z]),
    );
  tower(-0.026, -0.012, 0.015);
  tower(0.03, -0.02, 0.011);
  for (let i = 0; i < 16; i++)
    out.push(
      part(box(0.0036, 0.012 + (i % 3) * 0.003, 0.0012), C.red, [
        ((i % 6) - 2.5) * 0.014,
        0,
        0.018 + Math.floor(i / 6) * 0.012,
      ]),
    );
  return out;
};

/** Samarra: the vast walled rectangle and the winding tower before it. */
const malwiya = (): Parts => {
  const out: Parts = [...precinct(0.13, 0.17, 0.024, C.brick, 0.006)];
  for (let i = 0; i < 9; i++)
    for (const s of [1, -1])
      out.push(part(cyl(0.0056, 0.0056, 0.025, 10), C.brick, [s * 0.065, 0, (i / 8 - 0.5) * 0.17]));
  out.push(part(box(0.118, 0.018, 0.05), C.brick, [0, 0, -0.056]));
  // The ramp winds five times round a cone.
  const [n, turns] = [66, 5];
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const r = 0.027 - u * 0.019;
    out.push(
      part(
        box(0.0125 - u * 0.006, 0.084 * u + 0.004, 0.008),
        C.brick,
        [Math.cos(u * turns * TAU) * r, 0, 0.13 + Math.sin(u * turns * TAU) * r],
        -u * turns * TAU + Math.PI / 2,
      ),
    );
  }
  out.push(
    part(cyl(0.006, 0.02, 0.084, 16), C.brick, [0, 0, 0.13]),
    part(cyl(0.0056, 0.0056, 0.01, 10), C.brick, [0, 0.082, 0.13]),
  );
  return put(out, 0, 0, -0.03);
};

const tulun = (): Parts =>
  join(
    mosque({
      W: 0.12,
      D: 0.12,
      H: 0.02,
      domes: 0,
      wall: C.mud,
      minarets: [{ x: 0.3, z: 0.66, h: 0.085, kind: 'spiral' }],
    }),
    // (The domed fountain in its great court, of 1296 in this form.)
    [
      part(box(0.018, 0.018, 0.018), C.mud, [0, 0, 0.022]),
      part(dome(0.0092, 14), C.mud, [0, 0.018, 0.022], 0, [1, 1.3, 1]),
    ],
  );
const azhar = (): Parts =>
  mosque({
    W: 0.17,
    D: 0.15,
    H: 0.028,
    domes: 1,
    wall: C.cream,
    minarets: [
      { x: -0.46, z: 0.45, h: 0.1, kind: 'round' },
      { x: 0.46, z: 0.45, h: 0.1, kind: 'round' },
    ],
  });

/** Aswan: the desert monastery, a fortress of stone below and mud above. */
const simeon = (): Parts =>
  join(
    peak(0.075, 0.016, 5, { rock: C.sand, flat: 0.86 }),
    put(
      join(precinct(0.1, 0.075, 0.018, C.sand, 0.006), [
        part(box(0.05, 0.04, 0.02), C.mud, [0.004, 0, -0.022]),
        part(box(0.022, 0.03, 0.026), C.mud, [-0.03, 0, 0.01]),
        part(dome(0.008, 12), C.mud, [-0.014, 0.022, 0.014]),
        part(box(0.02, 0.022, 0.018), C.mud, [-0.004, 0, 0.014]),
      ]),
      0,
      0.013,
      0,
    ),
  );

/** Awjila: a roof of pointed mud domes. */
const awjila = (): Parts => {
  const out: Parts = [part(box(0.09, 0.013, 0.065), C.mud)];
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 3; j++)
      out.push(
        part(cone(0.0066, 0.016, 10), C.mud, [(i - 3) * 0.0126, 0.013, (j - 1) * 0.021 - 0.004]),
        part(box(0.0016, 0.004, 0.0016), C.shade, [
          (i - 3) * 0.0126,
          0.018,
          (j - 1) * 0.021 + 0.0005,
        ]),
      );
  return out;
};

/** Hermopolis: the tall granite columns of the great basilica. */
const granite = (): Parts => {
  const out: Parts = [part(box(0.11, 0.004, 0.06), C.pale)];
  for (const z of [-0.018, 0.018]) columns(out, 10, 0.098, z, 0.004, 0.034, C.red, 0.0021);
  for (const z of [-0.018, 0.018])
    for (let i = 0; i < 10; i++)
      out.push(part(box(0.0056, 0.003, 0.0056), C.lime, [(i / 9 - 0.5) * 0.098, 0.038, z]));
  out.push(part(cyl(0.017, 0.017, 0.014, 14), C.pale, [-0.056, 0, 0]));
  return out;
};

/** Debre Damo: the banded church on its flat mountain, reached by a rope. */
const damo = (): Parts => {
  const out = peak(0.075, 0.056, 7, { rock: C.sand, foot: C.grass, flat: 0.84 });
  const y = 0.052;
  for (let i = 0; i < 6; i++)
    out.push(part(box(0.044, 0.0024, 0.026), i % 2 ? C.wood : C.stone, [0, y + i * 0.0024, 0]));
  out.push(
    part(box(0.04, 0.02, 0.014), C.stone, [0, y, 0]),
    part(gable(0.05, 0.03, 0.006), C.thatch, [0, y + 0.0145, 0]),
  );
  out.push(part(gable(0.044, 0.018, 0.007), C.thatch, [0, y + 0.02, 0]));
  return out;
};

/** The great mud shrines of the Turfan oases: a stepped block full of niches, in its court. */
const qocho = (): Parts => {
  const out = precinct(0.12, 0.11, 0.016, C.mud, 0.007);
  for (let i = 0; i < 4; i++) {
    const w = 0.05 - i * 0.009;
    out.push(part(box(w, 0.014, w), C.mud, [0, i * 0.014, -0.012]));
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      for (const s of [-1, 0, 1])
        out.push(
          part(
            box(w * 0.17, 0.009, 0.0014),
            C.shade,
            [
              Math.sin(a) * (w / 2 + 0.0003) + Math.cos(a) * s * w * 0.29,
              i * 0.014 + 0.002,
              -0.012 + Math.cos(a) * (w / 2 + 0.0003) - Math.sin(a) * s * w * 0.29,
            ],
            a,
          ),
        );
    }
  }
  for (const [x, z] of [
    [-0.044, 0.036],
    [0.044, 0.036],
    [0.044, -0.036],
  ] as const)
    out.push(...put(stupa(0.0085, 'dome', C.mud, 1), x, 0, z));
  return out;
};

/** Osh: the bare ridge of Solomon, a little shrine on it. */
const osh = (): Parts =>
  join(
    put(peak(0.05, 0.062, 4, { rock: C.rock, foot: C.grass, flat: 0.2 }), -0.03, 0, 0),
    put(peak(0.045, 0.048, 9, { rock: C.rock, foot: C.grass, flat: 0.22 }), 0.032, 0, 0.004),
    put(shrine(0.012, C.brick, C.brick), 0.032, 0.044, 0.004),
  );

// ---- South and Southeast Asia ----

const smallShiva = (): Parts => templeCourt(0.17, 0.09, C.sand, 0);

/** Gwalior: the tall barrel-roofed temple and the pillared twin on the cliff. */
const teli = (): Parts => {
  const out: Parts = [
    part(box(0.034, 0.03, 0.026), C.sand, [-0.03, 0.005, 0]),
    part(box(0.03, 0.02, 0.022), C.sand, [-0.03, 0.035, 0]),
    part(box(0.027, 0.014, 0.019), C.sand, [-0.03, 0.055, 0]),
    part(cyl(0.0095, 0.0095, 0.028, 14), C.sand, [-0.044, 0.069, 0], 0, [1, 1, 1], 0, -Math.PI / 2),
    part(box(0.012, 0.018, 0.0016), C.shade, [-0.03, 0.005, 0.0136]),
    part(box(0.12, 0.005, 0.05), C.sand),
  ];
  const y = 0.005;
  for (let k = 0; k < 3; k++) {
    const w = 0.04 - k * 0.008;
    out.push(part(box(w * 1.1, 0.002, w * 0.9), C.red, [0.03, y + 0.0105 + k * 0.0115, 0]));
    for (let i = 0; i < 5; i++)
      for (const s of [1, -1])
        out.push(
          part(cyl(0.0011, 0.0013, 0.0105, 6), C.red, [
            0.03 + (i / 4 - 0.5) * w,
            y + k * 0.0115,
            s * w * 0.38,
          ]),
        );
    out.push(part(box(w * 0.6, 0.0105, w * 0.5), C.shade, [0.03, y + k * 0.0115, 0]));
  }
  out.push(part(hip(0.02, 0.016, 0.009), C.red, [0.03, y + 0.036, 0]));
  return out;
};

/** Chittor: the carved tower of the Jains, six storeys, widest at the top. */
const kirti = (): Parts => {
  const out: Parts = [part(box(0.028, 0.006, 0.028), C.sand)];
  for (let i = 0; i < 6; i++) {
    const w = [0.0155, 0.0125, 0.0118, 0.0112, 0.0118, 0.015][i]!;
    out.push(
      part(box(w, 0.0115, w), C.sand, [0, 0.006 + i * 0.0125, 0]),
      part(box(w * 1.3, 0.0014, w * 1.3), C.pale, [0, 0.0175 + i * 0.0125, 0]),
    );
    for (let k = 0; k < 4; k++)
      out.push(
        part(
          box(w * 0.4, 0.006, 0.0014),
          C.shade,
          [
            Math.sin((k * Math.PI) / 2) * w * 0.5,
            0.0085 + i * 0.0125,
            Math.cos((k * Math.PI) / 2) * w * 0.5,
          ],
          (k * Math.PI) / 2,
        ),
      );
  }
  out.push(part(hip(0.018, 0.018, 0.007), C.sand, [0, 0.0815, 0]));
  return out;
};

/** Vadnagar: a pair of carved arches without a building, before a small temple. */
const torana = (): Parts => {
  const out = put(nagara(0.055, C.sand, 1), 0, 0, -0.04, -Math.PI / 2);
  for (const x of [-0.026, 0.026]) {
    for (const s of [1, -1])
      out.push(part(cyl(0.0018, 0.0026, 0.036, 8), C.red, [x + s * 0.0125, 0, 0.026]));
    out.push(
      part(box(0.034, 0.0036, 0.005), C.red, [x, 0.036, 0.026]),
      part(gable(0.004, 0.026, 0.009), C.red, [x, 0.0396, 0.026], Math.PI / 2),
    );
  }
  return out;
};

/** Ter: a brick shrine with a barrel roof, like the old halls of the Buddhists. */
const barrel = (): Parts => [
  part(box(0.07, 0.004, 0.036), C.sand),
  part(box(0.036, 0.022, 0.022), C.brick, [-0.014, 0.004, 0]),
  part(cyl(0.0115, 0.0115, 0.037, 18), C.brick, [0.0045, 0.025, 0], 0, [1, 1, 1], 0, Math.PI / 2),
  part(box(0.026, 0.013, 0.026), C.lime, [0.018, 0.004, 0]),
  part(gable(0.028, 0.03, 0.006), C.wood, [0.018, 0.017, 0]),
  part(box(0.0016, 0.009, 0.007), C.shade, [0.0312, 0.004, 0]),
];

/** Badami: red cliffs with cave temples over a lake, a small temple on its shore. */
const badami = (): Parts =>
  join(
    put(caveCliff(0.14), 0, 0, -0.03).map((g) => {
      const c = g.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < c.count; i++)
        c.setXYZ(i, c.getX(i) * 0.92, c.getY(i) * 0.62, c.getZ(i) * 0.52);
      return g;
    }),
    put(vimana(0.042, C.redRock), 0.04, 0, 0.03),
    [part(box(0.03, 0.01, 0.022), C.redRock, [0.014, 0, 0.03])],
  );

/** Tirunelveli: two temples side by side in one wall, for the god and the goddess. */
const twinShiva = (): Parts =>
  join(
    put(templeCourt(0.08, 0.07, C.sand, 1), -0.043, 0, 0),
    put(templeCourt(0.08, 0.055, C.sand, 1), 0.043, 0, 0),
  );

const vatadage = (): Parts =>
  join(
    [
      part(cyl(0.024, 0.026, 0.02, 24), C.brick, [-0.03, 0, 0.012]),
      part(dome(0.01, 14), C.lime, [-0.03, 0.016, 0.012]),
      part(cyl(0.034, 0.036, 0.007, 24), C.stone, [-0.03, 0, 0.012]),
    ],
    Array.from({ length: 16 }, (_, i) =>
      part(cyl(0.0009, 0.0011, 0.018, 6), C.stone, [
        -0.03 + Math.cos((i / 16) * TAU) * 0.031,
        0.007,
        0.012 + Math.sin((i / 16) * TAU) * 0.031,
      ]),
    ),
    put(stupa(0.03, 'dome', C.lime, 2), 0.05, 0, -0.016),
  );

/** Abhaneri: the deep stepped well, and the low domed temple before it. */
const baori = (): Parts => {
  const out: Parts = [];
  for (let i = 0; i < 6; i++) {
    const w = 0.076 - i * 0.011;
    out.push(part(box(w, 0.0095 - i * 0.0014, w), i % 2 ? C.sand : C.red, [0.036, 0, 0]));
  }
  for (let i = 0; i < 5; i++) {
    const w = 0.066 - i * 0.012;
    out.push(
      part(box(w, 0.0098 - 0.0004 * i, w), i === 4 ? C.water : i % 2 ? C.shade : C.sand, [
        0.036,
        0.0001 * i,
        0,
      ]),
    );
  }
  out.push(
    ...precinct(0.082, 0.082, 0.013, C.sand, 0.004).map((g) => g.translate(0.036, 0, 0)),
    part(box(0.05, 0.007, 0.05), C.sand, [-0.044, 0, 0]),
    part(box(0.03, 0.016, 0.03), C.sand, [-0.044, 0.007, 0]),
    part(dome(0.0135, 16), C.sand, [-0.044, 0.023, 0], 0, [1, 0.7, 1]),
  );
  return out;
};

/** Pune: the rock-cut court with its round pavilion of stout pillars. */
const pataleshwar = (): Parts => {
  const out = precinct(0.1, 0.09, 0.014, C.dark, 0.012, 0.03);
  out.push(
    part(box(0.076, 0.0135, 0.016), C.shade, [0, 0, -0.034]),
    part(cyl(0.021, 0.021, 0.003, 22), C.dark, [0, 0.013, 0.006]),
  );
  for (let i = 0; i < 12; i++)
    out.push(
      part(
        box(0.0034, 0.013, 0.0034),
        C.dark,
        [Math.cos((i / 12) * TAU) * 0.018, 0, 0.006 + Math.sin((i / 12) * TAU) * 0.018],
        (-i / 12) * TAU,
      ),
    );
  out.push(part(box(0.012, 0.012, 0.012), C.dark, [0, 0, 0.006]));
  return out;
};

/** Bhatkal: a temple under great sloping slabs of stone, a tall pillar before it. */
const slab = (): Parts => [
  part(box(0.07, 0.005, 0.04), C.stone),
  part(box(0.058, 0.012, 0.03), C.stone, [0, 0.005, 0]),
  part(gable(0.07, 0.044, 0.009), C.stone, [0, 0.016, 0]),
  part(box(0.05, 0.011, 0.015), C.stone, [0, 0.016, 0]),
  part(gable(0.056, 0.026, 0.007), C.stone, [0, 0.026, 0]),
  part(cyl(0.0014, 0.002, 0.036, 8), C.stone, [0.05, 0, 0]),
  part(box(0.005, 0.003, 0.005), C.stone, [0.05, 0.036, 0]),
];

const fire = (): Parts =>
  join([part(box(0.05, 0.005, 0.05), C.sand)], put(shrine(0.03, C.lime, C.lime), 0, 0.005, 0));

/** Preah Vihear: gate behind gate, a long climb to the edge of the cliff. */
const preah = (): Parts => {
  const out: Parts = [];
  for (let i = 0; i < 5; i++) {
    const z = 0.085 - i * 0.04;
    const y = i * 0.008;
    out.push(part(box(0.09 - i * 0.004, y + 0.002, 0.041), C.leaf, [0, 0, z]));
    out.push(part(box(0.0075, y + 0.0036, 0.041), C.sand, [0, 0, z]));
    if (i % 2 === 0 || i === 3) {
      out.push(
        part(box(0.034, 0.01, 0.01), C.sand, [0, y + 0.002, z]),
        part(gable(0.036, 0.013, 0.007), C.sand, [0, y + 0.012, z]),
      );
      out.push(
        part(box(0.012, 0.014, 0.015), C.sand, [0, y + 0.002, z]),
        part(gable(0.016, 0.014, 0.009), C.sand, [0, y + 0.016, z], Math.PI / 2),
      );
    }
  }
  out.push(...put(precinct(0.056, 0.038, 0.01, C.sand, 0.006, 0.01), 0, 0.034, -0.078));
  out.push(part(PRANG, C.sand, [0, 0.034, -0.08], 0, [0.008, 0.016, 0.008]));
  return out;
};

/** Sambor Prei Kuk: eight-sided brick towers among the trees. */
const octagons = (): Parts =>
  [
    [0, 0, 1],
    [-0.04, 0.026, 0.72],
    [0.042, 0.022, 0.78],
    [-0.03, -0.034, 0.66],
    [0.034, -0.032, 0.7],
  ].flatMap(([x, z, k]) => {
    const h = 0.056 * k!;
    const out: Parts = [
      part(cyl(h * 0.2, h * 0.21, h * 0.56, 8), C.brick, [x!, 0, z!], Math.PI / 8),
    ];
    for (let i = 0; i < 4; i++)
      out.push(
        part(
          cyl(h * (0.19 - i * 0.04), h * (0.215 - i * 0.04), h * 0.11, 8),
          C.brick,
          [x!, h * (0.56 + i * 0.11), z!],
          Math.PI / 8,
        ),
      );
    out.push(part(box(h * 0.13, h * 0.3, 0.0016), C.shade, [x!, 0, z! + h * 0.2]));
    return out;
  });

/** Trowulan: brick gates, one split, one tiered, by the bathing pool. */
function splitGates(): Parts {
  const c: RGB = [170, 92, 66];
  const out: Parts = [];
  for (const s of [1, -1])
    for (let i = 0; i < 6; i++)
      out.push(
        part(box(0.018 - i * 0.0026, 0.009, 0.018), c, [
          s * (0.0135 - i * 0.0013),
          i * 0.009,
          0.045,
        ]),
      );
  out.push(...put(candi(0.074, c), 0, 0, -0.03));
  out.push(
    part(box(0.044, 0.003, 0.034), c, [0.05, 0, 0.004]),
    part(box(0.036, 0.0034, 0.026), C.water, [0.05, 0, 0.004]),
  );
  out.push(...precinct(0.15, 0.1, 0.01, c, 0.005, 0.05));
  return out;
}

/** Lamphun: a square chedi of five niched storeys, and the gilded bell beside it. */
const chedi = (): Parts => {
  const out: Parts = [part(box(0.034, 0.006, 0.034), RUST, [-0.032, 0, -0.012])];
  for (let i = 0; i < 5; i++) {
    const w = 0.024 - i * 0.0036;
    out.push(part(box(w, 0.0115, w), RUST, [-0.032, 0.006 + i * 0.0122, -0.012]));
    for (let k = 0; k < 4; k++)
      for (const s of [-1, 0, 1]) {
        const a = (k * Math.PI) / 2;
        out.push(
          part(
            box(w * 0.17, 0.0076, 0.0014),
            C.cream,
            [
              -0.032 + Math.sin(a) * w * 0.51 + Math.cos(a) * s * w * 0.3,
              0.0074 + i * 0.0122,
              -0.012 + Math.cos(a) * w * 0.51 - Math.sin(a) * s * w * 0.3,
            ],
            a,
          ),
        );
      }
  }
  out.push(part(cone(0.0046, 0.012, 8), RUST, [-0.032, 0.067, -0.012]));
  return join(out, put(stupa(0.022, 'bell', C.gold, 3), 0.03, 0, 0));
};

/** Padang Lawas: a red brick temple whose roof is a drum like a bell. */
const biaro = (): Parts => [
  part(box(0.044, 0.01, 0.044), RUST),
  part(box(0.028, 0.024, 0.028), RUST, [0, 0.01, 0]),
  part(box(0.034, 0.003, 0.034), RUST, [0, 0.034, 0]),
  part(cyl(0.0125, 0.0135, 0.013, 20), RUST, [0, 0.037, 0]),
  part(dome(0.0125, 18), RUST, [0, 0.05, 0], 0, [1, 0.7, 1]),
  part(box(0.009, 0.016, 0.0016), C.shade, [0, 0.01, 0.0146]),
  part(box(0.014, 0.0095, 0.016), RUST, [0, 0, 0.028]),
  ...precinct(0.088, 0.088, 0.007, RUST, 0.005),
];

/** Muara Takus: a tall slender stupa of brick on a many-cornered base. */
const maligai = (): Parts => {
  const c = RUST;
  const out: Parts = [
    part(box(0.034, 0.006, 0.034), c),
    part(cyl(0.0145, 0.0155, 0.007, 14), c, [0, 0.006, 0]),
  ];
  out.push(
    part(cyl(0.0064, 0.0088, 0.05, 16), c, [0, 0.013, 0]),
    part(cyl(0.0105, 0.0075, 0.005, 16), c, [0, 0.061, 0]),
  );
  out.push(
    part(box(0.009, 0.006, 0.009), c, [0, 0.066, 0]),
    part(cone(0.0042, 0.008, 8), c, [0, 0.072, 0]),
  );
  out.push(
    part(box(0.03, 0.007, 0.022), c, [0.044, 0, 0.01]),
    part(box(0.022, 0.006, 0.016), c, [0.044, 0.007, 0.01]),
  );
  out.push(...precinct(0.13, 0.09, 0.006, C.pale, 0.004));
  return out;
};

// ---- East Asia ----

/** Hoa Lư: a tiled temple, the stone pillar with its sutras before it. */
const pillar = (): Parts =>
  join(put(hall(0.05, 0.024, { roof: C.tile }), 0, 0, -0.014), [
    part(cyl(0.007, 0.009, 0.005, 12), C.stone, [0, 0, 0.034]),
    part(cyl(0.0024, 0.0024, 0.024, 8), C.stone, [0, 0.005, 0.034]),
    part(cyl(0.0046, 0.0036, 0.003, 8), C.stone, [0, 0.029, 0.034]),
    part(cone(0.003, 0.005, 8), C.stone, [0, 0.032, 0.034]),
  ]);

/** Fuzhou: the white tower and the dark one, on two hills of the town. */
const blackWhite = (): Parts =>
  join(
    put(
      join(
        peak(0.045, 0.014, 2, { rock: C.rock, foot: C.leaf, flat: 0.62 }),
        put(
          pagoda({ h: 0.09, tiers: 7, sides: 8, w: 0.034, wall: C.lime, roof: C.lime, eave: 1.22 }),
          0,
          0.012,
          0,
        ),
      ),
      -0.05,
      0,
      0,
    ),
    put(
      join(
        peak(0.045, 0.012, 5, { rock: C.rock, foot: C.leaf, flat: 0.62 }),
        put(
          pagoda({ h: 0.08, tiers: 7, sides: 8, w: 0.034, wall: C.dark, roof: C.dark, eave: 1.36 }),
          0,
          0.01,
          0,
        ),
      ),
      0.05,
      0,
      0.012,
    ),
  );

/** Jinci: the wide hall of the Holy Mother, the crossed bridge over the pool. */
const jinci = (): Parts =>
  join(put(hall(0.075, 0.048, { roof: C.greenTile, wood: C.wood, double: true }), 0, 0, -0.03), [
    part(box(0.05, 0.003, 0.04), C.water, [0, 0, 0.04]),
    part(box(0.056, 0.0066, 0.009), C.lime, [0, 0, 0.04]),
    part(box(0.009, 0.0066, 0.05), C.lime, [0, 0, 0.04]),
    part(box(0.016, 0.0072, 0.016), C.lime, [0, 0, 0.04]),
  ]);

const goju = (): Parts =>
  pagoda({
    h: 0.13,
    tiers: 5,
    sides: 4,
    w: 0.034,
    wall: C.wood,
    roof: C.greyTile,
    taper: 0.22,
    eave: 2,
    mast: 0.28,
  });

/** Thăng Long: a little shrine like a lotus on one stone pillar in its pond. */
const onePillar = (): Parts => {
  const out: Parts = [
    part(box(0.066, 0.006, 0.066), C.stone),
    part(box(0.056, 0.0064, 0.056), C.water),
    part(cyl(0.0062, 0.0062, 0.021, 14), C.stone, [0, 0, 0]),
    part(box(0.021, 0.0135, 0.021), C.wood, [0, 0.027, 0]),
    part(eaveRoof(0.027, 0.027, 0.014), C.tile, [0, 0.0405, 0]),
  ];
  for (let i = 0; i < 4; i++)
    out.push(
      part(
        box(0.017, 0.0022, 0.0022),
        C.wood,
        [
          Math.cos((i * Math.PI) / 2 + 0.78) * 0.0075,
          0.017,
          Math.sin((i * Math.PI) / 2 + 0.78) * 0.0075,
        ],
        (-i * Math.PI) / 2 - 0.78,
        [1, 1, 1],
        0,
        0.75,
      ),
    );
  for (let i = 0; i < 8; i++)
    out.push(
      part(box(0.0085, 0.0021 * (i + 1) + 0.004, 0.0036), C.brick, [0, 0, 0.041 - i * 0.0035]),
    );
  return out;
};

/** Qufu: the great hall of the Temple of Confucius behind its gates, old cypresses in the court. */
const confucius = (): Parts => {
  const out = join(
    put(hall(0.076, 0.036, { roof: C.imperial, terraces: 2, double: true }), 0, 0, -0.045),
    put(hall(0.04, 0.02, { roof: C.imperial, double: true }), 0, 0, 0.022),
    put(hall(0.034, 0.014, { roof: C.greenTile }), 0, 0, 0.074),
    put(precinct(0.13, 0.17, 0.01, C.red, 0.004, 0.03), 0, 0, 0),
  );
  for (let i = 0; i < 10; i++) {
    const [x, z] = [(i % 2 ? 1 : -1) * (0.04 + (i % 3) * 0.006), -0.01 + Math.floor(i / 2) * 0.018];
    out.push(part(cone(0.0056, 0.024, 7), C.leaf, [x, 0, z]));
  }
  return out;
};

/** Mount Wutai: terraced heights with halls and a white stupa between them. */
const wutai = (): Parts =>
  join(
    put(peak(0.075, 0.08, 1, { rock: C.rock, foot: C.grass, flat: 0.3 }), -0.05, 0, -0.02),
    put(peak(0.07, 0.07, 3, { rock: C.rock, foot: C.grass, flat: 0.3 }), 0.05, 0, -0.03),
    put(stupa(0.02, 'chorten', C.lime, 1), 0, 0, 0.06),
    put(hall(0.034, 0.018, { roof: C.greyTile }), 0.052, 0, 0.066),
  );

/** Cheongju: the tall banner pole of iron drums between its two stones, before the hall. */
const flagpole = (): Parts => {
  const out = put(hall(0.06, 0.028, { roof: C.greyTile }), 0, 0, -0.026);
  for (const s of [1, -1]) out.push(part(box(0.0036, 0.022, 0.006), C.stone, [s * 0.005, 0, 0.03]));
  out.push(part(cyl(0.0022, 0.0027, 0.078, 10), C.dark, [0, 0, 0.03]));
  for (let i = 1; i < 12; i++)
    out.push(part(cyl(0.003, 0.003, 0.0011, 10), C.dark, [0, i * 0.0064, 0.03]));
  return out;
};

/** Woljeongsa: an eight-sided stone pagoda of nine light storeys, bells at its eaves. */
const koreaPagoda = (): Parts =>
  join(
    pagoda({
      h: 0.082,
      tiers: 9,
      sides: 8,
      w: 0.022,
      wall: C.pale,
      roof: C.pale,
      eave: 1.7,
      taper: 0.42,
      mast: 0.2,
    }),
    put(hall(0.056, 0.028, { roof: C.greyTile, wood: C.greenTile }), 0, 0, -0.05),
  );
/** A small mountain temple of Korea: a stone pagoda and lamp before a rock-cut sanctuary without a roof. */
const koreaCourt = (): Parts =>
  join(
    precinct(0.056, 0.05, 0.03, C.stone, 0.008, 0.03),
    put(
      pagoda({ h: 0.036, tiers: 5, sides: 4, w: 0.016, wall: C.pale, roof: C.pale, eave: 1.6 }),
      0,
      0,
      0.056,
    ),
    [
      part(cyl(0.0012, 0.0016, 0.01, 8), C.pale, [0.018, 0, 0.044]),
      part(box(0.0046, 0.0046, 0.0046), C.pale, [0.018, 0.01, 0.044]),
      part(hip(0.0076, 0.0076, 0.003), C.pale, [0.018, 0.0146, 0.044]),
    ],
  );

/** Nagato: five gabled shrines under one long roof of bark. */
const fiveGables = (): Parts => {
  const out: Parts = [
    part(box(0.104, 0.004, 0.034), C.stone),
    part(box(0.096, 0.013, 0.016), C.wood, [0, 0.004, 0]),
    part(gable(0.104, 0.034, 0.017), C.thatch, [0, 0.016, 0]),
  ];
  for (let i = 0; i < 5; i++)
    out.push(
      part(gable(0.021, 0.0165, 0.0125), C.thatch, [(i - 2) * 0.0195, 0.018, 0.0105], Math.PI / 2),
      part(box(0.0085, 0.009, 0.0014), C.lacquer, [(i - 2) * 0.0195, 0.004, 0.0086]),
    );
  return join(out, put(torii(0.028), 0, 0, 0.056));
};

/** Tsushima: gates that stand one behind the other out into the tide. */
const seaTorii = (): Parts =>
  join(
    put(hall(0.036, 0.018, { roof: C.thatch, wood: C.wood }), 0, 0, -0.03),
    ...[0, 1, 2].map((i) => put(torii(0.022 + i * 0.004), 0, -0.004, 0.012 + i * 0.026)),
  );

// ---- the Americas and Oceania ----

/** Cusco: the Golden Enclosure, a curved wall of fine masonry with a band of gold, thatched halls within. */
const coricancha = (): Parts => {
  const c = C.dark;
  const out: Parts = [part(box(0.11, 0.008, 0.09), c)];
  out.push(...put(precinct(0.1, 0.08, 0.018, c, 0.006, 0.014), 0, 0.008, 0));
  out.push(...put(precinct(0.101, 0.081, 0.003, C.gold, 0.0068, 0.014), 0, 0.021, 0));
  out.push(
    part(cyl(0.022, 0.024, 0.027, 20), c, [-0.05, 0, 0.026]),
    part(cyl(0.0224, 0.0224, 0.003, 20), C.gold, [-0.05, 0.021, 0.026]),
  );
  for (const [x, z, r] of [
    [-0.024, -0.022, 0],
    [0.026, -0.022, 0],
    [-0.024, 0.02, 0],
    [0.028, 0.02, 0],
  ] as const)
    out.push(
      part(box(0.034, 0.013, 0.02), c, [x, 0.008, z], r),
      part(hip(0.042, 0.028, 0.02), C.thatch, [x, 0.021, z], r),
    );
  return out;
};

/** Ingapirca: the oval platform of the sun with its gabled house. */
const ingapirca = (): Parts => [
  part(cyl(0.036, 0.038, 0.017, 26), C.stone, [0, 0, 0], 0, [1.5, 1, 0.62]),
  part(box(0.022, 0.012, 0.016), C.stone, [0, 0.017, 0]),
  part(gable(0.026, 0.021, 0.012), C.thatch, [0, 0.029, 0]),
  part(box(0.03, 0.006, 0.03), C.stone, [0.02, 0, 0.034]),
  part(box(0.02, 0.01, 0.014), C.stone, [0.03, 0, 0.04]),
  part(gable(0.023, 0.018, 0.011), C.thatch, [0.03, 0.01, 0.04]),
];

/** Kuélap: the round tower that leans outwards, wider above than below, among round thatched houses. */
const tintero = (): Parts => {
  const out: Parts = [part(cyl(0.021, 0.015, 0.024, 22), C.sand)];
  for (let i = 1; i < 4; i++)
    out.push(
      part(cyl(0.0155 + i * 0.0016, 0.015 + i * 0.0016, 0.0016, 22), C.pale, [0, i * 0.0062, 0]),
    );
  for (const [x, z] of [
    [0.036, 0.01],
    [0.024, 0.036],
    [-0.028, 0.03],
  ] as const)
    out.push(
      part(cyl(0.0095, 0.0095, 0.011, 14), C.sand, [x, 0, z]),
      part(cone(0.0135, 0.022, 14), C.thatch, [x, 0.011, z]),
    );
  return out;
};

/** The platforms of the Purépecha: a stepped long base joined to a round one, like a keyhole. */
const yacata = (): Parts =>
  [-1, 0, 1].flatMap((k) =>
    Array.from({ length: 4 }, (_, i) => [
      part(box(0.036 - i * 0.004, 0.006, 0.015 - i * 0.002), C.dark, [
        k * 0.041,
        i * 0.006,
        -0.016,
      ]),
      part(cyl(0.0125 - i * 0.0014, 0.013 - i * 0.0014, 0.006, 18), C.dark, [
        k * 0.041,
        i * 0.006,
        0.0,
      ]),
    ])
      .flat()
      .concat(
        part(cyl(0.006, 0.006, 0.007, 10), C.mud, [k * 0.041, 0.024, 0]),
        part(cone(0.009, 0.012, 10), C.thatch, [k * 0.041, 0.031, 0]),
      ),
  );

/** Dzibilchaltun: a square temple with a low square tower on its roof. */
const dolls = (): Parts => {
  const out: Parts = [
    part(box(0.066, 0.006, 0.066), C.pale),
    part(box(0.05, 0.006, 0.05), C.pale, [0, 0.006, 0]),
    part(box(0.032, 0.015, 0.032), C.lime, [0, 0.012, 0]),
    part(box(0.034, 0.004, 0.034), C.pale, [0, 0.022, 0]),
    part(cyl(0.0085, 0.011, 0.013, 4), C.lime, [0, 0.026, 0], Math.PI / 4),
  ];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    out.push(
      part(
        box(0.007, 0.01, 0.0016),
        C.shade,
        [Math.sin(a) * 0.0164, 0.012, Math.cos(a) * 0.0164],
        a,
      ),
      part(box(0.014, 0.009, 0.014), C.pale, [Math.sin(a) * 0.033, 0, Math.cos(a) * 0.033], a),
    );
  }
  return out;
};

/** Tibes: ball courts and dance grounds edged with upright stones. */
const ballcourt = (): Parts => {
  const out: Parts = [];
  const field = (x: number, z: number, w: number, d: number) => {
    out.push(part(box(w, 0.0014, d), [176, 152, 112], [x, 0, z]));
    for (const s of [1, -1])
      for (let i = 0; i < Math.round(w / 0.006); i++)
        out.push(
          part(box(0.0036, 0.004 + (i % 3) * 0.0016, 0.0018), C.stone, [
            x - w / 2 + i * 0.006 + 0.003,
            0,
            z + (s * d) / 2,
          ]),
        );
  };
  field(0, 0, 0.09, 0.03);
  field(-0.02, 0.042, 0.05, 0.022);
  field(0.034, -0.034, 0.036, 0.018);
  for (let i = 0; i < 16; i++)
    out.push(
      part(
        box(0.003, 0.007, 0.002),
        C.stone,
        [0.034 + Math.cos((i / 16) * TAU) * 0.014, 0, 0.042 + Math.sin((i / 16) * TAU) * 0.014],
        (-i / 16) * TAU,
      ),
    );
  return out;
};

/** El Caño: a long line of standing stones, burial mounds behind. */
const columnsRow = (): Parts => {
  const out: Parts = [];
  for (let i = 0; i < 16; i++)
    out.push(
      part(cyl(0.0018, 0.0022, 0.011 + (i % 4) * 0.002, 6), C.stone, [
        (i / 15 - 0.5) * 0.11,
        0,
        0.016 + (i % 2) * 0.007,
      ]),
    );
  for (const x of [-0.036, 0, 0.038])
    out.push(part(dome(0.0165, 16), C.grass, [x, 0, -0.018], 0, [1, 0.42, 1]));
  return out;
};

/** The Great Serpent: a low bank of earth winding along a ridge, its tail in a coil. */
const serpent = (): Parts => {
  const out: Parts = [];
  const pts: [number, number][] = [];
  for (let i = 0; i < 26; i++) {
    const a = 2.4 + (i / 26) * 4.6 * Math.PI;
    const r = 0.003 + (i / 26) * 0.012;
    pts.push([-0.058 + Math.cos(a) * r, Math.sin(a) * r]);
  }
  for (let i = 0; i < 34; i++)
    pts.push([-0.044 + i * 0.0031, Math.sin(i * 0.42) * 0.014 * Math.min(1, i / 6)]);
  pts.forEach(([x, z], i) =>
    out.push(
      part(dome(0.0033 + (i > 26 ? 0.0009 : 0), 8), [106, 120, 64], [x, 0, z], 0, [1.2, 0.9, 1.2]),
    ),
  );
  for (let i = 0; i < 14; i++)
    out.push(
      part(
        dome(0.003, 8),
        [106, 120, 64],
        [0.073 + Math.cos((i / 14) * TAU) * 0.012, 0, 0.003 + Math.sin((i / 14) * TAU) * 0.0068],
      ),
    );
  return out;
};

const twoMounds = (): Parts =>
  join(
    put(mound(0.075, 0.03, 1), -0.042, 0, 0),
    put(mound(0.066, 0.026, 1), 0.046, 0, 0.012),
    put(mound(0.04, 0.008, 1, false), 0, 0, 0.062),
  );

/** The great pit house of the Mimbres: a square hall sunk in the ground, its roof of earth, a sloping way in. */
const pitKiva = (): Parts => [
  part(box(0.056, 0.007, 0.046), C.earth),
  part(hip(0.05, 0.04, 0.0075), C.mud, [0, 0.007, 0]),
  part(box(0.008, 0.0036, 0.008), C.shade, [0, 0.0125, 0]),
  part(box(0.011, 0.008, 0.026), C.mud, [0, 0, 0.034]),
  part(box(0.0066, 0.0065, 0.0016), C.shade, [0, 0, 0.0474]),
  part(box(0.024, 0.01, 0.018), C.sand, [0.05, 0, -0.01]),
  part(box(0.02, 0.008, 0.018), C.sand, [0.05, 0, 0.01]),
];

/** The house of the latte: two rows of capped pillars under a high thatched roof, another row bare. */
const latte = (): Parts => {
  const out: Parts = [];
  const pair = (x: number, z: number, h: number) =>
    out.push(
      part(cyl(h * 0.16, h * 0.24, h, 4), C.stone, [x, 0, z], Math.PI / 4),
      part(dome(h * 0.36, 12), C.pale, [x, h * 1.34, z], 0, [1, 1, 1], Math.PI),
    );
  for (let i = 0; i < 4; i++)
    for (const s of [1, -1]) {
      pair((i - 1.5) * 0.015, s * 0.0085 - 0.02, 0.012);
      pair((i - 1.5) * 0.017, s * 0.01 + 0.03, 0.017);
    }
  out.push(
    part(box(0.058, 0.002, 0.026), C.wood, [0, 0.017, -0.02]),
    part(gable(0.066, 0.036, 0.036), C.thatch, [0, 0.019, -0.02]),
  );
  return out;
};

const langi = (): Parts =>
  [-1, 1].flatMap((s) =>
    put(
      [0, 1, 2].map((i) =>
        part(box(0.056 - i * 0.012, 0.006, 0.04 - i * 0.009), C.pale, [0, i * 0.006, 0]),
      ),
      s * 0.036,
      0,
      0,
    ),
  );

/** The church of the Wisdom of God as a mosque: one tall minaret at its corner. */
export const hagiaMosque = (): Parts =>
  join(hagiaSophia(), put(minaret('round', 0.15, C.lime, C.lead), 0.1, 0, 0.09));

/** Hand-made buildings, by the name a text gives after `@`. */
export const HAND: Readonly<Record<string, () => Parts>> = {
  peter,
  doric,
  roofless,
  benigne,
  michel,
  florenceNoDome,
  aachen: () => [
    part(cyl(0.03, 0.03, 0.034, 16), C.pale),
    part(cyl(0.02, 0.02, 0.05, 8), C.pale),
    part(cone(0.0235, 0.022, 8), C.lead, [0, 0.05, 0]),
    part(cone(0.033, 0.009, 16), C.lead, [0, 0.034, 0]),
    part(box(0.022, 0.05, 0.026), C.pale, [0.036, 0, 0]),
  ],
  vitale: () => [
    part(cyl(0.034, 0.034, 0.026, 8), C.brick),
    part(cone(0.036, 0.008, 8), C.tile, [0, 0.026, 0]),
    part(cyl(0.02, 0.02, 0.046, 8), C.brick),
    part(cone(0.022, 0.012, 8), C.tile, [0, 0.046, 0]),
    part(cyl(0.007, 0.007, 0.07, 12), C.brick, [0.05, 0, 0]),
  ],
  pisa: () => {
    const out = church({
      L: 0.14,
      W: 0.058,
      H: 0.044,
      towers: 'none',
      transept: true,
      wall: C.lime,
      roof: C.lead,
    });
    out.push(part(dome(0.016, 16), C.lead, [-0.022, 0.05, 0], 0, [1, 1.2, 0.8]));
    return out;
  },
  arkona: () =>
    join(
      [
        part(box(0.044, 0.026, 0.044), C.wood),
        part(cone(0.036, 0.03, 4), [130, 52, 42], [0, 0.026, 0], Math.PI / 4),
      ],
      precinct(0.1, 0.1, 0.012, C.wood, 0.004),
    ),
  rock: () =>
    join(
      rockDome(0.036),
      put(
        mosque({ W: 0.05, D: 0.04, H: 0.016, ridges: 5, dome: C.lead, wall: C.sand }),
        0,
        0,
        0.088,
      ),
    ),
  sepulchre1,
  sepulchre3,
  medina: medina(false),
  medinaDome: medina(true),
  mansur,
  arg,
  akhlat,
  malwiya,
  tulun,
  azhar,
  simeon,
  awjila,
  columns: granite,
  damo,
  qocho,
  osh,
  smallShiva,
  teli,
  kirti,
  torana,
  barrel,
  badami,
  twinShiva,
  vatadage,
  baori,
  pataleshwar,
  slab,
  fire,
  preah,
  octagons,
  splitGate: splitGates,
  chedi,
  biaro,
  maligai,
  pillar,
  blackWhite,
  jinci,
  goju,
  onePillar,
  confucius,
  wutai,
  flagpole,
  koreaPagoda,
  koreaCourt,
  fiveGables,
  seaTorii,
  coricancha,
  ingapirca,
  tintero,
  yacata,
  dolls,
  ballcourt,
  columnsRow,
  serpent,
  twoMounds,
  pitKiva,
  latte,
  langi,
};
