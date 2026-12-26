/**
 * Traffic on the trade routes (owner request, December 2026): merchants leading laden pack
 * animals along the roads between trading towns, and small trading ships along the sea lanes
 * between ports, always on the move (the trade view, R, only adds the coloured route lines).
 * Busier routes carry more travellers. They are drawn close in only, a few hundred at most, as
 * two instanced models whose places are worked out each frame from the time: nothing is
 * simulated, and every traveller is always somewhere on its route.
 */
import * as THREE from 'three';
import { groundAt, type HeightField } from './heights.ts';
import { box, cone, cyl, mergeParts, part, type RGB } from './geometry.ts';
import { shipGeometry, type Ship } from './armies.ts';
import { Wakes } from './wakes.ts';

/**
 * Trading ships by the culture of the port they sail from (Phase 14b): cogs in the Latin west,
 * Norse trading ships, dhows, junks and outrigger canoes; elsewhere a plain small trader.
 */
type Trader = Ship | 'trader';
const MERCHANT_SHIP: Readonly<Record<string, Trader>> = {
  latin_west: 'cog',
  norse_gaelic: 'longship',
  slavic_carpathian: 'longship',
  arab_andalusi: 'dhow',
  persianate_turkic: 'dhow',
  nile_horn: 'dhow',
  swahili_southern: 'dhow',
  south_asia: 'dhow',
  east_asia: 'junk',
  southeast_asia: 'outrigger',
  americas_oceania: 'outrigger',
};
const TRADER_KINDS: readonly Trader[] = ['trader', 'cog', 'longship', 'dhow', 'junk', 'outrigger'];
/** Model scale per kind, so they come out about the same length (about 0.3 world units). */
const TRADER_SCALE: Readonly<Record<Trader, number>> = {
  trader: 1.8,
  cog: 1.05,
  longship: 0.85,
  dhow: 0.95,
  junk: 0.95,
  outrigger: 1.1,
  galley: 0.85,
  dromon: 0.75,
  canoe: 1.1,
};

/** One traveller's route: points along it (world x/z), with distance along it so far. */
interface Path {
  pts: [number, number][];
  cum: number[];
  length: number;
  sea: boolean;
  /** Travellers on it (1–4) and their seed. */
  count: number;
  seed: number;
  /** The kind of ship (sea routes). */
  ship: number;
}

const MAX = 600;
const SPEED_LAND = 0.12; // world units per second
const SPEED_SEA = 0.35;

function caravanGeometry(): THREE.BufferGeometry {
  const robe: RGB = [124, 72, 46];
  const sash: RGB = [196, 160, 70];
  const skin: RGB = [190, 150, 116];
  const mule: RGB = [104, 84, 64];
  const pack: RGB = [178, 150, 104];
  const bale: RGB = [146, 60, 46];
  // Merchant walking at the front (+x is the direction of travel), the mule behind.
  return mergeParts([
    part(cone(0.016, 0.05, 7), robe, [0.035, 0.025, 0]),
    part(cyl(0.017, 0.017, 0.006, 7), sash, [0.035, 0.03, 0]),
    part(new THREE.SphereGeometry(0.009, 7, 5), skin, [0.035, 0.057, 0]),
    part(cone(0.011, 0.012, 7), [230, 220, 200], [0.035, 0.066, 0]),
    // A staff.
    part(cyl(0.0015, 0.0015, 0.07, 4), [90, 66, 44], [0.048, 0.035, 0.012]),
    // The mule: body, neck and head, four legs, and its load.
    part(box(0.05, 0.022, 0.018), mule, [-0.02, 0.03, 0]),
    part(box(0.012, 0.02, 0.012), mule, [0.006, 0.042, 0], 0, [1, 1, 1], 0, -0.6),
    part(box(0.016, 0.01, 0.01), mule, [0.014, 0.05, 0]),
    ...[
      [-0.038, -0.006],
      [-0.038, 0.006],
      [-0.004, -0.006],
      [-0.004, 0.006],
    ].map(([x, z]) => part(box(0.005, 0.02, 0.005), mule, [x!, 0.01, z!])),
    part(box(0.032, 0.016, 0.03), pack, [-0.02, 0.047, 0]),
    part(box(0.012, 0.012, 0.034), bale, [-0.03, 0.058, 0]),
  ]);
}

function traderGeometry(): THREE.BufferGeometry {
  const hull: RGB = [96, 66, 40];
  const sail: RGB = [226, 214, 186];
  // A small trading ship, bow at +x.
  return mergeParts([
    part(box(0.12, 0.022, 0.04), hull, [0, 0.008, 0]),
    part(cone(0.02, 0.03, 4), hull, [0.07, 0.008, 0], 0, [1, 1, 1], 0, -Math.PI / 2),
    part(box(0.04, 0.012, 0.03), [120, 84, 50], [-0.04, 0.025, 0]),
    part(cyl(0.002, 0.002, 0.1, 4), [80, 58, 36], [0.005, 0.06, 0]),
    part(box(0.004, 0.06, 0.07), sail, [0.008, 0.07, 0]),
    part(box(0.03, 0.006, 0.012), [170, 140, 90], [-0.01, 0.022, 0]),
  ]);
}

export class Traffic {
  readonly group = new THREE.Group();
  private paths: Path[] = [];
  private readonly land: THREE.InstancedMesh;
  private readonly sea: THREE.InstancedMesh[];
  private readonly seaN: number[];
  /** Foam wakes behind the ships under way. */
  readonly wakes = new Wakes(MAX);
  private readonly f: HeightField;
  private readonly cols: number;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly e = new THREE.Euler();

  constructor(f: HeightField, cols: number) {
    this.f = f;
    this.cols = cols;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    this.land = new THREE.InstancedMesh(caravanGeometry(), mat, MAX);
    this.sea = TRADER_KINDS.map(
      (k) =>
        new THREE.InstancedMesh(
          k === 'trader' ? traderGeometry() : shipGeometry(k, [150, 52, 40]),
          mat,
          k === 'trader' ? MAX : MAX / 4,
        ),
    );
    this.seaN = this.sea.map(() => 0);
    this.group.add(this.wakes.group);
    for (const im of [this.land, ...this.sea]) {
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = true;
      this.group.add(im);
    }
  }

  /** The routes with traffic: points along each, whether by sea, and its yearly value. */
  setPaths(
    list: {
      pts: [number, number][];
      sea: boolean;
      value: number;
      seed: number;
      /** The culture group of the port the route starts from (picks the kind of ship). */
      group?: string;
    }[],
  ): void {
    this.paths = list.flatMap((r) => {
      if (r.pts.length < 2) return [];
      const cum = [0];
      for (let i = 1; i < r.pts.length; i++) {
        const [x0, z0] = r.pts[i - 1]!;
        const [x1, z1] = r.pts[i]!;
        cum.push(cum[i - 1]! + Math.hypot(x1 - x0, z1 - z0));
      }
      const length = cum[cum.length - 1]!;
      if (length < 0.3) return [];
      return [
        {
          pts: r.pts,
          cum,
          length,
          sea: r.sea,
          count: Math.min(4, 1 + Math.floor(r.value / 300)),
          seed: r.seed,
          ship: Math.max(0, TRADER_KINDS.indexOf(MERCHANT_SHIP[r.group ?? ''] ?? 'trader')),
        },
      ];
    });
  }

  /**
   * Places the travellers near the camera (within `radius` of x/z) for the time `t` (seconds);
   * `show` 0 hides them all.
   */
  update(t: number, camX: number, camZ: number, radius: number, show: boolean): void {
    let nl = 0;
    // Close in the caravans are nearer the size of the towns' own people (Phase 18c); farther out
    // they stay large enough to follow.
    const walk = 0.8 + 0.8 * Math.min(1, Math.max(0, (radius - 14) / 24));
    this.seaN.fill(0);
    this.wakes.begin();
    if (show) {
      for (const path of this.paths) {
        // A quick test on the route's ends and middle before placing its travellers.
        const mid = path.pts[Math.floor(path.pts.length / 2)]!;
        const near = (x: number, z: number) => {
          const dx = x - camX - Math.round((x - camX) / this.cols) * this.cols;
          return Math.abs(dx) < radius + path.length && Math.abs(z - camZ) < radius + path.length;
        };
        if (!near(mid[0], mid[1])) continue;
        const speed = path.sea ? SPEED_SEA : SPEED_LAND;
        for (let k = 0; k < path.count; k++) {
          // Each traveller goes there and back, offset along the route.
          const phase = ((t * speed) / path.length + k / path.count + path.seed * 0.618) % 2;
          const forward = phase < 1;
          // Ships keep off the quays at either end (the route's ends are the port towns).
          const end = path.sea ? Math.min(0.6, path.length * 0.2) : 0;
          const d = end + (forward ? phase : 2 - phase) * (path.length - 2 * end);
          let i = 1;
          while (i < path.cum.length - 1 && path.cum[i]! < d) i++;
          const a = path.pts[i - 1]!;
          const b = path.pts[i]!;
          const seg = path.cum[i]! - path.cum[i - 1]! || 1;
          const u = (d - path.cum[i - 1]!) / seg;
          let x = a[0] + (b[0] - a[0]) * u;
          const z = a[1] + (b[1] - a[1]) * u;
          // The copy of the world nearest the camera.
          x -= Math.round((x - camX) / this.cols) * this.cols;
          if (Math.abs(x - camX) > radius || Math.abs(z - camZ) > radius) continue;
          let dx = b[0] - a[0];
          let dz = b[1] - a[1];
          if (!forward) {
            dx = -dx;
            dz = -dz;
          }
          const yaw = Math.atan2(-dz, dx);
          let sz = z;
          if (path.sea) {
            // Ships that share a stretch of water keep a little apart.
            const off = (((path.seed * 7.3 + k * 0.41) % 1) - 0.5) * 0.3 * Math.min(1, d);
            const len = Math.hypot(dx, dz) || 1;
            x += (-dz / len) * off;
            sz += (dx / len) * off;
            const im = this.sea[path.ship]!;
            const n = this.seaN[path.ship]!;
            if (n >= im.instanceMatrix.count) continue;
            const kind = TRADER_KINDS[path.ship]!;
            const sc = TRADER_SCALE[kind];
            const bob = Math.sin(t * 1.7 + k + path.seed) * 0.004;
            this.p.set(x, (kind === 'trader' ? 0.004 : -0.006) + bob, sz);
            // A gentle roll and pitch on the swell.
            this.e.set(
              Math.sin(t * 1.3 + k * 2 + path.seed * 5) * 0.05,
              yaw,
              Math.sin(t * 1.1 + k + path.seed * 3) * 0.025,
              'YXZ',
            );
            this.q.setFromEuler(this.e);
            this.m.compose(this.p, this.q, this.s.set(sc, sc, sc));
            im.setMatrixAt(n, this.m);
            this.seaN[path.ship] = n + 1;
            this.wakes.add(x, sz, yaw, SPEED_SEA, 0.3);
          } else {
            if (nl >= MAX) continue;
            // A walking bob.
            const step = Math.abs(Math.sin(t * 9 + k * 2 + path.seed)) * 0.004;
            this.p.set(x, Math.max(0.004, groundAt(this.f, x, z)) + step, z);
            this.q.setFromAxisAngle(this.up, yaw);
            this.m.compose(this.p, this.q, this.s.set(walk, walk, walk));
            this.land.setMatrixAt(nl++, this.m);
          }
        }
      }
    }
    this.land.count = nl;
    this.land.instanceMatrix.needsUpdate = true;
    this.sea.forEach((im, i) => {
      im.count = this.seaN[i]!;
      im.visible = im.count > 0;
      im.instanceMatrix.needsUpdate = true;
    });
    this.wakes.end();
    this.wakes.update(t);
  }
}
