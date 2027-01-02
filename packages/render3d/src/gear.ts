/**
 * Gear that several peoples share: hats and helmets, beards, shields, weapons, cloaks and harness
 * (January 2027). Every piece is modelled in centimetres on the standing figure of `bodies.ts`:
 *
 * - `heads`, `beards`: on the head, whose middle is (0.5, 163, 0): 19 deep, 15.5 wide, top at 175;
 * - `shields`, `weapons`: in a hand's own space (`inHand`): y up along the shaft or the shield,
 *   x towards the edge of a blade or the outer face of a shield, the grip at the origin;
 * - `pieces`: on the body, each on the bone it names; `harness`: on the mount.
 *
 * Near the camera `m.fine` is true; `m.middling` is false far away: leave out what cannot be seen.
 */
import * as THREE from 'three';
import type { GearSet, Make } from './dress.ts';
import {
  BRONZE,
  contrast,
  darker,
  GILT,
  hair,
  IRON,
  LEATHER,
  LINEN,
  MAIL,
  paint,
  POLISH,
  RAWHIDE,
  realm,
  skin,
  smooth,
  WOOD,
  WOOL,
  type P3,
  type Paint,
  type Ring,
  type Sculpt,
} from './sculpt.ts';
import { B, M, REST } from './skeleton.ts';

// ---- helpers for all gear ----

const GRIP = new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(0, 0, 1),
);
/** What the right (weapon) or left (shield, bow) hand holds. */
export function inHand(m: Sculpt, hand: 'right' | 'left', make: () => void): void {
  const [x, y, z] = REST.hand;
  const at = new THREE.Matrix4().makeTranslation(x, y, hand === 'right' ? z : -z).multiply(GRIP);
  m.on(hand === 'right' ? B.handR : B.handL, () => m.moved(at, make));
}
/** The middle of the head. */
export const HEAD: P3 = [0.5, 163, 0];
/** A hat or helmet turned on a wheel: [height over the middle of the head, half depth, half width]. */
export function hat(
  m: Sculpt,
  rings: readonly (readonly [y: number, depth: number, width: number])[],
  color: Paint,
  o: { sides?: number; x?: number; top?: number; arc?: readonly [number, number] } = {},
): void {
  m.on(B.head, () =>
    m.loft(
      rings.map(([y, d, w]): Ring => ({ at: [HEAD[0] + (o.x ?? 0), HEAD[1] + y, 0], r: [d, w] })),
      o.sides ?? 12,
      color,
      { caps: [false, o.top ?? 0.6], ...(o.arc ? { arc: o.arc } : {}) },
    ),
  );
}
/** A curtain of mail or cloth from a helmet's rim over neck and shoulders, open at the face. */
export function curtain(m: Sculpt, color: Paint, drop = 16, wide = 1): void {
  const open = m.middling ? 0.62 : 0.5;
  m.on([B.head, B.chest, 0.6], () =>
    m.loft(
      [
        { at: [0.3, 165, 0], r: [10.9, 9.2], bone: B.head },
        { at: [0, 156, 0], r: [10.6, 9.6], bone: [B.head, B.chest, 0.7] },
        { at: [-0.5, 165 - drop, 0], r: [12 * wide, 16.5 * wide], bone: B.chest, ao: 0.9 },
      ],
      12,
      color,
      { arc: [open, Math.PI * 2 - open] },
    ),
  );
}

/** The outer face of a shield (and its back): half its width at each height, and its bulge. */
export function shield(
  m: Sculpt,
  o: {
    /** Heights below and above the grip. */
    low: number;
    high: number;
    /** Half the width at 0 (bottom) to 1 (top). */
    half: (t: number) => number;
    /** How far the middle stands out before the sides, and before top and bottom. */
    bulge: number;
    dome?: number;
    face: Paint;
    back?: Paint;
    rim?: Paint;
    /** What is painted on it. */
    mark?: 'cross' | 'band' | 'bar' | 'quarters' | 'none';
    markPaint?: Paint;
    boss?: Paint;
  },
): void {
  const [nu, nv] = m.fine ? [8, 10] : m.middling ? [4, 6] : [2, 3];
  const at = (u: number, v: number, off: number): P3 => {
    const w = o.half(v);
    const mid = v * 2 - 1;
    return [
      5 + o.bulge * (1 - u * u) + (o.dome ?? 0) * (1 - mid * mid) + off,
      o.low + (o.high - o.low) * v,
      u * w,
    ];
  };
  const face = (off: number, color: Paint, u0 = -1, u1 = 1, v0 = 0, v1 = 1, n = nu, k = nv) =>
    m.sheet(n, k, (i, j) => {
      const u = u0 + ((u1 - u0) * i) / n;
      const v = v0 + ((v1 - v0) * j) / k;
      const p = at(u, v, off);
      const edge = Math.max(Math.abs(u), Math.abs(v * 2 - 1));
      return {
        p,
        u: p[2],
        v: p[1],
        paint: o.rim && off === 0 && edge > 0.999 ? o.rim : color,
        ao: 1 - 0.14 * edge * edge,
      };
    });
  inHand(m, 'left', () => {
    face(0, o.face);
    if (m.middling)
      face(-1.3, o.back ?? WOOD, -1, 1, 0, 1, Math.max(2, nu / 2), Math.max(3, nv / 2));
    const mark = o.markPaint ?? contrast('leather');
    const wide = (cm: number) => cm / Math.max(1, o.half(0.72));
    if (o.mark === 'cross' || o.mark === 'bar')
      face(0.5, mark, -wide(3.2), wide(3.2), 0.1, 0.96, 1, nv);
    if (o.mark === 'cross' || o.mark === 'band') face(0.55, mark, -0.93, 0.93, 0.62, 0.72, nu, 1);
    if (o.mark === 'quarters') {
      face(0.5, mark, -0.96, 0, 0.5, 0.97, nu / 2, nv / 2);
      face(0.5, mark, 0, 0.96, 0.06, 0.5, nu / 2, nv / 2);
    }
    if (o.boss && m.middling)
      m.placed(at(0, 0.5, 0), [0, 0, -Math.PI / 2], () =>
        m.loft(
          [
            { at: [0, -0.5, 0], r: 7.5 },
            { at: [0, 2.5, 0], r: 5.5 },
          ],
          8,
          o.boss!,
          { caps: [false, 2] },
        ),
      );
  });
}
/** A round shield of this radius. */
export const round =
  (r: number) =>
  (t: number): number =>
    Math.max(1.5, r * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2)));

/** A shaft in the right hand from `low` to `high`, and a leaf-shaped point of `point` centimetres. */
export function shaft(m: Sculpt, low: number, high: number, r = 1.7, wood: Paint = WOOD): void {
  m.bar([0, low, 0], [0, high, 0], r, r * 0.85, wood, 6);
}
export function spearhead(
  m: Sculpt,
  at: number,
  long: number,
  wide: number,
  metal: Paint = IRON,
): void {
  m.loft(
    [
      { at: [0, at - 4, 0], r: [1.9, 1.9] },
      { at: [0, at + long * 0.3, 0], r: [wide, 0.9] },
      { at: [0, at + long, 0], r: [0.2, 0.1] },
    ],
    4,
    metal,
    { caps: [0, 0] },
  );
}
/** A blade from the grip up: straight, or curved back by `bend`. */
export function blade(
  m: Sculpt,
  long: number,
  wide: number,
  bendBack = 0,
  metal: Paint = POLISH,
): void {
  const n = m.fine ? 5 : 2;
  m.sheet(1, n, (i, j) => {
    const t = j / n;
    const x = -bendBack * t * t + (i ? 1 : -1) * wide * (1 - smooth(0.72, 1, t) * 0.92);
    return { p: [x, 8 + long * t, 0], u: x, v: long * t, paint: metal };
  });
  m.block([-1.1, -7, -1.1], [1.1, 7, 1.1], LEATHER);
  m.block([-8, 6.4, -1.2], [8, 8.4, 1.2], IRON);
  if (m.fine) m.blob([0, -9, 0], [2, 2, 1.4], IRON, 6, 4);
}
/** A bow in the left hand, strung, with its back to the front; `recurve` bends the tips forward. */
export function bowStave(m: Sculpt, half: number, recurve: number, color: Paint = WOOD): void {
  const n = m.fine ? 8 : 4;
  const pts = Array.from({ length: n + 1 }, (_, i): P3 => {
    const t = (i / n) * 2 - 1;
    const flick = Math.max(0, Math.abs(t) - 0.68) * recurve;
    return [-t * t * half * 0.34 + flick, t * half, 0];
  });
  m.loft(
    pts.map((at, i) => ({ at, r: 1.9 - Math.abs((i / n) * 2 - 1) * 0.9 })),
    5,
    color,
    { caps: [0, 0] },
  );
  m.bar(pts[0]!, pts[n]!, 0.35, 0.35, LINEN, 3);
}
/** A quiver on the back or at the hip, with the feathers of its arrows. */
export const quiver: Make = (m) => {
  m.on(B.hips, () => {
    m.bar([-7, 78, 17], [-17, 112, 20], 4.4, 5.4, LEATHER, 7);
    if (m.middling)
      for (const [x, z] of [
        [0, 0],
        [2, 2],
        [-2, 1],
        [1, -2],
      ] as const)
        m.bar([-17 + x, 110, 20 + z], [-20 + x, 121, 21 + z], 1.3, 1.5, LINEN, 4);
  });
};

// ---- hair and headgear ----

/** Hair on the skull: `back` how far down the neck, `full` how thick. */
export function hairOn(m: Sculpt, back = 8, full = 1, color: Paint = hair()): void {
  m.on(B.head, () => {
    m.loft(
      [
        { at: [-3.2, 163 - back, 0], r: [5.2 * full, 6.6 * full], ao: 0.75 },
        { at: [-2.6, 162, 0], r: [7.6 * full, 8.3 * full], ao: 0.9 },
        { at: [-1, 168, 0], r: [9.7 * full, 8.7 * full] },
        { at: [-0.4, 173, 0], r: [8.2 * full, 7.3 * full] },
        { at: [-0.4, 176, 0], r: [4.4, 4] },
      ],
      10,
      color,
      { caps: [1, 0.7] },
    );
  });
}
/** A brow band, a cord or the roll of a turban: a ring about the head. */
export function band(
  m: Sculpt,
  y: number,
  thick: number,
  high: number,
  color: Paint,
  tilt = 0,
): void {
  m.on(B.head, () =>
    m.placed([HEAD[0] - 0.4, HEAD[1] + y, 0], [0, 0, tilt], () =>
      m.loft(
        [
          { at: [0, -high / 2, 0], r: [9.7, 8.2], ao: 0.7 },
          { at: [0, 0, 0], r: [9.7 + thick, 8.2 + thick] },
          { at: [0, high / 2, 0], r: [9.2, 7.8] },
        ],
        12,
        color,
      ),
    ),
  );
}
const TURBAN = paint([224, 217, 200], 'cloth', 'cloth');
/** A turban of this cloth: a wound roll, its crown, and the end hanging behind. */
export function turban(m: Sculpt, cloth: Paint, big = 1, tail = true): void {
  hat(
    m,
    [
      [1, 10, 8.5],
      [8, 9.5, 8.4],
      [12.5, 6, 5.5],
    ],
    darker(cloth, 0.9),
    { top: 1.5 },
  );
  band(m, 5.5, 4.4 * big, 8.5 * big, cloth, 0.12);
  if (m.fine) band(m, 7, 3.9 * big, 5, darker(cloth, 0.93), -0.2);
  if (tail && m.middling)
    m.on([B.head, B.chest, 0.6], () =>
      m.sheet(1, 3, (i, j) => ({
        p: [-10.5 - j * 1.4, 165 - j * 8, (i ? 3 : -3) + 2],
        u: i * 6,
        v: j * 8,
        paint: cloth,
        wave: j / 6,
      })),
    );
}
/** The iron cone of the year 1000, with or without the bar before the nose. */
function cone(m: Sculpt, high: number, metal: Paint, nose: boolean): void {
  hat(
    m,
    [
      [1.5, 11, 9.4],
      [4, 10.8, 9.3],
      [9, 8.9, 7.8],
      [high * 0.74, 5, 4.5],
      [high, 1, 1],
    ],
    metal,
    { sides: 12, top: 0.8 },
  );
  if (m.fine) band(m, 2.4, 1.6, 2.6, darker(metal, 0.82));
  if (nose && m.middling)
    m.on(B.head, () => m.block([10.6, 157.5, -1.1], [12, 166, 1.1], darker(metal, 0.92)));
}
const HOOD = paint([104, 84, 62], 'cloth', 'cloth');
/** A hood with its cape on the shoulders. */
export function hood(m: Sculpt, cloth: Paint, peak = 0): void {
  m.on(B.head, () =>
    m.loft(
      [
        { at: [-0.4, 153, 0], r: [9.6, 9], bone: [B.head, B.chest, 0.6], ao: 0.8 },
        { at: [-0.6, 160, 0], r: [10.8, 9.2] },
        { at: [-0.6, 169, 0], r: [10.8, 9] },
        { at: [-1.4, 175, 0], r: [7.6, 6.4] },
        { at: [-3 - peak, 177.5, 0], r: [3, 2.6] },
      ],
      12,
      cloth,
      { caps: [false, 1 + peak * 0.4], arc: [0.62, Math.PI * 2 - 0.62] },
    ),
  );
  m.on(B.chest, () =>
    m.loft(
      [
        { at: [0, 154, 0], r: [9, 9.4], bone: [B.head, B.chest, 0.4] },
        { at: [0, 148.5, 0], r: [11, 15] },
        { at: [0, 139, 0], r: [14.6, 23.5], ao: 0.9 },
      ],
      12,
      cloth,
    ),
  );
}

const heads: Record<string, Make> = {
  bare: (m) => hairOn(m),
  longHair: (m) => hairOn(m, 15, 1.06),
  cropped: (m) => hairOn(m, 3, 0.97),
  shaven: () => undefined,
  band: (m) => {
    hairOn(m);
    band(m, 4.5, 0.9, 3, realm());
  },
  knot: (m) => {
    hairOn(m, 3, 0.98);
    m.on(B.head, () => m.blob([-2, 179, 0], [4, 4.4, 4], hair(), 7, 4));
  },
  coif: (m) =>
    hat(
      m,
      [
        [-6, 9.8, 8.6],
        [4, 10.4, 8.8],
        [10, 8, 7],
      ],
      LINEN,
      { top: 2, x: -0.8 },
    ),
  hood: (m) => hood(m, HOOD),
  realmHood: (m) => hood(m, realm()),
  mailCoif: (m) => {
    hood(m, MAIL);
  },
  cap: (m) => {
    hairOn(m, 5, 0.98);
    hat(
      m,
      [
        [3.5, 10.4, 8.9],
        [9, 9, 7.8],
        [13, 5, 4.6],
      ],
      HOOD,
      { top: 1.2 },
    );
  },
  nasal: (m) => {
    hairOn(m, 9, 0.9);
    cone(m, 18, IRON, true);
  },
  /** Over a hood of mail. */
  nasalMail: (m) => {
    hood(m, MAIL);
    cone(m, 18.5, IRON, true);
  },
  tallPoint: (m) => {
    cone(m, 22, IRON, false);
    curtain(m, MAIL);
    if (m.fine) m.on(B.head, () => m.bar([0.5, 184, 0], [0.5, 190, 0], 0.7, 0.3, IRON, 4));
  },
  ironHat: (m) => {
    hood(m, darker(LINEN, 0.8));
    hat(
      m,
      [
        [2.2, 16.5, 15],
        [4.4, 11.4, 9.9],
        [9, 9.9, 8.7],
        [13.5, 5.5, 5],
      ],
      IRON,
      { top: 1.2 },
    );
  },
  greatHelm: (m) => {
    m.on(B.head, () => {
      m.loft(
        [
          { at: [0.8, 149.5, 0], r: [11.8, 10], ao: 0.85 },
          { at: [1, 163, 0], r: [12.6, 10.6] },
          { at: [0.5, 172, 0], r: [11.6, 9.8] },
          { at: [0.2, 176.5, 0], r: [8.8, 7.6] },
        ],
        12,
        IRON,
        { caps: [0, 0.8] },
      );
      if (m.middling) {
        // The slit to see through, and the cross of brass over it.
        const dark = paint([22, 20, 20], 'plain');
        for (const s of [-1, 1])
          m.placed([12.6, 166, s * 4.4], [0, s * -0.42, 0], () =>
            m.block([-0.4, -0.9, -3.4], [0.6, 0.9, 3.4], dark),
          );
        if (m.fine) {
          m.block([13.2, 152, -0.9], [14.2, 175, 0.9], GILT);
          for (const s of [-1, 1])
            m.placed([13, 168.6, s * 4.2], [0, s * -0.42, 0], () =>
              m.block([-0.2, -0.7, -4], [0.9, 0.5, 4], GILT),
            );
        }
      }
    });
    curtain(m, MAIL, 24);
  },
  bascinet: (m) => {
    hat(
      m,
      [
        [-7, 10.6, 9.2],
        [0, 11.2, 9.5],
        [6, 10.6, 9.2],
        [13, 6.6, 5.6],
        [18.5, 1.6, 1.4],
      ],
      POLISH,
      { x: -1.2, top: 0.8, ...(m.middling ? { arc: [0.66, Math.PI * 2 - 0.66] as const } : {}) },
    );
    curtain(m, MAIL, 24, 1.15);
  },
  sallet: (m) => {
    hat(
      m,
      [
        [-3, 15.5, 10.4],
        [0, 13.2, 10],
        [5, 11.6, 9.4],
        [10.5, 8.6, 7.2],
        [13.5, 4.4, 3.6],
      ],
      POLISH,
      { x: -2.2, top: 0.8 },
    );
    if (m.middling)
      m.on(B.head, () =>
        m.placed([11, 165.4, 0], [0, 0, 0], () =>
          m.block([-0.3, -0.7, -6], [0.5, 0.7, 6], paint([22, 20, 20], 'plain')),
        ),
      );
    m.on(B.head, () =>
      m.loft(
        [
          { at: [1.6, 148, 0], r: [9, 8] },
          { at: [2, 157, 0], r: [10.6, 8.6] },
        ],
        10,
        POLISH,
        { arc: [-1.3, 1.3] },
      ),
    );
  },
  turban: (m) => turban(m, TURBAN),
  darkTurban: (m) => turban(m, paint([58, 62, 78], 'cloth', 'cloth')),
  wrap: (m) => {
    hairOn(m, 4, 0.97);
    turban(m, TURBAN, 0.72, false);
  },
  realmWrap: (m) => {
    hairOn(m, 4, 0.97);
    turban(m, realm(), 0.72, false);
  },
  turbanHelm: (m) => {
    hat(
      m,
      [
        [2, 10.6, 9],
        [9, 9, 7.8],
        [16, 3.4, 3.2],
        [20, 0.8, 0.8],
      ],
      IRON,
      { top: 0.8 },
    );
    band(m, 4.5, 4, 7, TURBAN, 0.1);
    curtain(m, MAIL, 15);
  },
  furCap: (m) => {
    hairOn(m, 8, 0.96);
    hat(
      m,
      [
        [5, 10, 8.8],
        [11, 7.4, 6.6],
        [17, 2.6, 2.4],
      ],
      realm('cloth', 0.9),
      { top: 1 },
    );
    band(m, 4.4, 4.4, 7.5, paint([92, 66, 44], 'hair', 'cloth'));
  },
  bowl: (m) => {
    hat(
      m,
      [
        [2, 11.4, 9.8],
        [7, 10.4, 9],
        [12, 6.4, 5.8],
      ],
      darker(IRON, 0.8),
      { top: 1.8 },
    );
    m.on(B.head, () =>
      m.loft(
        [
          { at: [-1, 166, 0], r: [10.8, 9.4] },
          { at: [-2.4, 154, 0], r: [15, 15.5], ao: 0.9 },
        ],
        12,
        paint([86, 72, 58], 'lamellar'),
        { arc: [0.9, Math.PI * 2 - 0.9] },
      ),
    );
    if (m.middling)
      m.on(B.head, () => m.bar([0.5, 176, 0], [-3, 190, 0], 1, 2.4, realm('feather'), 5));
  },
  straw: (m) => {
    hairOn(m, 4, 0.97);
    hat(
      m,
      [
        [3, 21, 20],
        [9, 10.5, 10],
        [15, 1, 1],
      ],
      paint([196, 164, 106], 'straw'),
      { sides: 14, top: 0.5 },
    );
  },
  feathers: (m) => {
    hairOn(m, 6, 1);
    band(m, 5, 1.2, 3, GILT);
    m.on(B.head, () => {
      for (const i of m.middling ? [-2, -1, 0, 1, 2] : [-1.5, 0, 1.5]) {
        const c = i % 2 ? realm('feather') : paint([44, 118, 96], 'feather');
        const s = Math.sin(i * 0.3);
        const h = 21 - Math.abs(i) * 2;
        m.leaf(
          [
            [-4, 170, i * 2.2 - 1],
            [-5 - h * 0.1, 170 + h * 0.6, i * 2.2 + s * h * 0.6 - 2],
            [-6 - h * 0.2, 170 + h, i * 2.2 + s * h],
            [-5 - h * 0.1, 170 + h * 0.6, i * 2.2 + s * h * 0.6 + 2],
            [-4, 170, i * 2.2 + 1],
          ],
          c,
        );
      }
    });
  },
  crest: (m) => {
    hat(
      m,
      [
        [1, 11, 9.4],
        [7, 10.2, 8.8],
        [12, 6, 5.4],
      ],
      realm('leather', 0.85),
      { top: 1.6 },
    );
    m.on(B.head, () =>
      m.sheet(m.fine ? 8 : 4, 1, (i, j) => {
        const a = (i / (m.fine ? 8 : 4)) * Math.PI;
        const r = j ? 18 : 9;
        return {
          p: [0.5, 166 + Math.sin(a) * r, Math.cos(a) * r * 0.9],
          u: a * 12,
          v: r,
          paint: j ? paint([196, 158, 84], 'feather') : realm('feather'),
        };
      }),
    );
  },
};

const beards: Record<string, Make> = {
  none: () => undefined,
  stubble: (m) => {
    if (m.fine) beard(m, 1, 0.5);
  },
  short: (m) => beard(m, 3, 1),
  full: (m) => beard(m, 8, 1.1),
  moustache: (m) => {
    if (m.fine) m.on(B.head, () => m.bar([10.4, 158.4, -4], [10.4, 158.4, 4], 0.9, 0.9, hair(), 4));
  },
};
function beard(m: Sculpt, drop: number, full: number): void {
  if (!m.middling) return;
  m.on(B.head, () =>
    m.loft(
      [
        { at: [3, 153.6 - drop, 0], r: [3.4 * full, 3 * full] },
        { at: [3, 154.5, 0], r: [7.4 * full, 6.2 * full], ao: 0.9 },
        { at: [1.6, 160, 0], r: [8.6, 7.9] },
      ],
      8,
      hair(),
      { caps: [0.8, false], arc: [-1.5, 1.5] },
    ),
  );
}

// ---- shields ----

const RIM = paint([58, 46, 36], 'leather');
const shields: Record<string, Make> = {
  kite: (m) =>
    shield(m, {
      low: -78,
      high: 46,
      bulge: 7,
      half: kite,
      face: realm('leather'),
      rim: RIM,
      mark: 'cross',
      boss: IRON,
    }),
  /** The levy's: bare boards with a band of the realm's colour. */
  plainKite: (m) =>
    shield(m, {
      low: -72,
      high: 44,
      bulge: 6,
      half: kite,
      face: paint([142, 112, 76], 'wood', 'cloth'),
      rim: RIM,
      mark: 'band',
      markPaint: realm('leather'),
    }),
  heater: (m) =>
    shield(m, {
      low: -40,
      high: 32,
      bulge: 6,
      half: (t) => 27 * Math.sqrt(Math.min(1, t * 1.25 + 0.006)),
      face: realm('leather'),
      rim: RIM,
      mark: 'bar',
    }),
  round: (m) =>
    shield(m, {
      low: -44,
      high: 44,
      bulge: 2,
      dome: 2,
      half: round(44),
      face: realm('leather'),
      rim: RIM,
      mark: 'quarters',
      boss: IRON,
    }),
  smallRound: (m) =>
    shield(m, {
      low: -27,
      high: 27,
      bulge: 3,
      dome: 4,
      half: round(27),
      face: realm('leather'),
      rim: BRONZE,
      boss: BRONZE,
    }),
  oval: (m) =>
    shield(m, {
      low: -52,
      high: 52,
      bulge: 6,
      half: round(32),
      face: realm('leather'),
      rim: RIM,
      mark: 'bar',
      boss: BRONZE,
    }),
  hideOval: (m) =>
    shield(m, {
      low: -58,
      high: 58,
      bulge: 5,
      half: round(34),
      face: RAWHIDE,
      back: RAWHIDE,
      rim: realm('leather'),
      mark: 'bar',
      markPaint: realm('leather'),
    }),
  square: (m) =>
    shield(m, {
      low: -30,
      high: 30,
      bulge: 3,
      half: () => 28,
      face: realm('leather'),
      rim: RIM,
      mark: 'band',
    }),
  standing: (m) =>
    shield(m, {
      low: -68,
      high: 52,
      bulge: 5,
      half: () => 30,
      face: realm('leather'),
      rim: RIM,
      mark: 'bar',
    }),
  long: (m) =>
    shield(m, {
      low: -74,
      high: 56,
      bulge: 5,
      half: (t) => 21 - 5 * (2 * t - 1) ** 4,
      face: realm('leather'),
      rim: RIM,
      mark: 'band',
    }),
  buckler: (m) =>
    shield(m, { low: -17, high: 17, bulge: 2, dome: 3, half: round(17), face: IRON, boss: IRON }),
};
function kite(t: number): number {
  return t > 0.66
    ? 28 * Math.sqrt(Math.max(0.03, 1 - ((t - 0.66) / 0.345) ** 2.4))
    : 28 * smooth(-0.55, 0.72, t) * (0.06 + 0.94 * Math.min(1, t / 0.5) ** 0.75);
}

// ---- weapons ----

const right =
  (make: (m: Sculpt) => void): Make =>
  (m) =>
    inHand(m, 'right', () => make(m));
const pennon = (m: Sculpt, y: number, color: Paint): void =>
  m.sheet(m.fine ? 5 : 2, 1, (i, j) => {
    const n = m.fine ? 5 : 2;
    const t = i / n;
    return {
      p: [-1.5 - t * 30, y + (j ? 7 : -7) * (1 - t * 0.55), Math.sin(t * 5) * 1.6],
      u: t * 30,
      v: j * 14,
      paint: color,
      wave: t * 0.8,
    };
  });
const weapons: Record<string, Make> = {
  spear: right((m) => {
    shaft(m, -112, 122);
    spearhead(m, 122, 22, 3.4);
  }),
  lance: right((m) => {
    shaft(m, -62, 196, 1.9);
    spearhead(m, 196, 18, 3);
    pennon(m, 180, realm());
  }),
  broadSpear: right((m) => {
    shaft(m, -100, 92);
    spearhead(m, 92, 34, 5.2);
  }),
  sword: (m) => {
    inHand(m, 'right', () => blade(m, 78, 2.7));
    scabbard(m);
  },
  sabre: (m) => {
    inHand(m, 'right', () => blade(m, 76, 2.3, 12));
    scabbard(m);
  },
  bow: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 76, 14));
    quiver(m, who);
  },
  longbow: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 94, 0));
    quiver(m, who);
  },
  recurve: (m, who) => {
    inHand(m, 'left', () => bowStave(m, 56, 70, paint([104, 66, 42], 'leather')));
    quiver(m, who);
  },
  crossbow: (m, who) => {
    inHand(m, 'right', () => {
      m.block([-2.4, -24, -2], [2.4, 52, 2], WOOD);
      const n = m.fine ? 8 : 4;
      m.loft(
        Array.from({ length: n + 1 }, (_, i): Ring => {
          const t = (i / n) * 2 - 1;
          return { at: [-1, 49 - t * t * 13, t * 36], r: 1.9 - Math.abs(t) * 0.8 };
        }),
        5,
        darker(IRON, 0.7),
        { caps: [0, 0], front: [0, 1, 0] },
      );
      for (const s of [-1, 1]) m.bar([-2, 36, s * 36], [-2.6, 14, 0], 0.4, 0.4, LINEN, 3);
    });
    quiver(m, who);
  },
  handgun: right((m) => {
    m.bar([0, -50, 0], [0, 12, 0], 2, 2.4, WOOD, 6);
    m.bar([0, 10, 0], [0, 52, 0], 3.6, 3.2, darker(IRON, 0.6), 8);
  }),
  fireLance: right((m) => {
    shaft(m, -104, 104);
    m.bar([0, 62, 0], [0, 104, 0], 4.2, 4.2, realm('leather'), 7);
    spearhead(m, 104, 20, 3);
  }),
  firePot: right((m) => m.blob([2, 4, 0], [7, 7.6, 7], paint([150, 94, 62], 'leather'), 8, 5)),
  javelin: (m) => {
    inHand(m, 'right', () => {
      shaft(m, -62, 62, 1.3);
      spearhead(m, 62, 13, 2.4);
    });
    // Two more in a quiver on the back.
    if (m.middling)
      m.on(B.chest, () => {
        for (const s of [0, 4]) m.bar([-14, 84, -14 + s], [-15, 186, 12 + s], 1.1, 1.1, WOOD, 4);
      });
  },
  spearThrower: right((m) => {
    shaft(m, -76, 76, 1.1);
    spearhead(m, 76, 8, 1.8, paint([62, 60, 62], 'plain'));
    m.block([2.2, -30, -1], [4.4, 30, 1], WOOD);
  }),
  sling: right((m) => {
    m.bar([0, 0, 0], [3, -34, 2], 0.9, 1.4, LEATHER, 4);
    m.blob([3, -37, 2], [3, 3.4, 3], paint([126, 120, 112], 'plain'), 6, 4);
  }),
  bolas: right((m) => {
    for (const s of [-1, 0, 1]) {
      m.bar([0, 0, 0], [s * 6, -36, s * 3], 0.7, 0.7, LEATHER, 3);
      m.blob([s * 6, -38, s * 3], [3, 3, 3], paint([126, 120, 112], 'plain'), 6, 4);
    }
  }),
  pike: right((m) => {
    shaft(m, -100, 316, 1.9);
    spearhead(m, 316, 20, 2.6);
  }),
  staff: right((m) => {
    shaft(m, -102, 112);
    spearhead(m, 112, 28, 2.6);
    m.leaf(
      [
        [2, 96, 0],
        [13, 92, 0],
        [15, 106, 0],
        [11, 121, 0],
        [2, 112, 0],
      ],
      POLISH,
    );
    m.leaf(
      [
        [-2, 100, 0],
        [-13, 103, 0],
        [-2, 109, 0],
      ],
      POLISH,
    );
  }),
  greatAxe: right((m) => {
    shaft(m, -50, 104, 1.9);
    axeHead(m, 92, 1.35);
  }),
  axe: right((m) => {
    shaft(m, -20, 52);
    axeHead(m, 44, 1);
  }),
  mace: right((m) => {
    shaft(m, -14, 46, 1.5);
    m.blob([0, 51, 0], [5.6, 6.4, 5.6], IRON, 6, 4);
  }),
  flail: right((m) => {
    shaft(m, -58, 92, 1.8);
    m.bar([0, 92, 0], [16, 74, 3], 0.7, 0.7, IRON, 4);
    m.bar([16, 76, 3], [22, 40, 5], 3, 3, IRON, 6);
  }),
  club: right((m) =>
    m.loft(
      [
        { at: [0, -14, 0], r: 1.8 },
        { at: [0, 30, 0], r: 2.4 },
        { at: [0, 62, 0], r: 5 },
      ],
      7,
      WOOD,
      { caps: [1, 2] },
    ),
  ),
  edgedClub: right((m) => {
    m.block([-4.4, 6, -1.1], [4.4, 74, 1.1], WOOD);
    shaft(m, -16, 8, 1.6);
    const glass = paint([44, 46, 50], 'iron');
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1])
        m.leaf(
          [
            [s * 4.2, 14 + i * 12, 0],
            [s * 7.2, 15 + i * 12, 0],
            [s * 7.2, 23 + i * 12, 0],
            [s * 4.2, 24 + i * 12, 0],
          ],
          glass,
        );
  }),
  tool: right((m) => {
    shaft(m, -104, 70);
    m.leaf(
      [
        [0, 70, -2],
        [18, 62, -7],
        [19, 60, 7],
        [0, 66, 2],
      ],
      darker(IRON, 0.8),
    );
  }),
};
function axeHead(m: Sculpt, y: number, k: number): void {
  m.leaf(
    [
      [1, y + 3 * k, 0],
      [10 * k, y + 11 * k, 0],
      [15 * k, y + 5 * k, 0],
      [16 * k, y - 4 * k, 0],
      [12 * k, y - 11 * k, 0],
      [1, y - 3 * k, 0],
    ],
    POLISH,
  );
  m.block([-3, y - 3, -1.8], [2, y + 3, 1.8], IRON);
}
export function scabbard(m: Sculpt): void {
  if (m.middling) m.on(B.hips, () => m.bar([5, 99, -18], [-26, 40, -23], 2.2, 1.6, LEATHER, 5));
}

// ---- cloaks, sashes, plates ----

/** A cloak from the shoulders to `low`, open in front. */
export function cloak(m: Sculpt, color: Paint, low = 52, lining?: Paint): void {
  m.loft(
    [
      { at: [0, 149.5, 0], r: [9, 10.5], bone: B.chest },
      { at: [-1.5, 142, 0], r: [13.5, 22.5], bone: B.chest },
      { at: [-5, 118, 0], r: [14, 25], bone: [B.cloak, B.chest, 0.6], ao: 0.95 },
      { at: [-9, 88, 0], r: [14.5, 26], bone: B.cloak, ao: 0.92 },
      {
        at: [-12, low, 0],
        r: [16, 28],
        bone: B.cloak,
        ao: 0.85,
        ...(lining ? { paint: lining } : {}),
      },
    ],
    14,
    color,
    {
      arc: [1.25, Math.PI * 2 - 1.25],
      shape: (a, j) => 1 + (j > 1 ? 0.055 * Math.sin(a * 9) * (j - 1) * 0.6 : 0),
      wave: (j) => (j > 2 ? (j - 2) * 0.25 : 0),
    },
  );
  if (m.fine) m.on(B.chest, () => m.blob([9, 147, 8], [1.5, 1.8, 1.8], GILT, 6, 4));
}
const pieces: Record<string, Make> = {
  cloak: (m) => cloak(m, realm(), 50),
  plainCloak: (m) => cloak(m, paint([92, 78, 62], 'cloth', 'cloth'), 46),
  sash: (m) =>
    m.loft(
      [
        { at: [0, 101, 0], r: [13.6, 17] },
        { at: [0, 110, 0], r: [12.8, 16] },
      ],
      12,
      realm(),
      { bones: () => [B.hips, B.chest, 0.6] },
    ),
  /** From the right shoulder across the breast: for those who have no shield to show their lord's colour. */
  baldric: (m) =>
    m.on(B.chest, () =>
      m.placed([0, 126, 0], [0.62, 0, 0], () =>
        m.loft(
          [
            { at: [0, -5, 0], r: [14.6, 20.5] },
            { at: [0, 5, 0], r: [14.6, 20.5] },
          ],
          12,
          realm(),
        ),
      ),
    ),
  quiver,
  scabbard,
  /** Plates of a full harness on the shoulders, elbows and knees. */
  plates: (m) => {
    for (const [s, arm, fore, thigh] of [
      [1, B.armR, B.foreR, B.thighR],
      [-1, B.armL, B.foreL, B.thighL],
    ] as const) {
      m.on(arm, () => m.blob([0, 142, s * 20], [8.6, 7.4, 7.6], POLISH, 8, 5));
      m.on([arm, fore, 0.5], () => m.blob([-2, 115, s * 24], [6.6, 5.4, 6], POLISH, 7, 4));
      m.on([thigh, thigh + 1, 0.5], () =>
        m.blob([2.4, 49, s * 9.5], [6.6, 6.4, 6.8], POLISH, 7, 4),
      );
    }
  },
};

// ---- harness ----

/** A cloth over a horse's back and flanks down to `low`. */
export function saddlecloth(
  m: Sculpt,
  color: Paint,
  o: { from: number; to: number; low: number; border?: Paint; k?: number; lift?: number },
): void {
  const n = m.fine ? 8 : 4;
  const k = o.k ?? 1;
  const point = (s: number, along: number, off: number) => {
    const t = Math.abs(s);
    const x = o.from + (o.to - o.from) * along;
    const a = Math.min(1, t * 1.7) * (Math.PI / 2);
    const drop = Math.max(0, t - 0.55) / 0.45;
    return {
      p: [
        x,
        150.5 + (o.lift ?? 0) + off - (1 - Math.cos(a)) * 24 - drop * (122 - o.low),
        Math.sign(s) * (Math.sin(a) * (27.5 + off) + drop * 2.5) * k,
      ] as P3,
      u: x,
      v: s * 60,
      ao: 1 - drop * 0.12,
    };
  };
  const part = (s0: number, s1: number, a0: number, a1: number, ns: number, na: number, c: Paint) =>
    m.sheet(ns, na, (i, j) => ({
      ...point(s0 + ((s1 - s0) * i) / ns, a0 + ((a1 - a0) * j) / na, 0),
      paint: c,
    }));
  m.on(M.body, () => {
    if (!o.border || !m.middling) return part(-1, 1, 0, 1, n, m.middling ? 3 : 2, color);
    // The field, and a band all round it.
    const [e, f] = [4.5 / (o.to - o.from), 0.075];
    part(-1 + f, 1 - f, e, 1 - e, n, 2, color);
    for (const s of [-1, 1]) part(s * (1 - f), s, 0, 1, 1, 2, o.border);
    part(-1 + f, 1 - f, 0, e, n, 1, o.border);
    part(-1 + f, 1 - f, 1 - e, 1, n, 1, o.border);
  });
}
const SADDLE = paint([86, 56, 36], 'leather');
const harness: Record<string, Make> = {
  saddle: (m) =>
    m.on(M.body, () => {
      m.loft(
        [
          { at: [-22, 150, 0], r: [7, 13] },
          { at: [-15, 148.5, 0], r: [2.6, 14] },
          { at: [4, 148, 0], r: [2.4, 13] },
          { at: [13, 151, 0], r: [6, 9] },
        ],
        8,
        SADDLE,
        { caps: [1, 1], front: [0, 1, 0] },
      );
      if (m.middling)
        for (const s of [-1, 1]) m.bar([2, 134, s * 29], [12, 84, s * 31], 0.9, 0.9, LEATHER, 4);
    }),
  bridle: (m) => {
    if (!m.middling) return;
    m.on(M.head, () => {
      m.placed([102.5, 167, 0], [0, 0, -0.82], () =>
        m.loft(
          [
            { at: [0, -1.2, 0], r: [9.9, 7.1] },
            { at: [0, 1.2, 0], r: [9.9, 7.1] },
          ],
          8,
          LEATHER,
        ),
      );
      m.placed([90, 179.5, 0], [0, 0, -0.82], () =>
        m.loft(
          [
            { at: [0, -1.2, 0], r: [13.4, 8.5] },
            { at: [0, 1.2, 0], r: [13.4, 8.5] },
          ],
          8,
          LEATHER,
        ),
      );
    });
    for (const s of [-1, 1]) {
      m.bar([104, 168, s * 7], [56, 152, s * 15], 0.7, 0.7, LEATHER, 3, [M.head, M.neck, 0.5]);
      m.bar([56, 152, s * 15], [20, 156, s * 8], 0.7, 0.7, LEATHER, 3, [M.neck, M.body, 0.3]);
    }
  },
  breastStrap: (m) => {
    if (m.middling)
      m.on(M.body, () =>
        m.loft(
          [
            { at: [20, 128, 27], r: 1.6 },
            { at: [44, 118, 20], r: 1.7 },
            { at: [57, 115, 0], r: 1.7 },
            { at: [44, 118, -20], r: 1.7 },
            { at: [20, 128, -27], r: 1.6 },
          ],
          4,
          LEATHER,
        ),
      );
  },
  tassel: (m) => m.on(M.neck, () => m.bar([62, 128, 0], [63, 108, 0], 1.4, 3.6, realm('hair'), 5)),
  cloth: (m) => saddlecloth(m, realm(), { from: -40, to: 20, low: 92, border: contrast() }),
  blanket: (m) =>
    saddlecloth(m, paint([146, 122, 90], 'cloth', 'cloth'), {
      from: -34,
      to: 16,
      low: 110,
      border: realm(),
    }),
  /** Full cloth over the whole horse, to the hocks. */
  caparison: (m) => {
    const c = realm();
    const edge = contrast();
    // Two bells of cloth, over the quarters and over the breast, meeting under the saddle.
    const bell = (x: number, far: number, top: number, hem: number) =>
      m.loft(
        [
          { at: [x, top, 0], r: [far * 0.72, 4] },
          { at: [x, top - 2.5, 0], r: [far * 0.86, 13] },
          { at: [x, top - 10, 0], r: [far * 0.95, 23] },
          { at: [x, top - 26, 0], r: [far, 30] },
          { at: [x, (top + hem) / 2 - 8, 0], r: [far * 1.02, 32] },
          { at: [x, hem + 5, 0], r: [far * 1.06, 34.5], ao: 0.92 },
          { at: [x, hem + 4.9, 0], r: [far * 1.06 + 0.3, 34.8], paint: edge },
          { at: [x, hem, 0], r: [far * 1.07, 35.2], paint: edge },
        ],
        18,
        c,
        {
          caps: [0.5, false],
          shape: (a, j) => 1 + 0.007 * j * Math.sin(a * (m.fine ? 9 : 4)),
          wave: (j) => (j > 4 ? 0.25 : 0),
        },
      );
    m.on(M.body, () => {
      bell(-37, 43, 152, 62);
      bell(28, 34, 149, 64);
    });
    m.loft(
      [
        { at: [30, 126, 0], r: [31, 21], bone: M.body },
        { at: [46, 143, 0], r: [26, 17.5], bone: [M.neck, M.body, 0.5] },
        { at: [61, 161, 0], r: [20, 13.5], bone: M.neck },
        { at: [80, 185, 0], r: [14.5, 10.5], bone: [M.neck, M.head, 0.5] },
      ],
      10,
      c,
    );
    m.on(M.head, () =>
      m.loft(
        [
          { at: [80, 186, 0], r: [13.5, 9.6] },
          { at: [98, 177, 0], r: [10.6, 8] },
        ],
        8,
        c,
      ),
    );
  },
  /** Steel on the horse's head and breast. */
  steel: (m) => {
    m.on(M.head, () =>
      m.loft(
        [
          { at: [88, 192, 0], r: [8, 8.2] },
          { at: [99, 178, 0], r: [9, 8] },
          { at: [113, 163, 0], r: [7.4, 6.2] },
        ],
        8,
        POLISH,
        { arc: [-1.7, 1.7], front: [0.6, 0.8, 0] },
      ),
    );
    m.on(M.body, () =>
      m.loft(
        [
          { at: [43, 90, 0], r: [15, 26] },
          { at: [44, 112, 0], r: [18, 29] },
          { at: [40, 134, 0], r: [14, 22] },
        ],
        10,
        POLISH,
        { arc: [-1.35, 1.35] },
      ),
    );
  },
};

export const COMMON: GearSet = { heads, beards, shields, weapons, pieces, harness };
export { skin, WOOL };
