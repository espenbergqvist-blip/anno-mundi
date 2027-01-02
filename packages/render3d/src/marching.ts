/**
 * Marching armies and sailing fleets (Phase 14b, display only). When an army or fleet has moved,
 * the map is given the route it walked (`trail`, tiles from where it stood to where it stands);
 * instead of jumping, it walks the route over one to four seconds, turned the way it goes. On the
 * march it raises dust in dry land, leaves a dark trail in snow, and is ferried across rivers on
 * a small boat. Nothing here touches the game: the army already stands at the end of its route.
 */
import * as THREE from 'three';
import type { MapInput } from '@anno/render';
import { groundAt, type HeightField } from './heights.ts';
import { box, cyl, mergeParts, part } from './geometry.ts';
import { Wakes } from './wakes.ts';
import { CM } from './sculpt.ts';
import { GAITS, gaitFor, PACES } from './skeleton.ts';
import type { Going } from './crowd.ts';

/** Seconds per tile of the route, and the shortest and longest march. */
const SEC_PER_TILE = 0.32;
const MIN_SEC = 1;
const MAX_SEC = 4;
/** Seconds in which those who stand fall into step, and stand again. */
const START_SEC = 0.2;
const STOP_SEC = 0.25;

export interface MarchPoint {
  x: number;
  z: number;
  /** The tile this point stands for (for dust, snow and rivers), or -1. */
  tile: number;
}

/** Whether a step from tile `a` to the neighbouring tile `b` crosses a river. Exported for tests. */
export function crossesRiver(map: MapInput, a: number, b: number): boolean {
  const cols = map.cols;
  const { riverEast, riverSouth } = map.flagBits;
  const ac = a % cols;
  const ar = Math.floor(a / cols);
  const bc = b % cols;
  const br = Math.floor(b / cols);
  let dc = bc - ac;
  if (dc > 1) dc -= cols;
  if (dc < -1) dc += cols;
  const dr = br - ar;
  const flag = (c: number, r: number) =>
    r < 0 || r >= map.rows ? 0 : (map.flags[r * cols + (((c % cols) + cols) % cols)] ?? 0);
  // A step east or west crosses the edge east of the western tile; north or south, the edge
  // south of the northern tile.
  const ew = (c: number, r: number, d: number) =>
    d === 0 ? false : (flag(d > 0 ? c : c - 1, r) & riverEast) !== 0;
  const ns = (c: number, r: number, d: number) =>
    d === 0 ? false : (flag(c, d > 0 ? r : r - 1) & riverSouth) !== 0;
  if (dr === 0) return ew(ac, ar, dc);
  if (dc === 0) return ns(ac, ar, dr);
  // Diagonal: the river lies between the tiles when both ways round (east then south, or
  // south then east) meet water on one of their two steps.
  const way1 = ew(ac, ar, dc) || ns(ac + dc, ar, dr);
  const way2 = ns(ac, ar, dr) || ew(ac, ar + dr, dc);
  return way1 && way2;
}

/** What a marching army stirs up on a tile: 0 nothing, 1 dust, 2 a trail in snow. */
export type Ground = 0 | 1 | 2;

interface March {
  obj: THREE.Object3D;
  entry: { x: number; z: number; y: number };
  pts: MarchPoint[];
  cum: number[];
  length: number;
  t0: number;
  sec: number;
  fleet: boolean;
  boat: THREE.Object3D | null;
  nextPuff: number;
  /** One person on the road (an agent): no dust, and a small boat over rivers. */
  lone: boolean;
  /** Phase 17a (M3): called when the march ends (a merged army is then taken off the map). */
  onDone?: () => void;
}

const BOAT = (() => {
  const wood: [number, number, number] = [92, 64, 40];
  return mergeParts([
    part(box(0.34, 0.02, 0.16), wood, [0, -0.01, 0]),
    part(box(0.34, 0.03, 0.012), wood, [0, 0.005, 0.075]),
    part(box(0.34, 0.03, 0.012), wood, [0, 0.005, -0.075]),
    part(cyl(0.004, 0.004, 0.12, 4), [70, 50, 34], [0.19, 0.03, 0.04]),
  ]);
})();
const BOAT_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });

/** Dust lives for so many seconds, and rises; marks in snow stay on the ground. */
const DUST_SEC = 1.8;
const MARK_SEC = 7;

/** Soft puffs of dust and dark marks in snow, from a ring of a few hundred points. */
class Puffs {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly born: Float32Array;
  private readonly kind: Float32Array;
  private readonly size: Float32Array;
  private next = 0;
  /** Puffs made so far (tests). */
  made = 0;
  /** When the last of them is gone. */
  private until = -Infinity;
  readonly time = { value: 0 };
  readonly scale = { value: 100 };
  static readonly N = 2400;
  constructor() {
    const n = Puffs.N;
    this.pos = new Float32Array(n * 3);
    this.born = new Float32Array(n).fill(-1000);
    this.kind = new Float32Array(n);
    this.size = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('born', new THREE.BufferAttribute(this.born, 1));
    g.setAttribute('kind', new THREE.BufferAttribute(this.kind, 1));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: this.time, uScale: this.scale },
      vertexShader: `
attribute float born;
attribute float kind;
attribute float aSize; // (not "size": three.js uses that name for points)
uniform float uTime, uScale;
varying float vLife;
varying float vKind;
void main() {
  float span = kind > 0.5 ? ${MARK_SEC.toFixed(1)} : ${DUST_SEC.toFixed(1)};
  float life = (uTime - born) / span;
  vLife = life;
  vKind = kind;
  vec3 p = position;
  if (kind < 0.5) p.y += sqrt(max(life, 0.0)) * 0.06 * aSize;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float px = aSize * (kind > 0.5 ? 0.04 : 0.05 + life * 0.13);
  gl_PointSize = (life < 0.0 || life > 1.0) ? 0.0 : px * uScale / max(0.1, -mv.z);
}`,
      fragmentShader: `
varying float vLife;
varying float vKind;
void main() {
  if (vLife < 0.0 || vLife > 1.0) discard;
  vec2 c = gl_PointCoord - 0.5;
  float r = length(c);
  if (r > 0.5) discard;
  float soft = smoothstep(0.5, 0.08, r);
  float a;
  vec3 col;
  if (vKind > 0.5) {
    // Trodden snow: a grey-blue mark (linear colour).
    a = soft * (1.0 - vLife) * 0.6;
    col = vec3(0.16, 0.17, 0.2);
  } else {
    // Dust: a warm brown haze (linear colour).
    a = soft * smoothstep(0.0, 0.15, vLife) * (1.0 - vLife) * 0.6;
    col = vec3(0.42, 0.31, 0.18);
  }
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}`,
    });
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }
  /** Some are painted still, as of the time last given. */
  get left(): boolean {
    return this.time.value <= this.until;
  }
  add(x: number, y: number, z: number, kind: 1 | 2, now: number, size: number): void {
    const i = this.next;
    this.next = (this.next + 1) % Puffs.N;
    this.made++;
    this.pos[i * 3] = x;
    this.pos[i * 3 + 1] = y + (kind === 2 ? 0.004 : 0.02);
    this.pos[i * 3 + 2] = z;
    this.born[i] = now;
    this.kind[i] = kind === 2 ? 1 : 0;
    this.size[i] = size;
    this.until = Math.max(this.until, now + (kind === 2 ? MARK_SEC : DUST_SEC));
    const g = this.points.geometry;
    for (const name of ['position', 'born', 'kind', 'aSize']) {
      const at = g.getAttribute(name) as THREE.BufferAttribute;
      at.needsUpdate = true;
    }
  }
}

/** Sets an agent's legs going, or still again (agentFigures.ts). */
const walk = (obj: THREE.Object3D, on: boolean): void =>
  (obj.userData['walk'] as ((on: boolean) => void) | undefined)?.(on);

/**
 * Tells the crowd how an army goes: its feet by the ground it has covered (crowd.ts). `gone` tiles so
 * far at `speed` tiles a second; a man on the map is `scale` times his own size; `near` 0 to 1: from
 * standing to being fully under way.
 */
function goes(obj: THREE.Object3D, gone: number, speed: number, scale: number, near: number): void {
  // (Setting off and halting, the legs do not change their gait: they go round more slowly.)
  const cm = 1 / (scale * CM);
  const motion = gaitFor(speed * cm, false);
  const mountMotion = gaitFor(speed * cm, true);
  const going: Going = {
    motion,
    mountMotion,
    turns: (gone * cm) / GAITS[motion].reach,
    mountTurns: (gone * cm) / PACES[mountMotion].reach,
    near,
  };
  obj.userData['going'] = going;
}

export class Marches {
  readonly group = new THREE.Group();
  private readonly marches = new Map<string, March>();
  private readonly puffs = new Puffs();
  constructor(
    private readonly map: MapInput,
    private readonly field: HeightField,
    /** What the ground stirs up on a tile now (dust, snow or nothing). */
    private readonly ground: (tile: number) => Ground,
  ) {
    this.group.add(this.puffs.points);
    this.group.add(this.wakes.group);
  }

  /** Foam behind sailing fleets (in the same world copy as the puffs). */
  private readonly wakes = new Wakes(64);

  /** Starts a march along `pts` (world x/z, first where the object stands now). */
  start(
    id: string,
    obj: THREE.Object3D,
    entry: { x: number; z: number; y: number },
    pts: MarchPoint[],
    fleet: boolean,
    now: number,
    onDone?: () => void,
    lone = false,
  ): void {
    this.stop(id);
    if (pts.length < 2) return onDone?.();
    const cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1]! + Math.hypot(pts[i]!.x - pts[i - 1]!.x, pts[i]!.z - pts[i - 1]!.z));
    const length = cum[cum.length - 1]!;
    if (length < 0.05) return onDone?.();
    const sec = Math.min(MAX_SEC, Math.max(MIN_SEC, (pts.length - 1) * SEC_PER_TILE));
    this.marches.set(id, {
      obj,
      entry,
      pts,
      cum,
      length,
      t0: now,
      sec,
      fleet,
      boat: null,
      nextPuff: 0,
      lone,
      ...(onDone ? { onDone } : {}),
    });
    walk(obj, true);
    this.step(this.marches.get(id)!, now);
  }

  /** Ends a march at once (the object stays where the game has it). */
  stop(id: string): void {
    const m = this.marches.get(id);
    if (!m) return;
    this.finish(m);
    this.marches.delete(id);
    // (Speed pass 5: with the last of them `update` ends, and the foam behind a ship stayed on the sea.)
    if (!this.active) this.wakes.set([]);
  }

  /** Other figures go on with a march under way (what the army is has changed meanwhile). */
  dress(id: string, obj: THREE.Object3D, now: number): void {
    const m = this.marches.get(id);
    if (!m) return;
    walk(m.obj, false);
    if (m.boat) m.obj.remove(m.boat);
    m.boat = null;
    m.obj = obj;
    walk(obj, true);
    this.step(m, now);
  }

  /** The places someone still walking has yet to reach (empty when standing). */
  ahead(id: string, now: number): MarchPoint[] {
    const m = this.marches.get(id);
    if (!m) return [];
    const d = this.gone(m, now);
    return m.pts.filter((_, i) => m.cum[i]! > d);
  }

  get active(): boolean {
    return this.marches.size > 0;
  }

  get count(): number {
    return this.marches.size;
  }

  /**
   * Dust hangs in the air, or marks lie in the snow: `update` goes on until they are gone. (Speed pass
   * 5: it ended with the last march, and they stayed on the map until another one began.)
   */
  get dusty(): boolean {
    return this.puffs.left;
  }

  /** Dust puffs and snow marks made so far (tests). */
  get puffsMade(): number {
    return this.puffs.made;
  }

  /** Moves every marching army, and the dust, to the time `now` (seconds); `pxPerUnit` sizes the puffs. */
  update(now: number, pxPerUnit: number): void {
    this.puffs.time.value = now;
    this.puffs.scale.value = pxPerUnit;
    this.wakes.update(now);
    this.wakes.begin();
    for (const [id, m] of [...this.marches]) {
      if (now - m.t0 >= m.sec) {
        this.finish(m);
        this.marches.delete(id);
      } else {
        this.step(m, now);
        if (m.fleet)
          this.wakes.add(
            m.entry.x,
            m.entry.z,
            m.obj.rotation.y,
            m.length / m.sec,
            0.35 * m.obj.scale.x,
          );
      }
    }
    this.wakes.end();
  }

  /** How far along its route a march is. */
  private gone(m: March, now: number): number {
    const k = Math.min(1, Math.max(0, (now - m.t0) / m.sec));
    // Setting off and halting gently; steady in between.
    const e =
      k < 0.15 ? (k * k) / 0.3 : k > 0.85 ? 1 - ((1 - k) * (1 - k)) / 0.3 : (k - 0.075) / 0.85;
    return Math.min(m.length, Math.max(0, e * m.length));
  }

  private step(m: March, now: number): void {
    const d = this.gone(m, now);
    let i = 1;
    while (i < m.cum.length - 1 && m.cum[i]! < d) i++;
    const a = m.pts[i - 1]!;
    const b = m.pts[i]!;
    const seg = m.cum[i]! - m.cum[i - 1]!;
    const t = seg > 0 ? (d - m.cum[i - 1]!) / seg : 1;
    const x = a.x + (b.x - a.x) * t;
    const z = a.z + (b.z - a.z) * t;
    const y = m.fleet ? m.entry.y : groundAt(this.field, x, z);
    m.entry.x = x;
    m.entry.z = z;
    m.entry.y = y;
    // (x is placed by the view each frame, on the copy of the world nearest the camera.)
    m.obj.position.y = y;
    m.obj.position.z = z;
    // Figures face +x: turn the formation the way it walks.
    if (Math.hypot(b.x - a.x, b.z - a.z) > 1e-4)
      m.obj.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
    if (m.fleet) return;
    if (!m.lone)
      goes(
        m.obj,
        d,
        m.length / m.sec,
        m.obj.scale.x,
        Math.max(0.01, Math.min(1, (now - m.t0) / START_SEC, (m.t0 + m.sec - now) / STOP_SEC)),
      );
    // Ferried over a river: a boat under the army while it crosses.
    const crossing =
      a.tile >= 0 && b.tile >= 0 && t > 0.3 && t < 0.7 && crossesRiver(this.map, a.tile, b.tile);
    if (crossing && !m.boat) {
      m.boat = new THREE.Mesh(BOAT, BOAT_MAT);
      m.boat.position.y = 0.005;
      if (m.lone) m.boat.scale.setScalar(0.3);
      m.obj.add(m.boat);
    } else if (!crossing && m.boat) {
      m.obj.remove(m.boat);
      m.boat = null;
    }
    // Dust and snow: puffs behind the ranks, about twenty a second.
    if (now >= m.nextPuff && !crossing && !m.lone) {
      m.nextPuff = now + 0.05;
      const tile = t < 0.5 ? a.tile : b.tile;
      const g = tile >= 0 ? this.ground(tile) : 0;
      if (g) {
        const sc = m.obj.scale.x;
        const r = m.obj.rotation.y;
        const fx = Math.cos(r);
        const fz = -Math.sin(r);
        for (let k = 0; k < 2; k++) {
          // Behind the column and across its width (hash-like jitter from the time).
          const j1 = ((now * 97.13 + k * 0.37) % 1) - 0.5;
          const j2 = ((now * 53.71 + k * 0.61) % 1) - 0.5;
          const back = (0.06 + (j2 + 0.5) * 0.18) * sc;
          const side = j1 * 0.16 * sc;
          const px = x - fx * back - fz * side;
          const pz = z - fz * back + fx * side;
          this.puffs.add(px, groundAt(this.field, px, pz), pz, g, now, sc);
        }
      }
    }
  }

  private finish(m: March): void {
    walk(m.obj, false);
    const end = m.pts[m.pts.length - 1]!;
    m.entry.x = end.x;
    m.entry.z = end.z;
    if (!m.fleet) m.entry.y = groundAt(this.field, end.x, end.z);
    m.obj.position.y = m.entry.y;
    m.obj.position.z = end.z;
    delete m.obj.userData['going'];
    if (m.fleet || m.lone) m.obj.rotation.y = 0;
    if (m.boat) m.obj.remove(m.boat);
    m.boat = null;
    m.onDone?.();
  }
}
