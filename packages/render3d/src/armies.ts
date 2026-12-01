/**
 * Armies, fleets and agents on the 3D map (Phase 10). Armies are a small body of soldiers in their
 * culture's dress under the realm's banner (riders when the army is mostly mounted); fleets are
 * ships of their culture (longships, galleys, dhows, junks, canoes); agents are robed figures.
 */
import * as THREE from 'three';
import type { AgentMarker, ArmyMarker } from '@anno/render';
import { box, cloth, cone, cyl, mergeParts, part, swayMaterial, type RGB } from './geometry.ts';

const MAT = swayMaterial({
  vertexColors: true,
  roughness: 0.75,
  metalness: 0.05,
});
const SKIN: RGB = [196, 156, 120];
const DARK: RGB = [60, 44, 30];
const STEEL: RGB = [150, 154, 160];
const HORSE: RGB = [110, 76, 48];
const WOOD: RGB = [112, 78, 48];

/** How soldiers of each culture group dress (body, helmet or headgear, shield shape). */
const DRESS: Record<
  string,
  { body: RGB; head: RGB; shield: 'kite' | 'round' | 'oval' | 'none' | 'square' }
> = {
  latin_west: { body: [130, 130, 140], head: STEEL, shield: 'kite' },
  norse_gaelic: { body: [110, 96, 80], head: STEEL, shield: 'round' },
  slavic_carpathian: { body: [120, 92, 70], head: STEEL, shield: 'round' },
  byzantine_caucasus: { body: [150, 60, 60], head: STEEL, shield: 'oval' },
  arab_andalusi: { body: [220, 214, 196], head: [230, 226, 214], shield: 'round' },
  persianate_turkic: { body: [70, 90, 140], head: STEEL, shield: 'round' },
  steppe: { body: [150, 110, 70], head: [120, 80, 50], shield: 'round' },
  sahelian: { body: [220, 210, 180], head: [60, 60, 70], shield: 'oval' },
  nile_horn: { body: [226, 220, 204], head: [70, 50, 40], shield: 'round' },
  swahili_southern: { body: [200, 180, 140], head: [60, 44, 30], shield: 'oval' },
  south_asia: { body: [210, 180, 120], head: [220, 200, 170], shield: 'round' },
  east_asia: { body: [90, 70, 60], head: [70, 60, 50], shield: 'square' },
  southeast_asia: { body: [170, 120, 60], head: [150, 110, 50], shield: 'oval' },
  mesoamerica: { body: [226, 220, 200], head: [40, 120, 110], shield: 'round' },
  andes: { body: [160, 60, 50], head: [200, 160, 40], shield: 'square' },
  americas_oceania: { body: [150, 110, 80], head: [60, 44, 30], shield: 'none' },
};

type Ship = 'longship' | 'galley' | 'dhow' | 'junk' | 'canoe';
const SHIP: Record<string, Ship> = {
  latin_west: 'galley',
  norse_gaelic: 'longship',
  slavic_carpathian: 'longship',
  byzantine_caucasus: 'galley',
  arab_andalusi: 'dhow',
  persianate_turkic: 'dhow',
  steppe: 'galley',
  sahelian: 'canoe',
  nile_horn: 'dhow',
  swahili_southern: 'dhow',
  south_asia: 'dhow',
  east_asia: 'junk',
  southeast_asia: 'junk',
  mesoamerica: 'canoe',
  andes: 'canoe',
  americas_oceania: 'canoe',
};

const rgbOf = (css: string): RGB => {
  const c = new THREE.Color(css);
  return [c.r, c.g, c.b];
};
const dim = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];

function soldier(
  d: (typeof DRESS)[string],
  banner: RGB,
  x: number,
  z: number,
  mounted: boolean,
): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  let y = 0;
  if (mounted) {
    out.push(part(box(0.11, 0.045, 0.04), HORSE, [x, 0.05, z]));
    for (const [dx, dz] of [
      [-0.04, -0.013],
      [0.04, -0.013],
      [-0.04, 0.013],
      [0.04, 0.013],
    ] as const)
      out.push(part(box(0.012, 0.05, 0.012), HORSE, [x + dx, 0, z + dz]));
    out.push(part(box(0.03, 0.04, 0.025), HORSE, [x + 0.06, 0.08, z]));
    y = 0.08;
  }
  out.push(part(cyl(0.016, 0.022, 0.06, 7), d.body, [x, y, z]));
  if (!mounted) out.push(part(box(0.03, 0.03, 0.016), DARK, [x, 0, z]));
  out.push(part(new THREE.SphereGeometry(0.014, 7, 5), SKIN, [x, y + 0.072, z]));
  out.push(
    part(new THREE.SphereGeometry(0.0155, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), d.head, [
      x,
      y + 0.074,
      z,
    ]),
  );
  // A spear and a shield in the realm's colour.
  out.push(part(cyl(0.0025, 0.0025, 0.16, 4), WOOD, [x + 0.022, y, z]));
  out.push(part(cone(0.006, 0.02, 4), STEEL, [x + 0.022, y + 0.16, z]));
  if (d.shield !== 'none') {
    const sh =
      d.shield === 'kite'
        ? new THREE.CylinderGeometry(0.022, 0.006, 0.05, 3)
        : d.shield === 'square'
          ? new THREE.BoxGeometry(0.034, 0.044, 0.004)
          : d.shield === 'oval'
            ? new THREE.CylinderGeometry(0.018, 0.018, 0.004, 10)
            : new THREE.CylinderGeometry(0.02, 0.02, 0.004, 12);
    const rx = d.shield === 'kite' || d.shield === 'square' ? 0 : Math.PI / 2;
    const sc: [number, number, number] = d.shield === 'oval' ? [1, 1, 1.5] : [1, 1, 1];
    out.push(part(sh, banner, [x - 0.002, y + 0.04, z + 0.022], 0, sc, rx));
  }
  return out;
}

function ship(kind: Ship, banner: RGB, x: number, z: number): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const hull: RGB = kind === 'longship' ? [70, 48, 32] : kind === 'junk' ? [96, 70, 46] : WOOD;
  const deck = dim(hull, 1.25);
  if (kind === 'canoe') {
    // A double canoe with a crab-claw sail.
    for (const dz of [-0.035, 0.035]) {
      out.push(part(box(0.2, 0.02, 0.026), hull, [x, 0, z + dz]));
      out.push(
        part(cone(0.013, 0.04, 4), hull, [x + 0.12, 0.01, z + dz], 0, [1, 1, 1], 0, -Math.PI / 2),
      );
    }
    out.push(part(box(0.05, 0.006, 0.1), deck, [x, 0.02, z]));
    out.push(part(cyl(0.002, 0.002, 0.11, 4), DARK, [x, 0.02, z]));
    out.push(
      part(cone(0.05, 0.11, 3), [214, 196, 150], [x - 0.01, 0.04, z], Math.PI / 2, [1, 1, 0.12]),
    );
    return out;
  }
  const L = kind === 'galley' ? 0.3 : kind === 'longship' ? 0.28 : kind === 'junk' ? 0.24 : 0.24;
  const W = kind === 'junk' ? 0.08 : 0.06;
  // Hull: a long low body with a pointed bow (and a raised stern on dhows and junks).
  out.push(part(box(L, 0.035, W), hull, [x, 0, z]));
  out.push(
    part(
      cone(W / 2, 0.08, 4),
      hull,
      [x + L / 2 + 0.035, 0.018, z],
      Math.PI / 4,
      [1, 1, 1],
      0,
      -Math.PI / 2,
    ),
  );
  out.push(part(box(L * 0.92, 0.008, W * 0.8), deck, [x, 0.035, z]));
  if (kind === 'dhow' || kind === 'junk')
    out.push(part(box(0.06, 0.03, W), hull, [x - L / 2 + 0.03, 0.035, z]));
  if (kind === 'longship') {
    // A curling prow and a row of shields along the side.
    out.push(
      part(cyl(0.004, 0.006, 0.07, 5), hull, [x + L / 2 + 0.05, 0.03, z], 0, [1, 1, 1], 0, -0.4),
    );
    for (let i = 0; i < 6; i++)
      out.push(
        part(
          cyl(0.012, 0.012, 0.004, 10),
          i % 2 ? banner : [220, 200, 60],
          [x - L * 0.3 + i * L * 0.12, 0.03, z + W / 2 + 0.002],
          0,
          [1, 1, 1],
          Math.PI / 2,
        ),
      );
  }
  if (kind === 'galley')
    for (let i = 0; i < 7; i++)
      for (const side of [-1, 1])
        out.push(
          part(
            box(0.004, 0.003, 0.07),
            WOOD,
            [x - L * 0.35 + i * L * 0.1, 0.025, z + side * (W / 2 + 0.03)],
            0,
            [1, 1, 1],
            side * 0.35,
          ),
        );
  // Mast and sail.
  out.push(part(cyl(0.003, 0.003, 0.2, 5), DARK, [x, 0.04, z]));
  if (kind === 'dhow')
    out.push(
      part(cone(0.07, 0.17, 3), [236, 228, 208], [x, 0.07, z], Math.PI / 2, [1, 1, 0.1], 0, 0.3),
    );
  else if (kind === 'junk') {
    for (let i = 0; i < 4; i++)
      out.push(part(box(0.1 - i * 0.012, 0.03, 0.004), [176, 112, 64], [x, 0.08 + i * 0.033, z]));
  } else {
    const sail: RGB = kind === 'longship' ? banner : [234, 226, 206];
    out.push(part(box(0.11, 0.1, 0.004), sail, [x, 0.1, z]));
    if (kind === 'longship') out.push(part(box(0.11, 0.02, 0.005), [230, 220, 200], [x, 0.12, z]));
  }
  return out;
}

export function armyModel(a: ArmyMarker): THREE.Object3D {
  const banner = rgbOf(a.color);
  const parts: THREE.BufferGeometry[] = [];
  const group = a.group ?? 'latin_west';
  if (a.fleet) {
    const kind = SHIP[group] ?? 'galley';
    const n = Math.min(3, Math.max(1, Math.ceil(a.units / 3)));
    for (let i = 0; i < n; i++)
      parts.push(...ship(kind, banner, (i - (n - 1) / 2) * 0.12, (i % 2) * 0.16 - 0.06));
  } else {
    const d = DRESS[group] ?? DRESS['latin_west']!;
    const n = Math.min(6, Math.max(2, Math.ceil(a.units / 3)));
    const mounted = Math.round((n * (a.mountedPct ?? 0)) / 100);
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 3);
      const colI = i % 3;
      parts.push(
        ...soldier(d, banner, (colI - 1) * 0.075 + row * 0.03, row * 0.08 - 0.03, i < mounted),
      );
    }
  }
  // The realm's standard (with a crown when a member of the ruling family leads).
  const poleH = a.fleet ? 0.34 : 0.3;
  parts.push(part(cyl(0.004, 0.004, poleH, 5), DARK, [-0.12, 0, -0.06]));
  parts.push(cloth(box(0.003, 0.07, 0.11), banner, [-0.12, poleH - 0.075, -0.005]));
  if (a.royal)
    parts.push(
      part(
        new THREE.TorusGeometry(0.02, 0.006, 6, 10),
        [220, 180, 60],
        [-0.12, poleH + 0.02, -0.06],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  const geometry = mergeParts(parts);
  if (a.spent) {
    // An army with no movement left is drawn darker.
    const c = geometry.getAttribute('color');
    for (let i = 0; i < c.count; i++)
      c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5);
  }
  const mesh = new THREE.Mesh(geometry, MAT);
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  // A number plate showing the units (ships), facing the camera.
  g.add(numberSprite(a.units, a.color));
  return g;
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
  s.position.set(-0.12, 0.4, -0.06);
  s.renderOrder = 7;
  return s;
}

const AGENT_COLOR: Record<string, RGB> = {
  diplomat: [70, 90, 160],
  spy: [50, 50, 56],
  merchant: [190, 150, 60],
  cleric: [230, 226, 214],
  assassin: [110, 30, 30],
  princess: [170, 80, 140],
};

export function agentModel(a: AgentMarker): THREE.Object3D {
  const banner = rgbOf(a.color);
  const robe = AGENT_COLOR[a.kind] ?? [120, 120, 120];
  const parts = [
    part(cone(0.035, 0.11, 9), robe, [0, 0, 0]),
    part(new THREE.SphereGeometry(0.018, 8, 6), SKIN, [0, 0.115, 0]),
    part(cyl(0.02, 0.02, 0.008, 9), banner, [0, 0.13, 0]),
    part(cyl(0.003, 0.003, 0.18, 4), WOOD, [0.03, 0, 0]),
  ];
  const g = mergeParts(parts);
  if (a.spent) {
    const c = g.getAttribute('color');
    for (let i = 0; i < c.count; i++)
      c.setXYZ(i, c.getX(i) * 0.5, c.getY(i) * 0.5, c.getZ(i) * 0.5);
  }
  const mesh = new THREE.Mesh(g, MAT);
  mesh.castShadow = true;
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}
