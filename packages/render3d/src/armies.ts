/**
 * Armies, fleets and agents on the 3D map (Phases 10 and 18e). An army is a formation under the
 * realm's banner whose figures show what it is made of and roughly how large it is (soldiers.ts);
 * fleets are ships of their culture (ships.ts); agents are single figures in the dress of their
 * calling. Everything is built from the marker the game gives, and nothing here changes the game.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { AgentMarker, ArmyMarker } from '@anno/render';
import { cloth, cone, cyl, part, swayMaterial, type RGB } from './geometry.ts';
import { ship, shipKindFor } from './ships.ts';
import { squall } from './weatherFx.ts';
import {
  agentFigure,
  bearer,
  DRESS,
  figureAt,
  figureMaterial,
  mergeFigures,
  type Troop,
} from './soldiers.ts';

export { SHIP, SHIP_KINDS, shipGeometry, shipKindFor, type Ship } from './ships.ts';

const STANDING = figureMaterial(false);
const MARCHING = figureMaterial(true);
const DARK: RGB = [60, 44, 30];

const rgbOf = (css: string): RGB => {
  const c = new THREE.Color(css);
  // (Colours from the realm's CSS colour, kept as sRGB: `part` turns them into linear light.)
  c.convertLinearToSRGB();
  return [c.r * 255, c.g * 255, c.b * 255];
};

/** Order in the formation: foot in front, archers behind them, riders, then the great beasts and engines. */
const ORDER: Troop[] = [
  'spear',
  'infantry',
  'archer',
  'horseArcher',
  'cavalry',
  'camel',
  'elephant',
  'siege',
];
const isBig = (k: Troop) => k === 'elephant' || k === 'siege';
const isMounted = (k: Troop) => k === 'cavalry' || k === 'horseArcher' || k === 'camel';

/** Most figures in one army. */
const MOST = 14;
/** How many figures stand for `units` units: a small band looks small, a great host fills its square. */
export const figuresFor = (units: number): number =>
  Math.min(MOST, Math.max(3, Math.round(2 + units * 0.75)));

/**
 * Which figures stand in the army and where: in the proportions of its troops, in ranks behind the
 * front (+x), foot first, archers behind, riders and beasts after them, siege engines last.
 */
export function ranks(
  a: Pick<ArmyMarker, 'kinds' | 'units'>,
): { kind: Troop; x: number; z: number }[] {
  const kinds = [...(a.kinds ?? [])].sort((x, y) => ORDER.indexOf(x) - ORDER.indexOf(y));
  if (!kinds.length) kinds.push('spear');
  const n = figuresFor(a.units);
  const picks: Troop[] = [];
  let beasts = 0;
  for (let i = 0; i < n; i++) {
    const k = kinds[Math.floor((i * kinds.length) / n)]!;
    // At most two of the large figures, so the formation stays readable.
    if (isBig(k) && ++beasts > 2) continue;
    picks.push(k);
  }
  const rows: Troop[][] = [];
  const kindOfRow = (k: Troop) => (isBig(k) ? 2 : isMounted(k) ? 1 : 0);
  const most = [5, 4, 2];
  for (const k of picks) {
    const row = rows[rows.length - 1];
    const c = kindOfRow(k);
    if (row && kindOfRow(row[0]!) === c && row.length < most[c]!) row.push(k);
    else rows.push([k]);
  }
  const depth = [0.068, 0.12, 0.2];
  const wide = [0.054, 0.068, 0.14];
  const out: { kind: Troop; x: number; z: number }[] = [];
  let x = 0;
  rows.forEach((row, r) => {
    const c = kindOfRow(row[0]!);
    if (r) x -= (depth[c]! + depth[kindOfRow(rows[r - 1]![0]!)]!) / 2;
    row.forEach((kind, i) => {
      // Every other rank stands in the gaps of the one before; nobody stands quite in line.
      const shift = r % 2 && row.length > 1 ? wide[c]! * 0.25 : 0;
      out.push({
        kind,
        x: x + (((i * 7 + r * 5) % 5) - 2) * 0.0022,
        z: (i - (row.length - 1) / 2) * wide[c]! + shift,
      });
    });
  });
  // Centred on the army's place, front to back.
  const mid = x / 2;
  for (const f of out) f.x -= mid;
  return out;
}

/**
 * An army that builds itself when first needed (Phase 18e): the map calls `userData.build(low)` as
 * the camera comes near, so a new game does not build every army in the world at once.
 */
export function lazyArmy(a: ArmyMarker): THREE.Group {
  const g = new THREE.Group();
  let walking = false;
  g.userData['walk'] = (on: boolean) => {
    walking = on;
  };
  g.userData['build'] = (low: boolean) => {
    delete g.userData['build'];
    const m = armyModel(a, low);
    g.add(...m.children);
    g.userData['flag'] = m.userData['flag'];
    g.userData['walk'] = m.userData['walk'];
    if (walking) (g.userData['walk'] as ((on: boolean) => void) | undefined)?.(true);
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
 * Phase 18e: the long pennant an army flies under its realm's flag while its realm takes part in
 * a holy war: white with a red cross for the Christian churches, one plain colour for other faiths.
 */
export function pennant(faith: string, y: number): THREE.BufferGeometry[] {
  const cross = CROSS_FAITHS.has(faith);
  const field: RGB = cross ? [236, 230, 214] : (PENNANT[faith] ?? [226, 206, 150]);
  // A long cloth, narrowing to its tip.
  const g = new THREE.BoxGeometry(0.0026, 0.034, 0.17, 1, 1, 10);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) * (1 - 0.8 * ((p.getZ(i) + 0.085) / 0.17)));
  const out = [cloth(g, field, [0, y, 0.085])];
  if (cross)
    for (const [h, w] of [
      [0.022, 0.005],
      [0.005, 0.02],
    ] as const) {
      // Its own small ripple is that of the cloth beneath it.
      const bar = cloth(
        new THREE.BoxGeometry(0.0044, h, w),
        [168, 40, 36],
        [0, y + (h < w ? 0.0025 : 0), 0.026],
      );
      const wave = bar.getAttribute('wave');
      const at = bar.getAttribute('position');
      for (let i = 0; i < wave.count; i++) wave.setX(i, at.getZ(i) / 0.17);
      out.push(bar);
    }
  return out;
}

export function armyModel(a: ArmyMarker, low = false): THREE.Group {
  const banner = rgbOf(a.color);
  const parts: THREE.BufferGeometry[] = [];
  const group = a.group ?? 'latin_west';
  // Where the standard stands: beside the front rank, or at the stern of the first ship.
  let pole: readonly [number, number, number] = [-0.12, 0, -0.06];
  if (a.fleet) {
    const kind = shipKindFor(group, a.culture);
    const n = Math.min(3, Math.max(1, Math.ceil(a.units / 3)));
    for (let i = 0; i < n; i++)
      parts.push(
        ...ship(
          kind,
          banner,
          i === 0 ? 0.04 : -0.1 - (i - 1) * 0.02,
          i === 0 ? 0 : i === 1 ? 0.21 : -0.21,
        ),
      );
  } else {
    const d = DRESS[group] ?? DRESS['latin_west']!;
    const at = ranks(a);
    at.forEach((f, i) => parts.push(figureAt(f.kind, group, banner, f.x, f.z, i, low)));
    const front = Math.max(...at.map((f) => f.x));
    const side = Math.min(...at.map((f) => f.z));
    pole = [front - 0.02, 0, side - 0.056];
    parts.push(...bearer(d, banner, pole[0], pole[2]));
  }
  // The realm's standard (with a crown when a member of the ruling family leads). The flag itself
  // is its own piece (below) that turns to face the camera, so its emblem can be seen.
  const poleH = a.fleet ? 0.34 : 0.27;
  parts.push(part(cyl(0.0032, 0.0036, poleH, 6), DARK, pole));
  if (a.royal)
    parts.push(
      part(
        new THREE.TorusGeometry(0.014, 0.0045, 6, 12),
        [224, 184, 66],
        [pole[0], poleH + 0.012, pole[2]],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  else parts.push(part(cone(0.0075, 0.02, 5), [210, 176, 84], [pole[0], poleH, pole[2]]));
  const geometry = mergeFigures(parts);
  const flagGeometry = mergeFigures([
    cloth(new THREE.BoxGeometry(0.003, 0.07, 0.11, 1, 1, 8), banner, [0, poleH - 0.04, 0.055]),
    ...(a.holy ? pennant(a.holy, poleH - 0.112) : []),
  ]);
  if (a.spent)
    for (const geo of [geometry, flagGeometry]) {
      // An army with no movement left is drawn darker.
      const c = geo.getAttribute('color');
      for (let i = 0; i < c.count; i++)
        c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5);
    }
  const mesh = new THREE.Mesh(geometry, STANDING);
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  // Phase 14b: the flag at the top of the pole, with the realm's emblem on both faces. The map
  // turns it (`userData.flag`) so it faces the camera and flies out to the side.
  const flag = new THREE.Group();
  flag.position.set(...pole);
  const cloth3d = new THREE.Mesh(flagGeometry, STANDING);
  cloth3d.castShadow = true;
  flag.add(cloth3d);
  if (a.emblem) flag.add(emblemOnBanner(a.emblem, poleH));
  g.add(flag);
  g.userData['flag'] = flag;
  // Phase 18e: the legs move only on the march (marching.ts calls this).
  if (!a.fleet)
    g.userData['walk'] = (on: boolean) => {
      mesh.material = on ? MARCHING : STANDING;
    };
  // A number plate showing the units (ships), facing the camera.
  const plate = numberSprite(a.units, a.color);
  plate.position.set(pole[0], poleH + 0.075, pole[2]);
  g.add(plate);
  // Phase 18e: the weather that struck them this turn.
  if (a.struck) g.add(squall(a.struck));
  return g;
}

/** Emblem materials by image URL (drawn once at 128 px from the emblem's SVG). */
const emblemMats = new Map<string, THREE.MeshStandardMaterial>();
function emblemMaterial(url: string): THREE.MeshStandardMaterial {
  let m = emblemMats.get(url);
  if (m) return m;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  m = swayMaterial({ map: tex, transparent: true, alphaTest: 0.35, roughness: 0.8 });
  const img = new Image();
  img.onload = () => {
    canvas.getContext('2d')!.drawImage(img, 0, 0, 128, 128);
    tex.needsUpdate = true;
  };
  img.src = url;
  emblemMats.set(url, m);
  return m;
}

/**
 * The emblem as two small squares on the flag's faces (the flag is a thin cloth across z, from
 * the pole at z 0 to 0.11, facing ±x), with the cloth's ripple weights so both move together.
 */
function emblemOnBanner(url: string, poleH: number): THREE.Mesh {
  const SIZE = 0.058;
  const faces: THREE.BufferGeometry[] = [];
  for (const side of [1, -1]) {
    const g = new THREE.PlaneGeometry(SIZE, SIZE, 6, 1);
    g.rotateY((side * Math.PI) / 2);
    // (The flag's box stands on its base: its middle is 0.035 above poleH − 0.075.)
    g.translate(side * 0.0022, poleH - 0.04, 0.055);
    const pos = g.getAttribute('position');
    const wave = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) wave[i] = Math.max(0, pos.getZ(i)) / 0.11;
    g.setAttribute('wave', new THREE.BufferAttribute(wave, 1));
    faces.push(g);
  }
  const geometry = mergeGeometries(faces)!;
  const mesh = new THREE.Mesh(geometry, emblemMaterial(url));
  mesh.renderOrder = 1;
  return mesh;
}

const spriteCache = new Map<string, THREE.SpriteMaterial>();
function numberSprite(n: number, color: string): THREE.Sprite {
  const key = `${n}|${color}`;
  let mat = spriteCache.get(key);
  if (!mat) {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 40;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1b1b1b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(4, 4, 56, 32, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(String(n), 32, 21);
    ctx.fillText(String(n), 32, 21);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    spriteCache.set(key, mat);
  }
  const s = new THREE.Sprite(mat);
  s.scale.set(0.12, 0.075, 1);
  s.renderOrder = 7;
  return s;
}

export function agentModel(a: AgentMarker): THREE.Object3D {
  const g = mergeFigures(agentFigure(a.kind, rgbOf(a.color)));
  if (a.spent) {
    const c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++)
      c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5);
  }
  const mesh = new THREE.Mesh(g, STANDING);
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}
