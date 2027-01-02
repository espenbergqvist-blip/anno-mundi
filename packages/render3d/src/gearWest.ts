/**
 * Gear of the western peoples that nobody else uses (January 2027): see `gear.ts` for how a piece is
 * made, and `dressWest.ts` for who wears it. Names here must not be names in `gear.ts`.
 */
import type { GearSet, Make, Wearer } from './dress.ts';
import {
  bowStave,
  cloak,
  COMMON,
  curtain,
  band,
  hairOn,
  hat,
  HEAD,
  hood,
  inHand,
  quiver,
  round,
  shaft,
  shield,
  spearhead,
  turban,
} from './gear.ts';
import {
  BRONZE,
  contrast,
  darker,
  GILT,
  hair,
  IRON,
  LEATHER,
  lerp,
  LINEN,
  MAIL,
  paint,
  POLISH,
  RAWHIDE,
  realm,
  smooth,
  WOOD,
  type Bone,
  type P3,
  type Paint,
  type Ring,
  type Sculpt,
} from './sculpt.ts';
import { B, M } from './skeleton.ts';

const FUR = paint([92, 66, 44], 'hair', 'cloth');
const PALE_FUR = paint([176, 158, 126], 'hair', 'cloth');
const FELT = paint([128, 106, 80], 'cloth', 'cloth');
const WHITE = paint([224, 217, 200], 'cloth', 'cloth');
const INDIGO = paint([44, 52, 74], 'cloth', 'cloth');
const RIM = paint([58, 46, 36], 'leather');
const PLATES = paint([118, 112, 104], 'lamellar');

// ---- headgear ----

/** A helmet drawn out to a point, its sides bending inwards like a tent's. */
function pointed(m: Sculpt, metal: Paint, high: number, trim?: Paint): void {
  hat(
    m,
    [
      [1, 11, 9.5],
      [5, 10.9, 9.4],
      [10, 8.7, 7.7],
      [15, 5, 4.6],
      [19, 2.4, 2.3],
      [high, 0.6, 0.6],
    ],
    metal,
    { top: 0.6 },
  );
  if (m.middling) band(m, 2.2, 1.7, 3.2, trim ?? darker(metal, 0.78));
}
/** Long hair of horses on top of a helmet, falling back. */
function plume(m: Sculpt, y: number, color: Paint, long = 20): void {
  m.on(B.head, () =>
    m.loft(
      [
        { at: [0.5, y, 0], r: 1.2 },
        { at: [-1, y + 6, 0], r: 3.2 },
        { at: [-8, y + 6 - long * 0.25, 0], r: 3.6 },
        { at: [-13, y + 4 - long * 0.8, 0], r: 1.2 },
      ],
      6,
      color,
      { caps: [0, 1], wave: (j) => j * 0.14 },
    ),
  );
}
/** Ropes of hair beside the face. */
function plaits(m: Sculpt): void {
  if (m.middling)
    for (const s of [-1, 1])
      m.bar([-1, 161, s * 8], [3, 139, s * 11], 1.7, 1.1, hair(0.8), 5, [B.head, B.chest, 0.5]);
}
/** The neck guard of small plates, spreading over the shoulders. */
function neckPlates(m: Sculpt, color: Paint, wide = 1): void {
  m.on([B.head, B.chest, 0.6], () =>
    m.loft(
      [
        { at: [0.3, 166, 0], r: [11, 9.6], bone: B.head },
        { at: [-1, 156, 0], r: [13, 12.6 * wide], bone: [B.head, B.chest, 0.6] },
        { at: [-1.4, 147, 0], r: [15, 18.5 * wide], bone: B.chest, ao: 0.9 },
      ],
      12,
      color,
      { arc: [0.72, Math.PI * 2 - 0.72] },
    ),
  );
}
function veil(m: Sculpt, c: Paint): void {
  m.on([B.head, B.chest, 0.7], () =>
    m.loft(
      [
        { at: [0.4, 163, 0], r: [10.6, 9], bone: B.head },
        { at: [0.6, 156, 0], r: [11, 9.6], bone: B.head },
        { at: [0, 148.6, 0], r: [12.6, 15], bone: B.chest },
        { at: [0, 141, 0], r: [14.6, 21.5], bone: B.chest, ao: 0.9 },
      ],
      12,
      c,
    ),
  );
}

const heads: Record<string, Make> = {
  /** A soft cap of the owner's colour over the hair. */
  wCapRealm: (m) => {
    hairOn(m, 9, 1);
    hat(
      m,
      [
        [3.5, 10.5, 9],
        [9, 9.3, 8.1],
        [13.5, 5, 4.6],
      ],
      realm(),
      { top: 1.4 },
    );
  },
  /** The northern chief's helmet: a ridge, and rims round the eyes. */
  wBrowHelm: (m) => {
    curtain(m, MAIL, 18, 0.95);
    hat(
      m,
      [
        [1.5, 11.2, 9.6],
        [5, 11, 9.5],
        [10, 9, 7.9],
        [14, 5, 4.6],
        [17, 1, 1],
      ],
      IRON,
      { top: 0.8 },
    );
    if (!m.middling) return;
    band(m, 2.6, 1.8, 3, BRONZE);
    m.on(B.head, () => {
      m.block([10.4, 157, -1.2], [12.2, 167, 1.2], BRONZE);
      for (const s of [-1, 1]) m.block([8.6, 159.6, s * 2 - 1], [11.2, 161, s * 6.2], BRONZE);
      m.sheet(6, 1, (i, j) => {
        const a = (i / 6) * Math.PI;
        const r = j ? 1.13 : 1;
        return {
          p: [0.5 + Math.cos(a) * 11 * r, 165 + Math.sin(a) * 15.5 * r, 0],
          u: i,
          v: j,
          paint: BRONZE,
        };
      });
    });
  },
  /** The high helmets of the Rus and their neighbours, mail over the whole shoulders. */
  wShishak: (m) => {
    curtain(m, MAIL, 25, 1.28);
    pointed(m, IRON, 27);
  },
  wShishakGilt: (m) => {
    curtain(m, MAIL, 25, 1.32);
    pointed(m, POLISH, 28, GILT);
    if (m.middling) {
      m.on(B.head, () => {
        m.block([10.4, 157.5, -1], [11.9, 167, 1], GILT);
        m.leaf(
          [
            [0.5, 190, 0],
            [-12, 187, 1.5],
            [-1, 181, 0],
          ],
          realm(),
          (i) => i * 0.3,
        );
      });
    }
  },
  /** Sheepskin, wool outwards. */
  wFleece: (m) => {
    hairOn(m, 7, 0.96);
    hat(
      m,
      [
        [2.5, 11.6, 10],
        [8, 12, 10.6],
        [14, 10.4, 9.2],
        [17, 6, 5.4],
      ],
      PALE_FUR,
      { top: 1.4 },
    );
  },
  /** A soft cap with a low rim of fur, its crown the owner's. */
  wFurRim: (m) => {
    hairOn(m, 7, 0.98);
    hat(
      m,
      [
        [4, 10.6, 9.2],
        [11, 9, 8],
        [16, 5, 4.6],
      ],
      realm(),
      { top: 1.8 },
    );
    band(m, 3.8, 2.8, 5, FUR);
  },
  /** East Roman: a ribbed cone, quilted cloth hanging over neck and shoulders. */
  wRomanHelm: (m) => {
    neckPlates(m, paint([172, 152, 116], 'quilt', 'cloth'), 0.94);
    hat(
      m,
      [
        [1, 11.2, 9.7],
        [6, 11, 9.5],
        [12, 7.6, 6.7],
        [17, 2, 2],
      ],
      IRON,
      { top: 1.2 },
    );
    if (m.middling) band(m, 2.4, 1.6, 3, BRONZE);
  },
  wRomanTuft: (m) => {
    heads['wRomanHelm']!(m, WHO);
    plume(m, 180, realm('hair'), 18);
  },
  /** The heavy horse: only the eyes are seen. */
  wRomanVeil: (m) => {
    veil(m, MAIL);
    hat(
      m,
      [
        [0.5, 11.6, 10],
        [6, 11.2, 9.7],
        [12, 7.6, 6.7],
        [17.5, 2, 2],
      ],
      POLISH,
      { top: 1.2 },
    );
    if (m.middling) band(m, 2, 1.8, 3, GILT);
    plume(m, 180, realm('hair'), 20);
  },
  wBrimHelm: (m) => {
    neckPlates(m, MAIL, 0.94);
    hat(
      m,
      [
        [2, 15.8, 14.6],
        [5, 11, 9.6],
        [11, 8.6, 7.6],
        [18, 1.6, 1.6],
      ],
      IRON,
      { top: 0.8 },
    );
  },
  /** A tall cap of felt. */
  wFeltCap: (m) => {
    hairOn(m, 8, 0.98);
    hat(
      m,
      [
        [3, 10.5, 9.1],
        [10, 9.6, 8.5],
        [18, 5.4, 5],
      ],
      FELT,
      { top: 2.4 },
    );
  },
  /** A large white turban, its end down the back, a turn of it under the chin. */
  wTurban: (m) => {
    turban(m, WHITE, 1.16);
    if (m.middling)
      m.on(B.head, () =>
        m.loft(
          [
            { at: [0.6, 152.4, 0], r: [8.6, 7.8] },
            { at: [-1, 160, 0], r: [9.6, 8.9] },
            { at: [-2, 166, 0], r: [9.8, 9] },
          ],
          10,
          darker(WHITE, 0.92),
          { arc: [0.95, Math.PI * 2 - 0.95] },
        ),
      );
  },
  wTurbanStripe: (m) => {
    turban(m, WHITE, 1.05);
    band(m, 6, 6.2, 2.4, realm(), 0.34);
  },
  /** A helmet whose point stands out of a turban; the guard's has gilding. */
  wTurbanPoint: (m) => {
    curtain(m, MAIL, 20, 1.1);
    pointed(m, POLISH, 27, GILT);
    band(m, 3.6, 4.6, 7, WHITE, 0.1);
  },
  /** The red cap of the sultan's mounted soldiers after 1290. */
  wKalawta: (m) => {
    hairOn(m, 8, 1);
    const red = paint([150, 48, 40], 'cloth', 'cloth');
    hat(
      m,
      [
        [3.5, 10.6, 9.2],
        [11, 10.2, 9],
        [15.5, 7.6, 6.8],
      ],
      red,
      { top: 1.8 },
    );
    band(m, 4.6, 2.4, 4, WHITE, 0.06);
  },
  /** Turban and veil of the western Sahara: only the eyes are free. */
  wLitham: (m) => {
    veil(m, INDIGO);
    turban(m, INDIGO, 1.08);
  },
  wLithamPale: (m) => {
    veil(m, darker(WHITE, 0.86));
    turban(m, INDIGO, 1);
  },
  /** A small turban wound round a red pointed cap. */
  wKulah: (m) => {
    hairOn(m, 8, 1);
    hat(
      m,
      [
        [5, 9.6, 8.4],
        [12, 7, 6.2],
        [19, 2.4, 2.2],
      ],
      paint([138, 50, 44], 'cloth', 'cloth'),
      { top: 1.2 },
    );
    band(m, 5, 4.4, 7, WHITE, 0.12);
  },
  wKulahRealm: (m) => {
    hairOn(m, 8, 1);
    hat(
      m,
      [
        [5, 9.6, 8.4],
        [12, 7, 6.2],
        [19, 2.4, 2.2],
      ],
      realm(),
      { top: 1.2 },
    );
    band(m, 5, 4.4, 7, WHITE, 0.12);
  },
  /** A high pointed helmet with a tuft, mail from rim to shoulder. */
  wSeljukHelm: (m) => {
    curtain(m, MAIL, 23, 1.16);
    pointed(m, IRON, 25, BRONZE);
  },
  wSeljukGilt: (m) => {
    curtain(m, MAIL, 23, 1.2);
    pointed(m, POLISH, 26, GILT);
    plume(m, 187, realm('hair'), 16);
  },
  /** The fluted helmets of the 15th century, so wide that a turban went under them. */
  wFluted: (m) => {
    curtain(m, MAIL, 24, 1.24);
    m.on(B.head, () =>
      m.loft(
        (
          [
            [0.5, 11.6, 10.2],
            [5, 12.8, 11.4],
            [10, 12.6, 11.2],
            [15, 8.6, 7.8],
            [19, 3, 2.8],
            [25, 0.7, 0.7],
          ] as const
        ).map(([y, d, w]): Ring => ({ at: [HEAD[0], HEAD[1] + y, 0], r: [d, w] })),
        m.fine ? 24 : 12,
        POLISH,
        {
          caps: [false, 0.6],
          shape: (a, j) => 1 + (m.fine && j > 0 && j < 4 ? 0.04 * Math.cos(a * 12) : 0),
        },
      ),
    );
    if (m.middling) band(m, 1.4, 2, 3, GILT);
  },
  wFlutedPlume: (m) => {
    heads['wFluted']!(m, WHO);
    plume(m, 186, realm('feather'), 18);
  },
  /** The wide turned-up brim of the Mongols over a quilted crown. */
  wBrimFur: (m) => {
    hairOn(m, 8, 0.97);
    plaits(m);
    hat(
      m,
      [
        [5, 9.8, 8.6],
        [10.5, 8.6, 7.6],
        [15, 3.4, 3.2],
      ],
      realm('quilt'),
      { top: 1.4 },
    );
    hat(
      m,
      [
        [1.5, 10.6, 9.3],
        [3, 14.6, 13.4],
        [8, 16.4, 15],
        [8.4, 14.6, 13.2],
        [4.5, 10, 8.8],
      ],
      FUR,
      { sides: 14, top: 0 },
    );
    if (m.fine) m.on(B.head, () => m.blob([0.5, 179.5, 0], [1.4, 1.6, 1.4], GILT, 6, 4));
  },
  /** A tall point of felt with flaps, and plaits. */
  wFeltPoint: (m) => {
    hairOn(m, 9, 0.97);
    plaits(m);
    hat(
      m,
      [
        [2, 11, 9.7],
        [7, 10.4, 9.1],
        [15, 6, 5.4],
        [24, 1.6, 1.6],
      ],
      PALE_FUR,
      { top: 1 },
    );
    band(m, 3.4, 2.4, 5, realm());
  },
  /** Iron, with flaps of plates, and for the guard horsehair. */
  wSteppeHelm: (m) => {
    neckPlates(m, paint([92, 76, 60], 'lamellar'), 1.02);
    pointed(m, darker(IRON, 0.86), 23);
    band(m, 1.4, 2.6, 3.6, FUR);
  },
  wSteppePlume: (m) => {
    neckPlates(m, PLATES, 1.06);
    pointed(m, IRON, 24, GILT);
    plume(m, 184, realm('hair'), 24);
  },
  /** The cap of the light lancers of Hungary, a feather in it. */
  wHuszarCap: (m) => {
    hairOn(m, 11, 1.02);
    hat(
      m,
      [
        [3, 11.4, 10],
        [9, 11, 9.7],
        [15, 9.4, 8.4],
      ],
      FUR,
      { top: 1.6 },
    );
    m.on(B.head, () =>
      m.leaf(
        [
          [4, 172, 8],
          [0, 190, 10],
          [-6, 198, 9],
          [-3, 184, 8],
          [1, 171, 8],
        ],
        realm('feather'),
        (i) => (i === 2 ? 0.3 : 0),
      ),
    );
  },
  /** A white cloth tied about close-cropped hair. */
  wFillet: (m) => {
    hairOn(m, 3, 0.99);
    band(m, 4.2, 1.5, 4.4, WHITE, 0.1);
  },
  wFilletRealm: (m) => {
    hairOn(m, 4, 1.02);
    band(m, 4.2, 1.7, 4.6, realm(), 0.1);
  },
  /** An iron cap above a low turban. */
  wNileHelm: (m) => {
    hat(
      m,
      [
        [3, 10.6, 9.2],
        [9, 9, 7.9],
        [13.5, 4.6, 4.2],
      ],
      IRON,
      { top: 1.4 },
    );
    band(m, 3.6, 3.8, 6, WHITE, 0.1);
  },
  /** A Spanish cap of leather and iron. */
  wAlmogavar: (m) => {
    hairOn(m, 15, 1.06);
    hat(
      m,
      [
        [3, 10.8, 9.4],
        [9, 9.3, 8.2],
        [13, 5, 4.6],
      ],
      darker(LEATHER, 0.9),
      { top: 1.2 },
    );
    if (m.middling) band(m, 3.4, 1.4, 2.2, IRON);
  },
  /** A bascinet or a sallet with feathers of the owner's colour. */
  wBascinetPlume: (m) => {
    COMMON.heads['bascinet']!(m, WHO);
    plume(m, 180, realm('feather'), 24);
  },
  wSalletPlume: (m) => {
    COMMON.heads['sallet']!(m, WHO);
    plume(m, 175, realm('feather'), 26);
  },
  /** A broad felt hat with slashes and a feather. */
  wBroadHat: (m) => {
    hairOn(m, 9, 1);
    hat(
      m,
      [
        [5, 18, 17],
        [7, 17, 16],
        [7.4, 10, 9],
        [12, 8, 7.2],
      ],
      realm('cloth', 0.9),
      { top: 1, sides: 14 },
    );
  },
};
/** (For gear that calls another piece which does not ask about its wearer.) */
const WHO = null as never;

// ---- shields ----

const almond = (t: number): number =>
  t > 0.6
    ? 29 * Math.sqrt(Math.max(0.03, 1 - ((t - 0.6) / 0.405) ** 2.2))
    : 29 * smooth(-0.4, 0.66, t) * (0.05 + 0.95 * Math.min(1, t / 0.5) ** 0.75);

/** Painted on a shield's face after it: a ring, or rays (of the shield's own half sizes). */
function onFace(m: Sculpt, rx: number, ry: number, out: number, kind: 'ring' | 'rays', c: Paint) {
  if (!m.middling) return;
  inHand(m, 'left', () => {
    if (kind === 'ring') {
      const n = m.fine ? 20 : 10;
      m.sheet(n, 1, (i, j) => {
        const a = (i / n) * Math.PI * 2;
        const k = j ? 0.72 : 0.56;
        return {
          p: [5.6 + out * (1 - k * k), Math.sin(a) * ry * k, Math.cos(a) * rx * k],
          u: i * 4,
          v: j * 5,
          paint: c,
        };
      });
    } else
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.52;
        const at = (k: number, b: number): P3 => [
          5.7 + out * (1 - k * k),
          Math.sin(a + b) * ry * k,
          Math.cos(a + b) * rx * k,
        ];
        m.leaf([at(0.26, 0), at(0.6, -0.17), at(0.86, -0.24), at(0.86, 0.24), at(0.6, 0.17)], c);
      }
  });
}
const northern = (
  r: number,
  mark: 'cross' | 'quarters' | 'none' | 'band',
): Parameters<typeof shield>[1] => ({
  low: -r,
  high: r,
  bulge: 1.6,
  dome: 1.6,
  half: round(r),
  face: realm('wood'),
  rim: RIM,
  mark,
  markPaint: contrast('wood'),
  boss: IRON,
});
const shields: Record<string, Make> = {
  /** The big round boards of the north: one colour, a cross or quarters, no two alike in a row. */
  wNorthRound: (m) => {
    if (!m.middling) return shield(m, northern(46, 'none'));
    (['none', 'quarters', 'cross'] as const).forEach((mark, i) =>
      m.choice(2, i, 3, () => shield(m, northern(46, mark))),
    );
  },
  wNorthPlain: (m) =>
    shield(m, {
      ...northern(43, 'band'),
      face: paint([140, 112, 78], 'wood', 'cloth'),
      markPaint: realm('wood'),
    }),
  wNorthSmall: (m) => shield(m, northern(32, 'cross')),
  /** Almond-shaped, with a pale or dark border and no boss. */
  wAlmond: (m) =>
    shield(m, {
      low: -76,
      high: 46,
      bulge: 8,
      half: almond,
      face: realm('leather'),
      rim: contrast('leather'),
      mark: 'band',
      markPaint: contrast('leather'),
    }),
  wAlmondPlain: (m) =>
    shield(m, {
      low: -70,
      high: 44,
      bulge: 7,
      half: almond,
      face: paint([150, 92, 66], 'leather', 'cloth'),
      rim: RIM,
      mark: 'bar',
      markPaint: realm('leather'),
    }),
  /** Tall boards with a hollow rib down the middle, to shoot from behind. */
  wPavise: (m) => {
    shield(m, {
      low: -74,
      high: 54,
      bulge: 4,
      half: (t) => 30 - 2.5 * t,
      face: realm('leather'),
      rim: RIM,
    });
    inHand(m, 'left', () => m.block([7, -72, -6], [12.5, 52, 6], contrast('leather')));
  },
  /** All alike in one regiment: a broad border and rays. */
  wRomanOval: (m) => {
    shield(m, {
      low: -52,
      high: 52,
      bulge: 7,
      half: round(36),
      face: realm('leather'),
      rim: contrast('leather'),
      boss: BRONZE,
    });
    onFace(m, 36, 52, 7, 'rays', contrast('leather'));
  },
  wRomanKite: (m) => {
    shield(m, {
      low: -78,
      high: 48,
      bulge: 11,
      half: almond,
      face: realm('leather'),
      rim: GILT,
      mark: 'cross',
      markPaint: contrast('leather'),
    });
  },
  wRomanRound: (m) => {
    shield(m, {
      low: -36,
      high: 36,
      bulge: 4,
      dome: 4,
      half: round(36),
      face: realm('leather'),
      rim: contrast('leather'),
      boss: BRONZE,
    });
    onFace(m, 36, 36, 8, 'rays', contrast('leather'));
  },
  /** Cane wound with thread: a small dome, a ring of writing or flowers. */
  wDome: (m) => {
    shield(m, {
      low: -31,
      high: 31,
      bulge: 4,
      dome: 6,
      half: round(31),
      face: realm('leather'),
      rim: BRONZE,
      boss: BRONZE,
    });
    onFace(m, 31, 31, 10, 'ring', paint([214, 196, 148], 'leather'));
  },
  wDomeHide: (m) => {
    shield(m, {
      low: -29,
      high: 29,
      bulge: 4,
      dome: 5,
      half: round(29),
      face: paint([134, 104, 72], 'leather', 'cloth'),
      rim: RIM,
      boss: BRONZE,
    });
    onFace(m, 29, 29, 9, 'ring', realm('leather'));
  },
  /** The great white hide shield of the Sahara. */
  wLamt: (m) => {
    shield(m, {
      low: -62,
      high: 58,
      bulge: 5,
      half: (t) => round(36)(t) * 0.55 + 15,
      face: paint([208, 196, 168], 'leather', 'cloth'),
      back: RAWHIDE,
      rim: realm('leather'),
      mark: 'bar',
      markPaint: realm('leather'),
    });
  },
  /** Two lobes of hide, the later form of it in Spain. */
  wAdarga: (m) => {
    const c = paint([196, 176, 140], 'leather', 'cloth');
    inHand(m, 'left', () => {
      const [n, k] = m.fine ? [8, 8] : m.middling ? [6, 5] : [2, 2];
      for (const out of m.middling ? [0, -1.4] : [0])
        m.sheet(n, k, (i, j) => {
          const u = (i / n) * 2 - 1;
          const v = j / k;
          // Rows run from the lower edge to the upper; both dip where the lobes meet.
          const arch = Math.sqrt(Math.max(0, 1 - (Math.abs(u) * 2 - 1) ** 2));
          const y = lerp(-20 - 20 * arch, 18 + 18 * arch, v);
          return {
            p: [5 + 6 * (1 - u * u) + out, y, u * 30],
            u: u * 30,
            v: y,
            paint: out ? RAWHIDE : Math.abs(u) > 0.98 ? RIM : c,
          };
        });
      for (const s of [-1, 1]) m.blob([9.5, 2, s * 14], [1.6, 6.5, 6.5], realm('leather'), 8, 4);
    });
  },
  /** The hussar's: its hinder corner drawn up like a wing. */
  wWing: (m) => {
    inHand(m, 'left', () => {
      const [n, k] = m.fine ? [6, 7] : m.middling ? [4, 4] : [2, 2];
      for (const out of m.middling ? [0, -1.4] : [0])
        m.sheet(n, k, (i, j) => {
          const u = (i / n) * 2 - 1;
          const v = j / k;
          const y = lerp(-34, 24 + 32 * smooth(-0.6, 1, -u) ** 1.6, v);
          const p: P3 = [5 + 5 * (1 - u * u) + out, y, u * (23 + 4 * v)];
          const edge = i === 0 || i === n || j === 0 || j === k;
          return { p, u: p[2], v: y, paint: out ? WOOD : edge ? RIM : realm('leather') };
        });
      if (m.middling) m.blob([9.6, -4, 0], [1.4, 8, 8], contrast('leather'), 8, 4);
    });
  },
  /** Narrow and long, of hide, with a rib; the guard's has knobs of metal. */
  wNileLong: (m) => nileLong(m, false),
  wNileLongBoss: (m) => nileLong(m, true),
  wNileRound: (m) => {
    shield(m, {
      low: -30,
      high: 30,
      bulge: 4,
      dome: 6,
      half: round(30),
      face: paint([112, 78, 52], 'leather', 'cloth'),
      rim: realm('leather'),
      boss: IRON,
    });
    onFace(m, 30, 30, 10, 'ring', realm('leather'));
  },
};
function nileLong(m: Sculpt, bosses: boolean): void {
  shield(m, {
    low: -66,
    high: 62,
    bulge: 6,
    half: (t) => 3 + 21 * Math.sqrt(Math.max(0, 1 - Math.abs(2 * t - 1) ** 2.6)),
    face: bosses ? realm('leather') : paint([134, 98, 66], 'leather', 'cloth'),
    back: RAWHIDE,
    rim: RIM,
    mark: 'bar',
    markPaint: bosses ? contrast('leather') : realm('leather'),
  });
  if (bosses && m.middling)
    inHand(m, 'left', () => {
      for (const y of [-36, 0, 36])
        for (const s of [-1, 1]) m.blob([9.4, y, s * 10], [1.8, 2.8, 2.8], BRONZE, 6, 4);
    });
}

// ---- weapons ----

/** A round shield carried on the back by who needs both hands. */
function slung(m: Sculpt, r: number, mark: 'quarters' | 'rays'): void {
  m.on(B.chest, () => {
    const n = m.fine ? 18 : m.middling ? 10 : 6;
    m.placed([-17.5, 122, 0], [0, 0, 0.12], () => {
      for (const back of m.middling ? [0, 1.4] : [0])
        m.sheet(n, 2, (i, j) => {
          const a = -(i / n) * Math.PI * 2;
          const k = [0.02, 0.94, 1][j]!;
          const quarter = Math.floor((i / n) * 4) % 2 === 1 && mark === 'quarters';
          return {
            p: [-5 * (1 - k * k) + back, Math.sin(a) * r * k, Math.cos(a) * r * k],
            u: Math.cos(a) * r * k,
            v: Math.sin(a) * r * k,
            paint: j === 2 ? RIM : back ? WOOD : quarter ? contrast('wood') : realm('wood'),
          };
        });
      if (m.middling) m.blob([-5, 0, 0], [4, 7, 7], IRON, 8, 4);
    });
  });
}
/** Bow in its case at the left hip, and a quiver of arrows at the right. */
function bowCase(m: Sculpt, bow: boolean): void {
  m.on(B.hips, () => {
    const c = paint([112, 70, 46], 'leather', 'cloth');
    m.loft(
      [
        { at: [-20, 60, -23], r: [5, 1.8] },
        { at: [-8, 82, -22], r: [8.5, 2.8] },
        { at: [2, 102, -19], r: [7.6, 2.8] },
      ],
      7,
      c,
      { caps: [1, 0] },
    );
    if (m.middling)
      m.loft(
        [
          { at: [-9.5, 79, -22.2], r: [8.9, 3.2] },
          { at: [-6.5, 84.5, -22], r: [9, 3.2] },
        ],
        7,
        realm('leather'),
      );
    if (bow) m.bar([0, 98, -19], [9, 122, -17], 1.7, 1, darker(WOOD, 0.7), 5);
  });
}
/** Who shoots has no shield to show his lord's colour: he wears it as the strap of his quiver. */
const shooter =
  (weapon: string): Make =>
  (m, who) => {
    COMMON.weapons[weapon]!(m, who);
    pieces['wBaldric']!(m, who);
  };
const weapons: Record<string, Make> = {
  wBow: shooter('bow'),
  wLongbow: shooter('longbow'),
  wRecurve: shooter('recurve'),
  wCrossbow: shooter('crossbow'),
  /** The Dane axe, as long as a man is high, a round shield on the back. */
  wDaneAxe: (m, who) => {
    COMMON.weapons['greatAxe']!(m, who);
    slung(m, 42, 'quarters');
  },
  /** The galloglass's: a longer blade, no shield. */
  wSparth: (m) =>
    inHand(m, 'right', () => {
      shaft(m, -56, 108, 2);
      m.leaf(
        [
          [1, 92, 0],
          [9, 112, 0],
          [17, 118, 0],
          [20, 96, 0],
          [16, 72, 0],
          [8, 78, 0],
          [1, 86, 0],
        ],
        POLISH,
      );
      m.block([-3, 84, -1.8], [2, 94, 1.8], IRON);
    }),
  /** Shot from behind a tall shield that hangs on the back meanwhile. */
  wPaviseBow: (m, who) => {
    COMMON.weapons['crossbow']!(m, who);
    m.on(B.chest, () => {
      m.placed([-19, 108, 0], [0, 0, 0.1], () => {
        m.block([-1.6, -52, -27], [0.6, 48, 27], realm('leather'));
        m.block([-5.5, -51, -6], [-1.5, 47, 6], contrast('leather'));
      });
    });
  },
  /** The short strong bow of horn and sinew, with its case. */
  wHornBow: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 56, 70, paint([104, 66, 42], 'leather')));
    bowCase(m, false);
    quiver(m, who);
    pieces['wBaldric']!(m, who);
  },
  /** A lance with a tuft of horsehair, and a hook to pull riders down. */
  wTuftLance: (m) =>
    inHand(m, 'right', () => {
      shaft(m, -62, 176, 1.8);
      spearhead(m, 176, 20, 3);
      m.loft(
        [
          { at: [0, 174, 0], r: 2 },
          { at: [-2, 166, 0], r: 5 },
          { at: [-5, 150, 0], r: 2 },
        ],
        6,
        realm('hair'),
        { caps: [0, 1], wave: (j) => j * 0.15 },
      );
    }),
  /** The bow of Nubia, as high as the man. */
  wNileBow: (m) => {
    inHand(m, 'left', () => bowStave(m, 88, 10, paint([132, 92, 54], 'wood')));
    m.on(B.chest, () => {
      m.bar([-16, 104, 8], [-14, 150, -13], 5, 5.6, paint([128, 52, 42], 'leather', 'cloth'), 8);
      if (m.middling)
        for (const s of [-2, 0, 2])
          m.bar([-14, 148, -13 + s], [-13, 162, -19 + s], 1.5, 1.7, LINEN, 4);
    });
  },
};

// ---- over the clothes ----

/** How far the clothes under a cloak stand off the body (beyond a shirt and a coat of mail). */
const bulk = (who: Wearer | null): number =>
  Math.max(0, (who?.outfit.layers.reduce((s, g) => s + (g.thick ?? 0.8), 0) ?? 2) - 2);

/** A cloth between two heights, laid close over breast and shoulders: what the sky sees of a man. */
function yoke(m: Sculpt, who: Wearer, c: Paint, low: number, edge?: Paint): void {
  const k = bulk(who) * 0.8;
  m.on(B.chest, () =>
    m.loft(
      [
        { at: [0, 151, 0], r: [8.4, 9.4] },
        { at: [0, 148, 0], r: [11.6 + k, 16.5 + k] },
        { at: [0, 142, 0], r: [14.2 + k, 24 + k] },
        { at: [0, low, 0], r: [15.6 + k, 27 + k] },
        ...(edge
          ? ([
              { at: [0, low - 0.1, 0], r: [15.9 + k, 27.3 + k], paint: edge },
              { at: [0, low - 4, 0], r: [16 + k, 27.4 + k], paint: edge },
            ] satisfies Ring[])
          : []),
      ],
      14,
      c,
      { shape: (a, j) => (j > 2 ? 1 + 0.02 * Math.sin(a * 7) : 1) },
    ),
  );
}
/** One big cloth about the body and over the left shoulder, the right arm free. */
function drape(m: Sculpt, who: Wearer, c: Paint, border: Paint, low: number): void {
  const k = 1.5 + bulk(who);
  const n = m.fine ? 20 : m.middling ? 12 : 8;
  const rows = [0, 0.07, 0.071, 0.35, 0.6, 0.601, 0.84, 0.841, 1] as const;
  m.sheet(
    n,
    rows.length - 1,
    (i, j) => {
      const a = -(i / n) * Math.PI * 2;
      // -1 on the left shoulder, 1 under the right arm.
      const s = Math.sin(a);
      const top = 131 - 20 * s + (s < -0.55 ? 1 : 0);
      const y = lerp(top, low + 7 * s, rows[j]!);
      const up = smooth(124, 151, y);
      const down = smooth(104, 50, y);
      const depth = lerp(15.6, 9, up) + down * 8 + k;
      const width = lerp(21.5, s < 0 ? 17 : 20, up) + down * 5 + k;
      const fold = m.middling ? 1 + 0.03 * Math.sin(a * 6 + y * 0.09) : 1;
      const p: P3 = [Math.cos(a) * depth * fold, y, s * width * fold];
      const bone: Bone =
        y > 116
          ? B.chest
          : y > 92
            ? [B.hips, B.chest, smooth(116, 92, y)]
            : [s > 0 ? B.thighR : B.thighL, B.hips, 0.5 * smooth(92, 60, y) * Math.abs(s)];
      return {
        p,
        u: a * 17,
        v: y,
        bone,
        paint: j === 5 || j === 6 || j < 2 ? border : c,
        ao: 1 - 0.15 * down,
        wave: down * 0.2,
      };
    },
    true,
  );
  // Its end, thrown over the shoulder and down the back with the coloured band across.
  m.on(B.chest, () =>
    m.sheet(2, 4, (i, j) => {
      const y = [151, 138, 116, 112, 92][j]!;
      return {
        p: [j ? -15.5 - k - j * 0.9 : 1, y, -9 - 6 + i * 8.5],
        u: i * 8,
        v: y,
        paint: j === 2 || j === 3 ? border : c,
        wave: j > 2 ? 0.2 : 0,
      };
    }),
  );
}
const pieces: Record<string, Make> = {
  wYoke: (m, who) => yoke(m, who, realm(), 137),
  wYokeGilt: (m, who) => yoke(m, who, realm(), 136, GILT),
  /** Fur about the neck and a cloak of the owner's. */
  wFurCloak: (m) => {
    cloak(m, realm(), 56);
    m.on(B.chest, () =>
      m.loft(
        [
          { at: [-0.5, 153, 0], r: [9, 10] },
          { at: [-1, 149, 0], r: [13.5, 18] },
          { at: [-1.5, 141, 0], r: [16, 25.5] },
        ],
        12,
        FUR,
        { arc: [0.5, Math.PI * 2 - 0.5] },
      ),
    );
  },
  /** Pinned on the right shoulder, the sword arm free, with a border. */
  wSideCloak: (m, who) => {
    const k = bulk(who);
    m.loft(
      [
        { at: [0, 151.5, -1], r: [10.5 + k * 0.4, 12.5 + k * 0.4], bone: B.chest },
        { at: [-0.5, 144.5, -2], r: [16 + k, 25 + k], bone: B.chest },
        { at: [-1.5, 124, -4], r: [19 + k, 31 + k], bone: [B.chest, B.cloak, 0.6], ao: 0.95 },
        { at: [-2, 92, -4], r: [23 + k, 32.5 + k], bone: B.cloak, ao: 0.9 },
        { at: [-2, 64, -4], r: [26.5 + k, 34 + k], bone: B.cloak, ao: 0.85 },
        { at: [-2, 63.9, -4], r: [26.7 + k, 34.2 + k], bone: B.cloak, paint: GILT },
        { at: [-2, 58, -4], r: [27.3 + k, 34.6 + k], bone: B.cloak, paint: GILT },
      ],
      16,
      realm(),
      {
        // Open from the breast round the right side.
        arc: [1.95, Math.PI * 2 - 0.15],
        shape: (a, j) => 1 + (j > 2 ? 0.04 * Math.sin(a * 8) : 0),
        wave: (j) => (j > 2 ? 0.2 : 0),
      },
    );
    if (m.fine) m.on(B.chest, () => m.blob([10, 146, 14], [2, 2.4, 2.4], GILT, 6, 4));
  },
  /** A thick shaggy mantle, as Irishmen wore it. */
  wShagMantle: (m) => {
    cloak(m, paint([112, 84, 58], 'hair', 'cloth'), 58);
    m.on(B.chest, () =>
      m.loft(
        [
          { at: [-0.5, 153, 0], r: [9, 10] },
          { at: [-1, 148.5, 0], r: [14, 18.5] },
          { at: [-1.5, 142, 0], r: [16.5, 25.5] },
        ],
        12,
        paint([84, 60, 44], 'hair', 'cloth'),
        { arc: [0.5, Math.PI * 2 - 0.5] },
      ),
    );
  },
  /** Strips of leather or quilt that hang from the edge of the armour, and over the upper arms. */
  wStrips: (m) => {
    const c = paint([196, 176, 136], 'quilt', 'cloth');
    const n = m.fine ? 16 : 8;
    m.sheet(
      n * 2,
      1,
      (i, j) => {
        const a = -(i / (n * 2)) * Math.PI * 2;
        const k = i % 2 ? 1.03 : 0.97;
        const y = j ? 99 : 66;
        const z = Math.sin(a) * (j ? 18.5 : 22.5) * k;
        return {
          p: [Math.cos(a) * (j ? 15 : 19) * k, y, z],
          u: i * 4,
          v: y,
          bone: j ? B.hips : [z > 0 ? B.thighR : B.thighL, B.hips, 0.55 * Math.abs(Math.sin(a))],
          paint: m.middling && i % 4 < 2 ? realm('leather') : c,
          ao: j ? 0.8 : 1,
        };
      },
      true,
    );
    for (const [s, b] of [
      [1, B.armR],
      [-1, B.armL],
    ] as const)
      m.on(b, () =>
        m.loft(
          [
            { at: [0, 146.5, s * 16.5], r: [8.6, 6] },
            { at: [-0.4, 139, s * 20.6], r: [9.6, 8] },
            { at: [-1, 126, s * 22.6], r: [9.4, 8.6], ao: 0.9 },
          ],
          10,
          c,
          { shape: (a, j) => (j === 2 && m.fine ? 1 + 0.05 * Math.sin(a * 8) : 1) },
        ),
      );
  },
  /** Shoulders of small plates. */
  wShoulders: (m) => shoulders(m, PLATES),
  /** The same of hide, lacquered in the owner's colour. */
  wShouldersRealm: (m) => shoulders(m, realm('lamellar')),
  /** From the right shoulder across breast and back, over armour too. */
  wBaldric: (m, who) => {
    const k = bulk(who);
    m.on(B.chest, () =>
      m.placed([0, 126, 0], [0.62, 0, 0], () =>
        m.loft(
          [
            { at: [0, -6, 0], r: [15.4 + k, 21.5 + k] },
            { at: [0, 6, 0], r: [15.4 + k, 21.5 + k] },
          ],
          14,
          realm(),
        ),
      ),
    );
  },
  /** Bands of writing round the sleeves. */
  wArmBands: (m) => {
    if (!m.middling) return;
    for (const [s, b] of [
      [1, B.armR],
      [-1, B.armL],
    ] as const)
      m.on(b, () =>
        m.loft(
          [
            { at: [-0.9, 131.5, s * 20.8], r: [8.2, 7.4] },
            { at: [-1.2, 125, s * 21.8], r: [8, 7.2] },
          ],
          8,
          GILT,
        ),
      );
  },
  wBowCase: (m) => bowCase(m, true),
  /** The coat's facing, from the left shoulder over to the right of the belt. */
  wFacing: (m) =>
    m.sheet(1, 4, (i, j) => {
      const t = j / 4;
      const y = lerp(146, 110, t);
      const z = lerp(-6, 9, t) + (i ? 3.6 : -3.6);
      const r = [11.4, 14.2, 15.4, 15.2, 14.6][j]!;
      return {
        p: [r * Math.sqrt(1 - (z / 24) ** 2) + 0.4, y, z],
        u: z,
        v: y,
        bone: t > 0.7 ? [B.chest, B.hips, 0.8] : B.chest,
        paint: realm(),
      };
    }),
  /** A polished disc on the breast. */
  wMirror: (m) => m.on(B.chest, () => m.blob([14.6, 129, 0], [2.2, 8, 8], POLISH, 10, 5)),
  /** White cotton round the body and over the left shoulder; the band is the owner's. */
  wShamma: (m, who) => drape(m, who, WHITE, realm(), 64),
  wShammaShort: (m, who) => drape(m, who, WHITE, realm(), 82),
  /** Breast and back of thick hide. */
  wHideBody: (m) =>
    m.loft(
      [
        { at: [0, 145, 0], r: [12.5, 15] },
        { at: [0, 134, 0], r: [15.4, 21] },
        { at: [0, 112, 0], r: [14.2, 18.6] },
        { at: [0, 98, 0], r: [15.6, 20.6] },
      ],
      12,
      paint([128, 86, 56], 'leather', 'cloth'),
      { bones: (p) => (p[1] > 118 ? B.chest : [B.hips, B.chest, 0.6]) },
    ),
  /** Wristlets of silver. */
  wBracelets: (m) => {
    if (m.middling)
      for (const [s, b] of [
        [1, B.foreR],
        [-1, B.foreL],
      ] as const)
        m.on(b, () => m.bar([0.4, 97, s * 26], [0.7, 92, s * 26.7], 4.8, 4.5, POLISH, 8));
  },
};
function shoulders(m: Sculpt, c: Paint): void {
  for (const [s, b] of [
    [1, B.armR],
    [-1, B.armL],
  ] as const)
    m.on(b, () =>
      m.loft(
        [
          { at: [0, 148.5, s * 14.5], r: [8, 5.4] },
          { at: [-0.2, 141.5, s * 20.6], r: [9.8, 8] },
          { at: [-0.8, 127, s * 23.4], r: [9.2, 7.6], ao: 0.92 },
        ],
        8,
        c,
        { caps: [0.4, false] },
      ),
    );
}

// ---- harness ----

/** How stout the horse is under its harness (a pony of the steppe is a sixth wider than others). */
const girth = (who: Wearer | null): number => Math.max(0.98, who?.mount?.stout ?? 1);
/** A cloth over back and flanks with a border of its own, its hinder corners rounded off. */
function horseCloth(
  m: Sculpt,
  who: Wearer,
  c: Paint,
  edge: Paint,
  o: { from: number; to: number; low: number; round?: number },
): void {
  const k = girth(who);
  const across = m.fine
    ? [-1, -0.93, -0.929, -0.7, -0.45, -0.2, 0, 0.2, 0.45, 0.7, 0.929, 0.93, 1]
    : m.middling
      ? [-1, -0.9, -0.899, -0.55, -0.22, 0.22, 0.55, 0.899, 0.9, 1]
      : [-1, -0.5, 0, 0.5, 1];
  const along = m.middling ? [0, 0.1, 0.101, 0.5, 0.899, 0.9, 1] : [0, 1];
  m.on(M.body, () =>
    m.sheet(across.length - 1, along.length - 1, (i, j) => {
      const s = across[i]!;
      const t = Math.abs(s);
      const v = along[j]!;
      const a = Math.min(1, t * 1.7) * (Math.PI / 2);
      const drop = Math.max(0, t - 0.55) / 0.45;
      const x = lerp(o.from + (o.round ?? 0) * drop ** 2, o.to, v);
      return {
        p: [
          x,
          151.5 + (k - 1) * 15 - (1 - Math.cos(a)) * 24 - drop * (122 - o.low),
          Math.sign(s) * (Math.sin(a) * 28.5 + drop * 3) * k,
        ],
        u: x,
        v: s * 60,
        paint: m.middling && (t > 0.9 - 1e-6 || v < 0.1001 || v > 0.8999) ? edge : c,
        ao: 1 - drop * 0.12,
        wave: drop * 0.1,
      };
    }),
  );
}

/** Armour over the whole horse in parts: quarters, breast, neck, and a plate before the head. */
function bard(m: Sculpt, who: Wearer, c: Paint, edge: Paint, hem: number, face: Paint): void {
  const k = girth(who) * 1.03;
  const lift = (k - 1) * 15;
  const bell = (x: number, far: number, top: number) =>
    m.loft(
      [
        { at: [x, lift + top, 0], r: [far * 0.72, 4 * k] },
        { at: [x, lift + top - 2.5, 0], r: [far * 0.86, 13 * k] },
        { at: [x, lift + top - 10, 0], r: [far * 0.95, 23 * k] },
        { at: [x, lift + top - 26, 0], r: [far, 30 * k] },
        { at: [x, hem + 6, 0], r: [far * 1.03, 33.5 * k] },
        { at: [x, hem + 5.9, 0], r: [far * 1.03, 33.7 * k], paint: edge },
        { at: [x, hem, 0], r: [far * 1.04, 34.2 * k], paint: edge, ao: 0.9 },
      ],
      16,
      c,
      { caps: [0.5, false] },
    );
  m.on(M.body, () => {
    bell(-37, 42.5, 152);
    bell(28, 33.5, 149);
  });
  m.loft(
    [
      { at: [30, 128, 0], r: [31.5 * k, 21.5 * k], bone: M.body },
      { at: [46, 144, 0], r: [27 * k, 18 * k], bone: [M.neck, M.body, 0.5] },
      { at: [61, 162, 0], r: [21 * k, 14 * k], bone: M.neck },
      { at: [77, 183, 0], r: [15.5 * k, 11 * k], bone: [M.neck, M.head, 0.6] },
    ],
    10,
    c,
  );
  m.on(M.head, () =>
    m.loft(
      [
        { at: [83, 193, 0], r: [8.6, 8.6] },
        { at: [99, 178.5, 0], r: [9.4, 8.4] },
        { at: [113, 163.5, 0], r: [7.6, 6.6] },
      ],
      8,
      face,
      { arc: [-1.7, 1.7], front: [0.6, 0.8, 0] },
    ),
  );
}
const harness: Record<string, Make> = {
  wBardRoman: (m, who) => bard(m, who, paint([122, 114, 100], 'lamellar'), realm(), 84, IRON),
  wBardSteppe: (m, who) =>
    bard(m, who, paint([104, 72, 52], 'lamellar'), realm('leather'), 76, darker(IRON, 0.85)),
  wBardMail: (m, who) => bard(m, who, paint([132, 132, 130], 'scale'), realm(), 74, POLISH),
  /** A cloth with a round hinder end and a gilt edge. */
  wRoundCloth: (m, who) =>
    horseCloth(m, who, realm(), paint([204, 170, 92]), { from: -50, to: 20, low: 86, round: 22 }),
  /** A square cloth with a dark or pale border. */
  wCloth: (m, who) => horseCloth(m, who, realm(), contrast(), { from: -42, to: 20, low: 90 }),
  /** A short felt under the saddle, as on the steppe. */
  wFelt: (m, who) =>
    horseCloth(m, who, realm('quilt'), paint([188, 168, 130]), {
      from: -40,
      to: 17,
      low: 98,
      round: 8,
    }),
  /** A plain cloth of sheepskin under the saddle, edged with the owner's colour. */
  wFleeceCloth: (m, who) =>
    horseCloth(m, who, paint([150, 128, 96], 'hair', 'cloth'), realm(), {
      from: -38,
      to: 18,
      low: 102,
    }),
  /** Tassels on the strap before the breast and under the throat. */
  wTassels: (m) => {
    COMMON.harness['breastStrap']!(m, WHO);
    if (!m.middling) return;
    m.on(M.body, () => {
      for (const [x, y, z] of [
        [57, 115, 0],
        [47, 118, 17],
        [47, 118, -17],
        [33, 123, 25],
        [33, 123, -25],
      ] as const)
        m.bar([x + 1, y, z * 1.06], [x + 1.4, y - 13, z * 1.1], 1.1, 3, realm('hair'), 5);
    });
  },
  /** On a camel: a patterned cloth round the hump, a saddle on it, tassels at the sides. */
  wCamelCloth: (m) => camelCloth(m, false),
  /** The camel of the steppe: one hump before the rider and one behind him, and a long beard. */
  wTwoHumps: (m) => {
    camelCloth(m, true);
    const wool = paint([124, 88, 56], 'hair', 'cloth');
    m.on(M.body, () => {
      m.blob([25, 184, 0], [13, 25, 11], wool, 9, 6);
      m.blob([-43, 184, 0], [14, 25, 11.5], wool, 9, 6);
    });
    m.loft(
      [
        { at: [62, 126, 0], r: [9, 8], bone: [M.neck, M.body, 0.5] },
        { at: [84, 140, 0], r: [13, 8.5], bone: M.neck },
        { at: [97, 172, 0], r: [11, 7.5], bone: M.neck },
        { at: [104, 200, 0], r: [8, 6], bone: M.neck },
      ],
      8,
      wool,
      { caps: [2, 2] },
    );
  },
};
function camelCloth(m: Sculpt, short: boolean): void {
  const [x0, x1] = short ? [-30, 14] : [-42, 24];
  const n = m.fine ? 10 : 6;
  m.on(M.body, () => {
    m.sheet(n, 6, (i, j) => {
      const s = (i / n) * 2 - 1;
      const t = Math.abs(s);
      const x = lerp(x0, x1, j / 6);
      // Over the hump like a tent, then straight down the flanks.
      const ridge = 200 - ((x - (x0 + x1) / 2) / 33) ** 2 * (short ? 6 : 22);
      const y = t < 0.5 ? lerp(ridge, 164, (t / 0.5) ** 1.5) : lerp(164, 118, (t - 0.5) / 0.5);
      const z = t < 0.5 ? 27 * Math.sin((t / 0.5) * (Math.PI / 2)) : 28.5;
      const edge = t > 0.99 || j === 0 || j === 6;
      const stripe = m.middling && (j === 2 || j === 4);
      return {
        p: [x, y + 1.5, Math.sign(s) * z],
        u: x,
        v: s * 70,
        paint: edge ? contrast() : stripe ? paint([206, 190, 152], 'cloth', 'cloth') : realm(),
        ao: 1 - 0.12 * smooth(0.5, 1, t),
      };
    });
    if (!m.middling) return;
    for (const s of [-1, 1])
      for (const k of [0.1, 0.5, 0.9]) {
        const x = lerp(x0, x1, k);
        m.bar([x, 118, s * 29.5], [x, 102, s * 29.5], 1, 3, realm('hair'), 5);
      }
  });
  if (m.middling)
    for (const s of [-1, 1])
      m.bar([128, 210, s * 5.4], [22, 186, s * 9], 0.8, 0.8, LEATHER, 3, [M.head, M.body, 0.5]);
}

export const GEAR_WEST: GearSet = { heads, beards: {}, shields, weapons, pieces, harness };
export { hood };
