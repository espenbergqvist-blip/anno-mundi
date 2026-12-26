/**
 * People on the roads near towns (Phase 18c, G9; display only): small parties of pilgrims
 * walking to the holy towns, and ox carts going to market. They show only what the game's state
 * already holds: pilgrims where a known road leads to a holy place that is not under siege, more
 * carts at a town with a better market. Drawn close in only, as two instanced models placed from
 * the time each frame; fewer on Low graphics, standing still when the player asks for less motion.
 * Pilgrims are ordinary travellers: no holy person is ever shown.
 */
import * as THREE from 'three';
import { box, cone, cyl, mergeParts, part, type RGB } from './geometry.ts';
import { groundAt, type HeightField } from './heights.ts';

export interface Way {
  /** Points along the road (world x/z), ending at the town. */
  pts: readonly (readonly [number, number])[];
  kind: 'pilgrims' | 'market';
  /** How many parties or carts. */
  count: number;
  /** Where the town's walls stand on this road, measured back from its end. */
  gate: number;
  seed: number;
}

interface Track extends Way {
  cum: number[];
  /** The stretch walked: from here to there along the road. */
  from: number;
  to: number;
}

const MAX = 160;
/** World units a second. */
const SPEED = { pilgrims: 0.035, market: 0.045 } as const;
/** How far out from a town they are shown on its roads (world units). */
const STRETCH = { pilgrims: 5, market: 2.6 } as const;

const ROBES: RGB[] = [
  [150, 130, 100],
  [122, 104, 84],
  [168, 158, 138],
  [112, 92, 78],
  [140, 116, 100],
  [104, 108, 104],
];

/** A small party in plain travelling clothes with staffs (+x is the way they walk). */
function partyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = 0.05 - i * 0.019 + (i % 2) * 0.006;
    const z = (i % 2 ? 0.0095 : -0.0085) + Math.sin(i * 5) * 0.003;
    const h = 0.02 + (i % 3) * 0.0015;
    parts.push(part(cone(0.0062, h, 6), ROBES[i]!, [x, 0, z]));
    parts.push(part(new THREE.IcosahedronGeometry(0.0031, 0), [178, 142, 112], [x, h + 0.001, z]));
    parts.push(part(cone(0.0052, 0.0028, 6), [150, 126, 82], [x, h + 0.0022, z]));
    if (i % 2 === 0)
      parts.push(part(cyl(0.0006, 0.0006, 0.027, 3), [92, 68, 46], [x + 0.0062, 0, z + 0.0045]));
  }
  return mergeParts(parts);
}

/** An ox cart with its driver walking beside it. */
function cartGeometry(): THREE.BufferGeometry {
  const wood: RGB = [116, 86, 58];
  const ox: RGB = [128, 98, 72];
  const parts = [
    part(box(0.03, 0.0065, 0.016), wood, [-0.018, 0.0072, 0]),
    part(box(0.026, 0.0062, 0.0125), [176, 152, 100], [-0.018, 0.0137, 0]),
    part(box(0.026, 0.0012, 0.0014), wood, [0.008, 0.0088, 0]),
    part(box(0.0185, 0.0085, 0.0082), ox, [0.024, 0.0058, 0]),
    part(box(0.006, 0.0062, 0.0055), ox, [0.0355, 0.0095, 0]),
    part(box(0.0015, 0.0015, 0.0115), [214, 204, 180], [0.0365, 0.0152, 0]),
    part(cone(0.0058, 0.0205, 6), ROBES[1]!, [0.018, 0, 0.0145]),
    part(new THREE.IcosahedronGeometry(0.0031, 0), [178, 142, 112], [0.018, 0.0215, 0.0145]),
  ];
  for (const [x, z] of [
    [0.017, 0.0028],
    [0.017, -0.0028],
    [0.031, 0.0028],
    [0.031, -0.0028],
  ] as const)
    parts.push(part(box(0.0022, 0.0062, 0.0022), ox, [x, 0, z]));
  for (const z of [0.0095, -0.0095])
    parts.push(
      part(
        cyl(0.0066, 0.0066, 0.0016, 10),
        [88, 64, 44],
        [-0.018, 0.0066, z - 0.0008],
        0,
        [1, 1, 1],
        Math.PI / 2,
      ),
    );
  return mergeParts(parts);
}

/** Works out the stretch of a road that is walked; null when it is too short. Exported for tests. */
export function trackOf(w: Way): Track | null {
  if (w.pts.length < 2 || w.count < 1) return null;
  const cum = [0];
  for (let i = 1; i < w.pts.length; i++) {
    const a = w.pts[i - 1]!;
    const b = w.pts[i]!;
    cum.push(cum[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = cum[cum.length - 1]!;
  const to = length - w.gate;
  const from = Math.max(w.gate * 0.8, to - STRETCH[w.kind]);
  return to - from > 0.35 ? { ...w, cum, from, to } : null;
}

export class Wayfarers {
  readonly group = new THREE.Group();
  private readonly f: HeightField;
  private readonly cols: number;
  private tracks: Track[] = [];
  private readonly party: THREE.InstancedMesh;
  private readonly cart: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(f: HeightField, cols: number) {
    this.f = f;
    this.cols = cols;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.party = new THREE.InstancedMesh(partyGeometry(), mat, MAX);
    this.cart = new THREE.InstancedMesh(cartGeometry(), mat, MAX);
    for (const im of [this.party, this.cart]) {
      im.count = 0;
      im.visible = false;
      im.frustumCulled = false;
      im.castShadow = true;
      this.group.add(im);
    }
  }

  setWays(list: readonly Way[]): void {
    this.tracks = list.flatMap((w) => trackOf(w) ?? []);
  }

  /** How many are shown now (tests). */
  get shown(): number {
    return this.party.count + this.cart.count;
  }

  /**
   * Places everyone near the camera (within `radius` of x/z) for the time `t` in seconds. On
   * `low`, every other party is left out and none casts a shadow.
   */
  update(t: number, camX: number, camZ: number, radius: number, show: boolean, low: boolean): void {
    let np = 0;
    let nc = 0;
    if (show)
      for (const w of this.tracks) {
        const end = w.pts[w.pts.length - 1]!;
        const wrap = (x: number) => x - Math.round((x - camX) / this.cols) * this.cols;
        const far = radius + STRETCH[w.kind];
        if (Math.abs(wrap(end[0]) - camX) > far || Math.abs(end[1] - camZ) > far) continue;
        const count = low ? Math.ceil(w.count / 2) : w.count;
        const run = w.to - w.from;
        for (let k = 0; k < count; k++) {
          const u = ((t * SPEED[w.kind]) / run + (k + w.seed) / count) % 1;
          // Carts go in to market and out again; pilgrims are always on their way in.
          const back = w.kind === 'market' && k % 2 === 1;
          const d = w.from + (back ? 1 - u : u) * run;
          let i = 1;
          while (i < w.cum.length - 1 && w.cum[i]! < d) i++;
          const a = w.pts[i - 1]!;
          const b = w.pts[i]!;
          const v = (d - w.cum[i - 1]!) / (w.cum[i]! - w.cum[i - 1]! || 1);
          const x = wrap(a[0] + (b[0] - a[0]) * v);
          const z = a[1] + (b[1] - a[1]) * v;
          if (Math.abs(x - camX) > radius || Math.abs(z - camZ) > radius) continue;
          // Growing in and out at the ends of their stretch, never popping.
          const grow = Math.min(1, u * 12, (1 - u) * 12);
          const sc = 1.5 * grow;
          const dir = back ? -1 : 1;
          const step = Math.abs(Math.sin(t * 6 + k * 2 + w.seed * 9)) * 0.0011;
          this.p.set(x, Math.max(0.004, groundAt(this.f, x, z)) + step, z);
          this.q.setFromAxisAngle(this.up, Math.atan2(-(b[1] - a[1]) * dir, (b[0] - a[0]) * dir));
          this.m.compose(this.p, this.q, this.s.set(sc, sc, sc));
          if (w.kind === 'pilgrims') {
            if (np < MAX) this.party.setMatrixAt(np++, this.m);
          } else if (nc < MAX) this.cart.setMatrixAt(nc++, this.m);
        }
      }
    for (const [im, n] of [
      [this.party, np],
      [this.cart, nc],
    ] as const) {
      im.count = n;
      im.visible = n > 0;
      im.castShadow = !low;
      if (n) im.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(): void {
    this.party.geometry.dispose();
    this.cart.geometry.dispose();
    (this.party.material as THREE.Material).dispose();
  }
}
