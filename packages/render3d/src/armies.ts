/**
 * Armies, fleets and agents on the 3D map (Phases 10 and 18e). An army is a formation under the
 * realm's banner whose figures show what it is made of and roughly how large it is (soldiers.ts);
 * fleets are ships of their culture (ships.ts); agents have their own file (agentFigures.ts). Everything is built from the marker the game gives, and nothing here changes the game.
 */
import * as THREE from 'three';
import type { ArmyMarker } from '@anno/render';
import type { RGB } from './geometry.ts';
import { ship, shipKindFor } from './ships.ts';
import { squall } from './weatherFx.ts';
import { castModel, colouring, DEFAULT_WEAPON, type Cast, type Troop } from './bodies.ts';
import type { Soldier } from './crowd.ts';
import { dressOf, lookName, periodOf } from './dress.ts';
import { formation, MANNERS, orderOf } from './formations.ts';
import { figureMaterial, mergeFigures } from './soldiers.ts';
import type { Standard } from './standards.ts';

export { figuresFor, ranks } from './formations.ts';
export { SHIP, SHIP_KINDS, shipGeometry, shipKindFor, type Ship } from './ships.ts';

const STANDING = figureMaterial(false);

export const rgbOf = (css: string): RGB => {
  const c = new THREE.Color(css);
  // (Colours from the realm's CSS colour, kept as sRGB: `part` turns them into linear light.)
  c.convertLinearToSRGB();
  return [c.r * 255, c.g * 255, c.b * 255];
};

/** A number from 0 to 1 that is the same every time for the same army, man and matter. */
function lot(seed: number, i: number, k: number): number {
  const x = Math.sin(seed * 0.137 + i * 12.9898 + k * 78.233) * 43758.5453;
  return x - Math.floor(x);
}
const seedOf = (id: string): number => {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 65521;
  return h;
};

/**
 * The army's men, each in his place with a look, a build and a life of his own. The crowd draws them
 * (`crowd.ts`); `pole` is where the standard is.
 */
export function soldiers(a: ArmyMarker): {
  men: Soldier[];
  pole: readonly [number, number, number];
  /** Half the army's depth and half its width. */
  half: readonly [x: number, z: number];
} {
  const group = a.group ?? 'latin_west';
  const realm = rgbOf(a.color);
  const period = periodOf(dressOf(group, a.culture), a.year ?? 1000);
  const seed = seedOf(a.id ?? '');
  const drawn = formation(a);
  const at = drawn.men;
  const { aside } = MANNERS[orderOf(group)];
  const man = (
    cast: Omit<Cast, 'group' | 'culture' | 'period'>,
    x: number,
    z: number,
    i: number,
  ): Soldier => {
    const c: Cast = { ...cast, group, culture: a.culture, period };
    const r = (k: number) => lot(seed, i, k);
    return {
      model: castModel(c),
      x,
      z,
      turn: (r(1) - 0.5) * 2 * aside * (c.kind === 'elephant' || c.kind === 'siege' ? 0.3 : 1),
      tall: 0.955 + r(2) * 0.09,
      broad: 0.94 + r(3) * 0.13,
      realm,
      ...colouring(c, r(4), r(5), (i * 0.382 + seed * 0.03) % 1),
      // (Neighbours never draw the same lot for headgear or beard.)
      lots: [(i * 0.382 + seed * 0.01) % 1, (i * 0.618 + seed * 0.02) % 1, r(7), r(8)],
      beat: r(9),
      pace: 0.85 + r(10) * 0.3,
      way: ((i * 2 + (seed % 3)) % 3) as 0 | 1 | 2,
    };
  };
  const castOf = (kind: Troop, unit: number): Omit<Cast, 'group' | 'culture' | 'period'> => {
    const l = a.looks?.[unit];
    return {
      kind,
      look: l ? lookName(l.rank, l.wear) : 'line',
      weapon: kind === 'siege' ? 'tool' : (l?.weapon ?? DEFAULT_WEAPON[kind]),
    };
  };
  const men = at.map((f, i) => man(castOf(f.kind, f.unit), f.x, f.z, i));
  // Those who serve the engines.
  for (const [i, f] of at.entries())
    if (f.kind === 'siege')
      for (const [k, dx, dz] of [
        [0, -0.05, 0.055],
        [1, 0.035, -0.052],
      ] as const)
        men.push(
          man(
            { kind: 'infantry', look: 'levy', weapon: k ? 'sling' : 'tool' },
            f.x + dx,
            f.z + dz,
            40 + i * 2 + k,
          ),
        );
  const pole = [drawn.pole[0], 0, drawn.pole[1]] as const;
  // The standard bearer, both hands on the pole.
  men.push({
    ...man(
      { kind: 'spear', look: 'elite', weapon: 'spear', bearer: true },
      pole[0] - 0.0105,
      pole[2],
      77,
    ),
    turn: 0,
    tall: 1,
    broad: 1,
    way: 0,
  });
  return { men, pole, half: drawn.half };
}

/**
 * An army that builds itself when first needed (Phase 18e): the map calls `userData.build()` as
 * the camera comes near, so a new game does not build every army in the world at once.
 */
export function lazyArmy(a: ArmyMarker): THREE.Group {
  const g = new THREE.Group();
  // (Half towards the viewer until it goes somewhere: ranks are not seen edge-on.)
  if (!a.fleet) g.rotation.y = -0.62 - lot(seedOf(a.id), 1, 9) * 0.5;
  g.userData['build'] = () => {
    delete g.userData['build'];
    const m = armyModel(a);
    for (const o of [...m.children]) g.add(o);
    for (const k of ['standard', 'men', 'half']) g.userData[k] = m.userData[k];
  };
  return g;
}

const CROSS_FAITHS: ReadonlySet<string> = new Set([
  'latin_christianity',
  'eastern_orthodox',
  'miaphysite',
  'church_of_the_east',
  'reformed_church',
]);
/** The plain colour of a holy war's pennant, where the faith is not shown by a cross. */
const PENNANT: Readonly<Record<string, RGB>> = {
  sunni_islam: [46, 116, 72],
  shia_islam: [38, 98, 84],
  ibadi_islam: [70, 124, 88],
  hinduism: [222, 128, 44],
  buddhism: [226, 176, 62],
  jainism: [232, 214, 150],
  shinto_buddhist: [216, 210, 196],
  chinese_religion: [206, 166, 58],
  tengri_steppe: [84, 146, 196],
};

/**
 * Phase 18e: the long pennant an army flies over its realm's flag while its realm takes part in a holy
 * war: white with a red cross for the Christian churches, one plain colour for other faiths.
 */
export const pennant = (faith: string): { color: RGB; cross: boolean } => {
  const cross = CROSS_FAITHS.has(faith);
  return { color: cross ? [236, 230, 214] : (PENNANT[faith] ?? [226, 206, 150]), cross };
};

/**
 * What stands on the map for an army: a fleet's ships, or nothing but its place, whose men the crowd
 * draws (`userData.men`), and its standard, which is drawn with all others (`userData.standard`).
 */
export function armyModel(a: ArmyMarker): THREE.Group {
  const g = new THREE.Group();
  const group = a.group ?? 'latin_west';
  // Where the standard stands: in the ranks, or at the stern of the first ship.
  let pole: readonly [number, number, number];
  if (a.fleet) {
    const kind = shipKindFor(group, a.culture);
    const n = Math.min(3, Math.max(1, Math.ceil(a.units / 3)));
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < n; i++)
      parts.push(
        ...ship(
          kind,
          rgbOf(a.color),
          i === 0 ? 0.04 : -0.1 - (i - 1) * 0.02,
          i === 0 ? 0 : i === 1 ? 0.21 : -0.21,
        ),
      );
    // (On the first ship, a little before the stern of its hull, whatever its length.)
    const hull = new THREE.Box3();
    for (const geo of ship(kind, [0, 0, 0], 0.04, 0)) {
      geo.computeBoundingBox();
      hull.union(geo.boundingBox!);
      geo.dispose();
    }
    pole = [hull.min.x + 0.05, 0, 0];
    const mesh = new THREE.Mesh(mergeFigures(parts), STANDING);
    mesh.castShadow = true;
    g.add(mesh);
    g.userData['half'] = [0.2, n > 1 ? 0.27 : 0.1];
  } else {
    const all = soldiers(a);
    pole = all.pole;
    g.userData['men'] = all.men;
    g.userData['half'] = all.half;
  }
  const standard: Standard = {
    at: pole,
    height: a.fleet ? 0.36 : 0.315,
    realm: rgbOf(a.color),
    emblem: a.emblem,
    units: a.units,
    lot: lot(seedOf(a.id ?? ''), 3, 5),
    royal: a.royal === true,
    spent: a.spent,
    holy: a.holy ? pennant(a.holy) : undefined,
  };
  g.userData['standard'] = standard;
  // Phase 18e: the weather that struck them this turn.
  if (a.struck) g.add(squall(a.struck));
  return g;
}
