/**
 * Famous places (Phase 18c, G8; display only): what stands in some towns that no other town has,
 * keyed by settlement. Each building shows only in the years it stood (`from`, `until`), so a game
 * that begins in 1000 has no gothic cathedrals. The scenes here are made by hand; the iconic
 * religious building of some 900 towns is told in sacredPlaces.ts, and its years with their sources
 * in docs/mockups/mapnames/monuments_*.json. Several places are holy to living faiths: they are
 * shown by their buildings and landscape alone, never by figures.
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
  minaret,
  mosque,
  mound,
  nagara,
  pagoda,
  peak,
  precinct,
  put,
  pyramid,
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
import type { SettlementLook } from '@anno/render';
import { MONUMENT_MODELS, type MonumentLook } from './monuments/index.ts';
import { hagiaMosque, HAND } from './sacredHand.ts';
import { drawSacred } from './sacredKits.ts';
import { FAITHS, SACRED_PLACES } from './sacredPlaces.ts';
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
  /** These faiths kept it past its last year: it fell only because the town changed hands. */
  keep?: readonly string[];
  /** Which way from the middle of the town (radians, x east and z south). */
  dir?: number;
  /** The wonder that this building is (`model`: drawn as the wonder is) … */
  wonder?: string;
  model?: boolean;
  /** … or on whose ground it stood before. */
  before?: string;
  build: () => Parts;
  /** Phase 19: what fills the slope beneath it, if not a square terrace. */
  base?: { round: RGB; k?: number };
  /** Phase 19: stands out in the water, not on the bank. */
  sea?: boolean;
}

const join = (...p: Parts[]): Parts => p.flat();
type Extra = Partial<Pick<Landmark, 'from' | 'until' | 'faiths' | 'worship' | 'keep' | 'dir'>>;
const ISLAM = FAITHS['M']!;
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

const own = (wonder: string, l: Landmark): Landmark => ({ ...l, wonder });

const SCENES: Readonly<Record<string, readonly Landmark[]>> = {
  rome: [
    // The Pantheon, a church since 609, among the old streets; the Colosseum to its south-east.
    centre(0.05, () => rotunda()),
    own(
      'colosseum',
      inside(0.065, () => amphitheatre(), { dir: Math.PI / 5 }),
    ),
  ],
  paris: [
    // The first Louvre: a square fort with its great round tower.
    inside(
      0.05,
      () => [
        part(box(0.05, 0.034, 0.05), C.pale),
        part(cyl(0.013, 0.014, 0.062, 14), C.pale),
        part(cone(0.015, 0.02, 14), C.slate, [0, 0.062, 0]),
      ],
      { from: 1202, dir: Math.PI },
    ),
  ],
  constantinople: [
    own('hagia_sophia', centre(0.12, hagiaMosque, { from: 1453, faiths: ISLAM })),
    own('hagia_sophia', centre(0.115, hagiaSophia)),
    inside(0.13, () => hippodrome()),
    // The Holy Apostles, pulled down for the Conqueror's mosque.
    inside(0.05, () => domed({ W: 0.062, H: 0.04, domes: 5, wall: C.cream }), {
      until: 1461,
      keep: ['eastern_orthodox'],
      dir: Math.PI,
    }),
    inside(0.075, landWalls),
  ],
  regensburg: [
    shore(
      0.05,
      () =>
        Array.from({ length: 7 }, (_, i) =>
          part(box(0.014, 0.012, 0.012), C.stone, [(i - 3) * 0.018, 0, 0]),
        ),
      { from: 1146 },
    ),
  ],
  cordoba: [
    shore(0.06, () =>
      join(
        ...Array.from({ length: 9 }, (_, i) => [
          part(box(0.007, 0.012, 0.012), C.sand, [(i - 4) * 0.015, 0, 0]),
          part(box(0.0152, 0.003, 0.009), C.sand, [(i - 4) * 0.015, 0.012, 0]),
        ]),
      ),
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
  athens: [
    own(
      'parthenon',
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
    ),
  ],
  damascus: [
    own(
      'umayyad_mosque',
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
    ),
  ],
  cairo: [
    own(
      'great_pyramid',
      outside(0.15, () =>
        join(
          put(gizaPyramid(0.1), -0.07, 0, -0.04),
          put(gizaPyramid(0.095), 0.03, 0, 0.03),
          put(gizaPyramid(0.05), 0.1, 0, 0.085),
        ),
      ),
    ),
  ],
  alexandria: [
    own(
      'pharos',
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
    ),
  ],
  wadi_natrun: [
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
  baghdad: [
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
  ],
  qom: [
    centre(0.07, () => join(shrine(0.036, C.mud, C.lime), precinct(0.1, 0.1, 0.014, C.mud, 0.005))),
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
    own(
      'qarawiyyin',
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
  bukhara: [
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
  ],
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
  bamiyan: [
    own(
      'bamiyan_buddhas',
      outside(0.11, () => caveCliff(0.19)),
    ),
  ],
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
  aksum: [
    centre(0.075, () =>
      church({ L: 0.08, W: 0.056, H: 0.03, towers: 'none', wall: C.stone, roof: C.thatch }),
    ),
    own(
      'ezana_stele',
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
    ),
  ],
  olddongola: [
    centre(0.075, () => domed({ W: 0.066, H: 0.04, wall: C.lime, dome: C.lime })),
    own(
      'dongola_throne_hall',
      inside(0.045, () =>
        join([
          part(box(0.05, 0.044, 0.034), C.mud, [0, 0, 0]),
          part(box(0.052, 0.004, 0.036), C.lime, [0, 0.044, 0]),
        ]),
      ),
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
    outside(0.08, () =>
      join(
        peak(0.07, 0.05, 9, { rock: C.rock, foot: C.grass, flat: 0.4 }),
        put(stoneEnclosure(0.026), 0, 0.044, 0),
      ),
    ),
  ],
  prayaga: [centre(0.06, temple(0.1, C.red, 1)), shore(0.06, () => ghats(0.1))],
  puri: [
    centre(0.055, temple(0.08, C.sand, 1), { until: 1160 }),
    centre(
      0.125,
      () =>
        join(put(nagara(0.18, C.lime, 3), -0.03, 0, 0), precinct(0.19, 0.15, 0.014, C.sand, 0.006)),
      { from: 1161 },
    ),
  ],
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
  somapura: [
    own(
      'somapura_mahavihara',
      centre(0.12, () =>
        join(
          precinct(0.2, 0.2, 0.014, C.brick, 0.014),
          pyramid({ w: 0.09, h: 0.044, steps: 3, c: C.brick, stairs: 4 }),
          put(stupa(0.012, 'dome', C.sand, 1), 0, 0.044, 0),
        ),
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
    own(
      'meenakshi',
      centre(0.14, () => templeCourt(0.17, 0.09, C.sand, 1, C.cream), { until: 1215 }),
    ),
    own(
      'meenakshi',
      centre(0.14, () => templeCourt(0.17, 0.12, C.sand, 4, [196, 150, 112]), { from: 1216 }),
    ),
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
    own(
      'gommateshwara',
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
    ),
  ],
  anuradhapura: [
    centre(0.08, () => stupa(0.055, 'dome', C.lime, 2)),
    own(
      'jetavana',
      inside(0.065, () => stupa(0.045, 'dome', C.brick, 2)),
    ),
    inside(0.055, () => stupa(0.038, 'dome', C.lime, 2)),
  ],
  yasodharapura: [
    centre(0.15, () => templeMountain(0.16, 5, false), { until: 1149 }),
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
    centre(0.055, () => stupa(0.032, 'bell', C.brick, 2), { until: 1101 }),
    centre(0.075, () => stupa(0.042, 'bell', C.gold, 3), { from: 1102 }),
    outside(0.03, () => stupa(0.015, 'bell', C.brick, 2)),
    outside(0.03, () => stupa(0.013, 'bell', C.brick, 2)),
    outside(0.03, () => stupa(0.014, 'bell', C.lime, 2), { from: 1060 }),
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
    own(
      'borobudur',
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
    ),
  ],
  kaifeng: [centre(0.12, () => hall(0.11, 0.05, { roof: C.imperial, terraces: 3, double: true }))],
  changan: [centre(0.09, () => hall(0.08, 0.036, { roof: C.greyTile, terraces: 2 }))],
  luoyang: [
    own(
      'longmen_grottoes',
      outside(0.1, () => caveCliff(0.17)),
    ),
  ],
  hangzhou: [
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
    own(
      'three_pagodas',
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
            pagoda({
              h: 0.1,
              tiers: 10,
              sides: 8,
              w: 0.024,
              wall: C.lime,
              roof: C.lime,
              eave: 1.18,
            }),
            -0.05,
            0,
            0.026,
          ),
          put(
            pagoda({
              h: 0.1,
              tiers: 10,
              sides: 8,
              w: 0.024,
              wall: C.lime,
              roof: C.lime,
              eave: 1.18,
            }),
            0.05,
            0,
            0.026,
          ),
        ),
      ),
    ),
  ],
  hengzhou: [
    outside(0.11, () =>
      join(
        peak(0.1, 0.09, 5, { rock: C.rock, foot: C.leaf }),
        put(hall(0.04, 0.02, { roof: C.greyTile }), 0, 0, 0.105),
      ),
    ),
  ],
  dunhuang: [
    own(
      'mogao_caves',
      outside(0.12, () => caveCliff(0.21)),
    ),
  ],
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
      { until: 1237 },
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
    // Burnt in 1180 and raised again by 1195.
    own('todaiji', {
      ...centre(0.11, () =>
        hall(0.13, 0.076, { roof: C.greyTile, terraces: 1, double: true, wood: C.wood, h: 0.034 }),
      ),
      until: 1179,
    }),
    own('todaiji', {
      ...centre(0.11, () =>
        hall(0.13, 0.076, { roof: C.greyTile, terraces: 1, double: true, wood: C.wood, h: 0.034 }),
      ),
      from: 1195,
    }),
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
    own(
      'izumo_taisha',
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
    ),
    own(
      'izumo_taisha',
      inside(0.03, () => torii(0.04)),
    ),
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
    own(
      'jokhang',
      centre(0.085, () => gompa(0.095, 0.06)),
    ),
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
  cahokia: [
    own(
      'monks_mound',
      centre(0.125, () => mound(0.21, 0.062, 4), { from: 1100 }),
    ),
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
  chaco: [
    own(
      'pueblo_bonito',
      centre(0.1, () => greatHouse(0.092)),
    ),
    outside(0.06, () => greatHouse(0.05)),
  ],
  chichenitza: [
    own(
      'el_castillo',
      centre(0.095, () =>
        pyramid({ w: 0.13, h: 0.066, steps: 9, c: C.pale, stairs: 4, temple: C.lime, top: 0.3 }),
      ),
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
    own(
      'cholula_pyramid',
      outside(0.15, () =>
        join(pyramid({ w: 0.24, h: 0.075, steps: 4, c: [132, 132, 84], stairs: 1, top: 0.34 })),
      ),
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
    own(
      'pyramid_niches',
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
    ),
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
  cozumel: [
    centre(0.05, () => pyramid({ w: 0.05, h: 0.02, steps: 3, c: C.pale, temple: C.lime })),
    shore(0.03, () => [
      part(box(0.024, 0.014, 0.018), C.lime, [0, 0, 0]),
      part(box(0.007, 0.01, 0.002), C.shade, [0, 0, 0.0095]),
    ]),
  ],
  tiwanaku: [
    own(
      'gate_sun',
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
    ),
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
  uluru: [
    outside(0.18, () => {
      const g = peak(0.13, 0.05, 5, { rock: [154, 106, 84], flat: 0.62 });
      for (const m of g) m.scale(1.35, 1, 0.8);
      return g;
    }),
  ],
};

const AT = { c: 'centre', h: 'shore', o: 'outside' } as const;
const WAY: Readonly<Record<string, number>> = {
  e: 0,
  se: Math.PI / 4,
  s: Math.PI / 2,
  sw: (3 * Math.PI) / 4,
  w: Math.PI,
  nw: (-3 * Math.PI) / 4,
  n: -Math.PI / 2,
  ne: -Math.PI / 4,
};

/** One line of sacredPlaces.ts as a landmark: `town|years|place|building|wonder|faiths`. */
function toldPlace(line: string): readonly [id: string, l: Landmark] {
  const [id = '', years = '', where = '', text = '', site = '', faiths = ''] = line.split('|');
  const [first, last = ''] = years.split('-');
  const model = text[0] === '=' ? MONUMENT_MODELS[text.slice(1)] : undefined;
  const make = model?.build ?? (text[0] === '@' ? HAND[text.slice(1)] : () => drawSacred(text));
  if (!make) throw new Error(`no such building: ${line}`);
  const place = where[0] === 'c' || where[0] === 'h' || where[0] === 'o' ? where[0] : null;
  const dir = WAY[place ? where.slice(1) : where];
  let room = model?.r ?? 0;
  const l: Landmark = {
    at: place ? AT[place] : 'inside',
    get r() {
      return (room ||= roomOf(make()));
    },
    build: make,
  };
  if (first) l.from = Number(first);
  if (last) l.until = parseInt(last, 10);
  // (Three wonders stand in the water itself.)
  if (model?.sea) l.sea = true;
  if (model) l.model = true;
  if (place === 'c') l.worship = true;
  if (dir !== undefined) l.dir = dir;
  const own = model ? text.slice(1) : site[0] === '@' ? site.slice(1) : '';
  if (own) l.wonder = own;
  if (site[0] === '<') l.before = site.slice(1);
  const kept = last.endsWith('~') ? faiths : '';
  if (kept) l.keep = [...kept].flatMap((f) => FAITHS[f]!);
  else if (faiths) l.faiths = [...faiths].flatMap((f) => FAITHS[f]!);
  return [id, l];
}
/** How far a building reaches from its middle. */
function roomOf(parts: Parts): number {
  let far = 0;
  for (const g of parts) {
    const p = g.getAttribute('position');
    for (let i = 0; i < p.count; i++) far = Math.max(far, Math.hypot(p.getX(i), p.getZ(i)));
  }
  return far;
}

/** Every town's famous buildings: the scenes made by hand, then what the lines tell. */
export const LANDMARKS: Readonly<Record<string, readonly Landmark[]>> = (() => {
  const all: Record<string, Landmark[]> = {};
  for (const [id, list] of Object.entries(SCENES)) all[id] = [...list];
  for (const line of SACRED_PLACES) {
    const [id, l] = toldPlace(line);
    (all[id] ??= []).push(l);
  }
  // At the heart of a town the building of its own faith comes first.
  for (const list of Object.values(all)) list.sort((a, b) => Number(!a.faiths) - Number(!b.faiths));
  return all;
})();

const stands = (l: Landmark, year: number, faith: string): boolean =>
  (l.from ?? 0) <= year &&
  ((l.until ?? 9999) >= year || l.keep?.includes(faith) === true) &&
  (!l.faiths || l.faiths.includes(faith));

/**
 * The landmarks standing at a place in a year, for a town of this faith. Where the model of a wonder
 * of the game is shown (`shown`), the building that it is and what stood on its ground are not.
 */
export function landmarksOf(id: string, year: number, faith: string, shown?: string): Landmark[] {
  let centred = false;
  return (LANDMARKS[id] ?? []).filter((l) => {
    if (shown && (l.wonder === shown || l.before === shown)) return false;
    if (!stands(l, year, faith)) return false;
    if (l.at === 'centre') {
      if (centred) return false;
      centred = true;
    }
    return true;
  });
}

/**
 * Which model of a wonder a town shows. A holy building that is a wonder of the game too is there
 * from the year in which it stood by history, though nobody in this game has raised it: then its own
 * model shows it finished, or (nothing here) its line among the landmarks draws it. Work on the
 * wonder does not take away what stands. Otherwise the town shows what the game has raised.
 */
export function historyShows(
  town: string,
  year: number,
  look: Pick<SettlementLook, 'religion'> & Partial<Pick<SettlementLook, 'monument' | 'wonder'>>,
): MonumentLook | undefined {
  const raised = look.monument;
  if (raised && (raised.stage === 3 || raised.old || raised.damaged)) return raised;
  const wonder = raised?.id ?? look.wonder;
  const its =
    wonder && LANDMARKS[town]?.find((l) => l.wonder === wonder && stands(l, year, look.religion));
  if (!its) return raised;
  return its.model ? { id: wonder, stage: 3 } : undefined;
}

/** The side of its town on which a wonder really stands, if it is told. */
export const wonderSide = (town: string, wonder: string | undefined): number | undefined =>
  LANDMARKS[town]?.find((l) => l.wonder === wonder)?.dir;

/** Which landmarks stand in a year, as a short text: a town is drawn anew when it changes. */
export function landmarkStage(id: string, year: number): string {
  const list = LANDMARKS[id];
  if (!list) return '';
  return list.map((l) => ((l.from ?? 0) <= year && (l.until ?? 9999) >= year ? '1' : '0')).join('');
}

/**
 * The first and the last year, round `year`, in which the same landmarks stand. Speed pass 5: a
 * finished town carries them, so that the map, which no longer knows the landmarks, can tell when
 * it must be built again.
 */
export function landmarkYears(id: string, year: number): [first: number, last: number] {
  let [first, last] = [-Infinity, Infinity];
  for (const l of LANDMARKS[id] ?? [])
    // (The years in which it has just been raised, and is there no longer.)
    for (const change of [l.from ?? 0, (l.until ?? 9999) + 1])
      if (change <= year) first = Math.max(first, change);
      else last = Math.min(last, change - 1);
  return [first, last];
}
