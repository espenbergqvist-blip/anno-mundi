/**
 * Famous places (Phase 18c, G8; display only): what stands in some 150 towns that no other
 * town has, keyed by settlement. Each building shows only in the years it stood (`from`, `until`),
 * so a game that begins in 1000 has no gothic cathedrals. Dates and forms are model knowledge
 * (approximate, [U]): see docs/mockups/phase18c/REPORT.md. Several places are holy to living
 * faiths: they are shown by their buildings and landscape alone, never by figures.
 */
import type { RGB } from './geometry.ts';
import {
  amphitheatre,
  barrows,
  C,
  candi,
  caveCliff,
  church,
  domed,
  ghats,
  gizaPyramid,
  gompa,
  gopuram,
  greatHouse,
  grove,
  hagiaSophia,
  hall,
  hippodrome,
  mahabodhi,
  marae,
  minaret,
  mosque,
  mound,
  nagara,
  pagoda,
  peak,
  precinct,
  put,
  pyramid,
  rockDome,
  rotunda,
  shrine,
  stoneEnclosure,
  stupa,
  templeCourt,
  templeMountain,
  torii,
  vimana,
  type Parts,
} from './landmarkKits.ts';
import { box, cone, cyl, dome, gable, part } from './geometry.ts';

export interface Landmark {
  /** First and last year it stands. */
  from?: number;
  until?: number;
  /** Shown only while the town keeps one of these faiths. */
  faiths?: readonly string[];
  /** Where: the town's middle, among the houses, outside the edge, or on the shore. */
  at: 'centre' | 'inside' | 'outside' | 'shore';
  /** Room it needs (model units). */
  r: number;
  /** Takes the place of the town's ordinary house of worship. */
  worship?: boolean;
  build: () => Parts;
  /** Phase 19: what fills the slope beneath it, if not a square terrace. */
  base?: { round: RGB; k?: number };
  /** Phase 19: stands out in the water, not on the bank. */
  sea?: boolean;
}

const join = (...p: Parts[]): Parts => p.flat();
type Extra = Partial<Pick<Landmark, 'from' | 'until' | 'faiths' | 'worship'>>;
const centre = (r: number, build: () => Parts, x: Extra = {}): Landmark => ({
  at: 'centre',
  r,
  worship: true,
  build,
  ...x,
});
const inside = (r: number, build: () => Parts, x: Extra = {}): Landmark => ({
  at: 'inside',
  r,
  build,
  ...x,
});
const outside = (r: number, build: () => Parts, x: Extra = {}): Landmark => ({
  at: 'outside',
  r,
  build,
  ...x,
});
const shore = (r: number, build: () => Parts, x: Extra = {}): Landmark => ({
  at: 'shore',
  r,
  build,
  ...x,
});

const GREY: RGB = C.stone;
const temple =
  (h: number, c: RGB = C.sand, halls = 2, minis = false) =>
  () =>
    nagara(h, c, halls, minis);

/** The Sacred Mosque: the Kaʿba in its open, arcaded court. (White covering until about 1200 [U].) */
function mecca(cover: RGB): Parts {
  const out: Parts = [part(box(0.21, 0.002, 0.17), C.court, [0, 0, 0])];
  for (const [x, z, w, d] of [
    [0, -0.085, 0.22, 0.016],
    [0, 0.085, 0.22, 0.016],
    [-0.105, 0, 0.016, 0.17],
    [0.105, 0, 0.016, 0.17],
  ] as const) {
    out.push(part(box(w, 0.017, d), C.cream, [x, 0, z]));
    const n = Math.round(Math.max(w, d) / 0.014);
    for (let i = 0; i < n; i++) {
      const t = ((i + 0.5) / n - 0.5) * Math.max(w, d) * 0.92;
      out.push(
        w > d
          ? part(box(0.007, 0.011, 0.0014), C.shade, [t, 0.002, z - Math.sign(z) * 0.0085])
          : part(box(0.0014, 0.011, 0.007), C.shade, [x - Math.sign(x) * 0.0085, 0.002, t]),
      );
    }
  }
  out.push(part(box(0.035, 0.038, 0.031), cover, [0, 0.002, 0], 0.5));
  out.push(part(box(0.0358, 0.0038, 0.0318), C.gold, [0, 0.0295, 0], 0.5));
  // The round pavement and the low curved wall beside it.
  out.push(part(cyl(0.04, 0.04, 0.0026, 28), C.pale, [0, 0, 0]));
  out.push(
    part(cyl(0.006, 0.006, 0.013, 8), C.cream, [0.052, 0.002, 0.02]),
    part(dome(0.0065, 10), C.lead, [0.052, 0.015, 0.02]),
  );
  for (const [x, z] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const)
    out.push(...put(minaret('round', 0.075, C.cream), x * 0.105, 0, z * 0.085));
  return out;
}

const landWalls = (): Parts => {
  const out: Parts = [];
  // A column in the forum, and an aqueduct striding between two hills.
  out.push(
    part(box(0.012, 0.01, 0.012), C.pale, [0, 0, 0.03]),
    part(cyl(0.0035, 0.004, 0.052, 10), C.red, [0, 0.01, 0.03]),
  );
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.0125;
    out.push(part(box(0.004, 0.03, 0.006), C.pale, [x, 0, 0]));
    out.push(part(box(0.0128, 0.003, 0.0055), C.pale, [x, 0.014, 0]));
  }
  out.push(part(box(0.162, 0.006, 0.007), C.pale, [0, 0.029, 0]));
  return out;
};

/** A stele or tall stone. */
const stele = (h: number, x: number, z: number): Parts => [
  part(box(h * 0.13, h, h * 0.07), C.stone, [x, 0, z]),
  part(
    cyl(h * 0.065, h * 0.065, h * 0.07, 12),
    C.stone,
    [x, h, z - h * 0.035],
    0,
    [1, 1, 1],
    Math.PI / 2,
  ),
];

const oldMinster =
  (o: Partial<Parameters<typeof church>[0]> = {}) =>
  () =>
    church({ L: 0.13, W: 0.056, H: 0.036, towers: 'front', ...o });
const gothic =
  (o: Partial<Parameters<typeof church>[0]> = {}) =>
  () =>
    church({
      L: 0.19,
      W: 0.068,
      H: 0.062,
      gothic: true,
      transept: true,
      towers: 'west2',
      roof: C.slate,
      ...o,
    });

export const LANDMARKS: Readonly<Record<string, readonly Landmark[]>> = {
  // ---- the Mediterranean and Europe ----
  constantinople: [
    centre(0.115, hagiaSophia),
    inside(0.13, () => hippodrome()),
    inside(0.05, () => domed({ W: 0.062, H: 0.04, domes: 5, wall: C.cream })),
    inside(0.075, landWalls),
  ],
  rome: [
    centre(0.12, () =>
      church({
        L: 0.17,
        W: 0.085,
        H: 0.044,
        towers: 'none',
        transept: true,
        atrium: true,
        wall: C.brick,
      }),
    ),
    inside(0.065, () => amphitheatre()),
    inside(0.05, () => rotunda()),
  ],
  venice: [
    // The five-domed church was finished in the 1090s; a plainer one stood before it.
    centre(0.07, () => domed({ W: 0.06, H: 0.03, domes: 1, wall: C.brick, dome: C.tile }), {
      until: 1093,
    }),
    centre(
      0.085,
      () =>
        join(
          domed({ W: 0.082, H: 0.036, domes: 5, wall: C.brick }),
          put(
            [
              part(box(0.018, 0.12, 0.018), C.brick, [0, 0, 0]),
              part(cone(0.0135, 0.03, 4), C.greenTile, [0, 0.12, 0], Math.PI / 4),
            ],
            0.075,
            0,
            0.045,
          ),
        ),
      { from: 1094 },
    ),
  ],
  paris: [
    centre(0.08, oldMinster(), { until: 1229 }),
    centre(0.115, gothic({ spire: 'flat' }), { from: 1230 }),
    inside(
      0.05,
      () =>
        join(
          [part(box(0.05, 0.034, 0.05), C.pale, [0, 0, 0])],
          [
            part(cyl(0.013, 0.014, 0.062, 14), C.pale, [0, 0, 0]),
            part(cone(0.015, 0.02, 14), C.slate, [0, 0.062, 0]),
          ],
        ),
      { from: 1202 },
    ),
  ],
  london: [
    centre(0.09, oldMinster(), { until: 1086 }),
    centre(0.12, gothic({ towers: 'cross', spire: 'needle' }), { from: 1221 }),
    inside(
      0.05,
      () => {
        const out: Parts = [part(box(0.05, 0.045, 0.044), C.pale, [0, 0, 0])];
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ] as const)
          out.push(
            part(box(0.011, 0.056, 0.011), C.pale, [a * 0.023, 0, b * 0.02]),
            part(cone(0.0075, 0.013, 8), C.lead, [a * 0.023, 0.056, b * 0.02]),
          );
        return out;
      },
      { from: 1100 },
    ),
  ],
  canterbury: [
    centre(0.09, oldMinster(), { until: 1129 }),
    centre(0.12, gothic({ towers: 'cross', spire: 'flat' }), { from: 1130 }),
  ],
  york: [centre(0.12, gothic({ spire: 'flat' }), { from: 1250 })],
  durham: [
    centre(
      0.11,
      () =>
        church({
          L: 0.17,
          W: 0.062,
          H: 0.052,
          towers: 'west2',
          spire: 'flat',
          transept: true,
          roof: C.lead,
        }),
      { from: 1133 },
    ),
  ],
  cologne: [
    centre(
      0.1,
      () =>
        church({
          L: 0.16,
          W: 0.066,
          H: 0.042,
          towers: 'cross',
          spire: 'cone',
          transept: true,
          roof: C.slate,
        }),
      { until: 1321 },
    ),
    // The new choir alone, beside the old nave: the great towers came centuries later.
    centre(
      0.1,
      () =>
        join(church({ L: 0.1, W: 0.075, H: 0.075, gothic: true, towers: 'none', roof: C.slate }), [
          part(box(0.03, 0.058, 0.03), C.pale, [0.085, 0, 0.022]),
          part(box(0.0015, 0.03, 0.0015), C.wood, [0.085, 0.058, 0.022]),
        ]),
      { from: 1322 },
    ),
  ],
  aachen: [
    centre(0.07, () =>
      join([
        part(cyl(0.03, 0.03, 0.034, 16), C.pale, [0, 0, 0]),
        part(cyl(0.02, 0.02, 0.05, 8), C.pale, [0, 0, 0]),
        part(cone(0.0235, 0.022, 8), C.lead, [0, 0.05, 0]),
        part(cone(0.033, 0.009, 16), C.lead, [0, 0.034, 0]),
        part(box(0.022, 0.05, 0.026), C.pale, [0.036, 0, 0]),
      ]),
    ),
  ],
  regensburg: [
    centre(0.085, () => church({ L: 0.13, W: 0.058, H: 0.036, towers: 'west2', roof: C.slate })),
    shore(
      0.05,
      () =>
        Array.from({ length: 7 }, (_, i) =>
          part(box(0.014, 0.012, 0.012), C.stone, [(i - 3) * 0.018, 0, 0]),
        ),
      { from: 1146 },
    ),
  ],
  mainz: [
    centre(0.09, oldMinster({ wall: C.red }), { until: 1136 }),
    centre(
      0.11,
      () =>
        church({
          L: 0.17,
          W: 0.066,
          H: 0.048,
          towers: 'cross',
          spire: 'cone',
          transept: true,
          wall: C.red,
          roof: C.slate,
        }),
      { from: 1137 },
    ),
  ],
  speyer: [
    centre(
      0.11,
      () =>
        church({
          L: 0.18,
          W: 0.064,
          H: 0.05,
          towers: 'west2',
          spire: 'needle',
          transept: true,
          wall: C.red,
          roof: C.copper,
        }),
      { from: 1061 },
    ),
  ],
  cluny: [
    centre(0.09, oldMinster({ transept: true }), { until: 1129 }),
    centre(
      0.11,
      () =>
        church({ L: 0.17, W: 0.062, H: 0.046, towers: 'cross', spire: 'needle', transept: true }),
      { from: 1130 },
    ),
  ],
  tours: [
    centre(0.08, oldMinster({ L: 0.1 }), { until: 1013 }),
    centre(
      0.1,
      () => church({ L: 0.15, W: 0.06, H: 0.044, towers: 'front', transept: true, roof: C.slate }),
      { from: 1014 },
    ),
  ],
  santiago: [
    centre(0.085, oldMinster(), { until: 1121 }),
    centre(
      0.11,
      () =>
        church({
          L: 0.16,
          W: 0.062,
          H: 0.048,
          towers: 'west2',
          spire: 'flat',
          transept: true,
          wall: C.sand,
        }),
      { from: 1122 },
    ),
  ],
  bari: [
    centre(
      0.085,
      () =>
        church({
          L: 0.12,
          W: 0.06,
          H: 0.05,
          towers: 'west2',
          spire: 'flat',
          transept: true,
          wall: C.lime,
        }),
      { from: 1103 },
    ),
  ],
  pisa: [
    centre(
      0.12,
      () => {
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
        out.push(
          part(cyl(0.021, 0.021, 0.026, 18), C.lime, [0.115, 0, 0]),
          part(cone(0.0215, 0.03, 18), C.lead, [0.115, 0.026, 0]),
        );
        return out;
      },
      { from: 1173 },
    ),
    // The bell tower already leans.
    inside(
      0.02,
      () =>
        [0, 1, 2, 3, 4, 5, 6].map((i) =>
          part(cyl(0.0095, 0.0095, 0.0105, 14), i % 2 ? C.lime : C.pale, [
            i * 0.0008,
            i * 0.0105,
            0,
          ]),
        ),
      { from: 1173 },
    ),
  ],
  florence: [
    centre(
      0.12,
      () =>
        join(gothic({ towers: 'apart', roof: C.tile, wall: C.lime })(), [
          part(cyl(0.026, 0.026, 0.02, 8), C.lime, [-0.05, 0.062, 0]),
          part(dome(0.028, 8), C.tile, [-0.05, 0.08, 0], 0, [1, 1.25, 1]),
          part(cyl(0.004, 0.005, 0.012, 8), C.lime, [-0.05, 0.114, 0]),
        ]),
      { from: 1436 },
    ),
  ],
  ravenna: [
    centre(0.06, () =>
      join([
        part(cyl(0.034, 0.034, 0.026, 8), C.brick, [0, 0, 0]),
        part(cone(0.036, 0.008, 8), C.tile, [0, 0.026, 0]),
        part(cyl(0.02, 0.02, 0.046, 8), C.brick, [0, 0, 0]),
        part(cone(0.022, 0.012, 8), C.tile, [0, 0.046, 0]),
        part(cyl(0.007, 0.007, 0.07, 12), C.brick, [0.05, 0, 0]),
      ]),
    ),
  ],
  palermo: [
    centre(
      0.1,
      () =>
        mosque({
          W: 0.15,
          D: 0.12,
          H: 0.03,
          domes: 3,
          wall: C.sand,
          dome: C.red,
          minarets: [{ x: 0.4, z: 0.44, h: 0.1, kind: 'square' }],
        }),
      { faiths: ['sunni_islam', 'shia_islam'] },
    ),
    centre(
      0.11,
      () =>
        church({
          L: 0.17,
          W: 0.062,
          H: 0.046,
          towers: 'west2',
          spire: 'flat',
          wall: C.sand,
          transept: true,
        }),
      { faiths: ['latin_christianity'], from: 1185 },
    ),
  ],
  cordoba: [
    centre(0.12, () =>
      mosque({
        W: 0.19,
        D: 0.19,
        H: 0.03,
        ridges: 11,
        domes: 0,
        wall: C.sand,
        minarets: [{ x: 0.16, z: 0.46, h: 0.13, kind: 'square' }],
      }),
    ),
    shore(0.06, () =>
      join(
        ...Array.from({ length: 9 }, (_, i) => [
          part(box(0.007, 0.012, 0.012), C.sand, [(i - 4) * 0.015, 0, 0]),
          part(box(0.0152, 0.003, 0.009), C.sand, [(i - 4) * 0.015, 0.012, 0]),
        ]),
      ),
    ),
  ],
  granada: [
    inside(
      0.09,
      () =>
        join(
          precinct(0.13, 0.07, 0.026, C.red, 0.008),
          [
            part(box(0.026, 0.046, 0.026), C.red, [-0.05, 0, -0.02]),
            part(box(0.02, 0.038, 0.02), C.red, [0.03, 0, 0.02]),
            part(box(0.018, 0.036, 0.018), C.red, [0.055, 0, -0.024]),
          ],
          put(
            [
              part(box(0.05, 0.016, 0.03), C.red, [0, 0, 0]),
              part(box(0.022, 0.0165, 0.012), C.water, [0, 0, 0]),
            ],
            0,
            0,
            0,
          ),
        ),
      { from: 1240 },
    ),
  ],
  toledo: [
    centre(0.12, gothic({ towers: 'front', spire: 'needle', roof: C.tile, wall: C.sand }), {
      from: 1300,
      faiths: ['latin_christianity'],
    }),
  ],
  leon: [centre(0.11, gothic({ spire: 'needle', wall: C.sand }), { from: 1302 })],
  burgos: [centre(0.11, gothic({ spire: 'needle' }), { from: 1260 })],
  nidaros: [
    centre(
      0.07,
      () => church({ L: 0.08, W: 0.036, H: 0.03, towers: 'front', wall: C.wood, roof: C.wood }),
      { from: 1031, until: 1152 },
    ),
    centre(0.11, gothic({ towers: 'cross', spire: 'needle', roof: C.copper, wall: C.stone }), {
      from: 1153,
    }),
  ],
  armagh: [
    centre(0.06, () =>
      join(church({ L: 0.05, W: 0.026, H: 0.022, towers: 'none', wall: GREY, roof: C.stone }), [
        part(cyl(0.0065, 0.0085, 0.085, 12), GREY, [0.012, 0, 0.034]),
        part(cone(0.0075, 0.013, 12), GREY, [0.012, 0.085, 0.034]),
      ]),
    ),
  ],
  sigtuna: [
    outside(
      0.09,
      () =>
        join(
          put(barrows(3, 0.026), 0, 0, -0.03),
          put(
            [
              part(box(0.066, 0.022, 0.024), C.wood, [0, 0, 0]),
              part(gable(0.072, 0.034, 0.028), [150, 122, 60], [0, 0.022, 0]),
            ],
            0,
            0,
            0.035,
          ),
        ),
      { faiths: ['norse_traditional'] },
    ),
  ],
  jelling: [
    outside(0.07, () =>
      join(
        put(barrows(1, 0.034), -0.045, 0, 0),
        put(barrows(1, 0.034), 0.045, 0, 0),
        stele(0.014, 0, 0.012),
        stele(0.01, 0.012, 0.016),
      ),
    ),
  ],
  arkona: [
    centre(
      0.07,
      () =>
        join(
          [part(box(0.044, 0.026, 0.044), C.wood, [0, 0, 0])],
          put([part(cone(0.036, 0.03, 4), [130, 52, 42], [0, 0, 0], Math.PI / 4)], 0, 0.026, 0),
          precinct(0.1, 0.1, 0.012, C.wood, 0.004),
        ),
      { faiths: ['slavic_baltic_traditions'] },
    ),
  ],
  thessaloniki: [
    centre(0.09, () =>
      church({ L: 0.13, W: 0.07, H: 0.042, towers: 'none', transept: true, wall: C.brick }),
    ),
    inside(0.05, () => rotunda(0.03, C.tile)),
  ],
  ohrid: [
    centre(0.07, () => domed({ W: 0.062, H: 0.038, wall: C.brick, dome: C.tile, domes: 1 })),
    inside(0.04, () => domed({ W: 0.04, H: 0.028, wall: C.brick, dome: C.tile, domes: 5 })),
  ],
  kyiv: [
    centre(0.07, () => domed({ W: 0.07, H: 0.045, wall: C.brick, dome: C.lead, domes: 5 }), {
      until: 1036,
    }),
    centre(0.09, () => domed({ W: 0.098, H: 0.054, wall: C.cream, dome: C.lead, domes: 13 }), {
      from: 1037,
    }),
    outside(
      0.07,
      () =>
        join(
          put(domed({ W: 0.044, H: 0.036, wall: C.lime, dome: C.gold, domes: 1 }), 0, 0, 0),
          precinct(0.11, 0.09, 0.012, C.lime, 0.005),
          put(
            [
              part(gable(0.03, 0.014, 0.008), C.tile, [0, 0.012, 0]),
              part(box(0.028, 0.012, 0.012), C.lime, [0, 0, 0]),
            ],
            -0.034,
            0,
            0.024,
          ),
        ),
      { from: 1077 },
    ),
  ],
  novgorod: [
    centre(
      0.06,
      () => domed({ W: 0.05, H: 0.04, wall: C.wood, dome: C.wood, domes: 13, onion: true }),
      { until: 1049 },
    ),
    centre(
      0.085,
      () => domed({ W: 0.078, H: 0.062, wall: C.lime, dome: C.lead, domes: 5, onion: true }),
      { from: 1050 },
    ),
  ],
  polotsk: [
    centre(0.07, () => domed({ W: 0.064, H: 0.05, wall: C.brick, dome: C.lead, domes: 5 }), {
      from: 1066,
    }),
  ],
  chernihiv: [
    centre(0.07, () => domed({ W: 0.064, H: 0.046, wall: C.lime, dome: C.lead, domes: 5 }), {
      from: 1036,
    }),
  ],
  ani: [
    centre(0.075, () => domed({ W: 0.062, H: 0.05, wall: C.red, dome: C.red, cone: true })),
    inside(0.035, () => domed({ W: 0.03, H: 0.034, wall: C.red, dome: C.red, cone: true })),
    inside(0.03, () => domed({ W: 0.024, H: 0.03, wall: C.red, dome: C.red, cone: true })),
  ],
  dvin: [centre(0.075, () => domed({ W: 0.064, H: 0.048, wall: C.red, dome: C.red, cone: true }))],
  kutaisi: [
    centre(0.075, () => domed({ W: 0.066, H: 0.054, wall: C.pale, dome: C.copper, cone: true }), {
      from: 1003,
    }),
  ],
  tbilisi: [
    centre(0.06, () => domed({ W: 0.05, H: 0.044, wall: C.sand, dome: C.sand, cone: true })),
  ],
  athens: [
    outside(0.09, () => {
      const out = peak(0.075, 0.034, 4, { rock: C.rock, flat: 0.86 });
      out.push(
        part(box(0.07, 0.003, 0.034), C.lime, [0, 0.03, 0]),
        part(box(0.052, 0.014, 0.018), C.pale, [0, 0.033, 0]),
      );
      for (let i = 0; i < 13; i++)
        for (const s of [1, -1])
          out.push(
            part(cyl(0.0013, 0.0015, 0.014, 6), C.lime, [
              (i / 12 - 0.5) * 0.062,
              0.033,
              s * 0.0135,
            ]),
          );
      out.push(part(gable(0.068, 0.034, 0.007), C.tile, [0, 0.047, 0]));
      return out;
    }),
  ],
  // ---- the Islamic world and the Holy Land ----
  jerusalem: [
    centre(0.095, () =>
      join(
        put(rockDome(0.036), 0, 0, 0),
        put(
          mosque({ W: 0.05, D: 0.04, H: 0.016, ridges: 5, dome: C.lead, wall: C.sand }),
          0,
          0,
          0.088,
        ),
      ),
    ),
    inside(
      0.05,
      () =>
        join(
          rotunda(0.026),
          put(church({ L: 0.036, W: 0.03, H: 0.022, towers: 'none', wall: C.sand }), -0.034, 0, 0),
        ),
      { until: 1159 },
    ),
    inside(
      0.05,
      () =>
        join(
          rotunda(0.026),
          put(
            church({ L: 0.036, W: 0.03, H: 0.022, towers: 'front', spire: 'flat', wall: C.sand }),
            -0.034,
            0,
            0,
          ),
        ),
      { from: 1160 },
    ),
  ],
  tiberias: [
    outside(0.05, () =>
      join(
        put(shrine(0.02, C.lime, C.lime), -0.026, 0, 0),
        put(shrine(0.016, C.lime, C.lime), 0.01, 0, 0.012),
        put(shrine(0.014, C.lime, C.lime), 0.034, 0, -0.008),
      ),
    ),
  ],
  damascus: [
    centre(0.12, () =>
      join(
        mosque({
          W: 0.2,
          D: 0.13,
          H: 0.032,
          ridges: 0,
          domes: 0,
          wall: C.sand,
          minarets: [
            { x: -0.46, z: -0.44, h: 0.1, kind: 'square' },
            { x: 0.46, z: -0.44, h: 0.1, kind: 'square' },
            { x: 0, z: 0.46, h: 0.11, kind: 'square' },
          ],
        }),
        put([part(gable(0.19, 0.056, 0.012), C.lead, [0, 0.032, 0])], 0, 0, -0.035),
        put(
          [
            part(box(0.036, 0.044, 0.062), C.sand, [0, 0, 0]),
            part(gable(0.062, 0.038, 0.012), C.lead, [0, 0.044, 0], Math.PI / 2),
            part(cyl(0.013, 0.013, 0.012, 8), C.sand, [0, 0.05, 0]),
            part(dome(0.014, 14), C.lead, [0, 0.062, 0], 0, [1, 1.15, 1]),
          ],
          0,
          0,
          -0.035,
        ),
      ),
    ),
  ],
  cairo: [
    centre(0.12, () =>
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
      }),
    ),
    inside(0.08, () =>
      mosque({
        W: 0.12,
        D: 0.12,
        H: 0.02,
        domes: 1,
        wall: C.mud,
        minarets: [{ x: 0.3, z: 0.66, h: 0.085, kind: 'spiral' }],
      }),
    ),
    inside(
      0.045,
      () => join(shrine(0.032, C.cream, C.mud), put(minaret('ringed', 0.08, C.cream), 0.034, 0, 0)),
      { from: 1260 },
    ),
    outside(0.15, () =>
      join(
        put(gizaPyramid(0.1), -0.07, 0, -0.04),
        put(gizaPyramid(0.095), 0.03, 0, 0.03),
        put(gizaPyramid(0.05), 0.1, 0, 0.085),
      ),
    ),
  ],
  alexandria: [
    shore(
      0.05,
      () => [
        part(box(0.05, 0.03, 0.05), C.pale, [0, 0, 0]),
        part(box(0.026, 0.062, 0.026), C.pale, [0, 0, 0]),
        part(cyl(0.009, 0.0105, 0.034, 8), C.pale, [0, 0.062, 0]),
        part(dome(0.008, 10), C.lead, [0, 0.096, 0]),
      ],
      { until: 1323 },
    ),
  ],
  wadi_natrun: [
    outside(0.06, () =>
      join(
        precinct(0.09, 0.07, 0.018, C.mud, 0.005),
        put(domed({ W: 0.03, H: 0.02, wall: C.lime, dome: C.lime }), -0.012, 0, 0),
        [part(box(0.016, 0.032, 0.016), C.mud, [0.026, 0, -0.016])],
      ),
    ),
    outside(0.045, () =>
      join(
        precinct(0.06, 0.05, 0.016, C.mud, 0.005),
        put(domed({ W: 0.022, H: 0.016, wall: C.lime, dome: C.lime }), 0, 0, 0),
      ),
    ),
  ],
  mecca: [
    centre(0.145, () => mecca(C.lime), { until: 1199 }),
    centre(0.145, () => mecca([34, 32, 34]), { from: 1200 }),
  ],
  medina: [
    centre(0.105, () =>
      mosque({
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
      }),
    ),
  ],
  baghdad: [
    centre(0.12, () =>
      mosque({
        W: 0.17,
        D: 0.15,
        H: 0.028,
        domes: 1,
        wall: C.brick,
        dome: C.brick,
        minarets: [{ x: 0.4, z: 0.6, h: 0.13, kind: 'ringed' }],
      }),
    ),
    inside(0.1, () =>
      join(
        precinct(0.15, 0.12, 0.024, C.brick, 0.007),
        [
          part(box(0.05, 0.04, 0.036), C.brick, [0, 0, -0.03]),
          part(dome(0.014, 16), C.lead, [0, 0.04, -0.03]),
          part(box(0.03, 0.002, 0.045), C.water, [0, 0, 0.022]),
        ],
        put(grove(0.05, 7, 3), 0, 0, 0.01),
      ),
    ),
  ],
  kufa: [
    centre(0.095, () =>
      mosque({
        W: 0.14,
        D: 0.14,
        H: 0.026,
        domes: 0,
        wall: C.brick,
        minarets: [{ x: 0.42, z: 0.42, h: 0.07, kind: 'round' }],
      }),
    ),
    outside(0.05, () =>
      join(
        put(shrine(0.036, C.cream, C.lime, 0.9), 0, 0, 0),
        precinct(0.08, 0.08, 0.012, C.cream, 0.004),
      ),
    ),
  ],
  anbar_iraq: [
    centre(0.075, () =>
      join(
        shrine(0.042, C.brick, C.lime),
        precinct(0.11, 0.11, 0.016, C.brick, 0.006),
        put(minaret('round', 0.075, C.brick), -0.034, 0, 0.034),
        put(minaret('round', 0.075, C.brick), 0.034, 0, 0.034),
      ),
    ),
  ],
  qom: [
    centre(0.07, () => join(shrine(0.036, C.mud, C.lime), precinct(0.1, 0.1, 0.014, C.mud, 0.005))),
  ],
  tus: [
    centre(0.08, () =>
      join(
        shrine(0.044, C.brick, C.brick),
        precinct(0.12, 0.12, 0.016, C.brick, 0.006),
        put(minaret('ringed', 0.085, C.brick), 0.042, 0, 0.042),
      ),
    ),
  ],
  kairouan: [
    centre(0.125, () =>
      mosque({
        W: 0.17,
        D: 0.2,
        H: 0.03,
        ridges: 0,
        domes: 1,
        wall: C.sand,
        dome: C.pale,
        minarets: [{ x: 0, z: 0.46, h: 0.105, kind: 'stout' }],
      }),
    ),
  ],
  fez: [
    centre(0.1, () =>
      mosque({
        W: 0.14,
        D: 0.13,
        H: 0.024,
        ridges: 7,
        roof: C.greenTile,
        domes: 0,
        wall: C.lime,
        minarets: [{ x: 0.4, z: 0.46, h: 0.085, kind: 'square' }],
      }),
    ),
  ],
  jerba: [
    centre(0.055, () =>
      join(
        put(
          mosque({
            W: 0.06,
            D: 0.06,
            H: 0.02,
            wall: C.lime,
            minarets: [{ x: 0.4, z: 0.4, h: 0.042, kind: 'stout' }],
          }),
          0,
          0,
          0,
        ),
      ),
    ),
    outside(0.03, () => shrine(0.024, C.lime, C.lime)),
  ],
  nizwa: [centre(0.075, () => mosque({ W: 0.1, D: 0.09, H: 0.024, domes: 0, wall: C.mud }))],
  isfahan: [
    centre(
      0.12,
      () =>
        mosque({
          W: 0.17,
          D: 0.17,
          H: 0.028,
          domes: 1,
          iwan: true,
          wall: C.brick,
          dome: C.brick,
          minarets: [{ x: 0.42, z: 0.5, h: 0.11, kind: 'ringed' }],
        }),
      { from: 1087 },
    ),
  ],
  nishapur: [
    centre(0.1, () =>
      mosque({
        W: 0.14,
        D: 0.14,
        H: 0.028,
        domes: 1,
        wall: C.brick,
        dome: C.brick,
      }),
    ),
  ],
  rayy: [
    outside(
      0.04,
      () =>
        Array.from({ length: 12 }, (_, i) =>
          part(box(0.03, 0.062, 0.03), C.brick, [0, 0, 0], (i / 12) * (Math.PI / 2)),
        ).concat(part(cone(0.02, 0.02, 24), C.turquoise, [0, 0.062, 0])),
      { from: 1140 },
    ),
  ],
  bukhara: [
    centre(
      0.1,
      () =>
        mosque({
          W: 0.15,
          D: 0.14,
          H: 0.028,
          domes: 1,
          iwan: true,
          wall: C.brick,
          dome: C.turquoise,
          minarets: [{ x: 0.62, z: 0.3, h: 0.14, kind: 'ringed' }],
        }),
      { from: 1127 },
    ),
    outside(0.035, () =>
      join(
        [
          part(box(0.034, 0.026, 0.034), C.brick, [0, 0, 0]),
          part(dome(0.0165, 16), C.brick, [0, 0.026, 0]),
        ],
        ...[
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ].map(([a, b]) => [part(dome(0.0036, 8), C.brick, [a! * 0.013, 0.026, b! * 0.013])]),
      ),
    ),
    inside(0.075, () =>
      join(
        put([part(cyl(0.07, 0.085, 0.03, 4), C.mud, [0, 0, 0], Math.PI / 4)], 0, 0, 0),
        put(precinct(0.09, 0.09, 0.012, C.mud, 0.006), 0, 0.03, 0),
      ),
    ),
  ],
  samarkand: [
    centre(
      0.12,
      () =>
        mosque({
          W: 0.17,
          D: 0.17,
          H: 0.04,
          domes: 3,
          iwan: true,
          wall: C.brick,
          dome: C.turquoise,
          minarets: [
            { x: -0.47, z: 0.48, h: 0.12, kind: 'ringed' },
            { x: 0.47, z: 0.48, h: 0.12, kind: 'ringed' },
          ],
        }),
      { from: 1404 },
    ),
    centre(
      0.1,
      () =>
        mosque({ W: 0.15, D: 0.15, H: 0.026, domes: 1, iwan: true, wall: C.brick, dome: C.brick }),
      { until: 1403 },
    ),
    inside(
      0.045,
      () =>
        join(
          shrine(0.036, C.brick, C.turquoise, 1.4),
          put(minaret('ringed', 0.075, C.brick, C.turquoise), 0.034, 0, 0.02),
        ),
      { from: 1404 },
    ),
  ],
  merv: [outside(0.05, () => join(shrine(0.05, C.brick, C.turquoise, 1.1)), { from: 1157 })],
  ghazni: [
    outside(
      0.045,
      () =>
        join(
          put(minaret('ringed', 0.11, C.brick), -0.022, 0, 0),
          put(minaret('ringed', 0.12, C.brick), 0.022, 0, 0.012),
        ),
      { from: 1115 },
    ),
  ],
  bamiyan: [outside(0.11, () => caveCliff(0.19))],
  yazd: [
    centre(
      0.055,
      () =>
        join(
          [part(box(0.05, 0.004, 0.05), C.sand, [0, 0, 0])],
          put(shrine(0.032, C.mud, C.mud), 0, 0.004, 0),
        ),
      { faiths: ['zoroastrianism'] },
    ),
    outside(0.05, () =>
      join(
        peak(0.045, 0.026, 2, { rock: C.mud, flat: 0.5 }),
        put(
          [
            part(cyl(0.017, 0.018, 0.013, 18), C.mud, [0, 0, 0]),
            part(cyl(0.014, 0.014, 0.0132, 18), C.earth, [0, 0, 0]),
          ],
          0,
          0.024,
          0,
        ),
      ),
    ),
  ],
  sanjan: [
    centre(
      0.05,
      () =>
        join(
          [part(box(0.05, 0.005, 0.05), C.sand, [0, 0, 0])],
          put(shrine(0.03, C.lime, C.lime), 0, 0.005, 0),
        ),
      { faiths: ['zoroastrianism', 'hinduism'] },
    ),
  ],
  // ---- Africa ----
  aksum: [
    centre(0.075, () =>
      church({ L: 0.08, W: 0.056, H: 0.03, towers: 'none', wall: C.stone, roof: C.thatch }),
    ),
    outside(0.07, () =>
      join(
        stele(0.1, 0, 0),
        stele(0.082, 0.03, 0.01),
        stele(0.05, -0.028, 0.012),
        stele(0.034, -0.05, 0),
        stele(0.028, 0.054, 0.004),
        [part(box(0.09, 0.006, 0.013), C.stone, [0.01, 0, 0.034], 0.3)],
      ),
    ),
  ],
  olddongola: [
    centre(0.075, () => domed({ W: 0.066, H: 0.04, wall: C.lime, dome: C.lime })),
    inside(0.045, () =>
      join([
        part(box(0.05, 0.044, 0.034), C.mud, [0, 0, 0]),
        part(box(0.052, 0.004, 0.036), C.lime, [0, 0.044, 0]),
      ]),
    ),
  ],
  koumbisaleh: [
    outside(0.085, () =>
      join(
        grove(0.075, 13, 5),
        put(
          [
            part(dome(0.017, 12), C.mud, [0, 0, 0]),
            part(dome(0.012, 12), C.mud, [0.03, 0, 0.012]),
            part(dome(0.012, 12), C.mud, [-0.026, 0, 0.018]),
          ],
          0,
          0,
          0,
        ),
      ),
    ),
  ],
  jenne: [
    centre(
      0.1,
      () => {
        const out: Parts = [
          part(box(0.16, 0.014, 0.11), C.mud, [0, 0, 0]),
          part(box(0.14, 0.04, 0.085), C.mud, [0, 0.014, 0]),
        ];
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * 0.045;
          out.push(
            part(box(0.02, 0.066, 0.018), C.mud, [x, 0.014, 0.046]),
            part(cone(0.011, 0.018, 8), C.mud, [x, 0.08, 0.046]),
          );
          for (let k = 0; k < 4; k++)
            out.push(part(box(0.022, 0.0016, 0.022), C.wood, [x, 0.03 + k * 0.013, 0.047]));
        }
        for (let i = 0; i < 9; i++)
          out.push(
            part(box(0.004, 0.048, 0.005), C.mud, [(i / 8 - 0.5) * 0.136, 0.014, 0.044]),
            part(cone(0.0032, 0.009, 6), C.mud, [(i / 8 - 0.5) * 0.136, 0.062, 0.044]),
          );
        return out;
      },
      { from: 1240, faiths: ['sunni_islam', 'ibadi_islam'] },
    ),
  ],
  gao: [
    centre(
      0.07,
      () =>
        join(
          [0, 1, 2, 3].map((i) =>
            part(
              cyl((0.05 - i * 0.011) * 0.9, 0.05 - i * 0.011, 0.018, 4),
              C.mud,
              [0, i * 0.018, 0],
              Math.PI / 4,
            ),
          ),
        ),
      { from: 1495 },
    ),
  ],
  ife: [
    centre(
      0.075,
      () =>
        join(
          put(
            [
              part(box(0.09, 0.02, 0.06), C.mud, [0, 0, 0]),
              part(gable(0.1, 0.03, 0.022), C.thatch, [0, 0.02, -0.016]),
              part(gable(0.1, 0.03, 0.022), C.thatch, [0, 0.02, 0.016]),
            ],
            0,
            0,
            0,
          ),
        ),
      { faiths: ['west_african_traditional'] },
    ),
    outside(0.08, () => join(grove(0.07, 12, 2), stele(0.03, 0, 0), stele(0.02, 0.014, 0.01))),
  ],
  nri: [
    outside(0.07, () =>
      join(grove(0.06, 10, 8), [
        part(box(0.03, 0.014, 0.024), C.mud, [0, 0, 0]),
        part(gable(0.036, 0.034, 0.02), C.thatch, [0, 0.014, 0]),
      ]),
    ),
  ],
  kilwa: [
    centre(
      0.085,
      () =>
        join(
          [part(box(0.11, 0.022, 0.085), C.lime, [0, 0, 0])],
          ...Array.from({ length: 12 }, (_, i) => [
            part(dome(0.0115, 10), C.lime, [
              ((i % 4) - 1.5) * 0.026,
              0.022,
              (Math.floor(i / 4) - 1) * 0.026,
            ]),
          ]),
        ),
      { from: 1320 },
    ),
  ],
  mapungubwe: [
    outside(0.09, () =>
      join(
        peak(0.08, 0.05, 6, { rock: C.redRock, flat: 0.78 }),
        put(
          [
            part(cyl(0.013, 0.013, 0.01, 10), C.mud, [0, 0, 0]),
            part(cone(0.018, 0.014, 10), C.thatch, [0, 0.01, 0]),
            part(cyl(0.009, 0.009, 0.008, 10), C.mud, [0.03, 0, 0.012]),
            part(cone(0.013, 0.01, 10), C.thatch, [0.03, 0.008, 0.012]),
          ],
          0,
          0.045,
          0,
        ),
      ),
    ),
  ],
  great_zimbabwe: [
    centre(0.105, () => stoneEnclosure(0.09), { from: 1200 }),
    outside(0.08, () =>
      join(
        peak(0.07, 0.05, 9, { rock: C.rock, foot: C.grass, flat: 0.4 }),
        put(stoneEnclosure(0.026), 0, 0.044, 0),
      ),
    ),
  ],
  // ---- South Asia ----
  varanasi: [
    centre(0.075, temple(0.13, C.red, 2, true)),
    inside(0.045, temple(0.085, C.sand, 1)),
    inside(0.04, temple(0.075, C.red, 1)),
    inside(0.04, temple(0.07, C.lime, 1)),
    shore(0.08, () => ghats(0.15)),
  ],
  prayaga: [centre(0.06, temple(0.1, C.red, 1)), shore(0.06, () => ghats(0.1))],
  mathura: [
    centre(0.065, temple(0.11, C.red, 2)),
    inside(0.04, () => stupa(0.02, 'dome', C.red, 2)),
  ],
  khajuraho: [
    centre(0.09, temple(0.12, C.sand, 2, true), { until: 1029 }),
    centre(0.1, temple(0.13, C.sand, 3, true), { from: 1030 }),
    inside(0.055, temple(0.085, C.sand, 2, true)),
    inside(0.05, temple(0.075, C.sand, 2)),
  ],
  bhubaneswar: [
    centre(0.075, temple(0.1, C.sand, 1), { until: 1059 }),
    centre(0.13, temple(0.17, C.sand, 3), { from: 1060 }),
    inside(0.045, temple(0.09, C.sand, 1)),
  ],
  puri: [
    centre(0.055, temple(0.08, C.sand, 1), { until: 1160 }),
    centre(
      0.125,
      () =>
        join(put(nagara(0.18, C.lime, 3), -0.03, 0, 0), precinct(0.19, 0.15, 0.014, C.sand, 0.006)),
      { from: 1161 },
    ),
  ],
  somnath: [centre(0.08, temple(0.14, C.sand, 2, true), { faiths: ['hinduism', 'jainism'] })],
  dwarka: [centre(0.065, temple(0.13, C.sand, 1)), shore(0.045, () => ghats(0.07))],
  pushkar: [
    outside(0.08, () =>
      join(
        [part(cyl(0.056, 0.056, 0.003, 28), C.water, [0, 0, 0])],
        ...[0, 1, 2, 3, 4].map((i) =>
          put(
            ghats(0.034),
            Math.sin(i * 1.25) * 0.078,
            0,
            Math.cos(i * 1.25) * 0.078,
            i * 1.25 + Math.PI,
          ),
        ),
      ),
    ),
  ],
  bodhgaya: [centre(0.105, () => mahabodhi(), {})],
  nalanda: [
    centre(0.12, () =>
      join(
        ...[-1, 0, 1].map((i) =>
          put(precinct(0.056, 0.056, 0.022, C.brick, 0.01), i * 0.066, 0, 0.034),
        ),
        ...[-1, 0, 1].map((i) =>
          put(
            [
              part(box(0.034, 0.02, 0.034), C.brick, [0, 0, 0]),
              part(box(0.022, 0.03, 0.022), C.brick, [0, 0.02, 0]),
              part(cone(0.014, 0.018, 4), C.sand, [0, 0.05, 0], Math.PI / 4),
            ],
            i * 0.062,
            0,
            -0.045,
          ),
        ),
      ),
    ),
  ],
  somapura: [
    centre(0.12, () =>
      join(
        precinct(0.2, 0.2, 0.014, C.brick, 0.014),
        pyramid({ w: 0.09, h: 0.044, steps: 3, c: C.brick, stairs: 4 }),
        put(stupa(0.012, 'dome', C.sand, 1), 0, 0.044, 0),
      ),
    ),
  ],
  kapilavastu: [
    centre(0.05, () =>
      join(stupa(0.026, 'dome', C.brick, 1), [
        part(cyl(0.0024, 0.0028, 0.044, 10), C.pale, [0.045, 0, 0]),
      ]),
    ),
  ],
  kushinagar: [centre(0.055, () => stupa(0.034, 'dome', C.brick, 2))],
  thanjavur: [
    // The great temple was begun about 1003 and finished in 1010.
    centre(0.14, () => templeCourt(0.17, 0.09, C.sand, 0), { until: 1009 }),
    centre(0.14, () => templeCourt(0.19, 0.24, C.sand, 1, C.sand), { from: 1010 }),
  ],
  chidambaram: [
    centre(0.12, () =>
      join(
        precinct(0.15, 0.17, 0.014, C.sand, 0.005, 0.03),
        [
          part(box(0.05, 0.012, 0.036), C.sand, [0, 0, 0]),
          part(box(0.044, 0.014, 0.03), C.wood, [0, 0.012, 0]),
          part(gable(0.056, 0.044, 0.02), C.gold, [0, 0.026, 0]),
        ],
        [part(box(0.034, 0.004, 0.034), C.water, [0.045, 0, 0.045])],
      ),
    ),
    inside(0.03, () => gopuram(0.085, C.cream), { from: 1150 }),
    inside(0.03, () => gopuram(0.085, C.cream), { from: 1200 }),
  ],
  uraiyur: [
    centre(0.135, () =>
      join(
        templeCourt(0.12, 0.08, C.sand, 1, C.cream, C.gold),
        precinct(0.18, 0.21, 0.013, C.sand, 0.005, 0.03),
      ),
    ),
  ],
  madurai: [
    centre(0.14, () => templeCourt(0.17, 0.09, C.sand, 1, C.cream), { until: 1215 }),
    centre(0.14, () => templeCourt(0.17, 0.12, C.sand, 4, [196, 150, 112]), { from: 1216 }),
  ],
  rameswaram: [
    centre(0.085, () => templeCourt(0.1, 0.07, C.sand, 1)),
    shore(0.04, () => ghats(0.06)),
  ],
  tirupati: [
    outside(0.1, () =>
      join(
        peak(0.095, 0.07, 3, { rock: C.redRock, foot: C.leaf, flat: 0.5 }),
        put(vimana(0.052, C.sand, C.gold), 0, 0.062, 0),
        put(precinct(0.06, 0.06, 0.009, C.sand, 0.004), 0, 0.062, 0),
      ),
    ),
  ],
  kanchipuram: [
    centre(0.085, () => templeCourt(0.1, 0.08, C.sand, 1)),
    inside(0.05, () => put(vimana(0.075, C.sand), 0, 0, 0)),
  ],
  mamallapuram: [
    shore(0.045, () => join(vimana(0.08, C.stone), put(vimana(0.046, C.stone), 0.04, 0, 0))),
  ],
  mylapore: [
    centre(0.055, () => templeCourt(0.075, 0.06, C.sand, 1)),
    outside(0.03, () => church({ L: 0.04, W: 0.022, H: 0.016, towers: 'none', wall: C.lime })),
  ],
  shravanabelagola: [
    outside(0.11, () => {
      // The colossus on its hill is shown only by its precinct, the long stair and a tall pillar.
      const out = peak(0.1, 0.07, 7, { rock: [164, 154, 138], flat: 0.42 });
      for (let i = 0; i < 12; i++)
        out.push(part(box(0.011, 0.004, 0.006), C.lime, [0, i * 0.0052, 0.092 - i * 0.0046]));
      out.push(
        ...put(precinct(0.056, 0.05, 0.014, C.stone, 0.006), 0, 0.063, 0),
        part(cyl(0.0026, 0.0034, 0.05, 8), C.stone, [0, 0.063, -0.006]),
      );
      return out;
    }),
  ],
  anuradhapura: [
    centre(0.08, () => stupa(0.055, 'dome', C.lime, 2)),
    inside(0.065, () => stupa(0.045, 'dome', C.brick, 2)),
    inside(0.055, () => stupa(0.038, 'dome', C.lime, 2)),
  ],
  polonnaruwa: [
    centre(0.055, () => stupa(0.034, 'dome', C.lime, 2), { from: 1070 }),
    inside(
      0.045,
      () =>
        join([
          part(cyl(0.024, 0.026, 0.02, 24), C.brick, [0, 0, 0]),
          part(dome(0.01, 14), C.lime, [0, 0.016, 0]),
          part(cyl(0.034, 0.036, 0.007, 24), C.stone, [0, 0, 0]),
        ]),
      { from: 1150 },
    ),
  ],
  // ---- Southeast Asia ----
  yasodharapura: [
    centre(0.15, () => templeMountain(0.16, 5, false), { until: 1149 }),
    outside(0.23, () => templeMountain(0.21, 3, true), { from: 1150 }),
    centre(
      0.12,
      () =>
        join(
          templeMountain(0.14, 3, false),
          ...[0, 1, 2, 3, 4, 5].map((i) =>
            put(
              [
                part(cyl(0.007, 0.009, 0.034, 8), C.stone, [0, 0, 0]),
                part(cone(0.0085, 0.014, 8), C.stone, [0, 0.034, 0]),
              ],
              Math.cos(i * 1.047) * 0.034,
              0.042,
              Math.sin(i * 1.047) * 0.034,
            ),
          ),
        ),
      { from: 1200 },
    ),
  ],
  bagan: [
    centre(0.055, () => stupa(0.032, 'bell', C.brick, 2), { until: 1089 }),
    centre(0.075, () => stupa(0.042, 'bell', C.gold, 3), { from: 1090 }),
    inside(
      0.075,
      () => {
        const out: Parts = [part(box(0.075, 0.026, 0.075), C.lime, [0, 0, 0])];
        for (const r of [0, Math.PI / 2])
          out.push(part(box(0.12, 0.022, 0.03), C.lime, [0, 0, 0], r));
        for (let i = 0; i < 3; i++)
          out.push(
            part(box(0.062 - i * 0.012, 0.008, 0.062 - i * 0.012), C.lime, [
              0,
              0.026 + i * 0.008,
              0,
            ]),
          );
        out.push(
          ...put(nagara(0.07, C.lime, 0), 0, 0.044, 0),
          part(cone(0.007, 0.022, 10), C.gold, [0, 0.108, 0]),
        );
        return out;
      },
      { from: 1105 },
    ),
    outside(0.03, () => stupa(0.015, 'bell', C.brick, 2)),
    outside(0.03, () => stupa(0.013, 'bell', C.brick, 2)),
    outside(0.03, () => stupa(0.014, 'bell', C.lime, 2), { from: 1060 }),
  ],
  dagon: [
    centre(0.07, () =>
      join(
        peak(0.066, 0.02, 1, { rock: C.grass, flat: 0.8 }),
        put(stupa(0.03, 'bell', C.gold, 2), 0, 0.018, 0),
      ),
    ),
  ],
  pegu: [centre(0.065, () => stupa(0.036, 'bell', C.gold, 2))],
  mataram: [
    centre(0.12, () =>
      join(
        put(candi(0.13), 0, 0, 0),
        put(candi(0.092), -0.065, 0, 0),
        put(candi(0.092), 0.065, 0, 0),
        precinct(0.2, 0.11, 0.01, C.dark, 0.005),
      ),
    ),
    outside(0.1, () =>
      join(
        pyramid({ w: 0.15, h: 0.03, steps: 5, c: C.dark, stairs: 4, top: 0.5 }),
        ...Array.from({ length: 16 }, (_, i) =>
          put(
            stupa(0.0052, 'bell', C.dark, 0),
            Math.cos((i / 16) * 6.283) * 0.034,
            0.03,
            Math.sin((i / 16) * 6.283) * 0.034,
          ),
        ),
        put(stupa(0.015, 'bell', C.dark, 0), 0, 0.03, 0),
      ),
    ),
  ],
  // ---- East Asia ----
  kaifeng: [
    centre(0.12, () => hall(0.11, 0.05, { roof: C.imperial, terraces: 3, double: true })),
    inside(
      0.045,
      () => pagoda({ h: 0.17, tiers: 9, sides: 8, w: 0.034, wall: C.wood, roof: C.greyTile }),
      { until: 1043 },
    ),
    inside(
      0.045,
      () =>
        pagoda({
          h: 0.18,
          tiers: 13,
          sides: 8,
          w: 0.032,
          wall: [122, 88, 66],
          roof: [104, 84, 66],
          eave: 1.14,
        }),
      { from: 1049 },
    ),
  ],
  changan: [
    inside(0.05, () =>
      pagoda({
        h: 0.14,
        tiers: 7,
        sides: 4,
        w: 0.056,
        wall: C.sand,
        roof: C.sand,
        eave: 1.08,
        taper: 0.52,
        mast: 0.05,
      }),
    ),
    centre(0.09, () => hall(0.08, 0.036, { roof: C.greyTile, terraces: 2 })),
  ],
  luoyang: [
    inside(0.045, () =>
      pagoda({ h: 0.12, tiers: 13, sides: 4, w: 0.036, wall: C.sand, roof: C.sand, eave: 1.16 }),
    ),
    outside(0.1, () => caveCliff(0.17)),
  ],
  hangzhou: [
    inside(0.045, () =>
      pagoda({ h: 0.15, tiers: 7, sides: 8, w: 0.05, wall: C.lacquer, roof: C.greyTile }),
    ),
    centre(0.09, () => hall(0.08, 0.036, { roof: C.greyTile, terraces: 2, double: true })),
  ],
  quanzhou: [
    centre(
      0.085,
      () =>
        join(
          put(
            pagoda({ h: 0.12, tiers: 5, sides: 8, w: 0.042, wall: C.pale, roof: C.stone }),
            -0.05,
            0,
            0,
          ),
          put(
            pagoda({ h: 0.12, tiers: 5, sides: 8, w: 0.042, wall: C.pale, roof: C.stone }),
            0.05,
            0,
            0,
          ),
        ),
      { from: 1250 },
    ),
  ],
  yanjing: [
    inside(
      0.045,
      () =>
        pagoda({
          h: 0.15,
          tiers: 13,
          sides: 8,
          w: 0.044,
          wall: C.brick,
          roof: C.greyTile,
          taper: 0.22,
          eave: 1.24,
        }),
      { from: 1120 },
    ),
  ],
  dali: [
    centre(0.075, () =>
      join(
        put(
          pagoda({
            h: 0.17,
            tiers: 16,
            sides: 4,
            w: 0.034,
            wall: C.lime,
            roof: C.lime,
            eave: 1.18,
            taper: 0.45,
          }),
          0,
          0,
          -0.02,
        ),
        put(
          pagoda({ h: 0.1, tiers: 10, sides: 8, w: 0.024, wall: C.lime, roof: C.lime, eave: 1.18 }),
          -0.05,
          0,
          0.026,
        ),
        put(
          pagoda({ h: 0.1, tiers: 10, sides: 8, w: 0.024, wall: C.lime, roof: C.lime, eave: 1.18 }),
          0.05,
          0,
          0.026,
        ),
      ),
    ),
  ],
  yanzhou: [
    outside(0.13, () => {
      const out = peak(0.12, 0.13, 2, { rock: C.rock, foot: C.leaf });
      for (let i = 0; i < 16; i++)
        out.push(
          part(box(0.007, 0.005, 0.007), C.lime, [
            Math.sin(i * 0.7) * 0.003,
            i * 0.0066,
            0.108 - i * 0.0062,
          ]),
        );
      out.push(
        ...put(hall(0.026, 0.014, { roof: C.imperial }), 0, 0.118, 0.004),
        ...put(hall(0.04, 0.02, { roof: C.greyTile, terraces: 1 }), 0, 0, 0.13),
      );
      return out;
    }),
    centre(0.095, () => hall(0.09, 0.042, { roof: C.imperial, terraces: 2, double: true })),
  ],
  hengzhou: [
    outside(0.11, () =>
      join(
        peak(0.1, 0.09, 5, { rock: C.rock, foot: C.leaf }),
        put(hall(0.04, 0.02, { roof: C.greyTile }), 0, 0, 0.105),
      ),
    ),
  ],
  daizhou: [
    outside(0.14, () =>
      join(
        put(peak(0.075, 0.08, 1, { rock: C.rock, foot: C.grass, flat: 0.3 }), -0.05, 0, -0.02),
        put(peak(0.07, 0.07, 3, { rock: C.rock, foot: C.grass, flat: 0.3 }), 0.05, 0, -0.03),
        put(stupa(0.02, 'chorten', C.lime, 1), 0, 0, 0.06),
        put(hall(0.034, 0.018, { roof: C.greyTile }), 0.052, 0, 0.066),
      ),
    ),
    centre(
      0.075,
      () =>
        pagoda({
          h: 0.15,
          tiers: 5,
          sides: 8,
          w: 0.06,
          wall: C.wood,
          roof: C.greyTile,
          taper: 0.24,
        }),
      { from: 1056 },
    ),
  ],
  dunhuang: [outside(0.12, () => caveCliff(0.21))],
  gyeongju: [
    centre(
      0.085,
      () =>
        join(
          pagoda({
            h: 0.19,
            tiers: 9,
            sides: 4,
            w: 0.058,
            wall: C.lacquer,
            roof: C.greyTile,
            taper: 0.5,
          }),
          put(hall(0.05, 0.024, { roof: C.greyTile }), 0, 0, -0.06),
        ),
      { until: 1238 },
    ),
    inside(0.02, () => [
      part(cyl(0.007, 0.0115, 0.032, 14), C.stone, [0, 0, 0]),
      part(box(0.014, 0.003, 0.014), C.stone, [0, 0.032, 0]),
    ]),
    outside(0.07, () => barrows(4, 0.02)),
  ],
  heiankyo: [
    centre(0.1, () =>
      join(
        hall(0.09, 0.04, { roof: C.greenTile, terraces: 2 }),
        precinct(0.16, 0.14, 0.012, C.lime, 0.004),
      ),
    ),
    inside(0.045, () =>
      pagoda({
        h: 0.14,
        tiers: 5,
        sides: 4,
        w: 0.034,
        wall: C.wood,
        roof: C.greyTile,
        taper: 0.22,
        eave: 2,
        mast: 0.28,
      }),
    ),
  ],
  nara: [
    centre(0.11, () =>
      hall(0.13, 0.076, { roof: C.greyTile, terraces: 1, double: true, wood: C.wood, h: 0.034 }),
    ),
    inside(0.04, () =>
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
      }),
    ),
  ],
  izumo: [
    // The great shrine stood on very tall pillars, reached by a long stair [U].
    centre(0.1, () => {
      const out: Parts = [];
      for (const x of [-1, 0, 1])
        for (const z of [-1, 0, 1])
          out.push(
            part(cyl(0.0032, 0.0036, 0.074, 8), C.lacquer, [x * 0.015, 0, z * 0.015 - 0.03]),
          );
      out.push(
        part(box(0.046, 0.003, 0.046), C.wood, [0, 0.074, -0.03]),
        part(box(0.034, 0.018, 0.034), C.wood, [0, 0.077, -0.03]),
        part(gable(0.044, 0.05, 0.022), C.thatch, [0, 0.095, -0.03], Math.PI / 2),
      );
      for (let i = 0; i < 14; i++)
        out.push(
          part(box(0.012, 0.0022, 0.008), C.wood, [
            0,
            0.074 - (i + 1) * 0.0052,
            -0.004 + i * 0.0068,
          ]),
        );
      return out;
    }),
    inside(0.03, () => torii(0.04)),
  ],
  kii: [
    outside(0.11, () =>
      join(
        peak(0.09, 0.08, 4, { rock: C.rock, foot: C.leaf }),
        put(torii(0.03), 0, 0, 0.11),
        put(hall(0.036, 0.02, { roof: C.thatch, wood: C.lacquer }), 0.045, 0, 0.088),
        put(
          pagoda({
            h: 0.06,
            tiers: 3,
            sides: 4,
            w: 0.022,
            wall: C.lacquer,
            roof: C.greyTile,
            eave: 1.9,
          }),
          -0.045,
          0,
          0.088,
        ),
      ),
    ),
  ],
  lhasa: [
    centre(0.085, () => gompa(0.095, 0.06)),
    outside(0.06, () => peak(0.055, 0.045, 3, { rock: C.rock })),
  ],
  samye: [
    centre(0.115, () => {
      const out = join(put(gompa(0.05, 0.066), 0, 0, 0));
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        out.push(
          part(
            box(0.0245, 0.009, 0.004),
            C.lime,
            [Math.cos(a) * 0.098, 0, Math.sin(a) * 0.098],
            -a + Math.PI / 2,
          ),
        );
      }
      (
        [
          [180, 60, 50],
          [70, 120, 90],
          [50, 50, 54],
          [232, 226, 210],
        ] as RGB[]
      ).forEach((c, i) => {
        const a = Math.PI / 4 + (i * Math.PI) / 2;
        out.push(
          ...put(stupa(0.012, 'chorten', c, 1), Math.cos(a) * 0.066, 0, Math.sin(a) * 0.066),
        );
      });
      return out;
    }),
  ],
  // ---- the steppe ----
  onon: [
    outside(0.13, () =>
      join(
        peak(0.12, 0.09, 2, { rock: C.rock, foot: C.grass, flat: 0.34 }),
        put(
          [
            part(cone(0.012, 0.016, 8), C.stone, [0, 0, 0]),
            part(cyl(0.0008, 0.0008, 0.026, 4), C.wood, [0, 0, 0]),
          ],
          0,
          0.082,
          0,
        ),
      ),
    ),
  ],
  otuken: [
    outside(0.13, () => join(peak(0.12, 0.075, 8, { rock: C.rock, foot: C.grass, flat: 0.24 }))),
    outside(0.03, () => join(stele(0.03, 0, 0), stele(0.018, 0.016, 0.006))),
  ],
  // ---- the Americas ----
  cahokia: [
    centre(0.125, () => mound(0.21, 0.062, 4)),
    inside(0.045, () => mound(0.07, 0.022, 1)),
    inside(0.045, () => mound(0.06, 0.02, 1, false)),
    outside(
      0.05,
      () =>
        Array.from({ length: 24 }, (_, i) =>
          part(cyl(0.0014, 0.0014, 0.016, 5), C.wood, [
            Math.cos((i / 24) * 6.283) * 0.042,
            0,
            Math.sin((i / 24) * 6.283) * 0.042,
          ]),
        ),
      { from: 1100 },
    ),
  ],
  etowah: [centre(0.085, () => mound(0.13, 0.044, 2))],
  moundville: [
    centre(0.08, () => mound(0.12, 0.04, 1), { from: 1120 }),
    inside(0.04, () => mound(0.06, 0.02, 1), { from: 1120 }),
  ],
  chaco: [centre(0.1, () => greatHouse(0.092)), outside(0.06, () => greatHouse(0.05))],
  chichenitza: [
    centre(0.095, () =>
      pyramid({ w: 0.13, h: 0.066, steps: 9, c: C.pale, stairs: 4, temple: C.lime, top: 0.3 }),
    ),
    inside(0.05, () =>
      join([
        part(box(0.064, 0.012, 0.05), C.pale, [0, 0, 0]),
        part(cyl(0.017, 0.017, 0.022, 18), C.pale, [0, 0.012, 0]),
        part(cyl(0.011, 0.012, 0.012, 18), C.pale, [0, 0.034, 0]),
        part(dome(0.011, 14), C.pale, [0, 0.046, 0], 0, [1, 0.6, 1]),
      ]),
    ),
    outside(0.05, () => [
      part(cyl(0.04, 0.04, 0.0028, 26), C.pale, [0, 0, 0]),
      part(cyl(0.034, 0.034, 0.0032, 26), [46, 92, 84], [0, 0, 0]),
    ]),
  ],
  cholula: [
    outside(0.15, () =>
      join(pyramid({ w: 0.24, h: 0.075, steps: 4, c: [132, 132, 84], stairs: 1, top: 0.34 })),
    ),
    centre(0.075, () => pyramid({ w: 0.1, h: 0.044, steps: 4, c: C.lime, temple: C.lacquer }), {
      from: 1200,
    }),
  ],
  tollan: [
    centre(0.1, () => {
      const out = pyramid({ w: 0.11, h: 0.036, steps: 5, c: C.stone, top: 0.55 });
      for (let i = 0; i < 4; i++)
        out.push(
          part(box(0.0046, 0.018, 0.0046), C.dark, [(i - 1.5) * 0.011, 0.036, 0.006]),
          part(box(0.0046, 0.018, 0.0046), C.dark, [(i - 1.5) * 0.011, 0.036, -0.01]),
        );
      for (let i = 0; i < 24; i++)
        out.push(
          part(cyl(0.0016, 0.0016, 0.012, 6), C.pale, [
            ((i % 8) - 3.5) * 0.013,
            0,
            0.074 + Math.floor(i / 8) * 0.011,
          ]),
        );
      return out;
    }),
  ],
  tajin: [
    centre(0.08, () => {
      const out = pyramid({ w: 0.085, h: 0.056, steps: 6, c: C.sand, stairs: 1, temple: C.sand });
      for (let k = 0; k < 5; k++)
        for (const s of [-1, 1])
          for (let i = 0; i < 3; i++)
            out.push(
              part(box(0.0044, 0.0046, 0.0016), C.shade, [
                s * (0.013 + i * 0.0075 * (1 - k * 0.1)),
                k * 0.0094 + 0.002,
                0.0425 - k * 0.0047,
              ]),
            );
      return out;
    }),
  ],
  uxmal: [
    centre(0.085, () =>
      join(
        put(
          pyramid({ w: 0.09, h: 0.062, steps: 3, c: C.sand, stairs: 1, temple: C.pale, d: 0.7 }),
          0,
          0,
          0,
        ),
      ),
    ),
    inside(0.055, () =>
      join(
        ...[0, 1, 2, 3].map((i) =>
          put([part(box(0.05, 0.016, 0.012), C.sand, [0, 0, -0.034])], 0, 0, 0, (i * Math.PI) / 2),
        ),
      ),
    ),
  ],
  mitla: [
    centre(
      0.07,
      () =>
        join(
          ...[0, 1, 2].map((i) =>
            put(
              [
                part(box(0.07, 0.008, 0.02), C.pale, [0, 0, -0.04]),
                part(box(0.064, 0.013, 0.016), C.sand, [0, 0.008, -0.04]),
              ],
              0,
              0,
              0,
              (i * Math.PI) / 2,
            ),
          ),
        ),
      { from: 1200 },
    ),
  ],
  cozumel: [
    centre(0.05, () => pyramid({ w: 0.05, h: 0.02, steps: 3, c: C.pale, temple: C.lime })),
    shore(0.03, () => [
      part(box(0.024, 0.014, 0.018), C.lime, [0, 0, 0]),
      part(box(0.007, 0.01, 0.002), C.shade, [0, 0, 0.0095]),
    ]),
  ],
  tiwanaku: [
    centre(0.13, () => {
      const out = pyramid({ w: 0.13, h: 0.036, steps: 6, c: C.red, stairs: 1, top: 0.62 });
      out.push(part(cyl(0.02, 0.02, 0.0012, 4), C.water, [0, 0.036, 0], Math.PI / 4));
      out.push(
        ...put(
          join(precinct(0.08, 0.064, 0.01, C.stone, 0.005), [
            part(box(0.005, 0.022, 0.005), C.stone, [-0.009, 0, 0]),
            part(box(0.005, 0.022, 0.005), C.stone, [0.009, 0, 0]),
            part(box(0.024, 0.008, 0.005), C.stone, [0, 0.018, 0]),
          ]),
          0,
          0,
          0.115,
        ),
      );
      return out;
    }),
  ],
  pachacamac: [
    centre(0.105, () =>
      pyramid({
        w: 0.15,
        h: 0.044,
        steps: 4,
        c: [186, 140, 108],
        stairs: 1,
        temple: C.mud,
        top: 0.5,
      }),
    ),
    inside(0.05, () =>
      join([
        part(box(0.066, 0.012, 0.05), C.mud, [0, 0, 0]),
        part(box(0.046, 0.012, 0.034), C.mud, [0, 0.012, -0.004]),
        part(box(0.012, 0.008, 0.05), C.mud, [0, 0, 0.045]),
      ]),
    ),
  ],
  // ---- Oceania ----
  taputapuatea: [centre(0.1, () => marae(0.15), { faiths: ['polynesian_oceanic'] })],
  tongatapu: [
    outside(
      0.04,
      () => [
        part(box(0.012, 0.034, 0.02), C.stone, [-0.018, 0, 0]),
        part(box(0.012, 0.034, 0.02), C.stone, [0.018, 0, 0]),
        part(box(0.05, 0.007, 0.008), C.stone, [0, 0.032, 0]),
      ],
      { from: 1200 },
    ),
    centre(
      0.08,
      () =>
        join(
          ...[-1, 1].map((s) =>
            put(
              [0, 1, 2].map((i) =>
                part(box(0.056 - i * 0.012, 0.006, 0.04 - i * 0.009), C.pale, [0, i * 0.006, 0]),
              ),
              s * 0.036,
              0,
              0,
            ),
          ),
        ),
      { from: 1300 },
    ),
  ],
  pohnpei: [
    shore(
      0.08,
      () =>
        join(
          precinct(0.09, 0.08, 0.026, C.dark, 0.009),
          put(precinct(0.05, 0.044, 0.018, C.dark, 0.006), 0, 0, 0),
          [part(box(0.02, 0.01, 0.016), C.dark, [0, 0, 0])],
        ),
      { from: 1200 },
    ),
  ],
  uluru: [
    outside(0.18, () => {
      const g = peak(0.13, 0.05, 5, { rock: [154, 106, 84], flat: 0.62 });
      for (const m of g) m.scale(1.35, 1, 0.8);
      return g;
    }),
  ],
};

/** The landmarks standing at a place in a year, for a town of this faith. */
export function landmarksOf(
  id: string,
  year: number,
  faith: string,
  /** Entries (by their order) whose place a monument of the game has taken (Phase 19). */
  taken: readonly number[] = [],
  /**
   * The monument has not been raised in this game: what it was to become does not rise by itself
   * in its historical year, and what stood on the site before it stays.
   */
  unbuilt = false,
): Landmark[] {
  let centred = false;
  return (LANDMARKS[id] ?? []).filter((l, i) => {
    const its = taken.includes(i);
    if (its && (!unbuilt || (l.from !== undefined && l.until === undefined))) return false;
    if ((l.from ?? 0) > year || (!its && (l.until ?? 9999) < year)) return false;
    if (l.faiths && !l.faiths.includes(faith)) return false;
    if (l.at === 'centre') {
      if (centred) return false;
      centred = true;
    }
    return true;
  });
}

/** Which landmarks stand in a year, as a short text: a town is drawn anew when it changes. */
export function landmarkStage(id: string, year: number): string {
  const list = LANDMARKS[id];
  if (!list) return '';
  return list.map((l) => ((l.from ?? 0) <= year && (l.until ?? 9999) >= year ? '1' : '0')).join('');
}

/**
 * Towns that draw pilgrims, and from which year (0: since before the game begins). Kept here, by
 * settlement, so the map can show travellers on the roads to them.
 */
export const PILGRIM_TOWNS: Readonly<Record<string, number>> = {
  aksum: 0,
  anbar_iraq: 0,
  anuradhapura: 0,
  arkona: 0,
  armagh: 0,
  bagan: 1090,
  bari: 1087,
  bodhgaya: 0,
  cahokia: 0,
  canterbury: 1173,
  chaco: 0,
  chichenitza: 0,
  chidambaram: 0,
  cholula: 0,
  cologne: 1164,
  constantinople: 0,
  cozumel: 0,
  dagon: 0,
  daizhou: 0,
  damascus: 0,
  dunhuang: 0,
  dvin: 0,
  dwarka: 0,
  great_zimbabwe: 1200,
  gyeongju: 0,
  hengzhou: 0,
  ife: 0,
  izumo: 0,
  jerba: 0,
  jerusalem: 0,
  kairouan: 0,
  kapilavastu: 0,
  kii: 0,
  koumbisaleh: 0,
  kufa: 0,
  kushinagar: 0,
  kyiv: 1051,
  lhasa: 0,
  mapungubwe: 0,
  mataram: 0,
  mathura: 0,
  mecca: 0,
  medina: 0,
  mylapore: 0,
  nara: 0,
  nidaros: 1031,
  nizwa: 0,
  nri: 0,
  ohrid: 0,
  pachacamac: 0,
  polonnaruwa: 1070,
  prayaga: 0,
  puri: 0,
  pushkar: 0,
  qom: 0,
  rameswaram: 0,
  rome: 0,
  samye: 0,
  sanjan: 0,
  santiago: 0,
  shravanabelagola: 0,
  sigtuna: 0,
  somnath: 0,
  taputapuatea: 0,
  thessaloniki: 0,
  tiberias: 0,
  tirupati: 0,
  tiwanaku: 0,
  tongatapu: 1300,
  tours: 0,
  tus: 0,
  uraiyur: 0,
  varanasi: 0,
  wadi_natrun: 0,
  yanzhou: 0,
  yasodharapura: 0,
  yazd: 0,
};
