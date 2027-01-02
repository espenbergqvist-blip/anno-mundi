/**
 * Agents on the 3D map (owner request, 27 December 2026; display only). On the road an agent is one
 * person with a staff, whose legs step like a soldier's. Standing, they go about their calling: a
 * cleric speaks to a few listeners, a merchant bargains with a customer over a stall, a diplomat
 * talks with a host, a spy looks around, an assassin waits. The people round them are part of the
 * picture, not of the game, and wear the dress of the agent's own part of the world.
 *
 * January 2027: they are built and moved like the soldiers (bodies.ts, skeleton.ts) and drawn with
 * them by the crowd (crowd.ts): the group holds only its people (`userData.men`) and a stall.
 */
import * as THREE from 'three';
import type { AgentMarker } from '@anno/render';
import { box, cyl, mergeParts, part, type RGB } from './geometry.ts';
import { rgbOf } from './armies.ts';
import { colouring, personModel } from './bodies.ts';
import type { Model, Soldier } from './crowd.ts';
import { dressOf, type Outfit } from './dress.ts';
import { inHand } from './gear.ts';
import { darker, LEATHER, paint, realm, type Paint, type Sculpt } from './sculpt.ts';
import { B, type Stance } from './skeleton.ts';
import { ball, limb } from './soldiers.ts';

const WOOD: RGB = [122, 88, 54];

const COAT: Readonly<Record<string, RGB>> = {
  diplomat: [66, 82, 132],
  spy: [70, 66, 66],
  merchant: [172, 132, 62],
  cleric: [214, 206, 188],
  assassin: [96, 42, 38],
  princess: [146, 74, 118],
};
/** Everyday clothes of the people round an agent. */
const PLAIN: readonly RGB[] = [
  [138, 112, 82],
  [104, 116, 92],
  [146, 88, 66],
  [108, 104, 118],
];

/** How big an agent stands beside the soldiers. */
const SCALE = 1.28;
/** Which way a standing agent faces: half towards the viewer, so the scene can be read. */
const FACING = -0.55;
/** Camera distance beyond which the people round an agent are not drawn. */
export const COMPANY_DIST = 42;
/** How bright somebody is who has used up this turn's movement. */
const SPENT = 0.68;

/** A long robe of this cloth, a sash in the realm's colour for the agent, and the land's own headgear. */
function civil(kind: string | null, group: string | undefined, robe: RGB, dim: number): Outfit {
  const levy = dressOf(group).periods[0]!.levy;
  const cloth: Paint = darker(paint(robe, 'cloth', kind ? 'own' : 'cloth'), dim);
  const hidden = kind === 'spy' || kind === 'assassin';
  const over =
    kind === 'cleric' || kind === 'princess' || kind === 'diplomat' ? ['sash', 'cloak'] : ['sash'];
  return {
    layers: [
      {
        paint: cloth,
        hem: kind ? 12 : 26,
        sleeve: kind === null || hidden ? 'long' : 'wide',
        flare: 1.35,
        thick: 1.2,
        ...(kind ? { border: darker(cloth, 0.62) } : { belt: darker(LEATHER, 0.8 * dim) }),
      },
    ],
    legs: { paint: darker(cloth, 0.7), cut: 'close' },
    feet: 'shoes',
    heads:
      kind === 'princess'
        ? ['longHair']
        : hidden
          ? ['hood']
          : kind === 'cleric'
            ? ['cropped']
            : levy.heads,
    beards:
      kind === 'princess' ? ['none'] : kind === 'cleric' ? ['full'] : (levy.beards ?? ['none']),
    ...(kind ? { over: hidden ? ['sash', 'plainCloak'] : over } : {}),
  };
}

/** What an agent of each calling holds at work, and how he stands. */
const WORK: Readonly<Record<string, Stance>> = {
  cleric: 'speak',
  merchant: 'offer',
  diplomat: 'treat',
  spy: 'watch',
  assassin: 'wait',
};
const staff = (m: Sculpt): void =>
  inHand(m, 'right', () => {
    m.bar([0, -110, 0], [0, 62, 0], 1.5, 1.4, paint(WOOD, 'wood'), 6);
    m.blob([0, 63, 0], [2.3, 2.6, 2.3], paint(WOOD, 'wood'), 6, 4);
  });
const pack = (m: Sculpt): void =>
  m.on(B.chest, () => m.blob([-19, 128, 0], [11, 17, 15], LEATHER, 9, 6));
/** A folded cloth in the realm's colour, offered on the open hand. */
const goods = (m: Sculpt): void =>
  m.on(B.handR, () => m.block([-4, 73, 20], [16, 78, 36], realm()));
const scroll = (m: Sculpt): void =>
  inHand(m, 'left', () => m.bar([0, -14, 0], [0, 15, 0], 2.6, 2.6, paint([226, 216, 194]), 7));

/** Everything about one civilian that shapes his figure. */
function figure(
  kind: string | null,
  group: string | undefined,
  stance: Stance,
  spent: boolean,
  cloth = 0,
): Model {
  const robe = kind ? (COAT[kind] ?? [120, 120, 120]) : PLAIN[cloth % PLAIN.length]!;
  const road = stance === 'spearBare';
  return personModel(
    ['civil', kind ?? `plain${cloth % PLAIN.length}`, group ?? '', stance, spent ? 'x' : ''].join(
      '|',
    ),
    group ?? 'latin_west',
    () => civil(kind, group, robe, spent ? SPENT : 1),
    stance,
    (m) => {
      if (road || stance === 'speak') staff(m);
      if (road && kind === 'merchant') pack(m);
      if (kind === 'merchant' && !road) goods(m);
      if (kind === 'diplomat' && !road) scroll(m);
    },
  );
}

/** A number from 0 to 1 that is the same every time for the same person and matter. */
const lot = (seed: number, k: number): number => {
  const x = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
};
const seedOf = (id: string): number => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 4093;
  return h;
};
/** One person at (x, z) of the scene, turned by `turn`, with a build, colours and time of his own. */
function person(
  a: AgentMarker,
  model: Model,
  seed: number,
  x: number,
  z: number,
  turn: number,
  size: number,
): Soldier {
  const r = (k: number) => lot(seed, k);
  const dim = a.spent ? SPENT : 1;
  const faded = (c: RGB): RGB => [c[0] * dim, c[1] * dim, c[2] * dim];
  const c = colouring(
    { kind: 'infantry', group: a.group ?? 'latin_west', period: 0, look: 'levy', weapon: 'tool' },
    r(1),
    r(2),
    r(3),
  );
  return {
    model,
    x,
    z,
    turn,
    tall: size * (0.96 + r(4) * 0.08),
    broad: size * (0.95 + r(5) * 0.1),
    realm: faded(rgbOf(a.color)),
    skin: faded(c.skin),
    hair: faded(c.hair),
    coat: c.coat,
    lots: [r(6), r(7), r(8), r(9)],
    beat: r(10),
    pace: 0.85 + r(11) * 0.25,
    way: 0,
  };
}

/** How far before a standing agent the people stand with whom he has to do. */
const gapOf = (kind: string): number =>
  kind === 'merchant' ? 0.064 : kind === 'cleric' ? 0.066 : 0.05;

/** The people of an agent's scene: on the road, at work, and at work with those round them. */
export function agentPeople(a: AgentMarker): {
  road: readonly Soldier[];
  alone: readonly Soldier[];
  all: readonly Soldier[];
} {
  const seed = seedOf(a.id);
  const at = person.bind(null, a);
  const road = [at(figure(a.kind, a.group, 'spearBare', a.spent), seed, 0, 0, 0, SCALE)];
  const work = WORK[a.kind] ?? 'listen';
  const alone = [at(figure(a.kind, a.group, work, a.spent), seed, 0, 0, FACING, SCALE)];
  /** One of the company: placed as seen from their side, where they face +x and the agent. */
  const other = (i: number, x: number, z: number, stance: Stance): Soldier => {
    const t = FACING + Math.PI;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const gap = gapOf(a.kind);
    return at(
      figure(null, a.group, stance, a.spent, i),
      seed + 17 * (i + 1),
      Math.cos(FACING) * gap + c * x + s * z,
      -Math.sin(FACING) * gap - s * x + c * z,
      // (Everybody looks at the agent from where he stands.)
      t + Math.atan2(z, gap - x + 0.02),
      SCALE * 0.94,
    );
  };
  const company =
    a.kind === 'cleric'
      ? [
          other(0, -0.002, -0.05, 'listen'),
          other(1, -0.014, -0.004, 'listen'),
          other(2, -0.002, 0.044, 'listen'),
          other(3, -0.05, 0.022, 'wait'),
        ]
      : a.kind === 'diplomat'
        ? [other(0, 0, 0, 'treat')]
        : a.kind === 'merchant'
          ? [other(1, -0.016, 0.006, 'offer'), other(2, -0.02, -0.044, 'listen')]
          : [];
  return { road, alone, all: [...alone, ...company] };
}

/** A merchant's stall: a board on trestles with cloth, jars and sacks (seen from the customers' side). */
export function stallParts(): THREE.BufferGeometry[] {
  const out = [part(box(0.021, 0.0024, 0.066), WOOD, [0.022, 0.0335, -0.012])];
  for (const x of [0.0135, 0.0305])
    for (const z of [-0.041, 0.017])
      out.push(limb([x, 0, z], [x, 0.0335, z], 0.0013, 0.0013, WOOD, 4));
  const bolts: RGB[] = [
    [152, 58, 48],
    [58, 88, 132],
    [196, 158, 76],
  ];
  bolts.forEach((c, i) =>
    out.push(part(box(0.013, 0.0042, 0.0075), c, [0.022, 0.0359, -0.0385 + i * 0.0088])),
  );
  for (let i = 0; i < 3; i++) {
    out.push(
      part(cyl(0.0024, 0.0036, 0.0085, 7), [168, 104, 68], [0.0215, 0.0359, -0.008 + i * 0.0085]),
    );
  }
  out.push(
    ball(0.0088, [176, 150, 108], [0.022, 0.0075, 0.03], [1, 0.95, 1]),
    ball(0.0074, [160, 134, 96], [0.011, 0.0062, 0.036], [1, 0.95, 1]),
  );
  return out;
}

let stall: THREE.BufferGeometry | null = null;
const STALL_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

/** What an agent looks like, apart from where it is. */
export const agentLook = (a: AgentMarker): string =>
  `${a.kind}|${a.color}|${a.group ?? ''}|${a.spent ? 1 : 0}`;

/**
 * Puts an agent's people into its group, which stays the same object for as long as the agent is on
 * the map. `userData.walk(on)` changes between the road and the scene, `userData.near(on)` shows or
 * hides the company; `userData.men` is who is to be drawn now.
 */
export function dressAgent(group: THREE.Object3D, a: AgentMarker): void {
  const people = agentPeople(a);
  group.clear();
  let table: THREE.Mesh | null = null;
  if (a.kind === 'merchant') {
    stall ??= mergeParts(stallParts());
    table = new THREE.Mesh(stall, STALL_MAT);
    table.position.set(Math.cos(FACING) * gapOf(a.kind), 0, -Math.sin(FACING) * gapOf(a.kind));
    table.rotation.y = FACING + Math.PI;
    table.scale.setScalar(SCALE * 0.94);
    table.castShadow = true;
    table.receiveShadow = true;
    group.add(table);
  }
  let walking = group.userData['walking'] === true;
  let near = group.userData['nearby'] !== false;
  const show = () => {
    group.userData['men'] = walking ? people.road : near ? people.all : people.alone;
    if (table) table.visible = near && !walking;
    group.userData['walking'] = walking;
    group.userData['nearby'] = near;
  };
  group.userData['walk'] = (on: boolean) => {
    walking = on;
    show();
  };
  group.userData['near'] = (on: boolean) => {
    if (on === near) return;
    near = on;
    show();
  };
  group.userData['look'] = agentLook(a);
  show();
}
