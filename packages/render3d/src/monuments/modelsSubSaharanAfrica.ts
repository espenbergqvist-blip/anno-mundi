/** Monument models (Phase 19, W10): sub saharan africa. */
import * as THREE from 'three';
import { box, cone, cyl, dome, gable, hip, lathe, part, type RGB } from '../geometry.ts';
import { C, MARBLE, S, WATER, mesh, named, palm, put, stairs, treeOf, type Parts } from './kit.ts';
import type { MonumentModel } from './sample.ts';

const TAU = Math.PI * 2;
export type V3 = [number, number, number];
export type Ring = readonly (readonly [number, number])[];

/** Closed sides between two outlines (x, z; anticlockwise from above) with a flat top. */
export function loft(a: Ring, b: Ring, y0: number, y1: number, cap = true): THREE.BufferGeometry {
  const t: V3[] = [];
  const n = a.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [p, q, r, s]: V3[] = [
      [a[i]![0], y0, a[i]![1]],
      [a[j]![0], y0, a[j]![1]],
      [b[j]![0], y1, b[j]![1]],
      [b[i]![0], y1, b[i]![1]],
    ];
    t.push(p!, q!, r!, p!, r!, s!);
    if (cap && i > 0 && i < n - 1) t.push([b[0]![0], y1, b[0]![1]], s!, r!);
  }
  return mesh(t);
}

export const rect = (w: number, d: number): Ring => [
  [-w / 2, d / 2],
  [w / 2, d / 2],
  [w / 2, -d / 2],
  [-w / 2, -d / 2],
];

/** A block that narrows as it rises. */
export const lean = (w: number, d: number, h: number, k: number, kd = k): THREE.BufferGeometry =>
  loft(rect(w, d), rect(w * k, d * kd), 0, h);

/** A rounded pinnacle of earth on a leaning pier. */
const PINNACLE = lathe(
  [
    [0.5, 0],
    [0.36, 0.72],
    [0.34, 0.8],
    [0.2, 0.93],
    [0, 1],
  ],
  7,
);
const pier = (x: number, y: number, z: number, w: number, h: number, c: RGB) =>
  part(PINNACLE, c, [x, y, z], 0, [w, h, w]);

/** A wall or bank following a flattened circle: `profile` runs from its outer foot over the top. */
export function sweep(
  profile: Ring,
  a0: number,
  a1: number,
  n: number,
  k: readonly [number, number] = [1, 1],
  at: (t: number) => number = () => 1,
): THREE.BufferGeometry {
  const t: V3[] = [];
  const P = (i: number, j: number): V3 => {
    const an = a0 + ((a1 - a0) * i) / n;
    const [r, y] = profile[j]!;
    const m = at(an);
    return [Math.sin(an) * r * k[0] * m, y, Math.cos(an) * r * k[1] * m];
  };
  for (let j = 0; j + 1 < profile.length; j++)
    for (let i = 0; i < n; i++)
      t.push(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i, j + 1));
  if (a1 - a0 < TAU - 1e-6)
    for (let j = 1; j + 1 < profile.length; j++)
      t.push(P(0, 0), P(0, j), P(0, j + 1), P(n, 0), P(n, j + 1), P(n, j));
  return mesh(t);
}

/** Level floors hidden inside a thick wall, just under the heights where work on it stops. */
const cores = (rOut: (y: number) => number, rIn: (y: number) => number, g0: number, h: number) =>
  [0.24, 0.62].map((s): Ring => {
    const y = g0 + (h - g0) * s - 0.0003;
    return [
      [rOut(y), y],
      [rIn(y), y],
    ];
  });

/** Rows of beam ends on a face; `dir` turns the row to another side of the building. */
const beams = (
  out: Parts,
  x: number,
  y: number,
  z: number,
  n: number,
  w: number,
  dir = 0,
  l = 0.004,
) => {
  const row: Parts = [];
  for (let i = 0; i < n; i++)
    row.push(part(box(0.0013, 0.0013, l), C.wood, [n === 1 ? 0 : (i / (n - 1) - 0.5) * w, y, z]));
  out.push(...put(row, 0, 0, 0, dir).map((g) => g.translate(x, 0, 0)));
};

const RED: RGB = named([158, 92, 66], S.mud);
const RED2: RGB = named([186, 122, 90], S.mud);
const THATCH: RGB = named([172, 140, 88], S.thatch);

/** A round house with a tall thatched roof. */
const roundHouse = (x: number, y: number, z: number, r: number, c: RGB): Parts => [
  part(cyl(r, r, r * 0.95, 10), c, [x, y, z]),
  part(box(r * 0.5, r * 0.75, 0.001), C.shade, [x, y, z + r * 0.98]),
  part(cone(r * 1.5, r * 1.5, 10), THATCH, [x, y + r * 0.85, z]),
];

/** Benin: moat, rampart and gates, with the courts of the palace and the wards inside. */
function beninIya(): Parts {
  const out: Parts = [part(cyl(0.186, 0.188, 0.0016, 44), C.grass, [0, 0, 0])];
  const H = 0.04;
  const g0 = 0.006;
  const rO = (y: number) => 0.149 - 0.0235 * (y / H);
  const rI = (y: number) => 0.1 + 0.014 * (y / H);
  // The outer bank, the water in the moat and the ground of the city.
  out.push(
    part(
      sweep(
        [
          [0.186, 0.0014],
          [0.176, 0.01],
          [0.17, 0.01],
          [0.163, 0.002],
        ],
        0,
        TAU,
        48,
      ),
      [120, 132, 74],
    ),
  );
  out.push(
    part(
      sweep(
        [
          [0.17, 0.0036],
          [0.14, 0.0036],
        ],
        0,
        TAU,
        40,
      ),
      WATER,
    ),
  );
  out.push(part(cyl(0.106, 0.106, g0, 36), [190, 132, 94], [0, 0, 0]));
  const gates = [0, 2.2, TAU - 2.2];
  gates.forEach((g, i) => {
    const next = i === 2 ? TAU : gates[i + 1]!;
    const [a0, a1] = [g + 0.085, next - 0.085];
    const n = 17;
    out.push(
      part(
        sweep(
          [
            [rO(0), 0],
            [rO(H * 0.5) + 0.001, H * 0.5],
            [rO(H), H],
          ],
          a0,
          a1,
          n,
        ),
        RED,
      ),
    );
    out.push(
      part(
        sweep(
          [
            [rO(H), H],
            [rI(H), H],
            [rI(0.004), 0.004],
          ],
          a0,
          a1,
          n,
        ),
        RED2,
      ),
    );
    // The ends of each stretch, and floors within it for the time of building.
    for (const [an, s] of [
      [a0, 1],
      [a1, -1],
    ] as const) {
      const q = ([r, y]: readonly [number, number]): V3 => [Math.sin(an) * r, y, Math.cos(an) * r];
      const [p0, p1, p2, p3] = [q([rO(0), 0]), q([rO(H), H]), q([rI(H), H]), q([rI(0), 0])];
      out.push(part(mesh(s > 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2]), RED2));
    }
    for (const f of cores(rO, rI, g0, H)) out.push(part(sweep(f, a0, a1, n), RED2));
    // Gatehouse: ribbed earth piers, a deep passage, a steep thatched roof; the causeway before it.
    const gate: Parts = [part(box(0.02, 0.0105, 0.05), C.earth, [0, 0, 0.158])];
    for (const s of [-1, 1]) {
      gate.push(part(lean(0.011, 0.034, 0.038, 0.9), RED, [s * 0.0145, 0, 0.121]));
      for (let j = 0; j < 4; j++)
        gate.push(part(box(0.0114, 0.0012, 0.0346), RED2, [s * 0.0145, 0.008 + j * 0.008, 0.121]));
    }
    gate.push(
      part(box(0.02, 0.006, 0.026), C.wood, [0, 0.031, 0.121]),
      part(box(0.018, 0.0062, 0.05), C.earth, [0, 0, 0.115]),
    );
    gate.push(
      part(gable(0.052, 0.044, 0.024), THATCH, [0, 0.0375, 0.121]),
      part(box(0.054, 0.0016, 0.0026), C.wood, [0, 0.061, 0.121]),
    );
    out.push(...put(gate, 0, 0, 0, g));
  });
  // Houses round a court: four ranges under deep thatch.
  const court = (x: number, z: number, w: number, rot = 0, hh = 0.0095): void => {
    const k = Math.SQRT1_2;
    const p: Parts = [
      part(box(w, hh, w), RED, [0, 0, 0]),
      part(box(w * 0.42, 0.0006, w * 0.42), C.shade, [0, hh, 0]),
      part(
        sweep(
          [
            [w * 1.14 * k, hh * 0.88],
            [w * 0.7 * k, hh + w * 0.24],
            [w * 0.4 * k, hh * 1.05],
          ],
          Math.PI / 4,
          Math.PI / 4 + TAU,
          4,
        ),
        THATCH,
      ),
    ];
    p.push(part(box(w * 0.16, hh * 0.85, 0.0012), C.shade, [0, 0, w * 0.501]));
    out.push(...put(p, x, g0, z, rot));
  };
  court(0, -0.036, 0.05, 0, 0.0125);
  court(-0.044, -0.026, 0.032);
  court(0.044, -0.026, 0.032);
  // The turret over the palace gate.
  out.push(
    part(lean(0.014, 0.014, 0.024, 0.9), RED, [0, g0, -0.006]),
    part(box(0.0055, 0.012, 0.001), C.shade, [0, g0, 0.0012]),
    part(hip(0.021, 0.021, 0.034), THATCH, [0, g0 + 0.0235, -0.006]),
  );
  for (const [x, z, w] of [
    [-0.028, 0.03, 0.024],
    [0.028, 0.03, 0.024],
    [-0.062, 0.018, 0.025],
    [0.062, 0.018, 0.025],
    [-0.03, 0.066, 0.023],
    [0.03, 0.066, 0.023],
    [-0.06, 0.05, 0.021],
    [0.06, 0.05, 0.021],
    [-0.034, -0.076, 0.022],
    [0.034, -0.076, 0.022],
    [0, -0.084, 0.02],
    [-0.074, -0.014, 0.018],
    [0.074, -0.014, 0.018],
  ] as const)
    court(x, z, w, 0);
  [0.42, 1.2, 1.72, 2.72, 3.5, 4.36, 4.95, 5.86].forEach((an, i) => {
    const [x, z] = [Math.sin(an) * 0.177, Math.cos(an) * 0.177];
    out.push(
      ...(i % 3 === 1
        ? palm(x, z, 0.044, i, 0.006)
        : treeOf(x, z, 0.032 + (i % 3) * 0.004, 'round', 0.006)),
    );
  });
  return out;
}

const MUD: RGB = named([204, 158, 108], S.mud);
const MUD2: RGB = named([218, 176, 126], S.mud);

/** Djenné: the great earthen mosque on its platform, with two massive towers. */
function djenneMosque(): Parts {
  const out: Parts = [
    part(loft(rect(0.196, 0.15), rect(0.188, 0.142), 0, 0.012), C.mud, [0, 0, 0]),
    ...stairs(0.034, 0.092, 0.012, 0.022, 5, MUD2, 0, 0),
  ];
  const y = 0.0115;
  const [W, D, h] = [0.158, 0.108, 0.043];
  const hz = -0.018;
  // The hall across the back, an open court of galleries in front of it hidden by the high front.
  out.push(
    part(lean(W, 0.07, h, 0.985), MUD, [0, y, hz - 0.019]),
    part(box(W * 0.95, 0.001, 0.063), MUD2, [0, y + h, hz - 0.019]),
  );
  out.push(part(lean(W, 0.009, h + 0.003, 0.985, 0.7), MUD, [0, y, 0.041]));
  for (const s of [-1, 1])
    out.push(part(lean(0.016, 0.052, h * 0.86, 0.94), MUD, [s * (W / 2 - 0.008), y, 0.014]));
  for (let i = 0; i < 8; i++)
    out.push(part(box(0.0065, h * 0.55, 0.001), C.shade, [(i - 3.5) * 0.0155, y, hz + 0.0165]));
  // Vent caps on the roof, in rows.
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 3; j++)
      out.push(
        part(cyl(0.0014, 0.0018, 0.0026, 6), C.brick, [
          (i - 4) * 0.016,
          y + h + 0.0008,
          hz - 0.037 + j * 0.018,
        ]),
      );
  // Ribs ending in pinnacles on every side.
  for (let i = 0; i < 9; i++) {
    const x = (i / 8 - 0.5) * (W - 0.038);
    if (i !== 4) out.push(pier(x, y, 0.0455, 0.0085, h + 0.018, i % 2 ? MUD : MUD2));
    out.push(pier(x, y, -0.0725, 0.0085, h + 0.014, i % 2 ? MUD2 : MUD));
    if (i < 8 && i !== 3 && i !== 4)
      out.push(
        part(box(0.0032, 0.011, 0.001), C.shade, [x + 0.0075, y, 0.0457]),
        part(box(0.0028, 0.0045, 0.001), C.shade, [x + 0.0075, y + 0.021, 0.0452]),
      );
  }
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1])
      out.push(pier(s * (W / 2), y, 0.024 - i * 0.0185, 0.0085, h + 0.013, i % 2 ? MUD : MUD2));
  beams(out, 0, y + 0.031, 0.047, 16, W - 0.05);
  // The door bay.
  out.push(
    part(lean(0.024, 0.014, h + 0.011, 0.9), MUD2, [0, y, 0.0445]),
    part(box(0.0075, 0.0185, 0.001), C.shade, [0, y, 0.0518]),
  );
  for (const [x, t] of [
    [-0.0105, 0.02],
    [0, 0.021],
    [0.0105, 0.02],
  ] as const)
    out.push(pier(x, y + (x ? 0 : h + 0.007), 0.0485, 0.0072, x ? h + t : 0.013, MUD2));
  beams(out, 0, y + 0.03, 0.0522, 3, 0.012);
  // The two towers.
  for (const s of [-1, 1]) {
    const x = s * (W / 2 - 0.0085);
    const p: Parts = [
      part(lean(0.031, 0.031, 0.06, 0.8), MUD, [0, 0, 0]),
      part(lean(0.02, 0.02, 0.02, 0.78), MUD2, [0, 0.0595, 0]),
      pier(0, 0.078, 0, 0.011, 0.015, MUD2),
      part(new THREE.SphereGeometry(0.0021, 7, 5), C.lime, [0, 0.0935, 0]),
    ];
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        p.push(
          pier(a * 0.0135, 0, b * 0.0135, 0.0082, 0.071, MUD2),
          pier(a * 0.0082, 0.0585, b * 0.0082, 0.0056, 0.027, MUD2),
        );
    for (let q = 0; q < 4; q++)
      for (let k = 0; k < 4; k++)
        beams(p, 0, 0.014 + k * 0.0125, 0.0142 - k * 0.0006, 3, 0.014, (q * Math.PI) / 2);
    p.push(part(box(0.0052, 0.012, 0.001), C.shade, [0, 0, 0.0157]));
    out.push(...put(p, x, y, 0.0405));
  }
  void D;
  return out;
}

/** Timbuktu: low earthen halls, the great tapering minaret and a small one. */
function djinguereber(): Parts {
  const grey: RGB = named([204, 180, 148], S.mud);
  const lit: RGB = named([220, 198, 166], S.mud);
  const [W, D, h] = [0.19, 0.142, 0.021];
  const out: Parts = [part(box(W + 0.03, 0.002, D + 0.034), [208, 178, 132], [0, 0, 0])];
  const y = 0.0018;
  // Halls round two open courts.
  const slab = (x: number, z: number, w: number, d: number, hh = h) => {
    out.push(
      part(lean(w, d, hh, 0.99), grey, [x, y, z]),
      part(box(w * 0.93, 0.0008, d * 0.93), lit, [x, y + hh, z]),
    );
    for (const s of [-1, 1])
      out.push(
        part(box(w * 0.985, 0.003, 0.002), lit, [x, y + hh, z + s * (d / 2 - 0.0016)]),
        part(box(0.002, 0.003, d * 0.97), lit, [x + s * (w / 2 - 0.0016), y + hh, z]),
      );
  };
  slab(0, -0.034, W, 0.074, h + 0.004);
  slab(-0.0775, 0.037, 0.035, 0.068);
  slab(0.012, 0.037, 0.022, 0.068);
  slab(0.0835, 0.037, 0.023, 0.068);
  slab(0, 0.0655, W, 0.011);
  for (const [x, w] of [
    [-0.03, 0.058],
    [0.047, 0.044],
  ] as const)
    for (let i = 0; i < 5; i++)
      out.push(
        part(box(w * 0.13, h * 0.62, 0.001), C.shade, [x + ((i + 0.5) / 5 - 0.5) * w, y, 0.0036]),
      );
  // Buttresses and doors along the walls.
  for (let i = 0; i < 14; i++) {
    const x = (i / 13 - 0.5) * (W - 0.004);
    out.push(
      pier(x, y, D / 2, 0.0066, h + (i % 4 ? 0.008 : 0.015), lit),
      pier(x, y, -D / 2, 0.0066, h + 0.011, lit),
    );
    if (i < 13 && i % 2)
      out.push(part(box(0.0052, 0.0115, 0.001), C.shade, [x + W / 26, y, D / 2 + 0.0001]));
  }
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1])
      out.push(pier((s * W) / 2, y, (i / 8 - 0.5) * (D - 0.02), 0.0066, h + 0.008, lit));
  for (let i = 0; i < 9; i++)
    for (let j = 0; j < 3; j++)
      out.push(
        part(box(0.003, 0.0022, 0.003), C.brick, [
          (i - 4) * 0.019,
          y + h + 0.0045,
          -0.058 + j * 0.02,
        ]),
      );
  // The great minaret over the hall, rough with beams.
  const tower = (x: number, z: number, w: number, hh: number, rows: number, n: number) => {
    const p: Parts = [
      part(lean(w, w, hh * 0.52, 0.72), grey, [0, 0, 0]),
      part(lean(w * 0.72, w * 0.72, hh * 0.38, 0.62), grey, [0, hh * 0.5195, 0]),
      part(dome(1, 8), lit, [0, hh * 0.895, 0], 0, [w * 0.21, hh * 0.05, w * 0.21]),
      pier(0, hh * 0.92, 0, w * 0.26, hh * 0.13, lit),
    ];
    for (let q = 0; q < 4; q++)
      for (let k = 0; k < rows; k++) {
        const u = (k + 0.7) / rows;
        const half = (w / 2) * (u < 0.58 ? 1 - 0.483 * u : 0.72 - 0.65 * (u - 0.58));
        beams(p, 0, hh * 0.9 * u, half, n, half * 1.3, (q * Math.PI) / 2, 0.0056);
      }
    p.push(part(box(w * 0.14, hh * 0.08, 0.001), C.shade, [0, hh * 0.82, w * 0.255]));
    out.push(...put(p, x, y, z));
  };
  tower(-0.046, -0.026, 0.042, 0.1, 8, 5);
  tower(0.062, -0.046, 0.019, 0.053, 4, 3);
  out.push(
    part(lean(0.044, 0.02, h + 0.011, 0.95), lit, [-0.046, y, 0.0655]),
    part(box(0.0105, 0.02, 0.001), C.shade, [-0.046, y, 0.0757]),
  );
  for (const s of [-1, 1]) out.push(pier(-0.046 + s * 0.02, y, 0.0735, 0.0085, h + 0.02, lit));
  for (const [x, z, k] of [
    [0.1, 0.082, 0.042],
    [0.108, 0.07, 0.034],
    [-0.106, 0.08, 0.038],
  ] as const)
    out.push(...palm(x, z, k, x * 50));
  return out;
}

/** An uneven rock with a level top, sides breaking away to the foot. */
export function crag(rx: number, rz: number, h: number, c: RGB, topC: RGB, k = 0.78): Parts {
  const n = 22;
  const ring = (s: number, seed: number): Ring =>
    Array.from({ length: n }, (_, i) => {
      const t = (i / n) * TAU;
      const e = 1 / Math.max(Math.abs(Math.cos(t)), Math.abs(Math.sin(t))) ** 0.6;
      const r = s * e * (1 + 0.05 * Math.sin(i * 2.3 + seed) + 0.035 * Math.sin(i * 4.1 + seed));
      return [Math.sin(t) * r * rx, Math.cos(t) * r * rz];
    });
  const [a, b, m] = [ring(1, 0), ring(k, 1), ring((1 + k) / 2 + 0.03, 2)];
  return [
    part(loft(a, m, 0, h * 0.5, false), c),
    part(loft(m, b, h * 0.5, h, false), c),
    part(loft(b, b, h - 0.0001, h), topC),
  ];
}

/** Old Dongola: the two-storey throne hall on its rock. */
function dongolaThroneHall(): Parts {
  const stone: RGB = named([222, 200, 160], S.stone);
  const plaster: RGB = named([240, 230, 208], S.plaster);
  const trim: RGB = [178, 88, 60];
  const yb = 0.03;
  const out: Parts = [...crag(0.084, 0.066, yb, named([168, 122, 82], S.land), [192, 152, 108])];
  const [W, D] = [0.082, 0.056];
  const [h1, h2] = [0.027, 0.031];
  const z0 = -0.004;
  out.push(
    part(lean(W, D, h1, 0.985), stone, [0, yb - 0.001, z0]),
    part(box(W + 0.001, 0.0016, D + 0.001), trim, [0, yb + h1 - 0.001, z0]),
    part(box(W * 0.94, 0.0002, D * 0.92), C.sand, [0, yb + h1 + 0.0006, z0]),
  );
  const y2 = yb + h1;
  out.push(
    part(lean(W * 0.975, D * 0.97, h2, 0.985), plaster, [0, y2, z0]),
    part(box(W * 0.985, 0.0018, D * 0.985), trim, [0, y2 + h2 - 0.003, z0]),
  );
  out.push(
    part(box(W, 0.0035, D), plaster, [0, y2 + h2 - 0.0012, z0]),
    part(box(W - 0.005, 0.001, D - 0.005), stone, [0, y2 + h2 + 0.002, z0]),
  );
  // The square hall raised in the middle, and the stair house with its vault.
  out.push(
    part(box(0.03, 0.007, 0.024), plaster, [0.004, y2 + h2 + 0.002, z0]),
    part(box(0.026, 0.0008, 0.02), stone, [0.004, y2 + h2 + 0.0088, z0]),
  );
  out.push(
    part(box(0.014, 0.0055, 0.011), plaster, [-0.03, y2 + h2 + 0.002, z0 - 0.014]),
    part(
      cyl(0.0055, 0.0055, 0.014, 12),
      plaster,
      [-0.037, y2 + h2 + 0.0072, z0 - 0.014],
      0,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  const win = (x: number, y: number, w: number, h: number, side: 0 | 1 | -1 | 2) => {
    const p: Parts = [
      part(box(w + 0.002, h + 0.0014, 0.0008), trim, [0, y - 0.0005, 0]),
      part(box(w, h, 0.0014), C.shade, [0, y, 0]),
      part(cyl(w / 2, w / 2, 0.0014, 10), C.shade, [0, y + h, -0.0007], 0, [1, 1, 1], Math.PI / 2),
    ];
    const rot = side === 0 ? 0 : side === 2 ? Math.PI : (side * Math.PI) / 2;
    const off = side === 0 || side === 2 ? D * 0.4835 : W * 0.486;
    out.push(
      ...put(
        p.map((g) => g.translate(x, 0, off)),
        0,
        0,
        z0,
        rot,
      ),
    );
  };
  for (const side of [0, 1, -1, 2] as const) {
    const n = side === 0 || side === 2 ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 0.0155;
      if (side === 0 && i === 2) continue;
      win(x, y2 + 0.007, 0.0058, 0.0095, side);
    }
    const low: Parts = [];
    for (let i = 0; i < n; i++)
      if (side || i !== 2)
        low.push(
          part(box(0.0032, 0.0042, 0.001), C.shade, [
            (i - (n - 1) / 2) * 0.0155,
            yb + 0.013,
            (n === 5 ? D : W) / 2 - 0.0001,
          ]),
        );
    out.push(...put(low, 0, 0, z0, side === 2 ? Math.PI : (side * Math.PI) / 2));
  }
  // The balcony of audience over the door, and the stair up the rock.
  win(0, y2 + 0.001, 0.0092, 0.0165, 0);
  const zf = z0 + D / 2;
  out.push(part(box(0.018, 0.0018, 0.007), C.wood, [0, y2 - 0.0006, zf + 0.0028]));
  for (let i = 0; i < 5; i++)
    out.push(
      part(box(0.0009, 0.0045, 0.0009), C.wood, [(i - 2) * 0.0042, y2 + 0.001, zf + 0.0058]),
    );
  out.push(
    part(box(0.018, 0.0009, 0.0011), C.wood, [0, y2 + 0.0052, zf + 0.0058]),
    part(box(0.011, 0.0165, 0.0014), stone, [0, yb, zf + 0.0002]),
    part(box(0.0075, 0.0135, 0.0018), C.shade, [0, yb, zf + 0.0004]),
  );
  out.push(...stairs(0.018, 0.1, yb - 0.0008, 0.046, 11, stone));
  out.push(
    ...palm(-0.078, 0.052, 0.04, 1),
    ...palm(0.08, 0.048, 0.044, 2),
    ...palm(0.086, 0.034, 0.034, 0.4),
  );
  return out;
}

/** Aksum: Ezana's stele standing among older stones, the greatest one long fallen. */
function ezanaStele(): Parts {
  const st: RGB = [150, 154, 138];
  const lit: RGB = [184, 186, 166];
  const deep: RGB = [112, 116, 102];
  const out: Parts = [part(cyl(0.104, 0.108, 0.0018, 32), C.grass, [0, 0, 0], 0, [1, 1, 0.82])];
  // Stone terrace over the tombs.
  out.push(
    part(box(0.15, 0.0045, 0.058), C.stone, [0.004, 0.0012, 0.002]),
    part(box(0.144, 0.0009, 0.052), C.earth, [0.004, 0.0055, 0.002]),
    ...stairs(0.02, 0.046, 0.0045, 0.014, 3, lit, 0, 0.0012),
  );
  const y = 0.006;
  // The carved shaft: storeys marked by rows of beam ends, paired windows, sunk bays.
  const shaft = (n: number, h: number, w: number, d: number, head: boolean): Parts => {
    const k = 0.74;
    const p: Parts = [part(lean(w, d, h, k), st, [0, 0, 0])];
    const at = (u: number) => 1 - (1 - k) * u;
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / (n + 0.6);
      const [ww, dd] = [w * at(u), d * at(u)];
      p.push(part(box(ww * 1.05, h * 0.016, dd * 1.09), lit, [0, h * u - h * 0.016, 0]));
      if (i === 0) continue;
      const yy = h * (u - 0.62 / (n + 0.6));
      const [w2, d2] = [w * at(u - 0.05), d * at(u - 0.05)];
      for (const s of [-1, 1]) {
        p.push(part(box(w2 * 0.19, h * 0.04, d2 * 1.02), C.shade, [s * w2 * 0.23, yy, 0]));
        p.push(
          part(box(w2 * 0.05, h * 0.046, d2 * 1.045), lit, [s * w2 * 0.23, yy - h * 0.002, 0]),
        );
      }
      p.push(part(box(w2 * 1.012, h * 0.036, d2 * 0.3), C.shade, [0, yy, 0]));
    }
    p.push(
      part(box(w * 0.5, h * 0.075, d * 1.03), lit, [0, 0, 0]),
      part(box(w * 0.34, h * 0.062, d * 1.06), deep, [0, 0, 0]),
    );
    if (head) {
      const r = (w * k) / 2;
      p.push(part(cyl(r, r, d * k, 18), st, [0, h, -(d * k) / 2], 0, [1, 1, 1], Math.PI / 2));
      p.push(
        part(
          cyl(r * 0.58, r * 0.58, d * k * 1.06, 14),
          deep,
          [0, h - r * 0.12, -(d * k * 1.06) / 2],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
    }
    return p;
  };
  out.push(
    part(box(0.048, 0.003, 0.033), C.pale, [0, y - 0.0006, 0]),
    part(box(0.037, 0.0052, 0.025), C.stone, [0, y - 0.0006, 0]),
  );
  out.push(...put(shaft(9, 0.134, 0.0255, 0.0155, true), 0, y + 0.004, 0));
  // The greatest stele, lying in three pieces.
  const lie = (x: number, z: number, rot: number, len: number, w: number, tilt: number) => {
    const g = shaft(3, len, w, w * 0.62, false);
    for (const q of g)
      q.rotateX(-Math.PI / 2)
        .translate(0, w * 0.31, 0)
        .rotateX(tilt);
    out.push(...put(g, x, 0.0045, z, rot));
  };
  lie(-0.024, 0.046, 1.32, 0.036, 0.0225, 0);
  lie(-0.061, 0.039, 1.5, 0.026, 0.02, 0.05);
  lie(-0.09, 0.041, 1.16, 0.018, 0.0165, 0.1);
  // Rough and lesser stelae.
  for (const [x, z, h, r, t] of [
    [-0.03, -0.004, 0.058, 0.1, 0.03],
    [0.03, -0.006, 0.07, -0.1, -0.04],
    [0.05, 0.008, 0.04, 0.2, 0.06],
    [-0.048, 0.006, 0.036, -0.2, -0.05],
    [0.067, -0.008, 0.046, 0, 0.03],
    [-0.062, -0.014, 0.027, 0.3, 0.1],
    [0.074, 0.02, 0.022, 0.4, -0.1],
    [0.016, 0.02, 0.02, 0.1, 0.1],
    [0.036, 0.024, 0.026, -0.3, -0.07],
  ] as const) {
    const g = lean(0.0092, 0.0056, h, 0.72);
    out.push(
      part(g, lit, [x, y, z], r, [1, 1, 1], 0, t),
      part(
        dome(0.0034, 7),
        lit,
        [x - Math.sin(t) * h, y + h * Math.cos(t) - 0.0004, z],
        r,
        [1, 0.8, 0.62],
      ),
    );
  }
  // Round houses and trees at the edge of the field.
  out.push(
    ...roundHouse(-0.066, 0.0016, -0.052, 0.0078, C.stone),
    ...roundHouse(-0.044, 0.0016, -0.06, 0.0068, C.stone),
    ...roundHouse(0.06, 0.0016, -0.054, 0.0078, C.stone),
  );
  out.push(
    ...treeOf(0.086, 0.032, 0.038, 'round'),
    ...treeOf(-0.086, -0.018, 0.034, 'round'),
    ...treeOf(0.03, -0.064, 0.03, 'cypress'),
    ...treeOf(-0.018, -0.066, 0.034, 'cypress'),
  );
  return out;
}

const CORAL: RGB = named([238, 228, 206], S.plaster);
const CORAL2: RGB = named([214, 200, 170], S.stone);
const DUST: RGB = [214, 192, 148];

/** A pointed opening with its frame, facing +z. */
export const pointed = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  rim?: RGB,
): Parts => {
  const a = (k: number, dz: number, c: RGB, up: number): THREE.BufferGeometry => {
    const s = new THREE.Shape();
    const [hw, hh] = [(w / 2) * k, h * up];
    s.moveTo(-hw, 0);
    s.lineTo(hw, 0);
    s.lineTo(hw, hh * 0.58);
    s.quadraticCurveTo(hw * 0.95, hh * 0.84, 0, hh);
    s.quadraticCurveTo(-hw * 0.95, hh * 0.84, -hw, hh * 0.58);
    return part(
      new THREE.ExtrudeGeometry(s, { depth: dz, bevelEnabled: false, curveSegments: 3 }),
      c,
      [x, y, z],
    );
  };
  return rim ? [a(1.36, 0.001, rim, 1.16), a(1, 0.0016, C.shade, 1)] : [a(1, 0.001, C.shade, 1)];
};

/** Mogadishu: a small coral mosque, two conical domes, a marble doorway to its court. */
function fakhrAlDin(): Parts {
  const out: Parts = [
    part(box(0.128, 0.003, 0.128), DUST, [0, 0, 0.004]),
    part(box(0.112, 0.0012, 0.11), C.court, [0, 0.0024, 0.004]),
  ];
  const y = 0.0034;
  const [W, D, h] = [0.102, 0.05, 0.029];
  const zc = -0.0245;
  out.push(
    part(box(W, h, D), CORAL, [0, y, zc]),
    part(box(W - 0.005, 0.0008, D - 0.005), CORAL2, [0, y + h, zc]),
  );
  // Cresting along the roof.
  for (let i = 0; i < 15; i++)
    for (const s of [-1, 1])
      out.push(
        part(
          cone(0.0026, 0.0056, 4),
          MARBLE,
          [(i / 14 - 0.5) * (W - 0.004), y + h, zc + s * (D / 2 - 0.0014)],
          Math.PI / 4,
        ),
      );
  for (let i = 1; i < 8; i++)
    for (const s of [-1, 1])
      out.push(
        part(
          cone(0.0026, 0.0056, 4),
          MARBLE,
          [s * (W / 2 - 0.0014), y + h, zc + (i / 8 - 0.5) * (D - 0.003)],
          Math.PI / 4,
        ),
      );
  // Two conical domes on many-sided drums with small windows.
  for (const [x, z, r, hh] of [
    [-0.02, -0.022, 0.0165, 0.034],
    [0.028, -0.025, 0.0125, 0.024],
  ] as const) {
    out.push(
      part(cyl(r, r, 0.0085, 12), CORAL, [x, y + h, z]),
      part(cyl(r * 1.08, r * 1.08, 0.0014, 12), MARBLE, [x, y + h + 0.0078, z]),
    );
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * TAU;
      out.push(
        part(
          box(0.002, 0.0044, 0.001),
          C.shade,
          [x + Math.sin(t) * r * 0.985, y + h + 0.002, z + Math.cos(t) * r * 0.985],
          t,
        ),
      );
    }
    out.push(
      part(cone(r, hh, 12), MARBLE, [x, y + h + 0.0091, z]),
      part(cyl(0.0005, 0.0006, 0.007, 4), C.gold, [x, y + h + hh + 0.008, z]),
    );
  }
  // The porch before the hall: pointed arches between round columns.
  const zp = zc + D / 2;
  out.push(
    part(box(W * 0.94, 0.0245, 0.013), CORAL, [0, y, zp + 0.0064]),
    part(box(W * 0.96, 0.0013, 0.0155), MARBLE, [0, y + 0.0245, zp + 0.007]),
  );
  for (let i = 0; i < 6; i++) {
    const x = (i / 5 - 0.5) * W * 0.9;
    out.push(
      part(cyl(0.0019, 0.0021, 0.015, 8), MARBLE, [x, y, zp + 0.0138]),
      part(box(0.0052, 0.0022, 0.0042), MARBLE, [x, y + 0.0145, zp + 0.0138]),
    );
    if (i < 5) out.push(...pointed(x + W * 0.09, y, zp + 0.0129, 0.0125, 0.0195));
  }
  // The court with its pool, low walls and the tall carved doorway.
  out.push(
    part(cyl(0.0085, 0.0085, 0.003, 12), MARBLE, [-0.024, y, 0.034]),
    part(cyl(0.0068, 0.0068, 0.0033, 12), WATER, [-0.024, y, 0.034]),
  );
  for (const s of [-1, 1]) {
    out.push(
      part(box(0.003, 0.0125, 0.054), CORAL, [s * (W / 2 - 0.0015), y, 0.0275]),
      part(box(0.036, 0.0125, 0.003), CORAL, [s * 0.033, y, 0.054]),
    );
    for (let i = 0; i < 6; i++)
      out.push(
        part(
          cone(0.0019, 0.0036, 4),
          MARBLE,
          [s * (0.0175 + i * 0.0062), y + 0.0125, 0.054],
          Math.PI / 4,
        ),
      );
  }
  out.push(
    part(box(0.031, 0.026, 0.009), MARBLE, [0, y, 0.0545]),
    part(box(0.026, 0.0205, 0.0004), CORAL2, [0, y, 0.0591]),
    ...pointed(0, y, 0.0592, 0.011, 0.0165, MARBLE),
  );
  for (let i = 0; i < 5; i++)
    out.push(
      part(cone(0.003, 0.0056, 4), MARBLE, [(i - 2) * 0.0064, y + 0.026, 0.0545], Math.PI / 4),
    );
  out.push(...stairs(0.022, 0.069, 0.0034, 0.009, 2, MARBLE));
  out.push(
    ...palm(-0.06, 0.052, 0.052, 1),
    ...palm(0.061, 0.058, 0.046, 2.2),
    ...palm(0.062, -0.02, 0.05, 0.6),
    ...palm(-0.061, 0.012, 0.04, 0.2),
  );
  return out;
}

/** Gedi: the walled coral town in its forest: palace, great mosque, houses and pillar tombs. */
function gedi(): Parts {
  const [HW, HD] = [0.17, 0.145];
  const out: Parts = [
    part(cyl(0.24, 0.244, 0.0018, 40), [104, 122, 66], [0, 0, 0], 0, [1, 1, 0.86]),
    part(box(HW * 2, 0.0026, HD * 2), DUST, [0, 0, 0]),
  ];
  const y = 0.0024;
  // The town wall with its gates.
  for (const [x, z, w, d] of [
    [-0.095, HD, 0.15, 0.005],
    [0.095, HD, 0.15, 0.005],
    [0, -HD, HW * 2, 0.005],
    [-HW, -0.075, 0.005, 0.14],
    [-HW, 0.085, 0.005, 0.12],
    [HW, 0, 0.005, HD * 2],
  ] as const)
    out.push(
      part(box(w, 0.0125, d), CORAL2, [x, 0, z]),
      part(box(w + 0.001, 0.0014, d + 0.0014), CORAL, [x, 0.0125, z]),
    );
  for (const s of [-1, 1]) out.push(part(box(0.01, 0.019, 0.011), CORAL, [s * 0.021, 0, HD]));
  out.push(part(box(0.046, 0.0045, 0.01), CORAL, [0, 0.0175, HD]));
  // Houses of coral stone with flat roofs and sunken courts.
  const house = (x: number, z: number, w: number, d: number, h: number, rot = 0): void => {
    const c = d * 0.38;
    const p: Parts = [
      part(box(w, h, d - c), CORAL, [0, 0, -c / 2]),
      part(box(w * 0.95, 0.0009, (d - c) * 0.9), DUST, [0, h, -c / 2]),
    ];
    for (const s of [-1, 1])
      p.push(
        part(box(0.0026, h * 0.62, c), CORAL, [s * (w / 2 - 0.0013), 0, d / 2 - c / 2]),
        part(box(w * 0.36, h * 0.62, 0.0026), CORAL, [s * w * 0.32, 0, d / 2 - 0.0013]),
      );
    p.push(part(box(w * 0.92, 0.0005, c * 0.9), [176, 156, 120], [0, 0, d / 2 - c / 2]));
    for (let i = 0; i < 3; i++)
      p.push(
        part(box(w * 0.14, h * 0.62, 0.001), C.shade, [(i - 1) * w * 0.29, 0, d / 2 - c + 0.0002]),
      );
    out.push(...put(p, x, y, z, rot));
  };
  // The palace: a tall gate with a pointed arch, courts of audience behind.
  const px = -0.052;
  out.push(
    part(box(0.124, 0.0175, 0.004), CORAL2, [px, y, 0.0045]),
    part(box(0.004, 0.0175, 0.104), CORAL2, [px - 0.06, y, -0.0455]),
    part(box(0.004, 0.0175, 0.104), CORAL2, [px + 0.06, y, -0.0455]),
    part(box(0.124, 0.0175, 0.004), CORAL2, [px, y, -0.0955]),
  );
  out.push(
    part(box(0.034, 0.03, 0.009), CORAL, [px, y, 0.0065]),
    part(box(0.0365, 0.0018, 0.0112), MARBLE, [px, y + 0.03, 0.0065]),
    ...pointed(px, y, 0.0111, 0.0135, 0.0215, MARBLE),
  );
  house(px - 0.029, -0.074, 0.054, 0.036, 0.0185);
  house(px + 0.029, -0.076, 0.05, 0.034, 0.0225);
  house(px + 0.036, -0.036, 0.038, 0.032, 0.0165);
  house(px - 0.036, -0.034, 0.038, 0.032, 0.0155);
  // The great mosque: a long flat hall, its side porch, the well.
  out.push(
    part(box(0.062, 0.0175, 0.042), CORAL, [0.108, y, 0.01]),
    part(box(0.058, 0.0009, 0.038), DUST, [0.108, y + 0.0175, 0.01]),
    part(box(0.016, 0.0125, 0.034), CORAL, [0.147, y, 0.008]),
    part(box(0.013, 0.014, 0.008), CORAL, [0.108, y, -0.0145]),
  );
  for (let i = 0; i < 4; i++)
    out.push(...pointed(0.0865 + i * 0.0145, y, 0.0311, 0.0062, 0.0125, MARBLE));
  out.push(
    part(cyl(0.006, 0.006, 0.0045, 12), CORAL2, [0.086, y, 0.05]),
    part(cyl(0.0044, 0.0044, 0.0047, 12), C.shade, [0.086, y, 0.05]),
  );
  // Pillar tombs: panelled walls and tall fluted pillars.
  const tomb = (x: number, z: number, k: number): void => {
    out.push(
      part(box(0.03 * k, 0.0105 * k, 0.024 * k), CORAL, [x, y, z]),
      part(box(0.0315 * k, 0.0013, 0.0255 * k), MARBLE, [x, y + 0.0105 * k, z]),
      part(box(0.022 * k, 0.0008, 0.016 * k), C.earth, [x, y + 0.0112 * k, z]),
    );
    for (let i = 0; i < 3; i++)
      out.push(
        part(box(0.0066 * k, 0.0066 * k, 0.0006), CORAL2, [
          x + (i - 1) * 0.0092 * k,
          y + 0.002 * k,
          z + 0.0121 * k,
        ]),
      );
    out.push(
      part(cyl(0.0044 * k, 0.0056 * k, 0.045 * k, 8), MARBLE, [x, y + 0.009 * k, z + 0.004 * k]),
      part(cyl(0.0056 * k, 0.005 * k, 0.0024 * k, 8), CORAL, [x, y + 0.0535 * k, z + 0.004 * k]),
      part(dome(0.0032 * k, 8), C.turquoise, [x, y + 0.0555 * k, z + 0.004 * k]),
    );
  };
  tomb(-0.112, 0.064, 1.16);
  tomb(0.052, 0.078, 0.86);
  tomb(0.022, -0.012, 0.6);
  for (const [x, z, w, d, h, r] of [
    [-0.062, 0.062, 0.042, 0.036, 0.0165, 0],
    [-0.052, 0.112, 0.044, 0.034, 0.015, 0.06],
    [-0.126, 0.114, 0.04, 0.034, 0.0165, -0.05],
    [0.104, 0.084, 0.038, 0.034, 0.0155, 0.04],
    [0.058, 0.118, 0.036, 0.03, 0.014, 0],
    [0.128, 0.12, 0.046, 0.032, 0.018, 0],
    [0.052, -0.052, 0.042, 0.034, 0.0155, 0],
    [0.108, -0.058, 0.044, 0.038, 0.019, 0],
    [0.05, -0.108, 0.044, 0.034, 0.0165, 0],
    [0.118, -0.112, 0.046, 0.036, 0.015, 0],
    [-0.1, -0.12, 0.042, 0.03, 0.0145, 0],
    [-0.03, -0.12, 0.046, 0.03, 0.016, 0],
    [-0.142, -0.01, 0.034, 0.034, 0.0145, 1.57],
    [-0.143, -0.072, 0.034, 0.03, 0.015, 1.57],
  ] as const)
    house(x, z, w, d, h, r);
  // The forest close about the walls, and trees within.
  for (let i = 0; i < 21; i++) {
    const t = 0.34 + (i / 21) * 5.7;
    // (Beyond the walls all the way round, corners too.)
    const k = (Math.sin(t) ** 4 + Math.cos(t) ** 4) ** -0.25;
    const [x, z] = [Math.sin(t) * 0.2 * k, Math.cos(t) * 0.172 * k];
    out.push(...(i % 4 === 1 ? palm(x, z, 0.056, i) : treeOf(x, z, 0.045 + ((i * 7) % 5) * 0.005)));
  }
  out.push(...baobab(-0.206, 0.108, 0.062), ...baobab(0.212, 0.03, 0.056));
  return out;
}

/** A baobab: a swollen trunk, short boughs and a thin crown. */
export function baobab(x: number, z: number, h: number, y = 0): Parts {
  const bark: RGB = [150, 122, 96];
  const out: Parts = [part(cyl(h * 0.09, h * 0.14, h * 0.62, 8), bark, [x, y, z])];
  for (let i = 0; i < 5; i++) {
    const t = i * 1.257;
    const [cx, cz] = [Math.sin(t), Math.cos(t)];
    out.push(
      part(
        cyl(h * 0.02, h * 0.045, h * 0.34, 5),
        bark,
        [x + cx * h * 0.05, y + h * 0.56, z + cz * h * 0.05],
        0,
        [1, 1, 1],
        cz * 0.8,
        -cx * 0.8,
      ),
    );
    out.push(
      part(
        new THREE.IcosahedronGeometry(h * 0.15, 0),
        [106, 126, 66],
        [x + cx * h * 0.28, y + h * 0.84, z + cz * h * 0.28],
        t,
        [1.2, 0.6, 1.2],
      ),
    );
  }
  out.push(
    part(
      new THREE.IcosahedronGeometry(h * 0.15, 0),
      [106, 126, 66],
      [x, y + h * 0.88, z],
      0,
      [1.2, 0.6, 1.2],
    ),
  );
  return out;
}

/** Great Zimbabwe: the curved granite wall with its chevrons, inner walls and the solid cone. */
function greatEnclosure(): Parts {
  const st: RGB = named([164, 156, 138], S.stone);
  const lt: RGB = named([196, 188, 166], S.stone);
  const daga: RGB = named([198, 144, 102], S.mud);
  const out: Parts = [
    part(cyl(0.128, 0.132, 0.0018, 40), C.grass, [0, 0, 0], 0, [1, 1, 0.82]),
    part(cyl(0.1, 0.1, 0.0024, 36), [196, 160, 114], [0, 0, 0], 0, [1, 1, 0.78]),
  ];
  const oval = (t: number) => 1 + 0.03 * Math.sin(2 * t + 0.6) + 0.018 * Math.sin(3 * t);
  const k = [1, 0.78] as const;
  const wall = (
    r: number,
    w: number,
    h: number,
    a0: number,
    a1: number,
    n: number,
    kk: readonly [number, number] = k,
    x = 0,
    z = 0,
  ) => {
    const [o, i] = [
      (y: number) => r + w / 2 - (w * 0.2 * y) / h,
      (y: number) => r - w / 2 + (w * 0.12 * y) / h,
    ];
    const gs = [
      part(
        sweep(
          [
            [o(0), 0],
            [o(h), h],
          ],
          a0,
          a1,
          n,
          kk,
          oval,
        ),
        st,
      ),
      part(
        sweep(
          [
            [o(h), h],
            [i(h), h],
          ],
          a0,
          a1,
          n,
          kk,
          oval,
        ),
        lt,
      ),
      part(
        sweep(
          [
            [i(h), h],
            [i(0), 0],
          ],
          a0,
          a1,
          n,
          kk,
          oval,
        ),
        st,
      ),
    ];
    for (const f of cores(o, i, 0.0026, 0.058))
      if (f[0]![1] < h) gs.push(part(sweep(f, a0, a1, n, kk, oval), lt));
    for (const e of [a0, a1])
      gs.push(
        part(cyl(w * 0.42, w * 0.52, h, 9), st, [
          Math.sin(e) * r * kk[0] * oval(e),
          0,
          Math.cos(e) * r * kk[1] * oval(e),
        ]),
      );
    out.push(...put(gs, x, 0, z));
  };
  const H = 0.04;
  // Three doorways break the outer wall.
  wall(0.106, 0.0135, H, 0.1, 2.02, 20);
  wall(0.106, 0.0135, H, 2.2, 4.3, 22);
  wall(0.106, 0.0135, H, 4.48, TAU - 0.1, 18);
  // Chevrons and slim standing stones along the outer crest.
  for (let i = 0; i < 26; i++) {
    const t = 0.55 + i * 0.056;
    const r = 0.1106 * oval(t);
    out.push(
      part(
        box(0.0066, 0.0016, 0.0016),
        MARBLE,
        [Math.sin(t) * r, H - 0.0065, Math.cos(t) * r * 0.78],
        Math.atan2(Math.sin(t), Math.cos(t) / 0.78),
        [1, 1, 1],
        0,
        i % 2 ? 0.75 : -0.75,
      ),
    );
    if (i % 4 === 0)
      out.push(
        part(
          box(0.0024, 0.0095, 0.0018),
          C.dark,
          [Math.sin(t) * (r - 0.005), H - 0.0005, Math.cos(t) * (r - 0.005) * 0.78],
          t,
        ),
      );
  }
  // The long inner wall beside the passage, and lesser enclosures.
  wall(0.084, 0.007, 0.027, 1.0, 3.4, 18);
  wall(0.034, 0.0055, 0.0145, 1.2, 5.4, 12, [1, 0.9], -0.03, -0.012);
  wall(0.026, 0.0055, 0.0125, 3.4, 7.3, 10, [1, 0.9], 0.028, 0.034);
  // The great cone and the small one.
  const cone2 = (x: number, z: number, r: number, h: number) => {
    out.push(
      part(cyl(r * 0.52, r, h, 18), st, [x, 0.002, z]),
      part(cyl(r * 0.54, r * 0.55, h * 0.03, 18), lt, [x, 0.002 + h * 0.96, z]),
    );
    for (let i = 1; i < 6; i++) {
      const q = r * (1 - 0.48 * (i / 6)) * 1.012;
      out.push(part(cyl(q, q * 1.008, h * 0.012, 18), lt, [x, 0.002 + (h * i) / 6, z]));
    }
  };
  cone2(0.056, -0.034, 0.0145, 0.064);
  cone2(0.076, -0.016, 0.006, 0.022);
  for (const [x, z, r] of [
    [-0.046, -0.022, 0.0095],
    [-0.022, 0.006, 0.0085],
    [0.03, 0.03, 0.009],
    [-0.054, 0.032, 0.0085],
    [0.012, -0.05, 0.008],
    [0.062, 0.026, 0.0075],
  ] as const)
    out.push(...roundHouse(x, 0.0024, z, r, daga));
  out.push(
    ...treeOf(-0.124, 0.012, 0.036),
    ...treeOf(0.126, 0.03, 0.032),
    ...treeOf(-0.07, -0.099, 0.04),
    ...treeOf(0.062, -0.1, 0.044),
    ...treeOf(0.078, -0.098, 0.034),
  );
  for (const [x, z] of [
    [-0.05, 0.1],
    [0.05, 0.1],
    [0.104, 0.074],
  ] as const) {
    const [rx, rz] = [x, z];
    out.push(
      part(new THREE.IcosahedronGeometry(0.008, 1), C.rock, [rx, 0.003, rz], x * 30, [1.3, 0.7, 1]),
      part(
        new THREE.IcosahedronGeometry(0.005, 1),
        C.rock,
        [rx + 0.009, 0.002, rz + 0.003],
        0,
        [1.2, 0.8, 1],
      ),
    );
  }
  return out;
}

/** Kano: a stretch of the thick city wall with its gate and ditch, houses and Dala hill behind. */
function kanoWalls(): Parts {
  const mud: RGB = named([196, 134, 92], S.mud);
  const mud2: RGB = named([212, 156, 110], S.mud);
  const cz = -0.175;
  const out: Parts = [];
  const H = 0.041;
  const A = 0.98;
  const [rO, rI] = [
    (y: number) => 0.222 - 0.0165 * (y / H),
    (y: number) => 0.176 + 0.017 * (y / H),
  ];
  const arc: Parts = [
    part(
      sweep(
        [
          [0.254, 0.0012],
          [0.246, 0.006],
          [0.24, 0.006],
          [0.234, 0.002],
        ],
        -A,
        A,
        26,
      ),
      [176, 146, 100],
    ),
    part(
      sweep(
        [
          [0.236, 0.0021],
          [0.21, 0.0021],
        ],
        -A,
        A,
        26,
      ),
      [138, 96, 66],
    ),
  ];
  arc.push(
    part(
      sweep(
        [
          [0.18, 0.0024],
          [0.09, 0.0024],
        ],
        -A,
        A,
        22,
      ),
      [204, 164, 114],
    ),
  );
  for (const [a0, a1] of [
    [-A, -0.13],
    [0.13, A],
  ] as const) {
    const n = 14;
    arc.push(
      part(
        sweep(
          [
            [rO(0), 0],
            [rO(H * 0.5) + 0.0016, H * 0.5],
            [rO(H), H],
          ],
          a0,
          a1,
          n,
        ),
        mud,
      ),
    );
    arc.push(
      part(
        sweep(
          [
            [rO(H), H],
            [rO(H) - 0.0035, H],
            [rO(H) - 0.0035, H - 0.004],
            [rI(H), H - 0.004],
            [rI(0), 0.002],
          ],
          a0,
          a1,
          n,
        ),
        mud2,
      ),
    );
    for (const f of cores(rO, rI, 0.0026, H * 1.72))
      if (f[0]![1] < H) arc.push(part(sweep(f, a0, a1, n), mud2));
    for (const [t, s] of [
      [a0, 1],
      [a1, -1],
    ] as const) {
      const q = (r: number, y: number): V3 => [Math.sin(t) * r, y, Math.cos(t) * r];
      const [p0, p1, p2, p3] = [q(rO(0), 0), q(rO(H), H - 0.002), q(rI(H), H - 0.004), q(rI(0), 0)];
      arc.push(part(mesh(s > 0 ? [p0, p1, p2, p0, p2, p3] : [p0, p2, p1, p0, p3, p2]), mud2));
    }
    // Rounded merlons and shallow buttresses.
    for (let i = 0; i < 17; i++) {
      const t = a0 + ((i + 0.5) / 17) * (a1 - a0);
      const r = rO(H) - 0.0018;
      arc.push(
        part(
          dome(0.0038, 7),
          mud2,
          [Math.sin(t) * r, H - 0.0006, Math.cos(t) * r],
          t,
          [1, 1.75, 0.52],
        ),
      );
      if (i % 4 === 2)
        arc.push(
          part(
            lean(0.016, 0.02, H + 0.002, 0.5, 0.3),
            mud2,
            [Math.sin(t) * 0.2125, 0, Math.cos(t) * 0.2125],
            t,
          ),
        );
    }
  }
  // The gate: leaning towers, a raised pattern over the arch, doors plated with iron.
  const g: Parts = [part(lean(0.052, 0.036, 0.058, 0.88, 0.8), mud, [0, 0, 0])];
  for (const s of [-1, 1]) {
    g.push(part(lean(0.017, 0.045, 0.063, 0.68, 0.62), mud2, [s * 0.0235, 0, 0.002]));
    for (const z of [-0.0095, 0.0125]) g.push(pier(s * 0.0235, 0.06, z, 0.0075, 0.016, mud2));
    for (const y of [0.026, 0.041])
      g.push(part(box(0.003, 0.0055, 0.0012), C.shade, [s * 0.0235, y, 0.0245 - y * 0.18]));
    beams(g, s * 0.0235, 0.052, 0.0152, 3, 0.009);
    g.push(part(box(0.0072, 0.024, 0.0012), [92, 88, 84], [s * 0.0098, 0.002, 0.021], s * 0.9));
  }
  for (let i = 0; i < 4; i++)
    g.push(part(dome(0.0038, 7), mud2, [(i - 1.5) * 0.0078, 0.0575, 0.0125], 0, [1, 1.6, 0.55]));
  g.push(part(box(0.0225, 0.0105, 0.001), C.cream, [0, 0.0405, 0.0152], 0, [1, 1, 1], -0.07));
  for (let i = 0; i < 3; i++)
    g.push(
      part(
        box(0.0046, 0.0046, 0.001),
        RED,
        [(i - 1) * 0.0068, 0.0425, 0.016],
        0,
        [1, 1, 1],
        0,
        Math.PI / 4,
      ),
    );
  g.push(
    ...pointed(0, 0.002, 0.0166, 0.0165, 0.033, mud2),
    part(box(0.014, 0.0032, 0.1), [204, 164, 114], [0, 0, 0.034]),
  );
  arc.push(...g.map((q) => q.translate(0, 0, 0.198)));
  out.push(...put(arc, 0, 0, cz));
  // Houses with flat roofs and pinnacled corners behind the wall.
  for (const [x, z, w, d, h] of [
    [-0.046, -0.014, 0.032, 0.022, 0.0165],
    [0.044, -0.012, 0.034, 0.022, 0.015],
    [-0.09, -0.032, 0.03, 0.022, 0.0145],
    [0.088, -0.034, 0.03, 0.024, 0.0175],
    [0.05, -0.052, 0.028, 0.022, 0.0145],
    [0.012, -0.036, 0.026, 0.022, 0.0165],
    [0.098, -0.078, 0.026, 0.02, 0.014],
    [0.03, -0.086, 0.028, 0.02, 0.0155],
    [0.066, -0.094, 0.024, 0.02, 0.0135],
  ] as const) {
    out.push(
      part(lean(w, d, h, 0.94), mud2, [x, 0.002, z]),
      part(box(w * 0.82, 0.0008, d * 0.78), mud, [x, h + 0.0014, z]),
      part(box(0.005, h * 0.6, 0.001), C.shade, [x + w * 0.1, 0.002, z + d * 0.496]),
    );
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        out.push(
          pier(x + a * w * 0.44, 0.002 + h * 0.8, z + b * d * 0.42, 0.0042, h * 0.2 + 0.0085, mud2),
        );
  }
  out.push(
    ...put(
      crag(0.056, 0.036, 0.047, named([176, 122, 86], S.land), [196, 146, 104], 0.52),
      -0.062,
      0.001,
      -0.088,
    ),
  );
  out.push(
    ...palm(-0.014, -0.082, 0.044, 1),
    ...palm(0.09, -0.1, 0.044, 2),
    ...baobab(-0.118, 0.08, 0.05),
    ...palm(0.12, 0.078, 0.044, 0.7),
    ...baobab(0.128, -0.084, 0.046),
  );
  return out;
}

/** Kilwa: coral mosque roofed by rows of domes and barrel vaults, the great dome at one corner. */
function kilwaGreatMosque(): Parts {
  const out: Parts = [
    part(box(0.176, 0.0028, 0.146), DUST, [0, 0, 0.004]),
    part(box(0.158, 0.0038, 0.118), C.court, [0, 0, 0]),
  ];
  const y = 0.0036;
  const [W, D, h] = [0.146, 0.104, 0.0235];
  out.push(
    part(box(W, h, D), CORAL, [0, y, 0]),
    part(box(W + 0.0024, 0.0018, D + 0.0024), MARBLE, [0, y + h - 0.0018, 0]),
  );
  const [nx, nz] = [8, 6];
  const [dx, dz] = [W / nx, D / nz];
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      if (i < 2 && j >= nz - 2) continue;
      const [x, z] = [(i + 0.5) * dx - W / 2, (j + 0.5) * dz - D / 2];
      if ((i + j) % 2 === 0) {
        const r = dx * 0.46;
        out.push(
          part(cyl(r * 1.04, r * 1.04, 0.0022, 12), CORAL, [x, y + h, z]),
          part(dome(r, i % 3 ? 12 : 8), MARBLE, [x, y + h + 0.002, z], 0, [
            1,
            i % 3 ? 0.92 : 1.12,
            1,
          ]),
        );
      } else
        out.push(
          part(
            new THREE.CylinderGeometry(dx * 0.44, dx * 0.44, dz * 0.9, 12),
            [222, 208, 180],
            [x, y + h, z],
            0,
            [1, 1, 0.72],
            Math.PI / 2,
          ),
        );
    }
  // The sultan's domed chamber.
  const [gx, gz] = [dx - W / 2, D / 2 - dz];
  out.push(
    part(cyl(0.0172, 0.0176, 0.0065, 16), CORAL, [gx, y + h, gz]),
    part(dome(0.0168, 16), MARBLE, [gx, y + h + 0.0062, gz], 0, [1, 1.22, 1]),
    part(cyl(0.0005, 0.0006, 0.007, 4), C.gold, [gx, y + h + 0.0262, gz]),
  );
  // Arches along the front and sides, buttresses between them.
  for (let i = 0; i < 6; i++)
    out.push(...pointed((i + 2.5) * dx - W / 2, y, D / 2, 0.0112, 0.0185, MARBLE));
  out.push(...pointed(gx, y, D / 2, 0.0092, 0.0175, MARBLE));
  for (const s of [-1, 1]) {
    const side: Parts = [];
    for (let j = 0; j < 5; j++)
      side.push(...pointed((j - 2) * 0.0195, y, W / 2, 0.0092, 0.0165, MARBLE));
    out.push(...put(side, 0, 0, 0, (s * Math.PI) / 2));
  }
  // The niche of the prayer wall stands out at the back; a well and a tank before the door.
  out.push(
    part(box(0.013, 0.0205, 0.008), CORAL, [0, y, -D / 2 - 0.0035]),
    part(cyl(0.0068, 0.0068, 0.0042, 12), CORAL2, [-0.066, 0.0026, 0.066]),
    part(cyl(0.0051, 0.0051, 0.0044, 12), WATER, [-0.066, 0.0026, 0.066]),
    part(box(0.024, 0.0036, 0.011), MARBLE, [0.052, 0.0026, 0.067]),
    part(box(0.021, 0.0038, 0.0085), WATER, [0.052, 0.0026, 0.067]),
  );
  out.push(
    ...palm(-0.083, 0.05, 0.05, 1),
    ...palm(0.084, 0.054, 0.054, 2),
    ...palm(0.085, -0.036, 0.046, 0.5),
    ...palm(-0.084, -0.046, 0.042, 0.2),
  );
  return out;
}

/** Loropéni: tall walls of red stone with rounded corners, parted within, trees all about. */
function loropeni(): Parts {
  const st: RGB = named([152, 100, 76], S.stone);
  const lt: RGB = named([180, 128, 98], S.stone);
  const mud: RGB = named([204, 148, 102], S.mud);
  const out: Parts = [
    part(cyl(0.146, 0.15, 0.0018, 36), C.grass, [0, 0, 0], 0, [1, 1, 0.92]),
    part(box(0.19, 0.0026, 0.164), [190, 138, 94], [0, 0, 0]),
  ];
  // The rounded square, its crest worn a little uneven.
  const sq = (t: number) => (Math.abs(Math.sin(t)) ** 5 + Math.abs(Math.cos(t)) ** 5) ** -0.2;
  const [H, k] = [0.044, [1, 0.87] as const];
  const [rO, rI] = [
    (y: number) => 0.106 - 0.0035 * (y / H),
    (y: number) => 0.0935 + 0.0025 * (y / H),
  ];
  for (const [a0, a1, n] of [
    [0.085, 3.3, 30],
    [3.42, TAU - 0.085, 26],
  ] as const) {
    out.push(
      part(
        sweep(
          [
            [rO(0), 0],
            [rO(H * 0.5), H * 0.5],
            [rO(H), H],
          ],
          a0,
          a1,
          n,
          k,
          sq,
        ),
        st,
      ),
      part(
        sweep(
          [
            [rO(H), H],
            [rI(H), H],
          ],
          a0,
          a1,
          n,
          k,
          sq,
        ),
        lt,
      ),
      part(
        sweep(
          [
            [rI(H), H],
            [rI(0), 0],
          ],
          a0,
          a1,
          n,
          k,
          sq,
        ),
        st,
      ),
    );
    for (const f of cores(rO, rI, 0.0026, H)) out.push(part(sweep(f, a0, a1, n, k, sq), lt));
    for (const e of [a0, a1])
      out.push(
        part(cyl(0.0056, 0.0064, H, 9), st, [
          Math.sin(e) * 0.0995 * sq(e),
          0,
          Math.cos(e) * 0.0995 * sq(e) * 0.87,
        ]),
      );
    for (let i = 0; i < 13; i++) {
      const t = a0 + ((i + 0.4) / 13) * (a1 - a0);
      const r = 0.0988 * sq(t);
      out.push(
        part(
          box(0.014 + (i % 3) * 0.004, 0.0022 + (i % 2) * 0.0016, 0.0068),
          i % 2 ? st : lt,
          [Math.sin(t) * r, H - 0.0004, Math.cos(t) * r * 0.87],
          Math.atan2(
            Math.abs(Math.sin(t)) ** 4 * Math.sign(Math.sin(t)),
            Math.abs(Math.cos(t)) ** 4 * Math.sign(Math.cos(t)),
          ),
        ),
      );
    }
  }
  // Inner walls parting the court.
  const inner = (x: number, z: number, w: number, d: number, h = 0.026) =>
    out.push(
      part(lean(w, d, h, w > d ? 0.99 : 0.7, d > w ? 0.99 : 0.7), st, [x, 0.002, z]),
      part(box(w * (w > d ? 0.98 : 0.7), 0.0012, d * (d > w ? 0.98 : 0.7)), lt, [x, h + 0.0018, z]),
    );
  inner(-0.05, -0.012, 0.084, 0.006);
  inner(0.02, -0.046, 0.006, 0.07);
  inner(0.062, 0.006, 0.062, 0.006, 0.022);
  inner(-0.034, 0.052, 0.006, 0.05, 0.019);
  const flat = (x: number, z: number, w: number, d: number, h: number) =>
    out.push(
      part(box(w, h, d), mud, [x, 0.0024, z]),
      part(box(w * 0.9, 0.0008, d * 0.86), [214, 170, 122], [x, h + 0.0024, z]),
      part(box(0.0046, h * 0.72, 0.001), C.shade, [x, 0.0024, z + d / 2 + 0.0001]),
    );
  flat(-0.066, -0.05, 0.028, 0.02, 0.0115);
  flat(-0.018, -0.056, 0.026, 0.018, 0.0125);
  flat(0.056, -0.056, 0.032, 0.018, 0.012);
  flat(0.066, 0.034, 0.024, 0.02, 0.0115);
  flat(-0.068, 0.018, 0.024, 0.018, 0.0105);
  for (const [x, z, r] of [
    [-0.044, -0.034, 0.0072],
    [0.044, -0.024, 0.0076],
    [0.076, -0.03, 0.0068],
    [0.026, 0.034, 0.0076],
    [0.044, 0.058, 0.007],
    [-0.062, 0.054, 0.0076],
    [-0.014, 0.03, 0.007],
  ] as const)
    out.push(...roundHouse(x, 0.0024, z, r, mud));
  out.push(...baobab(-0.128, 0.05, 0.058), ...baobab(0.13, -0.03, 0.052));
  for (const [x, z, h] of [
    [0.126, 0.066, 0.04],
    [-0.127, -0.05, 0.042],
    [-0.07, 0.114, 0.034],
    [0.066, 0.112, 0.038],
    [0.036, -0.118, 0.042],
    [-0.046, -0.116, 0.036],
    [0.118, -0.084, 0.036],
  ] as const)
    out.push(...treeOf(x, z, h));
  return out;
}

export const SUB_SAHARAN_AFRICA_MODELS: Readonly<Record<string, MonumentModel>> = {
  benin_iya: {
    base: { round: [140, 116, 82] },
    at: 'centre',
    r: 0.19,
    works: { w: 0.142, d: 0.142, h: 0.062, ground: 0.0065 },
    build: beninIya,
  },
  djenne_mosque: {
    at: 'centre',
    r: 0.105,
    works: { w: 0.088, d: 0.074, h: 0.106, ground: 0.0125, z: -0.012 },
    build: djenneMosque,
    replaces: [0],
  },
  djinguereber: {
    at: 'centre',
    r: 0.115,
    works: { w: 0.1, d: 0.08, h: 0.108, ground: 0.0025 },
    build: djinguereber,
  },
  dongola_throne_hall: {
    base: { round: [168, 122, 82], k: 0.8 },
    at: 'inside',
    r: 0.095,
    works: { w: 0.044, d: 0.034, h: 0.098, ground: 0.0305, z: -0.002 },
    build: dongolaThroneHall,
    replaces: [1],
  },
  ezana_stele: {
    at: 'outside',
    r: 0.108,
    works: { w: 0.0135, d: 0.0105, h: 0.153, ground: 0.0098 },
    build: ezanaStele,
    replaces: [1],
  },
  fakhr_al_din: {
    at: 'inside',
    r: 0.068,
    works: { w: 0.053, d: 0.044, h: 0.076, ground: 0.0036, z: -0.008 },
    build: fakhrAlDin,
  },
  gedi: {
    base: { round: [104, 122, 66], k: 0.86 },
    at: 'outside',
    r: 0.235,
    works: { w: 0.164, d: 0.14, h: 0.03, ground: 0.0027 },
    build: gedi,
  },
  great_enclosure: {
    base: { round: [150, 140, 92], k: 0.82 },
    at: 'centre',
    r: 0.13,
    works: { w: 0.114, d: 0.09, h: 0.058, ground: 0.0026 },
    build: greatEnclosure,
    replaces: [0],
  },
  kano_walls: {
    at: 'outside',
    r: 0.19,
    works: { w: 0.19, d: 0.064, h: 0.0705, ground: 0.0062, z: -0.002 },
    build: kanoWalls,
  },
  kilwa_great_mosque: {
    at: 'centre',
    r: 0.095,
    works: { w: 0.076, d: 0.056, h: 0.054, ground: 0.0042 },
    build: kilwaGreatMosque,
    replaces: [0],
  },
  loropeni: {
    base: { round: [130, 128, 78], k: 0.92 },
    at: 'outside',
    r: 0.148,
    works: { w: 0.11, d: 0.096, h: 0.046, ground: 0.0028 },
    build: loropeni,
  },
};
