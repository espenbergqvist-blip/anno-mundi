/**
 * Settlement signs at far zoom (owner request, December 2026): instead of plain dots, each town
 * shows a shape for its size and kind, in its realm's colour with a dark rim:
 * - village (size 1–2): a small circle;
 * - town (size 3–4): a diamond;
 * - city (size 5–6): a large hexagon;
 * - castle: a triangle;
 * - capital: a star.
 * The shapes grow a little with size within each kind, and keep about the same size on screen at
 * any zoom (the caller passes the zoom scale).
 */
import * as THREE from 'three';
import type { Marker } from '@anno/render';

export type SignKind = 'village' | 'town' | 'city' | 'castle' | 'capital';
const KINDS: readonly SignKind[] = ['village', 'town', 'city', 'castle', 'capital'];

export function signKind(m: Marker): SignKind {
  const tier = m.look?.tier ?? m.rank ?? (m.major ? 4 : 2);
  if (m.look ? m.look.capital : m.major && tier >= 5) return 'capital';
  if (m.look?.castle) return 'castle';
  if (tier >= 5) return 'city';
  if (tier >= 3) return 'town';
  return 'village';
}

/** The sign's radius (world units at scale 1) for its kind and size. */
export function signSize(kind: SignKind, tier: number): number {
  switch (kind) {
    case 'capital':
      return 0.62;
    case 'city':
      return 0.44 + (tier >= 6 ? 0.06 : 0);
    case 'castle':
      return 0.36;
    case 'town':
      return 0.34 + (tier >= 4 ? 0.04 : 0);
    case 'village':
      return tier >= 2 ? 0.25 : 0.2;
  }
}

function starGeometry(points: number, inner: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : inner;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
  // Lie flat: extruded along +z, turned so it rises along +y.
  g.rotateX(-Math.PI / 2);
  return g;
}

function shapeGeometry(kind: SignKind): THREE.BufferGeometry {
  switch (kind) {
    case 'village':
      return new THREE.CylinderGeometry(1, 1, 0.12, 16);
    case 'town': {
      const g = new THREE.CylinderGeometry(1, 1, 0.12, 4);
      return g;
    }
    case 'city': {
      const g = new THREE.CylinderGeometry(1, 1, 0.12, 6);
      g.rotateY(Math.PI / 6);
      return g;
    }
    case 'castle': {
      const g = new THREE.CylinderGeometry(1, 1, 0.12, 3);
      // Point towards the top of the screen (north).
      g.rotateY(Math.PI / 2);
      return g;
    }
    case 'capital':
      return starGeometry(5, 0.45);
  }
}

const RIM = 1.32;

export class TownSigns {
  readonly group = new THREE.Group();
  private readonly fill = new Map<SignKind, THREE.InstancedMesh>();
  private readonly rim = new Map<SignKind, THREE.InstancedMesh>();
  private list: { kind: SignKind; size: number; index: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly rimMat = new THREE.MeshBasicMaterial({ color: 0x1c140c });
  private readonly fillMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  private key = '';
  /** Each sign's last x, y, z and scale (see `place`); emptied when the signs are made again. */
  private last = new Float64Array(0);

  constructor() {
    this.group.renderOrder = 2;
  }

  /** Rebuilds the signs for these markers (in the same order as the positions given later). */
  set(markers: readonly Marker[]): void {
    // Speed pass 4: the same shapes, sizes and colours in the same order need no new signs.
    const key = markers
      .map((m) => {
        const kind = signKind(m);
        return `${kind},${signSize(kind, m.look?.tier ?? m.rank ?? 2)},${m.color}`;
      })
      .join(';');
    if (key === this.key) return;
    this.key = key;
    this.last = new Float64Array(0);
    for (const im of [...this.fill.values(), ...this.rim.values()]) {
      this.group.remove(im);
      im.geometry.dispose();
      im.dispose();
    }
    this.fill.clear();
    this.rim.clear();
    const counts = new Map<SignKind, number>();
    this.list = markers.map((m) => {
      const kind = signKind(m);
      const index = counts.get(kind) ?? 0;
      counts.set(kind, index + 1);
      return { kind, size: signSize(kind, m.look?.tier ?? m.rank ?? 2), index };
    });
    for (const kind of KINDS) {
      const n = counts.get(kind) ?? 0;
      if (!n) continue;
      const geo = shapeGeometry(kind);
      const rim = new THREE.InstancedMesh(geo, this.rimMat, n);
      const fill = new THREE.InstancedMesh(geo, this.fillMat, n);
      for (const im of [rim, fill]) {
        im.frustumCulled = false;
        this.group.add(im);
      }
      this.rim.set(kind, rim);
      this.fill.set(kind, fill);
    }
    markers.forEach((m, i) => {
      const e = this.list[i]!;
      const c = new THREE.Color(m.color);
      // Capitals get a golden fill with the realm's colour in the rim's place would be harder to
      // read; keep the realm's colour, a touch brighter, so the owner stays clear.
      if (e.kind === 'capital') c.lerp(new THREE.Color(0xffffff), 0.12);
      this.fill.get(e.kind)!.setColorAt(e.index, c);
    });
    for (const im of this.fill.values()) if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  /** Places the signs: `pos(i)` gives marker i's x, y, z; `scale` keeps them a steady size on screen. */
  place(pos: (i: number) => [number, number, number] | null, scale: number): void {
    // Speed pass 3: only signs that moved or changed size are written, and the instance lists are
    // sent to the graphics card again only when one of their signs changed.
    if (this.last.length !== this.list.length * 4)
      this.last = new Float64Array(this.list.length * 4).fill(NaN);
    const changed = new Set<THREE.InstancedMesh>();
    this.list.forEach((e, i) => {
      const p = pos(i);
      if (!p) return;
      const j = i * 4;
      if (
        this.last[j] === p[0] &&
        this.last[j + 1] === p[1] &&
        this.last[j + 2] === p[2] &&
        this.last[j + 3] === scale
      )
        return;
      this.last[j] = p[0];
      this.last[j + 1] = p[1];
      this.last[j + 2] = p[2];
      this.last[j + 3] = scale;
      changed.add(this.rim.get(e.kind)!);
      changed.add(this.fill.get(e.kind)!);
      const s = e.size * scale;
      this.m.makeScale(s * RIM, 1, s * RIM);
      this.m.setPosition(p[0], p[1] + 0.06, p[2]);
      this.rim.get(e.kind)!.setMatrixAt(e.index, this.m);
      this.m.makeScale(s, 1.3, s);
      this.m.setPosition(p[0], p[1] + 0.08, p[2]);
      this.fill.get(e.kind)!.setMatrixAt(e.index, this.m);
    });
    for (const im of changed) im.instanceMatrix.needsUpdate = true;
  }

  set visible(v: boolean) {
    this.group.visible = v;
  }

  dispose(): void {
    for (const im of [...this.fill.values(), ...this.rim.values()]) im.dispose();
  }
}
