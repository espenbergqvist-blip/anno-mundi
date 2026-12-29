/**
 * Life on the land and the water, close in only (Phase 14b): flocks of birds wheeling over
 * marshes, river mouths and coasts; small herds of horses, cattle and sheep grazing on steppe and
 * grassland; and fishing boats off coastal towns, some riding at anchor, some working slowly
 * along the shore. Display only: nothing is simulated. The places come from tile hashes (the same
 * every time, so pictures are stable) and every animal's position is worked out each frame from
 * the time. A few hundred instances at most, in five instanced meshes; unseen land (fog of war)
 * stays empty, and nothing is drawn on Low graphics or when zoomed out.
 */
import { fishingBoatGeometry } from './ships.ts';
import * as THREE from 'three';
import type { MapInput, Marker } from '@anno/render';
import { groundAt, heightAt, type HeightField } from './heights.ts';
import { box, cone, mergeParts, part, sendUsed, type RGB } from './geometry.ts';
import { Wakes } from './wakes.ts';

/** Drawn from this camera distance in (world units); fully faded in at WILD_DIST * 0.7. */
export const WILD_DIST = 24;
/** Herds from this distance in. */
const HERD_DIST = 15;
/** Buckets of this many tiles a side, to find the sites near the camera quickly. */
const BUCKET = 8;
const MAX_ANIMALS = 360;
const MAX_BIRDS = 240;
const MAX_BOATS = 120;
/** Bucket offsets around the camera's, nearest first (up to 6 buckets away). */
const RINGS: [number, number][] = [];
for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) RINGS.push([x, z]);
RINGS.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));

function hash(i: number): number {
  let h = Math.imul(i ^ 0x2c1b3c6d, 0x297a2d39);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca77);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

// ---- models (bow or head towards +x, standing on y = 0) ----

function horseGeometry(): THREE.BufferGeometry {
  const coat: RGB = [255, 255, 255];
  const dark: RGB = [60, 46, 34];
  return mergeParts([
    part(
      new THREE.CapsuleGeometry(0.011, 0.034, 3, 6),
      coat,
      [0, 0.036, 0],
      0,
      [1, 1, 0.85],
      0,
      Math.PI / 2,
    ),
    // Neck lowered to graze, and the head near the grass.
    part(box(0.01, 0.03, 0.01), coat, [0.026, 0.018, 0], 0, [1, 1, 1], 0, -2.3),
    part(box(0.018, 0.009, 0.009), coat, [0.045, 0.006, 0], 0, [1, 1, 1], 0, -0.9),
    part(box(0.004, 0.012, 0.004), dark, [0.022, 0.034, 0], 0, [1, 1, 1], 0, -2.3),
    part(box(0.003, 0.02, 0.004), dark, [-0.028, 0.022, 0], 0, [1, 1, 1], 0, 0.3),
    ...[
      [-0.018, -0.006],
      [0.018, -0.006],
      [-0.018, 0.006],
      [0.018, 0.006],
    ].map(([x, z]) => part(box(0.0045, 0.03, 0.0045), coat, [x!, 0, z!])),
  ]);
}

function cattleGeometry(): THREE.BufferGeometry {
  const coat: RGB = [255, 255, 255];
  const horn: RGB = [220, 206, 176];
  return mergeParts([
    part(box(0.05, 0.024, 0.022), coat, [0, 0.022, 0]),
    part(box(0.016, 0.016, 0.014), coat, [0.03, 0.016, 0], 0, [1, 1, 1], 0, -0.5),
    part(box(0.002, 0.004, 0.026), horn, [0.032, 0.026, 0]),
    part(box(0.003, 0.018, 0.003), coat, [-0.026, 0.024, 0], 0, [1, 1, 1], 0, 0.2),
    ...[
      [-0.018, -0.007],
      [0.018, -0.007],
      [-0.018, 0.007],
      [0.018, 0.007],
    ].map(([x, z]) => part(box(0.005, 0.022, 0.005), coat, [x!, 0, z!])),
  ]);
}

function sheepGeometry(): THREE.BufferGeometry {
  const wool: RGB = [255, 255, 255];
  const face: RGB = [58, 50, 44];
  return mergeParts([
    part(new THREE.IcosahedronGeometry(0.013, 1), wool, [0, 0.019, 0], 0, [1.5, 0.9, 1]),
    part(box(0.009, 0.009, 0.008), face, [0.02, 0.012, 0], 0, [1, 1, 1], 0, -0.5),
    ...[
      [-0.009, -0.005],
      [0.009, -0.005],
      [-0.009, 0.005],
      [0.009, 0.005],
    ].map(([x, z]) => part(box(0.003, 0.012, 0.003), face, [x!, 0, z!])),
  ]);
}

function birdGeometry(): THREE.BufferGeometry {
  const body: RGB = [255, 255, 255];
  const wing: RGB = [205, 208, 212];
  const tip: RGB = [60, 60, 64];
  // Wings spread along z (they flap in the shader, by distance from the body).
  return mergeParts([
    part(
      new THREE.CapsuleGeometry(0.0035, 0.014, 2, 5),
      body,
      [0, 0, 0],
      0,
      [1, 1, 1],
      0,
      Math.PI / 2,
    ),
    part(box(0.012, 0.0012, 0.022), wing, [0.001, 0, 0.013], 0, [1, 1, 1], 0.08),
    part(box(0.012, 0.0012, 0.022), wing, [0.001, 0, -0.013], 0, [1, 1, 1], -0.08),
    part(box(0.008, 0.0012, 0.01), tip, [-0.001, 0.0, 0.029], 0, [1, 1, 1], 0.16),
    part(box(0.008, 0.0012, 0.01), tip, [-0.001, 0.0, -0.029], 0, [1, 1, 1], -0.16),
    part(cone(0.002, 0.006, 4), [230, 170, 60], [0.012, 0, 0], 0, [1, 1, 1], 0, -Math.PI / 2),
  ]);
}

// Coat colours (multiplying the white models).
const HORSE_COATS: RGB[] = [
  [110, 72, 44],
  [86, 56, 36],
  [150, 112, 74],
  [60, 46, 38],
  [190, 180, 166],
  [128, 92, 60],
];
const CATTLE_COATS: RGB[] = [
  [120, 82, 54],
  [70, 52, 42],
  [180, 150, 110],
  [210, 200, 184],
  [96, 66, 44],
];
const SHEEP_COATS: RGB[] = [
  [226, 218, 196],
  [210, 200, 176],
  [236, 230, 214],
  [120, 100, 84],
];
const HULLS: readonly RGB[] = [
  [255, 250, 240],
  [232, 214, 196],
  [206, 214, 222],
  [236, 190, 168],
];

const Herd = { Horse: 0, Cattle: 1, Sheep: 2 } as const;
type Herd = (typeof Herd)[keyof typeof Herd];

interface HerdSite {
  x: number;
  z: number;
  tile: number;
  kind: Herd;
  n: number;
  seed: number;
}
interface FlockSite {
  x: number;
  z: number;
  tile: number;
  gulls: boolean;
  n: number;
  seed: number;
}
interface Boat {
  x: number;
  z: number;
  tile: number;
  seed: number;
  /** Radius of the slow circuit it works (0: at anchor). */
  circuit: number;
}

const linear = (c: RGB): THREE.Color =>
  new THREE.Color().setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace);

export class Wildlife {
  readonly group = new THREE.Group();
  private readonly f: HeightField;
  private readonly cols: number;
  private readonly bcols: number;
  private readonly herds = new Map<number, HerdSite[]>();
  private readonly flocks = new Map<number, FlockSite[]>();
  /** Buckets whose herds and flocks have been worked out (on first sight, not at load). */
  private readonly filled = new Set<number>();
  private readonly map: MapInput;
  private boats = new Map<number, Boat[]>();
  private townTiles = new Set<number>();
  private readonly animals: THREE.InstancedMesh[];
  private readonly birds: THREE.InstancedMesh;
  private readonly boatMesh: THREE.InstancedMesh;
  private readonly wakes = new Wakes(MAX_BOATS);
  private readonly fog: Uint8Array;
  private readonly fogOn: { value: number };
  private readonly time = { value: 0 };
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly coats: THREE.Color[][];
  private readonly hulls = HULLS.map(linear);
  private readonly white = new THREE.Color(1, 1, 1);
  private readonly dark = new THREE.Color(0.06, 0.06, 0.07);
  private readonly c = new THREE.Color();
  private low = false;

  constructor(
    map: MapInput,
    f: HeightField,
    /** The fog of war, one byte per tile (255 seen), and whether it is on. */
    fog: Uint8Array,
    fogOn: { value: number },
  ) {
    this.f = f;
    this.cols = map.cols;
    this.bcols = Math.ceil(map.cols / BUCKET);
    this.fog = fog;
    this.fogOn = fogOn;
    this.coats = [HORSE_COATS, CATTLE_COATS, SHEEP_COATS].map((l) => l.map(linear));
    this.map = map;

    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    this.animals = [horseGeometry(), cattleGeometry(), sheepGeometry()].map((g) => {
      const im = new THREE.InstancedMesh(g, mat, MAX_ANIMALS);
      im.castShadow = true;
      return im;
    });
    const birdMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const time = this.time;
    birdMat.onBeforeCompile = (s) => {
      s.uniforms['uWildT'] = time;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWildT;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
{
  // Wing beats, with spells of gliding; each bird keeps its own rhythm.
  float id = float(gl_InstanceID);
  float glide = smoothstep(-0.3, 0.4, sin(uWildT * 0.7 + id * 2.3));
  float beat = sin(uWildT * (11.0 + mod(id, 5.0)) + id * 1.7);
  transformed.y += abs(transformed.z) * beat * 0.8 * glide;
}`,
        );
    };
    birdMat.customProgramCacheKey = () => 'wild-birds';
    this.birds = new THREE.InstancedMesh(birdGeometry(), birdMat, MAX_BIRDS);
    this.boatMesh = new THREE.InstancedMesh(fishingBoatGeometry(), mat, MAX_BOATS);
    this.boatMesh.castShadow = true;
    for (const im of [...this.animals, this.birds, this.boatMesh]) {
      im.count = 0;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      // Allocate the colour buffer now (setColorAt before the first draw).
      im.setColorAt(0, this.white);
      this.group.add(im);
    }
    this.group.add(this.wakes.group);
  }

  private bucketOf(x: number, z: number): number {
    const bx = ((Math.floor(x / BUCKET) % this.bcols) + this.bcols) % this.bcols;
    return Math.floor(z / BUCKET) * this.bcols + bx;
  }

  /** Works out a bucket's herds and flocks (once). */
  private fill(b: number): void {
    if (this.filled.has(b)) return;
    this.filled.add(b);
    const map = this.map;
    const r0 = Math.floor(b / this.bcols) * BUCKET;
    const c0 = (b % this.bcols) * BUCKET;
    const key = (i: number) => map.terrainKeys[map.terrain[i]!] ?? '';
    const coastal = map.flagBits.coastal;
    const river = map.flagBits.riverEast | map.flagBits.riverSouth;
    for (let r = Math.max(2, r0); r < Math.min(map.rows - 2, r0 + BUCKET); r++) {
      const lat = 72 - (r + 0.5) / 4;
      for (let c = c0; c < Math.min(map.cols, c0 + BUCKET); c++) {
        const i = r * map.cols + c;
        const k = key(i);
        const fl = map.flags[i]!;
        const h = hash(i);
        const x = c + 0.25 + hash(i * 7 + 1) * 0.5;
        const z = r + 0.25 + hash(i * 11 + 2) * 0.5;
        // Herds: horses on the steppe, cattle on grassland (zebu in the tropics), sheep on
        // plains and hills; fewer in the far north and none in deserts, forests or mountains.
        let herd: Herd | -1 = -1;
        if (Math.abs(lat) < 62) {
          if (k === 'steppe' && h < 0.16) herd = hash(i * 3) < 0.6 ? Herd.Horse : Herd.Sheep;
          else if (k === 'grassland' && h < 0.12)
            herd = hash(i * 3) < 0.65 ? Herd.Cattle : Herd.Sheep;
          else if (k === 'plains' && h < 0.08) herd = hash(i * 3) < 0.5 ? Herd.Sheep : Herd.Cattle;
          else if (k === 'hills' && h < 0.05) herd = Herd.Sheep;
        }
        if (herd !== -1 && groundAt(this.f, x, z) > 0.02) {
          const list = this.herds.get(this.bucketOf(x, z)) ?? [];
          const n =
            herd === Herd.Sheep
              ? 9 + Math.floor(hash(i * 5) * 10)
              : 4 + Math.floor(hash(i * 5) * (herd === Herd.Horse ? 9 : 6));
          list.push({ x, z, tile: i, kind: herd, n, seed: hash(i * 13) });
          this.herds.set(this.bucketOf(x, z), list);
        }
        // Birds: over marshes, river mouths, along the rivers and here and there on the coasts.
        const wetland = k === 'marsh';
        const onRiver = (fl & river) !== 0;
        const coast = (fl & coastal) !== 0;
        const hb = hash(i * 17 + 3);
        if (
          (wetland && hb < 0.18) ||
          (coast && onRiver && hb < 0.5) ||
          (onRiver && hb < 0.03) ||
          (coast && hb < 0.04)
        ) {
          const list = this.flocks.get(this.bucketOf(x, z)) ?? [];
          list.push({
            x,
            z,
            tile: i,
            gulls: coast && !wetland && Math.abs(lat) > 20,
            n: 5 + Math.floor(hash(i * 19) * 8),
            seed: hash(i * 23),
          });
          this.flocks.set(this.bucketOf(x, z), list);
        }
      }
    }
  }

  /** Coastal towns get fishing boats offshore (bigger towns more). */
  setTowns(list: readonly Marker[]): void {
    // Speed pass 4: a town's boats depend only on its place, size and port, and the land.
    const key = list
      .map((m) => `${m.row},${m.col},${m.look?.tier ?? 2},${m.look?.port ? 1 : 0}`)
      .join(';');
    if (key === this.townsKey) return;
    this.townsKey = key;
    this.boats = new Map();
    this.townTiles = new Set();
    for (const m of list) {
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) this.townTiles.add((m.row + dr) * this.cols + m.col + dc);
      const tier = m.look?.tier ?? 2;
      const id = m.row * this.cols + m.col;
      const want = Math.min(5, 1 + Math.floor(tier * 0.7) + (m.look?.port ? 1 : 0));
      const mine = `${id},${want}`;
      const known = this.boatsOf.get(mine);
      if (known) {
        for (const b of known) this.putBoat(b);
        continue;
      }
      const found: Boat[] = [];
      this.boatsOf.set(mine, found);
      let got = 0;
      for (let k = 0; k < 32 && got < want; k++) {
        const a = hash(id * 31 + k) * Math.PI * 2;
        const rr = 0.6 + hash(id * 37 + k) * 1.4;
        const x = m.col + 0.5 + Math.cos(a) * rr;
        const z = m.row + 0.5 + Math.sin(a) * rr;
        const y = heightAt(this.f, x, z);
        // In open water near the shore, not out in the deep.
        if (y > -0.012 || y < -0.35) continue;
        const seed = hash(id * 41 + k);
        // Some work a slow circuit, if it stays on the water all the way round.
        let circuit = seed < 0.4 ? 0.12 + seed * 0.3 : 0;
        for (let j = 0; j < 8 && circuit > 0; j++) {
          const b = (j / 8) * Math.PI * 2;
          if (heightAt(this.f, x + Math.cos(b) * circuit, z + Math.sin(b) * circuit) > -0.01)
            circuit = 0;
        }
        const boat: Boat = {
          x,
          z,
          tile: Math.floor(z) * this.cols + (((Math.floor(x) % this.cols) + this.cols) % this.cols),
          seed,
          circuit,
        };
        found.push(boat);
        this.putBoat(boat);
        got++;
      }
    }
  }

  private townsKey = '';
  /** The boats found round each town so far, by its place and how many it wants. */
  private readonly boatsOf = new Map<string, readonly Boat[]>();
  private putBoat(b: Boat): void {
    const k = this.bucketOf(b.x, b.z);
    const list = this.boats.get(k) ?? [];
    list.push(b);
    this.boats.set(k, list);
  }

  /** The land has changed (a river moved): the boats are looked for again. */
  forgetTowns(): void {
    this.townsKey = '';
    this.boatsOf.clear();
  }

  /** Low graphics: nothing drawn. */
  setLow(low: boolean): void {
    this.low = low;
  }

  /** Less motion asked for: the herds and boats stand still and no birds hang in the air. */
  setStill(still: boolean): void {
    this.still = still;
  }
  private still = false;

  private seen(tile: number): boolean {
    return this.fogOn.value === 0 || (this.fog[tile] ?? 0) > 127;
  }

  /**
   * Places everything near the camera (target x/z, distance `dist`) for the time `t` in seconds;
   * `show` false hides it all (e.g. the political map).
   */
  update(t: number, camX: number, camZ: number, dist: number, show: boolean): void {
    this.time.value = t;
    const on = show && !this.low && dist < WILD_DIST;
    const na = [0, 0, 0];
    let nb = 0;
    let nboat = 0;
    this.wakes.begin();
    if (on) {
      // Grow in as the camera comes down (scale), rather than popping.
      const grow = Math.min(1, (WILD_DIST - dist) / (WILD_DIST * 0.3));
      const radius = Math.max(5, dist * 1.5);
      // Herds only closer in (they are many and small).
      const herdsOn = dist < HERD_DIST;
      const herdGrow = Math.min(1, (HERD_DIST - dist) / (HERD_DIST * 0.3));
      const reach = Math.ceil(radius / BUCKET);
      const cbx = Math.floor(camX / BUCKET);
      const cbz = Math.floor(camZ / BUCKET);
      const wrap = (x: number) => x - Math.round((x - camX) / this.cols) * this.cols;
      const near = (x: number, z: number) =>
        Math.abs(x - camX) < radius && Math.abs(z - camZ) < radius;
      // Nearest buckets first, so the caps leave out the farthest.
      for (const [ox, oz] of RINGS) {
        if (Math.abs(ox) > reach || Math.abs(oz) > reach) continue;
        const bz = cbz + oz;
        if (bz < 0) continue;
        const bx = cbx + ox;
        const b = bz * this.bcols + (((bx % this.bcols) + this.bcols) % this.bcols);
        this.fill(b);
        for (const h of herdsOn ? (this.herds.get(b) ?? []) : []) {
          const hx = wrap(h.x);
          if (!near(hx, h.z) || !this.seen(h.tile) || this.townTiles.has(h.tile)) continue;
          const im = this.animals[h.kind]!;
          // The herd drifts slowly about its pasture.
          const drift = t * 0.012 + h.seed * 50;
          const cx = hx + Math.sin(drift) * 0.18;
          const cz = h.z + Math.sin(drift * 0.77 + 1.3) * 0.18;
          const dirX = Math.cos(drift);
          const dirZ = Math.cos(drift * 0.77 + 1.3) * 0.77;
          const heading = Math.atan2(-dirZ, dirX);
          const spread = h.kind === Herd.Sheep ? 0.09 : h.kind === Herd.Horse ? 0.2 : 0.15;
          for (let k = 0; k < h.n && na[h.kind]! < MAX_ANIMALS; k++) {
            const hs = hash(h.tile * 53 + k);
            const ang = hs * Math.PI * 2;
            const rr = Math.sqrt(hash(h.tile * 59 + k)) * spread;
            // Each animal ambles a little on its own.
            const own = t * 0.05 + hs * 20;
            const x = cx + Math.cos(ang) * rr + Math.sin(own) * 0.015;
            const z = cz + Math.sin(ang) * rr + Math.cos(own * 1.3) * 0.015;
            const y = groundAt(this.f, x, z);
            if (y < 0.012) continue;
            const yaw = heading + (hash(h.tile * 61 + k) - 0.5) * 2.2 + Math.sin(own * 0.5) * 0.3;
            const sc = (h.kind === Herd.Sheep ? 0.95 : 1) * (0.9 + hs * 0.2) * herdGrow;
            this.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
            this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sc, sc, sc));
            const n = na[h.kind]!;
            im.setMatrixAt(n, this.m);
            const coats = this.coats[h.kind]!;
            im.setColorAt(n, coats[Math.floor(hash(h.tile * 67 + k) * coats.length)]!);
            na[h.kind] = n + 1;
          }
        }
        for (const fl of this.still ? [] : (this.flocks.get(b) ?? [])) {
          const fx = wrap(fl.x);
          if (!near(fx, fl.z) || !this.seen(fl.tile)) continue;
          const ground = groundAt(this.f, fl.x, fl.z);
          // The flock wheels about a point that itself wanders over the wetland.
          const w = t * 0.03 + fl.seed * 40;
          const ox = fx + Math.sin(w) * 0.3;
          const oz = fl.z + Math.cos(w * 0.8) * 0.3;
          const R = 0.18 + fl.seed * 0.22;
          const spin = (fl.seed < 0.5 ? 1 : -1) * (0.35 + fl.seed * 0.2);
          for (let k = 0; k < fl.n && nb < MAX_BIRDS; k++) {
            const hk = hash(fl.tile * 71 + k);
            const a = t * spin + k * 0.45 + hk * 0.6;
            const r = R * (0.75 + hk * 0.5);
            const x = ox + Math.cos(a) * r;
            const z = oz + Math.sin(a) * r;
            const y = ground + 0.22 + hk * 0.12 + Math.sin(t * 0.9 + k) * 0.025;
            // Flying along the circle (tangent), banking into the turn.
            const heading = Math.atan2(-Math.cos(a) * spin, -Math.sin(a) * spin);
            this.e.set(spin > 0 ? 0.35 : -0.35, heading, 0, 'YXZ');
            this.q.setFromEuler(this.e);
            const sc = 1.0 * grow;
            this.m.compose(this.p.set(x, y, z), this.q, this.s.set(sc, sc, sc));
            this.birds.setMatrixAt(nb, this.m);
            // Gulls white; marsh birds a mix of dark ducks and pale herons.
            this.birds.setColorAt(nb, fl.gulls || hk < 0.3 ? this.white : this.dark);
            nb++;
          }
        }
        for (const bt of this.boats.get(b) ?? []) {
          if (nboat >= MAX_BOATS) break;
          let x = wrap(bt.x);
          let z = bt.z;
          if (!near(x, z) || !this.seen(bt.tile)) continue;
          let heading = bt.seed * 20 + Math.sin(t * 0.1 + bt.seed * 9) * 0.6;
          let speed = 0;
          if (bt.circuit > 0) {
            // Working slowly round a circuit (keeping to the water it started in).
            const a = t * 0.08 * (bt.seed < 0.2 ? 1 : -1) + bt.seed * 30;
            x += Math.cos(a) * bt.circuit;
            z += Math.sin(a) * bt.circuit;
            const dir = bt.seed < 0.2 ? 1 : -1;
            heading = Math.atan2(-Math.cos(a) * dir, -Math.sin(a) * dir);
            speed = 0.08 * bt.circuit * 8;
          }
          // (Riding high enough that the swell never washes over the open hull.)
          const bob = 0.009 + Math.sin(t * 1.6 + bt.seed * 30) * 0.003;
          this.e.set(
            Math.sin(t * 1.2 + bt.seed * 17) * 0.08,
            heading,
            Math.sin(t * 0.9 + bt.seed * 11) * 0.04,
            'YXZ',
          );
          this.q.setFromEuler(this.e);
          const sc = 1.7 * grow;
          this.m.compose(this.p.set(x, bob, z), this.q, this.s.set(sc, sc, sc));
          this.boatMesh.setMatrixAt(nboat, this.m);
          this.boatMesh.setColorAt(
            nboat,
            this.hulls[Math.floor(bt.seed * 97) % this.hulls.length]!,
          );
          nboat++;
          if (speed > 0) this.wakes.add(x, z, heading, speed, 0.12 * grow);
        }
      }
    }
    for (const [im, n] of [
      ...this.animals.map((a, i) => [a, na[i]!] as const),
      [this.birds, nb] as const,
      [this.boatMesh, nboat] as const,
    ]) {
      im.count = n;
      // (Kept visible when empty: the shaders compile up front, not when first zooming in.)
      sendUsed(im.instanceMatrix, n);
      if (im.instanceColor) sendUsed(im.instanceColor, n);
    }
    this.wakes.end();
    this.wakes.update(t);
  }

  /** Tests and tools: how many of each are drawn now. */
  counts(): { animals: number; birds: number; boats: number } {
    return {
      animals: this.animals.reduce((s, im) => s + im.count, 0),
      birds: this.birds.count,
      boats: this.boatMesh.count,
    };
  }

  dispose(): void {
    for (const im of [...this.animals, this.birds, this.boatMesh]) im.geometry.dispose();
    this.wakes.dispose();
  }
}
