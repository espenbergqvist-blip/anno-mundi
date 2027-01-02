/**
 * Bodies of soldiers and their animals (January 2027): people of natural proportions with joints
 * that bend, the clothes of `dress.ts` cut on them, horses, camels and elephants. `castModel` joins
 * body, dress and gear into one look for the crowd (`crowd.ts`). Centimetres; see `sculpt.ts`.
 */
import type { RGB } from './geometry.ts';
import type { Model } from './crowd.ts';
import {
  dressOf,
  gear,
  HELD,
  outfitOf,
  type Garment,
  type GearSet,
  type LookName,
  type MountDress,
  type Outfit,
  type Weapon,
  type Wearer,
} from './dress.ts';
import {
  CM,
  coat,
  contrast,
  darker,
  LEATHER,
  mane,
  paint,
  realm,
  Sculpt,
  skin,
  smooth,
  WOOD,
  type Bone,
  type P3,
  type Paint,
  type Ring,
} from './sculpt.ts';
import {
  B,
  bareHanded,
  BEASTS,
  M,
  poseMan,
  poses,
  type BeastName,
  type ManPose,
  type Stance,
} from './skeleton.ts';

// ---- people ----

/** Head, neck and face. Hair and hats are gear. */
function head(m: Sculpt): void {
  const c = skin();
  m.loft(
    [
      { at: [-0.5, 143, 0], r: [6.6, 7.4], bone: B.chest, ao: 0.8 },
      { at: [0, 150, 0], r: [5.7, 5.8], bone: [B.chest, B.head, 0.5], ao: 0.72 },
      { at: [0.6, 155, 0], r: [5.7, 5.7], bone: B.head, ao: 0.7 },
    ],
    8,
    c,
  );
  m.on(B.head, () => {
    m.loft(
      [
        { at: [3.6, 152.2, 0], r: [4.6, 3.8], ao: 0.85 },
        { at: [2.5, 155.6, 0], r: [7.2, 5.9] },
        { at: [1.2, 160, 0], r: [8.9, 7.1] },
        { at: [0.6, 165, 0], r: [9.3, 7.6] },
        { at: [0.3, 170, 0], r: [8.9, 7.2] },
        { at: [0.1, 173.6, 0], r: [6.2, 5.2] },
      ],
      12,
      c,
      {
        caps: [0.8, 1.2],
        // Cheeks and brow: the sides of the face go flat, the eyes lie a little back.
        shape: (a, j) => {
          const f = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
          return j === 3 && f > 0.2 && f < 0.75 ? 0.955 : 1;
        },
      },
    );
    if (!m.middling) return;
    // The nose; near by brows, eyes, lips and ears.
    m.loft(
      [
        { at: [9.6, 166.4, 0], r: [0.9, 0.9] },
        { at: [11.9, 160.9, 0], r: [1.5, 1.7] },
        { at: [10, 159.6, 0], r: [0.8, 1.5] },
      ],
      5,
      c,
      { caps: [0, 0.3] },
    );
    if (!m.fine) return;
    for (const s of [-1, 1]) {
      m.blob([8.75, 164.7, s * 3.2], [0.6, 0.6, 1.1], paint([62, 46, 38], 'plain'), 6, 4);
      m.placed([9.2, 166.9, s * 3.3], [0, s * 0.35, 0], () =>
        m.block([-0.5, -0.5, -1.9], [0.7, 0.4, 1.9], paint([190, 180, 170], 'hair', 'hair')),
      );
      m.blob([0.2, 162.6, s * 7.6], [1.7, 2.9, 1], skin(0.94), 6, 4);
    }
    m.block([9.2, 156.6, -2.2], [10.1, 157.5, 2.2], skin(0.72));
  });
}

interface Cut {
  paint: Paint;
  /** Centimetres off the body. */
  off: number;
}
const SIDES = [
  [1, B.armR, B.foreR, B.handR, B.thighR, B.shinR, B.footR],
  [-1, B.armL, B.foreL, B.handL, B.thighL, B.shinL, B.footL],
] as const;

/** An arm from the shoulder to `to` (0 shoulder, 1 elbow, 2 wrist), bare or in a sleeve. */
function arm(m: Sculpt, side: 0 | 1, c: Cut, to: number, wide: number): void {
  const [s, a, f] = SIDES[side];
  const o = c.off;
  const at = (x: number, y: number, z: number): P3 => [x, y, z * s];
  const rings: Ring[] = [
    { at: at(0, 146, 12.5), r: [5.6 + o, 4.4 + o * 0.6], bone: [B.chest, a, 0.8] },
    { at: at(0, 142, 17.6), r: [6.7 + o, 5 + o * 0.8], bone: [B.chest, a, 0.35] },
    { at: at(-0.6, 134, 20.2), r: [6.1 + o, 5.2 + o], bone: a },
    { at: at(-1.4, 122, 22.2), r: [5.1 + o * 1.2, 4.7 + o * 1.2], bone: a },
  ];
  if (to >= 1)
    rings.push(
      { at: at(-2, 115, 23.5), r: [4.9 + o * 1.3, 4.5 + o * 1.3], bone: [a, f, 0.5], ao: 0.88 },
      { at: at(-1.2, 107, 24.6), r: [4.8 + o * 1.3 + wide * 1.6, 4.4 + o * 1.3 + wide], bone: f },
    );
  if (to >= 2)
    rings.push({
      at: at(0.8, 90.5, 26.8),
      r: [3.4 + o + wide * 4, 2.9 + o + wide * 2.4],
      bone: f,
      ao: 0.95,
    });
  m.loft(rings, 8, c.paint, { caps: [0.5, 0] });
}
/** A closed hand, as it holds something. */
function hand(m: Sculpt, side: 0 | 1, c: Paint): void {
  const [s, , f, h] = SIDES[side];
  m.loft(
    [
      { at: [0.9, 91, 26.8 * s], r: [3, 2.2], bone: f },
      { at: [1.4, 86.5, 27.3 * s], r: [4.2, 2.6], bone: h },
      { at: [1.9, 82, 27.5 * s], r: [4.3, 3.2], bone: h },
      { at: [1.9, 78.5, 27 * s], r: [3.4, 2.6], bone: h },
    ],
    7,
    c,
    { caps: [false, 0.8] },
  );
  if (m.fine) m.on(h, () => m.bar([4.6, 86, 25.6 * s], [5.2, 80.6, 24.6 * s], 1.3, 1, c, 5));
}

function leg(m: Sculpt, side: 0 | 1, o: Outfit): void {
  const [s, , , , t, sh, f] = SIDES[side];
  const { paint: c, cut } = o.legs;
  const k = cut === 'loose' ? 1 : 0;
  const boots = o.feet === 'boots' || o.feet === 'plate';
  const shoe =
    o.feet === 'plate'
      ? paint([150, 154, 160], 'iron')
      : o.feet === 'bare'
        ? skin(0.92)
        : darker(LEATHER, 0.8);
  const at = (x: number, y: number, z: number): P3 => [x, y, z * s];
  const shin: Paint = boots ? shoe : c;
  m.loft(
    [
      { at: at(-0.5, 95, 7.5), r: [10.6, 8.6], bone: [B.hips, t, 0.7] },
      { at: at(0, 84, 9), r: [9.6 + k * 2, 8.4 + k * 2], bone: t },
      { at: at(0.6, 66, 9.3), r: [7.7 + k * 2.6, 7 + k * 2.6], bone: t },
      { at: at(1, 53, 9.5), r: [5.9 + k * 2.8, 5.5 + k * 2.8], bone: [t, sh, 0.75] },
      {
        at: at(0.9, 46, 9.5),
        r: [5.7 + k * 2.6, 5.3 + k * 2.6],
        bone: [t, sh, 0.25],
        paint: boots && !k ? shin : c,
      },
      {
        at: at(-1.2, 36, 9.7),
        r: [6.1 + k * 1.8 + (boots ? 0.5 : 0), 5.5 + k * 1.6 + (boots ? 0.5 : 0)],
        bone: sh,
        paint: shin,
      },
      {
        at: at(-1.2, 22, 9.9),
        r: [4.5 + k * 1.2 + (boots ? 0.7 : 0), 4.2 + k * 1.1 + (boots ? 0.7 : 0)],
        bone: sh,
        paint: shin,
      },
      {
        at: at(-1, 9.5, 10),
        r: [3.9 + (boots ? 0.8 : 0), 3.6 + (boots ? 0.8 : 0)],
        bone: [sh, f, 0.5],
        paint: shin,
      },
    ],
    8,
    c,
  );
  m.on(f, () =>
    m.loft(
      [
        { at: at(-6, 4.2, 10), r: [3.6, 3.2] },
        { at: at(-1, 5.2, 10), r: [5.2, 3.9] },
        { at: at(6, 4, 10.4), r: [4, 4.4] },
        { at: at(13, 2.9, 11), r: [2.8, 4.3] },
        { at: at(18, 2.3, 11), r: [1.9, 2.6] },
      ],
      7,
      shoe,
      { caps: [1, 1.2], front: [0, 1, 0] },
    ),
  );
}

/** Skirts go with the nearer leg, the more the lower they hang. */
const skirtBone =
  (top: number, share: number, over = 34) =>
  (p: P3): Bone => {
    const down = smooth(top, top - over, p[1]);
    const w = down * share * smooth(0, 7, Math.abs(p[2]));
    return [p[2] > 0 ? B.thighR : B.thighL, B.hips, w];
  };

function garment(m: Sculpt, g: Garment, off: number, from: number, riding: boolean): void {
  const flare = g.flare ?? 1;
  const belt = g.belt;
  if (!g.waist) {
    const o = off;
    m.loft(
      [
        { at: [-0.2, 150.5, 0], r: [6.6 + o * 0.5, 7.2 + o * 0.5], bone: B.chest, ao: 0.85 },
        { at: [-0.4, 146.5, 0], r: [8.8 + o, 13.4 + o], bone: B.chest },
        { at: [-0.3, 140.5, 0], r: [11 + o, 18.4 + o * 0.7], bone: B.chest },
        { at: [0.3, 130, 0], r: [12.2 + o, 17.6 + o], bone: B.chest },
        { at: [0.3, 119, 0], r: [11.4 + o, 15.6 + o], bone: [B.chest, B.hips, 0.8] },
        {
          at: [0.2, 108, 0],
          r: [10.5 + o, 14.2 + o],
          bone: [B.hips, B.chest, 0.65],
          ao: belt ? 0.8 : 1,
        },
      ],
      14,
      g.paint,
      { caps: [0, false] },
    );
  }
  // From the waist down, over the legs.
  if (g.hem < 104) {
    const n = m.fine ? 4 : 2;
    const top = Math.min(109, from);
    const rings: Ring[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const y = top + (g.hem - top) * t;
      const d = (109 - y) / 60;
      const hip = smooth(0, 0.3, d);
      rings.push({
        at: [0.2, y, 0],
        r: [
          10.5 + off + hip * (riding ? 4 : 2.4) + d * 5.5 * flare,
          14.2 + off + hip * (riding ? 4.4 : 3.2) + d * 4.5 * flare,
        ],
        ao: 1 - 0.1 * t,
        ...(g.border && i === n ? { paint: g.border } : {}),
      });
    }
    if (g.border && m.middling) {
      // A band of its own at the hem.
      const last = rings[n]!;
      const r = last.r as [number, number];
      rings.splice(
        n,
        1,
        { ...last, at: [0.2, g.hem + 5, 0], r: [r[0] - 0.5, r[1] - 0.4], paint: g.paint },
        { ...last, at: [0.2, g.hem + 4.9, 0], r: [r[0] - 0.4, r[1] - 0.3] },
        last,
      );
    }
    const bones = riding ? skirtBone(101, 1, 15) : skirtBone(100, 0.72);
    m.loft(rings, 16, g.paint, {
      bones,
      // Folds, deeper towards the hem.
      shape: (a, j) =>
        1 + (m.fine ? 0.045 : 0.03) * (j / rings.length) * flare * Math.sin(a * (m.fine ? 7 : 4)),
      ...(g.open ? { arc: [0.12, Math.PI * 2 - 0.12] as const } : {}),
    });
  }
  if (belt && m.middling)
    m.loft(
      [
        { at: [0.2, 104.5, 0], r: [11.6 + off, 15.3 + off] },
        { at: [0.2, 109.5, 0], r: [11.3 + off, 15 + off] },
      ],
      14,
      belt,
      { bones: () => [B.hips, B.chest, 0.65] },
    );
}

const call = (m: Sculpt, kind: keyof GearSet, name: string, who: Wearer) =>
  gear(kind, name)?.(m, who);

/** A person in this outfit, standing as modelled; movement and pose come from the bones. */
export function man(m: Sculpt, who: Wearer, weapon: Weapon | null, weaponName?: string): void {
  const o = who.outfit;
  head(m);
  // What lies wholly under another garment is not made.
  const seen = o.layers.map((g, i) => {
    const outer = o.layers.slice(i + 1).filter((x) => !x.waist);
    const hem = Math.min(109, ...o.layers.slice(i + 1).map((x) => x.hem));
    return {
      g,
      covered: outer.length > 0,
      hem,
      sleeve: !outer.some((x) => x.sleeve === 'long' || x.sleeve === 'wide'),
    };
  });
  let off = 0;
  const arms: { to: number; cut: Cut; wide: number }[] = [];
  let breast = false;
  for (const { g, covered, hem, sleeve } of seen) {
    off += g.thick ?? 0.8;
    if (!covered || g.hem < hem - 2)
      garment(m, covered ? { ...g, waist: true } : g, off, covered ? hem + 6 : 109, who.riding);
    if (!g.waist) breast = true;
    if (!g.waist && sleeve && g.sleeve !== 'none')
      arms.push({
        to: g.sleeve === 'half' ? 1 : 2,
        cut: {
          paint: g.sleevePaint ?? g.paint,
          off: 0.4 + (g.thick ?? 0.8) * 0.6 + arms.length * 0.5,
        },
        wide: g.sleeve === 'wide' ? 1 : 0,
      });
  }
  if (!breast) garment(m, { paint: skin(), hem: 104, sleeve: 'none' }, 0, 109, false);
  for (const side of [0, 1] as const) {
    if (!arms.some((a) => a.to === 2)) arm(m, side, { paint: skin(), off: 0 }, 2, 0);
    for (const a of arms) arm(m, side, a.cut, a.to, a.wide);
    hand(m, side, o.feet === 'plate' ? paint([150, 154, 160], 'iron') : skin());
    leg(m, side, o);
  }
  o.heads.forEach((h, i) => m.choice(0, i, o.heads.length, () => call(m, 'heads', h, who)));
  const beards = o.beards ?? ['none'];
  beards.forEach((h, i) => m.choice(1, i, beards.length, () => call(m, 'beards', h, who)));
  for (const p of o.over ?? []) call(m, 'pieces', p, who);
  if (weapon) {
    call(m, 'weapons', weaponName ?? weapon, who);
    if (o.shield && HELD[weapon].shield) call(m, 'shields', o.shield, who);
  }
}

// ---- beasts ----

interface LegShape {
  /** Rings down the leg: place, size, and how much belongs to the bone above. */
  rings: readonly (readonly [
    x: number,
    y: number,
    deep: number,
    wide: number,
    bone: 0 | 1 | 2 | 3 | 4 | 5,
  ])[];
  hoof: number;
  toe: Paint;
}
function beastLeg(m: Sculpt, k: number, z: number, l: LegShape, c: Paint): void {
  const b = M.legs[k]!;
  const s = k % 2 ? -1 : 1;
  const bones: Bone[] = [[M.body, b, 0.6], b, [b, b + 1, 0.5], b + 1, [b + 1, b + 2, 0.5], b + 2];
  m.loft(
    l.rings.map(([x, y, d, w, j], i): Ring => ({
      at: [x, y, s * z * (i ? 1 : 0.8)],
      r: [d, w],
      bone: bones[j]!,
      ...(j > 2 ? { paint: darker(c, 0.72) } : {}),
      ao: i ? 1 : 0.85,
    })),
    8,
    c,
  );
  const [x] = l.rings[l.rings.length - 1]!;
  m.on(b + 2, () =>
    m.loft(
      [
        { at: [x + 1, 9, s * z], r: [l.hoof * 0.8, l.hoof * 0.72] },
        { at: [x + 2.6, 0.2, s * z], r: [l.hoof * 1.12, l.hoof] },
      ],
      8,
      l.toe,
      { caps: [false, 0] },
    ),
  );
}
const HOOF = paint([58, 48, 40], 'hide');
const FORE: LegShape = {
  hoof: 5.6,
  toe: HOOF,
  rings: [
    [39, 116, 14, 9, 0],
    [40, 96, 10.5, 7.6, 1],
    [41.5, 72, 6.6, 5.2, 1],
    [41.5, 54, 5, 4.4, 2],
    [40.6, 46, 4.5, 4, 2],
    [39.2, 32, 3.3, 2.9, 3],
    [38, 16, 4, 3.5, 4],
    [39.5, 8, 4, 3.6, 5],
  ],
};
const HIND: LegShape = {
  hoof: 5.6,
  toe: HOOF,
  rings: [
    [-50, 122, 20, 11, 0],
    [-49, 102, 15.5, 9.6, 1],
    [-54, 80, 9.6, 6.6, 1],
    [-61.5, 62, 6.4, 4.8, 2],
    [-62.5, 54, 5.4, 4.4, 2],
    [-60, 34, 3.7, 3.1, 3],
    [-57, 16, 4.2, 3.6, 4],
    [-55, 8, 4, 3.6, 5],
  ],
};

/** The middle of the neck from the shoulders to the poll: place, depth, width, how much is the neck's own. */
const NECK = [
  [32, 128, 27, 16, 0],
  [46, 143, 22.5, 13.5, 0.5],
  [60, 160, 17, 10.4, 1],
  [71, 176, 13, 8.4, 1],
  [80, 188, 10.4, 7.4, 0.4],
] as const;
/** `clad`: in cloth to the ears, which hides the mane. */
function horse(m: Sculpt, d: MountDress, clad: boolean): void {
  const c = coat();
  const k = d.stout ?? 1;
  m.on(M.body, () =>
    m.loft(
      (
        [
          [-73, 131, 9, 8],
          [-66, 127, 20, 18],
          [-52, 124, 26.5, 26],
          [-34, 122, 26.5, 27],
          [-10, 119, 27, 28],
          [14, 119, 28, 27],
          [34, 121, 28.5, 23.5],
          [48, 121, 24, 19],
          [57, 121, 14, 12],
        ] as const
      ).map(([x, y, h, w]): Ring => ({ at: [x, y, 0], r: [h * (0.5 + k / 2), w * k], ao: 1 })),
      12,
      c,
      {
        caps: [2, 3],
        front: [0, 1, 0],
        // The belly is rounder than the back, which has a spine.
        shape: (a) => 1 - 0.05 * Math.max(0, Math.cos(a)) * Math.abs(Math.sin(a * 2)),
      },
    ),
  );
  m.on(M.neck, () =>
    m.loft(
      [
        { at: [32, 128, 0], r: [27, 16 * k], bone: M.body },
        { at: [46, 143, 0], r: [22.5, 13.5 * k], bone: [M.neck, M.body, 0.5] },
        { at: [60, 160, 0], r: [17, 10.4 * k], bone: M.neck },
        { at: [71, 176, 0], r: [13, 8.4 * k], bone: M.neck },
        { at: [80, 188, 0], r: [10.4, 7.4], bone: [M.neck, M.head, 0.4] },
      ],
      10,
      c,
    ),
  );
  m.on(M.head, () => {
    m.loft(
      [
        { at: [75, 194, 0], r: [6, 5.6] },
        { at: [83, 187, 0], r: [11.5, 7.8] },
        { at: [91, 178.5, 0], r: [12.4, 7.6] },
        { at: [101, 168.5, 0], r: [9, 6.2] },
        { at: [109.5, 160, 0], r: [7.8, 5.6], paint: darker(c, 0.8) },
        { at: [115, 154.5, 0], r: [7.2, 5.6], paint: darker(c, 0.58) },
      ],
      10,
      c,
      { caps: [2, 1.5] },
    );
    if (m.middling)
      for (const s of [-1, 1])
        m.loft(
          [
            { at: [76, 196, s * 4], r: [1.6, 2.6] },
            { at: [77.5, 203, s * 4.8], r: [1.4, 2.4] },
            { at: [79, 211, s * 4.6], r: 0.3 },
          ],
          5,
          c,
          { caps: [0, 0] },
        );
    if (m.fine)
      for (const s of [-1, 1]) {
        m.blob([93, 183.5, s * 6.6], [1.7, 1.6, 1], paint([26, 20, 18], 'plain'), 6, 4);
        m.blob([117.5, 157, s * 3.9], [1.3, 1.3, 1], paint([40, 30, 28], 'plain'), 5, 3);
      }
  });
  // Mane, forelock and tail.
  const n = m.fine ? 7 : 3;
  const h = mane();
  if (!clad)
    m.sheet(n, 2, (i, j) => {
      // Along the crest of the neck, from its rings, falling to the right.
      // (Lower down the crest lies within the withers.)
      const s = 0.72 + (i / n) * 3.24;
      const q = Math.min(3, Math.floor(s));
      const [p0, p1] = [NECK[q]!, NECK[q + 1]!];
      const f = s - q;
      const mix = (k: 0 | 1 | 2 | 3 | 4) => p0[k] + (p1[k] - p0[k]) * f;
      const a = [-0.22, 0.42, 0.72 + 0.4 * Math.min(1, (i / n) * 2.2)][j]!;
      const d = Math.cos(a) * (mix(2) + 2.4);
      const neck = mix(4);
      return {
        p: [mix(0) - d * 0.75, mix(1) + d * 0.66, Math.sin(a) * (mix(3) * k + 2.4)],
        u: i * 8,
        v: j * 8,
        paint: h,
        bone: q < 2 ? [M.neck, M.body, neck] : [M.neck, M.head, neck],
        ao: j === 2 ? 0.8 : 1,
      };
    });
  m.on(M.tail, () =>
    m.loft(
      [
        { at: [-70, 140, 0], r: 3.2, bone: M.body },
        { at: [-79, 131, 0], r: 4.2 },
        { at: [-84, 106, 0], r: [5.4, 5.6] },
        { at: [-84, 78, 0], r: [4.6, 4.6] },
        { at: [-82, 58, 0], r: [1.6, 1.6] },
      ],
      7,
      h,
      { caps: [0, 1], wave: (j) => j * 0.1 },
    ),
  );
  for (const i of [0, 1, 2, 3]) beastLeg(m, i, i < 2 ? 13.5 * k : 15 * k, i < 2 ? FORE : HIND, c);
}

function camel(m: Sculpt): void {
  const c = paint([178, 142, 98], 'hide', 'cloth');
  const wool = darker(paint([178, 142, 98], 'hair', 'cloth'), 0.74);
  m.on(M.body, () =>
    m.loft(
      (
        [
          [-68, 158, 9, 8],
          [-58, 155, 21, 18],
          [-38, 153, 26, 24],
          [-10, 149, 29, 26],
          [18, 147, 30, 26],
          [40, 148, 26, 21],
          [54, 148, 14, 12],
        ] as const
      ).map(([x, y, h, w]): Ring => ({ at: [x, y, 0], r: [h, w] })),
      12,
      c,
      { caps: [2, 3], front: [0, 1, 0] },
    ),
  );
  m.on(M.body, () => m.blob([-8, 180, 0], [26, 25, 14], wool, 10, 6));
  m.loft(
    [
      { at: [34, 142, 0], r: [22, 15], bone: M.body },
      { at: [52, 132, 0], r: [16.5, 11], bone: [M.neck, M.body, 0.4], paint: wool },
      { at: [68, 133, 0], r: [13.5, 9], bone: M.neck, paint: wool },
      { at: [80, 147, 0], r: [11.5, 7.8], bone: M.neck, paint: wool },
      { at: [87, 170, 0], r: [9.4, 6.8], bone: M.neck },
      { at: [90, 196, 0], r: [7.8, 6.2], bone: M.neck },
      { at: [93, 215, 0], r: [7.6, 6.4], bone: [M.neck, M.head, 0.4] },
    ],
    10,
    c,
    { front: [-0.5, 1, 0] },
  );
  // Its saddle: a cloth over the back in the owner's colour, and the pad the rider sits on.
  m.on(M.body, () => {
    const n = m.fine ? 8 : 5;
    m.sheet(n, 3, (i, j) => {
      const a = ((i / n) * 2 - 1) * 1.5;
      const x = -36 + j * 19;
      return {
        p: [
          x,
          154 + Math.cos(a) * 33 + (j === 1 || j === 2 ? 14 * Math.cos(a) ** 4 : 0),
          Math.sin(a) * 30,
        ],
        u: a * 30,
        v: x,
        paint: i === 0 || i === n ? contrast() : realm(),
      };
    });
  });
  // A halter and its rope.
  if (m.middling) {
    m.on(M.head, () => m.bar([113, 226, 0], [115, 210, 0], 7.2, 6.4, darker(LEATHER, 0.9), 8));
    m.loft(
      [
        { at: [116, 212, 5], r: 0.9, bone: M.head },
        { at: [84, 176, 10], r: 0.9, bone: M.neck },
        { at: [30, 186, 9], r: 0.9, bone: M.body },
      ],
      4,
      darker(LEATHER, 0.7),
    );
  }
  m.on(M.head, () => {
    m.loft(
      [
        { at: [88, 223, 0], r: [6, 5.6] },
        { at: [98, 223.5, 0], r: [9, 7] },
        { at: [112, 219, 0], r: [7, 5.4] },
        { at: [124, 213.5, 0], r: [6.4, 5.2] },
        { at: [129, 211, 0], r: [4.4, 4.2], paint: darker(c, 0.72) },
      ],
      8,
      c,
      { caps: [2, 1.5] },
    );
    if (m.middling)
      for (const s of [-1, 1])
        m.leaf(
          [
            [88, 227, s * 3],
            [93, 228, s * 7],
            [90, 237, s * 7],
          ],
          c,
        );
    if (m.fine)
      for (const s of [-1, 1])
        m.blob([102, 227, s * 6.2], [1.6, 1.5, 1], paint([26, 20, 18], 'plain'), 6, 4);
  });
  m.on(M.tail, () => m.bar([-66, 160, 0], [-76, 112, 0], 2.6, 2.2, darker(c, 0.7), 5));
  const toe = darker(c, 0.6);
  const fore: LegShape = {
    hoof: 7.4,
    toe,
    rings: [
      [41, 144, 13, 9, 0],
      [42, 126, 10, 7.6, 1],
      [44, 94, 6.6, 5.4, 1],
      [44.5, 74, 6.4, 5.8, 2],
      [43.6, 64, 5, 4.6, 2],
      [42, 38, 4, 3.6, 3],
      [41, 16, 4.6, 4, 4],
      [42, 8, 4.4, 4.2, 5],
    ],
  };
  const hind: LegShape = {
    hoof: 7.4,
    toe,
    rings: [
      [-48, 152, 18, 11, 0],
      [-47, 130, 13, 8.6, 1],
      [-54, 98, 8, 6.4, 1],
      [-60, 80, 6.4, 5.4, 2],
      [-59.5, 70, 5.2, 4.8, 2],
      [-56, 40, 4.2, 3.8, 3],
      [-53, 16, 4.6, 4, 4],
      [-52, 8, 4.4, 4.2, 5],
    ],
  };
  for (const i of [0, 1, 2, 3]) beastLeg(m, i, 14.5, i < 2 ? fore : hind, c);
}

/** `bare`: no harness has been made for it, so it gets a plain cloth and frame. */
function elephant(m: Sculpt, bare: boolean): void {
  const c = paint([110, 103, 97], 'creased', 'cloth');
  m.on(M.body, () =>
    m.loft(
      (
        [
          [-136, 196, 18, 16],
          [-124, 192, 42, 36],
          [-96, 190, 56, 52],
          [-50, 190, 61, 60],
          [0, 188, 62, 60],
          [45, 190, 58, 52],
          [78, 196, 46, 40],
          [94, 202, 30, 26],
        ] as const
      ).map(([x, y, h, w]): Ring => ({ at: [x, y, 0], r: [h, w] })),
      14,
      c,
      { caps: [4, 4], front: [0, 1, 0] },
    ),
  );
  m.on(M.head, () => {
    m.loft(
      [
        { at: [84, 212, 0], r: [34, 28] },
        { at: [104, 222, 0], r: [40, 33] },
        { at: [126, 222, 0], r: [38, 31] },
        { at: [146, 212, 0], r: [27, 22] },
        { at: [158, 202, 0], r: [17, 15] },
      ],
      12,
      c,
      {
        caps: [4, 2],
        front: [0, 1, 0],
        shape: (a, j) =>
          1 +
          (j === 1 || j === 2 ? 0.07 * Math.max(0, Math.cos(a)) * Math.abs(Math.sin(a)) * 2 : 0),
      },
    );
    for (const s of [-1, 1]) {
      // Ears, thin and hanging, and the tusks.
      const n = m.fine ? 6 : 3;
      m.sheet(n, 2, (i, j) => {
        const a = (i / n) * Math.PI * 1.15 - 0.5;
        const r = [6, 32, 44][j]!;
        return {
          p: [
            104 - Math.cos(a) * r * 0.25 - Math.sin(a) * r * 0.72,
            224 + Math.cos(a) * r * 0.72 - 12 * (j / 2),
            s * (33 + j * 7),
          ],
          u: a * 30,
          v: r,
          paint: darker(c, j === 2 ? 1.12 : 0.92),
          wave: j * 0.15,
        };
      });
      m.bar([146, 186, s * 15], [172, 162, s * 19], 4, 3, paint([222, 212, 186], 'plain'), 6);
      m.bar([172, 162, s * 19], [192, 164, s * 20], 3, 0.8, paint([222, 212, 186], 'plain'), 6);
      if (m.fine) m.blob([138, 220, s * 24], [2.4, 2.4, 1.4], paint([26, 20, 18], 'plain'), 6, 4);
    }
  });
  m.loft(
    [
      { at: [150, 210, 0], r: [16, 15], bone: M.head },
      { at: [164, 186, 0], r: [13, 12.5], bone: [M.head, M.trunk, 0.5] },
      { at: [171, 150, 0], r: [10.5, 10], bone: M.trunk },
      { at: [174, 112, 0], r: [8.4, 8], bone: [M.trunk, M.trunkEnd, 0.5] },
      { at: [176, 72, 0], r: [6.6, 6.4], bone: M.trunkEnd },
      { at: [184, 46, 0], r: [5.4, 5.2], bone: M.trunkEnd },
      { at: [194, 44, 0], r: [4.6, 4.4], bone: M.trunkEnd },
    ],
    9,
    c,
    { caps: [false, 0.5] },
  );
  m.on(M.tail, () => m.bar([-134, 214, 0], [-142, 120, 0], 4, 2.4, c, 5));
  const toe = darker(c, 0.85);
  const fore: LegShape = {
    hoof: 20,
    toe,
    rings: [
      [62, 184, 34, 20, 0],
      [66, 150, 24, 21, 1],
      [68, 108, 19, 18, 1],
      [68, 88, 18, 17.5, 2],
      [67, 76, 17, 17, 2],
      [66, 42, 16, 16, 3],
      [66, 20, 17, 17, 4],
      [66, 9, 18, 18, 5],
    ],
  };
  const hind: LegShape = {
    hoof: 19,
    toe,
    rings: [
      [-88, 186, 38, 22, 0],
      [-84, 152, 27, 22, 1],
      [-79, 108, 20, 18, 1],
      [-78, 88, 18, 17, 2],
      [-79, 76, 16.5, 16, 2],
      [-83, 42, 15.5, 15, 3],
      [-84, 20, 16.5, 16, 4],
      [-84, 9, 17.5, 17, 5],
    ],
  };
  for (const i of [0, 1, 2, 3]) beastLeg(m, i, 38, i < 2 ? fore : hind, c);
  if (!bare) return;
  // The cloth, a low open frame on a pad, and the girth.
  m.on(M.body, () => {
    const n = m.fine ? 10 : 6;
    m.sheet(n, 4, (i, j) => {
      const a = ((i / n) * 2 - 1) * 1.75;
      const x = -74 + j * 29;
      const edge = i === 0 || i === n || j === 0 || j === 4;
      return {
        p: [x, 190 + Math.cos(a) * 65, Math.sin(a) * 64],
        u: a * 60,
        v: x,
        paint: edge ? paint([196, 156, 72], 'cloth') : realm(),
      };
    });
    m.block([-58, 252, -30], [18, 259, 30], darker(WOOD, 0.8));
    for (const [x, z] of [
      [-57, -29],
      [-57, 29],
      [17, -29],
      [17, 29],
    ] as const)
      m.bar([x, 256, z], [x, 288, z], 2.2, 2.2, WOOD, 5);
    for (const z of [-29, 29]) m.bar([-57, 286, z], [17, 286, z], 2, 2, WOOD, 5);
    for (const x of [-57, 17]) m.bar([x, 286, -29], [x, 286, 29], 2, 2, WOOD, 5);
    for (const z of [-29.5, 29.5]) m.block([-56, 262, z - 0.6], [16, 278, z + 0.6], realm());
  });
}

/** A counterweight engine at rest, its long arm drawn down behind. */
function engine(m: Sculpt): void {
  m.on(M.body, () => {
    const b = (a: P3, c: P3, r: number, p: Paint = WOOD) => m.bar(a, c, r, r, p, 6);
    for (const z of [-54, 54]) {
      b([-108, 9, z], [122, 9, z], 8.5);
      b([-78, 12, z], [0, 206, z * 0.72], 7);
      b([88, 12, z], [0, 206, z * 0.72], 7);
      b([-42, 102, z * 0.86], [46, 102, z * 0.86], 5);
    }
    for (const x of [-96, 10, 108]) b([x, 9, -66], [x, 9, 66], 7.5);
    b([0, 206, -52], [0, 206, 52], 6, darker(LEATHER, 0.6));
    m.bar([72, 258, 0], [-194, 68, 0], 10.5, 5.5, darker(WOOD, 1.1), 7);
    m.block([42, 150, -32], [102, 212, 32], darker(WOOD, 0.8));
    for (const z of [-34, 34])
      m.block([40, 166, z - 1], [104, 172, z + 1], paint([92, 92, 96], 'iron'));
    b([72, 258, -8], [72, 212, 0], 4, darker(LEATHER, 0.6));
    b([-194, 68, 0], [-100, 24, 0], 1.8, paint([176, 160, 128], 'plain'));
    m.blob([-94, 24, 0], [13, 13, 13], paint([136, 130, 120], 'plain'), 8, 5);
  });
}

// ---- casting ----

/** The kind of figure, as `ArmyMarker.kinds` names them. */
export type Troop =
  'spear' | 'infantry' | 'archer' | 'cavalry' | 'horseArcher' | 'camel' | 'elephant' | 'siege';
/** Who a figure is: everything that decides its shape. */
export interface Cast {
  kind: Troop;
  group: string;
  culture?: string | undefined;
  period: number;
  look: LookName;
  weapon: Weapon;
  /** Carries the standard: both hands on its pole. */
  bearer?: boolean;
}
/** What a kind of troop has in hand when the map knows no better. */
export const DEFAULT_WEAPON: Readonly<Record<Troop, Weapon>> = {
  spear: 'spear',
  infantry: 'sword',
  archer: 'bow',
  cavalry: 'lance',
  horseArcher: 'bow',
  camel: 'spear',
  elephant: 'bow',
  siege: 'tool',
};
const MOUNTED: Readonly<Partial<Record<Troop, BeastName>>> = {
  cavalry: 'horse',
  horseArcher: 'horse',
  camel: 'camel',
  elephant: 'elephant',
  siege: 'engine',
};
const models = new Map<string, Model>();
/** The look shared by all who are cast alike. */
export function castModel(c: Cast): Model {
  const d = dressOf(c.group, c.culture);
  const own = c.culture && d !== dressOf(c.group) ? c.culture : '';
  const key = [c.kind, c.group, own, c.period, c.look, c.weapon, c.bearer ? 'b' : ''].join('|');
  const had = models.get(key);
  if (had) return had;
  const beast = MOUNTED[c.kind] ?? null;
  const riding = beast === 'horse' || beast === 'camel';
  const outfit = outfitOf(d, c.period, c.look, riding);
  const mount = beast ? d.mounts[beast] : null;
  const who: Wearer = { group: c.group, outfit, riding, mount, beast };
  const held = HELD[c.weapon];
  const shielded = held.shield && !!outfit.shield;
  const stance: Stance = c.bearer
    ? 'bearer'
    : riding
      ? held.ride
      : shielded
        ? held.foot
        : bareHanded(held.foot);
  const size = mount?.size ?? 1;
  const model: Model = {
    key,
    seat: beast ? [BEASTS[beast].seat[0], BEASTS[beast].seat[1], size] : [0, 0, 0],
    ...(beast ? { stride: BEASTS[beast].size * size } : {}),
    ...(c.bearer ? { bearer: true } : {}),
    lines: (a, b) => [
      // (Whoever stands on an elephant's back does not walk there.)
      poses.line(stance, beast && !riding ? 'stand0' : a),
      beast ? poses.line(beast, b) : 0,
    ],
    make: (detail) => {
      const m = new Sculpt(detail);
      if (beast === 'engine') engine(m);
      else {
        if (beast === 'horse') horse(m, mount!, !!outfit.harness?.includes('caparison'));
        if (beast === 'camel') camel(m);
        if (beast === 'elephant') {
          const worn = outfit.harness ?? mount?.harness ?? [];
          elephant(m, !worn.length);
          // The driver on its neck.
          const sits = poseMan({
            hips: [0, 96, 0],
            hands: [
              { at: [26, 112, 14], up: [0.3, 1, 0], edge: [1, 0, 0] },
              { at: [20, 92, -16], up: [1, 0, 0], edge: [0, -1, 0] },
            ],
            feet: [{ at: [10, 36, 30] }, { at: [10, 36, -30] }],
            knees: 0.5,
          });
          // (One headgear will do: who is frozen in the shape is the same man on every beast.)
          const still = (i: number): Outfit => ({
            ...outfit,
            over: [],
            heads: [outfit.heads[i % outfit.heads.length]!],
            beards: [(outfit.beards ?? ['none'])[i % (outfit.beards?.length ?? 1)]!],
          });
          const driver: Wearer = { ...who, riding: true, outfit: still(1) };
          m.frozen(sits, [84, 262, 0], M.neck, () => man(m, driver, null));
          // In a large frame more fighters stand beside the one who lives (`crowd.ts` moves him).
          if (worn.includes('howdah') && m.middling) {
            const fights = (z: number): ManPose => ({
              hips: [0, 95, 0],
              turn: { yaw: z > 0 ? -0.5 : 0.5 },
              hands: [
                { at: [18, 128, z > 0 ? 24 : 12], up: [0.25, 1, 0], edge: [1, 0, 0] },
                { at: [24, 112, -14], up: [0.1, 1, 0], edge: [0.8, 0, -0.5] },
              ],
              feet: [{ at: [2, 8.5, 9] }, { at: [-2, 8.5, -9] }],
            });
            m.frozen(poseMan(fights(1)), [-46, 292, 13], M.body, () =>
              man(m, { ...who, outfit: still(0) }, 'javelin'),
            );
            m.frozen(poseMan(fights(-1)), [4, 292, -14], M.body, () =>
              man(m, { ...who, outfit: still(2) }, null),
            );
          }
        }
        for (const h of outfit.harness ?? mount?.harness ?? []) call(m, 'harness', h, who);
        man(m, who, c.bearer ? null : c.weapon, d.weapons?.[c.weapon]);
      }
      return m.finish();
    },
  };
  models.set(key, model);
  return model;
}

/**
 * A civilian (an agent, those about him, people of a camp): a body in this outfit, standing and
 * walking so; `more` adds what he holds.
 */
export function personModel(
  key: string,
  group: string,
  outfit: () => Outfit,
  stance: Stance,
  more?: (m: Sculpt) => void,
): Model {
  const had = models.get(key);
  if (had) return had;
  const model: Model = {
    key,
    seat: [0, 0, 0],
    lines: (a) => [poses.line(stance, a), 0],
    make: (detail) => {
      const m = new Sculpt(detail);
      const who: Wearer = { group, outfit: outfit(), riding: false, mount: null, beast: null };
      man(m, who, null);
      more?.(m);
      return m.finish();
    },
  };
  models.set(key, model);
  return model;
}

/** Colours of one man among his people: `a`, `b`, `c` between 0 and 1. */
export function colouring(
  c: Cast,
  a: number,
  b: number,
  x: number,
): { skin: RGB; hair: RGB; coat: RGB } {
  const d = dressOf(c.group, c.culture);
  const [l, k] = d.skin;
  const mix = (i: 0 | 1 | 2) => l[i] + (k[i] - l[i]) * a;
  const coats = d.mounts.horse.coats;
  return {
    skin: [mix(0), mix(1), mix(2)],
    hair: d.hair[Math.floor(b * d.hair.length) % d.hair.length]!,
    coat: coats[Math.floor(x * coats.length) % coats.length]!,
  };
}
export { CM };
