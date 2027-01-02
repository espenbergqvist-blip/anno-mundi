/**
 * Gear of the southern, eastern and American peoples that nobody else uses (January 2027): see
 * `gear.ts` for how a piece is made and in which space, and `dressEast.ts` for who wears it. Names here
 * must not be names in `gear.ts` or `gearWest.ts`.
 *
 * What the camera sees from above comes first: hats, shoulders, shields, the backs of beasts.
 */
import type { GearSet, Make } from './dress.ts';
import {
  band,
  blade,
  bowStave,
  cloak,
  curtain,
  hairOn,
  hat,
  inHand,
  quiver,
  round,
  scabbard,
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

// ---- colours ----

const dye = (r: number, g: number, b: number): Paint => paint([r, g, b], 'cloth', 'cloth');
const INDIGO = dye(52, 62, 96);
const COTTON = dye(212, 203, 182);
const DARK_IRON = paint([86, 88, 92], 'iron');
const LACQUER = paint([46, 42, 42], 'leather');
const STRAW = paint([190, 160, 106], 'straw');
const HIDE = paint([186, 158, 116], 'hide');
const COPPER = paint([150, 92, 58], 'gilt');
const QUETZAL = paint([58, 138, 110], 'feather');
const SHELL = paint([222, 210, 190], 'plain');
const RIM = paint([58, 46, 36], 'leather');
const TUFT = paint([150, 46, 40], 'hair');

// ---- helpers ----

/** Skirts go with the nearer leg (as in `bodies.ts`); above the belt, with the breast. */
const clothBone = (p: P3): Bone => {
  if (p[1] > 108) return [B.chest, B.hips, smooth(106, 120, p[1])];
  const w = smooth(100, 66, p[1]) * 0.8 * smooth(0, 7, Math.abs(p[2]));
  return [p[2] > 0 ? B.thighR : B.thighL, B.hips, w];
};

/** Rings from top to bottom: height, half depth, half width. */
type Girth = readonly (readonly [y: number, deep: number, wide: number])[];
/**
 * A garment or trapper sewn of pieces, each of its own colour, and each a little puffed where it is
 * stuffed: quilts, and the squares of an Andean tunic. Colours end sharply at the seams.
 */
function patches(
  m: Sculpt,
  girth: Girth,
  cols: number,
  color: (i: number, j: number) => Paint,
  o: { x?: number; puff?: number; bone?: (p: P3) => Bone; ao?: number } = {},
): void {
  const n = m.fine && o.puff ? 2 : 1;
  const k = cols;
  for (let j = 0; j < girth.length - 1; j++)
    for (let i = 0; i < k; i++) {
      const c = color(i, j);
      m.sheet(n, n, (a, b) => {
        const [u, v] = [a / n, b / n];
        const at = ((i + u) / k) * Math.PI * 2;
        const [y0, d0, w0] = girth[j]!;
        const [y1, d1, w1] = girth[j + 1]!;
        const out = (o.puff ?? 0) * (a === 1 && n > 1 ? 1 : 0) * (b === 1 && n > 1 ? 1 : 0.35);
        const p: P3 = [
          (o.x ?? 0) + Math.cos(at) * (lerp(d0, d1, v) + out),
          lerp(y0, y1, v),
          -Math.sin(at) * (lerp(w0, w1, v) + out),
        ];
        const bone = o.bone?.(p);
        return {
          p,
          u: at * 22,
          v: -p[1],
          paint: c,
          ao: (o.ao ?? 1) - 0.06 * (j / girth.length),
          ...(bone === undefined ? {} : { bone }),
        };
      });
    }
}

/** Feathers standing in a fan across (`z`), leaning back; `color` by their place. */
function fan(
  m: Sculpt,
  at: P3,
  o: {
    n: number;
    long: number;
    wide: number;
    /** From one side to the other, radians. */
    spread: number;
    /** How far the tips lie behind the foot, as a share of the length. */
    back?: number;
    color: (i: number) => Paint;
    /** The middle ones longer, by this share. */
    peak?: number;
    /** The fan stands along the body (front to back) instead of across it. */
    along?: boolean;
  },
): void {
  const n = m.middling ? o.n : Math.max(3, Math.ceil(o.n / 2));
  const wide = o.wide * (o.n / n);
  for (let i = 0; i < n; i++) {
    const t = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const a = (t * o.spread) / 2;
    const l = o.long * (1 - Math.abs(t) * (o.peak ?? 0.2));
    const back = o.back ?? 0.3;
    const point = (r: number, s: number): P3 => {
      const side = Math.sin(a) * r + Math.cos(a) * s * wide * 0.5;
      const up = Math.cos(a) * r - Math.sin(a) * s * wide * 0.5;
      return o.along
        ? [at[0] - side, at[1] + up, at[2]]
        : [at[0] - up * back, at[1] + up, at[2] + side];
    };
    const c = o.color(Math.round((i / Math.max(1, n - 1)) * (o.n - 1)));
    m.leaf(
      [
        point(0, -0.5),
        point(l * 0.7, -1),
        point(l * 0.94, -0.6),
        point(l, 0),
        point(l * 0.94, 0.6),
        point(l * 0.7, 1),
        point(0, 0.5),
      ],
      c,
    );
  }
}

/** A tuft of dyed horse-hair or a plume on a helmet's point. */
const tuft = (m: Sculpt, y: number, high: number, color: Paint, back = 3): void =>
  m.on(B.head, () =>
    m.loft(
      [
        { at: [0.5, y, 0], r: 1 },
        { at: [-back * 0.4, y + high * 0.6, 0], r: [3.4, 3] },
        { at: [-back, y + high, 0], r: 0.6 },
      ],
      6,
      color,
      { caps: [0, 0.4], wave: (j) => j * 0.1 },
    ),
  );

/** A guard of plates from a helmet's rim over the neck, flaring wide: what the camera sees of Asia. */
function neckGuard(
  m: Sculpt,
  color: Paint,
  o: { deep: number; wide: number; low: number; open?: number; edge?: Paint; from?: number },
): void {
  const open = o.open ?? 0.95;
  const from = o.from ?? 167;
  m.on(B.head, () =>
    m.loft(
      [
        { at: [-0.4, from, 0], r: [10.9, 9.5] },
        {
          at: [-1.4, lerp(from, o.low, 0.55), 0],
          r: [lerp(11, o.deep, 0.5), lerp(9.6, o.wide, 0.5)],
        },
        { at: [-2.4, o.low + 1.6, 0], r: [o.deep - 0.6, o.wide - 0.6], ao: 0.92 },
        ...(o.edge && m.middling
          ? [
              {
                at: [-2.5, o.low + 1.5, 0] as P3,
                r: [o.deep - 0.5, o.wide - 0.5] as const,
                paint: o.edge,
              },
            ]
          : []),
        {
          at: [-2.5, o.low, 0],
          r: [o.deep, o.wide],
          ao: 0.9,
          ...(o.edge && m.middling ? { paint: o.edge } : {}),
        },
      ],
      14,
      color,
      { arc: [open, Math.PI * 2 - open] },
    ),
  );
}

/** A cloth about the breast from one shoulder (the left) under the other arm, its end down the back. */
function drape(m: Sculpt, color: Paint, half: number, edge?: Paint, end = 78): void {
  m.on(B.chest, () =>
    m.placed([0, 125.5, 0], [0.74, 0, 0], () =>
      m.loft(
        [
          { at: [0, half, 0], r: [13.8, 20.4] },
          ...(edge
            ? [{ at: [0, half - 2.6, 0] as P3, r: [15.2, 21.6] as const, paint: edge }]
            : []),
          { at: [0, half - 2.7, 0], r: [15.2, 21.6] },
          { at: [0, 0, 0], r: [15.6, 21.4] },
          { at: [0, -half, 0], r: [14.6, 20.2] },
        ],
        14,
        color,
        { shape: (a, j) => 1 + (m.fine ? 0.02 * Math.sin(a * 7 + j) : 0) },
      ),
    ),
  );
  // The end thrown back over the shoulder.
  const n = m.fine ? 5 : 3;
  m.sheet(2, n, (i, j) => {
    const t = j / n;
    const y = 147 - (147 - end) * t;
    return {
      p: [-9 - 7 * Math.min(1, t * 3) - t * 2, y, -4 - i * (7.5 + t * 1.5)],
      u: i * 9,
      v: t * (147 - end),
      paint: edge && j === n ? edge : color,
      bone: [B.cloak, B.chest, t],
      wave: t * 0.4,
    };
  });
}

// ---- headgear ----

const capped = (
  rings: Girth,
  color: Paint,
  o: { back?: number; full?: number; top?: number } = {},
) =>
  ((m) => {
    hairOn(m, o.back ?? 4, o.full ?? 0.96);
    hat(m, rings, color, { top: o.top ?? 1 });
  }) as Make;
const pointed: Girth = [
  [1.5, 11.2, 9.6],
  [7, 10, 8.7],
  [13, 6.4, 5.8],
  [18, 2.4, 2.3],
  [20, 0.8, 0.8],
];
const bowl: Girth = [
  [1.6, 11.4, 9.9],
  [6, 10.8, 9.4],
  [11, 7.6, 6.8],
  [13.6, 3.6, 3.4],
];

const heads: Record<string, Make> = {
  // -- the Sahel
  sahelCap: capped(
    [
      [3, 10.4, 9],
      [9, 9.6, 8.4],
      [13, 6.4, 5.8],
    ],
    paint([112, 78, 52], 'leather', 'cloth'),
    { back: 2 },
  ),
  cottonCap: capped(
    [
      [4, 10.2, 8.8],
      [11.6, 9.4, 8.2],
      [12.6, 6, 5.4],
    ],
    COTTON,
    { back: 2 },
  ),
  /** An iron or quilted cap with a cloth wound round its foot and under the chin. */
  wrappedHelm: (m) => {
    hat(m, bowl, DARK_IRON, { top: 1.2 });
    band(m, 3.6, 4.2, 8, COTTON, 0.1);
    curtain(m, COTTON, 17, 0.86);
  },
  quiltedHelm: (m) => {
    hat(
      m,
      [
        [0.6, 12.2, 10.6],
        [7, 11.8, 10.2],
        [13, 8.4, 7.4],
        [16.4, 4, 3.6],
      ],
      paint([204, 192, 164], 'quilt', 'cloth'),
      { top: 1.4 },
    );
    band(m, 2.4, 2.6, 4.4, realm());
    curtain(m, paint([196, 184, 156], 'quilt', 'cloth'), 17, 0.9);
    tuft(m, 178, 9, TUFT, 4);
  },
  bigTurban: (m) => turban(m, INDIGO, 1, true),
  // -- southern Africa and the coast
  copperBand: (m) => {
    hairOn(m, 2, 0.98);
    band(m, 4.6, 0.8, 2.6, COPPER);
  },
  beadBand: (m) => {
    hairOn(m, 2, 0.98);
    band(m, 4.6, 0.9, 3.4, realm());
    if (m.middling)
      m.on(B.head, () =>
        fan(m, [-6, 172, 3], { n: 1, long: 15, wide: 4, spread: 0, back: 0.5, color: () => SHELL }),
      );
  },
  kofia: capped(
    [
      [4.4, 10, 8.6],
      [12, 9, 7.9],
      [12.8, 6, 5.4],
    ],
    paint([222, 212, 190], 'quilt', 'cloth'),
    { back: 2 },
  ),
  coastTurban: (m) => turban(m, COTTON, 0.86, true),
  coastRealmTurban: (m) => turban(m, realm(), 0.9, true),
  // -- south Asia
  sideKnot: (m) => {
    hairOn(m, 5, 1);
    m.on(B.head, () => m.blob([-6.5, 172, -7], [4.6, 5, 5], hair(), 8, 5));
    if (m.fine) m.on(B.head, () => m.bar([-5, 170, -4.5], [-5.6, 171, -5.6], 3.4, 3.4, SHELL, 7));
  },
  sideKnotBand: (m) => {
    hairOn(m, 5, 1);
    m.on(B.head, () => m.blob([-6.5, 172, -7], [4.6, 5, 5], hair(), 8, 5));
    band(m, 5, 1.1, 3.8, realm());
  },
  topKnotBand: (m) => {
    hairOn(m, 4, 0.99);
    m.on(B.head, () => m.blob([-1, 179.5, 0], [4.6, 5, 4.6], hair(), 8, 5));
    band(m, 5, 1.2, 4, realm());
  },
  /** A small, tight turban high on the head, its cloth twisted to a peak on one side. */
  compactTurban: (m) => indianTurban(m, realm()),
  saffronTurban: (m) => indianTurban(m, dye(186, 108, 50)),
  redTurban: (m) => indianTurban(m, dye(140, 46, 44)),
  lowHelm: (m) => {
    hat(m, bowl, IRON, { top: 1.4 });
    band(m, 2.4, 1.4, 3, BRONZE);
    curtain(m, paint([168, 92, 60], 'quilt', 'cloth'), 14, 0.86);
    if (m.middling) m.on(B.head, () => m.blob([0.5, 178.6, 0], [1.7, 2.2, 1.7], BRONZE, 6, 4));
  },
  giltHelm: (m) => {
    hat(m, pointed, darker(GILT, 0.92), { top: 0.8 });
    band(m, 2.6, 2, 4, realm());
    curtain(m, MAIL, 15, 0.9);
    tuft(m, 182, 8, realm('feather'), 3);
  },
  mailHelm: (m) => {
    hat(m, pointed, IRON, { top: 0.8 });
    band(m, 2.4, 1.3, 2.6, BRONZE);
    curtain(m, MAIL, 17, 0.95);
  },
  // -- east Asia
  headwrap: capped(
    [
      [2.4, 10.4, 8.9],
      [8, 9.8, 8.5],
      [12.4, 6.2, 5.6],
    ],
    dye(62, 66, 76),
    { back: 3 },
  ),
  realmHeadwrap: capped(
    [
      [2.4, 10.4, 8.9],
      [8, 9.8, 8.5],
      [12.4, 6.2, 5.6],
    ],
    realm(),
    { back: 3 },
  ),
  /** A broad felt or cane hat with a low crown, a red tuft on it. */
  broadHat: (m) => {
    hairOn(m, 4, 0.96);
    hat(
      m,
      [
        [3.6, 19.5, 18.6],
        [5.2, 18, 17],
        [6, 10.8, 9.5],
        [11, 9.4, 8.2],
        [12.6, 5, 4.6],
      ],
      LACQUER,
      { sides: 14, top: 0.8 },
    );
    if (m.middling) tuft(m, 175, 7, TUFT, 6);
  },
  /** Song and Liao: an iron bowl, a wide guard of laced plates on neck and shoulders, a red tuft. */
  songHelm: (m) => {
    hat(m, bowl, DARK_IRON, { top: 1.2 });
    band(m, 2.2, 1.2, 2.6, darker(IRON, 0.9));
    neckGuard(m, paint([96, 88, 78], 'lamellar'), {
      deep: 16.5,
      wide: 18.5,
      low: 151,
      edge: realm(),
    });
    tuft(m, 176, 11, TUFT, 4);
  },
  songHelmGilt: (m) => {
    hat(m, bowl, IRON, { top: 1.2 });
    band(m, 2.4, 1.5, 3.4, GILT);
    neckGuard(m, paint([112, 104, 92], 'lamellar'), {
      deep: 17,
      wide: 19.5,
      low: 150.5,
      edge: realm(),
    });
    if (m.fine)
      m.on(B.head, () => {
        for (const s of [-1, 1])
          m.leaf(
            [
              [2, 167, s * 9.8],
              [-1, 175, s * 15],
              [-5, 176, s * 16],
              [-4, 166, s * 10],
            ],
            GILT,
          );
      });
    tuft(m, 176, 20, realm('feather'), 7);
  },
  /** Ming and late Goryeo: a taller bowl with a spike, a guard of studded cloth. */
  mingHelm: (m) => {
    hat(m, pointed, IRON, { top: 0.8 });
    band(m, 2.2, 1.2, 2.6, darker(IRON, 0.8));
    neckGuard(m, realm('studded', 0.94), { deep: 15, wide: 16.5, low: 150, open: 0.75, edge: RIM });
    m.on(B.head, () => m.bar([0.5, 182, 0], [0.5, 192, 0], 0.9, 0.5, IRON, 5));
    tuft(m, 185, 7, TUFT, 4);
  },
  mingHelmGilt: (m) => {
    hat(m, pointed, darker(GILT, 0.95), { top: 0.8 });
    neckGuard(m, realm('studded'), { deep: 15.5, wide: 17, low: 149.5, open: 0.75, edge: GILT });
    m.on(B.head, () => m.bar([0.5, 182, 0], [0.5, 198, 0], 1, 0.5, GILT, 5));
    tuft(m, 190, 17, TUFT, 5);
  },
  /** Goryeo and Joseon: an iron bowl with a narrow brim all round. */
  brimHelm: (m) => {
    hat(
      m,
      [
        [2.6, 15, 13.6],
        [4, 11.3, 9.8],
        [9, 9.9, 8.7],
        [14, 5.6, 5.2],
        [17, 1.6, 1.6],
      ],
      IRON,
      { top: 0.8 },
    );
    curtain(m, realm('studded', 0.9), 15, 0.92);
    tuft(m, 180, 9, TUFT, 4);
  },
  /** Japan: a riveted bowl and the widest neck guard of all, laced in the realm's colour. */
  kabuto: (m) => {
    neckGuard(m, realm('lamellar'), { deep: 17.5, wide: 20, low: 153, edge: LACQUER, from: 163.5 });
    hat(
      m,
      [
        [0, 12.6, 11],
        [5, 12.2, 10.6],
        [10, 9.8, 8.6],
        [14, 5.4, 4.8],
      ],
      paint([64, 62, 66], 'iron'),
      { top: 1.4 },
    );
    if (!m.middling) return;
    m.on(B.head, () => {
      m.block([10.6, 164, -7.4], [15.6, 165.4, 7.4], LACQUER);
      // The turned-back wings beside the brow.
      for (const s of [-1, 1])
        m.leaf(
          [
            [8, 162, s * 11],
            [11.5, 163, s * 17],
            [11, 168.5, s * 17],
            [7, 168, s * 11],
          ],
          realm('leather'),
        );
    });
  },
  kabutoCrest: (m, who) => {
    heads['kabuto']!(m, who);
    if (!m.middling) return;
    // Two slim horns of gilt metal on the brow: sheet, not horn, and no taller than a hand.
    m.on(B.head, () => {
      for (const s of [-1, 1])
        m.leaf(
          [
            [12, 167, s * 1.2],
            [14, 174, s * 8],
            [13, 187, s * 12.5],
            [13.4, 176, s * 11],
            [12.2, 167, s * 4],
          ],
          GILT,
        );
    });
  },
  jingasa: (m) => {
    hairOn(m, 4, 0.96);
    hat(
      m,
      [
        [2, 19, 18.4],
        [7.4, 10.4, 10],
        [12, 1, 1],
      ],
      LACQUER,
      { sides: 14, top: 0.6 },
    );
    if (m.middling)
      hat(
        m,
        [
          [5.8, 13.2, 12.8],
          [8.6, 8.4, 8],
        ],
        realm('leather'),
        { sides: 14 },
      );
  },
  /** A soft black cap of stiffened cloth, folded down. */
  eboshi: (m) => {
    hairOn(m, 4, 0.96);
    hat(
      m,
      [
        [4, 10, 8.6],
        [11, 8.6, 6.4],
        [17, 6, 3.4],
      ],
      paint([40, 38, 42], 'cloth'),
      { x: -1.4, top: 0.6 },
    );
  },
  /** Tangut and Tibetan: a tall helmet of eight upright plates, a plume in its tube. */
  plateHelm: (m) => {
    hat(
      m,
      [
        [1.4, 11.2, 9.6],
        [9, 10.2, 8.9],
        [16, 6.2, 5.6],
        [20, 2, 2],
      ],
      IRON,
      { sides: 8, top: 0.6 },
    );
    band(m, 2.4, 1, 2.6, darker(IRON, 0.75));
    neckGuard(m, paint([104, 84, 64], 'lamellar'), {
      deep: 14.5,
      wide: 16,
      low: 151,
      open: 0.8,
      edge: realm(),
    });
    m.on(B.head, () => m.bar([0.5, 182, 0], [0.5, 190, 0], 1.2, 1.2, BRONZE, 5));
    tuft(m, 189, 15, realm('feather'), 4);
  },
  feltCap: capped(
    [
      [3.4, 10.6, 9.2],
      [5, 12.4, 10.8],
      [8, 11.6, 10],
      [13, 7, 6.2],
      [16, 2.4, 2.2],
    ],
    paint([150, 128, 98], 'hair', 'cloth'),
    { back: 10 },
  ),
  // -- southeast Asia
  ropeKnot: (m) => {
    hairOn(m, 3, 0.98);
    m.on(B.head, () => {
      m.bar([-1, 174, 0], [-1.6, 178, 0], 3.2, 2.8, realm(), 7);
      m.blob([-2, 181.5, 0], [4, 4.6, 4], hair(), 8, 5);
    });
  },
  khmerHelm: (m) => {
    hat(
      m,
      [
        [0.6, 11.4, 9.9],
        [5, 11, 9.5],
        [9.6, 8.8, 7.8],
        [10, 7.2, 6.6],
        [14, 5.6, 5.2],
        [14.4, 4, 3.8],
        [20, 1, 1],
      ],
      darker(BRONZE, 0.95),
      { top: 0.8 },
    );
    band(m, 2.4, 1.8, 3.2, GILT);
    neckGuard(m, paint([140, 98, 54], 'scale'), { deep: 13, wide: 13.5, low: 154, open: 1.2 });
  },
  redCap: capped(
    [
      [3.2, 10.6, 9.2],
      [10, 9.8, 8.6],
      [14, 6, 5.4],
    ],
    dye(152, 40, 38),
  ),
  /** A square of patterned cloth tied about the brow, its two corners standing. */
  iket: (m) => headcloth(m, dye(118, 66, 44)),
  realmIket: (m) => headcloth(m, realm()),
  nonLa: (m) => {
    hairOn(m, 4, 0.96);
    hat(
      m,
      [
        [2.6, 21, 20.4],
        [9, 12.6, 12.2],
        [17.6, 0.6, 0.6],
      ],
      STRAW,
      { sides: 14, top: 0.3 },
    );
  },
  // -- Mesoamerica
  tiedHair: (m) => {
    hairOn(m, 11, 1);
    m.on(B.head, () => {
      m.bar([-3, 174, 0], [-5, 178.5, 0], 3.4, 3, dye(160, 46, 40), 7);
      m.blob([-6, 182, 0], [4.4, 4.2, 4.4], hair(), 7, 4);
    });
  },
  redCord: (m) => {
    hairOn(m, 10, 1);
    band(m, 4.6, 0.9, 2.6, dye(160, 46, 40));
  },
  featherBand: (m) => {
    hairOn(m, 9, 1);
    band(m, 5, 1.2, 3.4, realm());
    m.on(B.head, () =>
      fan(m, [-2, 170, 0], {
        n: 7,
        long: 17,
        wide: 5,
        spread: 2.3,
        back: 0.35,
        color: (i) => (i % 2 ? realm('feather') : paint([206, 196, 172], 'feather')),
      }),
    );
  },
  /** A helmet of wood covered in cloth and mosaic, a fan of long green feathers behind. */
  quetzalHelm: (m) => {
    hat(
      m,
      [
        [-4, 11, 9.4],
        [2, 11.6, 9.9],
        [8, 10.4, 9],
        [13, 6, 5.4],
      ],
      realm('feather', 0.92),
      {
        top: 1.4,
        arc: [0.62, Math.PI * 2 - 0.62],
      },
    );
    band(m, 6, 1.6, 3, GILT);
    m.on(B.head, () =>
      fan(m, [-4, 170, 0], {
        n: 9,
        long: 31,
        wide: 6.4,
        spread: 2.2,
        back: 0.55,
        peak: 0.25,
        color: (i) => (i % 4 === 2 ? realm('feather') : QUETZAL),
      }),
    );
  },
  /** A hood of one piece with the feathered suit, a short crest on it. */
  featherHood: (m) => {
    m.on(B.head, () =>
      m.loft(
        [
          { at: [-0.4, 150, 0], r: [10.6, 11.4], bone: [B.head, B.chest, 0.5] },
          { at: [-0.4, 160, 0], r: [11.4, 9.9] },
          { at: [-0.4, 169, 0], r: [11.3, 9.7] },
          { at: [-1, 176, 0], r: [7.4, 6.6] },
        ],
        12,
        realm('feather'),
        { caps: [false, 1.4], arc: [0.66, Math.PI * 2 - 0.66] },
      ),
    );
    m.on(B.head, () =>
      fan(m, [-2, 173, 0], {
        n: 5,
        long: 17,
        wide: 6,
        spread: 1.5,
        back: 0.7,
        color: (i) => (i % 2 ? paint([196, 158, 84], 'feather') : QUETZAL),
      }),
    );
  },
  mayaKnot: (m) => {
    hairOn(m, 9, 0.98);
    m.on(B.head, () => {
      m.bar([-2, 173, 0], [-4, 182, 0], 4.2, 3.8, COTTON, 8);
      m.loft(
        [
          { at: [-4, 182, 0], r: 3.4 },
          { at: [-8, 189, 0], r: [4.6, 5] },
          { at: [-14, 187, 0], r: 1.4 },
        ],
        7,
        hair(),
        { caps: [0, 1] },
      );
    });
  },
  mayaPlume: (m, who) => {
    heads['mayaKnot']!(m, who);
    band(m, 5, 1.2, 3.4, realm());
    m.on(B.head, () =>
      fan(m, [-5, 178, 0], {
        n: 7,
        long: 30,
        wide: 5.6,
        spread: 1.8,
        back: 0.75,
        color: (i) => (i === 3 ? realm('feather') : QUETZAL),
      }),
    );
  },
  // -- the Andes
  slingBand: (m) => {
    hairOn(m, 8, 1);
    band(m, 4.6, 1, 3, paint([214, 200, 168], 'straw', 'cloth'));
    if (m.fine) m.on(B.head, () => m.bar([-9.6, 166, 3], [-11.5, 153, 4], 1, 0.8, LINEN, 4));
  },
  woodCap: (m) => {
    hat(
      m,
      [
        [-3, 11.2, 9.6],
        [4, 11.4, 9.8],
        [10, 9, 7.9],
        [13.6, 4.6, 4.2],
      ],
      paint([148, 110, 66], 'wood', 'cloth'),
      { top: 1.2, arc: [0.62, Math.PI * 2 - 0.62] },
    );
    band(m, 4, 1.7, 4, realm());
  },
  crossCrest: (m) => {
    hat(
      m,
      [
        [-3, 11.3, 9.7],
        [4, 11.5, 9.9],
        [10, 9, 7.9],
        [13.6, 4.6, 4.2],
      ],
      darker(BRONZE, 1.05),
      { top: 1.2, arc: [0.62, Math.PI * 2 - 0.62] },
    );
    band(m, 4, 1.7, 4, realm());
    m.on(B.head, () =>
      fan(m, [-0.5, 171, 0], {
        n: 9,
        long: 19,
        wide: 6,
        spread: 2.9,
        back: 0,
        peak: 0,
        color: (i) =>
          i % 3 === 1 ? paint([204, 164, 76], 'feather') : i % 3 ? SHELL : realm('feather'),
      }),
    );
  },
  // -- north America, Oceania, the Caribbean
  roach: (m) => {
    // Shaven at the sides, a stiff crest of dyed deer hair from brow to nape.
    m.on(B.head, () => {
      m.loft(
        [
          { at: [8, 172, 0], r: [1.6, 1.6] },
          { at: [1, 176.5, 0], r: [4.6, 2.4] },
          { at: [-7, 172, 0], r: [5, 2.4] },
          { at: [-11, 162, 0], r: [3, 2] },
        ],
        6,
        hair(),
        { caps: [0.5, 1], front: [0, 1, 0] },
      );
      fan(m, [-4, 175, 0], {
        n: 5,
        long: 11,
        wide: 6,
        spread: 1.8,
        along: true,
        color: () => TUFT,
      });
    });
  },
  hairFeather: (m) => {
    hairOn(m, 13, 1.02);
    m.on(B.head, () => {
      m.blob([-9, 167, 0], [4, 4.4, 4.4], hair(), 7, 4);
      fan(m, [-8, 169, 1], {
        n: 2,
        long: 19,
        wide: 4.6,
        spread: 0.7,
        back: 0.45,
        color: (i) => (i ? SHELL : darker(SHELL, 0.6)),
      });
    });
  },
  copperCrest: (m) => {
    hairOn(m, 13, 1.02);
    band(m, 5, 1, 3.2, realm());
    m.on(B.head, () => {
      m.leaf(
        [
          [-1, 173, -3],
          [-2, 183, -5.6],
          [-2.4, 190, 0],
          [-2, 183, 5.6],
          [-1, 173, 3],
        ],
        COPPER,
      );
      fan(m, [-5, 171, 0], {
        n: 7,
        long: 23,
        wide: 5.4,
        spread: 2.1,
        back: 0.5,
        color: (i) => (i % 2 ? SHELL : realm('feather')),
      });
    });
  },
  bigHair: (m) => {
    hairOn(m, 7, 1.14);
    m.on(B.head, () => m.blob([-1, 173, 0], [9.6, 6, 9], hair(), 9, 5));
  },
  tapaTurban: (m) => {
    hairOn(m, 6, 1.02);
    turban(m, paint([196, 168, 124], 'cloth', 'cloth'), 0.8, false);
  },
  redFeathers: (m) => {
    hairOn(m, 7, 1.08);
    band(m, 5, 1.8, 4, paint([166, 48, 38], 'feather'));
    m.on(B.head, () =>
      fan(m, [3, 170, 0], {
        n: 7,
        long: 14,
        wide: 5,
        spread: 2.4,
        back: 0.2,
        color: (i) => (i % 2 ? realm('feather') : SHELL),
      }),
    );
  },
  fringe: (m) => {
    hairOn(m, 6, 1.05);
    if (m.middling)
      m.on(B.head, () =>
        m.loft(
          [
            { at: [1, 167, 0], r: [10.6, 8.8] },
            { at: [1, 171.5, 0], r: [9.8, 8.2] },
          ],
          10,
          hair(),
          { arc: [-1.2, 1.2] },
        ),
      );
  },
  fringeBand: (m, who) => {
    heads['fringe']!(m, who);
    band(m, 6, 1, 3, realm());
  },
  parrotBand: (m, who) => {
    heads['fringe']!(m, who);
    band(m, 6, 1.2, 3.4, GILT);
    m.on(B.head, () =>
      fan(m, [1, 171, 0], {
        n: 7,
        long: 16,
        wide: 5,
        spread: 2.5,
        back: 0.2,
        color: (i) => (i % 3 === 1 ? paint([204, 160, 60], 'feather') : realm('feather')),
      }),
    );
  },
};
function indianTurban(m: Sculpt, cloth: Paint): void {
  hairOn(m, 4, 0.96);
  hat(
    m,
    [
      [3, 10.2, 8.8],
      [10, 9.4, 8.2],
      [14, 5.4, 5],
    ],
    darker(cloth, 0.86),
    { top: 1.4 },
  );
  band(m, 6, 3, 7, cloth, 0.24);
  if (m.middling) band(m, 9, 2.2, 5, darker(cloth, 0.92), -0.34);
  m.on(B.head, () => m.blob([-4, 177, -3], [4.2, 3.6, 4.2], cloth, 7, 4));
}
function headcloth(m: Sculpt, cloth: Paint): void {
  hairOn(m, 4, 0.97);
  hat(
    m,
    [
      [2.6, 10.3, 8.9],
      [8, 9.6, 8.3],
      [11, 7, 6.2],
    ],
    cloth,
    { top: 1 },
  );
  band(m, 4, 1.4, 3.6, darker(cloth, 0.72), 0.14);
  if (m.middling)
    m.on(B.head, () => {
      for (const s of [-1, 1])
        m.leaf(
          [
            [-9, 168, s * 1],
            [-13, 176, s * 6],
            [-11.5, 169, s * 5.4],
          ],
          darker(cloth, 0.85),
        );
    });
}

// ---- shields ----

/** In the shield hand's space: a flat device on the middle of its face. */
const device = (
  m: Sculpt,
  x: number,
  pts: readonly (readonly [number, number])[],
  color: Paint,
): void =>
  inHand(m, 'left', () =>
    m.leaf(
      pts.map(([y, z]): P3 => [x, y, z]),
      color,
    ),
  );
/** A band across a shield of this bulge, lying on its curve. */
const strap = (
  m: Sculpt,
  bulge: number,
  y: number,
  high: number,
  half: number,
  color: Paint,
): void =>
  inHand(m, 'left', () => {
    const n = m.middling ? 6 : 2;
    m.sheet(n, 1, (i, j) => {
      const u = (i / n) * 2 - 1;
      return {
        p: [5.9 + bulge * (1 - u * u), y + (j ? high : -high), u * half],
        u: u * half,
        v: j * high,
        paint: color,
      };
    });
  });
const diamond = (y: number, h: number, w: number): [number, number][] => [
  [y + h, 0],
  [y, w],
  [y - h, 0],
  [y, -w],
];
const disc = (y: number, r: number, n = 10): [number, number][] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [y + Math.sin(a) * r, Math.cos(a) * r];
  });
/** A long outline with full sides and rounded ends. */
const long =
  (w: number, round = 4) =>
  (t: number): number =>
    w * Math.max(0.16, 1 - Math.abs(2 * t - 1) ** round);

const shields: Record<string, Make> = {
  /** The Sahel's tall shield of hide, as high as the breast. */
  sahelHide: (m) => {
    shield(m, {
      low: -66,
      high: 52,
      bulge: 8,
      half: long(35, 7),
      face: HIDE,
      back: RAWHIDE,
      rim: realm('leather'),
    });
    device(m, 14, disc(-7, 17), realm('leather'));
    device(m, 14.7, disc(-7, 7), HIDE);
  },
  reedOval: (m) =>
    shield(m, {
      low: -46,
      high: 44,
      bulge: 5,
      half: round(27),
      face: paint([170, 138, 88], 'straw', 'cloth'),
      rim: RIM,
      mark: 'band',
      markPaint: realm('leather'),
    }),
  /** Of southern Africa, inland: a long hide on its stick. */
  spineHide: (m) => {
    shield(m, {
      low: -66,
      high: 54,
      bulge: 7,
      half: (t) => 29 * Math.max(0.12, 1 - Math.abs(2 * t - 1) ** 2.6),
      face: paint([172, 128, 88], 'hide', 'cloth'),
      back: RAWHIDE,
      rim: RIM,
    });
    device(
      m,
      13.2,
      [
        [46, -4.5],
        [46, 4.5],
        [-58, 4.5],
        [-58, -4.5],
      ],
      realm('leather'),
    );
    if (m.middling)
      inHand(m, 'left', () => m.bar([13.6, -74, 0], [13.6, 64, 0], 1.5, 1.3, WOOD, 5));
  },
  /** The coast's: plaited palm leaf bound with cotton (1505). */
  palm: (m) => {
    shield(m, { low: -60, high: 52, bulge: 8, half: long(33, 5), face: STRAW, rim: RIM });
    for (const y of [28, -36]) strap(m, 8, y, 4, 31, COTTON);
    device(m, 14, diamond(-4, 26, 17), realm('leather'));
  },
  /** South Asia's small domed shield with four bosses. */
  fourBoss: (m) => {
    shield(m, {
      low: -29,
      high: 29,
      bulge: 5,
      dome: 5,
      half: round(29),
      face: realm('leather'),
      rim: BRONZE,
    });
    if (m.middling)
      inHand(m, 'left', () => {
        for (const [y, z] of [
          [10, 10],
          [10, -10],
          [-10, 10],
          [-10, -10],
        ] as const)
          m.blob([13.6, y, z], [1.8, 3, 3], BRONZE, 7, 4);
      });
  },
  plainCane: (m) => {
    shield(m, { low: -28, high: 28, bulge: 5, dome: 5, half: round(28), face: STRAW, rim: RIM });
    device(m, 15, disc(0, 10), realm('leather'));
  },
  /** East Asia's standing shield of the front rank, with its top cut aslant. */
  standingEast: (m) => {
    shield(m, {
      low: -76,
      high: 58,
      bulge: 5,
      half: (t) => 28 * (t > 0.86 ? 1 - (t - 0.86) * 2.6 : 1),
      face: realm('leather'),
      rim: RIM,
    });
    device(m, 10.7, disc(8, 14), contrast('leather'));
    device(m, 11.2, disc(8, 9.5), realm('leather'));
    device(
      m,
      10.7,
      [
        [-34, -21],
        [-34, 21],
        [-39, 21],
        [-39, -21],
      ],
      contrast('leather'),
    );
  },
  rattan: (m) => {
    shield(m, {
      low: -34,
      high: 34,
      bulge: 5,
      dome: 7,
      half: round(34),
      face: STRAW,
      rim: realm('leather'),
    });
    device(m, 17.3, disc(0, 14), realm('leather'));
  },
  /** Southeast Asia's: long, narrow and upright, a fence when they stand together. */
  fence: (m) => {
    shield(m, {
      low: -80,
      high: 66,
      bulge: 7,
      half: (t) => 23 - 4 * Math.abs(2 * t - 1) ** 6,
      face: realm('leather'),
      rim: RIM,
    });
    for (const y of [34, -6, -46]) device(m, 12.8, diamond(y, 13, 9), GILT);
  },
  javaRound: (m) => {
    shield(m, {
      low: -31,
      high: 31,
      bulge: 4,
      dome: 6,
      half: round(31),
      face: realm('leather'),
      rim: RIM,
    });
    device(m, 15.6, disc(0, 9), GILT);
  },
  javaOval: (m) => {
    shield(m, {
      low: -52,
      high: 46,
      bulge: 7,
      half: round(28),
      face: paint([128, 76, 48], 'wood', 'cloth'),
      rim: RIM,
    });
    device(m, 12.8, diamond(-3, 32, 17), realm('leather'));
  },
  /** Mesoamerica's round shield of cane. */
  caneRound: (m) => {
    shield(m, { low: -30, high: 30, bulge: 3, dome: 2, half: round(30), face: COTTON, rim: RIM });
    device(m, 10.7, disc(0, 17), realm('leather'));
  },
  featherRound: (m) =>
    featherShield(m, 31, 18, [
      [14, -17],
      [14, 17],
      [3, 17],
      [3, -17],
    ]),
  featherRoundFine: (m) => featherShield(m, 33, 25, diamond(0, 18, 18)),
  /** The Maya's: a mat or hide that can be rolled up. */
  mat: (m) => {
    shield(m, {
      low: -48,
      high: 38,
      bulge: 9,
      half: () => 23,
      face: paint([182, 150, 98], 'straw', 'cloth'),
      rim: RIM,
    });
    for (const y of [20, -30]) strap(m, 9, y, 6, 22.6, realm('leather'));
  },
  /** The Andes': small and square, a cloth hanging below it. */
  apron: (m) => {
    shield(m, { low: -25, high: 27, bulge: 3, half: () => 28, face: realm('leather'), rim: RIM });
    device(
      m,
      8.9,
      [
        [15, -12],
        [15, 12],
        [-13, 12],
        [-13, -12],
      ],
      paint([204, 168, 92], 'leather'),
    );
    device(m, 9.5, diamond(1, 9, 8), realm('leather'));
    inHand(m, 'left', () => {
      const n = m.fine ? 6 : 2;
      for (let c = 0; c < 4; c++)
        m.sheet(1, n, (i, j) => {
          const t = j / n;
          return {
            p: [7 + Math.sin(c * 2 + t * 4) * 1.4 * t, -25 - t * 33, -26 + (c + i) * 13],
            u: i * 13,
            v: t * 33,
            paint: c % 2 ? realm() : paint([206, 180, 120], 'cloth'),
            wave: t * 0.3,
          };
        });
    });
  },
  caneOval: (m) => {
    shield(m, {
      low: -52,
      high: 46,
      bulge: 7,
      half: round(30),
      face: STRAW,
      rim: RIM,
      mark: 'band',
      markPaint: realm('leather'),
    });
    device(m, 12.5, diamond(-14, 16, 13), realm('leather'));
  },
};
function featherShield(
  m: Sculpt,
  r: number,
  drop: number,
  mark: readonly (readonly [number, number])[],
): void {
  shield(m, {
    low: -r,
    high: r,
    bulge: 3,
    dome: 2,
    half: round(r),
    face: realm('leather'),
    rim: GILT,
  });
  device(m, 11, mark, contrast('leather'));
  // Feathers hang from its lower edge.
  inHand(m, 'left', () => {
    const n = m.fine ? 11 : m.middling ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const at = (k: number): readonly [number, number] => {
        const a = Math.PI * (1.08 + (0.84 * (i + k)) / n);
        return [Math.sin(a) * r * 0.97, Math.cos(a) * r * 0.97];
      };
      const [[y0, z0], [y1, z1]] = [at(0), at(1)];
      const c = i % 3 === 1 ? realm('feather') : i % 3 ? SHELL : QUETZAL;
      const zm = (z0 + z1) / 2;
      const low = Math.min(y0, y1) - drop;
      m.leaf(
        [
          [6, y0, z0],
          [6, low + 4, lerp(z0, zm, 0.15)],
          [6, low, zm],
          [6, low + 4, lerp(z1, zm, 0.15)],
          [6, y1, z1],
        ],
        c,
        (k) => (k > 0 && k < 4 ? 0.3 : 0),
      );
    }
  });
}

// ---- weapons ----

const right =
  (make: (m: Sculpt) => void): Make =>
  (m) =>
    inHand(m, 'right', () => make(m));
/** A single-edged blade on a long shaft. */
const glaive = (m: Sculpt, at: number, long: number, wide: number, bend: number): void => {
  m.leaf(
    [
      [-1.4, at, 0],
      [wide, at + 3, 0],
      [wide * 1.1 - bend * 0.3, at + long * 0.55, 0],
      [-bend, at + long, 0],
      [-bend * 0.55 - 1.6, at + long * 0.6, 0],
    ],
    paint([172, 176, 182], 'iron'),
  );
};
/** A club of hard wood: [height, half breadth, half thickness]. */
const wooden = (m: Sculpt, rings: Girth, color: Paint): void =>
  m.loft(
    rings.map(([y, d, w]): Ring => ({ at: [0, y, 0], r: [d, w] })),
    7,
    color,
    { caps: [1, 1.4] },
  );
const DARK_WOOD = paint([84, 54, 36], 'wood');
const PALM_WOOD = paint([72, 46, 34], 'wood');
const weapons: Record<string, Make> = {
  /** Japan's: taller than the archer, held below its middle. */
  greatBow: (m, who) => {
    inHand(m, 'left', () => {
      const n = m.fine ? 9 : 5;
      const pts = Array.from({ length: n + 1 }, (_, i): P3 => {
        const t = i / n;
        const y = -72 + 218 * t;
        const k = y < 0 ? -y / 72 : y / 146;
        return [-(k ** 2) * 22 + Math.max(0, k - 0.78) * 34, y, 0];
      });
      m.loft(
        pts.map((at, i) => ({ at, r: 1.9 - Math.abs((i / n) * 2 - 1) * 0.8 })),
        5,
        LACQUER,
        { caps: [0, 0] },
      );
      m.bar(pts[0]!, pts[n]!, 0.35, 0.35, LINEN, 3);
    });
    quiver(m, who);
  },
  hornBow: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 58, 62, paint([112, 66, 42], 'leather')));
    quiver(m, who);
  },
  flatBow: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 86, 0, paint([140, 102, 62], 'wood')));
    quiver(m, who);
  },
  /** As tall as the man, of black palm. */
  palmBow: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 98, 0, PALM_WOOD));
    quiver(m, who);
  },
  naginata: right((m) => {
    shaft(m, -100, 92, 1.8, LACQUER);
    glaive(m, 92, 48, 4, 9);
  }),
  cutterStaff: right((m) => {
    shaft(m, -100, 78, 1.9, paint([128, 50, 42], 'wood'));
    glaive(m, 78, 56, 7.4, 6);
    if (m.middling) m.bar([0, 78, 0], [0, 68, 0], 2.2, 3.6, TUFT, 6);
  }),
  /** A spear with a red tassel under its point. */
  tasselSpear: right((m) => {
    shaft(m, -112, 126);
    spearhead(m, 126, 24, 3.2);
    if (m.middling) m.bar([0, 124, 0], [0, 112, 0], 1.8, 3.8, TUFT, 6);
  }),
  tachi: (m) => {
    inHand(m, 'right', () => blade(m, 78, 1.9, 9));
    scabbard(m);
  },
  dao: (m) => {
    inHand(m, 'right', () => blade(m, 74, 3, 5));
    scabbard(m);
  },
  khanda: (m) => {
    inHand(m, 'right', () => blade(m, 74, 3.5));
    scabbard(m);
  },
  /** Southern Africa's axe: a thin iron blade through a knobbed handle. */
  thinAxe: right((m) => {
    shaft(m, -16, 52, 1.7);
    m.blob([0, 54, 0], [3.4, 4, 3.4], WOOD, 7, 4);
    m.leaf(
      [
        [2, 53, 0],
        [17, 60, 0],
        [20, 52, 0],
        [17, 45, 0],
        [2, 49, 0],
      ],
      IRON,
    );
  }),
  /** Before about 1200: hard wood without blades of glass. */
  hardClub: right((m) =>
    wooden(
      m,
      [
        [-16, 1.8, 1.8],
        [10, 2, 1.8],
        [30, 4.4, 1.9],
        [72, 5.4, 2],
      ],
      DARK_WOOD,
    ),
  ),
  /** The Andes': a long shaft with a point of bronze. */
  bronzeSpear: right((m) => {
    shaft(m, -112, 118, 1.7, DARK_WOOD);
    spearhead(m, 118, 20, 3, BRONZE);
  }),
  bronzePike: right((m) => {
    shaft(m, -100, 300, 1.9, DARK_WOOD);
    spearhead(m, 300, 22, 2.8, BRONZE);
  }),
  /** A blade of bronze across a long haft, held like the mace. */
  bronzeAxe: right((m) => {
    shaft(m, -24, 62, 1.7, DARK_WOOD);
    m.leaf(
      [
        [-7, 57, 0],
        [-7, 50, 0],
        [5, 50, 0],
        [15, 43, 0],
        [18, 53, 0],
        [15, 64, 0],
        [5, 57, 0],
      ],
      BRONZE,
    );
    if (m.middling) m.bar([0, 47, 0], [0, 60, 0], 2.7, 2.7, LINEN, 6);
  }),
  /** Throwing spears without metal: hard wood, its point burnt and scraped. */
  woodJavelin: (m) => {
    inHand(m, 'right', () => {
      shaft(m, -62, 62, 1.3, DARK_WOOD);
      spearhead(m, 62, 16, 1.7, darker(DARK_WOOD, 0.7));
    });
    if (m.middling)
      m.on(B.chest, () => {
        for (const s of [0, 4])
          m.bar([-14, 84, -14 + s], [-15, 186, 12 + s], 1.1, 1.1, DARK_WOOD, 4);
      });
  },
  /** What villagers bring: a stick for planting, its broad end hardened in the fire. */
  diggingStick: right((m) => {
    shaft(m, -104, 62, 1.9, WOOD);
    m.loft(
      [
        { at: [0, 58, 0], r: [2, 2] },
        { at: [0, 74, 0], r: [4.6, 1.4] },
        { at: [0, 90, 0], r: [2.4, 0.5] },
      ],
      6,
      DARK_WOOD,
      { caps: [0, 0.5] },
    );
  }),
  starMace: right((m) => {
    shaft(m, -18, 62, 1.6, DARK_WOOD);
    m.blob([0, 58, 0], [5, 3.6, 5], BRONZE, 7, 4);
    if (m.middling)
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const at = (r: number): P3 => [Math.cos(a) * r, 58, Math.sin(a) * r];
        m.bar(at(3), at(10.4), 2.5, 0.6, BRONZE, 4);
      }
  }),
  /** Oceania's: as long as a leg and a half, broad and lozenge-shaped at the end. */
  longClub: right((m) => {
    wooden(
      m,
      [
        [-38, 2, 2],
        [10, 2.1, 2],
        [44, 3, 2.1],
        [72, 7, 2.4],
        [84, 6.2, 2.1],
        [96, 1.4, 1.2],
      ],
      DARK_WOOD,
    );
    if (m.fine) m.bar([0, -6, 0], [0, 6, 0], 2.6, 2.6, LINEN, 7);
  }),
  barbedSpear: right((m) => {
    shaft(m, -112, 112, 1.8, DARK_WOOD);
    spearhead(m, 112, 34, 2.4, darker(DARK_WOOD, 0.8));
    if (m.middling)
      for (const y of [112, 120, 128])
        m.leaf(
          [
            [1, y, 0],
            [4.6, y - 5, 0],
            [1, y - 3, 0],
          ],
          darker(DARK_WOOD, 0.8),
        );
  }),
  /** The Caribbean's: a flat, heavy blade of palm wood. */
  flatClub: right((m) =>
    wooden(
      m,
      [
        [-16, 1.9, 1.7],
        [10, 2.4, 1.6],
        [34, 5, 1.6],
        [86, 6.4, 1.6],
      ],
      PALM_WOOD,
    ),
  ),
  ballClub: right((m) => {
    m.loft(
      [
        { at: [0, -16, 0], r: 1.7 },
        { at: [0, 34, 0], r: 2 },
        { at: [3, 50, 0], r: 2.6 },
      ],
      6,
      WOOD,
      { caps: [1, 0] },
    );
    m.blob([6.4, 54, 0], [5.4, 5.2, 5], darker(WOOD, 0.85), 8, 5);
  }),
  stoneSpear: right((m) => {
    shaft(m, -108, 104, 1.5);
    spearhead(m, 104, 15, 3.2, paint([92, 86, 80], 'plain'));
    if (m.middling) m.bar([0, 103, 0], [0, 94, 0], 1.6, 3.6, realm('feather'), 5);
  }),
};

// ---- on the body ----

/** Both shoulders: side, upper arm, forearm, shin. */
const PAIRS = [
  [1, B.armR, B.foreR, B.shinR],
  [-1, B.armL, B.foreL, B.shinL],
] as const;
/** Rings on the wrists and upper arms. */
const rings = (m: Sculpt, color: Paint, upper = true, wrists = true): void => {
  if (!m.middling) return;
  for (const [s, a, f] of PAIRS) {
    if (upper)
      m.on(a, () => m.bar([-0.8, 131, s * 20.6], [-1.1, 127.6, s * 21.4], 6.6, 6.2, color, 8));
    if (wrists) m.on(f, () => m.bar([0.3, 95, s * 26], [0.7, 91.6, s * 26.6], 4.1, 3.9, color, 7));
  }
};
/** A collar lying on the breast and shoulders. */
const collar = (m: Sculpt, color: Paint, wide: number): void =>
  m.on(B.chest, () =>
    m.loft(
      [
        { at: [0, 150.5, 0], r: [8, 8.6] },
        { at: [0.2, 147.6, 0], r: [10.4, 13.6] },
        { at: [0.4, 147.6 - wide, 0], r: [12.6 + wide * 0.12, 16 + wide * 0.45], ao: 0.95 },
      ],
      12,
      color,
    ),
  );
/** Strings of beads, teeth or wire close about the neck. */
const necklace = (m: Sculpt, color: Paint, drop = 0): void => {
  if (!m.middling) return;
  m.on(B.chest, () =>
    m.loft(
      [
        { at: [0, 150.8, 0], r: [7.4, 8] },
        { at: [0.4, 148.6, 0], r: [9.3, 11] },
        { at: [0.8, 146.6 - drop, 0], r: [10.9 + drop * 0.3, 13 + drop * 0.5] },
      ],
      12,
      color,
    ),
  );
};
/** Guards of laced plates on the upper arms. */
const armGuards = (m: Sculpt, color: Paint, edge: Paint): void => {
  for (const [s, a] of PAIRS)
    m.on(a, () =>
      m.loft(
        [
          { at: [0, 148.6, s * 13], r: [8.6, 6] },
          { at: [-0.2, 142, s * 20.5], r: [10.4, 7.2] },
          { at: [-0.8, 128, s * 23.4], r: [9.8, 7.4] },
          { at: [-0.8, 127.9, s * 23.4], r: [10, 7.6], paint: edge },
          { at: [-1, 125, s * 23.8], r: [10, 7.6], paint: edge },
        ],
        9,
        color,
        { caps: [1, false] },
      ),
    );
};
/** A hanging end of cloth in front (and behind), from the belt. */
const cloutEnd = (
  m: Sculpt,
  color: Paint,
  edge: Paint,
  low: number,
  half: number,
  behind = true,
): void => {
  const n = m.fine ? 4 : 2;
  for (const s of behind ? [1, -1] : [1])
    m.on(B.hips, () =>
      m.sheet(1, n, (i, j) => {
        const t = j / n;
        return {
          p: [s * (15.2 + t * 4.4), 104 - t * (104 - low), (i * 2 - 1) * half * (1 + t * 0.16)],
          u: i * half * 2,
          v: t * 50,
          paint: j === n ? edge : color,
          wave: t * 0.28,
        };
      }),
    );
};

/** Two large flat boards of laced plates, from shoulder to elbow. */
function boards(m: Sculpt, edge: Paint): void {
  for (const [s, a] of PAIRS)
    m.on(a, () => {
      const n = m.fine ? 4 : 1;
      for (const [y0, y1, c, out] of [
        [149, 145, edge, 0],
        [145, 116, realm('lamellar'), 0],
        [116, 113, edge, 0.3],
      ] as const)
        m.sheet(n, 1, (i, j) => {
          const t = (i / n) * 2 - 1;
          const y = j ? y1 : y0;
          return {
            p: [-1 + t * 16, y, s * (22.5 + (149 - y) * 0.27 + out - t * t * 1.6)],
            u: t * 16,
            v: -y,
            paint: c,
          };
        });
    });
}

const QUILT: readonly Paint[] = [
  realm('quilt'),
  paint([208, 198, 174], 'quilt', 'cloth'),
  paint([58, 68, 102], 'quilt', 'cloth'),
  paint([208, 198, 174], 'quilt', 'cloth'),
];
/** Every second piece undyed; of the others, by turns, the realm's colour and indigo. */
const quiltAt = (i: number, j: number): Paint => QUILT[(i + j * (j % 2 ? 1 : 3)) % 4]!;

const ANDES: Readonly<Record<string, Paint>> = {
  realm: realm(),
  red: dye(150, 52, 44),
  gold: dye(200, 162, 88),
  dark: dye(52, 44, 42),
  pale: dye(212, 198, 166),
};
/** A tunic as broad as it is long, in bands and blocks; the colours row by row, from the neck down. */
function uncu(m: Sculpt, rows: readonly (readonly string[])[], hem: number, fringe: Paint): void {
  const top = 148;
  const girth: [number, number, number][] = [
    [151, 9, 11],
    [top, 13, 24],
  ];
  const n = rows.length;
  for (let j = 0; j <= n; j++) {
    const t = j / n;
    girth.push([lerp(top - 7, hem, t), 15 + t * 3.4, 27.4 + t * 1.2]);
  }
  const at = (i: number, j: number): Paint => {
    const row = rows[Math.max(0, j - 2)]!;
    return ANDES[row[Math.floor(i / 2) % row.length]!]!;
  };
  patches(m, girth, 16, at, { bone: clothBone });
  m.loft(
    [
      { at: [0, hem, 0], r: [18.6, 28.8] },
      { at: [0, hem - 3.4, 0], r: [18.9, 29.1] },
    ],
    14,
    fringe,
    { bones: clothBone },
  );
}

const pieces: Record<string, Make> = {
  // -- Africa
  /** A cloth over one shoulder: undyed with the realm's edge, or of the realm's colour. */
  shoulderCloth: (m) => drape(m, COTTON, 8, realm()),
  indigoCloth: (m) => drape(m, INDIGO, 8, realm(), 84),
  realmCloth: (m) => drape(m, realm(), 9, undefined, 70),
  brownCloth: (m) => drape(m, dye(140, 92, 58), 8, realm(), 84),
  patternCloth: (m) => drape(m, realm(), 10, GILT, 58),
  /** The embroidered neck and shoulders of a gown. */
  yoke: (m) => collar(m, realm(), 9),
  yokeFine: (m) => {
    collar(m, realm(), 11);
    if (m.middling)
      m.on(B.chest, () =>
        m.sheet(1, 2, (i, j) => ({
          p: [13.9 + j * 0.3, 142 - j * 9, (i * 2 - 1) * (5 - j)],
          u: i * 8,
          v: j * 9,
          paint: GILT,
        })),
      );
  },
  goldRings: (m) => rings(m, GILT),
  copperRings: (m) => {
    rings(m, COPPER);
    necklace(m, COPPER);
  },
  beads: (m) => {
    necklace(m, paint([86, 106, 126], 'plain'));
  },
  /** Man in the quilt: stitched pieces from the neck to the shin. */
  quiltCoat: (m, who) => {
    const hem = who.riding ? 44 : 32;
    patches(
      m,
      [
        [151, 8.4, 9],
        [145, 13, 20],
        [128, 17, 23],
        [108, 16.6, 21.6],
        [84, 21, 25.4],
        [58, 24.6, 28.6],
        [hem, 26.4, 30.4],
      ],
      12,
      quiltAt,
      { puff: 1.8, bone: clothBone },
    );
  },
  /** A short cape of spotted hide, on one leader only. */
  hideCape: (m) => cloak(m, paint([168, 126, 82], 'hide', 'cloth'), 84),
  leopardCape: (m) => {
    m.choice(3, 0, 4, () => cloak(m, paint([190, 148, 88], 'hide'), 80));
    for (const k of [1, 2, 3]) m.choice(3, k, 4, () => cloak(m, realm(), 80));
  },
  // -- south Asia
  crossBands: (m) => {
    for (const s of [1, -1])
      m.on(B.chest, () =>
        m.placed([0, 126, 0], [0.62 * s, 0, 0], () =>
          m.loft(
            [
              { at: [0, 3, 0], r: [13.5, 19.6] },
              { at: [0, -3, 0], r: [13.5, 19.6] },
            ],
            12,
            realm(),
          ),
        ),
      );
  },
  dhotiEnd: (m) => cloutEnd(m, COTTON, realm(), 48, 7, false),
  jewelBelt: (m) => {
    m.on(B.hips, () =>
      m.loft(
        [
          { at: [0, 107, 0], r: [14.6, 18] },
          { at: [0, 101, 0], r: [15, 18.6] },
        ],
        12,
        GILT,
      ),
    );
    rings(m, GILT);
  },
  goldCollar: (m) => collar(m, GILT, 4),
  // -- east Asia
  /** Cloth over the shoulders of an officer's armour, knotted in front. */
  scarf: (m) => {
    collar(m, realm(), 11);
    if (m.middling) m.on(B.chest, () => m.blob([14, 142, 0], [2.6, 3, 3.6], realm(), 7, 4));
  },
  plateArms: (m) => armGuards(m, paint([104, 96, 84], 'lamellar'), realm()),
  plateArmsGilt: (m) => armGuards(m, paint([118, 110, 96], 'lamellar'), GILT),
  studdedArms: (m) => armGuards(m, realm('studded'), RIM),
  studdedArmsGilt: (m) => armGuards(m, realm('studded'), GILT),
  /** Japan: two large flat boards hang from the shoulders. */
  shoulderBoards: (m) => boards(m, LACQUER),
  shoulderBoardsGilt: (m) => boards(m, GILT),
  sheepskin: (m) => drape(m, paint([176, 156, 122], 'hair', 'cloth'), 11, undefined, 76),
  // -- southeast Asia
  waistEnd: (m) => cloutEnd(m, realm(), GILT, 46, 7.5),
  armRings: (m) => rings(m, GILT, true, false),
  breastPlate: (m) => {
    m.on(B.chest, () => {
      collar(m, GILT, 5);
      m.leaf(
        disc(133, 8, 8).map(([y, z]): P3 => [14.8, y, z]),
        GILT,
      );
      m.leaf(
        disc(133, 8, 8).map(([y, z]): P3 => [-14.8, y, z]),
        GILT,
      );
    });
    rings(m, GILT);
  },
  // -- Mesoamerica
  /** A cloak knotted on the right shoulder. */
  knottedCloak: (m) => cloak(m, COTTON, 66, realm()),
  realmKnottedCloak: (m) => cloak(m, realm(), 62, GILT),
  hipCloth: (m) => cloutEnd(m, realm(), contrast(), 58, 8),
  cottonEnds: (m) => cloutEnd(m, COTTON, realm(), 44, 6.5),
  greenstone: (m) => {
    if (!m.middling) return;
    collar(m, paint([74, 134, 112], 'plain'), 4);
    rings(m, paint([74, 134, 112], 'plain'), false);
  },
  /** One man in four bears a light frame of reeds and feathers on his back. */
  backStandard: (m) =>
    m.choice(3, 0, 4, () =>
      m.on(B.chest, () => {
        m.bar([-15, 116, 0], [-19, 176, 0], 1.3, 1.1, WOOD, 5);
        fan(m, [-19, 166, 0], {
          n: 9,
          long: 46,
          wide: 10,
          spread: 2.1,
          back: 0.25,
          color: (i) => (i % 2 ? realm('feather') : paint([204, 164, 76], 'feather')),
        });
      }),
    ),
  // -- the Andes: (shirts of the coast and the highlands, no state's pattern)
  uncuPlain: (m) => uncu(m, [['pale'], ['pale'], ['pale'], ['realm'], ['pale']], 62, ANDES['red']!),
  uncuBands: (m) =>
    uncu(m, [['red'], ['red'], ['gold', 'dark'], ['realm'], ['realm']], 62, ANDES['gold']!),
  uncuSteps: (m) =>
    uncu(
      m,
      [['gold'], ['gold', 'realm'], ['realm'], ['realm', 'dark'], ['dark', 'gold'], ['realm']],
      60,
      ANDES['gold']!,
    ),
  /** Discs of metal on breast and back. */
  discs: (m) =>
    m.on(B.chest, () => {
      for (const s of [1, -1]) {
        m.leaf(
          disc(131, 9.6).map(([y, z]): P3 => [s * 16.6, y, z]),
          GILT,
        );
        if (m.fine)
          m.leaf(
            disc(131, 4.6).map(([y, z]): P3 => [s * 17.2, y, z]),
            darker(GILT, 0.75),
          );
      }
    }),
  legFringe: (m) => {
    if (!m.middling) return;
    for (const [s, , , sh] of PAIRS)
      for (const y of [44, 14])
        m.on(sh, () =>
          m.bar(
            [-1, y, s * 9.7],
            [-1, y - 7, s * 9.8],
            6.2,
            7.6,
            y > 20 ? realm('feather') : ANDES['gold']!,
            8,
          ),
        );
  },
  // -- north America, Oceania, the Caribbean
  hideMantle: (m) => {
    drape(m, realm('leather'), 9, darker(HIDE, 0.9), 82);
    cloak(m, realm('leather'), 72, darker(HIDE, 0.9));
  },
  plainMantle: (m) => drape(m, paint([156, 92, 62], 'leather', 'cloth'), 9, realm('leather'), 74),
  featherMantle: (m) => {
    cloak(m, realm('feather'), 56, SHELL);
    throatShell(m);
  },
  throatShell: (m) => throatShell(m),
  /** Mats and bark cloth in layers about the waist, up to the ribs. */
  matGirdle: (m) => {
    m.loft(
      [
        { at: [0, 121, 0], r: [15, 19.4], bone: [B.chest, B.hips, 0.7] },
        { at: [0, 110, 0], r: [16, 20], bone: [B.chest, B.hips, 0.4] },
        { at: [0, 97, 0], r: [17.4, 21.6], bone: B.hips },
        { at: [0, 84, 0], r: [20, 24], bone: B.hips },
      ],
      14,
      paint([196, 172, 126], 'straw', 'cloth'),
    );
    m.on(B.hips, () =>
      m.loft(
        [
          { at: [0, 109, 0], r: [16.8, 20.8] },
          { at: [0, 100, 0], r: [17.8, 22] },
        ],
        14,
        realm(),
      ),
    );
  },
  redFeatherEdge: (m) =>
    m.loft(
      [
        { at: [0, 78, 0], r: [22, 26] },
        { at: [0, 71, 0], r: [23.4, 27.4] },
      ],
      14,
      paint([166, 46, 38], 'feather'),
      { bones: clothBone },
    ),
  toothCollar: (m) => necklace(m, darker(SHELL, 0.94), 1),
  cottonBands: (m) => {
    if (!m.middling) return;
    rings(m, realm(), true, false);
    for (const [s, , , sh] of PAIRS)
      m.on(sh, () => m.bar([0, 42, s * 9.6], [-0.6, 37.5, s * 9.7], 6.9, 6.9, realm(), 8));
  },
  wovenBelt: (m) => {
    m.on(B.hips, () =>
      m.loft(
        [
          { at: [0, 108, 0], r: [14, 17.6] },
          { at: [0, 98, 0], r: [15, 18.6] },
        ],
        12,
        realm(),
      ),
    );
    cloutEnd(m, realm(), GILT, 62, 8);
  },
};
function throatShell(m: Sculpt): void {
  if (m.middling)
    m.on(B.chest, () =>
      m.leaf(
        disc(142, 5, 8).map(([y, z]): P3 => [13.2, y, z]),
        SHELL,
      ),
    );
}

// ---- harness: horses and camels ----

/** The two bells of cloth that cover a horse, and its neck (see `caparison` in gear.ts). */
const bells = (hem: number, k = 1): { x: number; girth: Girth }[] =>
  (
    [
      [-37, 43, 152],
      [28, 34, 149],
    ] as const
  ).map(([x, far, top]) => ({
    x,
    girth: [
      [top + 1.5, far * 0.66, 3],
      [top - 5, far * 0.9 * k, 19 * k],
      [top - 20, far * k, 29 * k],
      [lerp(top - 20, hem, 0.36), far * 1.03 * k, 32.4 * k],
      [lerp(top - 20, hem, 0.7), far * 1.06 * k, 34 * k],
      [hem, far * 1.08 * k, 35.4 * k],
    ],
  }));
const neckCloth = (m: Sculpt, color: readonly Paint[], k: number): void => {
  const at: Ring[] = [
    { at: [30, 127, 0], r: [32 * k, 21 * k], bone: M.body },
    { at: [46, 144, 0], r: [27 * k, 17.5 * k], bone: [M.neck, M.body, 0.5] },
    { at: [61, 162, 0], r: [21 * k, 14 * k], bone: M.neck },
    { at: [78, 184, 0], r: [15.4 * k, 11 * k], bone: [M.neck, M.head, 0.5] },
  ];
  for (let i = 0; i < 3; i++) m.loft([at[i]!, at[i + 1]!], 10, color[i % color.length]!);
};
/** Worn by an elephant only: the guard who rides one may also be met on foot. */
const onElephant =
  (make: (m: Sculpt) => void): Make =>
  (m, who) => {
    if (who.beast === 'elephant') make(m);
  };
const harness: Record<string, Make> = {
  /** The heavy horse of the Sahel in its quilt (a camel goes without). */
  quiltHorse: (m, who) => {
    if (who.beast !== 'horse') return harness['deckedCamel']!(m, who);
    m.on(M.body, () => {
      for (const { x, girth } of bells(52, 1.05)) patches(m, girth, 12, quiltAt, { x, puff: 2.4 });
    });
    neckCloth(m, [QUILT[2]!, QUILT[1]!, QUILT[0]!], 1.1);
    m.on(M.head, () =>
      m.loft(
        [
          { at: [80, 188, 0], r: [14, 10] },
          { at: [97, 176, 0], r: [11.6, 8.8] },
          { at: [108, 164, 0], r: [9.4, 7.4] },
        ],
        8,
        QUILT[1]!,
        { arc: [-2, 2], front: [0.6, 0.8, 0] },
      ),
    );
  },
  /** Laced plates over the whole horse, hanging to the knees. */
  lamHorse: (m, who) => {
    if (who.beast !== 'horse') return;
    const plates = paint([104, 92, 78], 'lamellar');
    m.on(M.body, () => {
      for (const { x, girth } of bells(74)) {
        m.loft(
          girth.map(([y, d, w]): Ring => ({ at: [x, y, 0], r: [d, w] })),
          16,
          plates,
        );
        m.loft(
          [
            { at: [x, 79, 0], r: [girth[5]![1] + 0.2, girth[5]![2] + 0.2] },
            { at: [x, 72, 0], r: [girth[5]![1] + 1, girth[5]![2] + 1] },
          ],
          16,
          realm(),
        );
      }
    });
    neckCloth(m, [plates], 1.06);
    harness['faceIron']!(m, who);
  },
  faceIron: (m) =>
    m.on(M.head, () =>
      m.loft(
        [
          { at: [86, 193, 0], r: [8.4, 8.4] },
          { at: [99, 178, 0], r: [9.2, 8.2] },
          { at: [112, 163.5, 0], r: [7.6, 6.4] },
        ],
        8,
        IRON,
        { arc: [-1.7, 1.7], front: [0.6, 0.8, 0] },
      ),
    ),
  /** Red tassels on breast and quarters, and side flaps of the realm's colour. */
  tassels: (m) => {
    if (!m.middling) return;
    m.on(M.body, () => {
      for (const s of [-1, 1])
        for (const [x, y, z] of [
          [44, 116, 21],
          [56, 113, 6],
          [-58, 128, 25],
          [-46, 124, 28],
        ] as const)
          m.bar([x, y, s * z], [x + 0.6, y - 11, s * (z + 1)], 1.2, 2.8, TUFT, 5);
    });
  },
  flaps: (m) =>
    m.on(M.body, () => {
      for (const s of [-1, 1])
        m.sheet(2, 2, (i, j) => ({
          p: [-20 + i * 18, 140 - j * 20, s * (26 + j * 4 - (j === 0 ? 4 : 0))],
          u: i * 18,
          v: j * 20,
          paint: j === 2 ? contrast() : realm('leather'),
        }));
    }),
  /** A collar of beads and small bells about the neck. */
  beadCollar: (m) =>
    m.on(M.neck, () =>
      m.loft(
        [
          { at: [46, 142, 0], r: [24, 14.8] },
          { at: [50, 147, 0], r: [22.6, 14] },
        ],
        10,
        GILT,
      ),
    ),
  /** Tassels along a camel's saddle cloth, and a band about its neck. */
  deckedCamel: (m, who) => {
    if (who.beast !== 'camel') return;
    m.on(M.body, () => {
      if (m.middling)
        for (const s of [-1, 1])
          for (const x of [-36, -8, 24])
            m.bar([x, 120, s * 31], [x, 104, s * 31.5], 1, 2.6, realm('hair'), 5);
    });
    if (m.middling)
      m.on(M.neck, () =>
        m.loft(
          [
            { at: [80, 152, 0], r: [12.6, 9] },
            { at: [82, 158, 0], r: [12.4, 8.8] },
          ],
          9,
          realm(),
        ),
      );
  },

  // -- elephants
  /** The great cloth over an elephant's back: the best flag an army has. */
  elephantCloth: onElephant((m) => elephantCloth(m, 2.06, [realm(), contrast(), GILT])),
  /** Scales under the cloth, hanging lower: for the guard's beasts. */
  elephantScales: onElephant((m) =>
    elephantCloth(
      m,
      2.5,
      [paint([128, 116, 96], 'scale'), paint([112, 100, 84], 'scale'), realm()],
      3,
    ),
  ),
  /** A low open frame on a pad, for two or three fighters. */
  howdah: onElephant((m) =>
    m.on(M.body, () => {
      m.block([-60, 251, -31], [20, 259, 31], darker(WOOD, 0.8));
      const posts = [-59, -20, 19];
      if (m.middling)
        for (const x of posts)
          for (const z of [-30, 30]) m.bar([x, 256, z], [x, 288, z], 2, 2, WOOD, 5);
      for (const z of [-30, 30]) m.bar([-59, 287, z], [19, 287, z], 2.1, 2.1, WOOD, 5);
      for (const x of [-59, 19]) m.bar([x, 287, -30], [x, 287, 30], 2.1, 2.1, WOOD, 5);
      for (const z of [-30.6, 30.6]) m.block([-58, 262, z - 0.7], [18, 279, z + 0.7], realm());
      for (const x of [-59.6, 19.6]) m.block([x - 0.7, 262, -29], [x + 0.7, 279, 29], realm());
      girths(m);
    }),
  ),
  /** Southeast Asia: a small saddle for one fighter. */
  oneSaddle: onElephant((m) =>
    m.on(M.body, () => {
      m.block([-40, 251, -21], [2, 258, 21], darker(WOOD, 0.85));
      m.loft(
        [
          { at: [-42, 257, 0], r: [9, 20] },
          { at: [-36, 262, 0], r: [4, 19] },
        ],
        8,
        GILT,
        { caps: [1, 1], front: [0, 1, 0] },
      );
      girths(m);
    }),
  ),
  /** A cap of metal and cloth on the brow, and a collar with bells. */
  elephantBrow: onElephant((m) => elephantBrow(m, realm(), GILT)),
  elephantMask: onElephant((m) => elephantBrow(m, paint([150, 138, 112], 'scale'), realm())),
  parasol: onElephant((m) =>
    m.on(M.body, () => {
      m.bar([-52, 258, 0], [-46, 384, 0], 1.7, 1.5, WOOD, 5);
      for (const [y, r, c] of [
        [372, 46, realm()],
        [392, 27, realm('cloth', 1.12)],
      ] as const)
        m.loft(
          [
            { at: [-46, y - 9, 0], r: r + 0.6, paint: GILT },
            { at: [-46, y - 3, 0], r, paint: GILT },
            { at: [-46, y - 2.9, 0], r },
            { at: [-46, y + 7, 0], r: r * 0.62 },
            { at: [-46, y + 13, 0], r: 2 },
          ],
          14,
          c,
          { caps: [false, 2] },
        );
    }),
  ),
};
function girths(m: Sculpt): void {
  if (!m.middling) return;
  for (const x of [-50, 16])
    m.loft(
      [
        { at: [x - 2, 190, 0], r: [62.2, 61] },
        { at: [x + 2, 190, 0], r: [62.2, 61] },
      ],
      14,
      LEATHER,
      { front: [0, 1, 0] },
    );
}
/** Half height and half width of an elephant's body along it (see `elephant` in bodies.ts). */
function trunkOf(x: number): [number, number] {
  const k: readonly (readonly [number, number, number])[] = [
    [-124, 42, 36],
    [-96, 56, 52],
    [-50, 61, 60],
    [0, 62, 60],
    [45, 58, 52],
    [78, 46, 40],
  ];
  let i = 0;
  while (i < k.length - 2 && x > k[i + 1]![0]) i++;
  const [a, b] = [k[i]!, k[i + 1]!];
  const t = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0])));
  return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
/** From ridge to `low` radians down the flank; colours: field, inner band, fringe. */
function elephantCloth(m: Sculpt, low: number, c: readonly [Paint, Paint, Paint], off = 5.6): void {
  const at = (x: number, a: number): P3 => {
    const [h, w] = trunkOf(x);
    // Below the widest part of the flank it hangs straight down.
    const s = Math.sign(a);
    const t = Math.abs(a);
    const hang = Math.max(0, t - 1.55) * 62;
    const b = Math.min(t, 1.55);
    return [x, 190 + Math.cos(b) * (h + off) - hang, s * (Math.sin(b) * (w + off) + hang * 0.07)];
  };
  const part = (x0: number, x1: number, a0: number, a1: number, nx: number, na: number, p: Paint) =>
    m.sheet(na, nx, (i, j) => {
      const x = lerp(x0, x1, j / nx);
      const a = lerp(a0, a1, i / na);
      const q = at(x, a);
      return { p: q, u: a * 60, v: x, paint: p, wave: Math.max(0, Math.abs(a) - 1.5) * 0.3 };
    });
  const [X0, X1] = [-104, 60];
  const [nx, na] = m.fine ? [5, 12] : m.middling ? [4, 8] : [2, 5];
  m.on(M.body, () => {
    const e = [10, 7];
    const f = [0.17, 0.12];
    // Field, then the two bands round it.
    part(
      X0 + e[0]! + e[1]!,
      X1 - e[0]! - e[1]!,
      -low + f[0]! + f[1]!,
      low - f[0]! - f[1]!,
      nx,
      na,
      c[0],
    );
    const ring = (x0: number, x1: number, a: number, ex: number, ea: number, p: Paint) => {
      part(x0, x0 + ex, -a, a, 1, na, p);
      part(x1 - ex, x1, -a, a, 1, na, p);
      for (const s of [-1, 1]) part(x0 + ex, x1 - ex, s * (a - ea), s * a, nx, 1, p);
    };
    ring(X0 + e[1]!, X1 - e[1]!, low - f[1]!, e[0]!, f[0]!, c[1]);
    ring(X0, X1, low, e[1]!, f[1]!, c[2]);
  });
}
function elephantBrow(m: Sculpt, field: Paint, edge: Paint): void {
  // Down the brow to the root of the trunk, wider at the temples.
  const path: readonly (readonly [number, number, number])[] = [
    [100, 265, 15],
    [122, 263.5, 23],
    [142, 249, 21],
    [158, 228, 15],
    [170, 203, 11],
  ];
  const sheet = (k0: number, k1: number, color: Paint, out: number) =>
    m.sheet(4, 4, (i, j) => {
      const [x, y, w] = path[j]!;
      const t = lerp(k0, k1, i / 4) * 2 - 1;
      return {
        p: [x + out - t * t * 5, y + out - t * t * 9, t * w],
        u: t * w,
        v: j * 20,
        paint: color,
        bone: j === 4 ? [M.head, M.trunk, 0.6] : M.head,
      };
    });
  sheet(0, 1, edge, 2.6);
  sheet(0.16, 0.84, field, 3.6);
  m.on(M.head, () => m.blob([140, 256, 0], [5, 5, 6], GILT, 8, 4));
  if (!m.middling) return;
  // A collar with bells, and gilt caps on the tusks.
  m.on(M.neck, () =>
    m.loft(
      [
        { at: [80, 204, 0], r: [48, 42] },
        { at: [86, 206, 0], r: [46, 40] },
      ],
      14,
      edge,
      { front: [0, 1, 0] },
    ),
  );
  m.on(M.head, () => {
    for (const s of [-1, 1]) m.bar([176, 162, s * 19.2], [194, 164.5, s * 20], 3.4, 1, GILT, 6);
  });
}

export const GEAR_EAST: GearSet = { heads, beards: {}, shields, weapons, pieces, harness };
