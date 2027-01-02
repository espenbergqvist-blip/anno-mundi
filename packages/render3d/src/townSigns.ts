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
 *
 * From the middle zoom outward they thin out, so that the names of the realms can be read (owner
 * request, 31 December 2026): villages go first, then towns and castles; capitals and great cities
 * stay, smaller. The player's own towns stay as small marks. A town that is chosen, besieged,
 * rioting or just taken keeps its full sign at every zoom.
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

/** What a town is to the thinning: `urgent` never thins, `own` and `great` only shrink. */
export type SignRole = 'urgent' | 'great' | 'own' | 'town' | 'village';

export function signRole(m: Marker): SignRole {
  if (m.besieged || m.mood === 'riot' || m.flash) return 'urgent';
  const kind = signKind(m);
  if (kind === 'capital' || kind === 'city' || m.look?.greatCity) return 'great';
  if (m.mine) return 'own';
  return kind === 'village' ? 'village' : 'town';
}

/** Camera distances between which signs of each role shrink, and what is left of them at the end. */
const THIN: Record<SignRole, { from: number; to: number; least: number }> = {
  urgent: { from: 0, to: 1, least: 1 },
  great: { from: 170, to: 380, least: 0.64 },
  own: { from: 165, to: 340, least: 0.45 },
  town: { from: 190, to: 330, least: 0 },
  village: { from: 160, to: 270, least: 0 },
};
/** Smaller than this share of its full size, a sign is left out: nobody could tell or hit it. */
const TOO_SMALL = 0.22;

/** The share of its full size that a sign of this role has at a camera distance (0: not drawn). */
export function signShare(role: SignRole, dist: number): number {
  const { from, to, least } = THIN[role];
  const t = Math.min(1, Math.max(0, (dist - from) / (to - from)));
  const share = 1 - (1 - least) * t * t * (3 - 2 * t);
  return share < TOO_SMALL ? 0 : share;
}

/** A flat star: triangles round its middle, as the other shapes have them (see `RIM_LIGHT`). */
function starGeometry(points: number, inner: number): THREE.BufferGeometry {
  const n = points * 2;
  const corner = (i: number): [number, number, number] => {
    const a = ((i % n) / n) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 1 : inner;
    return [Math.cos(a) * r, 0.06, Math.sin(a) * r];
  };
  const at: number[] = [];
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    at.push(0, 0.06, 0, ...corner(i + 1), ...corner(i));
    out.push(0, 1, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('outward', new THREE.Float32BufferAttribute(out, 1));
  g.computeVertexNormals();
  return g;
}

/** How far out each corner lies: 0 in the middle, 1 on the outline. */
function withOut(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const out = Float32Array.from({ length: p.count }, (_, i) =>
    Math.min(1, Math.round(Math.hypot(p.getX(i), p.getZ(i)))),
  );
  return g.setAttribute('outward', new THREE.BufferAttribute(out, 1));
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

const RIM = 1.42;
/** From here on outwards (1 is the outline) the rim is light: it parts the sign from dark woods. */
const RIM_LIGHT = 0.88;

/** A plain colour, drawn as if a little nearer: far out no hill or shore cuts a piece off a sign. */
function signMaterial(color: number, rim = false): THREE.MeshBasicMaterial {
  // (In the realm's own colour: the landscape's light and its curve made it dull.)
  const m = new THREE.MeshBasicMaterial({ color, toneMapped: false });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
gl_Position = projectionMatrix * vec4(mvPosition.xyz * 0.992, 1.0);${rim ? '\nvOut = outward;' : ''}`,
    );
    if (!rim) return;
    s.vertexShader = `attribute float outward;\nvarying float vOut;\n${s.vertexShader}`;
    s.fragmentShader = `varying float vOut;\n${s.fragmentShader}`.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.67, 0.50), step(${RIM_LIGHT.toFixed(2)}, vOut));`,
    );
  };
  m.customProgramCacheKey = () => `town-sign${rim ? ' rim' : ''}`;
  return m;
}

export class TownSigns {
  readonly group = new THREE.Group();
  private readonly fill = new Map<SignKind, THREE.InstancedMesh>();
  private readonly rim = new Map<SignKind, THREE.InstancedMesh>();
  private list: { kind: SignKind; role: SignRole; size: number; index: number }[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly rimMat = signMaterial(0x1c140c, true);
  private readonly fillMat = signMaterial(0xffffff);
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
        return `${kind},${signRole(m)},${signSize(kind, m.look?.tier ?? m.rank ?? 2)},${m.color}`;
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
      return { kind, role: signRole(m), size: signSize(kind, m.look?.tier ?? m.rank ?? 2), index };
    });
    for (const kind of KINDS) {
      const n = counts.get(kind) ?? 0;
      if (!n) continue;
      const shape = shapeGeometry(kind);
      const geo = shape.getAttribute('outward') ? shape : withOut(shape);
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
      if (e.kind === 'capital') c.lerp(new THREE.Color(0xffffff), 0.05);
      this.fill.get(e.kind)!.setColorAt(e.index, c);
    });
    for (const im of this.fill.values()) if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }

  /**
   * Places the signs: `pos(i)` gives marker i's x, y, z; `scale` keeps them a steady size on screen;
   * `dist` is the camera's distance, for thinning them out, and `chosen` the marker never thinned.
   */
  place(
    pos: (i: number) => [number, number, number] | null,
    scale: number,
    dist: number,
    chosen = -1,
  ): void {
    // Speed pass 3: only signs that moved or changed size are written, and the instance lists are
    // sent to the graphics card again only when one of their signs changed.
    if (this.last.length !== this.list.length * 4)
      this.last = new Float64Array(this.list.length * 4).fill(NaN);
    const changed = new Set<THREE.InstancedMesh>();
    const shares = {} as Record<SignRole, number>;
    for (const role of Object.keys(THIN) as SignRole[]) shares[role] = signShare(role, dist);
    this.list.forEach((e, i) => {
      const p = pos(i);
      if (!p) return;
      const j = i * 4;
      const s = e.size * scale * (i === chosen ? 1 : shares[e.role]);
      if (
        this.last[j] === p[0] &&
        this.last[j + 1] === p[1] &&
        this.last[j + 2] === p[2] &&
        this.last[j + 3] === s
      )
        return;
      this.last[j] = p[0];
      this.last[j + 1] = p[1];
      this.last[j + 2] = p[2];
      this.last[j + 3] = s;
      changed.add(this.rim.get(e.kind)!);
      changed.add(this.fill.get(e.kind)!);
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
