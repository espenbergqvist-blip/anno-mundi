/**
 * Agents on the 3D map (owner request, 27 December 2026; display only). On the road an agent is one
 * person with a staff, whose legs step like a soldier's. Standing, they go about their calling: a
 * cleric speaks to a few listeners, a merchant bargains with a customer over a stall, a diplomat
 * talks with a host, a spy looks around, an assassin waits. The people round them are part of the
 * picture, not of the game, and wear the dress of the agent's own part of the world.
 *
 * Figures face +x. While standing, a vertex moves by two attributes: `act` (an arm: the shoulder it
 * turns about, how far, and the figure's phase) and `body` (the figure's foot point, how far it
 * turns from side to side, and how far it leans from the hip). The time is the map's swaying time,
 * which stands still when the player has asked for less motion.
 */
import * as THREE from 'three';
import type { AgentMarker } from '@anno/render';
import { box, cyl, mergeParts, part, swayMaterial, swayTime, type RGB } from './geometry.ts';
import { rgbOf } from './armies.ts';
import { ball, DRESS, figureMaterial, limb, mergeFigures, person, shade } from './soldiers.ts';
import type { Dress, Geo, Pose, V3 } from './soldiers.ts';

const WOOD: RGB = [122, 88, 54];
const LEATHER: RGB = [104, 70, 42];
const LINEN: RGB = [226, 216, 194];

const COAT: Readonly<Record<string, RGB>> = {
  diplomat: [70, 90, 160],
  spy: [62, 60, 66],
  merchant: [190, 150, 60],
  cleric: [232, 226, 212],
  assassin: [104, 36, 34],
  princess: [170, 80, 140],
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

/** Civilian dress of a culture group in cloth of this colour (no helmets). */
function civilian(group: string | undefined, robe: RGB, hood?: RGB): Dress {
  const d = DRESS[group ?? ''];
  const soft = d && ['turban', 'wrap', 'straw', 'fur'].includes(d.head);
  return {
    cloth: robe,
    skin: d?.skin ?? [188, 142, 106],
    head: !hood && soft ? d.head : 'hair',
    headTone: hood ?? (soft ? d.headTone : [64, 46, 34]),
    shield: 'none',
    hem: 1,
    armour: 'none',
  };
}

/** The shoulder's height and place, as `person` builds them (for things held in a hand). */
const SHOULDER = 0.0693;

/** Marks a part as moving with an arm about the shoulder of the figure at `x`. */
function withArm(g: Geo, x: number, amp: number, phase: number): Geo {
  const a = new Float32Array(g.getAttribute('position').count * 4);
  for (let i = 0; i < a.length; i += 4) a.set([x, SHOULDER, amp, phase], i);
  g.setAttribute('act', new THREE.BufferAttribute(a, 4));
  return g;
}

/** Marks a whole figure as turning about its foot point and leaning from the hip. */
function lively(parts: Geo[], x: number, z: number, turn: number, lean: number, ph: number): Geo[] {
  for (const g of parts) {
    const n = g.getAttribute('position').count;
    const b = new Float32Array(n * 4);
    for (let i = 0; i < b.length; i += 4) b.set([x, z, turn, lean], i);
    g.setAttribute('body', new THREE.BufferAttribute(b, 4));
    if (!g.getAttribute('act')) withArm(g, x, 0, ph);
  }
  return parts;
}

/** Merges a scene's parts, giving those that stay still empty `act` and `body`. */
export function mergeScene(parts: Geo[]): Geo {
  for (const g of parts) {
    // (Legs stand still here: the stepping marks are for the road.)
    g.deleteAttribute('gait');
    for (const k of ['act', 'body'])
      if (!g.getAttribute(k))
        g.setAttribute(
          k,
          new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 4), 4),
        );
  }
  return mergeParts(parts);
}

/** The robe's sash in the realm's colour and the cloak over the shoulders. */
function trimmings(robe: RGB, realm: RGB): Geo[] {
  return [
    part(cyl(0.0108, 0.0108, 0.0032, 10), realm, [0, 0.051, 0], 0, [0.84, 1, 1.12]),
    part(box(0.0016, 0.03, 0.0065), realm, [0.0092, 0.034, 0.004]),
    part(
      cyl(0.0085, 0.0165, 0.056, 9),
      shade(robe, 0.72),
      [-0.0042, 0.0165, 0],
      0,
      [0.62, 1, 1.05],
    ),
  ];
}

const staff = (): Geo =>
  limb([0.0155, 0, 0.0165], [0.0145, 0.098, 0.0165], 0.0014, 0.0014, WOOD, 5);

const dressOf = (kind: string, group?: string): { d: Dress; robe: RGB } => {
  const robe = COAT[kind] ?? [120, 120, 120];
  const hood = kind === 'spy' || kind === 'assassin' ? shade(robe, 0.8) : undefined;
  return { d: civilian(group, robe, hood), robe };
};

/** On the road: one person in a long robe of their calling, with a staff (and a merchant's pack). */
export function travellerParts(kind: string, realm: RGB, group?: string): Geo[] {
  const { d, robe } = dressOf(kind, group);
  const out = person(d, robe, 0, 0, { y: 0, hand: [0.0145, 0.056, 0.0165], phase: 0 }, false);
  out.push(...trimmings(robe, realm), staff());
  if (kind === 'merchant') out.push(ball(0.0085, LEATHER, [-0.013, 0.062, 0.002], [0.8, 1.1, 1]));
  return out;
}

/** How each calling stands: the hands, how far the arms move, the turning and the leaning. */
interface Stance {
  hand: V3;
  left: V3;
  arms: readonly [right: number, left: number];
  turn: number;
  lean: number;
  /** What the hands hold. */
  holds?: 'staff' | 'goods' | 'scroll';
}
const STANCE: Readonly<Record<string, Stance>> = {
  // Staff in one hand, the other raised, turning from listener to listener.
  cleric: {
    hand: [0.0145, 0.056, 0.0165],
    left: [0.0235, 0.079, -0.0165],
    arms: [0, 0.55],
    turn: 0.3,
    lean: 0.05,
    holds: 'staff',
  },
  // Holding out goods, the other hand weighing the price.
  merchant: {
    hand: [0.0245, 0.062, 0.0135],
    left: [0.0205, 0.056, -0.0125],
    arms: [0.5, -0.4],
    turn: 0.12,
    lean: 0.14,
    holds: 'goods',
  },
  diplomat: {
    hand: [0.0235, 0.065, 0.0155],
    left: [0.0175, 0.058, -0.0085],
    arms: [0.45, 0.06],
    turn: 0.1,
    lean: 0.16,
    holds: 'scroll',
  },
  // A hand over the eyes, looking all around.
  spy: {
    hand: [0.0125, 0.0905, 0.0075],
    left: [0.011, 0.05, -0.0135],
    arms: [0.04, 0.05],
    turn: 1.7,
    lean: 0.05,
  },
  // Arms folded, waiting, with an eye over the shoulder.
  assassin: {
    hand: [0.0125, 0.0595, -0.0055],
    left: [0.0135, 0.057, 0.0055],
    arms: [0.03, 0.03],
    turn: 0.6,
    lean: 0.03,
  },
};
const WAITING: Stance = {
  hand: [0.0135, 0.052, 0.003],
  left: [0.0135, 0.052, -0.003],
  arms: [0.05, 0.05],
  turn: 0.3,
  lean: 0.04,
};

const pose = (st: Stance, phase: number): Pose => ({
  y: 0,
  hand: st.hand,
  left: st.left,
  phase,
  moved: (g, side) => withArm(g, 0, st.arms[side > 0 ? 0 : 1], phase),
});

/** Standing: the agent at work. */
export function standingParts(kind: string, realm: RGB, group?: string): Geo[] {
  const { d, robe } = dressOf(kind, group);
  const st = STANCE[kind] ?? WAITING;
  const out = person(d, robe, 0, 0, pose(st, 0), false);
  out.push(...trimmings(robe, realm));
  if (st.holds === 'staff') out.push(staff());
  if (st.holds === 'goods') {
    // A folded cloth in the realm's colour, offered on the open hand.
    const [x, y, z] = st.hand;
    out.push(
      withArm(
        part(box(0.0095, 0.0035, 0.0085), realm, [x + 0.003, y + 0.002, z]),
        0,
        st.arms[0],
        0,
      ),
    );
  }
  if (st.holds === 'scroll') {
    const [x, y, z] = st.left;
    out.push(
      withArm(
        part(cyl(0.0021, 0.0021, 0.016, 6), LINEN, [x + 0.002, y - 0.004, z]),
        0,
        st.arms[1],
        0,
      ),
    );
  }
  return lively(out, 0, 0, st.turn, st.lean, 0);
}

/** One of the people round an agent, at (x, z) facing +x. */
function bystander(group: string | undefined, i: number, z: number, x: number, st: Stance): Geo[] {
  const robe = PLAIN[i % PLAIN.length]!;
  const phase = 2.1 + i * 1.7;
  const out = lively(
    person(civilian(group, robe), robe, 0, 0, pose(st, phase), false),
    0,
    0,
    st.turn,
    st.lean,
    phase,
  );
  // Placed as a whole: the points the arms and body turn about go along.
  for (const g of out) {
    g.translate(x, 0, z);
    const act = g.getAttribute('act');
    const body = g.getAttribute('body');
    for (let k = 0; k < act.count; k++) {
      act.setX(k, act.getX(k) + x);
      body.setXY(k, body.getX(k) + x, body.getY(k) + z);
    }
  }
  return out;
}

const LISTENING: Stance = {
  hand: [0.0135, 0.05, 0.0035],
  left: [0.0135, 0.05, -0.0035],
  arms: [0.02, 0.02],
  turn: 0.1,
  lean: 0.12,
};

/**
 * The people and things round a standing agent, seen from their side: they face +x, where the agent
 * is (see `agentModel`). Empty for those who keep to themselves.
 */
export function companyParts(kind: string, group?: string): Geo[] {
  if (kind === 'cleric')
    return [
      [0, -0.032, 0.004],
      [1, 0.001, -0.006],
      [2, 0.033, 0.003],
      [3, 0.018, -0.032],
    ].flatMap(([i, z, x]) => bystander(group, i!, z!, x!, LISTENING));
  if (kind === 'diplomat')
    return bystander(group, 0, 0, 0.004, {
      ...STANCE['diplomat']!,
      arms: [0.4, 0.05],
    });
  if (kind !== 'merchant') return [];
  const out = [
    // A customer who bargains back, and one who only looks.
    ...bystander(group, 1, 0.004, -0.012, {
      ...STANCE['merchant']!,
      arms: [0.55, -0.15],
      lean: 0.16,
    }),
    ...bystander(group, 2, -0.034, -0.016, LISTENING),
    // The stall between them: a board on trestles with cloth, jars and sacks.
    part(box(0.021, 0.0024, 0.066), WOOD, [0.022, 0.0335, -0.012]),
  ];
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

/** The material of standing agents and the people round them. */
function sceneMaterial(): THREE.MeshStandardMaterial {
  const m = swayMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.04 });
  const base = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    base(shader, renderer);
    shader.uniforms['uLife'] = swayTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 act;\nattribute vec4 body;\nuniform float uLife;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
{
  // Each scene keeps its own time, by where it stands, so no two agents move alike.
  float own = act.w + fract(modelMatrix[3].z * 0.731) * 6.2832;
  // Two slow beats that never quite repeat: gestures, not a machine.
  float beat = sin(uLife * 1.9 + own) * 0.65 + sin(uLife * 3.1 + own * 1.7) * 0.35;
  if (act.z != 0.0) {
    float t = act.z * beat;
    vec2 d = transformed.xy - act.xy;
    transformed.xy = act.xy + vec2(d.x * cos(t) - d.y * sin(t), d.x * sin(t) + d.y * cos(t));
  }
  if (body.w != 0.0) {
    float up = max(0.0, transformed.y - 0.045);
    transformed.x += up * body.w * (0.5 + 0.5 * sin(uLife * 1.1 + own * 1.3));
  }
  if (body.z != 0.0) {
    // Turning, with a pause at each side.
    float a = body.z * smoothstep(-0.7, 0.7, sin(uLife * 0.7 + own * 0.8)) - body.z * 0.5;
    vec2 d = transformed.xz - body.xy;
    transformed.xz = body.xy + vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a));
  }
}`,
      );
  };
  m.customProgramCacheKey = () => 'agent-scene';
  return m;
}

const ROAD = figureMaterial(true);
const SCENE = sceneMaterial();

/** Finished shapes by what they show, shared by every agent alike. */
const made = new Map<string, Geo | null>();
function shape(
  key: string,
  spent: boolean,
  parts: () => Geo[],
  merge: (p: Geo[]) => Geo,
): Geo | null {
  const k = `${key}|${spent ? 1 : 0}`;
  let g = made.get(k);
  if (g === undefined) {
    const list = parts();
    g = list.length ? merge(list) : null;
    if (g && spent) {
      const c = g.getAttribute('color');
      for (let i = 0; i < c.count; i++)
        c.setXYZ(i, c.getX(i) * 0.72, c.getY(i) * 0.72, c.getZ(i) * 0.72);
    }
    made.set(k, g);
  }
  return g;
}

/** What an agent looks like, apart from where it is. */
export const agentLook = (a: AgentMarker): string =>
  `${a.kind}|${a.color}|${a.group ?? ''}|${a.spent ? 1 : 0}`;

/**
 * Puts an agent's figures into its group, which stays the same object for as long as the agent is on
 * the map. `userData.walk(on)` changes between the road and the scene, `userData.near(on)` shows or
 * hides the company.
 */
export function dressAgent(group: THREE.Object3D, a: AgentMarker): void {
  const realm = rgbOf(a.color);
  const id = `${a.kind}|${a.color}|${a.group ?? ''}`;
  const road = shape(
    `r|${id}`,
    a.spent,
    () => travellerParts(a.kind, realm, a.group),
    mergeFigures,
  )!;
  const work = shape(`w|${id}`, a.spent, () => standingParts(a.kind, realm, a.group), mergeScene)!;
  const others = shape(
    `c|${a.kind}|${a.group ?? ''}`,
    a.spent,
    () => companyParts(a.kind, a.group),
    mergeScene,
  );
  group.clear();
  const figure = new THREE.Mesh(work, SCENE);
  figure.scale.setScalar(SCALE);
  figure.castShadow = true;
  group.add(figure);
  let company: THREE.Mesh | null = null;
  if (others) {
    company = new THREE.Mesh(others, SCENE);
    const gap = a.kind === 'merchant' ? 0.064 : a.kind === 'cleric' ? 0.062 : 0.05;
    company.position.set(Math.cos(FACING) * gap, 0, -Math.sin(FACING) * gap);
    company.rotation.y = FACING + Math.PI;
    company.scale.setScalar(SCALE * 0.94);
    company.castShadow = true;
    group.add(company);
  }
  let walking = group.userData['walking'] === true;
  let near = group.userData['nearby'] !== false;
  const show = () => {
    figure.geometry = walking ? road : work;
    figure.material = walking ? ROAD : SCENE;
    figure.rotation.y = walking ? 0 : FACING;
    if (company) company.visible = near && !walking;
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
