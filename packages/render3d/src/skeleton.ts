/**
 * Bones, and how soldiers and their animals stand and go (January 2027). Every movement is worked out
 * once, when first needed, as 32 poses in a small picture (`poses.texture`); the graphics chip reads
 * it for every point of every soldier (`crowd.ts`), so a walking host costs no more than a standing
 * one. Feet are placed first and the knees follow, so a foot that is down goes back exactly as fast
 * as the ground: a gait says how far one turn of it carries (`reach`), and the crowd turns it by the
 * distance walked, not by the clock.
 *
 * All in centimetres (see `sculpt.ts`): x forward, y up, z to the right hand.
 */
import * as THREE from 'three';
import { CM, lerp, smooth, type P3 } from './sculpt.ts';

// ---- bones ----

/** A man's bones, as figures name them. */
export const B = {
  hips: 0,
  chest: 1,
  head: 2,
  armR: 3,
  foreR: 4,
  handR: 5,
  armL: 6,
  foreL: 7,
  handL: 8,
  thighR: 9,
  shinR: 10,
  footR: 11,
  thighL: 12,
  shinL: 13,
  footL: 14,
  cloak: 15,
} as const;
/** The first bone of his mount; its own are counted from here. */
export const MOUNT = 20;
export const M = {
  body: MOUNT,
  neck: MOUNT + 1,
  head: MOUNT + 2,
  tail: MOUNT + 3,
  /** Three for each leg (upper, lower, foot): right fore, left fore, right hind, left hind. */
  legs: [MOUNT + 4, MOUNT + 7, MOUNT + 10, MOUNT + 13],
  trunk: MOUNT + 16,
  trunkEnd: MOUNT + 17,
} as const;

/** Where a man's joints are in the figure as it is modelled: upright, arms hanging a little out. */
export const REST = {
  hips: [0, 96, 0],
  chest: [0, 112, 0],
  neck: [0.5, 150, 0],
  shoulder: [0, 142.5, 17.5],
  elbow: [-2, 115, 23.5],
  hand: [1.5, 83, 27.5],
  hip: [0, 92, 9],
  knee: [1, 49, 9.5],
  ankle: [-1, 8.5, 10],
  cloak: [-6, 146, 0],
} as const satisfies Record<string, P3>;

// ---- a man's pose ----

interface Turn {
  /** Forward, to the left (as seen from above, counter-clockwise), and over to the right side. */
  lean?: number;
  yaw?: number;
  roll?: number;
}
export interface HandPose {
  at: P3;
  /** Which way the upper end of what he holds points, and its edge or face. */
  up: P3;
  edge: P3;
}
export interface FootPose {
  at: P3;
  /** Toes down (radians). */
  pitch?: number;
  yaw?: number;
}
export interface ManPose {
  hips: P3;
  turn?: Turn;
  chest?: Turn;
  head?: Turn;
  /** Right, left. */
  hands: readonly [HandPose, HandPose];
  feet: readonly [FootPose, FootPose];
  cloak?: number;
  /** Knees and elbows further out than usual (riders). */
  knees?: number;
}

const V = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);
const euler = (t: Turn | undefined) =>
  new THREE.Matrix4().makeRotationFromEuler(
    new THREE.Euler(t?.roll ?? 0, t?.yaw ?? 0, -(t?.lean ?? 0), 'YZX'),
  );
/** Turned by `r` about `from`, which comes to lie at `to`. */
const about = (r: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3) =>
  new THREE.Matrix4()
    .makeTranslation(to.x, to.y, to.z)
    .multiply(r)
    .multiply(new THREE.Matrix4().makeTranslation(-from.x, -from.y, -from.z));
/** Axes: along `d`, and as near to `side` as may be. */
function axes(d: THREE.Vector3, side: THREE.Vector3): THREE.Matrix4 {
  const x = d.clone().normalize();
  const y = side.clone().addScaledVector(x, -side.dot(x));
  if (y.lengthSq() < 1e-8)
    y.set(x.y, x.z, x.x).addScaledVector(x, -(x.y * x.x + x.z * x.y + x.x * x.z));
  y.normalize();
  return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y));
}
const between = (d: THREE.Vector3, s: THREE.Vector3, d0: THREE.Vector3, s0: THREE.Vector3) =>
  axes(d, s).multiply(axes(d0, s0).transpose());

/** A limb of two bones from `a` towards `t`, bending to the side of `pole`. */
function bend(
  rest: readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3],
  pole0: THREE.Vector3,
  a: THREE.Vector3,
  t: THREE.Vector3,
  pole: THREE.Vector3,
): { upper: THREE.Matrix4; lower: THREE.Matrix4; end: THREE.Vector3 } {
  const l1 = rest[0].distanceTo(rest[1]);
  const l2 = rest[1].distanceTo(rest[2]);
  const d = t.clone().sub(a);
  const far = Math.min(Math.max(d.length(), Math.abs(l1 - l2) + 0.5), (l1 + l2) * 0.998);
  d.normalize();
  const end = a.clone().addScaledVector(d, far);
  const along = (l1 * l1 - l2 * l2 + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize();
  const mid = a.clone().addScaledVector(d, along).addScaledVector(side, out);
  const n0 = rest[2].clone().sub(rest[0]).cross(pole0);
  const n = d.clone().cross(side);
  const up = between(mid.clone().sub(a), n, rest[1].clone().sub(rest[0]), n0);
  const low = between(end.clone().sub(mid), n, rest[2].clone().sub(rest[1]), n0);
  return { upper: about(up, rest[0], a), lower: about(low, rest[1], mid), end };
}

const mirror = (p: P3, side: number): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2] * side);

/** Where each bone goes, as movements of the figure as modelled. */
export function poseMan(p: ManPose): THREE.Matrix4[] {
  const out: THREE.Matrix4[] = Array.from({ length: MOUNT }, () => new THREE.Matrix4());
  const hips = about(euler(p.turn), V(REST.hips), V(p.hips));
  out[B.hips] = hips;
  const chest = hips.clone().multiply(about(euler(p.chest), V(REST.chest), V(REST.chest)));
  out[B.chest] = chest;
  out[B.head] = chest.clone().multiply(about(euler(p.head), V(REST.neck), V(REST.neck)));
  out[B.cloak] = chest
    .clone()
    .multiply(about(euler({ lean: p.cloak ?? 0 }), V(REST.cloak), V(REST.cloak)));
  for (const k of [0, 1] as const) {
    const side = k ? -1 : 1;
    const hand = p.hands[k];
    const arm = bend(
      [mirror(REST.shoulder, side), mirror(REST.elbow, side), mirror(REST.hand, side)],
      new THREE.Vector3(-1, 0, 0.3 * side),
      mirror(REST.shoulder, side).applyMatrix4(chest),
      V(hand.at),
      new THREE.Vector3(-0.55, -0.75, 0.42 * side),
    );
    const at = k ? B.armL : B.armR;
    out[at] = arm.upper;
    out[at + 1] = arm.lower;
    // (What a hand holds is modelled along x, its edge down: see `inHand` in gear.ts.)
    out[at + 2] = about(
      between(V(hand.up), V(hand.edge), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)),
      mirror(REST.hand, side),
      arm.end,
    );
    const foot = p.feet[k];
    const leg = bend(
      [mirror(REST.hip, side), mirror(REST.knee, side), mirror(REST.ankle, side)],
      new THREE.Vector3(1, 0, 0),
      mirror(REST.hip, side).applyMatrix4(hips),
      V(foot.at),
      new THREE.Vector3(1, 0, (p.knees ?? 0.08) * side),
    );
    const th = k ? B.thighL : B.thighR;
    out[th] = leg.upper;
    out[th + 1] = leg.lower;
    out[th + 2] = about(
      euler({ lean: foot.pitch ?? 0, yaw: foot.yaw ?? 0 }),
      mirror(REST.ankle, side),
      leg.end,
    );
  }
  return out;
}

// ---- gaits ----

/** One way of going: a turn of it carries `reach` centimetres; a foot is down for `down` of it. */
export interface Gait {
  reach: number;
  down: number;
  lift: number;
}
/** How people go, from a walk to the great strides of a forced march. */
export const GAITS = {
  walk: { reach: 128, down: 0.6, lift: 8 },
  jog: { reach: 230, down: 0.34, lift: 20 },
  run: { reach: 420, down: 0.19, lift: 30 },
  bound: { reach: 900, down: 0.0875, lift: 36 },
} as const satisfies Record<string, Gait>;
export type GaitName = keyof typeof GAITS;
/** And their animals, which go beside them: at most this much further in one turn. */
export const PACES = {
  walk: { reach: 130, down: 0.56, lift: 12 },
  jog: { reach: 220, down: 0.33, lift: 20 },
  run: { reach: 420, down: 0.17, lift: 28 },
  bound: { reach: 1000, down: 0.07, lift: 34 },
} as const satisfies Record<GaitName, Gait>;
/** Turns of a gait in a second: no legs go round faster than this, they reach further instead. */
export const CADENCE = 2.7;
/** The gait for a speed in centimetres a second, of a walker or (mounts) a beast this much larger. */
export function gaitFor(speed: number, mount: boolean, size = 1): GaitName {
  const list = mount ? PACES : GAITS;
  for (const k of ['walk', 'jog', 'run'] as const)
    if (speed <= list[k].reach * size * (k === 'walk' ? 1.5 : CADENCE)) return k;
  return 'bound';
}

/**
 * Where the ankle is at a moment `t` of the gait, from where it stands at rest. While the foot is
 * down its ball lies still on the ground, which goes back under the body; the heel comes up behind.
 * `ball`: how far the ball is before the ankle, and how far below.
 */
function step(
  g: Gait,
  t: number,
  ball: readonly [number, number],
  LIFT: number,
): { x: number; y: number; pitch: number } {
  const p = ((t % 1) + 1) % 1;
  const far = g.reach * g.down;
  const front = far * 0.38;
  const [f, h] = ball;
  /** The ankle over the ball, with the heel lifted by `a`. */
  const over = (a: number) =>
    [f - f * Math.cos(a) + h * Math.sin(a), f * Math.sin(a) + h * Math.cos(a) - h] as const;
  if (p <= g.down) {
    const u = p / g.down;
    const a = LIFT * smooth(0.45, 1, u);
    const [x, y] = over(a);
    return { x: front - g.reach * p + x, y, pitch: a };
  }
  const s = (p - g.down) / (1 - g.down);
  const go = smooth(0, 1, s);
  const [x, y] = over(LIFT);
  // The heel goes on up behind, the toes come up before it lands.
  const a = LIFT + 0.37 * LIFT * Math.sin(Math.PI * Math.min(1, s * 2.2)) * (s < 0.4545 ? 1 : 0);
  return {
    x: lerp(front - far + x, front, go),
    y: y * (1 - go) + Math.sin(Math.PI * s) * g.lift,
    pitch: lerp(a, -0.23 * LIFT, smooth(0.1, 0.75, s)) * (1 - smooth(0.9, 1, s)),
  };
}
/** The ball of a man's foot from the joint above it; of a hoof or pad, and how far it rolls over it. */
const BALL = [13, 8.5] as const;
const ROLL = 0.95;
const PADS = {
  horse: [[5, 15], 0.95],
  camel: [[6, 16], 0.7],
  elephant: [[13, 20], 0.3],
  engine: [[5, 15], 0.95],
} as const;

// ---- how a man holds himself ----

/** What he has in his hands decides how he stands and goes. */
export const STANCES = [
  'spear',
  'sword',
  'bow',
  'crossbow',
  'twohand',
  'pole',
  'javelin',
  'free',
  // The same without a shield: the left hand is free, or goes to the shaft.
  'spearBare',
  'swordBare',
  'javelinBare',
  // Civilians (agents and those about them): speaking with a staff in hand, offering goods, treating
  // with somebody, watching with a hand over the eyes, waiting with folded arms, listening.
  'speak',
  'offer',
  'treat',
  'watch',
  'wait',
  'listen',
  // On the ground by a fire, and working with an axe or a hammer.
  'sit',
  'toil',
  'bearer',
  'rideLance',
  'rideSword',
  'rideBow',
] as const;
export type Stance = (typeof STANCES)[number];
/** How somebody stands who holds his weapon so, but has no shield. */
export const bareHanded = (s: Stance): Stance =>
  s === 'spear' || s === 'sword' || s === 'javelin' ? `${s}Bare` : s;
export const isRiding = (s: Stance): boolean => s.startsWith('ride');

interface Moment {
  /** Breath, −1 to 1; the slow shifting of weight; the turning of the head. */
  breath: number;
  sway: number;
  look: number;
  /** −1 to 1, back and forth with the steps (0 standing); how hard he goes, 0 to 1. */
  swing: number;
  effort: number;
  /** Which of his ways of standing (0, 1, 2), or −1 on the move. */
  way: number;
  /** The moment itself (0 to 1), for gestures. */
  t: number;
}
const n = (x: number, y: number, z: number): P3 => [x, y, z];

/** The hands at hips height 96 (they go up and down with the body). */
function hands(s: Stance, m: Moment): [HandPose, HandPose] {
  const b = m.breath * 0.5;
  const sw = m.swing;
  // The left arm behind a shield, its face turned out to the front and left.
  const shield: HandPose = {
    at: n(25 + sw * 2, 112 + b - m.effort * 1, -19),
    up: n(0.06 - 0.25 * m.effort, 1, 0.03),
    edge: n(0.8, 0, -0.6),
  };
  const low: HandPose = {
    at: n(14 + sw * 2, 101 + b, -25),
    up: n(-0.12, 1, 0),
    edge: n(0.5, 0, -0.85),
  };
  const guard = m.way === 1 ? low : shield;
  const free = (side: number): HandPose => ({
    at: n(
      6 - side * sw * (16 + 12 * m.effort),
      84 + Math.abs(sw) * 7 * (1 + m.effort) + b,
      side * 27,
    ),
    up: n(1, 0.3, 0),
    edge: n(0, -1, 0.1 * side),
  });
  const ges = (k: number, ph: number) => Math.sin(TAU * k * m.t + ph);
  switch (s) {
    case 'spearBare': {
      const [right] = hands('spear', m);
      // One rests both hands on his shaft.
      return m.way === 2
        ? [
            { at: n(22, 108 + b, 15), up: n(-0.05, 1, 0.04 + m.sway * 0.015), edge: n(1, 0, 0) },
            { at: n(21, 122 + b, 14.5), up: n(-0.05, 1, 0.04), edge: n(1, 0, 0) },
          ]
        : [
            right,
            m.way === 1 ? { at: n(3, 97 + b, -23), up: n(0.3, 0, 1), edge: n(1, 0, 0) } : free(-1),
          ];
    }
    case 'swordBare':
    case 'javelinBare': {
      const [right] = hands(s === 'swordBare' ? 'sword' : 'javelin', m);
      return [
        right,
        m.way === 2 ? { at: n(14, 98 + b, -14), up: n(0.8, 0, 0.6), edge: n(0, -1, 0) } : free(-1),
      ];
    }
    case 'speak': {
      // A staff in the right hand; the left opens and closes towards the listeners.
      const g = 0.5 + 0.5 * ges(2, 0.4);
      return [
        { at: n(19, 112 + b, 25), up: n(0.03, 1, 0.03), edge: n(1, 0, 0) },
        {
          at: n(28 + g * 9, 112 + g * 15 + ges(5, 1) * 2, -20 - g * 9),
          up: n(0.9, 0.35, -0.3),
          edge: n(0, -0.5, 0.9),
        },
      ];
    }
    case 'offer': {
      const g = ges(2, 0);
      return [
        { at: n(34 + g * 4, 108 + g * 3, 12), up: n(1, 0.1, 0), edge: n(0, -1, 0) },
        { at: n(24, 103 + ges(3, 1.2) * 5, -17), up: n(0.9, 0.3, 0), edge: n(0, -1, 0.3) },
      ];
    }
    case 'treat': {
      const g = ges(2, 1.1);
      return [
        {
          at: n(27 + g * 5, 110 + g * 6, 17 + g * 3),
          up: n(0.9, 0.4, 0.2),
          edge: n(0, -0.6, -0.8),
        },
        { at: n(18, 102 + b, -14), up: n(0.2, 1, 0.25), edge: n(1, 0, 0) },
      ];
    }
    case 'watch': {
      // The right hand goes up to the brow for a while.
      const g = smooth(0.06, 0.14, m.t) * (1 - smooth(0.5, 0.58, m.t));
      return [
        {
          at: n(lerp(14, 19, g), lerp(92, 161, g) + b, lerp(20, 10, g)),
          up: n(0.2, 0.1, -1),
          edge: n(1, 0.2, 0),
        },
        { at: n(9, 97 + b, -20), up: n(0.5, 0, 0.8), edge: n(1, 0, 0) },
      ];
    }
    case 'wait':
      return [
        { at: n(20, 120 + b, -9), up: n(0.15, 0.1, -1), edge: n(1, 0, 0) },
        { at: n(23, 115 + b, 8), up: n(0.15, 0.1, 1), edge: n(1, 0, 0) },
      ];
    case 'sit':
      return [
        { at: n(33 + ges(2, 0.3) * 3, 62 + b, 15), up: n(0.9, 0.3, -0.4), edge: n(0, -1, 0) },
        { at: n(30, 58 + b, -16), up: n(0.9, 0, 0.4), edge: n(0, -1, 0) },
      ].map((h) => ({ ...h, at: n(h.at[0], h.at[1] - 18, h.at[2]) })) as unknown as [
        HandPose,
        HandPose,
      ];
    case 'toil': {
      // Lifts it slowly and lets it fall, six times; then rests a while.
      const on = 1 - smooth(0.68, 0.74, m.t) * (1 - smooth(0.94, 1, m.t));
      const u = (m.t * 9) % 1;
      const up = (u < 0.65 ? smooth(0, 0.65, u) : 1 - smooth(0.65, 0.85, u)) * on;
      const a = lerp(0.35, 2.1, up);
      const [px, py] = [Math.cos(a), Math.sin(a)];
      return [
        { at: n(22 + px * 12, 92 + up * 38 + b, 8), up: n(px, py, 0.05), edge: n(py, -px, 0) },
        { at: n(20 + px * -4, 86 + up * 34 + b, -5), up: n(px, py, 0.05), edge: n(py, -px, 0) },
      ];
    }
    case 'listen':
      return [
        { at: n(19, 101 + b, 4), up: n(0.5, 0.2, -0.8), edge: n(0, -1, 0) },
        { at: n(20, 99 + b, -4), up: n(0.5, 0.2, 0.8), edge: n(0, -1, 0) },
      ];
    case 'spear':
      // Upright beside him; on the march sloped a little, clear of the ground.
      return [
        m.way < 0
          ? {
              at: n(13 - sw * 5, 112, 27),
              up: n(0.34 + 0.25 * m.effort, 1, 0.05),
              edge: n(1, 0, 0),
            }
          : m.way === 1
            ? { at: n(19, 128 + b, 23), up: n(-0.1, 1, -0.05 + m.sway * 0.02), edge: n(1, 0, 0) }
            : { at: n(17, 113 + b, 29), up: n(0.03 + m.sway * 0.015, 1, 0.04), edge: n(1, 0, 0) },
        guard,
      ];
    case 'sword':
      return [
        m.way < 0
          ? { at: n(16 - sw * 12, 98 + m.effort * 8, 26), up: n(0.35, 0.9, 0.25), edge: n(1, 0, 0) }
          : m.way === 1
            ? { at: n(15, 84 + b, 28), up: n(0.8, -0.55, 0.18), edge: n(0, -1, 0) }
            : { at: n(21, 101 + b, 25), up: n(0.25, 0.95, 0.2 + m.sway * 0.03), edge: n(1, 0, 0) },
        guard,
      ];
    case 'bow':
      // The bow held low before him, an arrow ready.
      return [
        m.way < 0
          ? free(1)
          : { at: n(16, 101 + b, 13), up: n(0.5, -0.2, -0.85), edge: n(0, -1, 0) },
        m.way < 0
          ? { at: n(16 + sw * 5, 95, -25), up: n(0.72, 0.68, 0.1), edge: n(0.66, -0.7, -0.2) }
          : {
              at: n(25, 104 + b, -14),
              up: n(0.3, 0.9, 0.38 + m.sway * 0.03),
              edge: n(0.9, -0.28, -0.3),
            },
      ];
    case 'crossbow':
      // Across the body, stock in the right hand.
      return [
        { at: n(13, 103 + b, 14), up: n(0.55, 0.42, -0.72), edge: n(0.5, -0.9, 0) },
        { at: n(26, 112 + b + sw, -6), up: n(0.55, 0.42, -0.72), edge: n(0.5, -0.9, 0) },
      ];
    case 'twohand':
      // Over the right shoulder on the march, before him at rest.
      return m.way < 0 || m.way === 1
        ? [
            { at: n(18, 112 + sw * 1.5, 19), up: n(-0.62, 0.75, 0.12), edge: n(-0.7, -0.6, 0.2) },
            { at: n(25, 103 + sw * 1.5, 7), up: n(-0.62, 0.75, 0.12), edge: n(0.7, 0.6, 0) },
          ]
        : [
            { at: n(22, 118 + b, 14), up: n(0.12, 1, 0.16 + m.sway * 0.02), edge: n(1, 0, 0) },
            { at: n(20, 96 + b, 10), up: n(0.12, 1, 0.16), edge: n(1, 0, 0) },
          ];
    case 'pole':
      // A long shaft in both hands, sloped forward on the march.
      return [
        {
          at: n(13 - sw * 3, 104 + b, 24),
          up: n(m.way < 0 ? 0.5 : 0.1, 1, -0.05),
          edge: n(1, 0, 0),
        },
        m.way === 0 || m.way < 0
          ? { at: n(m.way < 0 ? 27 : 17, 126 + b, 15), up: n(0.2, 1, 0), edge: n(1, 0, 0) }
          : free(-1),
      ];
    case 'javelin':
      return [
        { at: n(14 - sw * 9, 104 + b, 28), up: n(0.85, 0.5, 0.05), edge: n(0, -1, 0) },
        guard,
      ];
    case 'bearer':
      return [
        { at: n(20, 126 + b, 5), up: n(0.06, 1, 0), edge: n(1, 0, 0) },
        { at: n(20, 104 + b, -4), up: n(0.06, 1, 0), edge: n(1, 0, 0) },
      ];
    case 'free':
      return [
        m.way === 1 ? { at: n(4, 97 + b, 23), up: n(0.3, 0, -1), edge: n(1, 0, 0) } : free(1),
        m.way === 2 ? { at: n(17, 109 + b, -8), up: n(0.2, 0.5, 1), edge: n(1, 0, 0) } : free(-1),
      ];
    case 'rideLance':
      return [
        {
          at: n(9 - sw * 2, 110 + b, 27),
          up: n(0.22 + 0.5 * m.effort, 1, 0.06 + m.sway * 0.02),
          edge: n(1, 0, 0),
        },
        { at: n(22, 108 + b + sw, -18), up: n(0.12, 1, 0.05), edge: n(0.55, 0, -0.85) },
      ];
    case 'rideSword':
      return [
        { at: n(20 - sw * 3, 108 + b, 24), up: n(0.1, 0.95, 0.25), edge: n(1, 0, 0) },
        { at: n(22, 108 + b + sw, -18), up: n(0.12, 1, 0.05), edge: n(0.55, 0, -0.85) },
      ];
    case 'rideBow':
      return [
        { at: n(20, 106 + b, 9), up: n(0.6, 0, -0.8), edge: n(0, -1, 0) },
        { at: n(25, 110 + b + sw, -17), up: n(0.42, 0.85, 0.25), edge: n(0.85, -0.4, -0.3) },
      ];
  }
}

/** Seconds of one round of a standing man's or beast's life. */
export const LIFE_SEC = 9;
const TAU = Math.PI * 2;
/** Looks to one side and the other, and straight ahead in between. */
const looking = (t: number, a: number): number =>
  smooth(0.08, 0.16, t) * (1 - smooth(0.34, 0.42, t)) * a -
  smooth(0.55, 0.63, t) * (1 - smooth(0.82, 0.92, t)) * a * 0.7;

/** A man at the moment `t` (0 to 1) of a movement. */
function manAt(s: Stance, motion: string, t: number): ManPose {
  const standing = motion.startsWith('stand');
  const way = standing ? Number(motion.slice(5)) : -1;
  const ride = isRiding(s);
  if (standing) {
    const breath = Math.sin(TAU * 3 * t);
    const sway = Math.sin(TAU * t + way);
    const look = looking((t + way * 0.31) % 1, way === 2 ? 0.75 : 0.45) * (s === 'watch' ? 1.5 : 1);
    const m: Moment = { breath, sway, look, swing: 0, effort: 0, way, t };
    // Talkers lean towards each other and nod.
    const talk = s === 'offer' || s === 'treat' || s === 'listen' ? 1 : 0;
    if (s === 'sit')
      return {
        hips: [0, 15, 0],
        turn: { lean: -0.25 },
        chest: { lean: 0.5 + breath * 0.01, yaw: look * 0.2 },
        head: { yaw: look, lean: 0.05 },
        hands: hands(s, m),
        feet: [foot(50, 14, -0.2), foot(42, -15, 0.3)],
        cloak: -0.2,
        knees: 0.35,
      };
    const nod = talk
      ? 0.06 * Math.sin(TAU * 4 * t) * smooth(0.55, 0.65, t) * (1 - smooth(0.85, 0.95, t))
      : 0;
    // The weight on one leg, the other eased.
    const lean = way === 1 ? 2.4 : way === 2 ? -2.2 : 0.6;
    const z = lean + sway * 0.7;
    const up = ride ? 96 : 95 - Math.abs(lean) * 0.25;
    return {
      hips: ride ? [0, 96, 0] : [0.5, up, z],
      turn: { roll: ride ? 0 : -lean * 0.018, yaw: way === 1 ? -0.12 : way === 2 ? 0.14 : 0 },
      chest: {
        lean:
          0.02 +
          breath * 0.008 +
          (ride ? 0.03 : 0) +
          (s === 'toil' ? 0.28 : 0) +
          talk * (0.07 + 0.03 * sway),
        yaw: look * (s === 'watch' ? 0.5 : 0.18) + (way === 2 ? -0.12 : 0),
        roll: ride ? 0 : lean * 0.02,
      },
      head: { yaw: look, lean: 0.03 + breath * 0.01 + (way === 2 ? 0.08 : 0) + nod },
      hands: hands(s, m),
      feet: ride
        ? stirrups(0)
        : [
            foot(way === 1 ? 5 : way === 2 ? -2 : 1, 11, -0.3),
            foot(way === 1 ? -3 : way === 2 ? 5 : -2, -11.5, 0.34),
          ],
      cloak: 0.03 + sway * 0.015,
      ...(ride ? { knees: 0.5 } : {}),
    };
  }
  const name = motion as GaitName;
  const g: Gait = GAITS[name];
  const effort = { walk: 0, jog: 0.45, run: 0.8, bound: 1 }[name];
  const swing = Math.cos(TAU * (t - g.down / 2 + 0.25));
  const bounce = -Math.cos(2 * TAU * (t - g.down / 2));
  if (ride) {
    const m: Moment = { breath: 0, sway: 0, look: 0, swing: bounce * 0.5, effort, way: 0, t };
    return {
      hips: [0, 96 + (effort ? 1 + bounce * 1.4 * effort : 0), 0],
      turn: { yaw: swing * 0.03 },
      chest: { lean: 0.05 + effort * 0.22 - bounce * 0.02, yaw: -swing * 0.03 },
      head: { lean: -effort * 0.14 },
      hands: hands(s, m),
      feet: stirrups(bounce * effort),
      cloak: 0.06 + effort * 0.5 + bounce * 0.05 * effort,
      knees: 0.5,
    };
  }
  const m: Moment = { breath: 0, sway: 0, look: 0, swing, effort, way: -1, t };
  const r = step(g, t, BALL, ROLL);
  const l = step(g, t + 0.5, BALL, ROLL);
  const lift = bounce * (1.6 + 4 * effort);
  const up = 90 - effort * 2.5 + lift;
  const held = hands(s, m).map((h) => ({
    ...h,
    at: n(h.at[0] + effort * 7, h.at[1] + up - 96, h.at[2]),
  })) as [HandPose, HandPose];
  return {
    hips: [0, up, -swing * 0 + Math.sin(TAU * (t - g.down / 2)) * 0],
    turn: { lean: 0.03 + effort * 0.1, yaw: -swing * (0.08 + 0.08 * effort), roll: 0 },
    chest: { lean: 0.03 + effort * 0.1, yaw: swing * (0.14 + 0.1 * effort) },
    head: { lean: -0.03 - effort * 0.13, yaw: -swing * 0.05 },
    hands: held,
    feet: [
      { at: [r.x, 8.5 + r.y, 8], pitch: r.pitch, yaw: -0.08 },
      { at: [l.x, 8.5 + l.y, -8], pitch: l.pitch, yaw: 0.08 },
    ],
    cloak: 0.08 + effort * 0.45 + bounce * 0.05,
  };
}
const foot = (x: number, z: number, yaw: number): FootPose => ({ at: [x, 8.5, z], yaw });
/** Legs along the flanks, heels down. */
const stirrups = (b: number): [FootPose, FootPose] => [
  { at: [14, 33 - b, 31], pitch: -0.16, yaw: -0.15 },
  { at: [14, 33 - b, -31], pitch: -0.16, yaw: 0.15 },
];

// ---- beasts ----

/** A four-legged animal's joints; `knees` which way its fore and hind legs bend. */
export interface Beast {
  body: P3;
  neck: P3;
  head: P3;
  tail: P3;
  fore: readonly [P3, P3, P3];
  hind: readonly [P3, P3, P3];
  knees: readonly [number, number];
  trunk?: readonly [P3, P3];
  /** When each leg steps, in parts of a turn: right fore, left fore, right hind, left hind. */
  order: Readonly<Record<GaitName, readonly [number, number, number, number]>>;
  /** How large its strides are beside a horse's. */
  size: number;
  /** Where the seat of the rider's hips is. */
  seat: readonly [number, number];
}
const HORSE: Beast = {
  body: [0, 118, 0],
  neck: [44, 128, 0],
  head: [80, 188, 0],
  tail: [-70, 138, 0],
  fore: [
    [40, 114, 14],
    [41, 50, 13],
    [38, 15, 13],
  ],
  hind: [
    [-46, 116, 15],
    [-63, 58, 14],
    [-57, 15, 14],
  ],
  knees: [1, -1],
  order: {
    walk: [0.75, 0.25, 0.5, 0],
    jog: [0, 0.5, 0.5, 0],
    run: [0.52, 0.64, 0.1, 0],
    bound: [0.5, 0.6, 0.08, 0],
  },
  size: 1,
  seat: [-4, 149],
};
const PACER = {
  walk: [0.6, 0.1, 0.5, 0],
  jog: [0.5, 0, 0.5, 0],
  run: [0.55, 0.05, 0.5, 0],
  bound: [0.5, 0.6, 0.08, 0],
} as const;
const CAMEL: Beast = {
  body: [0, 150, 0],
  neck: [48, 134, 0],
  head: [95, 216, 0],
  tail: [-66, 160, 0],
  fore: [
    [42, 142, 15],
    [44, 70, 14],
    [41, 16, 14],
  ],
  hind: [
    [-46, 147, 15],
    [-60, 76, 14],
    [-53, 16, 14],
  ],
  knees: [1, -1],
  order: PACER,
  size: 1.1,
  seat: [-6, 205],
};
const ELEPHANT: Beast = {
  body: [-8, 190, 0],
  neck: [88, 205, 0],
  head: [98, 222, 0],
  tail: [-132, 215, 0],
  fore: [
    [66, 186, 40],
    [68, 84, 40],
    [66, 20, 40],
  ],
  hind: [
    [-84, 186, 40],
    [-78, 84, 40],
    [-84, 20, 40],
  ],
  knees: [1, 1],
  trunk: [
    [158, 205, 0],
    [176, 110, 0],
  ],
  order: {
    walk: [0.6, 0.1, 0.5, 0],
    jog: [0.6, 0.1, 0.5, 0],
    run: [0.6, 0.1, 0.5, 0],
    bound: [0.6, 0.1, 0.5, 0],
  },
  size: 1.25,
  seat: [-20, 292],
};
/** An engine on the ground: nothing of it bends. */
const ENGINE: Beast = { ...HORSE, seat: [0, 0] };
export const BEASTS = { horse: HORSE, camel: CAMEL, elephant: ELEPHANT, engine: ENGINE } as const;
export type BeastName = keyof typeof BEASTS;

function beastAt(name: BeastName, motion: string, t: number): THREE.Matrix4[] {
  const a: Beast = BEASTS[name];
  const out: THREE.Matrix4[] = Array.from({ length: MOUNT }, () => new THREE.Matrix4());
  if (name === 'engine') return out;
  const at = (k: number) => k - MOUNT;
  const standing = motion.startsWith('stand');
  const way = standing ? Number(motion.slice(5)) : 0;
  const g0: Gait = standing ? PACES.walk : PACES[motion as GaitName];
  const g: Gait = {
    reach: g0.reach * a.size,
    down: g0.down,
    lift: g0.lift * (name === 'elephant' ? 0.8 : a.size),
  };
  const effort = standing ? 0 : { walk: 0, jog: 0.35, run: 0.8, bound: 1 }[motion as GaitName];
  const fast = name === 'elephant' ? 0.3 : 1;
  const phase = TAU * (t - g.down / 2);
  const bob = standing
    ? Math.sin(TAU * 3 * t) * 0.35
    : -Math.cos(phase * 2) * (1.2 + 2 * effort) * fast;
  const pitch = standing
    ? 0
    : effort > 0.6
      ? Math.sin(phase + 0.9) * 0.085 * fast
      : Math.sin(phase * 2) * 0.012;
  const sink = standing ? 0 : -2 - effort * 5 * fast;
  const body = about(
    euler({
      lean: pitch,
      roll: standing ? Math.sin(TAU * t + way * 2) * 0.008 : Math.sin(phase) * 0.018 * fast,
    }),
    V(a.body),
    V([a.body[0], a.body[1] + bob + sink, a.body[2]]),
  );
  out[at(M.body)] = body;
  // Standing: one tosses or lowers its head, another looks round; going, the neck nods in time.
  const graze = standing && way === 1 ? smooth(0.3, 0.45, t) * (1 - smooth(0.8, 0.95, t)) : 0;
  const toss =
    standing && way === 0
      ? Math.sin(TAU * 6 * t) * smooth(0.5, 0.56, t) * (1 - smooth(0.66, 0.74, t))
      : 0;
  const neckLean = standing
    ? 0.02 * Math.sin(TAU * t) + graze * (name === 'horse' ? 0.5 : 0.22) - toss * 0.07
    : (Math.sin(phase * 2 + 0.6) * 0.045 - pitch * 0.6 + effort * 0.2) * fast;
  const aside = standing ? looking((t + way * 0.4) % 1, 0.28) : 0;
  const neck = body
    .clone()
    .multiply(about(euler({ lean: neckLean, yaw: aside * 0.6 }), V(a.neck), V(a.neck)));
  out[at(M.neck)] = neck;
  out[at(M.head)] = neck
    .clone()
    .multiply(
      about(euler({ lean: toss * 0.25 - neckLean * 0.45, yaw: aside }), V(a.head), V(a.head)),
    );
  const flick = standing
    ? Math.sin(TAU * 4 * t + way) * smooth(0.2, 0.3, t) * (1 - smooth(0.5, 0.7, t)) * 0.35
    : Math.sin(phase) * 0.12;
  out[at(M.tail)] = body
    .clone()
    .multiply(
      about(
        euler({ lean: -effort * 0.75 * fast, roll: flick, yaw: flick * 0.3 }),
        V(a.tail),
        V(a.tail),
      ),
    );
  for (const k of [0, 1, 2, 3]) {
    const fore = k < 2;
    const side = k % 2 ? -1 : 1;
    const [u, m, f] = (fore ? a.fore : a.hind).map((p) => mirror(p, side)) as [
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
    ];
    let x = 0;
    let y = 0;
    let turn = 0;
    if (!standing) {
      const [ball, roll] = PADS[name];
      const s = step(g, t - a.order[motion as GaitName][k]!, ball, roll);
      [x, y, turn] = [s.x, s.y, s.pitch];
    } else if (way === 0 && k === 1) {
      // Paws the ground once in a while.
      const p = smooth(0.76, 0.8, t) * (1 - smooth(0.9, 0.95, t));
      [x, y, turn] = [p * (6 + 8 * Math.sin(TAU * 12 * t)), p * 9, p * 0.5];
      if (name !== 'horse') [x, y, turn] = [0, 0, 0];
    } else if (way === 1 && k === 2) [y, turn] = name === 'horse' ? [3, 0.45] : [0, 0];
    const knee = fore ? a.knees[0] : a.knees[1];
    const leg = bend(
      [u, m, f],
      new THREE.Vector3(knee, 0, 0),
      u.clone().applyMatrix4(body),
      new THREE.Vector3(f.x + x, f.y + y, f.z),
      new THREE.Vector3(knee, 0, 0),
    );
    const b = at(M.legs[k]!);
    out[b] = leg.upper;
    out[b + 1] = leg.lower;
    out[b + 2] = about(euler({ lean: turn }), f, leg.end);
  }
  if (a.trunk) {
    const s1 = Math.sin(standing ? TAU * 2 * t + way : phase) * 0.1;
    const t1 = out[at(M.head)]!.clone().multiply(
      about(euler({ lean: s1, roll: s1 * 0.7 }), V(a.trunk[0]), V(a.trunk[0])),
    );
    out[at(M.trunk)] = t1;
    out[at(M.trunkEnd)] = t1
      .clone()
      .multiply(about(euler({ lean: s1 * 1.8 + 0.1, roll: s1 }), V(a.trunk[1]), V(a.trunk[1])));
  }
  return out;
}

// ---- the picture of poses ----

/** Poses in a movement, and its lines in the picture (the first comes again at the end). */
const FRAMES = 32;
export const LINES = FRAMES + 1;
/** The picture has several columns of movements, so that it is no taller than any chip can take. */
export const COLUMN = MOUNT * 3;
const COLUMNS = 3;
const IN_COLUMN = 62;
export const ROWS = LINES * IN_COLUMN;
const WIDE = COLUMN * COLUMNS;
const MOST = IN_COLUMN * COLUMNS;

/** One movement: whose, and which. */
export type Motion = 'stand0' | 'stand1' | 'stand2' | GaitName;

/** All movements worked out so far. `line` names one by its first line in the picture. */
class Poses {
  private readonly data = new Uint16Array(WIDE * ROWS * 4);
  private readonly at = new Map<string, number>();
  readonly texture: THREE.DataTexture;
  readonly size = new THREE.Vector2(WIDE, ROWS);
  constructor() {
    const t = new THREE.DataTexture(this.data, WIDE, ROWS, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    this.texture = t;
  }
  line(who: Stance | BeastName, motion: Motion): number {
    const key = `${who}.${motion}`;
    const had = this.at.get(key);
    if (had !== undefined) return had;
    const k = this.at.size;
    if (k >= MOST) return 0;
    this.at.set(key, k * LINES);
    const half = THREE.DataUtils.toHalfFloat;
    for (let i = 0; i <= FRAMES; i++) {
      const t = (i % FRAMES) / FRAMES;
      const bones = bonesAt(who, motion, t);
      bones.forEach((m, b) => {
        const e = m.elements;
        for (let r = 0; r < 3; r++) {
          const row = (k % IN_COLUMN) * LINES + i;
          const o = (row * WIDE + Math.floor(k / IN_COLUMN) * COLUMN + b * 3 + r) * 4;
          this.data[o] = half(e[r]!);
          this.data[o + 1] = half(e[4 + r]!);
          this.data[o + 2] = half(e[8 + r]!);
          this.data[o + 3] = half(e[12 + r]! * CM);
        }
      });
    }
    this.texture.needsUpdate = true;
    return k * LINES;
  }
  /** Movements so far (tests). */
  get count(): number {
    return this.at.size;
  }
}
/** Where the bones are at a moment of a movement (also for tests: feet, hands, reach). */
export function bonesAt(who: Stance | BeastName, motion: Motion, t: number): THREE.Matrix4[] {
  return who in BEASTS
    ? beastAt(who as BeastName, motion, t)
    : poseMan(manAt(who as Stance, motion, t));
}
export const poses = new Poses();
